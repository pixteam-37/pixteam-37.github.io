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
    proforma: { date: now.slice(0, 10), buyer: '', objet: 'Vente et Installation le système de caméras de surveillance', tva: 0, items: [] },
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
  if(!DB.active || !DB.records[DB.active]){
    const id = uid(), now = new Date().toISOString();
    DB.records[id] = { client: DB.client, equip: DB.equip, plans: DB.plans, proforma: DB.proforma, created: now, updated: now };
    DB.active = id;
  }
}
/* كل وثيقة تُربط بزبونها، والوثائق القديمة تُربط بالزبون الحالي */
async function migrateDocs(){
  const docs = await idbAll();
  for(const d of docs) if(!d.clientId){ d.clientId = DB.active; await idbPut(d); }
}
function renderActiveBar(){
  const r = DB.records[DB.active];
  document.getElementById('active-bar').innerHTML =
    `الزبون الحالي: <b>${esc(r ? clientLabel(r) : '—')}</b> <button class="sec sm" onclick="show('registry')">سجل الزبائن</button>`;
}
async function openClient(id){
  if(!DB.records[id]) return;
  if(DB.active && DB.records[DB.active] && DB.active !== id) await auditGuard(DB.active);
  save();
  const r = DB.records[id];
  DB.active = id;
  DB.client = r.client; DB.equip = r.equip; DB.plans = r.plans; DB.proforma = r.proforma;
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
  const rows = Object.entries(DB.records)
    .map(([id, r]) => ({ id, r, label: clientLabel(r) }))
    .filter(x => {
      if(!q) return true;
      const c = x.r.client || {};
      return [x.label, c.nid, c.site_name, c.site_address, c.lease_address, c.rc_number].some(v => String(v || '').toLowerCase().includes(q));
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
function renderCatalog(){
  const rows = DB.catalog.map((c, i) => `<tr>
    <td><input data-bind="catalog.${i}.name" placeholder="اسم الصنف"></td>
    <td><input data-bind="catalog.${i}.model" placeholder="الموديل"></td>
    <td><input type="number" min="0" step="0.01" data-bind="catalog.${i}.price" style="width:140px"></td>
    <td><button class="warn sm" data-catdel="${i}">حذف</button></td></tr>`).join('');
  document.getElementById('cat-table').innerHTML =
    `<thead><tr><th>الصنف</th><th>الموديل</th><th>السعر (DA)</th><th></th></tr></thead><tbody>${rows}</tbody>`;
  document.querySelectorAll('[data-catdel]').forEach(b => b.addEventListener('click', () => {
    if(!confirm('حذف هذا الصنف من القائمة؟ الفواتير السابقة لن تتغير.')) return;
    auditMutate('catalog', ()=>DB.catalog.splice(+b.dataset.catdel, 1)); save(); renderCatalog(); renderCatalogSelect();
  }));
  bindAll();
}
function renderCatalogSelect(){
  const sel = document.getElementById('pf-catalog');
  if(!sel) return;
  sel.innerHTML = DB.catalog.length
    ? DB.catalog.map((c, i) => `<option value="${i}">${esc(c.name || '(بدون اسم)')} ${esc(c.model || '')} — ${money(c.price)}</option>`).join('')
    : '<option value="">لا توجد أصناف، أضفها من صفحة الأسعار</option>';
}
function addFromCatalog(){
  const i = document.getElementById('pf-catalog').value;
  const c = DB.catalog[i];
  if(c === undefined) return flash('اختر صنفًا من القائمة');
  const qty = Math.max(1, +document.getElementById('pf-catalog-qty').value || 1);
  // نسخ السعر الحالي إلى الفاتورة: تغيير السعر لاحقًا لا يغيّر هذه الفاتورة
  auditMutate('proforma.items', ()=>DB.proforma.items.push({ des: [c.name, c.model].filter(Boolean).join(' '), qty, pu: Number(c.price) || 0 }));
  save(); renderProforma(); bindAll();
  flash('أُضيف الصنف إلى الفاتورة');
}

/* نسبة اكتمال ملف الزبون الحالي */
function clientProgress(){
  const cams = DB.plans.reduce((n, f) => n + f.items.filter(i => PL_CAM_TYPES.includes(i.t)).length, 0);
  const serialLinked = DB.plans.some(f => f.items.some(i => i.serial));
  const checks = [
    ['اسم الزبون', !!(DB.client.last_name || DB.client.first_name)],
    ['رقم الهاتف', !!DB.client.phone],
    ['نوع مكان التركيب', !!DB.client.site_type],
    ['وثيقة الملكية أو الإيجار', !!DB.client.lease_type && DB.client.lease_type !== 'لا توجد وثيقة بعد'],
    ['مخطط فيه عناصر', DB.plans.some(f => f.items.length > 0)],
    ['كاميرا واحدة على الأقل', cams > 0],
    ['أرقام تسلسلية مربوطة بالكاميرات', serialLinked],
    ['لقطة الموقع', !!(DB.client.map && DB.client.map.date)],
    ['بنود في الفاتورة', (DB.proforma.items || []).length > 0]
  ];
  const done = checks.filter(c => c[1]).length;
  return { pct: Math.round(done / checks.length * 100), missing: checks.filter(c => !c[1]).map(c => c[0]) };
}
function renderProgress(){
  const box = document.getElementById('cprog');
  if(!box) return;
  if(!DB.active || !DB.records[DB.active]){ box.innerHTML = ''; return; }
  const p = clientProgress();
  box.innerHTML = `اكتمال الملف: <span class="cprog-bar" title="${esc(p.missing.length ? 'ينقص: ' + p.missing.join('، ') : 'الملف مكتمل')}" onclick="alert(this.title)"><i style="width:${p.pct}%"></i></span><b>${p.pct}%</b>` +
    (p.missing.length ? ` <span class="note">ينقص ${p.missing.length} بند (مرّر المؤشر لرؤيتها)</span>` : ' <span class="note">الملف مكتمل</span>');
}
