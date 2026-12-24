/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra v2.19.0: the same optional AI explanation (Groq) on the prediction screen and on the calculator screen.
   Same contract as the cube-set analysis in v32.js: every number stays local and comes from the app's own
   functions exactly as shown on screen; the AI receives those numbers as text and explains them, it cannot add,
   change or recompute a value. The key is the same device-only entry (mixora-go-groq-key) - never in the code,
   the repo or a published file. No key, no network or no result on screen: the button is disabled with the reason
   on screen and everything else works as before. */
(function () {
  'use strict';
  const AI = window.MXAI;
  if (!AI) return;                       // v32.js did not load: nothing to wrap, nothing breaks
  const L = (a, e) => (S.lang === 'en' ? e : a);
  const nm = (v, d) => (v == null || v === '' || !isFinite(Number(v))) ? '-' : fmtNum(Number(v), d == null ? 1 : d);
  const num = v => (v != null && v !== '' && isFinite(Number(v))) ? Number(v) : null;
  const fs = v => (typeof fmtStrength === 'function') ? fmtStrength(v) : nm(v, 1);
  function codesLines() {
    const out = [];
    const c = (typeof activeCode === 'function') ? activeCode() : null;
    if (c && c.loaded) {
      out.push('- ' + c.name.ar + ' ' + c.clause.ar + ' (المصدر: ' + c.source + ')');
      (c.rules || []).forEach(r => out.push('  · ' + r.ar + ' → الحد: ' + r.limit + ' ' + r.unit.ar + ' · بند ' + r.clause));
    } else out.push('- ' + (c ? c.name.ar : 'ECP 203-2025') + ' (البنود مش محمّلة)');
    return out;
  }
  // the same two-line shape v32 renders, so the three screens read the same
  function answerHtml(r, stepsTitle) {
    const p = r.p, u = r.usage || {};
    let h = '';
    if (p.diag.length) h += '<h3>' + L('التشخيص', 'Diagnosis') + '</h3><ol style="margin:0;padding-inline-start:22px;line-height:1.9;font-size:14px">'
      + p.diag.map(x => '<li>' + AI.line(x) + '</li>').join('') + '</ol>';
    if (p.steps.length) h += '<h3>' + stepsTitle + '</h3><ol style="margin:0;padding-inline-start:22px;line-height:1.9;font-size:14px">'
      + p.steps.map(x => '<li>' + AI.line(x) + '</li>').join('') + '</ol>';
    if (p.rest.length) h += '<div class="note" style="margin-top:8px">' + p.rest.map(AI.line).join('<br>') + '</div>';
    if (p.warn) h += '<div class="msg warn"><b>' + L('تحذير', 'Warning') + ':</b> ' + AI.line(p.warn) + '</div>';
    h += '<div class="note">Groq · <span dir="ltr">' + esc(AI.MODEL) + '</span> · ' + (r.ms / 1000).toFixed(1) + L(' ثانية', ' s')
      + (u.total_tokens ? ' · ' + u.total_tokens + L(' توكن', ' tokens') : '')
      + ' — ' + L('شرح استرشادي، القرار النهائي للمهندس المسؤول.', 'Advisory explanation; the final decision is the responsible engineer\'s.') + '</div>';
    return h;
  }
  function cardHtml(prefix, title, note, stepsTitle) {
    return '<div class="card"><h2>' + title + '</h2>'
      + '<div class="note">' + note + '</div>'
      + '<div id="' + prefix + 'Gate"></div>'
      + '<button class="btn block" id="' + prefix + 'Btn" type="button" style="margin-top:10px">' + L('تحليل بالذكاء الاصطناعي', 'Analyze with AI') + '</button>'
      + '<div id="' + prefix + 'Out"></div>'
      + '<details id="' + prefix + 'Sent" style="display:none;margin-top:8px"><summary class="btn sec small" style="display:inline-block">'
      + L('الأرقام اللي اتبعتت لـ Groq', 'The numbers sent to Groq') + '</summary>'
      + '<div class="note" id="' + prefix + 'SentBody" style="white-space:pre-wrap;margin-top:8px;direction:rtl;text-align:start"></div></details></div>';
  }
  // one wiring for both screens: same gate, same disabled look, same "what was sent" block
  function wire(card, prefix, opts) {
    const btn = card.querySelector('#' + prefix + 'Btn'), gate = card.querySelector('#' + prefix + 'Gate'), out = card.querySelector('#' + prefix + 'Out');
    const state = () => {
      const has = !!AI.getKey(), net = AI.online(), data = !!opts.ready();
      let h = '';
      if (!has) {
        h = '<div class="msg warn">' + L('مفيش مفتاح Groq متخزن. حطه من «المزيد» ← «تحليل بالذكاء الاصطناعي (Groq)» عشان الزرار يشتغل. باقي التطبيق شغال عادي.',
          'No Groq key stored. Add it in More -> AI analysis (Groq) to enable this button. Everything else keeps working.') + '</div>'
          + '<button class="btn sec small" id="' + prefix + 'Cfg" type="button">' + L('افتح الإعدادات', 'Open settings') + '</button>';
      } else if (!net) {
        h = '<div class="msg warn">' + L('مفيش نت دلوقتي. التحليل محتاج اتصال بـ Groq؛ باقي التطبيق شغال أوفلاين عادي.', 'No network right now. The analysis needs a Groq connection; the rest of the app works offline.') + '</div>';
      } else if (!data) {
        h = '<div class="msg warn">' + opts.needMsg + '</div>';
      }
      gate.innerHTML = h;
      const cfg = gate.querySelector('#' + prefix + 'Cfg');
      if (cfg) cfg.onclick = () => go('more');
      const ok = has && net && data;
      btn.disabled = !ok;
      btn.style.opacity = ok ? '1' : '.5';
      btn.style.filter = ok ? '' : 'grayscale(.55)';
      btn.style.boxShadow = ok ? '' : 'none';
    };
    btn.onclick = async () => {
      const key = AI.getKey();
      if (!key || !AI.online()) { state(); return; }
      let text = '';
      try { text = await opts.payload(); } catch (e) { text = ''; }
      if (!text) { state(); return; }
      const label = btn.textContent;
      btn.disabled = true; btn.textContent = L('بيحلل…', 'Analysing…');
      out.innerHTML = '<div class="msg info">' + L('بيبعت أرقام الحالة لـ Groq…', 'Sending the case numbers to Groq…') + '</div>';
      try {
        const sent = card.querySelector('#' + prefix + 'Sent'), sentBody = card.querySelector('#' + prefix + 'SentBody');
        if (sent && sentBody) { sentBody.textContent = text; sent.style.display = ''; }
        const r = await AI.askGroq(key, text, opts.sys);
        if (!r.text) throw new Error('empty reply');
        r.p = AI.parseReply(r.text);
        const fw = (typeof opts.forceWarn === 'function') ? opts.forceWarn() : opts.forceWarn;
        if (fw && !r.p.warn) r.p.warn = fw;
        if (!r.p.diag.length && !r.p.steps.length) {
          out.innerHTML = '<div class="msg warn">' + L('الرد رجع بصيغة غير متوقعة، وده نصه زي ما هو:', 'The reply came in an unexpected format; here it is as received:') + '</div><div class="note" style="white-space:pre-wrap">' + esc(r.text) + '</div>';
        } else out.innerHTML = answerHtml(r, opts.stepsTitle);
      } catch (e) { out.innerHTML = AI.errHtml(e); }
      finally { btn.textContent = label; state(); }
    };
    state();
    window.addEventListener('online', state);
    window.addEventListener('offline', state);
    return state;
  }

  // ==================== prediction screen ====================
  const SYS_PREDICT = [
    'أنت مهندس جودة خرسانة مصري خبير. بتشرح نتيجة توقع مقاومة جاهزة؛ كل الأرقام محسوبة في التطبيق بالفعل، ومش من شغلك تحسبها ولا تغيّرها ولا تخترع أرقام أو بنود مش موجودة في البيانات.',
    'اكتب بالمصري المهني، قصير جدًا (أقل من ٢٠٠ كلمة)، وبنفس الشكل ده بالحرف:',
    'تشخيص:',
    '1. ...',
    '2. ...',
    '3. ...',
    'التحكم:',
    '1. ...',
    '2. ...',
    '(٥ خطوات كحد أقصى)',
    'تحذير: ...',
    'قواعد: ابدأ فورًا بكلمة «تشخيص:» من غير أي مقدمة. اكتب المقارنات بكلمات (أقل من / أعلى من) مش برموز زي < أو >. النقاط التلاتة تشرح من المدخلات ليه التوقع طلع بالشكل ده وإيه أقوى عامل مؤثر، وأي اتجاه تذكره لازم يكون صح هندسيًا (زيادة نسبة الماء/أسمنت بتقلل المقاومة، وزيادة الأسمنت بتزيدها). خطوات «التحكم» عملية ومن غير أي رقم جديد خالص: ممنوع تقترح كمية أسمنت أو جرعة أو حرارة برقم مش موجود في البيانات — قول الاتجاه بس (زوّد / قلّل) وسيب الرقم للمهندس. ممنوع أي رقم مش موجود في البيانات في أي سطر. لو التوقع «خارج مدى المعايرة» اكتب في التحذير إن النتيجة خارج المدى اللي اتعايرت عليه البيانات وإن الثقة في الرقم أقل وإن القرار للمهندس المسؤول، ولو جوه المدى اكتب «تحذير: لا يوجد» وما تخترعش مشكلة. التحذير سطر واحد قصير. متذكرش أسماء شركات أو مشاريع أو أشخاص، ومتكتبش أي خاتمة، وكل نقطة سطر واحد مختصر من غير تكرار.'
  ].join('\n');

  let PRED = null;                       // the exact inputs+result of the last press of «توقع»
  function readPredict() {
    const g = id => { const el = document.getElementById(id); if (!el) return NaN; const s = String(el.value).trim().replace(',', '.'); return s === '' ? NaN : Number(s); };
    return { cem: g('pdCem'), wat: g('pdWat'), sand: g('pdSand'), adm: g('pdAdm'), s1: g('pdS1'), s2: g('pdS2'), t: g('pdTemp'), d: g('pdDens') };
  }
  function predictPayload() {
    if (!PRED) return '';
    const v = PRED.v, out = [];
    out.push('نوع التحليل: توقع مقاومة خرسانة (تقدير استرشادي مبني على نتايج مكعبات المستخدم)');
    out.push('الخلطة: ' + (PRED.mix || 'إدخال يدوي'));
    out.push('المدخلات لكل م³: أسمنت ' + nm(v.cem, 0) + ' كجم · ماء خلط حر ' + nm(v.wat, 0) + ' لتر · رمل ' + nm(v.sand, 0)
      + ' كجم · مضاف ' + nm(v.adm, 1) + ' لتر · سن 1 ' + nm(v.s1, 0) + ' كجم · سن 2 ' + nm(v.s2, 0) + ' كجم · ركام خشن إجمالي '
      + nm((isFinite(v.s1) ? v.s1 : 0) + (isFinite(v.s2) ? v.s2 : 0), 0) + ' كجم'
      + (v.cem > 0 && isFinite(v.wat) ? ' · نسبة ماء/أسمنت ' + nm(v.wat / v.cem, 2) : ''));
    out.push('افتراضات الحساب: حرارة معالجة ' + nm(v.t, 0) + ' °م · كثافة المضاف ' + nm(v.d, 2) + ' جم/مل');
    if (PRED.basis) out.push('أساس التقدير: ' + PRED.basis);
    out.push('النتيجة المتوقعة:');
    if (!PRED.res.length) out.push('- مفيش نتيجة على الشاشة');
    PRED.res.forEach(r => out.push('- ' + r.age + ': ' + r.kg + ' كجم/سم² (' + r.mpa + ' ميجا باسكال)' + (r.band ? ' · ' + r.band : '')));
    out.push('حالة المدى: ' + (PRED.outOf.length ? 'خارج مدى المعايرة — ' + PRED.outOf.join(' | ') : 'داخل مدى المعايرة'));
    if (PRED.warn) out.push('تحذيرات الشاشة: ' + PRED.warn);
    if (typeof S !== 'undefined' && S.clauseRef) out.push('مرجع القبول المضبوط في التطبيق: ' + clauseLabel(S.clauseRef));
    out.push('الأكواد المرجعية الظاهرة:');
    codesLines().forEach(x => out.push(x));
    return out.join('\n');
  }
  function capturePredict(main) {
    const outEl = main.querySelector('#pdOut');
    if (!outEl) { PRED = null; return; }
    const res = [];
    outEl.querySelectorAll('.card').forEach(c => {
      const h = c.querySelector('h3'); if (!h) return;
      const bigs = Array.from(c.querySelectorAll('.kpi .big')).map(x => x.textContent.trim());
      const info = c.querySelector('.msg.info');
      res.push({ age: h.textContent.replace(/\s+/g, ' ').trim(), kg: bigs[0] || '', mpa: bigs[1] || '', band: info ? String(info.innerText || info.textContent).replace(/\s*\n\s*/g, ' · ').replace(/\s+/g, ' ').trim() : '' });
    });
    if (!res.length) { PRED = null; return; }
    const outOf = [];
    const badge = main.querySelector('#pdGate .msg.warn');
    if (badge && /خارج مدى المعايرة/.test(badge.textContent)) {
      badge.querySelectorAll('li').forEach(li => outOf.push(li.textContent.replace(/\s+/g, ' ').trim()));
      if (!outOf.length) outOf.push('التقدير خارج المدى اللي اتعايرت عليه البيانات');
    }
    const warns = Array.from(outEl.querySelectorAll('.msg.warn')).map(x => x.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const calCard = main.querySelector('#pdCalCard .note');
    const basis = calCard ? String(calCard.innerText || calCard.textContent).replace(/\s*\n\s*/g, ' · ').replace(/\s+/g, ' ').trim().slice(0, 400) : '';
    const sel = main.querySelector('#pdMix');
    const mixName = sel && sel.value ? String(sel.options[sel.selectedIndex].textContent).trim() : '';
    PRED = { v: readPredict(), res: res, outOf: outOf, warn: warns.join(' | '), basis: basis, mix: mixName };
  }
  const origPredict = EXTRA_VIEWS.predict;
  EXTRA_VIEWS.predict = async function (main) {
    await origPredict(main);
    try {
      const outEl = main.querySelector('#pdOut'), goBtn = main.querySelector('#pdGo');
      if (!outEl || !goBtn) return;                          // the error card replaced the screen: nothing to attach to
      const wrap = document.createElement('div');
      wrap.innerHTML = cardHtml('mxAiP', L('تحليل بالذكاء الاصطناعي', 'AI analysis'),
        L('بيشرح نتيجة التوقع اللي فوق بس. التقدير محسوب محليًا على بياناتك ومش بيتغير، ومفيش أي رقم بيتحسب بره التطبيق.',
          'It explains the prediction above only. The estimate is computed locally on your data and stays unchanged; no number is computed outside the app.'));
      const card = wrap.firstElementChild;
      outEl.parentNode.insertBefore(card, outEl.nextSibling);
      const state = wire(card, 'mxAiP', {
        sys: SYS_PREDICT,
        stepsTitle: L('خطوات التحكم في النتيجة', 'Steps to control the result'),
        needMsg: L('لسه مفيش نتيجة توقع على الشاشة. اضغط «توقع» الأول عشان يبقى فيه حاجة تتحلل.', 'No prediction on screen yet. Press Predict first so there is something to analyse.'),
        forceWarn: () => (PRED && PRED.outOf.length) ? L('النتيجة خارج مدى المعايرة — الثقة في الرقم أقل، والقرار للمهندس المسؤول قبل أي صب أو استلام.', 'The result is outside the calibrated range - confidence is lower and the responsible engineer decides before any pour or acceptance.') : '',
        ready: () => !!PRED,
        payload: predictPayload
      });
      const origClick = goBtn.onclick;
      goBtn.onclick = async function (ev) {
        PRED = null; state();
        if (origClick) { const r = origClick.call(this, ev); if (r && typeof r.then === 'function') await r; }
        capturePredict(main); state();
      };
      ['pdCem', 'pdWat', 'pdSand', 'pdAdm', 'pdS1', 'pdS2', 'pdTemp', 'pdDens', 'pdMix'].forEach(id => {
        const el = main.querySelector('#' + id);
        if (el) el.addEventListener('input', () => { if (PRED) { PRED = null; state(); } });
      });
      state();
    } catch (e) { console.warn('ai predict card', e); }
  };

  // ==================== calculator screen ====================
  const SYS_CALC = [
    'أنت مهندس جودة خرسانة مصري خبير. بتعلّق على حساب كمية خلطة جاهز؛ كل الأرقام محسوبة في التطبيق بالفعل، ومش من شغلك تحسبها ولا تغيّرها ولا تخترع أرقام أو بنود مش موجودة في البيانات.',
    'اكتب بالمصري المهني، قصير جدًا (أقل من ٢٠٠ كلمة)، وبنفس الشكل ده بالحرف:',
    'تشخيص:',
    '1. ...',
    '2. ...',
    '3. ...',
    'التحكم:',
    '1. ...',
    '2. ...',
    '(٥ خطوات كحد أقصى)',
    'تحذير: ...',
    'قواعد: ابدأ فورًا بكلمة «تشخيص:» من غير أي مقدمة. اكتب المقارنات بكلمات (أقل من / أعلى من) مش برموز زي < أو >. النقاط التلاتة تعليق هندسي مختصر على الخلطة والحساب (نسبة ماء/أسمنت، تصحيح الرطوبة، الحجم والدفعات، عدد المكعبات)، وأي اتجاه تذكره لازم يكون صح هندسيًا. خطوات «التحكم» عملية للتنفيذ أو للتحقق قبل الصب، ومن غير أي رقم جديد خالص: ممنوع أي رقم مش موجود في البيانات. التحذير سطر واحد قصير يغطي التحذيرات اللي في البيانات (ماء خارجي، مضاف تاني، سعة الخلاطة، مراجعة الحجم، حدود القبول)؛ ولو مفيش تحذير اكتب «تحذير: لا يوجد». متذكرش أسماء شركات أو مشاريع أو أشخاص، ومتكتبش أي خاتمة، وكل نقطة سطر واحد مختصر من غير تكرار.'
  ].join('\n');

  function calcState(main) {
    const sel = main.querySelector('#clMix');
    if (!sel || !sel.value) return null;
    const vr = parseNumStrict(main.querySelector('#clVol').value);
    if (!vr.ok || !(vr.value > 0)) return null;
    const cr = parseNumStrict(main.querySelector('#clCap').value);
    const g = id => { const el = main.querySelector('#' + id); if (!el) return null; const r = parseNumStrict(el.value); return r.ok ? r.value : null; };
    return { mixId: sel.value, vol: vr.value, cap: (cr.ok && cr.value > 0) ? cr.value : null,
      mo: { sand: g('moS'), gravel1: g('moG1'), gravel2: g('moG2'), absSand: g('moAS'), absGravel1: g('moAG1'), absGravel2: g('moAG2') },
      plant: (main.querySelector('#clPlant') && main.querySelector('#clPlant').value) || '' };
  }
  async function calcPayload(main) {
    const st = calcState(main);
    if (!st) return '';
    const mixes = await dbAll('mixes');
    const m = mixes.find(x => x.id === st.mixId);
    if (!m) return '';
    const mc = moistureCorrection(m, st.mo);
    const bt = calcBatch(m, st.vol, S.m3PerSet, S.cubesPerSet, st.cap);
    const vc = mixVolumeCheck(m, S.matSG);
    const out = [];
    out.push('نوع التحليل: حساب كمية خلطة خرسانة — تعليق هندسي على الحساب الجاهز');
    out.push('الخلطة: ' + m.name + (gradeMpa(m) ? ' · المقاومة المطلوبة ' + fs(gradeMpa(m)) + ' ' + strengthUnitLabel() : ''));
    out.push('حجم الصبة: ' + nm(st.vol, 2) + ' م³' + (st.cap ? ' · سعة الخلاطة ' + nm(st.cap, 2) + ' م³ · عدد الدفعات ' + (bt.batches == null ? '-' : bt.batches) : ' · سعة الخلاطة مش محددة'));
    out.push('مكونات التصميم لكل م³: ' + bt.rows.filter(r => r[1] != null && isFinite(r[1])).map(r => t(r[0]) + ' ' + nm(r[1], 0) + ' ' + r[2]).join(' · ')
      + (m.wc ? ' · نسبة ماء/أسمنت ' + nm(m.wc, 2) : ''));
    const moLine = [['sand', 'moS', 'moAS'], ['gravel1', 'moG1', 'moAG1'], ['gravel2', 'moG2', 'moAG2']]
      .filter(x => st.mo[x[0]] != null || (x[0] === 'sand' ? st.mo.absSand : x[0] === 'gravel1' ? st.mo.absGravel1 : st.mo.absGravel2) != null)
      .map(x => t(x[0]) + ' رطوبة ' + nm(st.mo[x[0]], 1) + '% / امتصاص ' + nm(x[0] === 'sand' ? st.mo.absSand : x[0] === 'gravel1' ? st.mo.absGravel1 : st.mo.absGravel2, 1) + '%');
    out.push('قراءات الرطوبة: ' + (moLine.length ? moLine.join(' · ') : 'مفيش قراءات — الحساب على أساس SSD'));
    if (mc.parts.length) {
      out.push('الوزن التشغيلي لكل م³ بعد تصحيح الرطوبة: ' + mc.parts.map(p => t(p.key) + ' ' + nm(p.corrected, 0) + ' كجم').join(' · ')
        + (mc.water ? ' · ' + t('water') + ' ' + nm(mc.water.corrected, 0) + ' لتر' : ''));
      out.push('إجمالي الماء الحر على الركام: ' + nm(mc.totalCut, 1) + ' لتر/م³' + (mc.missing.length ? ' · ناقص امتصاص: ' + mc.missing.map(k => t(k)).join('، ') : ''));
    }
    out.push('الكمية للصبة (' + nm(st.vol, 2) + ' م³): ' + bt.rows.filter(r => r[1] != null && isFinite(r[1])).map(r => t(r[0]) + ' ' + nm(r[1] * st.vol, 0) + ' ' + r[2]).join(' · '));
    if (bt.batchRows) out.push('لكل دفعة (' + nm(bt.cap, 2) + ' م³): ' + bt.batchRows.filter(r => r[1] != null && isFinite(r[1])).map(r => t(r[0]) + ' ' + nm(r[1], 1) + ' ' + r[2]).join(' · '));
    out.push('مجموعات المكعبات المطلوبة: ' + bt.setsN + ' · عدد المكعبات: ' + bt.cubesN);
    if (vc) out.push('مراجعة الحجم لكل م³: مجموع الحجوم ' + nm(vc.shown, 0) + ' لتر · الفرق ' + nm(vc.diff, 1) + ' لتر · ' + (vc.ok ? 'مطابق للتسامح' : 'يحتاج مراجعة'));
    const warns = [];
    if (st.cap && st.cap > st.vol) warns.push('سعة الخلاطة أكبر من حجم الصبة');
    if (num(m.water_ext_l) > 0) warns.push('الخلطة فيها ماء خارجي ' + nm(m.water_ext_l, 1) + ' لتر مش داخل في الحساب');
    if (num(m.admixture2_l) > 0) warns.push('الخلطة فيها مضاف تاني ' + nm(m.admixture2_l, 1) + ' لتر');
    if (m.wc && num(m.wc) > 0.5) warns.push('نسبة ماء/أسمنت ' + nm(m.wc, 2) + ' أعلى من ٠٫٥');
    if (warns.length) out.push('تحذيرات الشاشة: ' + warns.join(' | '));
    if (typeof S !== 'undefined' && S.clauseRef) out.push('مرجع القبول المضبوط في التطبيق: ' + clauseLabel(S.clauseRef));
    out.push('الأكواد المرجعية الظاهرة:');
    codesLines().forEach(x => out.push(x));
    return out.join('\n');
  }
  const origCalc = renderCalc;
  renderCalc = async function (main) {
    await origCalc(main);
    try {
      const outEl = main.querySelector('#clOut');
      const card0 = outEl ? outEl.closest('.card') : null;
      if (!card0) return;
      const wrap = document.createElement('div');
      wrap.innerHTML = cardHtml('mxAiC', L('تحليل بالذكاء الاصطناعي', 'AI analysis'),
        L('بيعلّق على حساب الكمية اللي فوق بس. الحساب محلي ومش بيتغير، ومفيش أي رقم بيتحسب بره التطبيق.',
          'It comments on the quantity calculation above only. The calculation is local and unchanged; no number is computed outside the app.'));
      const card = wrap.firstElementChild;
      card0.appendChild(card);
      const state = wire(card, 'mxAiC', {
        sys: SYS_CALC,
        stepsTitle: L('خطوات عملية', 'Practical steps'),
        needMsg: L('اختار خلطة واكتب حجم الصبة الأول عشان يبقى فيه حساب يتحلل.', 'Pick a mix and enter the batch volume first so there is a calculation to analyse.'),
        forceWarn: () => '',
        ready: () => !!calcState(main),
        payload: () => calcPayload(main)
      });
      ['clMix', 'clVol', 'clCap', 'moS', 'moAS', 'moG1', 'moAG1', 'moG2', 'moAG2'].forEach(id => {
        const el = main.querySelector('#' + id);
        if (el) { el.addEventListener('input', state); el.addEventListener('change', state); }
      });
      state();
    } catch (e) { console.warn('ai calc card', e); }
  };
})();
