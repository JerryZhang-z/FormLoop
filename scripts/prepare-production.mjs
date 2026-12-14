import { readFile, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { parseEnv } from 'node:util';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
let local = {};
try { local = parseEnv(await readFile(resolve(root, '.env'), 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const template = await readFile(resolve(root, '.env.production.example'), 'utf8');
const values = { ...Object.fromEntries(['OPERATOR_NAME', 'OPERATOR_CONTACT', 'AI_API_KEY', 'AI_BASE_URL', 'AI_MODEL', 'AI_THINKING', 'AI_MAX_OUTPUT_TOKENS', 'AI_PROVIDER_NAME', 'AI_PRIVACY_URL'].filter(k => local[k]).map(k => [k, local[k]])), INVITE_CODE: randomBytes(18).toString('hex'), BACKUP_KEY: randomBytes(32).toString('hex') };
// Contact is a suggested sender; the user can replace it with another 163 mailbox.
if (local.OPERATOR_CONTACT?.endsWith('@163.com')) values.SMTP_USER = values.SMTP_FROM = local.OPERATOR_CONTACT;
const content = template.split('\n').map(line => {
  const key = line.split('=')[0];
  return Object.hasOwn(values, key) ? key + '=' + JSON.stringify(values[key]) : line;
}).join('\n');
try {
  await writeFile(resolve(root, '.env.production'), content, { flag: 'wx', mode: 0o600 });
  console.log('已生成私有 .env.production（不会覆盖现有文件）。请本机补齐域名、服务器地区、SMTP_PASSWORD 和 AI_PRIVACY_URL；不要分享文件或密钥。');
} catch (error) {
  if (error.code === 'EEXIST') console.log('.env.production 已存在，已保留现有配置。');
  else throw error;
}
