/* ============================================================
   استخراج البيانات من الوثائق (التعرف الضوئي على الحروف - محلي بدون إنترنت)
   القيم المستخرجة اقتراحات فقط، والمستخدم يراجعها ويعدلها قبل التعبئة.
   ============================================================ */
const OCR = { worker: null, busy: false, cur: null };
const OCR_LANG = 'ara+fra';

function ocrStatus(msg){ document.getElementById('ocr-status').textContent = msg; }

async function ocrGetWorker(){
  if(OCR.worker) return OCR.worker;
  if(typeof Tesseract === 'undefined') throw new Error('محرك القراءة غير محمّل');
  ocrStatus('جاري تحميل محرك القراءة...');
  OCR.worker = await Tesseract.createWorker(OCR_LANG, 1, {
    workerPath: 'vendor/ocr/worker.min.js',
    corePath: 'vendor/ocr/',
    langPath: 'vendor/ocr/lang',
    logger: m => { if(m.status === 'recognizing text') ocrStatus(`جاري القراءة ${Math.round((m.progress||0)*100)}%`); }
  });
  return OCR.worker;
}

/* تحويل الأرقام العربية-الهندية إلى أرقام لاتينية */
function normDigits(s){
  return String(s||'')
    .replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06F0));
}
function isoDate(y, mo, d){
  if(y < 1900 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}
function findDates(t){
  const out = [];
  let m;
  const re1 = /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})\b/g;
  const re2 = /\b(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})\b/g;
  while((m = re1.exec(t))) out.push(isoDate(+m[3], +m[2], +m[1]));
  while((m = re2.exec(t))) out.push(isoDate(+m[1], +m[2], +m[3]));
  return [...new Set(out.filter(Boolean))];
}
function findNid(t){ const m = t.match(/\b\d{9}\b/); return m ? m[0] : ''; }
function findRc(t){ const m = t.match(/\b\d{2}\/\d{2}-\d{6,8}(?:\s?[A-Z]\d{2})?/); return m ? m[0] : ''; }

function ocrFillOptions(sel, dates, label){
  sel.innerHTML = `<option value="">— ${label} —</option>` +
    dates.map(d => `<option value="${d}">${d.split('-').reverse().join('/')}</option>`).join('');
}

async function ocrRun(id){
  if(OCR.busy) return flash('انتظر انتهاء القراءة الحالية');
  const doc = ARCH.find(f => f.id === id);
  if(!doc) return;
  OCR.busy = true;
  const panel = document.getElementById('ocr-panel');
  panel.classList.remove('hidden');
  document.getElementById('ocr-img').src = doc.dataUrl;
  document.getElementById('ocr-text').value = '';
  panel.scrollIntoView({ behavior: 'smooth' });
  try{
    const w = await ocrGetWorker();
    ocrStatus('جاري القراءة...');
    const { data } = await w.recognize(doc.dataUrl);
    const text = normDigits(data.text || '');
    const dates = findDates(text);
    OCR.cur = { id, kind: doc.kind, text, dates };
    document.getElementById('ocr-text').value = text;
    document.getElementById('ocr-nid').value = findNid(text) || DB.client.nid || '';
    document.getElementById('ocr-rc').value = findRc(text);
    ocrFillOptions(document.getElementById('ocr-birth'), dates, 'اختر التاريخ');
    ocrFillOptions(document.getElementById('ocr-issue'), dates, 'اختر التاريخ');
    if(doc.kind === 'birth' && dates.length) document.getElementById('ocr-birth').value = dates[0];
    ocrStatus(dates.length
      ? 'تمت القراءة. راجع القيم قبل التعبئة، فالقراءة من الصور قد تخطئ.'
      : 'تمت القراءة ولم يُعثر على تاريخ. أدخل القيم يدويًا أو صحح النص.');
  }catch(err){
    ocrStatus('تعذرت القراءة: ' + (err.message || err));
  }finally{
    OCR.busy = false;
  }
}

document.getElementById('archive').addEventListener('click', e => {
  const id = e.target.dataset.ocr;
  if(id) ocrRun(id);
});
document.getElementById('ocr-apply').addEventListener('click', () => {
  const nid = document.getElementById('ocr-nid').value.trim();
  const birth = document.getElementById('ocr-birth').value;
  const issue = document.getElementById('ocr-issue').value;
  let n = 0;
  if(nid){ setPath('client.nid', nid); n++; }
  if(birth){ setPath('client.birth_date', birth); n++; }
  if(issue){ setPath('client.nid_date', issue); n++; }
  if(!n) return flash('لا توجد قيم لتعبئتها');
  save(); bindAll();
  flash(`تمت تعبئة ${n} حقل(ول) في بيانات الزبون`);
});
document.getElementById('ocr-close').addEventListener('click', () => {
  document.getElementById('ocr-panel').classList.add('hidden');
});
