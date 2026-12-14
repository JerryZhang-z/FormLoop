import { resolve, sep } from 'node:path';
import { mailConfigured } from './mail.mjs';

export function productionErrors(env = process.env, root = process.cwd()) {
  if (env.NODE_ENV !== 'production') return [];
  const errors = [];
  let origin;
  try { origin = new URL(env.APP_ORIGIN); } catch {}
  if (!origin || origin.protocol !== 'https:' || origin.origin !== env.APP_ORIGIN || origin.username || origin.password) errors.push('APP_ORIGIN 必须是完整 HTTPS 来源，不带末尾斜杠。');
  if (!env.DEPLOY_DOMAIN || origin?.host !== env.DEPLOY_DOMAIN) errors.push('DEPLOY_DOMAIN 必须与 APP_ORIGIN 中的域名一致，不带协议或路径。');
  if (env.COOKIE_SECURE !== 'true') errors.push('生产环境必须设置 COOKIE_SECURE=true。');
  if (env.REGISTRATION_MODE !== 'invite' || (env.INVITE_CODE || '').length < 16) errors.push('试用环境必须开启邀请注册，并设置至少 16 位随机 INVITE_CODE。');
  if (env.REQUIRE_EMAIL_VERIFICATION !== 'true' || !mailConfigured(env)) errors.push('生产环境必须配置 TLS SMTP 并启用邮箱验证。');
  for (const key of ['OPERATOR_NAME', 'OPERATOR_CONTACT', 'STORAGE_LOCATION', 'AI_PROVIDER_NAME', 'AI_PRIVACY_URL', 'MAIL_PROVIDER_NAME']) if (!env[key]?.trim()) errors.push(`请填写 ${key}。`);
  try { if (new URL(env.AI_PRIVACY_URL).protocol !== 'https:') throw Error(); } catch { errors.push('AI_PRIVACY_URL 必须使用 HTTPS。'); }
  const privateDirs = ['DATA_DIR', 'BACKUP_DIR'];
  const publicDir = resolve(root, 'public');
  for (const key of privateDirs) {
    const dir = resolve(env[key] || (key === 'DATA_DIR' ? 'data' : 'backups'));
    if (dir === publicDir || dir.startsWith(publicDir + sep)) errors.push(`${key} 不得位于 public 下。`);
  }
  if (!/^[a-fA-F0-9]{64}$/.test(env.BACKUP_KEY || '')) errors.push('BACKUP_KEY 需要是 32 字节随机密钥（64 位十六进制）。');
  return errors;
}
