import { planSnapshot } from '../public/plan.js';
import { chatSnapshot, previewId } from '../public/ai-context.js';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const cli = process.env.WRANGLER_CLI;
if (!cli) throw new Error('Set WRANGLER_CLI to the installed wrangler.js path.');
const project = new URL('../', import.meta.url);
const temp = await mkdtemp(join(tmpdir(), 'xunlian-worker-test-'));
const codes = new Map();
let aiCalls = 0;
const upstream = createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const input = JSON.parse(Buffer.concat(chunks).toString());
  if (req.url === '/email') {
    codes.set(input.email, input.code);
    res.writeHead(204).end();
    return;
  }
  aiCalls++;
  if (input.messages.at(-1).content.startsWith('{')) {
    const { settings } = JSON.parse(input.messages.at(-1).content);
    const sessions = settings.dates.map(date => ({ date, title: '模拟', minutes: 15, details: '仅用于本地测试' }));
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ sessions }) } }] }));
    return;
  }
  assert.match(input.messages[0].content, /假数据跑步/);
  assert.equal(input.stream, true);
  res.setHeader('Content-Type', 'text/event-stream');
  res.write('data: {"choices":[{"delta":{"content":"模拟回答"}}]}\n\n');
  res.end('data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n');
});
let child, output = '';
try {
  upstream.listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  const mock = 'http://127.0.0.1:' + upstream.address().port;
  for (const entry of ['lib', 'public']) await cp(new URL(entry, project), join(temp, entry), { recursive: true });
  const worker = await readFile(new URL('worker.mjs', project), 'utf8');
  await writeFile(join(temp, 'worker.mjs'), worker.replace('./lib/mail.mjs', './mock-mail.mjs'));
  await writeFile(join(temp, 'mock-mail.mjs'), `
    export const mailConfigured = () => true;
    export async function sendCode(input) {
      const response = await fetch(${JSON.stringify(mock + '/email')}, { method: 'POST', body: JSON.stringify(input) });
      if (!response.ok) throw new Error('Mock mail failed');
    }
  `);
  const config = JSON.parse(await readFile(new URL('wrangler.jsonc', project), 'utf8'));
  assert.equal(config.vars.REGISTRATION_MODE, 'open');
  Object.assign(config.vars, {
    AI_BASE_URL: mock, AI_API_KEY: 'mock-key',
    OPERATOR_NAME: '本地测试', OPERATOR_CONTACT: 'example@example.test', AI_MONTHLY_LIMIT: '1'
  });
  await writeFile(join(temp, 'wrangler.jsonc'), JSON.stringify(config));
  const port = 8792;
  async function startWorker() {
    output = '';
    child = spawn(process.execPath, [cli, 'dev', '--local', '--ip', '127.0.0.1', '--port', String(port)], {
      cwd: temp, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' }
    });
    for (const pipe of [child.stdout, child.stderr]) pipe.on('data', chunk => { output += chunk; });
    for (let i = 0; i < 80 && !output.includes('Ready on'); i++) {
      if (child.exitCode !== null) throw new Error('Wrangler exited during startup.');
      await sleep(250);
    }
    assert.match(output, /Ready on/);
  }
  await startWorker();
  const base = 'http://127.0.0.1:' + port;
  async function api(route, { method = 'GET', body, cookie, origin = base } = {}) {
    const response = await fetch(base + route, {
      method, headers: { Origin: origin, ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    if (response.headers.get('content-type')?.includes('ndjson')) {
      const events = (await response.text()).trim().split('\n').map(line => JSON.parse(line));
      assert.equal(events[0].delta, '模拟回答');
      assert.equal(events.at(-1).result.answer, '模拟回答');
      return { status: response.status, data: events.at(-1).result };
    }
    return { status: response.status, data: await response.json(), cookie: response.headers.get('Set-Cookie') };
  }
  assert.equal((await fetch(base + '/')).status, 200);
  assert.equal((await api('/api/health')).status, 200);
  const manifest = await fetch(base + '/manifest.webmanifest');
  assert.match(manifest.headers.get('content-type'), /application\/(manifest\+)?json/);
  assert.equal((await manifest.json()).display, 'standalone');
  assert.match((await fetch(base + '/icon-512.png')).headers.get('content-type'), /image\/png/);
  for (const script of ['/sw.js', '/progress-view.js', '/mobile.js']) {
    assert.match((await fetch(base + script)).headers.get('content-type'), /javascript/);
  }
  assert.equal((await api('/api/auth/email-code', { method: 'POST', origin: 'https://invalid.example', body: {} })).status, 403);
  const password = 'test-only-passphrase';
  const registrationConfig = (await api('/api/config')).data;
  assert.equal(registrationConfig.inviteRequired, false);
  assert.equal(registrationConfig.emailVerificationRequired, true);
  async function register(email) {
    const sent = await api('/api/auth/email-code', { method: 'POST', body: { email, purpose: 'register' } });
    assert.equal(sent.status, 200, JSON.stringify(sent.data));
    const body = { email, password, name: '虚构用户', consent: true, adult: true };
    const missingCode = await api('/api/auth/register', { method: 'POST', body });
    assert.equal(missingCode.status, 400);
    assert.match(missingCode.data.error, /验证码/);
    const registered = await api('/api/auth/register', {
      method: 'POST', body: { ...body, emailCode: codes.get(email) }
    });
    assert.equal(registered.status, 201, JSON.stringify(registered.data));
    assert.match(registered.cookie, /; Secure/);
    assert.equal(registered.data.user.role, 'user');
    return registered.cookie.split(';')[0];
  }
  const cookie = await register('one@example.test');
  const other = await register('two@example.test');
  const entry = await api('/api/entries', {
    method: 'POST', cookie, body: { saveFavorite: true, kind: 'training', date: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date()), data: { type: '跑步', name: '假数据跑步', intensity: 2, duration: 30 } }
  });
  assert.equal(entry.status, 201, JSON.stringify(entry.data));
  assert.equal((await api('/api/state', { cookie: other })).data.entries.length, 0);
  assert.deepEqual((await api('/api/state', { cookie: other })).data.favorites, []);
  const favorite = (await api('/api/state', {cookie})).data.favorites[0];
  assert.equal(favorite.data.duration, 30);
  assert.equal((await api('/api/favorites/' + favorite.id, { method: 'DELETE', cookie: other, body: {} })).status, 404);
  assert.equal((await api('/api/admin/users', { cookie })).status, 403);
  const login = await api('/api/auth/login', { method: 'POST', body: { email: 'one@example.test', password } });
  assert.equal(login.status, 200, JSON.stringify(login.data));
  assert.equal((await api('/api/state', { cookie: login.cookie.split(';')[0] })).data.entries.length, 1);
  const state = (await api('/api/state', { cookie })).data;
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date());
  const rest = '2024-02-29';
  const marked = await api('/api/rest-days', { method: 'PUT', cookie, body: { date: rest } });
  assert.deepEqual(marked.data.restDays, [rest]);
  assert.deepEqual((await api('/api/state', { cookie: other })).data.restDays, []);
  const id = await previewId(chatSnapshot(state, day), state.ownerId, config.vars.AI_PROVIDER_NAME);
  const chat = () => api('/api/ai/chat', { method: 'POST', cookie, body: { question: '如何安排训练？', stream: true, aiConsent: true, previewId: id } });
  const replies = await Promise.all([chat(), chat()]);
  assert.deepEqual(replies.map(r => r.status).sort(), [200, 429]);
  assert.equal(aiCalls, 1);
  assert.equal((await api('/api/state', { cookie })).data.messages.length, 2);
  const settings = { focus: '增肌', sport: '健身', experience: '刚开始', equipment: '徒手', minutes: 30, dates: [day] };
  const otherState = (await api('/api/state', { cookie: other })).data;
  const proof = await previewId(planSnapshot([], settings, day), otherState.ownerId, config.vars.AI_PROVIDER_NAME);
  const generated = await api('/api/ai/plan', { method: 'POST', cookie: other,
    body: { settings, aiConsent: true, previewId: proof } });
  assert.equal(generated.status, 200);
  const { draft } = generated.data.plans;
  const saved = await api('/api/plan', { method: 'PUT', cookie: other,
    body: { slot: 'draft', id: draft.id, confirm: true, activeId: null, sessions: draft.sessions } });
  assert.equal(saved.status, 200);
  const stopped = once(child, 'exit');
  child.kill('SIGTERM');
  await stopped;
  await startWorker();
  const persisted = await api('/api/state', { cookie });
  assert.equal(persisted.data.plans.active, null);
  assert.deepEqual((await api('/api/state', { cookie: other })).data.plans, saved.data.plans);
  assert.deepEqual(persisted.data.restDays, [rest]);
  assert.equal(persisted.data.entries.length, 1);
  assert.equal(persisted.data.messages.length, 2);
  assert.equal(persisted.data.favorites[0].id, favorite.id);
  const removed = await api('/api/favorites/' + favorite.id, { method: 'DELETE', cookie, body: {} });
  assert.equal(removed.status, 200);
  assert.deepEqual(removed.data.favorites, []);
  assert.equal((await api('/api/state', { cookie })).data.entries.length, 1);
  console.log('Cloudflare 本地运行通过：首页、同源限制、免邀请注册、邮箱验证码与登录、记录、休息日与收藏隔离、重启持久化、管理员权限、AI 计划、上下文与并发额度。');
} catch (error) {
  console.error(output.split('\n').filter(line => /\[xunlian\]|Error|ERROR/.test(line)).slice(-16).join('\n'));
  throw error;
} finally {
  if (child && child.exitCode === null) {
    const exited = once(child, 'exit');
    child.kill('SIGTERM');
    await exited;
  }
  await new Promise(resolve => upstream.close(resolve));
  await rm(temp, { recursive: true, force: true });
}
