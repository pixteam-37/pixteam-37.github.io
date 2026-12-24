/* سجل علامات الكاميرات والأجهزة الرائجة وبلد منشأ كل علامة كما يُكتب في الاستمارات.
   عند اختيار العلامة يُملأ بلد المنشأ تلقائيًا. (بلد المنشأ الفعلي قد يختلف حسب الموديل، فراجعه عند الحاجة) */
const BRANDS = [
  { name: 'Dahua', origin: 'P.R.C' },
  { name: 'Hikvision', origin: 'P.R.C' },
  { name: 'Uniview (UNV)', origin: 'P.R.C' },
  { name: 'Reolink', origin: 'P.R.C' },
  { name: 'Ezviz', origin: 'P.R.C' },
  { name: 'Imou', origin: 'P.R.C' },
  { name: 'Tiandy', origin: 'P.R.C' },
  { name: 'Milesight', origin: 'P.R.C' },
  { name: 'TP-Link (Tapo)', origin: 'P.R.C' },
  { name: 'Hanwha Vision', origin: 'Corée du Sud' },
  { name: 'Axis', origin: 'Suède' },
  { name: 'Bosch', origin: 'Allemagne' },
  { name: 'Mobotix', origin: 'Allemagne' },
  { name: 'Panasonic', origin: 'Japon' },
  { name: 'Sony', origin: 'Japon' },
  { name: 'Vivotek', origin: 'Taïwan' },
  { name: 'Honeywell', origin: 'États-Unis' },
  { name: 'Pelco', origin: 'États-Unis' },
  { name: 'Amcrest', origin: 'États-Unis' },
  { name: 'Avigilon', origin: 'Canada' },
  { name: 'Lorex', origin: 'Canada' },
  { name: 'Samsung', origin: 'Corée du Sud' },
  { name: 'Autre marque chinoise', origin: 'P.R.C' },
  { name: 'Autre marque', origin: '' }
];
const BRAND_BY = Object.fromEntries(BRANDS.map(b => [b.name, b]));
/* XVR أو أي جهاز تسجيل */
function eqIsRec(e){ return /XVR|NVR|DVR|جهاز تسجيل/i.test(e.des || ''); }
/* القسم والقسم الفرعي ثابتان: "ج" و"الأول" للكاميرات، وفارغان لجهاز التسجيل */
function eqSection(e){ return eqIsRec(e) ? '' : 'ج'; }
function eqSub(e){ return eqIsRec(e) ? '' : 'الأول'; }
function eqOrigin(e){ return (BRAND_BY[e.brand] && BRAND_BY[e.brand].origin) || e.origin || ''; }
function eqModel(e){ return [e.brand, e.model].filter(Boolean).join(' '); }

/* التعرف على العلامة من نص الملصق أو الموديل (يمكن تغييرها يدويًا) */
function detectBrand(text){
  const t = String(text || '').toUpperCase();
  const rules = [
    [/DAHUA|DH[-\s]?[A-Z]{2,}/, 'Dahua'], [/HIKVISION|HIK|DS-[0-9A-Z]/, 'Hikvision'],
    [/UNIVIEW|UNV[-\s]/, 'Uniview (UNV)'], [/REOLINK/, 'Reolink'], [/EZVIZ/, 'Ezviz'],
    [/IMOU/, 'Imou'], [/TIANDY/, 'Tiandy'], [/MILESIGHT/, 'Milesight'], [/TP-?LINK|TAPO/, 'TP-Link (Tapo)'],
    [/HANWHA/, 'Hanwha Vision'], [/SAMSUNG|SRD-|SRN-/, 'Samsung'], [/AXIS/, 'Axis'], [/BOSCH/, 'Bosch'],
    [/MOBOTIX/, 'Mobotix'], [/PANASONIC/, 'Panasonic'], [/SONY/, 'Sony'], [/VIVOTEK/, 'Vivotek'],
    [/HONEYWELL/, 'Honeywell'], [/PELCO/, 'Pelco'], [/AMCREST/, 'Amcrest'], [/AVIGILON/, 'Avigilon'], [/LOREX/, 'Lorex']
  ];
  const hit = rules.find(([re]) => re.test(t));
  return hit ? hit[1] : '';
}
