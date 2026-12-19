/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra Go - pour log sheet (سجل الصبات / تقرير صبة عنصر خرساني) on the company form.
   Added in v2.15.0. The engineer records the pour (header + one row per truck) and the app
   prints the company A4 landscape sheet. Data lives in the phone-local 'pourlogs' store. */
'use strict';

// ---------- strings ----------
const PL_AR = {
  toolPourLog: 'سجل الصبات (تقرير صبة)',
  plTitle: 'سجل الصبات',
  plNote: 'تسجّل الصبّة عربية عربية، والتطبيق يطلّع شيت الشركة جاهز للطباعة: A4 عرضي، صفحة واحدة. الأعمدة كلها موجودة، والخانات اللي متسجلش تفضل فاضية للامضاء بالقلم.',
  plNew: 'صبّة جديدة',
  plNone: 'مفيش صبات مسجلة',
  plTrucksCount: 'عربية',
  plFromPour: 'املأ من صبّة مسجّلة في التطبيق',
  plPick: '- اختر -',
  plPlant: 'المحطة',
  plOperator: 'مشغل المضخة',
  plClient: 'العميل',
  plPumpType: 'نوع المضخة',
  plElement: 'عنصر الصب',
  plAddTruck: '+ عربية',
  plNoTrucks: 'مفيش عربيات في الصبّة. اضغط «+ عربية»',
  plPreview: 'معاينة وطباعة الشيت',
  plPrint: 'طباعة / PDF',
  plSave: 'حفظ',
  plBadTime: 'وقت غير صحيح',
  plBadOrder: 'نهاية الصب لازم تكون بعد بدايتها',
  plSaved: 'اتحفظ',
  plDelSheet: 'حذف الصبّة',
  plDelTruck: 'حذف',
  plEdit: 'تعديل',
  plTruckHead: 'عربية',
  plTotalM3: 'إجمالي الكمية',
  plFillNote: 'البيانات اللي التطبيق عارفها (التاريخ، المحطة، العميل، عنصر الصب، الجهد، المحتوى، عدد المكعبات) بتتملى لوحدها من الصبّة المختارة.',
  plBon: 'رقم البون',
  plQty: 'الكمية (م³)',
  plTruckNo: 'رقم السيارة',
  plDriver: 'اسم السائق',
  plGrade: 'الجهد',
  plContent: 'المحتوى',
  plOut: 'الخروج من المحطة',
  plIn: 'وصول الموقع',
  plStart: 'بداية الصب',
  plEnd: 'نهاية الصب',
  plSlump1: 'الهبوط قبل الإضافات',
  plAdditives: 'الإضافات',
  plSlump2: 'الهبوط بعد الإضافات',
  plCubes: 'عدد المكعبات',
  plNotes: 'ملاحظات',
  plTruckSaved: 'العربية اتسجلت',
  plSheetTitle: 'تقرير صبة عنصر خرساني'
};
const PL_EN = {
  toolPourLog: 'Pour log (company sheet)',
  plTitle: 'Pour log',
  plNote: 'Record the pour truck by truck; the app prints the company sheet: A4 landscape, one page. Empty cells stay blank for signing by hand.',
  plNew: 'New pour',
  plNone: 'No pour sheets saved',
  plTrucksCount: 'trucks',
  plFromPour: 'Fill from a pour recorded in the app',
  plPick: '- pick -',
  plPlant: 'Plant',
  plOperator: 'Pump operator',
  plClient: 'Client',
  plPumpType: 'Pump type',
  plElement: 'Pour element',
  plAddTruck: '+ Truck',
  plNoTrucks: 'No trucks yet. Tap "+ Truck"',
  plPreview: 'Preview and print sheet',
  plPrint: 'Print / PDF',
  plSave: 'Save',
  plBadTime: 'Invalid time',
  plBadOrder: 'End of pour must be after its start',
  plSaved: 'Saved',
  plDelSheet: 'Delete pour',
  plDelTruck: 'Delete',
  plEdit: 'Edit',
  plTruckHead: 'Truck',
  plTotalM3: 'Total quantity',
  plFillNote: 'What the app already knows (date, plant, client, element, grade, cement content, cube count) is filled from the selected pour.',
  plBon: 'Ticket no.',
  plQty: 'Quantity (m3)',
  plTruckNo: 'Truck no.',
  plDriver: 'Driver name',
  plGrade: 'Grade',
  plContent: 'Cement content',
  plOut: 'Leaving plant',
  plIn: 'Arriving site',
  plStart: 'Pour start',
  plEnd: 'Pour end',
  plSlump1: 'Slump before additives',
  plAdditives: 'Additives',
  plSlump2: 'Slump after additives',
  plCubes: 'Cubes',
  plNotes: 'Notes',
  plTruckSaved: 'Truck saved',
  plSheetTitle: 'Concrete element pour report'
};
if (typeof STR !== 'undefined') { Object.assign(STR.ar, PL_AR); Object.assign(STR.en, PL_EN); }

// The company form is a fixed Arabic document: the sheet itself is never translated,
// only the entry screen around it follows the app language.
const PL_DEPT = 'إدارة الجودة / قطاع القاهرة';
const PL_CO_NAME = 'شركة مدكور للخرسانة الجاهزة';
const PL_ROWS_MIN = 20;

// Column widths are the Excel column widths of the engineer's own file (سجل الصبة-madkour),
// so the printed table keeps his proportions instead of an even split.
const PL_COLS = [
  { k: 'n', ar: 'م', w: 4.035 },
  { k: 'bon', ar: 'رقم البون', w: 9.012 },
  { k: 'qty', ar: 'الكمية', w: 6.051 },
  { k: 'truck', ar: 'رقم السيارة', w: 9.012 },
  { k: 'driver', ar: 'اسم السائق', w: 16.008 },
  { k: 'grade', ar: 'الجهد', w: 6.992 },
  { k: 'content', ar: 'المحتوى', w: 7.934 },
  { k: 'out', ar: 'الخروج من المحطة', w: 9.953 },
  { k: 'in', ar: 'وصول الموقع', w: 13.047 },
  { k: 'start', ar: 'بداية الصب', w: 7.934 },
  { k: 'end', ar: 'نهاية الصب', w: 13.047 },
  { k: 'slump1', ar: 'الهبوط قبل الإضافات', w: 9.953 },
  { k: 'additives', ar: 'الإضافات', w: 7.934 },
  { k: 'slump2', ar: 'الهبوط بعد الإضافات', w: 9.953 },
  { k: 'cubes', ar: 'عدد المكعبات', w: 7.934 },
  { k: 'notes', ar: 'ملاحظات', w: 18.023 }
];
const PL_TRUCK_KEYS = ['bon', 'qty', 'truck', 'driver', 'grade', 'content', 'out', 'in', 'start', 'end', 'slump1', 'additives', 'slump2', 'cubes', 'notes'];
const PL_SIGS = [{ lab: 'الفني', span: 5 }, { lab: 'مشرف المعمل', span: 5 }, { lab: 'مدير الجودة', span: 6 }];

function plColgroup() {
  const tot = PL_COLS.reduce((a, c) => a + c.w, 0);
  return '<colgroup>' + PL_COLS.map(c => '<col style="width:' + (c.w / tot * 100).toFixed(3) + '%">').join('') + '</colgroup>';
}
function plNum(v) { return v == null || v === '' ? '' : esc(String(v)); }
// Times are stored as 24-hour "HH:MM" and printed as 12-hour with ص/م, like the site sheets.
const PL_TIME_KEYS = ['out', 'in', 'start', 'end'];
function pl12(v) {
  const s = String(v == null ? '' : v).trim();
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return s;
  let h = parseInt(m[1], 10);
  if (h > 23) return s;
  const mi = m[2], ap = h < 12 ? 'ص' : 'م';
  h = h % 12; if (h === 0) h = 12;
  return h + ':' + mi + ' ' + ap;
}
// "7:10" + ص/م -> "07:10". Accepts 24-hour typing too; returns null when the value is impossible.
function plParse12(txt, ap) {
  let s = String(txt == null ? '' : txt).trim();
  if (!s) return '';
  s = s.replace(/[\u0660-\u0669]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  s = s.replace(/[\u066B.,]/g, ':');
  const m = s.match(/^(\d{1,2}):?(\d{2})$/);
  if (!m) return null;
  let h = parseInt(m[1], 10), mi = parseInt(m[2], 10);
  if (!(mi >= 0 && mi <= 59)) return null;
  if (h > 12) { if (h > 23) return null; }
  else if (h < 1) return null;
  else if (ap === 'م') h = (h % 12) + 12;
  else h = h % 12;
  return String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0');
}
function plQtyTotal(rec) {
  const s = (rec.rows || []).reduce((a, r) => a + (parseFloat(normDigits(r.qty)) || 0), 0);
  return s;
}

// ---------- the printed document ----------
// One table, 16 columns, so the letterhead band, the field band, the data table and the
// signature blocks all share the same column grid (that is how the Excel form is built).
function plSheetHTML(rec) {
  const r = rec || {};
  const rows = r.rows || [];
  const n = Math.max(PL_ROWS_MIN, rows.length);
  const logo = (typeof repLogo === 'function') ? repLogo() : null;
  const co = (typeof repCompany === 'function' && repCompany()) ? repCompany() : PL_CO_NAME;
  let h = '<div class="pourlog-doc"><table class="pl-sheet">' + plColgroup() + '<tbody>';
  // letterhead: company block on the right, logo on the left (rowspan keeps the box in one piece)
  h += '<tr class="pl-r1"><td colspan="8" class="pl-co">' + esc(co) + '</td>'
    + '<td colspan="8" rowspan="2" class="pl-logo">' + (logo ? '<img src="' + logo + '" alt="">' : '') + '</td></tr>';
  h += '<tr class="pl-r2"><td colspan="8" class="pl-dept">' + esc(PL_DEPT) + '</td></tr>';
  // field band: label cell (grey) then its blank value cell, twice per line
  const band = (labA, valA, labB, valB) => '<tr class="pl-f"><td colspan="4" class="pl-lab">' + labA + '</td><td colspan="5" class="pl-val">' + valA + '</td>'
    + '<td colspan="3" class="pl-lab">' + labB + '</td><td colspan="4" class="pl-val">' + valB + '</td></tr>';
  h += band('المحطة', plNum(r.plant), 'مشغل المضخة', plNum(r.operator));
  h += band('العميل', plNum(r.client), 'نوع المضخة', plNum(r.pump_type));
  h += band('التاريخ', plNum(r.date), 'عنصر الصب', plNum(r.element));
  // table head
  h += '<tr class="pl-th">' + PL_COLS.map(c => '<td>' + esc(c.ar) + '</td>').join('') + '</tr>';
  // data rows: 20 numbered rows like the form, extra trucks extend the table
  for (let i = 0; i < n; i++) {
    const row = rows[i] || {};
    h += '<tr class="pl-d"><td class="pl-idx">' + (i + 1) + '</td>'
      + PL_TRUCK_KEYS.map(k => '<td class="pl-c-' + k + '">' + (PL_TIME_KEYS.indexOf(k) >= 0 ? plNum(pl12(row[k])) : plNum(row[k])) + '</td>').join('') + '</tr>';
  }
  // signatures
  h += '<tr class="pl-gap"><td colspan="16"></td></tr>';
  h += '<tr class="pl-sg">' + PL_SIGS.map(s => '<td colspan="' + s.span + '" class="pl-sgt">' + s.lab + '</td>').join('') + '</tr>';
  h += '<tr class="pl-sgl">' + PL_SIGS.map(s => '<td colspan="' + s.span + '" class="pl-sglc">الامضاء:</td>').join('') + '</tr>';
  return h + '</tbody></table></div>';
}

// The A4 landscape page rule is injected only while the sheet is on screen, so the
// portrait reports keep their own @page rule untouched.
function plPageRule(on) {
  let st = document.getElementById('plPageRule');
  if (on) {
    if (!st) {
      st = document.createElement('style'); st.id = 'plPageRule';
      st.textContent = '@media print{@page{size:A4 landscape;margin:7mm}}';
      document.head.appendChild(st);
    }
  } else if (st) st.remove();
}

// On a phone the sheet is wider than the screen, so the preview is scaled down to fit;
// print always uses the real size (the print rule resets the transform).
function plFit(box) {
  const doc = $('.pourlog-doc', box), sc = $('.pl-scroll', box);
  if (!doc || !sc) return;
  doc.style.transform = 'none'; doc.style.transformOrigin = 'top right';
  const measured = doc.offsetWidth || 0;
  const w = measured > 600 ? measured : 940; // 940 = the sheet's design width; guards against measuring before layout
  const avail = sc.clientWidth || w;
  const k = Math.min(1, avail / w);
  doc.style.transform = 'scale(' + k + ')';
  sc.style.height = Math.round(doc.offsetHeight * k) + 'px';
  sc.style.overflow = 'hidden';
}
function plPrintDoc(rec) {
  if (!rec) return;
  const box = openModal('<div class="noprint pl-bar"><div class="row-actions"><button class="btn" id="plGo">' + t('plPrint') + '</button>'
    + '<button class="btn sec" id="plBack">' + t('close') + '</button></div></div>'
    + '<div class="pl-scroll">' + plSheetHTML(rec) + '</div>');
  plPageRule(true);
  try { plFit(box); requestAnimationFrame(() => { try { plFit(box); } catch (e) {} }); window.addEventListener('resize', () => plFit(box)); } catch (e) {}
  const off = () => plPageRule(false);
  $('#plGo', box).onclick = () => window.print();
  $('#plBack', box).onclick = () => { off(); closeModal(); };
  const ov = $('.modal-ov', $('#modalRoot'));
  if (ov) ov.addEventListener('click', e => { if (e.target.classList.contains('modal-ov')) off(); });
}

// ---------- data ----------
async function plAll() {
  const rows = await dbAll('pourlogs');
  return rows.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.created_at || '').localeCompare(String(a.created_at || '')));
}
function plNewRec() {
  return { id: uid(), created_at: nowIso(), date: todayStr(), plant: '', operator: '', client: '', pump_type: '', element: '', rows: [] };
}

// ---------- entry screen: list of pours ----------
async function renderPourLog(main) {
  const rows = await plAll();
  let html = '<div class="row-actions noprint" style="margin:0 0 12px"><button class="btn sec small" id="xBack">‹ ' + t('back') + '</button></div>'
    + '<div class="card"><h2>' + t('plTitle') + '</h2><div class="note">' + t('plNote') + '</div>'
    + '<div class="row-actions"><button class="btn block" id="plNew">' + t('plNew') + '</button></div>';
  if (!rows.length) html += '<div class="empty">' + t('plNone') + '</div>';
  rows.forEach(p => {
    const n = (p.rows || []).length, tot = plQtyTotal(p);
    html += '<div class="list-item tap" data-pl="' + p.id + '"><div class="li-main"><div class="li-title">' + bdiAr(p.element || t('plTitle'))
      + ' <span class="badge mut">' + bdiLtr(String(n)) + ' ' + t('plTrucksCount') + '</span></div>'
      + '<div class="li-sub">' + bdiLtr(p.date || '-') + (p.client ? ' · ' + bdiAr(p.client) : '') + (p.plant ? ' · ' + bdiAr(p.plant) : '')
      + (tot ? ' · ' + bdiLtr(fmtNum(tot, tot % 1 ? 1 : 0) + ' m³') : '') + '</div></div><span>›</span></div>';
  });
  main.innerHTML = html + '</div>';
  $('#xBack').onclick = () => go('tools');
  $('#plNew').onclick = () => { const rec = plNewRec(); dbPut('pourlogs', rec).then(() => go('pourlogSheet', rec.id)); };
  $$('[data-pl]', main).forEach(el => el.onclick = () => go('pourlogSheet', el.dataset.pl));
}

// ---------- entry screen: one pour ----------
async function renderPourLogSheet(main, id) {
  // render() calls EXTRA_VIEWS views with main only, so the record id arrives in VIEW.param
  id = id || (typeof VIEW !== 'undefined' ? VIEW.param : null);
  const all = await plAll();
  const rec = all.find(x => x.id === id);
  if (!rec) { main.innerHTML = '<div class="empty">' + t('plNone') + '</div>'; return; }
  const pours = await dbAll('pours');
  pours.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  let html = '<div class="row-actions noprint" style="margin:0 0 12px"><button class="btn sec small" id="plBackList">‹ ' + t('plTitle') + '</button></div>'
    + '<div class="card"><h2>' + bdiAr(rec.element || t('plNew')) + '</h2>';
  if (pours.length) {
    html += '<label>' + t('plFromPour') + '</label><select id="plFrom"><option value="">' + t('plPick') + '</option>'
      + pours.map(p => '<option value="' + p.id + '">' + esc((p.date || '') + ' · ' + (p.pour_no || '') + ' · ' + (p.mix_name || '') + (p.site ? ' · ' + p.site : '')) + '</option>').join('')
      + '</select><div class="note">' + t('plFillNote') + '</div>';
  }
  html += '<div class="grid2">'
    + '<div><label>' + t('date') + '</label><input type="date" id="plDate" value="' + esc(rec.date || '') + '"></div>'
    + '<div><label>' + t('plPlant') + '</label><input id="plPlant" value="' + esc(rec.plant || '') + '"></div>'
    + '<div><label>' + t('plClient') + '</label><input id="plClient" value="' + esc(rec.client || '') + '"></div>'
    + '<div><label>' + t('plElement') + '</label><input id="plElement" value="' + esc(rec.element || '') + '"></div>'
    + '<div><label>' + t('plOperator') + '</label><input id="plOperator" value="' + esc(rec.operator || '') + '"></div>'
    + '<div><label>' + t('plPumpType') + '</label><input id="plPumpType" value="' + esc(rec.pump_type || '') + '"></div>'
    + '</div><div class="row-actions"><button class="btn" id="plPreview2">' + t('plPreview') + '</button></div></div>';
  // trucks
  const rows = rec.rows || [];
  html += '<div class="card"><h3>' + t('plTruckHead') + ' (' + bdiLtr(String(rows.length)) + ')' + (plQtyTotal(rec) ? ' · ' + bdiLtr(fmtNum(plQtyTotal(rec), plQtyTotal(rec) % 1 ? 1 : 0) + ' m³') : '') + '</h3>';
  if (!rows.length) html += '<div class="empty">' + t('plNoTrucks') + '</div>';
  else {
    html += '<div class="tbl"><table class="pl-trucks"><thead><tr><th class="n">#</th><th>' + t('plBon') + '</th><th>' + t('plTruckNo') + '</th><th class="n">' + t('plQty') + '</th><th></th></tr></thead><tbody>';
    rows.forEach((r2, i) => {
      html += '<tr><td class="n">' + (i + 1) + '</td><td>' + plNum(r2.bon) + '</td><td>' + plNum(r2.truck) + '</td><td class="n">' + plNum(r2.qty) + '</td>'
        + '<td class="pl-acts"><div class="pl-acts-in"><button class="btn sec small" data-plte="' + i + '">' + t('plEdit') + '</button><button class="btn danger small" data-pltd="' + i + '">×</button></div></td></tr>';
    });
    html += '</tbody></table></div>';
  }
  html += '<div class="row-actions"><button class="btn" id="plAddTruck">' + t('plAddTruck') + '</button>'
    + '<button class="btn sec" id="plPreview">' + t('plPreview') + '</button></div>'
    + '<div class="row-actions"><button class="btn danger small" id="plDelSheet">' + t('plDelSheet') + '</button></div></div>';
  main.innerHTML = html;
  $('#plBackList').onclick = () => go('pourlog');
  const saveHdr = async () => {
    rec.date = $('#plDate').value; rec.plant = $('#plPlant').value.trim(); rec.client = $('#plClient').value.trim();
    rec.element = $('#plElement').value.trim(); rec.operator = $('#plOperator').value.trim(); rec.pump_type = $('#plPumpType').value.trim();
    rec.updated_at = nowIso();
    await dbPut('pourlogs', rec);
  };
  ['plDate', 'plPlant', 'plClient', 'plElement', 'plOperator', 'plPumpType'].forEach(k => { $('#' + k).onchange = saveHdr; });
  if ($('#plFrom')) $('#plFrom').onchange = async e => { if (e.target.value) { await saveHdr(); await plFillFromPour(rec, e.target.value); go('pourlogSheet', rec.id); } };
  $('#plAddTruck').onclick = () => plTruckForm(rec, -1);
  $$('[data-plte]', main).forEach(b => b.onclick = () => plTruckForm(rec, +b.dataset.plte));
  $$('[data-pltd]', main).forEach(b => b.onclick = async () => {
    rec.rows.splice(+b.dataset.pltd, 1); rec.updated_at = nowIso();
    await dbPut('pourlogs', rec); go('pourlogSheet', rec.id);
  });
  const doPreview = async () => { await saveHdr(); plPrintDoc(rec); };
  $('#plPreview').onclick = doPreview;
  const pv2 = $('#plPreview2'); if (pv2) pv2.onclick = doPreview;
  $('#plDelSheet').onclick = async () => {
    if (await confirmDlg(t('plDelSheet') + '؟')) { await dbDel('pourlogs', rec.id); toast(t('deleted')); go('pourlog'); }
  };
}

// One truck = one row of the sheet.
function plTruckForm(rec, idx) {
  const e = idx >= 0 ? (rec.rows[idx] || {}) : {};
  const last = idx < 0 && rec.rows.length ? rec.rows[rec.rows.length - 1] : {};
  const val = (k, dflt) => esc(e[k] != null && e[k] !== '' ? e[k] : (dflt != null ? dflt : ''));
  const fld = (k, label, dflt, type) => '<div><label>' + label + '</label><input id="plt-' + k + '"' + (type ? ' type="' + type + '"' : '') + ' value="' + val(k, dflt) + '"></div>';
  // 12-hour entry: hour:minute typed, ص/م chosen. Stored as 24-hour HH:MM underneath.
  const tfld = (k, label) => {
    const cur = String(val(k) || '').trim(), mm = cur.match(/^(\d{1,2}):(\d{2})/);
    let hh = '', ap = 'ص';
    if (mm) { let h = parseInt(mm[1], 10); ap = h < 12 ? 'ص' : 'م'; h = h % 12; if (h === 0) h = 12; hh = h + ':' + mm[2]; }
    return '<div><label>' + label + '</label><div class="pl-time"><input id="plt-' + k + '" inputmode="numeric" autocomplete="off" placeholder="7:10" value="' + esc(hh) + '">'
      + '<select id="plt-' + k + '-ap"><option value="ص"' + (ap === 'ص' ? ' selected' : '') + '>ص</option><option value="م"' + (ap === 'م' ? ' selected' : '') + '>م</option></select></div></div>';
  };
  const box = openModal('<h3>' + t('plTruckHead') + ' ' + (idx >= 0 ? idx + 1 : rec.rows.length + 1) + '</h3>'
    + '<div class="grid2">'
    + fld('bon', t('plBon')) + fld('qty', t('plQty'), last.qty)
    + fld('truck', t('plTruckNo')) + fld('driver', t('plDriver'))
    + fld('grade', t('plGrade'), rec.grade) + fld('content', t('plContent'), rec.content)
    + tfld('out', t('plOut')) + tfld('in', t('plIn'))
    + tfld('start', t('plStart')) + tfld('end', t('plEnd'))
    + fld('slump1', t('plSlump1')) + fld('additives', t('plAdditives'))
    + fld('slump2', t('plSlump2')) + fld('cubes', t('plCubes'), rec.cubes)
    + '</div>' + fld('notes', t('plNotes'))
    + '<div class="row-actions"><button class="btn" id="pltSave">' + t('plSave') + '</button><button class="btn sec" id="pltCancel">' + t('cancel') + '</button></div>');
  $('#pltCancel', box).onclick = closeModal;
  $('#pltSave', box).onclick = async () => {
    const row = {};
    PL_TRUCK_KEYS.forEach(k => { const el = document.getElementById('plt-' + k); if (el) row[k] = el.value.trim(); });
    for (const k of PL_TIME_KEYS) {
      const apEl = document.getElementById('plt-' + k + '-ap');
      const parsed = plParse12(row[k], apEl ? apEl.value : 'ص');
      if (parsed === null) { toast(t('plBadTime') + ': ' + t(k === 'out' ? 'plOut' : k === 'in' ? 'plIn' : k === 'start' ? 'plStart' : 'plEnd')); return; }
      row[k] = parsed;
    }
    if (row.start && row.end && row.end <= row.start) { toast(t('plBadOrder')); return; }
    if (idx >= 0) rec.rows[idx] = row; else rec.rows.push(row);
    rec.updated_at = nowIso();
    await dbPut('pourlogs', rec);
    closeModal(); toast(t('plTruckSaved'));
    go('pourlogSheet', rec.id);
  };
}

// Fill the sheet header (and one row per truck) from a pour the app already stores,
// plus the mix grade / cement content and the cube sets cast that day.
async function plFillFromPour(rec, pourId) {
  const pours = await dbAll('pours');
  const p = pours.find(x => x.id === pourId);
  if (!p) return;
  const mixes = await dbAll('mixes');
  const m = mixes.find(x => x.id === p.mix_id) || null;
  rec.date = p.date || rec.date;
  rec.plant = p.plant_name || rec.plant;
  rec.client = p.company || p.site || rec.client;
  rec.element = p.element || rec.element;
  if (m) {
    // the form asks for grade and cement content the way the plant quotes them (kg/cm2 and kg/m3)
    const fromName = /^\s*(\d{3})\s*\/\s*(\d{3})\s*$/.exec(String(m.name || ''));
    rec.grade = fromName ? fromName[1] : (m.grade ? String(Math.round(Number(m.grade) * KGCM2_PER_MPA)) : rec.grade);
    rec.content = fromName ? fromName[2] : (m.cement_kg ? String(m.cement_kg) : rec.content);
  }
  // cubes cast for this pour's date (same day, same mix when the app knows it)
  try {
    const sets = await dbAll('sets');
    const same = sets.filter(s => s.date === p.date && (!p.mix_id || s.mix_id === p.mix_id));
    if (same.length) rec.cubes = String(same.reduce((a, s) => a + (parseInt(s.cast_count, 10) || 0), 0));
  } catch (e) {}
  // one row per truck, quantity = truck capacity
  const cap = Number(p.truck_m3) || 0, vol = Number(p.vol) || 0;
  if (cap > 0 && vol > 0) {
    const k = Math.max(1, Math.ceil(vol / cap));
    rec.rows = [];
    for (let i = 0; i < k; i++) {
      const q = (i === k - 1) ? Math.max(0, vol - cap * (k - 1)) : cap;
      rec.rows.push({ qty: String(Math.round(q * 100) / 100), grade: rec.grade || '', content: rec.content || '', cubes: rec.cubes || '' });
    }
  }
  rec.pour_id = p.id;
  rec.updated_at = nowIso();
  await dbPut('pourlogs', rec);
}

// ---------- wiring ----------
EXTRA_VIEWS.pourlog = renderPourLog;
EXTRA_VIEWS.pourlogSheet = renderPourLogSheet;
// tools menu entry (wraps whatever the earlier modules added)
const plRenderTools = renderTools;
renderTools = async function (main) {
  await plRenderTools(main);
  const card = $('.card', main);
  if (!card) return;
  const d = document.createElement('div');
  d.className = 'list-item tap'; d.dataset.x = 'pourlog';
  d.innerHTML = '<div class="li-main"><div class="li-title">' + t('toolPourLog') + '</div></div><span>›</span>';
  d.onclick = () => go('pourlog');
  card.appendChild(d);
};
EXTRA_VIEWS.tools = renderTools;

// closing the preview (by any route) must drop the landscape @page rule, or every later
// print in the app - the portrait cube report included - would come out landscape.
const plCloseModal = closeModal;
closeModal = function () { plPageRule(false); plCloseModal(); };

// ?pl=<id> opens the sheet straight in print layout (printing or sharing one sheet);
// ?plview=<id> opens the entry screen of that pour.
(function plDeepLink() {
  document.addEventListener('DOMContentLoaded', () => {
    const mPrint = /[?&]pl=([^&]+)/.exec(location.search), mView = /[?&]plview=([^&]+)/.exec(location.search);
    if (!mPrint && !mView) return;
    let tries = 0;
    const iv = setInterval(async () => {
      if (++tries > 120) { clearInterval(iv); return; }
      if (!document.querySelector('#bottomnav button') || typeof _db === 'undefined' || !_db) return;
      clearInterval(iv);
      try {
        const id = decodeURIComponent((mPrint || mView)[1]);
        const rec = (await plAll()).find(x => x.id === id);
        if (!rec) return;
        if (mPrint) plPrintDoc(rec); else go('pourlogSheet', rec.id);
      } catch (e) { console.warn('pourlog deep link', e); }
    }, 100);
  });
})();
