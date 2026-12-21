/* ============================================================
   الحفظ في Google Drive (اختياري)
   - يسجّل الدخول بحساب Google محدد تضبطه أنت في الإعدادات.
   - يحفظ نسخة كاملة (البيانات والصور والسجل) في ملف واحد داخل Drive.
   - يحفظ تلقائيًا بعد كل تغيير بفارق قصير.
   - يطلب صلاحية "drive.file" فقط: يرى البرنامج ملفاته هو، لا ملفات Drive الأخرى.
   ============================================================ */
const CLOUD_CFG_KEY = 'permit-cloud-cfg-v1';
const CLOUD_FILE = 'permit-data.json';
const CLOUD_SCOPE = 'https://www.googleapis.com/auth/drive.file email';
const CLOUD_DELAY_MS = 15000;

const cloud = { token: null, email: '', fileId: null, timer: null, busy: false, remoteAt: '', lastSync: '' };

function cloudCfg(){
  try { return JSON.parse(localStorage.getItem(CLOUD_CFG_KEY) || '{}'); } catch { return {}; }
}
function cloudSetCfg(c){ localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(c)); }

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
    s.onerror = ()=>reject(new Error('تعذر تحميل خدمة Google. تحقق من الاتصال بالإنترنت.'));
    document.head.appendChild(s);
  });
}

async function cloudApi(url, opts = {}){
  const r = await fetch(url, Object.assign({}, opts, {
    headers: Object.assign({ Authorization: 'Bearer ' + cloud.token }, opts.headers || {})
  }));
  if(r.status === 401){ cloud.token = null; throw new Error('انتهت الجلسة، اضغط "تسجيل الدخول" مجددًا.'); }
  if(!r.ok) throw new Error('خطأ من Google: ' + r.status);
  return r;
}

async function cloudSignIn(){
  const cfg = cloudCfg();
  if(!cfg.clientId || !cfg.email){ cloudStatus('أدخل معرّف العميل والبريد أولًا، ثم اضغط "حفظ الإعدادات".'); return; }
  try{
    await cloudLoadGIS();
    cloudStatus('جارٍ تسجيل الدخول...');
    const tokenResp = await new Promise((resolve, reject)=>{
      const client = google.accounts.oauth2.initTokenClient({
        client_id: cfg.clientId,
        scope: CLOUD_SCOPE,
        hint: cfg.email,
        callback: r => r.error ? reject(new Error(r.error)) : resolve(r),
        error_callback: e => reject(new Error(e.type || 'تم إلغاء الدخول'))
      });
      client.requestAccessToken({ prompt: '' });
    });
    cloud.token = tokenResp.access_token;
    // تحقق أن الحساب هو البريد المحدد فقط
    const info = await (await cloudApi('https://www.googleapis.com/oauth2/v3/userinfo')).json();
    if((info.email || '').toLowerCase() !== cfg.email.toLowerCase()){
      google.accounts.oauth2.revoke(cloud.token, ()=>{});
      cloud.token = null;
      cloudStatus('هذا الحساب ليس الحساب المحدد في الإعدادات. سجّل الدخول بالبريد الصحيح.');
      return;
    }
    cloud.email = info.email;
    await cloudFindFile();
    cloudStatus('متصل بـ ' + info.email + (cloud.remoteAt ? ' · آخر حفظ في السحابة: ' + new Date(cloud.remoteAt).toLocaleString('ar') : ' · لا توجد نسخة سحابية بعد'));
    cloudRefreshButtons();
    // إن كانت النسخة السحابية أحدث من هذا الجهاز، نقترح الاستعادة
    if(cloud.remoteAt && (!cloud.lastSync || cloud.remoteAt > cloud.lastSync)){
      if(confirm('توجد نسخة أحدث في Google Drive من آخر حفظ على هذا الجهاز. هل تريد استعادتها الآن؟')) await cloudRestore();
    }
  }catch(e){
    cloudStatus('تعذر الدخول: ' + e.message);
  }
}

function cloudSignOut(){
  if(cloud.token && window.google && google.accounts) google.accounts.oauth2.revoke(cloud.token, ()=>{});
  cloud.token = null; cloud.fileId = null; cloud.email = '';
  clearTimeout(cloud.timer);
  cloudStatus('تم تسجيل الخروج. البيانات محفوظة على هذا الجهاز كما هي.');
  cloudRefreshButtons();
}

async function cloudFindFile(){
  const q = encodeURIComponent(`name='${CLOUD_FILE}' and trashed=false`);
  const list = await (await cloudApi(`https://www.googleapis.com/drive/v3/files?q=${q}&spaces=drive&fields=files(id,modifiedTime)`)).json();
  const f = (list.files || [])[0];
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
    cloudStatus('جارٍ الحفظ في Google Drive...');
    const body = await cloudSnapshot();
    if(!cloud.fileId) await cloudFindFile();
    if(!cloud.fileId){
      const created = await (await cloudApi('https://www.googleapis.com/drive/v3/files', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: CLOUD_FILE, mimeType: 'application/json' })
      })).json();
      cloud.fileId = created.id;
    }
    const r = await (await cloudApi(`https://www.googleapis.com/upload/drive/v3/files/${cloud.fileId}?uploadType=media&fields=modifiedTime`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body
    })).json();
    cloud.remoteAt = r.modifiedTime;
    cloud.lastSync = new Date().toISOString();
    localStorage.setItem('permit-cloud-last', cloud.lastSync);
    cloudStatus('تم الحفظ في Google Drive · ' + new Date().toLocaleTimeString('ar'));
  }catch(e){
    cloudStatus('لم يُحفظ في السحابة: ' + e.message + ' (البيانات محفوظة على هذا الجهاز).');
  }finally{
    cloud.busy = false;
    if(cloud.pending){ cloud.pending = false; cloudUpload(); }
  }
}

// يُستدعى بعد كل حفظ محلي
function cloudTouch(){
  if(!cloud.token) return;
  clearTimeout(cloud.timer);
  cloud.timer = setTimeout(cloudUpload, CLOUD_DELAY_MS);
}

async function cloudRestore(){
  if(!cloud.token) return;
  if(!confirm('سيتم استبدال البيانات الموجودة على هذا الجهاز بالنسخة من Google Drive. هل تريد المتابعة؟')) return;
  try{
    await cloudFindFile();
    if(!cloud.fileId){ cloudStatus('لا توجد نسخة في Google Drive بعد.'); return; }
    const text = await (await cloudApi(`https://www.googleapis.com/drive/v3/files/${cloud.fileId}?alt=media`)).text();
    const file = new File([text], 'cloud-restore.json', { type: 'application/json' });
    const input = document.getElementById('file-import');
    const dt = new DataTransfer(); dt.items.add(file);
    input.files = dt.files;
    input.dispatchEvent(new Event('change'));
    cloud.lastSync = new Date().toISOString();
    localStorage.setItem('permit-cloud-last', cloud.lastSync);
    cloudStatus('تمت استعادة البيانات من Google Drive.');
  }catch(e){
    cloudStatus('تعذر الاستعادة: ' + e.message);
  }
}

function cloudSaveSettings(){
  const clientId = document.getElementById('cloud-client').value.trim();
  const email = document.getElementById('cloud-email').value.trim();
  if(!clientId || !email){ cloudStatus('أدخل معرّف العميل والبريد.'); return; }
  cloudSetCfg({ clientId, email });
  cloudStatus('تم حفظ الإعدادات. اضغط "تسجيل الدخول".');
}

function cloudRefreshButtons(){
  const on = !!cloud.token;
  document.getElementById('cloud-in').disabled = on;
  document.getElementById('cloud-out').disabled = !on;
  document.getElementById('cloud-up').disabled = !on;
  document.getElementById('cloud-down').disabled = !on;
}

function initCloud(){
  const cfg = cloudCfg();
  const c = document.getElementById('cloud-client');
  const e = document.getElementById('cloud-email');
  if(!c) return;
  c.value = cfg.clientId || '';
  e.value = cfg.email || '';
  cloud.lastSync = localStorage.getItem('permit-cloud-last') || '';
  document.getElementById('cloud-save').addEventListener('click', cloudSaveSettings);
  document.getElementById('cloud-in').addEventListener('click', cloudSignIn);
  document.getElementById('cloud-out').addEventListener('click', cloudSignOut);
  document.getElementById('cloud-up').addEventListener('click', ()=>{ clearTimeout(cloud.timer); cloudUpload(); });
  document.getElementById('cloud-down').addEventListener('click', cloudRestore);
  document.addEventListener('visibilitychange', ()=>{
    if(document.visibilityState === 'hidden' && cloud.token && cloud.timer){ clearTimeout(cloud.timer); cloudUpload(); }
  });
  cloudRefreshButtons();
}
