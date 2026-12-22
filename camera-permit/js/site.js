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
  save(); closeCrop();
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
    await docDelete(LOC.doc.id); await renderLocation();
  });
  document.getElementById('loc-shot').hidden = !locSupportsCapture();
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
