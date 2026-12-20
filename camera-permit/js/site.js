/* ============================================================
   صورة موقع التركيب: صورة من الخريطة (Google Earth أو غيره) مع علامة الموقع وصندوق المعلومات.
   الصورة تُحفظ كوثيقة من نوع "site" في الأرشيف (فيُسجَّل حفظها وحذفها ويمكن التراجع عنها)،
   والعلامة وصندوق المعلومات في DB.client.map. المعلومات الأخرى تُؤخذ من بيانات موقع الزبون.
   ============================================================ */
const SITE_CORNERS = [['br','أسفل يمين'],['bl','أسفل يسار'],['tr','أعلى يمين'],['tl','أعلى يسار']];
const LOC = { doc: null, drag: null };

function siteMap(){ return (DB.client && DB.client.map) || {}; }
async function siteDocs(){
  return (await idbAll()).filter(d => d.clientId === DB.active && d.kind === 'site' && !d.deletedAt)
    .sort((a, b) => b.created.localeCompare(a.created));
}
/* صفوف صندوق المعلومات: الفارغة تُحذف */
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
/* يبني موقع الصورة: الصورة + العلامة + صندوق المعلومات (يُستعمل للشاشة وللطباعة) */
function siteStageHTML(src, forPrint){
  const m = siteMap();
  const mx = m.mx == null ? 0.5 : m.mx, my = m.my == null ? 0.5 : m.my;
  const corner = SITE_CORNERS.some(([k]) => k === m.corner) ? m.corner : 'br';
  const label = (DB.client && DB.client.site_name) || 'موقع التركيب';
  const rows = siteRows().map(([l, v]) => `<div><b>${esc(l)}:</b> ${esc(v)}</div>`).join('') || '<div class="note">لا توجد معلومات بعد</div>';
  const ids = forPrint ? '' : ' id="loc-wrap"';
  const pinId = forPrint ? '' : ' id="loc-pin"';
  return `<div class="locw"${ids}>
      <img src="${src}" alt="" draggable="false">
      <div class="pin"${pinId} style="left:${mx * 100}%;top:${my * 100}%" title="${esc(label)}"></div>
      <div class="sbox c-${corner}"><div class="sbox-t">${esc(label)}</div>${rows}</div>
    </div>`;
}
async function renderLocation(){
  const docs = await siteDocs();
  LOC.doc = docs[0] || null;
  const has = !!LOC.doc;
  document.getElementById('loc-empty').style.display = has ? 'none' : '';
  document.getElementById('loc-stage').style.display = has ? '' : 'none';
  document.getElementById('loc-del').style.display = has ? '' : 'none';
  if(has) document.getElementById('loc-stage').innerHTML = siteStageHTML(LOC.doc.dataUrl, false);
  const m = siteMap();
  document.querySelectorAll('[data-bind^="client.map."]').forEach(el => { el.value = getPath(el.dataset.bind) ?? ''; });
  document.getElementById('loc-corner').innerHTML = SITE_CORNERS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
  document.getElementById('loc-corner').value = SITE_CORNERS.some(([k]) => k === m.corner) ? m.corner : 'br';
}
/* السحب: تحريك العلامة ثم تسجيل موقعها عند الإفلات */
function locPoint(e){
  const r = document.getElementById('loc-wrap').getBoundingClientRect();
  const clamp = v => Math.min(1, Math.max(0, v));
  return { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) };
}
function initLocation(){
  const stage = document.getElementById('loc-stage');
  stage.addEventListener('pointerdown', e => {
    if(!document.getElementById('loc-wrap')) return;
    LOC.drag = true; stage.setPointerCapture(e.pointerId);
    moveLocPin(locPoint(e));
  });
  stage.addEventListener('pointermove', e => { if(LOC.drag) moveLocPin(locPoint(e)); });
  stage.addEventListener('pointerup', e => {
    if(!LOC.drag) return;
    LOC.drag = false;
    const p = locPoint(e);
    auditSet('client.map.mx', +p.x.toFixed(4)); auditSet('client.map.my', +p.y.toFixed(4));
    save(); flash('تم تحديد موقع العلامة');
  });
  document.getElementById('loc-file').addEventListener('change', async e => {
    const f = e.target.files[0]; if(!f) return;
    const dataUrl = await plLoadScaled(f, 2000);
    const id = uid();
    await idbPut({ id, clientId: DB.active, kind: 'site', name: f.name, created: new Date().toISOString(), dataUrl });
    auditAdd({ type: 'doc', action: 'add', docId: id, kind: 'site', clientId: DB.active });
    if(siteMap().mx == null) { auditSet('client.map.mx', 0.5); auditSet('client.map.my', 0.5); }
    save(); e.target.value = '';
    await refreshArchive(); renderLocation(); flash('تم رفع صورة الموقع');
  });
  document.getElementById('loc-del').addEventListener('click', async () => {
    if(!LOC.doc || !confirm('حذف صورة الموقع الحالية؟ تبقى قابلة للاستعادة من المحذوفات.')) return;
    await docDelete(LOC.doc.id); renderLocation();
  });
  renderLocation();
}
function moveLocPin(p){
  const pin = document.getElementById('loc-pin');
  if(pin){ pin.style.left = (p.x * 100) + '%'; pin.style.top = (p.y * 100) + '%'; }
}

/* الطباعة: صفحة موقع التركيب بعد المخططات، وتنبيه إن لم تُرفع الصورة بعد.
   الصورة تُقرأ من LOC.doc، وتُحدَّث قبل المعاينة في زر الاستمارات. */
function buildLocation(){
  const site = (DB.client && DB.client.site_name) || '…………';
  if(!LOC.doc) return `<div class="plp"><div class="plt">موقع التركيب — ${esc(site)}</div><p class="note">لم تُرفع صورة موقع التركيب بعد</p></div>`;
  return `<div class="plp locp"><div class="plt">موقع التركيب — ${esc(site)}</div>${siteStageHTML(LOC.doc.dataUrl, true)}</div>`;
}
FORMS.location = buildLocation;
