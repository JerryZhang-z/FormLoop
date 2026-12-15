import { DurableObject } from 'cloudflare:workers';
import { createHash } from 'node:crypto';
import { createApi, setSecurityHeaders } from './lib/api.mjs';
import { initializeStorage, pruneExpiredPrivateData } from './lib/storage.mjs';
import { mailConfigured, sendCode } from './lib/mail.mjs';

function sqliteAdapter(sql) {
  return {
    exec: query => sql.exec(query),
    prepare: query => ({
      get: (...parameters) => sql.exec(query, ...parameters).toArray()[0],
      all: (...parameters) => sql.exec(query, ...parameters).toArray(),
      run: (...parameters) => ({ changes: sql.exec(query, ...parameters).rowsWritten })
    })
  };
}

function apiResponse(ctx) {
  const headers = new Headers();
  return {
    setHeader(name, value) { headers.set(name, value); },
    writeHead(status, fields) {
      this.status = status;
      for (const [name, value] of Object.entries(fields)) headers.set(name, value);
    },
    stream(run) {
      const encoder = new TextEncoder();
      let cancelled = false;
      const body = new ReadableStream({
        start(controller) {
          const done = run(line => {
            if (!cancelled) controller.enqueue(encoder.encode(line));
          }).finally(() => { if (!cancelled) controller.close(); });
          ctx.waitUntil(done);
        },
        cancel() { cancelled = true; }
      });
      this.response = new Response(body, { headers });
    },
    end(payload) { this.response = new Response(payload, { status: this.status, headers }); }
  };
}

// Older deployments stay invite-only until the operator explicitly opts in.
function registrationMode(env) {
  return env.REGISTRATION_MODE === 'open' ? 'open' : 'invite';
}

function ready(env) {
  return mailConfigured(env)
    && Boolean(env.AI_API_KEY?.trim())
    && (registrationMode(env) === 'open' || (env.INVITE_CODE?.length || 0) >= 16)
    && Boolean(env.OPERATOR_NAME?.trim() && env.OPERATOR_CONTACT?.trim());
}

export class XunlianStore extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.db = sqliteAdapter(ctx.storage.sql);
    initializeStorage(this.db);
    this.db.exec('CREATE TABLE IF NOT EXISTS request_limits(id TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires_at INTEGER NOT NULL)');
    this.nextCleanup = 0;
    this.app = createApi({
      db: this.db,
      transaction: callback => ctx.storage.transactionSync(callback),
      env: {
        ...env,
        CLOUD_STORAGE: 'true',
        COOKIE_SECURE: 'true',
        REQUIRE_EMAIL_VERIFICATION: 'true',
        REGISTRATION_MODE: registrationMode(env),
        STORAGE_LOCATION: 'Cloudflare 全球网络的托管数据库'
      },
      mailConfigured,
      sendCode,
      limitRequest: (req, category, max) => this.limit(req, category, max)
    });
  }

  limit(req, category, max) {
    const client = req.headers['cf-connecting-ip'] || 'unknown';
    const id = createHash('sha256').update(category + ':' + client).digest('hex');
    const now = Date.now();
    const result = this.db.prepare(`
      INSERT INTO request_limits(id, hits, expires_at) VALUES(?, 1, ?)
      ON CONFLICT(id) DO UPDATE SET
        hits = CASE WHEN expires_at <= ? THEN 1 ELSE min(hits + 1, ?) END,
        expires_at = CASE WHEN expires_at <= ? THEN excluded.expires_at ELSE expires_at END
      RETURNING hits
    `).get(id, now + 15 * 60_000, now, max + 1, now);
    if (result.hits > max) throw this.app.problem(429, '操作过于频繁，请稍后再试。');
  }

  async fetch(request) {
    const res = apiResponse(this.ctx);
    setSecurityHeaders(res);
    const url = new URL(request.url);
    try {
      if (!ready(this.env)) throw this.app.problem(503, '线上试用配置尚未完成。');
      if (request.method !== 'GET' && request.headers.get('Origin') !== url.origin) {
        throw this.app.problem(403, '请求来源不正确。');
      }
      const now = Date.now();
      if (now >= this.nextCleanup) {
        pruneExpiredPrivateData(this.db);
        this.db.prepare('DELETE FROM request_limits WHERE expires_at<=?').run(now);
        this.nextCleanup = now + 300_000;
      }
      const req = {
        method: request.method,
        headers: { ...Object.fromEntries(request.headers), host: url.host, origin: undefined },
        [Symbol.asyncIterator]: () => (request.body || [])[Symbol.asyncIterator]?.()
          ?? (async function* () {})()
      };
      await this.app.api(req, res, url.pathname);
    } catch (error) {
      this.app.json(res, error.status || 500, { code: error.status ? error.code : undefined, error: error.status ? error.message : '服务器暂时无法处理请求，请稍后重试。' });
      if (!error.status) console.error('[xunlian]', error.name, error.code || '', url.pathname);
    }
    return res.response;
  }
}

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.protocol !== 'https:' && !local) {
      if (!['GET', 'HEAD'].includes(request.method)) {
        return Response.json({ error: '请通过 HTTPS 访问 FormLoop · 循练。' }, { status: 403 });
      }
      url.protocol = 'https:';
      return Response.redirect(url, 308);
    }
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    return env.STORE.get(env.STORE.idFromName('xunlian-trial-v1')).fetch(request);
  }
};
