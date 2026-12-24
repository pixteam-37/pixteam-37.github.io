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
/* صوت الافتتاح (بروح صوت تشغيل الأجهزة): تصاعد نغمة منخفضة ثم وتر لامع يتلاشى ببطء */
function playIntro(){
  if(!soundOn()) return;
  const a = audioCtx(); if(!a) return;
  const t0 = a.currentTime;
  // تصاعد ترددي (تشغيل جهاز)
  const sw = a.createOscillator(), sg = a.createGain();
  sw.type = 'sawtooth'; sw.frequency.setValueAtTime(90, t0); sw.frequency.exponentialRampToValueAtTime(900, t0 + 1.1);
  sg.gain.setValueAtTime(0.0001, t0); sg.gain.exponentialRampToValueAtTime(0.05, t0 + 0.4); sg.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.3);
  const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(400, t0); lp.frequency.exponentialRampToValueAtTime(4000, t0 + 1.1);
  sw.connect(lp); lp.connect(sg); sg.connect(a.destination); sw.start(t0); sw.stop(t0 + 1.4);
  // وتر لامع متدرج بعد التصاعد
  [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
    const o = a.createOscillator(), g = a.createGain();
    o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.setValueAtTime(f, t0 + 0.9);
    g.gain.setValueAtTime(0.0001, t0 + 0.9);
    g.gain.exponentialRampToValueAtTime(0.06 / (i + 1), t0 + 1.0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.2);
    o.connect(g); g.connect(a.destination); o.start(t0 + 0.9); o.stop(t0 + 3.3);
  });
}
/* صوت خفيف عند تحريك المؤشر فوق زر */
function playHover(){
  if(!soundOn()) return;
  tone(1200, 0, 0.035, 0.012, 'sine');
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
/* صوت المؤشر على الأزرار (للأجهزة التي تعمل بالفأرة فقط) */
function hoverInit(){
  if(!window.matchMedia || !matchMedia('(hover: hover)').matches) return;
  let last = null;
  document.addEventListener('mouseover', e => {
    const t = e.target.closest && e.target.closest('button, .sec, .sm, #nav button');
    if(!t || t === last) return;
    last = t; playHover();
  });
  document.addEventListener('mouseout', e => { if(!e.relatedTarget || !(e.relatedTarget.closest && e.relatedTarget.closest('button'))) last = null; });
}
function splashInit(){
  if(sessionStorage.getItem('permit-splash-seen')) return;
  splashShow();
}
/* زر الكتم في الشريط العلوي */
function soundBtnInit(){
  hoverInit();
  const btn = document.getElementById('sound-btn');
  if(!btn) return;
  const paint = () => { btn.textContent = soundOn() ? '🔊 الصوت: مفعّل' : '🔇 الصوت: مكتوم'; };
  btn.addEventListener('click', () => { localStorage.setItem(SOUND_KEY, soundOn() ? 'off' : 'on'); paint(); if(soundOn()) playTick(); });
  paint();
}
