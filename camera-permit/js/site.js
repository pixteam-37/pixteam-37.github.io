/* ============================================================
   صورة موقع التركيب: لقطة من خرائط Google Earth (أو أي خريطة مفتوحة في المتصفح).
   الزبون يحدد المكان في الخريطة، ثم يضغط "أخذ لقطة": يختار المتصفح النافذة أو التبويب،
   ويُقتطع الجزء المطلوب، ثم تُضاف الصورة للملف مع معلومات الزبون أسفلها.
   الصورة تُحفظ كوثيقة من نوع "site" في الأرشيف (تُسجَّل في السجل ويمكن التراجع عنها)،
   واللقطة الجديدة تحلّ محل السابقة التي تبقى في المحذوفات.
   ============================================================ */
const LOC = { src: null, sel: null, drag: null, doc: null };

function siteMap(){ return (DB.client && DB.client.map) || {}; }
/* حالة اكتمال الملف: تُحسب من وجود لقطة الموقع فعلًا (تُحدَّث بعد الالتقاط أو الحذف) */
async function syncMapFlag(){
  const has = (await siteDocs()).length > 0;
  DB.client = DB.client || {};
  DB.client.map = Object.assign({}, DB.client.map || {}, { date: has ? ((DB.client.map && DB.client.map.date) || new Date().toISOString().slice(0, 10)) : '' });
}
async function siteDocs(){
  return (await idbAll()).filter(d => d.clientId === DB.active && d.kind === 'site' && !d.deletedAt)
    .sort((a, b) => b.created.localeCompare(a.created));
}
/* معلومات الزبون أسفل الصورة: الفارغة تُحذف */
/* هل صاحب الطلب شخص معنوي (مؤسسة أو إدارة) */
function isOrgClient(){ return (DB.client || {}).client_type === 'شخص معنوي'; }
function siteRows(){
  const c = DB.client || {};
  // العنوان ثم الهاتف (أو الهاتفان مع نوع كل واحد)، والمسؤول إن كان المكان لمؤسسة أو إدارة
  const phones = [[c.phone, c.phone_kind], [c.phone2, c.phone2_kind]]
    .filter(([n]) => String(n || '').trim())
    .map(([n, k]) => `${n}${k ? ' (' + k + ')' : ''}`);
  const rows = [['العنوان', c.site_address || '/']];
  if(isOrgClient()) rows.push([c.org_role || 'المسير', c.org_manager || '/']);
  rows.push(['الهاتف', phones.length ? phones.join(' - ') : '/']);
  return rows;
}
/* موقع التركيب كما يظهر على الشاشة وفي الطباعة: الصورة ثم المعلومات أسفلها */
/* عنوان المكان: «محل السيد اللقب الاسم» أو اسم المؤسسة (يُستعمل في موقع التركيب والمخطط) */
function siteLabel(){
  const c = DB.client || {};
  if(isOrgClient()) return c.site_name || '/';
  const kind = (c.site_type || 'محل').replace(/\s*تجاري\s*$/, '').trim() || 'محل';
  return `${kind} السيد ${clientName() || '/'}`;
}
function siteBlockHTML(src){
  // العنوان الأعلى: للشخص الطبيعي "محل السيد فلان"، وللمؤسسة أو الإدارة اسمها كما هو
  const c = DB.client || {};
  let label;
  if(isOrgClient()) label = c.site_name || '/';
  else {
    const kind = (c.site_type || 'محل').replace(/\s*تجاري\s*$/, '').trim() || 'محل';
    label = `${kind} السيد ${clientName() || '/'}`;
  }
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

/* ---------- أخذ اللقطة من الشاشة (حاسوب) أو رفع صورة (هاتف وأي جهاز) ---------- */
const LOC_MAX_W = 3000; // أعلى عرض للحفظ (جودة عالية مع حجم معقول)
const LOC_ADJ = { b: 0, c: 0, s: 0 };
const LOC_ANN = { tool: 'sel', list: [], start: null, text: null };

function locSupportsCapture(){
  return !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
}
async function captureScreen(){
  if(!locSupportsCapture()){
    flash('أخذ اللقطة من الشاشة غير متاح في هذا الجهاز. التقط لقطة بجهازك ثم اختر "رفع لقطة"');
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

/* تعديل الإضاءة والتباين والألوان على كل البكسلات (يعمل على كل المتصفحات) */
function adjustCanvas(src, b, c, s){
  const out = document.createElement('canvas');
  out.width = src.width; out.height = src.height;
  const ctx = out.getContext('2d');
  ctx.drawImage(src, 0, 0);
  if(!b && !c && !s) return out;
  const img = ctx.getImageData(0, 0, out.width, out.height), d = img.data;
  const add = b * 2.55, k = (c + 100) / 100, sf = (s + 100) / 100;
  for(let i = 0; i < d.length; i += 4){
    let r = d[i] + add, g = d[i + 1] + add, bl = d[i + 2] + add;
    r = (r - 128) * k + 128; g = (g - 128) * k + 128; bl = (bl - 128) * k + 128;
    const gray = 0.3 * r + 0.59 * g + 0.11 * bl;
    d[i] = gray + (r - gray) * sf; d[i + 1] = gray + (g - gray) * sf; d[i + 2] = gray + (bl - gray) * sf;
  }
  ctx.putImageData(img, 0, 0);
  return out;
}
/* رسم الرموز والكتابة على الصورة الكاملة (إحداثيات المصدر) */
function drawAnnotations(ctx, list, w){
  const lw = Math.max(3, w / 350), rad = Math.max(14, w / 55), fs = Math.max(28, w / 28);
  ctx.save();
  for(const a of list){
    ctx.lineWidth = lw; ctx.strokeStyle = '#e11d48'; ctx.fillStyle = '#e11d48';
    if(a.t === 'pin'){
      ctx.beginPath(); ctx.arc(a.x, a.y, rad, 0, Math.PI * 2); ctx.fillStyle = 'rgba(225,29,72,.25)'; ctx.fill(); ctx.strokeStyle = '#e11d48'; ctx.stroke();
      ctx.beginPath(); ctx.arc(a.x, a.y, rad * 0.22, 0, Math.PI * 2); ctx.fillStyle = '#e11d48'; ctx.fill();
    } else if(a.t === 'circle'){
      const cx = (a.x + a.x2) / 2, cy = (a.y + a.y2) / 2;
      ctx.beginPath(); ctx.ellipse(cx, cy, Math.abs(a.x2 - a.x) / 2, Math.abs(a.y2 - a.y) / 2, 0, 0, Math.PI * 2); ctx.stroke();
    } else if(a.t === 'arrow'){
      const ang = Math.atan2(a.y2 - a.y, a.x2 - a.x), hl = rad * 1.2;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x2, a.y2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(a.x2, a.y2);
      ctx.lineTo(a.x2 - hl * Math.cos(ang - 0.4), a.y2 - hl * Math.sin(ang - 0.4));
      ctx.lineTo(a.x2 - hl * Math.cos(ang + 0.4), a.y2 - hl * Math.sin(ang + 0.4));
      ctx.closePath(); ctx.fill();
    } else if(a.t === 'text'){
      ctx.font = `bold ${fs}px ${(typeof plFontCSS === 'function') ? plFontCSS() : 'Arial, Tahoma, sans-serif'}`; ctx.textBaseline = 'top';
      ctx.lineWidth = Math.max(4, fs / 6); ctx.strokeStyle = '#fff'; ctx.strokeText(a.text, a.x, a.y);
      ctx.fillStyle = '#e11d48'; ctx.fillText(a.text, a.x, a.y);
    }
  }
  ctx.restore();
}
/* الصورة بعد التعديل والرموز (بالدقة الكاملة) */
function locComposite(){
  const base = adjustCanvas(LOC.src, LOC_ADJ.b, LOC_ADJ.c, LOC_ADJ.s);
  const ctx = base.getContext('2d');
  drawAnnotations(ctx, LOC_ANN.list, base.width);
  return base;
}
/* واجهة الاقتطاع */
function openCrop(src){
  LOC.src = src; LOC.sel = null; LOC.drag = null;
  LOC_ANN.list = []; LOC_ANN.tool = 'sel';
  LOC_ADJ.b = LOC_ADJ.c = LOC_ADJ.s = 0;
  ['loc-b','loc-c','loc-s'].forEach(id => document.getElementById(id).value = 0);
  const cv = document.getElementById('loc-cv');
  cv.width = src.width; cv.height = src.height;
  locZoom(1);
  document.getElementById('loc-crop').hidden = false;
  locSetTool('sel');
  drawCrop();
  document.getElementById('loc-crop').scrollIntoView({ behavior: 'smooth' });
}
function drawCrop(){
  const cv = document.getElementById('loc-cv'), ctx = cv.getContext('2d');
  const comp = locComposite();
  ctx.drawImage(comp, 0, 0);
  if(LOC.sel){
    const s = LOC.sel;
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(comp, s.x, s.y, s.w, s.h, s.x, s.y, s.w, s.h);
    ctx.lineWidth = Math.max(2, cv.width / 400); ctx.strokeStyle = '#fbbf24';
    ctx.strokeRect(s.x, s.y, s.w, s.h);
  }
  document.getElementById('loc-size').textContent = `حجم الصورة الناتجة: ${LOC.sel ? Math.round(LOC.sel.w) : cv.width} × ${LOC.sel ? Math.round(LOC.sel.h) : cv.height} بكسل`;
}
function cropPoint(e){
  const cv = document.getElementById('loc-cv'), r = cv.getBoundingClientRect();
  return { x: Math.min(cv.width, Math.max(0, (e.clientX - r.left) * cv.width / r.width)),
           y: Math.min(cv.height, Math.max(0, (e.clientY - r.top) * cv.height / r.height)) };
}
function locSetTool(t){
  LOC_ANN.tool = t;
  document.querySelectorAll('[data-lt]').forEach(b => b.classList.toggle('on', b.dataset.lt === t));
  document.getElementById('loc-cv').style.cursor = t === 'sel' ? 'crosshair' : 'copy';
  const hint = { sel: 'اسحب لتحديد الجزء المطلوب', pin: 'اضغط على الموقع لوضع علامة تحديد المكان', circle: 'اسحب لرسم دائرة حول المكان', arrow: 'اسحب لرسم سهم نحو المكان', text: 'اضغط على الصورة لكتابة نص' };
  document.getElementById('loc-hint').textContent = hint[t] || '';
}
function closeCrop(){ LOC.src = null; LOC.sel = null; LOC.drag = null; LOC_ANN.list = []; document.getElementById('loc-crop').hidden = true; }

/* تأكيد: تُطبَّق التعديلات والرموز والاقتطاع، وتُضاف الصورة للملف، وتُنقل اللقطة السابقة إلى المحذوفات */
async function confirmShot(){
  if(!LOC.src) return;
  const comp = locComposite();
  const s = LOC.sel || { x: 0, y: 0, w: comp.width, h: comp.height };
  if(s.w < 20 || s.h < 20){ flash('المساحة المحددة صغيرة جدًا'); return; }
  const scale = Math.min(1, LOC_MAX_W / s.w);
  const out = document.createElement('canvas');
  out.width = Math.round(s.w * scale); out.height = Math.round(s.h * scale);
  out.getContext('2d').drawImage(comp, s.x, s.y, s.w, s.h, 0, 0, out.width, out.height);
  const dataUrl = out.toDataURL('image/jpeg', 0.93);
  for(const d of await siteDocs()) await docDelete(d.id);
  const id = uid();
  await idbPut({ id, clientId: DB.active, kind: 'site', name: 'لقطة الموقع', created: new Date().toISOString(), dataUrl });
  auditAdd({ type: 'doc', action: 'add', docId: id, kind: 'site', clientId: DB.active });
  await syncMapFlag(); save(); closeCrop();
  await refreshArchive(); await renderLocation();
  flash('تمت إضافة لقطة الموقع إلى الملف');
}

function locPointerDown(e){
  const cv = document.getElementById('loc-cv'), p = cropPoint(e);
  const t = LOC_ANN.tool;
  if(t === 'text'){
    const txt = prompt('النص الذي تريد كتابته على الصورة:');
    if(txt && txt.trim()){ LOC_ANN.list.push({ t: 'text', x: p.x, y: p.y, text: txt.trim() }); drawCrop(); }
    return;
  }
  if(t === 'pin'){ LOC_ANN.list.push({ t: 'pin', x: p.x, y: p.y }); drawCrop(); return; }
  LOC.drag = p; LOC_ANN.start = p; cv.setPointerCapture(e.pointerId);
}
function locPointerMove(e){
  if(!LOC.drag) return;
  const p = cropPoint(e), a = LOC.drag;
  if(LOC_ANN.tool === 'sel'){
    LOC.sel = { x: Math.min(a.x, p.x), y: Math.min(a.y, p.y), w: Math.abs(p.x - a.x), h: Math.abs(p.y - a.y) };
    drawCrop();
  } else {
    LOC_ANN.preview = { t: LOC_ANN.tool, x: a.x, y: a.y, x2: p.x, y2: p.y };
    drawCrop(); drawPreviewShape();
  }
}
function drawPreviewShape(){
  const cv = document.getElementById('loc-cv'), ctx = cv.getContext('2d');
  if(LOC_ANN.preview) drawAnnotations(ctx, [LOC_ANN.preview], cv.width);
}
function locPointerUp(e){
  if(!LOC.drag) return;
  const p = cropPoint(e), a = LOC.drag;
  if(LOC_ANN.tool !== 'sel' && (Math.abs(p.x - a.x) > 6 || Math.abs(p.y - a.y) > 6)){
    LOC_ANN.list.push({ t: LOC_ANN.tool, x: a.x, y: a.y, x2: p.x, y2: p.y });
  }
  LOC.drag = null; LOC_ANN.preview = null;
  drawCrop();
}

function initLocation(){
  document.getElementById('map-capture').addEventListener('click', mapCapture);
  /* تكبير وتصغير المكان قبل أخذ اللقطة: تغيير مستوى الخريطة ثم التقاط الصورة من جديد */
function mapStep(d){
  const sel = document.getElementById('map-zoom');
  const i = Math.min(sel.options.length - 1, Math.max(0, sel.selectedIndex + d));
  sel.selectedIndex = i;
  if(parseLatLng(document.getElementById('map-coords').value)) mapCapture();
}
document.getElementById('map-zin').addEventListener('click', () => mapStep(1));
document.getElementById('map-zout').addEventListener('click', () => mapStep(-1));
document.getElementById('loc-zin').addEventListener('click', () => locZoom(LOC.zoom * 1.25));
  document.getElementById('loc-zout').addEventListener('click', () => locZoom(LOC.zoom / 1.25));
  document.getElementById('loc-zfit').addEventListener('click', () => locZoom(1));
  document.getElementById('loc-shot').addEventListener('click', async () => {
    const c = await captureScreen(); if(c) openCrop(c);
  });
  document.getElementById('loc-file').addEventListener('change', async e => {
    const f = e.target.files[0]; if(!f) return;
    openCrop(await fileToCanvas(f)); e.target.value = '';
  });
  const cv = document.getElementById('loc-cv');
  cv.addEventListener('pointerdown', locPointerDown);
  cv.addEventListener('pointermove', locPointerMove);
  cv.addEventListener('pointerup', locPointerUp);
  cv.addEventListener('pointercancel', () => { LOC.drag = null; LOC_ANN.preview = null; drawCrop(); });
  document.querySelectorAll('[data-lt]').forEach(b => b.addEventListener('click', () => locSetTool(b.dataset.lt)));
  ['loc-b','loc-c','loc-s'].forEach(id => document.getElementById(id).addEventListener('input', () => {
    LOC_ADJ.b = +document.getElementById('loc-b').value;
    LOC_ADJ.c = +document.getElementById('loc-c').value;
    LOC_ADJ.s = +document.getElementById('loc-s').value;
    drawCrop();
  }));
  document.getElementById('loc-full').addEventListener('click', () => { LOC.sel = null; drawCrop(); });
  document.getElementById('loc-undo').addEventListener('click', () => { LOC_ANN.list.pop(); drawCrop(); });
  document.getElementById('loc-clear').addEventListener('click', () => { LOC_ANN.list = []; drawCrop(); });
  document.getElementById('loc-ok').addEventListener('click', confirmShot);
  document.getElementById('loc-retake').addEventListener('click', async () => { const c = await captureScreen(); if(c) openCrop(c); });
  document.getElementById('loc-cancel').addEventListener('click', closeCrop);
  document.getElementById('loc-del').addEventListener('click', async () => {
    if(!LOC.doc || !confirm('حذف صورة الموقع الحالية؟ تبقى قابلة للاستعادة من المحذوفات.')) return;
    await docDelete(LOC.doc.id); await syncMapFlag(); await renderLocation();
  });
  document.getElementById('loc-shot').hidden = !locSupportsCapture();
  renderLocation();
}

/* الطباعة: صفحة موقع التركيب بعد المخططات، وتنبيه إن لم تُؤخذ اللقطة بعد.
   الصورة تُقرأ من LOC.doc، وتُحدَّث قبل المعاينة في زر الاستمارات. */
function buildLocation(){
  const site = (DB.client && DB.client.site_name) || '/';
  if(!LOC.doc) return `<div class="plp"><div class="plt">موقع التركيب — ${esc(site)}</div><p class="note">لم تُؤخذ لقطة الموقع بعد</p></div>`;
  return `<div class="plp locp land"><div class="plt">موقع التركيب — ${esc(site)}</div>${siteBlockHTML(LOC.doc.dataUrl)}</div>`;
}
FORMS.location = buildLocation;


/* ---------- صورة الموقع من الإحداثيات (بدون لقطة شاشة) ---------- */
const MAP_SOURCES = {
  street: { url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`, credit: '© OpenStreetMap contributors' },
  sat: { url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`, credit: 'Esri, Maxar, Earthstar Geographics' },
  // مصدر احتياطي للشوارع إن تعذر الأول (مثلًا بسبب الشبكة أو حظر الخادم)
  streetAlt: { url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${x}`, credit: 'Esri, HERE, Garmin, OpenStreetMap contributors' }
};
/* يقبل: 36.912345, 8.401234 أو 36°54'44"N 8°24'04"E */
function parseLatLng(str){
  const t = normDigits(String(str || '')).replace(/[٫،]/g, '.').trim();
  const dms = [...t.matchAll(/(\d{1,3})\s*°\s*(\d{1,2})\s*['′]\s*(\d{1,2}(?:\.\d+)?)\s*["″]?\s*([NSEW])?/gi)];
  if(dms.length >= 2){
    const v = m => { const d = (+m[1]) + (+m[2]) / 60 + (+m[3]) / 3600; return /[SW]/i.test(m[4] || '') ? -d : d; };
    const a = v(dms[0]), b = v(dms[1]);
    return /[EW]/i.test(dms[0][4] || '') || /[NS]/i.test(dms[1][4] || '') ? { lat: /[EW]/i.test(dms[0][4]||'') ? b : a, lng: /[EW]/i.test(dms[0][4]||'') ? a : b } : { lat: a, lng: b };
  }
  const m = t.match(/(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([NS])?\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])?/i);
  if(!m) return null;
  let lat = +m[1], lng = +m[3];
  if(m[2] && /S/i.test(m[2])) lat = -Math.abs(lat);
  if(m[4] && /W/i.test(m[4])) lng = -Math.abs(lng);
  if(Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}
function lonLatToTile(lat, lng, z){
  const n = Math.pow(2, z), latR = lat * Math.PI / 180;
  return { x: (lng + 180) / 360 * n, y: (1 - Math.log(Math.tan(latR) + 1 / Math.cos(latR)) / Math.PI) / 2 * n };
}
function loadTile(url){
  return new Promise((res, rej) => {
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => res(img); img.onerror = () => rej(new Error('تعذر تحميل الخريطة. تحقق من الإنترنت.'));
    img.src = url;
  });
}
async function mapCapture(){
  const st = document.getElementById('map-status');
  const pt = parseLatLng(document.getElementById('map-coords').value);
  if(!pt){ st.textContent = 'الإحداثيات غير مفهومة. انسخها من Google Earth بالشكل: 36.912345, 8.401234'; return; }
  const z = +document.getElementById('map-zoom').value || 18;
  const src = MAP_SOURCES[document.getElementById('map-style').value] || MAP_SOURCES.street;
  const W = 1200, H = 900, T = 256;
  const c = lonLatToTile(pt.lat, pt.lng, z);
  const px0 = c.x * T - W / 2, py0 = c.y * T - H / 2;
  const tx0 = Math.floor(px0 / T), ty0 = Math.floor(py0 / T);
  const tx1 = Math.floor((px0 + W) / T), ty1 = Math.floor((py0 + H) / T);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#e5e7eb'; g.fillRect(0, 0, W, H);
  st.textContent = 'جارٍ تحميل صورة المكان...';
  const drawAll = async (S) => {
    const jobs = [];
    for(let ty = ty0; ty <= ty1; ty++) for(let tx = tx0; tx <= tx1; tx++){
      const max = Math.pow(2, z);
      if(ty < 0 || ty >= max) continue;
      const wx = ((tx % max) + max) % max;
      jobs.push(loadTile(S.url(z, wx, ty)).then(img => g.drawImage(img, tx * T - px0, ty * T - py0, T, T)));
    }
    await Promise.all(jobs);
  };
  let used = src;
  try{
    await drawAll(src);
  }catch(e){
    // محاولة ثانية بمصدر آخر قبل الاستسلام
    const alt = src === MAP_SOURCES.street ? MAP_SOURCES.streetAlt : MAP_SOURCES.street;
    try{
      g.fillStyle = '#e5e7eb'; g.fillRect(0, 0, W, H);
      await drawAll(alt); used = alt;
    }catch(e2){
      st.textContent = 'تعذر تحميل الخريطة من المصدرين. تحقق من اتصال الإنترنت ثم أعد المحاولة (قد يكون الاتصال بطيئًا أو محجوبًا).';
      return;
    }
  }
  // علامة المكان في المنتصف تمامًا
  const mx = W / 2, my = H / 2;
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(mx, my + 34, 16, 6, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(mx, my + 34); g.lineTo(mx - 16, my - 6); g.lineTo(mx + 16, my - 6); g.closePath();
  g.fillStyle = '#dc2626'; g.fill();
  g.beginPath(); g.arc(mx, my - 22, 22, 0, Math.PI * 2); g.fillStyle = '#dc2626'; g.fill();
  g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke();
  g.beginPath(); g.arc(mx, my - 22, 8, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
  // الحقوق وإحداثيات المكان أسفل الصورة
  g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(0, H - 30, W, 30);
  g.fillStyle = '#111'; g.font = '16px Arial'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText(`${pt.lat.toFixed(6)}, ${pt.lng.toFixed(6)}   |   ${used.credit}`, 10, H - 15);
  st.textContent = 'تم التقاط الصورة. حدّد الحواف إن لزم ثم اضغط تأكيد.';
  openCrop(cv);
}

/* تكبير وتصغير الصورة في محرر الاقتطاع (تتحرك داخل الإطار بالتمرير) */
LOC.zoom = 1;
function locZoom(f){
  LOC.zoom = Math.min(4, Math.max(0.5, f));
  const cv = document.getElementById('loc-cv');
  cv.style.width = (LOC.zoom * 100).toFixed(0) + '%';
  document.getElementById('loc-zlabel').textContent = Math.round(LOC.zoom * 100) + '%';
}
