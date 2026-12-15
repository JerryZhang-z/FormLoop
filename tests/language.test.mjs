import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { english } from '../public/en.js';
import { dailyMessage } from '../public/daily-message.js';
import { t, locale, responseText, countLabel, setLanguage } from '../public/i18n.js';
import { coachView, dailyQuestion } from '../public/coach.js';

test('40 条寄语仅展示英文，轮换期间不重复', () => {
  const lines = new Set();
  for (let day = 1; day <= 40; day++) {
    const date = new Date(Date.UTC(2026, 11, day)).toISOString().slice(0, 10);
    const quote = dailyMessage('sample', date);
    assert.match(quote, /^[A-Za-z]/);
    assert.doesNotMatch(quote, /[一-龥]/);
    lines.add(quote);
  }
  assert.equal(lines.size, 40);
});

test('所有显式界面文案都提供英文翻译', async () => {
  for (const file of ['app.js', 'island.js', 'answer.js', 'offline.js', 'coach.js', 'coach-request.js', 'threads.js', 'calendar-view.js', 'session-view.js', 'progress-view.js', 'plan-view.js', 'mobile.js', 'weekly-view.js', 'favorites.js', 'appearance.js', 'i18n.js']) {
    const source = await readFile(new URL('../public/' + file, import.meta.url), 'utf8');
    for (const [, key] of source.matchAll(/\bt\(['"]([^'"]+)['"]\)/gu)) {
      assert.ok(english[key]?.trim(), key);
    }
  }
});

test('切换语言只影响界面，不改写草稿、用户消息或测量数值', (context) => {
  context.after(() => setLanguage('zh'));
  const state = {
    demo: false,
    busy: false,
    draft: '运动',
    usage: { remaining: 3 },
    config: { aiConfigured: true },
    goal: { mode: '增肌' },
    entries: [{ kind: 'body', date: '2026-12-14', data: { weight: 65 } }],
    messages: [{ role: 'user', content: '今天的训练怎么样？' }]
  };
  const before = structuredClone(state);
  const view = () => coachView(state, { today: '2026-12-14', esc: String, icon: () => '' });
  setLanguage('en');
  assert.equal(locale(), 'en-US');
  assert.match(view(), /Muscle gain/);
  assert.match(view(), /今天的训练怎么样？/);
  assert.match(view(), /运动<\/textarea>/);
  assert.match(dailyQuestion([{ kind: 'training' }]), /next workout/);
  assert.equal(responseText('数值应在 0 至 5 之间。'), 'Enter a value between 0 and 5.');
  assert.equal(t('toString'), 'toString');
  assert.equal(countLabel(1), '1 entry');
  assert.equal(countLabel(3), '3 entries');
  setLanguage('zh');
  assert.equal(locale(), 'zh-CN');
  assert.match(view(), /增肌/);
  assert.deepEqual(state, before);
});
