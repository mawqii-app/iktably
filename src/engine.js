/* اكتبلي — محرك التنضيف الذكي للنص
   دوال خالصة بدون DOM. الاختبارات في test/engine.test.mjs */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- تطبيع للمقارنة فقط ---------- */
  function norm(w) {
    return String(w || '')
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '') // تشكيل وتطويل
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[.،,؛;:!؟?"'()\[\]«»\-–—]/g, '')
      .trim();
  }

  function normalizeSpace(t) {
    return String(t || '')
      .replace(/[\u200e\u200f\u202a-\u202e]/g, '')
      .replace(/[\t\r]+/g, ' ')
      .replace(/ {2,}/g, ' ')
      .replace(/ ?\n ?/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function tokenize(text) {
    // returns array of {w, sep} where sep is the whitespace after the word
    var out = [];
    var re = /(\S+)(\s*)/g;
    var m;
    while ((m = re.exec(text)) !== null) {
      out.push({ w: m[1], sep: m[2] });
      if (m.index === re.lastIndex) re.lastIndex++;
    }
    return out;
  }

  function join(tokens) {
    return tokens.map(function (t) { return t.w + t.sep; }).join('');
  }

  /* ---------- حشو ---------- */
  var HESITATION = {
    'اا': 1, 'ااا': 1, 'اااا': 1, 'اه': 1, 'اهه': 1, 'ااه': 1, 'امم': 1, 'اممم': 1,
    'ممم': 1, 'همم': 1, 'هممم': 1, 'اها': 0, 'ايه': 0
  };

  function isHesitation(word) {
    var n = norm(word);
    if (!n) return false;
    if (HESITATION[n] === 1) return true;
    // أي كلمة من حروف ممدودة بس (ا ه م) وطولها ٢ لـ ٦
    if (n.length >= 2 && n.length <= 6 && /^[ااهم]+$/.test(n)) return true;
    return false;
  }

  function removeFillers(text, alsoYani) {
    var tokens = tokenize(text);
    var count = 0;
    var out = [];
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (isHesitation(t.w)) {
        count++;
        // لو الكلمة اللي بعدها موجودة، سيب المسافة
        continue;
      }
      if (alsoYani) {
        var n = norm(t.w);
        if (n === 'يعني' || n === 'يعني') {
          var nxt = tokens[i + 1] ? norm(tokens[i + 1].w) : '';
          if (!/^(ايه|كده|كدا|اي|مين|ليه|ازاي|امتي|فين|كام|هو|هي)$/.test(nxt)) {
            count++;
            continue;
          }
        }
      }
      out.push(t);
    }
    return { text: join(out), count: count };
  }

  /* ---------- أوامر الصوت ---------- */
  var CMD1 = {
    'نقطه': '.', 'فاصله': '،', 'نقطتين': ':', 'نقطتان': ':',
    'باراجراف': '\n\n', 'بارجراف': '\n\n', 'شرطه': ' - ',
    'استفهام': '؟'
  };
  var CMD_PAIRS = [
    { a: ['سطر', 'جديد'], to: '\n' },
    { a: ['سطر', 'جديده'], to: '\n' },
    { a: ['فقره', 'جديده'], to: '\n\n' },
    { a: ['فقرة', 'جديدة'], to: '\n\n' },
    { a: ['نقطه', 'جديده'], to: '.\n' },
    { a: ['نقطة', 'جديدة'], to: '.\n' },
    { a: ['علامه', 'استفهام'], to: '؟' },
    { a: ['علامة', 'استفهام'], to: '؟' },
    { a: ['علامه', 'تعجب'], to: '!' },
    { a: ['علامة', 'تعجب'], to: '!' },
    { a: ['فاصله', 'منقوطه'], to: '؛' },
    { a: ['فاصلة', 'منقوطة'], to: '؛' },
    { a: ['قوس', 'مفتوح'], to: ' (' },
    { a: ['قوس', 'مقفول'], to: ') ' },
    { a: ['قوسين', 'مفتوحين'], to: ' ("' },
    { a: ['قوسين', 'مقفولين'], to: '" )' }
  ];

  var STOP_WORDS = ['وقف', 'وقفي', 'خلصنا', 'اقفل', 'قفل', 'اقفلي', 'قفلي'];

  function applyCommands(text) {
    var tokens = tokenize(text);
    var out = [];
    var count = 0;
    var stop = false;
    for (var i = 0; i < tokens.length; i++) {
      var n = norm(tokens[i].w);
      var n2 = tokens[i + 1] ? norm(tokens[i + 1].w) : '';
      var matched = false;
      for (var p = 0; p < CMD_PAIRS.length; p++) {
        if (n === norm(CMD_PAIRS[p].a[0]) && n2 === norm(CMD_PAIRS[p].a[1])) {
          out.push({ w: CMD_PAIRS[p].to, sep: ' ' });
          i++; count++; matched = true; break;
        }
      }
      if (matched) continue;
      if (Object.prototype.hasOwnProperty.call(CMD1, n)) {
        out.push({ w: CMD1[n], sep: ' ' });
        count++;
        continue;
      }
      if (STOP_WORDS.indexOf(n) !== -1) {
        var last = i === tokens.length - 1;
        var nextIsMic = n2 === 'الميك' || n2 === 'التسجيل' || n2 === 'الميكروفون';
        if (last || nextIsMic) {
          stop = true;
          if (nextIsMic) i++;
          continue;
        }
      }
      out.push(tokens[i]);
    }
    return { text: join(out), count: count, stop: stop };
  }

  /* ---------- القاموس ---------- */
  function applyDictionary(text, rules) {
    var active = (rules || []).filter(function (r) { return r && r.from && r.on !== false; });
    if (!active.length) return { text: text, count: 0 };
    var tokens = tokenize(text);
    var count = 0;
    active.forEach(function (r) {
      var fromWords = String(r.from).trim().split(/\s+/).map(norm);
      var to = r.to == null ? '' : String(r.to);
      for (var i = 0; i <= tokens.length - fromWords.length; i++) {
        var hit = true;
        for (var k = 0; k < fromWords.length; k++) {
          if (norm(tokens[i + k].w) !== fromWords[k]) { hit = false; break; }
        }
        if (!hit) continue;
        tokens[i] = { w: to, sep: tokens[i].sep };
        for (var k2 = 1; k2 < fromWords.length; k2++) tokens[i + k2] = { w: '', sep: tokens[i + k2].sep };
        count++;
      }
    });
    var filtered = tokens.filter(function (t) { return t.w !== ''; });
    return { text: normalizeSpace(join(filtered)), count: count };
  }

  /* ---------- تكرار ---------- */
  function collapseDuplicates(text) {
    var tokens = tokenize(text);
    var out = [];
    var count = 0;
    var prev = null;
    tokens.forEach(function (t) {
      var n = norm(t.w);
      if (n && prev === n && n.length > 1) { count++; return; }
      prev = n;
      out.push(t);
    });
    return { text: join(out), count: count };
  }

  /* ---------- وحدات وأرقام ---------- */
  var UNITS = [
    [['متر', 'مكعب'], 'م³'], [['متر', 'مكعبه'], 'م³'],
    [['متر', 'مربع'], 'م²'], [['متر', 'مربعه'], 'م²'],
    [['متر', 'طولي'], 'م.ط'],
    [['كيلو', 'جرام'], 'كجم'], [['كيلو', 'متر'], 'كم'],
    [['في', 'الميه'], '%'], [['في', 'المية'], '%']
  ];

  function normalizeUnits(text) {
    var tokens = tokenize(text);
    var count = 0;
    var out = [];
    for (var i = 0; i < tokens.length; i++) {
      var hit = null;
      for (var u = 0; u < UNITS.length; u++) {
        if (i + 1 < tokens.length &&
            norm(tokens[i].w) === norm(UNITS[u][0][0]) &&
            norm(tokens[i + 1].w) === norm(UNITS[u][0][1])) { hit = UNITS[u][1]; break; }
      }
      if (hit) { out.push({ w: hit, sep: tokens[i + 1].sep }); i++; count++; }
      else out.push(tokens[i]);
    }
    return { text: join(out), count: count };
  }

  /* ---------- قوايم ---------- */
  var ORDINALS = ['اولا', 'ثانيا', 'ثالثا', 'رابعا', 'خامسا', 'سادسا', 'سابعا', 'ثامنا', 'تاسعا', 'عاشرا'];

  function formatLists(text) {
    var tokens = tokenize(text);
    var out = [];
    var count = 0;
    tokens.forEach(function (t) {
      var n = norm(t.w);
      if (ORDINALS.indexOf(n) !== -1) {
        if (out.length) { out[out.length - 1].sep = '\n'; }
        out.push({ w: '• ' + t.w, sep: ' ' });
        count++;
        return;
      }
      out.push(t);
    });
    return { text: join(out), count: count };
  }

  /* ---------- ترقيم ---------- */
  var QUESTION_WORDS = ['هل', 'ايه', 'ليه', 'ازاي', 'امتي', 'فين', 'مين', 'كام', 'ينفع', 'هو'];

  function fixPunctuation(text, opts) {
    var count = 0;
    var out = String(text || '');
    // لاتيني -> عربي
    out = out.replace(/,/g, '،').replace(/;/g, '؛').replace(/\?/g, '؟');
    // مسافات
    var before = out;
    out = out.replace(/\s+([.،؛:!؟])/g, '$1');
    out = out.replace(/([.،؛:!؟])(?=[^\s\n.،؛:!؟])/g, '$1 ');
    out = out.replace(/([.،؛:!؟])\s*\1+/g, '$1');
    if (out !== before) count++;

    // أسئلة: آخر جملة تبدأ بكلمة سؤال
    if (opts && opts.questions) {
      var segments = out.split(/(?<=[.؟!\n])/);
      segments = segments.map(function (seg) {
        var words = seg.trim().split(/\s+/).filter(Boolean);
        if (!words.length) return seg;
        var head = [norm(words[0]), norm(words[1] || '')];
        var endsQ = /[؟!]\s*$/.test(seg);
        var isQ = head.some(function (w) { return QUESTION_WORDS.indexOf(w) !== -1; });
        if (!endsQ && isQ && /[.،]\s*$|^[^.؟!\n]*$/.test(seg)) {
          count++;
          return seg.replace(/[\s.،]+$/, '') + '؟';
        }
        return seg;
      });
      out = segments.join('');
    }

    // نقطة في الآخر
    var t = out.trim();
    if (t && !/[.؟!…:\n]$/.test(t)) { t += '.'; count++; }
    return { text: normalizeSpace(t), count: count };
  }

  /* ---------- الأساس ---------- */
  function clean(input, opts) {
    opts = opts || {};
    var text = normalizeSpace(input);
    var stats = { fillers: 0, dict: 0, dup: 0, punct: 0, commands: 0, units: 0, lists: 0 };
    var stop = false;

    if (opts.commands !== false) {
      var c = applyCommands(text);
      text = c.text; stats.commands = c.count; stop = c.stop;
    }
    if (opts.dictRules && opts.dictRules.length) {
      var d = applyDictionary(text, opts.dictRules);
      text = d.text; stats.dict = d.count;
    }
    if (opts.units !== false) {
      var u = normalizeUnits(text);
      text = u.text; stats.units = u.count;
    }
    if (opts.fillers !== false) {
      var f = removeFillers(text, opts.yani === true);
      text = f.text; stats.fillers = f.count;
    }
    var dup = collapseDuplicates(text);
    text = dup.text; stats.dup = dup.count;
    if (opts.lists === true) {
      var l = formatLists(text);
      text = l.text; stats.lists = l.count;
    }
    var p = fixPunctuation(text, { questions: opts.questions !== false });
    text = p.text; stats.punct = p.count;

    return { text: text, stats: stats, stop: stop };
  }

  function stats(text) {
    var t = String(text || '').trim();
    if (!t) return { words: 0, chars: 0 };
    return { words: t.split(/\s+/).filter(Boolean).length, chars: t.length };
  }

  return {
    clean: clean,
    stats: stats,
    norm: norm,
    tokenize: tokenize,
    applyCommands: applyCommands,
    applyDictionary: applyDictionary,
    removeFillers: removeFillers,
    collapseDuplicates: collapseDuplicates,
    fixPunctuation: fixPunctuation,
    normalizeSpace: normalizeSpace,
    formatLists: formatLists,
    normalizeUnits: normalizeUnits,
    isHesitation: isHesitation,
    PRESET_DICT: [
      { from: 'انستنكت', to: 'إنستنكت', on: true },
      { from: 'انستنت', to: 'إنستنكت', on: true },
      { from: 'مكتب فنى', to: 'مكتب فني', on: true },
      { from: 'الخرسانه', to: 'الخرسانة', on: true },
      { from: 'المستخلصات', to: 'المستخلصات', on: false },
      { from: 'مستلزمات', to: 'مستخلصات', on: false }
    ]
  };
});
