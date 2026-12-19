/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra Go - v2.16.0: code rules table (phase 1).
   Every rule below is either (a) settled from the ECP 203-2025 pages we hold, or (b) left out.
   No rule is added from memory. ACI 318 and SBC 304 stay locked until their code text is in hand. */
'use strict';

const CODE_TABLE = {
  ecp203: {
    id: 'ecp203',
    name: { ar: 'الكود المصري ECP 203-2025', en: 'Egyptian Code ECP 203-2025' },
    clause: { ar: 'بند ٨-٨', en: 'clause 8-8' },
    loaded: true,
    source: 'ECP 203-2025, clause 8-8, p.341 + table 8-2-c',
    rules: [
      { key: 'result', ar: 'نتيجة الاختبار = متوسط ٣ مكعبات من نفس الدفعة', en: 'A test result = average of 3 cubes from the same batch',
        limit: '3', unit: { ar: 'مكعب', en: 'cubes' }, clause: '8-8' },
      { key: 'outlier', ar: 'مكعب بانحراف أكبر من ٢٠٪ عن المتوسط يُستبعد ويُعاد حساب المتوسط', en: 'A cube more than 20% off the mean is discarded and the average recomputed',
        limit: '20', unit: { ar: '٪', en: '%' }, clause: '8-8' },
      { key: 'single', ar: 'مفيش نتيجة منفردة أقل من ٩٠٪ من fcu', en: 'No single result below 90% of fcu',
        limit: '0.90 × fcu', unit: { ar: 'نسبة', en: 'ratio' }, clause: '8-8' },
      { key: 'share', ar: 'النتائج الأقل من fcu ما تزيدش عن ٥٪ من كل الاختبارات', en: 'Results below fcu are no more than 5% of all tests',
        limit: '5', unit: { ar: '٪', en: '%' }, clause: '8-8' },
      { key: 'avg', ar: 'متوسط النتيجة مع اللي قبلها اتنين (نفس الدرجة ونفس المورد) مش أقل من fcu', en: 'Average of this result with the two before it (same grade, same supplier) is not below fcu',
        limit: '3 · 1.00 × fcu', unit: { ar: 'عدد · نسبة', en: 'count · ratio' }, clause: '8-8' },
      { key: 'sampling', ar: 'أول ٥٠ م³: ٦ مكعبات، وبعدها ٦ لكل ١٠٠ م³ إضافية أو جزء منها (نصها ٧ أيام ونصها ٢٨)', en: 'First 50 m³: 6 cubes, then 6 per additional 100 m³ or part (half at 7 days, half at 28)',
        limit: '6 / 50 m³ · 6 / 100 m³', unit: { ar: 'مكعب', en: 'cubes' }, clause: '8-2-c' }
    ]
  },
  aci318: { id: 'aci318', name: { ar: 'الكود الأمريكي ACI 318', en: 'American code ACI 318' }, clause: { ar: '', en: '' }, loaded: false, source: '', rules: [] },
  sbc304: { id: 'sbc304', name: { ar: 'الكود السعودي SBC 304', en: 'Saudi code SBC 304' }, clause: { ar: '', en: '' }, loaded: false, source: '', rules: [] }
};

function codeLang() { return (S && S.lang === 'en') ? 'en' : 'ar'; }
function activeCodeId() { return (S && S.codeId && CODE_TABLE[S.codeId]) ? S.codeId : 'ecp203'; }
function activeCode() { return CODE_TABLE[activeCodeId()]; }
function codeRef() {
  const c = activeCode(), L = codeLang();
  if (!c.loaded) return c.name[L] + ' - ' + t('codeLocked');
  return c.name[L] + ' - ' + c.clause[L];
}

/* the selector + the rules table, rendered inside the acceptance settings card */
function codesCardHtml() {
  const L = codeLang(), cur = activeCodeId();
  const opts = Object.keys(CODE_TABLE).map(id => {
    const c = CODE_TABLE[id];
    return '<option value="' + id + '"' + (id === cur ? ' selected' : '') + (c.loaded ? '' : ' data-locked="1"') + '>'
      + esc(c.name[L] + (c.loaded ? ' - ' + c.clause[L] : ' - ' + t('codeLocked'))) + '</option>';
  }).join('');
  const c = activeCode();
  let html = '<h3>' + t('codeTitle') + '</h3>'
    + '<label>' + t('codeLbl') + '</label><select id="codeSel">' + opts + '</select>';
  if (!c.loaded) {
    html += '<div class="msg warn">' + t('codeLockedNote') + '</div>';
  } else {
    html += '<div class="note">' + t('codeSrc') + ': ' + bdiLtr(c.source) + '</div>'
      + '<div class="msg warn">' + t('codeRefOnly') + '</div>'
      + '<div class="tbl"><table><thead><tr><th>' + t('codeRule') + '</th><th class="n">' + t('codeLimit') + '</th><th class="n">' + t('codeClause') + '</th></tr></thead><tbody>'
      + c.rules.map(r => '<tr><td>' + esc(r[L] || r.en) + '</td><td class="n">' + bdiLtr(r.limit + ' ' + (r.unit[L] || r.unit.en)) + '</td><td class="n">' + bdiLtr(r.clause) + '</td></tr>').join('')
      + '</tbody></table></div>'
      + '<div class="note">' + t('codeNotDone') + '</div>';
  }
  return html;
}
