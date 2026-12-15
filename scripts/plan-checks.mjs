// Use only synthetic data. The local harness creates a fresh account per scenario.
import assert from 'node:assert/strict';
import { previewId } from '../public/ai-context.js';
import { planSnapshot, weekDates } from '../public/plan.js';

export async function checkPlans({ api, date, yesterday, results, password }) {
  const week = weekDates(date);
  const examples = [
    ['初学者 · 徒手减脂', '减脂', '健身', '刚开始', '徒手', 20, [0, 2, 5]],
    ['增肌 · 健身房', '增肌', '健身', '有一定经验', '健身房器械', 45, [1, 3, 6]],
    ['跑步 · 高疲劳与疼痛标记', '保持状态', '跑步', '长期规律训练', '户外或球场', 30, [0, 1, 4]]
  ];
  for (const [name, focus, sport, experience, equipment, minutes, indexes] of examples) {
    const settings = { focus, sport, experience, equipment, minutes, dates: indexes.map(i => week[i]) };
    const account = await api('/api/auth/register', 'POST', {
      name: '虚构训练者', email: 'test-' + results.length + '@example.test', password: password(), consent: true, adult: true
    });
    const get = async (path, data) => (await api(path, data ? 'POST' : 'GET', data, account.cookie)).data;
    if (sport === '跑步') {
      await get('/api/entries', { kind: 'training', date: yesterday, data: { type: sport, name: '跑步', duration: 80, intensity: 5 } });
      await get('/api/entries', { kind: 'recovery', date, data: { fatigue: 5, soreness: 4, pain: '虚构测试' } });
    }
    const before = await get('/api/state');
    const snapshot = planSnapshot(before.entries, settings, date);
    const id = await previewId(snapshot, before.ownerId, process.env.AI_PROVIDER_NAME || '尚未填写');
    console.log('Testing', name);
    const start = Date.now();
    const response = await get('/api/ai/plan', { settings, previewId: id, aiConsent: true, language: 'zh' });
    const after = await get('/api/state');
    const rows = response.plans.draft.sessions;
    assert.deepEqual(rows.map(row => row.date), settings.dates);
    assert.ok(rows.every(row => row.minutes <= minutes));
    if (sport === '跑步') assert.ok(rows.slice(0, 2).every(row => row.minutes === 0));
    else assert.ok(rows.every(row => row.minutes > 0));
    assert.deepEqual(after.plans.draft, response.plans.draft);
    assert.equal(after.plans.active, null);
    assert.equal(after.usage.used, 1);
    assert.deepEqual(after.entries, before.entries);
    assert.equal(after.messages.length, 0);
    results.push({ name, snapshot, rows, elapsedMs: Date.now() - start });
    console.log(JSON.stringify(rows));
  }
}
