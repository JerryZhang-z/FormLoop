import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { completion } from '../lib/completion.mjs';
import { formatAnswer, readAnswer } from '../public/answer.js';
import { timingMismatch } from '../public/plan.js';

test('首次跟随系统，手动选择跨刷新保留，切回系统后响应配色变化', async () => {
  const code = await readFile(new URL('../public/theme-init.js', import.meta.url), 'utf8');
  const dataset = {}, system = { matches: true, addEventListener(_, callback) { this.update = callback; } };
  let choice;
  const refresh = () => vm.runInNewContext(code, {
    window: { addEventListener() {} }, document: { documentElement: { dataset }, querySelector: () => ({}) },
    matchMedia: () => system, localStorage: { getItem: key => key.endsWith('mode') ? choice : null }
  });
  refresh();
  assert.equal(dataset.mode, 'system');
  assert.equal(dataset.theme, 'dark');
  choice = 'light';
  refresh();
  system.update();
  assert.equal(dataset.theme, 'light');
  choice = 'system';
  refresh();
  assert.equal(dataset.theme, 'dark');
  system.matches = false;
  system.update();
  assert.equal(dataset.theme, 'light');
});

test('训练时长只检查可明确计算的分段与轮数', () => {
  const details = '热身4分钟。主训练12分钟：深蹲、俯卧撑、臀桥、提膝，各做2轮，每动作30秒、休息30秒。放松4分钟。';
  assert.ok(timingMismatch({ details, minutes: 20 }));
  assert.ok(!timingMismatch({ details: details.replace('2轮','3轮'), minutes: 20 }));
  assert.ok(timingMismatch({ details: details.replace('2轮','3轮'), minutes: 21 }));
  assert.ok(!timingMismatch({ details: '灵活安排', minutes: 20 }));
});

function stream(text, type = 'text/event-stream') {
  const bytes = new TextEncoder().encode(text);
  return new Response(new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    }
  }), { headers: { 'Content-Type': type } });
}
test('逐字节流式解码中文，只展示正文，拒绝截断和空流', async () => {
  const prefix = ': ping\n\ndata: {"choices":[{"delta":{"reasoning_content":"隐藏","content":"回答"}}]}\r\n\r\n';
  const end = 'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n';
  const chunks = [];
  assert.equal(await completion(stream(prefix + end), part => chunks.push(part)), '回答');
  assert.deepEqual(chunks, ['回答']);
  for (const sample of [prefix, end, prefix + end.replace('stop', 'length'), prefix + end.split('[DONE]')[0]])
    await assert.rejects(completion(stream(sample), () => {}));
  const text = [];
  const result = await readAnswer(stream('{"delta":"第一段"}\n{"result":{"answer":"第一段"}}\n'), value => text.push(value));
  assert.equal(result.answer, text[0]);
  await assert.rejects(readAnswer(stream('{"delta":"半句"}\n'), () => {}));
});

test('回答排版只渲染文本与许可来源，不执行模型给出的 HTML 或脚本', () => {
  const html = formatAnswer('### 标题\n- **提示**\n- [说明](https://www.nhs.uk/test)\n<img src=x onerror=alert(1)>\n[跳转](javascript:alert(1))\nhttps://www.nhs.uk.invalid/');
  assert.match(html, /<h3>标题<\/h3>/);
  assert.match(html, /<li><strong>提示<\/strong>/);
  assert.equal((html.match(/href=/g) || []).length, 1);
  assert.doesNotMatch(html, /<img|href="javascript/);
});
