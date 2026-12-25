/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany. Proprietary. See LICENSE. */
/* v2.21.0: mix design by standard (ECP 203 / ACI 318 / BS EN 206) + material prices and cost per m3.
   Every number on the screen is either (a) taken from a published table cited below, or (b) entered by the
   user, or (c) an assumption shown as such. Nothing is invented silently. */
'use strict';
(function () {
  const L = (a, e) => (S.lang === 'en' ? e : a);
  const nm = (v, d) => (v == null || !isFinite(Number(v))) ? '-' : Number(v).toFixed(d == null ? 1 : d);
  // stress shows in kg/cm² first (the unit the app and the lab use), MPa second
  const KG = 10.1971621;
  const dual = mpa => (mpa == null || !isFinite(Number(mpa))) ? '-' : (Math.round(Number(mpa) * KG) + ' kg/cm² (' + Number(mpa).toFixed(1) + ' MPa)');

  // ---------- sources (the ones actually at hand) ----------
  const SRC = {
    aci211: { t: 'ACI 211.1 — جداول ماء الخلط ونسبة م/س وحجم الركام', u: 'https://concrete.union.edu/WtSINon.htm' },
    aci318: { t: 'ACI 318 §5.3.2.1 / Table 5.3.2.2 — fcr', u: 'https://www.nrmca.org/wp-content/uploads/2020/04/Tip2w.pdf' },
    en206: { t: 'EN 206:2013 — Table F.1 (حدود التعرض)', u: 'https://www.emccement.com/pdf/Table_F.1_EN_206_2014.pdf' },
    egypt: { t: 'محاضرة تصميم خلطات — كلية الهندسة (Fm = Fc + k·s)', u: 'https://feng.stafpu.bu.edu.eg/Civil%20Engineering/2429/crs-8630/Files/Lecture%201_Mix%20Design.pdf' }
  };

  // ---------- published tables ----------
  const SIZES = [9.5, 12.5, 19, 25, 37.5, 50, 75, 150];
  // ACI 211.1 Table 6.3.3 — mixing water kg/m3, non-air-entrained
  const WATER = [
    { lo: 25, hi: 50, v: [207, 199, 190, 179, 166, 154, 130, 113] },
    { lo: 75, hi: 100, v: [228, 216, 205, 193, 181, 169, 145, 124] },
    { lo: 150, hi: 175, v: [243, 228, 216, 202, 190, 178, 160, null] }
  ];
  const AIR = [3.0, 2.5, 2.0, 1.5, 1.0, 0.5, 0.3, 0.2]; // entrapped air %, same table
  // ACI 211.1 Table 6.3.4 — 28-day strength (MPa) vs w/c, non-air-entrained
  const WC = [[40, 0.42], [35, 0.47], [30, 0.54], [25, 0.61], [20, 0.69], [15, 0.79]];
  // ACI 211.1 Table 6.3.6 — dry-rodded coarse aggregate volume per unit volume of concrete, by FM
  const FM = [2.4, 2.6, 2.8, 3.0];
  const BAGG = [
    [0.50, 0.48, 0.46, 0.44], [0.59, 0.57, 0.55, 0.53], [0.66, 0.64, 0.62, 0.60], [0.71, 0.69, 0.67, 0.65],
    [0.75, 0.73, 0.71, 0.69], [0.78, 0.76, 0.74, 0.72], [0.82, 0.80, 0.78, 0.76], [0.87, 0.85, 0.83, 0.81]
  ];
  // EN 206:2013 Table F.1 — max w/c, min cement content kg/m3
  const EN206 = {
    X0: { wc: null, cem: null }, XC1: { wc: 0.65, cem: 260 }, XC2: { wc: 0.60, cem: 280 }, XC3: { wc: 0.55, cem: 280 },
    XC4: { wc: 0.50, cem: 300 }, XS1: { wc: 0.50, cem: 300 }, XS2: { wc: 0.45, cem: 320 }, XS3: { wc: 0.45, cem: 340 },
    XD1: { wc: 0.55, cem: 300 }, XD2: { wc: 0.55, cem: 300 }, XD3: { wc: 0.45, cem: 320 }, XF1: { wc: 0.55, cem: 300 },
    XF2: { wc: 0.55, cem: 300 }, XF3: { wc: 0.50, cem: 320 }, XF4: { wc: 0.45, cem: 340 }, XA1: { wc: 0.55, cem: 300 },
    XA2: { wc: 0.50, cem: 320 }, XA3: { wc: 0.45, cem: 360 }
  };
  // % of defectives -> k (Egyptian mix-design lecture table)
  const KD = [[1, 2.33], [2.5, 1.96], [5, 1.64], [10, 1.28]];

  // ---------- helpers ----------
  const num = v => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(x) ? x : null; };
  function lerp(x, x0, x1, y0, y1) { if (x1 === x0) return y0; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
  function interpWC(fcr) { // fcr -> w/c, linear between the published rows, clamped at the ends
    if (!isFinite(fcr)) return null;
    if (fcr >= WC[0][0]) return WC[0][1];
    if (fcr <= WC[WC.length - 1][0]) return WC[WC.length - 1][1];
    for (let i = 0; i < WC.length - 1; i++) {
      if (fcr <= WC[i][0] && fcr >= WC[i + 1][0]) return lerp(fcr, WC[i][0], WC[i + 1][0], WC[i][1], WC[i + 1][1]);
    }
    return null;
  }
  function waterFor(slump, sizeIdx) { // ACI 211.1 Table 6.3.3: the band that contains the slump
    for (const b of WATER) if (slump >= b.lo && slump <= b.hi) return b.v[sizeIdx];
    if (slump > 175) return null; // table stops at 175 mm
    return WATER[0].v[sizeIdx];
  }
  function baggFor(sizeIdx, fm) {
    const row = BAGG[sizeIdx]; if (!row) return null;
    if (fm <= FM[0]) return row[0];
    if (fm >= FM[FM.length - 1]) return row[row.length - 1];
    for (let i = 0; i < FM.length - 1; i++) if (fm <= FM[i + 1]) return lerp(fm, FM[i], FM[i + 1], row[i], row[i + 1]);
    return null;
  }
  function kFor(defect) { for (const r of KD) if (Math.abs(defect - r[0]) < 1e-9) return r[1]; return null; }

  // ---------- strength rules ----------
  function fcrFor(st) {
    const fc = num(st.fcu); if (fc == null) return null;
    if (st.std === 'ecp' || st.std === 'en') {
      const k = kFor(num(st.defect) || 5); const s = num(st.s);
      if (k == null || s == null) return null;
      return { fcr: fc + k * s, why: 'fcr = fcu + k·s = ' + nm(fc, 1) + ' + ' + nm(k, 2) + '×' + nm(s, 1) + ' = ' + nm(fc + k * s, 1) + ' MPa', src: 'egypt', clause: 'Fm = Fc + k·s · k من جدول نسبة النتائج الأقل من المميزة' };
    }
    // ACI 318 §5.3.2.1 with a known standard deviation, else Table 5.3.2.2
    const s = num(st.s);
    if (st.useS && s != null) {
      const a = fc + 1.34 * s;
      const b = fc <= 35 ? fc + 2.33 * s - 3.45 : 0.90 * fc + 2.33 * s;
      const fcr = Math.max(a, b);
      return { fcr, why: 'fcr = max(' + nm(fc, 1) + ' + 1.34×' + nm(s, 1) + ' = ' + nm(a, 1) + ' , ' + (fc <= 35 ? nm(fc, 1) + ' + 2.33×' + nm(s, 1) + ' − 3.45' : '0.90×' + nm(fc, 1) + ' + 2.33×' + nm(s, 1)) + ' = ' + nm(b, 1) + ') = ' + nm(fcr, 1) + ' MPa', src: 'aci318', clause: 'ACI 318 §5.3.2.1 — القيمة الأكبر للمعادلتين' };
    }
    const add = fc < 21 ? 7.0 : (fc <= 35 ? 8.5 : null);
    const fcr = add != null ? fc + add : 1.10 * fc + 5.0;
    return { fcr, why: add != null ? 'fcr = fcu + ' + nm(add, 1) + ' = ' + nm(fcr, 1) + ' MPa' : 'fcr = 1.10×fcu + 5.0 = ' + nm(fcr, 1) + ' MPa', src: 'aci318', clause: 'ACI 318 Table 5.3.2.2 — مفيش سجل انحراف معياري' };
  }

  // ---------- the mix itself ----------
  function compute(st) {
    const out = { steps: [], warn: [] };
    const fc = num(st.fcu), slump = num(st.slump), size = num(st.size), fm = num(st.fm);
    if (fc == null || slump == null || size == null) return out;
    const sizeIdx = SIZES.indexOf(size);
    if (sizeIdx < 0) return out;
    const f = fcrFor(st); if (!f) return out;
    out.fcr = f.fcr; out.steps.push({ k: 'fcr', t: 'المقاومة المتوسطة المطلوبة', v: dual(f.fcr), why: f.why, src: f.src, clause: f.clause });

    // w/c from strength, then durability caps
    let wc = interpWC(f.fcr);
    out.steps.push({ k: 'wc', t: 'نسبة الماء/الأسمنت من المقاومة', v: nm(wc, 3), why: 'من جدول ACI 211.1 (مقاومة 28 يوم ← م/س) بالاستيفاء عند ' + nm(f.fcr, 1) + ' MPa', src: 'aci211', clause: 'ACI 211.1 Table 6.3.4' });
    let capWc = null, minCem = null, capSrc = null, capClause = null;
    if (st.std !== 'aci' && st.expo && EN206[st.expo]) {
      capWc = EN206[st.expo].wc; minCem = EN206[st.expo].cem;
      capSrc = 'en206'; capClause = 'EN 206 Table F.1 — ' + st.expo;
      if (st.std === 'ecp') out.warn.push('حدود المتانة لفئة ' + st.expo + ' من EN 206 Table F.1 — جدول الكود المصري مش عندي، راجعه في نسختك.');
    } else if (st.std === 'aci' && st.expo && st.expo !== 'none') {
      capWc = st.expo === 'ft' ? 0.45 : 0.40; minCem = null;
      capSrc = 'aci211'; capClause = 'ACI 211.1 — أقصى م/س للتعرض الشديد';
    }
    if (capWc != null) {
      out.capWc = capWc;
      if (wc > capWc) { out.warn.push('الحد الأقصى للماء/الأسمنت من ' + (capClause || '') + ' = ' + nm(capWc, 2) + ' أصغر من قيمة المقاومة — استخدمنا الحد.'); wc = capWc; }
      out.steps.push({ k: 'wccap', t: 'حد المتانة للماء/الأسمنت', v: nm(capWc, 2), why: 'من جدول التعرض', src: capSrc, clause: capClause });
    }
    if (wc == null || wc <= 0) return out;
    out.wc = wc;

    const w = waterFor(slump, sizeIdx);
    if (w == null) { out.warn.push('جدول ماء الخلط بيقف عند هبوط 175 مم — دخّل الماء بنفسك.'); return out; }
    out.water = w;
    out.steps.push({ k: 'w', t: 'ماء الخلط', v: nm(w, 0) + ' kg/m³', why: 'هبوط ' + nm(slump, 0) + ' مم · أقصى مقاس ' + nm(size, 1) + ' مم', src: 'aci211', clause: 'ACI 211.1 Table 6.3.3' });
    out.air = AIR[sizeIdx];
    out.steps.push({ k: 'air', t: 'هواء محتجز', v: nm(AIR[sizeIdx], 1) + ' %', why: 'نفس الجدول (خرسانة غير مشبّعة بالهواء)', src: 'aci211', clause: 'ACI 211.1 Table 6.3.3' });

    let cem = w / wc;
    out.steps.push({ k: 'cem', t: 'الأسمنت', v: nm(cem, 0) + ' kg/m³', why: 'الأسمنت = الماء ÷ (ماء/أسمنت) = ' + nm(w, 0) + ' ÷ ' + nm(wc, 3), src: 'aci211', clause: 'خطوة الحساب — مفيش جدول' });
    if (minCem != null && cem < minCem) { out.warn.push('أقل أسمنت مسموح من ' + (capClause || '') + ' = ' + nm(minCem, 0) + ' kg/m³ — رفعناه للحد.'); cem = minCem; out.steps.push({ k: 'cemmin', t: 'أقل أسمنت للمتانة', v: nm(minCem, 0) + ' kg/m³', why: 'من جدول التعرض', src: capSrc, clause: capClause }); }
    out.cement = cem;

    const b = baggFor(sizeIdx, fm == null ? 2.6 : fm);
    const druw = num(st.druw);
    if (b == null || druw == null) return out;
    const g = b * druw;
    out.coarse = g;
    out.steps.push({ k: 'g', t: 'الركام الكبير (وزن)', v: nm(g, 0) + ' kg/m³', why: 'b = ' + nm(b, 3) + ' (مقاس ' + nm(size, 1) + ' مم · FM ' + nm(fm == null ? 2.6 : fm, 2) + ') × الوزن الحجمي ' + nm(druw, 0), src: 'aci211', clause: 'ACI 211.1 Table 6.3.6' });

    const sgc = num(st.sgc) || 3.15, sgs = num(st.sgs) || 2.65, sgg = num(st.sgg) || 2.68;
    const vAir = AIR[sizeIdx] / 100, vC = cem / (1000 * sgc), vW = w / 1000, vG = g / (1000 * sgg);
    const vF = 1 - (vC + vW + vAir + vG);
    if (vF <= 0) { out.warn.push('الحجوم زادت عن 1 م³ — راجع الأوزان النوعية.'); return out; }
    const fine = vF * 1000 * sgs;
    out.fine = fine;
    out.steps.push({ k: 'f', t: 'الركام الصغير (حجم مطلق)', v: nm(fine, 0) + ' kg/m³', why: 'حجم الرمل = 1 − (أسمنت ' + nm(vC, 4) + ' + ماء ' + nm(vW, 4) + ' + هواء ' + nm(vAir, 3) + ' + ركام ' + nm(vG, 4) + ') = ' + nm(vF, 4) + ' م³ × ' + nm(sgs, 2) + '×1000', src: 'aci211', clause: 'طريقة الحجم المطلق — ACI 211.1 §6.4' });

    out.total = cem + w + g + fine;
    out.density = out.total;
    out.ratios = '1 : ' + nm(fine / cem, 2) + ' : ' + nm(g / cem, 2) + '  (أسمنت : رمل : ركام)';
    return out;
  }

  // ---------- prices + cost ----------
  const PKEY = 'mixora-go-design';
  const PDEF = {
    cementPerTon: 4500, cementBasis: 'ton', sandPerM3: 350, gravelPerM3: 500, waterPerM3: 15,
    admixPerL: 45, admixDose: 1.0, sandBulk: 1600, gravelBulk: 1500, currency: 'ج.م'
  };
  function loadD() {
    let d = {};
    try { d = JSON.parse(localStorage.getItem(PKEY) || '{}') || {}; } catch (e) { d = {}; }
    return Object.assign({ std: 'ecp', fcu: 30, s: 5, defect: 5, useS: true, slump: 75, size: 19, fm: 2.6, expo: 'XC3', druw: 1600, sgc: 3.15, sgs: 2.65, sgg: 2.68 }, PDEF, d);
  }
  function saveD(d) { try { localStorage.setItem(PKEY, JSON.stringify(d)); } catch (e) {} }
  function cost(m, d) {
    const cur = d.currency || 'ج.م';
    const cCem = d.cementBasis === 'bag' ? (num(d.cementPerTon) / 50) * m.cement : (num(d.cementPerTon) / 1000) * m.cement;
    const cSand = (num(d.sandPerM3) / (num(d.sandBulk) || 1600)) * m.fine;
    const cGrav = (num(d.gravelPerM3) / (num(d.gravelBulk) || 1500)) * m.coarse;
    const cWater = (num(d.waterPerM3) / 1000) * m.water;
    const litres = m.cement * (num(d.admixDose) || 0) / 100;
    const cAdm = litres * (num(d.admixPerL) || 0);
    const rows = [
      { k: 'cement', t: L('أسمنت', 'Cement'), q: nm(m.cement, 0) + ' kg', c: cCem },
      { k: 'sand', t: L('رمل', 'Sand'), q: nm(m.fine, 0) + ' kg', c: cSand },
      { k: 'gravel', t: L('ركام كبير', 'Coarse agg.'), q: nm(m.coarse, 0) + ' kg', c: cGrav },
      { k: 'water', t: L('مياه', 'Water'), q: nm(m.water, 0) + ' kg', c: cWater },
      { k: 'admix', t: L('إضافات', 'Admixture'), q: nm(litres, 1) + ' L', c: cAdm }
    ];
    const total = rows.reduce((a, r) => a + (isFinite(r.c) ? r.c : 0), 0);
    return { rows, total, cur };
  }

  // ---------- UI ----------
  const EXPO_OPTS = ['none', 'XC1', 'XC2', 'XC3', 'XC4', 'XS1', 'XS2', 'XS3', 'XD1', 'XD2', 'XD3', 'XF1', 'XF2', 'XF3', 'XF4', 'XA1', 'XA2', 'XA3'];
  const STD_OPTS = [['ecp', 'ECP 203'], ['aci', 'ACI 318'], ['en', 'BS EN 206']];
  function sel(id, opts, val) { return '<select id="' + id + '">' + opts.map(o => '<option value="' + o[0] + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>'; }
  function fld(id, lbl, val, step, extra) { return '<div><label>' + lbl + '</label><input id="' + id + '" type="number" inputmode="decimal" step="' + (step || 'any') + '" value="' + esc(val == null ? '' : val) + '"' + (extra || '') + '></div>'; }
  // stress fields take and show kg/cm²; the MPa equivalent sits under the field
  function fldStress(id, lbl, mpa, dp) {
    const shown = mpa == null ? '' : (dp ? Number((mpa * KG).toFixed(dp)) : Math.round(mpa * KG));
    return '<div><label>' + lbl + ' (kg/cm²)</label><input id="' + id + '" type="number" inputmode="decimal" step="any" value="' + esc(shown) + '">'
      + '<div class="note" id="' + id + 'Mpa" dir="ltr" style="text-align:end">' + (mpa == null ? '' : '= ' + Number(mpa).toFixed(1) + ' MPa') + '</div></div>';
  }

  function renderDesign(main) {
    const d = loadD();
    const stdOpts = STD_OPTS;
    const sizeOpts = SIZES.map(s => [s, nm(s, 1) + ' mm']);
    let h = '<div class="card"><h2>' + L('تصميم خلطة', 'Mix design') + '</h2>'
      + '<div class="note">' + L('تصميم مبدئي — كل رقم بمصدره تحت.', 'Preliminary design — every number carries its source below.') + '</div>'
      + '<label>' + L('المعيار', 'Standard') + '</label>' + sel('mdStd', stdOpts, d.std)
      + '<div class="grid2">'
      + fldStress('mdFcu', L('المقاومة المميزة fcu', 'Characteristic strength fcu'), num(d.fcu))
      + fldStress('mdS', L('الانحراف المعياري s', 'Standard deviation s'), num(d.s), 1)
      + '</div>'
      + '<div class="grid2">'
      + '<div><label>' + L('نسبة النتائج الأقل من المميز %', 'Defectives %') + '</label>' + sel('mdDefect', [[1, '1%'], [2.5, '2.5%'], [5, '5%'], [10, '10%']], d.defect) + '</div>'
      + '<div><label>' + L('الهبوط المطلوب (mm)', 'Target slump (mm)') + '</label>' + sel('mdSlump', [[25, '25'], [50, '50'], [75, '75'], [100, '100'], [150, '150'], [175, '175']], d.slump) + '</div>'
      + '</div>'
      + '<div class="grid2">'
      + '<div><label>' + L('أقصى مقاس ركام', 'Max aggregate size') + '</label>' + sel('mdSize', sizeOpts, d.size) + '</div>'
      + '<div><label>' + L('فئة التعرض', 'Exposure class') + '</label>' + sel('mdExpo', EXPO_OPTS.map(x => [x, x === 'none' ? L('بدون', 'none') : x]), d.expo) + '</select>'.replace('</select>', '') + '</div>'
      + '</div>'
      + '<details><summary class="note" style="cursor:pointer">' + L('خواص المواد (إدخال منك)', 'Material properties (your input)') + '</summary>'
      + '<div class="grid2">'
      + fld('mdFm', L('معامل النعومة للرمل FM', 'Fine agg. FM'), d.fm, '0.1')
      + fld('mdDruw', L('الوزن الحجمي للركام (kg/m³)', 'Dry-rodded unit weight'), d.druw, '10')
      + fld('mdSgc', L('وزن نوعي — أسمنت', 'SG cement'), d.sgc, '0.01')
      + fld('mdSgs', L('وزن نوعي — رمل', 'SG sand'), d.sgs, '0.01')
      + fld('mdSgg', L('وزن نوعي — ركام كبير', 'SG coarse'), d.sgg, '0.01')
      + '</div></details></div>';
    h += '<div class="card" id="mdOut"></div><div class="card" id="mdSrc"></div>';
    h += '<div class="card"><h2>' + L('أسعار المواد والتكلفة', 'Materials and cost') + '</h2>'
      + '<div class="note">' + L('الأسعار بتتحفظ على الجهاز وبتحسب تكلفة المتر المكعب.', 'Prices are saved on the device and give cost per m³.') + '</div>'
      + '<div class="grid2">'
      + fld('mdPCem', L('سعر الأسمنت (ج.م / طن)', 'Cement price (EGP/ton)'), d.cementPerTon, '10')
      + '<div><label>' + L('أساس سعر الأسمنت', 'Cement price basis') + '</label>' + sel('mdCBasis', [['ton', L('بالطن', 'per ton')], ['bag', L('بالشيكارة 50 كجم', 'per 50 kg bag')]], d.cementBasis) + '</div>'
      + fld('mdPSand', L('سعر الرمل (ج.م / م³)', 'Sand (EGP/m³)'), d.sandPerM3, '5')
      + fld('mdPGrav', L('سعر الركام الكبير (ج.م / م³)', 'Coarse agg. (EGP/m³)'), d.gravelPerM3, '5')
      + fld('mdPWater', L('سعر المياه (ج.م / م³)', 'Water (EGP/m³)'), d.waterPerM3, '1')
      + fld('mdPAdm', L('سعر الإضافات (ج.م / لتر)', 'Admixture (EGP/L)'), d.admixPerL, '1')
      + fld('mdPDose', L('جرعة الإضافات (% من وزن الأسمنت)', 'Admixture dose (% of cement)'), d.admixDose, '0.1')
      + fld('mdPSandB', L('كثافة الرمل الظاهرية (kg/m³)', 'Sand bulk density'), d.sandBulk, '10')
      + fld('mdPGravB', L('كثافة الركام الظاهرية (kg/m³)', 'Coarse bulk density'), d.gravelBulk, '10')
      + '</div></div>';
    main.innerHTML = h;
    const ids = ['mdStd', 'mdFcu', 'mdS', 'mdDefect', 'mdSlump', 'mdSize', 'mdExpo', 'mdFm', 'mdDruw', 'mdSgc', 'mdSgs', 'mdSgg',
      'mdPCem', 'mdCBasis', 'mdPSand', 'mdPGrav', 'mdPWater', 'mdPAdm', 'mdPDose', 'mdPSandB', 'mdPGravB'];
    const read = () => {
      const d2 = loadD();
      const map = { mdStd: 'std', mdFcu: 'fcu', mdS: 's', mdDefect: 'defect', mdSlump: 'slump', mdSize: 'size', mdExpo: 'expo', mdFm: 'fm', mdDruw: 'druw', mdSgc: 'sgc', mdSgs: 'sgs', mdSgg: 'sgg', mdPCem: 'cementPerTon', mdCBasis: 'cementBasis', mdPSand: 'sandPerM3', mdPGrav: 'gravelPerM3', mdPWater: 'waterPerM3', mdPAdm: 'admixPerL', mdPDose: 'admixDose', mdPSandB: 'sandBulk', mdPGravB: 'gravelBulk' };
      const o = Object.assign({}, d2);
      Object.keys(map).forEach(k => { const el = document.getElementById(k); if (el) o[map[k]] = el.value; });
      o.fcu = num(o.fcu); o.s = num(o.s); o.slump = num(o.slump); o.fm = num(o.fm);
      // the two stress fields are typed in kg/cm²; the engine works in MPa
      if (o.fcu != null) o.fcu = o.fcu / KG;
      if (o.s != null) o.s = o.s / KG;
      return o;
    };
    const recalc = () => {
      const st = read(); saveD(st);
      const hint = (id, mpa) => { const el = document.getElementById(id + 'Mpa'); if (el) el.textContent = (mpa == null || !isFinite(mpa)) ? '' : '= ' + Number(mpa).toFixed(1) + ' MPa'; };
      hint('mdFcu', st.fcu); hint('mdS', st.s);
      const m = compute(st);
      const out = document.getElementById('mdOut'), src = document.getElementById('mdSrc');
      if (!m || m.cement == null) { out.innerHTML = '<h2>' + L('النتائج', 'Results') + '</h2><div class="msg warn">' + L('كمّل المعطيات المطلوبة.', 'Fill the required inputs.') + '</div>'; src.innerHTML = ''; return; }
      const c = cost(m, st);
      let o = '<h2>' + L('النتائج لكل م³', 'Results per m³') + '</h2><div class="kpis">'
        + '<div class="kpi"><div class="big">' + Math.round(m.fcr * KG) + '</div><small>fcr kg/cm² · ' + nm(m.fcr, 1) + ' MPa</small></div>'
        + '<div class="kpi"><div class="big">' + nm(m.wc, 3) + '</div><small>' + L('ماء/أسمنت', 'w/c') + '</small></div>'
        + '<div class="kpi"><div class="big">' + nm(m.cement, 0) + '</div><small>' + L('أسمنت kg', 'cement kg') + '</small></div></div>'
        + '<div class="tbl"><table><thead><tr><th>' + L('البند', 'Item') + '</th><th class="n">' + L('القيمة', 'Value') + '</th></tr></thead><tbody>'
        + [[L('fcr', 'fcr'), dual(m.fcr)], [L('أسمنت', 'Cement'), nm(m.cement, 0) + ' kg/m³'], [L('ماء', 'Water'), nm(m.water, 0) + ' kg/m³'],
          [L('ركام كبير', 'Coarse agg.'), nm(m.coarse, 0) + ' kg/m³'], [L('رمل', 'Fine agg.'), nm(m.fine, 0) + ' kg/m³'],
          [L('هواء محتجز', 'Entrapped air'), nm(m.air, 1) + ' %'], [L('الوزن الكلي', 'Total weight'), nm(m.total, 0) + ' kg/m³'],
          [L('النسب', 'Ratios'), m.ratios]].map(r => '<tr><td>' + r[0] + '</td><td class="n"><span dir="ltr">' + r[1] + '</span></td></tr>').join('')
        + '</tbody></table></div>';
      (m.warn || []).forEach(w => { o += '<div class="msg warn">' + w + '</div>'; });
      o += '<div class="msg info"><b>' + L('تكلفة المتر', 'Cost per m³') + ':</b> ' + nm(c.total, 0) + ' ' + c.cur + '</div>';
      out.innerHTML = o;
      let s2 = '<h2>' + L('من أين جاء كل رقم', 'Where each number comes from') + '</h2><div class="tbl"><table><thead><tr><th>' + L('الخطوة', 'Step') + '</th><th class="n">' + L('القيمة', 'Value') + '</th></tr></thead><tbody>';
      m.steps.forEach(x => { s2 += '<tr><td><b>' + x.t + '</b><div class="note">' + x.why + '<br><span dir="ltr">' + (x.clause || '') + '</span></div></td><td class="n"><span dir="ltr">' + x.v + '</span></td></tr>'; });
      s2 += '</tbody></table></div>';
      const used = {}; m.steps.forEach(x => { if (x.src && SRC[x.src]) used[x.src] = SRC[x.src]; });
      s2 += '<details><summary>' + L('المصادر', 'Sources') + '</summary><div class="note">'
        + Object.keys(used).map(k => '· ' + used[k].t + '<br><span dir="ltr">' + used[k].u + '</span>').join('<br>')
        + '<br>' + L('الوزن النوعي والوزن الحجمي ومعامل النعومة والأسعار إدخال منك.', 'SG, unit weights, FM and prices are your inputs.') + '</div></details>';
      src.innerHTML = s2;
      const cst = document.getElementById('mdCostOut');
      if (cst) cst.innerHTML = '<div class="tbl"><table><thead><tr><th>' + L('البند', 'Item') + '</th><th class="n">' + L('الكمية', 'Qty') + '</th><th class="n">' + L('التكلفة', 'Cost') + '</th></tr></thead><tbody>'
        + c.rows.map(r => '<tr><td>' + r.t + '</td><td class="n">' + r.q + '</td><td class="n">' + nm(r.c, 1) + '</td></tr>').join('')
        + '<tr><td><b>' + L('الإجمالي / م³', 'Total / m³') + '</b></td><td class="n"></td><td class="n"><b>' + nm(c.total, 1) + ' ' + c.cur + '</b></td></tr>'
        + '</tbody></table></div>';
    };
    const box = document.createElement('div'); box.id = 'mdCostOut'; main.appendChild(box);
    main.querySelectorAll('input,select').forEach(el => { el.oninput = recalc; el.onchange = recalc; });
    recalc();
  }
  EXTRA_VIEWS.design = renderDesign;

  // v2.21.1: seven tabs do not fit a 320-360 px phone. Keep five in the bar and put
  // «تصميم خلطة» and «التوقع» on the More screen instead.
  (function () {
    const origNav = window.renderNav;
    window.renderNav = function () {
      origNav();
      const nav = document.getElementById('bottomnav');
      if (!nav) return;
      ['predict', 'calc'].forEach(k => { const b = nav.querySelector('[data-tab="' + k + '"]'); if (b) b.remove(); });
      if (nav.querySelector('[data-tab="design"]')) return;
      const b = document.createElement('button');
      b.dataset.tab = 'design';
      if (VIEW.tab === 'design') b.className = 'on';
      b.innerHTML = '<span class="ico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16"/><path d="M6 20V9l6-5 6 5v11"/><path d="M10 20v-6h4v6"/></svg></span><span>' + L('تصميم', 'Design') + '</span>';
      b.onclick = () => go('design');
      const last = nav.lastElementChild;
      if (last) nav.insertBefore(b, last); else nav.appendChild(b);
    };
    const origMore = window.renderMore;
    window.renderMore = async function (main) {
      await origMore(main);
      if (!main || main.querySelector('#moCalc')) return;
      // v2.22: a short menu, then four rows. A section with no records is not shown at all;
      // a section that starts holding records appears on its own next time.
      const cnt = {};
      for (const t2 of ['ncrs', 'equipment', 'receiving', 'plants', 'moisture', 'pourlogs', 'pours']) {
        try { cnt[t2] = (await dbAll(t2)).length; } catch (e) { cnt[t2] = 0; }
      }
      let groq = false; try { groq = !!localStorage.getItem('mixora-go-groq-key'); } catch (e) {}
      const SKIP = [
        { re: /NCR|مطابقة/i, n: cnt.ncrs },
        { re: /معايرة/i, n: cnt.equipment },
        { re: /استلام/i, n: cnt.receiving },
        { re: /المحطات/i, n: cnt.plants },
        { re: /مية الخلطة/i, n: cnt.moisture },
        { re: /Groq|الذكاء/i, n: groq ? 1 : 0 }
      ];
      const menu = document.createElement('div');
      menu.className = 'card';
      menu.innerHTML = '<h2>' + L('المزيد', 'More') + '</h2>'
        + '<button class="btn block" id="moCalc" type="button" style="display:flex;width:100%">' + L('الحاسبة', 'Calculator') + '</button>'
        + '<button class="btn sec block" id="moPredict" type="button" style="display:flex;width:100%;margin-top:10px">' + L('توقع المقاومة', 'Strength prediction') + '</button>';
      const toolsBtn = main.querySelector('#moTools');
      if (toolsBtn) {
        const tb = toolsBtn, holder = tb.parentNode;
        tb.className = 'btn sec block';
        tb.style.marginTop = '10px'; tb.style.display = 'flex'; tb.style.width = '100%';
        menu.appendChild(tb);
        if (holder && !holder.children.length) holder.remove();
      }
      main.insertBefore(menu, main.firstChild);
      menu.querySelector('#moCalc').onclick = () => go('calc');
      menu.querySelector('#moPredict').onclick = () => go('predict');
      const GROUPS = [
        { k: 'data', t: L('البيانات', 'Data'), re: /مزامنة|احتياطي|استلام|محطات|شيت|صب|خلطات جاهزة/ },
        { k: 'q', t: L('الجودة', 'Quality'), re: /NCR|معايرة|مية|مطابقة|إضافة/ },
        { k: 'stats', t: L('المتابعة', 'Tracking'), re: /مؤشرات|تنبيهات|إنتاجية|الفنيين/ },
        { k: 'set', t: L('الإعدادات', 'Settings'), re: /شركات|إعدادات|Groq|الذكاء/ }
      ];
      const made = {};
      const mkGroup = g => {
        const det = document.createElement('details');
        det.className = 'card mdrow';
        det.innerHTML = '<summary>' + g.t + '</summary><div class="mdgroup"></div>';
        made[g.k] = det;
        return det.querySelector('.mdgroup');
      };
      const addSection = (box, title, node) => {
        const sec = document.createElement('div');
        sec.className = 'mdsec';
        if (title) { const h = document.createElement('h3'); h.textContent = title; sec.appendChild(h); }
        sec.appendChild(node);
        box.appendChild(sec);
      };
      Array.from(main.querySelectorAll(':scope > .card')).forEach(c => {
        if (c === menu) return;
        const h = c.querySelector('h2');
        if (!h) return;
        const title = h.textContent.trim();
        if (SKIP.some(x => x.re.test(title) && !x.n)) { c.remove(); return; }
        const g = GROUPS.find(x => x.re.test(title));
        h.remove();
        const note = c.querySelector('.note');
        if (note && note.textContent.trim().length > 60) note.remove();
        if (g) { const box = made[g.k] ? made[g.k].querySelector('.mdgroup') : mkGroup(g); addSection(box, title, c); }
        else {
          const det = document.createElement('details');
          det.className = 'card mdrow';
          const sum = document.createElement('summary'); sum.textContent = title;
          det.appendChild(sum);
          while (c.firstChild) det.appendChild(c.firstChild);
          c.replaceWith(det);
        }
      });
      // single-button cards with no title: filed by what the button does, hidden when the table is empty
      const route = t2 => /تنبيه/.test(t2) ? 'set' : (/Groq|الذكاء/.test(t2) ? 'set' : (/إنتاجية|الفنيين/.test(t2) ? 'stats' : null));
      Array.from(main.querySelectorAll(':scope > .card')).forEach(c => {
        if (c === menu || c.querySelector('h2')) return;
        const bs = c.querySelectorAll('button');
        if (bs.length !== 1) return;
        const b = bs[0], txt = b.textContent || '';
        if (SKIP.some(x => x.re.test(txt) && !x.n)) { c.remove(); return; }
        b.className = (b.className || '') + ' btn sec block';
        b.style.display = 'flex'; b.style.width = '100%'; b.style.marginTop = '10px';
        const k = route(txt);
        if (k && made[k]) { addSection(made[k].querySelector('.mdgroup'), txt.replace(/\s*\(.*\)\s*$/, ''), b); }
        else menu.appendChild(b);
        c.remove();
      });
      // one block for sync + backup instead of three
      ['data'].forEach(k => {
        if (!made[k]) return;
        const box = made[k].querySelector('.mdgroup');
        const secs = Array.from(box.querySelectorAll('.mdsec'));
        const pick = re => secs.find(s => re.test((s.querySelector('h3') || {}).textContent || ''));
        const sync = pick(/مزامنة/), bk = pick(/احتياطي/);
        if (sync && bk) {
          const h = document.createElement('h3'); h.textContent = L('مزامنة ونسخ احتياطي', 'Sync and backup');
          sync.querySelector('h3').replaceWith(h);
          const bh = bk.querySelector('h3'); if (bh) bh.remove();
          while (bk.firstChild) sync.appendChild(bk.firstChild);
          bk.remove();
        }
      });
      Object.keys(made).forEach(k => { if (made[k].querySelector('.mdgroup').children.length) main.appendChild(made[k]); });
      const ver = Array.from(main.querySelectorAll(':scope > .card')).find(c => !c.querySelector('h2') && c.querySelector('#appVer'));
      if (ver) main.appendChild(ver);
    };
  })();

  // v2.21.1: home stacked five blocks. Keep the due banner, the quick actions, the stats and the
  // due list; fold the backup card and the upcoming card into one collapsed row at the end.
  (function () {
    const origHome = window.renderHome;
    window.renderHome = async function (main) {
      await origHome(main);
      if (!main || main.querySelector('#hmMore')) return;
      const kids = Array.from(main.children);
      const isBk = el => (el.id && /BkCard|backup|hmBackup/i.test(el.id)) || (!!el.querySelector && !!el.querySelector('[id$="BkCard"], #hmBackup'));
      const h2 = c => ((c.querySelector && c.querySelector('h2')) || {}).textContent || '';
      const bk = kids.find(c => isBk(c));
      const up = kids.find(c => /قادم|upcoming/i.test(h2(c)) || (c.tagName === 'DETAILS' && /قادم/.test(c.textContent.slice(0, 40))));
      const targets = [bk, up].filter(Boolean);
      if (!targets.length) return;
      const det = document.createElement('details');
      det.className = 'card';
      det.id = 'hmMore';
      det.innerHTML = '<summary>' + L('النسخة الاحتياطية والقادم', 'Backup and upcoming') + '</summary>';
      targets.forEach(c => det.appendChild(c));
      main.appendChild(det);
    };
  })();

  window.MXDESIGN = { compute, cost, loadD, SRC, EN206, interpWC, waterFor, baggFor, fcrFor };
})();
