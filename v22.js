/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra Go v2.2: QR camera scan, numpad crush entry, crush photos, reminders polish,
   English PDF buttons, mix comparison. Loaded after v21.js. No database schema change:
   photos are an extra field on the specimen record, label details live in settings. */
'use strict';

const V22_AR = {
  toolScan: 'مسح QR بالكاميرا', toolCompare: 'مقارنة خلطتين',
  scTitle: 'مسح QR للمكعب', scNote: 'وجّه الكاميرا على ملصق المكعب. هيفتح المكعب وتدخل حمل الكسر.',
  scStart: 'تشغيل الكاميرا', scStop: 'إيقاف', scNoCam: 'الكاميرا مش متاحة أو اترفضت. اسمح بالكاميرا للموقع أو اكتب كود المكعب تحت.',
  scNoDecoder: 'المتصفح ده مش بيقرأ QR. اكتب كود المكعب تحت.', scManual: 'أو اكتب كود المكعب', scGo: 'افتح', scAim: 'بدور على QR...',
  scNotFound: 'المكعب ده مش موجود على الجهاز ده. ممكن يكون متسجل على جهاز تاني.', scBadQr: 'ده مش ملصق MixOra', scPick: 'اختار العينة',
  npTitle: 'إدخال حمل الكسر', npSave: 'حفظ', npSaveNext: 'حفظ والتالي', npSkip: 'تخطي', npPhoto: 'صورة الكسر', npClose: 'إغلاق',
  npLoad: 'الحمل', npStrength: 'المقاومة', npNone: 'مفيش مكعبات لسه ما اتكسرتش', npDone: 'خلصت كل المكعبات', npOf: 'من',
  qkTitle: 'إدخال سريع', qkNumpad: 'لوحة أرقام للكسر', qkScan: 'مسح QR',
  phTitle: 'صور الكسر', phNote: 'الصورة بتتصغّر وتتحفظ على الجهاز مع المكعب وبتدخل في النسخة الاحتياطية.', phAdd: 'إضافة صورة', phRep: 'تغيير الصورة', phDel: 'مسح الصورة',
  phSaved: 'اتحفظت الصورة', phBad: 'مش قادر أقرأ الصورة', phSize: 'حجم الصور', phNoCubes: 'مفيش مكعبات',
  hmTomorrow: 'بكرة مستحق كسره', hmLate: 'متأخر', hmTmrw: 'بكرة', hmDays: 'يوم', hmCubes: 'مكعب',
  pdfEn: 'PDF بالإنجليزي', mrGenEn: 'PDF بالإنجليزي',
  cmpTitle: 'مقارنة خلطتين', cmpNote: 'المقاومة من نتائجك المسجلة، والتكلفة من أسعارك. مفيش أرقام افتراضية.', cmpA: 'الخلطة الأولى', cmpB: 'الخلطة التانية',
  cmpGrade: 'الدرجة المستهدفة', cmpSets: 'عدد العينات', cmpTested: 'مكعبات مكسورة', cmpAvg7: 'متوسط 7 أيام', cmpAvg28: 'متوسط 28 يوم', cmpMin28: 'أقل عينة 28 يوم',
  cmpFail: 'عينات تحت الحدود', cmpCost: 'تكلفة م³', cmpCostMpa: 'تكلفة لكل وحدة مقاومة', cmpIncomplete: 'غير مكتملة (سعر ناقص)', cmpDiff: 'الفرق', cmpPick: 'اختار خلطتين', cmpNoMix: 'لازم خلطتين على الأقل',
  cmpNoteSame: 'اختار خلطتين مختلفتين', cmpUnit: 'الوحدة'
};
const V22_EN = {
  toolScan: 'Scan cube QR', toolCompare: 'Compare two mixes',
  scTitle: 'Scan cube QR', scNote: 'Point the camera at a cube label. It opens the cube so you can enter the crush load.',
  scStart: 'Start camera', scStop: 'Stop', scNoCam: 'Camera is not available or was denied. Allow the camera for this site or type the cube code below.',
  scNoDecoder: 'This browser cannot read QR codes. Type the cube code below.', scManual: 'Or type the cube code', scGo: 'Open', scAim: 'Looking for a QR...',
  scNotFound: 'This cube is not on this device. It may be recorded on another device.', scBadQr: 'Not a MixOra label', scPick: 'Pick the set',
  npTitle: 'Enter crush load', npSave: 'Save', npSaveNext: 'Save and next', npSkip: 'Skip', npPhoto: 'Crush photo', npClose: 'Close',
  npLoad: 'Load', npStrength: 'Strength', npNone: 'No uncrushed cubes', npDone: 'All cubes done', npOf: 'of',
  qkTitle: 'Quick entry', qkNumpad: 'Numpad crush entry', qkScan: 'Scan QR',
  phTitle: 'Crush photos', phNote: 'The photo is resized and stored on this device with the cube. It is included in backups.', phAdd: 'Add photo', phRep: 'Replace photo', phDel: 'Delete photo',
  phSaved: 'Photo saved', phBad: 'Could not read the image', phSize: 'Photos size', phNoCubes: 'No cubes',
  hmTomorrow: 'Cubes due tomorrow', hmLate: 'Overdue', hmTmrw: 'Tomorrow', hmDays: 'd', hmCubes: 'cubes',
  pdfEn: 'English PDF', mrGenEn: 'English PDF',
  cmpTitle: 'Compare two mixes', cmpNote: 'Strength comes from your recorded results and cost from your own prices. No default numbers.', cmpA: 'Mix A', cmpB: 'Mix B',
  cmpGrade: 'Target grade', cmpSets: 'Sets', cmpTested: 'Cubes crushed', cmpAvg7: '7-day average', cmpAvg28: '28-day average', cmpMin28: 'Lowest 28-day set',
  cmpFail: 'Sets below limits', cmpCost: 'Cost per m³', cmpCostMpa: 'Cost per strength unit', cmpIncomplete: 'Incomplete (missing price)', cmpDiff: 'Difference', cmpPick: 'Pick two mixes', cmpNoMix: 'Need at least two mixes',
  cmpNoteSame: 'Pick two different mixes', cmpUnit: 'Unit'
};
Object.assign(STR.ar, V22_AR); Object.assign(STR.en, V22_EN);

(function () {
  const st = document.createElement('style');
  st.textContent = '.np-disp{font-size:34px;font-weight:800;text-align:center;direction:ltr;padding:10px;border:1.5px solid var(--line);border-radius:14px;background:var(--card);min-height:52px}'
    + '.np-grid{direction:ltr;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:10px 0}.np-grid button{font-size:26px;font-weight:700;padding:14px 0;border-radius:14px;border:1.5px solid var(--line);background:var(--card);color:var(--ink)}.np-grid button:active{background:var(--line)}'
    + '.np-sub{text-align:center;font-size:13px;opacity:.8;margin:2px 0}.sc-video{width:100%;max-height:60vh;border-radius:14px;background:#000;display:block}'
    + '.ph-th{width:56px;height:56px;object-fit:cover;border-radius:8px;border:1px solid var(--line)}.ph-full{max-width:100%;max-height:70vh;display:block;margin:0 auto;border-radius:10px}'
    + '.cmp td.win{font-weight:800;color:var(--ok)}';
  document.head.appendChild(st);
})();

// ---------------- pure helpers ----------------
// QR payload: MIXORA|setLabel|code|castDate|Nd. The cube is found by set label + date + age + number.
function v22ParsePayload(payload) {
  const p = String(payload || '').split('|');
  if (p[0] !== 'MIXORA' || p.length < 5) return null;
  const m = /-(\d+)d-(\d+)$/.exec(p[2] || '');
  if (!m) return null;
  return { label: p[1], date: p[3], age: parseInt(m[1], 10), n: parseInt(m[2], 10), code: p[2] };
}
function v22ParseCode(txt) {
  const m = /^(.*?)-(\d+)d-(\d+)$/.exec(String(txt || '').trim());
  return m ? { label: m[1], age: parseInt(m[2], 10), n: parseInt(m[3], 10) } : null;
}
function v22Num(s) { return String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('٫', '.').replace(',', '.'); }

// ---------------- save a crush load (same rules as the set page) ----------------
async function v22SaveLoad(sp, raw) {
  const str = v22Num(raw).trim();
  if (!unitsReady()) {
    sp.load_raw = str || null; sp.load_kn = null; sp.strength_mpa = null; sp.updated_at = nowIso();
    await dbPut('specimens', sp); toast(t('unitsNotSet')); return true;
  }
  const r = parseNumStrict(str);
  if (r.empty) return false;
  if (!r.ok || r.value <= 0) { toast(t('badNumber')); return false; }
  sp.load_kn = loadToKn(r.value); sp.strength_mpa = sp.load_kn * 1000 / (sp.area_mm2 || 22500) * (sp.factor || 1); sp.load_raw = null;
  sp.updated_at = nowIso();
  await dbPut('specimens', sp);
  return true;
}

// ---------------- photo ----------------
function v22PickPhoto() {
  return new Promise(resolve => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment');
    inp.style.display = 'none'; document.body.appendChild(inp);
    inp.onchange = () => {
      const f = inp.files && inp.files[0]; inp.remove();
      if (!f) { resolve(null); return; }
      const url = URL.createObjectURL(f), im = new Image();
      im.onload = () => {
        const max = 800, k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
        const cv = document.createElement('canvas'); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
        resolve(cv.toDataURL('image/jpeg', 0.6));
      };
      im.onerror = () => { URL.revokeObjectURL(url); toast(t('phBad')); resolve(null); };
      im.src = url;
    };
    inp.click();
  });
}
async function v22AddPhoto(sp) {
  const data = await v22PickPhoto();
  if (!data) return false;
  sp.photo = data; sp.photo_at = nowIso(); sp.updated_at = nowIso();
  await dbPut('specimens', sp); toast(t('phSaved')); return true;
}

// ---------------- numpad modal ----------------
// list: [{set, sp}], idx: start, onDone(savedCount)
function v22Numpad(list, idx, onDone) {
  let i = idx, saved = 0, buf = '';
  const cur = () => list[i];
  const finish = () => { document.removeEventListener('keydown', onKey); closeModal(); if (onDone) onDone(saved); };
  const draw = () => {
    const c = cur();
    if (!c) { toast(t('npDone')); finish(); return; }
    const sp = c.sp, set = c.set;
    const old = sp.load_kn != null ? fmtNum(knToLoad(sp.load_kn), 2) : '';
    const box = openModal('<h3>' + t('npTitle') + '</h3><div class="np-sub"><b dir="ltr">' + esc(specCode(set, sp)) + '</b>' + (set.project ? ' · ' + esc(set.project) : '') + ' · ' + (i + 1) + ' ' + t('npOf') + ' ' + list.length + '</div>'
      + '<div class="np-sub">' + t('npLoad') + ' (' + esc(loadUnitLabel()) + ')' + (old ? ' · ' + esc(old) : '') + (sp.strength_mpa != null ? ' · ' + t('npStrength') + ' ' + fmtStrength(sp.strength_mpa) + ' ' + esc(strengthUnitLabel()) : '') + '</div>'
      + '<div class="np-disp" id="npDisp">' + (buf || '&nbsp;') + '</div><div class="np-grid">'
      + ['7', '8', '9', '4', '5', '6', '1', '2', '3', '.', '0', '⌫'].map(k => '<button type="button" data-k="' + k + '">' + k + '</button>').join('') + '</div>'
      + '<div class="row-actions"><button class="btn" id="npSave">' + t(i + 1 < list.length ? 'npSaveNext' : 'npSave') + '</button><button class="btn sec" id="npPhoto">📷 ' + t('npPhoto') + '</button></div>'
      + '<div class="row-actions">' + (i + 1 < list.length ? '<button class="btn sec small" id="npSkip">' + t('npSkip') + '</button>' : '') + '<button class="btn sec small" id="npClose">' + t('npClose') + '</button></div>');
    $$('.np-grid button', box).forEach(b => b.onclick = () => key(b.dataset.k));
    $('#npSave', box).onclick = save; $('#npClose', box).onclick = finish; $('#npPhoto', box).onclick = async () => { await v22AddPhoto(sp); };
    const sk = $('#npSkip', box); if (sk) sk.onclick = () => { i++; buf = ''; draw(); };
  };
  const key = k => {
    if (k === '⌫') buf = buf.slice(0, -1);
    else if (k === '.') { if (!buf.includes('.')) buf = buf ? buf + '.' : '0.'; }
    else if (buf.length < 8) buf += k;
    const d = $('#npDisp'); if (d) d.innerHTML = buf || '&nbsp;';
  };
  const save = async () => {
    const c = cur(); if (!c) return;
    if (!buf) { toast(t('badNumber')); return; }
    const ok = await v22SaveLoad(c.sp, buf);
    if (!ok) return;
    saved++; toast(specCode(c.set, c.sp) + ': ' + (c.sp.strength_mpa != null ? fmtStrength(c.sp.strength_mpa) + ' ' + strengthUnitLabel() : t('saved')));
    buf = ''; i++;
    if (i >= list.length) finish(); else draw();
  };
  const onKey = e => {
    if (!$('#npDisp')) { document.removeEventListener('keydown', onKey); return; }
    if (/^[0-9]$/.test(e.key) || e.key === '.' || e.key === ',') key(e.key === ',' ? '.' : e.key);
    else if (e.key === 'Backspace') key('⌫');
    else if (e.key === 'Enter') save();
  };
  document.addEventListener('keydown', onKey);
  draw();
}

// ---------------- scan view ----------------
let v22JsQRLoad = null;
function v22LoadJsQR() {
  if (window.jsQR) return Promise.resolve(window.jsQR);
  if (!v22JsQRLoad) v22JsQRLoad = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'jsQR.min.js'; s.onload = () => res(window.jsQR); s.onerror = () => rej(new Error('jsqr')); document.head.appendChild(s);
  });
  return v22JsQRLoad;
}
async function v22OpenCube(found) {
  // found: [{set, sp}] candidate cubes
  if (!found.length) { toast(t('scNotFound')); return false; }
  const go2 = c => v22Numpad([c], 0, saved => { if (saved) { toast(t('saved')); } go('scan'); });
  if (found.length === 1) { go2(found[0]); return true; }
  const box = openModal('<h3>' + t('scPick') + '</h3>' + found.map((c, k) => '<div class="list-item tap" data-k="' + k + '"><div class="li-main"><div class="li-title">' + esc(c.set.label) + '</div><div class="li-sub">' + esc(c.set.project || '') + ' · ' + esc(c.set.date) + '</div></div><span>›</span></div>').join(''));
  $$('.list-item', box).forEach(el => el.onclick = () => { closeModal(); go2(found[+el.dataset.k]); });
  return true;
}
async function v22Lookup(parsed) {
  const [sets, specs] = await Promise.all([dbAll('sets'), dbAll('specimens')]);
  const cand = sets.filter(s => s.label === parsed.label && (!parsed.date || s.date === parsed.date));
  const out = [];
  cand.forEach(set => specs.filter(sp => sp.set_id === set.id && sp.age_days === parsed.age && sp.n === parsed.n).forEach(sp => out.push({ set, sp })));
  return out;
}
async function renderScan(main) {
  main.innerHTML = xback() + '<div class="card"><h2>' + t('scTitle') + '</h2><div class="note">' + t('scNote') + '</div>'
    + '<video id="scVideo" class="sc-video" playsinline muted></video><canvas id="scCv" style="display:none"></canvas>'
    + '<div class="note" id="scMsg">' + t('scAim') + '</div>'
    + '<div class="row-actions"><button class="btn" id="scStart">' + t('scStart') + '</button><button class="btn sec" id="scStop">' + t('scStop') + '</button></div>'
    + '<label>' + t('scManual') + '</label><input type="text" id="scCode" dir="ltr" placeholder="LABEL-28d-1"><div class="row-actions"><button class="btn sec" id="scGo">' + t('scGo') + '</button></div></div>';
  xbackBind('tools');
  const video = $('#scVideo'), msg = $('#scMsg'); let stream = null, alive = true, busy = false;
  const stop = () => { alive = false; if (stream) { stream.getTracks().forEach(tr => tr.stop()); stream = null; } try { video.srcObject = null; } catch (e) { } };
  const handle = async txt => {
    if (busy) return; busy = true;
    const parsed = v22ParsePayload(txt);
    if (!parsed) { msg.textContent = t('scBadQr'); busy = false; return; }
    if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) { }
    stop();
    const found = await v22Lookup(parsed);
    if (!found.length) { msg.textContent = t('scNotFound'); }
    await v22OpenCube(found);
  };
  const start = async () => {
    stop(); alive = true; busy = false;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    } catch (e) { msg.textContent = t('scNoCam'); return; }
    video.srcObject = stream; try { await video.play(); } catch (e) { }
    msg.textContent = t('scAim');
    let det = null;
    if ('BarcodeDetector' in window) { try { det = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { det = null; } }
    let jq = null;
    if (!det) { try { jq = await v22LoadJsQR(); } catch (e) { msg.textContent = t('scNoDecoder'); return; } }
    const cv = $('#scCv'), ctx = cv.getContext('2d', { willReadFrequently: true });
    const tick = async () => {
      if (!alive || !document.body.contains(video)) { stop(); return; }
      if (video.readyState >= 2 && !busy) {
        try {
          if (det) { const r = await det.detect(video); if (r && r[0] && r[0].rawValue) { await handle(r[0].rawValue); return; } }
          else {
            const w = Math.min(video.videoWidth, 640), h = Math.round(w * video.videoHeight / video.videoWidth);
            cv.width = w; cv.height = h; ctx.drawImage(video, 0, 0, w, h);
            const code = jq(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
            if (code && code.data) { await handle(code.data); return; }
          }
        } catch (e) { /* keep scanning */ }
      }
      setTimeout(tick, 150);
    };
    tick();
  };
  $('#scStart').onclick = start; $('#scStop').onclick = () => { stop(); msg.textContent = ''; };
  $('#scGo').onclick = async () => {
    const p = v22ParseCode($('#scCode').value);
    if (!p) { msg.textContent = t('scBadQr'); return; }
    const [sets, specs] = await Promise.all([dbAll('sets'), dbAll('specimens')]);
    const out = [];
    sets.filter(s => s.label === p.label).forEach(set => specs.filter(sp => sp.set_id === set.id && sp.age_days === p.age && sp.n === p.n).forEach(sp => out.push({ set, sp })));
    stop(); await v22OpenCube(out);
  };
  start();
}
EXTRA_VIEWS.scan = renderScan;

// ---------------- tools menu entries ----------------
const v22RenderTools = renderTools;
renderTools = async function (main) {
  await v22RenderTools(main);
  const card = $('.card', main); if (!card) return;
  [['scan', 'toolScan'], ['compare', 'toolCompare']].forEach(i => {
    const d = document.createElement('div'); d.className = 'list-item tap'; d.dataset.x = i[0];
    d.innerHTML = '<div class="li-main"><div class="li-title">' + t(i[1]) + '</div></div><span>›</span>';
    d.onclick = () => go(i[0]); card.appendChild(d);
  });
};
EXTRA_VIEWS.tools = renderTools;

// ---------------- set page: quick entry + crush photos ----------------
const v22RenderSetDetail = renderSetDetail;
renderSetDetail = async function (main, setId) {
  await v22RenderSetDetail(main, setId);
  try {
    const { set, specs } = await setWithDetails(setId);
    if (!set || !specs || !$('#sdBack', main) || $('#v22Quick', main)) return;
    const sorted = specs.slice().sort((a, b) => a.age_days - b.age_days || a.n - b.n);
    const open = sorted.filter(sp => sp.strength_mpa == null);
    const card = document.createElement('div'); card.className = 'card noprint'; card.id = 'v22Quick';
    let bytes = 0; sorted.forEach(sp => { if (sp.photo) bytes += sp.photo.length; });
    card.innerHTML = '<h3>' + t('qkTitle') + '</h3><div class="row-actions"><button class="btn" id="v22Np"' + (open.length ? '' : ' disabled') + '>' + t('qkNumpad') + ' (' + open.length + ')</button><button class="btn sec" id="v22Sc">' + t('qkScan') + '</button></div>'
      + '<h3 style="margin-top:14px">' + t('phTitle') + '</h3><div class="note">' + t('phNote') + (bytes ? ' · ' + t('phSize') + ': ' + (bytes / 1048576).toFixed(1) + ' MB' : '') + '</div>'
      + sorted.map(sp => '<div class="list-item" data-sp="' + sp.id + '"><div class="li-main"><div class="li-title"><bdi dir="ltr">' + esc(specCode(set, sp)) + '</bdi></div></div>'
        + (sp.photo ? '<img class="ph-th" data-view="' + sp.id + '" src="' + sp.photo + '" alt="">' : '') + '<button class="btn sec small" data-ph="' + sp.id + '">📷 ' + t(sp.photo ? 'phRep' : 'phAdd') + '</button></div>').join('');
    main.appendChild(card);
    $('#v22Np', card).onclick = () => v22Numpad(open.map(sp => ({ set, sp })), 0, () => renderSetDetail(main, setId));
    $('#v22Sc', card).onclick = () => go('scan');
    $$('[data-ph]', card).forEach(b => b.onclick = async () => { const sp = specs.find(x => x.id === b.dataset.ph); if (await v22AddPhoto(sp)) renderSetDetail(main, setId); });
    $$('[data-view]', card).forEach(im => im.onclick = () => {
      const sp = specs.find(x => x.id === im.dataset.view);
      const box = openModal('<img class="ph-full" src="' + sp.photo + '" alt=""><div class="row-actions" style="margin-top:10px"><button class="btn danger small" id="phDel">' + t('phDel') + '</button><button class="btn sec small" id="phX">' + t('npClose') + '</button></div>');
      $('#phX', box).onclick = closeModal;
      $('#phDel', box).onclick = async () => { delete sp.photo; delete sp.photo_at; sp.updated_at = nowIso(); await dbPut('specimens', sp); closeModal(); renderSetDetail(main, setId); };
    });
  } catch (e) { console.error(e); }
};

// ---------------- home: scan button, tomorrow banner, late/tomorrow badges ----------------
const v22RenderHome = renderHome;
renderHome = async function (main) {
  await v22RenderHome(main);
  try {
    const [sets, specs] = await Promise.all([dbAll('sets'), dbAll('specimens')]);
    const { due, upcoming } = dueLists(sets, specs);
    const today = todayStr(), tmr = addDays(today, 1);
    const dueCard = $$('.card', main).find(c => { const h = c.querySelector('h2'); return h && h.textContent === t('dueToday'); });
    if (dueCard) $$('.list-item', dueCard).forEach((el, k) => {
      const d = due[k]; if (!d || d.due >= today) return;
      const days = Math.round((new Date(today + 'T00:00:00') - new Date(d.due + 'T00:00:00')) / 86400000);
      const sub = el.querySelector('.li-sub'); if (sub) sub.insertAdjacentHTML('beforeend', ' <span class="badge warn">' + t('hmLate') + ' ' + days + ' ' + t('hmDays') + '</span>');
    });
    const upCard = $$('.card', main).find(c => { const h = c.querySelector('h2'); return h && h.textContent === t('upcoming'); });
    if (upCard) $$('.list-item', upCard).forEach((el, k) => {
      const d = upcoming[k]; if (!d || d.due !== tmr) return;
      const sub = el.querySelector('.li-sub'); if (sub) sub.insertAdjacentHTML('beforeend', ' <span class="badge info">' + t('hmTmrw') + '</span>');
    });
    const tm = upcoming.filter(d => d.due === tmr), n = tm.reduce((a, d) => a + d.remaining, 0);
    if (n) {
      const c = document.createElement('div'); c.className = 'card';
      c.innerHTML = '<div class="msg info"><b>' + t('hmTomorrow') + ':</b> ' + n + ' ' + t('hmCubes') + ' (' + tm.map(d => esc(d.set.label) + ' ' + d.age + 'd').slice(0, 4).join(' · ') + ')</div>';
      const first = main.firstChild; main.insertBefore(c, first);
    }
    const nb = $('#hmNew', main);
    if (nb && !$('#v22HmScan', main)) {
      const b = document.createElement('button'); b.className = 'btn sec block'; b.id = 'v22HmScan'; b.style.marginBottom = '8px'; b.textContent = '📷 ' + t('qkScan');
      b.onclick = () => go('scan'); nb.parentNode.insertBefore(b, nb);
    }
  } catch (e) { console.error(e); }
};

// ---------------- English PDF buttons ----------------
const v22ReportView = reportView;
reportView = async function (set, mix, specs, ev, diags) {
  await v22ReportView(set, mix, specs, ev, diags);
  if (S.lang === 'en') return;
  const row = $('#rpPdf') && $('#rpPdf').parentNode; if (!row || $('#rpPdfEn')) return;
  const b = document.createElement('button'); b.className = 'btn sec'; b.id = 'rpPdfEn'; b.textContent = t('pdfEn');
  row.insertBefore(b, $('#rpPdf').nextSibling);
  b.onclick = async () => {
    const old = S.lang; S.lang = 'en';
    try {
      await v22ReportView(set, mix, specs, ev, diags);
      const go2 = $('#rpPdf'); if (go2 && go2.onclick) await go2.onclick();
    } finally { S.lang = old; closeModal(); reportView(set, mix, specs, ev, diags); }
  };
};
const v22RenderMonthly = renderMonthly;
renderMonthly = async function (main) {
  await v22RenderMonthly(main);
  const g = $('#mrGen'); if (!g || $('#mrGenEn')) return;
  const b = document.createElement('button'); b.className = 'btn sec'; b.id = 'mrGenEn'; b.textContent = t('mrGenEn'); b.disabled = g.disabled;
  g.parentNode.appendChild(b);
  b.onclick = async () => {
    const old = S.lang; S.lang = 'en';
    try { await v21MonthlyPdf(await v21MonthData()); } finally { S.lang = old; }
  };
};
EXTRA_VIEWS.monthly = renderMonthly;

// ---------------- compare two mixes ----------------
function v22MixStats(mix, rows) {
  const mine = rows.filter(x => x.mix && x.mix.id === mix.id);
  const a7 = mine.map(x => x.a7).filter(v => v != null), a28 = mine.map(x => x.a28).filter(v => v != null);
  const tested = mine.reduce((n, x) => n + x.specs.filter(sp => sp.strength_mpa != null).length, 0);
  const cost = mixCost(mix, S.costs || {});
  const m28 = a28.length ? a28.reduce((a, b) => a + b, 0) / a28.length : null;
  return { sets: mine.length, tested, a7: a7.length ? a7.reduce((a, b) => a + b, 0) / a7.length : null, a28: m28, min28: a28.length ? Math.min.apply(null, a28) : null,
    fail: mine.filter(x => x.ev.status === 'fail').length, grade: gradeMpa(mix), cost: cost.complete ? cost.total : null,
    costMpa: cost.complete && m28 ? cost.total / m28 : null };
}
async function renderCompare(main) {
  const [mixes, rows] = await Promise.all([dbAll('mixes'), v21Rows()]);
  const st = XS.cmp || (XS.cmp = { a: '', b: '' });
  const list = mixes.filter(m => !m.archived);
  if (list.length < 2) { main.innerHTML = xback() + '<div class="card"><h2>' + t('cmpTitle') + '</h2><div class="empty">' + t('cmpNoMix') + '</div></div>'; xbackBind('tools'); return; }
  if (!list.find(m => m.id === st.a)) st.a = list[0].id;
  if (!list.find(m => m.id === st.b) || st.b === st.a) st.b = (list.find(m => m.id !== st.a) || list[1]).id;
  const A = list.find(m => m.id === st.a), B = list.find(m => m.id === st.b);
  const sa = v22MixStats(A, rows), sb = v22MixStats(B, rows);
  const u = strengthUnitLabel();
  const opt = cur => list.map(m => '<option value="' + m.id + '"' + (m.id === cur ? ' selected' : '') + '>' + esc(m.name) + '</option>').join('');
  const f = v => v == null ? '-' : fmtStrength(v);
  const cash = v => v == null ? t('cmpIncomplete') : fmtNum(v, 0) + (S.costs && S.costs.currency ? ' ' + esc(S.costs.currency) : '');
  const cashMpa = v => v == null ? '-' : fmtNum(v, 1) + (S.costs && S.costs.currency ? ' ' + esc(S.costs.currency) : '');
  // [label, a, b, better: 'high'|'low'|null, raw a, raw b, diff formatter]
  const line = (lab, a, b, ra, rb, better, dfmt) => {
    let wa = '', wb = '', diff = '-';
    if (ra != null && rb != null) {
      diff = dfmt(rb - ra);
      if (better && ra !== rb) { const aw = better === 'high' ? ra > rb : ra < rb; (aw ? (wa = ' class="win"') : (wb = ' class="win"')); }
    }
    return '<tr><td>' + lab + '</td><td class="n"' + wa + '>' + a + '</td><td class="n"' + wb + '>' + b + '</td><td class="n">' + diff + '</td></tr>';
  };
  const sdf = v => (v > 0 ? '+' : '') + (S.strengthUnit === 'kgcm2' ? fmtNum(v * KGCM2_PER_MPA, 0) : fmtNum(v, 1));
  const cdf = v => (v > 0 ? '+' : '') + fmtNum(v, 0);
  main.innerHTML = xback() + '<div class="card"><h2>' + t('cmpTitle') + '</h2><div class="note">' + t('cmpNote') + '</div>'
    + '<div class="grid2"><div><label>' + t('cmpA') + '</label><select id="cmA">' + opt(st.a) + '</select></div><div><label>' + t('cmpB') + '</label><select id="cmB">' + opt(st.b) + '</select></div></div>'
    + '<div class="tbl"><table class="cmp"><thead><tr><th>' + t('cmpUnit') + ': ' + esc(u) + '</th><th class="n">' + esc(A.name) + '</th><th class="n">' + esc(B.name) + '</th><th class="n">' + t('cmpDiff') + '</th></tr></thead><tbody>'
    + line(t('cmpGrade'), f(sa.grade), f(sb.grade), null, null, null, sdf)
    + line(t('cmpSets'), sa.sets, sb.sets, null, null, null, sdf)
    + line(t('cmpTested'), sa.tested, sb.tested, null, null, null, sdf)
    + line(t('cmpAvg7'), f(sa.a7), f(sb.a7), sa.a7, sb.a7, 'high', sdf)
    + line(t('cmpAvg28'), f(sa.a28), f(sb.a28), sa.a28, sb.a28, 'high', sdf)
    + line(t('cmpMin28'), f(sa.min28), f(sb.min28), sa.min28, sb.min28, 'high', sdf)
    + line(t('cmpFail'), sa.fail, sb.fail, sa.fail, sb.fail, 'low', v => (v > 0 ? '+' : '') + v)
    + line(t('cmpCost'), cash(sa.cost), cash(sb.cost), sa.cost, sb.cost, 'low', cdf)
    + line(t('cmpCostMpa'), cashMpa(sa.costMpa), cashMpa(sb.costMpa), sa.costMpa, sb.costMpa, 'low', v => (v > 0 ? '+' : '') + fmtNum(v, 1))
    + '</tbody></table></div><div class="msg warn">' + verifNote() + '</div></div>';
  xbackBind('tools');
  $('#cmA').onchange = e => { st.a = e.target.value; renderCompare(main); };
  $('#cmB').onchange = e => { st.b = e.target.value; renderCompare(main); };
}
EXTRA_VIEWS.compare = renderCompare;

if (typeof module !== 'undefined') module.exports = { v22ParsePayload, v22ParseCode, v22Num };
