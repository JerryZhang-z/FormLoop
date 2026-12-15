import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const read = file => readFile(new URL(file, root), 'utf8');

test('本地发布包覆盖运行模块、测试及双语文档引用，排除本机私有文件', async () => {
  const script = await read('scripts/package-release.mjs');
  const files = JSON.parse(script.match(/const files = (\[[\s\S]+?\]);/)[1]);
  const paths = new Set(files);
  assert.equal(paths.size, files.length);
  for (const file of paths) {
    assert.doesNotMatch(file, /(^|\/)(?:data|backups|\.git|\.preview|\.wrangler|node_modules)\//);
    assert.doesNotMatch(file, /(^|\/)\.env(?!\.example$|\.production\.example$)|\.(?:db|sqlite|enc|pem|key)$/);
  }
  for (const dir of ['public', 'lib', 'tests', 'scripts', 'pages-entry/public']) {
    const entries = await readdir(new URL(dir, root), { recursive: true, withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || entry.name.startsWith('.')) continue;
      const path = relative(fileURLToPath(root), join(entry.parentPath, entry.name)).split(sep).join('/');
      assert.ok(paths.has(path), path);
    }
  }
  for (const name of ['README.md', 'README.zh-CN.md', 'SECURITY.md', 'CONTRIBUTING.md']) {
    assert.ok(paths.has(name), name);
    for (const [, link] of (await read(name)).matchAll(/(?:\]\(|(?:href|src)=")([^")#\s]+)/g)) {
      if (/^https?:/.test(link)) continue;
      const present = link.endsWith('/') ? files.some(file => file.startsWith(link)) : paths.has(link);
      assert.ok(present, name + ' → ' + link);
    }
  }
});

test('双语 README 引用相同版本的演示和字幕，源码包不含视频或私有发布目录', async () => {
  const { version } = JSON.parse(await read('package.json'));
  const manifest = await read('scripts/package-release.mjs');
  assert.doesNotMatch(manifest, /^  "(?:release\/|.*\.(?:mp4|srt)")/m);
  for (const [name, lang] of [['README.md', 'en'], ['README.zh-CN.md', 'zh-CN']]) {
    const doc = await read(name);
    const target = doc.match(/^\[demo-video\]: (\S+)$/m)?.[1];
    const base = 'https://github.com/JerryZhang-z/formloop/releases/download/v' + version + '/FormLoop-' + lang;
    assert.equal(target, 'https://jerryzhang-z.github.io/formloop/?lang=' + lang);
    assert.ok(doc.includes(base + '.mp4'));
    assert.ok(doc.includes(base + '.srt'));
    assert.ok(doc.includes('(docs/images/demo-' + lang + '.png)][demo-video]'));
    assert.ok((await read('demo/videos.sha256')).split('\n').some(line =>
      /^[a-f0-9]{64}  /.test(line) && line.slice(66) === 'FormLoop-' + lang + '.mp4'));
  }
  assert.ok((await read('demo/index.html')).includes('/releases/download/v' + version + '/'));
  assert.ok((await read('.github/workflows/demo.yml')).includes('gh release download v' + version));
});

test('演示封面可通过原生按钮启动，脚本不可用时保留视频控件和下载入口', async () => {
  const page = await read('demo/index.html');
  assert.match(page, /<button type="button" id="play" hidden><img alt="[^"]+"><\/button>/);
  assert.match(page, /<video controls playsinline [^>]*src="FormLoop-en\.mp4"/);
  assert.match(page, /<a id="download" href="https:\/\/github\.com\/[^"]+\.mp4"/);
  const script = await read('demo/player.js');
  assert.match(script, /play\.addEventListener\('click',[\s\S]*?player\.hidden = false;[\s\S]*?player\.play\(\)/);
});
