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
  return [
    'خاصة بملف السيد:',
    name,
    'نوع مكان التركيب:',
    place,
    'عدد الكاميرات:',
    `كاميرا ${String(n).padStart(2, '0')}`
  ];
}
/* ضبط الكتابة لكل صفحة (يحفظ في هذا الجهاز): إزاحة أفقية وعمودية بالنسبة المئوية، وحجم بمعامل */
function apprAdj(num){
  const a = (apprTpl().adj || {})[num] || {};
  return { dx: a.dx || 0, dy: a.dy || 0, k: a.k || 1 };
}
function apprSetAdj(num, patch){
  const t = apprTpl(); t.adj = t.adj || {};
  t.adj[num] = { ...apprAdj(num), ...patch }; apprSave(t);
}
function apprPage(num, src){
  const b = APPR_BOX[num], a = apprAdj(num);
  const pos = b.align === 'right'
    ? `right:${b.right - a.dx}%;top:${b.top + a.dy}%;text-align:right`
    : `left:${b.left + a.dx}%;top:${b.top + a.dy}%;text-align:center`;
  const lines = apprLines().map(l => `<div>${esc(l)}</div>`).join('');
  return `<div class="ov appr" style="aspect-ratio:${APPR_W}/${APPR_H};">
    <img class="apprimg" src="${src}" alt="">
    <div class="apprbox" style="${pos};width:${b.width}%;font-size:${(b.size * a.k).toFixed(2)}cqw">${lines}</div>
  </div>`;
}
/* لوحة الضبط في الإعدادات: معاينة مباشرة مع أزرار الحجم والتحريك */
function apprAdjRender(){
  const box = document.getElementById('appr-adj-prev');
  if(!box) return;
  const num = +document.getElementById('appr-adj-page').value || 1;
  const t = apprTpl();
  box.innerHTML = t['p' + num] ? apprPage(num, t['p' + num]) : '<p class="note">ارفع الوجه أولًا لتظهر المعاينة.</p>';
  const a = apprAdj(num);
  document.getElementById('appr-adj-size').value = a.k;
  document.getElementById('appr-adj-val').textContent = Math.round(a.k * 100) + '%';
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
function initApproval(){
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
  const pg = document.getElementById('appr-adj-page');
  if(pg){
    pg.addEventListener('change', apprAdjRender);
    document.getElementById('appr-adj-size').addEventListener('input', e => { apprSetAdj(+pg.value, { k: +e.target.value }); apprAdjRender(); });
    document.querySelectorAll('[data-appr-nudge]').forEach(btn => btn.addEventListener('click', () => {
      const [dx, dy] = btn.dataset.apprNudge.split(',').map(Number);
      const num = +pg.value, a = apprAdj(num);
      apprSetAdj(num, { dx: a.dx + dx, dy: a.dy + dy }); apprAdjRender();
    }));
    document.getElementById('appr-adj-reset').addEventListener('click', () => {
      const num = +pg.value; apprSetAdj(num, { dx: 0, dy: 0, k: 1 }); apprAdjRender();
    });
    apprAdjRender();
  }
}
