import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { resolve, dirname, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mailConfigured, sendCode } from './lib/mail.mjs';
import { productionErrors } from './lib/production-config.mjs';
import { createApi, setSecurityHeaders } from './lib/api.mjs';
import { initializeStorage, pruneExpiredPrivateData } from './lib/storage.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const configErrors = productionErrors(process.env, root);
if (configErrors.length) { console.error('生产配置未完成：\n' + configErrors.join('\n')); process.exit(1); }
const dataDir = resolve(process.env.DATA_DIR || resolve(root, 'data'));
await mkdir(dataDir, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(resolve(dataDir, 'xunlian.db'));
db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
initializeStorage(db);
pruneExpiredPrivateData(db);
setInterval(() => pruneExpiredPrivateData(db), 300000).unref();

function transaction(callback) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = callback();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
const { api, json, problem } = createApi({ db, transaction, env: process.env, mailConfigured, sendCode });

const mime = { '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
const server = http.createServer(async (req, res) => {
  setSecurityHeaders(res);
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path.startsWith('/api/')) return await api(req, res, path);
    if (!['GET', 'HEAD'].includes(req.method)) throw problem(405, '不支持的请求方法。');
    let filename = resolve(root, 'public', '.' + decodeURIComponent(path === '/' ? '/index.html' : path));
    if (!filename.startsWith(resolve(root, 'public') + sep)) throw problem(403, '禁止访问。');
    try { if (!(await stat(filename)).isFile()) throw Error(); } catch { throw problem(404, '页面不存在。'); }
    res.writeHead(200, { 'Content-Type': mime[extname(filename)] || 'application/octet-stream' });
    res.end(req.method === 'HEAD' ? undefined : await readFile(filename));
  } catch (error) {
    if (!res.headersSent) json(res, error.status || 500, { code: error.status ? error.code : undefined, error: error.status ? error.message : '服务器暂时无法处理请求，请稍后重试。' });
    else res.end();
    if (!error.status) console.error('[request error]', error.name, error.code || '');
  }
});
const port = Number(process.env.PORT) || 4173;
server.on('error', error => { console.error(`服务器启动失败：${error.code === 'EADDRINUSE' ? '端口已被占用，请停止旧服务或修改 PORT。' : error.code === 'EPERM' ? '当前环境不允许监听本机端口，请在终端运行或允许本机预览。' : error.code}`); db.close(); process.exit(1); });
server.listen(port, process.env.HOST || '127.0.0.1', () => console.log(`FormLoop 已启动：http://${process.env.HOST || '127.0.0.1'}:${port}\n数据库保存在本机 data/；公网部署前请阅读 README.md。`));
function stop() { server.close(() => { db.close(); process.exit(0); }); }
process.on('SIGTERM', stop); process.on('SIGINT', stop);
