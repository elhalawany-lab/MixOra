/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra CMD v2.9: multi-company. Companies live in settings (S.companies, S.activeCompany). Every record carries company_id
   (old records without it belong to the first company 'c0', nothing was rewritten). dbAll() only returns the active company. */
(function () {
  const L3 = (a, e) => S.lang === 'en' ? e : a;
  const V27_AR = {
    coTitle: 'الشركات', coNote: 'كل شركة ليها محطاتها وخلطاتها وعيناتها وتقاريرها لوحدها. اللي بتشوفه دلوقتي هو الشركة الحالية بس.',
    coActive: 'الحالية', coSwitch: 'تبديل', coRename: 'تعديل الاسم', coDelete: 'حذف', coAdd: '+ إضافة شركة', coName: 'اسم الشركة',
    coAddT: 'شركة جديدة', coRenameT: 'تعديل اسم الشركة', coSwitched: 'اتبدلت الشركة', coNeedName: 'اكتب اسم الشركة', coDup: 'فيه شركة بنفس الاسم',
    coLast: 'مينفعش تمسح آخر شركة', coSets: 'مجموعة', coPlants: 'محطة', coChoose: 'اختار الشركة'
  };
  const V27_EN = {
    coTitle: 'Companies', coNote: 'Each company has its own plants, mixes, sets and reports. You only see the current company.',
    coActive: 'Current', coSwitch: 'Switch', coRename: 'Rename', coDelete: 'Delete', coAdd: '+ Add company', coName: 'Company name',
    coAddT: 'New company', coRenameT: 'Rename company', coSwitched: 'Company switched', coNeedName: 'Enter a company name', coDup: 'A company with this name exists',
    coLast: 'You cannot delete the last company', coSets: 'sets', coPlants: 'plants', coChoose: 'Choose company'
  };
  Object.assign(STR.ar, V27_AR); Object.assign(STR.en, V27_EN);

  function switchCompany(id) {
    const n = companyById(id); if (!n || id === S.activeCompany) { closeModal(); return; }
    const cur = activeCompany(); cur.defaultPlantId = S.defaultPlantId || null; cur.mixerM3 = S.mixerM3;
    S.activeCompany = id; S.defaultPlantId = n.defaultPlantId || null; S.mixerM3 = n.mixerM3 != null ? n.mixerM3 : SET_DEFAULTS.mixerM3;
    saveSettings(); closeModal(); applyShell(); go('home'); toast(t('coSwitched') + ': ' + n.name);
  }
  async function countsFor(id) {
    const sets = (await dbAllRaw('sets')).filter(r => cidOf(r) === id).length, plants = (await dbAllRaw('plants')).filter(r => cidOf(r) === id).length;
    let all = 0; for (const n of ALL_TABLES) all += (await dbAllRaw(n)).filter(r => cidOf(r) === id).length;
    return { sets, plants, all };
  }
  function nameModal(title, init, onSave) {
    const box = openModal('<h3>' + esc(title) + '</h3><label>' + t('coName') + ' <span class="req">*</span></label><input id="coIn" value="' + esc(init || '') + '">'
      + '<div class="row-actions"><button class="btn" id="coOk">' + t('save') + '</button><button class="btn sec" id="coNo">' + t('cancel') + '</button></div>');
    $('#coNo', box).onclick = closeModal;
    $('#coOk', box).onclick = () => { const v = $('#coIn', box).value.trim(); if (!v) { toast(t('coNeedName')); return; } onSave(v); };
  }
  function nameTaken(v, exceptId) { return S.companies.some(c => c.id !== exceptId && c.name.trim().toLowerCase() === v.toLowerCase()); }
  function addCompany() {
    nameModal(t('coAddT'), '', v => {
      if (nameTaken(v)) { toast(t('coDup')); return; }
      const c = { id: 'c' + uid(), name: v }; S.companies.push(c); saveSettings(); switchCompany(c.id);
    });
  }
  function renameCompany(id) {
    const c = companyById(id); if (!c) return;
    nameModal(t('coRenameT'), c.name, v => {
      if (nameTaken(v, id)) { toast(t('coDup')); return; }
      c.name = v; if (id === LEGACY_CID) S.company = v; saveSettings(); closeModal(); applyShell(); render();
    });
  }
  async function deleteCompany(id) {
    const c = companyById(id); if (!c) return;
    if (S.companies.length <= 1) { toast(t('coLast')); return; }
    const k = await countsFor(id);
    const box = openModal('<h3>' + esc(t('coDelete') + ': ' + c.name) + '</h3><div class="msg warn">' + esc(L3(
      'هيتمسح كل اللي تبع الشركة دي (' + k.all + ' سجل: ' + k.sets + ' مجموعة، ' + k.plants + ' محطة، وباقي السجلات). هنزّل نسخة احتياطية كاملة الأول عشان تقدر ترجّعها. مفيش حاجة من الشركات التانية بتتأثر.',
      'Everything that belongs to this company will be deleted (' + k.all + ' records). A full backup downloads first so you can restore. Other companies are not affected.')) + '</div>'
      + '<div class="row-actions"><button class="btn danger" id="coDelYes">' + t('coDelete') + '</button><button class="btn sec" id="coDelNo">' + t('cancel') + '</button></div>');
    $('#coDelNo', box).onclick = closeModal;
    $('#coDelYes', box).onclick = async () => {
      downloadJson(await fullBackupPayload('before deleting company ' + c.name), 'mixora-full-backup-before-delete-' + todayStr() + '.json');
      for (const n of ALL_TABLES) for (const r of await dbAllRaw(n)) if (cidOf(r) === id) await dbDel(n, r.id);
      const wasActive = S.activeCompany === id;
      S.companies = S.companies.filter(x => x.id !== id);
      if (wasActive) { S.activeCompany = S.companies[0].id; const n = activeCompany(); S.defaultPlantId = n.defaultPlantId || null; if (n.mixerM3 != null) S.mixerM3 = n.mixerM3; }
      saveSettings(); closeModal(); applyShell(); render(); toast(t('deleted'));
    };
  }
  function switcher() {
    const box = openModal('<h3>' + t('coChoose') + '</h3>' + S.companies.map(c => '<div class="row-actions" style="margin:6px 0"><button class="btn ' + (c.id === S.activeCompany ? '' : 'sec') + ' block" data-co="' + esc(c.id) + '">' + esc(c.name) + (c.id === S.activeCompany ? ' ✓' : '') + '</button></div>').join('')
      + '<div class="row-actions"><button class="btn sec" id="coX">' + t('cancel') + '</button></div>');
    $$('[data-co]', box).forEach(b => b.onclick = () => switchCompany(b.dataset.co));
    $('#coX', box).onclick = closeModal;
  }

  // header: show the company next to the subtitle once there is more than one; tapping it opens the switcher
  function paintHeader() {
    const sub = document.getElementById('brandSub'), nm = document.getElementById('brandName'); if (!sub || !nm) return;
    const multi = S.companies && S.companies.length > 1;
    sub.textContent = (S.brandSub || '') + (multi ? (S.brandSub ? ' · ' : '') + activeCompany().name : '');
    const host = nm.parentNode; if (!host) return;
    host.style.cursor = multi ? 'pointer' : ''; host.onclick = multi ? switcher : null;
  }
  const oShell = applyShell;
  applyShell = function () { oShell.apply(this, arguments); try { paintHeader(); } catch (e) {} };
  try { paintHeader(); } catch (e) {}

  // More page card
  const oMore = renderMore;
  renderMore = async function (main) {
    await oMore(main);
    try {
      if (document.getElementById('v27Card')) return;
      const card = document.createElement('div'); card.className = 'card'; card.id = 'v27Card';
      let h = '<h2>' + t('coTitle') + '</h2><div class="note">' + esc(t('coNote')) + '</div>';
      for (const c of S.companies) {
        const k = await countsFor(c.id), on = c.id === S.activeCompany;
        h += '<div class="list-item"><div class="li-main"><div class="li-title">' + bdiAr(c.name) + (on ? ' <span class="badge ok">' + t('coActive') + '</span>' : '') + '</div>'
          + '<div class="li-sub">' + bdiLtr(k.sets + ' ' + t('coSets') + ' · ' + k.plants + ' ' + t('coPlants')) + '</div></div>'
          + '<div class="row-actions">' + (on ? '' : '<button class="btn small" data-co-sw="' + esc(c.id) + '">' + t('coSwitch') + '</button>')
          + '<button class="btn sec small" data-co-rn="' + esc(c.id) + '">' + t('coRename') + '</button>'
          + (S.companies.length > 1 ? '<button class="btn danger small" data-co-del="' + esc(c.id) + '">' + t('coDelete') + '</button>' : '') + '</div></div>';
      }
      h += '<div class="row-actions"><button class="btn" id="coAdd">' + t('coAdd') + '</button></div>';
      h += '<details style="margin-top:10px"><summary class="note">' + t('mnTitle') + '</summary><div class="row-actions" style="margin:8px 0"><button class="btn sec small" id="mnDemoBtn">' + t('mnDemo') + '</button></div><div class="row-actions"><button class="btn sec small" id="mnSetBtn">' + t('mnSet') + '</button></div></details>';
      card.innerHTML = h;
      main.insertBefore(card, main.children[1] || null);
      $('#coAdd', card).onclick = addCompany;
      $('#mnDemoBtn', card).onclick = demoCleanup; $('#mnSetBtn', card).onclick = settingsRestore;
      $$('[data-co-sw]', card).forEach(b => b.onclick = () => switchCompany(b.dataset.coSw));
      $$('[data-co-rn]', card).forEach(b => b.onclick = () => renameCompany(b.dataset.coRn));
      $$('[data-co-del]', card).forEach(b => b.onclick = () => deleteCompany(b.dataset.coDel));
    } catch (e) {}
  };


  // v2.9.2 maintenance: (1) remove demo records (id starts with dm-) from the active company, (2) restore settings from a backup file
  Object.assign(STR.ar, { mnTitle: 'صيانة', mnDemo: 'حذف بيانات التجربة (dm-) من الشركة الحالية', mnSet: 'استرجاع الإعدادات من ملف نسخة احتياطية', mnNone: 'مفيش بيانات تجربة في الشركة دي', mnDemoMsg: 'هيتمسح من الشركة الحالية بس سجلات التجربة (اللي الـid بتاعها بيبدأ بـ dm-). سجلاتك الحقيقية ما بتتلمسش. هتنزل نسخة احتياطية كاملة الأول.', mnDone: 'تم حذف بيانات التجربة', mnSetMsg: 'هترجّع الإعدادات (اسم الشركة الأولى، التوقيع، اللوجو، الثيم، الوحدات...) من الملف. البيانات (الخلطات والمجموعات...) ما بتتغيرش. هتنزل نسخة احتياطية الأول.', mnSetBad: 'الملف مش نسخة احتياطية فيها إعدادات', mnSetNeed: 'بدّل للشركة الأولى الأول', mnSetDone: 'اتسترجعت الإعدادات', mnRemove: 'حذف', mnRestore: 'استرجاع', mnPick: 'اختار الملف', mnRecords: 'سجل' });
  Object.assign(STR.en, { mnTitle: 'Maintenance', mnDemo: 'Delete demo data (dm-) from the current company', mnSet: 'Restore settings from a backup file', mnNone: 'No demo data in this company', mnDemoMsg: 'Only demo records (id starts with dm-) are deleted from the current company. Your real records are untouched. A full backup downloads first.', mnDone: 'Demo data deleted', mnSetMsg: 'Restores settings (first company name, signature, logo, theme, units...) from the file. Data is not changed. A backup downloads first.', mnSetBad: 'Not a backup file with settings', mnSetNeed: 'Switch to the first company first', mnSetDone: 'Settings restored', mnRemove: 'Delete', mnRestore: 'Restore', mnPick: 'Choose file', mnRecords: 'records' });
  async function demoCounts() {
    const o = {}; let tot = 0, real = 0;
    for (const n of ALL_TABLES) { const rows = await dbAll(n); o[n] = rows.filter(r => /^dm-/.test(r.id)); real += rows.length - o[n].length; tot += o[n].length; }
    return { o, tot, real };
  }
  async function demoCleanup() {
    const k = await demoCounts();
    if (!k.tot) { toast(t('mnNone')); return; }
    const lines = ALL_TABLES.filter(n => k.o[n].length).map(n => '<div>' + esc(n) + ': <b>' + k.o[n].length + '</b></div>').join('');
    const box = openModal('<h3>' + t('mnDemo') + '</h3><div class="msg warn">' + esc(t('mnDemoMsg')) + '</div><div class="note"><b>' + esc(activeCompany().name) + '</b></div>' + lines
      + '<div class="note">' + (S.lang === 'en' ? 'Total to delete' : 'الإجمالي للحذف') + ': <b>' + k.tot + '</b> · ' + (S.lang === 'en' ? 'your records kept' : 'سجلاتك اللي هتفضل') + ': <b>' + k.real + '</b></div>'
      + '<div class="row-actions"><button class="btn danger" id="mnYes">' + t('mnRemove') + ' (' + k.tot + ')</button><button class="btn sec" id="mnNo">' + t('cancel') + '</button></div>');
    $('#mnNo', box).onclick = closeModal;
    $('#mnYes', box).onclick = async () => {
      downloadJson(await fullBackupPayload('before deleting demo data'), 'mixora-full-backup-before-demo-cleanup-' + todayStr() + '.json');
      await sleep27(600);
      const k2 = await demoCounts();
      for (const n of ALL_TABLES) for (const r of k2.o[n]) await dbDel(n, r.id);
      const after = await demoCounts();
      closeModal(); render(); toast(t('mnDone') + ' (' + k2.tot + ') · ' + k2.real + '=' + after.real);
    };
  }
  const sleep27 = ms => new Promise(r => setTimeout(r, ms));
  function settingsRestore() {
    if (S.activeCompany !== LEGACY_CID) { toast(t('mnSetNeed')); return; }
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => {
      let d = null; try { d = JSON.parse(await inp.files[0].text()); } catch (e) {}
      if (!d || d.app !== BACKUP_FILE_APP || !d.settings || typeof d.settings !== 'object') { toast(t('mnSetBad')); return; }
      const f = d.settings, names = [f.company ? (S.lang === 'en' ? 'Company: ' : 'اسم الشركة: ') + f.company : '', f.sig ? (S.lang === 'en' ? 'Signature' : 'التوقيع') : '', f.logo ? (S.lang === 'en' ? 'Logo' : 'اللوجو') : (f.logoOff ? '' : (S.lang === 'en' ? 'Default logo' : 'اللوجو الافتراضي'))].filter(Boolean).join(' · ');
      const box = openModal('<h3>' + t('mnSet') + '</h3><div class="msg warn">' + esc(t('mnSetMsg')) + '</div><div class="note">' + esc(names) + '</div>'
        + '<div class="row-actions"><button class="btn" id="msYes">' + t('mnRestore') + '</button><button class="btn sec" id="msNo">' + t('cancel') + '</button></div>');
      $('#msNo', box).onclick = closeModal;
      $('#msYes', box).onclick = async () => {
        downloadJson(await fullBackupPayload('before restoring settings'), 'mixora-full-backup-before-settings-restore-' + todayStr() + '.json');
        await sleep27(600);
        const keep = { companies: S.companies.map(c => Object.assign({}, c)), activeCompany: S.activeCompany, lastBackupAt: S.lastBackupAt, lastSyncAt: S.lastSyncAt };
        const nf = Object.assign({}, f); delete nf.companies; delete nf.activeCompany;
        S = mergeSettings(Object.assign(nf, keep));
        if (f.company) { companyById(LEGACY_CID).name = f.company; S.company = f.company; }
        saveSettings(); closeModal(); applyShell(); render(); toast(t('mnSetDone'));
      };
    };
    inp.click();
  }

  // v2.9.1: restore/import with a target company. Records carry their own company_id (none = first company).
  Object.assign(STR.ar, { impTitle: 'استيراد إلى أنهي شركة؟', impNote: 'الملف ده فيه بيانات. اختار تتحط في الشركة الحالية، ولا تفضل زي ما هي مكتوبة في الملف (من غير شركة = الشركة الأولى).', impCur: 'الشركة الحالية', impFile: 'زي ما في الملف' });
  Object.assign(STR.en, { impTitle: 'Import into which company?', impNote: 'This file contains data. Put it in the current company, or keep it as recorded in the file (no company = the first company).', impCur: 'Current company', impFile: 'As recorded in the file' });
  const oImport = syncImport;
  syncImport = async function (file) {
    let data = null;
    try { data = JSON.parse(await file.text()); } catch (e) { return oImport(file); }
    const ok = data && data.tables && typeof data.tables === 'object' && !Array.isArray(data.tables) && (data.app === BACKUP_FILE_APP || data.app === SYNC_FILE_APP);
    if (!ok || !S.companies || S.companies.length < 2) return oImport(file);
    const box = openModal('<h3>' + t('impTitle') + '</h3><div class="note">' + esc(t('impNote')) + '</div>'
      + '<div class="row-actions" style="margin:8px 0"><button class="btn block" id="impCur">' + t('impCur') + ': ' + esc(activeCompany().name) + '</button></div>'
      + '<div class="row-actions" style="margin:8px 0"><button class="btn sec block" id="impFile">' + t('impFile') + '</button></div>'
      + '<div class="row-actions"><button class="btn sec" id="impNo">' + t('cancel') + '</button></div>');
    $('#impNo', box).onclick = closeModal;
    $('#impFile', box).onclick = () => { closeModal(); oImport(file); };
    $('#impCur', box).onclick = () => {
      closeModal();
      const cid = S.activeCompany;
      for (const n in data.tables) if (Array.isArray(data.tables[n])) data.tables[n].forEach(r => { if (r && typeof r === 'object') r.company_id = cid; });
      delete data.settings; // the file's settings never replace this company's settings when importing into it
      oImport(new File([JSON.stringify(data)], file.name || 'import.json', { type: 'application/json' }));
    };
  };
  window.MX_COMPANIES = { switchCompany, addCompany, renameCompany, deleteCompany };
})();
