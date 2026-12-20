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
function findNin(t){ const m = t.match(/\b\d{18}\b/); return m ? m[0] : ''; }
function yy2(yy, past){ const n = +yy; const cur = new Date().getFullYear() % 100; return past ? (n > cur ? 1900 + n : 2000 + n) : 2000 + n; }

/* أسماء عربية: تنظيف النص المقروء وإزالة الرموز والكلمات القصيرة الناتجة عن الضوضاء */
function arTokens(s){
  return String(s||'').replace(/[\u064B-\u0652\u0640]/g,'').replace(/[^\u0621-\u064A\s]/g,' ')
    .split(/\s+/).filter(w => w.length >= 2);
}
function lineAfterLabel(lines, re){
  const i = lines.findIndex(l => re.test(l));
  if(i < 0) return { value: '', index: -1 };
  return { value: lines[i].replace(re, ''), index: i };
}
/* يستخرج الاسم واللقب والأب والأم من النص العربي (بطاقة التعريف أو شهادة الميلاد) */
function parseArabicNames(text){
  const lines = text.split(/\n/).map(l => l.trim()).filter(Boolean);
  const out = { last: '', first: '', father: '', mother: '' };
  // شهادة الميلاد: "المسمى: اللقب الاسم" ثم "ابن: ..." ثم "و...: ..."
  const named = lineAfterLabel(lines, /^.*?ال\s*م?\s*س[مى]\S*\s*/);
  if(named.index >= 0){
    const t = arTokens(named.value);
    if(t.length >= 2){ out.last = t[0]; out.first = t.slice(1).join(' '); }
  }
  const fa = lineAfterLabel(lines, /^.*?ابن(?=\s|\(|$)\s*/);
  if(fa.index >= 0){ const t = arTokens(fa.value); out.father = t[0] || ''; }
  if(fa.index >= 0 && out.last){
    // اسم الأم يحمل عادة لقب العائلة نفسه: نبحث عن السطر الذي يحوي اللقب بعد سطر الأب
    for(let j = fa.index + 1; j < Math.min(lines.length, fa.index + 5) && !out.mother; j++){
      const t = arTokens(lines[j]);
      const k = t.indexOf(out.last);
      if(k >= 1 && t[k - 1].length >= 3) out.mother = t[k - 1] + ' ' + out.last;
    }
  }
  // بطاقة التعريف: الاسم بعد عبارة "الإسم"، واللقب في السطر الذي يسبقه
  if(!out.first){
    const nm = lines.findIndex(l => /(?:الإسم|الاسم|الإم|الأسم)\s*[:：]/.test(l));
    if(nm >= 0){
      const t = arTokens(lines[nm].replace(/^.*?[:：]/, ''));
      if(t.length) out.first = t.join(' ');
      if(!out.last){
        for(let j = nm - 1; j >= Math.max(0, nm - 3); j--){
          const p = arTokens(lines[j]).filter(w => w.length >= 3);
          if(p.length){ out.last = p[0]; break; }
        }
      }
    }
  }
  return out;
}

/* قراءة منطقة القراءة الآلية (MRZ) في ظهر بطاقة التعريف: رقم الوثيقة وتاريخ الازدياد والانتهاء والاسم بالحروف اللاتينية */
function parseMRZ(t){
  const lines = t.split(/\n/).map(l => l.toUpperCase().replace(/[^A-Z0-9<]/g, '')).filter(l => l.length >= 20);
  const i = lines.findIndex(l => l.includes('IDDZA'));
  if(i < 0 || !lines[i + 1] || !lines[i + 2]) return null;
  const l1 = lines[i], l2 = lines[i + 1], l3 = lines[i + 2];
  const docNo = l1.slice(l1.indexOf('IDDZA') + 5, l1.indexOf('IDDZA') + 14).replace(/</g, '');
  const bd = l2.slice(0, 6), ex = l2.slice(8, 14);
  const names = l3.split('<<');
  const ok = v => /^\d{6}$/.test(v);
  const birth = ok(bd) ? isoDate(yy2(bd.slice(0,2), true), +bd.slice(2,4), +bd.slice(4,6)) : null;
  const expiry = ok(ex) ? isoDate(yy2(ex.slice(0,2), false), +ex.slice(2,4), +ex.slice(4,6)) : null;
  return {
    docNo: /^\d{9}$/.test(docNo) ? docNo : '',
    birth, expiry,
    surname: (names[0] || '').replace(/</g, ' ').trim(),
    given: (names[1] || '').replace(/</g, ' ').trim()
  };
}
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
  document.getElementById('ocr-info').textContent = '';
  panel.scrollIntoView({ behavior: 'smooth' });
  try{
    const w = await ocrGetWorker();
    ocrStatus('جاري القراءة...');
    const { data } = await w.recognize(doc.dataUrl);
    const text = normDigits(data.text || '');
    const mrz = parseMRZ(text);
    const dates = [...new Set([...(mrz && mrz.birth ? [mrz.birth] : []), ...findDates(text), ...(mrz && mrz.expiry ? [mrz.expiry] : [])])];
    OCR.cur = { id, kind: doc.kind, text, dates, mrz };
    document.getElementById('ocr-text').value = text;
    document.getElementById('ocr-nid').value = (mrz && mrz.docNo) || findNid(text) || DB.client.nid || '';
    document.getElementById('ocr-rc').value = findRc(text);
    ocrFillOptions(document.getElementById('ocr-birth'), dates, 'اختر التاريخ');
    ocrFillOptions(document.getElementById('ocr-issue'), dates, 'اختر التاريخ');
    if(mrz && mrz.birth) document.getElementById('ocr-birth').value = mrz.birth;
    else if(doc.kind === 'birth' && dates.length) document.getElementById('ocr-birth').value = dates[0];
    const names = parseArabicNames(text);
    document.getElementById('ocr-last').value = names.last;
    document.getElementById('ocr-first').value = names.first;
    document.getElementById('ocr-father').value = names.father;
    document.getElementById('ocr-mother').value = names.mother;
    document.getElementById('ocr-fr-last').value = (mrz && mrz.surname) || '';
    document.getElementById('ocr-fr-first').value = (mrz && mrz.given) || '';
    const nin = findNin(text);
    const info = [];
    if(mrz && (mrz.surname || mrz.given)) info.push(`الاسم بالحروف اللاتينية (من المنطقة الآلية): ${mrz.surname} ${mrz.given}`);
    if(mrz && mrz.expiry) info.push(`تاريخ الانتهاء: ${mrz.expiry.split('-').reverse().join('/')}`);
    if(nin) info.push(`رقم التعريف الوطني (18 رقم): ${nin}`);
    document.getElementById('ocr-info').textContent = info.join(' | ');
    ocrStatus(dates.length
      ? 'تمت القراءة. راجع كل قيمة قبل التعبئة، فالقراءة من الصور قد تخطئ.'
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
  const fields = [
    ['ocr-last','client.last_name'], ['ocr-first','client.first_name'],
    ['ocr-father','client.father'], ['ocr-mother','client.mother'],
    ['ocr-fr-last','client.name_fr_last'], ['ocr-fr-first','client.name_fr_first']
  ];
  for(const [id, path] of fields){
    const v = document.getElementById(id).value.trim();
    if(v){ setPath(path, v); n++; }
  }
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
