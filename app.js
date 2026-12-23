/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra Go - standalone mobile PWA. Part 2 of 11: core: constants, settings, helpers. Split out of app.js in v2.14.0; same code, same order. */
'use strict';
/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra Go - standalone mobile PWA. Part 1: core, DB, settings, i18n, helpers. */
'use strict';

// ---------- constants ----------
const DB_NAME = 'mixora-go', DB_VER = 6; // 6: add the pour-log sheet store (v2.15.0); 5: plants+moisture (was 4)
const KGCM2_PER_MPA = 10.1971621, KN_PER_TON = 9.80665;
const SYNC_FILE_APP = 'mixora-sync', SYNC_FILE_VER = 1;
const BACKUP_FILE_APP = 'mixora-backup', BACKUP_FILE_VER = 1;
const TABLES = ['mixes', 'sets', 'specimens']; // synced with the desktop app
const LOCAL_TABLES = ['ncrs', 'equipment', 'receiving', 'pours', 'plants', 'moisture', 'pourlogs']; // phone-local only, never synced
const ECP_DEFAULTS = { singleTestMinRatio: 0.90, movingAvgCount: 3, movingAvgMinRatio: 1.0, outlierRatio: 0.85, minSpecimens: 3 }; // v2.17.10: clause 8-8 values (running average >= fcu, at least 3 cubes)
const LEGACY_CID = 'c0';
const SET_DEFAULTS = {
  lang: 'ar', theme: 'auto', strengthUnit: 'kgcm2', loadUnit: 'ton',
  brandTitle: 'MixOra CMD', brandSub: 'QC', accent: '#4f46e5', accent2: '#06b6d4',
  cubesPerSet: 6, m3PerSet: 80, ecp: ECP_DEFAULTS, lastSyncAt: 0, verification: 'unverified',
  unitsSet: false, backupDays: 0, lastBackupAt: 0, notifOn: false, lastNotifDay: '', ecpUserSet: false, mixerM3: 0.5, sieveBalanceLimit: null,
  matSG: { cement: 3.15, sand: 2.65, g1: 2.68, g2: 2.68, admix: 1.1 }, matSGEst: true,
  aggAbs: { sand: 1.5, g1: 1.0, g2: 1.0 }, aggAbsEst: true, moistureStaleHours: 4,
  defAges: '7,28', specShape: 'cube150', specFactor: 1.0, defaultPlantId: null, seededV2: false, companies: null, activeCompany: null
};

// ---------- settings (localStorage) ----------
let S = loadSettings();
// ---------- companies (v2.9): records without company_id belong to the first company 'c0' (no rewrite of old data) ----------
function cidOf(r) { return (r && r.company_id) || LEGACY_CID; }
function companyById(id) { return ((S && S.companies) || []).find(c => c.id === id) || null; }
function activeCompany() { return companyById(S.activeCompany) || (S.companies && S.companies[0]) || { id: LEGACY_CID, name: '' }; }
function ensureCompanies(s) {
  if (!Array.isArray(s.companies) || !s.companies.length) s.companies = [{ id: LEGACY_CID, name: s.company != null ? s.company : (s.lang === 'en' ? 'Madkour Ready Mix' : 'شركة مدكور للخرسانة الجاهزة') }];
  if (!s.companies.some(c => c.id === s.activeCompany)) s.activeCompany = s.companies[0].id;
  return s;
}
function repLogo() { const c = activeCompany(); if (c.id !== LEGACY_CID) return c.logo || null; return S.logo || (S.logoOff ? null : (window.MX_LOGO_DEFAULT || null)); }
function sigSlotIdx() { return S.sigSlot != null ? S.sigSlot : 0; }
function loadSigImg() {
  return new Promise(res => { if (!S.sig) return res(null); const im = new Image(); im.onload = () => res({ dataUrl: S.sig, w: im.naturalWidth || 1, h: im.naturalHeight || 1 }); im.onerror = () => res(null); im.src = S.sig; });
}
// turn a photo/scan of a signature into ink-only transparent PNG (local paper shading removed, anti-aliased edges kept)
function processSignature(img) {
  const MAXW = 760, sc = Math.min(1, MAXW / img.width), w = Math.max(8, Math.round(img.width * sc)), h = Math.max(8, Math.round(img.height * sc));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(img, 0, 0, w, h);
  const id = cx.getImageData(0, 0, w, h), px = id.data, N = w * h, lum = new Float32Array(N);
  for (let i = 0; i < N; i++) lum[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  const B = Math.max(10, Math.round(Math.max(w, h) / 22)), gx = Math.ceil(w / B), gy = Math.ceil(h / B), grid = new Float32Array(gx * gy);
  for (let by = 0; by < gy; by++) for (let bx = 0; bx < gx; bx++) {
    const vals = []; for (let y = by * B; y < Math.min(h, (by + 1) * B); y += 2) for (let x = bx * B; x < Math.min(w, (bx + 1) * B); x += 2) vals.push(lum[y * w + x]);
    vals.sort((p, q) => p - q); grid[by * gx + bx] = vals[Math.floor(vals.length * 0.9)] || 255;
  }
  const bgAt = (x, y) => { const fx = Math.min(gx - 1, Math.max(0, x / B - 0.5)), fy = Math.min(gy - 1, Math.max(0, y / B - 0.5)), x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(gx - 1, x0 + 1), y1 = Math.min(gy - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
    return (grid[y0 * gx + x0] * (1 - tx) + grid[y0 * gx + x1] * tx) * (1 - ty) + (grid[y1 * gx + x0] * (1 - tx) + grid[y1 * gx + x1] * tx) * ty; };
  const d = new Float32Array(N);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const bg = Math.max(60, bgAt(x, y)); d[y * w + x] = Math.max(0, Math.min(1, (bg - lum[y * w + x]) / bg)); }
  const sorted = Float32Array.from(d).sort(), med = sorted[Math.floor(N * 0.5)], dInk = sorted[Math.floor(N * 0.995)];
  if (dInk < 0.18) return null;
  const lo = Math.max(0.06, med * 2 + 0.03), hi = Math.max(lo + 0.08, dInk * 0.8);
  let rs = 0, gs = 0, bs = 0, cn = 0;
  for (let i = 0; i < N; i++) if (d[i] >= dInk * 0.85) { rs += px[i * 4]; gs += px[i * 4 + 1]; bs += px[i * 4 + 2]; cn++; }
  let ir = rs / cn, ig = gs / cn, ib = bs / cn; const il = 0.299 * ir + 0.587 * ig + 0.114 * ib;
  if (il > 90) { const k = 90 / il; ir *= k; ig *= k; ib *= k; }
  ir = Math.round(ir * 0.9); ig = Math.round(ig * 0.9); ib = Math.round(ib * 0.9);
  let minX = w, minY = h, maxX = 0, maxY = 0; const al = new Uint8Array(N);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = (d[y * w + x] - lo) / (hi - lo); v = v < 0 ? 0 : v > 1 ? 1 : v; v = v * v * (3 - 2 * v);
    al[y * w + x] = Math.round(v * 255);
    if (v > 0.35) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  }
  if (maxX <= minX || maxY <= minY) return null;
  const padX = Math.round((maxX - minX) * 0.03) + 2, padY = Math.round((maxY - minY) * 0.06) + 2;
  minX = Math.max(0, minX - padX); minY = Math.max(0, minY - padY); maxX = Math.min(w - 1, maxX + padX); maxY = Math.min(h - 1, maxY + padY);
  const cw = maxX - minX + 1, ch = maxY - minY + 1, out = document.createElement('canvas'); out.width = cw; out.height = ch;
  const ox = out.getContext('2d'), od = ox.createImageData(cw, ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const o = (y * cw + x) * 4; od.data[o] = ir; od.data[o + 1] = ig; od.data[o + 2] = ib; od.data[o + 3] = al[(y + minY) * w + x + minX]; }
  ox.putImageData(od, 0, 0);
  const fin = Math.min(1, 520 / cw), f2 = document.createElement('canvas'); f2.width = Math.max(1, Math.round(cw * fin)); f2.height = Math.max(1, Math.round(ch * fin));
  const fx2 = f2.getContext('2d'); fx2.imageSmoothingQuality = 'high'; fx2.drawImage(out, 0, 0, f2.width, f2.height);
  return f2.toDataURL('image/png');
}
async function deliverPdf(pdf, name, text, mode) {
  if (mode !== 'wa') { pdf.save(name); return; }
  const blob = pdf.output('blob'), file = new File([blob], name, { type: 'application/pdf' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name, text }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  pdf.save(name);
  try { window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank'); } catch (e) {}
  toast(t('waAttach'));
}
function repCompany() { const c = activeCompany(); return c.name != null && c.name !== '' ? c.name : (c.id === LEGACY_CID && S.company != null ? S.company : ''); }
function setActiveCompanyName(n) { const c = activeCompany(); c.name = n; if (c.id === LEGACY_CID) S.company = n; }
function mergeSettings(raw) {
  raw = raw || {};
  return ensureCompanies(Object.assign({}, SET_DEFAULTS, raw, {
    ecp: Object.assign({}, ECP_DEFAULTS, raw.ecp || {}),
    matSG: Object.assign({}, SET_DEFAULTS.matSG, raw.matSG || {}),
    aggAbs: Object.assign({}, SET_DEFAULTS.aggAbs, raw.aggAbs || {})
  }));
}
function loadSettings() {
  try { const raw = JSON.parse(localStorage.getItem('mixora-go-settings') || '{}');
    const merged = mergeSettings(raw); if (merged.brandTitle === 'MixOra Go') merged.brandTitle = 'MixOra CMD'; // display-only: saved value untouched until user saves
    // v2.17.10: an install that never edited the limits kept the old shipped defaults (0.95 / 2 cubes).
    // Move those to the clause 8-8 values once; anything the user typed is left alone.
    if (merged.ecp && !merged.ecpUserSet && merged.ecp.singleTestMinRatio === 0.90 && merged.ecp.movingAvgCount === 3 && merged.ecp.movingAvgMinRatio === 0.95 && merged.ecp.outlierRatio === 0.85 && merged.ecp.minSpecimens === 2) merged.ecp = Object.assign({}, ECP_DEFAULTS);
    // installs from before the units gate already had units chosen - grandfather them as set
    if (raw.unitsSet == null && (raw.strengthUnit != null || raw.loadUnit != null)) merged.unitsSet = true;
    return merged;
  } catch (e) { return ensureCompanies(Object.assign({}, SET_DEFAULTS)); }
}
function saveSettings() { localStorage.setItem('mixora-go-settings', JSON.stringify(S)); }

// ---------- i18n ----------
const APP_VERSION = 'v2.17.11';
function t(k) { return (STR[S.lang] && STR[S.lang][k]) || STR.en[k] || k; }

// ---------- helpers ----------
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function bdiAr(s) { return '<bdi>' + esc(s) + '</bdi>'; }
function bdiLtr(s) { return '<bdi dir="ltr">' + esc(s) + '</bdi>'; }
function uid() { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function nowIso() { return new Date().toISOString(); }
function todayStr() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function addDays(dateStr, n) { const d = new Date(dateStr + 'T00:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function fmtNum(x, dp) { if (x == null || !isFinite(x)) return '-'; return Number(x).toFixed(dp == null ? 1 : dp); }
function fmtStrength(mpa) { if (mpa == null || !isFinite(mpa)) return '-'; return S.strengthUnit === 'kgcm2' ? fmtNum(mpa * KGCM2_PER_MPA, 0) : fmtNum(mpa, 1); }
function strengthUnitLabel() { return S.strengthUnit === 'kgcm2' ? t('kgcm2') : t('mpa'); }
function verifLabel() { return S.verification === 'verified' ? t('verified') : t('unverified'); }
function verifNote() {
  if (S.verification !== 'verified') return t('evalAdvisory');
  let s = t('evalVerified');
  if (S.verificationAt) s += ' ' + t('verifiedOn') + ' ' + String(S.verificationAt).slice(0, 10);
  if (S.verificationNote) s += ' - ' + S.verificationNote;
  return s;
}
function loadUnitLabel() { return S.loadUnit === 'ton' ? t('ton') : t('kn'); }
function loadToKn(v) { return S.loadUnit === 'ton' ? v * KN_PER_TON : v; }
function knToLoad(kn) { return S.loadUnit === 'ton' ? kn / KN_PER_TON : kn; }
function gradeMpa(mix) { const g = parseFloat(mix && mix.grade); return isFinite(g) ? g : null; }
// Arabic-Indic (٠-٩) and Eastern Arabic (۰-۹) digits + Arabic separators -> ASCII. Refuses to guess when unclear.
function normDigits(s) {
  return String(s == null ? '' : s)
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/٫/g, '.').replace(/[٬\s]/g, '').trim();
}
function parseNumStrict(s) {
  const v = normDigits(s);
  if (v === '') return { ok: false, empty: true, value: null };
  if (!/^-?\d*\.?\d+$/.test(v)) return { ok: false, empty: false, value: null };
  const x = parseFloat(v);
  return isFinite(x) ? { ok: true, empty: false, value: x } : { ok: false, empty: false, value: null };
}
function indexBy(list, key) { const m = new Map(); list.forEach(r => { const k = r[key]; const a = m.get(k); if (a) a.push(r); else m.set(k, [r]); }); return m; }
function dueDateFor(setDate, age) { return addDays(setDate, age); }
function unitsReady() { return S.unitsSet !== false; }
function addMonths(dateStr, m) { const d = new Date(dateStr + 'T00:00:00'); d.setMonth(d.getMonth() + m); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

// ---------- IndexedDB ----------
let _db = null;
function dbOpen() {
  return new Promise((res, rej) => {
    const rq = indexedDB.open(DB_NAME, DB_VER);
    rq.onupgradeneeded = e => {
      const db = e.target.result;
      TABLES.concat(LOCAL_TABLES).forEach(name => { if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' }); });
    };
    rq.onsuccess = e => { _db = e.target.result; res(_db); };
    rq.onerror = () => rej(rq.error);
  });
}
function tx(store, mode, fn) {
  return new Promise((res, rej) => {
    const t2 = _db.transaction(store, mode), os = t2.objectStore(store), out = fn(os);
    t2.oncomplete = () => res(out && out.result !== undefined ? out.result : undefined);
    t2.onerror = () => rej(t2.error);
  });
}
const dbAllRaw = store => new Promise((res, rej) => { const rq = _db.transaction(store).objectStore(store).getAll(); rq.onsuccess = () => res(rq.result || []); rq.onerror = () => rej(rq.error); });
// scoped read: only the active company's records (legacy records without company_id count as the first company)
const dbAll = store => dbAllRaw(store).then(rows => rows.filter(r => cidOf(r) === S.activeCompany));
// scoped write: new records get the active company; imports use dbPutRaw and keep whatever the file says
const dbPut = (store, rec) => { if (rec && typeof rec === 'object' && rec.company_id == null) rec.company_id = S.activeCompany; return dbPutRaw(store, rec); };
const dbPutRaw = (store, rec) => new Promise((res, rej) => { const t2 = _db.transaction(store, 'readwrite'); t2.objectStore(store).put(rec); t2.oncomplete = () => res(rec); t2.onerror = () => rej(t2.error); });
const dbDel = (store, id) => new Promise((res, rej) => { const t2 = _db.transaction(store, 'readwrite'); t2.objectStore(store).delete(id); t2.oncomplete = () => res(); t2.onerror = () => rej(t2.error); });

// ---------- toast + modal ----------
function toast(msg) {
  const root = $('#toastRoot'); const el = document.createElement('div');
  el.className = 'toast'; el.textContent = msg; root.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}
function openModal(html) {
  const root = $('#modalRoot');
  root.innerHTML = '<div class="modal-ov"><div class="modal-box">' + html + '</div></div>';
  $('.modal-ov', root).addEventListener('click', e => { if (e.target.classList.contains('modal-ov')) closeModal(); });
  return $('.modal-box', root);
}
function closeModal() { $('#modalRoot').innerHTML = ''; }
function confirmDlg(msg) {
  return new Promise(res => {
    const box = openModal('<h3>' + esc(msg) + '</h3><div class="row-actions"><button class="btn danger" id="cfYes">' + t('del') + '</button><button class="btn sec" id="cfNo">' + t('cancel') + '</button></div>');
    $('#cfYes', box).onclick = () => { closeModal(); res(true); };
    $('#cfNo', box).onclick = () => { closeModal(); res(false); };
  });
}


// ---------- domain: evaluation + diagnosis ----------
function specCode(set, sp) { return set.label + '-' + sp.age_days + 'd-' + sp.n; }
function groupByAge(specs) { const m = {}; specs.forEach(sp => { (m[sp.age_days] = m[sp.age_days] || []).push(sp); }); return m; }
function groupStrengths(list) { return list.map(sp => sp.strength_mpa).filter(v => v != null && isFinite(v)); }
function avg(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null; }
