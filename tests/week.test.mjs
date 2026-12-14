import test from 'node:test';
import assert from 'node:assert/strict';
import { weekSnapshot, loggedDays, reportTitle } from '../public/week.js';

test('报告从今天向前取七个自然日，合并多次训练与睡眠，缺失项留空', () => {
  const date = '2024-03-01';
  const rows = [
    { date, kind: 'training', data: { duration: 40, name: 'private' } },
    { date, kind: 'training', data: { duration: 15 } },
    { date, kind: 'sleep', data: { duration: 7.25 } },
    { date, kind: 'sleep', data: { duration: 0.35 } },
    { date, kind: 'nutrition', data: { food: 'private' } },
    { date, kind: 'body', created_at: '12:00', data: { weight: 68 } },
    { date, kind: 'body', created_at: '09:00', data: { weight: 67 } },
    { date: '2024-02-24', kind: 'recovery', data: { fatigue: 2, pain: 'private' } },
    { date: '2024-02-23', kind: 'nutrition', data: {} },
    { date: '2024-03-02', kind: 'nutrition', data: {} }
  ];
  const snapshot = weekSnapshot(rows, { mode: '增肌', note: 'private' }, date);
  assert.equal(snapshot.days.length, 7);
  assert.equal(loggedDays(snapshot), 2);
  assert.equal(snapshot.days[0].fatigue, 2);
  assert.equal(snapshot.days[5].sleepHours, null);
  assert.deepEqual(snapshot.days[6], {
    date,
    exerciseMinutes: 55,
    sleepHours: 7.6,
    mealEntries: 1,
    weightKg: 68,
    fatigue: null
  });
  assert.ok(!JSON.stringify(snapshot).includes('private'));
  assert.equal(reportTitle(snapshot, 'en'), 'Weekly review · 2024-02-24 – 2024-03-01');
});
