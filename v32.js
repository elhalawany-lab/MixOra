/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra v2.18.0: optional AI explanation of a cube-set analysis, through Groq.
   The numbers stay local. The screen, the assessment and every figure come from the app's own engine exactly
   as before; the AI receives those numbers as text and explains them. It cannot add, change or recompute a value.
   The key lives on the device in its own localStorage entry (mixora-go-groq-key): never in the code, the repo or
   a published file, and never inside the settings object, so backups and sync files do not carry it.
   No key or no network: the button is disabled with the reason on screen and everything else works offline. */
(function () {
  'use strict';
  const KEY_LS = 'mixora-go-groq-key';
  const API_URL = 'https://api.groq.com/openai/v1/chat/completions';
  const MODEL = 'openai/gpt-oss-20b';
  const L = (a, e) => (S.lang === 'en' ? e : a);

  function getKey() { try { return String(localStorage.getItem(KEY_LS) || '').trim(); } catch (e) { return ''; } }
  function setKey(v) { try { if (v) localStorage.setItem(KEY_LS, v); else localStorage.removeItem(KEY_LS); } catch (e) { /* ignore */ } }
  function online() { return (typeof navigator === 'undefined') ? true : navigator.onLine !== false; }
  const nm = (v, d) => (v == null || v === '' || !isFinite(Number(v))) ? '-' : fmtNum(Number(v), d == null ? 1 : d);
  function strengthU() { return (typeof strengthUnitLabel === 'function') ? strengthUnitLabel() : 'kg/cm²'; }
  const fs = v => (typeof fmtStrength === 'function') ? fmtStrength(v) : nm(v, 1);
  function statusAr(st) {
    if (st === 'pass') return L('مطابق للحدود المطبقة (الحدود الافتراضية غير معتمدة)', 'Within the applied limits (default limits are unverified)');
    if (st === 'fail') return L('مخالف للحدود', 'Outside the limits');
    if (st === 'insufficient') return L('بيانات غير كافية للحكم', 'Insufficient data');
    return L('لسه مش مكتمل', 'Not complete yet');
  }

  // ---------- the payload: exactly the numbers on screen, nothing else ----------
  function payload(d, ev, diags) {
    const set = d.set, mix = d.mix;
    const specs = d.specs.filter(sp => !sp.excluded);
    const g = (typeof gradeMpa === 'function') ? gradeMpa(mix) : null;
    const out = [];
    out.push('نوع التحليل: تقييم نتيجة مجموعة مكعبات خرسانة' + (S.clauseRef ? ' مقابل ' + clauseLabel(S.clauseRef) : ' مقابل حدود القبول المضبوطة في التطبيق'));
    out.push('العينة: ' + set.label + ' · التاريخ: ' + set.date);
    // v2.20.0: مصدر العينة (الصبّة/الدفعة/العربيات/نسخة الخلطة) — السجل القديم من غير ربط بيقول كده صريح
    const src = [];
    if (set.pour_no) src.push('صبّة ' + set.pour_no);
    if (set.batch_no) src.push('دفعة ' + set.batch_no + (set.batches ? ' من ' + set.batches : ''));
    else if (set.batches) src.push('عدد الدفعات ' + set.batches);
    if (set.trucks) src.push('عدد العربيات ' + set.trucks);
    if (set.mix_rev) src.push('نسخة الخلطة ' + set.mix_rev);
    out.push('مصدر العينة: ' + (src.length ? src.join(' · ') : 'مش مربوطة بصبّة'));
    if (mix) {
      out.push('الخلطة: ' + mix.name + (g ? ' · المقاومة المطلوبة ' + fs(g) + ' ' + strengthU() : ''));
      const stone = (mix.gravel1_kg != null || mix.gravel2_kg != null)
        ? nm(mix.gravel1_kg, 0) + ' + ' + nm(mix.gravel2_kg, 0) : nm(mix.gravel_kg, 0);
      out.push('مكونات الخلطة لكل م³: أسمنت ' + nm(mix.cement_kg, 0) + ' كجم · ماء ' + nm(mix.water_l, 0) + ' لتر · رمل ' + nm(mix.sand_kg, 0)
        + ' كجم · ركام ' + stone + ' كجم · إضافات ' + nm(mix.admixture_ml, 1) + ' لتر' + (mix.wc ? ' · نسبة ماء/أسمنت ' + nm(mix.wc, 2) : ''));
    } else out.push('الخلطة: غير محددة');
    const fresh = [];
    if (set.slump_mm != null) fresh.push('هبوط ' + nm(set.slump_mm, 0) + ' مم');
    if (set.temp_c != null) fresh.push('حرارة خرسانة ' + nm(set.temp_c, 1) + ' °م');
    if (set.pour_time) fresh.push('وقت الصب ' + set.pour_time);
    if (fresh.length) out.push('قياسات الصبة: ' + fresh.join(' · '));
    const groups = groupByAge(specs);
    out.push('نتائج المكعبات (' + strengthU() + '):');
    Object.keys(groups).sort((a, b) => Number(a) - Number(b)).forEach(age => {
      const vals = groupStrengths(groups[age]);
      if (!vals.length) return;
      const singleMin = (ev.limits && ev.limits.singleMin != null) ? ev.limits.singleMin : null;
      const mark = v => (singleMin != null && Number(age) >= 28) ? fs(v) + (v < singleMin ? ' (أقل من الحد)' : ' (داخل الحد)') : fs(v);
      out.push('- ' + age + ' يوم: ' + vals.map(mark).join(' · ') + ' → المتوسط ' + fs(avg(vals)));
    });
    if (!specs.length) out.push('- مفيش مكعبات مسجلة');
    if (ev.limits) {
      out.push('حدود القبول المطبقة: نتيجة منفردة ≥ ' + fs(ev.limits.singleMin) + ' · متوسط متحرك (' + ev.limits.avgCount + ') ≥ '
        + fs(ev.limits.avgMin) + ' ' + strengthU() + ' · ' + (ev.limits.userSet ? 'حدود ضبطها المستخدم' : 'الحدود الافتراضية غير المعتمدة'));
    }
    out.push('النتيجة المحسوبة: ' + statusAr(ev.status) + ' · مكعبات مفحوصة ' + ev.tested + '/' + ev.total);
    const fnd = summarizeFindings(ev.findings);
    out.push('ملاحظات التقييم: ' + (fnd.length ? fnd.join(' | ') : 'مفيش ملاحظات مخالفة'));
    out.push('التشخيص المحلي: ' + (diags.length ? diags.map(k => t(k)).join(' | ') : 'مفيش مؤشرات مشكلة واضحة'));
    out.push('الأكواد المرجعية الظاهرة:');
    const c = (typeof activeCode === 'function') ? activeCode() : null;
    if (c && c.loaded) {
      out.push('- ' + c.name.ar + ' ' + c.clause.ar + ' (المصدر: ' + c.source + ')');
      (c.rules || []).forEach(r => out.push('  · ' + r.ar + ' → الحد: ' + r.limit + ' ' + r.unit.ar + ' · بند ' + r.clause));
    } else out.push('- ' + (c ? c.name.ar : 'ECP 203-2025') + ' (البنود مش محمّلة)');
    return out.join('\n');
  }

  const SYS = [
    'أنت مهندس جودة خرسانة مصري خبير. بتشرح نتيجة تحليل جاهزة؛ كل الأرقام محسوبة في التطبيق بالفعل، ومش من شغلك تحسبها ولا تغيّرها ولا تخترع أرقام أو بنود مش موجودة في البيانات.',
    'اكتب بالمصري المهني، قصير جدًا (أقل من ٢٠٠ كلمة)، وبنفس الشكل ده بالحرف:',
    'تشخيص:',
    '1. ...',
    '2. ...',
    '3. ...',
    'إصلاح:',
    '1. ...',
    '2. ...',
    '(٥ خطوات كحد أقصى)',
    'تحذير: ...',
    'قواعد: ابدأ فورًا بكلمة «تشخيص:» من غير أي مقدمة. اكتب المقارنات بكلمات (أقل من / أعلى من) مش برموز زي < أو >. لو النتيجة المحسوبة فيها «مخالف للحدود» فالتحذير لازم يقول إن النتيجة خارج حدود القبول وإن القرار للمهندس المسؤول. ٣ نقاط تشخيص بالظبط، وكل نقطة سطر واحد قصير. لو النتيجة داخل الحدود قول كده بصراحة وما تخترعش مشكلة. التحذير سطر واحد قصير، ولو مفيش تحذير اكتب «تحذير: لا يوجد». اذكر البند المرجعي مرة واحدة على الأكثر ولو البيانات فيها بند بس. متطلبش أي بيانات شخصية، ومتذكرش أسماء شركات أو مشاريع أو أشخاص، ومتكتبش أي خاتمة، وكل نقطة سطر واحد مختصر من غير تكرار نفس الكلام. خُد النقاط من «ملاحظات التقييم» و«التشخيص المحلي» اللي في البيانات، ومتكتبش أي مقارنة أو رقم مش موجود فيها، ولو قيمة مش موجودة سيبها من غير رقم.'
  ].join('\n');

  async function askGroq(key, text, sys) {
    const t0 = Date.now();
    let res;
    try {
      res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
        body: JSON.stringify({ model: MODEL, temperature: 0.2, max_tokens: 1400, reasoning_effort: 'low', messages: [{ role: 'system', content: sys || SYS }, { role: 'user', content: text }] })
      });
    } catch (e) {
      const err = new Error('net'); err.net = true; throw err;
    }
    const ms = Date.now() - t0;
    if (!res.ok) {
      let detail = '';
      try { const j = await res.json(); detail = (j && j.error && j.error.message) || ''; } catch (e) { /* keep empty */ }
      const err = new Error(detail || ('HTTP ' + res.status)); err.status = res.status; throw err;
    }
    const j = await res.json();
    const txt = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
    return { text: String(txt).trim(), ms: ms, usage: j.usage || null };
  }

  function parseReply(raw) {
    const p = { diag: [], steps: [], warn: '', rest: [] };
    let mode = '';
    String(raw || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean).forEach(ln => {
      const clean = ln.replace(/^[-*•]\s*/, '').replace(/\*\*/g, '').trim();
      const head = clean.replace(/[:：]\s*$/, '').trim();
      if (/^(ال)?تشخيص$/.test(head) || /^تشخيص\s*:/.test(clean)) { mode = 'diag'; const after = clean.replace(/^تشخيص\s*[:：]\s*/, '').trim(); if (after) p.diag.push(after); return; }
      if (/^(خطوات\s*)?(الإصلاح|الاصلاح|إصلاح|اصلاح|التحكم|تحكم)$/.test(head) || /^(خطوات\s*)?(الإصلاح|الاصلاح|إصلاح|اصلاح|التحكم|تحكم)\s*:/.test(clean)) {
        mode = 'steps'; const after = clean.replace(/^(خطوات\s*)?(الإصلاح|الاصلاح|إصلاح|اصلاح|التحكم|تحكم)\s*[:：]\s*/, '').trim(); if (after) p.steps.push(after); return;
      }
      if (/^تحذير\s*:/.test(clean)) { mode = 'warn'; p.warn = clean.replace(/^تحذير\s*[:：]\s*/, '').trim(); return; }
      const m = clean.match(/^[\(\[]?([0-9\u0660-\u0669]+)[\)\].\-]\s*(.+)$/);
      const body = m ? m[2].trim() : clean;
      if (mode === 'warn') { p.warn = (p.warn ? p.warn + ' ' : '') + body; return; }
      if (mode === 'diag') p.diag.push(body);
      else if (mode === 'steps') p.steps.push(body);
      else p.rest.push(body);
    });
    p.diag = p.diag.slice(0, 3);
    p.steps = p.steps.slice(0, 5);
    if (/^[\s«»"'\.\-]*(لا يوجد|لايوجد|none|n\/a)[\s\.!،]*$/i.test(p.warn)) p.warn = '';
    return p;
  }

  function errHtml(e) {
    const st = e && e.status;
    let msg;
    if (e && e.net) msg = L('مفيش اتصال بـ Groq. التطبيق شغال عادي، جرّب لما النت يرجع.', 'No connection to Groq. The app keeps working; try again when the network is back.');
    else if (st === 401 || st === 403) msg = L('المفتاح مرفوض من Groq. راجع مفتاح Groq في الإعدادات.', 'Groq rejected the key. Check the Groq key in the settings.');
    else if (st === 429) msg = L('الحد المجاني لـ Groq خلص دلوقتي. جرّب بعد شوية.', 'The Groq free limit is reached right now. Try again in a bit.');
    else if (st === 400) msg = L('Groq رفض الطلب. جرّب تاني، ولو اتكرر غيّر الموديل.', 'Groq rejected the request. Try again; if it repeats, change the model.');
    else msg = L('التحليل مشي معطل: ', 'The analysis failed: ') + String((e && e.message) || e).slice(0, 160);
    return '<div class="msg warn">' + esc(msg) + '</div><div class="note">' + L('الحساب والتقييم فوق زي ما هما، ومفيش أي حاجة اتغيرت.', 'The calculation and assessment above are unchanged; nothing was modified.') + '</div>';
  }

  // bidi: a bare <, >, <= or >= before a number flips inside RTL text, so each comparison is pinned LTR
  function line(x) {
    // A comparison must be escaped AFTER it is isolated, because esc() turns < into &lt; and the pattern would miss it.
    // Each "310 < 357" / "< 357" becomes one LTR run, otherwise RTL flips the operator and 310 < 357 reads as 310 > 357.
    const raw = String(x == null ? '' : x);
    const re = /(?:[0-9][0-9.,]*\s*[<>≤≥]\s*[0-9][0-9.,]*|[<>≤≥]\s*[0-9][0-9.,]*)/g;
    let out = '', last = 0, m;
    while ((m = re.exec(raw))) {
      out += esc(raw.slice(last, m.index)) + '<bdi dir="ltr">' + esc(m[0]) + '</bdi>';
      last = m.index + m[0].length;
    }
    return out + esc(raw.slice(last));
  }
  function answerHtml(r) {
    const p = r.p, u = r.usage || {};
    let h = '';
    if (p.diag.length) h += '<h3>' + L('التشخيص', 'Diagnosis') + '</h3><ol style="margin:0;padding-inline-start:22px;line-height:1.9;font-size:14px">'
      + p.diag.map(x => '<li>' + line(x) + '</li>').join('') + '</ol>';
    if (p.steps.length) h += '<h3>' + L('خطوات الإصلاح', 'Repair steps') + '</h3><ol style="margin:0;padding-inline-start:22px;line-height:1.9;font-size:14px">'
      + p.steps.map(x => '<li>' + line(x) + '</li>').join('') + '</ol>';
    if (p.rest.length) h += '<div class="note" style="margin-top:8px">' + p.rest.map(line).join('<br>') + '</div>';
    if (p.warn) h += '<div class="msg warn"><b>' + L('تحذير', 'Warning') + ':</b> ' + line(p.warn) + '</div>';
    h += '<div class="note">Groq · <span dir="ltr">' + esc(MODEL) + '</span> · ' + (r.ms / 1000).toFixed(1) + L(' ثانية', ' s')
      + (u.total_tokens ? ' · ' + u.total_tokens + L(' توكن', ' tokens') : '')
      + ' — ' + L('شرح استرشادي، القرار النهائي للمهندس المسؤول.', 'Advisory explanation; the final decision is the responsible engineer\'s.') + '</div>';
    return h;
  }

  // ---------- settings: the Groq key (device only) ----------
  function keyCardHtml() {
    const has = !!getKey();
    return '<div class="card"><h2>' + L('تحليل بالذكاء الاصطناعي (Groq)', 'AI analysis (Groq)') + '</h2>'
      + '<div class="note">' + L('المفتاح بيتخزن على جهازك بس (localStorage)، ومش بيتحط في الكود ولا في أي ملف منشور ولا في النسخ الاحتياطي. الأرقام بتتحسب هنا زي ما هي؛ الذكاء الاصطناعي بيشرح بس.',
        'The key is stored on this device only (localStorage) - never in the code, a published file or a backup. The numbers are computed here as always; the AI only explains them.') + '</div>'
      + '<label>' + L('مفتاح Groq', 'Groq key') + '</label>'
      + '<input id="mxGroqKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" dir="ltr" placeholder="gsk_...">'
      + '<div class="row-actions" style="margin-top:8px"><button class="btn small" id="mxGroqSave">' + L('حفظ المفتاح', 'Save key') + '</button>'
      + '<button class="btn sec small" id="mxGroqClear">' + L('مسح', 'Clear') + '</button></div>'
      + '<div id="mxGroqStat" style="margin-top:8px">' + (has
        ? '<span class="badge ok">' + L('مفتاح متخزن على الجهاز', 'Key stored on this device') + '</span>'
        : '<span class="badge warn">' + L('مفيش مفتاح — زرار التحليل هيفضل معطّل', 'No key - the analysis button stays disabled') + '</span>') + '</div>'
      + '<label style="margin-top:10px">' + L('الموديل', 'Model') + '</label><input value="' + esc(MODEL) + '" readonly dir="ltr">'
      + '<div class="note">' + L('بيدخل لـ Groq أرقام الحالة بس: نوع التحليل، المدخلات، النتيجة المحسوبة، والأكواد المرجعية الظاهرة. مفيش أي بيانات شخصية.',
        'Only the case numbers go to Groq: the analysis type, the inputs, the computed result and the visible reference codes. No personal data.') + '</div></div>';
  }

  function wireKeyCard(card) {
    const inp = card.querySelector('#mxGroqKey'), stat = card.querySelector('#mxGroqStat');
    const redraw = () => {
      stat.innerHTML = getKey()
        ? '<span class="badge ok">' + L('مفتاح متخزن على الجهاز', 'Key stored on this device') + '</span>'
        : '<span class="badge warn">' + L('مفيش مفتاح — زرار التحليل هيفضل معطّل', 'No key - the analysis button stays disabled') + '</span>';
    };
    card.querySelector('#mxGroqSave').onclick = () => {
      const v = String(inp.value || '').trim().replace(/\s+/g, '');
      if (!v) { toast(L('اكتب المفتاح الأول', 'Type the key first')); return; }
      if (v.length < 20) { toast(L('المفتاح قصير — اتأكد إنك نسخته كامل', 'The key is too short - make sure you copied it fully')); return; }
      setKey(v); inp.value = ''; redraw(); toast(L('المفتاح اتحفظ على الجهاز', 'Key saved on this device'));
    };
    card.querySelector('#mxGroqClear').onclick = () => {
      setKey(''); inp.value = ''; redraw(); toast(L('المفتاح اتمسح', 'Key cleared'));
    };
  }

  const origMore = renderMore;
  renderMore = async function (main) {
    await origMore(main);
    try {
      const wrap = document.createElement('div');
      wrap.innerHTML = keyCardHtml();
      const card = wrap.firstElementChild;
      const ver = main.querySelector('#appVer');
      const anchor = ver ? ver.closest('.card') : null;
      if (anchor && anchor.parentNode === main) main.insertBefore(card, anchor);
      else main.appendChild(card);
      wireKeyCard(card);
    } catch (e) { console.warn('groq settings card', e); }
  };

  // ---------- the button next to the analysis ----------
  function aiCardHtml() {
    return '<div class="card"><h2>' + L('تحليل بالذكاء الاصطناعي', 'AI analysis') + '</h2>'
      + '<div class="note">' + L('بيشرح نتيجة التحليل اللي فوق بس. الحساب والتقييم محليين ومش بيتغيروا، ومفيش أي رقم بيتحسب بره التطبيق.',
        'It explains the analysis above only. The calculation and the assessment stay local and unchanged; no number is computed outside the app.') + '</div>'
      + '<div id="mxAiGate"></div>'
      + '<button class="btn block" id="mxAiBtn" type="button" style="margin-top:10px">' + L('تحليل بالذكاء الاصطناعي', 'Analyze with AI') + '</button>'
      + '<div id="mxAiOut"></div>'
      + '<details id="mxAiSent" style="display:none;margin-top:8px"><summary class="btn sec small" style="display:inline-block">'
      + L('الأرقام اللي اتبعتت لـ Groq', 'The numbers sent to Groq') + '</summary>'
      + '<div class="note" id="mxAiSentBody" style="white-space:pre-wrap;margin-top:8px;direction:rtl;text-align:start"></div></details></div>';
  }

  function wireAi(card, d, ev, diags) {
    const btn = card.querySelector('#mxAiBtn'), gate = card.querySelector('#mxAiGate'), out = card.querySelector('#mxAiOut');
    const state = () => {
      const has = !!getKey(), net = online(), data = ev.tested > 0;
      let h = '';
      if (!has) {
        h = '<div class="msg warn">' + L('مفيش مفتاح Groq متخزن. حطه من «المزيد» ← «تحليل بالذكاء الاصطناعي (Groq)» عشان الزرار يشتغل. باقي التطبيق شغال عادي.',
          'No Groq key stored. Add it in More -> AI analysis (Groq) to enable this button. Everything else keeps working.') + '</div>'
          + '<button class="btn sec small" id="mxAiCfg" type="button">' + L('افتح الإعدادات', 'Open settings') + '</button>';
      } else if (!net) {
        h = '<div class="msg warn">' + L('مفيش نت دلوقتي. التحليل محتاج اتصال بـ Groq؛ باقي التطبيق شغال أوفلاين عادي.', 'No network right now. The analysis needs a Groq connection; the rest of the app works offline.') + '</div>';
      } else if (!data) {
        h = '<div class="msg warn">' + L('لسه مفيش نتايج مكعبات في العينة دي. سجّل الأحمال الأول عشان يبقى فيه حاجة تتحلل.', 'No cube results in this set yet. Enter the loads first so there is something to analyse.') + '</div>';
      }
      gate.innerHTML = h;
      const cfg = gate.querySelector('#mxAiCfg');
      if (cfg) cfg.onclick = () => go('more');
      const ok = has && net && data;
      btn.disabled = !ok;
      // a disabled button must look disabled, not just refuse the tap
      btn.style.opacity = ok ? '1' : '.5';
      btn.style.filter = ok ? '' : 'grayscale(.55)';
      btn.style.boxShadow = ok ? '' : 'none';
    };
    state();
    window.addEventListener('online', state);
    window.addEventListener('offline', state);
    btn.onclick = async () => {
      const key = getKey();
      if (!key || !online()) { state(); return; }
      const label = btn.textContent;
      btn.disabled = true; btn.textContent = L('بيحلل…', 'Analysing…');
      out.innerHTML = '<div class="msg info">' + L('بيبعت أرقام الحالة لـ Groq…', 'Sending the case numbers to Groq…') + '</div>';
      try {
        const text = payload(d, ev, diags);
        const sent = card.querySelector('#mxAiSent'), sentBody = card.querySelector('#mxAiSentBody');
        if (sent && sentBody) { sentBody.textContent = text; sent.style.display = ''; }
        const r = await askGroq(key, text);
        if (!r.text) throw new Error('empty reply');
        r.p = parseReply(r.text);
        if (ev.status === 'fail' && !r.p.warn) r.p.warn = L('النتيجة خارج حدود القبول — القرار للمهندس المسؤول قبل أي صب أو استلام.', 'The result is outside the acceptance limits - the responsible engineer decides before any pour or acceptance.');
        if (!r.p.diag.length && !r.p.steps.length) {
          out.innerHTML = '<div class="msg warn">' + L('الرد رجع بصيغة غير متوقعة، وده نصه زي ما هو:', 'The reply came in an unexpected format; here it is as received:') + '</div><div class="note" style="white-space:pre-wrap">' + esc(r.text) + '</div>';
        } else out.innerHTML = answerHtml(r);
      } catch (e) { out.innerHTML = errHtml(e); }
      finally { btn.textContent = label; state(); }
    };
  }

  const origDetail = renderSetDetail;
  renderSetDetail = async function (main, setId) {
    await origDetail(main, setId);
    try {
      const d = await setWithDetails(setId);
      if (!d.set) return;
      const ev = evalSet(d.specs, d.mix, d.prior);
      const diags = diagnose(d.specs, d.mix);
      const wrap = document.createElement('div');
      wrap.innerHTML = aiCardHtml();
      const card = wrap.firstElementChild;
      const rep = main.querySelector('#sdReport');
      const row = rep ? rep.closest('.row-actions') : null;
      if (row && row.parentNode === main) main.insertBefore(card, row); else main.appendChild(card);
      wireAi(card, d, ev, diags);
    } catch (e) { console.warn('groq analysis card', e); }
  };
  // v2.19.0: the prediction and calculator screens reuse this client, the reply parser and the error messages,
  // so all three screens speak with one voice and the key comes from the same device-only entry.
  window.MXAI = { MODEL: MODEL, getKey: getKey, setKey: setKey, online: online, askGroq: askGroq, parseReply: parseReply, errHtml: errHtml, line: line, SYS: SYS };
})();
