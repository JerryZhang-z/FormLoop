import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import { mkdtemp, mkdir, rm, readFile, writeFile, readdir, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createBackup, restoreBackup, pruneBackups } from '../lib/backup.mjs';
import { productionErrors } from '../lib/production-config.mjs';

test('在线 WAL 备份加密、完整性、拒绝覆盖与七天保留', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'xunlian-backup-test-')); t.after(() => rm(dir, { recursive: true, force: true }));
  const dataDir = join(dir, 'data'), backupDir = join(dir, 'backups'); await mkdir(dataDir);
  const db = new DatabaseSync(join(dataDir, 'xunlian.db')); t.after(() => db.close());
  db.exec("PRAGMA journal_mode=WAL; CREATE TABLE entries(content TEXT); INSERT INTO entries VALUES('synthetic-health-only'); CREATE TABLE sessions(token TEXT); INSERT INTO sessions VALUES('synthetic-session');");
  const key = randomBytes(32).toString('hex');
  const file = await createBackup(dataDir, backupDir, key);
  const bytes = await readFile(file); assert.ok(!bytes.includes(Buffer.from('synthetic-health-only')));
  const destination = join(dir, 'restored'); await restoreBackup(file, destination, key);
  const restored = new DatabaseSync(join(destination, 'xunlian.db'));
  assert.equal(restored.prepare('SELECT content FROM entries').get().content, 'synthetic-health-only'); assert.equal(restored.prepare('SELECT count(*) n FROM sessions').get().n, 0); restored.close();
  await assert.rejects(restoreBackup(file, destination, key));
  await assert.rejects(restoreBackup(file, join(dir, 'wrong-key'), randomBytes(32).toString('hex')));
  const tampered = join(dir, 'tampered.enc'); bytes[30] ^= 1; await writeFile(tampered, bytes);
  await assert.rejects(restoreBackup(tampered, join(dir, 'tampered-output'), key));
  assert.ok(!(await readdir(dir)).includes('tampered-output'));
  const unrelated = join(backupDir, 'do-not-delete.txt'); await writeFile(unrelated, 'keep');
  const old = new Date(Date.now() - 8 * 86400000); await utimes(file, old, old); await utimes(unrelated, old, old);
  await pruneBackups(backupDir); assert.deepEqual(await readdir(backupDir), ['do-not-delete.txt']);
});

test('生产启动拒绝缺失 HTTPS、邮件、邀请、隐私与备份配置', () => {
  assert.deepEqual(productionErrors({}), []);
  assert.ok(productionErrors({ NODE_ENV: 'production' }).length >= 8);
  const env = { NODE_ENV: 'production', APP_ORIGIN: 'https://fitness.example.test', COOKIE_SECURE: 'true', REGISTRATION_MODE: 'invite', INVITE_CODE: 'random-test-invite-1234', REQUIRE_EMAIL_VERIFICATION: 'true', SMTP_HOST: 'smtp.example.test', SMTP_USER: 'mail@example.test', SMTP_PASSWORD: 'fake-only', SMTP_FROM: 'mail@example.test', OPERATOR_NAME: 'Test', OPERATOR_CONTACT: 'mail@example.test', STORAGE_LOCATION: 'test server', AI_PROVIDER_NAME: 'test provider', AI_PRIVACY_URL: 'https://example.test/privacy', MAIL_PROVIDER_NAME: 'local test', BACKUP_KEY: 'a'.repeat(64) };
  env.DEPLOY_DOMAIN = 'fitness.example.test';
  assert.deepEqual(productionErrors(env), []);
  assert.ok(productionErrors({ ...env, COOKIE_SECURE: 'false' }).length);
  assert.ok(productionErrors({ ...env, DATA_DIR: join(process.cwd(), 'public', 'data') }).length);
  assert.ok(productionErrors({ ...env, APP_ORIGIN: 'http://fitness.example.test' }).length);
});
