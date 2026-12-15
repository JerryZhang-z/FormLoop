import assert from 'node:assert/strict';
import test from 'node:test';
import { coachView, dailyQuestion } from '../public/coach.js';
import { selectContext } from '../public/ai-context.js';

const entry = (date, kind, data = {}) => ({ id: 'internal', date, kind, data, created_at: date });

test('AI 预览只选取含今天在内的 30 天日常记录，跨月时保留较早的身体测量', () => {
  const input = [
    entry('2024-02-29', 'nutrition', { portion: '一碗饭' }),
    entry('2024-02-28', 'training'),
    entry('2024-03-29', 'sleep'),
    entry('2024-03-30', 'recovery'),
    entry('2024-01-01', 'body')
  ];
  const result = selectContext(input, '2024-03-29');
  assert.deepEqual(result.recentRecords.map(r => r.date), ['2024-03-29', '2024-02-29']);
  assert.equal(result.bodyMeasurements[0].date, '2024-01-01');
  assert.equal(result.contextTruncated, false);
  assert.ok(!JSON.stringify(result).includes('internal'));
});

test('AI 请求限制条数和文本长度，单独选取最近六次身体测量', () => {
  const date = '2026-12-14';
  const body = Array.from({ length: 7 }, (_, i) => entry('2026-12-0' + (i + 1), 'body'));
  const records = Array.from({ length: 121 }, () => entry(date, 'sleep'));
  const limited = selectContext([...records, ...body], date);
  assert.equal(limited.recentRecords.length, 120);
  assert.equal(limited.contextTruncated, true);
  assert.equal(limited.bodyMeasurements.length, 6);
  assert.equal(limited.bodyMeasurements.at(-1).date, '2026-12-02');
  const long = Array.from({ length: 30 }, () => entry(date, 'nutrition', { food: '菜'.repeat(900) }));
  const preview = selectContext(long, date);
  assert.ok(preview.contextTruncated && preview.recentRecords.length > 0);
  assert.ok(preview.recentRecords.reduce((total, r) => total + JSON.stringify(r).length, 0) <= 18000);
});

test('首页随当天记录推荐问题，避免把未记录的运动或饮食当成事实', () => {
  assert.match(dailyQuestion([]), /第一周/);
  assert.match(dailyQuestion([{ kind: 'sleep' }]), /状态/);
  assert.match(dailyQuestion([{ kind: 'nutrition' }]), /饮食/);
  assert.match(dailyQuestion([{ kind: 'nutrition' }, { kind: 'training' }]), /下次训练/);
});

test('提问草稿可恢复，渲染时不沿用之前的发送授权，访客仅能登录提问', () => {
  const state = {
    demo: false, busy: false, draft: '恢复训练', aiConsent: true,
    usage: { remaining: 2 }, config: { aiConfigured: true },
    goal: {}, entries: [], messages: []
  };
  const view = () => coachView(state, { today: '2026-12-14', esc: String, icon: () => '' });
  const ready = view();
  assert.match(ready, /恢复训练<\/textarea>/);
  assert.match(ready, /name="aiConsent"/);
  assert.doesNotMatch(ready, /\bchecked\b/);
  state.demo = true;
  assert.doesNotMatch(view(), /name="aiConsent"/);
  assert.match(view(), /登录提问/);
});

test('历史检索匹配标题和正文，聊天页面与预览只显示当前会话', async () => {
  const { conversations } = await import('../public/threads.js');
  const state = {
    demo: false, busy: false, draft: '', usage: { remaining: 1 }, config: { aiConfigured: true },
    goal: {}, entries: [], threadId: 'b', threads: [{ id: 'a', title: 'Private' }, { id: 'b' }],
    messages: [{ thread_id: 'a', role: 'user', content: 'Secret' }, { thread_id: 'b', role: 'user', content: 'Public' }]
  };
  assert.equal(conversations(state, 'private')[0].id, 'a');
  assert.equal(conversations(state, 'SECRET')[0].id, 'a');
  const view = coachView(state, { today: '2026-12-14', esc: String, icon: () => '' });
  assert.match(view, /Public/);
  assert.doesNotMatch(view, /Secret|Private/);
});
