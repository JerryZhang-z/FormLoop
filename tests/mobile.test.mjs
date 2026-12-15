import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const asset = file => readFile(new URL('../public/' + file, import.meta.url));

test('主屏幕应用清单、入口与 PNG 图标大小一致', async () => {
  const manifest = JSON.parse(await asset('manifest.webmanifest'));
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'));
  const sizes = manifest.icons.map(icon => icon.sizes);
  for (const size of ['192x192', '512x512']) assert.ok(sizes.includes(size));
  for (const icon of [...manifest.icons, { src: '/icon-180.png', sizes: '180x180' }]) {
    const image = await asset(icon.src.slice(1));
    assert.equal(image.toString('ascii', 1, 4), 'PNG');
    assert.equal(image.readUInt32BE(16) + 'x' + image.readUInt32BE(20), icon.sizes);
  }
});

test('离线缓存仅覆盖公共资源，不接管接口、导出、跨域或写入操作', async () => {
  const handlers = {};
  const origin = 'https://example.test';
  const self = { location: { origin }, addEventListener(name, fn) { handlers[name] = fn; } };
  let offline = false;
  const fetch = async () => {
    if (offline) throw Error('offline');
    return new Response('online');
  };
  const caches = { open: async () => ({ match: async path => path === '/' ? new Response('shell') : null }) };
  vm.runInNewContext(String(await asset('sw.js')), { self, URL, Response, fetch, caches });
  const visit = (path, method = 'GET', mode = 'navigate') => {
    let response;
    handlers.fetch({
      request: { url: new URL(path, origin).href, mode, method },
      respondWith(value) { response = value; }
    });
    return response;
  };
  assert.equal(await (await visit('/')).text(), 'online');
  offline = true;
  for (const path of ['/api/state', '/api/export', '/api/ai/chat', '/app.js', 'https://other.example/']) {
    assert.equal(visit(path), undefined);
  }
  assert.equal(visit('/', 'POST'), undefined);
  assert.equal(visit('/', 'GET', 'cors'), undefined);
  assert.equal(await (await visit('/')).text(), 'shell');
  assert.equal(visit('/?token=opaque'), undefined);
  const response = await visit('/app.js', 'GET', 'cors');
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.match(await response.text(), /离线/);
});
