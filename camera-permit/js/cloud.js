/* ============================================================
   الحساب والحفظ في Google Drive (اختياري)
   - الوضع الافتراضي "ضيف": يعمل البرنامج ويحفظ على هذا الجهاز فقط.
   - تسجيل الدخول بحساب Google يُنشئ مجلدًا في Drive لذلك الحساب،
     ويُحفظ فيه نسخة كاملة تلقائيًا بعد كل تغيير.
   - تسجيل الخروج يعيد البرنامج إلى وضع الضيف، والبيانات تبقى على الجهاز.
   - الصلاحية المطلوبة drive.file فقط: يرى البرنامج ملفاته هو، لا باقي ملفات Drive.
   ============================================================ */
// معرّف العميل من Google Cloud (إعداد يقوم به مالك البرنامج مرة واحدة).
const CLOUD_CLIENT_ID = '';
const CLOUD_FOLDER = 'بيانات تراخيص الكاميرات';
const CLOUD_FILE = 'permit-data.json';
const CLOUD_SCOPE = 'https://www.googleapis.com/auth/drive.file email';
const CLOUD_DELAY_MS = 15000;
const CLOUD_LAST_KEY = 'permit-cloud-last';
const CLOUD_EMAIL_KEY = 'permit-cloud-email';

const cloud = { token: null, email: '', folderId: null, fileId: null, timer: null, busy: false, pending: false, remoteAt: '', lastSync: '' };

function cloudStatus(msg){
  const el = document.getElementById('cloud-status');
  if(el) el.textContent = msg;
}

function cloudLoadGIS(){
  if(window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
  return new Promise((resolve, reject)=>{
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = resolve;
    s.onerror = ()=>reject(new Error('تعذر الاتصال بخدمة Google. تحقق من الإنترنت.'));
    document.head.appendChild(s);
  });
}

async function cloudApi(url, opts = {}){
  const r = await fetch(url, Object.assign({}, opts, {
    headers: Object.assign({ Authorization: 'Bearer ' + cloud.token }, opts.headers || {})
  }));
  if(r.status === 401){ cloud.token = null; throw new Error('انتهت الجلسة، سجّل الدخول مجددًا.'); }
  if(!r.ok) throw new Error('خطأ من Google (' + r.status + ')');
  return r;
}

async function cloudSignIn(){
  if(!CLOUD_CLIENT_ID){ cloudStatus('الحفظ السحابي غير مفعّل بعد في هذه النسخة من البرنامج. يعمل البرنامج حاليًا كضيف.'); return; }
  try{
    await cloudLoadGIS();
    cloudStatus('جارٍ فتح نافذة Google...');
    const tokenResp = await new Promise((resolve, reject)=>{
      const client = google.accounts.oauth2.initTokenClient({
        client_id: CLOUD_CLIENT_ID,
        scope: CLOUD_SCOPE,
        callback: r => r.error ? reject(new Error(r.error)) : resolve(r),
        error_callback: e => reject(new Error(e.type || 'أُلغي تسجيل الدخول'))
      });
      client.requestAccessToken({ prompt: '' });
    });
    cloud.token = tokenResp.access_token;
    const info = await (await cloudApi('https://www.googleapis.com/oauth2/v3/userinfo')).json();
    cloud.email = info.email || '';
    localStorage.setItem(CLOUD_EMAIL_KEY, cloud.email);
    await cloudFindFiles();
    cloudRefreshUI();
    if(cloud.remoteAt && (!cloud.lastSync || cloud.remoteAt > cloud.lastSync)){
      cloudStatus('متصل بـ ' + cloud.email + '. توجد نسخة أحدث في Drive.');
      if(confirm('توجد نسخة أحدث في Google Drive لهذا الحساب. هل تريد استعادتها على هذا الجهاز؟')){
        await cloudRestore(true);
        return;
      }
    }
    // حساب جديد أو نسخة الجهاز أحدث: نرفع البيانات الحالية الآن
    await cloudUpload();
  }catch(e){
    cloudStatus('تعذر تسجيل الدخول: ' + e.message);
  }
}

function cloudSignOut(){
  if(cloud.token && window.google && google.accounts) google.accounts.oauth2.revoke(cloud.token, ()=>{});
  cloud.token = null; cloud.email = ''; cloud.folderId = null; cloud.fileId = null;
  localStorage.removeItem(CLOUD_EMAIL_KEY);
  clearTimeout(cloud.timer);
  cloudRefreshUI();
  cloudStatus('تم تسجيل الخروج. أنت الآن تعمل كضيف، والبيانات محفوظة على هذا الجهاز فقط.');
}

// يبحث عن مجلد البيانات، وينشئه إن لم يكن موجودًا
async function cloudFindFiles(){
  const fq = encodeURIComponent(`name='${CLOUD_FOLDER}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
  const folders = await (await cloudApi(`https://www.googleapis.com/drive/v3/files?q=${fq}&spaces=drive&fields=files(id)`)).json();
  if(folders.files && folders.files[0]) cloud.folderId = folders.files[0].id;
  else {
    const made = await (await cloudApi('https://www.googleapis.com/drive/v3/files', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: CLOUD_FOLDER, mimeType: 'application/vnd.google-apps.folder' })
    })).json();
    cloud.folderId = made.id;
  }
  const ff = encodeURIComponent(`name='${CLOUD_FILE}' and '${cloud.folderId}' in parents and trashed=false`);
  const files = await (await cloudApi(`https://www.googleapis.com/drive/v3/files?q=${ff}&spaces=drive&fields=files(id,modifiedTime)`)).json();
  const f = (files.files || [])[0];
  cloud.fileId = f ? f.id : null;
  cloud.remoteAt = f ? f.modifiedTime : '';
}

async function cloudSnapshot(){
  const docs = await idbAll();
  const { log, ...rest } = DB;
  return JSON.stringify({ app: 'camera-permit', savedAt: new Date().toISOString(), db: rest, docs, log: DB.log || [] });
}

async function cloudUpload(){
  if(!cloud.token) return;
  if(cloud.busy){ cloud.pending = true; return; }
  cloud.busy = true;
  try{
    cloudStatus('جارٍ الحفظ في Drive...');
    const body = await cloudSnapshot();
    if(!cloud.folderId || !cloud.fileId) await cloudFindFiles();
    if(!cloud.fileId){
      const created = await (await cloudApi('https://www.googleapis.com/drive/v3/files', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: CLOUD_FILE, mimeType: 'application/json', parents: [cloud.folderId] })
      })).json();
      cloud.fileId = created.id;
    }
    const r = await (await cloudApi(`https://www.googleapis.com/upload/drive/v3/files/${cloud.fileId}?uploadType=media&fields=modifiedTime`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body
    })).json();
    cloud.remoteAt = r.modifiedTime;
    cloud.lastSync = new Date().toISOString();
    localStorage.setItem(CLOUD_LAST_KEY, cloud.lastSync);
    cloudStatus('محفوظ في Drive (' + cloud.email + ') · ' + new Date().toLocaleTimeString('ar'));
  }catch(e){
    cloudStatus('لم يُحفظ في Drive: ' + e.message + '. البيانات محفوظة على هذا الجهاز.');
  }finally{
    cloud.busy = false;
    if(cloud.pending){ cloud.pending = false; cloudUpload(); }
  }
}

// يُستدعى بعد كل حفظ محلي، ولا يفعل شيئًا في وضع الضيف
function cloudTouch(){
  if(!cloud.token) return;
  clearTimeout(cloud.timer);
  cloud.timer = setTimeout(cloudUpload, CLOUD_DELAY_MS);
}

async function cloudRestore(skipConfirm){
  if(!cloud.token) return;
  if(!skipConfirm && !confirm('سيتم استبدال البيانات الموجودة على هذا الجهاز بنسخة Drive. هل تريد المتابعة؟')) return;
  try{
    await cloudFindFiles();
    if(!cloud.fileId){ cloudStatus('لا توجد نسخة في Drive لهذا الحساب بعد.'); return; }
    const text = await (await cloudApi(`https://www.googleapis.com/drive/v3/files/${cloud.fileId}?alt=media`)).text();
    const file = new File([text], 'cloud-restore.json', { type: 'application/json' });
    const input = document.getElementById('file-import');
    const dt = new DataTransfer(); dt.items.add(file);
    input.files = dt.files;
    input.dispatchEvent(new Event('change'));
    cloud.lastSync = new Date().toISOString();
    localStorage.setItem(CLOUD_LAST_KEY, cloud.lastSync);
    cloudStatus('تمت استعادة البيانات من Drive.');
  }catch(e){
    cloudStatus('تعذرت الاستعادة: ' + e.message);
  }
}

function cloudRefreshUI(){
  const on = !!cloud.token;
  document.getElementById('cloud-in').hidden = on;
  document.getElementById('cloud-out').hidden = !on;
  document.getElementById('cloud-up').disabled = !on;
  document.getElementById('cloud-down').disabled = !on;
}

function initCloud(){
  if(!document.getElementById('cloud-in')) return;
  document.getElementById('cloud-in').addEventListener('click', cloudSignIn);
  document.getElementById('cloud-out').addEventListener('click', cloudSignOut);
  document.getElementById('cloud-up').addEventListener('click', ()=>{ clearTimeout(cloud.timer); cloudUpload(); });
  document.getElementById('cloud-down').addEventListener('click', ()=>cloudRestore(false));
  document.addEventListener('visibilitychange', ()=>{
    if(document.visibilityState === 'hidden' && cloud.token && cloud.timer){ clearTimeout(cloud.timer); cloudUpload(); }
  });
  cloud.lastSync = localStorage.getItem(CLOUD_LAST_KEY) || '';
  cloudRefreshUI();
  cloudStatus('أنت تعمل كضيف: البيانات محفوظة على هذا الجهاز فقط. سجّل الدخول بحساب Google لحفظها في Drive تلقائيًا.');
}
