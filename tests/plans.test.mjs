import assert from 'node:assert/strict';
import test from 'node:test';
import { preferences, planSnapshot, weekDates } from '../public/plan.js';
import { validatedSessions } from '../lib/plans.mjs';

const today = '2026-12-30';
const dates = [today, '2027-01-03'];
const settings = { focus: '减脂', experience: '刚开始', sport: '跑步', equipment: '徒手', minutes: 30, dates };

test('跨年计划只允许七天内不重复的日期和有效的偏好', () => {
  assert.equal(weekDates(today).at(-1), '2027-01-05');
  assert.deepEqual(preferences({ ...settings, note: 'private' }, today), settings);
  for (const patch of [{ dates: [] }, { dates: [today, today] }, { dates: ['2027-01-06'] },
    { experience: 'other' }, { sport: 'unknown' }, { minutes: 9 }, { minutes: 181 }, { minutes: 14.5 }]) {
    assert.equal(preferences({ ...settings, ...patch }, today), null);
  }
});

test('计划摘要只含勾选偏好和七天摘要，不含自由输入、体重、食物和对话', () => {
  const entry = (kind, data, date = today) => ({ kind, date, data });
  const snapshot = planSnapshot([
    entry('training', { type: '篮球', name: 'private', duration: 31, intensity: 2 }),
    entry('training', { duration: 21, intensity: 4 }),
    entry('training', { duration: 20, intensity: 5 }, '2026-12-23'),
    entry('recovery', { fatigue: 2, soreness: 0, pain: 'private', note: 'private' }),
    entry('nutrition', { food: 'private' }),
    entry('body', { weight: 72 }),
    entry('sleep', { duration: 7.5 })
  ], settings, today);
  assert.equal(snapshot.days.length, 7);
  assert.equal(snapshot.days[0].exerciseMinutes, null);
  assert.deepEqual(snapshot.days.at(-1), {
    date: today, exerciseMinutes: 52, sleepHours: 7.5, fatigue: 2, soreness: 0, effort: 4, painReported: true, sports: ['篮球']
  });
  assert.doesNotMatch(JSON.stringify(snapshot), /weight|private|mealEntries/);
});

test('生成和编辑共用日程校验，不允许额外日期、缺项、超时或空标题', () => {
  const sessions = dates.map(date => ({ date, title: '模拟安排', details: '测试', minutes: 20 }));
  assert.deepEqual(validatedSessions([...sessions].reverse(), settings), sessions);
  for (const rows of [null, [], [sessions[0]], [...sessions, sessions[0]],
    [sessions[0], sessions[0]], [null, null], ...[{ minutes: -1 }, { minutes: 31 },
      { minutes: '10' }, { title: ' ' }, { details: '' }, { date: '2026-01-02' }]
      .map(patch => [{ ...sessions[0], ...patch }, sessions[1]])]) {
    assert.equal(validatedSessions(rows, settings), null);
  }
});

test('调整范围排除过去、休息、已跳过和已完成日期，保留实际睡眠', async () => {
  const { adjustmentSnapshot } = await import('../public/plan.js');
  const dates = weekDates(today);
  const active = {
    start: today, settings: { ...settings, dates },
    sessions: dates.map((date, i) => ({ date, minutes: i === 3 ? 0 : 20 })),
    statuses: { [dates[1]]: 'done', [dates[2]]: 'skipped' }
  };
  const result = adjustmentSnapshot([{ date: dates[2], kind: 'sleep', data: { duration: 7.25 } }], active, dates[2]);
  assert.deepEqual(result.settings.dates, dates.slice(4));
  assert.equal(result.days.at(-1).sleepHours, 7.25);
  assert.equal(adjustmentSnapshot([], active, '2027-01-06'), null);
});
