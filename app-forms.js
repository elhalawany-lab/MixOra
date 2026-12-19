/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra Go - standalone mobile PWA. Part 10 of 11: chart, calibration, NCR, pour and receiving forms. Split out of app.js in v2.14.0; same code, same order. */
'use strict';
function drawKpiChart(cv, perMix) {
  if (!cv) return;
  const keys = Object.keys(perMix).filter(k => perMix[k].avg != null);
  const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, cv.width, cv.height);
  if (!keys.length) return;
  const max = Math.max.apply(null, keys.map(k => perMix[k].avg)) * 1.15 || 1;
  const bw = Math.min(80, (cv.width - 40) / keys.length - 16);
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#4f46e5';
  const ink = getComputedStyle(document.documentElement).getPropertyValue('--mut').trim() || '#888';
  keys.forEach((k, i) => {
    const p = perMix[k], h = (p.avg / max) * (cv.height - 50);
    const x = 24 + i * (bw + 18), y = cv.height - 28 - h;
    ctx.fillStyle = accent; ctx.beginPath();
    const r = Math.min(8, bw / 2);
    ctx.moveTo(x, y + r); ctx.arcTo(x, y, x + r, y, r); ctx.arcTo(x + bw, y, x + bw, y + r, r);
    ctx.lineTo(x + bw, cv.height - 28); ctx.lineTo(x, cv.height - 28); ctx.closePath(); ctx.fill();
    ctx.fillStyle = ink; ctx.font = '12px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(fmtNum(p.avg, 1), x + bw / 2, y - 6);
    ctx.fillText(p.name.slice(0, 10), x + bw / 2, cv.height - 10);
  });
}

// ---------- NCR / CAPA + calibration + excel ----------
function calibInfo(e) {
  const months = parseInt(e.interval_months);
  const next = (e.last_cal && isFinite(months) && months > 0) ? addMonths(e.last_cal, months) : null;
  const today = todayStr();
  const state = !next ? 'ok' : next < today ? 'over' : (addDays(today, 14) >= next ? 'soon' : 'ok');
  return { next, state };
}
function ncrForm(existing, sets, count) {
  const e = existing || {};
  const code = e.code || ('NCR-' + todayStr().replace(/-/g, '').slice(2) + '-' + String((count || 0) + 1).padStart(2, '0'));
  const opts = '<option value="">-</option>' + (sets || []).map(s => '<option value="' + s.id + '"' + (e.set_id === s.id ? ' selected' : '') + '>' + esc(s.label) + '</option>').join('');
  const box = openModal('<h3>' + t('ncrTitle') + '</h3>'
    + '<div class="note">' + bdiLtr(code) + '</div>'
    + '<label>' + t('date') + ' <span class="req">*</span></label><input id="ncDate" type="date" value="' + esc(e.date || todayStr()) + '">'
    + '<label>' + t('ncrLink') + '</label><select id="ncSet">' + opts + '</select>'
    + '<label>' + t('ncrDesc') + ' <span class="req">*</span></label><input id="ncDesc" value="' + esc(e.description || '') + '">'
    + '<label>' + t('ncrSev') + '</label><select id="ncSev"><option value="minor"' + (e.severity !== 'major' ? ' selected' : '') + '>' + t('sevMinor') + '</option><option value="major"' + (e.severity === 'major' ? ' selected' : '') + '>' + t('sevMajor') + '</option></select>'
    + '<label>' + t('ncrRoot') + '</label><input id="ncRoot" value="' + esc(e.root_cause || '') + '">'
    + '<label>' + t('ncrCorr') + '</label><input id="ncCorr" value="' + esc(e.corrective || '') + '">'
    + '<label>' + t('ncrPrev') + '</label><input id="ncPrev" value="' + esc(e.preventive || '') + '">'
    + '<div class="row-actions"><button class="btn" id="ncSave">' + t('save') + '</button><button class="btn sec" id="ncCancel">' + t('cancel') + '</button></div>');
  $('#ncCancel', box).onclick = closeModal;
  $('#ncSave', box).onclick = async () => {
    const date = $('#ncDate', box).value, description = $('#ncDesc', box).value.trim();
    if (!date || !description) { toast(t('fillRequired')); return; }
    const rec = existing || { id: uid(), code, created_at: nowIso(), status: 'open' };
    Object.assign(rec, { date, description, set_id: $('#ncSet', box).value || null, severity: $('#ncSev', box).value, root_cause: $('#ncRoot', box).value.trim(), corrective: $('#ncCorr', box).value.trim(), preventive: $('#ncPrev', box).value.trim(), updated_at: nowIso() });
    await dbPut('ncrs', rec); closeModal(); toast(t('saved')); render();
  };
}
function calibForm(existing) {
  const e = existing || {};
  const box = openModal('<h3>' + t('calibTitle') + '</h3>'
    + '<label>' + t('calibName') + ' <span class="req">*</span></label><input id="ceName" value="' + esc(e.name || '') + '">'
    + '<div class="grid2"><div><label>' + t('calibLast') + ' <span class="req">*</span></label><input id="ceLast" type="date" value="' + esc(e.last_cal || todayStr()) + '"></div>'
    + '<div><label>' + t('calibEvery') + ' <span class="req">*</span></label><input id="ceInt" type="text" inputmode="numeric" value="' + esc(e.interval_months || 12) + '"></div></div>'
    + '<label>' + t('notes') + '</label><input id="ceNotes" value="' + esc(e.notes || '') + '">'
    + '<div class="row-actions"><button class="btn" id="ceSave">' + t('save') + '</button><button class="btn sec" id="ceCancel">' + t('cancel') + '</button></div>');
  $('#ceCancel', box).onclick = closeModal;
  $('#ceSave', box).onclick = async () => {
    const name = $('#ceName', box).value.trim(), last = $('#ceLast', box).value, intr = parseNumStrict($('#ceInt', box).value);
    if (!name || !last) { toast(t('fillRequired')); return; }
    if (!intr.ok || intr.value <= 0) { toast(t('badNumber')); return; }
    const rec = existing || { id: uid(), created_at: nowIso() };
    Object.assign(rec, { name, last_cal: last, interval_months: Math.round(intr.value), notes: $('#ceNotes', box).value.trim(), updated_at: nowIso() });
    await dbPut('equipment', rec); closeModal(); toast(t('saved')); render();
  };
}
function nextPourNo(pours) {
  let mx = 0;
  (pours || []).forEach(p => { const mm = /^P-(\d+)$/.exec(p.pour_no || ''); if (mm) mx = Math.max(mx, parseInt(mm[1], 10)); });
  return 'P-' + String(mx + 1).padStart(3, '0');
}
async function pourForm(existing, pours, plants) {
  const mixes = await dbAll('mixes');
  mixes.sort((a, b) => a.name.localeCompare(b.name));
  const e = existing || {};
  const opts = '<option value="">-</option>' + mixes.map(m => '<option value="' + m.id + '"' + (e.mix_id === m.id ? ' selected' : '') + '>' + esc(m.name) + '</option>').join('');
  const uniq = key => { const s = {}; (pours || []).forEach(p => { if (p[key]) s[p[key]] = 1; }); return Object.keys(s); };
  const dl = (id, vals) => '<datalist id="' + id + '">' + vals.map(v => '<option value="' + esc(v) + '">').join('') + '</datalist>';
  const box = openModal('<h3>' + t('pourNew') + '</h3>'
    + '<label>' + t('mix') + ' <span class="req">*</span></label><select id="pfMix">' + opts + '</select>'
    + '<div class="grid2"><div><label>' + t('batchVol') + ' <span class="req">*</span></label><input id="pfVol" type="text" inputmode="decimal" value="' + esc(e.vol || '') + '" placeholder="12"></div>'
    + '<div><label>' + t('pourWaste') + '</label><input id="pfWaste" type="text" inputmode="decimal" value="' + esc(e.waste_pct != null ? e.waste_pct : '') + '" placeholder="2"></div></div>'
    + '<div class="grid2"><div><label>' + t('pourTruck') + '</label><input id="pfTruck" type="text" inputmode="decimal" value="' + esc(e.truck_m3 || '') + '" placeholder="6"></div>'
    + '<div><label>' + t('pourNo') + '</label><input id="pfNo" value="' + esc(e.pour_no || nextPourNo(pours)) + '"' + (e.pour_no ? '' : ' readonly') + '></div></div>'
    + '<div class="grid2"><div><label>' + t('technician') + '</label><input id="pfTech" list="pfDlTech" value="' + esc(e.technician || '') + '">' + dl('pfDlTech', uniq('technician')) + '</div>'
    + '<div><label>' + t('pourTime') + '</label><input id="pfTime" type="time" value="' + esc(e.time || '') + '"></div></div>'
    + '<div class="grid2"><div><label>' + t('shift') + '</label><select id="pfShift">'
    + '<option value="auto"' + (!e.shift || !e.shift_overridden ? ' selected' : '') + '>' + t('shiftAuto') + '</option>'
    + '<option value="official"' + (e.shift_overridden && e.shift === 'official' ? ' selected' : '') + '>' + t('shiftOfficial') + '</option>'
    + '<option value="overtime"' + (e.shift_overridden && e.shift === 'overtime' ? ' selected' : '') + '>' + t('shiftOvertime') + '</option></select></div>'
    + '<div><label>' + t('plant') + '</label><select id="pfPlant"><option value="">-</option>' + (plants || []).map(pl => '<option value="' + pl.id + '"' + (e.plant_id === pl.id ? ' selected' : '') + '>' + esc(pl.name) + '</option>').join('') + '</select></div></div>'
    + '<label>' + t('pourCompany') + '</label><input id="pfComp" list="pfDlComp" value="' + esc(e.company || '') + '">' + dl('pfDlComp', uniq('company'))
    + '<label>' + t('pourSite') + '</label><input id="pfSite" list="pfDlSite" value="' + esc(e.site || '') + '">' + dl('pfDlSite', uniq('site'))
    + '<label>' + t('notes') + '</label><input id="pfNotes" value="' + esc(e.notes || '') + '">'
    + '<div class="row-actions"><button class="btn" id="pfSave">' + t('save') + '</button><button class="btn sec" id="pfCancel">' + t('cancel') + '</button></div>');
  $('#pfCancel', box).onclick = closeModal;
  $('#pfSave', box).onclick = async () => {
    const m = mixes.find(x => x.id === $('#pfMix', box).value);
    const vr = parseNumStrict($('#pfVol', box).value);
    if (!m || !vr.ok || vr.value <= 0) { toast(t('fillRequired')); return; }
    const wr = parseNumStrict($('#pfWaste', box).value), tr = parseNumStrict($('#pfTruck', box).value);
    // snapshot the mix quantities so the sheet stays right even if the mix is edited later
    const perM3 = { cement: m.cement_kg, water: m.water_l, sand: m.sand_kg, admix: m.admixture_ml, admix2: m.admixture2_l };
    if (m.gravel1_kg != null || m.gravel2_kg != null) { perM3.gravel1 = m.gravel1_kg; perM3.gravel2 = m.gravel2_kg; }
    else perM3.gravel = m.gravel_kg;
    const rec = existing || { id: uid(), created_at: nowIso() };
    const ptime = $('#pfTime', box).value || null;
    const shSel = $('#pfShift', box).value;
    const plantSel = (plants || []).find(pl => pl.id === $('#pfPlant', box).value);
    Object.assign(rec, {
      pour_no: ($('#pfNo', box).value.trim() || nextPourNo(pours)),
      date: rec.date || todayStr(), mix_id: m.id, mix_name: m.name,
      vol: vr.value, waste_pct: wr.ok ? wr.value : 0, truck_m3: (tr.ok && tr.value > 0) ? tr.value : null,
      technician: $('#pfTech', box).value.trim() || null, time: ptime,
      shift: shSel === 'auto' ? shiftFromTime(ptime) : shSel, shift_overridden: shSel !== 'auto',
      plant_id: plantSel ? plantSel.id : null, plant_name: plantSel ? plantSel.name : null,
      company: $('#pfComp', box).value.trim(), site: $('#pfSite', box).value.trim(), notes: $('#pfNotes', box).value.trim(),
      per_m3: perM3, updated_at: nowIso()
    });
    await dbPut('pours', rec); closeModal(); toast(t('saved')); render();
  };
}
function pourView(p) {
  if (!p) return;
  let h = '<h3>' + bdiLtr(p.pour_no) + ' · ' + bdiAr(p.mix_name || '-') + '</h3>'
    + '<div class="note">' + bdiLtr(p.date) + (isFriday(p.date) ? ' <span class="badge mut">' + t('friday') + '</span>' : '')
    + (p.time ? ' · ' + bdiLtr(p.time) : '')
    + (p.shift ? ' · ' + t(p.shift === 'overtime' ? 'shiftOvertime' : 'shiftOfficial') : '')
    + (p.technician ? ' · ' + bdiAr(p.technician) : '')
    + (p.plant_name ? ' · ' + bdiAr(p.plant_name) : '')
    + (p.company ? ' · ' + bdiAr(p.company) : '') + (p.site ? ' · ' + bdiAr(p.site) : '')
    + (p.element ? ' · ' + bdiAr(p.element) : '') + (p.notes ? '<br>' + bdiAr(p.notes) : '') + '</div>';
  const ps = pourSheet(p.per_m3 || {}, p.vol, p.waste_pct, p.truck_m3);
  if (ps) {
    h += '<h3>' + t('pourTotal') + ' · ' + bdiLtr(fmtNum(ps.totalVol, 2)) + ' m³</h3><div class="tbl"><table><thead><tr><th></th><th class="n">/ m³</th><th class="n">' + t('pourTotal') + '</th></tr></thead><tbody>';
    ps.parts.forEach(pt => { h += '<tr><th>' + t(pt.key) + '</th><td class="n">' + bdiLtr(fmtNum(pt.perM3, 1)) + '</td><td class="n"><b>' + bdiLtr(fmtNum(pt.total, 0) + ' ' + pt.unit) + '</b></td></tr>'; });
    h += '</tbody></table></div>';
    if (ps.trucks) {
      h += '<h3>' + t('pourTrucks') + ' (' + bdiLtr(fmtNum(ps.truckM3, 1)) + ' m³)</h3><div class="tbl"><table><thead><tr><th>' + t('truckN') + '</th><th class="n">m³</th>'
        + ps.parts.map(pt => '<th class="n">' + esc(t(pt.key).replace(/\s*\(.+\)/, '')) + '</th>').join('') + '</tr></thead><tbody>';
      ps.trucks.forEach(tr2 => {
        h += '<tr><td>' + tr2.n + '</td><td class="n">' + bdiLtr(fmtNum(tr2.vol, 2)) + '</td>'
          + ps.parts.map(pt => '<td class="n">' + bdiLtr(fmtNum(tr2.materials[pt.key], 0)) + '</td>').join('') + '</tr>';
      });
      h += '</tbody></table></div>';
    }
  }
  const box = openModal(h + '<div class="row-actions"><button class="btn sec" id="pvClose">' + t('close') + '</button></div>');
  $('#pvClose', box).onclick = closeModal;
}
function recvForm(existing) {
  const e = existing || {};
  const box = openModal('<h3>' + t('recvTitle') + '</h3>'
    + '<label>' + t('recvMaterial') + ' <span class="req">*</span></label><input id="rcMat" value="' + esc(e.material || '') + '" placeholder="' + t('cement').replace(/\s*\(.+\)/, '') + '">'
    + '<div class="grid2"><div><label>' + t('date') + ' <span class="req">*</span></label><input id="rcDate" type="date" value="' + esc(e.date || todayStr()) + '"></div>'
    + '<div><label>' + t('recvLot') + '</label><input id="rcLot" value="' + esc(e.lot || '') + '"></div></div>'
    + '<label>' + t('recvSupplier') + '</label><input id="rcSup" value="' + esc(e.supplier || '') + '">'
    + '<label>' + t('recvSource') + '</label><input id="rcSrc" value="' + esc(e.source || '') + '">'
    + '<label>' + t('notes') + '</label><input id="rcNotes" value="' + esc(e.notes || '') + '">'
    + '<div class="row-actions"><button class="btn" id="rcSave">' + t('save') + '</button><button class="btn sec" id="rcCancel">' + t('cancel') + '</button></div>');
  $('#rcCancel', box).onclick = closeModal;
  $('#rcSave', box).onclick = async () => {
    const material = $('#rcMat', box).value.trim(), date = $('#rcDate', box).value;
    if (!material || !date) { toast(t('fillRequired')); return; }
    const rec = existing || { id: uid(), created_at: nowIso(), status: 'review' };
    Object.assign(rec, { material, date, lot: $('#rcLot', box).value.trim(), supplier: $('#rcSup', box).value.trim(), source: $('#rcSrc', box).value.trim(), notes: $('#rcNotes', box).value.trim(), updated_at: nowIso() });
    await dbPut('receiving', rec); closeModal(); toast(t('saved')); render();
  };
}
