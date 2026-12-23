/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra v2.5: mix suggestion (اقتراح خلطة).
   Input: cement content (kg/m3) + required 28-day strength (kg/cm2).
   Ranks recorded mixes (and unlinked sets that state their cement content in the notes) by their ACTUAL 28-day cube results.
   Read-only: no DB or settings changes. */
'use strict';
(function () {
  const AR = () => (typeof S === 'undefined' || S.lang !== 'en');
  const L = (a, e) => (AR() ? a : e);
  const st = document.createElement('style');
  st.textContent = [
    '.sg-in{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
    '.sg-hero{border:2px solid var(--ok);border-radius:var(--r);padding:14px;margin-bottom:14px;background:var(--card)}',
    '.sg-hero.warn{border-color:var(--warn)}.sg-hero.bad{border-color:var(--bad)}',
    '.sg-top{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}',
    '.sg-top h2{margin:0;font-size:18px}.sg-sub{font-size:12.5px;color:var(--mut);margin-top:2px}',
    '.sg-kpi{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0}',
    '.sg-kpi div{background:var(--bg);border-radius:14px;padding:10px 6px;text-align:center}',
    '.sg-kpi span{display:block;font-size:11.5px;color:var(--mut)}.sg-kpi b{font-size:22px}',
    '.sg-bar{position:relative;height:16px;border-radius:9px;background:var(--line);margin:10px 0 4px;overflow:visible}',
    '.sg-bar i{position:absolute;top:0;bottom:0;inset-inline-start:0;border-radius:9px;background:var(--ok)}',
    '.sg-bar.warn i{background:var(--warn)}.sg-bar.bad i{background:var(--bad)}',
    '.sg-bar u{position:absolute;top:-5px;bottom:-5px;width:3px;background:var(--ink);text-decoration:none;border-radius:2px}',
    '.sg-bl{display:flex;justify-content:space-between;font-size:11px;color:var(--mut)}',
    '.sg-cmp{overflow-x:auto;margin:6px 0 14px}.sg-cmp table{width:100%;border-collapse:collapse;font-size:13px;min-width:0;table-layout:fixed}',
    '.sg-cmp th{background:var(--bg);padding:8px 4px;font-weight:700;font-size:12px;text-align:center}',
    '.sg-cmp td{padding:9px 4px;text-align:center;border-top:1px solid var(--line)}.sg-cmp td:first-child{text-align:start;font-weight:700;width:38%;overflow-wrap:anywhere;font-size:12.5px}.sg-cmp th:first-child{width:38%}',
    '.sg-cmp tr.best td{background:rgba(5,150,105,.09)}',
    '.sg-rk{display:inline-block;min-width:22px;height:22px;line-height:22px;border-radius:50%;background:var(--accent);color:#fff;text-align:center;font-size:12px;margin-inline-end:6px}',
    '.sg-cand{border:1px solid var(--line);border-radius:var(--r);padding:12px;margin-bottom:10px;background:var(--card)}',
    '.sg-cand details{margin-top:8px;font-size:12.5px}.sg-cand summary{cursor:pointer;color:var(--accent);font-weight:600}',
    '.sg-rcp{display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;font-size:13px;margin-top:8px}.sg-rcp div{display:flex;justify-content:space-between;border-bottom:1px dashed var(--line);padding:3px 0}',
    '.sg-rcp span{color:var(--mut)}',
    '.sg-cost{margin-top:8px;padding:8px 10px;border-radius:12px;background:var(--bg);font-size:13.5px}'
  ].join('\n');
  document.head.appendChild(st);

  const state = { cement: '', target: '' };
  const CEM_RE = /(?:اسمنت|أسمنت|إسمنت|cement)\s*[:=]?\s*(\d{3})/i;
  const CF = () => KGCM2_PER_MPA;
  const sd = (a) => { if (a.length < 2) return null; const m = avg(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) * (v - m), 0) / (a.length - 1)); };
  const fx = (v, d) => (v == null || !isFinite(v) ? '-' : Number(v).toFixed(d == null ? 0 : d));
  const sgn = (v) => (v == null ? '-' : (v > 0 ? '+' : '') + fx(v, 0));

  async function gather() {
    const [mixes, sets, specs] = await Promise.all([dbAll('mixes'), dbAll('sets'), dbAll('specimens')]);
    const bySet = {}; specs.forEach(sp => { (bySet[sp.set_id] = bySet[sp.set_id] || []).push(sp); });
    const mixById = {}; mixes.forEach(m => { mixById[m.id] = m; });
    const groups = {}; const noCement = [];
    const mk = (key, o) => (groups[key] = groups[key] || Object.assign({ key, sets: [], v28: [], v7: [], accept: { pass: 0, fail: 0, other: 0 } }, o));
    mixes.forEach(m => { const c = parseFloat(m.cement_kg); mk('m:' + m.id, { mix: m, cement: isFinite(c) ? c : null, src: 'mix' }); });
    sets.forEach(s => {
      const sp = (bySet[s.id] || []).filter(x => x.strength_mpa != null && isFinite(x.strength_mpa));
      let g = null;
      if (s.mix_id && mixById[s.mix_id]) g = groups['m:' + s.mix_id];
      else {
        const m = CEM_RE.exec((s.label || '') + ' ' + (s.notes || ''));
        if (m) { const c = parseInt(m[1], 10); g = mk('n:' + s.id, { mix: null, cement: c, src: 'notes', single: true }); }
      }
      if (!g) { if (sp.some(x => x.age_days === 28)) noCement.push(s); return; }
      g.sets.push(s);
      const s28 = sp.filter(x => x.age_days === 28).map(x => x.strength_mpa * CF());
      s28.forEach(v => g.v28.push(v));
      s.__avg28 = s28.length ? avg(s28) : null;
      sp.filter(x => x.age_days === 7).forEach(x => g.v7.push(x.strength_mpa * CF()));
      if (g.mix) { const ev = evalSet(bySet[s.id] || [], g.mix, priorTestResults(s, g.mix, sets, specs, mixes)); if (ev.status === 'pass') g.accept.pass++; else if (ev.status === 'fail') g.accept.fail++; else g.accept.other++; }
    });
    return { groups: Object.values(groups), noCement, mixes };
  }

  function analyse(g, target, cement) {
    const n = g.v28.length, mean = n ? avg(g.v28) : null, s = n ? sd(g.v28) : null;
    const fk = mean != null && s != null ? mean - 1.64 * s : null;
    const setAvgs = g.sets.map(x => x.__avg28).filter(v => v != null);
    g.n = n; g.mean = mean; g.sd = s; g.fk = fk; g.min = n ? Math.min.apply(null, g.v28) : null;
    g.margin = mean != null ? mean - target : null; g.fkMargin = fk != null ? fk - target : null;
    g.setsPass = setAvgs.filter(v => v >= target).length; g.setsN = setAvgs.length;
    g.cubesPass = g.v28.filter(v => v >= target).length;
    g.mean7 = g.v7.length ? avg(g.v7) : null;
    g.cemDiff = g.cement != null ? g.cement - cement : null;
    g.cemFit = g.cement == null ? 'na' : (Math.abs(g.cemDiff) <= cement * 0.05 ? 'match' : (g.cemDiff < 0 ? 'lower' : 'higher'));
    if (!n) g.tier = 5;
    else if (mean < target) g.tier = 4;
    else if (n >= 3 && fk != null && fk >= target) g.tier = 1;
    else g.tier = 2;
    return g;
  }
  const TIER = {
    1: (g) => ({ c: 'ok', t: g && g.setsN > 1 ? L('تحقق الهدف في ' + g.setsN + ' صبّات مسجلة (دليل أولي، مش إثبات ثبات)', 'Met the target in ' + g.setsN + ' recorded casts (early evidence, not proof of consistency)') : L('تحقق في اختبار واحد (صبّة واحدة، مش إثبات ثبات)', 'Met the target in one observed test (one cast, not proof of consistency)') }),
    2: () => ({ c: 'warn', t: L('تحقق بالمتوسط: المكعبات أو الهامش محدودين', 'Meets on average: few cubes or small margin') }),
    4: () => ({ c: 'bad', t: L('لا تحقق الهدف', 'Below target') }),
    5: () => ({ c: 'mut', t: L('مفيش نتايج ٢٨ يوم', 'No 28-day results') })
  };

  function barHtml(g, target) {
    if (g.mean == null) return '';
    const mx = Math.max(g.mean, target) * 1.18, w = Math.min(100, g.mean / mx * 100), tp = Math.min(100, target / mx * 100);
    const cls = g.mean >= target ? (g.tier <= 2 ? '' : 'warn') : 'bad';
    return '<div class="sg-bar ' + cls + '"><i style="width:' + w.toFixed(1) + '%"></i><u style="inset-inline-start:' + tp.toFixed(1) + '%"></u></div>'
      + '<div class="sg-bl"><span>0</span><span>' + L('الخط الأسود = الهدف ', 'Black line = target ') + fx(target) + '</span></div>';
  }
  function nameOf(g) {
    if (g.mix) return g.mix.name;
    return L('أسمنت ' + g.cement + ' كجم (صبّات غير مربوطة بخلطة)', 'Cement ' + g.cement + ' kg (sets not linked to a mix)');
  }
  function recipeHtml(m) {
    if (!m) return '<div class="note" style="margin-top:8px">' + L('الخلطة دي مش مسجلة بمكوناتها. اربط الصبّات بخلطة من الخلطات عشان تظهر المكونات هنا.', 'No recorded recipe. Link these sets to a mix to see its components.') + '</div>';
    const r = [[L('أسمنت', 'Cement'), m.cement_kg, 'kg'], [L('ماء', 'Water'), m.water_l, 'L'], ['w/c', m.wc, ''], [L('رمل', 'Sand'), m.sand_kg, 'kg'], [L('سن 1', 'Gravel 1'), m.gravel1_kg, 'kg'], [L('سن 2', 'Gravel 2'), m.gravel2_kg, 'kg'], [L('إضافة', 'Admixture'), m.admixture_ml, 'L']];
    return '<div class="sg-rcp">' + r.filter(x => x[1] != null && x[1] !== '').map(x => '<div><span>' + x[0] + '</span><b>' + bdiLtr(x[1] + (x[2] ? ' ' + x[2] : '')) + '</b></div>').join('') + '</div>'
      + (m.unconfirmed ? '<div class="note" style="margin-top:6px">' + L('تنبيه: خلطة تجريبية غير معتمدة.', 'Note: draft mix, not approved.') + '</div>' : '');
  }
  function costOf(g) {
    const C = S.costs || {};
    if (!g.mix) return { v: null, why: 'norecipe' };
    const mc = mixCost(g.mix, C);
    if (!mc.lines.length) return { v: null, why: 'norecipe' };
    if (!mc.complete) return { v: null, why: 'noprice' };
    return { v: mc.total + (C.extra != null && isFinite(C.extra) ? C.extra : 0), why: '' };
  }
  function costTxt(g) {
    const c = costOf(g), cur = (S.costs && S.costs.currency) || '';
    return c.v != null ? bdiLtr(fx(c.v) + ' ' + cur) : '-';
  }
  function costLine(g) {
    const c = costOf(g), cur = (S.costs && S.costs.currency) || '';
    return '<div class="sg-cost noprint">' + L('التكلفة / م³: ', 'Cost / m³: ') + (c.v != null ? '<b>' + bdiLtr(fx(c.v) + ' ' + cur) + '</b>' : '<span style="color:var(--mut)">' + (c.why === 'noprice' ? L('أسعار ناقصة، اكتبها في كارت الأسعار فوق', 'prices missing, enter them in the prices card above') : L('مفيش مكونات مسجلة للخلطة دي', 'no recipe recorded for this mix')) + '</span>') + '</div>';
  }
  const PRICE_FIELDS = [['cement', 'costCement'], ['water', 'costWater'], ['sand', 'costSand'], ['gravel1', 'costG1'], ['gravel2', 'costG2'], ['admix', 'costAdmix'], ['extra', 'costExtra']];
  function priceCard() {
    const C = S.costs || {};
    return '<div class="card noprint"><details id="sgPr"><summary style="cursor:pointer;font-weight:700;color:var(--accent)">' + L('أسعار الخامات (بتتحفظ على الجهاز وتحسب تكلفة م³)', 'Material prices (saved on device, used for cost per m³)') + '</summary>'
      + '<div class="note" style="margin:6px 0">' + L('اكتب أسعار مورديك إنت. التطبيق مش بيحط أي سعر من عنده.', 'Enter your own suppliers\' prices. The app puts in no default price.') + '</div>'
      + '<label>' + t('costCur') + '</label><input id="sgP_cur" value="' + esc(C.currency || '') + '">'
      + PRICE_FIELDS.map(f => '<label>' + t(f[1]) + '</label><input id="sgP_' + f[0] + '" type="number" inputmode="decimal" value="' + (C[f[0]] != null ? esc(String(C[f[0]])) : '') + '">').join('')
      + '<div class="row-actions" style="margin-top:10px"><button class="btn" id="sgPSave">' + t('save') + '</button></div></details></div>';
  }
  function metrics(g, target) {
    const accept = g.mix ? (g.accept.pass + g.accept.fail ? L('قبول: ' + g.accept.pass + ' من ' + (g.accept.pass + g.accept.fail) + ' صبّات', 'Acceptance: ' + g.accept.pass + ' of ' + (g.accept.pass + g.accept.fail) + ' sets') : '') : '';
    return '<div class="sg-kpi"><div><span>' + L('متوسط ٢٨ يوم', '28d mean') + '</span><b>' + bdiLtr(fx(g.mean)) + '</b></div>'
      + '<div><span>' + L('الهامش عن الهدف', 'Margin') + '</span><b style="color:' + (g.margin >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' + bdiLtr(sgn(g.margin)) + '</b></div>'
      + '<div><span>' + L('مميزة (مكعبات الصبّات)', 'Char. (recorded cubes)') + '</span><b>' + bdiLtr(fx(g.fk)) + '</b></div></div>'
      + barHtml(g, target)
      + '<div class="note" style="margin-top:6px">' + L('عدد المكعبات ٢٨ يوم: ', '28d cubes: ') + bdiLtr(g.n) + ' · ' + '<b>' + L('صبّات مستقلة: ', 'independent casts: ') + bdiLtr(g.setsN) + '</b>'
      + ' · ' + L('المكعبات فوق الهدف: ', 'cubes at/above target: ') + bdiLtr(g.cubesPass + '/' + g.n)
      + (g.sd != null ? ' · SD ' + bdiLtr(fx(g.sd, 1)) : '') + (g.min != null ? ' · ' + L('أقل مكعب ', 'lowest ') + bdiLtr(fx(g.min)) : '')
      + (accept ? ' · ' + accept : '') + '</div>' + costLine(g);
  }


  // ---------- trial-mix design (استرشادية) ----------
  const num = (v) => { const x = parseFloat(v); return isFinite(x) ? x : null; };
  const med = (a) => { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  function levelMean(recs, key, c) {
    const lv = {}; recs.forEach(r => { (lv[r.c] = lv[r.c] || []).push(r[key]); });
    const ks = Object.keys(lv).map(Number).sort((a, b) => a - b); if (!ks.length) return null;
    const mean = k => lv[k].reduce((a, b) => a + b, 0) / lv[k].length;
    const lo = ks.filter(k => k <= c).pop(), hi = ks.filter(k => k >= c)[0];
    if (lo == null) return { v: mean(hi), at: [hi] };
    if (hi == null || lo === hi) return { v: mean(lo), at: [lo] };
    return { v: mean(lo) + (mean(hi) - mean(lo)) * (c - lo) / (hi - lo), at: [lo, hi] };
  }
  function designBasis(mixes) {
    const all = [], pairs = [], deltas = [];
    mixes.forEach(m => {
      const c = num(m.cement_kg), w = num(m.water_l), sa = num(m.sand_kg), g2 = num(m.gravel2_kg) || 0;
      let g1 = num(m.gravel1_kg); if (g1 == null && !g2) g1 = num(m.gravel_kg); // older mixes keep one gravel total
      let ad = num(m.admixture_ml); if (ad != null && ad > 100) ad = ad / 1000;
      if (!(c > 0 && w > 0 && sa > 0 && g1 > 0)) return;
      const agg = sa + g1 + g2;
      const nt = m.notes || '', b = /Bolomey\s+(\d+(?:\.\d+)?)/.exec(nt);
      const vol = 1000 - c / 3.15 - w - (ad || 0);
      all.push({ name: m.name, c, w, sandSh: sa / agg, g1Sh: g1 / (g1 + g2), sg: vol > 0 ? agg / vol : null, sheet: !!b });
      if (b) pairs.push({ x: c / w, y: parseFloat(b[1]), c });
      const f = /fcr\s*=\s*(\d+(?:\.\d+)?)/.exec(nt), t0 = /المقاومة المستهدفة\s+(\d+(?:\.\d+)?)/.exec(nt);
      if (f && t0) deltas.push(parseFloat(f[1]) - parseFloat(t0[1]));
    });
    const sheetRecs = all.filter(r => r.sheet), recs = sheetRecs.length >= 2 ? sheetRecs : all, sgs = recs.map(r => r.sg).filter(v => v != null);
    return { recs, nAll: all.length, nMixes: mixes.length, nPairs: pairs.length, basis: sheetRecs.length >= 2 ? 'sheet' : 'all', pairs, delta: med(deltas), sg: med(sgs), wMin: recs.length ? Math.min.apply(null, recs.map(r => r.w)) : null, wMax: recs.length ? Math.max.apply(null, recs.map(r => r.w)) : null };
  }
  function fitModel(pairs, c) {
    if (pairs.length < 3) return null;
    const near = pairs.slice().sort((a, b) => Math.abs(a.c - c) - Math.abs(b.c - c)).slice(0, Math.max(4, 0)), n = near.length;
    const mx = near.reduce((a, p) => a + p.x, 0) / n, my = near.reduce((a, p) => a + p.y, 0) / n;
    const sxx = near.reduce((a, p) => a + (p.x - mx) * (p.x - mx), 0), sxy = near.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0);
    if (!(sxx > 0)) return null; const a = sxy / sxx; if (!(a > 0)) return null;
    return { a, b: my - a * mx, n };
  }
  function designMix(mixes, c, T) {
    const B = designBasis(mixes);
    if (B.recs.length < 1 || !B.sg) return { err: 'data', B_: B };
    const mdl = fitModel(B.pairs, c);
    const delta = B.delta != null ? B.delta : 57.75;
    const sandR = levelMean(B.recs, 'sandSh', c), g1R = levelMean(B.recs, 'g1Sh', c);
    if (!sandR || !g1R) return { err: 'data', B_: B };
    const wLo = Math.ceil(B.wMin / 5) * 5, wHi = B.wMax;
    const wLo2 = Math.min(wLo, wHi), wRec = levelMean(B.recs, 'w', c);
    const wReq = mdl ? c / ((T + delta - mdl.b) / mdl.a) : wRec.v;
    const wA = Math.round(Math.min(wHi, Math.max(wLo2, wReq)));
    const mk = (tag, w, dsp) => {
      const sp = null; // admixture is never suggested automatically
      const vol = 1000 - c / 3.15 - w, agg = vol * B.sg, sand = agg * sandR.v, g = agg - sand, g1 = g * g1R.v, g2 = g - g1;
      const pred = mdl ? mdl.a * (c / w) + mdl.b : null;
      const r1 = (v) => Math.round(v * 10) / 10;
      return { tag, c, w, wc: w / c, sp, sand: r1(sand), g1: r1(g1), g2: r1(g2), pred };
    };
    return { A: mk('A', wA, 0), B: mk('B', Math.max(B.wMin, wA - 10), 0), C: mk('C', Math.min(B.wMax, wA + 10), 0), delta, mdl, B_: B, sandR, g1R, wReq, clamped: !!mdl && Math.round(wReq) !== wA };
  }
  function designHtml(d, c, T, open) {
    const hd = '<div class="card" id="sgDes"><div><div style="font-weight:700;color:var(--accent);font-size:15px">' + L('تجربة استرشادية لأسمنت ' + fx(c) + ' وهدف ' + fx(T) + ' (مش وصفة إنتاج)', 'Experimental guide for cement ' + fx(c) + ' and target ' + fx(T) + ' (not a production recipe)') + '</div>';
    const warn = '<div class="msg warn" style="margin:8px 0"><b>' + L('استرشادية / تجريبية: تجربة بس، مش وصفة إنتاج.', 'Guide / experimental: for trial only, not a production recipe.') + '</b> ' + L('الأرقام أمثلة توضيحية من نسب خلطاتك. لازم باتش تجريبي ومكعبات (٣ على ٧ أيام و٣ على ٢٨ يوم) قبل أي اعتماد. أي تقدير للمقاومة بيظهر هنا بيكون من معادلة أرقام ورقه المتوقعة، مش من نتايج كسر فعلية، وماهوش نتيجة متحقق منها. الإضافة مش بتتقترح.', 'The numbers are illustrations from your mix proportions. A trial batch and cubes (3 at 7 days, 3 at 28 days) are required before any adoption. Any strength estimate shown fits the predicted strengths in your workbook, not actual cube results, and is not a verified result. No admixture dose is suggested.') + '</div>';
    if (d.err) return hd + warn + '<div class="note">' + L('محتاج على الأقل خلطة واحدة مسجلة بالمكونات كاملة (أسمنت، ماء، رمل، سن). الموجود عندك: ' + (d.B_ ? d.B_.nAll : 0) + ' من ' + (d.B_ ? d.B_.nMixes : 0) + ' خلطة.', 'Need at least one mix with a full recipe (cement, water, sand, gravel). You have ' + (d.B_ ? d.B_.nAll : 0) + ' of ' + (d.B_ ? d.B_.nMixes : 0) + ' mixes.') + '</div></div></div>';
    const r5 = (v) => Math.round(v / 5) * 5, cols = [d.A, d.B, d.C], names = { A: L('مثال ١', 'Example 1'), B: L('مثال ٢ (ماء أقل)', 'Example 2 (less water)'), C: L('مثال ٣ (ماء أكتر)', 'Example 3 (more water)') };
    const A = d.A; let verdict;
    if (A.pred == null) verdict = ['warn', L('مفيش في خلطاتك مقاومة متوقعة كفاية (ورقه) عشان أقدّر المقاومة، فمفيش تقدير هنا. الأرقام دي نسب ومياه من خلطاتك بس، والمقاومة تتعرف من كسر المكعبات.', 'Your mixes do not have enough predicted strengths to estimate strength, so no estimate is shown. These are proportions and water from your mixes only; strength is learned from cube results.')];
    else if (A.pred >= T + d.delta) verdict = ['ok', L('تقدير النموذج فوق الهدف وفوق هامش ورقه (+' + fx(d.delta, 1) + '). ده مش نتيجة متحقق منها.', 'Model estimate is above target and above your sheet margin (+' + fx(d.delta, 1) + '). It is not a verified result.')];
    else if (A.pred >= T) verdict = ['warn', L('تقدير النموذج فوق الهدف لكن أقل من الهامش اللي ورقه بتطلبه (الهدف + ' + fx(d.delta, 1) + ' = ' + fx(T + d.delta) + '). مفيش ضمان: الباتش والمكعبات هي اللي تحكم.', 'Estimate is above target but below the margin your sheets use (target + ' + fx(d.delta, 1) + ' = ' + fx(T + d.delta) + '). No guarantee: the trial batch decides.')];
    else verdict = ['bad', L('تقدير النموذج أقل من الهدف بالأسمنت ده، وتقدير الماء محصور في مدى مياه خلطاتك. الأسمنت ده غالباً مش كفاية.', 'The model estimate is below the target with this cement, and water is kept inside your mixes\' range. This cement content is probably not enough.')];
    const row = (lab, f) => '<tr><td>' + lab + '</td>' + cols.map(x => '<td>' + f(x) + '</td>').join('') + '</tr>';
    const tbl = '<div class="sg-cmp"><table><thead><tr><th>' + L('المكون (لكل م³)', 'Component (per m³)') + '</th>' + cols.map(x => '<th>' + names[x.tag] + '</th>').join('') + '</tr></thead><tbody>'
      + row(L('أسمنت (كجم)', 'Cement (kg)'), x => bdiLtr(fx(x.c)))
      + row(L('ماء حر (لتر)', 'Free water (L)'), x => bdiLtr(fx(x.w)))
      + row('w/c', x => bdiLtr(fx(x.wc, 3)))
      + row(L('رمل (كجم)', 'Sand (kg)'), x => bdiLtr(fx(x.sand, 1)))
      + row(L('سن 1 (كجم)', 'Gravel 1 (kg)'), x => bdiLtr(fx(x.g1, 1)))
      + row(L('سن 2 (كجم)', 'Gravel 2 (kg)'), x => bdiLtr(fx(x.g2, 1)))
      + row(L('إضافة', 'Admixture'), x => '—')
      + row(L('تقدير نموذج ٢٨ يوم (مش نتيجة)', 'Model est. 28d (not a result)'), x => x.pred == null ? '—' : bdiLtr('≈ ' + fx(r5(x.pred))))
      + row('', x => '<button class="btn sec small" data-sgsave="' + x.tag + '">' + L('احفظها (تجريبية)', 'Save as trial mix') + '</button>')
      + '</tbody></table></div>';
    const bm = d.B_.recs.filter(r => (d.sandR.at.indexOf(r.c) >= 0)).map(r => r.name).join('، ');
    const why = '<div class="note" style="margin-top:6px">' + L((d.B_.basis === 'sheet' ? 'الأساس: خلطاتك المسجلة اللي ليها مقاومة متوقعة من ورقك. ' : 'الأساس: كل خلطاتك المسجلة بمكونات كاملة (' + d.B_.recs.length + ' خلطة). ') + 'الرمل ' + fx(d.sandR.v * 100, 1) + '% من الركام، سن1:سن2 = ' + fx(d.g1R.v * 100) + ':' + fx(100 - d.g1R.v * 100) + '، (من خلطاتك عند أسمنت ' + d.sandR.at.join('/') + (bm ? ': ' + bm : '') + '). ' + (d.mdl ? 'الماء بيتحدد من علاقة ' + d.mdl.n + ' خلطات من ورقك (مقاومة متوقعة مقابل أسمنت/ماء)' : 'الماء مأخوذ من خلطاتك عند أقرب أسمنت') + ' ومحصور في مدى مياه خلطاتك (' + fx(d.B_.wMin) + ' إلى ' + fx(d.B_.wMax) + ' لتر). ' + (d.clamped ? 'الماء المحسوب للهدف + الهامش كان ' + fx(d.wReq) + ' لتر، خارج المدى العملي، فاتثبّت على ' + fx(A.w) + '. ' : '') + 'كثافة الأسمنت 3.15 (افتراض)، الركام ' + fx(d.B_.sg, 3) + ' (مستنتجة من ورقك). ماء امتصاص الركام مش محسوب في ماء الخلط (زي ورقك). حجم الإضافة مش محسوب في توازن الحجم. السلمب مش متوقع هنا: يتقاس في الباتش.',
      'Basis: ' + (d.B_.basis === 'sheet' ? 'your mixes with a predicted strength from your sheets' : 'all your mixes with a full recipe (' + d.B_.recs.length + ')') + '. Sand ' + fx(d.sandR.v * 100, 1) + '% of aggregate, gravel split ' + fx(d.g1R.v * 100) + ':' + fx(100 - d.g1R.v * 100) + '. Water ' + (d.mdl ? 'comes from a fit of ' + d.mdl.n + ' of your sheet mixes (predicted strength vs cement/water)' : 'is taken from your mixes at the nearest cement') + ', kept inside your mixes\' water range (' + fx(d.B_.wMin) + ' to ' + fx(d.B_.wMax) + ' L). Cement density 3.15 assumed, aggregate ' + fx(d.B_.sg, 3) + ' inferred from your sheets. Absorption water is not in the mixing water. Admixture volume is not in the volume balance. Slump is not predicted: measure it in the batch.') + '</div>';
    return hd + warn + '<div class="msg ' + (verdict[0] === 'ok' ? 'info' : verdict[0]) + '" style="margin:8px 0">' + verdict[1] + '</div>' + tbl
      + '<div class="note">' + L('مستويات الماء دي أمثلة توضيحية جوه المدى اللي اتسجل في خلطاتك (' + fx(d.B_.wMin) + ' إلى ' + fx(d.B_.wMax) + ' لتر) بس. جرعة الإضافة بتتحدد في التجربة حسب مورّدك ومش بتتقترح هنا.', 'These water levels are illustrations inside the range recorded in your mixes (' + fx(d.B_.wMin) + ' to ' + fx(d.B_.wMax) + ' L) only. The admixture dose is set in the trial per your supplier and is not suggested here.') + '</div>' + why + '</div></div>';
  }
  function bindDesign(out, d, c, T) {
    out.querySelectorAll('[data-sgsave]').forEach(btn => {
      btn.onclick = async () => {
        const x = d[btn.dataset.sgsave];
        if (!window.confirm(L('تحفظ الخلطة دي كخلطة (تجريبية) غير معتمدة في تطبيقك؟', 'Save this as an unconfirmed (trial) mix in your app?'))) return;
        const now = nowIso();
        const rec = { id: uid(), name: L('استرشادية ' + fx(c) + '-' + fx(T) + ' ' + x.tag + ' (تجريبية)', 'Guide ' + fx(c) + '-' + fx(T) + ' ' + x.tag + ' (trial)'), grade: Math.round(T * 0.0980665 * 100) / 100,
          cement_kg: x.c, water_l: x.w, wc: Math.round(x.wc * 10000) / 10000, sand_kg: x.sand, gravel1_kg: x.g1, gravel2_kg: x.g2, gravel_kg: Math.round((x.g1 + x.g2) * 10) / 10, admixture_ml: null, unconfirmed: true,
          notes: 'خلطة استرشادية (تجريبية) غير معتمدة، مثال توضيحي مش وصفة إنتاج. الهدف ' + fx(T) + ' كجم/سم²، ' + (x.pred != null ? 'تقدير النموذج حوالي ' + fx(Math.round(x.pred / 5) * 5) + ' (من أرقام ورقه المتوقعة، مش نتيجة كسر ومش متحقق منه).' : 'بدون تقدير للمقاومة.') + ' ماء حر، وماء الامتصاص غير محسوب. الإضافة غير محددة، تتحدد في التجربة. لازم باتش تجريبي ومكعبات ٧ و٢٨ يوم قبل أي اعتماد.',
          created_at: now, updated_at: now };
        await dbPut('mixes', rec); toast(t('saved'));
      };
    });
  }

  async function renderSuggest(main) {
    const { groups, noCement, mixes: allMixes } = await gather();
    let html = '<div class="row-actions" style="margin:0 0 10px"><button class="btn sec small" id="sgBack">' + L('رجوع للخلطات', 'Back to mixes') + '</button></div>'
      + '<div class="card"><h2>' + L('اقتراح خلطة', 'Mix suggestion') + '</h2><div class="note" id="sgVer" dir="ltr" style="margin:0 0 6px">MixOra CMD ' + (typeof APP_VERSION !== 'undefined' ? APP_VERSION : '') + '</div>'
      + '<div class="note">' + L('اكتب كمية الأسمنت والمقاومة المطلوبة. التطبيق بيقارن الخلطات والصبّات المسجلة عندك بنتايج الكسر الفعلية على ٢٨ يوم، ويرتبها.', 'Enter cement content and required strength. The app ranks your recorded mixes by their actual 28-day cube results.') + '</div>'
      + '<div class="sg-in"><div><label>' + L('الأسمنت (كجم/م³)', 'Cement (kg/m³)') + '</label><input id="sgCem" type="number" inputmode="decimal" placeholder="350" value="' + esc(state.cement) + '"></div>'
      + '<div><label>' + L('المقاومة المطلوبة (كجم/سم²)', 'Required strength (kg/cm²)') + '</label><input id="sgTgt" type="number" inputmode="decimal" placeholder="300" value="' + esc(state.target) + '"></div></div>'
      + '<div class="row-actions" style="margin-top:12px"><button class="btn" id="sgGo">' + L('اقترح الخلطة', 'Suggest') + '</button></div></div>' + priceCard() + '<div id="sgOut"></div>';
    main.innerHTML = html;
    $('#sgBack').onclick = () => go('mixes');
    $('#sgPSave').onclick = () => {
      const nc = Object.assign({}, S.costs || {}); nc.currency = $('#sgP_cur').value.trim();
      PRICE_FIELDS.forEach(f => { const raw = $('#sgP_' + f[0]).value; if (raw === '') delete nc[f[0]]; else { const v = parseFloat(raw); if (isFinite(v) && v >= 0) nc[f[0]] = v; } });
      nc.updated = todayStr(); S.costs = nc; saveSettings(); toast(t('saved')); renderSuggest(main);
    };
    const out = $('#sgOut');
    const run = () => {
      const cement = parseFloat($('#sgCem').value), target = parseFloat($('#sgTgt').value);
      state.cement = $('#sgCem').value; state.target = $('#sgTgt').value;
      if (!(cement > 0) || !(target > 0)) { out.innerHTML = '<div class="msg warn">' + L('اكتب الأسمنت والمقاومة المطلوبة بأرقام.', 'Enter both numbers.') + '</div>'; return; }
      const all = groups.map(g => analyse(g, target, cement)).filter(g => g.cement != null);
      const list = all.filter(g => Math.abs(g.cement - cement) < 0.001); // exact cement content only
      const documented = list.filter(g => !g.single), notesOnly = list.filter(g => g.single && g.n > 0);
      const withData = documented.filter(g => g.n > 0).sort((a, b) => a.tier - b.tier || (a.tier === 4 ? b.mean - a.mean : (b.fkMargin == null ? -1 : (a.fkMargin == null ? 1 : b.fkMargin - a.fkMargin))));
      const noData = documented.filter(g => g.n === 0);
      const others = {}; all.forEach(g => { if (Math.abs(g.cement - cement) >= 0.001) { const o = others[g.cement] = others[g.cement] || { cement: g.cement, cubes: 0, items: 0 }; o.cubes += g.n; o.items += 1; } });
      let h = '', head = '';
      if (!withData.length) {
        h += '<div class="msg warn"><b>' + (notesOnly.length ? L('فيه نتايج ٢٨ يوم بأسمنت ' + fx(cement) + ' لكن من صبّات مش مربوطة بخلطة موثقة، فمش بترتّبها ولا بجمعها مع بعض.', 'There are 28-day results at ' + fx(cement) + ' kg but only from sets not linked to a documented mix, so they are not ranked or pooled.') : documented.length ? L('فيه خلطات بأسمنت ' + fx(cement) + ' بالظبط لكن مفيش عليها كسر ٢٨ يوم، فمش قادر أرتبها.', 'Mixes with exactly ' + fx(cement) + ' kg cement exist but have no 28-day results, so they cannot be ranked.') : L('مفيش خلطة ولا صبّة مسجلة بأسمنت ' + fx(cement) + ' كجم بالظبط. اتقارن بالمطابق بس.', 'No recorded mix or set has exactly ' + fx(cement) + ' kg cement. Only exact matches are compared.')) + '</b><div style="margin-top:6px">'
          + L('الناقص: نتايج كسر ٢٨ يوم لخلطة أسمنتها ' + fx(cement) + ' كجم (والأفضل ٣ مكعبات ٢٨ يوم أو أكتر).', 'Missing: 28-day cube results for a mix with ' + fx(cement) + ' kg cement (3+ cubes at 28 days preferred).') + '</div></div>';
        head = h; h = '';
        const ov = Object.values(others).sort((a, b) => a.cement - b.cement);
        if (ov.length) h += '<div class="card"><h3 style="margin-top:0">' + L('الأسمنت المسجل عندك (للعلم، مش داخل المقارنة)', 'Cement contents you have (for reference, not compared)') + '</h3>' + ov.map(o => '<div class="list-item" style="padding:6px 0"><div class="li-main"><b>' + bdiLtr(fx(o.cement) + ' kg') + '</b><div class="li-sub">' + (o.cubes ? L('مكعبات ٢٨ يوم: ', '28d cubes: ') + bdiLtr(o.cubes) : L('مفيش كسر ٢٨ يوم', 'no 28d results')) + '</div></div></div>').join('') + '</div>';
      }
      else {
        const best = withData[0], T = TIER[best.tier](best);
        h += '<div class="sg-hero ' + (T.c === 'ok' ? '' : T.c) + '"><div class="sg-top"><div><div class="sg-sub">' + L('أعلى نتيجة مسجلة لطلبك: أسمنت ', 'Highest recorded result for your request: cement ') + bdiLtr(fx(cement) + ' kg') + L(' ومقاومة ', ' and ') + bdiLtr(fx(target)) + '</div><h2>' + bdiAr(nameOf(best)) + '</h2>'
          + '<div class="sg-sub">' + L('الأسمنت: ', 'Cement: ') + bdiLtr(fx(best.cement) + ' kg') + (best.src === 'notes' ? ' (' + L('من ملاحظات الصبّات', 'from set notes') + ')' : '') + ' · '
          + L('أسمنت مطابق بالظبط', 'exact cement match') + ' · ' + L('الترتيب بنتايج مسجلة، مش ضمان ثبات', 'ranking by recorded results, not a consistency guarantee') + '</div></div>'
          + '</div><div style="margin:8px 0 0"><span class="badge ' + T.c + '">' + T.t + '</span></div>'
          + metrics(best, target) + recipeHtml(best.mix) + '<details style="margin-top:8px;font-size:12.5px"><summary style="cursor:pointer;color:var(--accent);font-weight:600">' + L('الصبّات اللي اتحسبت', 'Sets used') + ' (' + best.sets.length + ')</summary>' + best.sets.map(s => '<div style="padding:3px 0">' + bdiAr(s.label) + (s.__avg28 != null ? ' · ' + bdiLtr(fx(s.__avg28)) : ' · ' + L('بدون ٢٨ يوم', 'no 28d')) + '</div>').join('') + '</details>'
          + (best.tier === 4 ? '<div class="msg warn" style="margin-top:8px">' + L('مفيش خلطة مثبتة بتحقق الهدف ده. دي أقرب واحدة، وناقصها ' + fx(-best.margin) + ' كجم/سم² في المتوسط. محتاج خلطة بأسمنت أعلى أو w/c أقل، وتتجرب وتتكسر.', 'No proven mix meets this target. This is the closest; it is short by ' + fx(-best.margin) + ' kg/cm² on average. It needs more cement or lower w/c, then trial cubes.') + '</div>' : '')
          + '</div>';
        head = h; h = '';
        h += '<h3 style="margin:6px 4px">' + L('مقارنة سريعة', 'Quick comparison') + '</h3><div class="card sg-cmp" style="padding:6px 8px"><table><thead><tr><th>' + L('الخلطة', 'Mix') + '</th><th>' + L('أسمنت', 'Cement') + '</th><th>' + L('متوسط ٢٨', '28d mean') + '</th><th>' + L('هامش', 'Margin') + '</th><th>' + L('مميزة', 'Char.') + '</th><th>' + L('تكلفة م³', 'Cost/m³') + '</th></tr></thead><tbody>'
          + withData.map((g, i) => '<tr class="' + (i === 0 ? 'best' : '') + '"><td><span class="sg-rk">' + (i + 1) + '</span>' + bdiAr(g.mix ? g.mix.name.replace(/\s*\(تجريبية\)/, '') : L('غير مربوطة ', 'unlinked ') + g.cement) + '</td><td>' + bdiLtr(fx(g.cement)) + '</td><td>' + bdiLtr(fx(g.mean)) + '</td><td style="color:' + (g.margin >= 0 ? 'var(--ok)' : 'var(--bad)') + ';font-weight:700">' + bdiLtr(sgn(g.margin)) + '</td><td>' + bdiLtr(fx(g.fk)) + '</td><td>' + costTxt(g) + '</td></tr>').join('')
          + '</tbody></table></div>';
        if (withData.length > 1) {
          h += '<h3 style="margin:6px 4px">' + L('التفاصيل لكل خيار', 'Details per option') + '</h3>';
          withData.slice(1).forEach((g, i) => {
            const T2 = TIER[g.tier](g);
            h += '<div class="sg-cand"><div class="sg-top"><div><b><span class="sg-rk">' + (i + 2) + '</span>' + bdiAr(nameOf(g)) + '</b><div class="sg-sub">' + L('الأسمنت: ', 'Cement: ') + bdiLtr(fx(g.cement) + ' kg') + (g.src === 'notes' ? ' (' + L('من الملاحظات', 'from notes') + ')' : '') + '</div></div></div><div style="margin:6px 0 0"><span class="badge ' + T2.c + '">' + T2.t + '</span></div>' + metrics(g, target)
              + '<details><summary>' + L('الصبّات اللي اتحسبت', 'Sets used') + ' (' + g.sets.length + ')</summary>' + g.sets.map(s => '<div style="padding:3px 0">' + bdiAr(s.label) + (s.__avg28 != null ? ' · ' + bdiLtr(fx(s.__avg28)) : ' · ' + L('بدون ٢٨ يوم', 'no 28d')) + '</div>').join('') + '</details></div>';
          });
        }
        h += '<div class="card"><h3 style="margin-top:0">' + L('إزاي بنرتّب', 'How it is ranked') + '</h3><div class="note">'
          + L('١) المتوسط والهامش من نتايج ٢٨ يوم المسجلة بس، من غير أي تقدير. ٢) المقاومة المميزة = المتوسط − ١٫٦٤ × الانحراف على المكعبات المسجلة. مكعبات الصبّة الواحدة متقاربة، فدي ملاحظة على اللي اتسجل مش إثبات إن العملية ثابتة بين صبّات مستقلة. ٣) «تحقق في اختبار واحد» معناها ٣ مكعبات ٢٨ يوم على الأقل مع مميزة فوق الهدف، وعدد الصبّات المستقلة مكتوب جنبها. ٤) الأسمنت لازم يطابق المطلوب بالظبط. ٥) الصبّات غير المربوطة بخلطة موثقة ما بتتجمعش ولا بتترتب، بتظهر لوحدها تحت.', '1) Mean and margin use recorded 28-day results only, no estimates. 2) Characteristic = mean − 1.64 × SD over the recorded cubes. Cubes from one cast are close to each other, so this describes what was recorded; it does not prove the process is consistent across independent casts. 3) "Met the target in one observed test" means 3+ cubes at 28 days with characteristic above target; the number of independent casts is shown next to it. 4) Cement must match exactly. 5) Sets not linked to a documented mix are never pooled or ranked; they are listed separately below.') + '</div></div>';
      }
      if (notesOnly.length) h += '<div class="card"><h3 style="margin-top:0">' + L('صبّات غير مربوطة بخلطة موثقة (مش مترتبة ومش مجمّعة)', 'Sets not linked to a documented mix (not ranked, not pooled)') + '</h3><div class="note">' + L('الأسمنت مقروء من ملاحظات كل صبّة. كل صبّة نتيجة لوحدها. اربطها بخلطة عشان تدخل الترتيب.', 'Cement is read from each set\'s notes. Each set is its own single result. Link it to a mix to enter the ranking.') + '</div>'
        + notesOnly.map(g => '<div class="list-item" style="padding:6px 0"><div class="li-main"><b>' + bdiAr(g.sets[0].label) + '</b><div class="li-sub">' + L('مكعبات ٢٨ يوم: ', '28d cubes: ') + bdiLtr(g.n) + ' · ' + L('متوسط ', 'mean ') + bdiLtr(fx(g.mean)) + (g.min != null ? ' · ' + L('أقل مكعب ', 'lowest ') + bdiLtr(fx(g.min)) : '') + ' · ' + L('اختبار واحد', 'one test') + '</div></div></div>').join('') + '</div>';
      if (noData.length) h += '<div class="card"><h3 style="margin-top:0">' + L('خلطات بدون نتايج ٢٨ يوم (غير مقارَنة)', 'Mixes without 28-day results (not compared)') + '</h3>'
        + noData.slice(0, 6).map(g => '<div class="list-item" style="padding:6px 0"><div class="li-main"><b>' + bdiAr(nameOf(g)) + '</b><div class="li-sub">' + L('أسمنت ', 'Cement ') + bdiLtr(fx(g.cement)) + (g.mean7 != null ? ' · ' + L('متوسط ٧ أيام ', '7d mean ') + bdiLtr(fx(g.mean7)) : '') + (g.mix && g.mix.wc ? ' · w/c ' + esc(g.mix.wc) : '') + '</div>' + (g.sets.length ? '<div class="li-sub">' + L('صبّات مربوطة: ', 'linked sets: ') + bdiLtr(g.sets.length) + L(' · هتدخل المقارنة أول ما نتايج ٢٨ يوم تتسجل', ' · will join the comparison once 28-day results are recorded') + '</div>' : '') + costLine(g) + '</div></div>').join('') + '</div>';
      if (noCement.length) h += '<div class="msg info">' + L(noCement.length + ' صبّة ليها نتايج ٢٨ يوم لكن مش مربوطة بخلطة ومفيهاش كمية أسمنت في الملاحظات، فمش داخلة في المقارنة: ', noCement.length + ' sets have 28-day results but no mix and no cement in notes, so they are excluded: ') + noCement.slice(0, 4).map(s => bdiAr(s.label)).join('، ') + L('. اربطها بخلطة عشان تدخل.', '. Link them to a mix to include them.') + '</div>';
      const dz = designMix(allMixes, cement, target); const hasRec = false; // nothing here is proven; keep the design card open
      out.innerHTML = head + designHtml(dz, cement, target, true) + h;
      if (!dz.err) bindDesign(out, dz, cement, target);
    };
    $('#sgGo').onclick = () => { run(); try { out.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} };
    ['#sgCem', '#sgTgt'].forEach(sel => { $(sel).onkeydown = e => { if (e.key === 'Enter') run(); }; });
    if (state.cement && state.target) run();
  }
  EXTRA_VIEWS.suggest = renderSuggest;
  window.__mxSuggestRun = renderSuggest;

  // entry points: button on top of the Mixes tab and a tile in More tools
  const origMixes = renderMixes;
  renderMixes = async function (main) {
    await origMixes(main);
    if (document.getElementById('mxSuggest')) return;
    const first = main.firstElementChild;
    const b = document.createElement('div');
    b.className = 'row-actions'; b.style.margin = '0 0 12px';
    b.innerHTML = '<button class="btn block" id="mxSuggest" style="background:linear-gradient(135deg,#059669,#06b6d4)">' + L('اقتراح خلطة: أسمنت + مقاومة مطلوبة', 'Suggest a mix: cement + required strength') + '</button>';
    main.insertBefore(b, first);
    document.getElementById('mxSuggest').onclick = () => go('suggest');
  };
})();
