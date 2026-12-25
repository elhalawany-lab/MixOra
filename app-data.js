/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra Go - standalone mobile PWA. Part 5 of 11: seed, KPIs, schedule rows, view state, nav, render dispatch. Split out of app.js in v2.14.0; same code, same order. */
'use strict';
function shiftFromTime(timeStr) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(timeStr || '').trim());
  if (!m || parseInt(m[1], 10) > 23 || parseInt(m[2], 10) > 59) return null;
  const mins = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  return (mins >= 480 && mins < 1080) ? 'official' : 'overtime';
}
function isFriday(dateStr) { return new Date(dateStr + 'T00:00:00').getDay() === 5; }

// Monthly per-technician totals from pours. One overtime session = one technician on one calendar date
// with at least one overtime pour. Friday pours are counted as a flag only (weekly day off, no pay rule).
function techMonthly(pours, month) {
  const rows = {}, sessions = {};
  (pours || []).forEach(pr => {
    if (!pr.date || pr.date.slice(0, 7) !== month) return;
    const key = (pr.technician || '').trim();
    rows[key] = rows[key] || { technician: key || null, pours: 0, totalM3: 0, offM3: 0, otM3: 0, otSessions: 0, fridays: 0 };
    const r = rows[key], v = Number(pr.vol) || 0;
    r.pours++; r.totalM3 += v;
    if (pr.shift === 'overtime') { r.otM3 += v; sessions[key + '|' + pr.date] = true; }
    else if (pr.shift === 'official') r.offM3 += v;
    if (isFriday(pr.date)) r.fridays++;
  });
  Object.keys(rows).forEach(k => { rows[k].otSessions = Object.keys(sessions).filter(s => s.indexOf(k + '|') === 0).length; });
  const list = Object.keys(rows).map(k => rows[k]).sort((a, b) => b.totalM3 - a.totalM3);
  const totals = list.reduce((a, r) => ({ pours: a.pours + r.pours, totalM3: a.totalM3 + r.totalM3, offM3: a.offM3 + r.offM3, otM3: a.otM3 + r.otM3, otSessions: a.otSessions + r.otSessions, fridays: a.fridays + r.fridays }), { pours: 0, totalM3: 0, offM3: 0, otM3: 0, otSessions: 0, fridays: 0 });
  return { list, totals };
}

// ---------- data ops ----------
async function createSet(rec) {
  const set = Object.assign({ id: uid(), created_at: nowIso(), updated_at: nowIso() }, rec);
  await dbPut('sets', set);
  const sopts = { shape: set.spec_shape || 'cube150', factor: set.spec_factor };
  for (const p of specimenPlanAges(parseInt(set.cast_count) || 6, set.ages)) await dbPut('specimens', mkSpec(set.id, p.age_days, p.n, sopts));
  return set;
}

// v2.3.4: the admixture dose unit changed from ml to litres. One-time conversion of every stored mix
// (all pre-2.3.4 values are ml by definition: seeds and imports). Guarded by a settings flag.
async function migrateAdmixToLiters() {
  if (S.admixL) return;
  const mixes = await dbAll('mixes');
  for (const m of mixes) {
    // convert only ml-scale values: litre doses are single digits, so a value above 100 is ml.
    // the scale check keeps this safe even if the flag is lost (e.g. an old settings backup restored later).
    if (m.admixture_ml != null && isFinite(m.admixture_ml) && m.admixture_ml > 100) { m.admixture_ml = m.admixture_ml / 1000; await dbPut('mixes', m); }
  }
  S.admixL = true; saveSettings();
}

// The 5 plant mixes from the engineer's sheet (SSD basis). Seeded once when the mixes table is empty.
const SEED_MIXES = [
  { name: '180/250', grade: 18, cement_type: 'OPC', cement_kg: 250, water_l: 200, water_ext_l: 0, sand_kg: 800, gravel1_kg: 670, gravel2_kg: 450, admixture_ml: 4, wc: 0.80 },
  { name: '200/270', grade: 20, cement_type: 'SRC', cement_kg: 270, water_l: 195, water_ext_l: 0, sand_kg: 800, gravel1_kg: 600, gravel2_kg: 500, admixture_ml: 6, wc: 0.72 },
  { name: '300/400', grade: 30, cement_type: 'OPC', cement_kg: 400, water_l: 195, water_ext_l: 0, sand_kg: 700, gravel1_kg: 600, gravel2_kg: 500, admixture_ml: 9.5, wc: 0.49 },
  { name: '300/350', grade: 30, cement_type: 'OPC', cement_kg: 350, water_l: 190, water_ext_l: 10, sand_kg: 730, gravel1_kg: 600, gravel2_kg: 500, admixture_ml: 8.5, wc: 0.57 },
  { name: '350/425', grade: 35, cement_type: 'SRC', cement_kg: 425, water_l: 190, water_ext_l: 15, sand_kg: 670, gravel1_kg: 600, gravel2_kg: 500, admixture_ml: 11.5, wc: 0.48 }
];
async function seedPlantMixes() {
  if (S.seededV2) return;
  const existing = await dbAll('mixes');
  if (!existing.length) {
    for (const sm of SEED_MIXES) {
      const rec = Object.assign({ id: uid(), created_at: nowIso(), updated_at: nowIso(), notes: '' }, sm);
      rec.gravel_kg = (rec.gravel1_kg || 0) + (rec.gravel2_kg || 0) || null;
      await dbPut('mixes', rec);
    }
  }
  S.seededV2 = true; saveSettings();
}
function mkSpec(set_id, age, n, opts) {
  const o = opts || {}, shape = o.shape || 'cube150';
  return { id: uid(), set_id, age_days: age, n, shape, dims_mm: specDims(shape), area_mm2: o.area_mm2 || specArea(shape), factor: specFactorVal(o.factor), load_kn: null, strength_mpa: null, created_at: nowIso(), updated_at: nowIso() };
}
async function setWithDetails(setId) {
  const [sets, mixes, specs] = await Promise.all([dbAll('sets'), dbAll('mixes'), dbAll('specimens')]);
  const set = sets.find(s => s.id === setId);
  const mix = mixes.find(m => m.id === (set && set.mix_id));
  return { set, mix, specs: specs.filter(s => s.set_id === setId).sort((a, b) => a.age_days - b.age_days || a.n - b.n), prior: priorTestResults(set, mix, sets, specs, mixes) };
}
async function deleteSetDeep(setId) {
  const specs = await dbAll('specimens');
  for (const sp of specs.filter(s => s.set_id === setId)) await dbDel('specimens', sp.id);
  await dbDel('sets', setId);
}

// ---------- KPIs ----------
async function computeKpis() {
  const [sets, mixes, specs] = await Promise.all([dbAll('sets'), dbAll('mixes'), dbAll('specimens')]);
  const tested = specs.filter(s => s.strength_mpa != null).length;
  let pass = 0, evald = 0; const perMix = {};
  const bySet = indexBy(specs, 'set_id'), mixById = new Map(mixes.map(m => [m.id, m]));
  sets.forEach(set => {
    const mix = mixById.get(set.mix_id);
    const sp = bySet.get(set.id) || [];
    const ev = evalSet(sp, mix, priorTestResults(set, mix, sets, specs, mixes));
    if (ev.status === 'pass' || ev.status === 'fail') { evald++; if (ev.status === 'pass') pass++; }
    if (mix) {
      const g28 = sp.filter(s => s.age_days === 28 && s.strength_mpa != null).map(s => s.strength_mpa);
      if (g28.length) {
        perMix[mix.id] = perMix[mix.id] || { name: mix.name, vals: [] };
        perMix[mix.id].vals.push(avg(g28));
      }
    }
  });
  const avg28all = []; Object.keys(perMix).forEach(k => { const p = perMix[k]; p.avg = avg(p.vals); if (p.avg != null) avg28all.push(p.avg); });
  return { totalSets: sets.length, totalSpecs: specs.length, tested, passRate: evald ? Math.round(pass * 100 / evald) : null, perMix, avg28: avg(avg28all) };
}

function dueLists(sets, specs) {
  const today = todayStr(), due = [], upcoming = [];
  const testedIds = new Set(specs.filter(s => s.strength_mpa != null).map(s => s.id)), bySet = indexBy(specs, 'set_id');
  sets.forEach(set => {
    if (set.archived || !set.date) return;
    setAges(set, bySet.get(set.id) || []).forEach(age => {
      const group = (bySet.get(set.id) || []).filter(s => s.age_days === age);
      if (!group.length) return;
      const allTested = group.every(s => testedIds.has(s.id));
      if (allTested) return;
      const d = dueDateFor(set.date, age);
      if (d <= today) due.push({ set, age, due: d, remaining: group.filter(s => !testedIds.has(s.id)).length });
      else if (addDays(today, 7) >= d) upcoming.push({ set, age, due: d, remaining: group.filter(s => !testedIds.has(s.id)).length });
    });
  });
  due.sort((a, b) => a.due < b.due ? -1 : 1); upcoming.sort((a, b) => a.due < b.due ? -1 : 1);
  return { due, upcoming };
}

// full crushing schedule: every set x age (7/28) that still has uncrushed cubes, any horizon
function setAges(set, specs) {
  const list = Array.from(new Set((specs || []).filter(s => s.set_id === set.id).map(s => s.age_days))).sort((a, b) => a - b);
  return list.length ? list : [7, 28];
}

function scheduleRows(sets, specs) {
  const today = todayStr(), rows = [], bySet = indexBy(specs, 'set_id');
  sets.forEach(set => {
    if (set.archived || !set.date) return;
    setAges(set, bySet.get(set.id) || []).forEach(age => {
      const group = (bySet.get(set.id) || []).filter(s => s.age_days === age);
      if (!group.length) return;
      const open = group.filter(s => s.strength_mpa == null);
      if (!open.length) return;
      const due = dueDateFor(set.date, age);
      const days = Math.round((new Date(due + 'T00:00:00') - new Date(today + 'T00:00:00')) / 86400000);
      rows.push({ set, age, due, daysLeft: days, state: days < 0 ? 'overdue' : days === 0 ? 'today' : 'later', remaining: open.length, total: group.length, cubes: open.map(x => x.n).sort((a, b) => a - b) });
    });
  });
  rows.sort((a, b) => a.due < b.due ? -1 : a.due > b.due ? 1 : a.age - b.age);
  return rows;
}

// ---------- shell + theme/lang ----------
let VIEW = { tab: 'home', param: null };
function applyShell() {
  document.documentElement.lang = S.lang;
  document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
  const isChoc = S.theme === 'chocolate';
  if (isChoc) { document.documentElement.style.removeProperty('--accent'); document.documentElement.style.removeProperty('--accent2'); }
  else {
    document.documentElement.style.setProperty('--accent', S.accent);
    document.documentElement.style.setProperty('--accent2', S.accent2);
  }
  const theme = (!S.theme || S.theme === 'auto') ? 'chocolate' : S.theme;   // v2.24: Chocolate is the default; a saved dark/light choice wins
  document.documentElement.dataset.theme = theme;
  $('#brandName').textContent = S.brandTitle;
  $('#brandSub').textContent = S.brandSub;
  $('#langBtn').textContent = S.lang === 'ar' ? 'EN' : 'ع';
  { const ut = document.getElementById('updBtnT'); if (ut) ut.textContent = S.lang === 'ar' ? 'تحديث' : 'Update'; }
  renderNav();
}
function renderNav() {
  const svg = (p) => '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  const tabs = [
    ['home', svg('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>'), t('home')],
    ['sets', svg('<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5"/><path d="M12 13v8"/>'), t('sets')],
    ['mixes', svg('<path d="M9 3h6"/><path d="M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/>'), t('mixes')],
    ['calc', svg('<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 7h8"/><path d="M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>'), t('calc')],
    ['predict', svg('<path d="M3 17l6-6 4 4 7-7"/><path d="M14 8h6v6"/>'), t('predict')],
    ['more', svg('<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>'), t('more')]
  ];
  $('#bottomnav').innerHTML = tabs.map(x =>
    '<button data-tab="' + x[0] + '" class="' + (VIEW.tab === x[0] || (VIEW.tab === 'setDetail' && x[0] === 'sets') ? 'on' : '') + '"><span class="ico">' + x[1] + '</span><span>' + x[2] + '</span></button>').join('');
  $$('#bottomnav button').forEach(b => b.onclick = () => go(b.dataset.tab));
}
function go(tab, param) { VIEW = { tab, param: param || null }; renderNav(); render(); window.scrollTo(0, 0); }

// ---------- views ----------
async function render() {
  const main = $('#main');
  if (VIEW.tab === 'home') return renderHome(main);
  if (VIEW.tab === 'sets') return renderSets(main);
  if (VIEW.tab === 'setDetail') return renderSetDetail(main, VIEW.param);
  if (VIEW.tab === 'mixes') return renderMixes(main);
  if (VIEW.tab === 'calc') return renderCalc(main);
  if (VIEW.tab === 'schedule') return renderSchedule(main);
  if (typeof EXTRA_VIEWS !== 'undefined' && EXTRA_VIEWS[VIEW.tab]) return EXTRA_VIEWS[VIEW.tab](main);
  if (VIEW.tab === 'more') return renderMore(main);
}

async function renderHome(main) {
  const [sets, specs, eq] = await Promise.all([dbAll('sets'), dbAll('specimens'), dbAll('equipment')]);
  const k = await computeKpis();
  const { due, upcoming } = dueLists(sets, specs);
  let html = '';
  if (due.length) { const ds = dueSummary(due); html += '<div class="card"><div class="msg warn"><b>' + t('dueBanner') + ':</b> ' + (ds.d7 ? ds.d7 + ' × ' + t('due7') : '') + (ds.d7 && ds.d28 ? ' · ' : '') + (ds.d28 ? ds.d28 + ' × ' + t('due28') : '') + '</div></div>'; }
  if (backupDue()) { const dd = backupDaysSince(); html += '<div class="card"><div class="msg warn">' + t('bkDueMsg') + ' (' + (dd == null ? t('bkDueNever') : dd + ' ' + t('bkDaysAgo')) + ')</div><div class="row-actions"><button class="btn small" id="hmBackup">' + t('bkBackupNow') + '</button></div></div>'; }
  const dueEq = eq.filter(e => calibInfo(e).state !== 'ok');
  if (dueEq.length) html += '<div class="card"><div class="msg warn">' + t('calibDueMsg') + ' (' + dueEq.length + ')</div></div>';
  html += '<div class="kpis">'
    + kpi(fmtNum(k.totalSets, 0), t('totalSets')) + kpi(k.tested + '/' + k.totalSpecs, t('tested'))
    + kpi(k.avg28 != null ? fmtStrength(k.avg28) : '-', t('avg28') + (k.avg28 != null ? ' ' + strengthUnitLabel() : '')) + '</div>';
  html += '<div class="card"><h2>' + t('dueToday') + '</h2>';
  if (!due.length) html += '<div class="empty"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--ok)" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5.5-6.5"/></svg><br>' + t('noDue') + '</div>';
  due.slice(0, 30).forEach(d => {
    html += '<div class="list-item tap" data-set="' + d.set.id + '"><div class="li-main"><div class="li-title">' + bdiAr(d.set.label) + ' <span class="badge warn">' + d.age + ' ' + t('days') + '</span></div>'
      + '<div class="li-sub">' + bdiAr(d.set.project || '') + ' · ' + bdiLtr(d.due) + ' · ' + d.remaining + ' ⏳</div></div><span>›</span></div>';
  });
  if (due.length > 30) html += '<div class="note">+' + (due.length - 30) + ' ' + t('schedTitle') + ' ›</div>';
  html += '</div><div class="card"><h2>' + t('upcoming') + '</h2>';
  if (!upcoming.length) html += '<div class="empty">' + t('noUpcoming') + '</div>';
  upcoming.slice(0, 30).forEach(d => {
    html += '<div class="list-item tap" data-set="' + d.set.id + '"><div class="li-main"><div class="li-title">' + bdiAr(d.set.label) + ' <span class="badge info">' + d.age + ' ' + t('days') + '</span></div>'
      + '<div class="li-sub">' + bdiLtr(d.due) + '</div></div><span>›</span></div>';
  });
  html += '</div><button class="btn sec block" id="hmSched" style="margin-bottom:8px">' + t('schedTitle') + '</button><button class="btn block" id="hmNew">' + t('newSet') + '</button>';
  main.innerHTML = html;
  $('#hmNew').onclick = () => setForm();
  $('#hmSched').onclick = () => go('schedule');
  if ($('#hmBackup')) $('#hmBackup').onclick = fullBackupExport;
  $$('.list-item[data-set]', main).forEach(el => el.onclick = () => go('setDetail', el.dataset.set));
}
const XSCH = {};
async function renderSchedule(main) {
  const [sets, specs] = await Promise.all([dbAll('sets'), dbAll('specimens')]);
  const rows = scheduleRows(sets, specs);
  let html = '<div class="row-actions noprint" style="margin:0 0 12px"><button class="btn sec small" id="scBack">‹ ' + t('back') + '</button></div>';
  html += '<div class="card"><h2>' + t('schedTitle') + '</h2><div class="note">' + t('schedNote') + '</div>';
  if (!rows.length) html += '<div class="empty">' + t('schedNone') + '</div>';
  const lim = (XSCH.n = XSCH.n || 100);
  rows.slice(0, lim).forEach(r => {
    const st = r.state === 'overdue' ? '<span class="badge bad">' + t('schedOver') + ' ' + bdiLtr(Math.abs(r.daysLeft)) + ' ' + t('days') + '</span>' : r.state === 'today' ? '<span class="badge warn">' + t('schedToday') + '</span>' : '<span class="badge info">' + t('schedIn') + ' ' + bdiLtr(r.daysLeft) + ' ' + t('days') + '</span>';
    html += '<div class="list-item tap" data-set="' + r.set.id + '"><div class="li-main"><div class="li-title">' + bdiAr(r.set.label) + ' <span class="badge mut">' + r.age + ' ' + t('days') + '</span> ' + st + '</div>'
      + '<div class="li-sub">' + bdiAr(r.set.project || '') + ' · ' + bdiLtr(r.due) + ' · ' + t('schedLeft') + ' ' + bdiLtr(r.remaining + '/' + r.total) + ' (#' + bdiLtr(r.cubes.join(',')) + ')</div></div><span>›</span></div>';
  });
  if (rows.length > lim) html += '<button class="btn sec block" id="scMore">' + t('showMore') + ' (' + (rows.length - lim) + ')</button>';
  html += '</div>';
  main.innerHTML = html;
  $('#scBack').onclick = () => { XSCH.n = 100; go('home'); };
  const sm = $('#scMore'); if (sm) sm.onclick = () => { XSCH.n += 100; renderSchedule(main); };
  $$('.list-item[data-set]', main).forEach(el => el.onclick = () => go('setDetail', el.dataset.set));
}
function kpi(big, small) { return '<div class="kpi"><div class="big">' + big + '</div><small>' + small + '</small></div>'; }
