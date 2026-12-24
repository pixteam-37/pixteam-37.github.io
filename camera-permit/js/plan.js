/* ============================================================
   محرر مخطط الكاميرات (متعدد الطوابق)
   - الإحداثيات مرجعية على لوحة 1000×700 وتُحفظ بالنسب.
   - الرمز يُحدَّد بالنقر عليه من أي أداة، ويُنقل بالسحب.
   - الكاميرات: اتجاه ومدى ومجال رؤية قابلة للتعديل، عبر مقبض الدوران أو الأزرار أو الخصائص.
   - الجدران: تُحرَّك نهايتاها بالسحب.
   - تراجع، نسخ، تحريك دقيق بالأسهم، تثبيت على الشبكة، ويعمل باللمس على الهاتف.
   ============================================================ */
const PL_W = 1000, PL_H = 707; // نسبة الورقة A4 عرضية (277 × 196 مم)
const PL_TOOLS = [
  ['sel', 'تحديد ونقل'],
  ['cam_in', 'كاميرا داخلية'],
  ['cam_out', 'كاميرا خارجية'],
  ['door', 'باب'],
  ['window', 'نافذة'],
  ['stair', 'سلم'],
  ['wall', 'جدار (اسحب لرسمه)'],
  ['road_main', 'شارع رئيسي'],
  ['road_sec', 'شارع ثانوي'],
  ['facade_st', 'واجهة على الشارع'],
  ['facade_adj', 'واجهة ملتصقة بجار'],
  ['gate', 'بوابة محل / قراج'],
  ['text', 'نص']
];
// العناصر الخطية (تُرسم بين نقطتين وتُسحب نهايتاها)
const PL_SEG = ['wall', 'road_main', 'road_sec', 'facade_st', 'facade_adj', 'gate'];
const PL_SEG_DEFAULT_LABEL = { road_main: 'شارع رئيسي', road_sec: 'شارع ثانوي', facade_st: 'واجهة على الشارع', facade_adj: 'واجهة ملتصقة بجار', gate: '' };
const PL_NO_TEXT = ['wall', 'facade_st', 'facade_adj', 'gate'];  // رموز بلا كتابة على الخريطة (يشرحها المفتاح)
function plIsSeg(it){ return !!it && PL_SEG.includes(it.t); }
const PL_ANGLE_TYPES = ['cam_in', 'cam_out', 'door', 'stair', 'window'];
const PL_CAM_TYPES = ['cam_in', 'cam_out'];
const PL_CAM_DEFAULTS = {
  cam_in:  { r: 130, fov: 56 },
  cam_out: { r: 180, fov: 50 }
};
const PL_HIST_MAX = 60;
const PL = {
  zoom: 1, pan: { x: 0, y: 0 }, ptrs: new Map(), pinch: null,
  floor: 0, tool: 'sel', sel: null, drag: null, wallStart: null,
  imgs: {}, cv: null, cx: null, undo: [], snap: true, grid: true
};

function plFontCSS(){
  const f = localStorage.getItem('permit-doc-font') || 'Arial';
  return f === 'Arial' ? 'Arial, Tahoma, sans-serif' : `"${f}", Arial, sans-serif`;
}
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
function plSnap(v){ return PL.snap ? Math.round(v / 10) * 10 : Math.round(v); }
// نصف قطر النقر: أكبر على الشاشات اللمسية
function plTouchR(e){ return e && e.pointerType === 'touch' ? 26 : 18; }

function plInCone(p, it){
  const { r, fov } = plCamParams(it);
  const d = plDist(p, it);
  if(d > r) return false;
  const a = Math.atan2(p.y - it.y, p.x - it.x) * 180 / Math.PI;
  let diff = Math.abs(((a - (it.a || 0)) % 360 + 540) % 360 - 180); // الفرق الزاوي
  return diff <= fov / 2;
}
// الأولوية: الرموز أولًا (مساحة نقر كبيرة)، ثم الجدران، ثم مخروط الكاميرا في وضع التحديد
function plHit(p, e, cones){
  const items = plFloor().items;
  const R = e && e.pointerType === 'touch' ? 34 : 28;
  for(let i = items.length - 1; i >= 0; i--){
    const it = items[i];
    if(plIsSeg(it)) continue;
    if(plDist(p, it) < R) return it;
  }
  for(let i = items.length - 1; i >= 0; i--){
    const it = items[i];
    if(plIsSeg(it) && plSegDist(p, it, { x: it.x2, y: it.y2 }) < R - 6) return it;
  }
  if(cones){
    for(let i = items.length - 1; i >= 0; i--){
      const it = items[i];
      if(PL_CAM_TYPES.includes(it.t) && plInCone(p, it)) return it;
    }
  }
  return null;
}
// هل النقطة قرب طرف جدار محدد؟
function plWallEnd(p, w){
  if(!plIsSeg(w)) return null;
  if(plDist(p, { x: w.x, y: w.y }) < 22) return '1';
  if(plDist(p, { x: w.x2, y: w.y2 }) < 22) return '2';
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
  return DB.equip.filter(e => !eqIsRec(e))
    .flatMap(e => (e.serials || '').split('\n').map(x => x.trim()).filter(Boolean));
}
/* الأرقام المرتبطة بكاميرات في كل الطوابق */
function plUsedSerials(exceptId){
  const used = new Map();
  DB.plans.forEach(f => f.items.forEach(it => { if(it.serial && it.id !== exceptId) used.set(it.serial, `${f.name} - C${plCamNumber(f, it)}`); }));
  return used;
}
function plCamNumber(floor, it){
  let n = 0;
  for(const x of floor.items){ if(PL_CAM_TYPES.includes(x.t)) n++; if(x === it) return n; }
  return n;
}
function plCamParams(it){
  const d = PL_CAM_DEFAULTS[it.t] || PL_CAM_DEFAULTS.cam_in;
  if(it.lens === 'fisheye') return { r: it.r || d.r, fov: 360 };
  return { r: it.r || d.r, fov: it.fov || d.fov };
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
  // الشوارع أولًا (تحت كل شيء): الرئيسي عريض والثانوي أنحف
  for(const it of floor.items){
    if(it.t !== 'road_main' && it.t !== 'road_sec') continue;
    ctx.save();
    ctx.lineCap = 'butt';
    ctx.strokeStyle = it.t === 'road_main' ? '#d6d3cd' : '#e7e5e0';
    ctx.lineWidth = it.t === 'road_main' ? 46 : 28;
    ctx.beginPath(); ctx.moveTo(it.x, it.y); ctx.lineTo(it.x2, it.y2); ctx.stroke();
    ctx.setLineDash(it.t === 'road_main' ? [] : [14, 10]);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(it.x, it.y); ctx.lineTo(it.x2, it.y2); ctx.stroke();
    ctx.restore();
  }
  // الجدران
  ctx.strokeStyle = '#111'; ctx.lineCap = 'square'; ctx.lineWidth = 8;
  for(const it of floor.items){
    if(it.t !== 'wall') continue;
    ctx.beginPath(); ctx.moveTo(it.x, it.y); ctx.lineTo(it.x2, it.y2); ctx.stroke();
  }
  // الواجهات: المطلة على الشارع بخط عادي، والملتصقة بجار بخط عليه خطوط مائلة
  for(const it of floor.items){
    if(it.t !== 'facade_adj' && it.t !== 'facade_st' && it.t !== 'gate') continue;
    ctx.save();
    ctx.lineCap = 'butt';
    if(it.t === 'facade_st'){
      ctx.strokeStyle = '#111'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(it.x, it.y); ctx.lineTo(it.x2, it.y2); ctx.stroke();
    } else if(it.t === 'facade_adj'){
      plDrawHatchedWall(ctx, it);
    } else {
      plDrawGate(ctx, it);
    }
    ctx.restore();
  }
  // أسماء الشوارع والواجهات عند منتصف كل خط
  for(const it of floor.items){
    if(PL_NO_TEXT.includes(it.t) || !plIsSeg(it) || !it.label) continue;
    const mx = (it.x + it.x2) / 2, my = (it.y + it.y2) / 2;
    ctx.font = 'bold 14px ' + plFontCSS(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(it.label).width + 12;
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillRect(mx - w / 2, my - 11, w, 22);
    ctx.fillStyle = '#111'; ctx.fillText(it.label, mx, my);
  }
  // مخروط الرؤية للكاميرات
  for(const it of floor.items){
    if(!PL_CAM_TYPES.includes(it.t)) continue;
    const { r, fov } = plCamParams(it);
    const a = (it.a || 0) * Math.PI / 180, half = fov * Math.PI / 360;
    ctx.beginPath(); ctx.moveTo(it.x, it.y);
    ctx.arc(it.x, it.y, r, a - half, a + half); ctx.closePath();
    ctx.fillStyle = it.t === 'cam_out' ? 'rgba(234,88,12,.18)' : 'rgba(29,78,216,.16)';
    ctx.fill();
  }
  // الرموز (الكاميرات والأبواب والنوافذ والسلم)
  for(const it of floor.items){
    if(plIsSeg(it)) continue;
    plDrawIcon(ctx, it);
    if(opts.selected && it === opts.selected){
      ctx.setLineDash([5, 4]); ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(it.x, it.y, 24, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  // مقابض التحديد: للجدار طرفاه، وللكاميرا والباب والنافذة والسلم مقبض دوران
  if(plIsSeg(opts.selected)){
    const w = opts.selected;
    for(const [x, y] of [[w.x, w.y], [w.x2, w.y2]]){
      ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2.5; ctx.stroke();
    }
  }
  if(opts.selected && PL_ANGLE_TYPES.includes(opts.selected.t) && !(opts.selected.lens === 'fisheye') && opts.handles !== false){
    const it = opts.selected, a = (it.a || 0) * Math.PI / 180;
    const hx = it.x + Math.cos(a) * 46, hy = it.y + Math.sin(a) * 46;
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(it.x + Math.cos(a) * 24, it.y + Math.sin(a) * 24); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.beginPath(); ctx.arc(hx, hy, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#dc2626'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  }
  // الوسوم وأرقام الكاميرات والرقم التسلسلي (يمكن إخفاؤها من خيار الطباعة)
  ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.font = 'bold 12px ' + plFontCSS(); ctx.fillStyle = '#111';
  for(const it of (floor.labels === false ? [] : floor.items)){
    if(plIsSeg(it) || it.t === 'text') continue;
    let label = it.label || '';
    if(PL_CAM_TYPES.includes(it.t)){
      label = 'C' + plCamNumber(floor, it) + (it.label ? ' ' + it.label : '');
      if(it.serial && floor.serials !== false) label += '\n' + it.serial;
    }
    if(label) label.split('\n').forEach((ln, k) => ctx.fillText(ln, it.x, it.y + 16 + k * 16));
  }
  // مفتاح الرموز يظهر فقط عندما يوجد على المخطط شيء (المخطط الفارغ للزبون الجديد يبقى نظيفًا)
  if(opts.legend !== false && floor.legend !== false && ((floor.items || []).length || floor.bg)) plDrawLegend(ctx);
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
    ctx.fillStyle = '#111'; ctx.font = 'bold 18px ' + plFontCSS(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(it.label || 'نص', 0, 0);
  }
  ctx.restore();
}
/* جدار ملتصق بجار: خط أسود مع شريط مائل من الخطوط المتوازية */
function plDrawHatchedWall(ctx, it){
  const dx = it.x2 - it.x, dy = it.y2 - it.y, L = Math.hypot(dx, dy) || 1;
  const ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
  const W = 16;
  // شريط المستطيل حول الخط
  const pts = [
    [it.x + nx * W / 2, it.y + ny * W / 2], [it.x2 + nx * W / 2, it.y2 + ny * W / 2],
    [it.x2 - nx * W / 2, it.y2 - ny * W / 2], [it.x - nx * W / 2, it.y - ny * W / 2]
  ];
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  pts.slice(1).forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath();
  ctx.save(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.clip();
  // خطوط مائلة متوازية داخل الشريط
  ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
  const cx = (it.x + it.x2) / 2, cy = (it.y + it.y2) / 2, R = L;
  for(let t = -R; t <= R; t += 7){
    const ox = cx + ux * t, oy = cy + uy * t;
    ctx.beginPath(); ctx.moveTo(ox - nx * W, oy - ny * W); ctx.lineTo(ox + nx * W, oy + ny * W); ctx.stroke();
  }
  ctx.restore();
  // الحدود
  ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(pts[3][0], pts[3][1]); ctx.lineTo(pts[2][0], pts[2][1]); ctx.stroke();
  ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(it.x, it.y); ctx.lineTo(it.x2, it.y2); ctx.stroke();
}
/* بوابة محل أو قراج: شريط مع خطوط عرضية تمثل الشيش المتحرك */
function plDrawGate(ctx, it){
  const dx = it.x2 - it.x, dy = it.y2 - it.y, L = Math.hypot(dx, dy) || 1;
  const ux = dx / L, uy = dy / L, nx = -uy, ny = ux, W = 12;
  ctx.fillStyle = '#e5e7eb'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(it.x + nx * W, it.y + ny * W); ctx.lineTo(it.x2 + nx * W, it.y2 + ny * W);
  ctx.lineTo(it.x2 - nx * W, it.y2 - ny * W); ctx.lineTo(it.x - nx * W, it.y - ny * W); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.lineWidth = 1.2;
  for(let t = 0; t <= L; t += 6){
    const ox = it.x + ux * t, oy = it.y + uy * t;
    ctx.beginPath(); ctx.moveTo(ox + nx * W, oy + ny * W); ctx.lineTo(ox - nx * W, oy - ny * W); ctx.stroke();
  }
}
/* عينة لكل رمز خطي داخل المفتاح */
function plDrawSegSample(ctx, t, x, y){
  const o = { t, x: x, y: y, x2: x + 44, y2: y, a: 0 };
  ctx.save();
  if(t === 'wall'){ ctx.strokeStyle = '#111'; ctx.lineWidth = 6; ctx.lineCap = 'square'; ctx.beginPath(); ctx.moveTo(o.x, y); ctx.lineTo(o.x2, y); ctx.stroke(); }
  else if(t === 'facade_st'){ ctx.strokeStyle = '#111'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(o.x, y); ctx.lineTo(o.x2, y); ctx.stroke(); }
  else if(t === 'facade_adj') plDrawHatchedWall(ctx, o);
  else if(t === 'gate') plDrawGate(ctx, o);
  else if(t === 'road_main'){ ctx.strokeStyle = '#d6d3cd'; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(o.x, y); ctx.lineTo(o.x2, y); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(o.x, y); ctx.lineTo(o.x2, y); ctx.stroke(); }
  else if(t === 'road_sec'){ ctx.strokeStyle = '#e7e5e0'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(o.x, y); ctx.lineTo(o.x2, y); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.moveTo(o.x, y); ctx.lineTo(o.x2, y); ctx.stroke(); }
  ctx.restore();
}
function plDrawLegend(ctx){
  const rows = [
    ['cam_in', 'كاميرا داخلية'], ['cam_out', 'كاميرا خارجية'], ['door', 'باب'], ['window', 'نافذة'], ['stair', 'سلم'],
    ['gate', 'بوابة محل / قراج'], ['facade_st', 'واجهة على الشارع'], ['facade_adj', 'واجهة ملتصقة بجار'],
    ['wall', 'جدار'], ['road_main', 'شارع رئيسي'], ['road_sec', 'شارع ثانوي']
  ];
  // مفتاح أصغر (60% من الحجم السابق) ليغطي أقل من المخطط
  const S = 0.6, W0 = 250, H0 = 46 + rows.length * 25;
  const x = PL_W - W0 * S - 10, y = PL_H - H0 * S - 10;
  ctx.save(); ctx.translate(x, y); ctx.scale(S, S);
  const W = W0, H = H0, X = 0, Y = 0;
  ctx.fillStyle = 'rgba(255,255,255,.96)'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(X, Y, W, H, 8) : ctx.rect(X, Y, W, H); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#111'; ctx.font = 'bold 15px ' + plFontCSS(); ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.fillText('مفتاح الرموز', X + W - 12, Y + 18);
  rows.forEach(([t, l], i) => {
    const yy = Y + 46 + i * 25;
    if(PL_SEG.includes(t)) plDrawSegSample(ctx, t, X + 12, yy);
    else plDrawIcon(ctx, { t, x: X + 34, y: yy, a: 0 });
    ctx.fillStyle = '#111'; ctx.font = '15px ' + plFontCSS(); ctx.textAlign = 'right';
    ctx.fillText(l, X + W - 12, yy);
  });
  ctx.restore();
}

/* ---------- المحرر ---------- */
function plRedraw(){
  if(!PL.cx) return;
  plDrawFloor(PL.cx, plFloor(), { grid: PL.grid, selected: plSelected() });
  plRenderSummary();
  plRenderList();
}
function plSelected(){ return plFloor().items.find(x => x.id === PL.sel) || null; }

// حفظ لقطة للتراجع قبل كل تعديل
function plPush(){
  const f = plFloor();
  PL.undo.push({ fi: PL.floor, items: JSON.stringify(f.items) });
  if(PL.undo.length > PL_HIST_MAX) PL.undo.shift();
}
function plUndo(){
  const s = PL.undo.pop();
  if(!s){ flash('لا يوجد ما يمكن التراجع عنه'); return; }
  if(DB.plans[s.fi]){ DB.plans[s.fi].items = JSON.parse(s.items); PL.floor = s.fi; }
  PL.sel = null; plSave(); plRenderFloorSelect(); plRedraw(); plRenderProps();
}

/* مستويات المبنى: المخطط بدون طابق (محل أو مكان واحد) أو طابق محدد */
const PL_LEVELS = ['الطابق الأرضي','الطابق الأول','الطابق الثاني','الطابق الثالث','الطابق الرابع','الطابق الخامس','السطح'];
function plLevelLabel(f){ return f.name || 'بدون طابق (مكان واحد)'; }
function plRenderFloorSelect(){
  const sel = document.getElementById('pl-floor');
  sel.innerHTML = DB.plans.map((f, i) => `<option value="${i}">${esc(plLevelLabel(f))}</option>`).join('');
  sel.value = PL.floor;
  const lv = document.getElementById('pl-fname');
  const cur = plFloor().name || '';
  const opts = ['', ...PL_LEVELS, ...(cur && !PL_LEVELS.includes(cur) ? [cur] : [])];
  lv.innerHTML = opts.map(o => `<option value="${esc(o)}">${esc(o || 'بدون طابق (مكان واحد)')}</option>`).join('');
  lv.value = cur;
  const lg = document.getElementById('pl-legend');
  if(lg) lg.checked = plFloor().legend !== false;
  const lb = document.getElementById('pl-labels');
  if(lb) lb.checked = plFloor().labels !== false;
  const ls = document.getElementById('pl-serials');
  if(ls) ls.checked = plFloor().serials !== false;
}
function plRenderSummary(){
  const f = plFloor(), c = plCounts(f);
  const total = DB.plans.reduce((s, x) => s + x.items.filter(i => PL_CAM_TYPES.includes(i.t)).length, 0);
  const serials = plAllSerials(), linked = plUsedSerials(null);
  document.getElementById('pl-summary').textContent =
    `كاميرات داخلية: ${c.in} | خارجية: ${c.out} | أبواب: ${c.door} | نوافذ: ${c.window} | سلالم: ${c.stair} — إجمالي الكاميرات في كل الطوابق: ${total} — ` +
    `الأرقام التسلسلية المسجلة: ${serials.length} | مربوطة بكاميرا: ${linked.size} | غير مربوطة: ${serials.filter(x => !linked.has(x)).length}`;
}
function plItemTitle(f, it){
  const names = Object.fromEntries(PL_TOOLS);
  if(PL_CAM_TYPES.includes(it.t)) return `C${plCamNumber(f, it)} — ${names[it.t]}${it.serial ? ' (' + it.serial + ')' : ''}`;
  if(plIsSeg(it)) return it.t === 'wall' ? 'جدار' : (it.label || PL_SEG_DEFAULT_LABEL[it.t]);
  if(it.t === 'text') return 'نص: ' + (it.label || '');
  return names[it.t] || it.t;
}
// قائمة أزرار ظاهرة دائمًا (بدل قائمة منسدلة) لتحديد أي عنصر على أي جهاز
function plRenderList(){
  const box = document.getElementById('pl-list');
  if(!box) return;
  const f = plFloor();
  if(!f.items.length){ box.innerHTML = '<span class="note">لا توجد عناصر في هذا الطابق بعد.</span>'; return; }
  box.innerHTML = f.items.map((it, i) =>
    `<button class="sec sm${it.id === PL.sel ? ' on' : ''}" data-pick="${it.id}">${i + 1}. ${esc(plItemTitle(f, it))}</button>`).join('');
  box.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
    PL.sel = b.dataset.pick; plRedraw(); plRenderProps();
  }));
}
function plRenderProps(){
  const box = document.getElementById('pl-props');
  plRenderList();
  const it = plSelected();
  if(!it){ box.innerHTML = '<span class="note">اضغط على أي رمز في المخطط لتعديله: نقله، تدويره، تغيير مداه، ربطه برقم تسلسلي، أو حذفه.</span>'; return; }
  const names = Object.fromEntries(PL_TOOLS);
  let html = `<div class="plrow"><b>${esc(names[it.t] || it.t)}</b>`;
  if(PL_CAM_TYPES.includes(it.t)) html += ` <span class="note">C${plCamNumber(plFloor(), it)}</span>`;
  html += `</div>`;
  const fish = it.t === 'cam_in' || it.t === 'cam_out' ? it.lens === 'fisheye' : false;
  if(PL_ANGLE_TYPES.includes(it.t) && !fish){
    html += `<div class="plrow"><span>الاتجاه</span>
      <button class="sec sm" data-rot="-15">↺ 15°</button>
      <input type="range" id="pl-angle" min="0" max="359" value="${it.a || 0}">
      <button class="sec sm" data-rot="15">↻ 15°</button>
      <span id="pl-angle-v">${it.a || 0}°</span></div>
      <div class="plrow"><span>اتجاهات سريعة</span>
      ${[0, 90, 180, 270].map(d => `<button class="sec sm" data-face="${d}">${({0:'يمين',90:'أسفل',180:'يسار',270:'أعلى'})[d]}</button>`).join('')}</div>`;
  }
  if(PL_CAM_TYPES.includes(it.t)){
    const p = plCamParams(it);
    const fishNow = it.lens === 'fisheye';
    html += `<div class="plrow"><label>نوع العدسة <select id="pl-lens"><option value="normal" ${fishNow ? '' : 'selected'}>عادية (موجهة بزاوية)</option><option value="fisheye" ${fishNow ? 'selected' : ''}>عين سمكية 360° (تغطي دائرة كاملة)</option></select></label></div>`;
    html += `<div class="plrow"><label>المدى <input type="range" id="pl-r" min="60" max="320" value="${p.r}"> <span id="pl-r-v">${p.r}</span></label>` +
      (fishNow ? '' : `
      <label>زاوية الرؤية <input type="range" id="pl-fov" min="20" max="180" value="${p.fov}"> <span id="pl-fov-v">${p.fov}°</span></label>`) + `</div>`;
    const used = plUsedSerials(it.id);
    const opts = plAllSerials().map(sn => used.has(sn)
      ? `<option value="${esc(sn)}" disabled>${esc(sn)} (مربوط بـ ${esc(used.get(sn))})</option>`
      : `<option value="${esc(sn)}" ${it.serial === sn ? 'selected' : ''}>${esc(sn)}</option>`).join('');
    html += `<div class="plrow"><label>الرقم التسلسلي <select id="pl-serial"><option value="">— بدون —</option>${opts}</select></label></div>`;
  }
  html += `<div class="plrow"><label>وسم <input id="pl-label" value="${esc(it.label || '')}" placeholder="اختياري"></label></div>`;
  html += `<div class="plrow">
    <span>تحريك دقيق</span>
    <button class="sec sm" data-nudge="0,-5">▲</button>
    <button class="sec sm" data-nudge="-5,0">◀</button>
    <button class="sec sm" data-nudge="5,0">▶</button>
    <button class="sec sm" data-nudge="0,5">▼</button>
    <button class="sec sm" id="pl-dup">نسخ الرمز</button>
    <button class="warn sm" id="pl-del">حذف الرمز</button></div>`;
  box.innerHTML = html;

  const ang = document.getElementById('pl-angle');
  if(ang) ang.addEventListener('input', () => { it.a = +ang.value; document.getElementById('pl-angle-v').textContent = it.a + '°'; plRedraw(); });
  if(ang) ang.addEventListener('change', plSave);
  box.querySelectorAll('[data-rot]').forEach(b => b.addEventListener('click', () => { plPush(); it.a = ((it.a || 0) + +b.dataset.rot + 360) % 360; plSave(); plRedraw(); plRenderProps(); }));
  box.querySelectorAll('[data-face]').forEach(b => b.addEventListener('click', () => { plPush(); it.a = +b.dataset.face; plSave(); plRedraw(); plRenderProps(); }));
  const r = document.getElementById('pl-r');
  if(r) r.addEventListener('input', () => { it.r = +r.value; document.getElementById('pl-r-v').textContent = it.r; plRedraw(); });
  if(r) r.addEventListener('change', plSave);
  const fov = document.getElementById('pl-fov');
  if(fov) fov.addEventListener('input', () => { it.fov = +fov.value; document.getElementById('pl-fov-v').textContent = it.fov + '°'; plRedraw(); });
  if(fov) fov.addEventListener('change', plSave);
  const lens = document.getElementById('pl-lens');
  if(lens) lens.addEventListener('change', () => { plPush(); it.lens = lens.value; plSave(); plRedraw(); plRenderProps(); });
  const sn = document.getElementById('pl-serial');
  if(sn) sn.addEventListener('change', () => { plPush(); it.serial = sn.value; plSave(); plRedraw(); plRenderProps(); });
  const lab = document.getElementById('pl-label');
  if(lab) lab.addEventListener('input', () => { it.label = lab.value; plRedraw(); });
  if(lab) lab.addEventListener('change', plSave);
  box.querySelectorAll('[data-nudge]').forEach(b => b.addEventListener('click', () => {
    plPush(); const [dx, dy] = b.dataset.nudge.split(',').map(Number);
    it.x += dx; it.y += dy;
    if(plIsSeg(it)){ it.x2 += dx; it.y2 += dy; }
    plSave(); plRedraw();
  }));
  document.getElementById('pl-dup').addEventListener('click', () => {
    plPush();
    const copy = Object.assign({}, it, { id: uid(), x: it.x + 30, y: it.y + 30, serial: '' });
    if(plIsSeg(it)){ copy.x2 = it.x2 + 30; copy.y2 = it.y2 + 30; }
    plFloor().items.push(copy); PL.sel = copy.id; plSave(); plRedraw(); plRenderProps();
  });
  document.getElementById('pl-del').addEventListener('click', plDeleteSelected);
}
function plDeleteSelected(){
  if(!PL.sel) return;
  plPush();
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

/* تكبير وتحريك المخطط: بإصبعين على الهاتف، أو بالأزرار */
function plApplyView(){
  const z = PL.zoom;
  PL.pan.x = Math.min(0, Math.max(PL.pan.x, (1 - z) * PL.cv.clientWidth));
  PL.pan.y = Math.min(0, Math.max(PL.pan.y, (1 - z) * PL.cv.clientHeight));
  PL.cv.style.transformOrigin = '0 0';
  PL.cv.style.transform = `translate(${PL.pan.x}px, ${PL.pan.y}px) scale(${z})`;
}
function plZoomBy(f){
  PL.zoom = Math.min(4, Math.max(1, PL.zoom * f));
  if(PL.zoom === 1) PL.pan = { x: 0, y: 0 };
  plApplyView();
}
function plBindCanvas(){
  const cv = PL.cv;
  cv.addEventListener('pointerdown', e => {
    PL.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if(PL.ptrs.size === 2){
      const [a, b] = [...PL.ptrs.values()];
      PL.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: PL.zoom, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, pan: { ...PL.pan } };
      PL.drag = null; PL.wallStart = null;
      return;
    }
    if(PL.ptrs.size > 2) return;
    cv.setPointerCapture(e.pointerId);
    const p = plPoint(e);
    const cur = plSelected();
    // 1) مقابض الجدار والدوران للرمز المحدد
    if(cur && plIsSeg(cur)){
      const end = plWallEnd(p, cur);
      if(end){ plPush(); PL.drag = { id: cur.id, end, last: p, moved: false }; return; }
    }
    if(cur && PL_ANGLE_TYPES.includes(cur.t)){
      const a = (cur.a || 0) * Math.PI / 180;
      if(plDist(p, { x: cur.x + Math.cos(a) * 46, y: cur.y + Math.sin(a) * 46 }) < 20){
        plPush(); PL.drag = { id: cur.id, rotate: true, moved: false }; return;
      }
    }
    // 2) النقر على رمز موجود يحدده من أي أداة
    const hit = plHit(p, e, PL.tool === 'sel');
    if(hit && !(PL.tool === 'wall' || PL.tool === 'road_main' || PL.tool === 'road_sec' || PL.tool === 'facade_st' || PL.tool === 'facade_adj')){
      PL.sel = hit.id;
      plPush();
      PL.drag = { id: hit.id, last: p, moved: false };
      plRedraw(); plRenderProps();
      return;
    }
    if(PL.tool === 'sel'){
      PL.sel = null; plRedraw(); plRenderProps();
    } else if(PL_SEG.includes(PL.tool)){
      PL.wallStart = { x: plSnap(p.x), y: plSnap(p.y) };
    } else {
      plPush();
      const it = { id: uid(), t: PL.tool, x: plSnap(p.x), y: plSnap(p.y), a: 0 };
      if(PL_CAM_TYPES.includes(PL.tool)){ it.r = PL_CAM_DEFAULTS[PL.tool].r; it.fov = PL_CAM_DEFAULTS[PL.tool].fov; }
      if(PL.tool === 'text') it.label = 'نص';
      plFloor().items.push(it);
      PL.sel = it.id; plSave(); plRedraw(); plRenderProps();
    }
  });
  cv.addEventListener('pointermove', e => {
    if(PL.ptrs.has(e.pointerId)) PL.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if(PL.pinch && PL.ptrs.size >= 2){
      const [a, b] = [...PL.ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      PL.zoom = Math.min(4, Math.max(1, PL.pinch.z * d / PL.pinch.d));
      const r = cv.getBoundingClientRect();
      PL.pan = { x: PL.pinch.pan.x + (mid.x - PL.pinch.mid.x), y: PL.pinch.pan.y + (mid.y - PL.pinch.mid.y) };
      plApplyView();
      return;
    }
    if(PL.ptrs.size > 1) return;
    const p = plPoint(e);
    if(PL.drag){
      const it = plFloor().items.find(x => x.id === PL.drag.id);
      if(!it) return;
      PL.drag.moved = true;
      if(PL.drag.rotate){
        it.a = Math.round((Math.atan2(p.y - it.y, p.x - it.x) * 180 / Math.PI + 360) % 360);
      } else if(PL.drag.end){
        if(PL.drag.end === '1'){ it.x = plSnap(p.x); it.y = plSnap(p.y); }
        else { it.x2 = plSnap(p.x); it.y2 = plSnap(p.y); }
      } else {
        const dx = p.x - PL.drag.last.x, dy = p.y - PL.drag.last.y;
        if(plIsSeg(it)){
          // الجدار يتحرك كاملًا بالسحب الحر
          it.x += dx; it.y += dy; it.x2 += dx; it.y2 += dy;
        } else if(PL.snap){
          it.x = plSnap(it.x + dx); it.y = plSnap(it.y + dy);
        } else {
          it.x += dx; it.y += dy;
        }
        PL.drag.last = p;
      }
      plRedraw(); plRenderProps_soft();
    } else if(PL.wallStart){
      plRedraw();
      PL.cx.save(); PL.cx.strokeStyle = 'rgba(17,17,17,.5)'; PL.cx.lineWidth = 8;
      PL.cx.beginPath(); PL.cx.moveTo(PL.wallStart.x, PL.wallStart.y); PL.cx.lineTo(plSnap(p.x), plSnap(p.y)); PL.cx.stroke(); PL.cx.restore();
    }
  });
  const up = e => {
    PL.ptrs.delete(e.pointerId);
    if(PL.pinch){ if(PL.ptrs.size < 2) PL.pinch = null; return; }
    if(PL.wallStart){
      const p = plPoint(e), q = { x: plSnap(p.x), y: plSnap(p.y) };
      if(plDist(q, PL.wallStart) > 10){
        plPush();
        const w = { id: uid(), t: PL.tool, x: PL.wallStart.x, y: PL.wallStart.y, x2: q.x, y2: q.y, a: 0 };
        if(PL_SEG_DEFAULT_LABEL[PL.tool]) w.label = PL_SEG_DEFAULT_LABEL[PL.tool];
        plFloor().items.push(w); PL.sel = w.id;
      }
      PL.wallStart = null; plSave(); plRedraw(); plRenderProps();
    }
    if(PL.drag){
      if(!PL.drag.moved) PL.undo.pop(); // نقرة بلا حركة لا تُسجَّل في التراجع
      PL.drag = null; plSave(); plRenderProps();
    }
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  document.addEventListener('keydown', e => {
    if(!document.getElementById('p-plan').classList.contains('on')) return;
    if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z'){ e.preventDefault(); plUndo(); return; }
    if((e.key === 'Delete' || e.key === 'Backspace') && PL.sel){ e.preventDefault(); plDeleteSelected(); return; }
    const step = e.shiftKey ? 10 : 2;
    const mv = { ArrowUp: [0, -step], ArrowDown: [0, step], ArrowLeft: [-step, 0], ArrowRight: [step, 0] }[e.key];
    if(mv && PL.sel){
      e.preventDefault();
      const it = plSelected(); if(!it) return;
      if(!e.repeat) plPush();
      it.x += mv[0]; it.y += mv[1];
      if(plIsSeg(it)){ it.x2 += mv[0]; it.y2 += mv[1]; }
      plSave(); plRedraw();
    }
  });
}
// تحديث الخصائص أثناء السحب دون إعادة بناء الأدوات
function plRenderProps_soft(){
  const it = plSelected();
  if(it && PL_ANGLE_TYPES.includes(it.t)){
    const ang = document.getElementById('pl-angle');
    if(ang) ang.value = it.a || 0;
    const av = document.getElementById('pl-angle-v');
    if(av) av.textContent = (it.a || 0) + '°';
  }
}

function initPlan(){
  PL.cv = document.getElementById('plan-cv');
  PL.cx = PL.cv.getContext('2d');
  PL.cv.width = PL_W; PL.cv.height = PL_H;
  document.getElementById('pl-tools').innerHTML = PL_TOOLS.map(([t, l]) => `<button data-tool="${t}">${esc(l)}</button>`).join('');
  document.getElementById('pl-tools').addEventListener('click', e => { if(e.target.dataset.tool) plSetTool(e.target.dataset.tool); });
  document.getElementById('pl-undo').addEventListener('click', plUndo);
  document.getElementById('pl-zin').addEventListener('click', () => plZoomBy(1.25));
  document.getElementById('pl-zout').addEventListener('click', () => plZoomBy(0.8));
  document.getElementById('pl-zreset').addEventListener('click', () => { PL.zoom = 1; PL.pan = { x: 0, y: 0 }; plApplyView(); });
  document.getElementById('pl-snap').addEventListener('change', e => { PL.snap = e.target.checked; });
  document.getElementById('pl-grid').addEventListener('change', e => { PL.grid = e.target.checked; plRedraw(); });
  const lg = document.getElementById('pl-legend');
  const syncLegend = () => { lg.checked = plFloor().legend !== false; };
  lg.addEventListener('change', e => { plFloor().legend = e.target.checked; plSave(); plRedraw(); });
  const lb = document.getElementById('pl-labels');
  if(lb){ lb.checked = plFloor().labels !== false; lb.addEventListener('change', e => { plFloor().labels = e.target.checked; plSave(); plRedraw(); }); }
  const ls = document.getElementById('pl-serials');
  if(ls){ ls.checked = plFloor().serials !== false; ls.addEventListener('change', e => {
    // الخيار يسري على كل الطوابق معًا، حتى تكون المعاينة والطباعة متطابقتين
    DB.plans.forEach(f => { f.serials = e.target.checked; });
    plSave(); plRedraw();
    if(document.querySelector('#print .plp') && typeof showPreview === 'function') showPreview(window.PREVIEW_KEYS || ['plans']);
  }); }
  syncLegend();
  document.getElementById('pl-floor').addEventListener('change', e => { PL.floor = +e.target.value; PL.sel = null; plRenderFloorSelect(); plRedraw(); plRenderProps(); });
  document.getElementById('pl-fname').addEventListener('change', e => { plFloor().name = e.target.value; plRenderFloorSelect(); plSave(); plRedraw(); });
  document.getElementById('pl-add-floor').addEventListener('click', () => {
    DB.plans.push({ id: uid(), name: '', bg: null, items: [] });
    PL.floor = DB.plans.length - 1; PL.sel = null; plSave(); plRenderFloorSelect(); plRedraw(); plRenderProps();
  });
  document.getElementById('pl-del-floor').addEventListener('click', () => {
    if(DB.plans.length <= 1) return flash('لا يمكن حذف آخر طابق');
    if(!confirm('حذف هذا الطابق وكل رموزه؟')) return;
    DB.plans.splice(PL.floor, 1); PL.floor = 0; PL.sel = null; plSave(); plRenderFloorSelect(); plRedraw(); plRenderProps();
  });
  document.getElementById('pl-clear').addEventListener('click', () => {
    if(!confirm('مسح كل رموز هذا الطابق؟ يمكن التراجع عنه بزر "تراجع".')) return;
    plPush(); plFloor().items = []; PL.sel = null; plSave(); plRedraw(); plRenderProps();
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
/* تحميل صور خلفية الطوابق قبل الطباعة/المعاينة حتى لا يخرج المخطط فارغًا */
function plBgReady(url){ const i = PL.imgs[url]; return !!(i && i.complete && i.naturalWidth); }
function plPreloadAll(){
  const jobs = (DB.plans || []).filter(f => f.bg && !plBgReady(f.bg)).map(f => new Promise(res => {
    let img = PL.imgs[f.bg];
    if(!img){ img = new Image(); img.src = f.bg; PL.imgs[f.bg] = img; }
    img.addEventListener('load', res, { once: true }); img.addEventListener('error', res, { once: true });
  }));
  return Promise.all(jobs);
}
function plFloorPNG(floor){
  const c = document.createElement('canvas');
  const K = 3; // دقة عالية للطباعة على A4
  c.width = PL_W * K; c.height = PL_H * K;
  const ctx = c.getContext('2d'); ctx.scale(K, K);
  plDrawFloor(ctx, floor, { handles: false });
  return c.toDataURL('image/png');
}

/* الطباعة: صفحة لكل طابق بنفس ترتيب الملف (بعد البطاقة التقنية) */
function buildPlans(){
  // عنوان ثابت: مخطط تموضع الكاميرات، مع الطابق إن وُجد، وتحته عنوان المكان ورقم الهاتف كما في موقع التركيب
  const info = siteRows().filter(([l]) => l === 'العنوان' || l === 'الهاتف');
  const rows = info.map(([l, v]) => `<div><b>${esc(l)}:</b> ${esc(v)}</div>`).join('');
  // العنوان ثابت، والسطر تحته يتغير حسب الطابق (إن وُجد) ونوع المكان واسم الزبون
  const c = DB.client || {};
  const kind = (c.site_type || 'محل').replace(/\s*تجاري\s*$/, '').trim() || 'محل';
  const place = isOrgClient() ? (c.site_name || '/') : `بـ${kind} السيد ${clientName() || '/'}`;
  return DB.plans.map(f => `<div class="plp land">
      <div class="plt">مخطط يوضح مكان موقع الكاميرات</div>
      <div class="plsub">${f.name ? esc(f.name) + ' ' : ''}${esc(place)}</div>
      <img src="${plFloorPNG(f)}" alt="">
      <div class="sinfo plinfo">${rows}</div>
    </div>`).join('');
}
FORMS.plans = buildPlans;
