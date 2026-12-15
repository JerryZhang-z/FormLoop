import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { readFile, writeFile, rename, rm, lstat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

const target = resolve(import.meta.dirname, '..', '.env.production');
if (!process.stdin.isTTY) {
  console.error('请双击“配置邮箱授权码.command”，在本机终端中填写。');
  process.exit(1);
}
console.log('FormLoop · 循练 · 配置 163 邮箱授权码\n');
console.log('请先在 163 邮箱撤销已发到聊天评论中的旧授权码，生成新的授权码。');
console.log('输入时不会显示字符，这是正常现象；不需要在聊天中填写。');
const hiddenOutput = new Writable({ write(_chunk, _encoding, done) { done(); } });
const reader = createInterface({ input: process.stdin, output: hiddenOutput, terminal: true, historySize: 0 });
reader.on('SIGINT', () => { reader.close(); console.log('\n已取消，没有修改配置。'); process.exit(0); });
let temporary;
try {
  process.stdout.write('\n请粘贴新的授权码，然后按回车：');
  const secret = (await new Promise(resolve => reader.question('', resolve))).trim();
  reader.close(); console.log();
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(secret)) throw Error('授权码格式不符合要求，未保存。请复制 163 生成的完整客户端授权码。');
  const info = await lstat(target);
  if (info.isSymbolicLink() || !info.isFile()) throw Error('配置路径不是普通文件，未保存。');
  const existing = await readFile(target, 'utf8');
  const lines = existing.split('\n');
  let found = false;
  const updated = lines.map(line => {
    if (!/^\s*SMTP_PASSWORD\s*=/.test(line)) return line;
    if (found) return '';
    found = true; return `SMTP_PASSWORD=${secret}`;
  });
  if (!found) updated.push(`SMTP_PASSWORD=${secret}`);
  temporary = target + '.' + randomUUID() + '.tmp';
  await writeFile(temporary, updated.join('\n').replace(/\n*$/, '\n'), { flag: 'wx', mode: 0o600 });
  await rename(temporary, target); temporary = null;
  console.log('已保存邮箱授权码。其他配置保持原样，文件仅允许当前用户读写。');
  console.log('尚未发送测试邮件，也未部署公网。');
} catch (error) {
  reader.close();
  console.error('未能保存：' + (error.code || error.message)); process.exitCode = 1;
} finally { if (temporary) await rm(temporary, { force: true }); }
