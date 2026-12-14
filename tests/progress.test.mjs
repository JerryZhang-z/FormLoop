import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newRecord, trainingProgress } from '../public/progress.js';
import { progressView } from '../public/progress-view.js';

const today = '2026-01-04';
function session(id, date, weight, duration = 30, time = '15:00', name = 'Squat', type = '健身') {
  return { kind: 'training', date, id, created_at: date, data: { name, type, weight, duration, time } };
}

test('PR 按动作和类型归组，同日按时间排序，追平、零和缺失重量不算新纪录', () => {
  const rows = [
    session('c', today, 55, 30, '18:00'),
    session('b', today, 55, 35, '14:00', '  ＳＱＵＡＴ '),
    session('a', today, 50, 40, '09:00'),
    session('d', today, null, 55, '19:00'),
    session('e', today, 0, 30, '20:00'),
    session('f', today, null, 10, '07:00', 'Squat', '其他')
  ];
  const { exercises, days } = trainingProgress(rows, today);
  assert.equal(exercises.length, 2);
  assert.equal(days, 1);
  const item = exercises.find(e => e.weight.best);
  assert.deepEqual(item.weight.points.map(p => p.improvement), [null, 5, null]);
  assert.equal(item.weight.best.entry.id, 'b');
  assert.equal(item.weight.change, 5);
  assert.equal(item.duration.change, -10);
  assert.equal(newRecord(rows, 'd', today), 'duration');
  assert.equal(newRecord(rows, 'b', today), 'weight');
  assert.equal(newRecord(rows, 'a', today), undefined);
  assert.equal(newRecord(rows, 'c', today), undefined);
});

test('跨月统计排除未来和非运动记录，补记、修改、删除后重算历史最高值', () => {
  const rows = [session('a', today, 50, 35), session('b', '2025-12-29', 45),
    session('c', '2026-01-05', 120), { kind: 'body', date: today, data: { weight: 80 } }];
  const read = () => trainingProgress(rows, today);
  assert.equal(read().recent, 2);
  assert.equal(read().monthMinutes, 35);
  rows.push(session('x', '2025-12-28', 55));
  assert.equal(read().days, 3);
  assert.equal(read().recent, 2);
  assert.equal(read().exercises[0].weight.change, -5);
  rows[0].data.weight = 60;
  assert.equal(read().exercises[0].weight.best.value, 60);
  rows.shift();
  assert.equal(read().exercises[0].weight.best.entry.id, 'x');
});

test('空账户不引入收藏和示例数据，跑步默认显示时长，动作名安全显示', () => {
  const state = { entries: [], goal: {}, favorites: [session('a', today, 70)] };
  const view = () => progressView(state, { today, icon: String, esc: v => String(v).replaceAll('<', '&lt;') });
  assert.match(view(), /第一条运动/);
  state.entries.push(session('b', today, null, 15, '', '<img>', '跑步'));
  assert.match(view(), /最长单次时长/);
  assert.doesNotMatch(view(), /<img>|NaN|PR \+/);
});
