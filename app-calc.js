/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra Go - standalone mobile PWA. Part 3 of 11: evaluation, diagnosis, batch/moisture/sieve/clause 8-8 math. Split out of app.js in v2.14.0; same code, same order. */
'use strict';
// v2.17.10: one 28-day test result for a set = the average of its cubes after a cube more than 20% off
// the mean is discarded (clause 8-8). Null when there is nothing to judge.
function testResultOf(specs, discardPct) {
  const vals = (specs || []).filter(sp => !sp.excluded && parseInt(sp.age_days) === 28 && sp.strength_mpa != null && isFinite(sp.strength_mpa)).map(sp => sp.strength_mpa);
  const ca = cubeAverage(vals, discardPct == null ? 20 : discardPct);
  return ca.ok ? ca.average : null;
}
// v2.17.11: the 8-8 running average is judged on results of the same grade and the same supplier/contractor;
// the 5% share is judged on every result of the same grade, whatever the supplier. Oldest first.
// { same: [...], grade: [...] }
function priorTestResults(set, mix, sets, specs, mixes) {
  const g = gradeMpa(mix);
  const out = { same: [], grade: [] };
  if (!set || !g) return out;
  const bySet = indexBy(specs || [], 'set_id');
  const mixById = new Map((mixes || []).map(m => [m.id, m]));
  const keyOf = s => String(s.date || '') + '|' + String(s.created_at || '');
  const supOf = r => String(r.supplier || '').trim().toLowerCase();
  const cur = keyOf(set);
  const gradePrior = (sets || [])
    .filter(s => s.id !== set.id && !s.archived && !s.excluded && keyOf(s) < cur)
    .filter(s => { const m = mixById.get(s.mix_id); return !!m && gradeMpa(m) === g; })
    .sort((a, b) => keyOf(a) < keyOf(b) ? -1 : 1);
  const resOf = s => testResultOf(bySet.get(s.id) || []);
  // ECP 203-2025 بند ٨-٨: نسبة الـ٥٪ على «العدد الكلي للاختبارات» لنفس الرتبة، من غير شرط المورد.
  out.grade = gradePrior.map(resOf).filter(v => v != null && isFinite(v));
  // ECP 203-2025 بند ٨-٨: المتوسط مع الاختبارين السابقين لنفس الرتبة ولنفس المورد/المقاول، وخانة فاضية = تجميع على الرتبة.
  out.same = gradePrior.filter(s => supOf(s) === supOf(set)).map(resOf).filter(v => v != null && isFinite(v));
  return out;
}
function evalSet(specs, mix, prior) {
  specs = specs.filter(sp => !sp.excluded); // v2.12.3: cubes excluded with a note stay stored but are not judged
  const g = gradeMpa(mix), e = S.ecp, findings = [];
  const groups = groupByAge(specs);
  let tested = 0; const total = specs.length;
  Object.keys(groups).forEach(age => { tested += groups[age].filter(sp => sp.strength_mpa != null).length; });
  if (!tested) return { status: 'pending', findings, tested, total };
  if (!mix || !g) { findings.push({ key: 'noGrade', age: '-', note: '' }); return { status: 'insufficient', findings, tested, total }; }
  let failed = false, insuff = false;
  // prior: { same, grade } من priorTestResults، أو مصفوفة قديمة = نفس المورد والرتبة.
  const priorSame = (prior && prior.same) || (Array.isArray(prior) ? prior : []);
  const priorGrade = (prior && prior.grade) || priorSame;
  const hist = (priorSame || []).filter(v => v != null && isFinite(v));
  const histGrade = (priorGrade || []).filter(v => v != null && isFinite(v));
  Object.keys(groups).forEach(age => {
    if (parseInt(age) < 28) return; // acceptance is judged on 28-day results only
    const list = groups[age].filter(sp => sp.strength_mpa != null).sort((a, b) => a.n - b.n);
    const vals = list.map(sp => sp.strength_mpa);
    if (!vals.length) return;
    if (vals.length < e.minSpecimens) { findings.push({ key: 'minSpecimens', age, note: vals.length + ' < ' + e.minSpecimens }); insuff = true; }
    // ECP 203-2025 بند ٨-٨: نتيجة الاختبار = متوسط ٣ مكعبات على الأقل، والمكعب اللي يزيد عن متوسط المجموعة بأكتر من ٢٠٪ بيتستبعد.
    const res = cubeAverage(vals, 20);
    if (!res.ok || res.average == null) return;
    // ECP 203-2025 بند ٨-٨: حد ٩٠٪ على نتيجة الاختبار نفسها، مش على المكعب المنفرد.
    if (res.average < g * e.singleTestMinRatio) { findings.push({ key: 'singleLow', age, note: fmtStrength(res.average) + ' ' + strengthUnitLabel() }); failed = true; }
    // ECP 203-2025 بند ٨-٨: المكعب المستبعد بيتسجل للمراجعة ومش بيرفض العينة لوحده.
    if (res.dropped.length) findings.push({ key: 'outlier', age, cubes: res.dropped, note: res.dropped.join('، ') });
    // ECP 203-2025 بند ٨-٨: المتوسط مع الاختبارين السابقين (نفس الرتبة ونفس المورد/المقاول) لا يقل عن المقاومة المميزة.
    const seq = hist.concat([res.average]);
    const n = Math.max(1, Math.round(e.movingAvgCount || 1));
    if (seq.length >= n) {
      const w = seq.slice(seq.length - n), m = avg(w);
      if (m < g * e.movingAvgMinRatio) { findings.push({ key: 'avgLow', age, note: fmtStrength(m) + ' ' + strengthUnitLabel() }); failed = true; }
    }
    // ECP 203-2025 بند ٨-٨: نسبة الاختبارات اللي تحت المقاومة المميزة ما تزيدش عن ٥٪ من العدد الكلي للاختبارات.
    const allSeq = histGrade.concat([res.average]);
    const below = allSeq.filter(x => x < g).length, share = below / allSeq.length * 100;
    if (share > 5) { findings.push({ key: 'shareLow', age, note: below + '/' + allSeq.length + ' = ' + fmtNum(share, 1) + ' %' }); failed = true; }
  });
  const has28 = Object.keys(groups).some(a => parseInt(a) >= 28 && groups[a].some(sp => sp.strength_mpa != null));
  const status = failed ? 'fail' : insuff ? 'insufficient' : (!has28 || tested < total ? 'pending' : 'pass');
  const limits = g ? { singleMin: g * e.singleTestMinRatio, avgMin: g * e.movingAvgMinRatio, avgCount: e.movingAvgCount, priorCount: hist.length, priorGradeCount: histGrade.length, userSet: !!S.ecpUserSet } : null;
  return { status, findings, tested, total, limits, has28 };
}

function diagnose(specs, mix) {
  const out = [], groups = groupByAge(specs);
  Object.keys(groups).forEach(age => {
    const vals = groupStrengths(groups[age].filter(sp => !sp.excluded));
    if (vals.length >= 2) {
      const a = avg(vals), mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals);
      if (a && (mx - mn) / a > 0.10) out.push('diagSpread');
    }
  });
  if (mix) {
    const wc = parseFloat(mix.wc), cem = parseFloat(mix.cement_kg);
    if (isFinite(wc) && wc > 0.55) out.push('diagWc');
    if (isFinite(cem) && cem > 0 && cem < 250) out.push('diagCement');
    const g = gradeMpa(mix);
    const v7 = groups[7] ? avg(groupStrengths(groups[7])) : null;
    const v28 = groups[28] ? avg(groupStrengths(groups[28])) : null;
    if (v7 && v28 && v28 < v7 * 1.25) out.push('diagGain');
    if (v28 && g && v28 < g) out.push('diagBelow');
  }
  return out;
}

function summarizeFindings(findings) {
  const by = {};
  findings.forEach(f => {
    const k = f.key; by[k] = by[k] || { ages: new Set(), cubes: new Set(), count: 0 };
    if (f.age !== '-') by[k].ages.add(f.age);
    by[k].count++; (f.cubes || []).forEach(c => by[k].cubes.add(c));
  });
  return Object.keys(by).map(k => {
    const b = by[k];
    let s = t(k) + (b.count > 1 ? ' ×' + b.count : '');
    if (b.ages.size) s += ' (' + Array.from(b.ages).map(a => a + 'd').join('، ') + ')';
    if (b.cubes.size) s += ' - ' + t('cube') + ' ' + Array.from(b.cubes).join('، ');
    return s;
  });
}
// pass is only claimed as-is against user-entered limits; with default limits the badge says so (never a bare "compliant")
function statusBadge(ev) {
  if (ev.status === 'pass') return (ev.limits && !ev.limits.userSet) ? '<span class="badge warn">' + t('passDefault') + '</span>' : '<span class="badge ok">' + t('passP') + '</span>';
  if (ev.status === 'fail') return '<span class="badge bad">' + t('failP') + '</span>';
  if (ev.status === 'insufficient') return '<span class="badge mut">' + t('insufficient') + '</span>';
  return '<span class="badge mut">' + ((ev.tested && !ev.has28 && ev.status === 'pending') ? t('pending28') : t('pending')) + '</span>';
}
// v2.13.4: which named acceptance set the current limits correspond to
function ecpPreset() {
  const e = S.ecp;
  if (S.clauseRef === CLAUSE_REF && e.singleTestMinRatio === 0.90 && e.movingAvgCount === 3 && e.movingAvgMinRatio === 1.0 && e.minSpecimens === 3) return 'c88';
  if (!S.ecpUserSet && JSON.stringify(e) === JSON.stringify(ECP_DEFAULTS)) return 'default';
  return 'custom';
}
function limitsLine(ev) {
  if (!ev.limits) return '';
  const L = ev.limits;
  return '<div class="note">' + t('limitsApplied') + ': ' + t('limitSingle') + ' ' + bdiLtr('≥ ' + fmtStrength(L.singleMin)) + ' · ' + t('limitAvg') + '(' + L.avgCount + ') ' + bdiLtr('≥ ' + fmtStrength(L.avgMin)) + ' ' + strengthUnitLabel() + '<br>' + (L.userSet ? t('limitsSrcUser') : t('limitsSrcDefault')) + (S.clauseRef ? ' · ' + bdiLtr(clauseLabel(S.clauseRef)) + (clauseIsC88(S.clauseRef) ? '<br>' + esc(t('c88Partial')) : '') : '') + '</div>';
}
function calcBatch(mix, vol, m3, cubes, mixerM3) {
  const rows = [['cement', mix.cement_kg, 'kg'], ['water', mix.water_l, 'L'], ['sand', mix.sand_kg, 'kg']];
  if (mix.gravel1_kg != null || mix.gravel2_kg != null) { rows.push(['gravel1', mix.gravel1_kg, 'kg'], ['gravel2', mix.gravel2_kg, 'kg']); }
  else rows.push(['gravel', mix.gravel_kg, 'kg']);
  if (mix.water_ext_l != null && mix.water_ext_l > 0) rows.push(['waterExt', mix.water_ext_l, 'L']);
  rows.push(['admix', mix.admixture_ml, 'L']);
  if (mix.admixture2_l != null && isFinite(mix.admixture2_l) && mix.admixture2_l > 0) rows.push(['admix2', mix.admixture2_l, 'L']);
  const setsN = Math.max(1, Math.ceil(vol / (m3 || 80)));
  // mixer capacity is already in m3: per-batch = per-m3 x capacity. Never divide by 1000 - kg/m3 x m3 = kg.
  const cap = parseFloat(mixerM3);
  const hasCap = isFinite(cap) && cap > 0;
  const batches = hasCap ? Math.max(1, Math.ceil(vol / cap)) : null;
  const batchRows = hasCap ? rows.map(r => [r[0], r[1] != null && isFinite(r[1]) ? r[1] * cap : null, r[2]]) : null;
  return { rows, setsN, cubesN: setsN * (cubes || 6), cap: hasCap ? cap : null, batches, batchRows };
}
// moisture correction per 1 m3 (OD basis): wet batch weight = OD*(1+M); mixing water drops by OD*(M-A).
function moistureCorrection(mix, m) {
  // Moisture method per the engineer's file (30/11/2026): design weights are SSD. Per aggregate:
  //   OD weight = SSD / (1 + A)        wet batch weight = OD * (1 + M)
  //   water correction = OD * (M - A)  (positive = aggregate carries free water, take OUT of mixing water)
  //   water to add = design water - sum of corrections. M and A are total oven-dry-basis percentages.
  const parts = [], missing = [];
  const add = (key, kg, mo, ab) => {
    if (kg == null || !isFinite(kg)) return;
    const hasM = mo != null && isFinite(mo), hasA = ab != null && isFinite(ab);
    if (!hasM && !hasA) return;                       // nothing entered for this aggregate: assumed SSD
    if (!(hasM && hasA)) { missing.push(key); return; } // need both, never guess the other one
    const od = kg / (1 + ab / 100);
    const wet = od * (1 + mo / 100);
    parts.push({ key, base: kg, moist: mo, abs: ab, free: mo - ab, od, corrected: wet, waterCut: od * (mo - ab) / 100 });
  };
  add('sand', mix.sand_kg, m.sand, m.absSand);
  if (mix.gravel1_kg != null || mix.gravel2_kg != null) { add('gravel1', mix.gravel1_kg, m.gravel1, m.absGravel1); add('gravel2', mix.gravel2_kg, m.gravel2, m.absGravel2); }
  else add('gravel', mix.gravel_kg, m.gravel1, m.absGravel1); // legacy single gravel uses the stone-1 inputs
  const totalCut = parts.reduce((a, p) => a + p.waterCut, 0); // L per m3, positive = take out of mixing water
  const water = (mix.water_l != null && isFinite(mix.water_l)) ? { base: mix.water_l, corrected: mix.water_l - totalCut } : null;
  return { parts, water, totalCut, missing };
}
// sieve analysis / fineness modulus. Percentages on the entered dry mass; FM = sum of cumulative % retained / 100.
const SIEVE_SIZES = ['4.75', '2.36', '1.18', '0.60', '0.30', '0.15'];
function sieveAnalysis(dryMass, retained, pan, balanceLimit) {
  const dry = parseFloat(dryMass);
  if (!isFinite(dry) || dry <= 0) return null;
  let cum = 0, sum = 0;
  const rows = SIEVE_SIZES.map(sz => {
    const m = (retained && retained[sz] != null && isFinite(retained[sz])) ? retained[sz] : 0;
    sum += m; cum += m / dry * 100;
    return { sieve: sz, mass: m, pct: m / dry * 100, cumPct: cum };
  });
  const panM = (pan != null && isFinite(pan)) ? pan : 0;
  sum += panM;
  const balance = sum / dry * 100, balanceDiff = Math.abs(100 - balance);
  const fm = rows.reduce((a, r) => a + r.cumPct, 0) / 100;
  const lim = (balanceLimit != null && isFinite(balanceLimit) && balanceLimit > 0) ? balanceLimit : null;
  // no user-entered limit => the balance is reported, never judged
  const balanceState = lim == null ? 'review' : balanceDiff <= lim ? 'within' : 'over';
  return { rows, pan: panM, total: sum, balance, balanceDiff, fm, limit: lim, balanceState };
}
// water split per 1 m3: the mixer batches design water minus absorption; external water is added on site.
function waterSplit(design, aggFree, added) {
  // design water is on an SSD basis. aggFree = net free water on the aggregate in L/m3 (positive = surplus, negative = shortfall).
  // mixer water = design - aggFree. added (site / retemper) water is logged separately and sits on top: total effective = design + added.
  const d = parseFloat(design);
  if (!isFinite(d) || d <= 0) return null;
  const f = (aggFree != null && isFinite(aggFree)) ? Number(aggFree) : 0;
  const w = (added != null && isFinite(added)) ? Number(added) : 0;
  const mixer = d - f;
  return { design: d, aggFree: f, aggAdjust: -f, mixer, added: w, total: mixer + f + w, mixerNegative: mixer < 0 };
}
// pour/batch sheet: per-m3 quantities x volume x (1 + waste%), split over the entered truck capacity.
const POUR_PARTS = [['cement', 'kg'], ['water', 'L'], ['sand', 'kg'], ['gravel1', 'kg'], ['gravel2', 'kg'], ['gravel', 'kg'], ['admix', 'L'], ['admix2', 'L']];
function pourSheet(perM3, volM3, wastePct, truckM3) {
  const vol = parseFloat(volM3);
  if (!perM3 || !isFinite(vol) || vol <= 0) return null;
  const w = (wastePct != null && isFinite(wastePct)) ? Number(wastePct) : 0;
  const totalVol = vol * (1 + w / 100);
  const parts = POUR_PARTS.filter(p => perM3[p[0]] != null && isFinite(perM3[p[0]]))
    .map(p => ({ key: p[0], unit: p[1], perM3: Number(perM3[p[0]]), total: Number(perM3[p[0]]) * totalVol }));
  const cap = parseFloat(truckM3);
  let trucks = null;
  if (isFinite(cap) && cap > 0) {
    const n = Math.max(1, Math.ceil(totalVol / cap - 1e-9));
    trucks = [];
    let left = totalVol;
    for (let i = 0; i < n; i++) {
      const tv = i < n - 1 ? cap : left;
      left -= tv;
      const materials = {}; parts.forEach(p => { materials[p.key] = p.perM3 * tv; });
      trucks.push({ n: i + 1, vol: tv, materials });
    }
  }
  return { totalVol, wastePct: w, parts, trucks, truckM3: (isFinite(cap) && cap > 0) ? cap : null };
}
// unit converter: linear kinds convert through a base unit, temperature by formula.
const UNITS = {
  strength: { mpa: 1, kgcm2: 1 / KGCM2_PER_MPA, psi: 0.006894757 },
  length: { mm: 1, cm: 10, m: 1000, 'in': 25.4, ft: 304.8 },
  mass: { kg: 1, t: 1000, lb: 0.45359237 },
  volume: { l: 1, m3: 1000, ft3: 28.3168466, gal: 3.785411784 },
  temp: { c: 'C', f: 'F' }
};
const UNIT_LABELS = { mpa: 'MPa', kgcm2: 'kg/cm²', psi: 'psi', mm: 'mm', cm: 'cm', m: 'm', 'in': 'in', ft: 'ft', kg: 'kg', t: 't', lb: 'lb', l: 'L', m3: 'm³', ft3: 'ft³', gal: 'gal', c: '°C', f: '°F' };
function convertUnit(kind, from, to, value) {
  const v = parseFloat(value);
  if (!isFinite(v)) return null;
  if (kind === 'temp') {
    if (from === to) return v;
    if (from === 'c' && to === 'f') return v * 9 / 5 + 32;
    if (from === 'f' && to === 'c') return (v - 32) * 5 / 9;
    return null;
  }
  const tbl = UNITS[kind];
  if (!tbl || tbl[from] == null || tbl[to] == null) return null;
  return v * tbl[from] / tbl[to];
}
// ECP 203-2025 clause 8-8 helpers (user-entered rules, applied only after the user taps the clause button)
const CLAUSE_REF = 'ECP 203-2025, clause 8-8, PDF p.341';
// v2.13.9: the stored value stays exactly as before (no migration); only the name shown to the user changes.
function clauseIsC88(ref) { return ref === CLAUSE_REF; }
function clauseLabel(ref) { return clauseIsC88(ref) ? t('presetC88') : ref; }
function parseList(str) {
  const parts = String(str || '').split(/[\s,;\u061b\u060c]+/).map(normDigits).filter(Boolean);
  const vals = parts.map(Number);
  return { vals: vals.filter(isFinite), bad: vals.some(v => !isFinite(v)), empty: parts.length === 0 };
}
// one test result = average of >=3 cubes of the same batch; a cube differing more than discardPct from the mean is discarded, then recomputed
function cubeAverage(vals, discardPct) {
  const v = (vals || []).filter(x => x != null && isFinite(x));
  if (v.length < 3) return { ok: false, n: v.length };
  const mean = avg(v), lim = (discardPct != null ? discardPct : 20) / 100;
  const kept = [], dropped = [];
  v.forEach((x, i) => { if (Math.abs(x - mean) / mean > lim) dropped.push(i + 1); else kept.push(x); });
  return { ok: true, n: v.length, mean, dropped, keptCount: kept.length, average: kept.length ? avg(kept) : null };
}
// batch results of one grade and supplier vs fcu: none below 90% fcu, failing (below fcu) <= failSharePct of all, running average >= fcu
function clause88Check(results, fcu, failSharePct) {
  const v = (results || []).filter(x => x != null && isFinite(x));
  if (!v.length || !isFinite(fcu) || fcu <= 0) return null;
  const share = failSharePct != null ? failSharePct : 5;
  const belowFcu = v.filter(x => x < fcu).length;
  const belowFloor = v.filter(x => x < fcu * 0.90).length;
  const failShare = belowFcu / v.length * 100, runAvg = avg(v);
  return { n: v.length, belowFcu, belowFloor, failShare, shareOk: failShare <= share, floorOk: belowFloor === 0, runAvg, runOk: runAvg >= fcu };
}
// sampling table 8-2-c: 6 cubes for the first 50 m3, then 6 per additional 100 m3 or part; half at 7 days, half at 28
function samplingPlan(m3) {
  const v = parseFloat(m3);
  if (!isFinite(v) || v <= 0) return null;
  const cubes = 6 + (v > 50 ? Math.ceil((v - 50) / 100 - 1e-9) * 6 : 0);
  return { m3: v, cubes, d7: cubes / 2, d28: cubes / 2 };
}
function specimenPlan(count) {
  const plan = []; let n7 = 0, n28 = count;
  if (count >= 4) { n7 = Math.floor(count / 2); n28 = count - n7; }
  for (let i = 1; i <= n7; i++) plan.push({ age_days: 7, n: i });
  for (let i = 1; i <= n28; i++) plan.push({ age_days: 28, n: i });
  return plan;
}


// ---------- v2: specimen geometry, ages, volume check, shifts, technician productivity ----------
// Standard loaded face areas (mm2). Cylinders: pi * r^2. The user picks the shape; the factor is his own conversion value.
const SPEC_SHAPES = {
  cube150: { area: 22500, dims: 150 },
  cube100: { area: 10000, dims: 100 },
  cube200: { area: 40000, dims: 200 },
  cyl1530: { area: Math.PI * 75 * 75, dims: 150 },
  cyl1020: { area: Math.PI * 50 * 50, dims: 100 }
};
function specArea(shape) { const s = SPEC_SHAPES[shape]; return s ? Math.round(s.area) : 22500; }
function specDims(shape) { const s = SPEC_SHAPES[shape]; return s ? s.dims : 150; }
function specFactorVal(f) { const x = parseFloat(f); return (isFinite(x) && x > 0) ? x : 1.0; }

// Split a cast count across the entered ages (oldest age gets the remainder). Unknown/empty -> 7,28.
function specimenPlanAges(count, agesStr) {
  const total = Math.max(1, parseInt(count) || 6);
  const ages = String(agesStr || '7,28').split(/[\s,;\u061b\u060c]+/).map(Number).filter(a => isFinite(a) && a > 0 && a <= 365);
  const list = ages.length ? Array.from(new Set(ages)).sort((a, b) => a - b) : [7, 28];
  const per = Math.floor(total / list.length), rem = total % list.length, plan = [];
  list.forEach((age, ai) => { const n = per + (ai === list.length - 1 ? rem : 0); for (let i = 1; i <= n; i++) plan.push({ age_days: age, n: i }); });
  return plan;
}

// Absolute-volume check per 1 m3: solid volumes = weight / specific gravity (L); water, external water and
// admixture are already volumes. SG values may be provisional estimates (marked in the UI).
function mixVolumeCheck(mix, sg, airL) {
  if (!mix) return null;
  const g = sg || {}, parts = [];
  const add = (key, kg, sgv) => { if (kg == null || !isFinite(kg)) return; const s = parseFloat(sgv); if (!(s > 0)) return; parts.push({ key, kg, sg: s, vol: kg / s }); };
  add('cement', mix.cement_kg, g.cement); add('sand', mix.sand_kg, g.sand);
  if (mix.gravel1_kg != null || mix.gravel2_kg != null) { add('gravel1', mix.gravel1_kg, g.g1); add('gravel2', mix.gravel2_kg, g.g2); }
  else add('gravel', mix.gravel_kg, g.g1);
  if (mix.water_l != null && isFinite(mix.water_l)) parts.push({ key: 'water', kg: mix.water_l, sg: 1, vol: mix.water_l });
  if (mix.water_ext_l != null && isFinite(mix.water_ext_l) && mix.water_ext_l > 0) parts.push({ key: 'waterExt', kg: mix.water_ext_l, sg: 1, vol: mix.water_ext_l });
  if (mix.admixture_ml != null && isFinite(mix.admixture_ml)) parts.push({ key: 'admix', kg: null, sg: null, vol: mix.admixture_ml });
  if (mix.admixture2_l != null && isFinite(mix.admixture2_l) && mix.admixture2_l > 0) parts.push({ key: 'admix2', kg: null, sg: null, vol: mix.admixture2_l });
  if (!parts.length) return null;
  const total = parts.reduce((a, p) => a + p.vol, 0);
  const air = (airL != null && isFinite(airL)) ? airL : 0;
  // v2.17.4: التسامح ±١٠ لتر على القيمة المقربة (اللي بتتعرض للمستخدم) — عشان ١٠١٠ ما تطلعش «مراجعة» وهي على الحد بالظبط
  const shown = Math.round(total + air);
  return { parts, total, air, totalWithAir: total + air, shown, diff: 1000 - total - air, ok: Math.abs(1000 - shown) <= 10 };
}

// v2.14.0: field problem guide. Advisory content only - no doses, no mix changes, no verdicts.

// ---------- v2.20.0: الشحنة (الصبّة) — ربط نتيجة المكعب بالصبّة والدفعة ----------
// السجل القديم من غير صبّة بيتعامل كصبّة لوحده (s:<id>)، فمفيش أي فقد بيانات ومفيش أي ترحيل للسجلات القديمة.
function pourKeyOf(set) {
  if (!set) return 's:?';
  if (set.pour_id) return 'p:' + set.pour_id;
  if (set.pour_no) return 'n:' + cidOf(set) + ':' + String(set.pour_no).trim();
  return 's:' + set.id;
}
// متوسط واحد لكل صبّة في كل عمر — ده أساس المعايرة على مستوى الصبّة (مش كل مكعب لوحده، ومش متوسط الخلطة).
function pourAgeGroups(rows) {
  const m = new Map();
  (rows || []).forEach(r => {
    const k = r.pourKey + '|' + r.age + '|' + (r.mixId || '');
    let g = m.get(k);
    if (!g) { g = { pourKey: r.pourKey, pourNo: r.pourNo || null, mixId: r.mixId || null, mix: r.mix || null, age: Number(r.age), vals: [] }; m.set(k, g); }
    g.vals.push(r.y);
  });
  return Array.from(m.values()).map(g => ({ pourKey: g.pourKey, pourNo: g.pourNo, mixId: g.mixId, mix: g.mix, age: g.age, n: g.vals.length, y: avg(g.vals), vals: g.vals }));
}
// تشتت الصبّات: الانحراف المعياري بين متوسطات صبّات نفس الخلطة (مش بين خلطات مختلفة،
// عشان الرقم يقيس اختلاف ظروف الصبّة نفسها مش فرق الرتبة). والتشتت جوه الصبّة الواحدة بيتحسب للمقارنة.
// 10% حد عرض جوه التطبيق (مش حد من الكود) — وبيتقال صريح في الشاشة.
const POUR_SCATTER_CV = 10;
function pourScatter(rows, age) {
  const rs = (rows || []).filter(r => Number(r.age) === Number(age));
  if (!rs.length) return null;
  const byMix = new Map();
  rs.forEach(r => {
    const k = r.mixId || '?';
    const m = byMix.get(k) || { name: (r.mix && r.mix.name) || null, pours: new Map() };
    const a = m.pours.get(r.pourKey) || []; a.push(r.y); m.pours.set(r.pourKey, a);
    byMix.set(k, m);
  });
  let ss = 0, wn = 0, poursAll = 0, pours3 = 0, cvW = 0, cvN = 0, varSum = 0, varN = 0, worst = null, worst3 = null;
  const perMix = [];
  byMix.forEach(m => {
    const means = [];
    m.pours.forEach(vals => {
      const mu = avg(vals); means.push(mu);
      if (vals.length >= 2) vals.forEach(v => { ss += (v - mu) * (v - mu); wn++; });
    });
    poursAll += means.length;
    if (means.length < 2) return;                 // صبّة واحدة = مفيش تشتت يتحسب
    const mu = avg(means);
    const sd = Math.sqrt(means.reduce((a, v) => a + (v - mu) * (v - mu), 0) / (means.length - 1));
    const cv = mu > 0 ? sd / mu * 100 : null;
    const rec = { name: m.name, pours: means.length, mean: mu, sd: sd, cv: cv };
    perMix.push(rec);
    if (cv != null && (!worst || cv > worst.cv)) worst = rec;
    // الحكم على التشتت بيتاخد من ٣ صبات على الأقل لنفس الخلطة — صبّتين مش كفاية لتقدير انحراف معياري
    if (means.length >= 3) {
      pours3 += means.length;
      varSum += sd * sd; varN++;
      if (cv != null) { cvW += cv * means.length; cvN += means.length; }
      if (cv != null && (!worst3 || cv > worst3.cv)) worst3 = rec;
    }
  });
  const sd = varN ? Math.sqrt(varSum / varN) : null;
  const cv = cvN ? cvW / cvN : null;
  return { pours: poursAll, pours3: pours3, mixes: varN, sd: sd, cv: cv, withinSd: wn ? Math.sqrt(ss / wn) : null,
    worst: worst, worst3: worst3, perMix: perMix,
    high: (cv != null && worst3 != null && (cv >= POUR_SCATTER_CV || worst3.cv >= POUR_SCATTER_CV)), limitCv: POUR_SCATTER_CV };
}
