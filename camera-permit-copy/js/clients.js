/* ============================================================
   سجل الزبائن: سجل منفصل لكل زبون (بياناته ومعداته ومخططاته وفاتورته ووثائقه)
   وقائمة الأصناف والأسعار المشتركة بين كل الزبائن.
   DB.client / DB.equip / DB.plans / DB.proforma هي نسخة الزبون المفتوح حاليًا،
   وتُحفظ تلقائيًا في DB.records[DB.active].
   ============================================================ */
function newClientRecord(){
  const now = new Date().toISOString();
  return {
    client: { nationality: 'جزائرية' },
    equip: [],
    plans: [{ id: uid(), name: 'الطابق الأرضي', bg: null, items: [] }],
    proforma: { kind: 'proforma', lang: 'fr', date: '', buyer: '', objet: 'Vente et Installation le système de caméras de surveillance', objet_ar: 'بيع وتركيب نظام كاميرات المراقبة', tva: 0, items: [] },
    invoices: [],
    created: now, updated: now
  };
}
function clientLabel(r){
  const c = (r && r.client) || {};
  return [c.last_name, c.first_name].filter(Boolean).join(' ') || 'زبون بدون اسم بعد';
}
/* تهيئة السجلات: عند أول تشغيل بعد التحديث يصبح الزبون الحالي أول سجل */
function ensureRecords(){
  if(!DB.records) DB.records = {};
  if(!DB.catalog) DB.catalog = [];
  // لا يُنشأ زبون تلقائيًا: يبدأ البرنامج فارغًا حتى يضغط المستخدم "زبون جديد"
  if(DB.active && !DB.records[DB.active]) DB.active = null;
  // تطبيع الأرقام التسلسلية مرة واحدة في كل الملفات (المسافات والرموز الخفية) حتى تتطابق الملصقات مع الجدول
  if(!localStorage.getItem('pcopy-serial-norm-v1')){
    const fixLabels = L => { if(!L) return L; const out = {}; for(const k of Object.keys(L)){ const key = nser(L[k].serial || k); out[key] = Object.assign({}, out[key] || {}, L[k], { serial: key }); } return out; };
    const fixEquip = rows => (rows || []).forEach(e => { if(e.serials) e.serials = String(e.serials).split('\n').map(nser).filter(Boolean).join('\n'); });
    fixEquip(DB.equip); DB.labels = fixLabels(DB.labels) || {};
    for(const id of Object.keys(DB.records)){ const r = DB.records[id]; fixEquip(r.equip); if(r.labels) r.labels = fixLabels(r.labels); }
    localStorage.setItem('pcopy-serial-norm-v1', '1');
  }
  // تنظيف مرة واحدة: إزالة الملفات الفارغة (بلا اسم ولا معدات ولا بنود) التي أنشأها الخلل السابق
  if(!localStorage.getItem('pcopy-blank-clean-v1')){
    for(const id of Object.keys(DB.records)){
      const r = DB.records[id] || {}, c = r.client || {};
      const empty = !String(c.last_name || '').trim() && !String(c.first_name || '').trim() && !String(c.site_name || '').trim()
        && !(r.equip || []).length && !((r.proforma && r.proforma.items) || []).length;
      if(empty && id !== DB.active) delete DB.records[id];
    }
    localStorage.setItem('pcopy-blank-clean-v1', '1');
  }
}
/* كل وثيقة تُربط بزبونها، والوثائق القديمة تُربط بالزبون الحالي */
async function migrateDocs(){
  const docs = await idbAll();
  for(const d of docs) if(!d.clientId){ d.clientId = DB.active; await idbPut(d); }
}
function renderActiveBar(){
  const r = DB.active ? DB.records[DB.active] : null;
  document.getElementById('active-bar').innerHTML = r
    ? `الزبون الحالي: <b>${esc(clientLabel(r))}</b> <button class="sec sm" onclick="show('registry')">سجل الزبائن</button>`
    : `<b>لا يوجد ملف زبون مفتوح</b> <button class="sec sm" onclick="show('registry')">فتح زبون أو إنشاء زبون جديد</button>`;
}
/* إغلاق الملف الحالي: يُحفظ الزبون في ملفه، وتفرغ كل الأقسام لتبدأ من جديد أو تفتح زبونًا آخر */
async function closeFile(silent){
  if(!silent && DB.active && typeof auditGuard === 'function') await auditGuard(DB.active);
  save();
  const r = newClientRecord();
  DB.active = null; DB.client = r.client; DB.equip = r.equip; DB.plans = r.plans; DB.proforma = r.proforma; DB.invoices = []; DB.labels = {};
  PL.floor = 0; PL.sel = null; AUD.plan = null;
  save(); renderStatic(); bindAll(); renderEquip(); renderLocation(); renderActiveBar(); renderRegistry();
  // تفريغ كل ما يعرض الملف القديم: المخطط ومفتاح الرموز والمعاينة وشريط الخط
  if(typeof plRedraw === 'function'){ plRenderFloorSelect(); plRenderSummary(); plRenderList(); plRenderProps(); plRedraw(); }
  const pv = document.getElementById('print'); if(pv) pv.innerHTML = '';
  lastPreview = null;
  const fb = document.getElementById('fs-bar'); if(fb) fb.hidden = true;
  if(!silent){ flash('أُغلق الملف. اختر زبونًا من قائمة الزبائن أو أنشئ زبونًا جديدًا'); show('registry'); }
}
async function openClient(id){
  if(!DB.records[id]) return;
  if(DB.active && DB.records[DB.active] && DB.active !== id) await auditGuard(DB.active);
  save();
  const r = DB.records[id];
  DB.active = id;
  DB.client = r.client; DB.equip = r.equip; DB.plans = r.plans; DB.proforma = r.proforma; DB.invoices = r.invoices || []; DB.labels = r.labels || {};
  if(typeof syncMapFlag === 'function') await syncMapFlag();
  save();
  PL.floor = 0; PL.sel = null; AUD.plan = null;
  renderStatic(); bindAll(); renderEquip();
  plRenderFloorSelect(); plRedraw(); plRenderProps();
  await refreshArchive();
  renderActiveBar(); renderRegistry();
}
async function createClient(){
  save();
  const id = uid();
  DB.records[id] = newClientRecord();
  await openClient(id);
  show('client');
  flash('تم فتح سجل زبون جديد');
}
async function deleteClient(id){
  const r = DB.records[id];
  if(!r) return;
  if(!confirm(`نقل سجل "${clientLabel(r)}" إلى المحذوفات؟ يمكن استعادته لاحقًا من صفحة السجل.`)) return;
  if(id === DB.active) await auditGuard(id);
  clientDelete(id);
  if(DB.active === id){
    DB.active = null;
    const rest = Object.keys(DB.records);
    if(rest.length) await openClient(rest[0]); else await createClient();
  }
  save(); renderRegistry(); renderActiveBar();
  flash('نُقل السجل إلى المحذوفات ويمكن استعادته من صفحة السجل');
}
function renderRegistry(){
  const q = (document.getElementById('reg-q').value || '').trim().toLowerCase();
  const fsel = (document.getElementById('reg-filter') || {}).value || 'all';
  const rows = Object.entries(DB.records)
    .map(([id, r]) => ({ id, r, label: clientLabel(r) }))
    .filter(x => regFilterPass(x.r, fsel))
    .filter(x => {
      if(!q) return true;
      const c = x.r.client || {};
      const docNos = (x.r.invoices || []).map(i => i.number);
      return [x.label, c.first_name, c.last_name, c.name_fr_first, c.name_fr_last, c.nid, c.site_name, c.site_address, c.lease_address, c.rc_number, ...docNos]
        .some(v => String(v || '').toLowerCase().includes(q));
    })
    .sort((a, b) => (b.r.updated || '').localeCompare(a.r.updated || ''));
  const day = s => s ? s.slice(0, 10).split('-').reverse().join('/') : '';
  document.getElementById('reg-table').innerHTML =
    `<thead><tr><th>#</th><th>الزبون</th><th>رقم بطاقة التعريف</th><th>مكان التركيب</th><th>تاريخ الإنشاء</th><th>آخر تعديل</th><th></th></tr></thead><tbody>` +
    rows.map((x, i) => `<tr class="${x.id === DB.active ? 'on' : ''}">
      <td>${i + 1}</td><td>${esc(x.label)}${x.id === DB.active ? ' <span class="note">(مفتوح)</span>' : ''}</td>
      <td>${esc(x.r.client?.nid || '')}</td><td>${esc(x.r.client?.site_name || '')}</td>
      <td>${day(x.r.created)}</td><td>${day(x.r.updated)}</td>
      <td><button class="sec sm" data-open="${x.id}">فتح</button> <button class="warn sm" data-delc="${x.id}">حذف</button></td></tr>`).join('') +
    `</tbody>` + (rows.length ? '' : '<tr><td colspan="7" class="note">لا يوجد زبائن مطابقون</td></tr>');
  document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => openClient(b.dataset.open).then(() => show('client'))));
  document.querySelectorAll('[data-delc]').forEach(b => b.addEventListener('click', () => deleteClient(b.dataset.delc)));
}

/* ---------- قائمة الأصناف والأسعار ---------- */
/* الأصناف الافتراضية مرتبة من الأهم إلى الأقل أهمية. الأسعار تُدخلها أنت (غير محسوبة مسبقًا) */
const CATALOG_SEED = [
  ['جهاز تسجيل XVR 4 قنوات 2MP كوبر', 'Enregistreur XVR 4 voies 2MP Cooper'],
  ['جهاز تسجيل XVR 4 قنوات 2MP i3', 'Enregistreur XVR 4 voies 2MP i3'],
  ['جهاز تسجيل XVR 4 قنوات 4K كوبر', 'Enregistreur XVR 4 voies 4K Cooper'],
  ['جهاز تسجيل XVR 4 قنوات 4K i3', 'Enregistreur XVR 4 voies 4K i3'],
  ['جهاز تسجيل XVR 4 قنوات 5MP كوبر', 'Enregistreur XVR 4 voies 5MP Cooper'],
  ['جهاز تسجيل XVR 4 قنوات 5MP i3', 'Enregistreur XVR 4 voies 5MP i3'],
  ['جهاز تسجيل XVR 8 قنوات 2MP كوبر', 'Enregistreur XVR 8 voies 2MP Cooper'],
  ['جهاز تسجيل XVR 8 قنوات 5MP كوبر', 'Enregistreur XVR 8 voies 5MP Cooper'],
  ['جهاز تسجيل XVR 16 قناة 5MP', 'Enregistreur XVR 16 voies 5MP'],
  ['جهاز تسجيل DVR 4 قنوات', 'Enregistreur DVR 4 voies'],
  ['جهاز تسجيل DVR 8 قنوات', 'Enregistreur DVR 8 voies'],
  ['جهاز تسجيل DVR 16 قناة', 'Enregistreur DVR 16 voies'],
  ['كاميرا مراقبة HDTV داخلية 2MP', 'Caméra de surveillance HDTV intérieure 2MP'],
  ['كاميرا مراقبة HDTV داخلية 5MP', 'Caméra de surveillance HDTV intérieure 5MP'],
  ['كاميرا مراقبة HDTV خارجية 2MP', 'Caméra de surveillance HDTV extérieure 2MP'],
  ['كاميرا مراقبة HDTV خارجية 5MP', 'Caméra de surveillance HDTV extérieure 5MP'],
  ['كاميرا مراقبة HDTV خارجية 4K', 'Caméra de surveillance HDTV extérieure 4K'],
  ['كاميرا IP داخلية 2MP', 'Caméra IP intérieure 2MP'],
  ['كاميرا IP داخلية 4MP', 'Caméra IP intérieure 4MP'],
  ['كاميرا IP داخلية 5MP', 'Caméra IP intérieure 5MP'],
  ['كاميرا IP خارجية 2MP', 'Caméra IP extérieure 2MP'],
  ['كاميرا IP خارجية 4MP', 'Caméra IP extérieure 4MP'],
  ['كاميرا IP خارجية 5MP', 'Caméra IP extérieure 5MP'],
  ['كاميرا IP خارجية 4K', 'Caméra IP extérieure 4K'],
  ['كاميرا سبيد دوم (Speed Dome)', 'Caméra Speed Dome'],
  ['كاميرا عين سمكية 360° (Fish-eye)', 'Caméra fish-eye 360°'],
  ['كاميرا زوم (PTZ)', 'Caméra zoom PTZ'],
  ['قرص صلب 500 GB', 'Disque dur 500 GB'],
  ['قرص صلب 1 TB', 'Disque dur 1 TB'],
  ['قرص صلب 2 TB', 'Disque dur 2 TB'],
  ['قرص صلب 4 TB', 'Disque dur 4 TB'],
  ['قرص صلب 6 TB', 'Disque dur 6 TB'],
  ['قرص صلب 8 TB', 'Disque dur 8 TB'],
  ['بلوك تغذية 12V متعدد المخارج', "Bloc d'alimentation 12V multi-sorties"],
  ['سويتش PoE', 'Switch PoE'],
  ['كابل كواكسيال / شبكة (100 م)', 'Câble coaxial / réseau (100 m)'],
  ['موصلات BNC / Balun', 'Connecteurs BNC / Balun'],
  ['علبة توصيل', 'Boîte de jonction'],
  ['أكسسوارات تركيب (حوامل، براغي)', 'Accessoires de fixation'],
  ['خزانة (رف) للتجهيزات', 'Armoire / coffret rack'],
  ['شاشة مراقبة', 'Écran de surveillance']
];

/* توحيد بنية الأصناف: الاسم العربي، والاسم في الفاتورة بالفرنسية، والسعر، والترتيب */
function normalizeCatalog(){
  DB.catalog = DB.catalog || [];
  DB.catalog.forEach((x, i) => {
    if(!x.id) x.id = uid();
    if(x.ar === undefined) x.ar = x.name || '';
    if(x.fr === undefined) x.fr = [x.name, x.model].filter(Boolean).join(' ');
    if(x.rank === undefined) x.rank = i + 1;
    x.price = Number(x.price) || 0;
  });
  DB.catalog.sort((a, b) => (a.rank || 0) - (b.rank || 0));
}
/* إضافة الأصناف الافتراضية الناقصة فقط (لا تغيّر أسعار ولا أصنافًا موجودة) */
function seedCatalog(){
  normalizeCatalog();
  let added = 0;
  CATALOG_SEED.forEach(([ar, fr], k) => {
    const key = 'seed-' + (k + 1);
    if(DB.catalog.some(x => x.seedKey === key)) return;
    DB.catalog.push({ id: uid(), seedKey: key, ar, fr, price: 0, rank: 0 });
    added++;
  });
  normalizeCatalog();
  DB.catalog.forEach((x, i) => x.rank = i + 1);
  return added;
}
function renderCatalog(){
  normalizeCatalog();
  const rows = DB.catalog.map((c, i) => `<tr data-dragidx="${i}">
    <td style="white-space:nowrap"><button class="sec sm" data-mvcat="${i}:-1" ${i === 0 ? 'disabled' : ''}>▲</button> <button class="sec sm" data-mvcat="${i}:1" ${i === DB.catalog.length - 1 ? 'disabled' : ''}>▼</button> <span data-handle="${i}" draggable="true" title="اسحب لتغيير الترتيب" style="cursor:grab;font-size:18px">☰</span></td>
    <td><input type="number" min="1" data-bind="catalog.${i}.rank" style="width:70px"></td>
    <td><input data-bind="catalog.${i}.ar" placeholder="الاسم"></td>
    <td><input data-bind="catalog.${i}.fr" placeholder="الاسم في الفاتورة (بالفرنسية)" style="min-width:260px"></td>
    <td><input type="number" min="0" step="0.01" data-bind="catalog.${i}.price" style="width:140px"></td>
    <td><button class="warn sm" data-catdel="${i}">حذف</button></td></tr>`).join('');
  document.getElementById('cat-table').innerHTML =
    `<thead><tr><th>نقل</th><th>الترتيب</th><th>الاسم</th><th>الاسم في الفاتورة</th><th>السعر (DA)</th><th></th></tr></thead><tbody>${rows}</tbody>`;
  document.querySelectorAll('[data-catdel]').forEach(b => b.addEventListener('click', () => {
    if(!confirm('حذف هذا الصنف من القائمة؟ الفواتير السابقة لن تتغير.')) return;
    auditMutate('catalog', ()=>DB.catalog.splice(+b.dataset.catdel, 1)); save(); renderCatalog(); renderCatalogSelect();
  }));
  bindAll();
  renderCatalogSelect();
  if(typeof renderCatBuilder === 'function') renderCatBuilder();
}
function renderCatalogSelect(){
  const sel = document.getElementById('pf-catalog');
  if(!sel) return;
  normalizeCatalog();
  sel.innerHTML = DB.catalog.length
    ? DB.catalog.map((c, i) => `<option value="${i}">${esc(c.ar || c.fr || '(بدون اسم)')} — ${money(c.price)}</option>`).join('')
    : '<option value="">لا توجد أصناف، أضفها من صفحة الأسعار</option>';
}
function addFromCatalog(){
  const i = document.getElementById('pf-catalog').value;
  const c = DB.catalog[i];
  if(c === undefined) return flash('اختر صنفًا من القائمة');
  const qty = Math.max(1, +document.getElementById('pf-catalog-qty').value || 1);
  // نسخ السعر الحالي إلى الفاتورة: تغيير السعر لاحقًا لا يغيّر الفواتير المنجزة للزبائن السابقين
  auditMutate('proforma.items', ()=>DB.proforma.items.push({ des: c.fr || c.ar || c.name || '(صنف بلا اسم)', qty, pu: Number(c.price) || 0, cat: c.id }));
  save(); renderProforma(); bindAll();
  flash('أُضيف الصنف إلى الفاتورة');
}

/* نسبة اكتمال ملف أي زبون (rec = {client, plans, proforma}) مع الصفحة التي تُكمِل كل بند */
function clientProgressOf(rec){
  const c = rec.client || {}, plans = rec.plans || [], pf = rec.proforma || {};
  const cams = plans.reduce((n, f) => n + f.items.filter(i => PL_CAM_TYPES.includes(i.t)).length, 0);
  const checks = [
    ['اسم الزبون', !!(c.last_name || c.first_name), 'client'],
    ['الاسم بالفرنسية للفاتورة', !!(c.name_fr_last || c.name_fr_first), 'client'],
    ['رقم الهاتف', !!c.phone, 'client'],
    ['عنوان مختصر بالفرنسية', !!c.address_fr, 'client'],
    ['وثيقة محفوظة (عرض تقديري أو فاتورة)', (rec.invoices || []).length > 0, 'proforma']
  ];
  const done = checks.filter(x => x[1]).length;
  return { pct: Math.round(done / checks.length * 100), missing: checks.filter(x => !x[1]), checks };
}
function clientProgress(){
  return clientProgressOf({ client: DB.client, plans: DB.plans, proforma: DB.proforma, invoices: DB.invoices || [] });
}
function renderProgress(){
  const box = document.getElementById('cprog');
  if(!box) return;
  if(!DB.active || !DB.records[DB.active]){ box.innerHTML = ''; return; }
  const p = clientProgress();
  const chips = p.missing.map(m => `<button class="sec sm chipbtn" onclick="show('${m[2]}')">${esc(m[0])} ←</button>`).join(' ');
  box.innerHTML = `اكتمال الملف: <span class="cprog-bar"><i style="width:${p.pct}%"></i></span><b>${p.pct}%</b>` +
    (p.missing.length ? `<div class="chips">${chips}</div>` : ' <span class="note">الملف مكتمل</span>');
}

/* ---------- تنبيهات العقود ---------- */
function leaseAlerts(){
  return Object.entries(DB.records).map(([id, r]) => {
    const st = leaseStatus(r.client || {});
    return st && (st.cls === 'bad' || st.cls === 'warn') ? { id, label: clientLabel(r), st } : null;
  }).filter(Boolean);
}
function renderLeaseAlerts(){
  const box = document.getElementById('reg-alerts');
  if(!box) return;
  const list = leaseAlerts();
  box.innerHTML = list.length
    ? `<div class="alertbox"><b>تنبيهات العقود (${list.length})</b>` + list.map(a =>
        `<div class="al ${a.st.cls}"><button class="sec sm" onclick="openClient('${a.id}')">فتح</button> ${esc(a.label)}: ${esc(a.st.msg)}</div>`).join('') + `</div>`
    : '';
}

/* ---------- سجل الزبائن: بحث وتصفية ---------- */
function regFilterPass(r, f){
  if(f === 'incomplete') return clientProgressOf(r).missing.length > 0;
  if(f === 'lease'){ const st = leaseStatus((r.client) || {}); return !!st && (st.cls === 'bad' || st.cls === 'warn'); }
  if(f === 'nobill') return !((r.proforma || {}).items || []).length;
  return true;
}

/* ---------- فحص قبل الطباعة ---------- */
function precheckList(){
  const c = DB.client || {}, o = DB.org || {}, out = [];
  if(!(c.last_name || c.first_name)) out.push('اسم الزبون فارغ');
  if(!c.site_type) out.push('نوع مكان التركيب غير محدد');
  if(!c.phone) out.push('رقم الهاتف فارغ');
  const cams = DB.plans.reduce((n, f) => n + f.items.filter(i => PL_CAM_TYPES.includes(i.t)).length, 0);
  const serials = DB.plans.flatMap(f => f.items.map(i => i.serial).filter(Boolean));
  const dup = serials.filter((x, i) => serials.indexOf(x) !== i);
  if(dup.length) out.push('أرقام تسلسلية مكررة على أكثر من كاميرا: ' + [...new Set(dup)].join('، '));
  const unlinked = cams - serials.length;
  if(cams && unlinked > 0) out.push(`${unlinked} كاميرا بدون رقم تسلسلي مربوط`);
  const eqCams = plAllSerials().length;
  if(cams && eqCams && eqCams !== cams) out.push(`عدد الكاميرات في المخطط (${cams}) يختلف عن عدد المعدات (${eqCams})`);
  if(!(DB.proforma.items || []).length) out.push('الفاتورة بلا بنود');
  const st = leaseStatus(c);
  if(st && (st.cls === 'bad' || st.cls === 'warn')) out.push(st.msg);
  return out;
}
function renderPrecheck(){
  const box = document.getElementById('precheck');
  if(!box) return;
  if(!DB.active){ box.innerHTML = ''; return; }
  const list = precheckList();
  box.innerHTML = list.length
    ? `<div class="alertbox"><b>قبل الطباعة: ${list.length} ملاحظة</b><ul>${list.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`
    : `<div class="alertbox ok"><b>الملف جاهز للطباعة</b> — لا توجد ملاحظات.</div>`;
}

/* ترقيم الفواتير تلقائيًا: رقم فريد لكل فاتورة تحتوي على بنود */
function ensureInvoiceNo(){
  if(!DB.proforma || DB.proforma.number || !(DB.proforma.items || []).length) return;
  DB.org = DB.org || {};
  DB.org.invoiceSeq = (Number(DB.org.invoiceSeq) || 0) + 1;
  const y = new Date().toISOString().slice(0, 4);
  DB.proforma.number = `FP-${y}-${String(DB.org.invoiceSeq).padStart(4, '0')}`;
}

/* ---------- النسخ الاحتياطي والتخزين الدائم ---------- */
const BACKUP_DAYS = 7;
function markBackup(){ localStorage.setItem('pcopy-last-backup', String(Date.now())); renderBackupStatus(); }
function renderBackupStatus(){
  const box = document.getElementById('backup-status');
  if(!box) return;
  const last = +(localStorage.getItem('pcopy-last-backup') || 0);
  const days = last ? Math.floor((Date.now() - last) / 86400000) : null;
  if(days === null) box.innerHTML = '<div class="alertbox warn"><b>لم تأخذ نسخة احتياطية بعد.</b> خذ نسخة الآن من زر "تصدير نسخة احتياطية".</div>';
  else if(days >= BACKUP_DAYS) box.innerHTML = `<div class="alertbox warn"><b>آخر نسخة احتياطية منذ ${days} يومًا.</b> ننصح بأخذ نسخة جديدة.</div>`;
  else box.innerHTML = `<div class="alertbox ok">آخر نسخة احتياطية منذ ${days} يومًا.</div>`;
}
async function ensurePersistent(){
  if(!(navigator.storage && navigator.storage.persist)) return;
  try{
    const ok = await navigator.storage.persist();
    const el = document.getElementById('persist-status');
    if(el) el.textContent = ok ? 'التخزين محمي: المتصفح لن يمسح بيانات البرنامج تلقائيًا.' : 'التخزين غير مؤكد: خذ نسخة احتياطية بين الحين والآخر.';
  }catch{}
}


/* تغيير سعر في قائمة الأسعار يمس الفاتورة الحالية فقط (الزبون الذي أمامك واللاحقون)، ولا يمس الفواتير المنجزة للزبائن السابقين لأنها محفوظة في سجلاتهم */
document.addEventListener('change', e => {
  const m = ((e.target && e.target.dataset && e.target.dataset.bind) || '').match(/^catalog\.(\d+)\.(ar|fr|price|rank)$/);
  if(!m) return;
  if(m[2] === 'rank'){ // تغيير الترتيب يعيد ترتيب القائمة
    normalizeCatalog(); DB.catalog.forEach((x, i) => x.rank = i + 1); save(); renderCatalog(); renderCatalogSelect(); return;
  }
  if(!DB.proforma) return;
  const item = DB.catalog[+m[1]];
  if(!item || !item.id) return;
  let changed = false;
  (DB.proforma.items || []).forEach(it => {
    if(it.cat === item.id){
      // لا نمسح وصف البند إن كان الصنف في القائمة بلا اسم (مثلًا سطر فارغ أُضيف بالخطأ)
      const nm = item.fr || item.ar;
      if(nm) it.des = nm;
      it.pu = Number(item.price) || 0;
      changed = true;
    }
  });
  if(changed){ save(); renderProforma(); bindAll(); flash('تم تحديث سعر الصنف في الفاتورة الحالية'); }
  save(); renderCatalogSelect();
});

/* زر تاريخ اليوم: يعيّن التاريخ للقسمين، ويُطبَّق تلقائيًا على كل وثائق القسم */
document.getElementById('date-today').addEventListener('click', () => {
  auditSet('client.date_acq', todayISO());
  auditSet('client.date_use', todayISO());
  save(); bindAll(); flash('تم تعيين تاريخ اليوم لوثائق الاقتناء والاستغلال');
});

/* ---------- الفواتير المحفوظة لكل زبون ----------
   قسمان مترابطان، كل وثيقة تُعدَّل على حدة:
   - الشكلية والتقديرية (kind: proforma | devis): status = pending (معلقة) أو converted (حُوّلت)
   - النهائية (kind: final): status = final، ولها sourceId وsourceNumber للوثيقة الأصل
   التحويل ينشئ فاتورة نهائية جديدة برقم FN، ويبقى الأصل محفوظًا مع رابط إليها.
   الأرقام: DV- للتقديرية، FP- للشكلية، FN- للنهائية، ولكل نوع عدّاد مستقل */
const PF_DOC_PREFIX = { devis: 'DV', proforma: 'FP', final: 'FN' };
const PF_DOC_SEQ = { devis: 'devisSeq', proforma: 'invoiceSeq', final: 'finalSeq' };
function nextDocNumber(kind){
  DB.org = DB.org || {};
  const seq = PF_DOC_SEQ[kind];
  DB.org[seq] = (Number(DB.org[seq]) || 0) + 1;
  return `${PF_DOC_PREFIX[kind]}-${new Date().getFullYear()}-${String(DB.org[seq]).padStart(4, '0')}`;
}
function draftHasItems(){
  return (DB.proforma.items || []).some(it => String(it.des || '').trim() || Number(it.qty) || Number(it.pu));
}
function docTotal(inv){ return proformaTotals(inv).ttc; }

/* حفظ المسودة: وثيقة جديدة، أو تحديث وثيقة مفتوحة للتعديل (شكلية أو تقديرية أو نهائية) مع الاحتفاظ برقمها وحالتها */
function saveDraftDocument(){
  if(!DB.active) return flash('افتح ملف زبون أولًا');
  const d = DB.proforma;
  if(!draftHasItems()) return flash('أضف بندًا واحدًا على الأقل قبل الحفظ');
  const kind = d.docId ? (d.kind === 'final' ? 'final' : d.kind === 'devis' ? 'devis' : 'proforma') : (d.kind === 'devis' ? 'devis' : 'proforma');
  const body = {
    kind, lang: d.lang === 'ar' ? 'ar' : 'fr', date: d.date || todayISO(),
    objet: d.objet || '', objet_ar: d.objet_ar || '', tva: Number(d.tva) || 0, remise: Number(d.remise) || 0,
    items: clone(d.items || []), updatedAt: new Date().toISOString()
  };
  let label = '';
  auditMutate('invoices', () => {
    DB.invoices = DB.invoices || [];
    const cur = d.docId ? DB.invoices.find(x => x.id === d.docId) : null;
    if(cur){
      Object.assign(cur, body);
      label = `حُدّثت الوثيقة ${cur.number}`;
    } else {
      const num = nextDocNumber(kind);
      DB.invoices.push(Object.assign(body, { id: uid(), number: num, status: kind === 'final' ? 'final' : 'pending', createdAt: body.updatedAt }));
      label = `حُفظت الوثيقة ${num}`;
    }
  });
  if(d.docId){
    // الوثيقة المحدَّثة تبقى مفتوحة للتعديل كما هي
    DB.proforma = Object.assign({}, d, body, { docId: d.docId });
  } else {
    DB.proforma = Object.assign({}, d, { docId: null, items: [], date: '', remise: 0 });
  }
  save(); renderProforma(); bindAll();
  flash(label);
}
/* فتح أي وثيقة محفوظة للتعديل، كل وثيقة على حدة */
function openSavedDocument(id){
  const inv = (DB.invoices || []).find(x => x.id === id);
  if(!inv) return;
  DB.proforma = Object.assign({ objet: '', objet_ar: '', tva: 0, remise: 0, lang: 'fr' }, clone(inv), { docId: inv.id });
  save(); renderProforma(); bindAll();
  flash(`فُتحت ${inv.number} للتعديل. بعد التعديل اضغط "حفظ الوثيقة"`);
}
/* تحويل وثيقة معلقة (شكلية أو تقديرية) إلى فاتورة نهائية جديدة مرتبطة بها */
function convertToFinal(id){
  const src = (DB.invoices || []).find(x => x.id === id);
  if(!src || src.status !== 'pending') return;
  const from = src.kind === 'devis' ? 'عرض الأسعار التقديري' : 'الفاتورة الشكلية';
  if(!confirm(`تحويل ${from} ${src.number} إلى فاتورة نهائية؟ ستُضاف فاتورة نهائية جديدة برقم FN، وتبقى ${src.number} محفوظة في قسمها.`)) return;
  let fin = null;
  auditMutate('invoices', () => {
    fin = Object.assign(clone({ lang: src.lang, date: todayISO(), objet: src.objet, objet_ar: src.objet_ar, tva: src.tva, remise: src.remise, items: src.items }), {
      id: uid(), kind: 'final', status: 'final', number: nextDocNumber('final'),
      sourceId: src.id, sourceNumber: src.number, createdAt: new Date().toISOString()
    });
    DB.invoices.push(fin);
    src.status = 'converted'; src.finalId = fin.id; src.finalNumber = fin.number;
  });
  if(DB.proforma.docId === id) DB.proforma = Object.assign({}, DB.proforma, { docId: null });
  save(); renderProforma(); bindAll();
  flash(`أُنشئت الفاتورة النهائية ${fin.number}`);
}
/* حذف وثيقة: تنتقل إلى المحذوفات ويمكن استعادتها */
function deleteDocument(id){
  const inv = (DB.invoices || []).find(x => x.id === id);
  if(!inv) return;
  if(!confirm(`نقل الوثيقة ${inv.number} إلى المحذوفات؟`)) return;
  auditMutate('invoices', () => { DB.invoices = DB.invoices.filter(x => x.id !== id); });
  DB.invTrash = DB.invTrash || [];
  DB.invTrash.push(Object.assign(clone(inv), { clientId: DB.active, clientName: clientLabel(DB.records[DB.active] || {}), deletedAt: new Date().toISOString() }));
  if(DB.proforma.docId === id) DB.proforma = Object.assign({}, DB.proforma, { docId: null });
  save(); renderProforma(); bindAll(); renderTrash();
  flash('نُقلت الوثيقة إلى المحذوفات');
}
/* استعادة وثيقة محذوفة إلى الزبون الذي كانت عنده */
function restoreDocument(id){
  const i = (DB.invTrash || []).findIndex(x => x.id === id);
  if(i < 0) return;
  const item = DB.invTrash[i];
  const { clientId, clientName, deletedAt, ...doc } = item;
  let target = null;
  if(clientId && clientId === DB.active) target = DB.invoices = DB.invoices || [];
  else if(clientId && DB.records[clientId]) target = DB.records[clientId].invoices = DB.records[clientId].invoices || [];
  if(!target) return flash('الزبون صار غير موجود، لا يمكن الاستعادة');
  auditMutate('invoices', () => { target.push(doc); });
  DB.invTrash.splice(i, 1);
  save(); renderProforma(); bindAll(); renderTrash();
  flash('تمت استعادة الوثيقة');
}
function previewSavedDocument(id, lang){
  const inv = (DB.invoices || []).find(x => x.id === id);
  if(!inv) return;
  PF_VIEW = { inv, lang: lang === 'ar' ? 'ar' : 'fr' };
  showPreview(['proforma']);
  // زر التحويل فوق المعاينة، للوثيقة المعلقة فقط
  if(inv.status === 'pending'){
    const pr = document.getElementById('print');
    if(pr) pr.insertAdjacentHTML('afterbegin', `<div class="bar" style="padding:10px;background:#fff8e6;border:1px solid #e8a33d;margin-bottom:10px"><button data-act="convert" data-id="${inv.id}">تحويل إلى فاتورة نهائية</button> <span class="note">${esc(inv.number)} ← فاتورة نهائية جديدة برقم FN، والأصل يبقى محفوظًا</span></div>`);
  }
}
function invActions(inv){
  const prev = `<button class="sec sm" data-act="prev-fr" data-id="${inv.id}">معاينة فرنسية</button> <button class="sec sm" data-act="prev-ar" data-id="${inv.id}">معاينة عربية</button>`;
  const open = `<button class="sec sm" data-act="open" data-id="${inv.id}">فتح للتعديل</button>`;
  const conv = inv.status === 'pending' ? ` <button class="sm" data-act="convert" data-id="${inv.id}">تحويل إلى فاتورة نهائية</button>` : '';
  const del = ` <button class="warn sm" data-act="del" data-id="${inv.id}">حذف</button>`;
  return prev + ' ' + open + conv + del;
}
function renderSavedInvoices(){
  const box = document.getElementById('pf-saved');
  const fin = document.getElementById('pf-final');
  const openBtn = document.getElementById('pf-convert-open');
  const all = DB.invoices || [];
  if(openBtn) openBtn.hidden = !(DB.proforma && DB.proforma.docId && all.some(x => x.id === DB.proforma.docId && x.status === 'pending'));
  const byDate = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt));
  if(box){
    const src = all.filter(x => x.kind !== 'final').sort(byDate);
    box.innerHTML = !src.length ? '<p class="note">لا توجد فواتير شكلية أو تقديرية محفوظة لهذا الزبون بعد.</p>' :
      `<div style="overflow-x:auto"><table class="eq"><thead><tr><th>النوع</th><th>الرقم</th><th>التاريخ</th><th>الحالة</th><th>المبلغ TTC (DA)</th><th>إجراءات</th></tr></thead><tbody>` +
      src.map(inv => {
        const t = PF_KINDS[inv.kind] || PF_KINDS.proforma;
        const st = inv.status === 'converted' ? `حُوّلت إلى فاتورة نهائية: <b>${esc(inv.finalNumber || '')}</b>` : (inv.kind === 'devis' ? 'عرض تقديري معلّق' : 'فاتورة شكلية معلقة (بانتظار موافقة الزبون)');
        return `<tr><td>${esc(t.ar)}<br><span class="note">${esc(t.fr)}</span></td><td>${esc(inv.number || '')}</td><td>${fdate(inv.date)}</td><td>${st}</td><td>${money(docTotal(inv))}</td><td>${invActions(inv)}</td></tr>`;
      }).join('') + `</tbody></table></div>`;
  }
  if(fin){
    const finals = all.filter(x => x.kind === 'final').sort(byDate);
    fin.innerHTML = !finals.length ? '<p class="note">لا توجد فواتير نهائية بعد. تُنشأ بتحويل فاتورة شكلية أو عرض تقديري.</p>' :
      `<div style="overflow-x:auto"><table class="eq"><thead><tr><th>الرقم</th><th>محوّلة من</th><th>التاريخ</th><th>المبلغ TTC (DA)</th><th>إجراءات</th></tr></thead><tbody>` +
      finals.map(inv => `<tr><td>${esc(inv.number || '')}</td><td>${esc(inv.sourceNumber || '—')}</td><td>${fdate(inv.date)}</td><td>${money(docTotal(inv))}</td><td>${invActions(inv)}</td></tr>`).join('') +
      `</tbody></table></div>`;
  }
}
document.addEventListener('click', e => {
  const btn = e.target.closest && e.target.closest('[data-act], #pf-save, #pf-convert-open');
  if(!btn) return;
  if(btn.id === 'pf-save') return saveDraftDocument();
  if(btn.id === 'pf-convert-open') return convertToFinal(DB.proforma.docId);
  const id = btn.dataset.id;
  switch(btn.dataset.act){
    case 'prev-fr': return previewSavedDocument(id, 'fr');
    case 'prev-ar': return previewSavedDocument(id, 'ar');
    case 'open': return openSavedDocument(id);
    case 'convert': return convertToFinal(id);
    case 'del': return deleteDocument(id);
  }
});

/* ---------- لوحة المتابعة: أرقام الزبائن والفواتير والإيرادات ---------- */
function allInvoicesWithClient(){
  return Object.entries(DB.records || {}).flatMap(([id, r]) => {
    const list = id === DB.active ? (DB.invoices || []) : ((r && r.invoices) || []);
    return list.map(inv => ({ inv, clientId: id, client: clientLabel(id === DB.active ? { client: DB.client } : r) }));
  });
}
function countUp(el, to, fmt){
  const start = performance.now(), dur = 900, from = 0;
  const step = now => {
    const t = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - t, 3);
    el.textContent = fmt(from + (to - from) * e);
    if(t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function renderDashboard(){
  const rows = allInvoicesWithClient();
  const finals = rows.filter(x => x.inv.kind === 'final');
  const sources = rows.filter(x => x.inv.kind !== 'final');
  const converted = sources.filter(x => x.inv.status === 'converted').length;
  const pending = sources.filter(x => x.inv.status === 'pending').length;
  const revenue = finals.reduce((s, x) => s + docTotal(x.inv), 0);
  const now = new Date(), ym = now.toISOString().slice(0, 7);
  const monthRev = finals.filter(x => String(x.inv.date || '').slice(0, 7) === ym).reduce((s, x) => s + docTotal(x.inv), 0);
  const clients = Object.keys(DB.records || {}).length;
  const rate = sources.length ? Math.round(converted / sources.length * 100) : 0;
  const k = [
    ['👥', 'عدد الزبائن', clients, 'ملف زبون محفوظ', 0],
    ['⏳', 'وثائق معلّقة', pending, 'شكلية أو تقديرية بانتظار القرار', 0],
    ['🧾', 'فواتير نهائية', finals.length, 'مع الإيرادات الكاملة', 0],
    ['💰', 'إيرادات الفواتير النهائية', revenue, 'دينار جزائري مع الضريبة', 1],
    ['📅', 'إيرادات هذا الشهر', monthRev, 'دينار جزائري مع الضريبة', 1]
  ];
  const kp = document.getElementById('kpis');
  kp.innerHTML = k.map(([ic, lb, v, sub, money_]) => `<div class="kpi"><div class="glow"></div><div class="ico">${ic}</div>
      <div class="v" data-count="${v}" data-money="${money_}">0</div><div class="l">${lb}</div><div class="sub">${sub}</div></div>`).join('');
  kp.querySelectorAll('[data-count]').forEach(el => {
    const to = Number(el.dataset.count), isMoney = el.dataset.money === '1';
    countUp(el, to, n => isMoney ? money(n) : String(Math.round(n)));
  });
  // رسم الإيرادات لآخر 6 أشهر
  const months = [];
  for(let i = 5; i >= 0; i--){ const d = new Date(now.getFullYear(), now.getMonth() - i, 1); months.push({ key: d.toISOString().slice(0, 7), label: d.toLocaleDateString('ar-DZ', { month: 'short' }), total: 0 }); }
  finals.forEach(x => { const m = months.find(mm => mm.key === String(x.inv.date || '').slice(0, 7)); if(m) m.total += docTotal(x.inv); });
  const max = Math.max(1, ...months.map(m => m.total));
  const chart = document.getElementById('rev-chart');
  chart.innerHTML = months.map(m => `<div class="col" title="${esc(m.label)}: ${money(m.total)} DA">
      <div class="amt">${m.total ? money(m.total) : ''}</div>
      <div class="bar" data-h="${Math.max(3, Math.round(m.total / max * 100))}"></div>
      <div class="lbl">${esc(m.label)}</div></div>`).join('');
  requestAnimationFrame(() => chart.querySelectorAll('.bar').forEach(b => b.style.height = b.dataset.h + '%'));
  // حلقة نسبة التحويل
  const ring = document.getElementById('conv-ring');
  ring.style.setProperty('--p', rate);
  document.getElementById('conv-pct').textContent = rate + '%';
  document.getElementById('conv-note').textContent = sources.length
    ? `${converted} من ${sources.length} وثيقة شكلية أو تقديرية تحوّلت إلى فاتورة نهائية`
    : 'لا توجد وثائق بعد';
  // آخر الوثائق
  const recent = rows.slice().sort((a, b) => String(b.inv.createdAt).localeCompare(String(a.inv.createdAt))).slice(0, 8);
  document.getElementById('feed').innerHTML = recent.length ? recent.map(x => `<div class="it">
      <div><b>${esc(x.inv.number || '')}</b> <span class="note">${esc(x.client)}</span></div>
      <div style="display:flex;gap:8px;align-items:center"><span>${money(docTotal(x.inv))}</span>
      <span class="pill ${x.inv.status === 'final' ? 'fin' : ''}">${x.inv.status === 'final' ? 'نهائية' : x.inv.status === 'converted' ? 'محوّلة' : 'معلّقة'}</span></div></div>`).join('')
    : '<p class="note">لا توجد وثائق محفوظة بعد. ابدأ بإنشاء زبون ثم فاتورة من صفحة الفواتير.</p>';
}
