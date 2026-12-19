/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra Go - standalone mobile PWA. Part 8 of 11: calculator tab view. Split out of app.js in v2.14.0; same code, same order. */
'use strict';
async function renderCalc(main) {
  const [mixes, plants, readings] = await Promise.all([dbAll('mixes'), dbAll('plants'), dbAll('moisture')]);
  mixes.sort((a, b) => a.name.localeCompare(b.name));
  const opts = '<option value="">-</option>' + mixes.map(m => '<option value="' + m.id + '">' + esc(m.name) + '</option>').join('');
  main.innerHTML = '<div class="card"><h2>' + t('calc') + '</h2>'
    + (!unitsReady() ? '<div class="msg warn">' + t('unitsNotSetMsg') + '</div>' : '')
    + '<label>' + t('mix') + ' <span class="req">*</span></label><select id="clMix">' + opts + '</select>'
    + '<div class="grid2"><div><label>' + t('batchVol') + ' <span class="req">*</span></label><input id="clVol" type="text" inputmode="decimal" placeholder="12"></div>'
    + '<div><label>' + t('mixerCap') + '</label><input id="clCap" type="text" inputmode="decimal" value="' + esc(S.mixerM3 || '') + '"></div></div>'
    + (plants.length ? '<label>' + t('plant') + '</label><select id="clPlant"><option value="">-</option>' + plants.map(pl => '<option value="' + pl.id + '"' + (S.defaultPlantId === pl.id ? ' selected' : '') + '>' + esc(pl.name) + ' (' + fmtNum(pl.mixer_m3, 2) + ' m³)</option>').join('') + '</select>' : '')
    + '<div id="clOut"></div></div>'
    + '<div class="card"><h2>' + t('moistTitle') + '</h2><div class="msg info">' + t('moistNote') + '</div>'
    + '<div class="grid2"><div><label>' + t('moistSand') + '</label><input id="moS" type="text" inputmode="decimal" placeholder="4"></div>'
    + '<div><label>' + t('absSand') + '</label><input id="moAS" type="text" inputmode="decimal" placeholder="1"></div></div>'
    + '<div class="grid2"><div><label>' + t('moistG1') + '</label><input id="moG1" type="text" inputmode="decimal" placeholder="1"></div>'
    + '<div><label>' + t('absG1') + '</label><input id="moAG1" type="text" inputmode="decimal" placeholder="1"></div></div>'
    + '<div class="grid2"><div><label>' + t('moistG2') + '</label><input id="moG2" type="text" inputmode="decimal" placeholder="1"></div>'
    + '<div><label>' + t('absG2') + '</label><input id="moAG2" type="text" inputmode="decimal" placeholder="1"></div></div>'
    + '<div class="row-actions" style="margin:8px 0"><button class="btn sec small" id="moLog">' + t('mrNew') + '</button></div>'
    + '<div id="moRead"></div>'
    + '<div id="moOut"></div></div>'
    + '<div class="card"><h2>' + t('wsTitle') + '</h2><div class="msg info">' + t('wsNote') + '</div>'
    + '<div class="grid2"><div><label>' + t('wsDesign') + ' <span class="req">*</span></label><input id="wsD" type="text" inputmode="decimal" placeholder="180"></div>'
    + '<div><label>' + t('wsExt') + '</label><input id="wsE" type="text" inputmode="decimal" placeholder="0"></div></div>'
    + '<div id="wsOut"></div></div>'
    + '<div class="card"><h2>' + t('sieveTitle') + '</h2><div class="msg info">' + t('sieveNote') + '</div>'
    + '<div class="grid2"><div><label>' + t('dryMass') + ' <span class="req">*</span></label><input id="svDry" type="text" inputmode="decimal" placeholder="500"></div>'
    + '<div><label>' + t('balanceLimit') + '</label><input id="svLim" type="text" inputmode="decimal" value="' + esc(S.sieveBalanceLimit != null ? S.sieveBalanceLimit : '') + '"></div></div>'
    + '<div class="grid2">' + SIEVE_SIZES.map((sz, i) => '<div><label>' + bdiLtr(sz + ' mm') + '</label><input data-sieve="' + sz + '" type="text" inputmode="decimal" placeholder="0"></div>' + (i % 2 ? '' : '')).join('') + '</div>'
    + '<div class="grid2"><div><label>' + t('panLbl') + '</label><input id="svPan" type="text" inputmode="decimal" placeholder="0"></div><div></div></div>'
    + '<div id="svOut"></div></div>'
    + '<div class="card"><h2>' + t('convTitle') + '</h2>'
    + '<label>' + t('convKind') + '</label><select id="cvKind">'
    + ['strength', 'length', 'mass', 'volume', 'temp'].map(k2 => '<option value="' + k2 + '">' + t('kind' + k2[0].toUpperCase() + k2.slice(1)) + '</option>').join('') + '</select>'
    + '<div class="grid2"><div><label>' + t('convFrom') + '</label><select id="cvFrom"></select></div>'
    + '<div><label>' + t('convTo') + '</label><select id="cvTo"></select></div></div>'
    + '<label>' + t('convValue') + '</label><input id="cvVal" type="text" inputmode="decimal" placeholder="1">'
    + '<div id="cvOut"></div></div>'
    + '<div class="card"><h2>' + t('c88Title') + '</h2><div class="msg info">' + t('c88Note') + '</div>'
    + '<label>' + t('c88Fcu') + '</label><input id="c8F" type="text" inputmode="decimal" placeholder="30">'
    + '<label>' + t('c88Cubes') + '</label><input id="c8C" type="text" inputmode="decimal" placeholder="31 33 29"><div id="c8COut"></div>'
    + '<label>' + t('c88Batches') + '</label><input id="c8B" type="text" inputmode="decimal" placeholder="32 31 33 30"><div id="c8BOut"></div>'
    + '<h3>' + t('c88Samp') + '</h3><div class="note">' + t('c88SampNote') + '</div>'
    + '<label>' + t('batchVol') + '</label><input id="c8V" type="text" inputmode="decimal" placeholder="120"><div id="c8VOut"></div></div>';
  const out = () => {
    const m = mixes.find(x => x.id === $('#clMix').value), vr = parseNumStrict($('#clVol').value), vol = vr.ok ? vr.value : NaN;
    const cr = parseNumStrict($('#clCap').value);
    if (cr.ok && cr.value > 0 && cr.value !== S.mixerM3) { S.mixerM3 = cr.value; saveSettings(); }
    saveCalcInputs();
    moistOut();
    if (!m) { $('#clOut').innerHTML = ''; return; }
    if (!isFinite(vol) || vol <= 0) { $('#clOut').innerHTML = '<div class="msg warn">' + t('warnVol') + '</div>'; return; }
    const cap = (cr.ok && cr.value > 0) ? cr.value : null;
    const gv = id => { const r = parseNumStrict($(id).value); return r.ok ? r.value : null; };
    const mc = moistureCorrection(m, { sand: gv('#moS'), gravel1: gv('#moG1'), gravel2: gv('#moG2'), absSand: gv('#moAS'), absGravel1: gv('#moAG1'), absGravel2: gv('#moAG2') });
    const op = {};                       // v2.13: operating weight per m3, same keys as the material rows
    mc.parts.forEach(p => { op[p.key] = p.corrected; });
    if (mc.water) op.water = mc.water.corrected;
    const hasOp = mc.parts.length > 0;
    const bt = calcBatch(m, vol, S.m3PerSet, S.cubesPerSet, cap);
    let warns = '';
    if (cap && cap > vol) warns += '<div class="msg warn">' + t('warnCap') + '</div>';
    if (m.water_ext_l != null && m.water_ext_l > 0) warns += '<div class="msg warn">' + t('warnExt') + '</div>';
    if (m.admixture2_l != null && m.admixture2_l > 0) warns += '<div class="msg warn">' + t('warnAdm2') + '</div>';
    let h = warns + '<h3>' + t('materials') + ' · ' + bdiLtr(fmtNum(vol, 2)) + ' m³</h3><div class="tbl"><table>';
    if (hasOp) h += '<thead><tr><th></th><th class="n">' + t('designW') + '</th><th class="n">' + t('opW') + '</th></tr></thead>';
    h += '<tbody>';
    bt.rows.forEach(r => {
      const d = r[1] != null ? bdiLtr(fmtNum(r[1] * vol, 0) + ' ' + r[2]) : '-';
      h += '<tr><th>' + t(r[0]) + '</th><td class="n">' + d + '</td>';
      if (hasOp) h += '<td class="n">' + (op[r[0]] != null ? '<b>' + bdiLtr(fmtNum(op[r[0]] * vol, 0) + ' ' + r[2]) + '</b>' : '—') + '</td>';
      h += '</tr>';
    });
    h += '</tbody></table></div>';
    if (hasOp) h += '<div class="note">' + t('opColNote') + '</div>';
    h += '<div class="kpis" style="margin-top:10px">' + kpi(bt.setsN, t('neededSets')) + kpi(S.clauseRef ? (samplingPlan(vol) || { cubes: bt.cubesN }).cubes : bt.cubesN, t('neededCubes')) + (bt.batches != null ? kpi(bt.batches, t('batches')) : kpi(bdiLtr(S.m3PerSet + ' m³'), t('all'))) + '</div>';
    if (bt.batchRows) {
      h += '<h3>' + t('perBatch') + ' · ' + bdiLtr(fmtNum(bt.cap, 2)) + ' m³</h3><div class="tbl"><table>';
      if (hasOp) h += '<thead><tr><th></th><th class="n">' + t('designW') + '</th><th class="n">' + t('opW') + '</th></tr></thead>';
      h += '<tbody>';
      bt.batchRows.forEach(r => {
        const d = r[1] != null ? bdiLtr(fmtNum(r[1], 1) + ' ' + r[2]) : '-';
        h += '<tr><th>' + t(r[0]) + '</th><td class="n">' + d + '</td>';
        if (hasOp) h += '<td class="n">' + (op[r[0]] != null ? '<b>' + bdiLtr(fmtNum(op[r[0]] * bt.cap, 1) + ' ' + r[2]) + '</b>' : '—') + '</td>';
        h += '</tr>';
      });
      h += '</tbody></table></div>';
    }
    h += '<div class="row-actions" style="margin-top:10px"><button class="btn sec small" id="clSheet">' + t('runSheet') + '</button></div>';
    const vc = mixVolumeCheck(m, S.matSG);
    if (vc) {
      h += '<h3>' + t('volCheck') + '</h3><div class="tbl"><table><tbody>'
        + '<tr><th>' + t('volSum') + '</th><td class="n">' + bdiLtr(fmtNum(vc.total, 1) + ' L') + '</td></tr>'
        + (vc.air ? '<tr><th>' + t('volAir') + '</th><td class="n">' + bdiLtr(fmtNum(vc.air, 1) + ' L') + '</td></tr>' : '')
        + '<tr><th>' + t('volDiff') + '</th><td class="n"><bdi dir="ltr">' + (vc.diff >= 0 ? '+' : '') + fmtNum(vc.diff, 1) + ' L</bdi> <span class="badge ' + (vc.ok ? 'ok' : 'warn') + '">' + t(vc.ok ? 'volOk' : 'volBad') + '</span></td></tr>'
        + '</tbody></table></div><div class="note">' + t('volCheckNote') + (S.matSGEst ? ' <span class="badge warn">' + t('sgEst') + '</span>' : '') + '</div>';
    }
    h += '<div class="note">' + t('tolTitle') + ': ' + t('tolNote') + '</div>';
    h += '<div class="msg warn">' + t('ecpNote') + '</div>';
    $('#clOut').innerHTML = h;
    const sb = $('#clSheet');
    if (sb) sb.onclick = () => openRunSheet({ mix: m, vol: vol, bt: bt, mc: mc, op: op, hasOp: hasOp, plant: plants.find(x => x.id === ($('#clPlant') ? $('#clPlant').value : '')) });
  };
  let aggFree = null; // net free water on the aggregate, L/m3 (positive = surplus), shared with the water balance card
  const moistOut = () => {
    const m = mixes.find(x => x.id === $('#clMix').value), vr = parseNumStrict($('#clVol').value), vol = (vr.ok && vr.value > 0) ? vr.value : null;
    const g = id => { const r = parseNumStrict($(id).value); return r.ok ? r.value : null; };
    aggFree = null;
    if (!m) { $('#moOut').innerHTML = ''; wsOut(); return; }
    const mc = moistureCorrection(m, { sand: g('#moS'), gravel1: g('#moG1'), gravel2: g('#moG2'), absSand: g('#moAS'), absGravel1: g('#moAG1'), absGravel2: g('#moAG2') });
    let mh = '';
    if (mc.missing.length) mh += '<div class="msg warn">' + t('moistNeedAbs') + mc.missing.map(k => esc(t(k).replace(/\s*\(.+\)/, ''))).join('، ') + '</div>';
    if (mc.parts.length) {
      aggFree = mc.totalCut;
      mh += '<div class="tbl"><table><thead><tr><th></th><th class="n">' + t('all') + ' / m³</th><th class="n">' + t('corrected') + ' / m³</th>' + (vol ? '<th class="n">' + t('corrected') + ' · ' + bdiLtr(fmtNum(vol, 2)) + ' m³</th>' : '') + '</tr></thead><tbody>';
      mc.parts.forEach(p => { mh += '<tr><th>' + t(p.key) + '<br><small>' + bdiLtr(fmtNum(p.moist, 1) + ' - ' + fmtNum(p.abs, 1) + ' = ' + fmtNum(p.free, 1) + '%') + '</small></th><td class="n">' + bdiLtr(fmtNum(p.base, 0)) + '</td><td class="n">' + bdiLtr(fmtNum(p.corrected, 0)) + '</td>' + (vol ? '<td class="n"><b>' + bdiLtr(fmtNum(p.corrected * vol, 0)) + '</b></td>' : '') + '</tr>'; });
      if (mc.water) mh += '<tr><th>' + t('water') + '</th><td class="n">' + bdiLtr(fmtNum(mc.water.base, 0)) + '</td><td class="n">' + bdiLtr(fmtNum(mc.water.corrected, 0)) + '</td>' + (vol ? '<td class="n"><b>' + bdiLtr(fmtNum(mc.water.corrected * vol, 0)) + '</b></td>' : '') + '</tr>';
      mh += '</tbody></table></div><div class="kpis" style="margin-top:10px">' + kpi(bdiLtr((mc.totalCut > 0 ? '+' : '') + fmtNum(mc.totalCut, 1)), t('moistFree')) + '</div><div class="note">' + t('moistFreeNote') + '</div>';
    }
    $('#moOut').innerHTML = mh;
    wsOut();
  };
  $('#clMix').onchange = out; $('#clVol').oninput = out; $('#clCap').oninput = out;
  const clPlant = $('#clPlant');
  if (clPlant) {
    clPlant.onchange = () => {
      const pl = plants.find(x => x.id === clPlant.value);
      if (pl) { S.defaultPlantId = pl.id; S.mixerM3 = pl.mixer_m3; $('#clCap').value = pl.mixer_m3; saveSettings(); out(); }
    };
    if (clPlant.value) { const pl = plants.find(x => x.id === clPlant.value); if (pl && !$('#clCap').value) { $('#clCap').value = pl.mixer_m3; } }
  }
  // v2.13.1: remember the last mix and volume; moisture is restored only while it is still fresh (same validity window as the readings log)
  const MO_IDS = ['moS', 'moG1', 'moG2', 'moAS', 'moAG1', 'moAG2'];
  function saveCalcInputs() {
    const prev = S.calc || {};
    const mo = {}; MO_IDS.forEach(id => { mo[id] = $('#' + id).value; });
    const moChanged = JSON.stringify(mo) !== JSON.stringify(prev.mo || {});
    const next = { mix: $('#clMix').value, vol: $('#clVol').value, mo: mo, moAt: moChanged ? Date.now() : (prev.moAt || 0) };
    if (JSON.stringify(next) !== JSON.stringify(prev)) { S.calc = next; saveSettings(); }
  }
  (() => {
    const c = S.calc; if (!c) return;
    if (c.mix && mixes.some(m => m.id === c.mix)) $('#clMix').value = c.mix;
    if (c.vol) $('#clVol').value = c.vol;
    const fresh = c.moAt && (Date.now() - c.moAt) <= ((S.moistureStaleHours > 0 ? S.moistureStaleHours : 4) * 3600000);
    if (fresh && c.mo) MO_IDS.forEach(id => { if (c.mo[id]) $('#' + id).value = c.mo[id]; });
    if (c.mix || c.vol) out();
  })();
  ['moS', 'moG1', 'moG2', 'moAS', 'moAG1', 'moAG2'].forEach(id => { $('#' + id).oninput = out; }); // v2.13: out() calls moistOut() first, so the operating column follows the readings
  // moisture readings log: per aggregate, dated, sourced, approved before use; stale readings flagged
  const AGG_KEYS = ['sand', 'gravel1', 'gravel2'];
  const AGG_INPUTS = { sand: ['#moS', '#moAS'], gravel1: ['#moG1', '#moAG1'], gravel2: ['#moG2', '#moAG2'] };
  const staleH = () => (S.moistureStaleHours > 0 ? S.moistureStaleHours : 4);
  const isStale = r => (Date.now() - new Date(r.tested_at).getTime()) > staleH() * 3600000;
  const moReadDraw = () => {
    let h = '';
    AGG_KEYS.forEach(k => {
      const rs = readings.filter(r => r.agg_key === k).sort((a, b) => (b.tested_at || '').localeCompare(a.tested_at || ''));
      const cur = rs[0];
      if (!cur) { h += '<div class="note">' + t(k) + ': ' + t('mrMissing') + '</div>'; return; }
      h += '<div class="note">' + t(k) + ': <bdi dir="ltr">M ' + fmtNum(cur.moisture, 1) + '% · A ' + fmtNum(cur.absorption, 1) + '%</bdi>'
        + ' <span class="badge ' + (cur.approved ? 'ok' : 'mut') + '">' + t(cur.approved ? 'mrApproved' : 'mrPending') + '</span>'
        + (isStale(cur) ? ' <span class="badge warn">' + t('mrStale') + '</span>' : '')
        + '<br><small>' + bdiLtr(String(cur.tested_at || '').replace('T', ' ').slice(0, 16)) + (cur.tester ? ' · ' + bdiAr(cur.tester) : '') + (cur.source ? ' · ' + bdiAr(cur.source) : '') + '</small>'
        + ' <button class="btn sec small" data-mo-use="' + cur.id + '">' + t('mrUse') + '</button>'
        + ' <button class="btn sec small" data-mo-appr="' + cur.id + '">' + t('mrApprove') + '</button></div>';
    });
    const hist = readings.slice().sort((a, b) => (b.tested_at || '').localeCompare(a.tested_at || '')).slice(0, 8);
    if (hist.length) {
      h += '<details style="margin-top:6px"><summary class="note">' + t('mrHistory') + ' (' + readings.length + ')</summary><div class="tbl" style="margin-top:6px"><table><thead><tr><th>' + t('mrAgg') + '</th><th>' + t('mrAt') + '</th><th class="n">M%</th><th class="n">A%</th><th>' + t('mrTester') + '</th><th>' + t('mrSource') + '</th><th></th></tr></thead><tbody>';
      hist.forEach(r => {
        h += '<tr><td>' + t(r.agg_key) + '</td><td>' + bdiLtr(String(r.tested_at || '').replace('T', ' ').slice(0, 16)) + '</td><td class="n">' + bdiLtr(fmtNum(r.moisture, 1)) + '</td><td class="n">' + bdiLtr(fmtNum(r.absorption, 1)) + '</td><td>' + bdiAr(r.tester || '-') + '</td><td>' + bdiAr(r.source || '-') + '</td>'
          + '<td>' + (isStale(r) ? '<span class="badge warn">' + t('mrStale') + '</span>' : '') + ' <button class="btn danger small" data-mo-del="' + r.id + '" style="padding:2px 8px">×</button></td></tr>';
      });
      h += '</tbody></table></div></details>';
    }
    $('#moRead').innerHTML = h;
    $$('#moRead [data-mo-use]').forEach(b => b.onclick = () => {
      const r = readings.find(x => x.id === b.dataset.moUse);
      if (!r) return;
      const inps = AGG_INPUTS[r.agg_key];
      if (inps) { $(inps[0]).value = r.moisture; $(inps[1]).value = r.absorption; }
      moistOut();
    });
    $$('#moRead [data-mo-appr]').forEach(b => b.onclick = async () => {
      const r = readings.find(x => x.id === b.dataset.moAppr);
      if (!r) return;
      r.approved = !r.approved; r.updated_at = nowIso();
      await dbPut('moisture', r); moReadDraw();
    });
    $$('#moRead [data-mo-del]').forEach(b => b.onclick = async () => {
      if (!await confirmDlg(t('confirmDelete'))) return;
      await dbDel('moisture', b.dataset.moDel);
      const ix = readings.findIndex(x => x.id === b.dataset.moDel); if (ix >= 0) readings.splice(ix, 1);
      moReadDraw();
    });
  };
  $('#moLog').onclick = () => {
    const now = new Date();
    const local = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0') + 'T' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const box = openModal('<h3>' + t('mrNew') + '</h3>'
      + '<label>' + t('mrAgg') + '</label><select id="mlAgg">' + AGG_KEYS.map(k => '<option value="' + k + '">' + t(k) + '</option>').join('') + '</select>'
      + '<div class="grid2"><div><label>' + t('mrMoist') + ' <span class="req">*</span></label><input id="mlM" type="text" inputmode="decimal"></div>'
      + '<div><label>' + t('mrAbs') + ' <span class="req">*</span></label><input id="mlA" type="text" inputmode="decimal" value="' + esc(S.aggAbs.sand) + '"></div></div>'
      + '<label>' + t('mrAt') + '</label><input id="mlAt" type="datetime-local" value="' + local + '">'
      + '<div class="grid2"><div><label>' + t('mrTester') + '</label><input id="mlTester"></div>'
      + '<div><label>' + t('mrSource') + '</label><input id="mlSrc"></div></div>'
      + '<div class="note">' + t('moistNote') + '</div>'
      + '<div class="row-actions"><button class="btn" id="mlSave">' + t('save') + '</button><button class="btn sec" id="mlCancel">' + t('cancel') + '</button></div>');
    $('#mlAgg', box).onchange = () => { const k = $('#mlAgg', box).value; $('#mlA', box).value = S.aggAbs[k === 'sand' ? 'sand' : k === 'gravel1' ? 'g1' : 'g2']; };
    $('#mlCancel', box).onclick = closeModal;
    $('#mlSave', box).onclick = async () => {
      const mr = parseNumStrict($('#mlM', box).value), ab = parseNumStrict($('#mlA', box).value);
      if (!mr.ok || !ab.ok) { toast(t('badNumber')); return; }
      const rec = { id: uid(), agg_key: $('#mlAgg', box).value, moisture: mr.value, absorption: ab.value, tested_at: $('#mlAt', box).value || local, tester: $('#mlTester', box).value.trim(), source: $('#mlSrc', box).value.trim(), approved: false, created_at: nowIso(), updated_at: nowIso() };
      await dbPut('moisture', rec); readings.push(rec);
      closeModal(); toast(t('saved')); moReadDraw();
    };
  };
  moReadDraw();
  const sieveOut = () => {
    const dr = parseNumStrict($('#svDry').value), lr = parseNumStrict($('#svLim').value);
    if (lr.ok && lr.value > 0) { S.sieveBalanceLimit = lr.value; saveSettings(); }
    else if (lr.empty && S.sieveBalanceLimit != null) { S.sieveBalanceLimit = null; saveSettings(); }
    const retained = {};
    let any = false;
    $$('input[data-sieve]').forEach(inp => {
      const r = parseNumStrict(inp.value);
      if (r.ok) { retained[inp.dataset.sieve] = r.value; if (r.value > 0) any = true; }
    });
    const pr = parseNumStrict($('#svPan').value);
    const pan = pr.ok ? pr.value : null;
    if (pan > 0) any = true;
    if (!dr.ok || dr.value <= 0 || !any) { $('#svOut').innerHTML = ''; return; }
    const res = sieveAnalysis(dr.value, retained, pan, lr.ok ? lr.value : null);
    let h = '<div class="tbl"><table><thead><tr><th>' + t('sieveMm') + '</th><th class="n">' + t('retained') + '</th><th class="n">' + t('pctRetained') + '</th><th class="n">' + t('cumRetained') + '</th></tr></thead><tbody>';
    res.rows.forEach(r => { h += '<tr><td>' + bdiLtr(r.sieve) + '</td><td class="n">' + bdiLtr(fmtNum(r.mass, 1)) + '</td><td class="n">' + bdiLtr(fmtNum(r.pct, 1)) + '</td><td class="n">' + bdiLtr(fmtNum(r.cumPct, 1)) + '</td></tr>'; });
    h += '<tr><td>' + t('panLbl') + '</td><td class="n">' + bdiLtr(fmtNum(res.pan, 1)) + '</td><td class="n">' + bdiLtr(fmtNum(res.pan / dr.value * 100, 1)) + '</td><td class="n">-</td></tr>';
    h += '</tbody></table></div>'
      + '<div class="kpis" style="margin-top:10px">' + kpi(bdiLtr(fmtNum(res.fm, 2)), t('fmLbl')) + kpi(bdiLtr(fmtNum(res.balance, 1) + '%'), t('balanceLbl')) + kpi(bdiLtr(fmtNum(res.balanceDiff, 1) + '%'), t('balanceDiffLbl')) + '</div>';
    if (res.balanceState === 'review') h += '<div class="msg warn">' + t('limitMissing') + '</div>';
    else if (res.balanceState === 'within') h += '<div class="msg ok">' + t('withinBal') + ' (' + bdiLtr(fmtNum(res.balanceDiff, 1) + '% ≤ ' + fmtNum(res.limit, 1) + '%') + ')</div>';
    else h += '<div class="msg warn">' + t('overBal') + ' (' + bdiLtr(fmtNum(res.balanceDiff, 1) + '% > ' + fmtNum(res.limit, 1) + '%') + ')</div>';
    $('#svOut').innerHTML = h;
  };
  $('#svDry').oninput = sieveOut; $('#svLim').oninput = sieveOut; $('#svPan').oninput = sieveOut;
  $$('input[data-sieve]').forEach(inp => { inp.oninput = sieveOut; });
  function wsOut() {
    const d = parseNumStrict($('#wsD').value), e = parseNumStrict($('#wsE').value);
    if (!d.ok || d.value <= 0) { $('#wsOut').innerHTML = ''; return; }
    const ws = waterSplit(d.value, aggFree, e.ok ? e.value : null);
    const sgn = v => (v > 0 ? '+' : '') + fmtNum(v, 1);
    $('#wsOut').innerHTML = '<div class="tbl"><table><tbody>'
      + '<tr><th>' + t('wsDesign') + '</th><td class="n">' + bdiLtr(fmtNum(ws.design, 1)) + '</td></tr>'
      + '<tr><th>' + t('wsAggAdj') + '</th><td class="n">' + bdiLtr(sgn(ws.aggAdjust)) + '</td></tr>'
      + '<tr><th>' + t('wsExt') + '</th><td class="n">' + bdiLtr(fmtNum(ws.added, 1)) + '</td></tr>'
      + '</tbody></table></div>'
      + '<div class="kpis" style="margin-top:10px">' + kpi(bdiLtr(fmtNum(ws.mixer, 1)), t('wsMixer')) + kpi(bdiLtr(fmtNum(ws.total, 1)), t('wsTotal')) + '</div>'
      + (aggFree == null ? '<div class="msg info">' + t('wsNoAgg') + '</div>' : '')
      + (ws.mixerNegative ? '<div class="msg warn">' + t('wsNeg') + '</div>' : '');
  }
  $('#wsD').oninput = wsOut; $('#wsE').oninput = wsOut;
  const cvFill = () => {
    const keys = Object.keys(UNITS[$('#cvKind').value]);
    const opts2 = keys.map(u => '<option value="' + u + '">' + bdiLtr(UNIT_LABELS[u]) + '</option>').join('');
    $('#cvFrom').innerHTML = opts2; $('#cvTo').innerHTML = opts2;
    $('#cvTo').selectedIndex = Math.min(1, keys.length - 1);
  };
  const cvOut = () => {
    const vr = parseNumStrict($('#cvVal').value);
    const r = vr.ok ? convertUnit($('#cvKind').value, $('#cvFrom').value, $('#cvTo').value, vr.value) : null;
    if (r == null) { $('#cvOut').innerHTML = ''; return; }
    $('#cvOut').innerHTML = '<div class="kpis" style="margin-top:10px">' + kpi(bdiLtr(fmtNum(r, Math.abs(r) < 10 ? 3 : 2) + ' ' + UNIT_LABELS[$('#cvTo').value]), t('convResult')) + '</div>';
  };
  const c88Out = () => {
    const f = parseNumStrict($('#c8F').value), fcu = f.ok ? f.value : NaN;
    const cl = parseList($('#c8C').value);
    let h = '';
    if (!cl.empty && !cl.bad) {
      const ca = cubeAverage(cl.vals, 20);
      if (!ca.ok) h = '<div class="msg warn">' + t('c88Need3') + '</div>';
      else h = '<div class="kpis" style="margin-top:10px">' + kpi(bdiLtr(fmtNum(ca.average, 1)), t('c88Avg')) + kpi(ca.dropped.length ? bdiLtr(ca.dropped.join(', ')) : '-', t('c88Dropped')) + '</div>';
    } else if (cl.bad) h = '<div class="msg warn">' + t('badNumber') + '</div>';
    $('#c8COut').innerHTML = h;
    const bl = parseList($('#c8B').value);
    const ck = (bl.empty || bl.bad) ? null : clause88Check(bl.vals, fcu, 5);
    let bh = bl.bad ? '<div class="msg warn">' + t('badNumber') + '</div>' : '';
    if (ck) {
      bh += '<div class="kpis" style="margin-top:10px">' + kpi(ck.belowFcu + '/' + ck.n, t('c88BelowFcu')) + kpi(bdiLtr(fmtNum(ck.failShare, 1) + '%'), t('c88Share')) + kpi(bdiLtr(fmtNum(ck.runAvg, 1)), t('c88Run')) + '</div>'
        + '<div class="msg ' + (ck.shareOk ? 'ok' : 'warn') + '">' + t(ck.shareOk ? 'c88ShareOk' : 'c88ShareBad') + '</div>'
        + '<div class="msg ' + (ck.floorOk ? 'ok' : 'warn') + '">' + t(ck.floorOk ? 'c88FloorOk' : 'c88FloorBad') + (ck.floorOk ? '' : ' (' + ck.belowFloor + ')') + '</div>'
        + '<div class="msg ' + (ck.runOk ? 'ok' : 'warn') + '">' + t(ck.runOk ? 'c88RunOk' : 'c88RunBad') + '</div>'
        + '<div class="note">' + esc(verifNote()) + '</div>';
    }
    $('#c8BOut').innerHTML = bh;
    const vr = parseNumStrict($('#c8V').value), sp = vr.ok ? samplingPlan(vr.value) : null;
    $('#c8VOut').innerHTML = sp ? '<div class="kpis" style="margin-top:10px">' + kpi(sp.cubes, t('c88SampOut')) + kpi(sp.d7, t('c88D7')) + kpi(sp.d28, t('c88D28')) + '</div>' : '';
  };
  ['c8F', 'c8C', 'c8B', 'c8V'].forEach(id => { $('#' + id).oninput = c88Out; });
  cvFill();
  $('#cvKind').onchange = () => { cvFill(); cvOut(); };
  $('#cvFrom').onchange = cvOut; $('#cvTo').onchange = cvOut; $('#cvVal').oninput = cvOut;
}

// ---------- more: KPIs, settings, sync ----------
