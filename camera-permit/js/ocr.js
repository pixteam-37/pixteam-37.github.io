/* ============================================================
   استخراج البيانات من الوثائق (التعرف الضوئي على الحروف - محلي بدون إنترنت)
   القيم المستخرجة اقتراحات فقط، والمستخدم يراجعها ويعدلها قبل التعبئة.
   ============================================================ */
const OCR = { worker: null, latin: null, busy: false, cur: null };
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

/* قارئ لاتيني خاص بملصقات الكاميرات: لغة فرنسية فقط بدون العربية، وحروف وأرقام ورموز الموديل كما هي دون تحويل */
async function ocrGetLatin(){
  if(OCR.latin) return OCR.latin;
  if(typeof Tesseract === 'undefined') throw new Error('محرك القراءة غير محمّل');
  ocrStatus('جاري تحميل قارئ الملصقات...');
  OCR.latin = await Tesseract.createWorker('fra', 1, {
    workerPath: 'vendor/ocr/worker.min.js',
    corePath: 'vendor/ocr/',
    langPath: 'vendor/ocr/lang',
    logger: m => { if(m.status === 'recognizing text') ocrStatus(`جاري القراءة ${Math.round((m.progress||0)*100)}%`); }
  });
  await OCR.latin.setParameters({
    tessedit_pageseg_mode: '11',
    tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-/:._',
    preserve_interword_spaces: '1'
  });
  return OCR.latin;
}
/* تحضير الصورة للقراءة: تكبير إلى عرض مناسب، وتحويل إلى الرمادي، وتوسيع التباين */
function ocrPrep(src, minW){
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.max(1, Math.min(3, minW / img.naturalWidth));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, c.width, c.height);
      const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
      let mn = 255, mx = 0;
      for(let i = 0; i < p.length; i += 4){
        const v = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
        p[i] = p[i + 1] = p[i + 2] = v;
        if(v < mn) mn = v; if(v > mx) mx = v;
      }
      const span = Math.max(1, mx - mn);
      for(let i = 0; i < p.length; i += 4){ const v = (p[i] - mn) * 255 / span; p[i] = p[i + 1] = p[i + 2] = v; }
      g.putImageData(d, 0, 0);
      res(c);
    };
    img.onerror = () => rej(new Error('تعذر فتح الصورة للقراءة'));
    img.src = src;
  });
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

/* ---------- عقود الإيجار والملكية والسجل التجاري ---------- */
const ALERT_DAYS = 60; // تنبيه قبل شهرين من انتهاء العقد لطلب التجديد
function isoAddMonths(iso, months){
  const [y, m, d] = iso.split('-').map(Number);
  const e = new Date(y, m - 1 + months, d - 1); // اليوم السابق لإكمال المدة
  return `${e.getFullYear()}-${String(e.getMonth() + 1).padStart(2,'0')}-${String(e.getDate()).padStart(2,'0')}`;
}
function findLeaseInfo(t){
  const out = { start: null, end: null, months: '', address: '' };
  let m = t.match(/ابتداء[^\d\n]{0,30}(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/);
  if(m) out.start = isoDate(+m[1], +m[2], +m[3]);
  m = t.match(/(?:إلى|الى|لغاية|غاية)\s*(?:غاية)?\s*(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/);
  if(m) out.end = isoDate(+m[1], +m[2], +m[3]);
  m = t.match(/لمدة[^\d\n]{0,15}(\d{1,2})[^\d\n]{0,12}(?:شهرا|أشهر|اشهر|شهر)/);
  if(m) out.months = m[1];
  if(out.start && out.months && !out.end) out.end = isoAddMonths(out.start, +out.months);
  if(!out.start && out.end && out.months){
    const [y, mo, d] = out.end.split('-').map(Number);
    const b = new Date(y, mo - 1 - (+out.months), d);
    out.start = `${b.getFullYear()}-${String(b.getMonth() + 1).padStart(2,'0')}-${String(b.getDate()).padStart(2,'0')}`;
  }
  m = t.match(/تعيين\s*(?:المحل|العقار)[^\n]*\n?([\s\S]{0,300}?)(?=وقد|\n\s*\n|$)/);
  if(m) out.address = m[0].replace(/^تعيين\s*(?:المحل|العقار)\s*(?:المؤجر|المملوك)?\s*/, '').replace(/\s+/g, ' ').trim();
  return out;
}
function findRcAddress(t){
  const m = t.match(/عنوان\s*القاعدة\s*التجارية[^\n:：]*[:：]?\s*([^\n]{5,200})/);
  return m ? m[1].replace(/\s+/g, ' ').trim() : '';
}
function normAr(s){
  return String(s||'').replace(/[\u064B-\u0652\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')
    .replace(/[^\u0621-\u064A0-9\s]/g,' ').replace(/\s+/g,' ').trim();
}
const ADDR_STOP = ['رقم','حي','محل','بلدية','ولاية','قسم','مجموعة','ملكية','عنوان','القاعدة','التجارية','الثانوي','الرئيسي','التعيين','العقار','المحل','تعيين',
  'تجاري','يمثل','جزء','مملوك','للمؤجر','المؤجر','واقع','والذي','بسعة','مسح','تقدر','من','على','في','الى','إلى'];
/* كلمتان متطابقتان تقريبًا (خطأ قراءة حرف واحد) */
function arSame(a, b){
  if(a === b) return true;
  if(Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for(let j = 1; j <= b.length; j++) d[0][j] = j;
  for(let i = 1; i <= a.length; i++) for(let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
  return d[a.length][b.length] <= 1;
}
function addrTokens(s){ return normAr(s).split(' ').filter(w => w.length >= 2 && !ADDR_STOP.includes(w)); }
/* نسبة التشابه بين عنوانين (0 إلى 1) */
function addrMatch(a, b){
  const A = [...new Set(addrTokens(a))], B = [...new Set(addrTokens(b))];
  if(!A.length || !B.length) return null;
  // نسبة الكلمات الأقصر الموجودة في الأطول (وصف العقد غالبًا أطول من عنوان السجل)
  const [S, L] = A.length <= B.length ? [A, B] : [B, A];
  const hits = S.filter(w => L.some(x => arSame(w, x))).length;
  return hits / S.length;
}
function leaseStatus(c){
  if(c.lease_type === 'عقد ملكية') return { cls: 'info', msg: 'عقد ملكية: لا توجد مدة انتهاء' };
  if(!c.lease_end) return (c.lease_type === 'عقد إيجار') ? { cls: 'warn', msg: 'لم تُحدد نهاية عقد الإيجار بعد' } : null;
  const [y, mo, d] = c.lease_end.split('-').map(Number);
  const now = new Date(); const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((new Date(y, mo - 1, d) - today) / 86400000);
  const dd = c.lease_end.split('-').reverse().join('/');
  if(days < 0) return { cls: 'bad', msg: `انتهى عقد الإيجار في ${dd} منذ ${-days} يومًا. يجب تجديده قبل تقديم الطلب.` };
  if(days <= ALERT_DAYS) return { cls: 'warn', msg: `ينتهي عقد الإيجار في ${dd} أي بعد ${days} يومًا (أقل من شهرين). اطلب من الزبون تجديده الآن، فالحصول على التراخيص يستغرق وقتًا.` };
  return { cls: 'ok', msg: `عقد الإيجار ساري حتى ${dd} (متبقٍ ${days} يومًا)` };
}
function checksHTML(){
  const c = DB.client || {}, out = [];
  const st = leaseStatus(c);
  if(st) out.push(`<div class="st ${st.cls}">${esc(st.msg)}</div>`);
  if(c.site_type && c.site_type !== 'محل تجاري')
    out.push(`<div class="st info">نوع المكان: ${esc(c.site_type)}. لا يشترط السجل التجاري لهذا النوع من المكان.</div>`);
  const m = addrMatch(c.lease_address, c.rc_address);
  if(m !== null){
    const cls = m >= 0.6 ? 'ok' : (m >= 0.3 ? 'warn' : 'bad');
    const msg = m >= 0.6 ? 'عنوان العقد يطابق عنوان السجل التجاري تقريبًا'
      : (m >= 0.3 ? 'عنوان العقد يشبه عنوان السجل التجاري جزئيًا، راجعه' : 'عنوان العقد يختلف عن عنوان السجل التجاري، راجع الطرفين');
    out.push(`<div class="st ${cls}">${msg}</div>`);
  }
  return out.join('') || '<span class="note">أدخل مدة العقد وعنوانه لتظهر التنبيهات هنا.</span>';
}
function renderChecks(){
  const h = checksHTML();
  ['lease-status','doc-status'].forEach(id => { const el = document.getElementById(id); if(el) el.innerHTML = h; });
}
/* قائمة الوثائق المطلوبة: العقد إيجار أو ملكية، والسجل التجاري حسب نوع المكان */
function renderChecklist(have){
  const c = DB.client || {};
  const commercial = !c.site_type || c.site_type === 'محل تجاري';
  const rows = [];
  const row = (label, ok, required, note) => rows.push(
    `<div class="chk ${ok ? 'ok' : (required ? 'no' : '')}">${ok ? '✔' : (required ? '✘' : '○')} ${esc(label)}${note ? ' (' + esc(note) + ')' : ''}</div>`);
  row('بطاقة التعريف الوطنية - الوجه الأمامي', have.has('nid_front'), true);
  row('بطاقة التعريف الوطنية - الوجه الخلفي', have.has('nid_back'), true);
  row('شهادة الميلاد', have.has('birth'), true);
  row('عقد إيجار أو عقد ملكية', have.has('lease') || have.has('ownership'), true, 'أحدهما يكفي');
  row('السجل التجاري - الوجه الأول', have.has('rc_front'), commercial, commercial ? '' : 'اختياري لهذا النوع من المكان');
  row('السجل التجاري - الوجه الثاني', have.has('rc_back'), commercial, commercial ? '' : 'اختياري لهذا النوع من المكان');
  row('صورة الموقع / مخطط', have.has('site'), false);
  row('ملصقات الكاميرات (الأرقام التسلسلية)', have.has('cam_label'), false);
  document.getElementById('checklist').innerHTML = rows.join('');
}

/* إظهار الحقول المناسبة لنوع الوثيقة فقط */
function ocrGroupOf(kind){
  if(kind === 'cam_label' || kind === 'rec_label') return 'cam';
  if(kind === 'lease' || kind === 'ownership') return 'lease';
  if(kind === 'rc_front' || kind === 'rc_back') return 'rc';
  return 'id';
}
function ocrShowGroup(kind){
  const g = ocrGroupOf(kind);
  document.querySelectorAll('#ocr-panel [data-grp]').forEach(l => l.classList.toggle('hidden', l.dataset.grp !== g));
  if(kind === 'cam_label') return;
}

function ocrFillOptions(sel, dates, label){
  sel.innerHTML = `<option value="">— ${label} —</option>` +
    dates.map(d => `<option value="${d}">${d.split('-').reverse().join('/')}</option>`).join('');
}

/* تحليل ملصق الكاميرا أو جهاز التسجيل.
   الرقم التسلسلي يأتي عادة بعد "S/N"، أو وحده في سطر تحت الشفرة (بدون كلمة). المرشحون مرتبون حسب الثقة.
   الرموز اللاتينية تبقى كما هي دون تحويل. */
function parseLabel(raw){
  const lines = String(raw || '').split(/\n/).map(s => s.trim()).filter(Boolean);
  const up = lines.join('\n').toUpperCase();
  const model = (up.match(/\b(?:DH|DAHUA\s*DH)[ -]?[A-Z0-9][A-Z0-9-]{4,}\b|\b(?:XVR|NVR|DVR)[A-Z0-9-]{4,}\b|\bDS-[A-Z0-9-]{4,}\b|\b(?:HAC|HFW|HDBW|IPC)-[A-Z0-9-]{4,}\b/) || [''])[0].replace(/^DAHUA\s*/, '');
  const modelRe = /DH|DAHUA|XVR|NVR|DVR|DS-|IPC|HAC|HFW|HDBW|SRD|SRN/;
  const cands = new Map();
  const add = (v, score) => {
    v = v.replace(/[^A-Z0-9\-\/]/g, '').replace(/^[-\/]+|[-\/]+$/g, '');
    if(v.length < 6 || !/\d/.test(v)) return;
    if(model && v === model.replace(/[^A-Z0-9\-]/g, '')) return;
    cands.set(v, Math.max(cands.get(v) || 0, score));
  };
  // 1) بعد S/N: أقوى دليل
  for(const m of up.matchAll(/\bS\s*[\/\\|.]?\s*[NMI1]\s*[:.;,\-]?\s*([A-Z0-9][A-Z0-9\-\/]{5,23})/g)) add(m[1], 100); // I أو 1 أحيانًا تُقرأ بدل N
  // 2) كلمة S/N وحدها في السطر والرقم في السطر التالي
  lines.forEach((ln, i) => {
    if(/\bS\s*[\/\\|.]?\s*[NM]\s*[:.;,\-]?\s*$/i.test(ln) && lines[i + 1]) add(lines[i + 1].toUpperCase().split(/\s+/)[0], 95);
  });
  // 3) سطر يحتوي الرقم وحده (غالبًا تحت الكود بار في الموديلات التي لا تكتب S/N)
  lines.forEach((ln, i) => {
    const U = ln.toUpperCase().replace(/\s+/g, '');
    if(/^[A-Z0-9\-\/]{8,24}$/.test(U) && /\d/.test(U) && !modelRe.test(U)){
      const mixed = /[A-Z]/.test(U);
      add(U, (mixed ? 80 : 65) + (i > 0 ? 5 : 0));
    }
  });
  // 4) أي رمز مختلط بحروف وأرقام داخل النص (أدنى أولوية)
  for(const m of up.matchAll(/\b[A-Z0-9][A-Z0-9\-\/]{7,23}\b/g)){
    const v = m[0];
    if(modelRe.test(v)) continue;
    add(v, 30 + (/[A-Z]/.test(v) && /\d/.test(v) ? 10 : 0) + (v.length >= 10 && v.length <= 16 ? 5 : 0));
  }
  const serials = [...cands.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]);
  return { model, serials };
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
    const isLabel = doc.kind === 'cam_label' || doc.kind === 'rec_label';
    const w = isLabel ? await ocrGetLatin() : await ocrGetWorker();
    ocrStatus('جاري القراءة...');
    const src = await ocrPrep(doc.dataUrl, isLabel ? 2400 : 2000);
    const { data } = await w.recognize(src);
    let labelRaw = data.text || '';
    if(isLabel){
      // قراءة ثانية بوضع "كتلة نص" لالتقاط الرقم المكتوب أسفل الشفرة
      await w.setParameters({ tessedit_pageseg_mode: '6' });
      const r2 = await w.recognize(src);
      labelRaw += '\n' + (r2.data.text || '');
      await w.setParameters({ tessedit_pageseg_mode: '11' });
    }
    // ملصقات الكاميرات: تبقى كما هي (لاتينية ورموز)، والوثائق الأخرى تُحوَّل أرقامها العربية
    const text = isLabel ? labelRaw : normDigits(data.text || '');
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
    const lease = findLeaseInfo(text);
    const rcAddr = findRcAddress(text);
    ocrFillOptions(document.getElementById('ocr-start'), dates, 'اختر التاريخ');
    ocrFillOptions(document.getElementById('ocr-end'), dates, 'اختر التاريخ');
    if(lease.start) document.getElementById('ocr-start').value = lease.start;
    if(lease.end) document.getElementById('ocr-end').value = lease.end;
    document.getElementById('ocr-months').value = lease.months;
    document.getElementById('ocr-lease-addr').value = lease.address;
    document.getElementById('ocr-rc-addr').value = rcAddr;
    if(doc.kind === 'ownership') document.getElementById('ocr-lease-addr').value = lease.address;
    const nin = findNin(text);
    const info = [];
    if(mrz && (mrz.surname || mrz.given)) info.push(`الاسم بالحروف اللاتينية (من المنطقة الآلية): ${mrz.surname} ${mrz.given}`);
    if(mrz && mrz.expiry) info.push(`تاريخ الانتهاء: ${mrz.expiry.split('-').reverse().join('/')}`);
    if(nin) info.push(`رقم التعريف الوطني (18 رقم): ${nin}`);
    document.getElementById('ocr-info').textContent = info.join(' | ');
    if(isLabel){
      // الملصق المحفوظ سابقًا يُعرض بمعلوماته المحفوظة، لا بقراءة جديدة قد تختلف
      // المطابقة بالرقم التسلسلي لا بالصورة فقط: أي صورة لنفس الملصق تعيد الربط بسجله
      const L = labelsObj(), fresh = parseLabel(text);
      const hit = fresh.serials.find(x => L[x]);
      const rowOf = sn => (DB.equip || []).some(e => String(e.serials || '').split('\n').map(nser).includes(nser(sn)));
      const prev = (L[hit] && rowOf(hit) && L[hit]) || (Object.values(L).find(l => l.docId === doc.id && rowOf(l.serial)) || null);
      const P = prev ? { model: prev.model || '', serials: [prev.serial], prev: true } : fresh;
      document.getElementById('ocr-model').value = P.model;
      document.getElementById('ocr-brand').value = prev ? (prev.brand || '') : detectBrand(text);
      document.getElementById('ocr-serials').value = P.serials[0] || '';
      setTimeout(() => { if(OCR.cur && OCR.cur.id === doc.id) labelApplyNow(); }, 0);
      ocrStatus(P.prev
        ? `هذا الملصق مسجل مسبقًا بالرقم ${prev.serial}، والمعلومات المعروضة هي المحفوظة. عدّل ما يلزم ثم اضغط تعبئة لتحديثه.`
        : P.serials.length
        ? `الرقم الأرجح: ${P.serials[0]}` + (P.serials.length > 1 ? ` | بدائل: ${P.serials.slice(1, 4).join('، ')}` : '') + '. راجعه قبل الإضافة، وعدّله إن لزم.'
        : 'لم يُعثر على رقم تسلسلي واضح. أدخله يدويًا، أو صحح النص المستخرج أدناه.');
    }
    ocrShowGroup(doc.kind);
    if(!isLabel) ocrStatus(dates.length
      ? 'تمت القراءة. راجع كل قيمة قبل التعبئة، فالقراءة من الصور قد تخطئ.'
      : 'تمت القراءة ولم يُعثر على تاريخ. أدخل القيم يدويًا أو صحح النص.');
    // التعبئة تلقائية بعد القراءة، وتبقى كل قيمة قابلة للتعديل ومسجلة في سجل التغييرات
    if(!isLabel){
      const filled = ocrApply();
      if(filled) ocrStatus(`تمت تعبئة ${filled} حقل تلقائيًا من القراءة. راجع كل قيمة وعدّلها إن لزم الأمر، وكل تعديل يمكن التراجع عنه.`);
    }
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
/* إضافة الملصق المقروء إلى الجدول مباشرة (تُستدعى بعد القراءة وعند زر التعبئة) */
function labelApplyNow(){
    const serial = nser((document.getElementById('ocr-serials').value.split('\n').map(x => nser(x)).filter(Boolean))[0]);
    if(!serial) return flash('لا يوجد رقم تسلسلي لإضافته');
    const model = document.getElementById('ocr-model').value.trim();
    const brand = document.getElementById('ocr-brand').value;
    const kind = OCR.cur.kind === 'rec_label' || /XVR|NVR|DVR/i.test(model) ? 'rec' : 'cam';
    const des = kind === 'rec' ? 'XVR' : 'كاميرا مراقبة';
    const L = labelsObj();
    if(model && !(DB.models || []).includes(model)) DB.models = [...(DB.models || []), model];
    const byDoc = Object.values(L).find(l => l.docId === OCR.cur.id && l.serial !== serial);
    if(byDoc){
      if(!confirm(`هذا الملصق مسجل بالرقم ${byDoc.serial}.\nهل تريد تصحيحه إلى ${serial}؟`)) return flash('لم يُغيَّر الرقم');
      renameSerial(byDoc.serial, serial);
    }
    const existing = L[serial];
    // الرقم موجود في جدول المعدات؟ إن حُذف التجهيز من الجدول يُعاد إضافته عند القراءة
    const rowHas = (DB.equip || []).find(e => String(e.serials || '').split('\n').map(nser).includes(serial));
    if(existing && rowHas){
      const same = existing.des === des && existing.brand === brand && existing.model === model;
      if(same) return flash(`الرقم ${serial} مسجل بنفس المعلومات، ولا يوجد تغيير`);
      const ok = confirm(`الرقم ${serial} مسجل مسبقًا بملصق (${existing.des || ''} - ${existing.brand || 'بدون علامة'} ${existing.model || ''}).\n\nهل تريد تعديل معلوماته المرتبطة بهذا الملصق بالقراءة الجديدة (${des} - ${brand || 'بدون علامة'} ${model})؟`);
      if(!ok) return flash('لم يُعدَّل الملصق المسجل');
      updateLabelEquip(serial, { kind, des, brand, model, docId: OCR.cur.id });
      refreshModelList(); save(); bindAll(); renderEquip(); renderChecks();
      return flash(`عُدّل الملصق المرتبط بالرقم ${serial}`);
    }
    if(rowHas){
      // التجهيز موجود بلا ملصق: نربطه بالملصق دون إنشاء تجهيز ثانٍ
      updateLabelEquip(serial, { kind, des, brand, model, docId: OCR.cur.id });
      refreshModelList(); save(); bindAll(); renderEquip(); renderChecks();
      return flash(`رُبط الملصق بالرقم ${serial} الموجود في التجهيزات`);
    }
    // لا يوجد تجهيز بهذا الرقم (ربما حُذف): نعيد إضافته مباشرة ونحدّث سجل الملصق
    L[serial] = { serial, kind, des, brand, model, docId: OCR.cur.id, created: new Date().toISOString() };
    addEquip({ des, brand, model, serials: serial });
    refreshModelList(); save(); bindAll(); renderEquip(); renderChecks();
    return flash(`أُضيف التجهيز المرتبط بالملصق الرقم ${serial}`);
    refreshModelList(); save(); bindAll(); renderEquip(); renderChecks();
    return flash(`أُضيف التجهيز المرتبط بالملصق الرقم ${serial}`);
}

function ocrApply(){
  let n = 0;
  if(OCR.cur && (OCR.cur.kind === 'cam_label' || OCR.cur.kind === 'rec_label')) return labelApplyNow();
  const fields = {
    'ocr-last': 'client.last_name', 'ocr-first': 'client.first_name',
    'ocr-father': 'client.father', 'ocr-mother': 'client.mother',
    'ocr-fr-last': 'client.name_fr_last', 'ocr-fr-first': 'client.name_fr_first',
    'ocr-nid': 'client.nid', 'ocr-birth': 'client.birth_date', 'ocr-issue': 'client.nid_date',
    'ocr-start': 'client.lease_start', 'ocr-end': 'client.lease_end', 'ocr-months': 'client.lease_months',
    'ocr-lease-addr': 'client.lease_address', 'ocr-rc-addr': 'client.rc_address', 'ocr-rc': 'client.rc_number'
  };
  for(const [id, path] of Object.entries(fields)){
    const el = document.getElementById(id);
    if(el.closest('label').classList.contains('hidden')) continue;
    const v = el.value.trim();
    if(v){ auditSet(path, v); n++; }
  }
  const kind = OCR.cur && OCR.cur.kind;
  if(kind === 'lease'){ auditSet('client.lease_type', 'عقد إيجار'); }
  if(kind === 'ownership'){ auditSet('client.lease_type', 'عقد ملكية'); }
  if(!n) return flash('لا توجد قيم لتعبئتها');
  save(); bindAll(); renderChecks();
  flash(`تمت تعبئة ${n} حقل(ول) في بيانات الزبون`);
  return n;
}
document.getElementById('ocr-apply').addEventListener('click', () => ocrApply());
document.getElementById('ocr-close').addEventListener('click', () => {
  document.getElementById('ocr-panel').classList.add('hidden');
});
