/* ============================================================
   تصدير الاستمارات كملف PDF واحد (A4)، وحفظه أو مشاركته
   (على الهاتف: واتساب، تليجرام، الإيميل... عبر نافذة المشاركة في الجهاز).
   المكتبات محفوظة في vendor/pdf فتعمل بدون إنترنت.
   ============================================================ */
const _libs = {};
function loadLib(name, src){
  if(_libs[name]) return _libs[name];
  _libs[name] = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.onload = () => res(); s.onerror = () => rej(new Error('تعذر تحميل ' + name));
    document.head.appendChild(s);
  });
  return _libs[name];
}
function waitImages(root){
  const imgs = [...root.querySelectorAll('img')];
  return Promise.all(imgs.map(im => im.complete ? null : new Promise(r => { im.onload = im.onerror = r; })));
}
/* يبني ملف PDF من المعاينة الحالية: صفحة لكل استمارة/صفحة */
async function buildPdfBlob(keys){
  if(!keys || !keys.length){ flash('اختر ملفًا أو استمارة أولًا'); return null; }
  await renderLocation();
  if(keys.includes('plans')) await plPreloadAll();
  showPreview(keys);
  await loadLib('h2c', 'vendor/pdf/html2canvas.min.js');
  await loadLib('jspdf', 'vendor/pdf/jspdf.umd.min.js');
  const pr = document.getElementById('print');
  await waitImages(pr);
  const pages = [...pr.children].filter(el => !el.classList.contains('issues'));
  if(!pages.length){ flash('لا توجد صفحات للتصدير'); return null; }
  const names = pages.map(el => el.classList.contains('pf') ? 'الفاتورة' : el.classList.contains('locp') ? 'موقع التركيب' : el.classList.contains('plp') ? 'المخطط' : el.classList.contains('ov') ? (el.classList.contains('land') ? 'البطاقة التقنية' : 'استمارة') : 'صفحة');
  flash(`سيتم تضمين ${pages.length} صفحة: ${names.join('، ')}`);
  const { jsPDF } = window.jspdf;
  const M = 6;
  let pdf = null;
  for(let i = 0; i < pages.length; i++){
    const el = pages[i];
    const r = el.getBoundingClientRect();
    const land = el.classList.contains('land') || r.width > r.height;
    const pw = land ? 297 : 210, ph = land ? 210 : 297;
    const AW = pw - 2 * M, AH = ph - 2 * M;
    flash(`جارٍ تجهيز الصفحة ${i + 1} من ${pages.length}...`);
    const cv = await html2canvas(el, {
      scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
      onclone: (doc, clone) => {
        // تثبيت أحجام الكتابة كما هي في المعاينة تمامًا، حتى لا تتغير عند التقاط الصورة
        const o = el.querySelectorAll('*'), c = clone.querySelectorAll('*');
        for(let k = 0; k < o.length && k < c.length; k++){
          const cs = getComputedStyle(o[k]);
          c[k].style.fontSize = cs.fontSize;
          if(cs.transform && cs.transform !== 'none') c[k].style.transform = cs.transform;
        }
        clone.style.width = r.width + 'px'; clone.style.height = r.height + 'px';
      }
    });
    const img = cv.toDataURL('image/jpeg', 0.92);
    let w = AW, h = AW * cv.height / cv.width;
    if(h > AH){ h = AH; w = AH * cv.width / cv.height; }
    if(!pdf){ pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: land ? 'landscape' : 'portrait', compress: true }); }
    else { pdf.addPage('a4', land ? 'landscape' : 'portrait'); }
    pdf.addImage(img, 'JPEG', (pw - w) / 2, (ph - h) / 2, w, h);
  }
  return pdf.output('blob');
}
function pdfName(keys){
  const c = DB.client || {};
  const who = [c.last_name, c.first_name].filter(Boolean).join(' ') || 'زبون';
  const kind = keys.includes('use') ? 'استغلال' : keys.includes('buy') ? 'اقتناء' : keys[0];
  return `${kind} - ${who}.pdf`.replace(/[\\/:*?"<>|]/g, '');
}
async function exportPdf(share){
  const keys = lastPreview;
  if(!keys){ flash('افتح ملف الاقتناء أو الاستغلال أولًا'); return; }
  try{
    const blob = await buildPdfBlob(keys);
    if(!blob) return;
    const name = pdfName(keys);
    const file = new File([blob], name, { type: 'application/pdf' });
    if(share && navigator.canShare && navigator.canShare({ files: [file] })){
      await navigator.share({ files: [file], title: name });
      flash('تمت المشاركة');
    } else {
      downloadBlob(blob, name);
      flash(share ? 'مشاركة الملف غير متاحة على هذا الجهاز، تم حفظه بدلًا من ذلك' : 'تم حفظ ملف PDF');
    }
  }catch(e){
    if(e && e.name === 'AbortError') return; // ألغى المستخدم المشاركة
    flash('تعذر إنشاء الملف: ' + (e.message || e));
  }
}
document.getElementById('btn-pdf-save').addEventListener('click', () => exportPdf(false));
document.getElementById('btn-pdf-share').addEventListener('click', () => exportPdf(true));
