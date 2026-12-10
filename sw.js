// 断链 · 离线缓存：本地文件“网络优先、断网用缓存”；字体首次联网后缓存
const CACHE = 'duanlian-v7.2-r4';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== 'duanlian-portraits').map(k => caches.delete(k)))));   // 立绘缓存由游戏自己管（按 PORTRAIT_REV）
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === location.origin && u.pathname.startsWith('/api/sb/')) return;   // 账号和数据的 API 响应不写入离线缓存
  if (u.origin === location.origin && /\/(story|shop\/demo)\/[^/]+\.mp4$/.test(u.pathname)) return;   // 影片（剧情、立绘包演示）走浏览器自己的缓存
  if (u.origin === location.origin && /\/shop\/portrait-edition\.html$/.test(u.pathname)) return;   // 7 MB 的立绘包由游戏存进 duanlian-portraits，离线包不再存一份   // 剧情影片走浏览器自己的缓存：不进离线包，也不缓存分段请求（206）
  if (u.origin === location.origin) {
    e.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html'))));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});
