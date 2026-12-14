import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyMessage } from '../public/daily-message.js';

test('同一用户同一天刷新或换设备，句子保持一致', () => {
  const message = dailyMessage('test-user-jerry', '2026-10-25');
  assert.ok(message.length > 5);
  for (let i = 0; i < 10; i++) assert.equal(dailyMessage('test-user-jerry', '2026-10-25'), message);
});
test('连续两天句子不同，跨月、跨年和闰日也成立', () => {
  for (const user of ['jerry', 'another-user', '', '<script>']) {
    let previous;
    for (let i = 0; i < 800; i++) {
      const date = new Date(Date.UTC(2023, 11, 20) + i * 86400000).toISOString().slice(0, 10);
      const current = dailyMessage(user, date);
      assert.notEqual(current, previous, `Repeated on ${date}`);
      previous = current;
    }
  }
});
test('用户拥有各自的句子顺序，一周内不重复', () => {
  const dates = Array.from({ length: 7 }, (_, i) => `2026-10-${25 + i}`);
  const a = dates.map(date => dailyMessage('user-a', date));
  const b = dates.map(date => dailyMessage('user-b', date));
  assert.equal(new Set(a).size, 7);
  assert.notDeepEqual(a, b);
});
test('无效日期不会悄悄归入另一天', () => {
  for (const date of ['2026-02-30', '2026-13-01', 'invalid', '2026-1-1']) assert.throws(() => dailyMessage('user', date), RangeError);
});
