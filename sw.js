const CACHE = 'mixora-new-v31';
const PREFIX = 'mixora-new-'; // كاشات التطبيق ده بس — مش بيلمس كاش أي تطبيق تاني على نفس الدومين
const ASSETS = ["/MixOra/", "/MixOra/index.html", "/MixOra/styles.css", "/MixOra/app.js", "/MixOra/app-strings.js", "/MixOra/app-codes.js", "/MixOra/app-calc.js", "/MixOra/app-guide.js", "/MixOra/app-data.js", "/MixOra/app-sets.js", "/MixOra/app-mixes.js", "/MixOra/app-calc-view.js", "/MixOra/app-more.js", "/MixOra/app-forms.js", "/MixOra/app-export.js", "/MixOra/app-pourlog.js", "/MixOra/v32.js", "/MixOra/v33.js", "/MixOra/mixdesign.js", "/MixOra/mx225.css", "/MixOra/mx225.js", "/MixOra/v30.js", "/MixOra/v31.js", "/MixOra/logo-madkour.js", "/MixOra/extras.js", "/MixOra/v21.js", "/MixOra/v22.js", "/MixOra/v23.js", "/MixOra/v23font.js", "/MixOra/v23theme.js", "/MixOra/v24.js", "/MixOra/v25.js", "/MixOra/v26.js", "/MixOra/v27.js", "/MixOra/boxcrete-core.js", "/MixOra/boxcrete-model.js", "/MixOra/v28.js", "/MixOra/v29.js", "/MixOra/mixora-mark.js", "/MixOra/jsQR.min.js", "/MixOra/manifest.webmanifest", "/MixOra/icon-192.png", "/MixOra/icon-512.png", "/MixOra/icon-512-maskable.png", "/MixOra/apple-touch-icon.png", "/MixOra/favicon-32.png"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(ASSETS.map(function (u) {
      return fetch(new Request(u, { cache: 'reload' })).then(function (r) { if (!r || !r.ok) throw new Error(u); return c.put(u, r); });
    }));
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.indexOf(PREFIX) === 0 && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
function offlineFallback() {
  return caches.match('/MixOra/index.html').then(function (r) {
    if (r) return r;
    return caches.match('/MixOra/').then(function (r2) {
      if (r2) return r2;
      return new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>MixOra</title><body style="font-family:system-ui,sans-serif;padding:24px;line-height:1.7"><h3>مفيش اتصال</h3><p>افتح التطبيق مرة والنت شغال عشان ملفاته تتخزن.</p></body></html>', { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    });
  });
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.searchParams.has('nocache')) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(resp => {
    const copy = resp.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy));
    return resp;
  }).catch(() => offlineFallback())));
});
