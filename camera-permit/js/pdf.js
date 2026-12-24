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
  showPreview(keys);
  await loadLib('h2c', 'vendor/pdf/html2canvas.min.js');
  await loadLib('jspdf', 'vendor/pdf/jspdf.umd.min.js');
  const pr = document.getElementById('print');
  await waitImages(pr);
  const pages = [...pr.querySelectorAll('.ov')];
  if(!pages.length){ flash('لا توجد صفحات للتصدير'); return null; }
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  const M = 6, PW = 210 - 2 * M, PH = 297 - 2 * M;
  for(let i = 0; i < pages.length; i++){
    flash(`جارٍ تجهيز الصفحة ${i + 1} من ${pages.length}...`);
    const cv = await html2canvas(pages[i], { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false });
    const img = cv.toDataURL('image/jpeg', 0.92);
    let w = PW, h = PW * cv.height / cv.width;
    if(h > PH){ h = PH; w = PH * cv.width / cv.height; }
    if(i) pdf.addPage();
    pdf.addImage(img, 'JPEG', (210 - w) / 2, M, w, h);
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
