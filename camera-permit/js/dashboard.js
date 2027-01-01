/* الصفحة الرئيسية: إحصائيات تُحسب من ملفات الزبائن المحفوظة على هذا الجهاز */
const HOME_MONTHS = ['جانفي','فيفري','مارس','أفريل','ماي','جوان','جويلية','أوت','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const homeN = n => (n > 0 && n < 10) ? '0' + n : String(n); // الأرقام الأحادية تُكتب بصفر: 04

const HOME_ICONS = {
  home:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  org:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  registry:'<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5"/><path d="M16 5a3 3 0 010 6M18 15c2 .5 3 2.500 3 5"/>',
  client:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  docs:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 13h6M9 17h6"/>',
  equip:'<path d="M3 7h12v10H3z"/><path d="M15 11l6-3v8l-6-3"/>',
  plan:'<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  location:'<path d="M12 21s-7-6-7-12a7 7 0 0114 0c0 6-7 12-7 12z"/><circle cx="12" cy="9" r="2.500"/>',
  forms:'<path d="M7 9V3h10v6M7 17H4v-8h16v8h-3"/><path d="M7 14h10v7H7z"/>',
  proforma:'<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  catalog:'<path d="M3 12V3h9l9 9-9 9z"/><circle cx="8" cy="8" r="1.500"/>',
  log:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
  backup:'<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>'
};
const homeSvg = k => `<svg class="ln" viewBox="0 0 24 24" aria-hidden="true">${HOME_ICONS[k] || ''}</svg>`;

function homeStats(){
  const now = new Date();
  const months = [...Array(6)].map((_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1); return { y: d.getFullYear(), m: d.getMonth(), n: 0 }; });
  const s = { clients: 0, complete: 0, pctSum: 0, camIn: 0, camOut: 0, cams: 0, recs: 0, value: 0, billed: 0, months, sites: {}, recent: [], leases: [] };
  Object.entries(DB.records || {}).forEach(([id, r]) => {
    const c = r.client || {}, pr = clientProgressOf(r);
    s.clients++; s.pctSum += pr.pct; if(!pr.missing.length) s.complete++;
    (r.plans || []).forEach(f => (f.items || []).forEach(i => { if(i.t === 'cam_in') s.camIn++; else if(i.t === 'cam_out') s.camOut++; }));
    (r.equip || []).forEach(e => { if(eqIsRec(e)) s.recs += eqQty(e); else if(/كامير|camera/i.test(e.des || '')) s.cams += Math.max(eqQty(e), String(e.serials || '').split('\n').filter(x => x.trim()).length); });
    const pf = r.proforma || {};
    const total = (pf.items || []).reduce((a, it) => a + (Number(it.qty) || 0) * (Number(it.pu) || 0), 0) * (1 + (Number(pf.tva) || 0) / 100);
    if(total > 0){ s.value += total; s.billed++; }
    const d = new Date(r.created || r.updated || Date.now());
    const mo = months.find(x => x.y === d.getFullYear() && x.m === d.getMonth()); if(mo) mo.n++;
    const kind = c.site_type || 'غير محدد'; s.sites[kind] = (s.sites[kind] || 0) + 1;
    s.recent.push({ id, name: clientLabel(r), pct: pr.pct, updated: r.updated || r.created || '' });
    const st = leaseStatus(c); if(st && (st.cls === 'bad' || st.cls === 'warn')) s.leases.push({ id, name: clientLabel(r), st });
  });
  s.recent.sort((a, b) => b.updated.localeCompare(a.updated));
  s.avg = s.clients ? Math.round(s.pctSum / s.clients) : 0;
  return s;
}

function renderHome(){
  const box = document.getElementById('p-home');
  if(!box) return;
  const s = homeStats(), month = s.months[5].n, max = Math.max(1, ...s.months.map(m => m.n));
  const head = (kicker, title, go) => `<div class="hc-head"><div><small>${kicker}</small><h3>${title}</h3></div>${go ? `<button type="button" class="hc-go" data-go="${go}" title="فتح" aria-label="فتح ${title}">↖</button>` : ''}</div>`;
  const R = 52, C = 2 * Math.PI * R;
  const camMax = Math.max(1, s.camIn + s.camOut);
  const meter = (label, n, of) => `<div class="hm"><span>${label}</span><b>${homeN(n)}</b><i><em style="width:${Math.round(n / of * 100)}%"></em></i></div>`;
  const sites = Object.entries(s.sites).sort((a, b) => b[1] - a[1]).slice(0, 5);
  box.innerHTML = `
  <div class="home-top">
    <div><h2>نظرة عامة</h2><p>متابعة الزبائن والملفات والتجهيزات</p></div>
    <div class="home-actions">
      <input id="home-q" type="search" placeholder="ابحث عن زبون..." autocomplete="off">
      <button type="button" id="home-new">＋ زبون جديد</button>
    </div>
  </div>
  <div id="home-found" class="home-found"></div>
  <div class="bento">
    <article class="hc hc-wide">${head('كل الملفات', 'الزبائن', 'registry')}
      <div class="hc-row"><div class="hc-big" data-count="${s.clients}">${homeN(s.clients)}</div><div class="hc-sub"><small>هذا الشهر</small><b>${homeN(month)}</b></div></div>
      <div class="hbars" role="img" aria-label="الزبائن الجدد في آخر ستة أشهر">${s.months.map((m, i) => `<div class="hbar${i === 5 ? ' cur' : ''}" tabindex="0" data-tip="${HOME_MONTHS[m.m]} ${m.y}: ${homeN(m.n)} زبون جديد"><i style="height:${Math.max(6, Math.round(m.n / max * 100))}%"></i><span>${HOME_MONTHS[m.m]}</span></div>`).join('')}</div>
    </article>
    <article class="hc hc-accent">${head('حسب المعدات', 'كاميرات المراقبة', 'equip')}
      <div class="hc-big" data-count="${s.cams}">${homeN(s.cams)}</div>
      <div class="hc-foot">أجهزة التسجيل: <b>${homeN(s.recs)}</b></div>
    </article>
    <article class="hc">${head('متوسط الإنجاز', 'اكتمال الملفات', 'registry')}
      <div class="ring" data-tip="${homeN(s.complete)} من ${homeN(s.clients)} ملفًا مكتمل">
        <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${R}" class="rt"/><circle cx="60" cy="60" r="${R}" class="rv" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - s.avg / 100)}" style="--c:${C}"/></svg>
        <b>${s.avg}%</b>
      </div>
      <div class="hc-foot">ملفات مكتملة: <b>${homeN(s.complete)}</b> من <b>${homeN(s.clients)}</b></div>
    </article>
    <article class="hc">${head('فواتير الزبائن الحالية', 'قيمة الفواتير', 'proforma')}
      <div class="hc-money"><b data-money="${s.value}">${money(s.value)}</b><small>دج</small></div>
      <div class="hc-foot">زبائن لهم فاتورة: <b>${homeN(s.billed)}</b></div>
    </article>
    <article class="hc">${head('حسب المخططات', 'توزيع الكاميرات', 'plan')}
      ${meter('داخلية', s.camIn, camMax)}${meter('خارجية', s.camOut, camMax)}
    </article>
    <article class="hc">${head('حسب نوع المكان', 'أماكن التركيب', 'registry')}
      ${sites.length ? sites.map(([k, n]) => meter(esc(k), n, s.clients)).join('') : '<p class="hc-empty">لا توجد بيانات بعد</p>'}
    </article>
    <article class="hc hc-wide">${head('آخر ما عملت عليه', 'أحدث الزبائن', 'registry')}
      ${s.recent.length ? `<ul class="hl">${s.recent.slice(0, 5).map(r => `<li><button type="button" data-open="${r.id}"><span class="av">${esc((r.name || '؟').trim().charAt(0))}</span><span class="nm">${esc(r.name)}</span><i><em style="width:${r.pct}%"></em></i><b>${r.pct}%</b></button></li>`).join('')}</ul>` : '<p class="hc-empty">لا يوجد زبائن بعد. اضغط "زبون جديد" للبدء</p>'}
    </article>
    <article class="hc hc-full">${head('تحتاج متابعة', 'تنبيهات العقود', 'registry')}
      ${s.leases.length ? `<ul class="hl">${s.leases.slice(0, 5).map(a => `<li><button type="button" data-open="${a.id}"><span class="av ${a.st.cls}">!</span><span class="nm">${esc(a.name)}<small>${esc(a.st.msg)}</small></span></button></li>`).join('')}</ul>` : '<p class="hc-empty">✓ لا توجد عقود منتهية أو قريبة من الانتهاء</p>'}
    </article>
  </div>`;
  homeCountUp(box);
}

/* العدّ التصاعدي للأرقام الكبيرة */
function homeCountUp(box){
  if(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  box.querySelectorAll('[data-count],[data-money]').forEach(el => {
    const isMoney = el.dataset.money !== undefined, to = Number(isMoney ? el.dataset.money : el.dataset.count), t0 = performance.now();
    const step = t => {
      const k = Math.min(1, (t - t0) / 800), v = to * (1 - Math.pow(1 - k, 3));
      el.textContent = isMoney ? money(k < 1 ? Math.round(v) : to) : homeN(Math.round(v));
      if(k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

/* أيقونات خطية للمظهر العصري، وتبقى الرموز الملونة في الكلاسيكي (تُستدعى بعد بناء القائمة) */
function homeNavIcons(){
  document.querySelectorAll('#nav button[data-page] .ico').forEach(i => {
    i.innerHTML = `<span class="em">${i.textContent}</span>${homeSvg(i.parentElement.dataset.page)}`;
  });
}

(function(){
  const box = document.getElementById('p-home');
  if(!box) return;
  const tip = document.createElement('div'); tip.id = 'home-tip'; tip.hidden = true; document.body.appendChild(tip);
  const showTip = (el) => {
    const r = el.getBoundingClientRect();
    tip.textContent = el.dataset.tip; tip.hidden = false;
    tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px';
    tip.style.top = Math.max(8, r.top - tip.offsetHeight - 8) + 'px';
  };
  ['pointerover','focusin','click'].forEach(ev => box.addEventListener(ev, e => { const el = e.target.closest('[data-tip]'); if(el) showTip(el); }));
  ['pointerout','focusout'].forEach(ev => box.addEventListener(ev, e => { if(e.target.closest('[data-tip]')) tip.hidden = true; }));
  window.addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });
  // الإضاءة تتبع المؤشر فوق البطاقة
  box.addEventListener('pointermove', e => {
    const c = e.target.closest('.hc'); if(!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
  });
  box.addEventListener('click', async e => {
    const open = e.target.closest('[data-open]'), go = e.target.closest('[data-go]');
    if(open){ await openClient(open.dataset.open); show('client'); window.scrollTo(0, 0); }
    else if(go){ show(go.dataset.go); window.scrollTo(0, 0); }
    else if(e.target.closest('#home-new')) document.getElementById('reg-new').click();
  });
  box.addEventListener('input', e => {
    if(e.target.id !== 'home-q') return;
    const q = e.target.value.trim().toLowerCase(), out = document.getElementById('home-found');
    if(!q){ out.innerHTML = ''; return; }
    const hits = Object.entries(DB.records || {}).filter(([, r]) => {
      const c = r.client || {};
      return [clientLabel(r), c.name_fr_first, c.name_fr_last, c.site_name, c.phone].join(' ').toLowerCase().includes(q);
    }).slice(0, 8);
    out.innerHTML = hits.length ? hits.map(([id, r]) => `<button type="button" class="sec sm" data-open="${id}">${esc(clientLabel(r))}</button>`).join('') : '<span class="note">لا يوجد زبون بهذا الاسم</span>';
  });
})();
