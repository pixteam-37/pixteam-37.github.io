/* ============================================================
   محرر مخطط الكاميرات (متعدد الطوابق)
   الإحداثيات مرجعية على لوحة 1000×700 وتُحفظ بالنسب.
   ============================================================ */
const PL_W = 1000, PL_H = 700;
const PL_TOOLS = [
  ['sel', 'تحديد / نقل'],
  ['cam_in', 'كاميرا داخلية'],
  ['cam_out', 'كاميرا خارجية'],
  ['door', 'باب'],
  ['window', 'نافذة'],
  ['stair', 'سلم'],
  ['wall', 'جدار (اسحب لرسم)'],
  ['text', 'نص']
];
const PL_ANGLE_TYPES = ['cam_in', 'cam_out', 'door', 'stair', 'window'];
const PL_CAM_TYPES = ['cam_in', 'cam_out'];
const PL = { floor: 0, tool: 'sel', sel: null, drag: null, wallStart: null, imgs: {}, cv: null, cx: null };

function plFloor(){ return DB.plans[PL.floor] || DB.plans[0]; }
function plPoint(e){
  const r = PL.cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * PL_W, y: (e.clientY - r.top) / r.height * PL_H };
}
function plDist(a, b){ return Math.hypot(a.x - b.x, a.y - b.y); }
function plSegDist(p, a, b){
  const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L));
  return plDist(p, { x: a.x + t * dx, y: a.y + t * dy });
}
function plHit(p){
  const items = plFloor().items;
  for(let i = items.length - 1; i >= 0; i--){
    const it = items[i];
    if(it.t === 'wall'){ if(plSegDist(p, it, { x: it.x2, y: it.y2 }) < 12) return it; }
    else if(plDist(p, it) < 18) return it;
  }
  return null;
}
function plCounts(floor){
  const c = { in: 0, out: 0, door: 0, window: 0, stair: 0 };
  for(const it of floor.items){
    if(it.t === 'cam_in') c.in++; else if(it.t === 'cam_out') c.out++;
    else if(it.t === 'door') c.door++; else if(it.t === 'window') c.window++; else if(it.t === 'stair') c.stair++;
  }
  return c;
}
/* كل الأرقام التسلسلية المسجلة في قائمة المعدات */
function plAllSerials(){
  // أجهزة التسجيل (XVR) ليست كاميرات، فلا تُربط بالمخطط
  return DB.equip.filter(e => e.des !== 'جهاز تسجيل')
    .flatMap(e => (e.serials || '').split('\n').map(x => x.trim()).filter(Boolean));
}
/* الأرقام المرتبطة بكاميرات في كل الطوابق */
function plUsedSerials(exceptId){
  const used = new Map();
  DB.plans.forEach((f, fi) => f.items.forEach(it => { if(it.serial && it.id !== exceptId) used.set(it.serial, `${f.name} - C${plCamNumber(f, it)}`); }));
  return used;
}
function plCamNumber(floor, it){
  let n = 0;
  for(const x of floor.items){ if(PL_CAM_TYPES.includes(x.t)) n++; if(x === it) return n; }
  return n;
}

/* ---------- الرسم (يُستعمل للمحرر وللتصدير والطباعة) ---------- */
function plDrawFloor(ctx, floor, opts){
  opts = opts || {};
  ctx.save();
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, PL_W, PL_H);
  if(floor.bg){
    let img = PL.imgs[floor.bg];
    if(!img){ img = new Image(); img.src = floor.bg; PL.imgs[floor.bg] = img; img.onload = () => plRedraw(); }
    if(img.complete && img.naturalWidth){
      const s = Math.min(PL_W / img.naturalWidth, PL_H / img.naturalHeight);
      const w = img.naturalWidth * s, h = img.naturalHeight * s;
      ctx.globalAlpha = 0.6; ctx.drawImage(img, (PL_W - w) / 2, (PL_H - h) / 2, w, h); ctx.globalAlpha = 1;
    }
  }
  if(opts.grid){
    ctx.strokeStyle = 'rgba(0,0,0,.06)'; ctx.lineWidth = 1;
    for(let x = 0; x <= PL_W; x += 50){ ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, PL_H); ctx.stroke(); }
    for(let y = 0; y <= PL_H; y += 50){ ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(PL_W, y); ctx.stroke(); }
  }
  // الجدران أولًا
  ctx.strokeStyle = '#111'; ctx.lineCap = 'square'; ctx.lineWidth = 8;
  for(const it of floor.items){
    if(it.t !== 'wall') continue;
    ctx.beginPath(); ctx.moveTo(it.x, it.y); ctx.lineTo(it.x2, it.y2); ctx.stroke();
  }
  // مخروط الرؤية للكاميرات
  for(const it of floor.items){
    if(!PL_CAM_TYPES.includes(it.t)) continue;
    const len = it.t === 'cam_out' ? 180 : 130, half = 28 * Math.PI / 180;
    const a = (it.a || 0) * Math.PI / 180;
    ctx.beginPath(); ctx.moveTo(it.x, it.y);
    ctx.arc(it.x, it.y, len, a - half, a + half); ctx.closePath();
    ctx.fillStyle = it.t === 'cam_out' ? 'rgba(234,88,12,.18)' : 'rgba(29,78,216,.16)';
    ctx.fill();
  }
  // الرموز
  for(const it of floor.items){
    if(it.t === 'wall') continue;
    plDrawIcon(ctx, it);
    if(opts.selected && it === opts.selected){
      ctx.setLineDash([5, 4]); ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(it.x, it.y, 24, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  // الوسوم وأرقام الكاميرات
  ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.font = 'bold 15px Arial'; ctx.fillStyle = '#111';
  for(const it of floor.items){
    if(it.t === 'wall' || it.t === 'text') continue;
    let label = it.label || '';
    if(PL_CAM_TYPES.includes(it.t)){
      label = 'C' + plCamNumber(floor, it) + (it.label ? ' ' + it.label : '');
      if(it.serial) label += '\n' + it.serial;
    }
    if(label) label.split('\n').forEach((ln, k) => ctx.fillText(ln, it.x, it.y + 16 + k * 16));
  }
  if(opts.legend) plDrawLegend(ctx);
  ctx.restore();
}
function plDrawIcon(ctx, it){
  ctx.save();
  ctx.translate(it.x, it.y);
  const a = (it.a || 0) * Math.PI / 180;
  if(it.t === 'cam_in'){
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#1d4ed8'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.rotate(a); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(7, 0, 3, 0, Math.PI * 2); ctx.fill();
  } else if(it.t === 'cam_out'){
    ctx.fillStyle = '#ea580c'; ctx.fillRect(-9, -9, 18, 18);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(-9, -9, 18, 18);
    ctx.rotate(a); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(7, 0, 3, 0, Math.PI * 2); ctx.fill();
  } else if(it.t === 'door'){
    ctx.rotate(a); ctx.strokeStyle = '#111'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(-14, 0, 14, 0, -Math.PI / 2, true); ctx.stroke();
  } else if(it.t === 'window'){
    ctx.rotate(a); ctx.strokeStyle = '#0ea5e9'; ctx.fillStyle = '#e0f2fe'; ctx.lineWidth = 2;
    ctx.fillRect(-16, -5, 32, 10); ctx.strokeRect(-16, -5, 32, 10);
    ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(16, 0); ctx.stroke();
  } else if(it.t === 'stair'){
    ctx.rotate(a); ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5; ctx.fillStyle = '#fff';
    ctx.fillRect(-16, -12, 32, 24); ctx.strokeRect(-16, -12, 32, 24);
    for(let i = -12; i <= 12; i += 6){ ctx.beginPath(); ctx.moveTo(-16, i); ctx.lineTo(16, i); ctx.stroke(); }
  } else if(it.t === 'text'){
    ctx.fillStyle = '#111'; ctx.font = 'bold 18px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(it.label || 'نص', 0, 0);
  }
  ctx.restore();
}
function plDrawLegend(ctx){
  const x = PL_W - 210, y = PL_H - 190;
  ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5;
  ctx.fillRect(x, y, 200, 180); ctx.strokeRect(x, y, 200, 180);
  ctx.fillStyle = '#111'; ctx.font = 'bold 15px Arial'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.fillText('مفتاح الرموز', x + 190, y + 16);
  const rows = [['cam_in', 'كاميرا داخلية'], ['cam_out', 'كاميرا خارجية'], ['door', 'باب'], ['window', 'نافذة'], ['stair', 'سلم']];
  rows.forEach(([t, l], i) => {
    const yy = y + 42 + i * 26;
    plDrawIcon(ctx, { t, x: x + 25, y: yy, a: 0 });
    ctx.fillStyle = '#111'; ctx.font = '14px Arial'; ctx.fillText(l, x + 190, yy);
  });
}

/* ---------- المحرر ---------- */
function plRedraw(){
  if(!PL.cx) return;
  plDrawFloor(PL.cx, plFloor(), { grid: true, selected: plSelected(), legend: true });
  plRenderSummary();
}
function plSelected(){ return plFloor().items.find(x => x.id === PL.sel) || null; }

function plRenderFloorSelect(){
  const sel = document.getElementById('pl-floor');
  sel.innerHTML = DB.plans.map((f, i) => `<option value="${i}">${esc(f.name)}</option>`).join('');
  sel.value = PL.floor;
  document.getElementById('pl-fname').value = plFloor().name;
}
function plRenderSummary(){
  const f = plFloor(), c = plCounts(f);
  const total = DB.plans.reduce((s, x) => s + x.items.filter(i => PL_CAM_TYPES.includes(i.t)).length, 0);
  const serials = plAllSerials(), linked = plUsedSerials(null);
  document.getElementById('pl-summary').textContent =
    `كاميرات داخلية: ${c.in} | خارجية: ${c.out} | أبواب: ${c.door} | نوافذ: ${c.window} | سلالم: ${c.stair} — إجمالي الكاميرات في كل الطوابق: ${total} — ` +
    `الأرقام التسلسلية المسجلة: ${serials.length} | مربوطة بكاميرا: ${linked.size} | غير مربوطة: ${serials.filter(x => !linked.has(x)).length}`;
}
function plRenderProps(){
  const box = document.getElementById('pl-props');
  const it = plSelected();
  if(!it){ box.innerHTML = '<span class="note">اختر رمزًا من المخطط لتعديل خصائصه.</span>'; return; }
  const names = Object.fromEntries(PL_TOOLS);
  let html = `<b>${esc(names[it.t] || it.t)}</b> `;
  if(PL_ANGLE_TYPES.includes(it.t)){
    html += `<label>الاتجاه <input type="range" id="pl-angle" min="0" max="359" value="${it.a || 0}"> <span id="pl-angle-v">${it.a || 0}°</span></label> `;
  }
  if(PL_CAM_TYPES.includes(it.t)){
    const used = plUsedSerials(it.id);
    const opts = plAllSerials().map(sn => used.has(sn)
      ? `<option value="${esc(sn)}" disabled>${esc(sn)} (مربوط بـ ${esc(used.get(sn))})</option>`
      : `<option value="${esc(sn)}" ${it.serial === sn ? 'selected' : ''}>${esc(sn)}</option>`).join('');
    html += `<label>الرقم التسلسلي <select id="pl-serial"><option value="">— بدون —</option>${opts}</select></label> `;
  }
  if(it.t !== 'wall') html += `<label>وسم <input id="pl-label" value="${esc(it.label || '')}" placeholder="اختياري"></label> `;
  html += `<button class="warn sm" id="pl-del">حذف الرمز</button>`;
  box.innerHTML = html;
  const ang = document.getElementById('pl-angle');
  if(ang) ang.addEventListener('input', () => { it.a = +ang.value; document.getElementById('pl-angle-v').textContent = it.a + '°'; plRedraw(); plSave(); });
  const sn = document.getElementById('pl-serial');
  if(sn) sn.addEventListener('change', () => { it.serial = sn.value; plSave(); plRedraw(); plRenderProps(); plRenderSummary(); });
  const lab = document.getElementById('pl-label');
  if(lab) lab.addEventListener('input', () => { it.label = lab.value; plRedraw(); plSave(); });
  document.getElementById('pl-del').addEventListener('click', plDeleteSelected);
}
function plDeleteSelected(){
  const f = plFloor();
  f.items = f.items.filter(x => x.id !== PL.sel);
  PL.sel = null; plSave(); plRedraw(); plRenderProps();
}
function plSave(){ auditPlans(); save(); }
function plSetTool(t){
  PL.tool = t;
  document.querySelectorAll('#pl-tools button').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
  PL.cv.style.cursor = t === 'sel' ? 'default' : 'crosshair';
}

function plBindCanvas(){
  const cv = PL.cv;
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId);
    const p = plPoint(e);
    if(PL.tool === 'sel'){
      const hit = plHit(p);
      PL.sel = hit ? hit.id : null;
      if(hit){
        PL.drag = { id: hit.id, last: p };
      }
      plRedraw(); plRenderProps();
    } else if(PL.tool === 'wall'){
      PL.wallStart = p;
    } else {
      const it = { id: uid(), t: PL.tool, x: Math.round(p.x), y: Math.round(p.y), a: 0 };
      if(PL.tool === 'text') it.label = 'نص';
      plFloor().items.push(it);
      PL.sel = it.id; plSave(); plRedraw(); plRenderProps();
    }
  });
  cv.addEventListener('pointermove', e => {
    const p = plPoint(e);
    if(PL.drag){
      const it = plFloor().items.find(x => x.id === PL.drag.id);
      if(it){
        const dx = p.x - PL.drag.last.x, dy = p.y - PL.drag.last.y;
        it.x += dx; it.y += dy;
        if(it.t === 'wall'){ it.x2 += dx; it.y2 += dy; }
        PL.drag.last = p; plRedraw();
      }
    } else if(PL.wallStart){
      plRedraw();
      PL.cx.save(); PL.cx.strokeStyle = 'rgba(17,17,17,.5)'; PL.cx.lineWidth = 8;
      PL.cx.beginPath(); PL.cx.moveTo(PL.wallStart.x, PL.wallStart.y); PL.cx.lineTo(p.x, p.y); PL.cx.stroke(); PL.cx.restore();
    }
  });
  const up = e => {
    if(PL.wallStart){
      const p = plPoint(e);
      if(plDist(p, PL.wallStart) > 15){
        const w = { id: uid(), t: 'wall', x: PL.wallStart.x, y: PL.wallStart.y, x2: p.x, y2: p.y, a: 0 };
        plFloor().items.push(w); PL.sel = w.id;
      }
      PL.wallStart = null; plSave(); plRedraw(); plRenderProps();
    }
    if(PL.drag){ PL.drag = null; plSave(); }
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  document.addEventListener('keydown', e => {
    if((e.key === 'Delete' || e.key === 'Backspace') && PL.sel && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)
        && document.getElementById('p-plan').classList.contains('on')){
      e.preventDefault(); plDeleteSelected();
    }
  });
}

function initPlan(){
  PL.cv = document.getElementById('plan-cv');
  PL.cx = PL.cv.getContext('2d');
  PL.cv.width = PL_W; PL.cv.height = PL_H;
  document.getElementById('pl-tools').innerHTML = PL_TOOLS.map(([t, l]) => `<button data-tool="${t}">${esc(l)}</button>`).join('');
  document.getElementById('pl-tools').addEventListener('click', e => { if(e.target.dataset.tool) plSetTool(e.target.dataset.tool); });
  document.getElementById('pl-floor').addEventListener('change', e => { PL.floor = +e.target.value; PL.sel = null; plRenderFloorSelect(); plRedraw(); plRenderProps(); });
  document.getElementById('pl-fname').addEventListener('input', e => { plFloor().name = e.target.value || 'طابق'; plRenderFloorSelect(); plSave(); });
  document.getElementById('pl-add-floor').addEventListener('click', () => {
    DB.plans.push({ id: uid(), name: 'طابق ' + (DB.plans.length + 1), bg: null, items: [] });
    PL.floor = DB.plans.length - 1; PL.sel = null; plSave(); plRenderFloorSelect(); plRedraw(); plRenderProps();
  });
  document.getElementById('pl-del-floor').addEventListener('click', () => {
    if(DB.plans.length <= 1) return flash('لا يمكن حذف آخر طابق');
    if(!confirm('حذف هذا الطابق وكل رموزه؟')) return;
    DB.plans.splice(PL.floor, 1); PL.floor = 0; PL.sel = null; plSave(); plRenderFloorSelect(); plRedraw(); plRenderProps();
  });
  document.getElementById('pl-clear').addEventListener('click', () => {
    if(!confirm('مسح كل رموز هذا الطابق؟')) return;
    plFloor().items = []; PL.sel = null; plSave(); plRedraw(); plRenderProps();
  });
  document.getElementById('pl-bg').addEventListener('change', async e => {
    const f = e.target.files[0]; if(!f) return;
    const url = await plLoadScaled(f, 1400);
    plFloor().bg = url; plSave(); plRedraw(); e.target.value = '';
  });
  document.getElementById('pl-bg-clear').addEventListener('click', () => { plFloor().bg = null; plSave(); plRedraw(); });
  document.getElementById('pl-export').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = plFloorPNG(plFloor()); a.download = `مخطط-${plFloor().name}.png`; a.click();
  });
  plBindCanvas();
  plSetTool('sel');
  plRenderFloorSelect();
  plRedraw();
  plRenderProps();
}

function plLoadScaled(file, max){
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = rej; img.src = r.result;
    };
    r.onerror = rej; r.readAsDataURL(file);
  });
}
function plFloorPNG(floor){
  const c = document.createElement('canvas');
  c.width = PL_W * 2; c.height = PL_H * 2;
  const ctx = c.getContext('2d'); ctx.scale(2, 2);
  plDrawFloor(ctx, floor, { legend: true });
  return c.toDataURL('image/png');
}

/* الطباعة: صفحة لكل طابق بنفس ترتيب الملف (بعد البطاقة التقنية) */
function buildPlans(){
  const site = (DB.client && DB.client.site_name) || '…………';
  return DB.plans.map(f => `<div class="plp">
      <div class="plt">مخطط ${esc(f.name)} — ${esc(site)}</div>
      <img src="${plFloorPNG(f)}" alt="">
    </div>`).join('');
}
FORMS.plans = buildPlans;
