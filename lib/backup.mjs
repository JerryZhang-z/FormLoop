import { DatabaseSync, backup } from 'node:sqlite';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, mkdtemp, rm, appendFile, readdir, stat, open } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pipeline } from 'node:stream/promises';

const magic = Buffer.from('XLB01');
function keyBytes(key) {
  if (!/^[a-f\d]{64}$/i.test(key || '')) throw Error('请配置 64 位十六进制 BACKUP_KEY。');
  return Buffer.from(key, 'hex');
}
export async function createBackup(dataDir, backupDir, key) {
  const secret = keyBytes(key);
  await mkdir(backupDir, { recursive: true, mode: 0o700 });
  const temporary = await mkdtemp(join(backupDir, '.snapshot-'));
  const snapshot = join(temporary, 'snapshot.db');
  const name = 'xunlian-' + new Date().toISOString().replace(/[:.]/g, '-') + '-' + randomBytes(3).toString('hex') + '.enc';
  const output = join(backupDir, name);
  let source;
  try {
    source = new DatabaseSync(resolve(dataDir, 'xunlian.db'), { readOnly: true });
    await backup(source, snapshot);
    source.close(); source = null;
    const clean = new DatabaseSync(snapshot);
    try {
      // A restored backup must never revive login sessions or old verification codes.
      for (const table of ['sessions', 'password_resets', 'email_codes']) {
        if (clean.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table)) clean.exec(`DELETE FROM ${table}`);
      }
    } finally { clean.close(); }
    const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', secret, iv);
    cipher.setAAD(magic);
    const stream = createWriteStream(output, { flags: 'wx', mode: 0o600 });
    stream.write(Buffer.concat([magic, iv]));
    await pipeline(createReadStream(snapshot), cipher, stream);
    await appendFile(output, cipher.getAuthTag());
    return output;
  } catch (error) { await rm(output, { force: true }); throw error; }
  finally { source?.close(); await rm(temporary, { recursive: true, force: true }); }
}
export async function pruneBackups(backupDir) {
  const cutoff = Date.now() - 7 * 86400000;
  for (const name of await readdir(backupDir)) {
    if (!/^xunlian-[\w-]+\.enc$/.test(name) && !/^\.snapshot-[\w-]+$/.test(name)) continue;
    const path = join(backupDir, name), info = await stat(path);
    if (info.mtimeMs < cutoff) await rm(path, { recursive: info.isDirectory(), force: true });
  }
}
export async function restoreBackup(input, destinationDir, key) {
  const secret = keyBytes(key), info = await stat(input);
  if (info.size < 34) throw Error('备份格式不正确。');
  const handle = await open(input, 'r');
  const header = Buffer.alloc(17), tag = Buffer.alloc(16);
  try { await handle.read(header, 0, 17, 0); await handle.read(tag, 0, 16, info.size - 16); } finally { await handle.close(); }
  if (!header.subarray(0, 5).equals(magic)) throw Error('备份格式不正确。');
  // Refuse existing directories: restoring is an explicit offline operation.
  await mkdir(destinationDir, { mode: 0o700 });
  const output = join(destinationDir, 'xunlian.db');
  try {
    const decipher = createDecipheriv('aes-256-gcm', secret, header.subarray(5));
    decipher.setAAD(magic); decipher.setAuthTag(tag);
    await pipeline(createReadStream(input, { start: 17, end: info.size - 17 }), decipher, createWriteStream(output, { flags: 'wx', mode: 0o600 }));
    const db = new DatabaseSync(output);
    try {
      if (db.prepare('PRAGMA quick_check').get().quick_check !== 'ok') throw Error('数据库完整性检查失败。');
      for (const table of ['sessions', 'password_resets', 'email_codes']) if (db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table)) db.exec(`DELETE FROM ${table}`);
      if (db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='ai_requests'").get()) db.exec("UPDATE ai_requests SET status='failed' WHERE status='pending'");
    } finally { db.close(); }
    return output;
  } catch (error) { await rm(destinationDir, { recursive: true, force: true }); throw error; }
}
