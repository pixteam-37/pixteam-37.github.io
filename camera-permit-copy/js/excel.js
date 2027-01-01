/* ============================================================
   استيراد الأسعار والأصناف من ملف إكسل/CSV، وتصديرها إلى إكسل.
   الملف يُقرأ محليًا في المتصفح ولا يُرفع إلى أي مكان.
   قبل الإضافة تظهر معاينة قابلة للتعديل: إعادة التسمية، الأسعار، الترتيب، الحذف.
   ============================================================ */
const XL = { wb: null, sheet: '', rows: [], headers: [], items: [] };

function xlReady(){ return typeof XLSX !== 'undefined'; }
function xlNum(v){
  const s = String(v ?? '').replace(/\s/g, '').replace(/\u00a0/g, '').replace(',', '.');
  const n = Number(s.replace(/[^\d.\-]/g, ''));
  return Number.isFinite(n) ? n : 0;
}
function xlGuess(headers, words){
  const i = headers.findIndex(h => words.some(w => h.toLowerCase().includes(w)));
  return i >= 0 ? String(i) : '';
}
function xlColOptions(selected){
  return `<option value="">— لا شيء —</option>` + XL.headers.map((h, i) =>
    `<option value="${i}" ${String(i) === selected ? 'selected' : ''}>${esc(h || ('عمود ' + (i + 1)))}</option>`).join('');
}
async function xlLoadFile(file){
  if(!xlReady()) return flash('مكتبة الإكسل لم تُحمَّل بعد، أعد تحميل الصفحة');
  const buf = await file.arrayBuffer();
  XL.wb = XLSX.read(buf, { type: 'array', cellDates: false });
  const sel = document.getElementById('xl-sheet');
  sel.innerHTML = XL.wb.SheetNames.map(n => `<option>${esc(n)}</option>`).join('');
  sel.disabled = XL.wb.SheetNames.length < 2;
  xlUseSheet(XL.wb.SheetNames[0]);
  flash(`قُرئ الملف: ${file.name}`);
}
function xlUseSheet(name){
  XL.sheet = name;
  XL.rows = XLSX.utils.sheet_to_json(XL.wb.Sheets[name], { header: 1, defval: '', raw: true });
  xlRenderMapping();
}
function xlRenderMapping(){
  const h = Math.max(1, Number(document.getElementById('xl-header').value) || 1);
  const headerRow = XL.rows[h - 1] || [];
  XL.headers = headerRow.map(x => String(x).trim());
  const guess = { ar: xlGuess(XL.headers, ['عرب', 'الاسم', 'designation', 'nom ar']), fr: xlGuess(XL.headers, ['french', 'fran', 'فرنس', 'désignation', 'designation', 'libell', 'libel']), price: xlGuess(XL.headers, ['سعر', 'price', 'prix', 'tarif', 'pu', 'p.u', 'مبلغ']) };
  const cur = id => (document.getElementById(id) || {}).value;
  document.getElementById('xl-col-ar').innerHTML = xlColOptions(cur('xl-col-ar') ?? guess.ar);
  document.getElementById('xl-col-fr').innerHTML = xlColOptions(cur('xl-col-fr') ?? guess.fr);
  document.getElementById('xl-col-price').innerHTML = xlColOptions(cur('xl-col-price') ?? guess.price);
  if(!document.getElementById('xl-col-ar').value && guess.ar) document.getElementById('xl-col-ar').value = guess.ar;
  if(!document.getElementById('xl-col-fr').value && guess.fr) document.getElementById('xl-col-fr').value = guess.fr;
  if(!document.getElementById('xl-col-price').value && guess.price) document.getElementById('xl-col-price').value = guess.price;
  document.getElementById('xl-info').textContent = `الورقة: ${XL.sheet} — ${Math.max(0, XL.rows.length - h)} سطرًا بعد العناوين`;
}
/* قراءة الأسطر حسب الأعمدة المختارة، مع تجاهل السطور الفارغة */
function xlBuildPreview(){
  const h = Math.max(1, Number(document.getElementById('xl-header').value) || 1);
  const cAr = document.getElementById('xl-col-ar').value, cFr = document.getElementById('xl-col-fr').value, cPr = document.getElementById('xl-col-price').value;
  if(cAr === '' && cFr === '') return flash('اختر عمود الاسم (بالعربية أو بالفرنسية) على الأقل');
  const get = (r, c) => (c === '' || r[Number(c)] === undefined) ? '' : r[Number(c)];
  XL.items = XL.rows.slice(h).map(r => ({
    ar: String(get(r, cAr)).trim(), fr: String(get(r, cFr)).trim(), price: xlNum(get(r, cPr)), keep: true
  })).filter(x => x.ar || x.fr || x.price);
  xlRenderPreview();
}
function xlRenderPreview(){
  const box = document.getElementById('xl-preview');
  if(!XL.items.length){ box.innerHTML = '<p class="note">لا توجد أسطر لاستيرادها بالأعمدة المختارة.</p>'; document.getElementById('xl-apply').disabled = true; return; }
  box.innerHTML = `<div style="overflow-x:auto"><table class="eq"><thead><tr><th>نقل</th><th>تضمين</th><th>الاسم بالعربية</th><th>الاسم بالفرنسية</th><th>السعر (DA)</th><th></th></tr></thead><tbody>` +
    XL.items.map((x, i) => `<tr>
      <td style="white-space:nowrap"><button class="sec sm" data-xl-mv="${i}:-1" ${i === 0 ? 'disabled' : ''}>▲</button> <button class="sec sm" data-xl-mv="${i}:1" ${i === XL.items.length - 1 ? 'disabled' : ''}>▼</button></td>
      <td><input type="checkbox" data-xl-keep="${i}" ${x.keep ? 'checked' : ''}></td>
      <td><input data-xl-f="${i}:ar" value="${esc(x.ar)}"></td>
      <td><input data-xl-f="${i}:fr" value="${esc(x.fr)}" style="min-width:220px"></td>
      <td><input type="number" min="0" step="0.01" data-xl-f="${i}:price" value="${x.price}" style="width:120px"></td>
      <td><button class="warn sm" data-xl-del="${i}">حذف السطر</button></td></tr>`).join('') +
    `</tbody></table></div><p class="note">عدد الأصناف المختارة للإضافة: ${XL.items.filter(x => x.keep).length}</p>`;
  document.getElementById('xl-apply').disabled = false;
}
function xlApply(){
  const mode = document.getElementById('xl-mode').value;
  const chosen = XL.items.filter(x => x.keep && (x.ar || x.fr || x.price));
  if(!chosen.length) return flash('لا توجد أصناف مختارة');
  if(mode === 'replace' && !confirm(`استبدال قائمة الأسعار الحالية (${DB.catalog.length} صنف) بـ ${chosen.length} صنف من الملف؟`)) return;
  auditMutate('catalog', () => {
    const base = mode === 'replace' ? [] : (DB.catalog || []);
    const start = base.length;
    const added = chosen.map((x, i) => ({ id: uid(), ar: x.ar, fr: x.fr || x.ar, price: Number(x.price) || 0, rank: start + i + 1 }));
    DB.catalog = base.concat(added);
  });
  save(); renderCatalog(); renderCatalogSelect();
  flash(`أُضيف ${chosen.length} صنف من الملف`);
  XL.items = []; xlRenderPreview();
}
/* تصدير قائمة الأسعار إلى ملف إكسل */
function xlExport(){
  if(!xlReady()) return flash('مكتبة الإكسل لم تُحمَّل بعد، أعد تحميل الصفحة');
  const data = [['الترتيب', 'الاسم بالعربية', 'الاسم بالفرنسية', 'السعر (DA)']]
    .concat((DB.catalog || []).map((c, i) => [i + 1, c.ar || '', c.fr || '', Number(c.price) || 0]));
  const ws = XLSX.utils.aoa_to_sheet(data);
  ws['!cols'] = [{ wch: 10 }, { wch: 36 }, { wch: 40 }, { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'الأسعار');
  XLSX.writeFile(wb, `قائمة-الأسعار-${todayISO()}.xlsx`);
  flash('صُدِّرت قائمة الأسعار إلى ملف إكسل');
}

document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-xl-mv],[data-xl-del],#xl-preview-btn,#xl-apply,#xl-export');
  if(!t) return;
  if(t.id === 'xl-preview-btn') return xlBuildPreview();
  if(t.id === 'xl-apply') return xlApply();
  if(t.id === 'xl-export') return xlExport();
  if(t.dataset.xlDel !== undefined){ XL.items.splice(+t.dataset.xlDel, 1); return xlRenderPreview(); }
  if(t.dataset.xlMv !== undefined){
    const [i, d] = t.dataset.xlMv.split(':').map(Number), j = i + d;
    if(j < 0 || j >= XL.items.length) return;
    [XL.items[i], XL.items[j]] = [XL.items[j], XL.items[i]];
    return xlRenderPreview();
  }
});
document.addEventListener('input', e => {
  const f = e.target.dataset && e.target.dataset.xlF;
  if(f){ const [i, k] = f.split(':'); XL.items[+i][k] = k === 'price' ? xlNum(e.target.value) : e.target.value; }
});
document.addEventListener('change', e => {
  const t = e.target;
  if(t.dataset && t.dataset.xlKeep !== undefined){ XL.items[+t.dataset.xlKeep].keep = t.checked; return xlRenderPreview(); }
  if(t.id === 'xl-file' && t.files && t.files[0]) return xlLoadFile(t.files[0]);
  if(t.id === 'xl-sheet') return xlUseSheet(t.value);
  if(t.id === 'xl-header') return xlRenderMapping();
});
