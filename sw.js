const CACHE = 'mixora-go-v92';
const PREFIX = 'mixora-go-v9'; // v2.17.7: بادئة كاشات النسخة دي بس (v90+)، عشان ما يمسحش كاش نسخ ميكسورا القديمة اللي على نفس الدومين
const ASSETS = ['./', 'index.html', 'styles.css', 'app.js', 'app-strings.js', 'app-codes.js', 'app-calc.js', 'app-guide.js', 'app-data.js', 'app-sets.js', 'app-mixes.js', 'app-calc-view.js', 'app-more.js', 'app-forms.js', 'app-export.js', 'app-pourlog.js', 'v30.js', 'v31.js', 'logo-madkour.js', 'extras.js', 'v21.js', 'v22.js', 'v23.js', 'v23font.js', 'v23theme.js', 'v24.js', 'v25.js', 'v26.js', 'v27.js', 'boxcrete-core.js', 'boxcrete-model.js', 'v28.js', 'v29.js', 'v30.js', 'mixora-mark.js', 'jsQR.min.js', 'vendor/qrcode.min.js', 'vendor/xlsx.mini.min.js', 'vendor/jspdf.umd.min.js', 'vendor/mxfonts.js', 'vendor/mxpdf.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(ASSETS.map(u => fetch(new Request(u, { cache: 'reload' })).then(r => { if (!r.ok) throw new Error(u); return c.put(u, r); })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.indexOf(PREFIX) === 0 && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// v2.17.6: لو مفيش كاش ولا نت، لازم نرجّع استجابة صالحة — مش undefined (ده اللي كان بيوقّع الإقلاع من الشاشة الرئيسية)
function offlineFallback() {
  return caches.match('index.html').then(function (r) {
    if (r) return r;
    return caches.match('./').then(function (r2) {
      if (r2) return r2;
      return new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MixOra CMD</title><body style="font-family:system-ui,sans-serif;padding:24px;line-height:1.7"><h3>مفيش اتصال</h3><p>افتح التطبيق مرة والنت شغال عشان ملفاته تتخزن، وبعد كده يشتغل أوفلاين.</p></body></html>',
        { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    });
  });
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).searchParams.has('nocache')) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(resp => {
    const copy = resp.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy));
    return resp;
  }).catch(() => offlineFallback())));
});
