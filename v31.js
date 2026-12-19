/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra v2.17.0: mix temperature and slump loss - a card inside the calculator tab.
   Mix temperature: the weighted equation with 0.22 for aggregate and cement (the same equation
   sent on 8 Dec 2026), ice handled by its latent heat (80 kcal/kg).
   Slump loss: an estimate from time, ambient temperature, w/c and admixture dose, calibrated on
   one field case (9 Dec 2026: 19 cm -> 19 cm after 30 minutes). The coefficients are a starting
   calibration, not a code rule, and the card says so.
   The measured concrete temperature is always shown on its own, apart from the calculated one.
   A match verdict appears only when the user declares the component temperatures are recorded
   readings; on the pre-filled example the card says "worked example, not an independent check".
   The expected slump is labelled an unverified estimate; the measured loss is shown from the two
   slump readings when both are entered.
   Nothing is written to the database or to the settings; the default case sits in its own
   localStorage key (additive, never migrated). */
(function () {
  'use strict';
  const CASE_KEY = 'mixora-go-thermo-case';
  const L = (a, e) => (S.lang === 'en' ? e : a);
  const n = v => { const x = parseFloat(String(v == null ? '' : v).replace(/[\u0660-\u0669]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(',', '.')); return isFinite(x) ? x : null; };
  const GREY = '#6b6f76', DARK = '#2b2e33', GREEN = '#1a7f37', RED = '#b3261e';

  // the real pour of 9 Dec 2026: mix 300/400, measured concrete temperature 23 C, slump 19 cm -> 19 cm after 30 min
  const DEFAULT_CASE = {
    at: '2026-12-09', mix: '300/400',
    cement: 400, water: 195, sand: 700, g1: 600, g2: 500, admix: 9.5,
    ta: 21, tc: 36, tw: 21, moisture: 1.5, ice: 0,
    tamb: 22, tmeas: 23, slump0: 19, slump2: 19, minutes: 30, dose: 9.5,
    realTemps: false,
    note: 'real'
  };

  function loadCase() {
    try {
      const raw = JSON.parse(localStorage.getItem(CASE_KEY) || 'null');
      if (raw && typeof raw === 'object') return Object.assign({}, DEFAULT_CASE, raw);
    } catch (e) { /* keep the built-in case */ }
    return Object.assign({}, DEFAULT_CASE);
  }
  function saveCase(c) { try { localStorage.setItem(CASE_KEY, JSON.stringify(c)); } catch (e) { /* ignore */ } }

  // weighted mix temperature, 0.22 for aggregate and cement, water 1.0, ice latent heat 80
  function mixTemp(v) {
    const ma = (v.sand || 0) + (v.g1 || 0) + (v.g2 || 0);
    const mc = v.cement || 0, mw = v.water || 0, mice = v.ice || 0;
    const mwa = ma * (v.moisture || 0) / 100;          // water carried by the aggregate
    const free = Math.max(0, mw - mwa);                 // water added at the plant
    const num = 0.22 * ((v.ta || 0) * ma + (v.tc || 0) * mc) + (v.tw || 0) * free + (v.ta || 0) * mwa - 80 * mice;
    const den = 0.22 * (ma + mc) + mw + mice;
    if (!(den > 0)) return null;
    return { t: num / den, ma: ma, mwa: mwa, free: free, mice: mice };
  }

  // slump loss estimate: reference 0.2 cm per 30 min at the 9 Dec case, scaled by temperature, w/c and dose
  function slumpLoss(v, wc) {
    const t = Math.max(0, v.minutes || 0);
    const ft = 1 + 0.08 * Math.max(0, (v.tamb || 0) - 23) + 0.06 * Math.max(0, (v.tmeas || 0) - 23);
    const fw = 1 + 3 * Math.max(0, (wc || 0) - 0.49);
    const dose = v.dose > 0 ? v.dose : 9.5;
    const fd = Math.min(1.5, Math.max(0.5, Math.sqrt(9.5 / dose)));
    const loss = 0.2 * Math.pow(t / 30, 0.85) * ft * fw * fd;
    return { loss: loss, ft: ft, fw: fw, fd: fd };
  }

  // KPI with an explicit tone: grad = the app gradient (a checked calculation), dark = a measured
  // fact from the pour, grey = an estimate or a worked example.
  function kpiTone(big, small, tone) {
    const st = tone === 'grad' ? ''
      : 'background:none;-webkit-background-clip:border-box;background-clip:border-box;color:' + (tone === 'dark' ? DARK : GREY)
      + ';-webkit-text-fill-color:' + (tone === 'dark' ? DARK : GREY);
    return '<div class="kpi"><div class="big" style="' + st + '">' + big + '</div><small>' + small + '</small></div>';
  }

  function outHtml(v, mix) {
    const mt = mixTemp(v);
    if (!mt) return '';
    const wc = (v.cement > 0) ? (v.water / v.cement) : null;
    const sl = slumpLoss(v, wc);
    const diff = (v.tmeas != null) ? mt.t - v.tmeas : null;
    const s1 = (v.slump0 != null) ? Math.max(0, v.slump0 - sl.loss) : null;
    const mLoss = (v.slump0 != null && v.slump2 != null) ? (v.slump0 - v.slump2) : null;
    const real = !!v.realTemps;
    const mins = fmtNum(v.minutes, 0);
    const okT = diff != null && Math.abs(diff) <= 1.0;

    let h = '<div class="kpis" style="margin-top:10px">'
      + kpiTone(fmtNum(mt.t, 1) + ' °م', real ? L('حرارة الخلط المحسوبة', 'Calculated mix temperature') : L('محسوب بالمعادلة (مثال)', 'Calculated (worked example)'), real ? 'grad' : 'grey')
      + (v.tmeas != null
        ? kpiTone(fmtNum(v.tmeas, 1) + ' °م', L('المقاس في الصبة', 'Measured on the pour'), 'dark')
        : kpiTone('-', L('المقاس في الصبة', 'Measured on the pour'), 'grey'))
      + (mLoss != null
        ? kpiTone(bdiLtr(fmtNum(Math.abs(mLoss), 1) + ' ' + L('سم', 'cm')), L('الفقد المقاس', 'Measured loss'), 'dark')
        : (s1 != null
          ? kpiTone(bdiLtr(fmtNum(s1, 1) + ' ' + L('سم', 'cm')), L('الهبوط المتوقع بعد ' + mins + ' دقيقة — تقدير غير متحقق', 'Expected slump after ' + mins + ' min - unverified estimate'), 'grey')
          : kpiTone('-', L('الهبوط المتوقع — تقدير غير متحقق', 'Expected slump - unverified estimate'), 'grey')))
      + '</div>';

    let verdict;
    if (diff == null) verdict = '-';
    else if (!real) verdict = '<span style="color:' + GREY + '">' + L('مثال محسوب — مش تحقق مستقل', 'worked example - not an independent check') + '</span>';
    else if (okT) verdict = '<span style="color:' + GREEN + ';font-weight:700">' + L('مطابق (±١ °م)', 'matches (±1 °C)') + '</span>';
    else verdict = '<span style="color:' + RED + '">' + L('فرق أكبر من ١ °م — راجع حرارة المكونات', 'off by more than 1 °C - check the component temperatures') + '</span>';

    h += '<div class="tbl"><table><tbody>'
      + '<tr><th>' + L('المقاس في الصبة', 'Measured on the pour') + '</th><td class="n">' + (v.tmeas != null ? bdiLtr(fmtNum(v.tmeas, 1) + ' °م') : '-') + '</td></tr>'
      + '<tr><th>' + L('المحسوب بالمعادلة', 'Calculated') + '</th><td class="n">' + bdiLtr(fmtNum(mt.t, 1) + ' °م') + '</td></tr>'
      + '<tr><th>' + L('الفرق (محسوب − مقاس)', 'Difference (calculated - measured)') + '</th><td class="n">' + (diff == null ? '-' : bdiLtr((diff >= 0 ? '+' : '−') + fmtNum(Math.abs(diff), 1) + ' °م')) + '</td></tr>'
      + '<tr><th>' + L('حالة التحقق', 'Check status') + '</th><td class="n">' + verdict + '</td></tr>';
    if (mLoss != null) {
      h += '<tr><th>' + L('الفقد المقاس', 'Measured loss') + '</th><td class="n">'
        + bdiLtr(fmtNum(Math.abs(mLoss), 1) + ' ' + L('سم', 'cm')) + ' · '
        + L('الهبوط ', 'slump ') + bdiLtr(fmtNum(v.slump0, 1)) + ' ← ' + bdiLtr(fmtNum(v.slump2, 1)) + L(' بعد ' + mins + ' دقيقة', ' after ' + mins + ' min')
        + (mLoss < 0 ? ' (' + L('زيادة', 'increase') + ')' : '') + '</td></tr>';
    }
    h += '<tr><th>' + L('الفقد المحسوب — تقدير غير متحقق', 'Calculated loss - unverified estimate') + '</th><td class="n" style="color:' + GREY + '">' + bdiLtr(fmtNum(sl.loss, 2) + ' ' + L('سم', 'cm')) + '</td></tr>'
      + (s1 != null ? '<tr><th>' + L('الهبوط المتوقع بعد ' + mins + ' دقيقة — تقدير', 'Expected slump after ' + mins + ' min - estimate') + '</th><td class="n" style="color:' + GREY + '">' + bdiLtr(fmtNum(s1, 1) + ' ' + L('سم', 'cm')) + '</td></tr>' : '')
      + '<tr><th>' + L('مياه الركام', 'Aggregate water') + '</th><td class="n">' + bdiLtr(fmtNum(mt.mwa, 1) + ' kg') + '</td></tr>'
      + '<tr><th>' + L('مياه مضافة', 'Water added') + '</th><td class="n">' + bdiLtr(fmtNum(mt.free, 1) + ' L') + '</td></tr>'
      + '</tbody></table></div>';

    if (!real) h += '<div class="note">' + L('الأرقام المعبأة فوق تقديرية (حرارة الركام والأسمنت والمية مش متسجلة في الصبة)، فالمحسوب طلع قريب من ٢٣ لأنه متظبط عليها — ده مثال حساب مش تحقق. علامة «مطابق» بتظهر بس لما تفعّل خانة «القراءات مسجلة في الصبة».', 'The pre-filled component temperatures are estimates (they were not recorded for this pour), so the calculation lands near the measured 23 °C because it was set to - this is a worked example, not a check. The match verdict appears only when "readings recorded on the pour" is ticked.') + '</div>';
    h += '<div class="note">' + L('معاملات الهبوط: زمن × حرارة الجو × م/أ × الجرعة (مرجع: ٠٫٢ سم لكل ٣٠ دقيقة في حالة ٩ ديسمبر) — تقدير معايَر على حالة واحدة ومحتاج حالات أكتر.', 'Slump factors: time × ambient temperature × w/c × dose (reference: 0.2 cm per 30 min at the 9 Dec case) - an estimate calibrated on a single case.') + '</div>';
    h += '<div class="note">' + L('نوع الإضافة غير محدد — محسوبة كبلاستيسايزر/ريتاردر عام.', 'The admixture type is unknown - treated as a general plasticiser/retarder.') + '</div>';
    if (mix) h += '<div class="note">' + L('الخلطة من سجلك: ', 'Mix from your log: ') + esc(mix.name) + ' — ' + t('cement') + ' ' + bdiLtr(fmtNum(mix.cement_kg, 0)) + ' · ' + t('water') + ' ' + bdiLtr(fmtNum(mix.water_l, 0)) + ' · ' + t('sand') + ' ' + bdiLtr(fmtNum(mix.sand_kg, 0)) + ' · ' + t('gravel1') + ' ' + bdiLtr(fmtNum(mix.gravel1_kg, 0)) + ' · ' + t('gravel2') + ' ' + bdiLtr(fmtNum(mix.gravel2_kg, 0)) + ' · ' + t('admix') + ' ' + bdiLtr(fmtNum(mix.admixture_ml, 1)) + '</div>';
    return h;
  }

  function cardHtml(mixes) {
    const c = loadCase();
    const opts = mixes.map(m => '<option value="' + esc(m.id) + '"' + (m.name === c.mix ? ' selected' : '') + '>' + esc(m.name) + '</option>').join('');
    const fld = (id, lbl, val) => '<div><label>' + lbl + '</label><input id="' + id + '" type="text" inputmode="decimal" value="' + esc(String(val)) + '"></div>';
    return '<div class="card"><h2>' + L('حرارة الخلط وفقد الهبوط', 'Mix temperature and slump loss') + '</h2>'
      + '<div class="msg info">' + L('حرارة الخلط بالمعادلة الموزونة (٠٫٢٢ للركام والأسمنت، والثلج بحرارة انصهاره)، وفقد الهبوط تقدير من الزمن وحرارة الجو ونسبة م/أ والجرعة. الحالة الأساسية من صبة حقيقية بتاريخ ٩ ديسمبر ٢٠٢٦ — الخلطة 300/400، حرارة مقاسة ٢٣ °م، هبوط ١٩ سم فضل ١٩ بعد ٣٠ دقيقة.', 'Mix temperature by the weighted equation (0.22 for aggregate and cement, ice by its latent heat); slump loss estimated from time, ambient temperature, w/c and dose. The default case is a real pour dated 9 Dec 2026 - mix 300/400, measured 23 °C, slump 19 cm still 19 after 30 minutes.') + '</div>'
      + (mixes.length ? '<label>' + L('خلطة محفوظة', 'Saved mix') + '</label><select id="thMix">' + opts + '</select>' : '')
      + '<div class="grid2">'
      + fld('thTa', L('حرارة الركام °م', 'Aggregate temp °C'), c.ta)
      + fld('thTc', L('حرارة الأسمنت °م', 'Cement temp °C'), c.tc)
      + fld('thTw', L('حرارة المية °م', 'Water temp °C'), c.tw)
      + fld('thMo', L('رطوبة الركام ٪', 'Aggregate moisture %'), c.moisture)
      + fld('thIce', L('ثلج كجم/م³', 'Ice kg/m³'), c.ice)
      + fld('thAmb', L('حرارة الجو °م', 'Ambient temp °C'), c.tamb)
      + fld('thMeas', L('حرارة الخرسانة المقاسة °م', 'Measured concrete temp °C'), c.tmeas)
      + fld('thSl', L('الهبوط الابتدائي سم', 'Initial slump cm'), c.slump0)
      + fld('thSl2', L('الهبوط بعد المدة سم', 'Slump after the time cm'), (c.slump2 == null ? '' : c.slump2))
      + fld('thMin', L('الزمن (دقيقة)', 'Time (minutes)'), c.minutes)
      + fld('thDose', L('جرعة الإضافة لتر/م³', 'Admixture dose L/m³'), c.dose)
      + '</div>'
      + '<label class="rl-opt" style="margin-top:10px;display:block"><input type="checkbox" id="thReal"' + (c.realTemps ? ' checked' : '') + '> ' + L('حرارة الركام والأسمنت والمية ورطوبة الركام قراءات مسجلة في الصبة (مش تقديرية)', 'The aggregate, cement and water temperatures and the moisture are readings recorded on the pour (not estimates)') + '</label>'
      + '<div class="row-actions"><button class="btn sec small" id="thReset">' + L('حالة ٩ ديسمبر (300/400)', '9 Dec case (300/400)') + '</button></div>'
      + '<div id="thOut"></div></div>';
  }

  const orig = renderCalc;
  renderCalc = async function (main) {
    await orig(main);
    try {
      const mixes = await dbAll('mixes');
      mixes.sort((a, b) => String(a.name).localeCompare(String(b.name)));
      const wrap = document.createElement('div');
      wrap.innerHTML = cardHtml(mixes);
      const card = wrap.firstElementChild;
      if (!card) return;
      main.insertBefore(card, main.children[1] || null);
      const mixSel = card.querySelector('#thMix'), outEl = card.querySelector('#thOut'), realEl = card.querySelector('#thReal');
      if (!outEl) return;
      const ids = ['thTa', 'thTc', 'thTw', 'thMo', 'thIce', 'thAmb', 'thMeas', 'thSl', 'thSl2', 'thMin', 'thDose'];
      const read = () => ({
        ta: n(card.querySelector('#thTa').value), tc: n(card.querySelector('#thTc').value),
        tw: n(card.querySelector('#thTw').value), moisture: n(card.querySelector('#thMo').value) || 0,
        ice: n(card.querySelector('#thIce').value) || 0, tamb: n(card.querySelector('#thAmb').value),
        tmeas: n(card.querySelector('#thMeas').value), slump0: n(card.querySelector('#thSl').value),
        slump2: n(card.querySelector('#thSl2').value),
        minutes: n(card.querySelector('#thMin').value) || 0, dose: n(card.querySelector('#thDose').value) || 9.5,
        realTemps: !!(realEl && realEl.checked)
      });
      const upd = () => {
        const mix = mixes.find(x => x.id === (mixSel ? mixSel.value : ''));
        const v = read();
        if (mix) { v.cement = n(mix.cement_kg); v.water = n(mix.water_l); v.sand = n(mix.sand_kg); v.g1 = n(mix.gravel1_kg); v.g2 = n(mix.gravel2_kg); }
        else Object.assign(v, { cement: DEFAULT_CASE.cement, water: DEFAULT_CASE.water, sand: DEFAULT_CASE.sand, g1: DEFAULT_CASE.g1, g2: DEFAULT_CASE.g2 });
        outEl.innerHTML = outHtml(v, mix);
        saveCase(Object.assign({ mix: mix ? mix.name : '' }, v));
      };
      ids.forEach(id => { const el = card.querySelector('#' + id); if (el) el.oninput = upd; });
      if (realEl) realEl.onchange = upd;
      if (mixSel) mixSel.onchange = upd;
      const rs = card.querySelector('#thReset');
      if (rs) rs.onclick = () => {
        const c = DEFAULT_CASE;
        const set = (id, val) => { const el = card.querySelector('#' + id); if (el) el.value = String(val); };
        set('thTa', c.ta); set('thTc', c.tc); set('thTw', c.tw); set('thMo', c.moisture); set('thIce', c.ice);
        set('thAmb', c.tamb); set('thMeas', c.tmeas); set('thSl', c.slump0); set('thSl2', c.slump2); set('thMin', c.minutes); set('thDose', c.dose);
        if (realEl) realEl.checked = !!c.realTemps;
        if (mixSel) { const m = mixes.find(x => x.name === c.mix); if (m) mixSel.value = m.id; }
        upd();
      };
      upd();
    } catch (e) { console.warn('thermo card', e); }
  };
})();
