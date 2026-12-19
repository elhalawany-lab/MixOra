/* MixOra CMD v2.12: Egyptian mix names "strength kg/cm2 / cement kg/m3" (e.g. 300/400).
   One-time, name-only rename of the existing saved mixes. Ids, links to sets/specimens and all other fields stay as they are.
   The old name is kept in the additive field old_name. Flag lives in its own localStorage key, not in the settings. */
(function () {
  const BY_ID = { 'imp-mix-c15-250': '150/250', 'imp-mix-c18-250': '180/250 XL', 'imp-mix-c20-300': '200/300', 'imp-mix-c25-325': '250/325', 'imp-mix-c25-350': '250/350', 'imp-mix-c30-400': '300/400 XL', 'imp-mix-c35-450': '350/450' };
  const BY_NAME = { 'C18': '180/250', 'C18- 250': '180/250', 'C20': '200/270', "C30'": '300/350', 'C35': '350/425', 'C30': '300/400' };
  const KEY = 'mixora-mixnames-v1';
  async function renameMixes() {
    if (localStorage.getItem(KEY)) return;
    const all = await dbAllRaw('mixes');
    for (const m of all) {
      const nn = BY_ID[m.id] || (!m.imported && BY_NAME[m.name]);
      if (!nn || m.name === nn) continue;
      await dbPutRaw('mixes', Object.assign({}, m, { old_name: m.name, name: nn, updated_at: nowIso() }));
    }
    localStorage.setItem(KEY, '1');
  }
  const orig = migrateAdmixToLiters;
  migrateAdmixToLiters = async function () { await orig(); try { await renameMixes(); } catch (e) { console.warn('mix rename', e); } };
})();

/* v2.12.2: the 35838 batching printout saved as its own mix.
   Additive and one-time: a fixed id, inserted only when it is not already there. It never overwrites
   the stored 350/425 mix, it is not linked to any cube results, and it takes no part in calibration. */
(function () {
  const KEY = 'mixora-print-35838-v1', ID = 'print-mix-35838';
  const REC = {
    id: ID, name: '350/425 (مطبوعة 35838)', grade: 35, cement_type: null,
    cement_kg: 425, water_l: 200, water_ext_l: 0, sand_kg: 680,
    gravel1_kg: 600, gravel2_kg: 500, gravel_kg: 1100, admixture_ml: 8.5, wc: 0.47,
    notes: 'من مطبوعة الخلط 35838 (الثلاثية - مشروع بروكسي): كلاس 350/425، كمية 9 م³، AGG1 600 + AGG2 500، رمل 680، ماء 200، ADD1 8.5، أسمنت CIM2 425. نوع الأسمنت مش مكتوب على المطبوعة. مش مربوطة بأي نتايج ولا داخلة في أي معايرة.'
  };
  async function addPrintout() {
    if (localStorage.getItem(KEY)) return;
    const all = await dbAllRaw('mixes');
    if (all.some(m => m.id === ID)) { localStorage.setItem(KEY, '1'); return; }
    await dbPut('mixes', Object.assign({ created_at: nowIso(), updated_at: nowIso() }, REC));
    localStorage.setItem(KEY, '1');
  }
  // v2.12.2: the same printout saved as a pour order. Fields the printout does not carry stay empty.
  const PKEY = 'mixora-pour-35838-v1', PID = 'pour-35838';
  async function addPour() {
    if (localStorage.getItem(PKEY)) return;
    const all = await dbAllRaw('pours');
    if (all.some(p => p.id === PID)) { localStorage.setItem(PKEY, '1'); return; }
    await dbPut('pours', {
      id: PID, created_at: nowIso(), updated_at: nowIso(),
      pour_no: '35838', date: '2026-12-05', mix_id: ID, mix_name: REC.name,
      vol: 45, waste_pct: 0, truck_m3: null, element: 'أعمدة',
      technician: null, time: null, shift: null, shift_overridden: false,
      plant_id: null, plant_name: null, company: 'الثلاثية', site: 'بروكسي',
      notes: 'أمر صبة 45 م³ - أعمدة (من العميل). العميل الثلاثية، المشروع بروكسي. من مطبوعة الخلط 35838 (كلاس 350/425): التذكرة 9 م³، وده كمية التذكرة مش إجمالي الأمر. الإجماليات المطبوعة للتذكرة: AGG1 5400، AGG2 4500، رمل 6120، ماء 1800، ADD1 76.5، أسمنت 3825، المجموع 21721.5. الناقص من المطبوعة: تاريخ الصبة، الوقت، الموقع، الفني، المحطة، سعة العربية، عدد التذاكر.',
      per_m3: { cement: 425, water: 200, sand: 680, admix: 8.5, gravel1: 600, gravel2: 500 }
    });
    localStorage.setItem(PKEY, '1');
  }
  // v2.12.2: the 6 cubes cast for this pour order, ages 7 and 28. No results yet, so they stay out of calibration.
  const SKEY = 'mixora-set-35838-v1', SID = 'set-print-35838';
  async function addSet() {
    if (localStorage.getItem(SKEY)) return;
    const all = await dbAllRaw('sets');
    if (all.some(x => x.id === SID)) { localStorage.setItem(SKEY, '1'); return; }
    await dbPut('sets', {
      id: SID, label: 'الثلاثية - بروكسي (مطبوعة 35838)', mix_id: ID, date: '2026-12-05',
      cast_count: 6, ages: '7,28', spec_shape: 'cube150', spec_factor: 1,
      project: 'بروكسي', pour_time: null, slump_mm: null, temp_c: null, diagnosis_text: '',
      unconfirmed: false, unconfirmed_fields: [],
      notes: '٦ مكعبات لأمر صبة 35838 (أعمدة، الثلاثية - بروكسي)، صب ٥/١٢/٢٠٢٦: ٣ مكعبات ٧ يوم (١٢/١٢) و٣ مكعبات ٢٨ يوم (٢/١/٢٠٢٧). مفيش نتايج لسه، فمش داخلة في أي معايرة.',
      created_at: nowIso(), updated_at: nowIso()
    });
    for (const pl of specimenPlanAges(6, '7,28')) await dbPut('specimens', mkSpec(SID, pl.age_days, pl.n, { shape: 'cube150', factor: 1 }));
    localStorage.setItem(SKEY, '1');
  }
  const orig = seedPlantMixes;
  seedPlantMixes = async function () { await orig(); try { await addPrintout(); await addPour(); await addSet(); } catch (e) { console.warn('printout mix', e); } };
})();

/* v2.12.3: link the approved cube sets to their factory mixes (user decision 6/12/2026).
   300/350 samples -> factory 300/350. The two 26/10 cement trials and كونكورد 19/10 -> factory 300/400.
   الهادي 25/10 -> factory 350/425 (strength 350 written; cement 425 from the reading note, not confirmed).
   350/400 samples and age-0 sets are left alone. One-time and reversible: the previous mix_id of every
   set it touches goes into localStorage "mixora-linklog-v1" before the change. A set is skipped when its
   target mix is not on the device. */
(function () {
  const KEY = 'mixora-links-v1', LOG = 'mixora-linklog-v1';
  const LINKS = [
    { id: 'imp-set-130a0b74', mix: '300/350', note: 'ربط بخلطة 300/350 (المصنع) بموافقة المستخدم — ٦/١٢/٢٠٢٦.' },
    { id: 'imp-set-7dc8427f', mix: '300/350', note: 'ربط بخلطة 300/350 (المصنع) بموافقة المستخدم — ٦/١٢/٢٠٢٦.' },
    { id: 'imp-set-f93537b9', mix: '300/350', note: 'ربط بخلطة 300/350 (المصنع) بموافقة المستخدم — ٦/١٢/٢٠٢٦.' },
    { id: 'imp-set-d724ed08', mix: '300/350', note: 'ربط بخلطة 300/350 (المصنع) بموافقة المستخدم — ٦/١٢/٢٠٢٦.' },
    { id: 'imp-set-08215ad9a', mix: '300/400', note: 'ربط بخلطة 300/400 بقرار المستخدم (٦/١٢/٢٠٢٦): الجهد المكتوب في الورقة ٢٥٠، والتصميم المكتوب تصميم 300/400.' },
    { id: 'imp-set-08215ad9b', mix: '300/400', note: 'ربط بخلطة 300/400 بقرار المستخدم (٦/١٢/٢٠٢٦): الجهد المكتوب في الورقة ٢٥٠، والتصميم المكتوب تصميم 300/400.' },
    { id: 'imp-set-d29792a8', mix: '300/400', note: 'المستخدم صحّح المقاومة لـ٣٠٠ (٦/١٢/٢٠٢٦) — الأصل المقروء من الورقة ٢٥٠ — ومربوطة بخلطة 300/400.' },
    { id: 'imp-set-12204132', mix: '350/425', note: 'ربط بخلطة 350/425 (٦/١٢/٢٠٢٦): الجهد المكتوب ٣٥٠، والأسمنت ٤٢٥ من ملاحظة القراءة ومش متأكد منه.' },
    { id: 'imp-set-3b318e85', mix: '250/325', note: 'ربط بخلطة 250/325 (مقاومة ٢٥٠، أسمنت ٣٢٥) بموافقة المستخدم — ٦/١٢/٢٠٢٦.' }
  ];
  const OLD = { '300/350': ["C30'"], '300/400': ['C30'], '350/425': ['C35'] };
  async function linkSets() {
    if (localStorage.getItem(KEY)) return;
    const [mixes, sets] = await Promise.all([dbAllRaw('mixes'), dbAllRaw('sets')]);
    const byId = new Map(sets.map(s => [s.id, s]));
    const log = [], missing = [];
    for (const L of LINKS) {
      const s = byId.get(L.id);
      if (!s) continue;
      const olds = OLD[L.mix] || [];
      const tgt = mixes.find(m => m.name === L.mix) || mixes.find(m => olds.indexOf(m.old_name) >= 0);
      if (!tgt) { missing.push(L.mix); continue; }
      if (s.mix_id === tgt.id) continue;
      log.push({ set: s.id, label: s.label, from: s.mix_id || null, to: tgt.id, mix: tgt.name });
      await dbPutRaw('sets', Object.assign({}, s, {
        mix_id: tgt.id,
        notes: (s.notes ? s.notes + ' | ' : '') + L.note,
        updated_at: nowIso()
      }));
    }
    if (missing.length) { console.warn('link sets: mix not found', missing); return; }
    try {
      const prev = JSON.parse(localStorage.getItem(LOG) || '[]');
      localStorage.setItem(LOG, JSON.stringify(prev.concat(log)));
    } catch (e) {}
    localStorage.setItem(KEY, '1');
  }
  const orig = seedPlantMixes;
  seedPlantMixes = async function () { await orig(); try { await linkSets(); } catch (e) { console.warn('link sets', e); } };
})();

/* v2.12.3: the age of "نوتة مقاومة 250" (imp-set-3b318e85). The user said 28 days on 6/12/2026,
   which is his approval for that field only. The mix stays as it is (still unknown). One-time and
   reversible: the previous age of every cube it touches goes into localStorage "mixora-agelog-v1". */
(function () {
  const KEY = 'mixora-age-250-v1', LOG = 'mixora-agelog-v1', SID = 'imp-set-3b318e85', AGE = 28;
  async function setAge() {
    if (localStorage.getItem(KEY)) return;
    const specs = await dbAllRaw('specimens');
    const mine = specs.filter(s => s.set_id === SID);
    if (!mine.length) return;
    const log = [];
    for (const sp of mine) {
      if (Number(sp.age_days) === AGE) continue;
      log.push({ specimen: sp.id, set: SID, from: sp.age_days == null ? null : sp.age_days, to: AGE });
      await dbPutRaw('specimens', Object.assign({}, sp, { age_days: AGE, updated_at: nowIso() }));
    }
    const sets = await dbAllRaw('sets');
    const st = sets.find(x => x.id === SID);
    if (st && (st.unconfirmed_fields || []).indexOf('العمر') >= 0) {
      const uf = st.unconfirmed_fields.filter(f => f !== 'العمر');
      log.push({ set: SID, field: 'العمر', from: st.unconfirmed_fields, to: uf });
      await dbPutRaw('sets', Object.assign({}, st, { unconfirmed_fields: uf, unconfirmed: uf.length ? st.unconfirmed : false, updated_at: nowIso() }));
    }
    try {
      const prev = JSON.parse(localStorage.getItem(LOG) || '[]');
      localStorage.setItem(LOG, JSON.stringify(prev.concat(log)));
    } catch (e) {}
    localStorage.setItem(KEY, '1');
  }
  const orig = seedPlantMixes;
  seedPlantMixes = async function () { await orig(); try { await setAge(); } catch (e) { console.warn('age 250', e); } };
})();

/* v2.12.3: the 250/325 mix target goes from 25 MPa to 24.5 MPa, so the "مقاومة ٢٥٠" set reads
   250 kg/cm² (24.5 x 10.197 = 250) and 99% like the paper. User decision 6/12/2026, that field only.
   One-time and reversible: the previous grade goes into localStorage "mixora-gradelog-v1". */
(function () {
  const KEY = 'mixora-grade-250-325-v1', LOG = 'mixora-gradelog-v1', MID = 'imp-mix-c25-325', G = 24.5;
  async function setGrade() {
    if (localStorage.getItem(KEY)) return;
    const mixes = await dbAllRaw('mixes');
    const m = mixes.find(x => x.id === MID);
    if (!m) return;
    if (Number(m.grade) !== G) {
      try {
        const prev = JSON.parse(localStorage.getItem(LOG) || '[]');
        prev.push({ mix: MID, name: m.name, from: m.grade == null ? null : m.grade, to: G });
        localStorage.setItem(LOG, JSON.stringify(prev));
      } catch (e) {}
      await dbPutRaw('mixes', Object.assign({}, m, { grade: G, updated_at: nowIso() }));
    }
    localStorage.setItem(KEY, '1');
  }
  const orig = seedPlantMixes;
  seedPlantMixes = async function () { await orig(); try { await setGrade(); } catch (e) { console.warn('grade 250/325', e); } };
})();

/* v2.12.3: three 28-day set averages the user reported (6/12/2026): 200/270 -> 205 kg/cm²,
   180/250 (factory) -> 188, 200/300 -> 223. He gave averages only, with no individual cube
   readings, so each is stored as ONE specimen line with n = 3 and the average as its value.
   Nothing is invented and nothing else is touched. */
(function () {
  const KEY = 'mixora-avgsets-v1', LOG = 'mixora-avglog-v1';
  const DEFS = [
    { sid: 'set-avg-200-270', mix: '200/270', kg: 205, label: 'متوسط ٢٨ يوم — 200/270 (٣ مكعبات)' },
    { sid: 'set-avg-180-250', mix: '180/250', kg: 188, label: 'متوسط ٢٨ يوم — 180/250 المصنع (٣ مكعبات)' },
    { sid: 'set-avg-200-300', mix: '200/300', kg: 223, label: 'متوسط ٢٨ يوم — 200/300 (٣ مكعبات)' }
  ];
  const NOTE = 'المستخدم بعت المتوسط بس: ٣ مكعبات، عمر ٢٨ يوم — ٦/١٢/٢٠٢٦. مفيش قراءات مكعبات منفصلة، فمسجل سطر واحد بالقيمة المتوسطة وعدد ٣ مكعبات.';
  async function addAvgSets() {
    if (localStorage.getItem(KEY)) return;
    const [mixes, sets] = await Promise.all([dbAllRaw('mixes'), dbAllRaw('sets')]);
    const have = new Set(sets.map(s => s.id));
    const log = [], missing = [];
    for (const d of DEFS) {
      if (have.has(d.sid)) continue;
      const m = mixes.find(x => x.name === d.mix && !x.imported) || mixes.find(x => x.name === d.mix);
      if (!m) { missing.push(d.mix); continue; }
      const mpa = Math.round(d.kg / KGCM2_PER_MPA * 1000) / 1000;
      await dbPut('sets', {
        id: d.sid, label: d.label, date: '', mix_id: m.id, project: '', notes: NOTE,
        diagnosis_text: '', slump_mm: null, temp_c: null, pour_time: null,
        cast_count: 3, ages: '28', spec_shape: 'cube150', spec_factor: 1,
        imported: false, unconfirmed: true, unconfirmed_fields: ['التاريخ'],
        created_at: nowIso(), updated_at: nowIso()
      });
      const sp = mkSpec(d.sid, 28, 3, { shape: 'cube150', factor: 1 });
      sp.strength_mpa = mpa;
      await dbPut('specimens', sp);
      log.push({ set: d.sid, mix: m.name, mix_id: m.id, kg: d.kg, mpa: mpa });
    }
    if (missing.length) {
      /* v2.17.6: الخلطات المرجعية دي مش موجودة عند كل مستخدم، ومكانش ليها داعي تحذير في الكونسول كل فتحة.
         بنسجّل اللي اتعمل وبنقفل الخطوة من غير ضجة. */
      localStorage.setItem(LOG, JSON.stringify(log));
      localStorage.setItem(KEY, '1');
      return;
    }
    localStorage.setItem(LOG, JSON.stringify(log));
    localStorage.setItem(KEY, '1');
  }
  const orig = seedPlantMixes;
  seedPlantMixes = async function () { await orig(); try { await addAvgSets(); } catch (e) { console.warn('avg sets', e); } };
})();

/* v2.12.3: the 350/425 "سقف البدروم E,F" 7-day result is excluded from every calculation.
   The client confirmed (6 Dec 2026) that this set is 28 days only and the 7-day entry was written wrong.
   Nothing is deleted: the set and its cubes keep their values and get excluded=true plus a visible note,
   and both models skip them (they show up as "مستبعد بمذكرة"). One-time, logged, reversible. */
(function () {
  const KEY = 'mixora-excl-7d-v1', LOG = 'mixora-excllog-v1', SID = 'imp-set-12204132';
  const REASON = '⛔ مستبعد من الحساب: العمر مكتوب غلط — العميل أكد إن النتيجة الصح ٢٨ يوم والقراءة المكتوبة ٧ أيام غلط (٦/١٢/٢٠٢٦). البيانات متسجلة زي ما هي للمراجعة.';
  async function excludeSet() {
    if (localStorage.getItem(KEY)) return;
    const sets = await dbAllRaw('sets'), sps = await dbAllRaw('specimens');
    const st = sets.find(s => s.id === SID);
    if (!st) { localStorage.setItem(KEY, '1'); return; }
    const notes = String(st.notes || '');
    await dbPut('sets', Object.assign({}, st, {
      excluded: true, exclude_reason: REASON, updated_at: nowIso(),
      notes: notes.indexOf('مستبعد من الحساب') >= 0 ? notes : (notes ? notes + ' | ' + REASON : REASON)
    }));
    const log = [];
    for (const sp of sps.filter(x => x.set_id === SID)) {
      await dbPut('specimens', Object.assign({}, sp, { excluded: true, updated_at: nowIso() }));
      log.push({ specimen: sp.id, age: sp.age_days, mpa: sp.strength_mpa });
    }
    localStorage.setItem(LOG, JSON.stringify({ set: SID, reason: REASON, specimens: log }));
    localStorage.setItem(KEY, '1');
  }
  const orig = seedPlantMixes;
  seedPlantMixes = async function () { await orig(); try { await excludeSet(); } catch (e) { console.warn('exclude 7d set', e); } };
})();

/* v2.12.3: the two low cubes of "نوتة سقف البدروم E,F" (20.3 and 27.4 MPa) are excluded from the calculation
   on the client's instruction (6 Dec 2026). Values and history stay; they are marked excluded with a note,
   the set's note records it, and every calculation (evaluation, averages, both models) skips them. */
(function () {
  const KEY = 'mixora-excl-cubes-v1', LOG = 'mixora-exclcubeslog-v1', SID = 'imp-set-6023ba79';
  const IDS = ['imp-sp-6023ba79-2', 'imp-sp-6023ba79-8'];
  const REASON = '⛔ مستبعد من الحساب بتعليمات العميل (٦/١٢/٢٠٢٦) — القراءة واطية بشكل شاذ. القيمة متسجلة زي ما هي للمراجعة.';
  const SETNOTE = '⛔ المكعبين ٢ و٨ (20.3 و27.4 MPa) مستبعدين من الحساب بتعليمات العميل ٦/١٢/٢٠٢٦. المتوسط بعد الاستبعاد 35.1 MPa (357 كجم/سم²) من ٧ مكعبات.';
  async function excludeCubes() {
    if (localStorage.getItem(KEY)) return;
    const sets = await dbAllRaw('sets'), sps = await dbAllRaw('specimens');
    const log = [];
    for (const id of IDS) {
      const sp = sps.find(x => x.id === id);
      if (!sp) continue;
      await dbPut('specimens', Object.assign({}, sp, {
        excluded: true, exclude_reason: REASON, updated_at: nowIso(),
        note: String(sp.note || '').indexOf('مستبعد') >= 0 ? sp.note : ((sp.note ? sp.note + ' | ' : '') + REASON)
      }));
      log.push({ specimen: id, n: sp.n, mpa: sp.strength_mpa });
    }
    const st = sets.find(s => s.id === SID);
    if (st) {
      const notes = String(st.notes || '');
      await dbPut('sets', Object.assign({}, st, {
        updated_at: nowIso(),
        notes: notes.indexOf('مستبعدين من الحساب') >= 0 ? notes : (notes ? notes + ' | ' + SETNOTE : SETNOTE)
      }));
    }
    localStorage.setItem(LOG, JSON.stringify({ set: SID, cubes: log, note: SETNOTE }));
    localStorage.setItem(KEY, '1');
  }
  const orig = seedPlantMixes;
  seedPlantMixes = async function () { await orig(); try { await excludeCubes(); } catch (e) { console.warn('exclude low cubes', e); } };
})();

/* v2.12.5: the 195 L figure on 250/325 and 200/300 is a provisional estimate taken from his other batches
   (his batched mixes sit at 190-200 L). It is NOT a batching-ticket figure and NOT the Excel design value
   (168 L/m3 for 250/325, 181 L/m3 for 200/300). Nothing is written automatically any more: the three figures
   are shown side by side, and any relabel or repair shows the exact before/after and waits for a go-ahead.
   Existing water values, notes and logs stay exactly as they are. */
(function () {
  const LOG = 'mixora-water-review-log-v1', APPLIED = 'mixora-water-review-applied-v1';
  const EST = 195;
  const ITEMS = [
    { id: 'imp-mix-c25-325', mix: '250/325', design: 168 },
    { id: 'imp-mix-c20-300', mix: '200/300', design: 181 }
  ];
  const correction = (it) => 'تصحيح ٧/١٢/٢٠٢٦: الرقم 195 لتر/م³ تقدير مؤقت من دفعاتك التانية (190–200 لتر) — مش رقم تذكرة خلط ومش قيمة تصميم الإكسل (' + it.design + ' لتر). الجملة اللي فوق وصفت 195 بأنه رقم الخلط الفعلي، والصح إنه تقدير مؤقت لحد ما توصل تذكرة الخلط، وساعتها رقم التذكرة هو اللي يتحط.';
  function appliedMap() { try { return JSON.parse(localStorage.getItem(APPLIED) || '{}') || {}; } catch (e) { return {}; } }
  function markApplied(id) { const a = appliedMap(); a[id] = nowIso(); localStorage.setItem(APPLIED, JSON.stringify(a)); }
  function pushLog(entry) { let arr = []; try { arr = JSON.parse(localStorage.getItem(LOG) || '[]') || []; } catch (e) { arr = []; } arr.push(entry); localStorage.setItem(LOG, JSON.stringify(arr)); }
  function findMix(all, it) {
    let m = all.find(x => x.id === it.id);
    if (m) return m;
    const want = it.mix;
    m = all.find(x => String(x.name || '') === want);
    if (m) return m;
    return all.find(x => String(x.name || '').indexOf(want) === 0);
  }
  function noteOf(m) { return String((m && m.notes) || ''); }
  function afterNote(it, m) {
    const cur = noteOf(m);
    if (cur.indexOf('تصحيح ٧/١٢/٢٠٢٦') >= 0) return cur;
    return cur ? cur + ' | ' + correction(it) : correction(it);
  }
  async function cardHtml() {
    const all = await dbAllRaw('mixes');
    const done = appliedMap();
    let h = '<div class="card"><h2>مراجعة مية الخلطة (تقدير مؤقت)</h2>'
      + '<div class="note">الرقم 195 لتر/م³ على 250/325 و200/300 تقدير مؤقت من دفعاتك التانية، مش رقم تذكرة ومش تصميم الإكسل. المية نفسها مش هتتغير لوحدها: اللي هيحصل بس إننا نضيف سطر تصحيح على ملاحظة الخلطة يوضّح الفرق بين التلات أرقام. راجع قبل/بعد وبعدها قرر.</div>';
    for (const it of ITEMS) {
      const m = findMix(all, it);
      if (!m) {
        h += '<div class="list-item" style="display:block"><div class="li-main"><div class="li-title">' + esc(it.mix) + '</div>'
          + '<div class="li-sub">مش موجودة في بياناتك على الجهاز ده · تصميم الإكسل: <bdi dir="ltr">' + it.design + '</bdi> · التقدير المؤقت: <bdi dir="ltr">' + EST + '</bdi> · تذكرة الخلط: مفيش</div></div>'
          + '<div class="note">مفيش أي حاجة هتتغير للخلطة دي لأنها مش موجودة. لو رجعت لبياناتك، الكارت هيظهرها هنا بنفس قبل/بعد.</div></div>';
        continue;
      }
      const cur = noteOf(m);
      const after = afterNote(it, m);
      const isDone = !!done[it.id] || cur.indexOf('تصحيح ٧/١٢/٢٠٢٦') >= 0;
      h += '<div class="list-item" style="display:block"><div class="li-main"><div class="li-title">' + esc(it.mix) + '</div>'
        + '<div class="li-sub">المسجّل دلوقتي: <bdi dir="ltr">' + esc(m.water_l != null ? m.water_l : '-') + '</bdi> لتر/م³ (تقدير مؤقت) · تصميم الإكسل: <bdi dir="ltr">' + it.design + '</bdi> · تذكرة الخلط: مفيش</div></div>'
      if (isDone) {
        h += '<div class="note"><b>اتطبق التصحيح على الخلطة دي.</b> المية نفسها ما اتلمستش، والملاحظة فيها سطر التصحيح.</div>';
      } else {
        h += '<div class="note" style="margin-top:8px"><b>قبل:</b><br>' + esc(cur || '—') + '</div>'
          + '<div class="note" style="margin-top:6px"><b>بعد:</b><br>' + esc(after) + '</div>'
          + '<div class="row-actions"><button class="btn sec small" data-wr-apply="' + esc(it.id) + '">طبّق التصحيح على الخلطة دي</button></div>';
      }
      h += '</div>';
    }
    h += '<div class="note">سجل التعديلات محفوظ في المتصفح (old → new)، وقيمة المية نفسها ما اتلمستش.</div></div>';
    return h;
  }
  async function applyOne(id) {
    const it = ITEMS.find(x => x.id === id); if (!it) return;
    const all = await dbAllRaw('mixes');
    const m = findMix(all, it); if (!m) return;
    const before = noteOf(m);
    const after = afterNote(it, m);
    if (after === before) { markApplied(id); return; }
    await dbPut('mixes', Object.assign({}, m, {
      notes: after,
      water_src: 'estimate',
      water_est_l: EST,
      water_design_l: it.design,
      updated_at: nowIso()
    }));
    pushLog({ at: nowIso(), mix: m.id, name: it.mix, field: 'notes', from: before, to: after, water_l_before: m.water_l, water_l_after: m.water_l, water_unchanged: true });
    markApplied(id);
  }
  function bind(main) {
    main.querySelectorAll('[data-wr-apply]').forEach(b => {
      b.onclick = async () => {
        const id = b.getAttribute('data-wr-apply');
        if (!confirm('هيتضاف سطر تصحيح على ملاحظة الخلطة بس. قيمة المية مش هتتغير. تكمل؟')) return;
        b.disabled = true;
        try { await applyOne(id); } catch (e) { console.warn('water review apply', e); }
        go('more');
      };
    });
  }
  const orig = renderMore;
  renderMore = async function (main) {
    await orig(main);
    try {
      const wrap = document.createElement('div');
      wrap.innerHTML = await cardHtml();
      const card = wrap.firstElementChild;
      if (card) { main.insertBefore(card, main.children[1] || null); bind(main); }
    } catch (e) { console.warn('water review', e); }
  };
})();

/* v2.12.7: the two mixes his device does not have (250/325 and 200/300), plus the sets the evidence ties to them.
   Nothing is created or linked on its own. The card shows the exact record that will be written and the exact
   before/after of every link, and each one waits for a tap. Additive only: a mix with the same cement content is
   never duplicated and never overwritten, an existing value is never changed, and every write is logged old -> new. */
(function () {
  const CLOG = 'mixora-mixcreate-log-v1', LLOG = 'mixora-mixlink-log-v1';
  const CDONE = 'mixora-mixcreate-done-v1', LDONE = 'mixora-mixlink-done-v1';
  const DEFS = [
    { name: '250/325', grade: 24.5, cement_type: 'CEM I', cement_kg: 325, water_l: 195, water_design_l: 168,
      sand_kg: 748.6, gravel1_kg: 590.9, gravel2_kg: 492.5, gravel_kg: 1083.4, admixture_ml: 6.5, wc: 0.6, sheet: 'C25 -325' },
    { name: '200/300', grade: 19.6, cement_type: 'CEM I', cement_kg: 300, water_l: 195, water_design_l: 181,
      sand_kg: 724.5, gravel1_kg: 591.9, gravel2_kg: 525, gravel_kg: 1116.9, admixture_ml: 5, wc: 0.65, sheet: 'C20 -300' }
  ];
  const LINKS = [
    { sid: 'imp-set-3b318e85', mix: '250/325', why: 'اسمها «مقاومة ٢٥٠»' },
    { sid: 'imp-set-36824884', mix: '250/325', why: 'نوتة الحاج خليل 28/11 — مقاومة ٢٥٠' },
    { sid: 'imp-set-6af11fee', mix: '250/325', why: 'نوتة الحاج خليل (2) — كانت مربوطة بـC25-325' },
    { sid: 'set-avg-200-300', mix: '200/300', why: 'متوسط ٢٨ يوم اللي أنت بعتّه (223 كجم/سم²)' }
  ];
  const LINKNOTE = 'ربط بخلطة {M} بطلب المستخدم — ٧/١٢/٢٠٢٦.';
  function mixNote(d) {
    return 'خلطة مصنع مضافة بطلب المستخدم (٧/١٢/٢٠٢٦) بأرقام تصميم الإكسل المُراجَع reviewed_v2، ورقة ' + d.sheet + '. ' +
      'المية 195 لتر/م³ تقدير مؤقت من دفعاتك التانية (190–200 لتر) — مش رقم تذكرة خلط ومش تصميم الإكسل (' + d.water_design_l + ' لتر). ' +
      'الركام على تصميم الإكسل، فلما توصل تذكرة الخلط يتظبط على رقمها. جرعة الإضافة تقديرية غير مؤكدة، والأرقام تصميم ومحتاجة خلطة تجريبية وكسر مكعبات قبل الاعتماد.';
  }
  function readLog(k) { try { return JSON.parse(localStorage.getItem(k) || '[]') || []; } catch (e) { return []; } }
  function pushLog(k, e) { const a = readLog(k); a.push(e); localStorage.setItem(k, JSON.stringify(a)); }
  function doneMap(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }
  function markDone(k, id) { const m = doneMap(k); m[id] = nowIso(); localStorage.setItem(k, JSON.stringify(m)); }
  function byCement(all, d) { return all.find(m => Number(m.cement_kg) === Number(d.cement_kg)) || all.find(m => String(m.name || '').trim() === d.name) || null; }
  async function createMix(name) {
    const d = DEFS.find(x => x.name === name); if (!d) return;
    const all = await dbAllRaw('mixes');
    const found = byCement(all, d);
    if (found) { markDone(CDONE, d.name); return; }
    const rec = {
      id: 'mix-' + d.cement_kg + '-' + Date.now().toString(36), name: d.name, grade: d.grade,
      cement_type: d.cement_type, cement_kg: d.cement_kg, water_l: d.water_l, water_ext_l: 0,
      sand_kg: d.sand_kg, gravel1_kg: d.gravel1_kg, gravel2_kg: d.gravel2_kg, gravel_kg: d.gravel_kg,
      admixture_ml: d.admixture_ml, wc: d.wc, notes: mixNote(d), imported: false,
      water_src: 'estimate', water_est_l: d.water_l, water_design_l: d.water_design_l,
      created_at: nowIso(), updated_at: nowIso()
    };
    await dbPut('mixes', rec);
    pushLog(CLOG, { at: nowIso(), action: 'create', mix: rec.id, name: rec.name, from: null, to: { name: rec.name, cement_kg: rec.cement_kg, water_l: rec.water_l, water_design_l: rec.water_design_l } });
    markDone(CDONE, d.name);
  }
  async function linkSet(sid) {
    const L = LINKS.find(x => x.sid === sid); if (!L) return;
    const [mixes, sets] = await Promise.all([dbAllRaw('mixes'), dbAllRaw('sets')]);
    const tgt = mixes.find(m => String(m.name || '').trim() === L.mix);
    const s = sets.find(x => x.id === sid);
    if (!tgt || !s || s.mix_id === tgt.id) { if (s && tgt) markDone(LDONE, sid); return; }
    const fromName = (mixes.find(m => m.id === s.mix_id) || {}).name || null;
    const notes = String(s.notes || '');
    await dbPut('sets', Object.assign({}, s, {
      mix_id: tgt.id,
      notes: notes + (notes ? ' | ' : '') + LINKNOTE.replace('{M}', tgt.name),
      updated_at: nowIso()
    }));
    pushLog(LLOG, { at: nowIso(), set: s.id, label: s.label, from: s.mix_id || null, from_name: fromName, to: tgt.id, mix: tgt.name });
    markDone(LDONE, sid);
  }
  async function cardHtml() {
    const [mixes, sets] = await Promise.all([dbAllRaw('mixes'), dbAllRaw('sets')]);
    const cd = doneMap(CDONE), ld = doneMap(LDONE);
    let h = '<div class="card"><h2>إضافة 250/325 و200/300 لبياناتك</h2>'
      + '<div class="note">الخلطتين دول مش موجودين في بياناتك على الجهاز ده، عشان كده كارت مراجعة المية مش لاقيهم. اللي تحت هو بالظبط اللي هيتكتب لو دوست. مفيش حاجة بتتكتب لوحدها، ومفيش خلطة موجودة بتتغيّر أو بتتكرر.</div>';
    for (const d of DEFS) {
      const found = byCement(mixes, d);
      if (found) {
        h += '<div class="list-item" style="display:block"><div class="li-main"><div class="li-title">' + esc(d.name) + '</div>'
          + '<div class="li-sub">موجودة بالفعل في بياناتك: ' + esc(found.name) + ' (أسمنت <bdi dir="ltr">' + esc(found.cement_kg) + '</bdi> كجم) · مفيش نسخة تانية هتتضاف</div></div></div>';
        continue;
      }
      h += '<div class="list-item" style="display:block"><div class="li-main"><div class="li-title">' + esc(d.name) + '</div>'
        + '<div class="li-sub">المقاومة المستهدفة: <bdi dir="ltr">' + fmtNum(d.grade * KGCM2_PER_MPA, 0) + '</bdi> كجم/سم² (<bdi dir="ltr">' + d.grade + '</bdi> MPa) · أسمنت ' + esc(d.cement_type) + ' <bdi dir="ltr">' + d.cement_kg + '</bdi> كجم</div>'
        + '<div class="li-sub">رمل <bdi dir="ltr">' + d.sand_kg + '</bdi> · سن ٢ <bdi dir="ltr">' + d.gravel2_kg + '</bdi> · سن ١ <bdi dir="ltr">' + d.gravel1_kg + '</bdi> · إضافة <bdi dir="ltr">' + d.admixture_ml + '</bdi> لتر</div>'
        + '<div class="li-sub">المية: <bdi dir="ltr">' + d.water_l + '</bdi> لتر/م³ (تقدير مؤقت) · تصميم الإكسل: <bdi dir="ltr">' + d.water_design_l + '</bdi> · تذكرة الخلط: مفيش</div></div>'
        + '<div class="note" style="margin-top:6px">' + esc(mixNote(d)) + '</div>'
        + (cd[d.name] ? '<div class="note"><b>اتضافت.</b></div>'
          : '<div class="row-actions"><button class="btn sec small" data-mc-add="' + esc(d.name) + '">ضيف الخلطة دي</button></div>')
        + '</div>';
    }
    const linkRows = [];
    for (const L of LINKS) {
      const s = sets.find(x => x.id === L.sid);
      const tgt = mixes.find(m => String(m.name || '').trim() === L.mix);
      if (!s) continue;
      const fromName = (mixes.find(m => m.id === s.mix_id) || {}).name || null;
      if (!tgt) {
        linkRows.push('<div class="list-item" style="display:block"><div class="li-main"><div class="li-title">' + esc(s.label || s.id) + '</div>'
          + '<div class="li-sub">' + esc(L.why) + ' · هتتربط بـ' + esc(L.mix) + ' بعد ما الخلطة تتضاف</div></div></div>');
        continue;
      }
      if (s.mix_id === tgt.id || ld[L.sid]) {
        linkRows.push('<div class="list-item" style="display:block"><div class="li-main"><div class="li-title">' + esc(s.label || s.id) + '</div>'
          + '<div class="li-sub">مربوطة بـ' + esc(tgt.name) + '</div></div></div>');
        continue;
      }
      linkRows.push('<div class="list-item" style="display:block"><div class="li-main"><div class="li-title">' + esc(s.label || s.id) + '</div>'
        + '<div class="li-sub">' + esc(L.why) + '</div>'
        + '<div class="li-sub"><b>قبل:</b> ' + esc(fromName || (s.mix_id ? 'مربوطة بخلطة مش موجودة في بياناتك' : 'مش مربوطة بأي خلطة')) + ' → <b>بعد:</b> ' + esc(tgt.name) + '</div></div>'
        + '<div class="row-actions"><button class="btn sec small" data-ml-link="' + esc(L.sid) + '">اربط بالخلطة دي</button></div></div>');
    }
    if (linkRows.length) {
      h += '<div class="list-item" style="display:block"><div class="li-title">ربط المجموعات بالخلطة الصح</div>'
        + '<div class="note">المجموعات دي موجودة عندك ومش مربوطة أو مربوطة بخلطة غلط. الربط بيغيّر حقل الخلطة بس على المجموعة، ومش بيلمس أي قراءة ولا نتيجة، وكل ربط بيتسجل قبل/بعد.</div></div>'
        + linkRows.join('');
    }
    h += '<div class="note">سجل الإنشاء والربط محفوظ في المتصفح (old → new).</div></div>';
    return h;
  }
  function bind(main) {
    main.querySelectorAll('[data-mc-add]').forEach(b => {
      b.onclick = async () => {
        const name = b.getAttribute('data-mc-add');
        if (!confirm('هتتضاف خلطة ' + name + ' لبياناتك كسجل جديد. مفيش خلطة موجودة هتتغيّر. تكمل؟')) return;
        b.disabled = true;
        try { await createMix(name); } catch (e) { console.warn('create mix', e); }
        go('more');
      };
    });
    main.querySelectorAll('[data-ml-link]').forEach(b => {
      b.onclick = async () => {
        const sid = b.getAttribute('data-ml-link');
        if (!confirm('هتتربط المجموعة دي بالخلطة. حقل الخلطة بس هو اللي بيتغيّر، والقراءات زي ما هي. تكمل؟')) return;
        b.disabled = true;
        try { await linkSet(sid); } catch (e) { console.warn('link set', e); }
        go('more');
      };
    });
  }
  const orig = renderMore;
  renderMore = async function (main) {
    await orig(main);
    try {
      const wrap = document.createElement('div');
      wrap.innerHTML = await cardHtml();
      const card = wrap.firstElementChild;
      if (!card) return;
      const wr = Array.prototype.slice.call(main.children).filter(el => (el.textContent || '').indexOf('مراجعة مية الخلطة') >= 0)[0];
      if (wr && wr.nextSibling) main.insertBefore(card, wr.nextSibling);
      else main.insertBefore(card, main.children[1] || null);
      bind(main);
    } catch (e) { console.warn('mix create card', e); }
  };
})();
