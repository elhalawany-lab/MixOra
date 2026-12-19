/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra Go v2.3: group-summary layout (white cards, navy strip, KPI tiles, per-age cards,
   navy-header results table with status pill and photo thumbnails). Layout only. No DB change.
   Imported plant records carry set.unconfirmed / set.unconfirmed_fields and specimen.weight_g (extra fields). */
'use strict';
(function () {
  const st = document.createElement('style');
  st.textContent = [
    '.cl{background:#fff;color:#1f2226;border:1px solid #e3e0da;border-radius:18px;padding:0 0 14px;margin:12px 0;overflow:hidden;box-shadow:0 1px 3px rgba(15,23,42,.06)}',
    '.cl-strip{height:5px;background:#2b2e33;margin:0 0 12px}',
    '.cl-h{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:0 14px 10px}',
    '.cl-h h2{margin:0;font-size:19px;color:#2b2e33}.cl-sub{font-size:12px;color:#6b6f76}',
    '.cl-info{display:grid;grid-template-columns:1fr 1fr;gap:6px 14px;margin:0 12px 10px;border:1px solid #e3e0da;border-radius:14px;padding:10px 12px;font-size:13px}',
    '.cl-info div{display:flex;justify-content:space-between;gap:8px}.cl-info b{color:#1f2226}.cl-info span{color:#6b6f76}',
    '.cl-kpi{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 12px 10px}',
    '.cl-kpi div{background:#f1efeb;border-radius:14px;padding:10px;text-align:center}.cl-kpi span{display:block;font-size:12px;color:#6b6f76}.cl-kpi b{font-size:24px;color:#2b2e33}',
    '.cl-age{border:1px solid #e3e0da;border-radius:14px;margin:0 12px 10px;padding:10px 12px;border-inline-start:4px solid #f59e0b}',
    '.cl-age h4{margin:0 0 8px;font-size:15px;color:#2b2e33}',
    '.cl-age .g{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;text-align:center}.cl-age .g span{display:block;font-size:11px;color:#6b6f76}.cl-age .g b{font-size:15px}',
    '.cl-pill{display:inline-block;white-space:nowrap;border-radius:10px;padding:3px 10px;font-size:12px;font-weight:700}',
    '.cl-ok{background:#dcfce7;color:#166534}.cl-bad{background:#ffedd5;color:#9a3412}.cl-na{background:#e3e0da;color:#4f535a}.cl-unc{background:#fef3c7;color:#92400e}',
    '.cl-bar{margin-top:8px;border-radius:10px;padding:7px 10px;font-size:13px;font-weight:600}',
    '.cl-note{background:#f1efeb;border-radius:12px;margin:0 12px 10px;padding:8px 12px;font-size:12px;color:#4f535a}',
    '.cl-t{margin:0 12px;border:1px solid #e3e0da;border-radius:14px;overflow:hidden}',
    '.cl-t table{width:100%;border-collapse:collapse;font-size:13px}.cl-t th{background:#2b2e33;color:#fff;padding:9px 6px;font-weight:600;text-align:center}',
    '.cl-t td{padding:8px 6px;text-align:center;border-top:1px solid #f1efeb;background:#fff}.cl-t td:nth-child(3){background:#f5f3ef}',
    '.cl-th{width:44px;height:36px;object-fit:cover;border-radius:6px;border:1px solid #e3e0da;cursor:pointer}',
    '[data-theme=dark] .cl{background:#fff;color:#1f2226}'
  ].join('');
  document.head.appendChild(st);

  const T = {
    ar: { title: 'ملخص متابعة المجموعة', date: 'تاريخ الصب', project: 'المشروع', mix: 'الخلطة', target: 'المقاومة المستهدفة', count: 'عدد العينات', total: 'إجمالي العينات', crushed: 'تم الكسر', left: 'المتبقي',
      age: 'عمر', days: 'أيام', ageUnk: 'عمر غير مؤكد', avg: 'متوسط المقاومة', tgt: 'المقاومة المستهدفة', pct: 'النسبة من المقاومة المستهدفة', sample: 'رقم العينة', reading: 'القراءة', ver: 'نسبة التحقق', state: 'حالة العينة', photo: 'صورة', w: 'الوزن (جم)',
      ok: 'أعلى من هدف المجموعة (مبدئي)', bad: 'أقل من هدف المجموعة (مبدئي)', na: 'غير مقيّم', unc: 'غير مؤكد', note: 'مقارنة مبدئية برقم هدف المجموعة فقط. مش قبول ولا رفض للخرسانة، والحكم النهائي للمهندس.', uncNote: 'بيانات مستوردة من ورق المصنع: الحقول غير المقروءة تُركت فارغة وهذه المجموعة محتاجة تأكيد.', none: 'لا يوجد', tests: 'تفاصيل نتائج العينات' },
    en: { title: 'Group follow-up summary', date: 'Cast date', project: 'Project', mix: 'Mix', target: 'Target strength', count: 'Specimens', total: 'Total', crushed: 'Crushed', left: 'Remaining',
      age: 'Age', days: 'days', ageUnk: 'Age unconfirmed', avg: 'Average strength', tgt: 'Target strength', pct: '% of target', sample: 'Specimen', reading: 'Reading', ver: 'Verification', state: 'Status', photo: 'Photo', w: 'Weight (g)',
      ok: 'Above group target (preliminary)', bad: 'Below group target (preliminary)', na: 'Not evaluated', unc: 'Unconfirmed', note: 'Preliminary comparison with the group target number only. Not acceptance or rejection of the concrete; the final decision is the engineer\'s.', uncNote: 'Imported from plant sheets: unreadable fields were left empty and this group needs confirmation.', none: 'None', tests: 'Specimen results' }
  };
  const L = k => (T[S.lang === 'en' ? 'en' : 'ar'] || T.ar)[k];

  if (typeof specCode === 'function') {
    const oldCode = specCode;
    specCode = function (set, sp) { return sp && !sp.age_days ? set.label + '-?d-' + sp.n : oldCode(set, sp); };
  }

  const v23RenderSetDetail = renderSetDetail;
  renderSetDetail = async function (main, setId) {
    await v23RenderSetDetail(main, setId);
    try {
      const { set, mix, specs } = await setWithDetails(setId);
      if (!set || $('#v23Sum', main) || !$('#sdBack', main)) return;
      const g = (typeof gradeMpa === 'function') ? gradeMpa(mix) : null;
      const inc = specs.filter(sp => !sp.excluded); // v2.12.3: excluded cubes stay visible but are not counted
      const tested = inc.filter(s => s.strength_mpa != null);
      const groups = groupByAge(specs);
      const el = document.createElement('div'); el.className = 'cl'; el.id = 'v23Sum';
      let h = '<div class="cl-strip"></div><div class="cl-h"><h2>' + L('title') + '</h2><span class="cl-sub">' + bdiAr(set.label) + '</span></div>';
      h += '<div class="cl-info">'
        + '<div><span>' + L('date') + '</span><b>' + (set.date ? bdiLtr(set.date) : '-') + '</b></div>'
        + '<div><span>' + L('project') + '</span><b>' + (set.project ? bdiAr(set.project) : '-') + '</b></div>'
        + '<div><span>' + L('count') + '</span><b>' + inc.length + '</b></div>'
        + '<div><span>' + L('target') + '</span><b>' + (g ? bdiLtr(fmtStrength(g) + ' ' + strengthUnitLabel()) : '-') + '</b></div></div>';
      h += '<div class="cl-kpi"><div><span>' + L('total') + '</span><b>' + inc.length + '</b></div><div><span>' + L('crushed') + '</span><b>' + tested.length + '</b></div><div><span>' + L('left') + '</span><b>' + (inc.length - tested.length) + '</b></div></div>';
      if (set.unconfirmed) h += '<div class="cl-note"><span class="cl-pill cl-unc">' + L('unc') + '</span> ' + L('uncNote') + (set.unconfirmed_fields && set.unconfirmed_fields.length ? ' (' + esc(set.unconfirmed_fields.join(', ')) + ')' : '') + '</div>';
      Object.keys(groups).sort((a, b) => a - b).forEach(age => {
        const vals = groupStrengths(groups[age].filter(sp => !sp.excluded)); if (!vals.length) return;
        const a = avg(vals), pct = g ? Math.round(a / g * 100) : null;
        const ageNum = parseInt(age);
        h += '<div class="cl-age"><h4>' + (ageNum ? L('age') + ' ' + age + ' ' + L('days') : L('ageUnk')) + '</h4><div class="g">'
          + '<div><span>' + L('avg') + '</span><b>' + bdiLtr(fmtStrength(a) + ' ' + strengthUnitLabel()) + '</b></div>'
          + '<div><span>' + L('tgt') + '</span><b>' + (g ? bdiLtr(fmtStrength(g)) : '-') + '</b></div>'
          + '<div><span>' + L('pct') + '</span><b>' + (pct != null ? bdiLtr(pct + '%') : '-') + '</b></div></div>';
        if (g && ageNum >= 28) h += '<div class="cl-bar ' + (set.unconfirmed ? 'cl-na' : (a >= g ? 'cl-ok' : 'cl-bad')) + '">' + (a >= g ? '↑ ' + L('ok') : '↓ ' + L('bad')) + '</div>';
        else h += '<div class="cl-bar cl-na">' + L('na') + '</div>';
        h += '</div>';
      });
      h += '<div class="cl-note">ⓘ ' + L('note') + '</div>';
      h += '<div class="cl-h" style="padding-top:4px"><h3 style="margin:0;color:#2b2e33">' + L('tests') + ' (' + specs.length + ')</h3></div>';
      h += '<div class="cl-t"><table><thead><tr><th>' + L('sample') + '</th><th>' + L('reading') + ' (' + strengthUnitLabel() + ')</th><th>' + L('ver') + '</th><th>' + L('state') + '</th><th>' + L('photo') + '</th></tr></thead><tbody>';
      specs.forEach(sp => {
        const has = sp.strength_mpa != null, pc = has && g ? sp.strength_mpa / g * 100 : null;
        let pill = '<span class="cl-pill cl-na">' + L('na') + '</span>';
        if (has && g && sp.age_days >= 28) { const up = sp.strength_mpa >= g, cls = (set.unconfirmed || sp.unconfirmed) ? 'cl-na' : (up ? 'cl-ok' : 'cl-bad'); pill = '<span class="cl-pill ' + cls + '">' + (up ? '↑ ' + L('ok') : '↓ ' + L('bad')) + '</span>'; }
        h += '<tr><td><b>' + bdiLtr(String(sp.n).padStart(2, '0')) + '</b></td><td>' + (has ? bdiLtr(fmtStrength(sp.strength_mpa)) : '-') + '</td><td>' + (pc != null ? bdiLtr(pc.toFixed(1) + '%') : '-') + '</td><td>' + pill + '</td>'
          + '<td>' + (sp.photo ? '<img class="cl-th" data-v23ph="' + sp.id + '" src="' + sp.photo + '" alt="">' : '-') + '</td></tr>';
      });
      h += '</tbody></table></div>';
      el.innerHTML = h;
      const first = main.querySelector('.card');
      if (first && first.nextSibling) main.insertBefore(el, first.nextSibling); else main.appendChild(el);
      $$('[data-v23ph]', el).forEach(im => im.onclick = () => {
        const sp = specs.find(x => x.id === im.dataset.v23ph);
        const box = openModal('<div style="font-weight:700;margin-bottom:6px">' + L('photo') + ' ' + bdiLtr(String(sp.n).padStart(2, '0')) + ' · ' + bdiAr(set.label) + '</div><img class="ph-full" src="' + sp.photo + '" alt=""><div class="row-actions" style="margin-top:10px"><button class="btn sec small" id="v23X">' + (S.lang === 'en' ? 'Close' : 'إغلاق') + '</button></div>');
        $('#v23X', box).onclick = closeModal;
      });
    } catch (e) { console.error(e); }
  };
})();
