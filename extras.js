/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra Go v1.0 extras: period report, control chart (ECP ch.8), cost tracking, QR labels,
   problem-diagnosis wizard, admixture range check. Pure functions first (unit-tested), screens after.
   Everything is indicative; all limits/prices/ranges are user-entered or editable. */
'use strict';

// ---------------- pure domain ----------------
const CTL_DEFAULTS = {
  minResults: 40, minBatches: 10,
  overall: [8, 11, 14, 17],        // ECP 8-3 overall V (%): excellent <8, very good 8-11, good 11-14, acceptable 14-17, poor >17
  v1: [3.5, 4.5, 6.0, 7.5],        // ECP 8-5 within-batch V1 (%)
  v2: [7.5, 10, 12.5, 15]          // ECP 8-6 between-batch V2 (%)
};
const D2_FACTORS = { 2: 1.128, 3: 1.693, 4: 2.059, 5: 2.326, 6: 2.534 }; // clause 8-9 within-batch factors by batch size

function xMean(a) { return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null; }
function xSd(a) {
  if (a.length < 2) return null;
  const m = xMean(a);
  return Math.sqrt(a.reduce((s, v) => s + (v - m) * (v - m), 0) / (a.length - 1));
}
// class index 0..4 (excellent..poor); null when value or limits missing
function classIndex(v, lim) {
  if (v == null || !isFinite(v) || !lim || lim.length !== 4 || lim.some(x => x == null || !isFinite(x))) return null;
  if (v < lim[0]) return 0; if (v < lim[1]) return 1; if (v < lim[2]) return 2; if (v <= lim[3]) return 3; return 4;
}
// batches: array of arrays of 28-day strengths (MPa), one array per batch (set)
function controlStats(batches, cfg) {
  cfg = Object.assign({}, CTL_DEFAULTS, cfg || {});
  const usable = batches.map(b => b.filter(v => v != null && isFinite(v))).filter(b => b.length >= 2);
  const all = [].concat.apply([], usable);
  const out = { nResults: all.length, nBatches: usable.length, minResults: cfg.minResults, minBatches: cfg.minBatches, excluded: 0 };
  out.enough = out.nResults >= cfg.minResults && out.nBatches >= cfg.minBatches;
  out.mean = xMean(all); out.sd = xSd(all);
  out.V = out.mean ? out.sd / out.mean * 100 : null;
  const means = usable.map(xMean);
  const sdMeans = xSd(means);
  out.V2 = (out.mean && sdMeans != null) ? sdMeans / out.mean * 100 : null;
  const sig = [];
  usable.forEach(b => {
    const d = D2_FACTORS[b.length];
    if (!d) { out.excluded++; return; }
    sig.push((Math.max.apply(null, b) - Math.min.apply(null, b)) / d);
  });
  out.sigmaW = sig.length ? xMean(sig) : null;
  out.V1 = (out.mean && out.sigmaW != null) ? out.sigmaW / out.mean * 100 : null;
  out.means = means;
  if (out.enough) { out.cV = classIndex(out.V, cfg.overall); out.cV1 = classIndex(out.V1, cfg.v1); out.cV2 = classIndex(out.V2, cfg.v2); }
  else { out.cV = out.cV1 = out.cV2 = null; }
  return out;
}

// period report over sets whose date is in [from, to] (YYYY-MM-DD); evalFn = evalSet
function periodReport(sets, specs, mixes, from, to, evalFn) {
  const inSets = sets.filter(s => s.date >= from && s.date <= to);
  const vals = [], perMix = {}, bySet = {};
  specs.forEach(x => { (bySet[x.set_id] = bySet[x.set_id] || []).push(x); });
  let evaluated = 0, failed = 0;
  inSets.forEach(set => {
    const sp = bySet[set.id] || [];
    sp.filter(x => x.age_days === 28 && x.strength_mpa != null).forEach(x => vals.push(x.strength_mpa));
    const mix = mixes.find(m => m.id === set.mix_id);
    const key = set.mix_id || '-';
    const pm = perMix[key] = perMix[key] || { id: key, name: mix ? mix.name : '-', sets: 0, failed: 0 };
    pm.sets++;
    const ev = evalFn(sp, mix);
    if (ev.status === 'pass' || ev.status === 'fail') { evaluated++; if (ev.status === 'fail') { failed++; pm.failed++; } }
  });
  const list = Object.keys(perMix).map(k => perMix[k]).filter(m => m.failed > 0).sort((a, b) => b.failed - a.failed || b.sets - a.sets);
  return { setsN: inSets.length, avg28: xMean(vals), n28: vals.length, evaluated, failed, failRate: evaluated ? failed / evaluated * 100 : null, worstMixes: list };
}

// cost per m3 of a mix. prices: { cement, sand, gravel1, gravel2 (per ton), water (per m3), admix (per litre) }
const COST_ITEMS = [
  { key: 'cement', field: 'cement_kg', unit: 'ton', div: 1000 },
  { key: 'water', field: 'water_l', unit: 'm3', div: 1000 },
  { key: 'sand', field: 'sand_kg', unit: 'ton', div: 1000 },
  { key: 'gravel1', field: 'gravel1_kg', unit: 'ton', div: 1000 },
  { key: 'gravel2', field: 'gravel2_kg', unit: 'ton', div: 1000 },
  { key: 'admix', field: 'admixture_ml', unit: 'L', div: 1 }
];
function mixCost(mix, prices) {
  prices = prices || {};
  const lines = [], missing = [];
  let total = 0;
  COST_ITEMS.forEach(it => {
    let q = mix[it.field];
    if (it.key === 'gravel1' && q == null && mix.gravel_kg != null && mix.gravel2_kg == null) q = mix.gravel_kg; // legacy single gravel
    if (q == null || !isFinite(q) || q === 0) return;
    const p = prices[it.key];
    if (p == null || !isFinite(p)) { missing.push(it.key); lines.push({ key: it.key, qty: q, cost: null }); return; }
    const c = q / it.div * p; total += c; lines.push({ key: it.key, qty: q, cost: c });
  });
  return { lines, total, missing, complete: missing.length === 0 && lines.length > 0 };
}
// production and waste cost. extraPerM3 = user-entered other costs per m3 (labour, energy, transport...).
function productionCost(mixTotal, complete, extraPerM3, volumeM3, wasteM3) {
  if (!complete || mixTotal == null) return { perM3: null, production: null, waste: null };
  const per = mixTotal + (extraPerM3 || 0);
  return { perM3: per, production: volumeM3 != null ? per * volumeM3 : null, waste: wasteM3 != null ? per * wasteM3 : null };
}

// admixture range check: only compares a dose with the user-entered manufacturer-approved range. Never suggests a dose.
function doseCheck(range, dose) {
  if (!range || range.min == null || range.max == null || !isFinite(range.min) || !isFinite(range.max) || range.min > range.max) return 'noRange';
  if (dose == null || !isFinite(dose)) return 'noDose';
  if (dose < range.min) return 'below';
  if (dose > range.max) return 'above';
  return 'within';
}
// dose of a saved mix in the range's unit. units: 'Lm3' = litres per m3 (mix admixture is stored in litres per m3), 'ml100' = ml per 100 kg cement
function mixDoseInUnit(mix, unit) {
  if (!mix || mix.admixture_ml == null || !isFinite(mix.admixture_ml)) return null;
  if (unit === 'Lm3') return mix.admixture_ml;
  if (unit === 'ml100') return mix.cement_kg ? mix.admixture_ml * 100000 / mix.cement_kg : null;
  return null;
}


// ---- savings (v1.1): all inputs are the user's own mixes, prices and results ----
const SAV_ITEMS = ['cement_kg', 'water_l', 'sand_kg', 'gravel1_kg', 'gravel2_kg', 'admixture_ml'];
function mixDiff(oldMix, newMix, prices, extraPerM3, monthlyVol) {
  const items = SAV_ITEMS.map(f => {
    const a = oldMix[f] != null ? oldMix[f] : (f === 'gravel1_kg' && oldMix.gravel_kg != null && oldMix.gravel2_kg == null ? oldMix.gravel_kg : 0);
    const b = newMix[f] != null ? newMix[f] : (f === 'gravel1_kg' && newMix.gravel_kg != null && newMix.gravel2_kg == null ? newMix.gravel_kg : 0);
    return { field: f, old: a || 0, now: b || 0, delta: (b || 0) - (a || 0) };
  });
  const co = mixCost(oldMix, prices), cn = mixCost(newMix, prices);
  const complete = co.complete && cn.complete;
  const ex = extraPerM3 || 0;
  const out = { items, complete, missing: co.missing.concat(cn.missing.filter(k => co.missing.indexOf(k) < 0)), oldPerM3: complete ? co.total + ex : null, newPerM3: complete ? cn.total + ex : null };
  out.savePerM3 = complete ? out.oldPerM3 - out.newPerM3 : null;
  out.saveMonthly = (complete && monthlyVol != null) ? out.savePerM3 * monthlyVol : null;
  return out;
}
// rejection = 28-day cubes below the required strength (default definition, user has not defined it otherwise)
function rejectionStats(sets, specs, mixId, grade, from, to) {
  const ids = new Set(sets.filter(s => s.mix_id === mixId && (!from || s.date >= from) && (!to || s.date <= to)).map(s => s.id));
  let cubes = 0, below = 0;
  specs.forEach(x => { if (ids.has(x.set_id) && x.age_days === 28 && x.strength_mpa != null) { cubes++; if (grade != null && x.strength_mpa < grade) below++; } });
  return { sets: ids.size, cubes, below, rate: cubes ? below / cubes * 100 : null };
}
// the saving only counts as confirmed when quality evidence for the new mix holds. returns { confirmed, reasons[] }
function savingGate(diff, rejOld, rejNew, ctlOld, ctlNew, minCubes) {
  const reasons = [];
  if (!diff.complete) reasons.push('prices');
  if (rejNew.cubes < minCubes || rejOld.cubes < minCubes) reasons.push('fewCubes');
  if (!ctlNew.enough) reasons.push('ctlData');
  else if (ctlNew.cV == null || ctlNew.cV >= 4) reasons.push('ctlPoor');
  else if (ctlOld.enough && ctlOld.cV != null && ctlNew.cV > ctlOld.cV) reasons.push('ctlWorse');
  if (rejNew.rate != null && rejOld.rate != null && rejNew.rate > rejOld.rate) reasons.push('rejWorse');
  return { confirmed: reasons.length === 0, reasons };
}

// QR payload for a cube label
function labelPayload(set, sp) { return ['MIXORA', set.label, set.label + '-' + sp.age_days + 'd-' + sp.n, set.date, sp.age_days + 'd'].join('|'); }
function labelInfoFor(set) { const o = (S.labelInfo || {})[set.project || ''] || {}; return { client: o.client || '', tech: o.tech || '', cons: o.cons || '' }; }
function labelsFor(set, specs, onlyOpen) {
  return specs.filter(s => s.set_id === set.id && (!onlyOpen || s.strength_mpa == null))
    .sort((a, b) => a.age_days - b.age_days || a.n - b.n)
    .map(sp => ({ info: labelInfoFor(set), code: set.label + '-' + sp.age_days + 'd-' + sp.n, age: sp.age_days, n: sp.n, date: set.date, due: addDays(set.date, sp.age_days), payload: labelPayload(set, sp) }));
}

// diagnosis wizard: general qualitative checks only, no numbers, no doses
const WIZ_CASES = ['hot', 'seg', 'slump', 'bleed', 'flash', 'harsh', 'honey'];

// ---------------- strings ----------------
const X_AR = {
  tools: 'أدوات إضافية', toolPeriod: 'تقرير أسبوعي/شهري', toolControl: 'كارت التحكم و SD / CV', toolCost: 'التكلفة', toolLabels: 'ملصقات المكعبات QR', toolWizard: 'مساعد تشخيص المشاكل', toolDose: 'فحص مدى جرعة المضاف',
  indicative: 'استرشادي فقط، أكد مع نشرة المورد (TDS) وتجربة معملية',
  perWeek: 'آخر 7 أيام', perMonth: 'الشهر الحالي', perCustom: 'فترة محددة', from: 'من', to: 'إلى', setsCount: 'عدد العينات', avg28n: 'متوسط 28 يوم', failRate: 'نسبة النتائج تحت الحدود (مبدئي)', worstMix: 'أكثر الخلطات مشاكل', noWorst: 'مفيش خلطات تحت الحدود في الفترة', evalSets: 'عينات اتقيّمت', failedSets: 'تحت الحدود', n28res: 'نتيجة 28 يوم', periodNote: 'المتوسط من كل نتائج 28 يوم للعينات اللي تاريخها داخل الفترة. نسبة النتائج = عينات تحت الحدود ÷ عينات اتقيّمت (مبدئي، مش قبول رسمي).',
  ctlTitle: 'كارت التحكم و SD / CV', ctlNote: 'من نتائج 28 يوم بتاعتك لخلطة واحدة. حدود التصنيف من جداول 8-3 و8-5 و8-6 والبند 8-9 كما اتنقلت من ملف ECP، قابلة للتعديل، وغير معتمدة. طريقة الحساب استرشادية: راجع نص الكود.', ctlMix: 'الخلطة', ctlNeed: 'بيانات غير كافية', ctlNeedTxt: 'مطلوب على الأقل', ctlResults: 'نتيجة', ctlBatches: 'عينة (خلطة صبّ) فيها مكعبين أو أكتر', ctlHave: 'المتاح', ctlMean: 'المتوسط', ctlSd: 'الانحراف المعياري SD', ctlV: 'معامل الاختلاف الكلي V (جدول 8-3)', ctlV1: 'داخل العينة V1 (8-5، من المدى والعوامل 8-9)', ctlV2: 'بين العينات V2 (8-6)', ctlLimits: 'حدود التصنيف (%)', ctlMin: 'الحد الأدنى للبيانات', ctlSave: 'حفظ الحدود', ctlExcluded: 'عينات فيها أكتر من 6 مكعبات مستبعدة من V1', ctlGrades: ['ممتاز', 'جيد جدًا', 'جيد', 'مقبول', 'ضعيف'], ctlChart: 'متوسط كل عينة بالتاريخ', ctlUnverified: 'القيم غير معتمدة: اتنقلت من استخراج الكود ومحتاجة مراجعتك', ctlNoMix: 'مفيش خلطات', ctlSrc: 'المصدر: ECP فصل 8 صص 342-345',
  costTitle: 'التكلفة', costNote: 'كل الأسعار بتدخلها انت. مفيش أسعار افتراضية. لو سعر خامة ناقص، تكلفة الخلطة بتظهر "غير مكتملة" ومفيش إجمالي.', costCur: 'العملة (نص)', costCement: 'سعر الأسمنت / طن', costWater: 'سعر المياه / م³', costSand: 'سعر الرمل / طن', costG1: 'سعر الزلط 1 / طن', costG2: 'سعر الزلط 2 / طن', costAdmix: 'سعر المضاف / لتر', costExtra: 'تكاليف تشغيل أخرى / م³ (عمالة، طاقة، نقل)', costPrices: 'أسعار الخامات', costMixes: 'تكلفة الخلطة / م³', costIncomplete: 'غير مكتملة، ناقص سعر', costTotalM3: 'إجمالي / م³', costVol: 'الكمية المنتجة (م³)', costWaste: 'الكمية الهالكة (م³)', costProd: 'تكلفة الإنتاج', costWasteC: 'تكلفة الهالك', costNoMix: 'أضف خلطات أولًا', costOnlyComplete: 'التشغيل والهالك بيتحسبوا لخلطة مكتملة الأسعار بس', costMix: 'خلطة', costPerM3: 'تكلفة/م³',
  lbTitle: 'ملصقات المكعبات (QR)', lbNote: 'الـ QR بيتولّد على الجهاز بدون إنترنت، وفيه اسم العينة وكود المكعب وتاريخ الصب والعمر. اطبع من المتصفح.', lbSet: 'العينة', lbOpen: 'المكعبات اللي لسه ما اتكسرتش بس', lbPrint: 'طباعة الملصقات', lbNone: 'مفيش مكعبات', lbDue: 'كسر', lbPour: 'تاريخ الصبة', lbProjInfo: 'بيانات الملصق للمشروع', lbProjNote: 'اكتبها مرة واحدة للمشروع وتتحفظ، وتظهر على كل ملصقات المشروع. ممكن تسيب أي خانة فاضية.', lbClient: 'اسم العميل', lbTech: 'فني الموقع', lbCons: 'المهندس الاستشاري', lbCode: 'كود المكعب', lbNoProj: '(بدون مشروع)',
  wzTitle: 'مساعد تشخيص المشاكل', wzNote: 'قائمة فحوصات عامة وأسباب محتملة، مش تشخيص نهائي. أي جرعة أو تعديل تحدده من نشرة المورد (TDS) وتجربة معملية.', wzPick: 'اختر المشكلة', wzChecks: 'فحوصات عامة', wzMyNotes: 'ملاحظاتك (قابلة للتعديل)', wzSave: 'حفظ الملاحظات',
  wz_hot: 'ارتفاع درجة حرارة الخرسانة', wz_seg: 'انفصال حبيبي (Segregation)', wz_slump: 'فشل الهبوط (Slump)', wz_bleed: 'نزف مياه زائد (Bleeding)', wz_flash: 'تماسك كاذب / سريع (False / Flash set)', wz_harsh: 'خلطة خشنة / صعبة الضخ', wz_honey: 'تعشيش (Honeycombing)',
  wzc_hot: ['درجة حرارة المياه والركام والأسمنت وقت الخلط', 'وقت النقل والانتظار في الموقع', 'الطقس: شمس ورياح، وتغطية ومياه رش الركام', 'هل المورد له تعليمات للطقس الحار للمضاف المستخدم؟'],
  wzc_seg: ['ارتفاع السقوط وطريقة التفريغ في الشدة', 'تدرج الركام وزيادة الركام الخشن مقارنة بالناعم', 'زيادة المياه أو الهبوط عن اللازم', 'الاهتزاز الزائد، وشكل الشدة والتسليح'],
  wzc_slump: ['قياس الهبوط: الطريقة والمخروط ووقت القياس بعد الخلط', 'رطوبة الركام ومراجعة المياه المضافة (الرطوبة والامتصاص)', 'زمن النقل وضياع الهبوط، ودرجة الحرارة', 'وزن المواد الفعلي مقابل التصميم، ونوع وكمية المضاف حسب النشرة'],
  wzc_bleed: ['مياه الخلط الكلية ونسبة w/c الفعلية', 'نعومة الأسمنت والرمل ومحتوى الناعم', 'تدرج الركام ومحتوى الرمل', 'درجة الحرارة وزمن التسوية والتشطيب'],
  wzc_flash: ['درجة حرارة الخلط والأسمنت وقت التسليم', 'توافق الأسمنت مع المضاف (حسب المورد)', 'زمن الخلط ثم الراحة قبل إعادة الخلط', 'تاريخ تصنيع الأسمنت وظروف تخزينه'],
  wzc_harsh: ['نسبة الرمل للركام الخشن وتدرجها', 'محتوى الأسمنت والناعم، ومقاس الركام الأقصى', 'الهبوط أو الانسيابية المطلوبة للضخ', 'مقاس خط الضخ والمضاف المستخدم حسب النشرة'],
  wzc_honey: ['التدرج والمقاس الأقصى للركام مقابل تباعد التسليح', 'كفاية الهبوط والتصنيع وقابلية التشغيل', 'الدمك والاهتزاز: المدة وطريقة الإدخال والمسافات', 'تسرب المونة من الشدة، وارتفاع الصب'],
  doseTitle: 'فحص مدى جرعة المضاف', doseNote: 'بتدخل المدى المعتمد من المصنّع (من النشرة) والتطبيق بس بيقارن الجرعة المدخلة بيه. التطبيق ما بيقترحش جرعات.', doseName: 'اسم المنتج (مثلًا مؤخّر أو ملدّن)', doseMin: 'الحد الأدنى', doseMax: 'الحد الأعلى', doseUnit: 'الوحدة', doseAdd: 'إضافة منتج', doseUnitLm3: 'لتر / م³', doseUnitMl100: 'مل / 100 كجم أسمنت', doseEntered: 'الجرعة المدخلة', doseFromMix: 'أو من خلطة محفوظة', doseWithin: 'داخل المدى المعتمد', doseBelow: 'أقل من المدى المعتمد', doseAbove: 'أعلى من المدى المعتمد', doseNoRange: 'ادخل المدى أولًا', doseNoDose: 'ادخل الجرعة', doseNone: 'مفيش منتجات مسجلة', doseSrc: 'المصدر: نشرة المنتج (TDS) اللي انت دخلته',
  repToggles: 'إظهار/إخفاء في التقرير', rt_project: 'المشروع', rt_mix: 'تفاصيل الخلطة', rt_kn: 'عمود kN', rt_kgcm2: 'عمود kg/cm²', rt_avgs: 'جدول المتوسطات', rt_eval: 'التقييم', rt_diag: 'التشخيص', rt_sig: 'التوقيعات',
  showMore: 'عرض المزيد',
  toolSav: 'التوفير والرفض', savTitle: 'التوفير والرفض', savNote: 'كله من خلطاتك وأسعارك ونتائجك إنت. التوفير ما بيتحسبش "مؤكد" إلا لو جودة الخلطة الجديدة ثابتة.', savOld: 'الخلطة الأساس (القديمة)', savNew: 'الخلطة الجديدة', savChange: 'تاريخ التغيير (اختياري)', savVol: 'الكمية الشهرية (م³)', savMinCubes: 'أقل عدد مكعبات 28 يوم للمقارنة (تقدير مني، عدّله)', savRejOld: 'كمية مرفوضة، الأساس (م³)', savRejNew: 'كمية مرفوضة، الجديدة (م³)', savDiffTitle: 'فرق الخامات لكل م³', savItem: 'الخامة', savOldQ: 'أساس', savNewQ: 'جديد', savDelta: 'الفرق',
  savCostTitle: 'التكلفة', savPerM3Old: 'تكلفة الأساس/م³', savPerM3New: 'تكلفة الجديدة/م³', savPerM3: 'توفير/م³', savMonthly: 'توفير شهري', savNeedPrices: 'أسعار ناقصة: ادخلها في شاشة التكلفة', savRejTitle: 'الرفض (مكعبات 28 يوم أقل من المقاومة المطلوبة)', savRejDef: 'التعريف المستخدم: مكعب 28 يوم أقل من مقاومة الخلطة المطلوبة. لسه ما حددتش تعريفك للرفض.', savSets: 'عينات', savCubes: 'مكعبات', savBelow: 'أقل من المطلوب', savRate: 'النسبة', savRejCost: 'تكلفة الرفض', savRejSave: 'فرق تكلفة الرفض',
  savConfirmed: 'التوفير مؤكد حسب بياناتك', savUnconfirmed: 'التوفير غير مؤكد', savR_prices: 'أسعار ناقصة', savR_fewCubes: 'مكعبات 28 يوم قليلة، المقارنة مش موثوقة', savR_ctlData: 'بيانات كارت التحكم للخلطة الجديدة غير كافية', savR_ctlPoor: 'معامل الاختلاف V للخلطة الجديدة في فئة ضعيف', savR_ctlWorse: 'V للخلطة الجديدة أسوأ من الأساس', savR_rejWorse: 'نسبة الرفض في الجديدة أعلى', savNoMix: 'محتاج خلطتين على الأقل', savGradeMissing: 'مقاومة الخلطة المطلوبة غير مدخلة',
  savFields: { cement_kg: 'أسمنت (كجم)', water_l: 'مياه (لتر)', sand_kg: 'رمل (كجم)', gravel1_kg: 'سن 1 (كجم)', gravel2_kg: 'سن 2 (كجم)', admixture_ml: 'الإضافات (لتر)' }
};
const X_EN = {
  tools: 'More tools', toolPeriod: 'Weekly / monthly report', toolControl: 'Control chart, SD / CV', toolCost: 'Cost tracking', toolLabels: 'Cube QR labels', toolWizard: 'Problem diagnosis wizard', toolDose: 'Admixture range check',
  indicative: 'Indicative only. Confirm with the supplier TDS and a lab trial',
  perWeek: 'Last 7 days', perMonth: 'Current month', perCustom: 'Custom period', from: 'From', to: 'To', setsCount: 'Sets', avg28n: '28-day average', failRate: 'Results below limits rate (preliminary)', worstMix: 'Mixes with most problems', noWorst: 'No mix below limits in this period', evalSets: 'Sets evaluated', failedSets: 'Below limits', n28res: '28-day results', periodNote: 'Average uses all 28-day results of sets dated in the period. Rate = sets below limits / sets evaluated (preliminary, not formal acceptance).',
  ctlTitle: 'Control chart, SD / CV', ctlNote: 'From your own 28-day results for one mix. Class limits from ECP tables 8-3, 8-5, 8-6 and clause 8-9 as transcribed from the ECP file, editable and unverified. The calculation method is indicative: check the code text.', ctlMix: 'Mix', ctlNeed: 'Not enough data', ctlNeedTxt: 'At least', ctlResults: 'results', ctlBatches: 'sets (batches) with two or more cubes', ctlHave: 'Available', ctlMean: 'Mean', ctlSd: 'Standard deviation SD', ctlV: 'Overall variation V (table 8-3)', ctlV1: 'Within-batch V1 (8-5, from range and 8-9 factors)', ctlV2: 'Between-batch V2 (8-6)', ctlLimits: 'Class limits (%)', ctlMin: 'Minimum data', ctlSave: 'Save limits', ctlExcluded: 'sets with more than 6 cubes excluded from V1', ctlGrades: ['Excellent', 'Very good', 'Good', 'Acceptable', 'Poor'], ctlChart: 'Set means by date', ctlUnverified: 'Values are unverified: transcribed from the ECP extraction, please review', ctlNoMix: 'No mixes', ctlSrc: 'Source: ECP chapter 8, pp. 342-345',
  costTitle: 'Cost tracking', costNote: 'All prices are entered by you. No default prices. If a material price is missing the mix cost shows "incomplete" and no total.', costCur: 'Currency (text)', costCement: 'Cement price / ton', costWater: 'Water price / m³', costSand: 'Sand price / ton', costG1: 'Gravel 1 price / ton', costG2: 'Gravel 2 price / ton', costAdmix: 'Admixture price / litre', costExtra: 'Other production cost / m³ (labour, energy, transport)', costPrices: 'Material prices', costMixes: 'Mix cost / m³', costIncomplete: 'Incomplete, price missing', costTotalM3: 'Total / m³', costVol: 'Quantity produced (m³)', costWaste: 'Quantity wasted (m³)', costProd: 'Production cost', costWasteC: 'Waste cost', costNoMix: 'Add mixes first', costOnlyComplete: 'Production and waste cost are computed only for a mix with all prices', costMix: 'Mix', costPerM3: 'Cost/m³',
  lbTitle: 'Cube labels (QR)', lbNote: 'The QR is generated on the device offline and holds set name, cube code, casting date and age. Print from the browser.', lbSet: 'Set', lbOpen: 'Only cubes not yet crushed', lbPrint: 'Print labels', lbNone: 'No cubes', lbDue: 'Crush', lbPour: 'Pour date', lbProjInfo: 'Label details for this project', lbProjNote: 'Enter once per project. It is saved and shown on every label of the project. Any field can stay empty.', lbClient: 'Client', lbTech: 'Site technician', lbCons: 'Consultant engineer', lbCode: 'Cube code', lbNoProj: '(no project)',
  wzTitle: 'Problem diagnosis wizard', wzNote: 'General checks and possible causes, not a final diagnosis. Any dose or change comes from the supplier TDS and a lab trial.', wzPick: 'Pick the problem', wzChecks: 'General checks', wzMyNotes: 'Your notes (editable)', wzSave: 'Save notes',
  wz_hot: 'High concrete temperature', wz_seg: 'Segregation', wz_slump: 'Failed slump', wz_bleed: 'Excess bleeding', wz_flash: 'False / flash set', wz_harsh: 'Harsh mix / hard to pump', wz_honey: 'Honeycombing',
  wzc_hot: ['Water, aggregate and cement temperature at mixing', 'Transit and waiting time on site', 'Weather: sun and wind, aggregate covering or cooling', 'Does the supplier give hot-weather guidance for the admixture used?'],
  wzc_seg: ['Drop height and discharge method into the formwork', 'Grading, too much coarse versus fine aggregate', 'Too much water or slump above need', 'Over-vibration, formwork and reinforcement shape'],
  wzc_slump: ['Slump test method, cone and time after mixing', 'Aggregate moisture and added-water check (moisture and absorption)', 'Transit time, slump loss and temperature', 'Actual batch weights versus design, admixture type and amount per the TDS'],
  wzc_bleed: ['Total mixing water and actual w/c', 'Cement and sand fineness, fines content', 'Aggregate grading and sand content', 'Temperature, time to finishing'],
  wzc_flash: ['Mixing and cement temperature at delivery', 'Cement and admixture compatibility (per supplier)', 'Mixing time and rest before re-mixing', 'Cement manufacture date and storage'],
  wzc_harsh: ['Sand to coarse ratio and grading', 'Cement and fines content, maximum aggregate size', 'Slump or flow needed for pumping', 'Pipeline size and admixture used per the TDS'],
  wzc_honey: ['Aggregate grading and max size versus bar spacing', 'Enough slump, workability and mix', 'Compaction: duration, insertion method and spacing', 'Mortar leakage from formwork and pour height'],
  doseTitle: 'Admixture range check', doseNote: 'You enter the manufacturer-approved range (from the TDS) and the app only compares the entered dose with it. The app never suggests doses.', doseName: 'Product name (e.g. retarder or plasticizer)', doseMin: 'Minimum', doseMax: 'Maximum', doseUnit: 'Unit', doseAdd: 'Add product', doseUnitLm3: 'L / m³', doseUnitMl100: 'ml / 100 kg cement', doseEntered: 'Entered dose', doseFromMix: 'or from a saved mix', doseWithin: 'Within approved range', doseBelow: 'Below approved range', doseAbove: 'Above approved range', doseNoRange: 'Enter the range first', doseNoDose: 'Enter the dose', doseNone: 'No products recorded', doseSrc: 'Source: the product TDS you entered',
  repToggles: 'Show / hide in report', rt_project: 'Project', rt_mix: 'Mix details', rt_kn: 'kN column', rt_kgcm2: 'kg/cm² column', rt_avgs: 'Averages table', rt_eval: 'Evaluation', rt_diag: 'Diagnosis', rt_sig: 'Signatures',
  showMore: 'Show more',
  toolSav: 'Savings and rejection', savTitle: 'Savings and rejection', savNote: 'All from your own mixes, prices and results. A saving is only "confirmed" when the new mix quality holds.', savOld: 'Baseline mix (old)', savNew: 'New mix', savChange: 'Change date (optional)', savVol: 'Monthly volume (m³)', savMinCubes: 'Minimum 28-day cubes for comparison (my estimate, edit it)', savRejOld: 'Rejected quantity, baseline (m³)', savRejNew: 'Rejected quantity, new (m³)', savDiffTitle: 'Material difference per m³', savItem: 'Material', savOldQ: 'Baseline', savNewQ: 'New', savDelta: 'Diff',
  savCostTitle: 'Cost', savPerM3Old: 'Baseline cost/m³', savPerM3New: 'New cost/m³', savPerM3: 'Saving/m³', savMonthly: 'Monthly saving', savNeedPrices: 'Prices missing: enter them in the Cost screen', savRejTitle: 'Rejection (28-day cubes below required strength)', savRejDef: 'Definition used: a 28-day cube below the required mix strength. You have not defined your own rejection yet.', savSets: 'Sets', savCubes: 'Cubes', savBelow: 'Below required', savRate: 'Rate', savRejCost: 'Rejection cost', savRejSave: 'Rejection cost difference',
  savConfirmed: 'Saving confirmed by your data', savUnconfirmed: 'Saving not confirmed', savR_prices: 'Prices missing', savR_fewCubes: 'Few 28-day cubes, comparison not reliable', savR_ctlData: 'Not enough control-chart data for the new mix', savR_ctlPoor: 'New mix overall V is in the poor class', savR_ctlWorse: 'New mix V is worse than the baseline', savR_rejWorse: 'New mix rejection rate is higher', savNoMix: 'Need at least two mixes', savGradeMissing: 'Required mix strength not entered',
  savFields: { cement_kg: 'Cement (kg)', water_l: 'Water (L)', sand_kg: 'Sand (kg)', gravel1_kg: 'Gravel 1 (kg)', gravel2_kg: 'Gravel 2 (kg)', admixture_ml: 'Admixture (L)' }
};
if (typeof STR !== 'undefined') { Object.assign(STR.ar, X_AR); Object.assign(STR.en, X_EN); }

// ---------------- screens (browser only) ----------------
function xcfg() { return Object.assign({}, CTL_DEFAULTS, S.ctl || {}); }
function xback(main, to) { return '<div class="row-actions noprint" style="margin:0 0 12px"><button class="btn sec small" id="xBack">‹ ' + t('back') + '</button></div>'; }
function xbackBind(to) { const b = $('#xBack'); if (b) b.onclick = () => go(to || 'tools'); }
function xnum(id, v) { return '<input id="' + id + '" type="text" inputmode="decimal" value="' + esc(v == null ? '' : v) + '">'; }
function xval(id) { const r = parseNumStrict($('#' + id).value); return r.ok ? r.value : null; }

async function renderTools(main) {
  const items = [['savings', 'toolSav'], ['period', 'toolPeriod'], ['control', 'toolControl'], ['cost', 'toolCost'], ['labels', 'toolLabels'], ['wizard', 'toolWizard'], ['dose', 'toolDose'], ['trend', 'toolTrend'], ['monthly', 'toolMonthly']];
  let html = '<div class="card"><h2>' + t('tools') + '</h2>';
  items.forEach(i => { html += '<div class="list-item tap" data-x="' + i[0] + '"><div class="li-main"><div class="li-title">' + t(i[1]) + '</div></div><span>›</span></div>'; });
  main.innerHTML = html + '</div>';
  $$('[data-x]', main).forEach(el => el.onclick = () => go(el.dataset.x));
}

async function renderPeriod(main) {
  const [sets, specs, mixes] = await Promise.all([dbAll('sets'), dbAll('specimens'), dbAll('mixes')]);
  const st = XS.per || (XS.per = { mode: 'week', from: addDays(todayStr(), -6), to: todayStr() });
  const today = todayStr();
  let from = st.from, to = st.to;
  if (st.mode === 'week') { from = addDays(today, -6); to = today; }
  if (st.mode === 'month') { from = today.slice(0, 8) + '01'; to = today; }
  const r = periodReport(sets, specs, mixes, from, to, evalSet);
  let html = xback() + '<div class="card"><h2>' + t('toolPeriod') + '</h2><div class="note">' + t('periodNote') + '</div>'
    + '<div class="row-actions noprint"><button class="btn small ' + (st.mode === 'week' ? '' : 'sec') + '" data-m="week">' + t('perWeek') + '</button><button class="btn small ' + (st.mode === 'month' ? '' : 'sec') + '" data-m="month">' + t('perMonth') + '</button><button class="btn small ' + (st.mode === 'custom' ? '' : 'sec') + '" data-m="custom">' + t('perCustom') + '</button></div>'
    + (st.mode === 'custom' ? '<div class="grid2 noprint"><div><label>' + t('from') + '</label><input type="date" id="pFrom" value="' + from + '"></div><div><label>' + t('to') + '</label><input type="date" id="pTo" value="' + to + '"></div></div>' : '')
    + '<div class="note">' + bdiLtr(from + ' → ' + to) + '</div>'
    + '<div class="kpis">' + kpi(r.setsN, t('setsCount')) + kpi(r.avg28 != null ? fmtStrength(r.avg28) : '-', t('avg28n') + ' ' + strengthUnitLabel()) + kpi(r.failRate != null ? fmtNum(r.failRate, 0) + '%' : '-', t('failRate')) + '</div>'
    + '<div class="note">' + t('n28res') + ': ' + bdiLtr(r.n28) + ' · ' + t('evalSets') + ': ' + bdiLtr(r.evaluated) + ' · ' + t('failedSets') + ': ' + bdiLtr(r.failed) + '</div>'
    + '<h3>' + t('worstMix') + '</h3>';
  if (!r.worstMixes.length) html += '<div class="empty">' + t('noWorst') + '</div>';
  r.worstMixes.slice(0, 5).forEach(m => { html += '<div class="list-item"><div class="li-main"><div class="li-title">' + bdiAr(m.name) + '</div><div class="li-sub">' + t('failedSets') + ' ' + bdiLtr(m.failed + '/' + m.sets) + '</div></div></div>'; });
  html += '<div class="msg warn">' + verifNote() + ' ' + t('evalPrelim') + '</div>'
    + '<div class="row-actions noprint"><button class="btn" id="pPrint">' + t('print') + '</button></div></div>';
  main.innerHTML = html; xbackBind('tools');
  $$('[data-m]', main).forEach(b => b.onclick = () => { st.mode = b.dataset.m; renderPeriod(main); });
  if (st.mode === 'custom') { $('#pFrom').onchange = e => { st.from = e.target.value; renderPeriod(main); }; $('#pTo').onchange = e => { st.to = e.target.value; renderPeriod(main); }; }
  $('#pPrint').onclick = () => window.print();
}
const XS = {};

async function renderControl(main) {
  const [sets, specs, mixes] = await Promise.all([dbAll('sets'), dbAll('specimens'), dbAll('mixes')]);
  if (!mixes.length) { main.innerHTML = xback() + '<div class="card"><div class="empty">' + t('ctlNoMix') + '</div></div>'; xbackBind('tools'); return; }
  const cfg = xcfg();
  const sel = XS.ctlMix && mixes.find(m => m.id === XS.ctlMix) ? XS.ctlMix : mixes[0].id;
  const mixSets = sets.filter(s => s.mix_id === sel).sort((a, b) => a.date < b.date ? -1 : 1);
  const bySet = indexBy(specs, 'set_id');
  const batches = mixSets.map(s => (bySet.get(s.id) || []).filter(x => x.age_days === 28 && x.strength_mpa != null).map(x => x.strength_mpa));
  const cs = controlStats(batches, cfg);
  const grade = (i) => i == null ? '-' : t('ctlGrades')[i];
  const u = strengthUnitLabel();
  let html = xback() + '<div class="card"><h2>' + t('ctlTitle') + '</h2><div class="msg warn">' + t('indicative') + '</div><div class="note">' + t('ctlNote') + '</div>'
    + '<div class="note">' + t('ctlSrc') + ' · ' + t('ctlUnverified') + '</div>'
    + '<label>' + t('ctlMix') + '</label><select id="ctMix">' + mixes.map(m => '<option value="' + m.id + '"' + (m.id === sel ? ' selected' : '') + '>' + esc(m.name) + '</option>').join('') + '</select>'
    + '<div class="note">' + t('ctlHave') + ': ' + bdiLtr(cs.nResults) + ' ' + t('ctlResults') + ' · ' + bdiLtr(cs.nBatches) + ' ' + t('ctlBatches') + '</div>';
  if (!cs.enough) {
    html += '<div class="msg bad"><b>' + t('ctlNeed') + '</b>: ' + t('ctlNeedTxt') + ' ' + bdiLtr(cfg.minResults) + ' ' + t('ctlResults') + ' + ' + bdiLtr(cfg.minBatches) + ' ' + t('ctlBatches') + '</div>';
  }
  if (cs.mean != null) {
    html += '<div class="kpis">' + kpi(fmtStrength(cs.mean), t('ctlMean') + ' ' + u) + kpi(cs.sd != null ? fmtStrength(cs.sd) : '-', t('ctlSd') + ' ' + u) + kpi(cs.V != null ? fmtNum(cs.V, 1) + '%' : '-', 'V') + '</div>';
  }
  if (cs.enough) {
    html += '<div class="tbl"><table><tbody>'
      + '<tr><th>' + t('ctlV') + '</th><td class="n">' + bdiLtr(cs.V != null ? fmtNum(cs.V, 1) + '%' : '-') + '</td><td>' + grade(cs.cV) + '</td></tr>'
      + '<tr><th>' + t('ctlV1') + '</th><td class="n">' + bdiLtr(cs.V1 != null ? fmtNum(cs.V1, 1) + '%' : '-') + '</td><td>' + grade(cs.cV1) + '</td></tr>'
      + '<tr><th>' + t('ctlV2') + '</th><td class="n">' + bdiLtr(cs.V2 != null ? fmtNum(cs.V2, 1) + '%' : '-') + '</td><td>' + grade(cs.cV2) + '</td></tr></tbody></table></div>';
    if (cs.excluded) html += '<div class="note">' + bdiLtr(cs.excluded) + ' ' + t('ctlExcluded') + '</div>';
  }
  html += '<h3>' + t('ctlChart') + '</h3><canvas class="chart" id="ctChart" width="600" height="240"></canvas>'
    + '<h3>' + t('ctlLimits') + '</h3>';
  const row = (lab, key, arr) => '<div class="note">' + lab + '</div><div class="grid4">' + arr.map((v, i) => '<input id="ct_' + key + i + '" type="text" inputmode="decimal" value="' + esc(v) + '">').join('') + '</div>';
  html += row(t('ctlV'), 'o', cfg.overall) + row(t('ctlV1'), 'a', cfg.v1) + row(t('ctlV2'), 'b', cfg.v2)
    + '<div class="note">' + t('ctlMin') + '</div><div class="grid2"><div><label>' + t('ctlResults') + '</label>' + xnum('ct_minR', cfg.minResults) + '</div><div><label>' + t('ctlBatches') + '</label>' + xnum('ct_minB', cfg.minBatches) + '</div></div>'
    + '<div class="row-actions noprint"><button class="btn" id="ctSave">' + t('ctlSave') + '</button></div></div>';
  main.innerHTML = html; xbackBind('tools');
  $('#ctMix').onchange = e => { XS.ctlMix = e.target.value; renderControl(main); };
  $('#ctSave').onclick = () => {
    const rd = k => [0, 1, 2, 3].map(i => xval('ct_' + k + i));
    const o = rd('o'), a = rd('a'), b = rd('b'), mr = xval('ct_minR'), mb = xval('ct_minB');
    if ([o, a, b].some(x => x.some(v => v == null)) || mr == null || mb == null) { toast(t('fileBad')); return; }
    S.ctl = { overall: o, v1: a, v2: b, minResults: mr, minBatches: mb }; saveSettings(); toast(t('saved')); renderControl(main);
  };
  drawControlChart($('#ctChart'), cs);
}
function drawControlChart(cv, cs) {
  const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, pad = 34;
  const cs2 = getComputedStyle(document.documentElement), fg = cs2.getPropertyValue('--mut').trim() || '#64748b', accent = cs2.getPropertyValue('--accent').trim() || '#4f46e5';
  ctx.clearRect(0, 0, W, H);
  const pts = cs.means || [];
  if (!pts.length || cs.sd == null) { ctx.fillStyle = fg; ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('-', W / 2, H / 2); return; }
  const m = cs.mean, s = cs.sd;
  const lo = Math.min(m - 3 * s, Math.min.apply(null, pts)) - s * 0.3, hi = Math.max(m + 3 * s, Math.max.apply(null, pts)) + s * 0.3;
  const X = i => pad + (pts.length === 1 ? (W - 2 * pad) / 2 : i * (W - 2 * pad) / (pts.length - 1));
  const Y = v => H - pad - (v - lo) / (hi - lo) * (H - 2 * pad);
  const line = (v, col, dash, lab) => {
    ctx.strokeStyle = col; ctx.setLineDash(dash); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(pad, Y(v)); ctx.lineTo(W - pad, Y(v)); ctx.stroke();
    ctx.setLineDash([]); ctx.fillStyle = fg; ctx.font = '11px sans-serif'; ctx.textAlign = 'left'; ctx.fillText(lab + ' ' + fmtStrength(v), 4, Y(v) - 3);
  };
  line(m, '#16a34a', [], 'x̄'); line(m + 2 * s, '#f59e0b', [5, 4], '+2s'); line(m - 2 * s, '#f59e0b', [5, 4], '-2s'); line(m + 3 * s, '#dc2626', [3, 3], '+3s'); line(m - 3 * s, '#dc2626', [3, 3], '-3s');
  ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.beginPath(); pts.forEach((v, i) => { i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)); }); ctx.stroke();
  ctx.fillStyle = accent; pts.forEach((v, i) => { ctx.beginPath(); ctx.arc(X(i), Y(v), 4, 0, 7); ctx.fill(); });
}

async function renderCost(main) {
  const mixes = await dbAll('mixes');
  const C = S.costs || {};
  const cur = C.currency || '';
  let html = xback() + '<div class="card"><h2>' + t('costTitle') + '</h2><div class="note">' + t('costNote') + '</div>'
    + '<h3>' + t('costPrices') + '</h3><label>' + t('costCur') + '</label><input id="cCur" value="' + esc(cur) + '">';
  [['cement', 'costCement'], ['water', 'costWater'], ['sand', 'costSand'], ['gravel1', 'costG1'], ['gravel2', 'costG2'], ['admix', 'costAdmix'], ['extra', 'costExtra']].forEach(p => { html += '<label>' + t(p[1]) + '</label>' + xnum('c_' + p[0], C[p[0]]); });
  html += '<div class="row-actions noprint"><button class="btn" id="cSave">' + t('save') + '</button></div></div>';
  html += '<div class="card"><h2>' + t('costMixes') + '</h2>';
  if (!mixes.length) html += '<div class="empty">' + t('costNoMix') + '</div>';
  mixes.forEach(m => {
    const mc = mixCost(m, C);
    html += '<div class="list-item"><div class="li-main"><div class="li-title">' + bdiAr(m.name) + '</div><div class="li-sub">'
      + (mc.complete ? t('costTotalM3') + ': ' + bdiLtr(fmtNum(mc.total, 2) + ' ' + cur) + (C.extra != null ? ' · +' + bdiLtr(fmtNum(C.extra, 2)) : '') : '<span class="badge warn">' + t('costIncomplete') + ': ' + mc.missing.map(k => t(({ cement: 'costCement', water: 'costWater', sand: 'costSand', gravel1: 'costG1', gravel2: 'costG2', admix: 'costAdmix' })[k])).join('، ') + '</span>')
      + '</div></div></div>';
  });
  html += '<div class="note">' + t('costOnlyComplete') + '</div>';
  html += '<h3>' + t('costProd') + ' / ' + t('costWasteC') + '</h3><label>' + t('costMix') + '</label><select id="cpMix">' + mixes.map(m => '<option value="' + m.id + '">' + esc(m.name) + '</option>').join('') + '</select>'
    + '<label>' + t('costVol') + '</label>' + xnum('cpVol', '') + '<label>' + t('costWaste') + '</label>' + xnum('cpWaste', '') + '<div id="cpOut"></div></div>';
  main.innerHTML = html; xbackBind('tools');
  $('#cSave').onclick = () => {
    const nc = { currency: $('#cCur').value.trim() };
    ['cement', 'water', 'sand', 'gravel1', 'gravel2', 'admix', 'extra'].forEach(k => { const v = xval('c_' + k); if (v != null) nc[k] = v; });
    S.costs = nc; saveSettings(); toast(t('saved')); renderCost(main);
  };
  const calc = () => {
    const m = mixes.find(x => x.id === $('#cpMix').value); if (!m) return;
    const mc = mixCost(m, C), pc = productionCost(mc.total, mc.complete, C.extra || 0, xval('cpVol'), xval('cpWaste'));
    $('#cpOut').innerHTML = pc.perM3 == null ? '<div class="msg warn">' + t('costIncomplete') + '</div>'
      : '<div class="kpis">' + kpi(bdiLtr(fmtNum(pc.perM3, 2)), t('costPerM3') + ' ' + esc(cur)) + kpi(pc.production != null ? bdiLtr(fmtNum(pc.production, 0)) : '-', t('costProd')) + kpi(pc.waste != null ? bdiLtr(fmtNum(pc.waste, 0)) : '-', t('costWasteC')) + '</div>';
  };
  $$('#cpMix,#cpVol,#cpWaste', main).forEach(el => { el.oninput = calc; el.onchange = calc; }); calc();
}

async function renderLabels(main) {
  const [sets, specs] = await Promise.all([dbAll('sets'), dbAll('specimens')]);
  sets.sort((a, b) => (b.date + (b.created_at || '')).localeCompare(a.date + (a.created_at || '')));
  const withCubes = sets.find(x => labelsFor(x, specs, false).length);
  const st = XS.lb || (XS.lb = { set: (withCubes || sets[0]) ? (withCubes || sets[0]).id : '', open: true });
  if (!sets.find(s => s.id === st.set) && sets[0]) st.set = sets[0].id;
  const set = sets.find(s => s.id === st.set);
  let labs = set ? labelsFor(set, specs, st.open) : [];
  let fellBack = false;
  if (set && !labs.length && st.open) { labs = labelsFor(set, specs, false); fellBack = !!labs.length; }
  let html = xback() + '<div class="card noprint"><h2>' + t('lbTitle') + '</h2><div class="note">' + t('lbNote') + '</div>'
    + '<label>' + t('lbSet') + '</label><select id="lbSet">' + sets.map(s => '<option value="' + s.id + '"' + (s.id === st.set ? ' selected' : '') + '>' + esc(s.label) + ' · ' + esc(s.date) + '</option>').join('') + '</select>'
    + '<label style="display:block;margin-top:10px"><input type="checkbox" id="lbOpen"' + (st.open ? ' checked' : '') + '>' + t('lbOpen') + '</label>'
    + '<div class="row-actions"><button class="btn" id="lbPrint">' + t('lbPrint') + '</button></div></div>';
  const proj = set ? (set.project || '') : '';
  const inf = (S.labelInfo || {})[proj] || {};
  const fld = (k, lab) => '<div><label>' + lab + '</label><input type="text" data-lbf="' + k + '" value="' + esc(inf[k] || '') + '" maxlength="60"></div>';
  if (set) html = html.replace('<div class="row-actions"><button class="btn" id="lbPrint">', () => '<h3 style="margin:14px 0 4px">' + t('lbProjInfo') + ': ' + esc(proj || t('lbNoProj')) + '</h3><div class="note">' + t('lbProjNote') + '</div>' + fld('client', t('lbClient')) + fld('tech', t('lbTech')) + fld('cons', t('lbCons')) + '<div class="row-actions"><button class="btn" id="lbPrint">');
  const cards = ls => ls.map(l => {
    let svg = '';
    try { const q = qrcode(0, 'M'); q.addData(l.payload); q.make(); svg = q.createSvgTag({ cellSize: 3, margin: 1, scalable: true }); } catch (e) { svg = ''; }
    const row = (lab, v) => '<div class="lb-r"><span class="lb-k">' + lab + '</span><span class="lb-v">' + (v ? esc(v) : '&nbsp;') + '</span></div>';
    return '<div class="label"><div class="lb-qr">' + svg + '</div><div class="lb-txt"><b dir="ltr" class="lb-code">' + esc(l.code) + '</b>'
      + row(t('lbClient'), l.info.client) + row(t('lbPour'), l.date) + row(t('lbDue'), l.due) + row(t('lbTech'), l.info.tech) + row(t('lbCons'), l.info.cons) + '</div></div>';
  }).join('');
  if (fellBack) html += '<div class="msg info noprint">' + (S.lang === 'en' ? 'All cubes of this set are already crushed, so all cubes are shown.' : 'كل مكعبات العينة دي اتكسرت، فبنعرض كل المكعبات.') + '</div>';
  html += '<div class="labels-sheet">';
  if (!labs.length) html += '<div class="empty">' + t('lbNone') + '</div>';
  html += cards(labs);
  main.innerHTML = html + '</div>'; xbackBind('tools');
  $$('[data-lbf]', main).forEach(inp => {
    inp.oninput = () => {
      S.labelInfo = S.labelInfo || {}; const o = S.labelInfo[proj] = S.labelInfo[proj] || {};
      o[inp.dataset.lbf] = inp.value.trim(); saveSettings();
      $('.labels-sheet', main).innerHTML = cards(labs.map(l => Object.assign({}, l, { info: labelInfoFor(set) })));
    };
  });
  $('#lbSet').onchange = e => { st.set = e.target.value; EXTRA_VIEWS.labels(main); };
  $('#lbOpen').onchange = e => { st.open = e.target.checked; EXTRA_VIEWS.labels(main); };
  $('#lbPrint').onclick = () => window.print();
}

async function renderWizard(main) {
  const st = XS.wz || (XS.wz = { c: WIZ_CASES[0] });
  const notes = S.wizNotes || {};
  const chk = t('wzc_' + st.c);
  let html = xback() + '<div class="card"><h2>' + t('wzTitle') + '</h2><div class="msg warn">' + t('indicative') + '</div><div class="note">' + t('wzNote') + '</div>'
    + '<label>' + t('wzPick') + '</label><select id="wzSel">' + WIZ_CASES.map(c => '<option value="' + c + '"' + (c === st.c ? ' selected' : '') + '>' + t('wz_' + c) + '</option>').join('') + '</select>'
    + '<h3>' + t('wzChecks') + '</h3>' + (Array.isArray(chk) ? '<ul class="wz">' + chk.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '')
    + '<label>' + t('wzMyNotes') + '</label><textarea id="wzNote" rows="4" style="width:100%;margin-top:4px;padding:12px;border:1.5px solid var(--line);border-radius:13px;font:inherit;background:var(--card);color:var(--ink)">' + esc(notes[st.c] || '') + '</textarea>'
    + '<div class="row-actions"><button class="btn" id="wzSave">' + t('wzSave') + '</button><button class="btn sec" id="wzDose">' + t('toolDose') + '</button></div></div>';
  main.innerHTML = html; xbackBind('tools');
  $('#wzSel').onchange = e => { st.c = e.target.value; renderWizard(main); };
  $('#wzSave').onclick = () => { S.wizNotes = Object.assign({}, S.wizNotes, { [st.c]: $('#wzNote').value }); saveSettings(); toast(t('saved')); };
  $('#wzDose').onclick = () => go('dose');
}

async function renderDose(main) {
  const mixes = await dbAll('mixes');
  const prods = S.doseRanges || [];
  let html = xback() + '<div class="card"><h2>' + t('doseTitle') + '</h2><div class="msg warn">' + t('indicative') + '</div><div class="note">' + t('doseNote') + '</div>'
    + '<div class="note">' + t('doseSrc') + '</div>';
  if (!prods.length) html += '<div class="empty">' + t('doseNone') + '</div>';
  prods.forEach((p, i) => {
    html += '<div class="card" style="margin:10px 0"><b>' + bdiAr(p.name) + '</b> <span class="note">' + bdiLtr(p.min + ' - ' + p.max) + ' ' + (p.unit === 'Lm3' ? t('doseUnitLm3') : t('doseUnitMl100')) + '</span>'
      + '<label>' + t('doseEntered') + '</label>' + xnum('dsV' + i, '')
      + '<label>' + t('doseFromMix') + '</label><select id="dsM' + i + '"><option value="">-</option>' + mixes.map(m => '<option value="' + m.id + '">' + esc(m.name) + '</option>').join('') + '</select>'
      + '<div id="dsO' + i + '"></div><div class="row-actions"><button class="btn danger small" data-dsdel="' + i + '">' + t('del') + '</button></div></div>';
  });
  html += '<h3>' + t('doseAdd') + '</h3><label>' + t('doseName') + '</label><input id="dsName"><div class="grid2"><div><label>' + t('doseMin') + '</label>' + xnum('dsMin', '') + '</div><div><label>' + t('doseMax') + '</label>' + xnum('dsMax', '') + '</div></div>'
    + '<label>' + t('doseUnit') + '</label><select id="dsUnit"><option value="Lm3">' + t('doseUnitLm3') + '</option><option value="ml100">' + t('doseUnitMl100') + '</option></select>'
    + '<div class="row-actions"><button class="btn" id="dsAdd">' + t('doseAdd') + '</button></div></div>';
  main.innerHTML = html; xbackBind('tools');
  const msgs = { within: ['ok', 'doseWithin'], below: ['warn', 'doseBelow'], above: ['bad', 'doseAbove'], noRange: ['warn', 'doseNoRange'], noDose: ['info', 'doseNoDose'] };
  prods.forEach((p, i) => {
    const upd = () => {
      const mid = $('#dsM' + i).value; let dose = xval('dsV' + i);
      if (mid) { const d = mixDoseInUnit(mixes.find(m => m.id === mid), p.unit); if (d != null) { dose = d; $('#dsV' + i).value = fmtNum(d, 2); } }
      const r = doseCheck(p, dose), m = msgs[r];
      $('#dsO' + i).innerHTML = '<div class="msg ' + m[0] + '">' + t(m[1]) + '</div>';
    };
    $('#dsV' + i).oninput = () => { $('#dsM' + i).value = ''; upd(); }; $('#dsM' + i).onchange = upd; upd();
  });
  $$('[data-dsdel]', main).forEach(b => b.onclick = () => { S.doseRanges = prods.filter((_, i) => i !== +b.dataset.dsdel); saveSettings(); renderDose(main); });
  $('#dsAdd').onclick = () => {
    const name = $('#dsName').value.trim(), mn = xval('dsMin'), mx = xval('dsMax');
    if (!name || mn == null || mx == null || mn > mx) { toast(t('fileBad')); return; }
    S.doseRanges = prods.concat([{ name, min: mn, max: mx, unit: $('#dsUnit').value }]); saveSettings(); renderDose(main);
  };
}


async function renderSavings(main) {
  const [sets, specs, mixes] = await Promise.all([dbAll('sets'), dbAll('specimens'), dbAll('mixes')]);
  if (mixes.length < 2) { main.innerHTML = xback() + '<div class="card"><div class="empty">' + t('savNoMix') + '</div></div>'; xbackBind('tools'); return; }
  const st = XS.sav || (XS.sav = { a: mixes[0].id, b: mixes[1].id, change: '', vol: '', rA: '', rB: '', min: 30 });
  if (!mixes.find(m => m.id === st.a)) st.a = mixes[0].id; if (!mixes.find(m => m.id === st.b)) st.b = mixes[1].id;
  const mA = mixes.find(m => m.id === st.a), mB = mixes.find(m => m.id === st.b);
  const C = S.costs || {}, vol = parseNumStrict(String(st.vol)), rA = parseNumStrict(String(st.rA)), rB = parseNumStrict(String(st.rB)), minC = Math.max(1, parseInt(st.min, 10) || 30);
  const diff = mixDiff(mA, mB, C, C.extra, vol.ok ? vol.value : null);
  const gA = gradeMpa(mA), gB = gradeMpa(mB), chg = st.change || '';
  const rejA = rejectionStats(sets, specs, mA.id, gA, '', chg ? addDays(chg, -1) : ''), rejB = rejectionStats(sets, specs, mB.id, gB, chg, '');
  const bySet = indexBy(specs, 'set_id');
  const batchesOf = id => sets.filter(x => x.mix_id === id).map(x => (bySet.get(x.id) || []).filter(y => y.age_days === 28 && y.strength_mpa != null).map(y => y.strength_mpa));
  const cfg = xcfg(), cA = controlStats(batchesOf(mA.id), cfg), cB = controlStats(batchesOf(mB.id), cfg);
  const gate = savingGate(diff, rejA, rejB, cA, cB, minC);
  const cur = C.currency || '';
  const opt = id => mixes.map(m => '<option value="' + m.id + '"' + (m.id === id ? ' selected' : '') + '>' + esc(m.name) + '</option>').join('');
  let html = xback() + '<div class="card"><h2>' + t('savTitle') + '</h2><div class="msg warn">' + t('indicative') + '</div><div class="note">' + t('savNote') + '</div>'
    + '<label>' + t('savOld') + '</label><select id="svA">' + opt(st.a) + '</select><label>' + t('savNew') + '</label><select id="svB">' + opt(st.b) + '</select>'
    + '<div class="grid2"><div><label>' + t('savChange') + '</label><input type="date" id="svChg" value="' + esc(chg) + '"></div><div><label>' + t('savVol') + '</label>' + xnum('svVol', st.vol) + '</div></div>'
    + '<div class="grid2"><div><label>' + t('savRejOld') + '</label>' + xnum('svRA', st.rA) + '</div><div><label>' + t('savRejNew') + '</label>' + xnum('svRB', st.rB) + '</div></div>'
    + '<label>' + t('savMinCubes') + '</label>' + xnum('svMin', st.min) + '</div>';
  html += '<div class="card"><h3>' + t('savDiffTitle') + '</h3><div class="tbl"><table><thead><tr><th>' + t('savItem') + '</th><th class="n">' + t('savOldQ') + '</th><th class="n">' + t('savNewQ') + '</th><th class="n">' + t('savDelta') + '</th></tr></thead><tbody>'
    + diff.items.filter(i => i.old || i.now).map(i => '<tr><td>' + t('savFields')[i.field] + '</td><td class="n">' + bdiLtr(fmtNum(i.old, 1)) + '</td><td class="n">' + bdiLtr(fmtNum(i.now, 1)) + '</td><td class="n">' + bdiLtr((i.delta > 0 ? '+' : '') + fmtNum(i.delta, 1)) + '</td></tr>').join('') + '</tbody></table></div>';
  html += '<h3>' + t('savCostTitle') + '</h3>';
  if (!diff.complete) html += '<div class="msg warn">' + t('savNeedPrices') + '</div>';
  else html += '<div class="kpis">' + kpi(bdiLtr(fmtNum(diff.oldPerM3, 2)), t('savPerM3Old') + ' ' + esc(cur)) + kpi(bdiLtr(fmtNum(diff.newPerM3, 2)), t('savPerM3New') + ' ' + esc(cur)) + kpi(bdiLtr((diff.savePerM3 > 0 ? '+' : '') + fmtNum(diff.savePerM3, 2)), t('savPerM3') + ' ' + esc(cur)) + '</div>'
    + (diff.saveMonthly != null ? '<div class="note"><b>' + t('savMonthly') + ':</b> ' + bdiLtr(fmtNum(diff.saveMonthly, 0) + ' ' + cur) + '</div>' : '');
  html += '<h3>' + t('savRejTitle') + '</h3><div class="note">' + t('savRejDef') + '</div>';
  const rrow = (lab, r, g) => '<tr><td>' + lab + '</td><td class="n">' + bdiLtr(r.sets) + '</td><td class="n">' + bdiLtr(r.cubes) + '</td><td class="n">' + bdiLtr(r.below) + '</td><td class="n">' + (g == null ? t('savGradeMissing') : bdiLtr(r.rate != null ? fmtNum(r.rate, 1) + '%' : '-')) + '</td></tr>';
  html += '<div class="tbl"><table><thead><tr><th></th><th class="n">' + t('savSets') + '</th><th class="n">' + t('savCubes') + '</th><th class="n">' + t('savBelow') + '</th><th class="n">' + t('savRate') + '</th></tr></thead><tbody>' + rrow(t('savOldQ'), rejA, gA) + rrow(t('savNewQ'), rejB, gB) + '</tbody></table></div>';
  if (diff.complete && (rA.ok || rB.ok)) {
    const cA2 = rA.ok ? rA.value * diff.oldPerM3 : null, cB2 = rB.ok ? rB.value * diff.newPerM3 : null;
    html += '<div class="note">' + t('savRejCost') + ': ' + t('savOldQ') + ' ' + bdiLtr(cA2 != null ? fmtNum(cA2, 0) : '-') + ' · ' + t('savNewQ') + ' ' + bdiLtr(cB2 != null ? fmtNum(cB2, 0) : '-') + (cA2 != null && cB2 != null ? ' · ' + t('savRejSave') + ' ' + bdiLtr(fmtNum(cA2 - cB2, 0) + ' ' + cur) : '') + '</div>';
  }
  html += '<div class="msg ' + (gate.confirmed ? 'ok' : 'warn') + '"><b>' + (gate.confirmed ? t('savConfirmed') : t('savUnconfirmed')) + '</b>' + (gate.reasons.length ? '<br>' + gate.reasons.map(r => '• ' + t('savR_' + r)).join('<br>') : '') + '</div></div>';
  main.innerHTML = html; xbackBind('tools');
  const rd = () => { st.a = $('#svA').value; st.b = $('#svB').value; st.change = $('#svChg').value; st.vol = $('#svVol').value; st.rA = $('#svRA').value; st.rB = $('#svRB').value; st.min = $('#svMin').value; renderSavings(main); };
  $$('#svA,#svB,#svChg,#svVol,#svRA,#svRB,#svMin', main).forEach(el => el.onchange = rd);
}
const EXTRA_VIEWS = { savings: renderSavings, tools: renderTools, period: renderPeriod, control: renderControl, cost: renderCost, labels: renderLabels, wizard: renderWizard, dose: renderDose };

if (typeof module !== 'undefined') module.exports = { mixDiff, rejectionStats, savingGate, CTL_DEFAULTS, D2_FACTORS, controlStats, classIndex, periodReport, mixCost, productionCost, doseCheck, mixDoseInUnit, labelPayload, labelsFor, xMean, xSd };
