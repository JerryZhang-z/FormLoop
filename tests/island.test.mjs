import test from 'node:test';
import assert from 'node:assert/strict';
import { activities } from '../public/island.js';
import { advance } from '../public/motion.js';

test('短提示能打断等待状态，关闭后继续原任务，旧任务不会复活', () => {
  let current;
  const queue = activities(item => { current = item; });
  const finish = queue.start({ title: 'report' });
  assert.equal(current.kind, 'loading');
  queue.show({ kind: 'info', title: 'reminder' });
  assert.equal(current.title, 'reminder');
  queue.dismiss();
  assert.equal(current.title, 'report');
  finish({ kind: 'success', title: 'done' });
  finish({ kind: 'error', title: 'stale' });
  assert.equal(current.title, 'done');
  queue.dismiss();
  assert.equal(current, undefined);
});

test('乱序完成保持单个通知，重要错误可返回处理', () => {
  let current;
  const queue = activities(item => { current = item; });
  const answer = queue.start({ title: 'chat' });
  const draft = queue.start({ title: 'plan' });
  answer({ kind: 'error', page: 'ai' });
  draft({ kind: 'success', title: 'ready' });
  assert.equal(current.title, 'ready');
  queue.dismiss();
  assert.deepEqual(current, { kind: 'error', page: 'ai' });
  queue.dismiss();
  assert.equal(current, undefined);
});

test('隐藏加载不取消结果，登出清空后拒绝跨账户晚到的响应', () => {
  let current;
  const queue = activities(item => { current = item; });
  const finish = queue.start({ title: 'chat' });
  queue.dismiss();
  assert.equal(current, undefined);
  finish({ kind: 'success' });
  assert.equal(current.kind, 'success');
  const old = queue.start({ title: 'private' });
  queue.clear();
  queue.show({ title: 'welcome' });
  old({ kind: 'error' });
  assert.equal(current.title, 'welcome');
});

test('弹簧改变方向时延续速度，并在不同刷新率和长帧后停止', () => {
  for (const fps of [30, 60, 120]) {
    const axis = { value: 65, speed: 0 };
    advance(axis, 350, .06);
    const before = axis.value;
    advance(axis, 110, .001);
    assert.ok(axis.speed > 0 && axis.value > before && axis.value - before < 5);
    advance(axis, 110, 300);
    let settled = false;
    for (let i = 0; i < fps && !settled; i++) settled = advance(axis, 110, 1 / fps);
    assert.ok(settled);
    assert.deepEqual(axis, { value: 110, speed: 0 });
  }
});
