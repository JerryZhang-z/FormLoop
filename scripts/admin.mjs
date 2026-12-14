import { DatabaseSync } from 'node:sqlite';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { randomUUID, randomBytes, createHash } from 'node:crypto';

const [action, email] = process.argv.slice(2);
if (!['promote', 'demote', 'reset'].includes(action) || !email) {
  console.error('用法：node --env-file-if-exists=.env scripts/admin.mjs promote|demote|reset 已注册邮箱');
  process.exit(1);
}
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const path = resolve(process.env.DATA_DIR || resolve(root, 'data'), 'xunlian.db');
if (!existsSync(path)) { console.error('请先启动网站并注册账户。'); process.exit(1); }
const db = new DatabaseSync(path);
db.exec('PRAGMA foreign_keys=ON;');
const user = db.prepare('SELECT id FROM users WHERE email=?').get(email.trim().toLowerCase());
if (!user) { console.error('未找到该已注册账户。'); db.close(); process.exit(1); }
if (action === 'reset') {
  const token = randomBytes(32).toString('hex');
  db.prepare('DELETE FROM password_resets WHERE user_id=?').run(user.id);
  db.prepare('INSERT INTO password_resets VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'), user.id, Date.now() + 30 * 60_000);
  db.prepare('INSERT INTO audit VALUES(?,?,?,?,?)').run(randomUUID(), 'local-server-operator', user.id, 'issue_password_reset', new Date().toISOString());
  db.close();
  console.log('一次性密码重置令牌（30 分钟有效）：\n' + token + '\n核实用户身份后，通过私密渠道交给对应用户，在登录页“重置密码”填写。不要公开或保存到 Git。');
  process.exit(0);
}
const role = action === 'promote' ? 'admin' : 'user';
db.prepare('UPDATE users SET role=? WHERE id=?').run(role, user.id);
db.prepare('INSERT INTO audit VALUES(?,?,?,?,?)').run(randomUUID(), 'local-server-operator', user.id, action + '_admin', new Date().toISOString());
db.close();
console.log(action === 'promote' ? '管理员权限已授予，刷新页面后生效。' : '管理员权限已移除。');
