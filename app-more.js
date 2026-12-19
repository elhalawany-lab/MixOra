/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra Go - standalone mobile PWA. Part 9 of 11: more tab view. Split out of app.js in v2.14.0; same code, same order. */
'use strict';
async function renderMore(main) {
  const [k, ncrs, eq, sets, recvs, pours, plants] = await Promise.all([computeKpis(), dbAll('ncrs'), dbAll('equipment'), dbAll('sets'), dbAll('receiving'), dbAll('pours'), dbAll('plants')]);
  let html = '<div class="card"><button class="btn block" id="moTools">' + t('tools') + '</button></div><div class="card"><h2>' + t('kpis') + '</h2><div class="kpis">'
    + kpi(fmtNum(k.totalSets, 0), t('totalSets')) + kpi(k.tested + '/' + k.totalSpecs, t('tested'))
    + kpi(k.passRate != null ? k.passRate + '%' : '-', t('passRate')) + '</div>'
    + '<h3>' + t('chartAvg') + '</h3><canvas class="chart" id="kpiChart" width="600" height="220"></canvas></div>';
  html += '<div class="card"><h2>' + t('sync') + '</h2><div class="note">' + t('importQ') + '</div>'
    + '<div class="row-actions"><button class="btn" id="syExport">' + t('export') + '</button><button class="btn sec" id="syImportBtn">' + t('import') + '</button><button class="btn sec" id="syExcel">' + t('excelExport') + '</button></div>'
    + '<input type="file" id="syFile" accept=".json,application/json" style="display:none"></div>';
  const cnt = {}; for (const n of ALL_TABLES) cnt[n] = (await dbAllRaw(n)).length;
  const cntTxt = ALL_TABLES.map(n => n + ' ' + cnt[n]).join(' · ');
  const lastBk = S.lastBackupAt ? new Date(S.lastBackupAt).toISOString().slice(0, 10) : t('bkNever');
  html += '<div class="card"><h2>' + t('bkTitle') + '</h2><div class="note">' + t('bkNote') + '</div>'
    + '<div class="note"><b>' + t('bkCounts') + ':</b> ' + bdiLtr(cntTxt) + '<br>' + t('bkCountsNote') + '</div>'
    + '<div class="note">' + t('bkLast') + ': ' + bdiLtr(lastBk) + '</div>'
    + '<div class="row-actions"><button class="btn" id="bkExport">' + t('bkExport') + '</button><button class="btn sec" id="bkRestoreBtn">' + t('bkRestore') + '</button></div>'
    + '<input type="file" id="bkFile" accept=".json,application/json" style="display:none">'
    + '<label class="note" style="display:block;margin-top:10px">' + t('bkEvery') + '</label><input type="number" id="bkDays" min="0" max="365" inputmode="numeric" value="' + (Number(S.backupDays) || 0) + '"></div>';
  html += '<div class="card"><h2>' + t('ntTitle') + '</h2><div class="note">' + t('ntNote') + '</div>'
    + (S.notifOn ? '<div class="note"><b>' + t('ntOn') + '</b></div>' : '')
    + '<div class="row-actions"><button class="btn ' + (S.notifOn ? 'sec' : '') + '" id="ntBtn">' + (S.notifOn ? t('ntDisable') : t('ntEnable')) + '</button></div></div>';
  // NCR / CAPA log (phone-local)
  html += '<div class="card"><h2>' + t('ncrTitle') + '</h2><div class="note">' + t('ncrNote') + '</div>';
  if (!ncrs.length) html += '<div class="empty">' + t('ncrNone') + '</div>';
  ncrs.sort((a, b) => (b.date + (b.created_at || '')).localeCompare(a.date + (a.created_at || ''))).forEach(n => {
    const linked = n.set_id ? sets.find(s => s.id === n.set_id) : null;
    html += '<div class="list-item"><div class="li-main"><div class="li-title">' + bdiAr(n.code) + ' <span class="badge ' + (n.status === 'closed' ? 'ok' : (n.severity === 'major' ? 'bad' : 'warn')) + '">' + t(n.status === 'closed' ? 'ncrClosed' : 'ncrOpen') + '</span>'
      + ' <span class="badge mut">' + t(n.severity === 'major' ? 'sevMajor' : 'sevMinor') + '</span></div>'
      + '<div class="li-sub">' + bdiLtr(n.date) + (linked ? ' · ' + bdiAr(linked.label) : '') + (n.description ? '<br>' + bdiAr(n.description) : '') + '</div></div>'
      + '<div class="row-actions">' + (n.status !== 'closed' ? '<button class="btn sec small" data-ncr-close="' + n.id + '">' + t('ncrClosed') + '</button>' : '') + '<button class="btn danger small" data-ncr-del="' + n.id + '">' + t('del') + '</button></div></div>';
  });
  html += '<button class="btn" id="ncrAdd">' + t('ncrNew') + '</button></div>';
  // equipment calibration reminders (phone-local, optional)
  html += '<div class="card"><h2>' + t('calibTitle') + '</h2>';
  eq.forEach(e => {
    const ci = calibInfo(e);
    const b = ci.state === 'over' ? '<span class="badge bad">' + t('calibOver') + '</span>' : ci.state === 'soon' ? '<span class="badge warn">' + t('calibSoon') + '</span>' : '<span class="badge ok">' + t('calibOk') + '</span>';
    html += '<div class="list-item"><div class="li-main"><div class="li-title">' + bdiAr(e.name) + ' ' + b + '</div>'
      + '<div class="li-sub">' + t('calibLast') + ' ' + bdiLtr(e.last_cal || '-') + ' · ' + t('calibNext') + ' ' + bdiLtr(ci.next || '-') + '</div></div>'
      + '<div class="row-actions"><button class="btn sec small" data-cal-edit="' + e.id + '">' + t('edit') + '</button><button class="btn danger small" data-cal-del="' + e.id + '">' + t('del') + '</button></div></div>';
  });
  html += '<button class="btn" id="calAdd">' + t('calibNew') + '</button></div>';
  // material receiving log (phone-local)
  html += '<div class="card"><h2>' + t('recvTitle') + '</h2>';
  if (!recvs.length) html += '<div class="empty">' + t('recvNone') + '</div>';
  recvs.sort((a, b) => (b.date + (b.created_at || '')).localeCompare(a.date + (a.created_at || ''))).forEach(r => {
    const b = r.status === 'approved' ? '<span class="badge ok">' + t('stApproved') + '</span>' : r.status === 'rejected' ? '<span class="badge bad">' + t('stRejected') + '</span>' : '<span class="badge warn">' + t('stReview') + '</span>';
    html += '<div class="list-item"><div class="li-main"><div class="li-title">' + bdiAr(r.material) + ' ' + b + '</div>'
      + '<div class="li-sub">' + bdiLtr(r.date) + ' · ' + bdiAr(r.supplier || '-') + (r.source ? ' · ' + bdiAr(r.source) : '') + (r.lot ? ' · ' + bdiLtr(r.lot) : '') + (r.notes ? '<br>' + bdiAr(r.notes) : '') + '</div></div>'
      + '<div class="row-actions">' + (r.status === 'review' ? '<button class="btn sec small" data-recv-approve="' + r.id + '">' + t('approve') + '</button><button class="btn danger small" data-recv-reject="' + r.id + '">' + t('reject') + '</button>' : '') + '<button class="btn danger small" data-recv-del="' + r.id + '">' + t('del') + '</button></div></div>';
  });
  html += '<button class="btn" id="recvAdd">' + t('recvNew') + '</button></div>';
  // pour / batch sheets (phone-local)
  html += '<div class="card"><h2>' + t('pourTitle') + '</h2><div class="note">' + t('pourNote') + '</div>';
  if (!pours.length) html += '<div class="empty">' + t('pourNone') + '</div>';
  pours.sort((a, b) => (b.date + (b.created_at || '')).localeCompare(a.date + (a.created_at || ''))).forEach(p => {
    html += '<div class="list-item"><div class="li-main"><div class="li-title">' + bdiLtr(p.pour_no) + ' <span class="badge mut">' + bdiAr(p.mix_name || '-') + '</span></div>'
      + '<div class="li-sub">' + bdiLtr(p.date) + (isFriday(p.date) ? ' <span class="badge mut">' + t('friday') + '</span>' : '') + ' · ' + bdiLtr(fmtNum(p.vol, 2)) + ' m³'
      + (p.shift ? ' · <span class="badge ' + (p.shift === 'overtime' ? 'warn' : 'info') + '">' + t(p.shift === 'overtime' ? 'shiftOvertime' : 'shiftOfficial') + '</span>' : '')
      + (p.technician ? ' · ' + bdiAr(p.technician) : '') + (p.company ? ' · ' + bdiAr(p.company) : '') + (p.site ? ' · ' + bdiAr(p.site) : '') + '</div></div>'
      + '<div class="row-actions"><button class="btn sec small" data-pour-view="' + p.id + '">' + t('pourView') + '</button><button class="btn danger small" data-pour-del="' + p.id + '">' + t('del') + '</button></div></div>';
  });
  html += '<button class="btn" id="pourAdd">' + t('pourNew') + '</button></div>';
  // plants (multi-plant / multi-mixer profiles)
  html += '<div class="card"><h2>' + t('plantsTitle') + '</h2>';
  if (!plants.length) html += '<div class="empty">' + t('plantNone') + '</div>';
  plants.forEach(pl => {
    html += '<div class="list-item"><div class="li-main"><div class="li-title">' + bdiAr(pl.name)
      + (S.defaultPlantId === pl.id ? ' <span class="badge ok">' + t('plantDefault') + '</span>' : '') + '</div>'
      + '<div class="li-sub">' + t('plantMixer') + ': ' + bdiLtr(fmtNum(pl.mixer_m3, 2)) + '</div></div>'
      + '<div class="row-actions"><button class="btn sec small" data-plant-edit="' + pl.id + '">' + t('edit') + '</button><button class="btn danger small" data-plant-del="' + pl.id + '">' + t('del') + '</button></div></div>';
  });
  html += '<button class="btn" id="plantAdd">' + t('plantNew') + '</button></div>';
  // technician productivity (monthly)
  html += '<div class="card"><h2>' + t('tpTitle') + '</h2><div class="note">' + t('tpNote') + '</div>'
    + '<label>' + t('tpMonth') + '</label><input id="tpMonth" type="month" value="' + todayStr().slice(0, 7) + '">'
    + '<div id="tpOut"></div>'
    + '<div class="row-actions noprint"><button class="btn sec small" id="tpPrint">' + t('print') + '</button><button class="btn sec small" id="tpExcel">' + t('excelExport') + '</button></div></div>';
  html += '<div class="card"><h2>' + t('settings') + '</h2>'
    + '<label>' + t('language') + '</label><select id="stLang"><option value="ar"' + (S.lang === 'ar' ? ' selected' : '') + '>العربية</option><option value="en"' + (S.lang === 'en' ? ' selected' : '') + '>English</option></select>'
    + '<label>' + t('theme') + '</label><select id="stTheme"><option value="auto"' + (S.theme === 'auto' ? ' selected' : '') + '>' + t('auto') + '</option><option value="light"' + (S.theme === 'light' ? ' selected' : '') + '>' + t('light') + '</option><option value="dark"' + (S.theme === 'dark' ? ' selected' : '') + '>' + t('dark') + '</option></select>'
    + '<label>' + t('verifLabel') + '</label><div class="row-actions"><span class="badge ' + (S.verification === 'verified' ? 'ok' : 'warn') + '" style="align-self:center">' + verifLabel() + '</span>'
    + '<button class="btn sec small" id="stVerifBtn">' + (S.verification === 'verified' ? t('unverifyBtn') : t('verifyBtn') + '…') + '</button></div>'
    + (S.verification === 'verified' && S.verificationAt ? '<div class="note">' + esc(verifNote()) + '</div>' : '')
    + '<label>' + t('units') + '</label><div class="grid2"><select id="stSU"><option value="kgcm2"' + (S.strengthUnit === 'kgcm2' ? ' selected' : '') + '>' + t('kgcm2') + '</option><option value="mpa"' + (S.strengthUnit === 'mpa' ? ' selected' : '') + '>' + t('mpa') + '</option></select>'
    + '<select id="stLU"><option value="ton"' + (S.loadUnit === 'ton' ? ' selected' : '') + '>' + t('ton') + '</option><option value="kn"' + (S.loadUnit === 'kn' ? ' selected' : '') + '>' + t('kn') + '</option></select></div>'
    + '<h3>' + t('brand') + '</h3><div class="grid2"><div><label>' + t('brand') + '</label><input id="stBrand" value="' + esc(S.brandTitle) + '"></div>'
    + '<div><label>' + t('brandSubT') + '</label><input id="stBrandSub" value="' + esc(S.brandSub) + '"></div></div>'
    + '<label>' + t('accentT') + '</label><input id="stAccent" type="color" value="' + esc(S.accent) + '" style="padding:4px;height:52px">'
    + '<h3>' + t('logoTitle') + '</h3><div class="msg info">' + t('logoNote') + '</div>'
    + '<label>' + t('companyT') + '</label><input id="stCompany" value="' + esc(repCompany()) + '">'
    + (repLogo() ? '<div style="text-align:center;background:#fff;border-radius:12px;padding:10px;margin:8px 0"><img src="' + repLogo() + '" style="max-height:72px;max-width:100%"></div>' : '')
    + '<div class="row-actions"><button class="btn sec small" id="logoBtn">' + t('logoUpload') + '</button>'
    + (repLogo() ? '<button class="btn danger small" id="logoClear">' + t('logoClear') + '</button>' : '')
    + '<input type="file" id="logoFile" accept="image/png,image/jpeg" style="display:none"></div>'
    + '<h3>' + t('sigTitle') + '</h3><div class="msg info">' + t('sigNote') + '</div>'
    + (S.sig ? '<div style="text-align:center;background:#fff;border-radius:12px;padding:10px;margin:8px 0"><img src="' + S.sig + '" style="max-height:72px;max-width:100%;mix-blend-mode:multiply"></div>' : '')
    + '<div class="row-actions"><button class="btn sec small" id="sigBtn">' + t('sigUpload') + '</button>'
    + (S.sig ? '<button class="btn danger small" id="sigClear">' + t('sigClear') + '</button>' : '')
    + '<input type="file" id="sigFile" accept="image/*" style="display:none"></div>'
    + '<label>' + t('sigSlotT') + '</label><select id="sigSlot">' + [t('rpSigQC'), t('rpSigLab'), t('rpSigPM')].map((lb, i) => '<option value="' + i + '"' + (i === sigSlotIdx() ? ' selected' : '') + '>' + esc(lb) + '</option>').join('') + '</select>'
    + codesCardHtml()
    + '<h3>' + t('ecpTitle') + ' <span class="badge warn">' + t('unverified') + '</span></h3><div class="msg warn">' + t('ecpNote') + '</div>'
    + '<label>' + t('presetLbl') + '</label><select id="ecPreset"><option value="c88"' + (ecpPreset() === 'c88' ? ' selected' : '') + '>' + t('presetC88') + '</option><option value="default"' + (ecpPreset() === 'default' ? ' selected' : '') + '>' + t('presetDef') + '</option><option value="custom"' + (ecpPreset() === 'custom' ? ' selected' : '') + '>' + t('presetCustom') + '</option></select>'
    + (S.clauseRef ? '<div class="note">' + t('c88Ref') + ': ' + bdiLtr(clauseLabel(S.clauseRef)) + (clauseIsC88(S.clauseRef) ? '<br>' + esc(t('c88Partial')) : '') + '</div>' : '')
    + '<div class="grid2"><div><label>' + t('ecSingle') + '</label><input id="ecS" type="text" inputmode="decimal" value="' + S.ecp.singleTestMinRatio + '"></div>'
    + '<div><label>' + t('ecCount') + '</label><input id="ecC" type="text" inputmode="numeric" value="' + S.ecp.movingAvgCount + '"></div>'
    + '<div><label>' + t('ecAvg') + '</label><input id="ecM" type="text" inputmode="decimal" value="' + S.ecp.movingAvgMinRatio + '"></div>'
    + '<div><label>' + t('ecOut') + '</label><input id="ecO" type="text" inputmode="decimal" value="' + S.ecp.outlierRatio + '"></div>'
    + '<div><label>' + t('ecMin') + '</label><input id="ecN" type="text" inputmode="numeric" value="' + S.ecp.minSpecimens + '"></div>'
    + '<div><label>m3 / set</label><input id="ecM3" type="text" inputmode="numeric" value="' + S.m3PerSet + '"></div></div>'
    + '<h3>' + t('sgTitle') + (S.matSGEst ? ' <span class="badge warn">' + t('sgEst') + '</span>' : '') + '</h3>'
    + '<div class="grid2"><div><label>' + t('sgCement') + '</label><input id="sgC" type="text" inputmode="decimal" value="' + S.matSG.cement + '"></div>'
    + '<div><label>' + t('sgSand') + '</label><input id="sgS" type="text" inputmode="decimal" value="' + S.matSG.sand + '"></div>'
    + '<div><label>' + t('sgG1') + '</label><input id="sgG1" type="text" inputmode="decimal" value="' + S.matSG.g1 + '"></div>'
    + '<div><label>' + t('sgG2') + '</label><input id="sgG2" type="text" inputmode="decimal" value="' + S.matSG.g2 + '"></div></div>'
    + '<h3>' + t('absSand').replace(/\s*%\s*$/, '') + ' / ' + t('mrAbs') + (S.aggAbsEst ? ' <span class="badge warn">' + t('sgEst') + '</span>' : '') + '</h3>'
    + '<div class="grid2"><div><label>' + t('absSand') + '</label><input id="abS" type="text" inputmode="decimal" value="' + S.aggAbs.sand + '"></div>'
    + '<div><label>' + t('absG1') + '</label><input id="abG1" type="text" inputmode="decimal" value="' + S.aggAbs.g1 + '"></div>'
    + '<div><label>' + t('absG2') + '</label><input id="abG2" type="text" inputmode="decimal" value="' + S.aggAbs.g2 + '"></div>'
    + '<div><label>' + t('mrStaleH') + '</label><input id="stStale" type="text" inputmode="numeric" value="' + S.moistureStaleHours + '"></div></div>'
    + '<label>' + t('agesLbl') + '</label><input id="stAges" value="' + esc(S.defAges || '7,28') + '"><div class="note">' + t('agesNote') + '</div>'
    + '<div class="row-actions"><button class="btn" id="stSave">' + t('save') + '</button></div>'
    + '<div class="note" style="margin-top:12px">' + t('aboutVer') + '</div>'
    + '<div class="note" style="margin-top:6px">' + (S.lang === 'en' ? '© 2026 Eng. Mahmoud Elhalawany. All rights reserved. Copying, modifying, redistributing or reselling this software without written permission is prohibited.' : '© 2026 المهندس محمود الحلواني. جميع الحقوق محفوظة. ممنوع نسخ البرنامج أو تعديله أو إعادة توزيعه أو بيعه بدون إذن كتابي.') + '</div></div>';
  let swCache = '-'; try { swCache = (await caches.keys()).filter(x => /^mixora-go-/.test(x)).join(', ') || '-'; } catch (e) {}
  html += '<div class="card"><div class="note" id="appVer" dir="ltr" style="text-align:center;direction:ltr">MixOra CMD ' + esc(APP_VERSION) + ' · cache ' + esc(swCache) + '</div></div>';
  main.innerHTML = html;
  drawKpiChart($('#kpiChart'), k.perMix);
  $('#syExport').onclick = syncExport;
  $('#syImportBtn').onclick = () => $('#syFile').click();
  $('#syFile').onchange = e => { if (e.target.files[0]) syncImport(e.target.files[0]); e.target.value = ''; };
  $('#syExcel').onclick = excelExport;
  $('#moTools').onclick = () => go('tools');
  $('#bkExport').onclick = fullBackupExport;
  $('#bkRestoreBtn').onclick = () => $('#bkFile').click();
  $('#bkFile').onchange = e => { if (e.target.files[0]) syncImport(e.target.files[0]); e.target.value = ''; };
  $('#bkDays').onchange = e => { const n = Math.max(0, Math.min(365, parseInt(e.target.value, 10) || 0)); S.backupDays = n; saveSettings(); };
  $('#ntBtn').onclick = toggleNotifications;
  $('#ncrAdd').onclick = () => ncrForm(null, sets, ncrs.length);
  $$('[data-ncr-close]', main).forEach(b => b.onclick = async () => {
    if (await confirmDlg(t('ncrCloseQ'))) { const n = ncrs.find(x => x.id === b.dataset.ncrClose); n.status = 'closed'; n.closed_at = nowIso(); n.updated_at = nowIso(); await dbPut('ncrs', n); toast(t('saved')); render(); }
  });
  $$('[data-ncr-del]', main).forEach(b => b.onclick = async () => {
    if (await confirmDlg(t('confirmDelete'))) { await dbDel('ncrs', b.dataset.ncrDel); toast(t('deleted')); render(); }
  });
  $('#calAdd').onclick = () => calibForm(null);
  $$('[data-cal-edit]', main).forEach(b => b.onclick = () => calibForm(eq.find(x => x.id === b.dataset.calEdit)));
  $$('[data-cal-del]', main).forEach(b => b.onclick = async () => {
    if (await confirmDlg(t('confirmDelete'))) { await dbDel('equipment', b.dataset.calDel); toast(t('deleted')); render(); }
  });
  $('#recvAdd').onclick = () => recvForm(null);
  $('#pourAdd').onclick = () => pourForm(null, pours, plants);
  // plants handlers
  const plantForm = existing => {
    const e = existing || {};
    const box = openModal('<h3>' + t('plantNew') + '</h3>'
      + '<label>' + t('plantName') + ' <span class="req">*</span></label><input id="plName" value="' + esc(e.name || '') + '">'
      + '<label>' + t('plantMixer') + ' <span class="req">*</span></label><input id="plMixer" type="text" inputmode="decimal" value="' + esc(e.mixer_m3 != null ? e.mixer_m3 : (S.mixerM3 || '')) + '">'
      + '<label class="rl-opt"><input type="checkbox" id="plDef"' + (S.defaultPlantId === e.id ? ' checked' : '') + '> ' + t('plantSetDefault') + '</label>'
      + '<div class="row-actions"><button class="btn" id="plSave">' + t('save') + '</button><button class="btn sec" id="plCancel">' + t('cancel') + '</button></div>');
    $('#plCancel', box).onclick = closeModal;
    $('#plSave', box).onclick = async () => {
      const name = $('#plName', box).value.trim(), mr = parseNumStrict($('#plMixer', box).value);
      if (!name || !mr.ok || mr.value <= 0) { toast(t('fillRequired')); return; }
      const rec = existing || { id: uid(), created_at: nowIso() };
      Object.assign(rec, { name, mixer_m3: mr.value, updated_at: nowIso() });
      await dbPut('plants', rec);
      if ($('#plDef', box).checked) { S.defaultPlantId = rec.id; S.mixerM3 = mr.value; saveSettings(); }
      closeModal(); toast(t('saved')); render();
    };
  };
  $('#plantAdd').onclick = () => plantForm();
  $$('[data-plant-edit]', main).forEach(b => b.onclick = () => plantForm(plants.find(x => x.id === b.dataset.plantEdit)));
  $$('[data-plant-del]', main).forEach(b => b.onclick = async () => {
    if (await confirmDlg(t('confirmDelete'))) { await dbDel('plants', b.dataset.plantDel); if (S.defaultPlantId === b.dataset.plantDel) { S.defaultPlantId = null; saveSettings(); } toast(t('deleted')); render(); }
  });
  // technician productivity
  const tpDraw = () => {
    const month = $('#tpMonth').value;
    const tm = techMonthly(pours, month);
    let h = '';
    if (!tm.list.length) h = '<div class="empty">' + t('tpNoData') + '</div>';
    else {
      h += '<div class="tbl"><table><thead><tr><th>' + t('tpTech') + '</th><th class="n">' + t('tpPours') + '</th><th class="n">' + t('tpTotalM3') + '</th><th class="n">' + t('tpOffM3') + '</th><th class="n">' + t('tpOtM3') + '</th><th class="n">' + t('tpOtSessions') + '</th><th class="n">' + t('tpFridays') + '</th></tr></thead><tbody>';
      tm.list.forEach(r => {
        h += '<tr><td>' + (r.technician ? bdiAr(r.technician) : '<span class="badge mut">' + t('tpUnspec') + '</span>') + '</td><td class="n">' + r.pours + '</td><td class="n">' + bdiLtr(fmtNum(r.totalM3, 1)) + '</td><td class="n">' + bdiLtr(fmtNum(r.offM3, 1)) + '</td><td class="n">' + bdiLtr(fmtNum(r.otM3, 1)) + '</td><td class="n">' + r.otSessions + '</td><td class="n">' + r.fridays + '</td></tr>';
      });
      h += '<tr><th>' + t('tpTotals') + '</th><td class="n"><b>' + tm.totals.pours + '</b></td><td class="n"><b>' + bdiLtr(fmtNum(tm.totals.totalM3, 1)) + '</b></td><td class="n"><b>' + bdiLtr(fmtNum(tm.totals.offM3, 1)) + '</b></td><td class="n"><b>' + bdiLtr(fmtNum(tm.totals.otM3, 1)) + '</b></td><td class="n"><b>' + tm.totals.otSessions + '</b></td><td class="n"><b>' + tm.totals.fridays + '</b></td></tr></tbody></table></div>';
    }
    $('#tpOut').innerHTML = h;
  };
  $('#tpMonth').onchange = tpDraw; tpDraw();
  $('#tpPrint').onclick = () => window.print();
  $('#tpExcel').onclick = () => {
    if (typeof XLSX === 'undefined') { toast(t('excelNo')); return; }
    const month = $('#tpMonth').value, tm = techMonthly(pours, month);
    const rows = [[t('tpMonth'), month], [t('tpTech'), t('tpPours'), t('tpTotalM3'), t('tpOffM3'), t('tpOtM3'), t('tpOtSessions'), t('tpFridays')]];
    tm.list.forEach(r => rows.push([r.technician || t('tpUnspec'), r.pours, Number(fmtNum(r.totalM3, 2)), Number(fmtNum(r.offM3, 2)), Number(fmtNum(r.otM3, 2)), r.otSessions, r.fridays]));
    rows.push([t('tpTotals'), tm.totals.pours, Number(fmtNum(tm.totals.totalM3, 2)), Number(fmtNum(tm.totals.offM3, 2)), Number(fmtNum(tm.totals.otM3, 2)), tm.totals.otSessions, tm.totals.fridays]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), t('tpTitle').slice(0, 28));
    XLSX.writeFile(wb, 'technicians-' + month + '.xlsx');
  };
  $$('[data-pour-view]', main).forEach(b => b.onclick = () => pourView(pours.find(x => x.id === b.dataset.pourView)));
  $$('[data-pour-del]', main).forEach(b => b.onclick = async () => {
    if (await confirmDlg(t('confirmDelete'))) { await dbDel('pours', b.dataset.pourDel); toast(t('deleted')); render(); }
  });
  $$('[data-recv-approve]', main).forEach(b => b.onclick = async () => { const r = recvs.find(x => x.id === b.dataset.recvApprove); r.status = 'approved'; r.updated_at = nowIso(); await dbPut('receiving', r); toast(t('saved')); render(); });
  $$('[data-recv-reject]', main).forEach(b => b.onclick = async () => { const r = recvs.find(x => x.id === b.dataset.recvReject); r.status = 'rejected'; r.updated_at = nowIso(); await dbPut('receiving', r); toast(t('saved')); render(); });
  $$('[data-recv-del]', main).forEach(b => b.onclick = async () => {
    if (await confirmDlg(t('confirmDelete'))) { await dbDel('receiving', b.dataset.recvDel); toast(t('deleted')); render(); }
  });
  $('#logoBtn').onclick = () => $('#logoFile').click();
  $('#logoFile').onchange = e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      const MAXH = 240, sc = Math.min(1, MAXH / img.height);
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      { const lg = cv.toDataURL('image/png'); if (activeCompany().id === LEGACY_CID) { S.logo = lg; delete S.logoOff; } else activeCompany().logo = lg; }
      saveSettings(); toast(t('logoSaved')); render();
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => { toast(t('logoBad')); URL.revokeObjectURL(img.src); };
    img.src = URL.createObjectURL(f);
  };
  $('#sigBtn').onclick = () => $('#sigFile').click();
  $('#sigFile').onchange = e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const img = new Image();
    img.onload = () => { let url = null; try { url = processSignature(img); } catch (er) { console.error(er); } URL.revokeObjectURL(img.src); if (!url) { toast(t('sigBad')); return; } S.sig = url; saveSettings(); toast(t('sigSaved')); render(); };
    img.onerror = () => { toast(t('sigBad')); URL.revokeObjectURL(img.src); };
    img.src = URL.createObjectURL(f);
  };
  const sc2 = $('#sigClear'); if (sc2) sc2.onclick = () => { delete S.sig; saveSettings(); render(); };
  $('#sigSlot').onchange = e => { S.sigSlot = +e.target.value; saveSettings(); };
  const lc = $('#logoClear'); if (lc) lc.onclick = () => { if (activeCompany().id === LEGACY_CID) { delete S.logo; S.logoOff = true; } else delete activeCompany().logo; saveSettings(); render(); };
  $('#stVerifBtn').onclick = () => {
    if (S.verification === 'verified') { confirmDlg(t('unverifyQ')).then(ok => { if (ok) { S.verification = 'unverified'; delete S.verificationAt; delete S.verificationNote; saveSettings(); render(); } }); return; }
    const vb = openModal('<h3>' + t('verifyBtn') + '</h3><div class="msg warn">' + t('verifyGateMsg') + '</div>'
      + '<label>' + t('notes') + '</label><input id="vgNote" placeholder="' + t('verifyNotePh') + '">'
      + '<div class="note">' + t('date') + ': ' + bdiLtr(todayStr()) + '</div>'
      + '<div class="row-actions"><button class="btn" id="vgOk">' + t('verifyBtn') + '</button><button class="btn sec" id="vgNo">' + t('cancel') + '</button></div>');
    $('#vgNo', vb).onclick = closeModal;
    $('#vgOk', vb).onclick = () => { S.verification = 'verified'; S.verificationAt = nowIso(); S.verificationNote = $('#vgNote', vb).value.trim(); saveSettings(); closeModal(); toast(t('saved')); render(); };
  };
  $('#codeSel').onchange = e => {
    const id = e.target.value, c = CODE_TABLE[id];
    if (!c || !c.loaded) { toast(t('codeLocked')); render(); return; }
    S.codeId = id; saveSettings(); toast(t('saved')); render();
  };
  $('#ecPreset').onchange = e => {
    const v = e.target.value;
    if (v === 'c88') {
      S.ecp = { singleTestMinRatio: 0.90, movingAvgCount: 3, movingAvgMinRatio: 1.0, outlierRatio: S.ecp.outlierRatio, minSpecimens: 3 };
      S.ecpUserSet = true; S.clauseRef = CLAUSE_REF; saveSettings(); toast(t('c88Applied')); render();
    } else if (v === 'default') {
      S.ecp = Object.assign({}, ECP_DEFAULTS); S.ecpUserSet = false; delete S.clauseRef; saveSettings(); toast(t('saved')); render();
    }
  };
  $('#stSave').onclick = () => {
    S.lang = $('#stLang').value; S.theme = $('#stTheme').value;
    S.strengthUnit = $('#stSU').value; S.loadUnit = $('#stLU').value;
    S.brandTitle = $('#stBrand').value.trim() || 'MixOra CMD'; S.brandSub = $('#stBrandSub').value.trim(); setActiveCompanyName($('#stCompany').value.trim());
    S.accent = $('#stAccent').value || '#4f46e5';
    const ecpIn = { singleTestMinRatio: parseNumStrict($('#ecS').value), movingAvgCount: parseNumStrict($('#ecC').value), movingAvgMinRatio: parseNumStrict($('#ecM').value), outlierRatio: parseNumStrict($('#ecO').value), minSpecimens: parseNumStrict($('#ecN').value) };
    const m3r = parseNumStrict($('#ecM3').value);
    if (Object.keys(ecpIn).some(k => !ecpIn[k].ok && !ecpIn[k].empty) || (!m3r.ok && !m3r.empty)) { toast(t('badNumber')); return; }
    S.ecp = {
      singleTestMinRatio: ecpIn.singleTestMinRatio.ok ? ecpIn.singleTestMinRatio.value : ECP_DEFAULTS.singleTestMinRatio,
      movingAvgCount: ecpIn.movingAvgCount.ok ? Math.round(ecpIn.movingAvgCount.value) : ECP_DEFAULTS.movingAvgCount,
      movingAvgMinRatio: ecpIn.movingAvgMinRatio.ok ? ecpIn.movingAvgMinRatio.value : ECP_DEFAULTS.movingAvgMinRatio,
      outlierRatio: ecpIn.outlierRatio.ok ? ecpIn.outlierRatio.value : ECP_DEFAULTS.outlierRatio,
      minSpecimens: ecpIn.minSpecimens.ok ? Math.round(ecpIn.minSpecimens.value) : ECP_DEFAULTS.minSpecimens
    };
    // limits count as user-entered only once they differ from the shipped defaults
    if (JSON.stringify(S.ecp) !== JSON.stringify(ECP_DEFAULTS)) S.ecpUserSet = true;
    if (S.clauseRef === CLAUSE_REF && !(S.ecp.singleTestMinRatio === 0.90 && S.ecp.movingAvgCount === 3 && S.ecp.movingAvgMinRatio === 1.0 && S.ecp.minSpecimens === 3)) delete S.clauseRef; // v2.13.4: edited by hand, no longer the clause values
    S.unitsSet = true; // saving settings confirms the chosen units
    S.m3PerSet = m3r.ok ? Math.round(m3r.value) : SET_DEFAULTS.m3PerSet;
    const sgIn = { cement: parseNumStrict($('#sgC').value), sand: parseNumStrict($('#sgS').value), g1: parseNumStrict($('#sgG1').value), g2: parseNumStrict($('#sgG2').value) };
    const abIn = { sand: parseNumStrict($('#abS').value), g1: parseNumStrict($('#abG1').value), g2: parseNumStrict($('#abG2').value) };
    const stR = parseNumStrict($('#stStale').value);
    if (Object.keys(sgIn).some(k => !sgIn[k].ok && !sgIn[k].empty) || Object.keys(abIn).some(k => !abIn[k].ok && !abIn[k].empty) || (!stR.ok && !stR.empty)) { toast(t('badNumber')); return; }
    const dsg = SET_DEFAULTS.matSG, dab = SET_DEFAULTS.aggAbs;
    S.matSG = { cement: sgIn.cement.ok ? sgIn.cement.value : dsg.cement, sand: sgIn.sand.ok ? sgIn.sand.value : dsg.sand, g1: sgIn.g1.ok ? sgIn.g1.value : dsg.g1, g2: sgIn.g2.ok ? sgIn.g2.value : dsg.g2, admix: dsg.admix };
    S.matSGEst = JSON.stringify(S.matSG) === JSON.stringify(dsg);
    S.aggAbs = { sand: abIn.sand.ok ? abIn.sand.value : dab.sand, g1: abIn.g1.ok ? abIn.g1.value : dab.g1, g2: abIn.g2.ok ? abIn.g2.value : dab.g2 };
    S.aggAbsEst = JSON.stringify(S.aggAbs) === JSON.stringify(dab);
    S.moistureStaleHours = stR.ok && stR.value > 0 ? stR.value : SET_DEFAULTS.moistureStaleHours;
    S.defAges = ($('#stAges').value || '7,28').trim() || '7,28';
    saveSettings(); applyShell(); toast(t('saved')); render();
  };
}
