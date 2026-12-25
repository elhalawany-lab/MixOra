/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra Go - standalone mobile PWA. Part 11 of 11: excel/backup/sync/import, update check, boot. Split out of app.js in v2.14.0; same code, same order. */
'use strict';
async function excelExport() {
  if (typeof XLSX === 'undefined') { toast(t('excelNo')); return; }
  const [sets, mixes, specs, ncrs, eq] = await Promise.all([dbAll('sets'), dbAll('mixes'), dbAll('specimens'), dbAll('ncrs'), dbAll('equipment')]);
  const wb = XLSX.utils.book_new();
  const setRows = [[t('label'), t('date'), t('project'), t('mix'), t('target') + ' (MPa)', t('count'), t('tested'), t('status')]];
  sets.forEach(set => {
    const mix = mixes.find(m => m.id === set.mix_id);
    const sp = specs.filter(s => s.set_id === set.id);
    const ev = evalSet(sp, mix, priorTestResults(set, mix, sets, specs, mixes));
    setRows.push([set.label, set.date, set.project || '', mix ? mix.name : '', gradeMpa(mix) || '', sp.length, ev.tested,
      ev.status === 'pass' ? (ev.limits && !ev.limits.userSet ? t('passDefault') : t('passP')) : ev.status === 'fail' ? t('failP') : t(ev.status)]);
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(setRows), t('sets'));
  const spRows = [[t('label'), t('date'), t('mix'), t('age'), t('specimenN'), 'kN', t('ton'), 'MPa', t('kgcm2'), t('storedRaw')]];
  sets.forEach(set => {
    const mix = mixes.find(m => m.id === set.mix_id);
    specs.filter(s => s.set_id === set.id).forEach(sp => {
      spRows.push([specCode(set, sp), set.date, mix ? mix.name : '', sp.age_days, sp.n,
        sp.load_kn != null ? Number(fmtNum(sp.load_kn, 2)) : '', sp.load_kn != null ? Number(fmtNum(sp.load_kn / KN_PER_TON, 3)) : '',
        sp.strength_mpa != null ? Number(fmtNum(sp.strength_mpa, 3)) : '', sp.strength_mpa != null ? Number(fmtNum(sp.strength_mpa * KGCM2_PER_MPA, 1)) : '',
        sp.load_raw != null && sp.load_kn == null ? String(sp.load_raw) : '']);
    });
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(spRows), t('enterResults'));
  const mixRows = [[t('mix'), t('target') + ' (MPa)', 'w/c', t('cement'), t('water'), t('sand'), t('gravel1'), t('gravel2'), t('admix'), t('admix2'), t('notes')]];
  mixes.forEach(m => mixRows.push([m.name, gradeMpa(m) || '', m.wc || '', m.cement_kg || '', m.water_l || '', m.sand_kg || '', m.gravel1_kg != null ? m.gravel1_kg : (m.gravel_kg || ''), m.gravel2_kg || '', m.admixture_ml || '', m.admixture2_l || '', m.notes || '']));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(mixRows), t('mixes'));
  if (ncrs.length) {
    const nRows = [[t('label'), t('date'), t('ncrDesc'), t('ncrSev'), t('status'), t('ncrRoot'), t('ncrCorr'), t('ncrPrev')]];
    ncrs.forEach(n => nRows.push([n.code, n.date, n.description || '', t(n.severity === 'major' ? 'sevMajor' : 'sevMinor'), t(n.status === 'closed' ? 'ncrClosed' : 'ncrOpen'), n.root_cause || '', n.corrective || '', n.preventive || '']));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(nRows), 'NCR');
  }
  const recvAll = await dbAll('receiving');
  if (recvAll.length) {
    const rRows = [[t('recvMaterial'), t('date'), t('recvSupplier'), t('recvSource'), t('recvLot'), t('status'), t('notes')]];
    recvAll.forEach(r => rRows.push([r.material, r.date, r.supplier || '', r.source || '', r.lot || '', t(r.status === 'approved' ? 'stApproved' : r.status === 'rejected' ? 'stRejected' : 'stReview'), r.notes || '']));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rRows), t('recvTitle'));
  }
  if (eq.length) {
    const eRows = [[t('calibName'), t('calibLast'), t('calibEvery'), t('calibNext'), t('status'), t('notes')]];
    eq.forEach(e => { const ci = calibInfo(e); eRows.push([e.name, e.last_cal || '', e.interval_months || '', ci.next || '', t(ci.state === 'over' ? 'calibOver' : ci.state === 'soon' ? 'calibSoon' : 'calibOk'), e.notes || '']); });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(eRows), t('calibTitle'));
  }
  XLSX.writeFile(wb, 'mixora-' + todayStr() + '.xlsx');
  toast(t('excelOk'));
}


// ---------- full backup / restore + notifications (v0.8) ----------
const ALL_TABLES = TABLES.concat(LOCAL_TABLES);
async function fullBackupPayload(note) {
  const tables = {};
  for (const name of ALL_TABLES) tables[name] = await dbAllRaw(name);
  const p = { app: BACKUP_FILE_APP, version: BACKUP_FILE_VER, exported_at: nowIso(), tables, settings: Object.assign({}, S) };
  if (note) p.note = note;
  return p;
}
async function fullBackupExport() {
  downloadJson(await fullBackupPayload(), 'mixora-full-backup-' + todayStr() + '.json');
  S.lastBackupAt = Date.now(); saveSettings(); toast(t('saved')); render();
}
function backupDaysSince() { return S.lastBackupAt ? Math.floor((Date.now() - S.lastBackupAt) / 86400000) : null; }
function backupDue() {
  const n = Number(S.backupDays) || 0;
  if (n <= 0) return false;
  const d = backupDaysSince();
  return d == null || d >= n;
}
function dueSummary(due) {
  const r = { d7: 0, d28: 0 };
  due.forEach(x => { if (x.age === 7) r.d7++; else r.d28++; });
  return r;
}
async function notifyIfDue() {
  if (!S.notifOn || !('Notification' in window) || Notification.permission !== 'granted') return;
  if (S.lastNotifDay === todayStr()) return;
  const [sets, specs] = await Promise.all([dbAllRaw('sets'), dbAllRaw('specimens')]);
  const { due } = dueLists(sets, specs);
  const parts = [];
  if (due.length) parts.push(due.length + ' ' + t('ntDueBody'));
  if (backupDue()) parts.push(t('ntBackupBody'));
  if (!parts.length) return;
  S.lastNotifDay = todayStr(); saveSettings();
  const opts = { body: parts.join(' · '), icon: 'icon-192.png', tag: 'mixora-due' };
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg && reg.showNotification) await reg.showNotification('MixOra CMD', opts); else new Notification('MixOra CMD', opts);
  } catch (e) {}
}
async function toggleNotifications() {
  if (S.notifOn) { S.notifOn = false; saveSettings(); render(); return; }
  if (!('Notification' in window)) { toast(t('ntUnsupported')); return; }
  let perm = Notification.permission;
  if (perm === 'default') perm = await Notification.requestPermission();
  if (perm !== 'granted') { toast(t('ntDenied')); return; }
  S.notifOn = true; S.lastNotifDay = ''; saveSettings(); render(); notifyIfDue();
}

// ---------- sync engine ----------
async function syncExport() {
  const tables = {};
  for (const name of TABLES) tables[name] = await dbAllRaw(name);
  const payload = { app: SYNC_FILE_APP, version: SYNC_FILE_VER, exported_at: nowIso(), tables };
  downloadJson(payload, 'mixora-sync-' + todayStr() + '.json');
  toast(t('saved'));
}
function downloadJson(obj, fname) {
  const blob = new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = fname;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
function sameContent(a, b) {
  const strip = r => { const c = Object.assign({}, r); delete c.updated_at; if (!c.company_id || c.company_id === LEGACY_CID) delete c.company_id; return JSON.stringify(Object.keys(c).sort().map(k => [k, c[k]])); };
  return strip(a) === strip(b);
}
async function syncImport(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch (e) { toast(t('fileBad')); return; }
  if (!data || (data.app !== SYNC_FILE_APP && data.app !== BACKUP_FILE_APP) || !data.tables) { toast(t('fileBad')); return; }
  const isFull = data.app === BACKUP_FILE_APP, TBL = isFull ? ALL_TABLES : TABLES;
  // 1) validate the whole file before any write; reject it untouched if anything is malformed
  if (typeof data.tables !== 'object' || Array.isArray(data.tables)) { toast(t('fileBad')); return; }
  for (const name of TBL) {
    const rows = data.tables[name];
    if (rows === undefined) continue;
    if (!Array.isArray(rows) || rows.some(r => !r || typeof r !== 'object' || Array.isArray(r) || typeof r.id !== 'string' || !r.id)) { toast(t('fileBad')); return; }
  }
  if (data.settings !== undefined && (!data.settings || typeof data.settings !== 'object' || Array.isArray(data.settings))) { toast(t('fileBad')); return; }
  // 2) merge: newer updated_at wins; both changed since lastSyncAt + different content => conflict
  const conflicts = []; let added = 0, updated = 0, skipped = 0;
  for (const name of TBL) {
    const localRows = await dbAllRaw(name), localMap = {};
    localRows.forEach(r => localMap[r.id] = r);
    for (const inc of (data.tables[name] || [])) {
      if (!inc || !inc.id) continue;
      const loc = localMap[inc.id];
      if (!loc) { await dbPutRaw(name, inc); added++; continue; }
      const lt = Date.parse(loc.updated_at || 0) || 0, it = Date.parse(inc.updated_at || 0) || 0;
      if (sameContent(loc, inc)) { skipped++; continue; }
      if (lt > S.lastSyncAt && it > S.lastSyncAt) { conflicts.push({ table: name, local: loc, incoming: inc }); continue; }
      if (it > lt) { await dbPutRaw(name, inc); updated++; } else skipped++;
    }
  }
  if (isFull && data.settings && typeof data.settings === 'object') {
    const keepBackup = S.lastBackupAt, keepCos = (S.companies || []).slice(), keepActive = S.activeCompany;
    S = mergeSettings(data.settings);
    S.lastBackupAt = keepBackup;
    // companies are never lost by a restore: union by id, keep the one in use
    keepCos.forEach(c => { if (!S.companies.some(x => x.id === c.id)) S.companies.push(c); });
    if (S.companies.some(c => c.id === keepActive)) S.activeCompany = keepActive;
    saveSettings(); applyShell();
    toast(t('bkSettingsApplied'));
  }
  if (conflicts.length) return showConflicts(conflicts, { added, updated, skipped });
  toast(t('importedOk') + ' (+' + added + ' ↑' + updated + ')'); render();
}
function showConflicts(conflicts, stats) {
  const ar = S.lang !== 'en', N = conflicts.length;
  let html = '<h3>' + t('conflicts') + ' (' + N + ')</h3><div class="note">' + t('importQ') + '</div>';
  html += '<div class="msg">' + (ar ? stats.added + ' جديد · ' + N + ' متعارض · ' + stats.skipped + ' متطابق' : stats.added + ' new · ' + N + ' conflicting · ' + stats.skipped + ' identical') + '</div>';
  html += '<div class="row-actions" style="margin:8px 0"><button class="btn sec small" id="cfAllLocal">' + (ar ? 'الكل من الهاتف (' + N + ')' : 'All from phone (' + N + ')') + '</button><button class="btn small" id="cfAllFile">' + (ar ? 'الكل من الملف (' + N + ')' : 'All from file (' + N + ')') + '</button></div>';
  html += N > 5 ? '<details><summary class="note">' + (ar ? 'اختيار واحد واحد' : 'Choose one by one') + '</summary>' : '';
  conflicts.forEach((c, i) => {
    const lab = c.local.label || c.local.name || c.local.id;
    html += '<div class="conf-row"><div><b>' + bdiAr(lab) + '</b><br><span class="note">' + t('keepPhone') + ' ' + bdiLtr((c.local.updated_at || '').slice(0, 16)) + ' · ' + t('keepFile') + ' ' + bdiLtr((c.incoming.updated_at || '').slice(0, 16)) + '</span></div>'
      + '<div class="row-actions"><button class="btn sec small" data-pick="local" data-i="' + i + '">' + t('keepPhone') + '</button><button class="btn small" data-pick="incoming" data-i="' + i + '">' + t('keepFile') + '</button></div></div>';
  });
  html += N > 5 ? '</details>' : '';
  html += '<div class="row-actions"><button class="btn" id="cfApply">' + t('save') + '</button></div>';
  const box = openModal(html);
  conflicts.forEach(c => c.pick = 'local');
  const mark = i => $$('[data-i="' + i + '"]', box).forEach(x => { x.style.outline = x.dataset.pick === conflicts[i].pick ? '2px solid var(--accent)' : 'none'; });
  $$('[data-pick]', box).forEach(b => b.onclick = () => { const i = +b.dataset.i; conflicts[i].pick = b.dataset.pick; mark(i); });
  $('#cfAllLocal', box).onclick = () => { conflicts.forEach((c, i) => { c.pick = 'local'; mark(i); }); toast(ar ? 'الكل من الهاتف' : 'All from phone'); };
  $('#cfAllFile', box).onclick = () => { conflicts.forEach((c, i) => { c.pick = 'incoming'; mark(i); }); toast(ar ? 'الكل من الملف' : 'All from file'); };
  $('#cfApply', box).onclick = async () => {
    let n = 0; for (const c of conflicts) if (c.pick === 'incoming') { await dbPutRaw(c.table, c.incoming); n++; }
    closeModal(); toast(t('importedOk') + ' (+' + stats.added + ' ↑' + (stats.updated + n) + ')'); render();
  };
}

// ---------- app version + update flow ----------
function showUpdateBanner() {
  if (document.getElementById('updBar')) return;
  const ar = S.lang !== 'en', d = document.createElement('div');
  d.id = 'updBar';
  d.style.cssText = 'position:fixed;left:10px;right:10px;bottom:84px;z-index:60;background:#2b2e33;color:#fff;border-radius:14px;padding:10px 12px;display:flex;gap:10px;align-items:center;justify-content:space-between;box-shadow:0 6px 24px rgba(0,0,0,.3);font-size:14px';
  d.innerHTML = '<span>' + (ar ? 'فيه تحديث جديد جاهز' : 'A new version is ready') + '</span><button class="btn small" id="updGo" style="min-height:36px">' + (ar ? 'تحديث' : 'Update') + '</button>';
  document.body.appendChild(d);
  document.getElementById('updGo').onclick = () => location.reload();
}
async function setupUpdates() {
  if (!('serviceWorker' in navigator)) return;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (window.__forceUpd) { if (!window.__reloading) { window.__reloading = true; location.reload(); } return; } if (hadController) showUpdateBanner(); });
  try {
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const chk = () => { try { reg.update().catch(() => {}); } catch (e) {} };
    chk();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') chk(); });
    window.addEventListener('focus', chk);
  } catch (e) {}
}

async function forceUpdate() {
  const btn = document.getElementById('updBtn'); if (!btn || btn.classList.contains('busy')) return;
  const ar = S.lang !== 'en', sleep = ms => new Promise(r => setTimeout(r, ms));
  btn.classList.add('busy'); window.__forceUpd = true; toast(ar ? 'بدوّر على آخر نسخة...' : 'Checking for the latest version...');
  const done = msg => { btn.classList.remove('busy'); window.__forceUpd = false; if (msg) toast(msg); };
  try {
    if (!navigator.onLine) { done(ar ? 'مفيش إنترنت دلوقتي' : 'You are offline'); return; }
    let reg = null;
    if ('serviceWorker' in navigator) { try { reg = await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); } catch (e) {} }
    let live = null, got = false;
    try { const tx = await (await fetch('app.js?nocache=' + Date.now(), { cache: 'no-store' })).text(); const m = tx.match(/APP_VERSION = '([^']+)'/); live = m && m[1]; got = !!live; } catch (e) {}
    // v2.17.2: على نسخة محلية (localhost أو ملف) الفحص بيقارن بملفات الجهاز نفسه، مش بأي سيرفر — فالكلام لازم يقول كده
    const localRun = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    if (localRun) {
      done(ar ? ('أنت على ' + APP_VERSION + ' — الفحص ده بيقارن بملفات النسخة اللي عندك على الجهاز بس، ومابيشوفش فولدر درايف. أي نسخة أحدث بتنزّل من الفولدر وتتحط مكان مجلد app.')
              : ('You are on ' + APP_VERSION + ' - this check only compares the files on this device; it does not look at the Drive folder. A newer build is downloaded from the folder and copied over the app folder.'));
      return;
    }
    // v2.17.3: لو مقدرناش نقرأ رقم النسخة من السيرفر، منقولش «أنت على آخر نسخة» — بنقول إننا مش عارفين نتأكد
    if (!got) { done(ar ? 'مش عارف أتأكد من النت دلوقتي — جرّب تاني' : 'Could not check online right now - try again'); return; }
    const newer = live && live !== APP_VERSION;
    if (!newer && !(reg && (reg.installing || reg.waiting))) { done((ar ? 'أنت على آخر نسخة ' : 'You are on the latest version ') + APP_VERSION); return; }
    toast(ar ? 'لقيت نسخة جديدة، بحدّث...' : 'New version found, updating...');
    if (reg && reg.waiting) { try { reg.waiting.postMessage({ type: 'SKIP_WAITING' }); } catch (e) {} }
    // wait for the new worker to take control (controllerchange reloads); fall back to a clean reset
    await sleep(6000);
    if (window.__reloading) return;
    try { if (reg) await reg.unregister(); const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } catch (e) {}
    window.__reloading = true; location.reload();
  } catch (e) { done(ar ? 'ماقدرتش أتأكد من التحديث، جرب تاني' : 'Could not check for updates, try again'); }
}

// ---------- boot ----------
async function boot() {
  await dbOpen();
  await migrateAdmixToLiters();
  await seedPlantMixes();
  applyShell();
  $('#themeBtn').onclick = () => { S.theme = (document.documentElement.dataset.theme === 'chocolate') ? 'dark' : 'chocolate'; saveSettings(); applyShell(); render(); };
  $('#langBtn').onclick = () => { S.lang = S.lang === 'ar' ? 'en' : 'ar'; saveSettings(); applyShell(); render(); };
  const ub = $('#updBtn'); if (ub) ub.onclick = forceUpdate;
  setupUpdates();
  await render();
  notifyIfDue();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') notifyIfDue(); });
}
document.addEventListener('DOMContentLoaded', boot);
