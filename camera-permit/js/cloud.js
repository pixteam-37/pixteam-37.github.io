/* ============================================================
   الحفظ التلقائي في مجلد Google Drive على الحاسوب (اختياري، بدون حساب ولا إعداد سحابي)
   - على الحاسوب (Chrome أو Edge): تختار مرة واحدة مجلد Drive المتزامن
     (يظهر في جهازك بعد تثبيت "Google Drive for desktop")، فيحفظ البرنامج فيه نسخة تلقائيًا.
   - على أي جهاز آخر يربط مجلد Drive نفسه، فتصله البيانات بعد المزامنة.
   - على الهاتف: تُحفظ البيانات على الهاتف فقط، مع إمكانية التصدير اليدوي.
   ============================================================ */
const CLOUD_FILE = 'permit-data.json';
const CLOUD_DELAY_MS = 5000;
const CLOUD_LAST_KEY = 'permit-cloud-last';
const CLOUD_SUPPORTED = typeof window.showDirectoryPicker === 'function';

const cloud = { dir: null, timer: null, busy: false, pending: false, lastSync: '' };

function cloudStatus(msg){
  const el = document.getElementById('cloud-status');
  if(el) el.textContent = msg;
}

// تخزين مقبض المجلد في IndexedDB (لا يُحفظ في localStorage)
function cloudDB(){
  return new Promise((resolve, reject)=>{
    const r = indexedDB.open('permit-cloud', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function cloudStore(value){
  const db = await cloudDB();
  return new Promise((resolve, reject)=>{
    const t = db.transaction('kv', 'readwrite');
    if(value === undefined) t.objectStore('kv').delete('dir'); else t.objectStore('kv').put(value, 'dir');
    t.oncomplete = () => resolve(); t.onerror = () => reject(t.error);
  });
}
async function cloudLoadHandle(){
  const db = await cloudDB();
  return new Promise((resolve, reject)=>{
    const r = db.transaction('kv').objectStore('kv').get('dir');
    r.onsuccess = () => resolve(r.result || null); r.onerror = () => reject(r.error);
  });
}

async function cloudChooseFolder(){
  if(!CLOUD_SUPPORTED){ cloudStatus('هذا الخيار متاح على Chrome أو Edge في الحاسوب. على الهاتف تُحفظ البيانات على الهاتف، ويمكنك تصدير نسخة يدويًا.'); return; }
  try{
    const dir = await window.showDirectoryPicker({ id: 'permit-drive', mode: 'readwrite' });
    cloud.dir = dir;
    await cloudStore(dir);
    cloudRefreshUI();
    // إن وُجد ملف أحدث من هذا الجهاز نقترح الاستعادة
    const remote = await cloudReadRemote();
    if(remote && remote.savedAt && (!cloud.lastSync || remote.savedAt > cloud.lastSync)){
      if(confirm('يوجد في هذا المجلد نسخة أحدث من آخر حفظ على هذا الجهاز. هل تريد استعادتها؟')){ await cloudApply(remote); return; }
    }
    await cloudUpload();
  }catch(e){
    if(e && e.name === 'AbortError') return;
    cloudStatus('تعذر اختيار المجلد: ' + e.message);
  }
}

async function cloudEnsurePermission(){
  if(!cloud.dir) return false;
  const opts = { mode: 'readwrite' };
  if((await cloud.dir.queryPermission(opts)) === 'granted') return true;
  return (await cloud.dir.requestPermission(opts)) === 'granted';
}

async function cloudReadRemote(){
  try{
    const fh = await cloud.dir.getFileHandle(CLOUD_FILE);
    return JSON.parse(await (await fh.getFile()).text());
  }catch{ return null; }
}

async function cloudSnapshot(){
  const docs = await idbAll();
  const { log, ...rest } = DB;
  return JSON.stringify({ app: 'camera-permit', savedAt: new Date().toISOString(), db: rest, docs, log: DB.log || [] });
}

async function cloudUpload(){
  if(!cloud.dir) return;
  if(cloud.busy){ cloud.pending = true; return; }
  cloud.busy = true;
  try{
    if(!(await cloudEnsurePermission())){ cloudStatus('لم تُمنح إذن الكتابة في المجلد. اضغط "إعادة تفعيل الحفظ".'); return; }
    cloudStatus('جارٍ الحفظ في مجلد Drive...');
    const body = await cloudSnapshot();
    const fh = await cloud.dir.getFileHandle(CLOUD_FILE, { create: true });
    const w = await fh.createWritable();
    await w.write(body);
    await w.close();
    cloud.lastSync = JSON.parse(body).savedAt;
    localStorage.setItem(CLOUD_LAST_KEY, cloud.lastSync);
    cloudStatus('محفوظ في مجلد Drive · ' + new Date().toLocaleTimeString('ar'));
  }catch(e){
    cloudStatus('لم يُحفظ في Drive: ' + e.message + '. البيانات محفوظة على هذا الجهاز.');
  }finally{
    cloud.busy = false;
    if(cloud.pending){ cloud.pending = false; cloudUpload(); }
  }
}

// يُستدعى بعد كل حفظ محلي، ولا يفعل شيئًا إن لم يُختر مجلد
function cloudTouch(){
  if(!cloud.dir) return;
  clearTimeout(cloud.timer);
  cloud.timer = setTimeout(cloudUpload, CLOUD_DELAY_MS);
}

async function cloudApply(data){
  const oldLog = DB.log || [];
  const file = new File([JSON.stringify(data)], 'cloud-restore.json', { type: 'application/json' });
  const input = document.getElementById('file-import');
  const dt = new DataTransfer(); dt.items.add(file);
  input.files = dt.files;
  input.dispatchEvent(new Event('change'));
  cloud.lastSync = data.savedAt;
  localStorage.setItem(CLOUD_LAST_KEY, cloud.lastSync);
  cloudStatus('تمت استعادة البيانات من مجلد Drive.');
  return oldLog;
}

async function cloudRestoreNow(){
  if(!cloud.dir) return;
  if(!(await cloudEnsurePermission())) { cloudStatus('لم تُمنح إذن القراءة. اضغط "إعادة تفعيل الحفظ".'); return; }
  const remote = await cloudReadRemote();
  if(!remote){ cloudStatus('لا يوجد ملف بيانات في هذا المجلد بعد.'); return; }
  if(!confirm('سيتم استبدال البيانات الموجودة على هذا الجهاز بالنسخة من مجلد Drive. هل تريد المتابعة؟')) return;
  await cloudApply(remote);
}

async function cloudForget(){
  cloud.dir = null;
  clearTimeout(cloud.timer);
  await cloudStore(undefined);
  cloudRefreshUI();
  cloudStatus('أوقفت الحفظ في Drive. البيانات تبقى على هذا الجهاز.');
}

async function cloudReactivate(){
  if(!cloud.dir) return;
  if(await cloudEnsurePermission()){ cloudStatus('تم تفعيل الحفظ في Drive.'); await cloudUpload(); }
}

function cloudRefreshUI(){
  const on = !!cloud.dir;
  document.getElementById('cloud-in').hidden = on || !CLOUD_SUPPORTED;
  document.getElementById('cloud-out').hidden = !on;
  document.getElementById('cloud-react').hidden = !on;
  document.getElementById('cloud-up').disabled = !on;
  document.getElementById('cloud-down').disabled = !on;
}

async function initCloud(){
  if(!document.getElementById('cloud-in')) return;
  document.getElementById('cloud-in').addEventListener('click', cloudChooseFolder);
  document.getElementById('cloud-out').addEventListener('click', cloudForget);
  document.getElementById('cloud-react').addEventListener('click', cloudReactivate);
  document.getElementById('cloud-up').addEventListener('click', ()=>{ clearTimeout(cloud.timer); cloudUpload(); });
  document.getElementById('cloud-down').addEventListener('click', cloudRestoreNow);
  document.addEventListener('visibilitychange', ()=>{
    if(document.visibilityState === 'hidden' && cloud.dir && cloud.timer){ clearTimeout(cloud.timer); cloudUpload(); }
  });
  cloud.lastSync = localStorage.getItem(CLOUD_LAST_KEY) || '';
  if(CLOUD_SUPPORTED){
    try{ cloud.dir = await cloudLoadHandle(); }catch{ cloud.dir = null; }
  }
  cloudRefreshUI();
  if(!CLOUD_SUPPORTED) cloudStatus('البيانات محفوظة على هذا الجهاز. الحفظ التلقائي في Drive متاح على الحاسوب (Chrome أو Edge).');
  else if(cloud.dir){
    const ok = (await cloud.dir.queryPermission({ mode: 'readwrite' })) === 'granted';
    cloudStatus(ok ? 'الحفظ التلقائي في مجلد Drive مفعّل.' : 'اضغط "إعادة تفعيل الحفظ" للسماح للبرنامج بالكتابة في المجلد.');
  }
  else cloudStatus('البيانات محفوظة على هذا الجهاز. لتفعيل الحفظ في Drive اختر مجلد Drive المتزامن على الحاسوب.');
}
