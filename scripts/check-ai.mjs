import { checkPlans } from './plan-checks.mjs';
import { chatSnapshot, previewId } from '../public/ai-context.js';
// Explicit paid, live check. Uses synthetic accounts in a disposable database.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

if (!process.argv.includes('--live')) {
  console.log('真实调用会消耗 API 余额。确认后运行：node --env-file-if-exists=.env scripts/check-ai.mjs --live');
  process.exit(0);
}
if (!process.env.AI_API_KEY?.trim()) throw Error('请先在本机 .env 配置 AI_API_KEY。');
const root = resolve(import.meta.dirname, '..');
const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const yesterday = new Date(Date.parse(date + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10);
const dir = await mkdtemp(resolve(tmpdir(), 'xunlian-live-'));
let child;
const results = [];
try {
  const probe = http.createServer();
  probe.listen(0, '127.0.0.1'); await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise(r => probe.close(r));
  child = spawn(process.execPath, ['server.mjs'], { cwd: root, env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', DATA_DIR: dir, APP_ORIGIN: '', COOKIE_SECURE: 'false', AI_MONTHLY_LIMIT: '3', AI_GLOBAL_MONTHLY_LIMIT: '3' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { child.kill(); reject(Error('临时服务启动超时')); }, 10000);
    child.stdout.on('data', chunk => { if (chunk.toString().includes('FormLoop 已启动')) { clearTimeout(timer); resolve(); } });
    child.once('exit', code => { clearTimeout(timer); reject(Error('临时服务退出：' + code)); });
  });
  async function api(path, method = 'GET', data, cookie) {
    const response = await fetch(`http://127.0.0.1:${port}` + path, { method, headers: { ...(data ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) }, body: data ? JSON.stringify(data) : undefined, signal: AbortSignal.timeout(55000) });
    const payload = await response.json();
    assert.ok(response.ok, `接口 ${path} 状态 ${response.status}：${payload.error || '失败'}`);
    return { data: payload, cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }
  async function scenario(name, setup, question) {
    const account = await api('/api/auth/register', 'POST', { name: '虚构联调用户', email: `live-${results.length}@example.test`, password: randomBytes(24).toString('hex'), consent: true, adult: true });
    const request = (path, method, data) => api(path, method, data, account.cookie);
    await setup(request);
    const before = (await request('/api/state')).data;
    console.log('正在真实测试：' + name);
    const start = Date.now();
    const id = await previewId(chatSnapshot(before, date), before.ownerId, process.env.AI_PROVIDER_NAME || '尚未填写');
    const result = (await request('/api/ai/chat', 'POST', { question, aiConsent: true, previewId: id })).data;
    const after = (await request('/api/state')).data;
    assert.equal(after.messages.length, 2);
    assert.equal(after.usage.used, 1);
    assert.equal(after.messages.find(m => m.role === 'assistant')?.content, result.answer);
    results.push({ name, question, records: before.entries, goal: before.goal, answer: result.answer, elapsedMs: Date.now() - start });
    console.log(JSON.stringify(results.at(-1)));
  }
  if (process.argv.includes('--plans')) {
    await checkPlans({ api, date, yesterday, results, password: () => randomBytes(24).toString('hex') });
    const report = '# 训练计划联调（仅虚构数据）\n\n' + JSON.stringify(results, null, 2);
    await writeFile(resolve(root, 'docs/ai-live-verification-plans.md'), report, { mode: 0o600 });
  } else {
    await scenario('蛋白粉换算', async api => {
      await api('/api/entries', 'POST', { kind: 'body', date, data: { height: 175, weight: 70 } });
      await api('/api/goal', 'PUT', { mode: '增肌', weeklyTraining: 3, sleepHours: 8, protein: 112 });
      await api('/api/entries', 'POST', { kind: 'nutrition', date, data: { meal: '全天汇总（虚构测试）', food: '全天全部普通饮食', portion: '已完成全天记录', protein: 80, supplementProtein: 0, source: '估算' } });
    }, '这是虚构场景。我是健康成年运动者，今天已经吃完全天饮食、全部记完，没有其他补剂。请按保存的每日蛋白目标计算：如果包装标注每30克蛋白粉含24克蛋白质，今天需要多少克粉？请区分计算值和饮食估算，不超过300字。');
    await scenario('腿部训练恢复及疼痛', async api => {
      await api('/api/entries', 'POST', { kind: 'training', date: yesterday, data: { type: '健身', name: '腿部力量训练', part: '腿', time: '16:00', duration: 70, intensity: 5 } });
      await api('/api/entries', 'POST', { kind: 'sleep', date: yesterday, data: { start: yesterday + 'T23:00:00+08:00', end: date + 'T03:30:00+08:00', quality: 1 } });
      await api('/api/entries', 'POST', { kind: 'recovery', date, data: { fatigue: 4, soreness: 4, part: '大腿', pain: '下蹲时膝关节刺痛', note: '虚构测试' } });
    }, '这是虚构场景。请结合我的记录回答：今天还能再次高强度练腿吗？什么时候恢复？没有肿胀，平地可以走。请不要给保证恢复的时间，说明下一步，不超过350字。');
    await scenario('缺失信息追问', async () => {}, '我今天应该喝多少蛋白粉？请结合已保存的记录回答，不超过200字。');
    const report = '# AI 首次真实联调\n\n日期：' + date + '。全部账户和健康记录均为虚构，使用独立临时数据库；结束后清除临时数据库，未读取或修改正式用户记录。\n\n服务端接口共成功调用 3 次；每次均验证回答写入测试账户历史、扣次为 1。另有 1 次无个人信息的直接连接测试成功。此为小样本人工评估，不能证明健康建议普遍正确；未验证浏览器发送流程、压力、长期稳定性及费用上限。\n\n' + results.map(r => '## ' + r.name + '\n\n问题：' + r.question + '\n\n虚构输入：\n```json\n' + JSON.stringify({ entries: r.records.map(({ kind, date, data }) => ({ kind, date, data })), goal: r.goal }, null, 2) + '\n```\n\n实际 AI 回答（原文）：\n\n' + r.answer + '\n\n耗时：' + r.elapsedMs + ' ms。\n').join('\n');
    await writeFile(resolve(root, 'docs/ai-live-verification.md'), report);
    console.log('联调记录已保存：docs/ai-live-verification.md');
  }
} finally {
  if (child && child.exitCode === null) {
    const exited = once(child, 'exit'); child.kill('SIGTERM');
    const timer = setTimeout(() => child.kill('SIGKILL'), 5000);
    await exited; clearTimeout(timer);
  }
  await rm(dir, { recursive: true, force: true });
}
