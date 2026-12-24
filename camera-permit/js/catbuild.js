/* ============================================================
   منشئ الأصناف: تختار العائلة (مثل جهاز تسجيل XVR)، ثم خيارات كل خطوة
   (عدد القنوات، الدقة، السلسلة...)، فيُكتب الاسم بالعربية والفرنسية تلقائيًا،
   ثم تضع السعر وتضيفه إلى قائمة الأسعار.
   العائلات والخيارات قابلة للتعديل والإضافة والحذف.
   الأسعار لا تُحسب هنا: تُدخلها أنت.
   ============================================================ */

/* كل خيار: [الاسم بالعربية، الاسم بالفرنسية]. الخطوة اختيارية إن كانت optional */
const CAT_FAM_SEED = [
  { ar: 'جهاز تسجيل XVR', fr: 'Enregistreur XVR', steps: [
    { ar: 'عدد القنوات', fr: '', optional: false, opts: [['4 قنوات','4 voies'],['8 قنوات','8 voies'],['16 قناة','16 voies'],['32 قناة','32 voies']] },
    { ar: 'الدقة', fr: '', optional: false, opts: [['2MP','2MP'],['4K','4K'],['5MP','5MP']] },
    { ar: 'السلسلة', fr: '', optional: true, opts: [['Cooper','Cooper'],['i3','i3']] }
  ]},
  { key: 'nvr', ar: 'جهاز تسجيل NVR', fr: 'Enregistreur NVR', steps: [
    { ar: 'عدد القنوات', fr: '', optional: false, opts: [['4 قنوات','4 voies'],['8 قنوات','8 voies'],['16 قناة','16 voies'],['32 قناة','32 voies']] },
    { ar: 'الدقة', fr: '', optional: false, opts: [['2MP','2MP'],['4K','4K'],['5MP','5MP'],['8MP','8MP']] },
    { ar: 'السلسلة', fr: '', optional: true, opts: [['Cooper','Cooper'],['i3','i3']] }
  ]},
  { ar: 'جهاز تسجيل DVR', fr: 'Enregistreur DVR', steps: [
    { ar: 'عدد القنوات', fr: '', optional: false, opts: [['4 قنوات','4 voies'],['8 قنوات','8 voies'],['16 قناة','16 voies']] },
    { ar: 'الدقة', fr: '', optional: false, opts: [['1MP','1MP'],['2MP','2MP']] }
  ]},
  { ar: 'كاميرا مراقبة HDTV', fr: 'Caméra de surveillance HDTV', steps: [
    { ar: 'المكان', fr: '', optional: false, opts: [['داخلية','intérieure'],['خارجية','extérieure']] },
    { ar: 'الدقة', fr: '', optional: false, opts: [['2MP','2MP'],['4MP','4MP'],['5MP','5MP']] },
    { ar: 'السلسلة', fr: '', optional: true, opts: [['Cooper','Cooper'],['Lite','Lite'],['Pro','Pro'],['Ultra','Ultra']] }
  ]},
  { ar: 'كاميرا IP', fr: 'Caméra IP', steps: [
    { ar: 'المكان', fr: '', optional: false, opts: [['داخلية','intérieure'],['خارجية','extérieure']] },
    { ar: 'الدقة', fr: '', optional: false, opts: [['2MP','2MP'],['4MP','4MP'],['5MP','5MP'],['4K','4K']] },
    { ar: 'السلسلة', fr: '', optional: true, opts: [['Cooper','Cooper'],['Lite','Lite'],['Pro','Pro'],['Ultra','Ultra']] }
  ]},
  { ar: 'كاميرا سبيد دوم', fr: 'Caméra Speed Dome', steps: [
    { ar: 'الدقة', fr: '', optional: true, opts: [['2MP','2MP'],['5MP','5MP']] }
  ]},
  { ar: 'كاميرا عين السمكة 360°', fr: 'Caméra fish-eye 360°', steps: [
    { ar: 'الدقة', fr: '', optional: true, opts: [['2MP','2MP'],['5MP','5MP']] }
  ]},
  { ar: 'كاميرا زوم PTZ', fr: 'Caméra zoom PTZ', steps: [
    { ar: 'قوة الزوم', fr: '', optional: false, opts: [['زوم 10x','zoom 10x'],['زوم 20x','zoom 20x'],['زوم 30x','zoom 30x']] }
  ]},
  { ar: 'قرص صلب', fr: 'Disque dur', steps: [
    { ar: 'النوع', fr: '', optional: false, opts: [['HDD','HDD'],['SSD','SSD']] },
    { ar: 'السعة', fr: '', optional: false, opts: [['500 GB','500 GB'],['1 TB','1 TB'],['2 TB','2 TB'],['3 TB','3 TB'],['4 TB','4 TB'],['6 TB','6 TB'],['8 TB','8 TB']] }
  ]},
  { ar: 'سويتش', fr: 'Switch', steps: [
    { ar: 'النوع', fr: '', optional: false, opts: [['PoE','PoE'],['بدون PoE','sans PoE']] },
    { ar: 'عدد المنافذ', fr: '', optional: true, opts: [['4 منافذ','4 ports'],['8 منافذ','8 ports'],['16 منفذ','16 ports']] }
  ]},
  { ar: 'كابل كوكسيال', fr: 'Câble coaxial', steps: [
    { ar: 'المكان', fr: '', optional: false, opts: [['داخلي','intérieur'],['خارجي','extérieur']] },
    { ar: 'الطول', fr: '', optional: false, opts: [['1 متر','1 m'],['100 متر','100 m'],['300 متر','300 m'],['500 متر','500 m']] }
  ]},
  { ar: 'بلوك تغذية', fr: "Bloc d'alimentation", steps: [
    { ar: 'عدد القنوات', fr: '', optional: false, opts: [['4 قنوات','4 voies'],['9 قنوات','9 voies'],['18 قناة','18 voies']] }
  ]},
  { key: 'balun', ar: 'بيانسي BNC', fr: 'Balun BNC', legacy: ['بيانسي (Balun)'], steps: [
    { ar: 'النوع', fr: '', optional: false, opts: [['إنسيرتر','Inserter'],['أفيس','À vis']] }
  ]},
  { key: 'dc', ar: 'فيش DC', fr: 'Fiche DC', steps: [
    { ar: 'النوع', fr: '', optional: false, opts: [['ذكر (Mâle)','Mâle'],['أنثى (Femelle)','Femelle']] }
  ]},
  { key: 'cabinet', ar: 'خزانة Armoire', fr: 'Armoire', steps: [
    { ar: 'الحجم', fr: '', optional: false, opts: [['2U','2U'],['4U','4U'],['6U','6U'],['9U','9U'],['12U','12U'],['18U','18U'],['22U','22U'],['42U','42U']] }
  ]},
  { ar: 'تيب تمديد الكاميرا', fr: "Tube d'extension caméra", steps: [
    { ar: 'الطول', fr: '', optional: false, opts: [['10 سم','10 cm'],['20 سم','20 cm'],['50 سم','50 cm'],['100 سم','100 cm'],['120 سم','120 cm']] },
    { ar: 'طريقة التركيب', fr: '', optional: true, opts: [['من السقف','au plafond'],['من الجنب','latéral']] }
  ]},
  { ar: 'شاشة مراقبة', fr: 'Écran de surveillance', steps: [
    { ar: 'القياس', fr: '', optional: false, opts: [['15 بوصة','15 pouces'],['17 بوصة','17 pouces'],['22 بوصة','22 pouces'],['32 بوصة','32 pouces'],['43 بوصة','43 pouces']] }
  ]}
];

const CB = { fam: 0, picks: null, customVal: {} };
/* ترتيب العائلات في القائمة: أجهزة التسجيل، ثم الكاميرات، ثم التغذية، ثم الإضافات الأخرى.
   العائلات التي أضفتها أنت تأتي في الآخر بترتيب إضافتها */
const CAT_ORDER = ['جهاز تسجيل XVR','جهاز تسجيل NVR','جهاز تسجيل DVR','كاميرا مراقبة HDTV','كاميرا IP','كاميرا سبيد دوم',
  'كاميرا عين السمكة 360°','كاميرا زوم PTZ','بلوك تغذية','قرص صلب','سويتش','كابل كوكسيال','بيانسي BNC',
  'تيب تمديد الكاميرا','فيش DC','خزانة Armoire','شاشة مراقبة'];
function ensureCatFam(){
  if(!Array.isArray(DB.catFam) || !DB.catFam.length) DB.catFam = JSON.parse(JSON.stringify(CAT_FAM_SEED));
  // تحديث مرة واحدة: إضافة العائلات الجديدة وتصحيح المعدّل، مع الإبقاء على ما أضفته أنت
  if((DB.catFamVer || 0) < 4){
    CAT_FAM_SEED.forEach(seed => {
      const cp = JSON.parse(JSON.stringify(seed));
      const hit = (seed.key && DB.catFam.find(g => g.key === seed.key)) || DB.catFam.find(g => g.ar === seed.ar || (seed.legacy || []).includes(g.ar));
      if(hit){ Object.assign(hit, cp, { key: seed.key }); }
      else DB.catFam.push(Object.assign(cp, { key: seed.key || ('s' + uid()) }));
    });
    DB.catFamVer = 4;
  }
  // v6: إصلاح اسم جهاز التسجيل XVR الذي تغيّر بالخطأ إلى "شاشة مراقبة"
  if((DB.catFamVer || 0) < 6){
    DB.catFam.forEach(g => {
      if(g.ar === 'شاشة مراقبة' && g.steps[0] && g.steps[0].ar === 'عدد القنوات'){
        g.ar = 'جهاز تسجيل XVR'; g.fr = 'Enregistreur XVR';
      }
    });
    DB.catFamVer = 6;
  }
  // v7: تصحيح الدقات والسلاسل حسب كتالوج Dahua (تمت مراجعته في المواقع الرسمية)
  if((DB.catFamVer || 0) < 7){
    const RES_XVR = [['2MP','2MP'],['4MP','4MP'],['5MP','5MP'],['4K','4K']];
    const RES_NVR = [['2MP','2MP'],['4MP','4MP'],['5MP','5MP'],['4K','4K']];
    const RES_CAM = [['2MP','2MP'],['4MP','4MP'],['5MP','5MP'],['4K','4K']];
    const RES_IP = [['2MP','2MP'],['4MP','4MP'],['5MP','5MP'],['4K','4K'],['12MP','12MP']];
    const SER_CAM = [['Cooper','Cooper'],['Lite','Lite'],['Pro','Pro'],['Ultra','Ultra']];
    const SER_XVR = [['Cooper','Cooper'],['i3','i3']];
    // إصلاح ما أفسده دمج سابق: عائلة XVR استُبدلت بخطوات شاشة المراقبة
    DB.catFam.forEach(g => {
      if(g.ar === 'شاشة مراقبة' && !g.steps.some(x => x.ar === 'القياس')){
        const xvr = JSON.parse(JSON.stringify(CAT_FAM_SEED[0])); Object.assign(g, xvr, { key: g.key });
      }
    });
    if(!DB.catFam.some(g => g.ar === 'جهاز تسجيل XVR')) DB.catFam.unshift(JSON.parse(JSON.stringify(CAT_FAM_SEED[0])));
    const setStep = (g, name, opts) => g.steps.filter(x => x.ar === name).forEach(x => { x.opts = JSON.parse(JSON.stringify(opts)); });
    DB.catFam.forEach(g => {
      if(g.ar === 'جهاز تسجيل XVR'){ setStep(g, 'الدقة', RES_XVR); setStep(g, 'السلسلة', SER_XVR); }
      if(g.ar === 'جهاز تسجيل NVR'){ setStep(g, 'الدقة', RES_NVR); }
      if(g.ar === 'كاميرا مراقبة HDTV'){ setStep(g, 'الدقة', RES_CAM); setStep(g, 'السلسلة', SER_CAM); }
      if(g.ar === 'كاميرا IP'){ setStep(g, 'الدقة', RES_IP); setStep(g, 'السلسلة', SER_CAM); }
      if(g.ar === 'كاميرا سبيد دوم' || g.ar === 'كاميرا عين السمكة 360°'){ setStep(g, 'الدقة', RES_CAM); }
    });
    DB.catFamVer = 7;
  }
  // v8: إصلاح العائلة المكررة "شاشة مراقبة" (كانت XVR)، وتثبيت الدقات والسلاسل، وترتيب أولي واحد
  if((DB.catFamVer || 0) < 8){
    const mons = DB.catFam.filter(g => g.ar === 'شاشة مراقبة');
    if(mons.length >= 2) Object.assign(mons[0], JSON.parse(JSON.stringify(CAT_FAM_SEED[0])), { key: 'xvr' });
    if(!DB.catFam.some(g => g.ar === 'جهاز تسجيل XVR')) DB.catFam.unshift(JSON.parse(JSON.stringify(CAT_FAM_SEED[0])));
    const RES = { 'جهاز تسجيل XVR': [['2MP','2MP'],['4MP','4MP'],['5MP','5MP'],['4K','4K']], 'جهاز تسجيل NVR': [['2MP','2MP'],['4MP','4MP'],['5MP','5MP'],['4K','4K']],
      'كاميرا مراقبة HDTV': [['2MP','2MP'],['4MP','4MP'],['5MP','5MP'],['4K','4K']], 'كاميرا IP': [['2MP','2MP'],['4MP','4MP'],['5MP','5MP'],['4K','4K'],['12MP','12MP']],
      'كاميرا سبيد دوم': [['2MP','2MP'],['4MP','4MP'],['5MP','5MP'],['4K','4K']], 'كاميرا عين السمكة 360°': [['2MP','2MP'],['4MP','4MP'],['5MP','5MP'],['4K','4K']] };
    const SER = { 'جهاز تسجيل XVR': [['Cooper','Cooper'],['i3','i3']], 'كاميرا مراقبة HDTV': [['Cooper','Cooper'],['Lite','Lite'],['Pro','Pro'],['Ultra','Ultra']],
      'كاميرا IP': [['Cooper','Cooper'],['Lite','Lite'],['Pro','Pro'],['Ultra','Ultra']] };
    DB.catFam.forEach(g => {
      g.steps.forEach(x => {
        if(x.ar === 'الدقة' && RES[g.ar]) x.opts = JSON.parse(JSON.stringify(RES[g.ar]));
        if(x.ar === 'السلسلة' && SER[g.ar]) x.opts = JSON.parse(JSON.stringify(SER[g.ar]));
      });
    });
    const rank = g => { const i = CAT_ORDER.indexOf(g.ar); return i < 0 ? 999 : i; };
    DB.catFam.sort((a, b) => rank(a) - rank(b));
    DB.catFamVer = 8;
  }
  // v9: قوائم الدقات والسعات والأحجام محدّثة حسب مصادر Dahua وSeagate وغيرها؛ وإزالة العائلات المكررة
  if((DB.catFamVer || 0) < 9){
    const seen = new Set();
    DB.catFam = DB.catFam.filter(g => {
      if(!CAT_ORDER.includes(g.ar)) return true;
      if(seen.has(g.ar)) return false;
      seen.add(g.ar); return true;
    });
    const OPTS = {
      'كاميرا IP': { 'الدقة': [['2MP','2MP'],['4MP','4MP'],['5MP','5MP'],['6MP','6MP'],['4K','4K'],['12MP','12MP']] },
      'شاشة مراقبة': { 'القياس': [['15 بوصة','15 pouces'],['17 بوصة','17 pouces'],['22 بوصة','22 pouces'],['24 بوصة','24 pouces'],['27 بوصة','27 pouces'],['32 بوصة','32 pouces'],['43 بوصة','43 pouces'],['50 بوصة','50 pouces'],['55 بوصة','55 pouces'],['65 بوصة','65 pouces']] },
      'قرص صلب': { 'السعة': [['500 GB','500 GB'],['1 TB','1 TB'],['2 TB','2 TB'],['3 TB','3 TB'],['4 TB','4 TB'],['6 TB','6 TB'],['8 TB','8 TB'],['10 TB','10 TB'],['12 TB','12 TB'],['14 TB','14 TB'],['16 TB','16 TB'],['18 TB','18 TB'],['20 TB','20 TB']] },
      'بلوك تغذية': { 'عدد القنوات': [['4 قنوات','4 voies'],['8 قنوات','8 voies'],['9 قنوات','9 voies'],['16 قنوات','16 voies'],['18 قنوات','18 voies']] },
      'سويتش': { 'عدد المنافذ': [['8 منافذ','8 ports'],['10 منافذ','10 ports'],['12 منافذ','12 ports'],['16 منافذ','16 ports'],['24 منافذ','24 ports'],['48 منافذ','48 ports']] }
    };
    DB.catFam.forEach(g => {
      const o = OPTS[g.ar]; if(!o) return;
      g.steps.forEach(x => { if(o[x.ar]) x.opts = JSON.parse(JSON.stringify(o[x.ar])); });
    });
    DB.catFamVer = 9;
  }
  // v10: الكابل الكوكسيال: الأطوال 1 و100 و300 و500 متر فقط، والكمية تُحدد في الفاتورة
  if((DB.catFamVer || 0) < 10){
    DB.catFam.forEach(g => {
      if(g.ar !== 'كابل كوكسيال') return;
      g.steps.forEach(x => { if(x.ar === 'الطول') x.opts = [['1 متر','1 m'],['100 متر','100 m'],['300 متر','300 m'],['500 متر','500 m']]; });
    });
    DB.catFamVer = 10;
  }
  // v11: وحدات لكل خطوة، لتُضاف تلقائيًا إلى القيمة التي تكتبها يدويًا
  if((DB.catFamVer || 0) < 11){
    const U = {
      'جهاز تسجيل XVR|عدد القنوات': ['قنوات','voies'], 'جهاز تسجيل NVR|عدد القنوات': ['قنوات','voies'], 'جهاز تسجيل DVR|عدد القنوات': ['قنوات','voies'],
      'جهاز تسجيل XVR|الدقة': ['MP','MP'], 'جهاز تسجيل NVR|الدقة': ['MP','MP'], 'جهاز تسجيل DVR|الدقة': ['MP','MP'],
      'كاميرا مراقبة HDTV|الدقة': ['MP','MP'], 'كاميرا IP|الدقة': ['MP','MP'], 'كاميرا سبيد دوم|الدقة': ['MP','MP'], 'كاميرا عين السمكة 360°|الدقة': ['MP','MP'],
      'شاشة مراقبة|القياس': ['بوصة','pouces'], 'قرص صلب|السعة': ['TB','TB'], 'سويتش|عدد المنافذ': ['منافذ','ports'],
      'بلوك تغذية|عدد القنوات': ['قنوات','voies'], 'كابل كوكسيال|الطول': ['متر','m'], 'تيب تمديد الكاميرا|الطول': ['سم','cm'], 'خزانة Armoire|الحجم': ['U','U']
    };
    DB.catFam.forEach(g => g.steps.forEach(x => {
      const u = U[g.ar + '|' + x.ar];
      if(u && x.unitAr === undefined){ x.unitAr = u[0]; x.unitFr = u[1]; }
    }));
    DB.catFamVer = 11;
  }
  // v5: إضافة خطوة السلسلة (Cooper / Lite / Sire Pro) لكاميرات HDTV و IP إن لم تكن موجودة
  if((DB.catFamVer || 0) < 5){
    DB.catFam.forEach(g => {
      if(g.ar !== 'كاميرا مراقبة HDTV' && g.ar !== 'كاميرا IP') return;
      if(g.steps.some(s => s.ar === 'السلسلة')) return;
      g.steps.push(JSON.parse(JSON.stringify({ ar: 'السلسلة', fr: '', optional: true, opts: [['Cooper','Cooper'],['Lite','Lite'],['Pro','Pro'],['Ultra','Ultra']] })));
    });
    DB.catFamVer = 5;
  }
  DB.catFam.forEach((f, i) => { f.key = f.key || ('f' + i + uid()); });
}
function defaultPicks(f){ return f.steps.map(s => s.optional ? -1 : 0); }
/* يبني الاسم بالعربية والفرنسية من العائلة والخيارات المختارة */
/* القيمة المكتوبة يدويًا: تُضاف الوحدة تلقائيًا إن لم تكن القيمة تحتوي حروفًا (مثلًا 6 تصبح 6 MP) */
function optLabel(v, unit){
  v = String(v || '').trim();
  if(!v) return '';
  if(!unit || /[A-Za-z\u0600-\u06FF]/.test(v)) return v;
  return v + ' ' + unit;
}
function catNameFrom(f, picks){
  const ar = [f.ar], fr = [f.fr || f.ar];
  f.steps.forEach((s, i) => {
    if(picks[i] === -2){
      const v = (CB.customVal || {})[i];
      const la = optLabel(v, s.unitAr), lf = optLabel(v, s.unitFr || s.unitAr);
      if(la){ ar.push(la); fr.push(lf); }
      return;
    }
    const op = s.opts[picks[i]];
    if(picks[i] >= 0 && op){ ar.push(op[0]); fr.push(op[1]); }
  });
  return { ar: ar.join(' '), fr: fr.join(' ') };
}
function catPreviewHTML(f){
  const names = catNameFrom(f, CB.picks);
  return `<b>الاسم بالعربية:</b> ${esc(names.ar)}<br><b>الاسم في الفاتورة:</b> ${esc(names.fr)}`;
}

function renderCatBuilder(){
  const box = document.getElementById('cat-builder');
  if(!box) return;
  ensureCatFam();
  const fams = DB.catFam;
  CB.fam = Math.min(CB.fam || 0, fams.length - 1);
  const f = fams[CB.fam];
  if(!CB.picks || CB.picks.length !== f.steps.length) CB.picks = defaultPicks(f);
  const stepSel = f.steps.map((s, si) => `<div class="cb-step">
      <label>${esc(s.ar)} <select data-bs="${si}">${s.optional ? `<option value="-1" ${CB.picks[si] === -1 ? 'selected' : ''}>— بدون —</option>` : ''}
      ${s.opts.map(([a, b], oi) => `<option value="${oi}" ${CB.picks[si] === oi ? 'selected' : ''}>${esc(a)}</option>`).join('')}
      <option value="-2" ${CB.picks[si] === -2 ? 'selected' : ''}>✎ قيمة أخرى (اكتبها)...</option></select></label>
      ${CB.picks[si] === -2 ? `<span class="cb-cust"><input data-cust="${si}" value="${esc((CB.customVal || {})[si] || '')}" placeholder="مثلًا 6" style="width:110px"><button class="sec sm" data-addopt="${si}">حفظ هذا الخيار في القائمة</button></span>` : ''}
    </div>`).join('');
  const editor = fams.map((g, fi) => `
    <details class="cb-fam" data-fam="${fi}"><summary>${esc(g.ar)}</summary>
      <div class="cb-row"><button class="sec sm" data-mvf="${fi}:-1" ${fi === 0 ? 'disabled' : ''}>▲ قبل</button><button class="sec sm" data-mvf="${fi}:1" ${fi === fams.length - 1 ? 'disabled' : ''}>▼ بعد</button></div>
      <div class="cb-row"><label>الاسم بالعربية <input data-k="ar" value="${esc(g.ar)}"></label>
      <label>الاسم بالفرنسية <input data-k="fr" value="${esc(g.fr || '')}"></label>
      <button class="warn sm" data-delfam="${fi}">حذف العائلة</button></div>
      ${g.steps.map((s, si) => `<div class="cb-step-ed" data-step="${si}">
        <div class="cb-row"><label>الخطوة بالعربية <input data-k="sar" value="${esc(s.ar)}"></label>
        <label>بالفرنسية <input data-k="sfr" value="${esc(s.fr || '')}"></label>
        <label><input type="checkbox" data-k="optional" ${s.optional ? 'checked' : ''}> اختيارية</label>
        <label>الوحدة بالعربية <input data-k="sua" value="${esc(s.unitAr || '')}" style="width:90px"></label>
        <label>الوحدة بالفرنسية <input data-k="suf" value="${esc(s.unitFr || '')}" style="width:90px"></label>
        <button class="warn sm" data-delstep="${fi}:${si}">حذف الخطوة</button></div>
        <label>الخيارات (سطر لكل خيار: العربية | الفرنسية)<textarea data-k="opts" rows="${Math.max(3, s.opts.length)}">${esc(s.opts.map(([a, b]) => a + ' | ' + b).join('\n'))}</textarea></label>
      </div>`).join('')}
      <button class="sec sm" data-addstep="${fi}">إضافة خطوة</button>
    </details>`).join('');
  box.innerHTML = `
    <fieldset class="cb">
      <legend>إنشاء صنف من الخيارات</legend>
      <div class="cb-row"><label>العائلة <select data-bf>${fams.map((g, i) => `<option value="${i}" ${i === CB.fam ? 'selected' : ''}>${esc(g.ar)}</option>`).join('')}</select></label>
        <button class="sec sm" id="cb-addfam2">+ إضافة عائلة جديدة</button></div>
      <div class="cb-row">${stepSel}</div>
      <div class="cb-prev">${catPreviewHTML(f)}</div>
      <div class="cb-row"><label>السعر (DA) <input type="number" min="0" step="0.01" id="cb-price" style="width:140px" value="0"></label>
        <button id="cb-add">إضافة إلى قائمة الأسعار</button></div>
      <p class="note">إن كان الصنف موجودًا بنفس الاسم الفرنسي يُحدَّث سعره فقط.</p>
    </fieldset>
    <details class="cb-edit"><summary>تعديل العائلات والخيارات (إضافة وتعديل وحذف)</summary>
      ${editor}
      <div class="cb-row"><button class="sec" id="cb-addfam">إضافة عائلة جديدة</button></div>
    </details>`;
}

/* قراءة عائلة واحدة من محرر الخيارات */
function readCatFam(blk){
  const fi = +blk.dataset.fam;
  const g = DB.catFam[fi];
  g.ar = blk.querySelector(':scope > .cb-row [data-k=ar]').value.trim() || g.ar;
  g.fr = blk.querySelector(':scope > .cb-row [data-k=fr]').value.trim();
  g.steps = [...blk.querySelectorAll(':scope > .cb-step-ed')].map(sb => ({
    ar: sb.querySelector('[data-k=sar]').value.trim() || 'خطوة',
    fr: sb.querySelector('[data-k=sfr]').value.trim(),
    optional: sb.querySelector('[data-k=optional]').checked,
    unitAr: sb.querySelector('[data-k=sua]').value.trim(),
    unitFr: sb.querySelector('[data-k=suf]').value.trim(),
    opts: sb.querySelector('[data-k=opts]').value.split('\n').map(l => l.trim()).filter(Boolean)
      .map(l => { const [a, b] = l.split('|').map(x => x.trim()); return [a, b || a]; })
  }));
  CB.picks = null;
}

document.addEventListener('input', e => {
  if(e.target.dataset && e.target.dataset.cust !== undefined){
    CB.customVal[+e.target.dataset.cust] = e.target.value;
    const box = document.querySelector('#cat-builder .cb-prev');
    if(box) box.innerHTML = catPreviewHTML(DB.catFam[CB.fam]);
  }
});
document.addEventListener('change', e => {
  const box = e.target.closest && e.target.closest('#cat-builder');
  if(!box) return;
  if(e.target.dataset.bf !== undefined){ CB.fam = +e.target.value; CB.picks = null; return renderCatBuilder(); }
  if(e.target.dataset.bs !== undefined){ CB.picks[+e.target.dataset.bs] = +e.target.value; return renderCatBuilder(); }
  const blk = e.target.closest('[data-fam]');
  if(blk){ readCatFam(blk); save(); renderCatBuilder(); }
});
/* ترتيب الأصناف: الأسهم (للهاتف) والسحب بالمقبض (للحاسوب). الترتيب هو ترتيب الجدول نفسه */
function moveCatalog(from, to){
  if(to < 0 || to >= DB.catalog.length || from === to) return;
  auditMutate('catalog', () => {
    const [x] = DB.catalog.splice(from, 1); DB.catalog.splice(to, 0, x);
    DB.catalog.forEach((c, i) => c.rank = i + 1);
  });
  save(); renderCatalog(); renderCatalogSelect();
}
let CAT_DRAG = null;
document.addEventListener('dragstart', e => {
  if(e.target.dataset && e.target.dataset.handle !== undefined){ CAT_DRAG = +e.target.dataset.handle; e.dataTransfer.setData('text/plain', 'x'); }
});
document.addEventListener('dragover', e => {
  if(CAT_DRAG !== null && e.target.closest && e.target.closest('tr[data-dragidx]')) e.preventDefault();
});
document.addEventListener('drop', e => {
  const tr = e.target.closest && e.target.closest('tr[data-dragidx]');
  if(CAT_DRAG === null || !tr) return;
  e.preventDefault(); const from = CAT_DRAG; CAT_DRAG = null;
  moveCatalog(from, +tr.dataset.dragidx);
});
document.addEventListener('dragend', () => { CAT_DRAG = null; });

document.addEventListener('click', e => {
  const mv = e.target.closest && e.target.closest('[data-mvcat]');
  if(mv){ const [i, d] = mv.dataset.mvcat.split(':').map(Number); return moveCatalog(i, i + d); }
  const box = e.target.closest && e.target.closest('#cat-builder');
  if(!box) return;
  const t = e.target;
  if(t.id === 'cb-add'){
    ensureCatFam();
    const f = DB.catFam[CB.fam], names = catNameFrom(f, CB.picks);
    const price = Math.max(0, Number(document.getElementById('cb-price').value) || 0);
    const old = (DB.catalog || []).find(x => x.fr === names.fr);
    if(old){ auditMutate('catalog', () => { old.price = price; }); save(); renderCatalog(); return flash('الصنف موجود، حُدِّث سعره'); }
    auditMutate('catalog', () => DB.catalog.push({ id: uid(), ar: names.ar, fr: names.fr, price, rank: DB.catalog.length + 1, fam: f.key }));
    save(); renderCatalog(); flash('أُضيف الصنف إلى قائمة الأسعار');
    return;
  }
  if(t.id === 'cb-addfam' || t.id === 'cb-addfam2'){
    DB.catFam.push({ key: 'f' + uid(), ar: 'عائلة جديدة', fr: '', steps: [{ ar: 'الخيار', fr: '', optional: false, opts: [['خيار 1', 'option 1']] }] });
    CB.fam = DB.catFam.length - 1; CB.picks = null; save(); return renderCatBuilder();
  }
  if(t.dataset.addopt !== undefined){
    const si = +t.dataset.addopt, st = DB.catFam[CB.fam].steps[si];
    const v = String((CB.customVal || {})[si] || '').trim();
    const la = optLabel(v, st.unitAr), lf = optLabel(v, st.unitFr || st.unitAr);
    if(!la) return flash('اكتب القيمة أولًا');
    const key = x => String(x).replace(/\s+/g, '').toLowerCase();
    let idx = st.opts.findIndex(o => key(o[0]) === key(la));
    if(idx < 0){ st.opts.push([la, lf]); idx = st.opts.length - 1; }
    CB.picks[si] = idx; delete CB.customVal[si];
    save(); renderCatBuilder();
    return flash('حُفظ الخيار في القائمة، ويمكنك تعديله أو حذفه من قسم التعديل');
  }
  if(t.dataset.mvf !== undefined){
    const [fi, d] = t.dataset.mvf.split(':').map(Number), j = fi + d;
    if(j < 0 || j >= DB.catFam.length) return;
    [DB.catFam[fi], DB.catFam[j]] = [DB.catFam[j], DB.catFam[fi]];
    CB.fam = j; CB.picks = null; save(); return renderCatBuilder();
  }
  if(t.dataset.delfam !== undefined){
    if(!confirm('حذف هذه العائلة وخياراتها؟ الأصناف المضافة منها تبقى في قائمة الأسعار.')) return;
    DB.catFam.splice(+t.dataset.delfam, 1); CB.fam = 0; CB.picks = null; save(); return renderCatBuilder();
  }
  if(t.dataset.addstep !== undefined){
    const g = DB.catFam[+t.dataset.addstep];
    g.steps.push({ ar: 'خطوة جديدة', fr: '', optional: true, opts: [['خيار 1', 'option 1']] });
    CB.picks = null; save(); return renderCatBuilder();
  }
  if(t.dataset.delstep !== undefined){
    const [fi, si] = t.dataset.delstep.split(':').map(Number);
    if(!confirm('حذف هذه الخطوة وخياراتها؟')) return;
    DB.catFam[fi].steps.splice(si, 1); CB.picks = null; save(); return renderCatBuilder();
  }
});

/* ---------- الافتراضي والتفريغ ---------- */
/* الافتراضي المحفوظ: نسخة من الأصناف والعائلات، تُستعاد عند الطلب فقط */
function saveCatalogDefault(){
  ensureCatFam();
  const cat = (DB.catalog || []).map(({ ar, fr, price, rank, fam }) => ({ ar, fr, price, rank, fam }));
  DB.catDefault = { cat, fam: JSON.parse(JSON.stringify(DB.catFam)), at: new Date().toISOString() };
  save();
  flash(`حُفظت القائمة الحالية (${cat.length} صنف) كافتراضي`);
}
function loadCatalogDefault(){
  if(!DB.catDefault) return flash('لا يوجد افتراضي محفوظ بعد');
  auditMutate('catalog', () => {
    DB.catalog = DB.catDefault.cat.map((x, i) => Object.assign({}, x, { id: uid(), rank: x.rank || i + 1 }));
  });
  DB.catFam = JSON.parse(JSON.stringify(DB.catDefault.fam));
  CB.fam = 0; CB.picks = null;
  save(); renderCatalog(); renderCatalogSelect();
  flash('استُعيدت القائمة الافتراضية');
}
/* تفريغ الجدول كله دفعة واحدة. لا يعيد أي شيء تلقائيًا، والافتراضي المحفوظ يبقى كما هو */
function clearCatalog(){
  if(!(DB.catalog || []).length) return flash('الجدول فارغ أصلًا');
  auditMutate('catalog', () => { DB.catalog = []; });
  save(); renderCatalog(); renderCatalogSelect();
  flash('فُرّغ جدول الأصناف');
}

/* تأكيد بضغطتين بدل نافذة confirm: بعض المتصفحات المدمجة في التطبيقات والهواتف تمنع نافذة التأكيد فلا يحدث شيء */
function twoTap(btn, sureText, action){
  if(btn.dataset.armed === '1'){
    clearTimeout(btn._t); btn.dataset.armed = ''; btn.textContent = btn.dataset.label;
    return action();
  }
  btn.dataset.label = btn.dataset.label || btn.textContent;
  btn.dataset.armed = '1'; btn.textContent = sureText;
  btn._t = setTimeout(() => { btn.dataset.armed = ''; btn.textContent = btn.dataset.label; }, 5000);
  flash('اضغط الزر مرة أخرى خلال 5 ثوان للتأكيد');
}
