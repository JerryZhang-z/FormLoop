import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createBackup, pruneBackups, restoreBackup } from '../lib/backup.mjs';

const dataDir = resolve(process.env.DATA_DIR || 'data');
const backupDir = resolve(process.env.BACKUP_DIR || 'backups');
async function run() {
  const path = await createBackup(dataDir, backupDir, process.env.BACKUP_KEY);
  await pruneBackups(backupDir);
  const db = new DatabaseSync(resolve(dataDir, 'xunlian.db'));
  try {
    db.exec('PRAGMA busy_timeout=5000');
    db.prepare('DELETE FROM audit WHERE created_at<?').run(new Date(Date.now() - 30 * 86400000).toISOString());
    db.prepare('DELETE FROM email_codes WHERE expires_at<?').run(Date.now());
  } finally { db.close(); }
  console.log('已创建加密备份：' + path);
}
try {
  if (process.argv[2] === 'restore') {
    if (!process.argv[3] || !process.argv[4]) throw Error('用法：backup.mjs restore 备份文件 新的恢复目录');
    console.log('已解密到新目录，尚未替换线上数据：' + await restoreBackup(resolve(process.argv[3]), resolve(process.argv[4]), process.env.BACKUP_KEY));
  } else if (process.argv.includes('--daily')) {
    // Wait for application initialization. Failures are visible and retry hourly.
    const loop = async () => { try { await run(); return 86400000; } catch { console.error('备份失败，请检查磁盘、配置和应用状态。'); return 3600000; } };
    const tick = async () => setTimeout(tick, await loop());
    setTimeout(tick, 60000);
  } else await run();
} catch (error) { console.error('备份操作未完成：' + (error.code || error.message)); process.exitCode = 1; }
