import tls from 'node:tls';

const address = value => typeof value === 'string' && /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(value) && value.length <= 254;
export function mailConfigured(env = process.env) {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD && address(env.SMTP_FROM));
}

// Implicit TLS only; never disable certificate verification or log SMTP payloads.
export async function sendCode({ email, code, purpose, language }, env = process.env) {
  if (!mailConfigured(env) || !address(email) || !/^\d{6}$/.test(code)) throw Error('Mail configuration invalid');
  const socket = tls.connect({ host: env.SMTP_HOST, port: Number(env.SMTP_PORT) || 465, servername: env.SMTP_HOST, minVersion: 'TLSv1.2' });
  const lines = [], waiters = [];
  let partial = '', failure, total = 0;
  function fail(error) { failure = error; while (waiters.length) waiters.shift().reject(error); }
  socket.setTimeout(10000, () => socket.destroy(Error('SMTP timeout')));
  socket.on('error', () => fail(Error('SMTP connection failed')));
  socket.on('close', () => fail(Error('SMTP connection closed')));
  socket.on('data', data => {
    total += data.length;
    if (total > 65536) { socket.destroy(Error('SMTP response too large')); return; }
    partial += data.toString('utf8');
    let index;
    while ((index = partial.indexOf('\r\n')) >= 0) {
      const line = partial.slice(0, index); partial = partial.slice(index + 2);
      if (waiters.length) waiters.shift().resolve(line); else lines.push(line);
    }
  });
  const next = () => lines.length ? Promise.resolve(lines.shift()) : failure ? Promise.reject(failure) : new Promise((resolve, reject) => waiters.push({ resolve, reject }));
  async function reply(expected) {
    for (let count = 0; count < 100; count++) {
      const line = await next();
      if (!/^\d{3}[ -]/.test(line) || Number(line.slice(0, 3)) !== expected) throw Error('SMTP rejected command');
      if (line[3] === ' ') return;
    }
    throw Error('Invalid SMTP response');
  }
  async function command(value, expected) { socket.write(value + '\r\n'); await reply(expected); }
  const deadline = setTimeout(() => socket.destroy(Error('SMTP deadline')), 30000);
  try {
    await reply(220);
    await command('EHLO xunlian.local', 250);
    await command('AUTH LOGIN', 334);
    await command(Buffer.from(env.SMTP_USER).toString('base64'), 334);
    await command(Buffer.from(env.SMTP_PASSWORD).toString('base64'), 235);
    await command(`MAIL FROM:<${env.SMTP_FROM}>`, 250);
    await command(`RCPT TO:<${email}>`, 250);
    await command('DATA', 354);
    const english = language === 'en';
    const action = english
      ? (purpose === 'reset' ? 'Password reset' : 'Email verification')
      : (purpose === 'reset' ? '重置密码' : '注册验证');
    const subject = Buffer.from((english ? 'FormLoop · ' : 'FormLoop · 循练 · ') + action).toString('base64');
    const body = english
      ? `${action} code: ${code}\n\nThis code expires in 10 minutes. Do not share it. If you did not request it, ignore this email.`
      : `你的${action}验证码是：${code}\n\n10 分钟内有效，请勿转发。若非本人操作，请忽略此邮件。\n此邮件不包含健康记录。`;
    const content = Buffer.from(body).toString('base64').match(/.{1,76}/g).join('\r\n');
    socket.write(`From: <${env.SMTP_FROM}>\r\nTo: <${email}>\r\nSubject: =?UTF-8?B?${subject}?=\r\nDate: ${new Date().toUTCString()}\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${content}\r\n.\r\n`);
    await reply(250); // Delivery accepted; QUIT failure must not invalidate the code.
    socket.end('QUIT\r\n');
  } finally { clearTimeout(deadline); socket.destroy(); }
}
