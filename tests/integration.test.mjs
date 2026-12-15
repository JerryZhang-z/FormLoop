import { planSnapshot, adjustmentSnapshot, weekDates } from '../public/plan.js';
import { chatSnapshot, previewId } from '../public/ai-context.js';
import { weekSnapshot } from '../public/week.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import tls from 'node:tls';
import { createHash, randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { once } from 'node:events';
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';

const root = resolve(import.meta.dirname, '..');
const testDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const yesterday = new Date(Date.parse(testDate + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10);
const password = 'OnlyForLocalTests-2345';
const getPort = async () => { const s = http.createServer(); s.listen(0, '127.0.0.1'); await once(s, 'listening'); const port = s.address().port; await new Promise(r => s.close(r)); return port; };
async function launch(dir, extra = {}) {
  const port = await getPort();
  const child = spawn(process.execPath, ['server.mjs'], { cwd: root, env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', DATA_DIR: dir, APP_ORIGIN: '', AI_API_KEY: '', ...extra }, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { child.kill(); reject(Error('Server start timeout: ' + output)); }, 10000);
    child.stdout.on('data', chunk => { output += chunk; if (output.includes('FormLoop 已启动')) { clearTimeout(timer); resolve(); } });
    child.stderr.on('data', chunk => { output += chunk; });
    child.once('exit', code => { clearTimeout(timer); reject(Error('Server exited: ' + code + ' ' + output)); });
  });
  return { child, base: `http://127.0.0.1:${port}`, async close() { if (child.exitCode !== null) return; child.kill('SIGTERM'); await once(child, 'exit'); } };
}
async function request(server, path, method = 'GET', data, cookie, headers = {}) {
  const response = await fetch(server.base + path, { method, headers: { ...(data === undefined ? {} : { 'Content-Type': 'application/json' }), ...(cookie ? { Cookie: cookie } : {}), ...headers }, body: data === undefined ? undefined : JSON.stringify(data) });
  const result = await response.json();
  return { status: response.status, data: result, cookie: response.headers.get('set-cookie')?.split(';')[0], headers: response.headers };
}
const register = (server, email, name = '测试用户') => request(server, '/api/auth/register', 'POST', { name, email, password, consent: true, adult: true });

test('账户、权限、记录与重启持久化', async t => {
  const dir = await mkdtemp(resolve(tmpdir(), 'xunlian-test-'));
  let server = await launch(dir);
  t.after(async () => { await server.close(); await rm(dir, { recursive: true, force: true }); });
  let a, b, entryId;
  await t.test('没有健康数据同意不能注册；新注册用户始终不是管理员', async () => {
    const denied = await request(server, '/api/auth/register', 'POST', { name: '测试', email: 'no@example.test', password, consent: false, adult: true });
    assert.equal(denied.status, 400);
    a = await register(server, 'a@example.test', '测试甲'); b = await register(server, 'b@example.test', '测试乙');
    assert.equal(a.status, 201); assert.equal(b.status, 201); assert.equal(a.data.user.role, 'user');
    assert.match(a.headers.get('set-cookie'), /HttpOnly/); assert.match(a.headers.get('set-cookie'), /SameSite=Lax/);
    assert.equal((await request(server, '/api/state', 'GET')).status, 401);
    const anonymous = await request(server, '/api/state', 'GET');
    assert.equal(anonymous.status, 401);
    assert.equal(anonymous.data.code, 'SESSION_REQUIRED');
    assert.equal((await request(server, '/api/admin/users', 'GET', undefined, a.cookie)).status, 403);
  });
  await t.test('真实账户从空白开始；校验输入；新建与修改身体指标', async () => {
    assert.deepEqual((await request(server, '/api/state', 'GET', undefined, a.cookie)).data.entries, []);
    const bad = await request(server, '/api/entries', 'POST', { kind: 'body', date: testDate, data: { height: 175 } }, a.cookie); assert.equal(bad.status, 400);
    assert.equal((await request(server, '/api/entries', 'POST', { kind: 'body', date: '2026-02-30', data: { height: 175, weight: 70 } }, a.cookie)).status, 400);
    const result = await request(server, '/api/entries', 'POST', { kind: 'body', date: testDate, data: { height: 175, weight: 70, waist: 80 } }, a.cookie);
    assert.equal(result.status, 201); entryId = result.data.id;
    assert.equal((await request(server, '/api/entries/' + entryId, 'PUT', { kind: 'body', date: testDate, data: { height: 175, weight: 69.9, waist: 79 } }, a.cookie)).status, 200);
  });
  await t.test('另一个用户无法读取、修改、删除记录和管理员资料', async () => {
    assert.equal((await request(server, '/api/state', 'GET', undefined, b.cookie)).data.entries.length, 0);
    assert.equal((await request(server, '/api/entries/' + entryId, 'DELETE', {}, b.cookie)).status, 404);
    assert.equal((await request(server, '/api/entries/' + entryId, 'PUT', { kind: 'body', date: testDate, data: { height: 180, weight: 80 } }, b.cookie)).status, 404);
    assert.equal((await request(server, '/api/admin/users/' + a.data.user.id, 'GET', undefined, b.cookie)).status, 403);
  });
  await t.test('睡眠按完整日期处理跨天，未来日期和无效时长被拒绝', async () => {
    const r = await request(server, '/api/entries', 'POST', { kind: 'sleep', date: yesterday, data: { start: '2025-01-01T23:00:00+08:00', end: '2025-01-02T07:30:00+08:00', quality: 4 } }, a.cookie);
    assert.equal(r.status, 201); assert.equal(r.data.data.duration, 8.5);
    assert.equal((await request(server, '/api/entries', 'POST', { kind: 'sleep', date: testDate, data: { start: '2025-01-02T07:30:00+08:00', end: '2025-01-01T23:00:00+08:00', quality: 4 } }, a.cookie)).status, 400);
    assert.equal((await request(server, '/api/entries', 'POST', { kind: 'training', date: '2999-01-01', data: { type: '健身', name: '测试', duration: 30, intensity: 2 } }, a.cookie)).status, 400);
  });
  await t.test('五级强度校验，允许零值，选填缺失保留 null', async () => {
    const data = { kind: 'training', date: testDate, data: { type: '跑步', name: '轻松跑', duration: 30, intensity: 2 } };
    assert.equal((await request(server, '/api/entries', 'POST', data, a.cookie)).status, 201);
    data.data.intensity = 2.5; assert.equal((await request(server, '/api/entries', 'POST', data, a.cookie)).status, 400);
    const meal = await request(server, '/api/entries', 'POST', { kind: 'nutrition', date: testDate, data: { meal: '早餐', food: '水', portion: '一杯', calories: 0 } }, a.cookie);
    assert.equal(meal.status, 201); assert.equal(meal.data.data.calories, 0); assert.equal(meal.data.data.protein, null);
  });
  await t.test('目标保留历史，未配置 AI 不扣次，跨域修改被拒绝', async () => {
    const goal = { mode: '减脂', targetWeight: 67, weeklyTraining: 3, sleepHours: 8 };
    assert.equal((await request(server, '/api/goal', 'PUT', goal, a.cookie)).status, 200);
    goal.targetWeight = 68; await request(server, '/api/goal', 'PUT', goal, a.cookie);
    const before = (await request(server, '/api/state', 'GET', undefined, a.cookie)).data;
    assert.equal(before.goalHistory.length, 2);
    assert.equal((await request(server, '/api/ai/chat', 'POST', { question: '今天如何训练？', aiConsent: true }, a.cookie)).status, 503);
    assert.equal((await request(server, '/api/state', 'GET', undefined, a.cookie)).data.usage.used, 0);
    assert.equal((await request(server, '/api/goal', 'PUT', goal, a.cookie, { Origin: 'https://untrusted.example' })).status, 403);
  });
  await t.test('导出不包含密码或其他用户数据，服务重启后记录仍在', async () => {
    const exported = await request(server, '/api/export', 'GET', undefined, a.cookie);
    assert.equal(exported.status, 200); assert.ok(exported.data.entries.length >= 3);
    assert.ok(!JSON.stringify(exported.data).includes('password_hash')); assert.ok(!JSON.stringify(exported.data).includes('b@example.test'));
    await server.close(); server = await launch(dir);
    const data = (await request(server, '/api/state', 'GET', undefined, a.cookie)).data;
    assert.equal(data.goal.targetWeight, 68); assert.ok(data.entries.some(e => e.id === entryId));
  });
  await t.test('管理员由服务器 CLI 授权，用户查看写审计、不返回校验材料', async () => {
    const cli = spawn(process.execPath, ['scripts/admin.mjs', 'promote', 'a@example.test'], { cwd: root, env: { ...process.env, DATA_DIR: dir }, stdio: 'pipe' });
    const [code] = await once(cli, 'exit'); assert.equal(code, 0);
    const list = await request(server, '/api/admin/users', 'GET', undefined, a.cookie); assert.equal(list.status, 200); assert.equal(list.data.users.length, 2);
    const detail = await request(server, '/api/admin/users/' + b.data.user.id, 'GET', undefined, a.cookie); assert.equal(detail.status, 200);
    assert.ok(!JSON.stringify(detail.data).includes('password_hash'));
    const quotaPath = '/api/admin/users/' + b.data.user.id + '/quota';
    assert.equal((await request(server, quotaPath, 'PUT', { limit: 30 }, b.cookie)).status, 403);
    assert.equal((await request(server, quotaPath, 'PUT', { limit: 30 }, a.cookie)).status, 200);
    assert.equal((await request(server, '/api/state', 'GET', undefined, b.cookie)).data.usage.limit, 30);
    const database = new DatabaseSync(resolve(dir, 'xunlian.db')); assert.ok(database.prepare('SELECT count(*) n FROM audit').get().n >= 3); database.close();
  });
  await t.test('管理员签发的密码重置令牌只能使用一次，并使旧会话失效', async () => {
    const cli = spawn(process.execPath, ['scripts/admin.mjs', 'reset', 'a@example.test'], { cwd: root, env: { ...process.env, DATA_DIR: dir }, stdio: 'pipe' });
    let output = ''; cli.stdout.on('data', c => { output += c; });
    const [code] = await once(cli, 'exit'); assert.equal(code, 0);
    const token = output.match(/[a-f0-9]{64}/)?.[0]; assert.ok(token);
    const reset = await request(server, '/api/auth/reset', 'POST', { token, password: password + '-reset' }); assert.equal(reset.status, 200);
    assert.equal((await request(server, '/api/state', 'GET', undefined, a.cookie)).status, 401);
    assert.equal((await request(server, '/api/auth/reset', 'POST', { token, password: password + '-again' })).status, 400);
    assert.equal((await request(server, '/api/auth/login', 'POST', { email: 'a@example.test', password: password + '-reset' })).status, 200);
  });
  await t.test('密码修改撤销旧会话，删除账号清除关联数据', async () => {
    const changed = await request(server, '/api/password', 'PUT', { oldPassword: password, password: password + '-new' }, b.cookie); assert.equal(changed.status, 200);
    assert.equal((await request(server, '/api/state', 'GET', undefined, b.cookie)).status, 401);
    assert.equal((await request(server, '/api/auth/login', 'POST', { email: 'b@example.test', password })).status, 401);
    assert.equal((await request(server, '/api/account', 'DELETE', { password: password + '-new', language: 'en', confirm: '删除我的账户' }, changed.cookie)).status, 400);
    assert.equal((await request(server, '/api/account', 'DELETE', { password: password + '-new', confirm: '删除我的账户' }, changed.cookie)).status, 200);
    assert.equal((await request(server, '/api/state', 'GET', undefined, changed.cookie)).status, 401);
    const database = new DatabaseSync(resolve(dir, 'xunlian.db')); assert.equal(database.prepare('SELECT count(*) n FROM users WHERE id=?').get(b.data.user.id).n, 0); database.close();
  });
});

test('模拟 AI 上游：失败不扣次、隐私上下文、并发额度', async t => {
  const dir = await mkdtemp(resolve(tmpdir(), 'xunlian-ai-test-'));
  let fail = true, lastRequest;
  const mock = http.createServer(async (req, res) => {
    let raw = ''; for await (const chunk of req) raw += chunk;
    lastRequest = JSON.parse(raw);
    await new Promise(r => setTimeout(r, 80));
    res.setHeader('Content-Type', 'application/json');
    if (fail) { res.writeHead(503); res.end('{}'); }
    else res.end(JSON.stringify({ choices: [{ message: { content: '本地测试回答：这是模拟接口，不是健康建议。' } }] }));
  });
  mock.listen(0, '127.0.0.1'); await once(mock, 'listening');
  const server = await launch(dir, { AI_API_KEY: 'test-only-no-external-secret', AI_BASE_URL: `http://127.0.0.1:${mock.address().port}`, AI_MONTHLY_LIMIT: '1' });
  t.after(async () => { await server.close(); await new Promise(r => mock.close(r)); await rm(dir, { recursive: true, force: true }); });
  const account = await register(server, 'ai-private@example.test');
  const preview = async (cookie = account.cookie) => {
    const state = (await request(server, '/api/state', 'GET', undefined, cookie)).data;
    const config = (await request(server, '/api/config')).data;
    return previewId(chatSnapshot(state, testDate), state.ownerId, config.aiProviderName);
  };
  await t.test('普通问答拒绝缺失、跨账户和已变化的预览，不请求模型或占用额度', async () => {
    const { cookie } = await register(server, 'changed@example.test');
    const send = id => request(server, '/api/ai/chat', 'POST', { question: '恢复建议', aiConsent: true, previewId: id }, cookie);
    assert.equal((await send()).status, 409);
    assert.equal((await send(await preview())).status, 409);
    const body = weight => ({ kind: 'body', date: testDate, data: { height: 180, weight } });
    const entry = await request(server, '/api/entries', 'POST', body(71), cookie);
    const old = await preview(cookie);
    await request(server, '/api/entries/' + entry.data.id, 'PUT', body(72), cookie);
    assert.equal((await send(old)).status, 409);
    const beforeGoal = await preview(cookie);
    await request(server, '/api/goal', 'PUT', { mode: '增肌', weeklyTraining: 3, sleepHours: 8 }, cookie);
    assert.equal((await send(beforeGoal)).status, 409);
    assert.equal(lastRequest, undefined);
    assert.equal((await request(server, '/api/state', 'GET', undefined, cookie)).data.usage.used, 0);
  });
  await t.test('未经本次同意不发送；上游失败不扣次', async () => {
    assert.equal((await request(server, '/api/ai/chat', 'POST', { question: '恢复建议', aiConsent: false }, account.cookie)).status, 400); assert.equal(lastRequest, undefined);
    assert.equal((await request(server, '/api/ai/chat', 'POST', { question: '恢复建议', aiConsent: true, previewId: await preview() }, account.cookie)).status, 502);
    const result = (await request(server, '/api/state', 'GET', undefined, account.cookie)).data; assert.equal(result.usage.used, 0); assert.equal(result.messages.length, 0);
  });
  await t.test('只发相关上下文，不发送邮箱，两个并发请求最多成功一次', async () => {
    fail = false;
    await request(server, '/api/entries', 'POST', { kind: 'body', date: testDate, data: { height: 180, weight: 78 } }, account.cookie);
    const id = await preview();
    const results = await Promise.all([1, 2].map(() => request(server, '/api/ai/chat', 'POST', { question: '今天该喝多少蛋白粉？', aiConsent: true, previewId: id, language: 'en' }, account.cookie)));
    assert.deepEqual(results.map(r => r.status).sort(), [200, 429]);
    assert.match(lastRequest.messages[0].content, /Reply in concise, natural English/);
    const raw = JSON.stringify(lastRequest); assert.ok(raw.includes('78')); assert.ok(!raw.includes('ai-private@example.test')); assert.ok(!raw.includes(password));
    const result = (await request(server, '/api/state', 'GET', undefined, account.cookie)).data; assert.equal(result.usage.used, 1); assert.equal(result.usage.remaining, 0); assert.deepEqual(result.messages.map(m => m.role), ['user', 'assistant']);
    assert.deepEqual(results.find(response => response.status === 200).data.messages, result.messages);
    assert.equal((await request(server, '/api/ai/chat', 'POST', { question: '继续', aiConsent: true, previewId: id }, account.cookie)).status, 409);
  });
  await t.test('近七天报告仅发送确认后的汇总，空白、过期及失败请求不扣次，成功扣一次', async () => {
    const { cookie } = await register(server, 'weekly@example.test');
    const read = async () => (await request(server, '/api/state', 'GET', undefined, cookie)).data;
    const send = (snapshot, aiConsent = true) => request(server, '/api/ai/chat', 'POST',
      { report: 'weekly', snapshot, aiConsent, language: 'en', question: 'PRIVATE' }, cookie);
    const blank = weekSnapshot([], {}, testDate);
    assert.equal((await send(blank)).status, 400);
    await request(server, '/api/entries', 'POST', {
      kind: 'training', date: testDate, data: { type: '跑步', name: 'PRIVATE', duration: 45, intensity: 3 }
    }, cookie);
    const snapshot = weekSnapshot((await read()).entries, {}, testDate);
    assert.equal((await send(blank)).status, 409);
    assert.equal((await send(snapshot, false)).status, 400);
    fail = true;
    assert.equal((await send(snapshot)).status, 502);
    assert.equal((await read()).usage.used, 0);
    fail = false;
    const response = await send(snapshot);
    assert.equal(response.status, 200);
    assert.equal(lastRequest.messages.length, 2);
    assert.match(lastRequest.messages[0].content, /"exerciseMinutes":45/);
    assert.doesNotMatch(JSON.stringify(lastRequest), /PRIVATE|weekly@example|recentRecords/);
    assert.equal((await send(snapshot)).status, 429);
    const saved = await read();
    assert.equal(saved.usage.used, 1);
    assert.equal(saved.messages.length, 2);
    assert.match(saved.messages[0].content, /^Weekly review/);
  });

});


test('邀请与 TLS 邮箱验证：一次性验证码、尝试限制、找回密码', async t => {
  const dir = await mkdtemp(resolve(tmpdir(), 'xunlian-mail-test-'));
  const ca = resolve(dir, 'certificate.pem'), key = resolve(dir, 'key.pem');
  await writeFile(resolve(dir, 'openssl.cnf'), '[req]\ndistinguished_name=dn\nx509_extensions=ext\nprompt=no\n[dn]\nCN=localhost\n[ext]\nsubjectAltName=DNS:localhost\nbasicConstraints=critical,CA:TRUE\nkeyUsage=critical,keyCertSign,digitalSignature,keyEncipherment\n');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', ca, '-days', '1', '-config', resolve(dir, 'openssl.cnf')], { stdio: 'ignore' });
  const delivered = []; let rejectAuth = false;
  const smtp = tls.createServer({ key: await readFile(key), cert: await readFile(ca) }, socket => {
    let buffer = '', auth = 0, inData = false, recipient = '', message = [];
    socket.on('error', () => {});
    socket.write('220 localhost SMTP ready\r\n');
    socket.on('data', chunk => {
      buffer += chunk.toString(); let end;
      while ((end = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, end); buffer = buffer.slice(end + 2);
        if (inData) {
          if (line === '.') { delivered.push({ recipient, message: message.join('\r\n') }); inData = false; message = []; socket.write('250 Accepted\r\n'); }
          else message.push(line);
        } else if (auth === 1) { auth = 2; socket.write('334 Password\r\n'); }
        else if (auth === 2) { auth = 0; socket.write(rejectAuth ? '535 Invalid credentials\r\n' : '235 Authenticated\r\n'); }
        else if (line.startsWith('EHLO')) socket.write('250-localhost\r\n250 AUTH LOGIN\r\n');
        else if (line === 'AUTH LOGIN') { auth = 1; socket.write('334 Username\r\n'); }
        else if (line.startsWith('MAIL FROM:')) socket.write('250 Sender accepted\r\n');
        else if (line.startsWith('RCPT TO:')) { recipient = line; socket.write('250 Recipient accepted\r\n'); }
        else if (line === 'DATA') { inData = true; socket.write('354 Send message\r\n'); }
        else if (line === 'QUIT') socket.end('221 Bye\r\n');
      }
    });
  });
  smtp.listen(0, '127.0.0.1'); await once(smtp, 'listening');
  const inviteCode = 'local-test-invite-2345';
  const server = await launch(dir, { REQUIRE_EMAIL_VERIFICATION: 'true', REGISTRATION_MODE: 'invite', INVITE_CODE: inviteCode, SMTP_HOST: 'localhost', SMTP_PORT: String(smtp.address().port), SMTP_USER: 'sender@example.test', SMTP_PASSWORD: 'fake-local-mail-password', SMTP_FROM: 'sender@example.test', NODE_EXTRA_CA_CERTS: ca });
  t.after(async () => { await server.close(); await new Promise(r => smtp.close(r)); await rm(dir, { recursive: true, force: true }); });
  const database = new DatabaseSync(resolve(dir, 'xunlian.db')); t.after(() => database.close());
  const mailCode = () => Buffer.from(delivered.at(-1).message.split('\r\n\r\n')[1].replace(/\r\n/g, ''), 'base64').toString().match(/\d{6}/)[0];
  const email = 'invited@example.test';
  const signup = { name: '虚构受邀用户', email, password, consent: true, adult: true, inviteCode };
  assert.equal((await request(server, '/api/config')).data.emailVerificationRequired, true);
  assert.equal((await request(server, '/api/auth/email-code', 'POST', { email, purpose: 'register', inviteCode: 'wrong' })).status, 403);
  assert.equal((await request(server, '/api/auth/register', 'POST', signup)).status, 400);
  assert.equal((await request(server, '/api/auth/email-code', 'POST', { email, purpose: 'register', inviteCode })).status, 200);
  const readMessage = () => Buffer.from(delivered.at(-1).message.split('\r\n\r\n')[1], 'base64').toString();
  assert.match(readMessage(), /注册验证/);
  const first = mailCode(); assert.equal(delivered.length, 1);
  assert.ok(!JSON.stringify(database.prepare('SELECT * FROM email_codes').all()).includes(first));
  assert.equal((await request(server, '/api/auth/email-code', 'POST', { email, purpose: 'register', inviteCode })).status, 429);
  for (let i = 0; i < 5; i++) assert.equal((await request(server, '/api/auth/register', 'POST', { ...signup, emailCode: '000000' })).status, 400);
  assert.equal((await request(server, '/api/auth/register', 'POST', { ...signup, emailCode: first })).status, 400);
  database.prepare('UPDATE email_codes SET created_at=0').run();
  await request(server, '/api/auth/email-code', 'POST', { email, purpose: 'register', inviteCode, language: 'en' });
  assert.match(readMessage(), /Email verification code/);
  const valid = mailCode();
  const a = await request(server, '/api/auth/register', 'POST', { ...signup, emailCode: valid }); assert.equal(a.status, 201); assert.equal(a.data.user.role, 'user');
  assert.equal((await request(server, '/api/state', 'GET', undefined, a.cookie)).status, 200);
  assert.ok(database.prepare('SELECT email_verified_at FROM users WHERE email=?').get(email).email_verified_at);
  assert.equal((await request(server, '/api/auth/register', 'POST', { ...signup, emailCode: valid })).status, 400);
  const forgotten = await request(server, '/api/auth/email-code', 'POST', { email, purpose: 'reset' }); assert.equal(forgotten.status, 200);
  const resetCode = mailCode();
  assert.equal((await request(server, '/api/auth/reset', 'POST', { email, emailCode: '000000', password: password + '-new' })).status, 400);
  assert.equal((await request(server, '/api/auth/reset', 'POST', { email, emailCode: resetCode, password: password + '-new' })).status, 200);
  assert.equal((await request(server, '/api/state', 'GET', undefined, a.cookie)).status, 401);
  assert.equal((await request(server, '/api/auth/reset', 'POST', { email, emailCode: resetCode, password: password + '-new' })).status, 400);
  assert.equal((await request(server, '/api/auth/login', 'POST', { email, password: password + '-new' })).status, 200);
  const count = delivered.length;
  const unknown = await request(server, '/api/auth/email-code', 'POST', { email: 'absent@example.test', purpose: 'reset' }); assert.equal(unknown.status, 200); assert.equal(delivered.length, count); assert.equal(unknown.data.message, forgotten.data.message);
  rejectAuth = true;
  assert.equal((await request(server, '/api/auth/email-code', 'POST', { email: 'failure@example.test', purpose: 'register', inviteCode })).status, 502);
  assert.equal(database.prepare('SELECT * FROM email_codes WHERE email=?').get('failure@example.test'), undefined);
});


test('邮箱凭证过期、用途隔离与并发单次消费', async t => {
  const dir = await mkdtemp(resolve(tmpdir(), 'xunlian-code-test-'));
  const server = await launch(dir, { REQUIRE_EMAIL_VERIFICATION: 'true' });
  const db = new DatabaseSync(resolve(dir, 'xunlian.db'));
  t.after(async () => { await server.close(); db.close(); await rm(dir, { recursive: true, force: true }); });
  const code = '123456', email = 'proof@example.test';
  function insert(purpose, expires = Date.now() + 600000) {
    const id = randomUUID(), hash = createHash('sha256').update(id + code).digest('hex');
    db.prepare('INSERT OR REPLACE INTO email_codes VALUES(?,?,?,?,?,?,?,1)').run(email, purpose, id, hash, 0, expires, Date.now());
  }
  const signup = { name: '虚构校验用户', email, password, consent: true, adult: true, emailCode: code };
  insert('register', Date.now() - 1);
  assert.equal((await request(server, '/api/auth/register', 'POST', signup)).status, 400);
  db.exec('DELETE FROM email_codes'); insert('reset');
  assert.equal((await request(server, '/api/auth/register', 'POST', signup)).status, 400);
  insert('register');
  const result = await Promise.all([1, 2].map(() => request(server, '/api/auth/register', 'POST', signup)));
  assert.deepEqual(result.map(r => r.status).sort(), [201, 400]);
  assert.equal(db.prepare('SELECT count(*) n FROM users').get().n, 1);
  const cookie = result.find(r => r.status === 201).cookie;
  assert.equal((await request(server, '/api/auth/reset', 'POST', { email, emailCode: code, password: password + '-new' })).status, 200);
  assert.equal((await request(server, '/api/state', 'GET', undefined, cookie)).status, 401);
  assert.equal((await request(server, '/api/auth/email-code', 'POST', { email, purpose: 'reset' })).status, 503);
});
test('常用动作按账户隔离，支持复用、去重、独立删除和随账户清除', async t => {
  const dir = await mkdtemp(resolve(tmpdir(), 'xunlian-favorites-'));
  let server = await launch(dir);
  t.after(async () => {
    await server.close();
    await rm(dir, { recursive: true, force: true });
  });
  const a = await register(server, 'athlete@example.test');
  const b = await register(server, 'another@example.test');
  const state = async account => (await request(server, '/api/state', 'GET', undefined, account.cookie)).data;
  const entry = {
    kind: 'training', date: testDate,
    data: { type: '健身', name: 'Front Squat', part: '腿', duration: 25, intensity: 3, weight: 45, time: '07:00' }
  };
  const post = data => request(server, '/api/entries', 'POST', data, a.cookie);
  const original = await post(entry);
  assert.deepEqual((await state(a)).favorites, []);
  const body = { entryId: original.data.id };
  assert.equal((await request(server, '/api/favorites', 'POST', body)).status, 401);
  assert.equal((await request(server, '/api/favorites', 'POST', body, b.cookie)).status, 404);
  const saved = await request(server, '/api/favorites', 'POST', body, a.cookie);
  assert.equal(saved.status, 200);
  const [favorite] = saved.data.favorites;
  assert.deepEqual(favorite.data, {type:'健身', name:'Front Squat', part:'腿', weight:45, intensity:3, duration:25});
  const endpoint = '/api/favorites/' + favorite.id;
  assert.equal((await request(server, endpoint, 'DELETE', {}, b.cookie)).status, 404);
  assert.deepEqual((await state(b)).favorites, []);
  const changed = {...entry, data: {...entry.data, weight: 50, name: ' FRONT  squat '}};
  assert.equal((await request(server, '/api/entries/' + original.data.id, 'PUT', changed, a.cookie)).status, 200);
  assert.equal((await state(a)).favorites[0].data.weight, 45);
  await post({...changed, saveFavorite: true});
  const refreshed = await state(a);
  assert.equal(refreshed.favorites.length, 1);
  assert.equal(refreshed.favorites[0].id, favorite.id);
  assert.equal(refreshed.favorites[0].data.weight, 50);
  const invalid = await post({...entry, saveFavorite: true, data:{...entry.data, duration: -1}});
  assert.equal(invalid.status, 400);
  assert.equal((await state(a)).entries.length, 2);
  assert.equal((await state(a)).favorites[0].data.weight, 50);
  const second = await post({...entry, saveFavorite: true, data: {...entry.data, type:'其他'}});
  assert.equal(second.status, 201);
  await request(server, '/api/entries/' + second.data.id, 'DELETE', {}, a.cookie);
  await server.close();
  server = await launch(dir);
  const exported = await request(server, '/api/export', 'GET', undefined, a.cookie);
  assert.equal(exported.data.favorites.length, 2);
  assert.equal((await request(server, endpoint, 'DELETE', {}, a.cookie)).status, 200);
  assert.equal((await state(a)).entries.length, 2);
  assert.equal((await state(a)).favorites.length, 1);
  const removed = await request(server, '/api/account', 'DELETE', {password, confirm:'删除我的账户'}, a.cookie);
  assert.equal(removed.status, 200);
  const db = new DatabaseSync(resolve(dir, 'xunlian.db'));
  assert.equal(db.prepare('SELECT count(*) AS n FROM favorites').get().n, 0);
  db.close();
});

test('休息标记按账户保存，可导出、取消，新增或移入训练时清除', async t => {
  const dir = await mkdtemp(resolve(tmpdir(), 'xunlian-rest-'));
  const server = await launch(dir);
  t.after(async () => { await server.close(); await rm(dir, { recursive: true, force: true }); });
  const { cookie } = await register(server, 'rest@example.test');
  const other = await register(server, 'other@example.test');
  const rest = (date, method = 'PUT') => request(server, '/api/rest-days', method, { date }, cookie);
  const read = async (session = cookie) => (await request(server, '/api/export', 'GET', undefined, session)).data.restDays;
  assert.equal((await rest('2999-01-01')).status, 400);
  await rest(testDate);
  await rest(testDate);
  assert.deepEqual(await read(), [testDate]);
  assert.deepEqual(await read(other.cookie), []);
  await rest(testDate, 'DELETE');
  assert.deepEqual(await read(), []);
  await rest(testDate);
  const workout = { date: testDate, kind: 'training', data: { type: '跑步', name: '慢跑', duration: 25, intensity: 2 } };
  const saved = await request(server, '/api/entries', 'POST', workout, cookie);
  assert.deepEqual(await read(), []);
  assert.equal((await rest(testDate)).status, 409);
  await rest(yesterday);
  await request(server, '/api/entries/' + saved.data.id, 'PUT', { ...workout, date: yesterday }, cookie);
  assert.deepEqual(await read(), []);
  await rest(testDate);
  await request(server, '/api/account', 'DELETE', { password, confirm: '删除我的账户' }, cookie);
  const db = new DatabaseSync(resolve(dir, 'xunlian.db'));
  assert.equal(db.prepare('SELECT COUNT(*) n FROM rest_days').get().n, 0);
  db.close();
});

test('AI 训练计划按账户保存草稿，逐次核对、确认与替换，失败不扣次', async t => {
  const dir = await mkdtemp(resolve(tmpdir(), 'xunlian-plans-'));
  const calls = [];
  let content = 'invalid';
  const mock = http.createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    calls.push(JSON.parse(raw));
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ choices: [{ message: { content } }] }));
  });
  mock.listen(0, '127.0.0.1');
  await once(mock, 'listening');
  const config = {
    AI_API_KEY: 'local-mock', AI_PROVIDER_NAME: 'Mock', AI_MONTHLY_LIMIT: '2',
    AI_BASE_URL: 'http://127.0.0.1:' + mock.address().port
  };
  let server = await launch(dir, config);
  t.after(async () => {
    await server.close();
    await new Promise(r => mock.close(r));
    await rm(dir, { recursive: true, force: true });
  });
  const { cookie } = await register(server, 'plan@example.test');
  const other = await register(server, 'other-plan@example.test');
  const read = async (session = cookie) => (await request(server, '/api/state', 'GET', undefined, session)).data;
  const settings = { focus: '增肌', sport: '健身', experience: '刚开始', equipment: '徒手', minutes: 30, dates: [testDate] };
  const preview = async () => {
    const data = await read();
    return previewId(planSnapshot(data.entries, settings, testDate), data.ownerId, 'Mock');
  };
  const generate = (id, consent = true) => request(server, '/api/ai/plan', 'POST',
    { settings, previewId: id, aiConsent: consent, language: 'en' }, cookie);
  const change = (body, session = cookie, method = 'PUT') => request(server, '/api/plan', method, body, session);
  const stale = await preview();
  assert.equal((await generate(stale, false)).status, 400);
  assert.equal((await generate()).status, 409);
  await request(server, '/api/entries', 'POST', { kind: 'training', date: testDate,
    data: { name: 'PRIVATE', type: '健身', intensity: 3, duration: 20 } }, cookie);
  assert.equal((await generate(stale)).status, 409);
  assert.equal(calls.length, 0);
  const id = await preview();
  assert.equal((await generate(id)).status, 502);
  const row = { date: testDate, title: 'Test', details: 'Mock only', minutes: 45 };
  content = JSON.stringify({ sessions: [row] });
  assert.equal((await generate(id)).status, 502);
  assert.equal((await read()).usage.used, 0);
  row.minutes = 25;
  content = JSON.stringify({ sessions: [row] });
  const result = await generate(id);
  assert.equal(result.status, 200);
  assert.equal(result.data.usage.used, 1);
  assert.equal(result.data.plans.active, null);
  assert.equal(calls.at(-1).messages.length, 2);
  assert.match(calls.at(-1).messages[0].content, /English/);
  assert.doesNotMatch(JSON.stringify(calls), /PRIVATE|example.test/);
  assert.deepEqual((await read(other.cookie)).plans, { active: null, draft: null });
  assert.equal((await generate(id)).status, 409);
  await server.close();
  server = await launch(dir, config);
  const { draft } = (await read()).plans;
  assert.deepEqual(draft, result.data.plans.draft);
  const save = { slot: 'draft', id: draft.id, activeId: null, sessions: [{ ...row, title: 'Edited' }] };
  assert.equal((await change(save)).status, 409);
  save.confirm = true;
  assert.equal((await change(save, other.cookie)).status, 409);
  assert.equal((await change({ ...save, sessions: [] })).status, 400);
  const activated = (await change(save)).data.plans;
  assert.equal(activated.draft, null);
  assert.equal(activated.active.sessions[0].title, 'Edited');
  assert.equal((await change(save)).status, 409);
  const next = (await generate(id)).data.plans;
  assert.deepEqual(next.active, activated.active);
  assert.equal((await change({ ...save, id: next.draft.id })).status, 409);
  const updated = await change({ ...save, id: next.draft.id, activeId: next.active.id, sessions: [row] });
  assert.equal(updated.data.plans.active.sessions[0].title, 'Test');
  assert.equal((await generate(id)).status, 429);
  const data = (await request(server, '/api/export', 'GET', undefined, cookie)).data;
  assert.deepEqual(data.plans, updated.data.plans);
  assert.equal(data.entries.length, 1);
  assert.equal(data.messages.length, 0);
  assert.deepEqual(data.goal, {});
  assert.equal((await change({ slot: 'active', id: updated.data.plans.active.id }, other.cookie, 'DELETE')).status, 409);
  await request(server, '/api/account', 'DELETE', { password, confirm: '删除我的账户' }, cookie);
  const db = new DatabaseSync(resolve(dir, 'xunlian.db'));
  assert.equal(db.prepare('SELECT count(*) n FROM training_plans').get().n, 0);
  db.close();
});

test('离线同步按账户校验，重试不重复，删除后重放不复活', async t => {
  const dir = await mkdtemp(resolve(tmpdir(), 'xunlian-replay-'));
  const server = await launch(dir);
  t.after(async () => { await server.close(); await rm(dir, { recursive: true, force: true }); });
  const a = await register(server, 'queue-a@example.test'), b = await register(server, 'queue-b@example.test');
  const item = { ownerId: a.data.user.id, submissionId: randomUUID(), kind: 'training', date: testDate,
    data: { name: '慢跑', type: '跑步', duration: 30, intensity: 2 } };
  const post = (body = item, cookie = a.cookie) => request(server, '/api/entries', 'POST', body, cookie);
  assert.equal((await post(item, b.cookie)).status, 409);
  const responses = await Promise.all([post(), post()]);
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 201]);
  const id = responses[0].data.id;
  assert.equal(responses[1].data.id, id);
  assert.equal((await post({ ...item, data: { ...item.data, duration: 45 } })).status, 409);
  await request(server, '/api/entries/' + id, 'DELETE', {}, a.cookie);
  assert.equal((await post()).data.replayed, true);
  for (const who of [a,b]) assert.equal((await request(server, '/api/state', 'GET', undefined, who.cookie)).data.entries.length, 0);
});

test('模型流被截断时不写入半条回答、不扣次，重新确认后正常完成', async t => {
  const dir = await mkdtemp(resolve(tmpdir(), 'xunlian-deltas-'));
  let complete = false;
  const mock = http.createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    assert.equal(JSON.parse(raw).stream, true);
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.write('data: {"choices":[{"delta":{"content":"示例"}}]}\n\n');
    res.end(complete ? 'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n' : '');
  });
  mock.listen(0, '127.0.0.1');
  await once(mock, 'listening');
  const server = await launch(dir, { AI_API_KEY: 'fake', AI_BASE_URL: 'http://127.0.0.1:' + mock.address().port });
  t.after(async () => {
    await server.close();
    await new Promise(resolve => mock.close(resolve));
    await rm(dir, { recursive: true, force: true });
  });
  const { cookie } = await register(server, 'stream@example.test');
  const state = async () => (await request(server, '/api/state', 'GET', undefined, cookie)).data;
  const before = await state();
  const id = await previewId(chatSnapshot(before, testDate), before.ownerId, (await request(server, '/api/config')).data.aiProviderName);
  async function send() {
    const res = await fetch(server.base + '/api/ai/chat', {
      method: 'POST', headers: { cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ stream: true, question: '测试', previewId: id, aiConsent: true })
    });
    assert.match(res.headers.get('content-type'), /ndjson/);
    return (await res.text()).trim().split('\n').map(line => JSON.parse(line));
  }
  const interrupted = await send();
  assert.equal(interrupted[0].delta, '示例');
  assert.ok(interrupted[1].error);
  assert.equal((await state()).messages.length, 0);
  assert.equal((await state()).usage.used, 0);
  complete = true;
  assert.equal((await send()).at(-1).result.answer, '示例');
  assert.equal((await state()).messages.length, 2);
  assert.equal((await state()).usage.used, 1);
});

async function withCoach(t, respond) {
  const dir = await mkdtemp(resolve(tmpdir(), 'xunlian-coach-'));
  const calls = [];
  const mock = http.createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const { messages } = JSON.parse(raw);
    calls.push(messages);
    const content = await respond(messages.at(-1).content);
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ choices: [{ message: { content } }] }));
  });
  mock.listen(0, '127.0.0.1');
  await once(mock, 'listening');
  const server = await launch(dir, {
    AI_API_KEY: 'mock', AI_PROVIDER_NAME: 'Mock', AI_MONTHLY_LIMIT: '10',
    AI_BASE_URL: 'http://127.0.0.1:' + mock.address().port
  });
  t.after(async () => {
    await server.close();
    await new Promise(r => mock.close(r));
    await rm(dir, { recursive: true, force: true });
  });
  const { cookie } = await register(server, 'user@example.test');
  const other = (await register(server, 'other@example.test')).cookie;
  const api = (path, method, body, session = cookie) => request(server, path, method, body, session);
  const read = async () => (await api('/api/state', 'GET')).data;
  return { calls, api, read, other };
}

test('会话预览绑定账户与会话，删除后不恢复在途回答、不退回已用额度', async t => {
  let removeDuringReply;
  const { calls, api, read, other } = await withCoach(t, async question => {
    if (question === 'pending') await removeDuringReply();
    return 'reply ' + question;
  });
  const original = (await read()).threads[0].id;
  const change = (method, id, title, cookie) => api('/api/threads', method, { id, title }, cookie);
  const second = (await change('POST')).data.selected;
  const fingerprint = async threadId => {
    const data = await read();
    return previewId(chatSnapshot({ ...data, threadId }, testDate), data.ownerId, 'Mock');
  };
  const send = async (threadId, question, token) => api('/api/ai/chat', 'POST', {
    threadId, question, aiConsent: true, previewId: token ?? await fingerprint(threadId)
  });
  assert.equal((await change('PUT', second, 'changed', other)).status, 409);
  assert.equal((await change('DELETE', second, '', other)).status, 409);
  assert.equal((await send(second, 'wrong', await fingerprint(original))).status, 409);
  assert.equal(calls.length, 0);
  assert.equal((await change('PUT', second, 'private title')).status, 200);
  assert.equal((await send(original, 'private A')).status, 200);
  assert.equal((await send(second, 'B')).status, 200);
  assert.equal((await send(second, 'continue')).status, 200);
  assert.deepEqual(calls.at(-1).slice(1).map(m => m.content), ['B', 'reply B', 'continue']);
  assert.doesNotMatch(JSON.stringify(calls.slice(1)), /private/);
  const data = (await api('/api/export', 'GET')).data;
  assert.equal(data.threads.find(item => item.id === second).title, 'private title');
  assert.equal(data.messages.length, 6);
  removeDuringReply = () => change('DELETE', second);
  assert.equal((await send(second, 'pending')).status, 502);
  const remaining = await read();
  assert.equal(remaining.usage.used, 3);
  assert.equal(remaining.messages.length, 2);
  assert.equal(remaining.threads.length, 1);
  assert.equal((await send(second, 'removed')).status, 409);
  await change('DELETE', original);
  assert.notEqual((await read()).threads[0].id, original);
  assert.deepEqual((await read()).messages, []);
});

test('计划与日历联动，AI 只调整未标记日期，复核数据后才发送和应用', async t => {
  let invalid = false;
  const { calls, api, read, other } = await withCoach(t, question => {
    const { settings, schedule } = JSON.parse(question);
    const sessions = settings.dates.map(date => ({
      date, title: schedule ? 'Revised' : 'Private workout', details: 'Private instructions', minutes: schedule ? 15 : 25
    }));
    if (invalid) sessions[0].date = testDate;
    return JSON.stringify({ sessions });
  });
  const [, tomorrow, later] = weekDates(testDate);
  const settings = { focus: '减脂', sport: '跑步', experience: '刚开始', equipment: '户外或球场', minutes: 30, dates: [testDate, later] };
  const generate = async (data, aiConsent = true) => {
    const active = data.plans.active;
    const snapshot = active ? adjustmentSnapshot(data.entries, active, testDate) : planSnapshot(data.entries, settings, testDate);
    return api('/api/ai/plan', 'POST', { settings, sourceId: active?.id, aiConsent,
      previewId: await previewId(snapshot, data.ownerId, 'Mock') });
  };
  const accept = ({ active, draft }) => api('/api/plan', 'PUT',
    { slot: 'draft', id: draft.id, activeId: active?.id ?? null, confirm: true, sessions: draft.sessions });
  const action = (id, date, fields, cookie) => api('/api/plan/session', 'PUT', { id, date, ...fields }, cookie);
  const first = (await accept((await generate(await read())).data.plans)).data.plans.active;
  const done = { status: 'done' };
  assert.equal((await action(first.id, testDate, done, other)).status, 409);
  assert.equal((await action(first.id, later, done)).status, 409);
  assert.equal((await action(first.id, testDate, { moveTo: later })).status, 409);
  const moved = (await action(first.id, later, { moveTo: tomorrow })).data.plans.active;
  assert.deepEqual(moved.settings.dates, [testDate, tomorrow]);
  assert.equal((await action(first.id, testDate, done)).status, 409);
  const skipped = (await action(moved.id, testDate, { status: 'skipped' })).data.plans.active;
  const undone = (await action(skipped.id, testDate, { status: 'unmarked' })).data.plans.active;
  const marked = (await action(undone.id, testDate, done)).data.plans.active;
  const stale = await read();
  assert.deepEqual(stale.entries, []);
  await api('/api/entries', 'POST', { kind: 'training', date: testDate,
    data: { type: '跑步', name: 'Private run', intensity: 3, duration: 33 } });
  await api('/api/entries', 'POST', { kind: 'recovery', date: testDate,
    data: { fatigue: 3, soreness: 2, pain: 'Private note' } });
  assert.equal((await generate(stale)).status, 409);
  assert.equal((await generate(await read(), false)).status, 400);
  assert.equal(calls.length, 1);
  invalid = true;
  assert.equal((await generate(await read())).status, 502);
  assert.equal((await read()).usage.used, 1);
  invalid = false;
  const preview = (await generate(await read())).data.plans;
  assert.deepEqual(preview.active, marked);
  const sent = JSON.parse(calls.at(-1).at(-1).content);
  assert.deepEqual(sent.settings.dates, [tomorrow]);
  assert.equal(sent.schedule[0].status, 'done');
  assert.equal(sent.days.at(-1).exerciseMinutes, 33);
  assert.equal(sent.days.at(-1).fatigue, 3);
  assert.doesNotMatch(JSON.stringify(sent), /Private|example.test/);
  const changed = (await accept(preview)).data.plans.active;
  assert.deepEqual(changed.sessions[0], marked.sessions[0]);
  assert.equal(changed.statuses[testDate], 'done');
  assert.equal(changed.sessions[1].minutes, 15);
  assert.equal((await read()).entries.length, 2);
  const pending = (await generate(await read())).data.plans;
  const newer = (await action(changed.id, testDate, { status: 'skipped' })).data.plans.active;
  assert.equal((await accept({ ...pending, active: newer })).status, 409);
  assert.deepEqual((await read()).plans.active, newer);
});

test('旧版数据库升级两次，原对话按账户保留且不会重复创建', async () => {
  const { initializeStorage } = await import('../lib/storage.mjs');
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,created_at TEXT);
      CREATE TABLE messages(id TEXT PRIMARY KEY,user_id TEXT,role TEXT,content TEXT,created_at TEXT);
      INSERT INTO users VALUES ('a','2026-12-01'),('b','2026-12-01'),('c','2026-12-01');
      INSERT INTO messages VALUES ('1','a','user','first','2026-12-01'),
        ('2','b','user','second','2026-12-02'),('3','a','assistant','answer','2026-12-03');`);
    initializeStorage(db);
    const original = db.prepare('SELECT * FROM chat_threads ORDER BY user_id').all();
    initializeStorage(db);
    assert.deepEqual(db.prepare('SELECT * FROM chat_threads ORDER BY user_id').all(), original);
    assert.equal(original.length, 3);
    const rows = db.prepare('SELECT m.content,t.user_id FROM messages m JOIN chat_threads t ON t.id=m.thread_id ORDER BY m.id').all();
    assert.deepEqual(rows.map(row => [row.content, row.user_id]), [['first','a'], ['second','b'], ['answer','a']]);
  } finally {
    db.close();
  }
});
