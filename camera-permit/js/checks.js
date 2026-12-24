/* ============================================================
   ربط الأرقام التسلسلية بالملصقات، والتنبيه إلى الخلل والاختلاف
   كل رقم تسلسلي له سجل ملصق (DB.labels) يحفظ نوعه وعلامته وموديله ومرجع صورة الملصق.
   الملاحظات الحمراء تظهر في الصفحات قبل الطباعة، ولا تُطبع.
   ============================================================ */

const REQ_FIELDS = [
  ['client.last_name','اللقب'], ['client.first_name','الاسم'], ['client.nid','رقم بطاقة التعريف'],
  ['client.birth_date','تاريخ الازدياد'], ['client.birth_wilaya','ولاية الازدياد'], ['client.nid_date','تاريخ صدور البطاقة'],
  ['client.address','العنوان الشخصي'], ['client.phone','الهاتف'], ['client.activity','النشاط'],
  ['client.site_type','نوع مكان التركيب'], ['client.site_wilaya','ولاية الموقع'], ['client.site_commune','بلدية الموقع'],
  ['client.site_address','عنوان مكان الاستغلال']
];

/* الأرقام التسلسلية في التجهيزات وسجلات الملصقات */
/* تطبيع الرقم التسلسلي: يزيل المسافات والرموز الخفية (اتجاه النص) وحروف الصيغة الكبيرة، حتى تتطابق الملصقات مع الجدول */
function nser(s){ return String(s || '').replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF\u00A0\s]/g, '').toUpperCase(); }
function serialRows(){
  const out = [];
  (DB.equip || []).forEach((e, i) => String(e.serials || '').split('\n').map(nser).filter(Boolean).forEach(s => out.push({ s, e, i })));
  return out;
}
function labelsObj(){ DB.labels = DB.labels || {}; return DB.labels; }
/* الملصقات بمفاتيح مطبّعة (تُدمج المكررة بعد التطبيع) */
function labelsNorm(){
  const L = labelsObj(), out = {};
  for(const k of Object.keys(L)){
    const key = nser(L[k].serial || k);
    out[key] = Object.assign({}, out[key] || {}, L[k], { serial: key });
  }
  return out;
}

function eqStats(){
  const rows = DB.equip || [], L = labelsNorm(), ser = serialRows();
  const cnt = {};
  ser.forEach(x => cnt[x.s] = (cnt[x.s] || 0) + 1);
  const labels = Object.values(L);
  return {
    devCam: rows.filter(e => !eqIsRec(e)).reduce((n, e) => n + eqQty(e), 0),
    devRec: rows.filter(e => eqIsRec(e)).reduce((n, e) => n + eqQty(e), 0),
    // كل ملصق محفوظ يُحسب، حتى لو حُذف تجهيزه من الجدول (يظهر تنبيه منفصل لذلك)
    labCam: labels.filter(l => l.kind !== 'rec').length,
    labRec: labels.filter(l => l.kind === 'rec').length,
    noLabel: ser.filter(x => !L[x.s]).map(x => x.s),
    orphan: Object.keys(L).filter(s => !cnt[s]),
    dup: Object.keys(cnt).filter(s => cnt[s] > 1),
    noSerial: rows.filter(e => !(e.serials || '').trim()).length
  };
}

/* ملاحظات تخص التجهيزات والملصقات */
function eqIssues(){
  const s = eqStats(), out = [];
  if(s.devCam !== s.labCam) out.push(`عدد الكاميرات في التجهيزات (${s.devCam}) لا يطابق عدد ملصقات الكاميرات (${s.labCam})`);
  if(s.devRec !== s.labRec) out.push(`عدد أجهزة التسجيل في التجهيزات (${s.devRec}) لا يطابق عدد ملصقات أجهزة التسجيل (${s.labRec})`);
  if(s.noLabel.length) out.push(`أرقام تسلسلية بلا ملصق مرتبط: ${s.noLabel.join('، ')}`);
  if(s.orphan.length) out.push(`ملصقات محفوظة بلا تجهيز في الجدول: ${s.orphan.join('، ')} (أعد قراءة الملصق لإضافته)`);
  if(s.dup.length) out.push(`أرقام تسلسلية مكررة: ${s.dup.join('، ')}`);
  if(s.noSerial) out.push(`${s.noSerial} تجهيز بلا رقم تسلسلي`);
  return out;
}

/* تحديث الملصق المرتبط عند تعديل التجهيز في الجدول */
function syncEquipLabels(){
  let n = 0; const L = labelsObj();
  for(const x of serialRows()){
    const l = L[x.s]; if(!l) continue;
    const want = { des: x.e.des || '', brand: x.e.brand || '', model: x.e.model || '' };
    if(l.des !== want.des || l.brand !== want.brand || l.model !== want.model){ Object.assign(l, want); n++; }
  }
  return n;
}

/* تعديل التجهيز المرتبط برقم تسلسلي وملصقه معًا */
function updateLabelEquip(serial, data){
  const row = (DB.equip || []).find(e => serialRows().some(x => x.e === e && x.s === serial));
  if(row) auditMutate('equip', () => Object.assign(row, { des: data.des, brand: data.brand, model: data.model }));
  labelsObj()[serial] = Object.assign({}, labelsObj()[serial] || {}, { serial, kind: data.kind, des: data.des, brand: data.brand, model: data.model, docId: data.docId, updated: new Date().toISOString() });
}

/* ملاحظات الصفحة الحالية */
function pageIssues(k){
  const out = [], c = DB.client || {};
  const miss = REQ_FIELDS.filter(([p]) => !String(getPath(p) || '').trim()).map(([, l]) => l);
  const eq = eqIssues(), s = eqStats();
  if(['buy','use','info','pledge','card','approval'].includes(k) && miss.length)
    out.push('بيانات ناقصة في الزبون: ' + miss.join('، '));
  if(k === 'buy' || k === 'use') eq.forEach(m => out.push(m));
  if(['buy','use'].includes(k) && !(typeof apprTpl === 'function' && apprTpl().p1 && apprTpl().p2))
    out.push('لم تُرفع صفحتا الاعتماد بعد: ارفعهما من أعلى صفحة الاستمارات، في الحقل «قالب صفحتي الاعتماد» (الوجه الأمامي والخلفي)');
  if(k === 'card'){
    if(s.devCam !== s.labCam) out.push(`البطاقة التقنية: عدد الكاميرات (${s.devCam}) لا يطابق عدد ملصقات الكاميرات (${s.labCam})`);
    eq.filter(m => !m.includes('أجهزة التسجيل')).forEach(m => { if(!out.includes(m)) out.push(m); });
  }
  if(k === 'use'){
    const ls = typeof leaseStatus === 'function' ? leaseStatus(c) : null;
    if(ls && ls.cls !== 'ok' && ls.cls !== 'info') out.push(ls.msg);
  }
  if(k === 'plans') out.push(...planIssues());
  if(k === 'proforma'){
    if(!(DB.proforma && DB.proforma.items || []).length) out.push('الفاتورة بلا بنود');
    const blank = ((DB.proforma && DB.proforma.items) || []).filter(it => !String(it.des || '').trim()).length;
    if(blank) out.push(`${blank} بند في الفاتورة بلا وصف (أضف الصنف من القائمة أو اكتب الوصف)`);
    if(!c.address_fr) out.push('عنوان المشتري بالفرنسية غير مكتوب');
  }
  if(k === 'location' && !c.map) out.push('لم تُؤخذ لقطة للموقع بعد');
  return out;
}
/* الكتلة الحمراء التي تُعرض أعلى كل صفحة في المعاينة، ولا تُطبع */
function issuesHTML(k){
  const list = pageIssues(k);
  if(!list.length) return '';
  const go = (['buy','use','card','plans'].includes(k) ? '<button class="sec sm" data-go="equip">تصحيح التجهيزات</button> ' : '') +
             (['buy','use','info','pledge','card','approval'].includes(k) ? '<button class="sec sm" data-go="client">تصحيح بيانات الزبون</button>' : '');
  return `<div class="issues"><b>ملاحظات قبل الطباعة:</b><ul>${list.map(m => `<li>${esc(m)}</li>`).join('')}</ul>${go}</div>`;
}
/* ملاحظات صفحة المعدات أسفل الجدول */
/* مسافة التحرير بين نصين: لمعرفة إن كان الرقم المحفوظ في الملصق يختلف بحرف أو حرفين عن رقم في الجدول */
function editDist(a, b){
  const m = a.length, n = b.length; let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for(let i = 1; i <= m; i++){
    const cur = [i];
    for(let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
/* أقرب رقم في الجدول لملصق بلا تجهيز (إن كان الفرق حرفًا أو حرفين فقط، وهو غالبًا خطأ قراءة) */
function nearSerial(orphan){
  const used = new Set(serialRows().map(x => x.s));
  let best = null, bd = 99;
  for(const x of used){
    const d = editDist(orphan, x);
    if(d < bd){ bd = d; best = x; }
  }
  return bd <= 2 && best && !labelsNorm()[best] ? best : null;
}
function renderEqIssues(){
  const box = document.getElementById('eq-check');
  if(!box) return;
  const list = eqIssues();
  const s = eqStats();
  let fix = '';
  // لكل ملصق بلا تجهيز: اقتراح الرقم القريب من الجدول، أو حذف الملصق المحفوظ
  if(s.orphan.length){
    fix = '<div class="fixlist"><b>إصلاح الملصقات بلا تجهيز:</b>' + s.orphan.map(o => {
      const near = nearSerial(o);
      const sug = near ? `<span>هل يقصد الرقم <b dir="ltr">${esc(near)}</b> الموجود في الجدول؟</span> <button class="sm" data-fixorph="${esc(o)}|${esc(near)}">نعم، اعتمد الرقم في الجدول</button>` : '<span>لا يوجد رقم قريب في الجدول.</span>';
      return `<div class="fixrow"><span dir="ltr"><b>${esc(o)}</b></span> ${sug} <button class="sec sm" data-delorph="${esc(o)}">حذف هذا الملصق</button></div>`;
    }).join('') + '</div>';
  }
  box.innerHTML = list.length
    ? `<div class="issues"><b>ملاحظات:</b><ul>${list.map(m => `<li>${esc(m)}</li>`).join('')}</ul></div>${fix}`
    : '<div class="note">كل تجهيز مرتبط بملصقه، والأعداد متطابقة.</div>';
  box.querySelectorAll('[data-fixorph]').forEach(b => b.addEventListener('click', () => {
    const [o, n] = b.dataset.fixorph.split('|');
    renameSerial(o, n); save(); renderEquip(); renderChecks();
    flash(`اعتُمد الرقم ${n} للملصق`);
  }));
  box.querySelectorAll('[data-delorph]').forEach(b => b.addEventListener('click', () => {
    const o = b.dataset.delorph;
    if(!confirm(`حذف الملصق ${o}؟ (لن يتغير أي تجهيز في الجدول)`)) return;
    const L = labelsObj(); Object.keys(L).forEach(k => { if(nser(L[k].serial || k) === o) delete L[k]; });
    save(); renderEqIssues(); renderChecks();
    flash('حُذف الملصق');
  }));
}

/* تغيير الرقم التسلسلي للملصق نفسه (مثلًا عند تصحيح قراءة خاطئة): يُنقل الرقم في التجهيز والسجل معًا */
function renameSerial(oldS, newS){
  const L = labelsObj();
  (DB.equip || []).forEach(e => {
    const arr = (e.serials || '').split('\n').map(s => s.trim());
    if(arr.includes(oldS)) auditMutate('equip', () => { e.serials = arr.map(s => s === oldS ? newS : s).join('\n'); });
  });
  if(L[oldS]){ L[newS] = Object.assign({}, L[oldS], { serial: newS, updated: new Date().toISOString() }); delete L[oldS]; }
}

/* ملاحظات المخطط: كل كاميرا غير مربوطة، وكل رقم تسلسلي لكاميرا غير موضوع على المخطط */
function planIssues(){
  const out = [], placed = new Set(), L = labelsObj();
  let cams = 0;
  (DB.plans || []).forEach(f => (f.items || []).forEach(it => {
    if(!PL_CAM_TYPES.includes(it.t)) return;
    cams++;
    if(it.serial) placed.add(it.serial);
    else out.push(`${f.name || 'المخطط'} — الكاميرا C${plCamNumber(f, it)} غير مربوطة برقم تسلسلي`);
  }));
  const camSerials = serialRows().map(x => x.s).filter(s => !L[s] || L[s].kind !== 'rec');
  [...new Set(camSerials)].filter(s => !placed.has(s))
    .forEach(s => out.push(`الكاميرا ذات الرقم ${s} موجودة في التجهيزات وغير موضوعة على المخطط`));
  const devCam = eqStats().devCam;
  if(cams !== devCam) out.unshift(`عدد الكاميرات في المخطط (${cams}) لا يطابق عدد الكاميرات في التجهيزات (${devCam})`);
  return out;
}
