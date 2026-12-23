/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra Go v2.1: backup share + storage protection, cost polish, fresh-concrete strings,
   per-project strength trend chart, monthly project PDF. Loaded after app.js and extras.js. */
'use strict';

const V21_AR = {
  freshTitle: 'بيانات الخرسانة الطازجة (اختياري)', slumpMm: 'الهبوط (مم)', tempC: 'الحرارة (°م)', pourTime: 'ساعة الصب',
  bkShare: 'مشاركة النسخة (واتساب / درايف)', bkSharedOk: 'تمت المشاركة', bkShareNo: 'المشاركة غير مدعومة في المتصفح ده، استخدم "نسخة احتياطية كاملة"',
  bkPersistOn: 'التخزين محمي: المتصفح مش هيمسح بياناتك تلقائيًا', bkPersistOff: 'التخزين غير مؤكد الحماية. خد نسخة احتياطية بانتظام',
  bkHomeNever: 'لسه ما أخدتش نسخة احتياطية من بياناتك', bkHomeOld: 'آخر نسخة احتياطية كانت من', bkHomeDays: 'يوم',
  costDate: 'آخر تحديث للأسعار', costNoDate: 'الأسعار لسه ما اتحفظتش',
  costRefTitle: 'مرجع للمقارنة فقط', costRef: 'مرجع تقريبي (ديسمبر 2026، مش أسعار رسمية ومش أسعار المصنع): الأسمنت العادي من حوالي 3,240 لحد 4,200 جنيه للطن حسب المصدر (تقرير وزارة الإسكان لنوفمبر: حوالي 4,050). أسعار الرمل والزلط بتختلف جدًا حسب المحجر والنقل. اكتب أسعار مورديك إنت.',
  costPerM3Short: 'تكلفة م³', toolTrend: 'اتجاه المقاومة للمشروع', toolMonthly: 'تقرير شهري للمشروع',
  trTitle: 'اتجاه المقاومة للمشروع', trNote: 'متوسط كل مجموعة عند العمر المختار، بالترتيب الزمني. النقطة الحمرا = مجموعة أقل من الحدود. الخط المتقطع = المقاومة المستهدفة للخلطة. للمتابعة فقط، مش حكم قبول.',
  trProject: 'المشروع', trMix: 'الخلطة', trAge: 'العمر (يوم)', trAll: 'كل المشاريع', trNoData: 'مفيش نتائج كسر كفاية للرسم (محتاج مجموعتين على الأقل بنتائج)',
  trMA: 'المتوسط المتحرك (3)', trTarget: 'المستهدف', trDown: 'الاتجاه نازل: آخر 3 مجموعات كل واحدة أقل من اللي قبلها. راجع الخلطة والخامات قبل ما تفشل مجموعة.',
  trFlat: 'مفيش اتجاه نازل واضح في آخر 3 مجموعات.', trSets: 'المجموعات', trAvgLbl: 'متوسط', trStatus: 'الحالة',
  mrTitle: 'تقرير شهري للمشروع', mrNote: 'ملف PDF واحد لكل مجموعات الشهر: ملخص، حسب الخلطة، قائمة المجموعات، ورسم الاتجاه.',
  mrMonth: 'الشهر', mrGen: 'إنشاء PDF', mrPreview: 'الملخص', mrSets: 'عدد المجموعات', mrTested: 'مكعبات مكسورة', mrFail: 'مجموعات أقل من الحدود', mrAvg28: 'متوسط 28 يوم',
  mrSecSum: 'ملخص الشهر', mrSecMix: 'حسب الخلطة', mrSecSets: 'المجموعات', mrSecChart: 'اتجاه المقاومة (28 يوم)', mrSecDiag: 'ملاحظات وتشخيص',
  mrColDate: 'التاريخ', mrColSet: 'الكود', mrColMix: 'الخلطة', mrColSets: 'مجموعات', mrColAvg7: 'متوسط 7', mrColAvg28: 'متوسط 28', mrColFail: 'أقل من الحدود', mrColSlump: 'هبوط', mrColTemp: 'حرارة',
  mrColStat: 'الحالة', mrColPct: '٪ المستهدف', mrPass: 'مطابق', mrFailS: 'أقل من الحدود', mrPend: 'قيد الانتظار', mrInsuf: 'غير كافٍ', mrNoSets: 'مفيش مجموعات في الشهر ده', mrPeriod: 'الفترة', mrPdfFail: 'تعذر إنشاء الملف',
  mrAllProj: 'كل المشاريع', mrProj: 'المشروع', mrUnit: 'الوحدة', mrNoteNoLimit: 'للمتابعة. قيم الحدود مدخلة من المستخدم وغير موثقة.'
};
const V21_EN = {
  freshTitle: 'Fresh concrete data (optional)', slumpMm: 'Slump (mm)', tempC: 'Temperature (°C)', pourTime: 'Pour time',
  bkShare: 'Share backup (WhatsApp / Drive)', bkSharedOk: 'Shared', bkShareNo: 'Sharing is not supported in this browser, use "Full backup"',
  bkPersistOn: 'Storage is protected: the browser will not clear your data automatically', bkPersistOff: 'Storage protection is not confirmed. Back up regularly',
  bkHomeNever: 'You have not backed up your data yet', bkHomeOld: 'Last backup was on', bkHomeDays: 'days',
  costDate: 'Prices last updated', costNoDate: 'Prices not saved yet',
  costRefTitle: 'Reference for comparison only', costRef: 'Rough reference (Dec 2026, not official, not factory prices): ordinary cement about 3,240 to 4,200 EGP per ton depending on source (Ministry of Housing November report: about 4,050). Sand and gravel prices vary widely by quarry and haulage. Enter your own suppliers\' prices.',
  costPerM3Short: 'Cost/m³', toolTrend: 'Project strength trend', toolMonthly: 'Monthly project report',
  trTitle: 'Project strength trend', trNote: 'Average of each set at the chosen age, in date order. Red dot = set below limits. Dashed line = the mix target strength. For monitoring only, not an acceptance verdict.',
  trProject: 'Project', trMix: 'Mix', trAge: 'Age (days)', trAll: 'All projects', trNoData: 'Not enough test results to chart (need at least 2 sets with results)',
  trMA: 'Moving average (3)', trTarget: 'Target', trDown: 'Trend is falling: each of the last 3 sets is lower than the one before. Check the mix and materials before a set fails.',
  trFlat: 'No clear falling trend in the last 3 sets.', trSets: 'Sets', trAvgLbl: 'Avg', trStatus: 'Status',
  mrTitle: 'Monthly project report', mrNote: 'One PDF for all sets of the month: summary, per mix, set list and trend chart.',
  mrMonth: 'Month', mrGen: 'Create PDF', mrPreview: 'Summary', mrSets: 'Sets', mrTested: 'Cubes tested', mrFail: 'Sets below limits', mrAvg28: '28-day average',
  mrSecSum: 'Month summary', mrSecMix: 'By mix', mrSecSets: 'Sets', mrSecChart: 'Strength trend (28 days)', mrSecDiag: 'Notes and diagnosis',
  mrColDate: 'Date', mrColSet: 'Code', mrColMix: 'Mix', mrColSets: 'Sets', mrColAvg7: '7d avg', mrColAvg28: '28d avg', mrColFail: 'Below limits', mrColSlump: 'Slump', mrColTemp: 'Temp',
  mrColStat: 'Status', mrColPct: '% of target', mrPass: 'Conforms', mrFailS: 'Below limits', mrPend: 'Pending', mrInsuf: 'Insufficient', mrNoSets: 'No sets in this month', mrPeriod: 'Period', mrPdfFail: 'Could not create the file',
  mrAllProj: 'All projects', mrProj: 'Project', mrUnit: 'Unit', mrNoteNoLimit: 'For monitoring. Limit values are user-entered and unverified.'
};
Object.assign(STR.ar, V21_AR); Object.assign(STR.en, V21_EN);

// ---------------- pure helpers (testable) ----------------
function v21SetAgeAvg(specs, age) {
  const vals = specs.filter(sp => sp.age_days === age && sp.strength_mpa != null && isFinite(sp.strength_mpa)).map(sp => sp.strength_mpa);
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}
// points: [{date,label,v,fail}] sorted by date. Falling = last 3 strictly decreasing.
function v21Trend(points) {
  const v = points.map(p => p.v);
  const ma = v.map((_, i) => i >= 2 ? (v[i] + v[i - 1] + v[i - 2]) / 3 : null);
  let falling = false;
  if (v.length >= 3) { const a = v[v.length - 3], b = v[v.length - 2], c = v[v.length - 1]; falling = a > b && b > c; }
  return { ma, falling };
}
function v21MonthOf(d) { return String(d || '').slice(0, 7); }
function v21StatusKey(ev) { return ev.status === 'fail' ? 'mrFailS' : ev.status === 'pass' ? 'mrPass' : ev.status === 'insufficient' ? 'mrInsuf' : 'mrPend'; }

// project/mix filtered rows with per-set averages: [{set, mix, specs, ev, a7, a28}]
async function v21Rows() {
  const [sets, specs, mixes] = await Promise.all([dbAll('sets'), dbAll('specimens'), dbAll('mixes')]);
  const mixMap = new Map(mixes.map(m => [m.id, m])), bySet = new Map();
  specs.forEach(sp => { (bySet.get(sp.set_id) || bySet.set(sp.set_id, []).get(sp.set_id)).push(sp); });
  return sets.filter(s => !s.archived).map(s => {
    const sp = bySet.get(s.id) || [], mix = mixMap.get(s.mix_id) || null;
    return { set: s, mix, specs: sp, ev: evalSet(sp, mix, priorTestResults(s, mix, sets, specs, mixes)), a7: v21SetAgeAvg(sp, 7), a28: v21SetAgeAvg(sp, 28) };
  }).sort((a, b) => a.set.date < b.set.date ? -1 : a.set.date > b.set.date ? 1 : 0);
}
function v21Fmt(mpa, dp) { return mpa == null ? '-' : fmtStrength(mpa); }

// ---------------- 1) backup: share + storage protection + home reminder ----------------
let V21_PERSIST = null;
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persisted().then(p => p ? (V21_PERSIST = true) : navigator.storage.persist().then(r => { V21_PERSIST = !!r; })).catch(() => {});
}
async function v21ShareBackup() {
  const payload = await fullBackupPayload();
  const name = 'mixora-full-backup-' + todayStr() + '.json';
  const file = new File([JSON.stringify(payload, null, 1)], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); S.lastBackupAt = Date.now(); saveSettings(); toast(t('bkSharedOk')); render(); }
    catch (e) { /* user cancelled */ }
  } else toast(t('bkShareNo'));
}
const v21RenderMore = renderMore;
renderMore = async function (main) {
  await v21RenderMore(main);
  const row = $('#bkExport') && $('#bkExport').parentNode;
  if (!row) return;
  const b = document.createElement('button'); b.className = 'btn sec'; b.id = 'bkShare'; b.textContent = t('bkShare'); b.onclick = v21ShareBackup;
  row.appendChild(b);
  const note = document.createElement('div'); note.className = 'note'; note.id = 'bkPersist';
  note.textContent = V21_PERSIST ? t('bkPersistOn') : t('bkPersistOff');
  row.parentNode.insertBefore(note, row);
};
const v21RenderHome = renderHome;
renderHome = async function (main) {
  await v21RenderHome(main);
  try {
    const n = (await dbAll('sets')).length;
    if (!n || backupDue()) return;
    const d = backupDaysSince();
    if (d != null && d < 7) return;
    const card = document.createElement('div'); card.className = 'card'; card.id = 'v21BkCard';
    card.innerHTML = '<div class="msg warn">' + (d == null ? t('bkHomeNever') : t('bkHomeOld') + ' ' + d + ' ' + t('bkHomeDays')) + '</div><div class="row-actions"><button class="btn small" id="v21BkNow">' + t('bkBackupNow') + '</button></div>';
    main.insertBefore(card, main.firstChild);
    $('#v21BkNow').onclick = fullBackupExport;
  } catch (e) { /* ignore */ }
};

// ---------------- 2) cost polish ----------------
const v21RenderCost = renderCost;
renderCost = async function (main) {
  await v21RenderCost(main);
  const C = S.costs || {};
  const cards = $$('.card', main);
  if (cards[0]) {
    const d = document.createElement('div'); d.className = 'note'; d.id = 'costDate';
    d.textContent = C.updated ? t('costDate') + ': ' + C.updated : t('costNoDate');
    const h = $$('h3', cards[0])[0]; if (h) h.parentNode.insertBefore(d, h.nextSibling);
    const ref = document.createElement('div'); ref.className = 'msg warn'; ref.style.marginTop = '10px';
    ref.innerHTML = '<b>' + t('costRefTitle') + ':</b> ' + esc(t('costRef'));
    cards[0].insertBefore(ref, cards[0].querySelector('.row-actions'));
    const sv = $('#cSave');
    if (sv) sv.addEventListener('click', () => { if (S.costs) { S.costs.updated = todayStr(); saveSettings(); } });
  }
};
EXTRA_VIEWS.cost = renderCost;
const v21RenderMixes = renderMixes;
renderMixes = async function (main) {
  await v21RenderMixes(main);
  try {
    const mixes = await dbAll('mixes'), C = S.costs || {}, cur = C.currency || '';
    $$('[data-edit]', main).forEach(btn => {
      const m = mixes.find(x => x.id === btn.dataset.edit); if (!m) return;
      const mc = mixCost(m, C), sub = btn.closest('.li-main').querySelector('.li-sub');
      if (sub && mc.complete) sub.insertAdjacentHTML('beforeend', ' · ' + t('costPerM3Short') + ' ' + bdiLtr(fmtNum(mc.total + (C.extra != null ? C.extra : 0), 0) + ' ' + cur));
    });
  } catch (e) { /* ignore */ }
};

// ---------------- 4) project strength trend ----------------
const V21S = { proj: '__all', mix: '', age: 28 };
function v21Options(list, cur, allLabel) {
  return (allLabel ? '<option value="__all"' + (cur === '__all' ? ' selected' : '') + '>' + esc(allLabel) + '</option>' : '')
    + list.map(x => '<option value="' + esc(x[0]) + '"' + (cur === x[0] ? ' selected' : '') + '>' + esc(x[1]) + '</option>').join('');
}
function v21Selection(rows) {
  let r = rows;
  if (V21S.proj !== '__all') r = r.filter(x => (x.set.project || '') === V21S.proj);
  const counts = {}; r.forEach(x => { const k = x.mix ? x.mix.id : ''; counts[k] = (counts[k] || 0) + 1; });
  const mixIds = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  if (!V21S.mix || !counts[V21S.mix]) V21S.mix = mixIds[0] || '';
  r = r.filter(x => (x.mix ? x.mix.id : '') === V21S.mix);
  const key = V21S.age === 7 ? 'a7' : 'a28';
  const pts = r.filter(x => x[key] != null).map(x => ({ date: x.set.date, label: x.set.label, v: x[key], fail: x.ev.status === 'fail', row: x }));
  return { rows: r, pts, mixIds, counts };
}
// draws the chart on a canvas; ASCII-only labels so it is safe to embed as an image
function v21DrawTrend(cv, pts, target, unitTxt) {
  const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, padL = 52, padR = 14, padT = 14, padB = 34;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
  if (pts.length < 2) return;
  const vals = pts.map(p => p.v).concat(target != null ? [target] : []);
  let lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
  const padV = (hi - lo || 1) * 0.15; lo -= padV; hi += padV;
  const X = i => padL + i * (W - padL - padR) / (pts.length - 1), Y = v => H - padB - (v - lo) / (hi - lo) * (H - padT - padB);
  ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1; ctx.fillStyle = '#475569'; ctx.font = '12px sans-serif'; ctx.textAlign = 'right';
  for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4; ctx.beginPath(); ctx.moveTo(padL, Y(v)); ctx.lineTo(W - padR, Y(v)); ctx.stroke(); ctx.fillText(fmtStrength(v), padL - 6, Y(v) + 4); }
  ctx.textAlign = 'center';
  const step = Math.max(1, Math.ceil(pts.length / 6));
  pts.forEach((p, i) => { if (i % step === 0 || i === pts.length - 1) ctx.fillText(p.date.slice(5), X(i), H - padB + 16); });
  if (target != null) { ctx.strokeStyle = '#16a34a'; ctx.setLineDash([6, 4]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(padL, Y(target)); ctx.lineTo(W - padR, Y(target)); ctx.stroke(); ctx.setLineDash([]); }
  const tr = v21Trend(pts);
  ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2; ctx.beginPath(); let st = false;
  tr.ma.forEach((m, i) => { if (m == null) return; st ? ctx.lineTo(X(i), Y(m)) : ctx.moveTo(X(i), Y(m)); st = true; }); ctx.stroke();
  ctx.strokeStyle = '#e8691e'; ctx.lineWidth = 2; ctx.beginPath(); pts.forEach((p, i) => { i ? ctx.lineTo(X(i), Y(p.v)) : ctx.moveTo(X(i), Y(p.v)); }); ctx.stroke();
  pts.forEach((p, i) => { ctx.fillStyle = p.fail ? '#dc2626' : '#e8691e'; ctx.beginPath(); ctx.arc(X(i), Y(p.v), 4.5, 0, 7); ctx.fill(); });
}
async function renderTrend(main) {
  const rows = await v21Rows();
  const projects = Array.from(new Set(rows.map(x => x.set.project || ''))).filter(Boolean).sort().map(p => [p, p]);
  if (V21S.proj !== '__all' && !projects.some(p => p[0] === V21S.proj)) V21S.proj = '__all';
  const sel = v21Selection(rows);
  const mixOpts = sel.mixIds.map(id => { const m = rows.find(x => x.mix && x.mix.id === id); return [id, m ? m.mix.name : '-']; });
  const mixObj = (rows.find(x => x.mix && x.mix.id === V21S.mix) || {}).mix || null;
  const g = mixObj ? gradeMpa(mixObj) : null;
  let html = xback() + '<div class="card"><h2>' + t('trTitle') + '</h2><div class="note">' + t('trNote') + '</div>'
    + '<label>' + t('trProject') + '</label><select id="trProj">' + v21Options(projects, V21S.proj, t('trAll')) + '</select>'
    + '<div class="grid2"><div><label>' + t('trMix') + '</label><select id="trMix">' + v21Options(mixOpts, V21S.mix) + '</select></div>'
    + '<div><label>' + t('trAge') + '</label><select id="trAge"><option value="28"' + (V21S.age === 28 ? ' selected' : '') + '>28</option><option value="7"' + (V21S.age === 7 ? ' selected' : '') + '>7</option></select></div></div>';
  if (sel.pts.length < 2) html += '<div class="empty">' + t('trNoData') + '</div>';
  else {
    const tr = v21Trend(sel.pts);
    html += '<canvas class="chart" id="trChart" width="640" height="260"></canvas>'
      + '<div class="note">● ' + t('trAvgLbl') + ' &nbsp; <span style="color:#f59e0b">━</span> ' + t('trMA') + (g ? ' &nbsp; <span style="color:#16a34a">┅</span> ' + t('trTarget') + ' ' + bdiLtr(fmtStrength(g) + ' ' + strengthUnitLabel()) : '') + '</div>'
      + '<div class="msg ' + (tr.falling ? 'warn' : '') + '">' + t(tr.falling ? 'trDown' : 'trFlat') + '</div>';
  }
  html += '</div>';
  if (sel.pts.length) {
    html += '<div class="card"><h3>' + t('trSets') + '</h3><div class="tbl"><table><thead><tr><th>' + t('date') + '</th><th>' + t('label') + '</th><th class="n">' + t('trAvgLbl') + ' ' + V21S.age + ' (' + strengthUnitLabel() + ')</th><th>' + t('trStatus') + '</th></tr></thead><tbody>'
      + sel.pts.slice().reverse().map(p => '<tr><td>' + bdiLtr(p.date) + '</td><td>' + bdiAr(p.label) + '</td><td class="n">' + bdiLtr(fmtStrength(p.v)) + '</td><td>' + statusBadge(p.row.ev) + '</td></tr>').join('')
      + '</tbody></table></div></div>';
  }
  main.innerHTML = html; xbackBind('tools');
  const re = () => renderTrend(main);
  $('#trProj').onchange = e => { V21S.proj = e.target.value; V21S.mix = ''; re(); };
  if ($('#trMix')) $('#trMix').onchange = e => { V21S.mix = e.target.value; re(); };
  $('#trAge').onchange = e => { V21S.age = parseInt(e.target.value, 10); re(); };
  if ($('#trChart')) v21DrawTrend($('#trChart'), sel.pts, g, strengthUnitLabel());
}
EXTRA_VIEWS.trend = renderTrend;

// ---------------- 5) monthly project report (vector PDF, own layout, same fonts as MxPdf) ----------------
const V21M = { month: todayStr().slice(0, 7), proj: '__all' };
function v21PdfBuild(JsPDF, d) {
  const pdf = new JsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  const F = window.MXFONTS;
  [['ar-Regular', 'MxAr', 'normal'], ['ar-Bold', 'MxAr', 'bold'], ['la-Regular', 'MxLa', 'normal'], ['la-Bold', 'MxLa', 'bold']].forEach(([n, fam, st]) => { pdf.addFileToVFS(n + '.ttf', F[n]); pdf.addFont(n + '.ttf', fam, st, 'Identity-H'); });
  const rtl = d.rtl, L = 15, R = 195, TOP = 14, BOT = 284, dir = rtl ? 'rtl' : 'ltr', anchor = rtl ? R : L, al = rtl ? 'right' : 'left';
  const isAr = ch => { const c = ch.codePointAt(0); return (c >= 1536 && c <= 1791) || (c >= 64336 && c <= 65023) || (c >= 65136 && c <= 65279) || c === 8204 || c === 8205; };
  const segs = s => { const out = []; let cur = null; for (const ch of s) { const c = ch.codePointAt(0), a = isAr(ch) || ((c === 32 || c === 160) && cur && cur.ar); if (cur && cur.ar === a) cur.t += ch; else { cur = { ar: a, t: ch }; out.push(cur); } } return out; };
  const width = (s, size, bold) => { pdf.setFontSize(size); let w = 0; segs(s).forEach(g => { pdf.setFont(g.ar ? 'MxAr' : 'MxLa', bold ? 'bold' : 'normal'); w += pdf.getTextWidth(g.t); }); return w; };
  const txt = (s, x, y, o) => {
    o = o || {}; const size = o.size || 10, bold = !!o.bold;
    const vis = window.MxPdf.visual(String(s == null ? '' : s), o.dir || 'auto'), w = width(vis, size, bold);
    let px = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
    pdf.setTextColor.apply(pdf, o.color || [26, 26, 26]); pdf.setFontSize(size);
    segs(vis).forEach(g => { pdf.setFont(g.ar ? 'MxAr' : 'MxLa', bold ? 'bold' : 'normal'); pdf.text(g.t, px, y, { isInputVisual: true, isOutputVisual: true, isInputRtl: false, isOutputRtl: false }); px += pdf.getTextWidth(g.t); });
    return w;
  };
  const NAVY = [18, 38, 63], BLUE = [27, 79, 156], BORDER = [185, 194, 207], PALE = [234, 240, 248], ZEBRA = [246, 248, 251];
  let y = TOP;
  const header = () => {
    let h = d.company ? 21 : 16;
    if (d.logo && d.logo.dataUrl) { const r = d.logo.w / d.logo.h; let w = h * r, hh = h; if (w > 46) { w = 46; hh = w / r; } pdf.addImage(d.logo.dataUrl, 'PNG', rtl ? L : R - w, TOP, w, hh); }
    if (d.company) txt(d.company, anchor, TOP + 3.4, { size: 9.5, bold: true, color: BLUE, align: al, dir });
    txt(d.title, anchor, TOP + (d.company ? 12.4 : 7), { size: 16, bold: true, color: NAVY, align: al, dir });
    txt(d.subtitle, anchor, TOP + (d.company ? 18.6 : 14), { size: 9.5, color: [85, 85, 85], align: al, dir });
    y = TOP + h + 3; pdf.setDrawColor.apply(pdf, BLUE); pdf.setLineWidth(0.7); pdf.line(L, y, R, y); y += 6;
  };
  const newPage = () => { pdf.addPage(); header(); };
  const section = title => {
    if (y + 20 > BOT - 4) newPage();
    pdf.setFillColor.apply(pdf, BLUE); pdf.rect(rtl ? R - 1.2 : L, y - 4.2, 1.2, 5.4, 'F');
    txt(title, rtl ? R - 3.2 : L + 3.2, y, { size: 11, bold: true, color: NAVY, align: al, dir }); y += 5;
  };
  const xs = widths => { const out = []; let off = 0; widths.forEach(w => { out.push(rtl ? anchor - off - w : anchor + off); off += w; }); return out; };
  const row = (cells, widths, o) => {
    o = o || {}; const hgt = o.h || 7, X = xs(widths);
    cells.forEach((c, i) => {
      if (o.fill) { pdf.setFillColor.apply(pdf, o.fill); pdf.rect(X[i], y, widths[i], hgt, 'F'); }
      pdf.setDrawColor.apply(pdf, o.border || BORDER); pdf.setLineWidth(0.2); pdf.rect(X[i], y, widths[i], hgt, 'S');
      const col = (o.colors && o.colors[i]) || o.color || [26, 26, 26];
      const bold = !!(o.bold || (o.boldCols && o.boldCols[i]));
      let size = o.size || 9, str = String(c == null ? '' : c);
      const maxW = widths[i] - 3;
      let w = width(window.MxPdf.visual(str, 'auto'), size, bold);
      while (w > maxW && size > 6) { size -= 0.5; w = width(window.MxPdf.visual(str, 'auto'), size, bold); }
      if (w > maxW) { while (str.length > 2 && width(window.MxPdf.visual(str + '\u2026', 'auto'), size, bold) > maxW) str = str.slice(0, -1); str += '\u2026'; }
      txt(str, X[i] + widths[i] / 2, y + hgt / 2 + 1.2, { size, bold, color: col, align: 'center' });
    });
    y += hgt;
  };
  const table = (head, rows, widths, colorFn) => {
    const hdr = () => row(head, widths, { fill: BLUE, border: BLUE, color: [255, 255, 255], bold: true, h: 7.6, size: 8.5 });
    if (y + 7.6 + 7 > BOT - 4) newPage();
    hdr();
    rows.forEach((r, i) => { if (y + 7 > BOT - 4) { newPage(); hdr(); } row(r, widths, { fill: i % 2 ? ZEBRA : null, colors: colorFn ? colorFn(r, i) : null }); });
    y += 7;
  };
  header();
  section(d.L.secSum); y += 1;
  const kw = [45, 45, 45, 45];
  row(d.kpi.map(k => k[0]), kw, { fill: PALE, bold: true, color: NAVY, h: 7.6, size: 8.5 });
  row(d.kpi.map(k => k[1]), kw, { h: 9, size: 11, bold: true });
  y += 3;
  if (d.proj) { txt(d.L.proj + ': ' + d.proj, anchor, y + 1, { size: 9, color: [85, 85, 85], align: al, dir }); y += 7; } else y += 3;
  if (!d.sets.length) { txt(d.L.noSets, anchor, y + 2, { size: 10, align: al, dir }); y += 10; }
  else {
    section(d.L.secMix); y += 1;
    table(d.mixHead, d.mixRows, [44, 20, 28, 28, 22, 38], null);
    if (d.chart) {
      const ch = 62; if (y + 12 + ch > BOT - 4) newPage();
      section(d.L.secChart); y += 1; pdf.addImage(d.chart, 'PNG', L, y, R - L, ch); y += ch + 6;
      txt(d.L.chartNote, anchor, y, { size: 8.5, color: [102, 102, 102], align: al, dir }); y += 8;
    }
    section(d.L.secSets); y += 1;
    table(d.setHead, d.setRows, d.setW, (r, i) => { const c = []; c[d.statCol] = d.setFail[i] ? [170, 30, 30] : [26, 26, 26]; return c; });
    if (d.diagItems.length) {
      section(d.L.secDiag); y += 1;
      d.diagItems.forEach(it => {
        const lines = v21Wrap(txt, width, window.MxPdf.visual, it, R - L - 6, 9.5, dir);
        const hgt = 5 + lines.length * 5; if (y + hgt > BOT - 4) newPage();
        pdf.setDrawColor.apply(pdf, BORDER); pdf.setLineWidth(0.2); pdf.rect(L, y, R - L, hgt, 'S');
        lines.forEach((ln, i) => txt(ln, anchor + (rtl ? -3 : 3), y + 5 + i * 5, { size: 9.5, align: al, dir })); y += hgt + 2;
      });
    }
  }
  if (y + 30 > BOT - 3) newPage();
  const sy = BOT - 10, sw = 52, gap = (R - L - sw * 3) / 2;
  d.sig.forEach((s, i) => { const x = rtl ? R - sw - i * (sw + gap) : L + i * (sw + gap); pdf.setDrawColor(51, 51, 51); pdf.setLineWidth(0.3); pdf.line(x, sy - 8, x + sw, sy - 8); if (d.sigImg && i === d.sigSlot) { const q = d.sigImg, ih = Math.min(15, sw * 0.84 * q.h / q.w), iw = ih * q.w / q.h; try { pdf.saveGraphicsState(); pdf.setGState(new pdf.GState({ opacity: 0.94 })); pdf.addImage(q.dataUrl, 'PNG', x + (sw - iw) / 2, sy - 8 - ih + 1.1, iw, ih); pdf.restoreGraphicsState(); } catch (e) {} } txt(s, x + sw / 2, sy - 2.5, { size: 9.5, bold: true, color: NAVY, align: 'center', dir }); });
  const n = pdf.getNumberOfPages();
  for (let p = 1; p <= n; p++) { pdf.setPage(p); pdf.setDrawColor(207, 214, 224); pdf.setLineWidth(0.2); pdf.line(L, BOT, R, BOT); txt('MixOra CMD', rtl ? L : R, BOT + 5, { size: 8, color: [119, 119, 119], align: rtl ? 'left' : 'right', dir: 'ltr' }); txt(d.L.page + ' ' + p + ' / ' + n, anchor, BOT + 5, { size: 8, color: [119, 119, 119], align: al, dir }); }
  return pdf;
}
// simple word wrap by measured width (shaped text)
function v21Wrap(txt, width, visual, text, maxW, size, dir) {
  const out = [];
  String(text).split(/\r?\n/).forEach(par => {
    const words = par.split(/\s+/).filter(Boolean); let cur = '';
    if (!words.length) { out.push(''); return; }
    words.forEach(w => { const t2 = cur ? cur + ' ' + w : w; if (cur && width(visual(t2, dir), size, false) > maxW) { out.push(cur); cur = w; } else cur = t2; });
    out.push(cur);
  });
  return out.slice(0, 8);
}
async function v21MonthData() {
  const rows = (await v21Rows()).filter(x => v21MonthOf(x.set.date) === V21M.month && (V21M.proj === '__all' || (x.set.project || '') === V21M.proj));
  const a28 = rows.map(x => x.a28).filter(v => v != null);
  const tested = rows.reduce((n, x) => n + x.specs.filter(sp => sp.strength_mpa != null).length, 0);
  const fails = rows.filter(x => x.ev.status === 'fail').length;
  const mixMap = new Map();
  rows.forEach(x => { const k = x.mix ? x.mix.name : '-'; const o = mixMap.get(k) || { name: k, grade: x.mix ? gradeMpa(x.mix) : null, n: 0, a7: [], a28: [], fail: 0 }; o.n++; if (x.a7 != null) o.a7.push(x.a7); if (x.a28 != null) o.a28.push(x.a28); if (x.ev.status === 'fail') o.fail++; mixMap.set(k, o); });
  return { rows, a28, tested, fails, mixes: Array.from(mixMap.values()), avg28: a28.length ? a28.reduce((a, b) => a + b, 0) / a28.length : null };
}
async function renderMonthly(main) {
  const all = await v21Rows();
  const projects = Array.from(new Set(all.map(x => x.set.project || ''))).filter(Boolean).sort().map(p => [p, p]);
  if (V21M.proj !== '__all' && !projects.some(p => p[0] === V21M.proj)) V21M.proj = '__all';
  const m = await v21MonthData();
  let html = xback() + '<div class="card"><h2>' + t('mrTitle') + '</h2><div class="note">' + t('mrNote') + '</div>'
    + '<div class="grid2"><div><label>' + t('mrMonth') + '</label><input type="month" id="mrMonth" value="' + esc(V21M.month) + '"></div>'
    + '<div><label>' + t('trProject') + '</label><select id="mrProj">' + v21Options(projects, V21M.proj, t('mrAllProj')) + '</select></div></div>'
    + '<h3>' + t('mrPreview') + '</h3><div class="kpis">' + kpi(m.rows.length, t('mrSets')) + kpi(m.tested, t('mrTested')) + kpi(m.fails, t('mrFail')) + kpi(m.avg28 != null ? fmtStrength(m.avg28) : '-', t('mrAvg28') + ' ' + strengthUnitLabel()) + '</div>'
    + (m.rows.length ? '' : '<div class="empty">' + t('mrNoSets') + '</div>')
    + '<div class="msg warn">' + verifNote() + '</div>'
    + '<div class="row-actions noprint"><button class="btn" id="mrGen"' + (m.rows.length ? '' : ' disabled') + '>' + t('mrGen') + '</button><button class="btn sec" id="mrWa"' + (m.rows.length ? '' : ' disabled') + '>' + t('waBtn') + '</button></div></div>';
  main.innerHTML = html; xbackBind('tools');
  $('#mrMonth').onchange = e => { if (e.target.value) { V21M.month = e.target.value; renderMonthly(main); } };
  $('#mrProj').onchange = e => { V21M.proj = e.target.value; renderMonthly(main); };
  $('#mrGen').onclick = () => v21MonthlyPdf(m, 'save');
  $('#mrWa').onclick = () => v21MonthlyPdf(m, 'wa');
}
async function v21MonthlyPdf(m, mode) {
  if (!(window.jspdf && window.jspdf.jsPDF) || !window.MxPdf || !window.MXFONTS) { toast(t('pdfFail')); return; }
  toast(t('pdfWait'));
  try {
    const rtl = S.lang !== 'en', u = strengthUnitLabel();
    let logo = null;
    if (repLogo()) logo = await new Promise(res => { const im = new Image(); im.onload = () => res({ dataUrl: repLogo(), w: im.naturalWidth || 1, h: im.naturalHeight || 1 }); im.onerror = () => res(null); im.src = repLogo(); });
    // chart: 28-day set averages in date order (all sets of the selection, one mix at a time would hide others, so use ratio-free raw values only when a single mix)
    const pts = m.rows.filter(x => x.a28 != null).map(x => ({ date: x.set.date, label: x.set.label, v: x.a28, fail: x.ev.status === 'fail', mix: x.mix ? x.mix.id : '' }));
    let chart = null;
    const oneMix = new Set(pts.map(p => p.mix)).size === 1;
    if (pts.length >= 2 && oneMix) {
      const cv = document.createElement('canvas'); cv.width = 1000; cv.height = 300;
      const mx = m.rows.find(x => x.mix); const g = mx && mx.mix ? gradeMpa(mx.mix) : null;
      v21DrawTrend(cv, pts, g, u); chart = cv.toDataURL('image/png');
    }
    const first = m.rows[0];
    const seq = m.rows.map(x => x);
    const pctOf = (v, mix) => { const g = gradeMpa(mix); return (v != null && g) ? fmtNum(v / g * 100, 1) : '-'; };
    const rowsD = seq.map(x => [x.set.date, x.set.label, x.mix ? x.mix.name : '-', v21Fmt(x.a7), v21Fmt(x.a28),
      pctOf(x.a28 != null ? x.a28 : x.a7, x.mix),
      x.set.slump_mm != null ? fmtNum(x.set.slump_mm, 0) : '-', x.set.temp_c != null ? fmtNum(x.set.temp_c, 1) : '-', t(v21StatusKey(x.ev))]);
    const diagItems = seq.filter(x => (x.set.diagnosis_text && x.set.diagnosis_text.trim()) || x.ev.status === 'fail').map(x => {
      const txtD = (x.set.diagnosis_text && x.set.diagnosis_text.trim()) || diagnose(x.specs, x.mix).map(k => t(k)).join(' · ');
      return x.set.label + ' (' + x.set.date + '): ' + txtD;
    });
    const projName = V21M.proj === '__all' ? t('mrAllProj') : V21M.proj;
    const data = {
      rtl, company: repCompany(), title: t('mrTitle'), subtitle: t('mrMonth') + ': ' + V21M.month + '   |   ' + t('trProject') + ': ' + projName, logo,
      L: { secSum: t('mrSecSum'), secMix: t('mrSecMix'), secSets: t('mrSecSets'), secChart: t('mrSecChart'), secDiag: t('mrSecDiag'), noSets: t('mrNoSets'), proj: t('mrProj'), page: t('rpPage'), chartNote: t('mrNoteNoLimit') + ' (' + u + ')' },
      proj: null,
      kpi: [[t('mrSets'), String(m.rows.length)], [t('mrTested'), String(m.tested)], [t('mrFail'), String(m.fails)], [t('mrAvg28') + ' ' + u, m.avg28 != null ? fmtStrength(m.avg28) : '-']],
      sets: m.rows,
      mixHead: [t('mrColMix'), t('mrColSets'), t('mrColAvg7') + ' ' + u, t('mrColAvg28') + ' ' + u, t('mrColPct'), t('mrColFail')],
      mixRows: m.mixes.map(o => { const mv = o.a28.length ? o.a28.reduce((a, b) => a + b, 0) / o.a28.length : (o.a7.length ? o.a7.reduce((a, b) => a + b, 0) / o.a7.length : null);
      return [o.name, String(o.n), o.a7.length ? fmtStrength(o.a7.reduce((a, b) => a + b, 0) / o.a7.length) : '-', o.a28.length ? fmtStrength(o.a28.reduce((a, b) => a + b, 0) / o.a28.length) : '-', (mv != null && o.grade) ? fmtNum(mv / o.grade * 100, 1) : '-', String(o.fail)]; }),
      chart,
      setHead: [t('mrColDate'), t('mrColSet'), t('mrColMix'), t('mrColAvg7'), t('mrColAvg28'), t('mrColPct'), t('mrColSlump'), t('mrColTemp'), t('mrColStat')],
      setW: [18, 34, 22, 15, 15, 20, 12, 12, 32],
      setRows: rowsD, setFail: seq.map(x => x.ev.status === 'fail'), statCol: 8,
      diagItems, sig: [t('rpSigQC'), t('rpSigLab'), t('rpSigPM')], sigImg: await loadSigImg(), sigSlot: sigSlotIdx()
    };
    const pdf = v21PdfBuild(window.jspdf.jsPDF, data);
    await deliverPdf(pdf, 'MixOra-' + V21M.month + (V21M.proj === '__all' ? '' : '-' + V21M.proj.replace(/[^\w\u0600-\u06FF-]+/g, '_')) + '.pdf', S.brandTitle + ' - ' + t('mrTitle') + ' ' + V21M.month, mode);
  } catch (e) { console.error(e); toast(t('mrPdfFail')); }
}
EXTRA_VIEWS.monthly = renderMonthly;

// ---------------- labels: PDF sheet (phone browsers often print a blank page, so give a real PDF) ----------------
async function v21LabelsPdf(labs, shareIt) {
  if (!(window.jspdf && window.jspdf.jsPDF) || !window.MxPdf || !window.MXFONTS) { toast(t('pdfFail')); return; }
  if (!labs.length) return;
  toast(t('pdfWait'));
  try {
    const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    const F = window.MXFONTS, rtl = S.lang !== 'en';
    [['ar-Regular', 'MxAr', 'normal'], ['ar-Bold', 'MxAr', 'bold'], ['la-Regular', 'MxLa', 'normal'], ['la-Bold', 'MxLa', 'bold']].forEach(([n, fam, st]) => { pdf.addFileToVFS(n + '.ttf', F[n]); pdf.addFont(n + '.ttf', fam, st, 'Identity-H'); });
    const isAr = ch => { const c = ch.codePointAt(0); return (c >= 1536 && c <= 1791) || (c >= 64336 && c <= 65023) || (c >= 65136 && c <= 65279) || c === 8204 || c === 8205; };
    const segs = s => { const out = []; let cur = null; for (const ch of s) { const c = ch.codePointAt(0), a = isAr(ch) || ((c === 32 || c === 160) && cur && cur.ar); if (cur && cur.ar === a) cur.t += ch; else { cur = { ar: a, t: ch }; out.push(cur); } } return out; };
    const meas = (vis, size, bold) => { pdf.setFontSize(size); let w = 0; segs(vis).forEach(g => { pdf.setFont(g.ar ? 'MxAr' : 'MxLa', bold ? 'bold' : 'normal'); w += pdf.getTextWidth(g.t); }); return w; };
    const txt = (str, x, y, size, bold, right, color, maxW, dv) => {
      let vis = window.MxPdf.visual(String(str), dv || 'auto'), w = meas(vis, size, bold);
      while (maxW && w > maxW && size > 6) { size -= 0.5; w = meas(vis, size, bold); }
      if (maxW && w > maxW) { let raw = String(str); while (raw.length > 2 && w > maxW) { raw = raw.slice(0, -1); vis = window.MxPdf.visual(raw + '...', 'auto'); w = meas(vis, size, bold); } }
      let px = right ? x - w : x; pdf.setTextColor.apply(pdf, color || [0, 0, 0]);
      segs(vis).forEach(g => { pdf.setFont(g.ar ? 'MxAr' : 'MxLa', bold ? 'bold' : 'normal'); pdf.text(g.t, px, y, { isInputVisual: true, isOutputVisual: true, isInputRtl: false, isOutputRtl: false }); px += pdf.getTextWidth(g.t); });
    };
    const CW = 85, CH = 53, COLS = 2, ROWS = 5, X0 = (210 - CW * COLS) / 2, Y0 = (297 - CH * ROWS) / 2, QS = 34, PAD = 3;
    labs.forEach((l, i) => {
      if (i && i % (COLS * ROWS) === 0) pdf.addPage();
      const k = i % (COLS * ROWS), cx = X0 + (k % COLS) * CW, cy = Y0 + Math.floor(k / COLS) * CH;
      pdf.setDrawColor(150, 150, 150); pdf.setLineWidth(0.2); pdf.rect(cx, cy, CW, CH);
      const q = qrcode(0, 'M'); q.addData(l.payload); q.make();
      const n = q.getModuleCount(), m = QS / (n + 2);
      const qx = rtl ? cx + CW - PAD - QS : cx + PAD, qy = cy + (CH - QS) / 2;
      pdf.setFillColor(0, 0, 0);
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) pdf.rect(qx + (c + 1) * m, qy + (r + 1) * m, m + 0.02, m + 0.02, 'F');
      const x0 = rtl ? qx - 3 : qx + QS + 3, tw = CW - PAD * 2 - QS - 3, xe = rtl ? x0 - tw : x0 + tw;
      txt(l.code, x0, cy + 7, 10, true, rtl, null, tw, 'ltr');
      const fields = [[t('lbClient'), l.info.client], [t('lbPour'), l.date], [t('lbDue'), l.due], [t('lbTech'), l.info.tech], [t('lbCons'), l.info.cons]];
      fields.forEach((f, j) => {
        const y = cy + 12.5 + j * 7.6;
        txt(f[0], x0, y, 5.5, false, rtl, [90, 90, 90], tw);
        if (f[1]) txt(f[1], x0, y + 3.4, 8.5, true, rtl, null, tw);
        pdf.setDrawColor(200, 200, 200); pdf.setLineWidth(0.1); pdf.line(Math.min(x0, xe), y + 4.3, Math.max(x0, xe), y + 4.3);
      });
    });
    const name = 'MixOra-labels.pdf';
    const blob = pdf.output('blob');
    if (shareIt && navigator.canShare) {
      const file = new File([blob], name, { type: 'application/pdf' });
      if (navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    }
    pdf.save(name);
  } catch (e) { console.error(e); toast(t('mrPdfFail')); }
}
(function () {
  const orig = EXTRA_VIEWS.labels;
  EXTRA_VIEWS.labels = async function (main) {
    await orig(main);
    const row = main.querySelector('#lbPrint') && main.querySelector('#lbPrint').parentNode; if (!row || main.querySelector('#lbPdf')) return;
    const b = document.createElement('button'); b.className = 'btn sec'; b.id = 'lbPdf'; b.textContent = S.lang === 'en' ? 'PDF sheet (share / save)' : 'ملف PDF (مشاركة / حفظ)';
    row.appendChild(b);
    b.onclick = async () => { const [sets, specs] = await Promise.all([dbAll('sets'), dbAll('specimens')]); const st = XS.lb, set = sets.find(x => x.id === st.set); if (set) v21LabelsPdf(labelsFor(set, specs, st.open), true); };
  };
})();

if (typeof module !== 'undefined') module.exports = { v21Trend, v21SetAgeAvg };
