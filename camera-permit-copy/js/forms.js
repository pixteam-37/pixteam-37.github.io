/* ============================================================
   الكتابة فوق صور الاستمارات الأصلية.
   كل حقل له مستطيل (x0,y0,x1,y1) بالبكسل في صورة الاستمارة الأصلية،
   والقيم تكتب داخل هذا المستطيل. إحداثيات كل استمارة قيست من صورتها.
   لتصحيح مكان حقل عدّل قيمه في FORM_CFG.
   ============================================================ */

const FORM_CFG = {
  /* ---------- طلب رخصة استغلال تجهيزات حساسة ---------- */
  use: {
    title: 'طلب رخصة استغلال', src: 'forms/use.jpg', W: 1623, H: 2296, k: 0.85,
    first: () => [
      { x0: 300, y0: 600, x1: 1310, y1: 662, fs: 20, t: idLine() },
      { x0: 330, y0: 670, x1: 1380, y1: 712, fs: 22, t: DB.client.address },
      { x0: 330, y0: 728, x1: 1150, y1: 768, fs: 22, t: [DB.client.profession, actName(DB.client.activity)].filter(Boolean).join(' - ') }
    ],
    table: { top: 1014, bottom: 1860, rowH: 60, font: 30, lines: true, cols: [
      { x0: 1311, x1: 1568, mode: 'first', f: e => e.des },
      { x0: 1029, x1: 1311, mode: 'first', f: e => e.brand || '' },
      { x0: 904, x1: 1029, mode: 'first', f: e => eqQty(e) },
      { x0: 642, x1: 904, mode: 'each', f: e => e.serial || '' },
      { x0: 542, x1: 642, mode: 'each', f: e => eqOrigin(e) },
      { x0: 219, x1: 542, mode: 'once', vert: true, f: e => e.usage || '' },
      { x0: 58, x1: 219, mode: 'once', vert: true, f: e => e.place || '' }
    ]},
    last: () => signItems({ x0: 420, y0: 1895, x1: 630, y1: 1937 }, { x0: 70, y0: 1895, x1: 355, y1: 1937 })
  },

  /* ---------- طلب رخصة اقتناء تجهيزات حساسة من السوق الوطنية ---------- */
  buy: {
    title: 'طلب رخصة اقتناء', src: 'forms/buy.jpg', W: 1623, H: 2296, k: 0.85,
    first: () => [
      { x0: 190, y0: 496, x1: 1330, y1: 540, fs: 18, t: clientName() },
      { x0: 190, y0: 553, x1: 1390, y1: 592, fs: 20, t: birthPlace() },
      { x0: 190, y0: 606, x1: 1390, y1: 645, fs: 20, t: DB.client.nationality },
      { x0: 190, y0: 666, x1: 1420, y1: 706, fs: 20, t: actAddr() },
      { x0: 190, y0: 726, x1: 1420, y1: 766, fs: 20, t: DB.client.profession },
      { x0: 190, y0: 786, x1: 1310, y1: 826, fs: 20, t: actName(DB.client.activity) },
      { x0: 190, y0: 844, x1: 1300, y1: 884, fs: 20, t: DB.org.accred || '' }
    ],
    table: { top: 1107, bottom: 1722, rowH: 40, font: 30, lines: true, cols: [
      { x0: 1297, x1: 1547, mode: 'first', f: e => e.des },
      { x0: 999, x1: 1297, mode: 'first', f: e => e.brand || '' },
      { x0: 759, x1: 999, mode: 'first', keep: true, f: e => eqSection(e) },
      { x0: 513, x1: 759, mode: 'first', keep: true, f: e => eqSub(e) },
      { x0: 228, x1: 513, mode: 'first', f: e => eqQty(e) }
    ]},
    last: () => signItems({ x0: 290, y0: 1905, x1: 570, y1: 1945 }, { x0: 60, y0: 1905, x1: 330, y1: 1945 })
  },

  /* ---------- استمارة معلومات خاصة بطالب رخصة اقتناء ---------- */
  info: {
    title: 'استمارة المعلومات', src: 'forms/info.jpg', W: 1623, H: 2296, k: 0.85,
    first: () => {
      const c = DB.client, o = DB.org;
      return [
        { x0: 65, y0: 507, x1: 1185, y1: 557, fs: 22, t: clientName() },
                { x0: 810, y0: 622, x1: 1310, y1: 672, fs: 20, t: fdate(c.birth_date) },
        { x0: 65, y0: 622, x1: 740, y1: 672, fs: 20, t: `بلدية ${orSlash(c.birth_commune)} ولاية ${orSlash(c.birth_wilaya)}` },
        { x0: 520, y0: 680, x1: 1385, y1: 728, fs: 20, t: c.father },
        { x0: 65, y0: 680, x1: 465, y1: 728, fs: 20, t: c.mother },
        { x0: 65, y0: 736, x1: 1385, y1: 785, fs: 20, t: c.nationality },
        { x0: 65, y0: 793, x1: 1345, y1: 842, fs: 20, t: c.address },
        { x0: 320, y0: 985, x1: 1215, y1: 1030, fs: 22, t: c.nid },
        { x0: 820, y0: 1035, x1: 1385, y1: 1075, fs: 20, t: issuePlace() },
        { x0: 60, y0: 1035, x1: 700, y1: 1075, fs: 20, t: fdate(c.nid_date) },
        { x0: 760, y0: 1113, x1: 1345, y1: 1150, fs: 20, t: c.passport_no },
        { x0: 60, y0: 1113, x1: 570, y1: 1150, fs: 20, t: c.passport_issuer },
        { x0: 820, y0: 1163, x1: 1370, y1: 1200, fs: 20, t: fdate(c.passport_date) },
        { x0: 60, y0: 1163, x1: 470, y1: 1200, fs: 20, t: fdate(c.passport_expiry) },
        { x0: 60, y0: 1262, x1: 1270, y1: 1300, fs: 22, t: companyPlaceLine() },
        { x0: 60, y0: 1318, x1: 1430, y1: 1358, fs: 22, t: c.site_address },
        { x0: 1120, y0: 1420, x1: 1455, y1: 1460, fs: 19, t: c.phone },
        { x0: 680, y0: 1420, x1: 1000, y1: 1460, fs: 19, t: c.fax },
        { x0: 60, y0: 1420, x1: 430, y1: 1460, fs: 18, t: c.email },
        { x0: 60, y0: 1478, x1: 1290, y1: 1600, fs: 22, t: c.shareholders }
      ];
    },
    last: () => signItems({ x0: 290, y0: 1800, x1: 570, y1: 1842 }, { x0: 60, y0: 1800, x1: 220, y1: 1842 })
  },

  /* ---------- التعهد: الملحق الثامن ---------- */
  pledge: {
    title: 'التعهد', src: 'forms/pledge.jpg', W: 1623, H: 2296,
    first: () => [
      { x0: 170, y0: 712, x1: 1105, y1: 752, fs: 26, t: clientName() },
      { x0: 130, y0: 822, x1: 950, y1: 902, fs: 22, t: DB.client.site_address, wrap: true }
    ],
    last: () => signItems({ x0: 420, y0: 1255, x1: 690, y1: 1295 }, { x0: 60, y0: 1255, x1: 355, y1: 1295 })
  },

  /* ---------- البطاقة التقنية للتجهيزات الحساسة ---------- */
  card: {
    title: 'البطاقة التقنية', src: 'forms/card_blank.jpg', W: 2184, H: 1688,
    first: () => [
      { x0: 120, y0: 398, x1: 1940, y1: 460, fs: 30, t: cardRecipient() }
    ],
    // حدود صفوف الجدول الفعلية كما في الصورة (17 صفا)
    table: { dynamic: true, rowsY: [628,673,718,764,809,854,899,944,989,1034,1080,1125,1170,1215,1260,1306,1351,1396], font: 30, cols: [
      { x0: 1975, x1: 2110, f: (e, i) => String(i + 1).padStart(2, '0') },
      { x0: 1641, x1: 1975, f: e => e.des },
      { x0: 1250, x1: 1641, f: e => e.brand || '' },
      { x0: 1113, x1: 1250, f: e => e.serialLine ? '01' : String(eqQty(e)).padStart(2, '0') },
      { x0: 410, x1: 1113, f: e => e.serialLine ? e.serial : serialsText(e) },
      { x0: 98, x1: 410, f: e => eqOrigin(e) }
    ]},
    last: () => [
      { x0: 1500, y0: 1405, x1: 1950, y1: 1450, fs: 22, t: `التاريخ: ${fdate(setDate())}` }
    ],
    // مكان التوقيع والتاريخ يتبع مباشرة آخر سطر في الجدول (انظر buildDynamicTable)
    lastFollows: true
  }
};

/* ---------- أدوات مساعدة ---------- */
function clientName(){ const c = DB.client; return [c.last_name, c.first_name].filter(Boolean).join(' ') || ''; }
function birthPlace(){ const c = DB.client; return `${fdate(c.birth_date)} بـ بلدية ${orSlash(c.birth_commune)} ولاية ${orSlash(c.birth_wilaya)}`; }
/* مكان صدور البطاقة: بلدية أو دائرة حسب الاختيار */
function issuePlace(){ const c = DB.client; const di = c.nid_issuer === 'دائرة'; return `${di ? 'دائرة' : 'بلدية'} ${orSlash(di ? c.nid_daira : c.nid_commune)} ولاية ${orSlash(c.nid_wilaya)}`; }
/* تاريخ التحرير حسب القسم: الاقتناء أو الاستغلال، وإن لم يُحدد يكون تاريخ اليوم */
let DATE_SET = 'acq';
function todayISO(){ const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function setDate(){ const c = DB.client; return (DATE_SET === 'use' ? c.date_use : c.date_acq) || todayISO(); }
/* الحقل الفارغ يُكتب بالإشارة / */
function orSlash(x){ const s = (x === undefined || x === null) ? '' : String(x).trim(); return s || '/'; }
function cardRecipient(){ const c = DB.client; return [c.site_type, 'السيد ' + clientName(), c.site_address, c.site_commune ? 'بلدية ' + c.site_commune : '', c.site_wilaya ? 'ولاية ' + c.site_wilaya : ''].filter(Boolean).join(' - '); }
/* النشاط في الاستمارات: الاسم فقط بدون الكود (مثلًا "50-12-02 حلويات" تصبح "حلويات") */
function actName(x){ return String(x || '').replace(/^\s*[\d\s\-–]+[-–:،]?\s*/, '').replace(/\s*\((منظم|محظور)\)\s*$/, '').trim(); }
/* "بصفتي مسير الشركة": نوع المكان واسم النشاط فقط، مثلًا "محل حلويات" (دون اسم صاحب المحل) */
function companyPlaceLine(){
  const c = DB.client;
  const kind = String(c.site_type || '').replace(/\s*تجاري\s*/, '').trim();
  return [kind, actName(c.activity)].filter(Boolean).join(' ') || c.site_name || '/';
}
/* عنوان "بصفتي مسير الشركة": مكان استغلال نظام المراقبة، وإلا العنوان الشخصي */
function actAddr(){ return DB.client.site_address || DB.client.address || ''; }
function idLine(){
  const c = DB.client;
  return clientName(); // طلب الرخصة: الاسم فقط دون رقم البطاقة أو الأب والأم
}
function serialsText(e){ return (e.serials || '').split('\n').map(s => s.trim()).filter(Boolean).join('، '); }
function signItems(place, date){
  const c = DB.client;
  const out = [];
  if(place) out.push({ ...place, fs: 22, t: c.sign_place || 'تندوف' });
  if(date) out.push({ ...date, fs: 22, t: fdate(setDate()) });
  return out;
}

/* ---------- بناء الصفحات ---------- */
/* حجم الكتابة المبدئي أكبر من الأصل، ثم يُصغَّر تلقائيًا فقط إذا لم يتسع المربع */
const TXT_SCALE = 1.3;
function ovPage(cfg, items, pageNo, pages){
  const cells = items.map((it, idx) => {
    if(it.bg){ // مستطيل تغطية أو خط للجدول، بلا نص
      return `<div class="bx" style="left:${(it.x0 / cfg.W * 100).toFixed(3)}%;top:${(it.y0 / cfg.H * 100).toFixed(3)}%;width:${((it.x1 - it.x0) / cfg.W * 100).toFixed(3)}%;height:${((it.y1 - it.y0) / cfg.H * 100).toFixed(3)}%;background:${it.bg}"></div>`;
    }
    const fs = (it.fs * TXT_SCALE / cfg.W * 100).toFixed(3);
    // الكلمة العمودية: تُكتب أفقيًا ثم تُدار بزاوية -90 درجة داخل الخانة، فتبقى الحروف العربية واضحة
    const box = it.vert
      ? (() => { const cx = (it.x0 + it.x1) / 2, cy = (it.y0 + it.y1) / 2, bw = it.y1 - it.y0, bh = it.x1 - it.x0;
          return `left:${((cx - bw / 2) / cfg.W * 100).toFixed(3)}%;top:${((cy - bh / 2) / cfg.H * 100).toFixed(3)}%;` +
            `width:${(bw / cfg.W * 100).toFixed(3)}%;height:${(bh / cfg.H * 100).toFixed(3)}%;transform:rotate(-90deg);display:flex;align-items:center;justify-content:center;`; })()
      : `left:${(it.x0 / cfg.W * 100).toFixed(3)}%;top:${(it.y0 / cfg.H * 100).toFixed(3)}%;` +
        `width:${((it.x1 - it.x0) / cfg.W * 100).toFixed(3)}%;height:${((it.y1 - it.y0) / cfg.H * 100).toFixed(3)}%;`;
    const css = box + `font-size:${fs}cqw;`;
    // التاريخ dd/mm/yyyy يُكتب من اليمين: كل جزء في عنصر معزول، والترتيب يُعكس بالعربية
    const arDate = s => s.replace(/(\d{1,2})\/(\d{1,2})\/(\d{4})/g, (m, d, mo, y) => `<bdi dir="rtl"><bdi>${d}</bdi>/<bdi>${mo}</bdi>/<bdi>${y}</bdi></bdi>`);
    const cap = it.cell && !it.vert ? ` data-cap="${fs}"` : '';
    return `<div${cap} class="tx${it.cell ? ' cell' : ''}${it.vert ? ' vert' : ''}${it.wrap ? ' wrap' : ''}" data-ln="${cfg.key}:${pageNo}:${idx}" style="${css}">${arDate(esc(it.keep ? it.t : orSlash(it.t)))}</div>`;
  }).join('');
  const land = cfg.W > cfg.H ? ' land' : '';  // البطاقة التقنية: تُطبع على عرض الورقة A4
  // التاريخ في الوثائق العربية: اليوم ثم الشهر ثم السنة من اليمين إلى اليسار
  return `<div class="ov${land}" data-k="${cfg.k || ''}" style="aspect-ratio:${cfg.W}/${cfg.H};background-image:url('${cfg.src}')">${cells}</div>`;
}

/* ترتيب صفوف البطاقة التقنية حسب الموديل (ثم حسب ترتيب الإدخال داخل الموديل) */
/* جهاز التسجيل (XVR/NVR/DVR) أولًا دائمًا، ثم الكاميرات مرتبة حسب الموديل */
function sortedEquip(){
  return [...DB.equip].sort((a, b) => {
    const ra = eqIsRec(a) ? 0 : 1, rb = eqIsRec(b) ? 0 : 1;
    if(ra !== rb) return ra - rb;
    return (a.model || '').trim().localeCompare((b.model || '').trim(), 'en', { numeric: true, sensitivity: 'base' });
  });
}
function buildPages(key){
  const cfg = FORM_CFG[key];
  cfg.key = key;
  const rows = key === 'card' ? cardLines()
    : key === 'use' ? eqLines()                                   // استغلال: سطر لكل رقم تسلسلي
    : key === 'buy' ? eqGroups().map(g => ({ ...g, first: true, n: 1 })) // اقتناء: سطر لكل مجموعة
    : DB.equip;
  const T = cfg.table;
  if(!T) return ovPage(cfg, [...cfg.first(), ...cfg.last()], 1, 1);
  if(T.rowsY && T.dynamic) return buildDynamicTable(cfg, rows);
  // موضع كل صف: إما قائمة صفوف محددة، أو صفوف متساوية الارتفاع
  const slots = T.rowsY
    ? T.rowsY.slice(0, -1).map((y, i) => [y, T.rowsY[i + 1]])
    : Array.from({ length: Math.floor((T.bottom - T.top) / T.rowH) }, (_, i) => [T.top + i * T.rowH, T.top + (i + 1) * T.rowH]);
  const perPage = slots.length;
  const chunks = [];
  // جدول الاقتناء والاستغلال: إن كانت الأسطر أقل من قالب الجدول تُوزَّع على ارتفاعه (بحد أقصى ضعف ارتفاع السطر)
  // جدول الاقتناء والاستغلال: الأسطر تتوزع على كل خانات الجدول الأصلية (بين كل سطر وسطر فراغ)
  // دون رسم أي خطوط جديدة، فيبدو الجدول ممتلئًا ويبقى مطابقًا للاستمارة
  const spread = (key === 'buy' || key === 'use') && !T.rowsY;
  for(let i = 0; i < Math.max(rows.length, 1); i += perPage) chunks.push(rows.slice(i, i + perPage));
  return chunks.map((chunk, pi) => {
    let items = pi === 0 ? cfg.first() : [];
    let rowSlots = slots;
    if(spread && chunk.length && chunk.length < perPage){
      const n = chunk.length;
      // الأسطر تتوزع على كامل الجدول (من أوله إلى آخره)، ويُوسَّط السطر الواحد فقط
      const idx = i => n === 1 ? Math.floor((perPage - 1) / 2) : Math.round(i * (perPage - 1) / (n - 1));
      rowSlots = chunk.map((_, i) => slots[idx(i)]);
    }
    chunk.forEach((e, i) => {
      const [y0, y1] = rowSlots[i];
      T.cols.forEach(col => {
        const mode = col.mode || 'each';
        if(mode === 'span'){ // خانة تمتد على كل صفوف المجموعة (مثل: مهني عموديًا)
          if(!e.first) return;
          const last = rowSlots[Math.min(i + e.n - 1, rowSlots.length - 1)];
          items.push({ x0: col.x0, x1: col.x1, y0, y1: last[1], fs: T.font, cell: true, vert: !!col.vert, t: String(col.f(e) ?? '') });
          return;
        }
        if(mode === 'once'){ // كلمة واحدة لكل الجدول (مثل: مهني، مكان الاستعمال)
          if(pi === 0 && i === 0){
            items.push({ x0: col.x0, x1: col.x1, y0: T.top, y1: T.top + perPage * (T.rowH || (slots[0][1] - slots[0][0])), fs: T.font, cell: true, vert: !!col.vert, t: String(col.f(rows[0]) ?? '') });
          }
          return;
        }
        if(mode === 'first' && !e.first) return; // بيانات المجموعة تُكتب مرة واحدة في أول صف
        items.push({ x0: col.x0, x1: col.x1, y0, y1, fs: T.font, cell: true, keep: !!col.keep, t: String(col.f(e, pi * perPage + i) ?? '') });
      });
    });
    if(pi === chunks.length - 1) items = items.concat(cfg.last());
    return ovPage(cfg, items.map(it => ({ ...it, fs: it.fs })), pi + 1, chunks.length);
  }).join('');
}

/* جدول بعدد أسطر التجهيزات بالضبط: تُغطى أسطر الصورة الأصلية، ويُرسم الجدول حسب المحتوى
   (جهاز التسجيل + الكاميرات) دون أسطر فارغة */
function buildDynamicTable(cfg, rows){
  const T = cfg.table, top = T.rowsY[0], rh = T.rowsY[1] - T.rowsY[0], perPage = T.rowsY.length - 1;
  const xs = [...new Set(T.cols.flatMap(c => [c.x0, c.x1]))].sort((a, b) => a - b);
  const chunks = [];
  for(let i = 0; i < Math.max(rows.length, 1); i += perPage) chunks.push(rows.slice(i, i + perPage));
  return chunks.map((chunk, pi) => {
    const n = Math.max(chunk.length, 1);
    // الصفوف القليلة تكبر لتملأ الجدول حتى أسفله (بحد أقصى ضعف الصف الأصلي)
    const total = T.rowsY[T.rowsY.length - 1] - top;
    const rhE = Math.min(total / n, rh * 1.8);
    const bottom = top + n * rhE;
    let items = pi === 0 ? cfg.first() : [];
    // تغطية الجدول الأصلي بالكامل
    items.push({ x0: xs[0] - 8, x1: xs[xs.length - 1] + 8, y0: top - 2, y1: top + perPage * rh + 4, bg: '#fff' });
    // خطوط أفقية: أعلى الجدول وبين كل سطرين وأسفله
    for(let i = 0; i <= n; i++) items.push({ x0: xs[0], x1: xs[xs.length - 1], y0: top + i * rhE - 1, y1: top + i * rhE + 1, bg: '#000' });
    // خطوط عمودية
    xs.forEach(x => items.push({ x0: x - 1, x1: x + 1, y0: top, y1: bottom, bg: '#000' }));
    chunk.forEach((e, i) => {
      const y0 = top + i * rhE, y1 = y0 + rhE;
      T.cols.forEach(col => items.push({ x0: col.x0, x1: col.x1, y0, y1, fs: T.font, cell: true, keep: !!col.keep, t: String(col.f(e, pi * perPage + i) ?? '') }));
    });
    if(pi === chunks.length - 1 && cfg.lastFollows){
      // تغطية موضع التوقيع الأصلي، ثم كتابة "المسير" والتاريخ مباشرة تحت الجدول
      const sigTop = T.rowsY[T.rowsY.length - 1];
      items.push({ x0: 40, x1: 2140, y0: sigTop + 2, y1: sigTop + 96, bg: '#fff' });
      const y0 = bottom + 40, y1 = y0 + 46;
      items.push({ x0: 300, x1: 480, y0, y1, fs: 22, t: 'المسير' });
      items = items.concat(cfg.last().map(it => ({ ...it, y0, y1 })));
    } else if(pi === chunks.length - 1) items = items.concat(cfg.last());
    return ovPage(cfg, items, pi + 1, chunks.length);
  }).join('');
}

const FORMS = Object.fromEntries(Object.keys(FORM_CFG).map(k => [k, () => buildPages(k)]));
const ALL_FORMS = ['buy', 'approval', 'pledge', 'info', 'card', 'plans', 'location', 'proforma'];
let lastPreview = null;

function showPreview(keys){
  const pr = document.getElementById('print');
  DATE_SET = keys.includes('use') ? 'use' : 'acq';
  window.PREVIEW_KEYS = keys;
  pr.innerHTML = keys.map(k => issuesHTML(k) + FORMS[k]()).join('');
  // إن لم تكن خلفية أحد الطوابق محمّلة بعد، أعد المعاينة بعد تحميلها
  if(keys.includes('plans') && typeof plPreloadAll === 'function' && (DB.plans || []).some(f => f.bg && !plBgReady(f.bg))){
    plPreloadAll().then(() => showPreview(keys));
  }
  pr.onclick = e => {
    if(e.target.dataset && e.target.dataset.go){ show(e.target.dataset.go); return; }
    const el = e.target.closest && (e.target.closest('.tx') || e.target.closest('.apprline')); if(el) lineSelect(el);
  };
  pr.style.display = 'block';
  pr.style.maxWidth = '210mm';
  pr.style.margin = '20px auto';
  pr.style.boxShadow = '0 0 8px rgba(0,0,0,.2)';
  pr.style.padding = '0';
  pr.style.background = '#fff';
  lastPreview = keys;
  pr.scrollIntoView({ behavior: 'smooth' });
  requestAnimationFrame(fitOverlays);
}
/* حجم الكتابة: قريب من ضعف النص السابق داخل المربع، مع تعديل يدوي لكل سطر من المعاينة (DB.lineFs)،
   ويبقى النص في سطر واحد ويُصغَّر فقط إن لم يتسع عرضًا. القياس بالمدى (Range) لأن العربية تفيض إلى اليسار */
function fitOverlays(){
  // كتابة صفحتي الاعتماد: تُضبط حجمًا وموضعًا مثل باقي الكتابات (يُحفظ في DB.lineFs / DB.lineOff)
  document.querySelectorAll('#print .apprline').forEach(el => {
    const cw = el.closest('.ov').clientWidth || 1;
    const manual = (DB.lineFs && DB.lineFs[el.dataset.ln]) || 1;
    el.style.fontSize = (+el.dataset.size * manual).toFixed(3) + 'cqw';
    const off = (DB.lineOff && DB.lineOff[el.dataset.ln]) || null;
    el.style.transform = off ? `translate(${(off.dx || 0) / cw * 100}cqw, ${(off.dy || 0) / cw * 100}cqw)` : '';
  });
  // الفاتورة تبقى في صفحة واحدة مهما طالت: تُصغَّر قليلًا عند الحاجة
  document.querySelectorAll('#print .pf').forEach(p => {
    p.classList.remove('pf-c1', 'pf-c2', 'pf-c3');
    // المحتوى يجب أن ينتهي فوق مربع الختم والإمضاء
    const contentBottom = () => {
      const st = p.querySelector('.pf-stamp');
      const base = p.getBoundingClientRect().top;
      let bottom = 0;
      p.querySelectorAll('*').forEach(c => {
        if(c === st || st.contains(c) || c.contains(st)) return;
        bottom = Math.max(bottom, c.getBoundingClientRect().bottom - base);
      });
      return bottom;
    };
    const minStamp = 22 * 3.78; // أقل ارتفاع لمربع الختم والإمضاء (22 مم)
    const bottomPad = 14 * 3.78; // مساحة تُترك أسفل الصفحة
    const fits = () => contentBottom() <= p.clientHeight - bottomPad - minStamp - 4;
    ['pf-c1', 'pf-c2', 'pf-c3'].forEach(c => { if(!fits()){ p.classList.remove(...['pf-c1','pf-c2','pf-c3'].filter(x => x !== c)); p.classList.add(c); } });
    // مربع الختم: يأخذ الفراغ المتبقي تحت التوقيع (بين 15 و60 مم)
    const st = p.querySelector('.pf-stamp');
    if(st){
      // يبدأ مربع الختم تحت التوقيع بـ 3 مم، وينتهي قبل الحد السفلي بـ 14 مم
      const top = contentBottom() + 3 * 3.78;
      const h = Math.max(minStamp, Math.min(60 * 3.78, p.clientHeight - bottomPad - top));
      st.style.bottom = 'auto'; st.style.top = top + 'px'; st.style.height = h + 'px';
    }
  });
  document.querySelectorAll('#print .ov').forEach(ov => {
    const cw = ov.clientWidth;
    const set = px => (px / cw * 100).toFixed(3) + 'cqw';
    const fk = ov.dataset.k ? +ov.dataset.k : 1;
    ov.querySelectorAll('.tx').forEach(el => {
      el.style.whiteSpace = 'nowrap';
      const base = el.classList.contains('cell') ? 0.9 : 1.3;
      const manual = (DB.lineFs && DB.lineFs[el.dataset.ln]) || 1;
      if(el.classList.contains('wrap')){
        // نص يُكتب في سطرين عند الحاجة (مثل عنوان طويل) ويتسع داخل الخانة بدل تصغيره كثيرًا
        el.style.whiteSpace = 'normal'; el.style.lineHeight = '1.2';
        let px = Math.max(6, el.clientHeight / 2.4) * fk * manual;
        el.style.fontSize = set(px);
        let g = 0;
        while(el.scrollHeight > el.clientHeight + 2 && px > 6 && g++ < 200){ px *= 0.97; el.style.fontSize = set(px); }
        return;
      }
      if(el.classList.contains('vert')){
        // كلمة عمودية: يتحدد حجمها بارتفاع الخانة (لا تنكسر إلى أعمدة متداخلة)
        el.style.whiteSpace = 'nowrap';
        const len = Math.max(1, (el.textContent || '').trim().length);
        // الطول على المحور بعد الدوران هو clientWidth، والسماكة clientHeight
        const pv = Math.min(el.clientWidth * 0.85 / (len * 0.6), el.clientHeight * 0.42) * fk * manual;
        el.style.fontSize = set(Math.max(6, pv));
        return;
      }
      const off = (DB.lineOff && DB.lineOff[el.dataset.ln]) || null;
      el.style.transform = off ? `translate(${(off.dx || 0) / cw * 100}cqw, ${(off.dy || 0) / cw * 100}cqw)` : '';
      let px = Math.max(6, el.clientHeight * base * fk * manual);
      if(el.dataset.cap) px = Math.min(px, (+el.dataset.cap) / 100 * cw * manual);
      el.style.fontSize = set(px);
      const avail = el.clientWidth - 4;
      const textW = () => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };
      let guard = 0;
      while(textW() > avail && px > 6 && guard++ < 200){
        px *= 0.97; el.style.fontSize = set(px);
      }
    });
  });
}
/* التحكم اليدوي: النقر على سطر في المعاينة يُظهر شريطًا لتكبير/تصغير خطه */
function lineSelect(el){
  document.querySelectorAll('#print .tx.sel, #print .apprline.sel').forEach(x => x.classList.remove('sel'));
  el.classList.add('sel');
  let bar = document.getElementById('fs-bar');
  if(!bar){
    bar = document.createElement('div');
    bar.id = 'fs-bar';
    bar.innerHTML = '<span>حجم خط السطر المحدد</span><input type="range" min="0.4" max="2" step="0.05" id="fs-range"><span id="fs-val"></span><button class="sec sm" id="fs-reset">إعادة الحجم</button><span class="nudge"><button class="sec sm" data-nudge="0,-1" title="لأعلى">▲</button><button class="sec sm" data-nudge="0,1" title="لأسفل">▼</button><button class="sec sm" data-nudge="1,0" title="لليمين">▶</button><button class="sec sm" data-nudge="-1,0" title="لليسار">◀</button></span><button class="sec sm" id="fs-pos-reset">إعادة المكان</button><button class="sec sm" id="fs-close">إغلاق</button>';
    document.body.appendChild(bar);
    const setVal = v => { bar.querySelector('#fs-val').textContent = Math.round(v * 100) + '%'; };
    bar.querySelector('#fs-range').addEventListener('input', e => {
      DB.lineFs = DB.lineFs || {}; DB.lineFs[bar.dataset.ln] = +e.target.value; setVal(+e.target.value);
      fitOverlays(); save();
    });
    bar.querySelector('#fs-reset').addEventListener('click', () => {
      if(DB.lineFs) delete DB.lineFs[bar.dataset.ln];
      bar.querySelector('#fs-range').value = 1; setVal(1); fitOverlays(); save();
    });
    bar.querySelectorAll('[data-nudge]').forEach(b => b.addEventListener('click', () => {
      const [dx, dy] = b.dataset.nudge.split(',').map(Number);
      DB.lineOff = DB.lineOff || {};
      const o = DB.lineOff[bar.dataset.ln] || { dx: 0, dy: 0 };
      o.dx += dx * 4; o.dy += dy * 4; DB.lineOff[bar.dataset.ln] = o;
      fitOverlays(); save();
    }));
    bar.querySelector('#fs-pos-reset').addEventListener('click', () => {
      if(DB.lineOff) delete DB.lineOff[bar.dataset.ln];
      fitOverlays(); save();
    });
    bar.querySelector('#fs-close').addEventListener('click', () => { bar.hidden = true; document.querySelectorAll('#print .tx.sel').forEach(x => x.classList.remove('sel')); });
    bar._setVal = setVal;
  }
  bar.dataset.ln = el.dataset.ln;
  const cur = (DB.lineFs && DB.lineFs[el.dataset.ln]) || 1;
  bar.querySelector('#fs-range').value = cur;
  bar._setVal(cur);
  bar.hidden = false;
}
/* البطاقة التقنية: سطر لكل رقم تسلسلي (كل كاميرا في سطرها مع رقمها)، وإلا سطر للتجهيز */
function cardLines(){
  return sortedEquip().flatMap(e => {
    const s = String(e.serials || '').split('\n').map(x => x.trim()).filter(Boolean);
    return s.length ? s.map(x => ({ ...e, serial: x, serialLine: true })) : [{ ...e, serialLine: false }];
  });
}
/* أسطر جدول الاقتناء والاستغلال: سطر لكل رقم تسلسلي، والمجموعة تأخذ عددًا من الأسطر يساوي كميتها */
function eqLines(){
  const out = [];
  for(const g of eqGroups()){
    const ser = String(g.serials || '').split('\n').map(x => x.trim()).filter(Boolean);
    const n = Math.max(g.qty || 0, ser.length, 1);
    for(let i = 0; i < n; i++) out.push({ ...g, first: i === 0, n, serial: ser[i] || '' });
  }
  return out;
}
/* سطر في الجدول: مجموعة تجهيزات متشابهة (نفس التعيين والعلامة) تُجمع في سطر واحد بكمية مجموعة */
function eqGroups(){
  const g = new Map();
  for(const e of sortedEquip()){
    const k = (e.des || '') + '|' + (e.brand || '');
    if(!g.has(k)) g.set(k, { des: e.des || 'كاميرا مراقبة', brand: e.brand || '', qty: 0, models: [], serials: [], origin: e.origin, usage: e.usage || 'مهني', place: e.place || DB.client.site_type || '' });
    const x = g.get(k);
    x.qty += eqQty(e);
    if(e.model && !x.models.includes(e.model)) x.models.push(e.model);
    x.serials.push(...(e.serials || '').split('\n').map(s => s.trim()).filter(Boolean));
  }
  return [...g.values()].map(x => ({ ...x, model: x.models.join('، '), serials: x.serials.join('\n') }));
}

function printPreview(){
  if(!lastPreview){ flash('اختر استمارة أولا'); return; }
  showPreview(lastPreview);
  window.print();
}

/* ============================================================
   الفاتورة الشكلية (Proforma) - تُبنى من صفحة "الفاتورة" في التطبيق
   ============================================================ */

const UNITS_FR = ['', 'UN', 'DEUX', 'TROIS', 'QUATRE', 'CINQ', 'SIX', 'SEPT', 'HUIT', 'NEUF', 'DIX', 'ONZE', 'DOUZE', 'TREIZE', 'QUATORZE', 'QUINZE', 'SEIZE', 'DIX-SEPT', 'DIX-HUIT', 'DIX-NEUF'];
const TENS_FR = ['', '', 'VINGT', 'TRENTE', 'QUARANTE', 'CINQUANTE', 'SOIXANTE'];

function under100FR(n){
  if(n < 20) return UNITS_FR[n];
  if(n < 70){
    const t = TENS_FR[Math.floor(n / 10)], u = n % 10;
    if(!u) return t;
    return u === 1 ? t + ' ET UN' : t + '-' + UNITS_FR[u];
  }
  if(n < 80){
    const r = n - 60;
    return r === 11 ? 'SOIXANTE ET ONZE' : 'SOIXANTE-' + UNITS_FR[r];
  }
  const r = n - 80;
  return r === 0 ? 'QUATRE-VINGTS' : 'QUATRE-VINGT-' + UNITS_FR[r];
}
function under1000FR(n){
  const h = Math.floor(n / 100), r = n % 100;
  let s = '';
  if(h === 1) s = 'CENT';
  else if(h > 1) s = UNITS_FR[h] + ' CENT';
  if(r) s = s ? s + ' ' + under100FR(r) : under100FR(r);
  return s;
}
function intToWordsFR(n){
  if(n === 0) return 'ZÉRO';
  const parts = [];
  const mill = Math.floor(n / 1000000), thou = Math.floor((n % 1000000) / 1000), rest = n % 1000;
  if(mill) parts.push(mill === 1 ? 'UN MILLION' : under1000FR(mill) + ' MILLIONS');
  if(thou) parts.push(thou === 1 ? 'MILLE' : under1000FR(thou) + ' MILLE');
  if(rest) parts.push(under1000FR(rest));
  return parts.join(' ');
}
/* المبلغ بالحروف: "CENT TREIZE MILLE NEUF CENT DINARS" */
function amountWordsFR(x){
  const cents = Math.round((Math.abs(x) - Math.floor(Math.abs(x))) * 100);
  const dinars = Math.floor(Math.abs(x));
  let s = intToWordsFR(dinars) + (dinars === 1 ? ' DINAR' : ' DINARS');
  if(cents) s += ' ET ' + intToWordsFR(cents) + (cents === 1 ? ' CENTIME' : ' CENTIMES');
  return s;
}
/* المبلغ بالحروف بالعربية: دينار جزائري وسنتيم، بالتذكير (مثل الدينار) */
const AR_ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة'];
const AR_TEENS = ['عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
const AR_TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const AR_HUNDREDS = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
function arBelow1000(n){
  const parts = [];
  const h = Math.floor(n / 100), r = n % 100;
  if(h) parts.push(AR_HUNDREDS[h]);
  if(r === 10) parts.push('عشرة');
  else if(r >= 11 && r <= 19) parts.push(AR_TEENS[r - 10]);
  else {
    const t = Math.floor(r / 10), o = r % 10;
    if(o && t) parts.push(AR_ONES[o] + ' و' + AR_TENS[t]);
    else if(t) parts.push(AR_TENS[t]);
    else if(o) parts.push(AR_ONES[o]);
  }
  return parts.join(' و');
}
function intToWordsAR(n){
  if(n === 0) return 'صفر';
  const out = [];
  const millions = Math.floor(n / 1000000), thousands = Math.floor((n % 1000000) / 1000), rest = n % 1000;
  if(millions){
    if(millions === 1) out.push('مليون');
    else if(millions === 2) out.push('مليونان');
    else if(millions <= 10) out.push(AR_ONES[millions] + ' ملايين');
    else out.push(arBelow1000(millions) + ' مليون');
  }
  if(thousands){
    if(thousands === 1) out.push('ألف');
    else if(thousands === 2) out.push('ألفان');
    else if(thousands <= 10) out.push(AR_ONES[thousands] + ' آلاف');
    else out.push(arBelow1000(thousands) + ' ألف');
  }
  if(rest) out.push(arBelow1000(rest));
  return out.join(' و');
}
function amountWordsAR(x){
  const abs = Math.abs(Number(x) || 0);
  const cents = Math.round((abs - Math.floor(abs)) * 100);
  const dinars = Math.floor(abs);
  let s = intToWordsAR(dinars) + ' دينارًا جزائريًا';
  if(cents) s += ' و' + intToWordsAR(cents) + ' سنتيمًا';
  return s;
}
function money(x){
  const [i, d] = Math.abs(Number(x) || 0).toFixed(2).split('.');
  return i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ',' + d;
}
/* ---------- الفواتير: عرض أسعار تقديرية / فاتورة شكلية / فاتورة نهائية، بالفرنسية أو بالعربية ----------
   PF_VIEW: وثيقة محفوظة تُعاين بدل المسودة، ويُستهلك مرة واحدة */
let PF_VIEW = null;
const PF_KINDS = {
  devis:    { fr: 'Devis estimatif', ar: 'عرض أسعار تقديرية' },
  proforma: { fr: 'Facture proforma', ar: 'فاتورة شكلية' },
  final:    { fr: 'Facture définitive', ar: 'فاتورة نهائية' }
};
const PF_TXT = {
  fr: { no: 'N° ', draft: 'Brouillon (non enregistré)', addr: 'Adresse : ', doit: 'DOIT :', date: 'Tindouf le: ',
        obj: 'Objet :', num: 'N°', des: 'Désignation', qty: 'Quantité', pu: 'P.U', amt: 'Montant',
        tot: 'TOTAL', remise: 'Remise', netHT: 'Total après remise', tva: 'TVA', ttc: 'TTC', words: 'Arrêtée La Présente Facture en TTC a La Somme De :', sign: 'Le gérant' },
  ar: { no: 'رقم: ', draft: 'مسودة (غير محفوظة)', addr: 'العنوان : ', doit: 'المدين :', date: 'تندوف في: ',
        obj: 'الموضوع :', num: 'ر.ت', des: 'التعيين', qty: 'الكمية', pu: 'سعر الوحدة', amt: 'المبلغ',
        tot: 'المجموع', remise: 'رميز', netHT: 'المجموع بعد الرميز', tva: 'الضريبة', ttc: 'المجموع مع الضريبة', words: 'المبلغ الإجمالي بالدينار (مع الضريبة) :', sign: 'المسير' }
};
function proformaTotals(inv){
  const p = inv || DB.proforma || {};
  const total = (p.items || []).reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.pu) || 0), 0);
  // الرميز: مبلغ يكتبه المستخدم يُخصم من المجموع قبل حساب الضريبة (لا يتجاوز المجموع)
  const remise = Math.min(Math.max(0, Number(p.remise) || 0), total);
  const netHT = total - remise;
  const tva = netHT * (Number(p.tva) || 0) / 100;
  return { total, remise, netHT, tva, ttc: netHT + tva };
}

/* المشتري: بالفرنسية الاسم اللاتيني والعنوان المختصر بالفرنسية، وبالعربية الاسم واللقب والعنوان الشخصي */
function buyerHTML(lang){
  const c = DB.client;
  if(lang === 'ar'){
    const name = [c.last_name, c.first_name].filter(Boolean).join(' ') || clientName();
    return `${esc(orSlash(name))}<br>${esc(orSlash(c.address))}`;
  }
  const name = [c.name_fr_first, c.name_fr_last].filter(Boolean).join(' ') || clientName();
  return `${esc(orSlash(name))}<br>${esc(orSlash(c.address_fr))}`;
}
function buildProforma(inv, lang){
  const p = inv || DB.proforma || {}, o = DB.org || {};
  const L = lang === 'ar' ? 'ar' : 'fr', T = PF_TXT[L];
  const kind = PF_KINDS[p.kind] || PF_KINDS.proforma;
  const { total, remise, netHT, tva, ttc } = proformaTotals(p);
  const items = (p.items || []).filter(it => it.des || it.qty || it.pu);
  const rows = items.map((it, i) => {
    const amt = (Number(it.qty) || 0) * (Number(it.pu) || 0);
    const des = esc(it.des || '').replace(/\n/g, '<br>');
    return `<tr><td class="c">${String(i + 1).padStart(2, '0')}</td><td class="l">${des}</td>` +
      `<td class="c">${String(Number(it.qty) || 0).padStart(2, '0')}</td><td class="r">${money(it.pu)}</td><td class="r">${money(amt)}</td></tr>`;
  }).join('');
  const emptyRows = Array(Math.max(0, 8 - items.length)).fill('<tr><td>&nbsp;</td><td></td><td></td><td></td><td></td></tr>').join('');
  const objet = L === 'ar' ? (p.objet_ar || '') : (p.objet || '');
  const words = L === 'ar' ? `${esc(amountWordsAR(ttc))}.` : `${esc(amountWordsFR(ttc))}.`;
  return `<div class="pf">
    <div class="pf-top">
      <img class="pf-logo" src="assets/pixteam-logo.png" alt="">
      <div class="pf-banner">
        <div><b>V</b>ente, Installation et &nbsp;Maintenance de &nbsp;Matériel de</div>
        <div>Vidéo Surveillance &nbsp;<span style="font-weight:normal">Informatique Et Réseaux</span></div>
      </div>
    </div>
    <div class="pf-no" style="text-align:left;font-weight:bold">${p.number ? T.no + v(p.number) : T.draft}</div>
    <div class="pf-mid">
      <div class="pf-sup">
        <div class="pf-name">${v(o.supplier_name)}</div>
        <div>${T.addr}${v(o.supplier_address)}</div>
        <div>N° BDL: ${v(o.bdl)}</div>
        <div>N° BNA: ${v(o.bna)}</div>
        <div>N° R.C: ${v(o.rc)}</div>
        <div>N° NIF: ${v(o.nif)}</div>
        <div>N° NIS: ${v(o.nis)}</div>
      </div>
      <div class="pf-date">${T.date}${fdate(p.date || todayISO())}</div>
      <div class="pf-doit"><div>${T.doit}</div><div class="pf-buyer">${buyerHTML(L)}</div></div>
    </div>
    <div class="pf-title"><span>${L === 'ar' ? kind.ar : kind.fr}</span></div>
    <div class="pf-objet"><b>${T.obj}</b> ${v(objet)} .</div>
    <table class="pf-tbl">
      <thead><tr><th style="width:7%">${T.num}</th><th>${T.des}</th><th style="width:12%">${T.qty}</th><th style="width:16%">${T.pu}</th><th style="width:18%">${T.amt}</th></tr></thead>
      <tbody>${rows}${emptyRows}</tbody>
    </table>
    <table class="pf-tot">
      <tr><td class="lb">${T.tot}</td><td class="r">${money(total)}</td></tr>
      ${remise > 0 ? `<tr><td class="lb">${T.remise}</td><td class="r">- ${money(remise)}</td></tr>
      <tr><td class="lb">${T.netHT}</td><td class="r">${money(netHT)}</td></tr>` : ''}
      <tr><td class="lb">${T.tva} ${Number(p.tva) || 0}%</td><td class="r">${money(tva)}</td></tr>
      <tr><td class="lb">${T.ttc}</td><td class="r">${money(ttc)}</td></tr>
    </table>
    <div class="pf-words"><u><b>${T.words}</b></u><br>${words}</div>
    <div class="pf-sign"><u><b>${T.sign}</b></u></div>
    <div class="pf-stamp"></div>
  </div>`;
}

/* المعاينة: وثيقة محفوظة إن وُجدت في PF_VIEW، وإلا المسودة الحالية بلغتها */
FORMS.proforma = () => {
  const src = PF_VIEW || { inv: DB.proforma, lang: (DB.proforma && DB.proforma.lang) || 'fr' };
  PF_VIEW = null;
  return buildProforma(src.inv, src.lang);
};

/* حجم الكتابة يُحسب من جديد بحجم الطباعة الفعلي قبل الطباعة وبعدها (حتى تطابق المطبوعة المعاينة) */
if(window.matchMedia){
  window.matchMedia('print').addEventListener('change', e => { if(lastPreview) requestAnimationFrame(fitOverlays); });
}
window.addEventListener('beforeprint', () => { if(lastPreview) fitOverlays(); });
window.addEventListener('afterprint', () => { if(lastPreview) requestAnimationFrame(fitOverlays); });
