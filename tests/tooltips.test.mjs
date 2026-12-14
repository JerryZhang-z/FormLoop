import test from 'node:test';
import assert from 'node:assert/strict';
import { tooltipPlacement } from '../public/tooltips.js';

const viewport = { width: 320, height: 640 };
const size = { width: 103, height: 32 };

test('气泡在边缘翻转，箭头指向控件中心且不遮挡按钮', () => {
  for (const left of [5, 140, 275]) {
    for (const top of [5, 180, 592]) {
      const button = { left, top, width: 40, bottom: top + 40 };
      const position = tooltipPlacement(button, size, viewport);
      assert.equal(position.left + position.arrow, left + 20);
      assert.ok(position.left >= 8 && position.left + size.width <= viewport.width - 8);
      assert.ok(position.top >= 8 && position.top + size.height <= viewport.height - 8);
      assert.ok(position.top + size.height < button.top || position.top > button.bottom);
    }
  }
});

test('顶栏气泡优先向下，底部空间不足时改为向上', () => {
  const rect = { left: 10, width: 30, top: 64, bottom: 94 };
  assert.equal(tooltipPlacement(rect, size, viewport, true).side, 'below');
  assert.equal(tooltipPlacement({ ...rect, top: 590, bottom: 620 }, size, viewport, true).side, 'above');
});
