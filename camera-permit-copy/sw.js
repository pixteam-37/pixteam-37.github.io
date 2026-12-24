/* عمل البرنامج بدون إنترنت بعد أول فتح */
const CACHE = 'pcopy-cache-v1';
const CORE = [
  './', './index.html', './data/geo.js', './data/dairas.js', './data/brands.js', './js/forms.js', './js/ocr.js', './js/plan.js', './js/site.js',
  './js/approval.js', './js/clients.js', './js/audit.js', './js/cloud.js', './js/checks.js', './js/catbuild.js', './js/splash.js', './js/pdf.js', './vendor/pdf/html2canvas.min.js', './vendor/pdf/jspdf.umd.min.js',
  './forms/buy.jpg', './forms/info.jpg', './forms/pledge.jpg', './forms/card_blank.jpg', './forms/use.jpg', './forms/logo.png',
  './assets/pixteam-logo.png', './vendor/ocr/tesseract.min.js', './vendor/ocr/worker.min.js',
  './vendor/ocr/tesseract-core-lstm.wasm.js', './vendor/ocr/tesseract-core-simd-lstm.wasm.js'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // نحذف كاش النسخ السابقة لهذا البرنامج فقط (pcopy-)، ولا نلمس كاش البرنامج الأصلي
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('pcopy-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isFont = url.hostname === 'fonts.gstatic.com' || url.hostname === 'fonts.googleapis.com';
  if(!sameOrigin && !isFont) return;
  // الصفحة والسكربتات: من الشبكة أولًا ثم النسخة المحفوظة (لتصل التحديثات)
  const networkFirst = sameOrigin && (req.mode === 'navigate' || /\.(html|js)$/.test(url.pathname) || url.pathname.endsWith('/'));
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if(networkFirst){
      try{
        const fresh = await fetch(req);
        if(fresh && fresh.ok) cache.put(req, fresh.clone());
        return fresh;
      }catch{
        return (await cache.match(req)) || (await cache.match('./index.html'));
      }
    }
    // الصور والخطوط ومكتبة التعرف: من النسخة المحفوظة، وتُحفظ عند أول تحميل
    const hit = await cache.match(req);
    if(hit) return hit;
    try{
      const res = await fetch(req);
      if(res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    }catch{
      return hit || Response.error();
    }
  })());
});
