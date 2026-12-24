/* عمل البرنامج بدون إنترنت بعد أول فتح.
   هذه النسخة تخزن الملفات المحفوظة في IndexedDB الخاصة بها (pcopy-sw) ولا تستخدم Cache Storage،
   لأن Cache Storage مشتركة بين كل البرامج على النطاق نفسه، وبرنامج الأصل يحذف كل كاش لا يخصه. */
const DB_NAME = 'pcopy-sw';
const DB_VERSION = 1;
const STORE = 'responses';
const LEGACY_CACHE = 'pcopy-cache-v1'; // كاش قديم من نسخة سابقة لهذا البرنامج فقط
const CORE = [
  './', './index.html', './data/geo.js', './data/dairas.js', './data/brands.js', './js/forms.js', './js/ocr.js', './js/plan.js', './js/site.js',
  './js/approval.js', './js/clients.js', './js/audit.js', './js/cloud.js', './js/checks.js', './js/catbuild.js', './js/splash.js', './js/pdf.js', './vendor/pdf/html2canvas.min.js', './vendor/pdf/jspdf.umd.min.js',
  './forms/buy.jpg', './forms/info.jpg', './forms/pledge.jpg', './forms/card_blank.jpg', './forms/use.jpg', './forms/logo.png',
  './assets/pixteam-logo.png', './vendor/ocr/tesseract.min.js', './vendor/ocr/worker.min.js',
  './vendor/ocr/tesseract-core-lstm.wasm.js', './vendor/ocr/tesseract-core-simd-lstm.wasm.js'
];

/* ---------- تخزين خاص بهذا البرنامج (IndexedDB) ---------- */
let dbPromise = null;
function openDB(){
  if(!dbPromise){
    dbPromise = new Promise((resolve, reject) => {
      const r = indexedDB.open(DB_NAME, DB_VERSION);
      r.onupgradeneeded = () => {
        if(!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE);
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => { dbPromise = null; reject(r.error); };
    });
  }
  return dbPromise;
}
function run(mode, op){
  return openDB().then(db => new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = op(t.objectStore(STORE));
    t.oncomplete = () => resolve(req.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}
const NULL_BODY = new Set([101, 103, 204, 205, 304]);
async function putRecord(url, res){
  // لا نحفظ إلا الاستجابات الناجحة التي لها جسم (وليس opaque من مواقع أخرى)
  if(!res || res.type === 'opaque' || !res.ok || NULL_BODY.has(res.status)) return;
  const body = await res.clone().arrayBuffer();
  const headers = [...res.headers];
  await run('readwrite', s => s.put({ status: res.status, statusText: res.statusText, headers, body }, url));
}
async function getRecord(url){
  const rec = await run('readonly', s => s.get(url));
  if(!rec) return undefined;
  return new Response(rec.body, { status: rec.status, statusText: rec.statusText, headers: rec.headers });
}

/* ---------- دورة الحياة ---------- */
self.addEventListener('install', e => {
  e.waitUntil(
    Promise.all(CORE.map(u => {
      const abs = new URL(u, self.location.href).href;
      return fetch(new Request(abs, { cache: 'reload' })).then(r => putRecord(abs, r));
    })).then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', e => {
  // نحذف كاشنا القديم فقط؛ لا نلمس أي كاش آخر على النطاق
  e.waitUntil(
    caches.delete(LEGACY_CACHE).catch(() => {}).then(() => self.clients.claim())
  );
});

/* ---------- الجلب ---------- */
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
    if(networkFirst){
      try{
        const fresh = await fetch(req);
        putRecord(req.url, fresh).catch(() => {});
        return fresh;
      }catch{
        return (await getRecord(req.url).catch(() => undefined))
            || (await getRecord(new URL('./index.html', self.location.href).href).catch(() => undefined))
            || Response.error();
      }
    }
    // الصور والخطوط ومكتبة التعرف: من النسخة المحفوظة، وتُحفظ عند أول تحميل
    const hit = await getRecord(req.url).catch(() => undefined);
    if(hit) return hit;
    try{
      const res = await fetch(req);
      putRecord(req.url, res).catch(() => {});
      return res;
    }catch{
      return Response.error();
    }
  })());
});
