/* ============================================================
   قوالب الاستمارات للطباعة (تُستخدم DB و v() و esc() و fdate() من index.html)
   كل استمارة لها ترتيب أعمدتها الخاص كما في النموذج الأصلي.
   ============================================================ */

function head(){
  const o = DB.org;
  return `<div style="text-align:center;font-weight:bold;line-height:1.8;font-size:13px">
    الجمهورية الجزائرية الديمقراطية الشعبية<br>ولاية ${v(o.wilaya)}<br>${v(o.directorate)}</div>`;
}
function clientName(){ const c = DB.client; return [c.first_name, c.last_name].filter(Boolean).join(' ') || '…………'; }
function birthPlace(){ const c = DB.client; return `${fdate(c.birth_date)} بـ ${v(c.birth_commune)} ولاية ${v(c.birth_wilaya)}`; }
function idCard(){ const c = DB.client; return `بطاقة التعريف رقم ${v(c.nid)} الصادرة في ${fdate(c.nid_date)} بـ ${v(c.nid_commune)} ولاية ${v(c.nid_wilaya)}`; }
function idLine(){
  const c = DB.client;
  return `${v(clientName())} المولود(ة) في ${birthPlace()}، الجنسية ${v(c.nationality)}، ${idCard()}، ابن(ة) ${v(c.father)} و${v(c.mother)}`;
}
function signLine(label){
  const c = DB.client;
  return `<div class="sig">حرر بـ: <span class="ln">${v(c.sign_place)}</span> &nbsp;&nbsp; في: <span class="ln">${fdate(c.sign_date)}</span></div>` +
    `<div class="sig" style="text-align:left;padding-left:40px">(${label})</div>`;
}
function serialsHTML(e){ return esc(e.serials || '').replace(/\n/g, '<br>') || '&nbsp;'; }
/* صفوف فارغة إضافية لتمديد الجداول حسب الحاجة (من صفحة الاستمارات) */
function extraRows(cols){
  const n = Math.max(0, Math.min(30, parseInt(DB.extraRows) || 0));
  return Array(n).fill(`<tr>${'<td>&nbsp;</td>'.repeat(cols)}</tr>`).join('');
}
function emptyRow(cols){ return `<tr><td colspan="${cols}">&nbsp;</td></tr>`; }

/* ---------- 1) طلب رخصة استغلال تجهيزات حساسة ---------- */
function formUse(){
  const c = DB.client;
  const rows = DB.equip.map(e =>
    `<tr><td>${v(e.des)}</td><td>${v(e.model)}</td><td>${eqQty(e)}</td><td>${serialsHTML(e)}</td>` +
    `<td>${v(e.origin)}</td><td>${v(e.usage)}</td><td>${v(e.place)}</td></tr>`).join('');
  return `<div class="doc">${head()}
    <div class="t">طلب رخصة<br>استغلال تجهيزات حساسة</div>
    <div><span class="lbl">هوية الطالب<sup>(1)</sup>:</span> ${idLine()}</div>
    <div><span class="lbl">العنوان<sup>(2)</sup>:</span> ${v(c.address)}</div>
    <div><span class="lbl">المهنة أو النشاطات الممارسة:</span> ${v(c.profession)}${c.activity ? ' - ' + esc(c.activity) : ''}</div>
    <div>أطلب رخصة استغلال التجهيزات الحساسة المبينة أدناه:</div>
    <table><thead><tr>
      <th>تعيين التجهيزات</th><th>طبيعة التجهيزات (النوع والعلامة والنموذج)</th><th>الكمية</th>
      <th>الرقم التسلسلي أو رقم التسجيل<sup>(3)</sup></th><th>البلد المنشأ</th><th>استعمال التجهيزات شخصي أو مهني</th><th>مكان الاستعمال</th>
    </tr></thead>
    <tbody>${(rows + extraRows(7)) || emptyRow(7)}</tbody></table>
    ${signLine('إمضاء طالب الرخصة')}
    <div class="fn">1 - اذكر أسماء وألقاب أو الغرض الاجتماعي لطالب الرخصة.<br>
    2 - حدد العنوان الشخصي أو عنوان المقر الاجتماعي لطالب الرخصة.<br>
    3 - حدد الرقم التسلسلي لما الطلب يتعلق بالتجهيزات الحساسة المصنفة في القسم الفرعي 1 من القسم "ب" و القسم الفرعي 1 من القسم "ج".</div>
  </div>`;
}

/* ---------- 2) طلب رخصة اقتناء تجهيزات حساسة من السوق الوطنية ---------- */
function formBuy(){
  const c = DB.client;
  const rows = DB.equip.map(e =>
    `<tr><td>${v(e.des)}</td><td>${v(e.model)}</td><td>${v(e.section)}</td><td>${v(e.subsection)}</td><td>${eqQty(e)}</td></tr>`).join('');
  return `<div class="doc">${head()}
    <div class="t">طلب رخصة إقتناء تجهيزات حساسة<br>من السوق الوطنية</div>
    <div><span class="lbl">هوية الطلب<sup>(01)</sup>:</span> ${v(clientName())} ، بطاقة التعريف رقم ${v(c.nid)} الصادرة في ${fdate(c.nid_date)} بـ ${v(c.nid_commune)} ولاية ${v(c.nid_wilaya)}، ابن(ة) ${v(c.father)} و${v(c.mother)}</div>
    <div><span class="lbl">المولود في:</span> ${birthPlace()}</div>
    <div><span class="lbl">الجنسية:</span> ${v(c.nationality)}</div>
    <div><span class="lbl">العنوان<sup>(02)</sup>:</span> ${v(c.address)}</div>
    <div><span class="lbl">المهنة<sup>(03)</sup>:</span> ${v(c.profession)}</div>
    <div><span class="lbl">نوع النشاطات<sup>(04)</sup>:</span> ${v(c.activity)}</div>
    <div><span class="lbl">مرجع الإعتماد<sup>(05)</sup>:</span> ${v(c.approval_ref)}</div>
    <div>أطلب رخصة إقتناء وتعيين التجهيزات الحساسة المبينة أدناه:</div>
    <table><thead><tr>
      <th>تعيين التجهيزات</th><th>طبيعة التجهيزات (النوع والعلامة والنموذج)</th><th>القسم</th><th>القسم الفرعي</th><th>الكمية</th>
    </tr></thead>
    <tbody>${(rows + extraRows(5)) || emptyRow(5)}</tbody></table>
    ${signLine('إمضاء طالب الرخصة')}
    <div class="fn">01 - اذكر أسماء وألقاب أو الغرض الاجتماعي لطالب الرخصة.<br>
    02 - حدد العنوان الشخصي أو عنوان المقر الاجتماعي لطالب الرخصة.<br>
    03 - عندما يقدم الطلب من شخص طبيعي أو معنوي غير متعامل.<br>
    04 - 05 عندما يقدم الطلب من متعامل معتمد.</div>
  </div>`;
}

/* ---------- 3) استمارة معلومات خاصة بطالب رخصة اقتناء تجهيزات حساسة ---------- */
function formInfo(){
  const c = DB.client, o = DB.org;
  const row = (label, value) => `<tr><td class="k">${label}</td><td>${value}</td></tr>`;
  return `<div class="doc">
    <div style="text-align:center;font-weight:bold;line-height:1.9">الجمهورية الجزائرية الديمقراطية الشعبية<br>وزارة الداخلية والجماعات المحلية والتهيئة العمرانية</div>
    <div class="t">استمارة معلومات<br><span style="font-size:14px">خاصة بطالب رخصة اقتناء تجهيزات حساسة</span></div>
    <table class="kv">
      ${row('الممضي أسفله:', v(clientName()))}
      ${row('هوية صاحب الطلب<sup>(1)</sup>:', `${v(clientName())} - بطاقة التعريف رقم ${v(c.nid)}`)}
      ${row('المولود(ة) بتاريخ:', `${fdate(c.birth_date)} &nbsp; بـ: ${v(c.birth_commune)} ولاية ${v(c.birth_wilaya)}`)}
      ${row('ابن(ة):', `${v(c.father)} &nbsp; و: ${v(c.mother)}`)}
      ${row('الجنسية:', v(c.nationality))}
      ${row('العنوان<sup>(2)</sup>:', v(c.address))}
      ${row('بطاقة التعريف الوطنية رقم:', `${v(c.nid)} &nbsp; الصادرة عن: ${v(c.nid_commune)} ولاية ${v(c.nid_wilaya)} &nbsp; بتاريخ: ${fdate(c.nid_date)}`)}
      ${row('جواز السفر رقم:', `${v(c.passport_no)} &nbsp; الصادر عن: ${v(c.passport_issuer)} &nbsp; تاريخ الإصدار: ${fdate(c.passport_date)} &nbsp; تاريخ انتهاء مدة الصلاحية: ${fdate(c.passport_expiry)}`)}
      ${row('بصفتي مسير للشركة:', v(o.company))}
      ${row('الكائنة بـ:', v(o.company_address))}
      ${row('الهاتف:', `${v(c.phone)} &nbsp; الفاكس: ${v(c.fax)} &nbsp; البريد الإلكتروني: ${v(c.email)}`)}
      ${row('اسم ولقب المساهمين:', v(c.shareholders).replace(/\n/g, '<br>'))}
    </table>
    <div style="margin-top:14px">أطلب رخصة اقتناء تجهيزات حساسة.</div>
    <div>يتعهد الممضي بشرفه أن المعلومات المذكورة في الاستمارة صحيحة.</div>
    ${signLine('الختم والإمضاء')}
    <div class="fn">(1) أذكر أسماء وألقاب أو الغرض الاجتماعي لطالب الرخصة.<br>(2) حدد العنوان الشخصي أو عنوان المقر الاجتماعي لطالب الرخصة.</div>
  </div>`;
}

/* ---------- 4) التعهد: الملحق الثامن ---------- */
function formPledge(){
  const c = DB.client;
  return `<div class="doc">
    <div style="text-align:center;font-weight:bold;line-height:2">الملحق الثامن<br>الجمهورية الجزائرية الديمقراطية الشعبية<br>وزارة الداخلية و الجماعات المحلية و التهيئة العمرانية</div>
    <div class="t" style="border:none;font-size:15px">تعهد بعدم ربط نظام المراقبة عن طريق الفيديو بشبكة الانترنيت</div>
    <div style="margin-top:20px"><span class="lbl">أنا الممضي أسفله السيد(ة) <sup>(1)</sup>:</span> ${v(clientName())}</div>
    <div><span class="lbl">عنوان مكان استغلال نظام كاميرات المراقبة <sup>(2)</sup>:</span> ${v(c.site_address)}</div>
    <div style="margin:30px 0;font-size:16px;font-weight:bold;text-align:center">أتعهد بأنني لن أربط نظام كاميرات المراقبة عن طريق الفيديو بشبكة الانترنيت</div>
    ${signLine('الختم والإمضاء')}
    <div class="fn">1 - ذكر الاسم و اللقب أو عنوان الشركة<br>2 - تعيين عنوان سكن استغلال نظام كاميرات المراقبة</div>
  </div>`;
}

/* ---------- 5) البطاقة التقنية للتجهيزات الحساسة ---------- */
function formCard(){
  const rows = DB.equip.map((e, i) =>
    `<tr><td>${i + 1}</td><td>${v(e.des)}</td><td>${v(e.model)}</td><td>${eqQty(e)}</td>` +
    `<td style="text-align:right">${serialsHTML(e)}</td><td>${v(e.origin)}</td></tr>`).join('');
  return `<div class="doc">
    <div class="t" style="border:none;font-size:15px">إستيراد، تصدير، صنع، بيع، تركيب، صيانة وتصليح التجهيزات الحساسة</div>
    <div style="text-align:center">إعتماد رقم: ${v(DB.org.accred)}</div>
    <div style="margin:10px 0"><span class="lbl">المستفيد:</span> ${v(DB.org.company)}${DB.org.company_address ? ' - ' + esc(DB.org.company_address) : ''}</div>
    <div class="t" style="border:none">بطاقة تقنية وصفية للتجهيزات الحساسة</div>
    <table><thead><tr><th>الرقم</th><th>تعيين التجهيزات</th><th>النوع والعلامة والنموذج</th><th>الكمية</th><th>الرقم التسلسلي أو رقم التسجيل</th><th>منشأ التجهيزات</th></tr></thead>
    <tbody>${(rows + extraRows(6)) || emptyRow(6)}</tbody></table>
    <div class="sig">المسير: <span class="ln">${v(DB.org.manager)}</span> &nbsp;&nbsp; حرر في: <span class="ln">${fdate(DB.client.sign_date)}</span></div>
  </div>`;
}

const FORMS = { use: formUse, buy: formBuy, info: formInfo, pledge: formPledge, card: formCard };
const ALL_FORMS = ['buy', 'info', 'use', 'pledge', 'card'];
let lastPreview = null;

function showPreview(keys){
  const pr = document.getElementById('print');
  pr.innerHTML = keys.map(k => FORMS[k]()).join('');
  pr.style.display = 'block';
  pr.style.maxWidth = '210mm';
  pr.style.margin = '20px auto';
  pr.style.boxShadow = '0 0 8px rgba(0,0,0,.2)';
  pr.style.padding = '10mm';
  pr.style.background = '#fff';
  lastPreview = keys;
  pr.scrollIntoView({ behavior: 'smooth' });
}
function printPreview(){
  if(!lastPreview){ flash('اختر استمارة أولا'); return; }
  showPreview(lastPreview);
  window.print();
}
