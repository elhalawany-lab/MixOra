/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany. v2.12.1: strength prediction screen (read-only, advisory).
   Model: BOxCrete GP (MIT, Meta) calibrated in the browser on the user's own cube results. Nothing is stored or changed.
   Fails closed: results with unknown or unsupported inputs are left out of calibration and counted on screen. */
(function () {
  const L = (a, e) => (S.lang === 'en' ? e : a);
  const PSI = 145.0377, KG = 10.1971621;
  const DEF = { temp: 22, dens: 1.10 };
  let CAL = null, CALKEY = '', CALSIG = '';

  const num = v => (v != null && v !== '' && isFinite(Number(v))) ? Number(v) : null;
  // Why a saved mix cannot be fed to the model (null = usable)
  function mixProblem(mx) {
    if (!mx) return 'nomix';
    if (num(mx.cement_kg) == null || num(mx.water_l) == null || num(mx.sand_kg) == null || num(mx.admixture_ml) == null) return 'missing';
    if (num(mx.gravel1_kg) == null && num(mx.gravel_kg) == null) return 'missing';
    if (num(mx.water_ext_l) > 0) return 'extwater';
    if (num(mx.admixture2_l) > 0) return 'adm2';
    return null;
  }
  const stones = mx => (num(mx.gravel1_kg) != null || num(mx.gravel2_kg) != null) ? (num(mx.gravel1_kg) || 0) + (num(mx.gravel2_kg) || 0) : num(mx.gravel_kg);
  // model input: cement, flyash, slag, water, HRWR(kg/m3), fine, coarse, source, curing temp
  const raw9 = (mx, temp, dens) => [mx.cement_kg, 0, 0, mx.water_l, mx.admixture_ml * dens, mx.sand_kg, stones(mx), 2, temp];

  async function calRows() {
    const [mixes, sets, specs] = await Promise.all([dbAll('mixes'), dbAll('sets'), dbAll('specimens')]);
    const mm = new Map(mixes.map(m => [m.id, m])), sm = new Map(sets.map(s => [s.id, s]));
    const res = [], skip = { nomix: 0, shape: 0, extwater: 0, adm2: 0, missing: 0, excl: 0 };
    specs.forEach(sp => {
      if (sp.strength_mpa == null || !(sp.age_days > 0)) return;
      const st = sm.get(sp.set_id); if (!st) return;
      if (st.excluded || sp.excluded) { skip.excl++; return; } // v2.12.3: marked excluded with a note
      if ((sp.shape || 'cube150') !== 'cube150' || (sp.factor != null && Number(sp.factor) !== 1)) { skip.shape++; return; }
      const mx = mm.get(st.mix_id), pr = mixProblem(mx);
      if (pr) { skip[pr]++; return; }
      // v2.20.0: كل نتيجة بتاخد صبّتها. السجل اللي مش مربوط بصبّة بيتعامل كصبّة لوحده.
      res.push({ mix: mx, mixId: mx.id, age: Number(sp.age_days), y: sp.strength_mpa, set: st, pourKey: pourKeyOf(st), pourNo: st.pour_no || null, linked: !!(st.pour_id || st.pour_no) });
    });
    // v2.20.0: أساس المعايرة بقى الصبّة — متوسط واحد لكل صبّة في كل عمر.
    const rows = pourAgeGroups(res);
    const pours = [...new Set(res.map(r => r.pourKey))];
    return { rows, rowsU: res, skip, mixes, nRes: res.length, nPours: pours.length, nLinked: res.filter(r => r.linked).length };
  }

  function fit(rows, temp, dens) {
    const P = JSON.parse(JSON.stringify(window.MXGP_DATA));
    rows.forEach(r => { const x = raw9(r.mix, temp, dens).concat([r.age]); P.X_train.push(MXGP.transformInput(x, P)); P.Y_train.push(r.y * PSI / P.y_max); });
    P.n_train = P.X_train.length; MXGP.initStrengthModel(P); return P;
  }
  const one = (P, c, age) => { const r = MXGP.predictStrength(c, age, P); return r.mean / PSI; };
  // v2.13: the model already returns the total predictive variance (latent + gated aleatoric, psi^2).
  // The screen used to throw it away; now it is the 95% band on the result card.
  const Z95 = 1.96;
  const oneFull = (P, c, age) => {
    const r = MXGP.predictStrength(c, age, P);
    return { mean: r.mean / PSI, sd: Math.sqrt(Math.max(0, Number(r.variance) || 0)) / PSI };
  };
  // v2.13: light signature of the cube results. The calibration cache is keyed on it, so a new result
  // can never leave an old model (or an old n) on screen.
  async function dataSig() {
    const [specs, sets] = await Promise.all([dbAll('specimens'), dbAll('sets')]);
    let h = 0;
    const mix = s => { for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; };
    specs.forEach(sp => mix(String(sp.strength_mpa == null ? '' : sp.strength_mpa) + '|' + sp.age_days + '|' + sp.set_id + '|' + (sp.excluded ? 1 : 0) + '|' + sp.shape));
    sets.forEach(st => mix(st.id + '|' + (st.mix_id || '') + '|' + (st.excluded ? 1 : 0) + '|' + (st.pour_id || '') + '|' + (st.pour_no || '')));
    return specs.length + '.' + sets.length + '.' + h;
  }
  // v2.13: the range the model was actually calibrated on, per input, in the units the form uses.
  function calRanges(rowsU) {
    const seen = new Set();
    const o = { cement: [Infinity, -Infinity], water: [Infinity, -Infinity], admix: [Infinity, -Infinity], sand: [Infinity, -Infinity], stone: [Infinity, -Infinity], wc: [Infinity, -Infinity], mixes: 0 };
    rowsU.forEach(r => {
      const m = r.mix; if (!m || seen.has(m.id)) return; seen.add(m.id);
      const put = (k, v) => { if (v == null || !isFinite(v)) return; if (v < o[k][0]) o[k][0] = v; if (v > o[k][1]) o[k][1] = v; };
      put('cement', num(m.cement_kg)); put('water', num(m.water_l));
      put('admix', num(m.admixture_ml)); // stored field name is legacy: litres/m3 since v2.3.4, same unit as the form
      put('sand', num(m.sand_kg)); put('stone', stones(m));
      const c = num(m.cement_kg), w = num(m.water_l); if (c > 0 && w != null) put('wc', w / c);
    });
    o.mixes = seen.size;
    return o;
  }
  // v2.13: refuse to predict when the mix sits outside the calibrated range, or when there is too little data.
  const MIN_RES = 10, MIN_MIXES = 3;
  function gateFor(v, rng, cal) {
    const block = [], near = [], out = [];
    if (!cal || !(cal.n > 0) || !rng || !rng.mixes) { block.push(L('مفيش نتايج مكعبات معايرة، فمفيش توقع.', 'No cube results to calibrate on, so no prediction.')); return { block, near, out: [], need: { have: 0, haveMixes: 0 } }; }
    const req = [v.cem, v.wat, v.sand, v.adm, v.s1, v.s2];
    if (req.some(x => x == null || !isFinite(x) || x < 0) || !(v.cem > 0) || !(v.wat > 0)) return { block, near, out: [], empty: true };
    let need = null;
    if (cal.n < MIN_RES || cal.mixesUsed < MIN_MIXES) {
      block.push(L('المعايرة على ' + cal.n + ' نتيجة من ' + cal.mixesUsed + ' خلطة، والحد الأدنى للتوقع ' + MIN_RES + ' نتيجة و' + MIN_MIXES + ' خلطات.',
        'Calibrated on ' + cal.n + ' results from ' + cal.mixesUsed + ' mixes; the minimum for a prediction is ' + MIN_RES + ' results and ' + MIN_MIXES + ' mixes.'));
      need = { have: cal.n, haveMixes: cal.mixesUsed };
    }
    const chk = (label, val, key, unit) => {
      const b = rng[key]; if (!b || !isFinite(b[0]) || !isFinite(b[1]) || val == null || !isFinite(val)) return;
      const lo = b[0], hi = b[1];
      const pad = Math.max((hi - lo) * 0.10, Math.abs(hi) * 0.05);
      if (val < lo - pad || val > hi + pad) out.push({ label: label, val: val, unit: unit || '', lo: lo, hi: hi, far: true });
      else if (val < lo || val > hi) out.push({ label: label, val: val, unit: unit || '', lo: lo, hi: hi, far: false });
    };
    chk(L('أسمنت', 'Cement'), v.cem, 'cement', L('كجم/م³', 'kg/m³'));
    chk(L('ماء', 'Water'), v.wat, 'water', L('لتر/م³', 'L/m³'));
    chk(L('مضاف', 'Admixture'), v.adm, 'admix', L('لتر/م³', 'L/m³'));
    chk(L('رمل', 'Sand'), v.sand, 'sand', L('كجم/م³', 'kg/m³'));
    chk(L('ركام', 'Aggregate'), (v.s1 || 0) + (v.s2 || 0), 'stone', L('كجم/م³', 'kg/m³'));
    if (v.cem > 0) chk(L('نسبة ماء/أسمنت', 'w/c'), v.wat / v.cem, 'wc', '');
    return { block, near, out, need };
  }

  async function buildModel(temp, dens, sig) {
    const key = temp + '|' + dens + '|' + (sig || ''); if (CAL && CALKEY === key) return CAL;
    const { rows, rowsU, skip, mixes, nRes, nPours, nLinked } = await calRows();
    // v2.20.0: الخطأ الملاحظ بيتقاس بشيل صبّة كاملة كل مرة (المعايرة بقت على مستوى الصبّة).
    const pk = [...new Set(rows.map(r => r.pourKey))]; let hold = null;
    if (pk.length >= 3) {
      const MAXF = 20, step = Math.max(1, Math.ceil(pk.length / MAXF)), folds = pk.filter((_, i) => i % step === 0);
      const errs = [];
      folds.forEach(k => {
        const tr = rows.filter(r => r.pourKey !== k), te = rows.filter(r => r.pourKey === k);
        if (!tr.length || !te.length) return;
        const P = fit(tr, temp, dens);
        te.forEach(r => errs.push(one(P, raw9(r.mix, temp, dens), r.age) - r.y));
      });
      if (errs.length) hold = { rmse: Math.sqrt(errs.reduce((s, v) => s + v * v, 0) / errs.length), n: errs.length, pours: folds.length, kind: 'pour' };
    }
    const P = fit(rows, temp, dens);
    CAL = { P, n: (nRes || rows.length), nRows: rows.length, mixesUsed: [...new Set(rows.map(r => r.mix.id))].length, nPours, nLinked, skip, mixes, hold, scat: pourScatter(rowsU, 28), rng: calRanges(rowsU), sig: sig || '' };
    CALKEY = key; CALSIG = sig || '';
    return CAL;
  }
  const f0 = v => Number(v).toFixed(0), f1 = v => Number(v).toFixed(1);
  const why = {
    nomix: L('مش مربوطة بخلطة', 'no mix linked'), shape: L('شكل غير مكعب 150 أو معامل تصحيح', 'not a 150 mm cube or has a correction factor'),
    extwater: L('الخلطة فيها ماء خارجي', 'mix has external water'), adm2: L('الخلطة فيها مضاف تاني', 'mix has a second admixture'), missing: L('بيانات خلطة ناقصة', 'incomplete mix data'),
    excl: L('مستبعد بمذكرة', 'excluded with a note')
  };

  // v3.0.1: a blocked prediction must say what is missing and where to add it, and a failed one must
  // never leave the screen stuck on "calibrating".
  function needCard(need) {
    if (!need) return '';
    const n = Number(need.have) || 0, m = Number(need.haveMixes) || 0;
    return '<div class="card" style="margin-top:10px"><h3>' + L('التوقع محتاج بيانات أكتر', 'The prediction needs more data') + '</h3>'
      + '<div class="note">' + L('عندك حاليًا <b>' + n + '</b> قراءة نتيجة من <b>' + m + '</b> خلطة. التوقع بيفتح عند ' + MIN_RES + ' قراءة على الأقل من ' + MIN_MIXES + ' خلطات مختلفة، عشان الرقم يبقى مبني على بيانات مش على تقدير.',
        'You currently have <b>' + n + '</b> result readings from <b>' + m + '</b> mixes. The prediction opens at ' + MIN_RES + ' readings from at least ' + MIN_MIXES + ' different mixes, so the number rests on data rather than a guess.') + '</div>'
      + '<div class="row-actions"><button class="btn small" id="pdGoSets" type="button">' + L('سجّل نتايج مكعبات', 'Add cube results') + '</button>'
      + '<button class="btn small sec" id="pdGoMixes" type="button">' + L('الخلطات', 'Mixes') + '</button></div></div>';
  }
  // v3.0.2: a mix outside the calibrated band is estimated, not refused. The number is shown with a
  // warning badge, the variables that sit outside the band, and what would sharpen it.
  function outBadge(list) {
    const items = list.map(function (o) {
      const band = (o.lo === o.hi) ? f1(o.lo) : f1(o.lo) + ' لـ ' + f1(o.hi);
      const d = o.val > o.hi ? (o.val - o.hi) : (o.lo - o.val);
      const u = o.unit ? ' ' + o.unit : '';
      return '<li>' + esc(o.label) + ' <b>' + f1(o.val) + u + '</b> — ' + L('المعايرة لحد ' + band + u + ' (فرق ' + f1(d) + ')', 'calibrated up to ' + band + u + ' (off by ' + f1(d) + ')') + '</li>';
    }).join('');
    return '<div class="msg warn" style="margin-top:8px"><b>' + L('خارج مدى المعايرة — تقدير تقريبي', 'Outside the calibrated range — rough estimate') + '</b>'
      + '<ul class="diag" style="margin:6px 0 0;padding-inline-start:18px">' + items + '</ul>'
      + '<div class="note" style="margin-top:6px">' + L('الثقة في الرقم أقل من الحالة اللي جوه المدى، ومداها مكتوب تحت. اللي يحسّن الدقة: نتايج مكعبات أكتر بقيم قريبة من الخلطة اللي بتتوقعها، وخلطات متنوعة في نفس النطاق عشان مدى المعايرة يتوسّع.', 'Confidence is lower than an in-range estimate and its band is shown below. To sharpen it: more cube results close to the mix you are predicting, and more mixes across this range so the calibrated band widens.') + '</div></div>';
  }
  function wireNeedCard() {
    const a = document.getElementById('pdGoSets'), b = document.getElementById('pdGoMixes');
    if (a) a.onclick = () => go('sets');
    if (b) b.onclick = () => go('mixes');
  }
  async function renderPredict(main) {
    const slow = setTimeout(function () {
      const n = main.querySelector('.card .note');
      if (n && /بنظبط|Calibrating/.test(n.textContent)) n.textContent += L(' — على الأجهزة البطيئة ممكن تاخد شوية ثواني.', ' — on a slow phone this can take a few seconds.');
    }, 2500);
    try { await renderPredictInner(main); wireNeedCard(); }
    catch (e) {
      try { console.error('[predict]', e); } catch (_) {}
      main.innerHTML = '<div class="card"><h2>' + L('توقع المقاومة', 'Strength prediction') + '</h2>'
        + '<div class="msg bad"><b>' + L('التوقع وقف بسبب خطأ.', 'The prediction stopped on an error.') + '</b> ' + esc((e && e.message) || String(e)) + '</div>'
        + '<button class="btn block" id="pdRetry" type="button">' + L('إعادة المحاولة', 'Try again') + '</button></div>';
      const r = document.getElementById('pdRetry'); if (r) r.onclick = function () { renderPredict(main); };
    } finally { clearTimeout(slow); }
  }
  async function renderPredictInner(main) {
    main.innerHTML = '<div class="card"><div class="note">' + L('بنظبط التقدير على بياناتك...', 'Calibrating on your data...') + '</div></div>';
    await new Promise(r => setTimeout(r, 30));
    let temp = DEF.temp, dens = DEF.dens;
    let sig = await dataSig();
    let recalNote = (CALSIG && CALSIG !== sig) ? L('اتعادت المعايرة بعد تغيير في نتايج المكعبات.', 'Recalibrated after the cube results changed.') : '';
    let cal = await buildModel(temp, dens, sig);
    const inp = (id, lbl, v) => '<div><label>' + lbl + '</label><input id="' + id + '" type="text" inputmode="decimal" value="' + v + '"></div>';
    const opts = () => '<option value="">' + L('(إدخال يدوي)', '(manual)') + '</option>' + cal.mixes.map(m => '<option value="' + m.id + '">' + esc(m.name) + '</option>').join('');
    const calCard = () => {
      const k = cal.skip, sk = Object.keys(k).filter(x => k[x] > 0).map(x => k[x] + ' ' + why[x]).join(L('، ', ', '));
      let h = '<h3>' + L('التقدير مبني على إيه', 'What the estimate is based on') + '</h3><div class="note">'
        + L('معايرة على ' + cal.n + ' نتيجة مكعب من ' + cal.mixesUsed + ' خلطة و' + cal.nPours + ' صبّة (مكعب 150 فقط، بحرارة معالجة ' + temp + '°م مفترضة لكل النتايج).', 'Calibrated on ' + cal.n + ' cube results from ' + cal.mixesUsed + ' mixes and ' + cal.nPours + ' pours (150 mm cubes only, assumed curing temperature ' + temp + '°C for all results).')
        + '<br>' + L('أساس المعايرة: قيمة واحدة لكل صبّة في كل عمر — مش كل مكعب لوحده، ومش متوسط الخلطة. صبّة فيها ١٢ مكعب مش بتتقّل ١٢ مرة على صبّة فيها ٣ مكعبات.', 'Basis: one value per pour per age - not each cube on its own and not the mix average. A pour with 12 cubes does not weigh 12 times a pour with 3.')
        + (cal.nLinked ? '' : '<br>' + L('مفيش نتايج مربوطة بصبّة لحد دلوقتي، فكل سجل قديم بيتحسب كصبّة لوحده — نفس سلوكه قبل التحديث.', 'No results are linked to a pour yet, so each older record counts as its own pour - the same behaviour as before the update.'))
        + (sk ? '<br>' + L('مستبعد: ', 'Left out: ') + sk + '.' : '') + '</div>';
      // v2.20.0: تشتت الصبّات — بين صبّات نفس الخلطة، محسوب من نتايجك أنت؛ الحد 10% عرض في التطبيق ومش حد من الكود
      const sc = cal.scat;
      const insideTxt = sc && sc.withinSd != null ? L(' · التشتت جوه الصبّة الواحدة ' + f0(sc.withinSd * KG) + ' كجم/سم²', ' · scatter inside one pour ' + f0(sc.withinSd * KG) + ' kg/cm²') : '';
      if (sc) {
        if (sc.worst3 && sc.sd != null) {
          h += '<div class="msg ' + (sc.high ? 'warn' : 'ok') + '"><b>' + L('تشتت الصبّات (٢٨ يوم) جوه نفس الخلطة: ' + f0(sc.sd * KG) + ' كجم/سم² (' + f1(sc.cv) + '%) · ' + sc.pours3 + ' صبّة في ' + sc.mixes + ' خلطة',
              'Between-pour scatter (28-day) within the same mix: ' + f0(sc.sd * KG) + ' kg/cm² (' + f1(sc.cv) + '%) · ' + sc.pours3 + ' pours across ' + sc.mixes + ' mixes') + '</b>'
            + '<br>' + L('أعلى تشتت: ' + (sc.worst3.name || '-') + ' ' + f1(sc.worst3.cv) + '% على ' + sc.worst3.pours + ' صبّة' + insideTxt,
              'Widest: ' + (sc.worst3.name || '-') + ' at ' + f1(sc.worst3.cv) + '% over ' + sc.worst3.pours + ' pours' + insideTxt)
            + (sc.high ? '<br>' + L('التشتت بين الصبّات عالي: ' + f1(sc.worst3.cv) + '% ≥ ' + sc.limitCv + '%. ده بيوسّع مدى الثقة في التوقع، ومصدره اختلاف ظروف الصبّات نفسها (شحنة أسمنت، رطوبة، عربية، معالجة). راجع ظروف كل صبّة قبل ما تعتمد على رقم التوقع. النسبة دي محسوبة من نتايجك، ومش حد من الكود.',
              'Between-pour scatter is high: ' + f1(sc.worst3.cv) + '% >= ' + sc.limitCv + '%. It widens the prediction band, and it comes from the pours themselves (cement lot, moisture, truck, curing). Check each pour before relying on the number. This percentage is computed from your own results; it is not a code limit.') : '')
            + '</div>';
        } else if (sc.worst) {
          h += '<div class="msg info">' + L('تشتت الصبّات لسه مبدئي: أعلى حاجة عندك ' + (sc.worst.name || '-') + ' ' + f1(sc.worst.cv) + '% على ' + sc.worst.pours + ' صبّة' + insideTxt + '. الحكم على التشتت بيتاخد من ٣ صبّات على الأقل لنفس الخلطة، لأن صبّتين مش كفاية لتقدير الانحراف المعياري.',
            'Between-pour scatter is still preliminary: the widest is ' + (sc.worst.name || '-') + ' at ' + f1(sc.worst.cv) + '% over ' + sc.worst.pours + ' pours' + insideTxt + '. The verdict needs at least 3 pours of the same mix, because two pours cannot give a standard deviation.') + '</div>';
        } else {
          h += '<div class="msg info">' + L('تشتت الصبّات بيتحسب لما يبقى عندك صبّتين على الأقل لنفس الخلطة بنتايج ٢٨ يوم. عندك ' + sc.pours + ' صبّة، كل خلطة فيها صبّة واحدة.',
            'Between-pour scatter needs at least two pours of the same mix with 28-day results. You have ' + sc.pours + ' pours, each mix with a single pour.') + '</div>';
        }
      }
      if (cal.hold) h += '<div class="note">' + L('الخطأ ده استكشافي مش متحقق: محسوب بشيل صبّة كاملة كل مرة وتوقعها من الباقي (' + cal.hold.pours + ' صبّة، ' + cal.hold.n + ' نقطة). متوسط الخطأ ' + f0(cal.hold.rmse * KG) + ' كجم/سم² (' + f1(cal.hold.rmse) + ' MPa).', 'This error is exploratory, not validated: measured by holding out one whole pour at a time and predicting it from the rest (' + cal.hold.pours + ' pours, ' + cal.hold.n + ' points). Average error ' + f0(cal.hold.rmse * KG) + ' kg/cm² (' + f1(cal.hold.rmse) + ' MPa).') + '</div>';
      else h += '<div class="note">' + L('عدد الصبّات المعايَر عليها أقل من 3، فمفيش اختبار خطأ بيتعرض.', 'Fewer than 3 calibration pours, so no error test is shown.') + '</div>';
      return h + (recalNote ? '<div class="msg info">' + esc(recalNote) + '</div>' : '');
    };
    main.innerHTML = '<div class="card"><h2>' + L('توقع المقاومة', 'Strength prediction') + '</h2>'
      + '<div class="msg warn"><b>' + L('استرشادي فقط: مش قبول ولا رفض، ومش مضمون.', 'Advisory only: not acceptance or rejection, no guarantee.') + '</b> ' + L('التقدير مبني على بيانات خلطات عامة ومضبوط على نتايج مكعباتك، والقرار دايمًا للمكعبات الفعلية.', 'The estimate is based on general mix data and adjusted to your own cube results. The actual cubes always decide.') + '</div>'
      + '<div class="msg info"><b>' + L('ده التقدير الوحيد اللي بيستخدمه البرنامج في أي توقع للمقاومة.', 'This is the only estimate the app uses for any strength prediction.') + '</b> ' + L('البطاقة اللي تحت للمقارنة والمراجعة بس، ومش داخلة في أي توقع أو تقييم.', 'The card below is for comparison and review only. It is not part of any prediction or assessment.') + '</div>'
      + '<label>' + L('خلطة محفوظة', 'Saved mix') + '</label><select id="pdMix">' + opts() + '</select>'
      + '<div id="pdFlag"></div>'
      + '<div class="grid2">' + inp('pdCem', L('أسمنت (كجم/م³)', 'Cement (kg/m³)'), '') + inp('pdWat', L('ماء الخلط الحر (لتر/م³)', 'Free mixing water (L/m³)'), '') + '</div>'
      + '<div class="grid2">' + inp('pdSand', L('رمل (كجم/م³)', 'Sand (kg/m³)'), '') + inp('pdAdm', L('مضاف (لتر/م³)', 'Admixture (L/m³)'), '') + '</div>'
      + '<div class="grid2">' + inp('pdS1', L('سن 1 (كجم/م³)', 'Stone 1 (kg/m³)'), '') + inp('pdS2', L('سن 2 (كجم/م³)', 'Stone 2 (kg/m³)'), '') + '</div>'
      + '<div class="note">' + L('الحساب بيعتبر سن 1 + سن 2 كركام خشن واحد. الماء الخارجي مش داخل في الحساب. كل الخانات مطلوبة.', 'The calculation treats stone 1 + stone 2 as one coarse aggregate. External water is not included. All fields are required.') + '</div>'
      + '<h3 style="margin-top:12px">' + L('افتراضات (غيّرها لو عارفها)', 'Assumptions (change if you know them)') + '</h3>'
      + '<div class="grid2">' + inp('pdTemp', L('حرارة المعالجة °م', 'Curing temperature °C'), temp) + inp('pdDens', L('كثافة المضاف (جم/مل)', 'Admixture density (g/mL)'), dens) + '</div>'
      + '<div class="note">' + L('الحساب بيستخدم حرارة المعالجة (حرارة حوض أو مكان حفظ المكعبات)، مش حرارة الصب. القيمة الافتراضية ' + DEF.temp + '°م هي الأكثر شيوعًا في البيانات اللي التقدير مبني عليها، ومش حرارة مسجلة عندك. الكثافة ' + DEF.dens + ' قيمة افتراضية لمنتجات البولي كربوكسيلات، مش كثافة منتجك.', 'The calculation uses curing temperature (tank or storage temperature of the cubes), not pour temperature. The default ' + DEF.temp + '°C is the most common in the data the estimate is based on, not a temperature recorded by you. Density ' + DEF.dens + ' is a default for polycarboxylate products, not your product.') + '</div>'
      + '<button class="btn block" id="pdGo" style="margin-top:8px">' + L('توقع', 'Predict') + '</button><div id="pdGate"></div></div>'
      + '<div id="pdOut"></div>'
      + '<div class="card" id="pdCalCard"></div>'
      + '<div class="card" id="pdCubeCard"></div>';
    $('#pdCalCard').innerHTML = calCard();
    await cubeCard();
    let flagged = false;
    const readIn = () => {
      const g = id => { const s = String($('#' + id).value).trim().replace(',', '.'); return s === '' ? NaN : Number(s); };
      return { cem: g('pdCem'), wat: g('pdWat'), sand: g('pdSand'), adm: g('pdAdm'), s1: g('pdS1'), s2: g('pdS2'), t: g('pdTemp'), d: g('pdDens') };
    };
    const showGate = g => {
      if (flagged) return;
      if (g.empty) {
        $('#pdGate').innerHTML = '<div class="msg info" style="margin-top:8px">' + L('املا خانات الخلطة الأول (أو اختار خلطة محفوظة)، والتوقع يشتغل لما كل الخانات تبقى جوه مدى بياناتك.', 'Fill the mix fields first (or pick a saved mix); prediction opens once every field is inside your data range.') + '</div>';
        $('#pdGo').disabled = true;
        return;
      }
      if (g.block.length) {
        $('#pdGate').innerHTML = '<div class="msg warn" style="margin-top:8px"><b>' + L('التوقع مقفول: ', 'Prediction is off: ') + '</b>' + g.block.map(esc).join(' ') + '</div>' + needCard(g.need);
        $('#pdOut').innerHTML = ''; // v2.13: a blocked mix never sits next to an old number
      } else if (g.out && g.out.length) {
        $('#pdGate').innerHTML = outBadge(g.out);
      } else $('#pdGate').innerHTML = '';
      $('#pdGo').disabled = g.block.length > 0;
    };
    const gateNow = () => {
      if (flagged) { $('#pdGo').disabled = true; return null; }
      const g = gateFor(readIn(), cal.rng, cal);
      showGate(g);
      return g;
    };
    const clearFlag = () => { flagged = false; $('#pdFlag').innerHTML = ''; gateNow(); };
    ['pdCem', 'pdWat', 'pdSand', 'pdAdm', 'pdS1', 'pdS2', 'pdTemp', 'pdDens'].forEach(id => { $('#' + id).oninput = () => { if (flagged) clearFlag(); else gateNow(); }; });
    $('#pdMix').onchange = () => {
      const m = cal.mixes.find(x => x.id === $('#pdMix').value); if (!m) { clearFlag(); return; }
      $('#pdCem').value = m.cement_kg != null ? m.cement_kg : ''; $('#pdWat').value = m.water_l != null ? m.water_l : ''; $('#pdSand').value = m.sand_kg != null ? m.sand_kg : '';
      $('#pdAdm').value = m.admixture_ml != null ? m.admixture_ml : ''; $('#pdS1').value = m.gravel1_kg != null ? m.gravel1_kg : (m.gravel_kg != null ? m.gravel_kg : ''); $('#pdS2').value = m.gravel2_kg != null ? m.gravel2_kg : '';
      const pr = mixProblem(m);
      if (pr && pr !== 'nomix') { flagged = true; $('#pdGo').disabled = true; $('#pdGate').innerHTML = ''; $('#pdFlag').innerHTML = '<div class="msg warn">' + L('الخلطة دي مش مدعومة في التوقع: ', 'This mix is not supported: ') + why[pr] + (pr === 'extwater' ? ' (' + m.water_ext_l + ' ' + L('لتر', 'L') + ')' : '') + L('. عدّل أي خانة يدويًا لو عايز تكمل بمسؤوليتك.', '. Edit any field by hand to continue at your own responsibility.') + '</div>'; }
      else clearFlag();
    };
    gateNow();
    $('#pdGo').onclick = async () => {
      const v = readIn();
      const miss = Object.keys(v).filter(k => !isFinite(v[k]) || v[k] < 0 || ((k === 'cem' || k === 'wat' || k === 'd') && v[k] <= 0));
      if (miss.length) { $('#pdOut').innerHTML = '<div class="msg warn">' + L('في خانات ناقصة أو غير مفهومة: مفيش توقع من غير ما كل الخانات تتملى.', 'Some fields are empty or unclear: no prediction until every field is filled.') + '</div>'; return; }
      // v2.13: never predict from a model older than the results on disk
      const s2 = await dataSig();
      if (s2 !== sig) {
        sig = s2; recalNote = L('اتعادت المعايرة بعد تغيير في نتايج المكعبات.', 'Recalibrated after the cube results changed.');
        $('#pdOut').innerHTML = '<div class="card"><div class="note">' + L('النتايج اتغيرت بعد آخر معايرة، بنعيد المعايرة...', 'The results changed since the last calibration, recalibrating...') + '</div></div>';
        await new Promise(r => setTimeout(r, 30));
        cal = await buildModel(temp, dens, sig); $('#pdCalCard').innerHTML = calCard();
      }
      if (v.t !== temp || v.d !== dens) { temp = v.t; dens = v.d; $('#pdOut').innerHTML = '<div class="card"><div class="note">' + L('بنعيد المعايرة...', 'Recalibrating...') + '</div></div>'; await new Promise(r => setTimeout(r, 30)); cal = await buildModel(temp, dens, sig); $('#pdCalCard').innerHTML = calCard(); }
      const g = gateFor(v, cal.rng, cal);
      showGate(g);
      if (g.block.length) { $('#pdOut').innerHTML = ''; return; }
      const c = [v.cem, 0, 0, v.wat, v.adm * dens, v.sand, v.s1 + v.s2, 2, temp];
      const r7 = oneFull(cal.P, c, 7), r28 = oneFull(cal.P, c, 28);
      const outOfRange = !!(g.out && g.out.length);
      const warn = [];
      if (v.wat / v.cem > 0.5) warn.push(L('نسبة ماء/أسمنت ' + f1(v.wat / v.cem) + ' أعلى من النطاق اللي التقدير مبني عليه (٠٫٥)', 'w/c ' + f1(v.wat / v.cem) + ' is above the range the estimate is based on (0.5)'));
      const card = (age, r) => {
        const sdK = r.sd * KG, lo = Math.max(0, r.mean - Z95 * r.sd), hi = r.mean + Z95 * r.sd;
        return '<div class="card">'
          + (outOfRange ? '<div class="msg warn" style="margin:0 0 10px"><b>' + L('خارج مدى المعايرة — تقدير تقريبي', 'Outside the calibrated range — rough estimate') + '</b></div>' : '')
          + '<h3>' + L('بعد ' + age + ' يوم', 'At ' + age + ' days') + '</h3>'
          + '<div class="kpis"><div class="kpi"><div class="big">' + f0(r.mean * KG) + '</div><small>kg/cm²</small></div><div class="kpi"><div class="big">' + f1(r.mean) + '</div><small>MPa</small></div></div>'
          + '<div class="msg info" style="margin-top:8px"><b>' + L(f0(r.mean * KG) + ' ± ' + f0(sdK) + ' كجم/سم² (95%) · من ' + cal.n + ' نتيجة و' + cal.mixesUsed + ' خلطات و' + cal.nPours + ' صبّة', f0(r.mean * KG) + ' ± ' + f0(sdK) + ' kg/cm² (95%) · from ' + cal.n + ' results, ' + cal.mixesUsed + ' mixes and ' + cal.nPours + ' pours') + '</b>'
          + '<br>' + L('مدى الثقة: ' + f0(lo * KG) + ' – ' + f0(hi * KG) + ' كجم/سم² (' + f1(lo) + ' – ' + f1(hi) + ' MPa).', 'Confidence band: ' + f0(lo * KG) + ' to ' + f0(hi * KG) + ' kg/cm² (' + f1(lo) + ' to ' + f1(hi) + ' MPa).')
          + (outOfRange ? '<br><b>' + L('المدى المتوقع (تقدير خشن): ' + f0(lo * KG) + ' – ' + f0(hi * KG) + ' كجم/سم²', 'Expected band (rough estimate): ' + f0(lo * KG) + ' to ' + f0(hi * KG) + ' kg/cm²') + '</b>' : '')
          + '</div></div>';
      };
      $('#pdOut').innerHTML = card(7, r7) + card(28, r28)
        + '<div class="note" style="margin:0 4px 8px">' + L('حرارة المعالجة المستخدمة: ' + temp + '°م (افتراض). الخطأ الملاحظ على بياناتك مكتوب تحت في "التقدير مبني على إيه".', 'Curing temperature used: ' + temp + '°C (assumed). The observed error on your data is shown below under "What the estimate is based on".') + '</div>'
        + (warn.length ? '<div class="msg warn">' + warn.map(esc).join('<br>') + '</div>' : '');
    };
  }
  // ---- Cube (Abrams) model, phase 1: fitted on the user's own cube results ----
  // strength = A * B^(-w/c), w/c from total water (mixing + external) / cement.
  async function abRows() {
    const [mixes, sets, specs] = await Promise.all([dbAll('mixes'), dbAll('sets'), dbAll('specimens')]);
    const mm = new Map(mixes.map(m => [m.id, m])), sm = new Map(sets.map(s => [s.id, s]));
    const rows = [], skip = { nomix: 0, shape: 0, missing: 0, excl: 0 };
    specs.forEach(sp => {
      if (sp.strength_mpa == null || !(sp.age_days > 0)) return;
      const st = sm.get(sp.set_id); if (!st) return;
      if (st.excluded || sp.excluded) { skip.excl++; return; } // v2.12.3: marked excluded with a note
      if ((sp.shape || 'cube150') !== 'cube150' || (sp.factor != null && Number(sp.factor) !== 1)) { skip.shape++; return; }
      const mx = mm.get(st.mix_id); if (!mx) { skip.nomix++; return; }
      const c = num(mx.cement_kg), w = num(mx.water_l);
      if (!(c > 0) || w == null) { skip.missing++; return; }
      const wt = w + (num(mx.water_ext_l) || 0);
      rows.push({ mix: mx.name, type: mx.cement_type || '', age: Number(sp.age_days), y: Number(sp.strength_mpa), wc: wt / c, ext: num(mx.water_ext_l) || 0 });
    });
    return { rows, skip };
  }
  // grid over B, A solved exactly for each B (two-parameter least squares)
  function abFit(rs) {
    let best = null;
    for (let i = 500; i <= 2500; i++) {
      const B = i / 500, xs = rs.map(r => Math.pow(B, -r.wc));
      const den = xs.reduce((s, x) => s + x * x, 0);
      if (!(den > 0)) continue;
      const A = rs.reduce((s, r, j) => s + r.y * xs[j], 0) / den;
      const e = rs.reduce((s, r, j) => s + Math.pow(A * xs[j] - r.y, 2), 0);
      if (!best || e < best.e) best = { e, A, B };
    }
    return best;
  }
  const abRmse = es => Math.sqrt(es.reduce((s, e) => s + e * e, 0) / es.length);
  function abHold(rs) {
    const ids = [...new Set(rs.map(r => r.mix))];
    if (ids.length < 3) return null;
    const es = [];
    ids.forEach(id => {
      const tr = rs.filter(r => r.mix !== id), te = rs.filter(r => r.mix === id);
      if ([...new Set(tr.map(r => r.mix))].length < 2) return;
      const f = abFit(tr); if (!f) return;
      te.forEach(r => es.push(f.A * Math.pow(f.B, -r.wc) - r.y));
    });
    return es.length ? { rmse: abRmse(es), n: es.length, mixes: ids.length } : null;
  }
  function abAge(rows, target) { return rows.filter(r => Math.abs(r.age - target) <= 3); }
  async function cubeCard() {
    const { rows } = await abRows();
    const r28 = abAge(rows, 28);
    const ids = [...new Set(r28.map(r => r.mix))];
    const wcs = [...new Set(r28.map(r => Math.round(r.wc * 1000) / 1000))].sort((a, b) => a - b);
    const spread = wcs.length ? wcs[wcs.length - 1] - wcs[0] : 0;
    const types = [...new Set(r28.map(r => r.type || L('غير محدد', 'not set')))];
    const f = r28.length ? abFit(r28) : null;
    const eff = f && wcs.length > 1 ? f.A * (Math.pow(f.B, -wcs[0]) - Math.pow(f.B, -wcs[wcs.length - 1])) : 0;
    let sd = 0;
    if (r28.length) {
      const vs = ids.map(id => { const ys = r28.filter(r => r.mix === id).map(r => r.y); const m = ys.reduce((a, b) => a + b, 0) / ys.length; return ys.reduce((a, b) => a + (b - m) * (b - m), 0) / Math.max(1, ys.length - 1); });
      sd = Math.sqrt(vs.reduce((a, b) => a + b, 0) / vs.length);
    }
    const hold = abHold(r28);
    // v2.12.3: an identified curve is not enough - the button only opens when the observed error on his own
    // mixes is 8 MPa or better. A curve that is 13 MPa off is worse than no prediction.
    const ident0 = ids.length >= 3 && wcs.length >= 2 && spread >= 0.03 && eff >= 5;
    const ident = ident0 && !!hold && hold.rmse <= 8;
    const span = wcs.length > 1 ? (wcs[0].toFixed(3) + L(' لـ', ' to ') + wcs[wcs.length - 1].toFixed(3)) : '';
    let h = '<h3>' + L('تقدير من نتايج مكعباتك — للمراجعة فقط', 'Estimate from your own cube results — review only') + ' <span class="badge mut">' + L('مش داخل في التقييم', 'not used in the assessment') + '</span></h3>'
      + '<div class="note">' + L('الأرقام هنا للمقارنة والمراجعة بس. التقييم والتوقع اللي فوق مش بيعتمدوا عليها.', 'The numbers here are for comparison and review only. The assessment and the prediction above do not depend on them.') + '</div>'
      + '<div class="note">' + L('الفكرة: كل ما نسبة الماء للأسمنت تقل، المقاومة بعد ٢٨ يوم تزيد. الماء هنا = ماء الخلط + الماء الخارجي. نوع الأسمنت بيتاخد من الخلطة. المضاف وحرارة المعالجة بيتسجلوا بس مش داخلين في الحساب لحد ما يبقى عندنا بيانات كفاية لهم.', 'The idea: the lower the water/cement ratio, the higher the 28-day strength. Water here = mixing water + external water. Cement type comes from the mix. Admixture and curing temperature are recorded but not used in the calculation until there is enough data for them.') + '</div>';
    if (!r28.length) {
      h += '<div class="msg warn">' + L('مفيش نتايج ٢٨ يوم مربوطة بخلطة، فمفيش معايرة.', 'No 28-day results linked to a mix, so nothing to calibrate.') + '</div>';
    } else if (!ident && ident0 && hold) {
      h += '<div class="msg warn"><b>' + L('المنحنى بقى متحدد من بياناتك، بس الخطأ على خلطاتك ' + f0(hold.rmse * KG) + ' كجم/سم² (' + f1(hold.rmse) + ' MPa)، فمفيش توقع لحد ما ينزل تحت 82 كجم/سم² (8 MPa).', 'The curve is now identified by your data, but the error on your mixes is ' + f0(hold.rmse * KG) + ' kg/cm² (' + f1(hold.rmse) + ' MPa), so there is no prediction until it is under 82 kg/cm² (8 MPa).') + '</b><br>'
        + L('المعايرة على ' + r28.length + ' نتيجة ٢٨ يوم من ' + ids.length + ' خلطة، ونسبة الماء/الأسمنت بين ' + span + '، والتأثير عبر المدى ' + f1(eff) + ' MPa.', 'Calibrated on ' + r28.length + ' 28-day results from ' + ids.length + ' mixes (w/c ' + span + '), effect across the range ' + f1(eff) + ' MPa.')
        + '<br>' + L('الخطأ جاي من إن العلاقة مش منحنى واحد على خلطاتك: الخلطات الضعيفة (٢٠٠ و٢٥٠) بتتوقع أعلى من الحقيقي بكتير، و٣٠٠/٣٥٠ بتتوقع أقل. المنحنى بيقعد في النص، فبيغلط في الطرفين.',
          'The error comes from the relation not being one curve across your mixes: the weak mixes (200 and 250) come out far higher than measured, and 300/350 lower. The curve sits in the middle and misses both ends.')
        + '</div>';
    } else if (!ident) {
      h += '<div class="msg warn"><b>' + L('العلاقة مش متحددة من البيانات المربوطة، فمفيش توقع.', 'The relation is not identified by the linked data, so there is no prediction.') + '</b><br>'
        + L('المعايرة على ' + r28.length + ' نتيجة ٢٨ يوم من ' + ids.length + ' خلطة، ونسبة الماء/الأسمنت بين ' + span + '.',
          'Calibrated on ' + r28.length + ' 28-day results from ' + ids.length + ' mixes, with w/c between ' + span + '.')
        + '<br>' + L('أفضل منحنى اتظبط بيغيّر التوقع ' + f1(eff) + ' MPa بس عبر المدى ده، واختلاف النتايج جوه الخلطة الواحدة حوالي ' + f1(sd) + ' MPa. يعني التأثير اللي بنحاول نقيسه أصغر من التذبذب، وأي رقم يطلع من المنحنى ده هو متوسط عام مش توقع.',
          'The best fitted curve changes its prediction by only ' + f1(eff) + ' MPa across that range, while results inside one mix differ by about ' + f1(sd) + ' MPa. The effect we are trying to measure is smaller than the scatter, so any number from this curve is a general average, not a prediction.')
        + '<br>' + L('عشان يبقى فيه توقع، محتاج نتايج مربوطة بخلطات نسب مياهها مختلفة (٣ خلطات على الأقل، وفرق في w/c لا يقل عن 0.03، وتأثير متوقع لا يقل عن 5 MPa).',
          'For a prediction, results must be linked to mixes whose w/c differs (at least 3 mixes, a w/c spread of 0.03 or more, and an expected effect of at least 5 MPa).')
        + '</div>';
    } else {
      h += '<div class="note">' + L('معايرة على ' + r28.length + ' نتيجة ٢٨ يوم من ' + ids.length + ' خلطة (نسبة الماء/الأسمنت من ' + span + '). التأثير عبر المدى ' + f1(eff) + ' MPa.',
        'Calibrated on ' + r28.length + ' 28-day results from ' + ids.length + ' mixes (w/c ' + span + '). Effect across the range ' + f1(eff) + ' MPa.')
        + '<br>' + L('أنواع الأسمنت في المعايرة: ' + types.join('، ') + '. اختلاف النتايج جوه الخلطة الواحدة حوالي ' + f1(sd) + ' MPa.', 'Cement types in the calibration: ' + types.join(', ') + '. Results inside one mix differ by about ' + f1(sd) + ' MPa.')
        + (hold ? '<br>' + L('متوسط الخطأ لما نشيل خلطة كاملة ونتوقعها: ' + f0(hold.rmse * KG) + ' كجم/سم² (' + f1(hold.rmse) + ' MPa) على ' + hold.n + ' نتيجة من ' + hold.mixes + ' خلطة.', 'Average error when a whole mix is left out and predicted: ' + f0(hold.rmse * KG) + ' kg/cm² (' + f1(hold.rmse) + ' MPa) on ' + hold.n + ' results from ' + hold.mixes + ' mixes.') : '')
        + '</div>';
    }
    if (r28.length) {
      h += '<div class="grid2"><div><label>' + L('أسمنت (كجم/م³)', 'Cement (kg/m³)') + '</label><input id="abCem" type="text" inputmode="decimal"></div>'
        + '<div><label>' + L('ماء كلي (لتر/م³)', 'Total water (L/m³)') + '</label><input id="abWat" type="text" inputmode="decimal"></div></div>'
        + '<button class="btn block sec" id="abGo"' + (ident ? '' : ' disabled') + '>' + L('احسب من نتايج مكعباتي', 'Calculate from my cube results') + '</button>'
        + '<div id="abOut"></div>';
    }
    const el = $('#pdCubeCard'); if (!el) return;
    el.innerHTML = h;
    const go = $('#abGo');
    if (go && ident) go.onclick = () => {
      const g = id => { const s = String($('#' + id).value).trim().replace(',', '.'); return s === '' ? NaN : Number(s); };
      const c = g('abCem'), w = g('abWat');
      if (!(c > 0) || !(w > 0)) { $('#abOut').innerHTML = '<div class="msg warn">' + L('اكتب الأسمنت والماء الكلي.', 'Enter cement and total water.') + '</div>'; return; }
      const wc = w / c, p = f.A * Math.pow(f.B, -wc);
      $('#abOut').innerHTML = '<div class="card"><h3>' + L('مقاومة المكعب بعد ٢٨ يوم', 'Cube strength at 28 days') + '</h3><div class="kpis"><div class="kpi"><div class="big">' + f0(p * KG) + '</div><small>kg/cm²</small></div><div class="kpi"><div class="big">' + f1(p) + '</div><small>MPa</small></div></div>'
        + '<div class="note">' + L('نسبة الماء/الأسمنت المستخدمة: ' + wc.toFixed(3) + '. المنحنى معايَر على ' + ids.length + ' خلطة بس، والخطأ الملاحظ فوق.', 'w/c used: ' + wc.toFixed(3) + '. The curve is fitted on ' + ids.length + ' mixes only; the observed error is above.') + '</div></div>';
    };
  }

  EXTRA_VIEWS.predict = renderPredict;
  const origMixes = renderMixes;
  renderMixes = async function (main) {
    await origMixes(main);
    if (document.getElementById('mxPredict')) return;
    const b = document.createElement('div'); b.className = 'row-actions'; b.style.margin = '0 0 12px';
    b.innerHTML = '<button class="btn block sec" id="mxPredict">' + L('توقع المقاومة (٧ و٢٨ يوم)', 'Strength prediction (7 and 28 days)') + '</button>';
    main.insertBefore(b, main.firstElementChild);
    document.getElementById('mxPredict').onclick = () => { CAL = null; go('predict'); };
  };
})();
