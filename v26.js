/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra Go v26: live QR results page (explicit per-group publish, results only). Offline-first stays: nothing is sent unless the user taps "نشر". */
(() => {
  'use strict';
  const BASE = 'https://mixora-results.elhalawany1987.workers.dev';
  const KEY = 'mixora-go-pub-v1'; // separate key, never touches IndexedDB or the settings key
  const L2 = (ar, en) => (S.lang === 'en' ? en : ar);
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
  const save = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
  const rnd = n => { const a = new Uint8Array(n), cs = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'; crypto.getRandomValues(a); return Array.from(a, x => cs[x % cs.length]).join(''); };
  const linkOf = id => BASE + '/g/' + id;
  const timeStr = iso => { try { return new Date(iso).toLocaleTimeString(S.lang === 'en' ? 'en-GB' : 'ar-EG', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  const dueDate = (d, age) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); if (!m) return null; const x = new Date(+m[1], +m[2] - 1, +m[3] + age); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const r2 = (v, dp) => (v == null || !isFinite(v)) ? null : fmtNum(v, dp);

  // ---- share-safe payload: group info + specimen results + status. No prices, notes, photos, cores, diagnosis. ----
  function buildPayload(set, mix, specs, prior) {
    const ev = evalSet(specs, mix, prior), g = gradeMpa(mix), groups = groupByAge(specs);
    const ages = Object.keys(groups).map(Number).sort((a, b) => a - b).map(age => {
      const list = groups[age].slice().sort((a, b) => a.n - b.n);
      const vals = groupStrengths(list);
      return { age, due: dueDate(set.date, age), n: vals.length, avg: vals.length ? fmtStrength(avg(vals)) : null,
        specs: list.map(sp => ({ code: specCode(set, sp), v: sp.strength_mpa != null ? fmtStrength(sp.strength_mpa) : null })) };
    });
    return { v: 1, org: repCompany() || S.brandTitle || '', label: set.label || '', date: set.date || '', project: set.project || '', mix: mix ? mix.name : '',
      target: g != null ? fmtStrength(g) : null, unit: strengthUnitLabel(), total: ev.total, tested: ev.tested, status: ev.status, ages,
      note: S.verification === 'verified' ? '' : 'النتائج مبدئية وتخضع لاعتماد مسؤول الجودة.' };
  }

  async function post(path, body) {
    const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error('http ' + r.status);
    return r.json();
  }
  async function pushSet(setId, force) {
    const all = load(), rec = all[setId]; if (!rec || rec.pendingUnpub) return false;
    const { set, mix, specs, prior } = await setWithDetails(setId); if (!set) return false;
    const data = buildPayload(set, mix, specs, prior), h = JSON.stringify(data);
    if (!force && rec.hash === h) return true;
    await post('/api/publish', { id: rec.id, token: rec.token, data });
    const cur = load(); if (cur[setId]) { cur[setId].hash = h; cur[setId].at = new Date().toISOString(); delete cur[setId].dirty; save(cur); }
    return true;
  }
  async function unpublish(setId) {
    const all = load(), rec = all[setId]; if (!rec) return true;
    try { await post('/api/unpublish', { id: rec.id, token: rec.token }); const c = load(); delete c[setId]; save(c); return true; }
    catch (e) { const c = load(); if (c[setId]) { c[setId].pendingUnpub = true; save(c); } return false; }
  }
  async function retryPending() {
    const all = load();
    for (const setId of Object.keys(all)) {
      const r = all[setId];
      try { if (r.pendingUnpub) await unpublish(setId); else if (r.dirty) await pushSet(setId, true); } catch (e) {}
    }
  }

  // ---- auto re-publish when results change on a published group ----
  let timer = null; const touched = new Set();
  function touch(setId) { if (!setId) return; if (!load()[setId]) return; touched.add(setId); clearTimeout(timer); timer = setTimeout(flush, 2500); }
  async function flush() {
    const ids = Array.from(touched); touched.clear();
    for (const id of ids) {
      try { await pushSet(id, false); } catch (e) { const c = load(); if (c[id]) { c[id].dirty = true; save(c); } }
    }
    const el = document.getElementById('v26Stat'); if (el) refreshStat(el);
  }
  const origPut = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (rec, key) {
    try { if (this.name === 'specimens') touch(rec && rec.set_id); else if (this.name === 'sets') touch(rec && rec.id); } catch (e) {}
    return origPut.call(this, rec, key);
  };
  const origDel = IDBObjectStore.prototype.delete;
  IDBObjectStore.prototype.delete = function (k) {
    try { if (this.name === 'sets' && load()[k]) setTimeout(() => unpublish(k), 300); } catch (e) {}
    return origDel.call(this, k);
  };
  window.addEventListener('online', () => setTimeout(retryPending, 1500));
  setTimeout(retryPending, 4000);

  // ---- QR helpers ----
  function qrObj(url) { const q = qrcode(0, 'M'); q.addData(url); q.make(); return q; }
  function qrSvg(url, cell) { try { return qrObj(url).createSvgTag({ cellSize: cell || 4, margin: 2, scalable: true }); } catch (e) { return ''; } }
  function qrPng(url) {
    try {
      const q = qrObj(url), n = q.getModuleCount(), px = 8, m = 2, W = (n + m * 2) * px;
      const c = document.createElement('canvas'); c.width = c.height = W; const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, W, W); x.fillStyle = '#000';
      for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect((k + m) * px, (r + m) * px, px, px);
      return c.toDataURL('image/png');
    } catch (e) { return null; }
  }

  // ---- UI: publish card on set detail ----
  function refreshStat(el) { /* re-render the card in place */ const host = el.closest('#v26Card'); if (host && host._render) host._render(); }

  function showLinkModal(set, rec) {
    const url = linkOf(rec.id);
    const box = openModal('<h3>' + L2('رابط النتائج المباشر', 'Live results link') + '</h3>'
      + '<div style="max-width:240px;margin:6px auto;background:#fff;padding:6px;border-radius:12px">' + qrSvg(url, 4) + '</div>'
      + '<div class="note" dir="ltr" style="text-align:center;word-break:break-all;margin:6px 0">' + esc(url) + '</div>'
      + '<div class="note">' + L2('أي شخص معاه الرابط يشوف النتائج بس، من غير حساب. الصفحة بتتحدث لوحدها.', 'Anyone with the link sees results only, no account needed. The page updates by itself.') + '</div>'
      + '<div class="row-actions" style="margin-top:10px"><button class="btn" id="v26Cp">' + L2('نسخ الرابط', 'Copy link') + '</button><button class="btn sec" id="v26Sh">' + L2('مشاركة', 'Share') + '</button><button class="btn sec" id="v26Op">' + L2('فتح الصفحة', 'Open page') + '</button><button class="btn sec" id="v26Cl">' + L2('إغلاق', 'Close') + '</button></div>');
    $('#v26Cl', box).onclick = closeModal;
    $('#v26Op', box).onclick = () => window.open(url, '_blank', 'noopener');
    $('#v26Cp', box).onclick = async () => { try { await navigator.clipboard.writeText(url); toast(t('copied')); } catch (e) { toast(url); } };
    $('#v26Sh', box).onclick = async () => { if (navigator.share) { try { await navigator.share({ title: set.label, text: L2('نتائج كسر المكعبات: ', 'Cube results: ') + set.label, url }); } catch (e) {} } else { try { await navigator.clipboard.writeText(url); toast(t('copied')); } catch (e) { toast(url); } } };
  }

  async function doPublish(set, rerender) {
    if (!navigator.onLine) { toast(L2('محتاج إنترنت للنشر', 'Internet needed to publish')); return; }
    const box = openModal('<h3>' + L2('نشر النتائج على صفحة مباشرة؟', 'Publish results to a live page?') + '</h3>'
      + '<div class="note">' + L2('هيتعمل رابط عام دائم + QR. أي حد معاه الرابط يقدر يشوف: بيانات المجموعة (الاسم، التاريخ، المشروع، الخلطة، المقاومة المستهدفة) ونتائج العينات وحالتها.', 'A permanent public link + QR is created. Anyone with the link can see group info (name, date, project, mix, target) and specimen results and status.') + '</div>'
      + '<div class="msg info" style="margin-top:8px">' + L2('مش هيظهر: أسعار، ملاحظات، صور، تشخيص، أو أي بيانات داخلية. تقدر توقف النشر في أي وقت.', 'Never shown: prices, notes, photos, diagnosis or internal data. You can stop publishing any time.') + '</div>'
      + '<div class="row-actions" style="margin-top:10px"><button class="btn" id="v26Go">' + L2('نشر', 'Publish') + '</button><button class="btn sec" id="v26No">' + L2('إلغاء', 'Cancel') + '</button></div>');
    $('#v26No', box).onclick = closeModal;
    $('#v26Go', box).onclick = async () => {
      const b = $('#v26Go', box); b.disabled = true; b.textContent = '...';
      const all = load(); const rec = { id: rnd(22), token: rnd(32), at: null, hash: '' }; all[set.id] = rec; save(all);
      try { await pushSet(set.id, true); closeModal(); rerender(); showLinkModal(set, load()[set.id]); }
      catch (e) { const c = load(); delete c[set.id]; save(c); closeModal(); toast(L2('تعذر النشر، حاول تاني', 'Publish failed, try again')); }
    };
  }

  const oDetail = renderSetDetail;
  renderSetDetail = async function (main, setId) {
    await oDetail(main, setId);
    try {
      if (!document.getElementById('sdBack') || document.getElementById('v26Card')) return;
      const { set } = await setWithDetails(setId); if (!set) return;
      const card = document.createElement('div'); card.className = 'card noprint'; card.id = 'v26Card';
      const render = () => {
        const rec = load()[setId];
        if (!rec || rec.pendingUnpub) {
          card.innerHTML = '<h3>' + L2('صفحة النتائج المباشرة', 'Live results page') + '</h3><div class="note">' + L2('انشر نتائج المجموعة على رابط + QR تبعته للعميل. النتائج بس، من غير أسعار أو ملاحظات أو صور.', 'Publish this group\'s results to a link + QR for the client. Results only, no prices, notes or photos.') + '</div>'
            + (rec && rec.pendingUnpub ? '<div class="msg warn" style="margin-top:6px">' + L2('إيقاف النشر لسه معلّق، هيتنفذ أول ما النت يرجع.', 'Unpublish pending, will complete when online.') + '</div>' : '')
            + '<div class="row-actions" style="margin-top:8px"><button class="btn" id="v26Pub">' + L2('نشر', 'Publish') + '</button></div>';
          $('#v26Pub', card).onclick = () => doPublish(set, render);
        } else {
          const url = linkOf(rec.id);
          card.innerHTML = '<h3>' + L2('صفحة النتائج المباشرة', 'Live results page') + ' <span class="badge ok">' + L2('منشورة', 'Live') + '</span></h3>'
            + '<div style="display:flex;gap:12px;align-items:center"><div style="width:92px;flex:none;background:#fff;border-radius:8px;padding:2px">' + qrSvg(url, 3) + '</div>'
            + '<div style="min-width:0"><div class="note" dir="ltr" style="word-break:break-all;font-size:11.5px">' + esc(url) + '</div><div class="note" id="v26Stat">' + (rec.dirty ? L2('في تغييرات لسه ما اتبعتتش (هتتبعت لما النت يرجع)', 'Unsent changes (will sync when online)') : L2('آخر تحديث ', 'Last sync ') + bdiLtr(timeStr(rec.at))) + '</div></div></div>'
            + '<div class="row-actions" style="margin-top:8px"><button class="btn sec small" id="v26Q">QR / ' + L2('الرابط', 'Link') + '</button><button class="btn sec small" id="v26Sync">' + L2('تحديث الآن', 'Sync now') + '</button><button class="btn danger small" id="v26Off">' + L2('إيقاف النشر', 'Stop publishing') + '</button></div>';
          $('#v26Q', card).onclick = () => showLinkModal(set, rec);
          $('#v26Sync', card).onclick = async () => { try { await pushSet(setId, true); toast(t('saved')); } catch (e) { toast(L2('محتاج إنترنت', 'Internet needed')); } render(); };
          $('#v26Off', card).onclick = async () => {
            const box = openModal('<h3>' + L2('إيقاف النشر؟', 'Stop publishing?') + '</h3><div class="note">' + L2('الرابط والـ QR هيقفلوا نهائياً، ومش هيشتغلوا تاني. النشر مرة تانية بيعمل رابط جديد.', 'The link and QR stop working for good. Publishing again creates a new link.') + '</div><div class="row-actions" style="margin-top:10px"><button class="btn danger" id="v26Y">' + L2('إيقاف النشر', 'Stop') + '</button><button class="btn sec" id="v26N">' + L2('إلغاء', 'Cancel') + '</button></div>');
            $('#v26N', box).onclick = closeModal;
            $('#v26Y', box).onclick = async () => { const ok = await unpublish(setId); closeModal(); toast(ok ? L2('تم إيقاف النشر', 'Publishing stopped') : L2('هيتوقف أول ما النت يرجع', 'Will stop when online')); render(); };
          };
        }
      };
      card._render = render; render();
      const rep = document.getElementById('sdReport'); const row = rep && rep.parentNode;
      if (row && row.parentNode === main) main.insertBefore(card, row); else main.appendChild(card);
    } catch (e) { console.error(e); }
  };

  // ---- QR on the report (screen/print + PDF) next to the signature ----
  const oReport = reportView;
  reportView = async function (set, mix, specs, ev, diags) {
    const rec = load()[set.id];
    window.__v26Qr = (rec && !rec.pendingUnpub) ? { label: set.label, url: linkOf(rec.id), cap: L2('النتائج المباشرة', 'Live results') } : null;
    await oReport(set, mix, specs, ev, diags);
    try {
      const q = window.__v26Qr, sig = document.querySelector('.report-doc .rep-sig');
      if (q && sig && !document.getElementById('v26RepQr')) {
        const d = document.createElement('div'); d.id = 'v26RepQr'; d.style.cssText = 'display:flex;align-items:center;gap:8px;margin-top:10px;justify-content:flex-end';
        d.innerHTML = '<div style="width:70px;background:#fff">' + qrSvg(q.url, 3) + '</div><div style="font-size:11px;color:#555">' + esc(q.cap) + '<br><bdi dir="ltr">' + esc(q.url.replace(/^https?:\/\//, '')) + '</bdi></div>';
        sig.parentNode.appendChild(d);
      }
    } catch (e) { console.error(e); }
  };
  if (window.MxPdf && !window.MxPdf.__v26) {
    const ob = window.MxPdf.build;
    window.MxPdf.build = function (J, data) {
      const q = window.__v26Qr;
      if (q && data && data.showSig !== false && data.setLabel === q.label) { const png = qrPng(q.url); if (png) data.qr = { dataUrl: png, cap: q.cap }; }
      return ob(J, data);
    };
    window.MxPdf.__v26 = true;
  }
})();
