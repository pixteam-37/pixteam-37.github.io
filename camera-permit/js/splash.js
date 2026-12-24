/* ============================================================
   الشاشة الافتتاحية: الشعار واسم المحل وأرقام الهاتف وبصمة التطوير.
   تظهر مرة في كل جلسة (فتح للتطبيق في النافذة)، وتنتظر نقرة لتشغيل الصوت والدخول.
   الصوت مولّد داخل المتصفح (بدون ملفات خارجية). زر كتم دائم في الشريط العلوي.
   ============================================================ */
const SOUND_KEY = 'permit-sound';
let AC = null;
function soundOn(){
  const v = localStorage.getItem(SOUND_KEY);
  if(v === null) return !(window.innerWidth < 700); // افتراضيًا مكتوم على الهاتف
  return v === 'on';
}
function audioCtx(){
  if(!AC){ const C = window.AudioContext || window.webkitAudioContext; if(!C) return null; AC = new C(); }
  if(AC.state === 'suspended') AC.resume();
  return AC;
}
/* نغمة قصيرة بغلاف صوتي ناعم */
function tone(freq, start, dur, vol = 0.12, type = 'sine'){
  const a = audioCtx(); if(!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, a.currentTime + start);
  g.gain.setValueAtTime(0.0001, a.currentTime + start);
  g.gain.exponentialRampToValueAtTime(vol, a.currentTime + start + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + start + dur);
  o.connect(g); g.connect(a.destination);
  o.start(a.currentTime + start); o.stop(a.currentTime + start + dur + 0.05);
}
/* صوت الافتتاح: ارتفاع لطيف ثم رنين */
function playIntro(){
  if(!soundOn()) return;
  tone(330, 0, 0.5, 0.08, 'triangle'); tone(495, 0.12, 0.5, 0.07, 'triangle'); tone(660, 0.26, 0.9, 0.09, 'sine');
}
/* صوت الانتقال بين الأقسام: نقرة خفيفة جدًا */
function playTick(){
  if(!soundOn()) return;
  tone(880, 0, 0.06, 0.03, 'sine');
}
function splashBrandLines(){
  const o = DB.org || {};
  const phones = [o.company_phone].filter(x => String(x || '').trim());
  return { name: o.company || 'PixTeam', phones };
}
function splashShow(){
  const b = splashBrandLines();
  const el = document.createElement('div');
  el.id = 'splash';
  el.innerHTML = `
    <div class="sp-card">
      <img src="assets/pixteam-logo.png" alt="PixTeam" class="sp-logo">
      <div class="sp-name">${esc(b.name)}</div>
      ${b.phones.length ? `<div class="sp-phones">${b.phones.map(p => `<span dir="ltr">${esc(p)}</span>`).join(' · ')}</div>` : ''}
      <div class="sp-dev">تطوير وتصميم: PixTeam</div>
      <button id="sp-enter" class="sp-btn">اضغط للدخول</button>
    </div>`;
  document.body.appendChild(el);
  document.getElementById('sp-enter').addEventListener('click', () => {
    playIntro();
    el.classList.add('out');
    setTimeout(() => el.remove(), 600);
    sessionStorage.setItem('permit-splash-seen', '1');
  });
}
function splashInit(){
  if(sessionStorage.getItem('permit-splash-seen')) return;
  splashShow();
}
/* زر الكتم في الشريط العلوي */
function soundBtnInit(){
  const btn = document.getElementById('sound-btn');
  if(!btn) return;
  const paint = () => { btn.textContent = soundOn() ? '🔊 الصوت: مفعّل' : '🔇 الصوت: مكتوم'; };
  btn.addEventListener('click', () => { localStorage.setItem(SOUND_KEY, soundOn() ? 'off' : 'on'); paint(); if(soundOn()) playTick(); });
  paint();
}
