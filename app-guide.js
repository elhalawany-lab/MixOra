/* MixOra CMD (c) 2026 Eng. Mahmoud Elhalawany (المهندس محمود الحلواني). All rights reserved. Proprietary software: copying, modification, redistribution, hosting or resale without written permission is prohibited. See LICENSE. */
/* MixOra Go - standalone mobile PWA. Part 4 of 11: field problem guide (advisory content). Split out of app.js in v2.14.0; same code, same order. */
'use strict';
const PROBLEMS = ['pbSlump', 'pbBleed', 'pbDelay', 'pbEarly', 'pbStrength', 'pbYield', 'pbSeg', 'pbCrack'];
const PB_TEXT = {
  ar: {
    pbSlump: {
      t: 'فقد هبوط أسرع من المعتاد',
      c: ['الركام ناشف أكتر من اللي محسوب، فبيسحب مياه الخلط', 'الخرسانة أو الجو سخن', 'وقت النقل أو الانتظار أطول من المعتاد', 'نسبة طين أو أتربة في الركام أعلى من المعتاد', 'توافق ضعيف بين الأسمنت والملدن، أو مصدر اتغير'],
      k: ['قارن رطوبة الركام المقاسة فعلاً بالمسجلة في المحطة', 'سجّل حرارة الخرسانة عند المحطة وعند الموقع', 'راجع زمن التحميل والنقل والانتظار', 'احسب فرق الهبوط بين المحطة والموقع لكل عربية في الصبّة'],
      q: ['الفرق ثابت على كل العربيات ولا في عربية واحدة؟', 'الهبوط عند المحطة كان مطابق للمطلوب؟', 'حصل تغيير في مصدر الركام أو الأسمنت أو الملدن الفترة الأخيرة؟']
    },
    pbBleed: {
      t: 'نزف مياه',
      c: ['مياه الخلط الفعلية أعلى من التصميم', 'الرمل ناقص الناعم (تدرج خشن زيادة)', 'هبوط أعلى من المطلوب', 'جرعة الملدن مش مناسبة للخلطة'],
      k: ['راجع تصحيح رطوبة الرمل في الحاسبة', 'اطلب آخر تحليل تدرج للرمل', 'قارن نسبة ماء/أسمنت الفعلية بالتصميم'],
      q: ['النزف بيظهر في أول دقايق ولا بعد الصب؟', 'النزف في كل الخلطات ولا في خلطة واحدة؟']
    },
    pbDelay: {
      t: 'تأخر الشك',
      c: ['حرارة الجو أو الخرسانة منخفضة', 'جرعة الملدن المؤخر للشك أعلى من المناسب', 'مياه فعلية أعلى من التصميم', 'إضافة معدنية أو رماد تغير مصدره'],
      k: ['سجّل حرارة الجو والخرسانة', 'راجع الجرعة الفعلية مقابل المعتاد لنفس الخلطة', 'قارن زمن الشك المعتاد لنفس الخلطة في نفس الظروف'],
      q: ['الشك متأخر قد إيه عن المعتاد؟', 'نفس الخلطة شكّت عادي في عربية تانية نفس اليوم؟']
    },
    pbEarly: {
      t: 'شك مبكر أو تصلد',
      c: ['حرارة خرسانة عالية', 'فقد هبوط سريع قبل الصب', 'توافق ضعيف بين الأسمنت والملدن', 'تغير في تركيب الأسمنت (نسبة الجبس أو الألومينات)'],
      k: ['سجّل حرارة الخرسانة عند الصب', 'راجع شهادة تحليل الأسمنت الأخيرة', 'اعمل اختبار توافق أسمنت/ملدن في المعمل'],
      q: ['ظهر في عربية واحدة ولا في الصبّة كلها؟', 'كان فيه انتظار طويل قبل الصب؟']
    },
    pbStrength: {
      t: 'مقاومة أقل من المطلوب',
      c: ['ماء/أسمنت فعلي أعلى من التصميم', 'أسمنت أقل في الوزن أو دفعة أسمنت متغيرة', 'أخذ العينات أو حفظها أو تغطيتها مش سليم', 'معالجة غير كافية في الأيام الأولى', 'ركام مش مطابق للمواصفة'],
      k: ['راجع سجل إضافات المياه لكل شاحنة', 'راجع العائد بالوزن في الحاسبة', 'راجع ظروف أخذ العينات وحفظها ونقلها وطريقة الكسر', 'راجع شهادة الأسمنت ونتائج تدرج الركام'],
      q: ['النقص في عينة واحدة ولا في كل مكعبات الصبّة؟', 'مكعبات ٧ يوم بتدي نفس النقص؟', 'العينة اتكسرت في نفس المعمل المعتاد؟']
    },
    pbYield: {
      t: 'عائد أقل من الحجم المطلوب',
      c: ['أوزان فعلية أعلى من المطلوب، أو موازين محتاجة معايرة', 'كثافة نوعية فعلية للمواد مختلفة عن المفترضة', 'هواء محبوس أقل أو أكتر من المتوقع'],
      k: ['قس وزن الوحدة وحطه في كارت العائد بالحاسبة', 'عاير الموازين في المحطة', 'راجع شهادات الكثافة النوعية للمواد'],
      q: ['النقص ثابت في كل عربيات الصبّة ولا متذبذب؟', 'نفس النقص اتكرر في صبّات تانية لنفس الخلطة؟']
    },
    pbSeg: {
      t: 'انفصال حبيبي أو تعشيش',
      c: ['هبوط عالي زيادة أو مياه زيادة', 'الرمل ناقص الناعم', 'رمي من ارتفاع عالي أو ضخ مش منتظم', 'دمك ناقص أو زيادة'],
      k: ['راجع الهبوط عند الصب', 'راجع تدرج الرمل ونسبة الناعم', 'راجع طريقة الصب والدمك في الموقع'],
      q: ['التعشيش في مناطق معينة ولا في العنصر كله؟', 'كان فيه تأخير بين الخلط والصب؟']
    },
    pbCrack: {
      t: 'تشقق سطحي مبكر',
      c: ['تبخر سريع (شمس أو ريح أو حرارة عالية)', 'معالجة متأخرة أو غير كافية', 'نزف مياه زيادة', 'مياه في الخلطة أعلى من التصميم'],
      k: ['سجّل حرارة الجو وسرعة الريح وقت الصب', 'راجع وقت بداية المعالجة', 'راجع نسبة ماء/أسمنت الفعلية'],
      q: ['الشقوق ظهرت في أول ساعات ولا بعد يوم؟', 'الشقوق في الأماكن المكشوفة للشمس والريح بس؟']
    }
  },
  en: {
    pbSlump: {
      t: 'Faster slump loss than usual',
      c: ['Aggregate drier than assumed, so it takes mixing water', 'Hot concrete or hot weather', 'Longer haul or waiting time than usual', 'Higher clay or dust content in the aggregate', 'Weak cement/admixture compatibility, or a changed source'],
      k: ['Compare the measured aggregate moisture with what the plant recorded', 'Record concrete temperature at the plant and on site', 'Check loading, haul and waiting times', 'Work out the plant-to-site slump drop for every truck in the pour'],
      q: ['Is the drop the same on every truck, or one truck only?', 'Was the plant slump on target?', 'Did the aggregate, cement or admixture source change recently?']
    },
    pbBleed: {
      t: 'Bleeding',
      c: ['Actual mixing water above design', 'Sand short of fines (grading too coarse)', 'Slump higher than required', 'Admixture dose not suited to this mix'],
      k: ['Check the sand moisture correction in the Calculator', 'Ask for the latest sand grading analysis', 'Compare actual water/cement with design'],
      q: ['Does bleeding show in the first minutes or after placing?', 'Is it in every mix or one mix only?']
    },
    pbDelay: {
      t: 'Delayed setting',
      c: ['Low ambient or concrete temperature', 'Retarding admixture dose higher than needed', 'Actual water above design', 'Mineral addition or fly ash from a changed source'],
      k: ['Record ambient and concrete temperature', 'Check the actual dose against the usual one for the same mix', 'Compare with the usual setting time for this mix in the same conditions'],
      q: ['How late is setting compared with usual?', 'Did the same mix set normally on another truck the same day?']
    },
    pbEarly: {
      t: 'Early stiffening or false set',
      c: ['High concrete temperature', 'Fast slump loss before placing', 'Weak cement/admixture compatibility', 'Change in cement composition (gypsum or aluminates)'],
      k: ['Record concrete temperature at placing', 'Check the latest cement mill certificate', 'Run a cement/admixture compatibility test in the lab'],
      q: ['One truck or the whole pour?', 'Was there a long wait before placing?']
    },
    pbStrength: {
      t: 'Strength below the required value',
      c: ['Actual water/cement above design', 'Cement under-weighed, or a variable cement batch', 'Sampling, storage or covering not done properly', 'Insufficient curing in the first days', 'Aggregate not compliant'],
      k: ['Check the water addition record for each truck', 'Check the yield by weight in the Calculator', 'Check sampling, storage, transport and the breaking method', 'Check the cement certificate and the aggregate grading results'],
      q: ['Is the shortfall in one sample or in every cube of the pour?', 'Do the 7-day cubes show the same shortfall?', 'Was this sample broken in the usual lab?']
    },
    pbYield: {
      t: 'Yield below the ordered volume',
      c: ['Actual weights above the required ones, or scales needing calibration', 'Actual specific gravity of the materials different from the assumed one', 'Entrapped air lower or higher than expected'],
      k: ['Measure the unit weight and enter it in the yield card', 'Calibrate the plant scales', 'Check the specific gravity certificates for the materials'],
      q: ['Is the shortfall steady across the pour or fluctuating?', 'Has the same shortfall repeated on other pours of this mix?']
    },
    pbSeg: {
      t: 'Segregation or honeycombing',
      c: ['Slump or water too high', 'Sand short of fines', 'Dropped from too high, or uneven pumping', 'Under- or over-vibration'],
      k: ['Check the slump at placing', 'Check the sand grading and fines content', 'Check the placing and compaction method on site'],
      q: ['Is the honeycombing in certain zones or across the whole element?', 'Was there a delay between mixing and placing?']
    },
    pbCrack: {
      t: 'Early surface cracking',
      c: ['Rapid evaporation (sun, wind or high temperature)', 'Late or insufficient curing', 'Excess bleeding', 'Water in the mix above design'],
      k: ['Record ambient temperature and wind speed at placing', 'Check when curing started', 'Check the actual water/cement ratio'],
      q: ['Did the cracks appear in the first hours or after a day?', 'Are the cracks only where the surface is exposed to sun and wind?']
    }
  }
};
function pbT(id) { const L = PB_TEXT[S.lang] || PB_TEXT.ar; return L[id] || PB_TEXT.ar[id]; }
function pbBody(id) {
  const p = pbT(id);
  const list = (title, arr) => '<h3>' + esc(title) + '</h3><ul class="diag">' + arr.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
  return list(t('pbCauses'), p.c) + list(t('pbChecks'), p.k) + list(t('pbQs'), p.q);
}

// Shift from the pour clock time: official is [08:00, 18:00), anything else is overtime. No time -> null.
