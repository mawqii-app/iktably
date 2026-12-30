import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const E = require('../src/engine.js');

let pass = 0, fail = 0;
function eq(name, got, want) {
  if (got === want) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('FAIL  ' + name + '\n      got : ' + JSON.stringify(got) + '\n      want: ' + JSON.stringify(want)); }
}
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('FAIL  ' + name + (extra ? '  -> ' + extra : '')); }
}

const base = { fillers: true, yani: true, commands: true, questions: true, units: true, dictRules: E.PRESET_DICT };

// 1. hesitation removal
eq('شيل الحشو الممدود',
  E.clean('انا ااا عايز اقول ااه ان الاجتماع اتأجل', base).text,
  'انا عايز اقول ان الاجتماع اتأجل.');

// 2. voice commands
eq('أوامر الترقيم',
  E.clean('الاجتماع اتأجل نقطة هنتقابل يوم الحد فاصلة تمام', base).text,
  'الاجتماع اتأجل. هنتقابل يوم الحد، تمام.');

eq('سطر جديد',
  E.clean('البند الأول سطر جديد البند التاني', base).text,
  'البند الأول\nالبند التاني.');

eq('علامة استفهام بالصوت',
  E.clean('ينفع نبعت المستخلص بكرة علامة استفهام', base).text,
  'ينفع نبعت المستخلص بكرة؟');

// 3. duplicates
eq('تكرار الكلمة',
  E.clean('انا انا عايز عايز الحصر', base).text,
  'انا عايز الحصر.');

// 4. dictionary
eq('القاموس',
  E.clean('كلمت انستنكت وقال لي مكتب فنى', base).text,
  'كلمت إنستنكت وقال لي مكتب فني.');

// 5. units
eq('الوحدات',
  E.clean('الكمية ٤٠ متر مكعب و ٢٠٠ متر مربع', base).text,
  'الكمية ٤٠ م³ و ٢٠٠ م².');

// 6. questions
eq('سؤال بعلامة استفهام',
  E.clean('هو الاجتماع اتأجل', base).text,
  'هو الاجتماع اتأجل؟');

// 7. lists
const listy = E.clean('اولا نراجع البنود ثانيا نطلع المستخلص', Object.assign({}, base, { lists: true }));
ok('تنسيق القوايم', /• أولاً|• اولا/.test(listy.text) && listy.stats.lists === 2, JSON.stringify(listy.text));

// 8. لا يمسح كلام حقيقي
eq('مش بيمسح «يعني إيه»',
  E.clean('يعني إيه المستخلص', Object.assign({}, base, { fillers: false })).text,
  'يعني إيه المستخلص؟');

// 9. spacing
eq('مسافات الترقيم',
  E.clean('تمام  .  خلاص  ,  ماشي', base).text,
  'تمام. خلاص، ماشي.');

// 10. stop command
ok('أمر الوقوف', E.clean('خلصنا وقّف التسجيل', base).stop === true);

// 11. empty
eq('نص فاضي', E.clean('', base).text, '');
eq('مسافات بس', E.clean('    ', base).text, '');

// 12. stats
const s = E.stats('انا عايز الحصر بكرة');
ok('عدّ الكلمات', s.words === 4 && s.chars === 19, JSON.stringify(s));

// 13. idempotent-ish: cleaning twice doesn't wreck it
const once = E.clean('بص يا باشمهندس ااا البند رقم خمسة محتاج مراجعة يعني', base).text;
const twice = E.clean(once, base).text;
eq('التنضيف مرتين مش بيبوّظ', twice, once);

// 14. حشو في أول الكلام وآخره
eq('حشو في الأول',
  E.clean('امممم البند خلص', base).text,
  'البند خلص.');

// 15. real-world Egyptian sample
const real = E.clean(
  'يعني انا عايز اقولك ان ااا المستخلص بتاع شهر نوفمبر يعني فيه فرق في الكميات فاصلة عايزك تراجع البند رقم تلاتة نقطة',
  base
);
console.log('\n  نموذج مصري:\n  ' + real.text + '\n  ' + JSON.stringify(real.stats));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
