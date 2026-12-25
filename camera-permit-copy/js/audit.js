/* ============================================================
   سجل التغييرات: كل تعديل يُسجَّل مع القيمة القديمة والجديدة،
   ويمكن التراجع عنه، وعند مغادرة الزبون يُطلب تأكيد التغييرات أو إلغاؤها.
   حذف الزبائن والوثائق لا يكون نهائيًا: تبقى في سلة المحذوفات ويمكن استعادتها.
   ============================================================ */
const AUDIT_MERGE_MS = 3000; // تعديلات الحقل نفسه خلال 3 ثوانٍ تُدمج في سطر واحد
const LOG_KEY = 'pcopy-log-v1'; // السجل محفوظ في مفتاح منفصل عن بيانات الزبائن
const LOG_MAX = 20000;           // أقصى عدد من تغييرات السجل
const AUD = { plan: null };

function clone(v){ return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
function auditAdd(e){
  if(!DB.log) DB.log = [];
  DB.log.push(Object.assign({ id: uid(), t: new Date().toISOString(), clientId: DB.active, status: 'pending' }, e));
  if(DB.log.length > LOG_MAX) DB.log.splice(0, DB.log.length - LOG_MAX);
  saveLog();
}
/* حفظ السجل في ملفه المنفصل */
function saveLog(){ try{ localStorage.setItem(LOG_KEY, JSON.stringify(DB.log || [])); }catch(err){ flash('تعذر حفظ السجل: المساحة ممتلئة، صدّر السجل'); } }
function loadLog(){
  try{ const l = JSON.parse(localStorage.getItem(LOG_KEY) || 'null'); return Array.isArray(l) ? l : null; }
  catch{ return null; }
}
/* تصدير السجل وحده كملف منفصل، واستيراده ودمجه بالمعرّف */
function logExportBlob(){
  return new Blob([JSON.stringify({ kind: 'pcopy-log', exported: new Date().toISOString(), log: DB.log || [] }, null, 1)], { type: 'application/json' });
}
function logMerge(list){
  const have = new Set((DB.log || []).map(e => e.id));
  let added = 0;
  for(const e of list){ if(e && e.id && !have.has(e.id)){ DB.log.push(e); have.add(e.id); added++; } }
  DB.log.sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0));
  if(DB.log.length > LOG_MAX) DB.log.splice(0, DB.log.length - LOG_MAX);
  saveLog();
  return added;
}
/* تعديل حقل واحد (من الإدخال) */
function auditSet(path, value){
  const old = clone(getPath(path));
  setPath(path, value);
  const nw = clone(getPath(path));
  if(JSON.stringify(old) === JSON.stringify(nw)) return;
  const last = (DB.log || [])[(DB.log || []).length - 1];
  if(last && last.type === 'set' && last.path === path && last.clientId === DB.active && last.status === 'pending'
     && Date.now() - new Date(last.t).getTime() < AUDIT_MERGE_MS){
    last.new = nw; last.t = new Date().toISOString(); saveLog(); return;
  }
  auditAdd({ type: 'set', path, old, new: nw });
}
/* تعديل قائمة أو كائن كامل (إضافة وحذف) */
function auditMutate(path, fn){
  const old = clone(getPath(path));
  fn();
  const nw = clone(getPath(path));
  if(JSON.stringify(old) !== JSON.stringify(nw)) auditAdd({ type: 'mutate', path, old, new: nw });
}
function auditLabel(path){
  const all = [...ORG_FIELDS, ...Object.values(CLIENT_GROUPS).flat(), ...PF_FIELDS];
  const f = all.find(x => x.p === path);
  if(f) return f.l;
  let m = path.match(/^proforma\.items\.(\d+)\.(\w+)$/);
  if(m) return `بند ${+m[1] + 1} في الفاتورة: ${({ des: 'الوصف', qty: 'الكمية', pu: 'السعر' })[m[2]] || m[2]}`;
  m = path.match(/^equip\.(\d+)\.(\w+)$/);
  if(m){ const e = EQ_FIELDS.find(([k]) => k === m[2]); return `تجهيز ${+m[1] + 1}: ${e ? e[1] : m[2]}`; }
  m = path.match(/^catalog\.(\d+)\.(\w+)$/);
  if(m) return `صنف ${+m[1] + 1}: ${({ name: 'الاسم', model: 'الموديل', price: 'السعر' })[m[2]] || m[2]}`;
  m = path.match(/^plans\.(\d+)\.(\w+)$/);
  if(m) return `المخطط (${m[2] === 'items' ? 'الرموز' : 'اسم الطابق'})`;
  return ({ equip: 'قائمة المعدات', 'proforma.items': 'بنود الفاتورة', catalog: 'قائمة الأسعار', invoices: 'الوثائق المحفوظة (عروض أسعار تقديرية وفواتير)' })[path] || path;
}
function auditShort(v){
  if(v === undefined || v === null || v === '') return '(فارغ)';
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  return s.length > 60 ? s.slice(0, 60) + '…' : s;
}
function auditDescribe(e){
  if(e.type === 'set' || e.type === 'mutate') return `${auditLabel(e.path)}: ${auditShort(e.old)} ← ${auditShort(e.new)}`;
  if(e.type === 'plans') return 'إضافة أو حذف طابق في المخطط';
  if(e.type === 'doc'){
    const kind = Object.fromEntries(DOC_KINDS)[e.kind] || 'وثيقة';
    return `${e.action === 'add' ? 'حفظ' : e.action === 'delete' ? 'حذف' : 'استعادة'} وثيقة: ${kind}`;
  }
  if(e.type === 'client') return e.action === 'delete' ? 'حذف سجل الزبون (منقول إلى المحذوفات)' : 'استعادة سجل الزبون';
  return e.type;
}

/* تغييرات المخطط: مقارنة الطوابق بآخر لقطة */
function plansLite(){ return DB.plans.map(f => ({ id: f.id, name: f.name, items: f.items })); }
function auditPlans(){
  const cur = plansLite();
  const prev = AUD.plan;
  AUD.plan = clone(cur);
  if(!prev) return;
  if(prev.length !== cur.length){ auditAdd({ type: 'plans', old: prev, new: clone(cur) }); return; }
  cur.forEach((f, i) => {
    if(JSON.stringify(prev[i].items) !== JSON.stringify(f.items))
      auditAdd({ type: 'mutate', path: `plans.${i}.items`, old: prev[i].items, new: clone(f.items) });
    if(prev[i].name !== f.name)
      auditAdd({ type: 'set', path: `plans.${i}.name`, old: prev[i].name, new: f.name });
  });
}
function planRestore(list){
  DB.plans = list.map(f => {
    const cur = DB.plans.find(x => x.id === f.id);
    return { id: f.id, name: f.name, bg: cur ? cur.bg : null, items: clone(f.items) };
  });
  if(!DB.plans.length) DB.plans = [{ id: uid(), name: 'الطابق الأرضي', bg: null, items: [] }];
  PL.floor = 0; PL.sel = null;
}

/* ---------- الوثائق: حذف قابل للاستعادة ---------- */
async function idbGet(id){ return tx('readonly', s => s.get(id)); }
async function docSetDeleted(id, deleted){
  const d = await idbGet(id);
  if(!d) return null;
  if(deleted) d.deletedAt = new Date().toISOString(); else delete d.deletedAt;
  await idbPut(d);
  return d;
}
async function docDelete(id){
  const d = await docSetDeleted(id, true);
  if(!d) return;
  auditAdd({ type: 'doc', action: 'delete', docId: id, kind: d.kind, clientId: d.clientId });
  await refreshArchive(); renderTrash();
  flash('نُقلت الوثيقة إلى المحذوفات ويمكن استعادتها');
}
async function docRestore(id){
  const d = await docSetDeleted(id, false);
  if(!d) return;
  auditAdd({ type: 'doc', action: 'restore', docId: id, kind: d.kind, clientId: d.clientId });
  await refreshArchive(); renderTrash();
  flash('تمت استعادة الوثيقة');
}

/* ---------- الزبائن: حذف قابل للاستعادة ---------- */
function clientDelete(id){
  if(!DB.records[id]) return;
  DB.trash = DB.trash || {};
  DB.trash[id] = Object.assign({}, DB.records[id], { deletedAt: new Date().toISOString() });
  delete DB.records[id];
  auditAdd({ type: 'client', action: 'delete', clientId: id });
}
function clientRestore(id){
  if(!DB.trash || !DB.trash[id]) return;
  const r = Object.assign({}, DB.trash[id]); delete r.deletedAt;
  DB.records[id] = r; delete DB.trash[id];
  auditAdd({ type: 'client', action: 'restore', clientId: id });
}

/* ---------- التراجع ---------- */
async function auditUndo(id){
  const e = (DB.log || []).find(x => x.id === id);
  if(!e || e.status === 'undone') return false;
  const isClient = e.type === 'client';
  if(!isClient && e.clientId !== DB.active) return false; // التراجع عن تغييرات الزبون المفتوح فقط
  if(e.type === 'set' || e.type === 'mutate') setPath(e.path, clone(e.old));
  else if(e.type === 'plans') planRestore(e.old);
  else if(e.type === 'doc'){
    const deleted = e.action === 'add' || e.action === 'restore';
    await docSetDeleted(e.docId, deleted);
  } else if(e.type === 'client'){
    if(e.action === 'delete') clientRestore(e.clientId); else clientDelete(e.clientId);
  }
  e.status = 'undone'; e.undoneAt = new Date().toISOString();
  saveLog();
  return true;
}
function auditPending(cid){ return (DB.log || []).filter(e => e.clientId === cid && e.status === 'pending').length; }
/* عند مغادرة الزبون: تأكيد التغييرات المعلّقة أو إلغاؤها */
async function auditGuard(cid){
  const n = auditPending(cid);
  if(!n) return;
  const name = DB.records[cid] ? clientLabel(DB.records[cid]) : '';
  const ok = confirm(`لديك ${n} تغييرًا غير مؤكد للزبون "${name}".\n\nموافق = تأكيد التغييرات.\nإلغاء = التراجع عنها.`);
  if(ok){
    DB.log.forEach(e => { if(e.clientId === cid && e.status === 'pending') e.status = 'confirmed'; });
  } else {
    const list = DB.log.filter(e => e.clientId === cid && e.status === 'pending').reverse();
    for(const e of list) await auditUndo(e.id);
  }
  saveLog(); save();
}
async function auditConfirmAll(){
  DB.log.forEach(e => { if(e.clientId === DB.active && e.status === 'pending') e.status = 'confirmed'; });
  saveLog(); save(); renderLog(); flash('تم تأكيد كل التغييرات المعلّقة');
}
async function auditCancelAll(){
  if(!confirm('التراجع عن كل التغييرات المعلّقة للزبون الحالي؟')) return;
  const list = DB.log.filter(e => e.clientId === DB.active && e.status === 'pending').reverse();
  for(const e of list) await auditUndo(e.id);
  saveLog(); save(); await refreshAll(); renderLog();
  flash('تم التراجع عن التغييرات المعلّقة');
}
async function refreshAll(){
  renderStatic(); bindAll(); renderEquip();
  if(window.applyDocFont) applyDocFont(DB.org && DB.org.docFont);
  plRenderFloorSelect(); plRedraw(); plRenderProps();
  renderCatalog(); renderRegistry(); renderActiveBar(); renderChecks();
  await refreshArchive(); renderLocation();
}

/* ---------- صفحة السجل ---------- */
function renderLog(){
  const scope = document.getElementById('log-scope').value;
  // الأحدث في الأعلى، وحذف الزبائن يظهر دائمًا حتى يمكن التراجع عنه
  const list = (DB.log || []).filter(e => scope === 'all' || e.clientId === DB.active || e.type === 'client').slice().reverse().slice(0, 500);
  const st = { pending: 'معلّق', confirmed: 'مؤكد', undone: 'ملغى' };
  const day = s => new Date(s).toLocaleString('ar-DZ', { dateStyle: 'short', timeStyle: 'short' });
  document.getElementById('log-table').innerHTML =
    `<thead><tr><th>الوقت</th><th>الزبون</th><th>التغيير</th><th>الحالة</th><th></th></tr></thead><tbody>` +
    list.map(e => {
      const r = DB.records[e.clientId] || (DB.trash || {})[e.clientId];
      const can = e.status !== 'undone' && (e.type === 'client' || e.clientId === DB.active);
      return `<tr class="${e.status}"><td>${day(e.t)}</td><td>${esc(r ? clientLabel(r) : '—')}</td>
        <td>${esc(auditDescribe(e))}</td><td>${st[e.status]}</td>
        <td>${can ? `<button class="sec sm" data-undo="${e.id}">تراجع</button>` : ''}</td></tr>`;
    }).join('') + `</tbody>` + (list.length ? '' : '<tr><td colspan="5" class="note">لا توجد تغييرات</td></tr>');
  document.querySelectorAll('[data-undo]').forEach(b => b.addEventListener('click', async () => {
    await auditUndo(b.dataset.undo); save(); await refreshAll(); renderLog();
    flash('تم التراجع عن التغيير');
  }));
  renderTrash();
}
function renderTrash(){
  const box = document.getElementById('trash-box');
  if(!box) return;
  const clients = Object.entries(DB.trash || {});
  const day = s => new Date(s).toLocaleString('ar-DZ', { dateStyle: 'short', timeStyle: 'short' });
  const invDel = DB.invTrash || [];
  box.innerHTML = clients.map(([id, r]) => `<div class="chk">سجل زبون: ${esc(clientLabel(r))} — حُذف ${day(r.deletedAt)}
      <button class="sec sm" data-restore-client="${id}">استعادة</button></div>`).join('') +
    invDel.map(d => `<div class="chk">وثيقة: ${esc(d.number || '')} (${esc((PF_KINDS[d.kind] || PF_KINDS.proforma).ar)}) — ${esc(d.clientName || '')} — حُذفت ${day(d.deletedAt)}
      <button class="sec sm" data-restore-inv="${esc(d.id)}">استعادة</button></div>`).join('');
  idbAll().then(docs => {
    const del = docs.filter(d => d.deletedAt && d.clientId === DB.active);
    box.innerHTML += del.map(d => `<div class="chk">وثيقة: ${esc(Object.fromEntries(DOC_KINDS)[d.kind] || d.kind)} — حُذفت ${day(d.deletedAt)}
      <button class="sec sm" data-restore-doc="${d.id}">استعادة</button></div>`).join('') || (clients.length ? '' : '<span class="note">سلة المحذوفات فارغة</span>');
    box.querySelectorAll('[data-restore-doc]').forEach(b => b.addEventListener('click', () => docRestore(b.dataset.restoreDoc)));
    box.querySelectorAll('[data-restore-inv]').forEach(b => b.addEventListener('click', () => restoreDocument(b.dataset.restoreInv)));
    box.querySelectorAll('[data-restore-client]').forEach(b => b.addEventListener('click', async () => {
      clientRestore(b.dataset.restoreClient); save(); renderRegistry(); renderLog();
      flash('تمت استعادة سجل الزبون');
    }));
  });
}
