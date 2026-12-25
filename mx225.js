/* MixOra v2.25 preview — (1) certificate of analysis, (2) calibration expiry alerts, (3) per-mix trend chart.
   Loaded last. Adds screens and buttons by decorating the existing views; it does not edit any stored record
   except one additive field on a cube that is crushed while a device is out of calibration (calib_warn). */
(function () {
  'use strict';
  const EN = () => S.lang === 'en';
  const L = (a, e) => (EN() ? e : a);
  const esc2 = s => esc(s);
  const pct = (v, g) => (v != null && g ? fmtNum(v / g * 100, 1) : '-');
  // any string that lands on the printed sheet goes through this: tags and entities never do
  const plain = s => String(s == null ? '' : s).replace(/<[^>]*>/g, ' ').replace(/&[a-zA-Z#0-9]{2,8};/g, ' ').replace(/\s+/g, ' ').trim();

  /* ================= 1. CERTIFICATE OF ANALYSIS ================= */
  function certNo(mix, set) {
    const code = String((mix && mix.name) || 'MIX').replace(/[^0-9A-Za-z\u0600-\u06FF]/g, '').slice(0, 8) || 'MIX';
    const tail = String(set.id || '').replace(/[^0-9A-Za-z]/g, '').slice(-5).toUpperCase() || '00000';
    return 'COA-' + code + '-' + String(set.date || todayStr()).replace(/-/g, '') + '-' + tail;
  }
  function evalText(ev) {
    const f = (ev.findings || []);
    return (ev.status === 'fail' ? t('failP') + (f.length ? ': ' : '') : ev.status === 'insufficient' ? t('insufficient') + (f.length ? ': ' : '') : '')
      + (f.length ? summarizeFindings(f).join(' · ')
        : (ev.tested ? (ev.limits && !ev.limits.userSet ? t('passDefault') : t('passP')) + ' (' + verifLabel() + ')' : t('pending')));
  }
  function certVerdict(ev) {
    if (!ev.has28) return { cls: 'mut', txt: L('مفيش حكم نهائي — العينة لسه من غير نتيجة ٢٨ يوم، والنتايج الأقل من ٢٨ يوم استرشادية بس.', 'No final verdict - the sample has no 28-day result yet; results under 28 days are indicative only.') };
    if (ev.status === 'pending') return { cls: 'mut', txt: t('pending') };
    return { cls: statusClass(ev), txt: evalText(ev) };
  }
  function statusClass(ev) {
    if (ev.status === 'pass') return (ev.limits && !ev.limits.userSet) ? 'warn' : 'ok';
    if (ev.status === 'fail') return 'bad';
    return 'mut';
  }
  function sheetHtml(mix, set, specs, ev) {
    const g = gradeMpa(mix), m = mix || {};
    const inc = (specs || []).filter(sp => !sp.excluded);
    const excN = (specs || []).length - inc.length;
    const groups = groupByAge(inc);
    const ages = Object.keys(groups).filter(a => groupStrengths(groups[a]).length).sort((a, b) => a - b);
    let rows = '';
    ages.forEach(age => {
      const list = groups[age].filter(sp => sp.strength_mpa != null && isFinite(sp.strength_mpa)).sort((a, b) => (a.n || 0) - (b.n || 0));
      const vals = groupStrengths(list);
      const res = cubeAverage(vals, 20);
      const tMpa = res.ok ? res.average : null;
      const mpaTxt = vals.map(v => fmtNum(v, 1)).join(' · ');
      const kgTxt = vals.map(v => fmtNum(v * KGCM2_PER_MPA, 0)).join(' · ');
      rows += '<tr><td class="ages">' + bdiLtr(age) + '</td><td>' + bdiLtr(String(vals.length)) + '</td>'
        + '<td>' + bdiLtr(mpaTxt) + '</td><td>' + bdiLtr(kgTxt) + '</td>'
        + '<td><b>' + (tMpa != null ? bdiLtr(fmtNum(tMpa, 2)) : (vals.length < 3 ? L('أقل من ٣ مكعبات', 'under 3 cubes') : '-')) + '</b></td>'
        + '<td><b>' + (tMpa != null ? bdiLtr(fmtNum(tMpa * KGCM2_PER_MPA, 0)) : '-') + '</b></td>'
        + '<td>' + bdiLtr(pct(tMpa, g)) + '</td></tr>';
    });
    if (!rows) rows = '<tr><td colspan="7">' + L('مفيش نتائج مسجّلة للعينة دي', 'No results recorded for this sample') + '</td></tr>';
    const info = [];
    const kv = (l1, v1, l2, v2) => '<tr><td>' + esc2(l1) + '</td><td>' + v1 + '</td><td>' + esc2(l2) + '</td><td>' + v2 + '</td></tr>';
    info.push(kv(t('mix'), bdiAr(m.name || '-'), t('target'), g ? bdiLtr(fmtNum(g, 1) + ' MPa / ' + fmtNum(g * KGCM2_PER_MPA, 0) + ' kg/cm²') : '-'));
    info.push(kv(t('rpCast'), bdiLtr(set.date + (set.pour_time ? '  ' + set.pour_time : '')), t('label'), bdiAr(set.label || '-')));
    info.push(kv(t('project'), bdiAr(set.project || '-'), t('setSupplier'), bdiAr(set.supplier || '-')));
    if (set.batch_no || set.batches || set.trucks || set.pour_no) info.push(kv(t('pourBatchNo'), bdiLtr([set.batch_no, set.batches].filter(Boolean).join(' / ') || '-'), t('pourTrucks'), bdiLtr(set.trucks != null ? String(set.trucks) : '-')));
    if (set.slump_mm != null || set.temp_c != null) info.push(kv(t('slumpMm'), set.slump_mm != null ? bdiLtr(fmtNum(set.slump_mm, 0)) : '-', t('tempC'), set.temp_c != null ? bdiLtr(fmtNum(set.temp_c, 1)) : '-'));
    const lim = ev.limits;
    const limTbl = lim ? '<table class="res"><thead><tr><th>' + esc2(plain(t('rpLimSingle'))) + '</th><th>' + esc2(plain(t('rpLimAvg') + ' (' + lim.avgCount + ' ' + t('rpSamples') + ')')) + '</th></tr></thead><tbody><tr>'
      + '<td>&ge; ' + bdiLtr(fmtNum(lim.singleMin, 1) + ' MPa / ' + fmtNum(lim.singleMin * KGCM2_PER_MPA, 0) + ' kg/cm²') + '</td>'
      + '<td>&ge; ' + bdiLtr(fmtNum(lim.avgMin, 1) + ' MPa / ' + fmtNum(lim.avgMin * KGCM2_PER_MPA, 0) + ' kg/cm²') + '</td></tr></tbody></table>' : '';
    const limNote = lim ? '<div class="c-note">' + esc2(plain(t('limitsApplied') + '. ' + (lim.userSet ? t('limitsSrcUser') : t('limitsSrcDefault'))
      + ' · ' + t('codeRefNote') + ': ' + codeRef() + ' (' + t('codeNotApplied') + ')')) + '</div>' : '';
    const comp = [
      [t('cement'), m.cement_kg != null ? fmtNum(m.cement_kg, 0) + ' kg' : '-'],
      [t('water'), m.water_l != null ? fmtNum(m.water_l, 0) + ' L' + (m.water_ext_l ? ' + ' + fmtNum(m.water_ext_l, 0) + ' L' : '') : '-'],
      [t('sand'), m.sand_kg != null ? fmtNum(m.sand_kg, 0) + ' kg' : '-'],
      [t('gravel1'), m.gravel1_kg != null ? fmtNum(m.gravel1_kg, 0) + ' kg' : '-'],
      [t('gravel2'), m.gravel2_kg != null ? fmtNum(m.gravel2_kg, 0) + ' kg' : '-'],
      [t('admix'), m.admixture_ml != null ? fmtNum(m.admixture_ml, 0) + ' ml' : '-'],
      ['w/c', m.wc != null ? String(m.wc) : '-'],
      [t('cementType'), m.cement_type ? String(m.cement_type) : '-']
    ];
    let compRows = '';
    for (let i = 0; i < comp.length; i += 2) {
      const a = comp[i], b2 = comp[i + 1] || ['', ''];
      compRows += '<tr><td>' + esc2(plain(a[0])) + '</td><td>' + bdiLtr(a[1]) + '</td><td>' + esc2(plain(b2[0])) + '</td><td>' + bdiLtr(b2[1]) + '</td></tr>';
    }
    const logo = repLogo(), co = repCompany() || S.brandTitle || 'MixOra CMD';
    return '<div class="cert-sheet" id="certSheet" dir="' + (EN() ? 'ltr' : 'rtl') + '">'
      + '<div class="c-head"><div class="c-co">' + (logo ? '<img src="' + logo + '" alt="">' : '')
      + '<div><h1>' + esc2(plain(co)) + '</h1><small>' + esc2(plain(S.brandSub || '')) + ' · ' + L('إدارة الجودة', 'Quality control') + '</small></div></div>'
      + '<div class="c-no">' + L('رقم الشهادة', 'Certificate no.') + '<br><b>' + esc2(plain(certNo(m, set))) + '</b><br>' + L('تاريخ الإصدار', 'Issued') + ': ' + bdiLtr(todayStr()) + '</div></div>'
      + '<h2 class="c-title">' + L('شهادة تحليل مقاومة الخرسانة', 'Certificate of analysis - concrete strength') + '</h2>'
      + '<p class="c-sub">' + L('نتائج كسر مكعبات عينة من الخلطة المذكورة', 'Cube crushing results for the mix and sample below') + '</p>'
      + '<table class="kv"><tbody>' + info.join('') + '</tbody></table>'
      + '<h3>' + L('نتائج الاختبار', 'Test results') + '</h3>'
      + '<table class="res"><thead><tr><th>' + L('العمر (يوم)', 'Age (days)') + '</th><th>' + L('عدد المكعبات', 'Cubes') + '</th>'
      + '<th>MPa</th><th>kg/cm²</th><th>' + L('نتيجة الاختبار MPa', 'Test result MPa') + '</th><th>' + L('نتيجة الاختبار kg/cm²', 'Test result kg/cm²') + '</th><th>% ' + L('من الرتبة', 'of grade') + '</th></tr></thead><tbody>'
      + rows + '</tbody></table>'
      + (excN ? '<div class="c-note">' + L('مكعبات مستبعدة من التقييم: ' + excN, 'Cubes excluded from the evaluation: ' + excN) + '</div>' : '')
      + '<h3>' + L('الحكم', 'Verdict') + '</h3>' + limTbl
      + '<p class="c-verdict ' + certVerdict(ev).cls + '">' + esc2(plain(certVerdict(ev).txt)) + '</p>' + limNote
      + '<div class="c-note">' + esc2(plain(t('evalPrelim'))) + '</div>'
      + '<h3>' + L('مكونات الخلطة', 'Mix composition') + '</h3><table class="comp"><tbody>' + compRows + '</tbody></table>'
      + (m.notes ? '<div class="c-note">' + L('ملاحظات الخلطة', 'Mix notes') + ': ' + esc2(plain(m.notes)) + '</div>' : '')
      + '<div class="c-sign"><div>' + (S.sig ? '<img class="c-sigimg" src="' + S.sig + '" alt="">' : '')
      + (S.engName ? '<b>' + esc2(plain(S.engName)) + '</b>' : '') + L('مهندس الجودة', 'Quality engineer') + '</div>'
      + '<div><b>' + bdiLtr(todayStr()) + '</b>' + L('التاريخ', 'Date') + '</div></div>'
      + '<div class="c-foot"><span>' + esc2(plain(certNo(m, set))) + '</span><span>' + esc2(plain(co)) + '</span><span>MixOra CMD</span></div></div>';
  }
  function fitSheet(box) {
    const fit = $('.cert-fit', box), sheet = $('#certSheet', box);
    if (!fit || !sheet) return;
    const zoom = box.dataset.zoom === '1';
    sheet.style.transform = 'none';
    const avail = fit.clientWidth - 16;
    const s = zoom ? 1 : Math.min(1, avail / sheet.offsetWidth);
    sheet.style.transform = 'scale(' + s + ')';
    fit.style.height = zoom ? 'auto' : Math.round(sheet.offsetHeight * s + 16) + 'px';
  }
  async function openCert(set, mix, specs, ev) {
    if (!ev) {
      const all = await Promise.all([dbAll('sets'), dbAll('mixes'), dbAll('specimens')]);
      const pr = priorTestResults(set, mix, all[0], all[2], all[1]);
      ev = evalSet(specs, mix, pr);
    }
    const box = openModal('<div class="cert-doc">'
      + '<div class="cert-bar noprint"><div style="display:flex;gap:8px;align-items:center;flex:1;min-width:0">'
      + '<input id="certEng" placeholder="' + esc2(L('اسم المهندس', 'Engineer name')) + '" value="' + esc2(S.engName || '') + '" style="max-width:190px;margin:0;padding:8px 10px">'
      + '</div><div class="row-actions" style="margin:0">'
      + '<button class="btn small" id="certPrint">' + L('طباعة / PDF', 'Print / PDF') + '</button>'
      + '<button class="btn sec small" id="certZoom">' + L('تكبير', 'Zoom') + '</button>'
      + '<button class="btn sec small" id="certClose">' + t('close') + '</button></div></div>'
      + '<div class="cert-fit">' + sheetHtml(mix, set, specs, ev) + '</div></div>');
    const redraw = () => { $('.cert-fit', box).innerHTML = sheetHtml(mix, set, specs, ev); fitSheet(box); };
    fitSheet(box);
    $('#certEng', box).onchange = e => { S.engName = e.target.value.trim(); saveSettings(); redraw(); };
    $('#certZoom', box).onclick = () => { box.dataset.zoom = box.dataset.zoom === '1' ? '0' : '1'; fitSheet(box); };
    $('#certPrint', box).onclick = () => { box.dataset.zoom = '0'; fitSheet(box); setTimeout(() => window.print(), 120); };
    $('#certClose', box).onclick = closeModal;
    window.addEventListener('resize', () => fitSheet(box), { once: true });
    return box;
  }
  async function pickSet(mix) {
    const [sets, specs] = await Promise.all([dbAll('sets'), dbAll('specimens')]);
    const mine = sets.filter(s => s.mix_id === mix.id).sort((a, b) => String(a.date) < String(b.date) ? 1 : -1);
    if (!mine.length) { toast(L('الخلطة دي ملهاش عينات لسه', 'This mix has no batches yet')); return; }
    if (mine.length === 1) return openCert(mine[0], mix, specs.filter(s => s.set_id === mine[0].id));
    const box = openModal('<h3>' + L('شهادة تحليل', 'Certificate of analysis') + '</h3><div class="note">' + bdiAr(mix.name || '') + ' · ' + L('اختار العينة', 'Pick the sample') + '</div>'
      + mine.map(s => '<div class="list-item tap" data-cset="' + s.id + '"><div class="li-main"><div class="li-title">' + bdiAr(s.label || '-') + '</div><div class="li-sub">' + bdiLtr(s.date) + ' · ' + (specs.filter(x => x.set_id === s.id).length) + ' ' + t('cube') + '</div></div><span>›</span></div>').join('')
      + '<div class="row-actions"><button class="btn sec" id="certPickClose">' + t('cancel') + '</button></div>');
    $$('[data-cset]', box).forEach(el => el.onclick = () => {
      const s = mine.find(x => x.id === el.dataset.cset);
      closeModal();
      openCert(s, mix, specs.filter(x => x.set_id === s.id));
    });
    $('#certPickClose', box).onclick = closeModal;
  }

  /* ================= 2. CALIBRATION EXPIRY ================= */
  let EQ = [], EQ_READY = false, WARNED = 0, QUIET = false;
  function loadEq(tries) {
    return dbAll('equipment').then(r => { EQ = r || []; EQ_READY = true; return EQ; })
      .catch(() => (tries || 0) < 8 ? new Promise(r => setTimeout(r, 500)).then(() => loadEq((tries || 0) + 1)) : EQ);
  }
  function eqRows() { return EQ.map(e => ({ e, ci: calibInfo(e) })); }
  function eqBad() { return eqRows().filter(x => x.ci.state !== 'ok'); }
  function eqLine(x) {
    const nm = '<b>' + bdiAr(x.e.name || '-') + '</b>';
    const due = x.ci.next ? bdiLtr(x.ci.next) : '-';
    const days = x.ci.next ? Math.round((new Date(x.ci.next + 'T00:00:00') - new Date(todayStr() + 'T00:00:00')) / 86400000) : null;
    const st = x.ci.state === 'over' ? '<span class="badge bad">' + t('calibOver') + '</span>' : x.ci.state === 'soon' ? '<span class="badge warn">' + t('calibSoon') + '</span>' : '<span class="badge ok">' + t('calibOk') + '</span>';
    const left = days == null ? '' : '<span style="white-space:nowrap">' + (days < 0 ? L('فاتت بـ ' + Math.abs(days) + ' يوم', Math.abs(days) + ' days ago') : L('فاضل ' + days + ' يوم', days + ' days left')) + '</span>';
    return '<div class="mx-cal-row"><div><div>' + nm + ' ' + st + '</div><div class="n">' + t('calibLast') + ' ' + bdiLtr(x.e.last_cal || '-') + ' · ' + t('calibNext') + ' ' + due + (left ? ' · ' + left : '') + '</div></div></div>';
  }
  function openCalibPage() {
    go('more');
    let tries = 0;
    const go2 = () => {
      const anchor = $('#mxCalAnchor') || $('#calAdd');
      if (!anchor) { if (tries++ < 12) setTimeout(go2, 250); return; }
      const det = anchor.closest('details');
      if (det) det.open = true;
      const card = anchor.closest('.card') || anchor;
      card.scrollIntoView({ block: 'center' });
    };
    setTimeout(go2, 350);
  }
  function calCard() {
    const bad = eqBad();
    if (!bad.length) return '';
    const over = bad.some(x => x.ci.state === 'over');
    return '<div class="card" data-mxcal="1"><div class="msg ' + (over ? 'bad' : 'warn') + '"><b>' + L('معايرة الأجهزة', 'Device calibration') + ':</b> '
      + (over ? L('فيه جهاز معايرته منتهية', 'a device is out of calibration') : L('فيه جهاز معايرته قربت تنتهي', 'a device calibration is due soon'))
      + ' — ' + L('النتايج بتتسجل عادي، بس التنبيه بيفضل معاها.', 'results are still recorded, but the warning stays with them.') + '</div>'
      + bad.map(eqLine).join('')
      + '<div class="row-actions"><button class="btn sec small" data-mxcal-go="1">' + L('افتح المعايرة', 'Open calibration') + '</button></div></div>';
  }
  function decorateHomeCal() {
    const main = $('#main');
    if (!main) return;
    const msg = t('calibDueMsg');
    loadEq().then(() => {
      const main2 = $('#main');
      if (!main2) return;
      const old = $('[data-mxcal]', main2);
      if (old) old.remove();
      const h = calCard();
      if (!h) return;
      const t2 = $$('.card', main2).find(c => (c.textContent || '').indexOf(msg) >= 0);
      if (t2) t2.outerHTML = h;
      else main2.insertAdjacentHTML('afterbegin', h);
      const g = $('[data-mxcal-go]', main2);
      if (g) g.onclick = openCalibPage;
    });
  }
  function setCalBanner(main) {
    if (!main || !EQ_READY) return;
    const bad = eqBad();
    if (!bad.length) return;
    const over = bad.some(x => x.ci.state === 'over');
    const div = document.createElement('div');
    div.className = 'msg ' + (over ? 'bad' : 'warn');
    div.setAttribute('data-mxcalb', '1');
    div.style.margin = '0 0 12px';
    div.innerHTML = '<b>' + L('معايرة الأجهزة', 'Device calibration') + ':</b> '
      + bad.map(x => '<div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">• ' + esc2(x.e.name || '-') + ' — ' + (x.ci.state === 'over' ? L('منتهية', 'expired') : L('قربت تنتهي', 'due soon')) + ' ' + bdiLtr(x.ci.next || '') + '</div>').join('')
      + '<div style="margin-top:5px">' + L('النتايج اللي هتتسجل هنا هتتحفظ ومعاها علامة تحذير.', 'Results recorded here are saved and marked with a calibration warning.') + '</div>';
    const first = main.firstElementChild;
    main.insertBefore(div, first);
  }
  // a cube written while a device is out of calibration: keep the value, stamp it, and say so out loud
  function calibStamp(rec) {
    if (QUIET || !EQ_READY) return;
    if (!rec || rec.strength_mpa == null) return;
    const bad = eqBad();
    if (!bad.length) return;
    rec.calib_warn = { at: nowIso(), devices: bad.map(x => ({ name: x.e.name || '', state: x.ci.state, next: x.ci.next || null })) };
    const key = bad.map(x => x.e.id + x.ci.next).join('|');
    const now = Date.now();
    if (WARNED && key === WARNED.key && now - WARNED.at < 300000) return;
    WARNED = { key, at: now };
    setTimeout(() => calibDialog(bad), 120);
  }
  function calibDialog(bad) {
    const box = openModal('<h3>' + L('تحذير معايرة', 'Calibration warning') + '</h3>'
      + '<div class="msg warn">' + L('النتيجة اتسجلت، بس الجهاز اللي اتكسر عليه العينة معايرته مش سارية:', 'The result was saved, but the device behind this test is not in calibration:') + '</div>'
      + bad.map(eqLine).join('')
      + '<div class="note">' + L('القراءة محفوظة زي ما هي، ومعلّمة بعلامة تحذير معايرة على المكعب. راجع المعايرة قبل ما تعتمد النتيجة.', 'The reading is kept as entered and flagged with a calibration warning on the cube. Check the calibration before you approve the result.') + '</div>'
      + '<div class="row-actions"><button class="btn sec" id="calDlgGo">' + L('افتح المعايرة', 'Open calibration') + '</button><button class="btn" id="calDlgOk">' + L('تمام', 'OK') + '</button></div>');
    $('#calDlgOk', box).onclick = closeModal;
    $('#calDlgGo', box).onclick = () => { closeModal(); openCalibPage(); };
  }
  // one hook on every object-store write: catches single entry, bulk apply and imports alike
  try {
    const _put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (val) {
      try { if (this.name === 'specimens') calibStamp(val); } catch (e) { }
      return _put.apply(this, arguments);
    };
  } catch (e) { }

  /* ================= 3. TREND CHART ================= */
  const SERIES = [7, 28, 56];
  const SCOLOR = { 7: '#A67A50', 28: '#4b7a1f', 56: '#3a5e8c' };
  function trendPoints(sets, specs, mixId) {
    const out = [];
    sets.filter(s => s.mix_id === mixId && !s.archived).sort((a, b) => String(a.date) < String(b.date) ? -1 : 1).forEach(s => {
      SERIES.forEach(age => {
        const vals = groupStrengths((specs.filter(x => x.set_id === s.id && !x.excluded && parseInt(x.age_days) === age)));
        if (!vals.length) return;
        out.push({ date: s.date, label: s.label, age, v: avg(vals), n: vals.length });
      });
    });
    return out;
  }
  async function openTrend(mix) {
    const [sets, specs] = await Promise.all([dbAll('sets'), dbAll('specimens')]);
    const pts = trendPoints(sets, specs, mix.id), g = gradeMpa(mix);
    const box = openModal('<div class="cert-doc" style="padding:2px">'
      + '<h3 style="margin:0 0 2px">' + L('تطور المقاومة', 'Strength over time') + '</h3>'
      + '<div class="note" style="margin:0 0 8px">' + bdiAr(mix.name || '') + (g ? ' · ' + L('الرتبة', 'grade') + ' ' + bdiLtr(fmtNum(g, 1) + ' MPa / ' + fmtNum(g * KGCM2_PER_MPA, 0) + ' kg/cm²') : ' · ' + L('من غير رتبة', 'no grade')) + '</div>'
      + '<div class="mx-chart-wrap"><canvas id="mxTrendCv" width="820" height="500"></canvas></div>'
      + '<div class="note" style="margin-top:8px;color:#6b5540">' + L('كل نقطة = متوسط مكعبات العمر ده في العينة. الخط المتقطع = الرتبة المستهدفة.', 'Each point is the mean of that age in the batch. Dashed line = target grade.') + '</div>'
      + '</div><div class="row-actions"><button class="btn sec" id="mxTrendClose">' + t('close') + '</button></div>');
    drawTrend($('#mxTrendCv', box), pts, g);
    $('#mxTrendClose', box).onclick = closeModal;
  }
  function drawTrend(cv, pts, grade) {
    if (!cv) return;
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    const unitKg = S.strengthUnit === 'kgcm2', k = unitKg ? KGCM2_PER_MPA : 1;
    const unit = unitKg ? 'kg/cm²' : 'MPa';
    const F = 20;
    const P = pts.map(p => ({ date: p.date, age: p.age, v: p.v * k }));
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    if (!P.length) {
      ctx.fillStyle = '#6b5540'; ctx.font = '600 ' + F + 'px system-ui,sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(L('مفيش نتايج كفاية لرسم المنحنى', 'Not enough results to plot'), W / 2, H / 2);
      return;
    }
    const padL = 76, padR = 44, padT = 30, padB = 116;
    const vals = P.map(p => p.v).concat(grade ? [grade * k] : []);
    const maxV = Math.max.apply(null, vals) * 1.16, minV = 0;
    const keys = Array.from(new Set(P.map(p => p.date)));
    const X = i => padL + (keys.length === 1 ? (W - padL - padR) / 2 : i * (W - padL - padR) / (keys.length - 1));
    const Y = v => H - padB - (v - minV) / (maxV - minV) * (H - padT - padB);
    ctx.textAlign = 'right'; ctx.font = '600 ' + F + 'px system-ui,sans-serif';
    for (let i = 0; i <= 4; i++) {
      const v = minV + (maxV - minV) * i / 4, y = Y(v);
      ctx.strokeStyle = '#eee5d8'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      ctx.fillStyle = '#6b5540'; ctx.fillText(fmtNum(v, 0), padL - 10, y + 6);
    }
    ctx.textAlign = 'center';
    const step = keys.length <= 5 ? 1 : Math.ceil(keys.length / 5);
    keys.forEach((d, i) => {
      const x = X(i);
      ctx.strokeStyle = '#f4ede2'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, H - padB); ctx.stroke();
      if (i % step !== 0 && i !== keys.length - 1) return;
      ctx.fillStyle = '#6b5540';
      ctx.textAlign = i === keys.length - 1 && keys.length > 1 ? 'right' : (i === 0 ? 'left' : 'center');
      ctx.fillText(String(d).slice(5), i === 0 ? Math.max(padL, x - 2) : (i === keys.length - 1 ? W - padR + 2 : x), H - padB + 28);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6b5540'; ctx.font = '600 ' + F + 'px system-ui,sans-serif';
    ctx.fillText(L('تاريخ الصب', 'Cast date'), (padL + W - padR) / 2, H - 30);
    SERIES.forEach(age => {
      const list = P.map((p, i) => ({ i, p })).filter(x => x.p.age === age);
      if (!list.length) return;
      ctx.strokeStyle = SCOLOR[age]; ctx.fillStyle = SCOLOR[age]; ctx.lineWidth = 3;
      ctx.beginPath();
      list.forEach((x, n) => { const px = X(x.i), py = Y(x.p.v); if (n === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
      ctx.stroke();
      list.forEach(x => { const px = X(x.i), py = Y(x.p.v); ctx.beginPath(); ctx.arc(px, py, 5.5, 0, 7); ctx.fill(); });
    });
    if (grade) {
      const gy = Y(grade * k);
      ctx.save(); ctx.setLineDash([11, 7]); ctx.strokeStyle = '#8C5927'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(W - padR, gy); ctx.stroke(); ctx.restore();
      const gl = fmtNum(grade * k, 0) + ' ' + unit;
      ctx.font = '700 ' + F + 'px system-ui,sans-serif';
      const gw = ctx.measureText(gl).width;
      const gx = W - padR - gw - 10, gyy = Math.max(padT + F, gy - 12);
      ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.fillRect(gx - 6, gyy - F, gw + 12, F + 10);
      ctx.fillStyle = '#8C5927'; ctx.textAlign = 'left'; ctx.fillText(gl, gx, gyy);
    }
    let lx = padL;
    ctx.textAlign = 'left'; ctx.font = '700 ' + F + 'px system-ui,sans-serif';
    SERIES.forEach(age => {
      ctx.fillStyle = SCOLOR[age]; ctx.fillRect(lx, H - 26, 15, 15);
      ctx.fillStyle = '#4a3520'; ctx.fillText(age + ' ' + L('يوم', 'd'), lx + 22, H - 13);
      lx += 104;
    });
  }

  /* ================= decorate the existing screens ================= */
  function mkBtn(label, fn) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn sec small'; b.textContent = label; b.onclick = fn;
    return b;
  }
  async function decorateMixes() {
    const [mixes] = await Promise.all([dbAll('mixes')]);
    $$('#main [data-edit]').forEach(ed => {
      const actions = ed.closest('.row-actions');
      if (!actions || actions.querySelector('[data-mxcert]')) return;
      const mix = mixes.find(m => m.id === ed.dataset.edit);
      if (!mix) return;
      const cb = mkBtn(L('شهادة', 'COA'), () => pickSet(mix));
      cb.setAttribute('data-mxcert', '1');
      const tb = mkBtn(L('منحنى', 'Trend'), () => openTrend(mix));
      tb.setAttribute('data-mxchart', '1');
      actions.insertBefore(cb, ed);
      actions.insertBefore(tb, ed);
    });
  }
  function decorateSetDetail() {
    const main = $('#main');
    if (!main) return;
    if (!EQ_READY) loadEq().then(() => { if ($('#main') === main) setCalBanner(main); });
    setCalBanner(main);
    const back = $('#sdBack');
    if (back && !$('[data-mxsetcert]')) {
      const b = mkBtn(L('شهادة تحليل', 'Certificate'), async () => {
        const setId = (typeof VIEW !== 'undefined' && VIEW.param) || null;
        if (!setId) return;
        const [sets, mixes, specs] = await Promise.all([dbAll('sets'), dbAll('mixes'), dbAll('specimens')]);
        const set = sets.find(s => s.id === setId);
        if (!set) return;
        const mix = mixes.find(m => m.id === set.mix_id) || {};
        const list = specs.filter(s => s.set_id === set.id);
        const pr = priorTestResults(set, mix, sets, specs, mixes);
        openCert(set, mix, list, evalSet(list, mix, pr));
      });
      b.setAttribute('data-mxsetcert', '1');
      back.parentElement.insertBefore(b, $('#sdEdit'));
    }
  }
  function decorateMore() {
    const main = $('#main');
    if (!main) return;
    loadEq().then(() => {
      const addBtn0 = $('#calAdd');
      const card = addBtn0 ? addBtn0.closest('.card') : null;
      if (!card || card.id === 'mxCalAnchor') return;
      card.id = 'mxCalAnchor';
      if (!$('[data-mxcal-add]', card)) {
        const add = card.querySelector('#calAdd');
        if (add) {
          const row = document.createElement('div');
          row.className = 'row-actions';
          const b1 = mkBtn(L('+ ميزان', '+ Scale'), () => prefillCalib(L('الميزان', 'Scale')));
          const b2 = mkBtn(L('+ ماكينة ضغط', '+ Compression machine'), () => prefillCalib(L('ماكينة الضغط', 'Compression machine')));
          b1.setAttribute('data-mxcal-add', '1'); b2.setAttribute('data-mxcal-add', '1');
          row.appendChild(b1); row.appendChild(b2);
          add.parentElement.insertBefore(row, add);
        }
        const bad = eqBad();
        if (bad.length) card.insertAdjacentHTML('afterbegin', '<div class="msg ' + (bad.some(x => x.ci.state === 'over') ? 'bad' : 'warn') + '">' + bad.map(x => esc2(x.e.name || '') + ' — ' + (x.ci.state === 'over' ? t('calibOver') : t('calibSoon')) + ' (' + bdiLtr(x.ci.next || '') + ')').join('<br>') + '</div>');
      }
    });
  }
  function prefillCalib(name) {
    calibForm(null);
    setTimeout(() => { const i = $('#ceName'); if (i) { i.value = name; i.focus(); } }, 60);
  }
  function wrap(name, after) {
    const orig = window[name];
    if (!orig || orig.__mx225) return;
    const w = function () {
      const r = orig.apply(this, arguments);
      const run = () => { try { after.apply(this, arguments); } catch (e) { console.error(e); } };
      if (r && typeof r.then === 'function') return r.then(v => { run(); return v; });
      run(); return r;
    };
    w.__mx225 = true;
    window[name] = w;
  }
  function boot() {
    wrap('renderHome', () => { decorateHomeCal(); });
    wrap('renderMixes', decorateMixes);
    wrap('renderSetDetail', decorateSetDetail);
    wrap('renderMore', decorateMore);
    const oc = window.calibForm;
    if (oc && !oc.__mx225) {
      const wc = function () { const r = oc.apply(this, arguments); setTimeout(() => loadEq(), 500); return r; };
      wc.__mx225 = true; window.calibForm = wc;
    }
    const oi = window.syncImport;
    if (oi && !oi.__mx225q) {
      const wi = async function () { QUIET = true; try { return await oi.apply(this, arguments); } finally { QUIET = false; loadEq(); } };
      wi.__mx225q = true; window.syncImport = wi;
    }
    loadEq();
    try {
      if (VIEW.tab === 'home') decorateHomeCal();
      if (VIEW.tab === 'mixes') decorateMixes();
      if (VIEW.tab === 'setDetail') decorateSetDetail();
      if (VIEW.tab === 'more') decorateMore();
    } catch (e) { }
  }
  window.MX225 = { cert: openCert, pick: pickSet, trend: openTrend, calib: () => eqRows(), refreshEq: loadEq };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
