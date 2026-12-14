// No runtime cache or background queue. API calls, exports and assets bypass this handler.
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !['/', '/index.html'].includes(url.pathname)) return;
  event.respondWith(fetch(request).catch(() => new Response(`<!doctype html>
    <html lang="zh-CN"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>循练 · Offline</title>
    <style>
      body{margin:0;min-height:100svh;display:grid;place-items:center;background:#edf5f2;color:#204439;font:16px/1.6 system-ui}
      main{padding:28px;max-width:24em}small{letter-spacing:.18em}h1{font-size:24px}
      a{display:inline-block;background:#166e5c;color:white;padding:12px 22px;border-radius:16px;text-decoration:none}
      @media(prefers-color-scheme:dark){body{background:#102229;color:#e1fff4}}
    </style>
    <main><small>循练 · XUNLIAN</small><h1>当前离线 · Offline</h1>
      <p>请联网后重试。离线时无法读取或保存记录。</p>
      <p lang="en">Reconnect to view or save entries.</p><a href="/">重新连接 · Retry</a>
    </main></html>`, {
    status: 503,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"
    }
  })));
});
