/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra v2.14.0: yield by the measured unit weight - a card inside the calculator tab.
   Read-only: nothing is written to the database or the settings.
   Arithmetic only, from the same per-m3 weights the calculator already uses:
     mass per m3 = cement + sand + stones + water (+ external water) + admixtures
     volume produced per 1 m3 designed = mass per m3 / measured unit weight
   No acceptance verdict is claimed: the yield tolerance is the user's to apply. */
(function () {
  'use strict';
  const L = (a, e) => (S.lang === 'en' ? e : a);
  const n = v => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(x) ? x : null; };

  // same material fields calcBatch reads, in kg per 1 m3
  function massOf(m) {
    const parts = [];
    const add = (key, kg) => { const v = n(kg); if (v != null) parts.push({ key: key, kg: v }); };
    add('cement', m.cement_kg);
    add('sand', m.sand_kg);
    if (n(m.gravel1_kg) != null || n(m.gravel2_kg) != null) { add('gravel1', m.gravel1_kg); add('gravel2', m.gravel2_kg); }
    else add('gravel', m.gravel_kg);
    add('water', m.water_l);
    add('waterExt', m.water_ext_l);
    const a1 = n(m.admixture_ml); if (a1 != null) parts.push({ key: 'admix', kg: a1 }); // stored in litres; 1 L counted as 1 kg
    const a2 = n(m.admixture2_l); if (a2 != null) parts.push({ key: 'admix2', kg: a2 });
    return { parts: parts, total: parts.reduce((a, p) => a + p.kg, 0) };
  }

  function yieldOf(m, uwKgM3) {
    const mm = massOf(m);
    if (!(mm.total > 0) || !(uwKgM3 > 0)) return null;
    const vol = mm.total / uwKgM3;
    const cem = n(m.cement_kg), wat = n(m.water_l);
    return {
      parts: mm.parts, mass: mm.total, uw: uwKgM3, vol: vol, pct: vol * 100,
      cement: cem != null ? cem / vol : null,
      water: wat != null ? wat / vol : null
    };
  }

  function outHtml(m, uw, volStr) {
    const r = yieldOf(m, uw);
    if (!r) return '<div class="msg warn">' + L('اكتب وزن وحدة صحيح.', 'Enter a valid unit weight.') + '</div>';
    let h = '<h3>' + L('النتيجة', 'Result') + '</h3>'
      + '<div class="kpis">'
      + '<div class="kpi"><div class="big">' + fmtNum(r.pct, 1) + '</div><small>% ' + L('العائد', 'yield') + '</small></div>'
      + '<div class="kpi"><div class="big">' + fmtNum(r.vol, 3) + '</div><small>' + L('م³ منتجة لكل م³ مصممة', 'm³ produced per m³ designed') + '</small></div>'
      + '<div class="kpi"><div class="big">' + fmtNum(r.cement, 0) + '</div><small>' + L('أسمنت فعلي كجم/م³', 'actual cement kg/m³') + '</small></div>'
      + '</div>'
      + '<div class="tbl"><table><tbody>'
      + '<tr><th>' + L('كتلة المتر المكعب من الخلطة', 'Mix mass per m³') + '</th><td class="n">' + bdiLtr(fmtNum(r.mass, 1) + ' kg') + '</td></tr>'
      + '<tr><th>' + L('وزن الوحدة المقاس', 'Measured unit weight') + '</th><td class="n">' + bdiLtr(fmtNum(r.uw, 0) + ' kg/m³') + '</td></tr>'
      + '<tr><th>' + L('الحجم المنتج', 'Volume produced') + '</th><td class="n">' + bdiLtr(fmtNum(r.vol, 3) + ' m³') + '</td></tr>'
      + '<tr><th>' + L('الفرق عن ١٠٠٪', 'Difference from 100%') + '</th><td class="n">' + bdiLtr((r.pct >= 100 ? '+' : '') + fmtNum(r.pct - 100, 1) + ' %') + '</td></tr>'
      + (r.water != null ? '<tr><th>' + L('مية فعلية', 'Actual water') + '</th><td class="n">' + bdiLtr(fmtNum(r.water, 1) + ' L/m³') + '</td></tr>' : '')
      + '</tbody></table></div>';
    const v = n(volStr);
    if (v != null && v > 0) {
      const produced = v * r.vol;
      h += '<div class="tbl"><table><tbody>'
        + '<tr><th>' + L('المطلوب', 'Ordered') + '</th><td class="n">' + bdiLtr(fmtNum(v, 2) + ' m³') + '</td></tr>'
        + '<tr><th>' + L('المنتج فعلاً', 'Actually produced') + '</th><td class="n">' + bdiLtr(fmtNum(produced, 2) + ' m³') + '</td></tr>'
        + '<tr><th>' + L('الفرق', 'Difference') + '</th><td class="n">' + bdiLtr((produced - v >= 0 ? '+' : '') + fmtNum(produced - v, 2) + ' m³') + '</td></tr>'
        + '</tbody></table></div>';
    }
    h += '<details style="margin-top:6px"><summary class="note">' + L('تفصيل الكتلة', 'Mass breakdown') + '</summary><div class="tbl" style="margin-top:6px"><table><tbody>';
    r.parts.forEach(p => { h += '<tr><th>' + t(p.key) + '</th><td class="n">' + bdiLtr(fmtNum(p.kg, 1)) + '</td></tr>'; });
    h += '</tbody></table></div></details>';
    const vc = (typeof mixVolumeCheck === 'function') ? mixVolumeCheck(m, S.matSG) : null;
    if (vc && vc.total > 0) {
      h += '<div class="note">' + L('وزن الوحدة النظري من الكثافات النوعية المسجلة: ' + fmtNum(r.mass * 1000 / vc.total, 0) + ' كجم/م³.', 'Theoretical unit weight from the stored specific gravities: ' + fmtNum(r.mass * 1000 / vc.total, 0) + ' kg/m³.') + '</div>';
    }
    h += '<div class="note">' + L('الإضافة محسوبة بكثافة ١ (١ مل = ١ جم)، وأثرها في الكتلة أقل من ٠٫٥٪.', 'The admixture is counted at density 1 (1 ml = 1 g); its effect on the mass is under 0.5%.') + '</div>';
    return h;
  }

  function cardHtml(mixes) {
    const opts = mixes.map(m => '<option value="' + esc(m.id) + '">' + esc(m.name) + '</option>').join('');
    return '<div class="card"><h2>' + L('العائد بالوزن المقاس', 'Yield by measured unit weight') + '</h2>'
      + '<div class="msg info">' + L('حساب كتلة/حجم بس: كتلة المتر المكعب من أوزان الخلطة ÷ وزن الوحدة اللي قسته. مفيش حكم قبول هنا، والتسامح اللي بتحكم بيه تحدده أنت. مش بيتخزن أي حاجة.', 'Mass/volume arithmetic only: the mix mass per m³ divided by the unit weight you measured. No acceptance verdict here - the tolerance is yours. Nothing is stored.') + '</div>'
      + (mixes.length
        ? '<label>' + L('خلطة محفوظة', 'Saved mix') + '</label><select id="ylMix">' + opts + '</select>'
        : '<div class="msg warn">' + L('مفيش خلطات محفوظة.', 'No saved mixes.') + '</div>')
      + '<div class="grid2"><div><label>' + L('وزن الوحدة المقاس', 'Measured unit weight') + '</label><input id="ylUw" type="text" inputmode="decimal" placeholder="2.35"></div>'
      + '<div><label>' + L('الحجم المطلوب (م³) — اختياري', 'Ordered volume (m³) — optional') + '</label><input id="ylVol" type="text" inputmode="decimal" placeholder="12"></div></div>'
      + '<div class="note">' + L('اكتب وزن الوحدة كجم/لتر (مثال ٢٫٣٥) أو كجم/م³ (مثال ٢٣٥٠) — أي رقم أكبر من ١٠ بيتقرأ كجم/م³.', 'Enter the unit weight in kg/L (e.g. 2.35) or kg/m³ (e.g. 2350) - a value above 10 is read as kg/m³.') + '</div>'
      + '<div id="ylOut"></div></div>';
  }

  let lastUw = '', lastVol = '';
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
      const mixSel = card.querySelector('#ylMix'), uwIn = card.querySelector('#ylUw'), volIn = card.querySelector('#ylVol'), outEl = card.querySelector('#ylOut');
      if (!outEl) return;
      if (uwIn) uwIn.value = lastUw;
      if (volIn) volIn.value = lastVol;
      const upd = () => {
        lastUw = uwIn ? uwIn.value : ''; lastVol = volIn ? volIn.value : '';
        const m = mixes.find(x => x.id === (mixSel ? mixSel.value : ''));
        let uw = n(lastUw); if (uw != null && uw <= 10) uw = uw * 1000; // kg/L -> kg/m3; above 10 it is already kg/m3
        outEl.innerHTML = (!m || uw == null) ? '' : outHtml(m, uw, lastVol);
      };
      if (mixSel) mixSel.onchange = upd;
      if (uwIn) uwIn.oninput = upd;
      if (volIn) volIn.oninput = upd;
      upd();
    } catch (e) { console.warn('yield card', e); }
  };
})();
