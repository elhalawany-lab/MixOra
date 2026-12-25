/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra Go - standalone mobile PWA. Part 7 of 11: mixes list, mix form, run sheet. Split out of app.js in v2.14.0; same code, same order. */
'use strict';
async function renderMixes(main) {
  const [mixes, specs, sets] = await Promise.all([dbAll('mixes'), dbAll('specimens'), dbAll('sets')]);
  mixes.sort((a, b) => a.name.localeCompare(b.name));
  let html = '<div class="row-actions" style="margin:0 0 12px"><button class="btn" id="mxNew">' + t('newMix') + '</button></div>';
  if (!mixes.length) html += '<div class="empty"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6"/><path d="M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/></svg><br>' + t('noData') + '<br>' + t('tapNew') + '</div>';
  mixes.forEach(m => {
    const g = gradeMpa(m);
    const setIds = sets.filter(s => s.mix_id === m.id).map(s => s.id);
    const v28 = specs.filter(sp => setIds.includes(sp.set_id) && sp.age_days === 28 && sp.strength_mpa != null).map(sp => sp.strength_mpa);
    html += '<div class="list-item"><div class="li-main"><div class="li-title">' + bdiAr(m.name) + (m.rev ? ' <span class="badge mut">' + t('mixRev') + ' ' + bdiAr(m.rev) + '</span>' : '') + (g ? ' <span class="badge info">' + bdiLtr(fmtNum(g, 1)) + ' MPa</span>' : '') + '</div>'
      + '<div class="li-sub">w/c ' + esc(m.wc || '-') + ' · ' + esc(m.cement_kg || '-') + ' kg'
      + (() => {
          const L2 = (a2, e2) => (S.lang === 'en' ? e2 : a2);
          const vc = mixVolumeCheck(m, S.matSG);
          const iss = mixIssues(m, mixes), all = iss.stop.concat(iss.warn);
          let s2 = vc ? ' · ' + t('volCheck') + ' <bdi dir="ltr">' + fmtNum(vc.shown != null ? vc.shown : vc.totalWithAir, 0) + ' L</bdi>' : '';
          if (all.length) s2 += ' <span class="badge warn">' + esc(t('volBad') + ': ' + all[0].short + (all.length > 1 ? ' +' + (all.length - 1) + ' ' + L2('تاني', 'more') : '')) + '</span>';
          else if (vc) s2 += ' <span class="badge ok">' + t('volOk') + '</span>';
          return s2;
        })()
      + (m.gravel1_kg != null || m.gravel2_kg != null ? ' · سن1 ' + esc(m.gravel1_kg ?? 0) + ' + سن2 ' + esc(m.gravel2_kg ?? 0) : '')
      + (v28.length ? ' · 28d ' + bdiLtr(fmtStrength(avg(v28)) + ' ' + strengthUnitLabel()) + ' (' + v28.length + ')' : '') + '</div>'
      + '<div class="row-actions"><button class="btn sec small" data-edit="' + m.id + '">' + t('edit') + '</button><button class="btn danger small" data-del="' + m.id + '">' + t('del') + '</button></div></div></div>';
  });
  main.innerHTML = html;
  $('#mxNew').onclick = () => mixForm();
  $$('[data-edit]', main).forEach(b => b.onclick = () => mixForm(mixes.find(m => m.id === b.dataset.edit)));
  // v2.23: مسح خلطة عليها عينات مش بيمسح العينات — بنوقّف ونقول العدد قبل الحذف
  $$('[data-del]', main).forEach(b => b.onclick = async () => {
    const id = b.dataset.del, ar = S.lang !== 'en';
    const mix = mixes.find(m => m.id === id) || {};
    const linked = (await dbAll('sets')).filter(s => s.mix_id === id);
    if (!linked.length) {
      if (await confirmDlg(t('confirmDelete'))) { await dbDel('mixes', id); toast(t('deleted')); render(); }
      return;
    }
    const ids = new Set(linked.map(s => s.id));
    const sp = (await dbAll('specimens')).filter(x => ids.has(x.set_id)).length;
    const nm = esc(mix.name || id);
    const box = openModal('<h3>' + (ar ? 'الخلطة دي عليها بيانات' : 'This mix has data') + '</h3>'
      + '<div class="note">' + (ar
        ? 'الخلطة «' + nm + '» عليها <b>' + linked.length + '</b> عينة و<b>' + sp + '</b> مكعب. مسح الخلطة <b>مش</b> بيمسح العينات — هتفضل موجودة من غير خلطة، والتحليل هيقول عليها «من غير رتبة».'
        : 'Mix "' + nm + '" has <b>' + linked.length + '</b> set(s) and <b>' + sp + '</b> cube(s). Deleting the mix does <b>not</b> delete them - they stay without a mix and the diagnosis reports "no grade".') + '</div>'
      + '<div class="row-actions"><button class="btn sec" id="mxDelNo">' + t('cancel') + '</button><button class="btn danger" id="mxDelOnly">' + (ar ? 'امسح الخلطة بس' : 'Delete the mix only') + '</button></div>');
    $('#mxDelNo', box).onclick = closeModal;
    $('#mxDelOnly', box).onclick = async () => { closeModal(); await dbDel('mixes', id); toast((ar ? 'اتمسحت الخلطة — ال' : 'Mix deleted - ') + linked.length + (ar ? ' عينة باقية زي ما هي' : ' set(s) kept')); render(); };
  });
}
// w/c is always derived from total water (mix + external) over cement - one formula for the live field and the save path.
// null (not NaN, not 0) when cement is missing or not > 0, or when the mix water is empty.
function mixWc(cemR, watR, extR) {
  const c = cemR && cemR.ok ? cemR.value : null;
  const w = watR && watR.ok ? watR.value : null;
  const e = extR && extR.ok ? extR.value : 0;
  return (c != null && c > 0 && w != null) ? Math.round(((w + e) / c) * 10000) / 10000 : null;
}
// v2.17.4: فحص قبل الحفظ — كل سبب ليه شكل قصير للقايمة ونص كامل للصندوق.
// مفيش حدود كود مخترعة هنا: الحدود الوحيدة استحالة منطقية (صفر/سالب/مفيش ركام)
// أو مقارنة بخلطات المستخدم المحفوظة نفسها، ومكتوب في التنبيه إنها مقارنة مش حد كود.
function mixIssues(rec, mixes) {
  const L = (a2, e2) => (S.lang === 'en' ? e2 : a2);
  const stop = [], warn = [];
  const push = (arr, short, full) => arr.push({ short: short, full: full });
  const num = v => (v == null || v === '' || !isFinite(Number(v))) ? null : Number(v);
  const c = num(rec.cement_kg), w = num(rec.water_l), we = num(rec.water_ext_l) || 0;
  const sand = num(rec.sand_kg), g1 = num(rec.gravel1_kg) || 0, g2 = num(rec.gravel2_kg) || 0;
  const grade = num(rec.grade);
  const negs = [['الأسمنت', 'cement', c], ['المية', 'water', w], ['الرمل', 'sand', sand], ['سن ١', 'stone 1', num(rec.gravel1_kg)], ['سن ٢', 'stone 2', num(rec.gravel2_kg)], ['المضاف', 'admixture', num(rec.admixture_ml)]].filter(x => x[2] != null && x[2] < 0);
  if (negs.length) push(stop, L('أرقام بالسالب', 'negative numbers'), L('في أرقام بالسالب: ', 'Negative numbers: ') + negs.map(x => L(x[0], x[1])).join(L('، ', ', ')) + '.');
  if (c == null || c <= 0) push(stop, L('مفيش أسمنت', 'no cement'), L('مفيش أسمنت في الخلطة — من غير أسمنت دي مش خلطة.', 'No cement in the mix - without cement this is not a mix.'));
  if ((w == null || w <= 0) && we <= 0) push(stop, L('مفيش مية', 'no water'), L('مفيش مية خلط ولا مية خارجية.', 'No mixing water and no external water.'));
  if ((sand == null || sand <= 0) && g1 <= 0 && g2 <= 0) push(stop, L('مفيش ركام', 'no aggregate'), L('مفيش ركام خالص — الرمل والسن كلهم صفر.', 'No aggregate at all - sand and stone are all zero.'));
  if (grade == null || grade <= 0) push(stop, L('الرتبة صفر', 'grade zero'), L('الرتبة المستهدفة فاضية أو صفر.', 'The target grade is empty or zero.'));
  try {
    const vc = mixVolumeCheck(rec, S.matSG);
    if (vc && !vc.ok) {
      const sh = (vc.shown != null) ? vc.shown : Math.round(vc.totalWithAir), d = sh - 1000;
      push(warn, L('حجم الخلطة ' + fmtNum(sh, 0) + ' لتر (' + (d > 0 ? '+' : '') + d + ' عن ١٠٠٠)', 'mix volume ' + fmtNum(sh, 0) + ' L (' + (d > 0 ? '+' : '') + d + ')'),
        L('مجموع حجوم المكونات ' + fmtNum(sh, 0) + ' لتر بدل ١٠٠٠ لتر (فرق ' + (d > 0 ? '+' : '') + d + ' لتر، والتسامح ±١٠ لتر). يا كمية غلط، يا الكثافات النوعية في الإعدادات مش مضبوطة.',
          'The absolute volume of the ingredients is ' + fmtNum(sh, 0) + ' L instead of 1000 L (' + (d > 0 ? '+' : '') + d + ' L, tolerance +/-10 L). Either a quantity is wrong or the specific gravities in settings are off.'));
    }
  } catch (e) {}
  const list = (mixes || []).filter(m => m && m.id !== rec.id && num(m.cement_kg) > 0);
  const wcs = list.map(m => (num(m.water_l) != null) ? (num(m.water_l) + (num(m.water_ext_l) || 0)) / num(m.cement_kg) : null).filter(x => x != null && isFinite(x) && x > 0);
  const cems = list.map(m => num(m.cement_kg)).filter(x => x > 0);
  if (rec.wc != null && wcs.length >= 3) {
    const mx = Math.max.apply(null, wcs), mn = Math.min.apply(null, wcs);
    if (rec.wc > mx * 1.15 || rec.wc < mn * 0.85) {
      push(warn, L('م/أ ' + fmtNum(rec.wc, 2) + ' بره مدى خلطاتك (' + fmtNum(mn, 2) + '–' + fmtNum(mx, 2) + ')', 'w/c ' + fmtNum(rec.wc, 2) + ' outside your range (' + fmtNum(mn, 2) + '-' + fmtNum(mx, 2) + ')'),
        L('م/أ ' + fmtNum(rec.wc, 2) + ' بره مدى خلطاتك المحفوظة (' + fmtNum(mn, 2) + ' إلى ' + fmtNum(mx, 2) + '). ده مقارنة بخلطاتك، مش حد من الكود.',
          'w/c ' + fmtNum(rec.wc, 2) + ' is outside the range of your saved mixes (' + fmtNum(mn, 2) + ' to ' + fmtNum(mx, 2) + '). This is a comparison with your own mixes, not a code limit.'));
    }
  }
  if (c != null && cems.length >= 3) {
    const mxC = Math.max.apply(null, cems), mnC = Math.min.apply(null, cems);
    if (c > mxC * 1.5 || c < mnC * 0.5) {
      push(warn, L('أسمنت ' + fmtNum(c, 0) + ' كجم بعيد عن خلطاتك', 'cement ' + fmtNum(c, 0) + ' kg far from your mixes'),
        L('الأسمنت ' + fmtNum(c, 0) + ' كجم/م³ بعيد عن خلطاتك المحفوظة (' + fmtNum(mnC, 0) + ' إلى ' + fmtNum(mxC, 0) + '). مقارنة بخلطاتك، مش حد من الكود.',
          'Cement ' + fmtNum(c, 0) + ' kg/m³ is far from your saved mixes (' + fmtNum(mnC, 0) + ' to ' + fmtNum(mxC, 0) + '). A comparison with your own mixes, not a code limit.'));
    }
  }
  const nm = String(rec.name || '').match(/^\s*(\d{2,4})\s*\//);
  if (nm && grade > 0) {
    const nKg = Number(nm[1]), gKg = grade * KGCM2_PER_MPA;
    if (nKg >= 100 && Math.abs(nKg - gKg) / gKg > 0.1) {
      push(warn, L('الاسم ' + fmtNum(nKg, 0) + ' والرتبة ' + fmtNum(gKg, 0), 'name ' + fmtNum(nKg, 0) + ' vs grade ' + fmtNum(gKg, 0)),
        L('اسم الخلطة بيقول ' + fmtNum(nKg, 0) + ' كجم/سم² والرتبة المدخلة ' + fmtNum(grade, 1) + ' ميجا (' + fmtNum(gKg, 0) + ' كجم/سم²). واحد فيهم غلط.',
          'The mix name says ' + fmtNum(nKg, 0) + ' kg/cm² but the entered grade is ' + fmtNum(grade, 1) + ' MPa (' + fmtNum(gKg, 0) + ' kg/cm²). One of them is wrong.'));
    }
  }
  return { stop: stop, warn: warn };
}
async function mixChecks(rec) {
  let mixes = [];
  try { mixes = await dbAll('mixes'); } catch (e) {}
  return mixIssues(rec, mixes);
}
function showMixChecks(box, chk, onGo) {
  const L = (a2, e2) => (S.lang === 'en' ? e2 : a2);
  const old = box.querySelector('#mfChk'); if (old) old.remove();
  const el = document.createElement('div');
  el.id = 'mfChk';
  el.className = 'msg ' + (chk.stop.length ? 'warn' : 'info');
  el.style.marginTop = '10px';
  const all = chk.stop.concat(chk.warn);
  let h = '<b>' + L(chk.stop.length ? 'مش هينفع نحفظ كده:' : 'قبل ما نحفظ، بص على ده:', chk.stop.length ? 'Cannot save like this:' : 'Before saving, check this:') + '</b><ul style="margin:6px 0 0;padding-inline-start:18px">';
  all.forEach(x => { h += '<li style="margin:4px 0">' + esc(x.full) + '</li>'; });
  h += '</ul><div class="row-actions" style="margin-top:8px">'
    + (chk.stop.length ? '' : '<button class="btn small" id="mfChkGo" type="button">' + L('كمّل واحفظ', 'Save anyway') + '</button>')
    + '<button class="btn sec small" id="mfChkBack" type="button">' + L(chk.stop.length ? 'رجوع أعدّل' : 'رجوع أعدّل الأول', 'Go back and edit') + '</button></div>';
  el.innerHTML = h;
  const row = box.querySelector('.row-actions');
  if (row) box.insertBefore(el, row); else box.appendChild(el);
  const back = el.querySelector('#mfChkBack'); if (back) back.onclick = () => el.remove();
  const go = el.querySelector('#mfChkGo'); if (go) go.onclick = () => { el.remove(); onGo(); };
}
function mixForm(existing) {
  const e = existing || {};
  const box = openModal('<h3>' + (existing ? t('edit') : t('newMix')) + '</h3>'
    + '<label>' + t('mix') + ' <span class="req">*</span></label><input id="mfName" value="' + esc(e.name || '') + '" placeholder="350/425">'
    + '<div class="grid2"><div><label>' + t('target') + ' (' + t('kgcm2') + ') <span class="req">*</span></label><input id="mfGradeK" type="text" inputmode="decimal" value="' + esc(e.grade ? Math.round(e.grade * KGCM2_PER_MPA) : '') + '"></div>'
    + '<div><label>' + t('target') + ' (MPa)</label><input id="mfGrade" type="text" inputmode="decimal" value="' + esc(e.grade || '') + '"></div></div>'
    + '<div><label>' + t('cementType') + '</label><input id="mfCemType" value="' + esc(e.cement_type || '') + '" placeholder="OPC / SRC"></div>'
    + '<label>' + t('mixRev') + '</label><input id="mfRev" value="' + esc(e.rev || '') + '" placeholder="R1"><div class="note">' + t('mixRevNote') + '</div>'
    + '<div><label>w/c</label><input id="mfWc" type="text" inputmode="decimal" readonly value=""' + esc(e.wc || '') + '"></div>'
    + '<div class="grid2"><div><label>' + t('cement') + '</label><input id="mfCem" type="text" inputmode="decimal" value="' + esc(e.cement_kg || '') + '"></div>'
    + '<div><label>' + t('water') + '</label><input id="mfWat" type="text" inputmode="decimal" value="' + esc(e.water_l || '') + '"></div></div>'
    + '<div class="grid2"><div><label>' + t('sand') + '</label><input id="mfSand" type="text" inputmode="decimal" value="' + esc(e.sand_kg || '') + '"></div>'
    + '<div><label>' + t('gravel1') + '</label><input id="mfGravel1" type="text" inputmode="decimal" value="' + esc(e.gravel1_kg != null ? e.gravel1_kg : (e.gravel_kg || '')) + '"></div></div>'
    + '<div class="grid2"><div><label>' + t('gravel2') + '</label><input id="mfGravel2" type="text" inputmode="decimal" value="' + esc(e.gravel2_kg || '') + '"></div>'
    + '<div><label>' + t('waterExt') + '</label><input id="mfWaterExt" type="text" inputmode="decimal" value="' + esc(e.water_ext_l || '') + '" placeholder="0"></div></div>'
    + '<label>' + t('admix') + '</label><input id="mfAdmix" type="text" inputmode="decimal" value="' + esc(e.admixture_ml || '') + '" placeholder="0">'
    + '<label>' + t('admix2') + '</label><input id="mfAdmix2" type="text" inputmode="decimal" value="' + esc(e.admixture2_l || '') + '" placeholder="0">'
    + '<label>' + t('notes') + '</label><input id="mfNotes" value="' + esc(e.notes || '') + '">'
    + '<div class="row-actions"><button class="btn" id="mfSave">' + t('save') + '</button><button class="btn sec" id="mfCancel">' + t('cancel') + '</button></div>');
  $('#mfCancel', box).onclick = closeModal;
  // v2.13.3: the target can be typed in kg/cm2 or MPa; each box fills the other. Only MPa is stored (unchanged field).
  const gK = $('#mfGradeK', box), gM = $('#mfGrade', box);
  gK.oninput = () => { const r = parseNumStrict(gK.value); gM.value = r.ok && r.value > 0 ? String(parseFloat((r.value / KGCM2_PER_MPA).toFixed(2))) : ''; };
  gM.oninput = () => { const r = parseNumStrict(gM.value); gK.value = r.ok && r.value > 0 ? String(Math.round(r.value * KGCM2_PER_MPA)) : ''; };
  const wcLive = () => {
    const v = mixWc(parseNumStrict($('#mfCem', box).value), parseNumStrict($('#mfWat', box).value), parseNumStrict($('#mfWaterExt', box).value));
    $('#mfWc', box).value = v == null ? '' : String(v);
  };
  ['#mfCem', '#mfWat', '#mfWaterExt'].forEach(sel => $(sel, box).addEventListener('input', wcLive));
  wcLive();
  const persistMix = async rec => { await dbPut('mixes', rec); closeModal(); toast(t('saved')); render(); };
  $('#mfSave', box).onclick = async () => {
    const name = $('#mfName', box).value.trim(), gradeR = parseNumStrict($('#mfGrade', box).value);
    if (!name || !gradeR.ok) { toast(t('fillRequired')); return; }
    const rec = existing || { id: uid(), created_at: nowIso() };
    const vals = { cement_kg: parseNumStrict($('#mfCem', box).value), water_l: parseNumStrict($('#mfWat', box).value), sand_kg: parseNumStrict($('#mfSand', box).value), admixture_ml: parseNumStrict($('#mfAdmix', box).value), admixture2_l: parseNumStrict($('#mfAdmix2', box).value), gravel1_kg: parseNumStrict($('#mfGravel1', box).value), gravel2_kg: parseNumStrict($('#mfGravel2', box).value), water_ext_l: parseNumStrict($('#mfWaterExt', box).value) };
    if (Object.keys(vals).some(k => !vals[k].ok && !vals[k].empty)) { toast(t('badNumber')); return; }
    Object.keys(vals).forEach(k => { rec[k] = vals[k].ok ? vals[k].value : null; });
    rec.wc = mixWc(vals.cement_kg, vals.water_l, vals.water_ext_l); // never read from the input; same formula as the live field
    Object.assign(rec, { name, grade: gradeR.value, cement_type: $('#mfCemType', box).value.trim() || null, rev: $('#mfRev', box).value.trim() || null, notes: $('#mfNotes', box).value.trim(), updated_at: nowIso() });
    rec.gravel_kg = (rec.gravel1_kg || 0) + (rec.gravel2_kg || 0) || null; // legacy total, kept for older versions
    const chk = await mixChecks(rec);
    if (chk.stop.length || chk.warn.length) { showMixChecks(box, chk, () => persistMix(rec)); return; }
    await persistMix(rec);
  };

}

// ---------- calculator ----------
// v2.13: printable/shareable batch sheet - one page the technician carries to the mixer.
function openRunSheet(d) {
  const m = d.mix, vol = d.vol, bt = d.bt, op = d.op || {}, hasOp = !!d.hasOp;
  const rows = bt.rows.map(r => {
    const per = r[1] != null && isFinite(r[1]) ? r[1] : null;
    const opv = (hasOp && op[r[0]] != null) ? op[r[0]] : null;
    const eff = opv != null ? opv : per; // v2.13: with no moisture reading the operating weight is the design weight (SSD)
    return { key: r[0], unit: r[2], per: per, opPer: opv, total: eff != null ? eff * vol : null, batch: (eff != null && bt.cap) ? eff * bt.cap : null };
  });
  const cem = rows.find(r => r.key === 'cement');
  const cemKg = cem ? (cem.total != null ? cem.total : null) : null;
  const bags = cemKg != null ? Math.ceil(cemKg / 50) : null;
  const waterRow = rows.find(r => r.key === 'water');
  const waterAdd = waterRow && waterRow.opPer != null ? waterRow.opPer : (waterRow ? waterRow.per : null);
  const waterCut = d.mc && d.mc.water ? (d.mc.water.base - d.mc.water.corrected) : 0;
  const plantTxt = d.plant ? esc(d.plant.name) + ' · ' + bdiLtr(fmtNum(d.plant.mixer_m3, 2) + ' m³') : (bt.cap ? bdiLtr(fmtNum(bt.cap, 2) + ' m³') : '-');
  const cell = v => (v != null ? bdiLtr(fmtNum(v, 0)) : '-');
  let tbl = '<div class="tbl"><table class="rep-res"><thead><tr><th>' + t('sheetColMat') + '</th><th class="n">' + t('designW') + ' ' + t('sheetColPer') + '</th><th class="n">' + t('opW') + ' ' + t('sheetColPer') + '</th><th class="n">' + t('sheetColTot') + '</th><th class="n">' + t('sheetColBatch') + '</th></tr></thead><tbody>';
  rows.forEach(r => {
    tbl += '<tr><th>' + t(r.key) + '</th><td class="n">' + cell(r.per) + '</td><td class="n">' + cell(r.opPer) + '</td><td class="n"><b>' + cell(r.total) + '</b> ' + r.unit + '</td><td class="n">' + cell(r.batch) + '</td></tr>';
  });
  tbl += '</tbody></table></div>';
  const box = openModal(
    '<div class="report-doc"><div class="rep-head"><div class="rep-lm">' + (repLogo() ? '<img class="rep-logo" src="' + repLogo() + '" alt="">' : '') + '</div><div class="rep-tt">' + (repCompany() ? '<div class="rep-co">' + esc(repCompany()) + '</div>' : '') + '<div class="rep-title">' + t('sheetTitle') + '</div>'
    + '<div class="rep-meta">' + t('sheetMeta') + ': ' + bdiAr(m.name) + ' &nbsp;|&nbsp; ' + t('sheetVol') + ': ' + bdiLtr(fmtNum(vol, 2) + ' m³') + '<br>' + bdiLtr(todayStr()) + '</div></div></div>'
    + '<div class="tbl"><table class="rep-info"><tbody><tr><th>' + t('sheetCap') + '</th><td>' + plantTxt + '</td><th>' + t('sheetBatches') + '</th><td class="n">' + (bt.batches != null ? bdiLtr(fmtNum(bt.batches, 0)) : '-') + '</td></tr>'
    + '<tr><th>' + t('sheetBags') + '</th><td class="n">' + (bags != null ? bdiLtr(fmtNum(bags, 0)) : '-') + '</td><th>' + t('sheetWater') + '</th><td class="n">' + (waterAdd != null ? bdiLtr(fmtNum(waterAdd * vol, 0) + ' L') : '-') + (waterCut ? ' <small>(' + bdiLtr((waterCut > 0 ? '-' : '+') + fmtNum(Math.abs(waterCut) * vol, 0) + ' L') + ')</small>' : '') + '</td></tr></tbody></table></div>'
    + tbl
    + '<div class="rep-note">' + (hasOp ? t('sheetNote') : t('sheetNoMoist')) + '</div></div>'
    + '<div class="noprint row-actions" style="margin-top:14px"><button class="btn" id="rsPrint">' + t('print') + '</button><button class="btn sec" id="rsShare">' + t('share') + '</button><button class="btn sec" id="rsClose">' + t('close') + '</button></div>');
  const summary = t('sheetTitle') + ' - ' + m.name + ' - ' + fmtNum(vol, 2) + ' m³\n'
    + rows.filter(r => r.total != null).map(r => t(r.key) + ': ' + fmtNum(r.total, 0) + ' ' + r.unit).join('\n')
    + (bags != null ? '\n' + t('sheetBags') + ': ' + bags : '')
    + (bt.batches != null ? '\n' + t('sheetBatches') + ': ' + bt.batches : '');
  $('#rsPrint', box).onclick = () => window.print();
  $('#rsShare', box).onclick = async () => {
    if (navigator.share) { try { await navigator.share({ title: m.name, text: summary }); } catch (e) {} }
    else { try { await navigator.clipboard.writeText(summary); toast(t('copied')); } catch (e) { toast(t('shareNo')); } }
  };
  $('#rsClose', box).onclick = closeModal;
}
