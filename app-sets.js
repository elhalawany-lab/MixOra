/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra Go - standalone mobile PWA. Part 6 of 11: sets list, set detail, PDF report view. Split out of app.js in v2.14.0; same code, same order. */
'use strict';
async function renderSets(main) {
  const [sets, mixes, specs] = await Promise.all([dbAll('sets'), dbAll('mixes'), dbAll('specimens')]);
  sets.sort((a, b) => (b.date + (b.created_at || '')).localeCompare(a.date + (a.created_at || '')));
  let html = '<div class="row-actions" style="margin:0 0 12px"><button class="btn" id="stNew">' + t('newSet') + '</button><input id="stQ" placeholder="' + t('search') + '" style="flex:1;margin:0"></div>';
  html += '<div class="row-actions" style="margin:0 0 8px;gap:6px"><button class="btn sec small" id="stAct"></button><button class="btn sec small" id="stArc"></button><button class="btn sec small" id="stInc"></button></div>';
  html += '<div class="note" style="margin-bottom:8px">' + verifNote() + ' ' + t('evalPrelim') + '</div><div id="stList"></div>';
  main.innerHTML = html;
  $('#stNew').onclick = () => setForm();
  const bySet = indexBy(specs, 'set_id'), mixById = new Map(mixes.map(m => [m.id, m]));
  let limit = 60, showArc = false, onlyInc = false;
  // v2.13.5: a set is incomplete when some of its (non-excluded) cubes have no result yet
  const isInc = s => { const e0 = evalSet(bySet.get(s.id) || [], mixById.get(s.mix_id), priorTestResults(s, mixById.get(s.mix_id), sets, specs, mixes)); return e0.total > 0 && e0.tested < e0.total; };
  const hay = s => { const mx = mixById.get(s.mix_id); return [s.label, s.project, s.date, s.notes, s.pour_no, s.batch_no, s.mix_rev, mx && mx.name].join(' ').toLowerCase(); };
  const draw = q => {
    $('#stAct').textContent = t('showActive') + ' (' + sets.filter(s => !s.archived).length + ')';
    $('#stArc').textContent = t('showArchived') + ' (' + sets.filter(s => s.archived).length + ')';
    $('#stAct').className = 'btn small ' + (showArc ? 'sec' : '');
    $('#stArc').className = 'btn small ' + (showArc ? '' : 'sec');
    const incN = sets.filter(s => !s.archived && isInc(s)).length;
    $('#stInc').textContent = t('showIncomplete') + ' (' + incN + ')';
    $('#stInc').className = 'btn small ' + (onlyInc ? '' : 'sec');
    const qq = (q || '').toLowerCase().split(/\s+/).filter(Boolean);
    const list = sets.filter(s => !!s.archived === showArc && (!onlyInc || isInc(s)) && (!qq.length || qq.every(w => hay(s).includes(w))));
    let h = '';
    if (!list.length) h = '<div class="empty"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5"/><path d="M12 13v8"/></svg><br>' + t('noData') + '<br>' + t('tapNew') + '</div>';
    list.slice(0, limit).forEach(set => {
      const mix = mixById.get(set.mix_id);
      const sp = bySet.get(set.id) || [];
      const ev = evalSet(sp, mix, priorTestResults(set, mix, sets, specs, mixes));
      const badge = statusBadge(ev);
      h += '<div class="list-item tap" data-set="' + set.id + '"><div class="li-main"><div class="li-title">' + bdiAr(set.label) + ' ' + badge + (set.pour_no ? ' <span class="badge mut">' + bdiLtr(set.pour_no) + (set.batch_no ? ' / ' + bdiLtr(set.batch_no) : '') + '</span>' : '') + (set.archived ? ' <span class="badge mut">' + t('archivedBadge') + '</span>' : '') + (set.excluded ? ' <span class="badge mut">' + (S.lang === 'en' ? 'excluded' : 'مستبعد') + '</span>' : '') + '</div>'
        + '<div class="li-sub">' + bdiLtr(set.date) + ' · ' + bdiAr(mix ? mix.name : '-') + ' · ' + bdiAr(set.project || '') + ' · ' + ev.tested + '/' + ev.total + '</div></div><span>›</span></div>';
    });
    if (list.length > limit) h += '<button class="btn sec block" id="stMore">' + t('showMore') + ' (' + (list.length - limit) + ')</button>';
    $('#stList').innerHTML = h;
    $$('#stList .list-item').forEach(el => el.onclick = () => go('setDetail', el.dataset.set));
    const mb = $('#stMore'); if (mb) mb.onclick = () => { limit += 60; draw(q); };
  };
  draw('');
  let qv = '';
  $('#stInc').onclick = () => { onlyInc = !onlyInc; limit = 60; draw(qv); };
  $('#stAct').onclick = () => { showArc = false; draw(qv); };
  $('#stArc').onclick = () => { showArc = true; draw(qv); };
  let qt = 0; $('#stQ').oninput = e => { clearTimeout(qt); qv = e.target.value; qt = setTimeout(() => { limit = 60; draw(qv); }, 150); };
}

function setForm(existing) {
  Promise.all([dbAll('mixes'), dbAll('pours'), dbAll('plants')]).then(function (r) {
    const mixes = r[0], pours = r[1], plants = r[2];
    pours.sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    const e = existing || {};
    const opts = '<option value="">-</option>' + mixes.map(m => '<option value="' + m.id + '"' + (e.mix_id === m.id ? ' selected' : '') + '>' + esc(m.name) + '</option>').join('');
    // v2.20.0: ربط العينة بصبّة — اختياري بالكامل، والتسجيل السريع شغال زي ما هو لو اتساب فاضي
    const pourOpts = '<option value="">-</option>' + pours.map(function (p) {
      return '<option value="' + p.id + '"' + (e.pour_id === p.id ? ' selected' : '') + '>' + esc([p.pour_no, p.date, p.mix_name, p.site].filter(Boolean).join(' · ')) + '</option>';
    }).join('');
    const box = openModal('<h3>' + (existing ? t('edit') : t('newSet')) + '</h3>'
      + '<label>' + t('label') + ' <span class="req">*</span></label><input id="sfLabel" value="' + esc(e.label || '') + '" placeholder="P1-S1">'
      + '<div class="grid2"><div><label>' + t('date') + ' <span class="req">*</span></label><input id="sfDate" type="date" value="' + esc(e.date || todayStr()) + '"></div>'
      + '<div><label>' + t('count') + '</label><input id="sfCount" type="text" inputmode="numeric" value="' + esc(e.cast_count || 6) + '"' + (existing ? ' disabled' : '') + '></div></div>'
      + (existing ? '' :
        '<label>' + t('agesLbl') + '</label><input id="sfAges" value="' + esc(S.defAges || '7,28') + '"><div class="note">' + t('agesNote') + '</div>'
        + '<div class="grid2"><div><label>' + t('specShape') + '</label><select id="sfShape">'
        + Object.keys(SPEC_SHAPES).map(k => '<option value="' + k + '"' + ((S.specShape || 'cube150') === k ? ' selected' : '') + '>' + t('shape' + k[0].toUpperCase() + k.slice(1)) + '</option>').join('')
        + '</select></div>'
        + '<div><label>' + t('specFactor') + '</label><input id="sfFactor" type="text" inputmode="decimal" value="' + esc(S.specFactor || 1) + '"></div></div>'
        + '<div class="note">' + t('specFactorNote') + '</div>')
      + '<label>' + t('mix') + '</label><select id="sfMix">' + opts + '</select>'
      + '<div class="note" style="margin-top:10px;font-weight:700">' + t('pourLinkTitle') + '</div>'
      + '<label>' + t('pourLbl') + '</label><select id="sfPour">' + pourOpts + '</select>'
      + '<div class="grid2"><div><label>' + t('pourBatchNo') + '</label><input id="sfBatchNo" value="' + esc(e.batch_no || '') + '" placeholder="3"></div>'
      + '<div><label>' + t('pourBatches') + '</label><input id="sfBatches" type="text" inputmode="numeric" value="' + esc(e.batches != null ? e.batches : '') + '"></div></div>'
      + '<div class="grid2"><div><label>' + t('pourTrucks') + '</label><input id="sfTrucks" type="text" inputmode="numeric" value="' + esc(e.trucks != null ? e.trucks : '') + '"></div>'
      + '<div><label>' + t('mixRev') + '</label><input id="sfMixRev" value="' + esc(e.mix_rev || '') + '" placeholder="R2"></div></div>'
      + '<div class="note">' + t('pourLinkNote') + '</div>'
      + '<label>' + t('project') + '</label><input id="sfProj" value="' + esc(e.project || '') + '">'
      + '<label>' + t('setSupplier') + '</label><input id="sfSup" value="' + esc(e.supplier || '') + '">'
      + '<label>' + t('notes') + '</label><input id="sfNotes" value="' + esc(e.notes || '') + '">'
      + '<div class="note" style="margin-top:8px;font-weight:700">' + t('freshTitle') + '</div>'
      + '<div class="grid2"><div><label>' + t('slumpMm') + '</label><input id="sfSlump" type="text" inputmode="decimal" value="' + esc(e.slump_mm != null ? e.slump_mm : '') + '"></div>'
      + '<div><label>' + t('tempC') + '</label><input id="sfTemp" type="text" inputmode="decimal" value="' + esc(e.temp_c != null ? e.temp_c : '') + '"></div></div>'
      + '<label>' + t('pourTime') + '</label><input id="sfPTime" type="time" value="' + esc(e.pour_time || '') + '">'
      + '<label>' + t('diagnosis') + '</label><textarea id="sfDiag" rows="3" style="width:100%" placeholder="' + esc(t('sfDiagHint')) + '">' + esc(e.diagnosis_text || '') + '</textarea>'
      + '<div class="row-actions"><button class="btn" id="sfSave">' + t('save') + '</button><button class="btn sec" id="sfCancel">' + t('cancel') + '</button></div>');
    $('#sfCancel', box).onclick = closeModal;
    const initialSel = e.pour_id || '';
    // اختيار الصبّة بيملا اللي التطبيق عارفه (الدفعات، العربيات، نسخة الخلطة) — وكلها قابلة للتعديل أو المسح
    const pourSel = $('#sfPour', box);
    if (pourSel) pourSel.onchange = function () {
      const p = pours.find(x => x.id === pourSel.value);
      if (!p) return;
      if (!$('#sfMix', box).value && p.mix_id) $('#sfMix', box).value = p.mix_id;
      const pl = plants.find(x => x.id === p.plant_id) || null;
      const cap = (pl && Number(pl.mixer_m3) > 0) ? Number(pl.mixer_m3) : (Number(S.mixerM3) > 0 ? Number(S.mixerM3) : 0);
      const vol = Number(p.vol) || 0;
      const tr = (p.trucks != null && p.trucks !== '') ? p.trucks : (Number(p.truck_m3) > 0 && vol > 0 ? Math.ceil(vol / Number(p.truck_m3)) : '');
      const bt = (p.batches != null && p.batches !== '') ? p.batches : (cap > 0 && vol > 0 ? Math.ceil(vol / cap) : '');
      $('#sfTrucks', box).value = tr === '' ? '' : String(tr);
      $('#sfBatches', box).value = bt === '' ? '' : String(bt);
      const mx = mixes.find(m => m.id === (p.mix_id || $('#sfMix', box).value));
      const rev = p.mix_rev || (mx && mx.rev) || '';
      $('#sfMixRev', box).value = rev ? String(rev) : '';
    };
    const mixSel = $('#sfMix', box);
    if (mixSel) mixSel.onchange = function () {
      const mx = mixes.find(m => m.id === mixSel.value);
      if (mx && mx.rev && !$('#sfMixRev', box).value) $('#sfMixRev', box).value = String(mx.rev);
    };
    $('#sfSave', box).onclick = async () => {
      const label = $('#sfLabel', box).value.trim(), date = $('#sfDate', box).value;
      if (!label || !date) { toast(t('fillRequired')); return; }
      const fsl = parseNumStrict($('#sfSlump', box).value), ftp = parseNumStrict($('#sfTemp', box).value);
      if ((!fsl.ok && !fsl.empty) || (!ftp.ok && !ftp.empty)) { toast(t('badNumber')); return; }
      const fba = parseNumStrict($('#sfBatches', box).value), ftr = parseNumStrict($('#sfTrucks', box).value);
      if ((!fba.ok && !fba.empty) || (!ftr.ok && !ftr.empty)) { toast(t('badNumber')); return; }
      const selVal = $('#sfPour', box).value || '';
      const pr = pours.find(x => x.id === selVal) || null;
      // لو الصبّة اتمسحت من سجل الصبات، رقمها المحفوظ في العينة بيفضل زي ما هو (مفيش فقد بيانات)
      const keepSnap = (!pr && e.pour_no && selVal === initialSel) ? e.pour_no : null;
      const src = {
        pour_id: pr ? pr.id : null,
        pour_no: pr ? (pr.pour_no || null) : keepSnap,
        batch_no: $('#sfBatchNo', box).value.trim() || null,
        batches: fba.ok ? Math.max(0, Math.round(fba.value)) : null,
        trucks: ftr.ok ? Math.max(0, Math.round(ftr.value)) : null,
        mix_rev: $('#sfMixRev', box).value.trim() || null
      };
      const fresh = { slump_mm: fsl.ok ? fsl.value : null, temp_c: ftp.ok ? ftp.value : null, pour_time: $('#sfPTime', box).value || '' };
      if (existing) {
        Object.assign(existing, { label, date, mix_id: $('#sfMix', box).value || null, supplier: $('#sfSup', box).value.trim() || null, project: $('#sfProj', box).value.trim(), notes: $('#sfNotes', box).value.trim(), diagnosis_text: $('#sfDiag', box).value.trim(), updated_at: nowIso() }, fresh, src);
        await dbPut('sets', existing);
      } else {
        const cr = parseNumStrict($('#sfCount', box).value);
        if (!cr.ok && !cr.empty) { toast(t('badNumber')); return; }
        const fr = parseNumStrict($('#sfFactor', box).value);
        if (!fr.ok && !fr.empty) { toast(t('badNumber')); return; }
        await createSet(Object.assign({ label, date, mix_id: $('#sfMix', box).value || null, supplier: $('#sfSup', box).value.trim() || null, project: $('#sfProj', box).value.trim(), notes: $('#sfNotes', box).value.trim(), diagnosis_text: $('#sfDiag', box).value.trim(), slump_mm: fresh.slump_mm, temp_c: fresh.temp_c, pour_time: fresh.pour_time, cast_count: cr.ok ? Math.max(1, Math.round(cr.value)) : 6,
          ages: ($('#sfAges', box).value || '7,28').trim(), spec_shape: $('#sfShape', box).value || 'cube150', spec_factor: fr.ok ? fr.value : 1 }, src));
      }
      closeModal(); toast(t('saved')); render();
    };
  });
}

// ---------- set detail ----------
function freshLine(set) {
  const p = [];
  if (set.slump_mm != null) p.push(t('slumpMm') + ' ' + bdiLtr(fmtNum(set.slump_mm, 0)));
  if (set.temp_c != null) p.push(t('tempC') + ' ' + bdiLtr(fmtNum(set.temp_c, 1)));
  if (set.pour_time) p.push(t('pourTime') + ' ' + bdiLtr(set.pour_time));
  return p.join(' · ');
}
// v2.20.0: مصدر العينة — الصبّة والدفعة وعدد العربيات ونسخة الخلطة. سجل قديم من غيرهم بيرجع سلسلة فاضية.
function setSourceLine(set) {
  if (!set) return '';
  const p = [];
  if (set.pour_no) p.push(t('pourLbl') + ' ' + bdiLtr(set.pour_no));
  else if (set.pour_id) p.push(t('pourLbl') + ' ' + t('pourLinked'));
  if (set.batch_no) p.push(t('pourBatchNo') + ' ' + bdiLtr(set.batch_no) + (set.batches ? ' / ' + bdiLtr(set.batches) : ''));
  else if (set.batches) p.push(t('pourBatches') + ' ' + bdiLtr(set.batches));
  if (set.trucks) p.push(t('pourTrucks') + ' ' + bdiLtr(set.trucks));
  if (set.mix_rev) p.push(t('mixRev') + ' ' + bdiAr(set.mix_rev));
  return p.join(' · ');
}
async function renderSetDetail(main, setId) {
  const [d, pours] = await Promise.all([setWithDetails(setId), dbAll('pours')]);
  const set = d.set, mix = d.mix, specs = d.specs, prior = d.prior;
  if (!set) { go('sets'); return; }
  const pour = set.pour_id ? (pours.find(p => p.id === set.pour_id) || null) : (set.pour_no ? (pours.find(p => String(p.pour_no || '') === String(set.pour_no)) || null) : null);
  const ev = evalSet(specs, mix, prior), g = gradeMpa(mix);
  const diags = diagnose(specs, mix);
  const badge = statusBadge(ev);
  let html = '<div class="row-actions noprint" style="margin:0 0 12px"><button class="btn sec small" id="sdBack">‹ ' + t('back') + '</button>'
    + '<button class="btn sec small" id="sdEdit">' + t('edit') + '</button>' + (pour ? '<button class="btn sec small" id="sdPour">' + t('pourOpen') + '</button>' : '') + '<button class="btn sec small" id="sdArc">' + t(set.archived ? 'unarchive' : 'archive') + '</button><button class="btn danger small" id="sdDel">' + t('del') + '</button></div>';
  html += '<div class="card"><h2>' + bdiAr(set.label) + ' ' + badge + '</h2><div class="note" style="margin-bottom:6px">' + verifNote() + '</div><div class="note" style="margin-bottom:6px">' + t('evalPrelim') + '<br>' + t('codeRefNote') + ': ' + esc(codeRef()) + ' · ' + t('codeNotApplied') + '</div><div class="note">'
    + bdiLtr(set.date) + ' · ' + bdiAr(mix ? mix.name : '-') + (g ? ' (' + fmtStrength(g) + ' ' + strengthUnitLabel() + ')' : '')
    + (set.project ? ' · ' + bdiAr(set.project) : '') + (set.supplier ? ' · ' + bdiAr(set.supplier) : '') + (set.notes ? '<br>' + bdiAr(set.notes) : '')
    + (freshLine(set) ? '<br>' + freshLine(set) : '') + (setSourceLine(set) ? '<br>' + setSourceLine(set) : '') + '</div></div>';
  html += '<div class="card"><h3>' + t('enterResults') + ' <span class="badge mut">' + ev.tested + '/' + ev.total + '</span></h3><div class="tbl"><table><thead><tr>'
    + '<th>' + t('label') + '</th><th class="n">' + t('load') + ' (' + loadUnitLabel() + ')</th><th class="n">' + t('strength') + ' (' + strengthUnitLabel() + ')</th></tr></thead><tbody>';
  const rawSpecs = specs.filter(sp => sp.load_raw != null && sp.load_kn == null);
  specs.forEach(sp => {
    const code = specCode(set, sp);
    const isRaw = sp.load_raw != null && sp.load_kn == null;
    const loadDisp = sp.load_kn != null ? fmtNum(knToLoad(sp.load_kn), 2) : (isRaw ? sp.load_raw : '');
    html += '<tr><td>' + bdiLtr(code) + '</td>'
      + '<td class="n"><input type="text" inputmode="decimal" data-spec="' + sp.id + '" value="' + esc(loadDisp) + '" placeholder="-" style="width:96px;text-align:center"></td>'
      + '<td class="n">' + (isRaw ? '<span class="badge mut" title="' + t('storedRaw') + '">؟</span>' : '<bdi dir="ltr">' + fmtStrength(sp.strength_mpa) + '</bdi>')
      + (sp.excluded ? ' <span class="badge mut">' + (S.lang === 'en' ? 'excluded' : 'مستبعد') + '</span>' : '')
      + (sp.strength_mpa == null && sp.load_raw == null ? ' <button class="btn danger small noprint" data-delspec="' + sp.id + '" style="padding:2px 8px">×</button>' : '') + '</td></tr>';
  });
  html += '</tbody></table></div>';
  const shapesUsed = Array.from(new Set(specs.map(sp => sp.shape || 'cube150')));
  html += '<div class="msg info noprint">' + shapesUsed.map(sh => t('shape' + sh[0].toUpperCase() + sh.slice(1)) + ' = ' + bdiLtr(String(specArea(sh))) + ' mm²').join(' · ') + ' · ' + t('load') + ': ' + loadUnitLabel()
    + (specs.some(sp => (sp.factor || 1) !== 1) ? ' · ' + t('specFactor') + ': ' + bdiLtr(String(specs[0].factor)) + ' (' + t('specFactorNote') + ')' : '') + '</div>';
  html += '<div class="row-actions noprint" style="margin:8px 0"><button class="btn sec small" id="sdAddSpec">' + t('addSpec') + '</button></div>';
  if (!unitsReady()) html += '<div class="msg warn">' + t('unitsNotSetMsg') + '</div>';
  else if (rawSpecs.length) html += '<div class="msg warn">' + t('storedRaw') + ' (' + rawSpecs.length + ') · <button class="btn sec small" id="sdApplyRaw">' + t('applyRawBtn') + ' (' + loadUnitLabel() + ') </button></div>';
  html += '</div>';
  const groups = groupByAge(specs);
  html += '<div class="card"><h3>' + t('evalTitle') + ' <span class="badge ' + (S.verification === 'verified' ? 'ok' : 'warn') + '">' + verifLabel() + '</span></h3>';
  // v2.12.3: say plainly what produces the assessment, so a model figure is never read as the verdict
  html += '<div class="note">' + (S.lang === 'en'
    ? 'This assessment comes from the actual cubes and the acceptance limits only, not from any estimate. Any strength prediction in the app is advisory and is not part of the assessment.'
    : 'التقييم ده محسوب من المكعبات الفعلية وحدود القبول بس، مش من أي تقدير. أي توقع للمقاومة في التطبيق استرشادي ومش داخل في التقييم.') + '</div>';
  Object.keys(groups).forEach(age => {
    const vals = groupStrengths(groups[age].filter(sp => !sp.excluded));
    if (!vals.length) return;
    html += '<div class="note">' + bdiLtr(age + 'd') + ': ' + t('avg28').split(' ')[0] + ' <bdi dir="ltr">' + fmtStrength(avg(vals)) + ' ' + strengthUnitLabel() + '</bdi> (' + vals.length + ')</div>';
  });
  html += limitsLine(ev);
  if (!ev.findings.length && ev.tested) html += '<div class="msg ok">✓</div>';
  summarizeFindings(ev.findings).forEach(line => { html += '<div class="msg warn">' + esc(line) + '</div>'; });
  // v2.20.0: النتيجة المرفوضة لازم يبان مصدرها — الصبّة والدفعة اللي جت منها
  if (ev.status === 'fail') {
    const src = setSourceLine(set);
    html += '<div class="msg bad"><b>' + t('failSrcTitle') + '</b><br>' + (src ? t('failSrcBody') + ' ' + src : t('failSrcNoPour')) + '</div>';
  }
  html += '<div class="msg ' + (S.verification === 'verified' ? 'ok' : 'warn') + '">' + verifNote() + '</div></div>';
  html += '<div class="card"><h3>' + t('diagnosis') + '</h3>';
  if (!diags.length) html += '<div class="note">' + t('diagNone') + '</div>';
  else html += '<ul class="diag">' + diags.map(d => '<li>' + t(d) + '</li>').join('') + '</ul>';
  // v2.14.0: field problem guide, collapsed by default - advisory content only
  html += '<details style="margin-top:10px"><summary class="btn sec small" style="display:inline-block">' + t('pbOpen') + '</summary>'
    + '<div class="msg info" style="margin-top:8px">' + t('pbNote') + '</div>'
    + '<label>' + t('pbPick') + '</label><select id="pbSel">' + PROBLEMS.map(id => '<option value="' + id + '">' + esc(pbT(id).t) + '</option>').join('') + '</select>'
    + '<div id="pbOut"></div></details>';
  html += '</div>';
  html += '<div class="row-actions noprint"><button class="btn" id="sdReport">' + t('report') + '</button></div>';
  main.innerHTML = html;
  $('#sdBack').onclick = () => go('sets');
  $('#sdEdit').onclick = () => setForm(set);
  const sdp = $('#sdPour'); if (sdp) sdp.onclick = () => pourView(pour);
  $('#sdDel').onclick = async () => { if (await confirmDlg(t('confirmDelete'))) { await deleteSetDeep(set.id); toast(t('deleted')); go('sets'); } };
  $('#sdArc').onclick = async () => { set.archived = !set.archived; set.updated_at = nowIso(); await dbPut('sets', set); toast(t('saved')); renderSetDetail(main, setId); };
  $('#sdReport').onclick = () => reportView(set, mix, specs, ev, diags);
  const pbSel = $('#pbSel');
  if (pbSel) { const pbDraw = () => { $('#pbOut').innerHTML = pbBody(pbSel.value); }; pbSel.onchange = pbDraw; pbDraw(); }
  $$('input[data-spec]', main).forEach(inp => {
    inp.onchange = async () => {
      const sp = specs.find(x => x.id === inp.dataset.spec);
      if (!unitsReady()) {
        // units gate: store exactly as typed, never convert or calculate until the user sets units
        const v = inp.value.trim();
        sp.load_raw = v || null; sp.load_kn = null; sp.strength_mpa = null; sp.updated_at = nowIso();
        await dbPut('specimens', sp);
        toast(t('unitsNotSet')); renderSetDetail(main, setId); return;
      }
      const r = parseNumStrict(inp.value);
      if (r.empty) { sp.load_kn = null; sp.strength_mpa = null; sp.load_raw = null; }
      else if (!r.ok || r.value <= 0) { toast(t('badNumber')); inp.value = sp.load_kn != null ? fmtNum(knToLoad(sp.load_kn), 2) : (sp.load_raw || ''); return; }
      else { sp.load_kn = loadToKn(r.value); sp.strength_mpa = sp.load_kn * 1000 / (sp.area_mm2 || 22500) * (sp.factor || 1); sp.load_raw = null; }
      sp.updated_at = nowIso();
      await dbPut('specimens', sp);
      { const dd = (() => { try { return JSON.parse(localStorage.getItem('mixora-draft-' + setId) || '{}'); } catch (e) { return {}; } })(); delete dd[sp.id]; if (Object.keys(dd).length) localStorage.setItem('mixora-draft-' + setId, JSON.stringify(dd)); else localStorage.removeItem('mixora-draft-' + setId); }
      renderSetDetail(main, setId);
    };
  });
  // v2.13.2: unsaved typed loads survive a closed app / locked screen. Drafts live in their own localStorage key and are dropped once the value is stored.
  const dkey = 'mixora-draft-' + setId;
  const dget = () => { try { return JSON.parse(localStorage.getItem(dkey) || '{}'); } catch (e) { return {}; } };
  const dset = d => { if (Object.keys(d).length) localStorage.setItem(dkey, JSON.stringify(d)); else localStorage.removeItem(dkey); };
  $$('input[data-spec]', main).forEach(inp => {
    inp.addEventListener('input', () => { const d = dget(); d[inp.dataset.spec] = inp.value; dset(d); });
    inp.addEventListener('change', () => { const d = dget(); if (d[inp.dataset.spec] === inp.value) { /* kept until the save handler confirms */ } });
  });
  (() => {
    const d = dget(), pend = [];
    $$('input[data-spec]', main).forEach(inp => {
      const sp = specs.find(x => x.id === inp.dataset.spec);
      const stored = sp ? (sp.load_kn != null ? fmtNum(knToLoad(sp.load_kn), 2) : (sp.load_raw || '')) : '';
      if (!sp || d[sp.id] == null || d[sp.id] === stored) { if (sp && d[sp.id] === stored) { delete d[sp.id]; } return; }
      inp.value = d[sp.id]; inp.style.borderColor = 'var(--warn, #d97706)'; pend.push(inp);
    });
    dset(d);
    if (!pend.length) return;
    const tb = pend[0].closest('.tbl');
    tb.insertAdjacentHTML('beforebegin', '<div class="msg warn noprint" id="sdDraft">' + t('draftMsg') + ' (' + pend.length + ') <div class="row-actions" style="margin-top:6px"><button class="btn small" id="sdDraftSave">' + t('draftSave') + '</button><button class="btn sec small" id="sdDraftDrop">' + t('draftDrop') + '</button></div></div>');
    $('#sdDraftSave', main).onclick = async () => { for (const inp of pend) { await inp.onchange(); } };
    $('#sdDraftDrop', main).onclick = () => { localStorage.removeItem(dkey); renderSetDetail(main, setId); };
  })();
  const addBtn = $('#sdAddSpec', main);
  if (addBtn) addBtn.onclick = () => {
    const box = openModal('<h3>' + t('addSpec') + '</h3>'
      + '<label>' + t('specAge') + '</label><input id="asAge" type="text" inputmode="numeric" value="28">'
      + '<label>' + t('specShape') + '</label><select id="asShape">' + Object.keys(SPEC_SHAPES).map(k => '<option value="' + k + '"' + ((set.spec_shape || 'cube150') === k ? ' selected' : '') + '>' + t('shape' + k[0].toUpperCase() + k.slice(1)) + '</option>').join('') + '</select>'
      + '<label>' + t('specFactor') + '</label><input id="asFactor" type="text" inputmode="decimal" value="' + esc(set.spec_factor || 1) + '"><div class="note">' + t('specFactorNote') + '</div>'
      + '<div class="row-actions"><button class="btn" id="asSave">' + t('save') + '</button><button class="btn sec" id="asCancel">' + t('cancel') + '</button></div>');
    $('#asCancel', box).onclick = closeModal;
    $('#asSave', box).onclick = async () => {
      const ar = parseNumStrict($('#asAge', box).value), fr = parseNumStrict($('#asFactor', box).value);
      if (!ar.ok || ar.value <= 0 || !fr.ok || fr.value <= 0) { toast(t('badNumber')); return; }
      const age = Math.round(ar.value);
      const n = Math.max(0, ...specs.filter(s => s.age_days === age).map(s => s.n)) + 1;
      await dbPut('specimens', mkSpec(set.id, age, n, { shape: $('#asShape', box).value, factor: fr.value }));
      closeModal(); toast(t('saved')); renderSetDetail(main, setId);
    };
  };
  $$('button[data-delspec]', main).forEach(btn => btn.onclick = async () => {
    if (!await confirmDlg(t('specDelQ'))) return;
    await dbDel('specimens', btn.dataset.delspec);
    toast(t('deleted')); renderSetDetail(main, setId);
  });
  const applyRaw = $('#sdApplyRaw', main);
  if (applyRaw) applyRaw.onclick = async () => {
    let converted = 0, kept = 0;
    for (const sp of specs.filter(x => x.load_raw != null && x.load_kn == null)) {
      const r = parseNumStrict(sp.load_raw);
      if (r.ok && r.value > 0) { sp.load_kn = loadToKn(r.value); sp.strength_mpa = sp.load_kn * 1000 / (sp.area_mm2 || 22500) * (sp.factor || 1); sp.load_raw = null; converted++; }
      else kept++;
      sp.updated_at = nowIso();
      await dbPut('specimens', sp);
    }
    toast(t('saved') + ' (' + converted + ')' + (kept ? ' · ' + t('badNumber') + ' (' + kept + ')' : ''));
    renderSetDetail(main, setId);
  };
}

// ---------- report ----------
async function reportView(set, mix, specs, ev, diags) {
  const g = gradeMpa(mix);
  const groups = groupByAge(specs);
  let rows = '';
  specs.forEach(sp => {
    rows += '<tr><td>' + bdiAr(specCode(set, sp)) + (sp.excluded ? ' <span class="badge mut">' + (S.lang === 'en' ? 'excluded' : 'مستبعد') + '</span>' : '') + '</td><td class="n">' + bdiLtr(sp.age_days + '') + '</td>'
      + '<td class="n" data-rl="kn">' + (sp.load_kn != null ? bdiLtr(fmtNum(sp.load_kn, 1)) : (sp.load_raw != null ? esc(sp.load_raw) + ' ؟' : '-')) + '</td>'
      + '<td class="n">' + (sp.strength_mpa != null ? bdiLtr(fmtNum(sp.strength_mpa, 2)) : '-') + '</td>'
      + '<td class="n" data-rl="kgcm2">' + (sp.strength_mpa != null ? bdiLtr(fmtNum(sp.strength_mpa * KGCM2_PER_MPA, 0)) : '-') + '</td>'
      + '<td class="n">' + (sp.strength_mpa != null && g ? bdiLtr(fmtNum(sp.strength_mpa / g * 100, 1)) : '-') + '</td></tr>';
  });
  let avgs = '';
  Object.keys(groups).forEach(age => {
    const vals = groupStrengths(groups[age].filter(sp => !sp.excluded));
    if (vals.length) avgs += '<tr><td class="n">' + bdiLtr(age + '') + '</td><td class="n">' + bdiLtr(fmtNum(avg(vals), 2)) + '</td><td class="n">' + bdiLtr(fmtNum(avg(vals) * KGCM2_PER_MPA, 0)) + '</td><td class="n">' + (g ? bdiLtr(fmtNum(avg(vals) / g * 100, 1)) : '-') + '</td></tr>';
  });
  const evalTxt = (ev.status === 'fail' ? t('failP') + (ev.findings.length ? ': ' : '') : ev.status === 'insufficient' ? t('insufficient') + (ev.findings.length ? ': ' : '') : '')
    + (ev.findings.length ? summarizeFindings(ev.findings).join(' · ') : (ev.tested ? (ev.limits && !ev.limits.userSet ? t('passDefault') : t('passP')) + ' (' + verifLabel() + ')' : t('pending')));
  const lim = ev.limits;
  const limCells = lim ? [[t('rpLimSingle'), '>= ' + fmtStrength(lim.singleMin)], [t('rpLimAvg') + ' (' + lim.avgCount + ' ' + t('rpSamples') + ')', '>= ' + fmtStrength(lim.avgMin)]] : null;
  const limNote = lim ? t('limitsApplied') + ' - ' + strengthUnitLabel() + '. ' + (lim.userSet ? t('limitsSrcUser') : t('limitsSrcDefault')) + (S.clauseRef ? ' - ' + clauseLabel(S.clauseRef) + (clauseIsC88(S.clauseRef) ? '. ' + t('c88Partial') : '') : '') + ' · ' + t('codeRefNote') + ': ' + codeRef() + ' (' + t('codeNotApplied') + ')' : '';
  const limTbl = lim ? '<div class="tbl"><table class="rep-lim"><thead><tr>' + limCells.map(c => '<th class="n">' + esc(c[0]) + '</th>').join('') + '</tr></thead><tbody><tr>' + limCells.map(c => '<td class="n">' + bdiLtr(c[1]) + '</td>').join('') + '</tr></tbody></table></div><div class="rep-note">' + esc(limNote) + '</div>' : '';
  const belowLine = ev.status === 'fail' ? t('rpBelow') : '';
  const autoDiag = diags.length ? diags.map(d => t(d)).join(' · ') : t('diagNone');
  const diagTxt = (set.diagnosis_text && set.diagnosis_text.trim()) ? set.diagnosis_text.trim() : (ev.status === 'fail' ? autoDiag : t('rpDiagDefault'));
  const box = openModal(
    '<div class="report-doc"><div class="rep-head"><div class="rep-lm">' + (repLogo() ? '<img class="rep-logo" src="' + repLogo() + '" alt="">' : '')  + '</div><div class="rep-tt">' + (repCompany() ? '<div class="rep-co">' + esc(repCompany()) + '</div>' : '') + '<div class="rep-title">' + t('rpTitle') + '</div>'
    + '<div class="rep-meta">' + t('rpSet') + ': ' + bdiAr(set.label) + ' &nbsp;|&nbsp; ' + t('rpDate') + ': ' + bdiLtr(todayStr()) + '</div></div></div>'
    + '<h3 class="rep-h">' + t('rpSecInfo') + '</h3><div class="tbl"><table class="rep-info"><tbody>'
    + '<tr><th data-rl="project">' + t('project') + '</th><td data-rl="project">' + bdiAr(set.project || '-') + '</td><th>' + t('mix') + '</th><td>' + bdiLtr(mix ? mix.name : '-') + '</td></tr>'
    + '<tr><th>' + t('rpCast') + '</th><td>' + bdiLtr(set.date + (set.pour_time ? '  ' + set.pour_time : '')) + '</td><th>' + t('target') + '</th><td>' + (g ? bdiLtr(fmtNum(g, 1) + ' MPa / ' + fmtNum(g * KGCM2_PER_MPA, 0) + ' kg/cm²') : '-') + '</td></tr>'
    + (set.slump_mm != null || set.temp_c != null || set.pour_time ? '<tr data-rl="fresh"><th>' + t('slumpMm') + '</th><td>' + (set.slump_mm != null ? bdiLtr(fmtNum(set.slump_mm, 0)) : '-') + '</td><th>' + t('tempC') + '</th><td>' + (set.temp_c != null ? bdiLtr(fmtNum(set.temp_c, 1)) : '-') + '</td></tr>' : '')
    + '</tbody></table></div>'
    + '<h3 class="rep-h">' + t('rpSecRes') + '</h3><div class="tbl"><table class="rep-res"><thead><tr><th>' + t('label') + '</th><th class="n">' + t('rpAgeDay') + '</th><th class="n" data-rl="kn">' + t('rpKn') + '</th><th class="n">MPa</th><th class="n" data-rl="kgcm2">kg/cm²</th><th class="n">' + t('rpPct') + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
    + '<div data-rl="avgs"><h3 class="rep-h">' + t('rpSecAvg') + '</h3><div class="tbl"><table class="rep-avg"><thead><tr><th class="n">' + t('rpAgeDay') + '</th><th class="n">MPa</th><th class="n" data-rl="kgcm2">kg/cm²</th><th class="n">' + t('rpPct') + '</th></tr></thead><tbody>' + avgs + '</tbody></table></div></div>'
    + '<div data-rl="eval"><h3 class="rep-h">' + t('evalTitle') + '</h3>' + limTbl + (belowLine ? '<div class="rep-fail">' + esc(belowLine) + '</div>' : '')
    + '</div><div data-rl="diag"><h3 class="rep-h">' + t('diagnosis') + '</h3><div class="rep-diag" id="rpDiagView">' + esc(diagTxt) + '</div></div>'
    + '<div class="rep-sig' + (S.sig ? ' has-sig' : '') + '" data-rl="sig">' + [t('rpSigQC'), t('rpSigLab'), t('rpSigPM')].map((lb, i) => '<div>' + (S.sig && i === sigSlotIdx() ? '<img class="rep-sigimg" src="' + S.sig + '" alt="">' : '') + esc(lb) + '</div>').join('') + '</div></div>'
    + '<div class="noprint" style="margin-top:12px" data-diagbox><label for="rpDiagTx" style="font-weight:700;font-size:13px">' + t('rpDiagEdit') + '</label><textarea id="rpDiagTx" rows="3" style="width:100%;margin-top:4px">' + esc(diagTxt) + '</textarea><button class="btn sec small" id="rpDiagReset" type="button" style="margin-top:6px">' + t('rpDiagReset') + '</button></div><div class="noprint rl-tog" style="margin-top:12px"><div class="note">' + t('repToggles') + '</div>' + ['project', 'kn', 'kgcm2', 'avgs', 'eval', 'diag', 'sig'].map(k => '<label class="rl-opt"><input type="checkbox" data-rlk="' + k + '"' + ((S.repHide || {})[k] ? '' : ' checked') + '>' + t('rt_' + k) + '</label>').join('') + '</div><div class="row-actions noprint" style="margin-top:14px"><button class="btn" id="rpPdf">' + t('pdfBtn') + '</button><button class="btn sec" id="rpPrint">' + t('print') + '</button><button class="btn sec" id="rpWa">' + t('waBtn') + '</button><button class="btn sec" id="rpShare">' + t('share') + '</button><button class="btn sec" id="rpClose">' + t('close') + '</button></div>');
  const applyRl = () => { const h = S.repHide || {}; $$('[data-rl]', box).forEach(el => { el.style.display = h[el.dataset.rl] ? 'none' : ''; }); };
  $$('[data-rlk]', box).forEach(cb => cb.onchange = () => { S.repHide = Object.assign({}, S.repHide, { [cb.dataset.rlk]: !cb.checked }); saveSettings(); applyRl(); });
  applyRl();
  $('#rpClose', box).onclick = closeModal;
  let diagCur = diagTxt;
  const diagTx = $('#rpDiagTx', box), diagView = $('#rpDiagView', box);
  const syncDiag = () => { diagCur = diagTx.value.trim() ? diagTx.value : diagTxt; diagView.textContent = diagCur; };
  diagTx.oninput = syncDiag;
  $('#rpDiagReset', box).onclick = () => { diagTx.value = diagTxt; syncDiag(); };
  $('#rpPrint', box).onclick = () => window.print();
  const makePdf = async (mode) => {
    if (!(window.jspdf && window.jspdf.jsPDF) || !window.MxPdf || !window.MXFONTS) { toast(t('pdfFail')); return; }
    toast(t('pdfWait'));
    try {
      const h = S.repHide || {};
      const rtl = S.lang !== 'en';
      let logo = null;
      if (repLogo()) {
        logo = await new Promise(res => { const im = new Image(); im.onload = () => res({ dataUrl: repLogo(), w: im.naturalWidth || 1, h: im.naturalHeight || 1 }); im.onerror = () => res(null); im.src = repLogo(); });
      }
      const num = (v, dp) => (v != null ? fmtNum(v, dp) : '-');
      const rowsD = specs.map(sp => [specCode(set, sp), String(sp.age_days),
        sp.load_kn != null ? fmtNum(sp.load_kn, 1) : (sp.load_raw != null ? String(sp.load_raw) + ' ?' : '-'),
        sp.strength_mpa != null ? fmtNum(sp.strength_mpa, 2) : '-',
        sp.strength_mpa != null ? fmtNum(sp.strength_mpa * KGCM2_PER_MPA, 0) : '-',
        sp.strength_mpa != null && g ? fmtNum(sp.strength_mpa / g * 100, 1) : '-']);
      const avgsD = [];
      Object.keys(groups).forEach(age => { const vals = groupStrengths(groups[age].filter(sp => !sp.excluded)); if (vals.length) avgsD.push([String(age), fmtNum(avg(vals), 2), fmtNum(avg(vals) * KGCM2_PER_MPA, 0), g ? fmtNum(avg(vals) / g * 100, 1) : '-']); });
      const info = [];
      const first = [];
      if (!h.project) first.push(t('project'), set.project || '-');
      first.push(t('mix'), mix ? mix.name : '-');
      if (first.length === 2) first.push('', '');
      info.push(first);
      info.push([t('rpCast'), set.date + (set.pour_time ? '  ' + set.pour_time : ''), t('target'), g ? fmtNum(g, 1) + ' MPa / ' + fmtNum(g * KGCM2_PER_MPA, 0) + ' kg/cm²' : '-']);
      if (set.slump_mm != null || set.temp_c != null || set.pour_time) {
        info.push([t('slumpMm'), set.slump_mm != null ? fmtNum(set.slump_mm, 0) : '-', t('tempC'), set.temp_c != null ? fmtNum(set.temp_c, 1) : '-']);
      }
      const data = {
        rtl, L: { set: t('rpSet'), date: t('rpDate'), page: t('rpPage'), secInfo: t('rpSecInfo'), secRes: t('rpSecRes'), secAvg: t('rpSecAvg'), secEval: t('evalTitle'), secDiag: t('diagnosis'), code: t('label'), age: t('rpAgeDay'), kn: t('rpKn'), pct: t('rpPct') },
        title: t('rpTitle'), company: repCompany(), setLabel: set.label, date: todayStr(), info, rows: rowsD, showKn: !h.kn, showKg: !h.kgcm2,
        avgs: avgsD, showAvgs: !h.avgs, showPct: true,
        limits: limCells ? { cells: limCells, note: limNote } : null,
        evalLine: belowLine ? { text: belowLine, fail: true } : null, showEval: !h.eval,
        diag: diagCur, showDiag: !h.diag, showSig: !h.sig, sig: [t('rpSigQC'), t('rpSigLab'), t('rpSigPM')], sigImg: await loadSigImg(), sigSlot: sigSlotIdx(), logo
      };
      const pdf = window.MxPdf.build(window.jspdf.jsPDF, data);
      await deliverPdf(pdf, (set.label || 'report').replace(/[\\/:*?"<>|]+/g, '_') + '.pdf', summary, mode);
    } catch (e) { console.error(e); toast(t('pdfFail')); }
  };
  $('#rpPdf', box).onclick = () => makePdf('save');
  $('#rpWa', box).onclick = () => makePdf('wa');
  const summary = S.brandTitle + ' - ' + set.label + ' (' + set.date + ')\n' + (mix ? mix.name + ' ' : '') + evalTxt;
  $('#rpShare', box).onclick = async () => {
    if (navigator.share) { try { await navigator.share({ title: set.label, text: summary }); } catch (e) {} }
    else { try { await navigator.clipboard.writeText(summary); toast(t('copied')); } catch (e) { toast(t('shareNo')); } }
  };
}

// ---------- mixes ----------
