/* ============================================================
   صفحة الاعتماد (من النوع الأول): الوثيقة الرسمية ثابتة ولا تتغير.
   القالب (صورتا الصفحتين الفارغتين) يرفعه المستخدم مرة واحدة من جهازه،
   ويُحفظ في متصفحه فقط، ولا يُنشر مع البرنامج ولا يظهر في المستودع.
   يتغير فقط المربع الذي يحمل اسم الزبون وعدد الكاميرات.
   ============================================================ */
const APPR_KEY = 'permit-approval-tpl-v1';
const APPR_W = 1623, APPR_H = 2296; // أبعاد صفحات الاعتماد
/* مواضع المربع بالنسبة إلى الصفحة (من قياس الصفحات الأصلية) */
const APPR_BOX = {
  1: { right: 10.7, top: 71.4, width: 24.0, size: 4.2, align: 'right' },
  2: { left: 25.9, top: 50.5, width: 52.0, size: 6.0, align: 'center' }
};
function apprTpl(){
  try{ return JSON.parse(localStorage.getItem(APPR_KEY) || 'null') || {}; }
  catch{ return {}; }
}
function apprSave(t){ localStorage.setItem(APPR_KEY, JSON.stringify(t)); }
function apprCameraCount(){
  let n = 0;
  (DB.plans || []).forEach(f => (f.items || []).forEach(it => { if(it.t === 'cam_in' || it.t === 'cam_out') n++; }));
  return n;
}
function apprLines(){
  const c = DB.client || {};
  const name = [c.last_name, c.first_name].filter(Boolean).join(' ') || '/';
  const n = apprCameraCount();
  const place = c.site_type || '/';
  // الجمع العربي: 1 كاميرا واحدة، 2 كاميرتان، 3 إلى 10 كاميرات، من 11 فما فوق كاميرا
  // الأرقام الأحادية (1 إلى 9) تُكتب برقم 0 قبلها: 04 كاميرات
  const two = v => (v >= 1 && v <= 9 ? '0' + v : String(v));
  const count = n === 1 ? 'كاميرا واحدة' : n === 2 ? 'كاميرتان' : (n >= 3 && n <= 10) ? `${two(n)} كاميرات` : `${n} كاميرا`;
  return [
    'خاصة بملف السيد:',
    name,
    'مكان التركيب:',
    place,
    'عدد الكاميرات:',
    count
  ];
}
/* كل سطر من الكتابة مستقل: يُضبط حجمه ومكانه وحده في المعاينة (النقر على السطر) */
function apprPage(num, src){
  const b = APPR_BOX[num];
  const lines = apprLines();
  const step = b.size * 1.7; // المسافة بين الأسطر (بوحدة cqw)
  const h = lines.map((l, i) => {
    const label = i % 2 === 0; // الأسطر الأولى والثالثة... عناوين صغيرة
    const size = label ? b.size * 0.8 : b.size;
    const hpos = b.align === 'right'
      ? `right:${b.right}%;width:${b.width}%;text-align:right`
      : `left:${b.left}%;width:${b.width}%;text-align:center`;
    const top = `top:calc(${b.top}% + ${(i * step).toFixed(2)}cqw)`;
    return `<div class="apprline" data-ln="appr:${num}:${i}" data-size="${size.toFixed(2)}" style="${hpos};${top}">${esc(l)}</div>`;
  }).join('');
  return `<div class="ov appr" style="aspect-ratio:${APPR_W}/${APPR_H};">
    <img class="apprimg" src="${src}" alt="">${h}
  </div>`;
}
function buildApproval(){
  const t = apprTpl();
  if(!t.p1 || !t.p2){
    return `<div class="plp"><div class="plt">صفحتا الاعتماد</div><p class="note">لم يُرفع قالب الاعتماد بعد. ارفع صورتي الصفحتين من الإعدادات ثم أعد المعاينة.</p></div>`;
  }
  return apprPage(1, t.p1) + apprPage(2, t.p2);
}
FORMS.approval = buildApproval;

function apprRenderStatus(){
  const t = apprTpl();
  const el = document.getElementById('appr-status');
  if(el) el.innerHTML = `الوجه الأمامي: ${t.p1 ? '<b>✔ مرفوع</b>' : '<b>لم يُرفع</b>'} — الوجه الخلفي: ${t.p2 ? '<b>✔ مرفوع</b>' : '<b>لم يُرفع</b>'}`;
}
/* الخط الموحد لكل الكتابات المضافة والوثائق (يُحفظ على الجهاز) */
const DOC_FONTS = ['Arial','Amiri','Aref Ruqaa','Cairo','Changa','El Messiri','Harmattan','Lalezar','Lateef','Lemonada','Markazi Text','Mada','Noto Naskh Arabic','Reem Kufi','Scheherazade New','Tajawal','Almarai','Rakkas','Kufam','Baloo Bhaijaan 2','IBM Plex Sans Arabic','Readex Pro'];
function applyDocFont(){
  const f = localStorage.getItem('permit-doc-font') || 'Arial';
  document.documentElement.style.setProperty('--doc-font', `"${f}",Tahoma,Arial,sans-serif`);
  document.querySelectorAll('#font-grid button').forEach(b => b.classList.toggle('on', b.dataset.font === f));
  const pv = document.getElementById('font-preview'); if(pv) pv.style.fontFamily = `"${f}",Tahoma,Arial,sans-serif`;
  if(typeof showPreview === 'function' && document.querySelector('#print .ov, #print .pf, #print .plp')) showPreview(lastPreviewKeys());
}
function lastPreviewKeys(){ return (window.PREVIEW_KEYS || ['info']); }
function initDocFont(){
  document.getElementById('font-grid').innerHTML = DOC_FONTS.map(f =>
    `<button type="button" data-font="${f}" style="font-family:&quot;${f}&quot;,Tahoma,Arial,sans-serif"><span class="fn">${f}</span><span class="fs">صابري عبد الحق 0555</span></button>`).join('');
  document.getElementById('font-grid').addEventListener('click', e => {
    const b = e.target.closest('button[data-font]'); if(!b) return;
    localStorage.setItem('permit-doc-font', b.dataset.font); applyDocFont(); playTick();
  });
  applyDocFont();
}
function initApproval(){
  initDocFont();
  ['1', '2'].forEach(n => {
    document.getElementById('appr-pick' + n).addEventListener('click', () => document.getElementById('appr-file' + n).click());
    document.getElementById('appr-file' + n).addEventListener('change', async e => {
      const f = e.target.files[0]; if(!f) return;
      const src = await plLoadScaled(f, 1800);
      const t = apprTpl(); t['p' + n] = src; apprSave(t);
      e.target.value = ''; apprRenderStatus(); flash(`تم رفع صفحة الاعتماد ${n}`);
    });
  });
  document.getElementById('appr-clear').addEventListener('click', () => {
    if(!confirm('حذف قالب الاعتماد من هذا الجهاز؟')) return;
    localStorage.removeItem(APPR_KEY); apprRenderStatus();
  });
  apprRenderStatus();
}
