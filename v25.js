/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra v2.7: crush-date reminders (in-app, offline-first) + drilled cores with L/D correction.
   Reminders: read-only on sets/specimens (uses the existing due logic). Cores: stored additively as set.cores[] (no schema change,
   never mixed into the cube/cylinder age averages or acceptance checks). */
'use strict';
(function () {
  const AR = () => (typeof S === 'undefined' || S.lang !== 'en');
  const L = (a, e) => (AR() ? a : e);
  const st = document.createElement('style');
  st.textContent = [
    '.rm-bar{display:flex;align-items:center;gap:10px;border-radius:16px;padding:11px 14px;margin:0 0 12px;font-size:14px;font-weight:600;cursor:pointer;border:1.5px solid}',
    '.rm-bar.bad{background:#fef2f2;border-color:#ef4444;color:#991b1b}.rm-bar.warn{background:#fffbeb;border-color:#f59e0b;color:#92400e}.rm-bar.info{background:#eff6ff;border-color:#60a5fa;color:#1e40af}',
    '.rm-bar b{font-size:20px}.rm-bar small{display:block;font-weight:400;font-size:12px;opacity:.85}',
    '.rm-chip{display:inline-block;border-radius:9px;padding:1px 8px;font-size:11.5px;font-weight:700;margin-inline-start:4px}',
    '.rm-chip.bad{background:#fee2e2;color:#991b1b}.rm-chip.warn{background:#fef3c7;color:#92400e}.rm-chip.info{background:#dbeafe;color:#1e40af}.rm-chip.ok{background:#dcfce7;color:#166534}',
    '.rm-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 0;border-top:1px solid var(--line)}.rm-row:first-of-type{border-top:0}',
    '.co-std{display:inline-block;border-radius:9px;padding:1px 8px;font-size:11.5px;font-weight:700;background:#e0e7ff;color:#3730a3}',
    '.co-box{background:var(--bg);border-radius:14px;padding:10px 12px;margin:8px 0;font-size:13px}',
    '.co-box b{font-size:18px}.co-warn{color:#b45309;font-weight:600}'
  ].join('');
  document.head.appendChild(st);

  // ---------- reminders ----------
  const dayDiff = r => r.daysLeft;
  async function rows() {
    const [sets, specs] = await Promise.all([dbAll('sets'), dbAll('specimens')]);
    return { sets, specs, rows: scheduleRows(sets, specs) };
  }
  function counts(rs) {
    const c = { over: 0, today: 0, tomorrow: 0, soon: 0 };
    rs.forEach(r => { if (r.daysLeft < 0) c.over++; else if (r.daysLeft === 0) c.today++; else if (r.daysLeft === 1) c.tomorrow++; else if (r.daysLeft <= 3) c.soon++; });
    return c;
  }
  function badgeApp(n) { try { if (navigator.setAppBadge) { if (n > 0) navigator.setAppBadge(n); else navigator.clearAppBadge(); } } catch (e) {} }
  function chipFor(r) {
    const a = bdiLtr(r.age) + L(' يوم', 'd');
    if (r.daysLeft < 0) return '<span class="rm-chip bad">' + a + ' ' + L('متأخر ', 'overdue ') + bdiLtr(Math.abs(r.daysLeft)) + L(' يوم', ' d') + '</span>';
    if (r.daysLeft === 0) return '<span class="rm-chip warn">' + a + ' ' + L('النهارده', 'today') + '</span>';
    if (r.daysLeft <= 3) return '<span class="rm-chip info">' + a + ' ' + L('بعد ', 'in ') + bdiLtr(r.daysLeft) + L(' يوم', ' d') + '</span>';
    return '';
  }
  async function banner(main) {
    if (!main || document.getElementById('rmBar')) return;
    const { rows: rs } = await rows();
    const c = counts(rs);
    badgeApp(c.over + c.today);
    const n = c.over + c.today;
    if (!n && !c.tomorrow) return;
    const cls = c.over ? 'bad' : c.today ? 'warn' : 'info';
    const parts = [];
    if (c.today) parts.push(L('النهارده: ', 'Today: ') + c.today);
    if (c.over) parts.push(L('متأخر: ', 'Overdue: ') + c.over);
    if (c.tomorrow) parts.push(L('بكرة: ', 'Tomorrow: ') + c.tomorrow);
    const el = document.createElement('div');
    el.id = 'rmBar'; el.className = 'rm-bar ' + cls;
    el.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg><div style="flex:1">' + (n ? L('في ' + n + ' كسر مستحق', n + ' crush(es) due') : L('كسر مستحق بكرة', 'Crushing due tomorrow'))
      + '<small>' + parts.join(' · ') + '</small></div><span>›</span>';
    el.onclick = () => go('schedule');
    main.insertBefore(el, main.firstElementChild);
  }

  const oHome = renderHome;
  renderHome = async function (main) { await oHome(main); try { await banner(main); } catch (e) {} };
  const oSets = renderSets;
  renderSets = async function (main) {
    await oSets(main);
    try {
      const { rows: rs } = await rows();
      const by = {}; rs.forEach(r => { (by[r.set.id] = by[r.set.id] || []).push(r); });
      const deco = () => {
        document.querySelectorAll('#stList .list-item[data-set]').forEach(el => {
          if (el.dataset.rm) return; el.dataset.rm = '1';
          const list = (by[el.dataset.set] || []).map(chipFor).filter(Boolean);
          if (!list.length) return;
          const ttl = el.querySelector('.li-title'); if (ttl) ttl.insertAdjacentHTML('beforeend', ' ' + list.join(''));
        });
      };
      deco();
      const host = document.getElementById('stList');
      if (host) new MutationObserver(deco).observe(host, { childList: true });
      await banner(main);
    } catch (e) {}
  };
  const oSched = renderSchedule;
  renderSchedule = async function (main) {
    await oSched(main);
    try {
      const card = document.createElement('div'); card.className = 'card'; card.id = 'rmNotif';
      const sup = ('Notification' in window), perm = sup ? Notification.permission : 'unsupported';
      let status;
      if (!sup) status = L('المتصفح ده مش بيدعم الإشعارات. التذكير شغال جوه التطبيق بس.', 'Notifications not supported here. Reminders work inside the app only.');
      else if (S.notifOn && perm === 'granted') status = L('✓ الإشعارات شغالة: بتظهر لما تفتح التطبيق أو وهو شغال في الخلفية.', '✓ Notifications on: shown when you open the app or while it runs in the background.');
      else if (perm === 'denied') status = L('الإشعارات مقفولة من إعدادات المتصفح. التذكير جوه التطبيق شغال عادي.', 'Notifications are blocked in browser settings. In-app reminders still work.');
      else status = L('الإشعارات مش متفعلة (اختياري). التذكير جوه التطبيق شغال من غيرها.', 'Notifications are off (optional). In-app reminders work without them.');
      card.innerHTML = '<h3>' + L('تذكير الكسر', 'Crush reminders') + '</h3>'
        + '<div class="note">' + L('التذكير بيتحسب من تاريخ الصب + 7 و28 يوم، وبيظهر في الرئيسية وقائمة المجموعات وصفحة كل مجموعة، حتى من غير إنترنت.', 'Reminders are computed from the cast date + 7 and 28 days and shown on Home, the sets list and each set, even offline.') + '</div>'
        + '<div class="msg ' + (S.notifOn && perm === 'granted' ? 'ok' : 'info') + '">' + status + '</div>'
        + (sup && perm !== 'denied' ? '<div class="row-actions"><button class="btn ' + (S.notifOn ? 'sec' : '') + '" id="rmNtBtn">' + (S.notifOn ? L('إيقاف الإشعارات', 'Turn off notifications') : L('تفعيل الإشعارات (اختياري)', 'Enable notifications (optional)')) + '</button></div>' : '');
      main.appendChild(card);
      const b = document.getElementById('rmNtBtn');
      if (b) b.onclick = async () => { await toggleNotifications(); };
    } catch (e) {}
  };

  // ---------- set detail: crush dates card + cores ----------
  const CORE_STD = 'ASTM C42/C42M';
  // ASTM C42 / C39 L/D correction: 1.75->0.98, 1.50->0.96, 1.25->0.93, 1.00->0.87 (linear interpolation); L/D > 1.75: no correction (1.00)
  const TBL = [[1.0, 0.87], [1.25, 0.93], [1.5, 0.96], [1.75, 0.98]];
  function ldFactor(ld) {
    if (!(ld > 0)) return null;
    if (ld < 0.95) return null;           // C42: below 0.95 not permitted
    if (ld > 1.75) return 1.0;
    if (ld === 1.75) return 0.98;
    if (ld <= 1.0) return 0.87;
    for (let i = 0; i < TBL.length - 1; i++) {
      const a = TBL[i], b = TBL[i + 1];
      if (ld >= a[0] && ld <= b[0]) return a[1] + (b[1] - a[1]) * (ld - a[0]) / (b[0] - a[0]);
    }
    return 1.0;
  }
  const f2 = x => (x == null || !isFinite(x)) ? '-' : Number(x).toFixed(2);

  const oDetail = renderSetDetail;
  renderSetDetail = async function (main, setId) {
    await oDetail(main, setId);
    try {
      const sets = await dbAll('sets'), specs = await dbAll('specimens');
      const set = sets.find(s => s.id === setId);
      if (!set || document.getElementById('rmSet') || !document.getElementById('sdBack')) return;
      // crush dates
      const rs = scheduleRows([set], specs.filter(s => s.set_id === setId));
      const bySetSpecs = specs.filter(s => s.set_id === setId);
      const ages = setAges(set, bySetSpecs);
      let h = '<h3>' + L('مواعيد الكسر', 'Crush dates') + '</h3>';
      ages.forEach(age => {
        const g = bySetSpecs.filter(s => s.age_days === age);
        if (!g.length) return;
        const open = g.filter(s => s.strength_mpa == null).length;
        const due = dueDateFor(set.date, age), r = rs.find(x => x.age === age);
        let tag;
        if (!open) tag = '<span class="rm-chip ok">' + L('اتكسر ✓', 'crushed ✓') + '</span>';
        else if (r && r.daysLeft < 0) tag = '<span class="rm-chip bad">' + L('متأخر ', 'overdue ') + bdiLtr(Math.abs(r.daysLeft)) + L(' يوم', ' d') + '</span>';
        else if (r && r.daysLeft === 0) tag = '<span class="rm-chip warn">' + L('النهارده', 'today') + '</span>';
        else tag = '<span class="rm-chip info">' + L('بعد ', 'in ') + bdiLtr(r ? r.daysLeft : '-') + L(' يوم', ' d') + '</span>';
        h += '<div class="rm-row"><div><b>' + bdiLtr(age) + ' ' + L('يوم', 'days') + '</b> · ' + bdiLtr(due) + '<div class="note" style="margin:0">' + L('المتبقي ', 'Left ') + bdiLtr(open + '/' + g.length) + '</div></div>' + tag + '</div>';
      });
      const card = document.createElement('div'); card.className = 'card'; card.id = 'rmSet'; card.innerHTML = h;
      // cores
      const cores = set.cores || [];
      let ch = '<h3>' + L('كور / عينات منزوعة', 'Drilled cores') + ' <span class="badge mut">' + cores.length + '</span></h3>'
        + '<div class="note">' + L('مقاومة الكور بتتصحح بنسبة الطول/القطر (L/D) حسب ', 'Core strength is corrected for length/diameter (L/D) per ') + '<b>' + CORE_STD + '</b>. '
        + L('مش بتدخل في متوسطات المكعبات ولا في تقييم القبول.', 'Not included in cube averages or acceptance checks.') + '</div>';
      cores.forEach(c => {
        ch += '<div class="rm-row"><div><b>' + bdiAr(c.label || '-') + '</b> · Ø' + bdiLtr(c.dia_mm) + '×' + bdiLtr(c.len_mm) + ' mm · L/D ' + bdiLtr(f2(c.ld))
          + '<div class="note" style="margin:0">' + L('قبل التصحيح ', 'Raw ') + bdiLtr(fmtStrength(c.raw_mpa)) + ' → ' + L('بعد التصحيح ', 'corrected ') + '<b>' + bdiLtr(fmtStrength(c.strength_mpa)) + ' ' + strengthUnitLabel() + '</b></div>'
          + '<div class="note" style="margin:0">' + L('معامل ', 'factor ') + '×' + bdiLtr(f2(c.factor)) + ' <span class="co-std">' + esc(c.std) + '</span></div></div>'
          + '<button class="btn danger small noprint" data-delcore="' + c.id + '" style="padding:2px 8px">×</button></div>';
      });
      ch += '<div class="row-actions noprint" style="margin-top:8px"><button class="btn sec small" id="coAdd">+ ' + L('إضافة كور', 'Add core') + '</button></div>';
      const card2 = document.createElement('div'); card2.className = 'card'; card2.id = 'rmCores'; card2.innerHTML = ch;
      const anchor = document.getElementById('v23Sum') || main.children[1] || null;
      if (anchor && anchor.nextSibling) { main.insertBefore(card, anchor.nextSibling); main.insertBefore(card2, card.nextSibling); }
      else { main.appendChild(card); main.appendChild(card2); }
      card2.querySelectorAll('[data-delcore]').forEach(b => b.onclick = async () => {
        if (!await confirmDlg(L('حذف الكور ده؟', 'Delete this core?'))) return;
        const fresh = (await dbAll('sets')).find(s => s.id === setId);
        fresh.cores = (fresh.cores || []).filter(x => x.id !== b.dataset.delcore); fresh.updated_at = nowIso();
        await dbPut('sets', fresh); toast(t('deleted')); renderSetDetail(main, setId);
      });
      document.getElementById('coAdd').onclick = () => coreModal(main, set);
    } catch (e) { window.__v25err = String(e && e.stack || e); }
  };

  function coreModal(main, set) {
    if (!unitsReady()) { toast(t('unitsNotSet')); return; }
    const box = openModal('<h3>' + L('إضافة كور', 'Add drilled core') + '</h3>'
      + '<label>' + L('رقم / مكان الكور', 'Core ID / location') + '</label><input id="coLbl" type="text" placeholder="' + L('مثال: عمود C3', 'e.g. column C3') + '">'
      + '<div class="grid2"><div><label>' + L('القطر (مم)', 'Diameter (mm)') + '</label><input id="coD" type="text" inputmode="decimal" value="100"></div>'
      + '<div><label>' + L('الطول بعد التجهيز (مم)', 'Length after capping (mm)') + '</label><input id="coL" type="text" inputmode="decimal" value="100"></div></div>'
      + '<label>' + t('load') + ' (' + loadUnitLabel() + ')</label><input id="coLoad" type="text" inputmode="decimal">'
      + '<label>' + L('معيار التصحيح', 'Correction standard') + '</label><select id="coStd"><option value="astm">' + CORE_STD + ' (' + L('جدول L/D', 'L/D table') + ')</option><option value="man">' + L('معامل يدوي (من الكود اللي معاك)', 'Manual factor (from your code copy)') + '</option></select>'
      + '<div id="coManW" style="display:none"><label>' + L('المعامل', 'Factor') + '</label><input id="coMan" type="text" inputmode="decimal" value="1"><label>' + L('اسم المعيار / البند', 'Standard / clause name') + '</label><input id="coManStd" type="text" placeholder="ECP 203-2025"></div>'
      + '<div class="co-box" id="coOut">-</div>'
      + '<div class="row-actions"><button class="btn" id="coSave">' + t('save') + '</button><button class="btn sec" id="coCancel">' + t('cancel') + '</button></div>');
    const g = id => box.querySelector('#' + id);
    const calc = () => {
      const d = parseNumStrict(g('coD').value), l = parseNumStrict(g('coL').value), ld = parseNumStrict(g('coLoad').value);
      const man = g('coStd').value === 'man'; g('coManW').style.display = man ? 'block' : 'none';
      const res = { ok: false };
      if (!d.ok || !l.ok || d.value <= 0 || l.value <= 0) { g('coOut').innerHTML = L('أدخل القطر والطول', 'Enter diameter and length'); return res; }
      const ratio = l.value / d.value, area = Math.PI * d.value * d.value / 4;
      let factor, std;
      if (man) { const m = parseNumStrict(g('coMan').value); factor = m.ok && m.value > 0 ? m.value : null; std = (g('coManStd').value || '').trim() || L('معامل يدوي', 'manual factor'); }
      else { factor = ldFactor(ratio); std = CORE_STD; }
      let h = 'L/D = <b>' + bdiLtr(f2(ratio)) + '</b> · ' + L('المساحة ', 'area ') + bdiLtr(Math.round(area)) + ' mm²<br>';
      if (factor == null) { h += '<span class="co-warn">' + (man ? L('المعامل غير صحيح', 'Invalid factor') : L('L/D أقل من 0.95: غير مسموح بالاختبار حسب ' + CORE_STD, 'L/D below 0.95: not permitted by ' + CORE_STD)) + '</span>'; g('coOut').innerHTML = h; return res; }
      h += L('معامل التصحيح ', 'Correction factor ') + '<b>×' + bdiLtr(f2(factor)) + '</b> <span class="co-std">' + esc(std) + '</span>';
      if (!man && ratio > 1.75) h += '<br><span class="note">' + L('L/D أكبر من 1.75: مفيش تصحيح.', 'L/D above 1.75: no correction.') + '</span>';
      if (!man && d.value < 94) h += '<br><span class="co-warn">' + L('القطر أقل من 94 مم (الحد المفضل في ' + CORE_STD + ')', 'Diameter below 94 mm (preferred minimum in ' + CORE_STD + ')') + '</span>';
      if (!man && ratio > 2.1) h += '<br><span class="co-warn">' + L('L/D أكبر من 2.1: قصّ الكور حسب المعيار.', 'L/D above 2.1: trim the core per the standard.') + '</span>';
      if (ld.ok && ld.value > 0) {
        const kn = loadToKn(ld.value), raw = kn * 1000 / area, cor = raw * factor;
        h += '<br>' + L('قبل التصحيح ', 'Raw ') + bdiLtr(fmtStrength(raw)) + ' → ' + L('بعد التصحيح ', 'Corrected ') + '<b>' + bdiLtr(fmtStrength(cor)) + ' ' + strengthUnitLabel() + '</b> (' + esc(std) + ')';
        Object.assign(res, { ok: true, dia_mm: d.value, len_mm: l.value, ld: ratio, area, factor, std, load_kn: kn, raw_mpa: raw, strength_mpa: cor });
      }
      g('coOut').innerHTML = h; return res;
    };
    ['coD', 'coL', 'coLoad', 'coMan', 'coManStd'].forEach(i => g(i).oninput = calc); g('coStd').onchange = calc; calc();
    g('coCancel').onclick = closeModal;
    g('coSave').onclick = async () => {
      const r = calc(); if (!r.ok) { toast(t('badNumber')); return; }
      const fresh = (await dbAll('sets')).find(s => s.id === set.id);
      fresh.cores = (fresh.cores || []).concat([{ id: uid(), label: g('coLbl').value.trim(), dia_mm: r.dia_mm, len_mm: r.len_mm, ld: r.ld, area_mm2: Math.round(r.area), factor: r.factor, std: r.std, load_kn: r.load_kn, raw_mpa: r.raw_mpa, strength_mpa: r.strength_mpa, created_at: nowIso() }]);
      fresh.updated_at = nowIso(); await dbPut('sets', fresh);
      closeModal(); toast(t('saved')); renderSetDetail(main, set.id);
    };
  }
})();
