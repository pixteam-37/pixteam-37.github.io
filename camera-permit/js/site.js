/* ============================================================
   صورة موقع التركيب: لقطة من خرائط Google Earth (أو أي خريطة مفتوحة في المتصفح).
   الزبون يحدد المكان في الخريطة، ثم يضغط "أخذ لقطة": يختار المتصفح النافذة أو التبويب،
   ويُقتطع الجزء المطلوب، ثم تُضاف الصورة للملف مع معلومات الزبون أسفلها.
   الصورة تُحفظ كوثيقة من نوع "site" في الأرشيف (تُسجَّل في السجل ويمكن التراجع عنها)،
   واللقطة الجديدة تحلّ محل السابقة التي تبقى في المحذوفات.
   ============================================================ */
const LOC = { src: null, sel: null, drag: null, doc: null };

function siteMap(){ return (DB.client && DB.client.map) || {}; }
async function siteDocs(){
  return (await idbAll()).filter(d => d.clientId === DB.active && d.kind === 'site' && !d.deletedAt)
    .sort((a, b) => b.created.localeCompare(a.created));
}
/* معلومات الزبون أسفل الصورة: الفارغة تُحذف */
function siteRows(){
  const c = DB.client || {}, m = siteMap();
  const place = [c.site_wilaya, c.site_commune].filter(Boolean).join(' - ');
  const rows = [
    ['اسم المكان', c.site_name],
    ['العنوان', c.site_address],
    ['الولاية / البلدية', place],
    ['نوع المكان', c.site_type],
    ['الإحداثيات', c.coords],
    ['الرابط', c.map_link],
    ['ملاحظة', m.note],
    ['المصدر والتاريخ', [m.source, m.date].filter(Boolean).join(' — ')]
  ];
  return rows.filter(([, v]) => v && String(v).trim());
}
/* موقع التركيب كما يظهر على الشاشة وفي الطباعة: الصورة ثم المعلومات أسفلها */
function siteBlockHTML(src){
  const label = (DB.client && DB.client.site_name) || 'موقع التركيب';
  const rows = siteRows().map(([l, v]) => `<div><b>${esc(l)}:</b> ${esc(v)}</div>`).join('') || '<div class="note">لا توجد معلومات بعد</div>';
  return `<div class="locw"><img src="${src}" alt=""></div>
    <div class="sinfo"><div class="sinfo-t">${esc(label)}</div>${rows}</div>`;
}

async function renderLocation(){
  const docs = await siteDocs();
  LOC.doc = docs[0] || null;
  const has = !!LOC.doc;
  document.getElementById('loc-empty').style.display = has ? 'none' : '';
  document.getElementById('loc-stage').style.display = has ? '' : 'none';
  document.getElementById('loc-del').style.display = has ? '' : 'none';
  if(has) document.getElementById('loc-stage').innerHTML = siteBlockHTML(LOC.doc.dataUrl);
  document.querySelectorAll('[data-bind^="client.map."]').forEach(el => { el.value = getPath(el.dataset.bind) ?? ''; });
}

/* ---------- أخذ اللقطة من الشاشة ---------- */
async function captureScreen(){
  if(!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia){
    flash('هذا المتصفح لا يدعم أخذ اللقطة. استخدم Chrome أو Edge على الحاسوب، أو ارفع صورة جاهزة');
    return null;
  }
  let stream;
  try{ stream = await navigator.mediaDevices.getDisplayMedia({ video: { cursor: 'always' }, audio: false }); }
  catch{ flash('تم إلغاء اختيار النافذة'); return null; }
  try{
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.srcObject = stream;
    await v.play();
    await new Promise(r => v.requestVideoFrameCallback ? v.requestVideoFrameCallback(() => r()) : setTimeout(r, 400));
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    return c;
  } finally { stream.getTracks().forEach(t => t.stop()); }
}
function fileToCanvas(file){
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); res(c); };
      img.onerror = rej; img.src = r.result;
    };
    r.onerror = rej; r.readAsDataURL(file);
  });
}
/* واجهة الاقتطاع */
function openCrop(src){
  LOC.src = src; LOC.sel = null;
  const cv = document.getElementById('loc-cv');
  cv.width = src.width; cv.height = src.height;
  document.getElementById('loc-crop').hidden = false;
  drawCrop();
  document.getElementById('loc-crop').scrollIntoView({ behavior: 'smooth' });
}
function drawCrop(){
  const cv = document.getElementById('loc-cv'), ctx = cv.getContext('2d');
  ctx.drawImage(LOC.src, 0, 0);
  if(LOC.sel){
    const s = LOC.sel;
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(LOC.src, s.x, s.y, s.w, s.h, s.x, s.y, s.w, s.h);
    ctx.lineWidth = Math.max(2, cv.width / 400); ctx.strokeStyle = '#fbbf24';
    ctx.strokeRect(s.x, s.y, s.w, s.h);
  }
}
function cropPoint(e){
  const cv = document.getElementById('loc-cv'), r = cv.getBoundingClientRect();
  return { x: Math.min(cv.width, Math.max(0, (e.clientX - r.left) * cv.width / r.width)),
           y: Math.min(cv.height, Math.max(0, (e.clientY - r.top) * cv.height / r.height)) };
}
function closeCrop(){ LOC.src = null; LOC.sel = null; document.getElementById('loc-crop').hidden = true; }

/* تأكيد الاقتطاع: تُضاف الصورة للملف، وتُنقل اللقطة السابقة إلى المحذوفات */
async function confirmShot(){
  if(!LOC.src) return;
  const s = LOC.sel || { x: 0, y: 0, w: LOC.src.width, h: LOC.src.height };
  if(s.w < 20 || s.h < 20){ flash('المساحة المحددة صغيرة جدًا'); return; }
  const scale = Math.min(1, 2000 / s.w);
  const out = document.createElement('canvas');
  out.width = Math.round(s.w * scale); out.height = Math.round(s.h * scale);
  out.getContext('2d').drawImage(LOC.src, s.x, s.y, s.w, s.h, 0, 0, out.width, out.height);
  const dataUrl = out.toDataURL('image/jpeg', 0.9);
  for(const d of await siteDocs()) await docDelete(d.id);
  const id = uid();
  await idbPut({ id, clientId: DB.active, kind: 'site', name: 'لقطة الموقع', created: new Date().toISOString(), dataUrl });
  auditAdd({ type: 'doc', action: 'add', docId: id, kind: 'site', clientId: DB.active });
  save(); closeCrop();
  await refreshArchive(); await renderLocation();
  flash('تمت إضافة لقطة الموقع إلى الملف');
}

function initLocation(){
  document.getElementById('loc-shot').addEventListener('click', async () => {
    const c = await captureScreen(); if(c) openCrop(c);
  });
  document.getElementById('loc-file').addEventListener('change', async e => {
    const f = e.target.files[0]; if(!f) return;
    openCrop(await fileToCanvas(f)); e.target.value = '';
  });
  const cv = document.getElementById('loc-cv');
  cv.addEventListener('pointerdown', e => { LOC.drag = cropPoint(e); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => {
    if(!LOC.drag) return;
    const p = cropPoint(e), a = LOC.drag;
    LOC.sel = { x: Math.min(a.x, p.x), y: Math.min(a.y, p.y), w: Math.abs(p.x - a.x), h: Math.abs(p.y - a.y) };
    drawCrop();
  });
  cv.addEventListener('pointerup', () => { LOC.drag = null; });
  document.getElementById('loc-ok').addEventListener('click', confirmShot);
  document.getElementById('loc-retake').addEventListener('click', async () => { const c = await captureScreen(); if(c) openCrop(c); });
  document.getElementById('loc-cancel').addEventListener('click', closeCrop);
  document.getElementById('loc-del').addEventListener('click', async () => {
    if(!LOC.doc || !confirm('حذف صورة الموقع الحالية؟ تبقى قابلة للاستعادة من المحذوفات.')) return;
    await docDelete(LOC.doc.id); await renderLocation();
  });
  renderLocation();
}

/* الطباعة: صفحة موقع التركيب بعد المخططات، وتنبيه إن لم تُؤخذ اللقطة بعد.
   الصورة تُقرأ من LOC.doc، وتُحدَّث قبل المعاينة في زر الاستمارات. */
function buildLocation(){
  const site = (DB.client && DB.client.site_name) || '…………';
  if(!LOC.doc) return `<div class="plp"><div class="plt">موقع التركيب — ${esc(site)}</div><p class="note">لم تُؤخذ لقطة الموقع بعد</p></div>`;
  return `<div class="plp locp"><div class="plt">موقع التركيب — ${esc(site)}</div>${siteBlockHTML(LOC.doc.dataUrl)}</div>`;
}
FORMS.location = buildLocation;
