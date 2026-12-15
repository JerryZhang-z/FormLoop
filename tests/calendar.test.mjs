import test from 'node:test';
import assert from 'node:assert/strict';
import { level, mondayOffset, moveDay, moveMonth, totals, trainingIndex, yearDays } from '../public/calendar.js';
import { calendarView } from '../public/calendar-view.js';

test('按周一起始排列完整自然年，包括闰日和跨 54 周的年份', () => {
  assert.equal(mondayOffset('2024-01-01'), 0);
  assert.equal(mondayOffset('2012-01-01'), 6);
  assert.equal(yearDays('2012').length, 366);
  assert.equal(yearDays('2025').length, 365);
  assert.equal(yearDays('2024')[59], '2024-02-29');
  assert.equal(moveDay('2024-01-01', -1), '2023-12-31');
  assert.equal(moveMonth('2024-03-31', -1), '2024-02-29');
  assert.equal(moveMonth('2024-02-29', 12), '2025-02-28');
  const view = calendarView({ calendarDate: '2012-12-31', entries: [], restDays: [] },
    { today: '2026-12-15', icon: String, dateLabel: String });
  assert.match(view, /--weeks:54/);
  assert.equal(view.match(/class="heat-cell"/g).length, 366);
});

test('同日多次运动合并，排除未来、睡眠和休息日，跨年分别统计', () => {
  const entry = (date, duration, kind = 'training') => ({ date, kind, data: { duration } });
  const index = trainingIndex([
    entry('2024-12-31', 25), entry('2025-01-01', 40), entry('2025-01-01', 35),
    entry('2025-01-02', 8, 'sleep'), entry('2025-02-01', 15), entry('2025-02-02', 80)
  ], ['2025-01-03'], '2025-02-01');
  assert.deepEqual(totals(index, '2025-01'), { days: 1, sessions: 2, minutes: 75 });
  assert.deepEqual(totals(index, '2025'), { days: 2, sessions: 3, minutes: 90 });
  assert.equal(level(index.get('2025-01-02')), 'empty');
  assert.equal(level(index.get('2025-01-03')), 'rest');
  assert.deepEqual([29,30,59,60,89,90].map(minutes => level({ minutes })), [1,2,2,3,3,4]);
});

test('已确认的跨年安排可预览和改期，未来不能提前记为完成或计入热力图', () => {
  const date = '2027-01-02';
  const active = { start: '2026-12-30', sessions: [{ date, minutes: 30, title: 'A', details: 'B' }], settings: { dates: [date] } };
  const view = calendarView({ calendarDate: date, entries: [], restDays: [], plans: { active } },
    { today: '2026-12-31', icon: String, dateLabel: String, esc: String });
  assert.match(view, /data-session="move"/);
  assert.match(view, /data-planned/);
  assert.doesNotMatch(view, /data-action="(?:add|rest)"|data-session="done"|<b>30<\/b>/);
});
