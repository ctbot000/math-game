/**
 * fraceq.js
 *
 * 분모가 같은 분수의 □ 구하기(덧셈식의 □) 계산 부분 — 문제 만들기, 채점, 풀이 글, 식 그림. DOM 은 건드리지 않는다.
 *
 * 학습지 (기적의 계산법 8권 80단계 1 Day B, 4학년 방정식):
 *   ①  4/9 + □ = 8/9          → □ = 8/9 − 4/9 = 4/9
 *   ②  3 4/5 + □ = 5 1/5      → 4 6/5 − 3 4/5 = 1 2/5 (사진 속 아이는 5 1/5 를 4 6/5 로 바꿔 풀었다)
 *   ③  □ + 6 4/6 = 8 5/6      → 2 1/6
 *   ④  □ + 4 5/10 = 7 7/10    → 3 2/10
 *   ⑤  3 8/9 + □ = 9 5/9      → 8 14/9 − 3 8/9 = 5 6/9 (아이는 9 5/9 = 8 + 5/9 + 9/9 로 바꿔 썼다)
 *   ⑥  □ + 8/11 = 3 2/11      → 2 13/11 − 8/11 = 2 5/11
 *   ⑦  □ + 2 5/8 = 3 2/8      → 5/8
 *   ⑧  □ + 6 4/5 = 10 1/5     → 3 2/5
 *   ⑨  6 2/7 + □ = 7          → 6 7/7 − 6 2/7 = 5/7
 *   ⑩  8 4/15 + □ = 9 2/15    → 13/15
 *   뺄셈 (다른 학습지 10번)  8 1/4 − 3/4 = □  → 7 5/4 − 3/4 = 7 2/4. 사진 속 1 에 빨간 동그라미 —
 *        분자 1 에서 3 을 못 빼는 자리 (거꾸로 빼면 8 2/4, 진단 flip).
 *   (사진 속 아이 답 ①~⑤는 모두 맞았다. 4학년은 약분을 배우기 전이라 답은 문제의 분모 그대로 쓴다.)
 *
 * 수는 {w: 자연수 부분, n: 분자} 와 공통 분모 q.d 로 다룬다.
 * 브라우저에서는 window.Frac, Node 에서는 module.exports 로 노출된다.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Frac = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // proper: 진분수끼리, mixed: 받아내림 없음, borrow: 받아내림, small: 답이 진분수, whole: 자연수에서 빼기,
  // sub: 받아내림 있는 대분수 뺄셈식 (b − a = □)
  var KINDS = ['proper', 'mixed', 'borrow', 'small', 'whole', 'sub'];

  // ------------------------------------------------------------------ 난수

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randInt(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }

  // ------------------------------------------------------------------ 수

  function hard(n) { return '013678'.indexOf(String(n).slice(-1)) >= 0; }
  function eul(n) { return n + (hard(n) ? '을' : '를'); }
  function ga(n) { return n + (hard(n) ? '이' : '가'); }
  function ieyo(n) { return n + (hard(n) ? '이에요' : '예요'); }
  /** 분수 뒤 「로」: 읽을 때 끝자리(분자)로 고른다 — 6/5으로, 5/5로 */
  function ro(n) { return n + ('036'.indexOf(String(n).slice(-1)) >= 0 ? '으로' : '로'); }

  /** 4 6/5으로 — 분수는 분자를 마지막에 읽는다 */
  function fracRo(x, d) {
    return fmt(x, d) + ('036'.indexOf(String(x.n).slice(-1)) >= 0 ? '으로' : '로');
  }

  function units(x, d) { return x.w * d + x.n; }
  function fromUnits(u, d) { return { w: Math.floor(u / d), n: u % d }; }

  /** 3 4/5, 4/9, 7 */
  function fmt(x, d) {
    if (!x.n) return String(x.w);
    return (x.w ? x.w + ' ' : '') + x.n + '/' + d;
  }

  /**
   * a: 알려진 더하는 수, b: 합, pos: 'left' (□ + a = b) | 'right' (a + □ = b) | 'sub' (b − a = □)
   */
  function make(kind, d, a, b, pos) {
    var q = { kind: kind, d: d, a: a, b: b, pos: pos };
    q.ans = fromUnits(units(b, d) - units(a, d), d);
    q.borrow = b.n < a.n;
    q.answer = { w: q.ans.w, n: q.ans.n, den: d };
    return q;
  }

  function generate(kind, rng) {
    rng = rng || Math.random;
    var pos = kind === 'sub' ? 'sub' : rng() < 0.5 ? 'left' : 'right';
    for (var tries = 0; tries < 5000; tries++) {
      var d = randInt(rng, 3, 15);
      var an = randInt(rng, 1, d - 1), bn = randInt(rng, 1, d - 1);
      var aw, bw;
      switch (kind) {
        case 'proper':
          if (bn <= an) continue;
          aw = 0; bw = 0;
          break;
        case 'mixed':
          if (bn <= an) continue;
          aw = randInt(rng, 1, 8); bw = aw + randInt(rng, 1, 5);
          break;
        case 'borrow':
          if (bn >= an) continue;
          aw = randInt(rng, 0, 8); bw = aw + randInt(rng, 2, 5);
          break;
        case 'small':
          if (bn >= an) continue;
          aw = randInt(rng, 1, 9); bw = aw + 1;
          break;
        case 'sub':
          if (bn >= an) continue;
          aw = rng() < 0.5 ? 0 : randInt(rng, 1, 4); bw = aw + randInt(rng, 1, 6);
          break;
        default:   // whole: 합이 자연수
          bn = 0;
          aw = randInt(rng, 1, 8); bw = aw + randInt(rng, 1, 3);
      }
      return make(kind, d, { w: aw, n: an }, { w: bw, n: bn }, pos);
    }
    throw new Error('generate: ' + kind);
  }

  function F(w, n) { return { w: w, n: n }; }

  // 단계마다 학습지 문제를 차례로 낸다
  var SHEETS = {
    proper: [make('proper', 9, F(0, 4), F(0, 8), 'right')],
    mixed: [make('mixed', 6, F(6, 4), F(8, 5), 'left'), make('mixed', 10, F(4, 5), F(7, 7), 'left')],
    borrow: [
      make('borrow', 5, F(3, 4), F(5, 1), 'right'), make('borrow', 9, F(3, 8), F(9, 5), 'right'),
      make('borrow', 11, F(0, 8), F(3, 2), 'left'), make('borrow', 5, F(6, 4), F(10, 1), 'left')
    ],
    small: [make('small', 8, F(2, 5), F(3, 2), 'left'), make('small', 15, F(8, 4), F(9, 2), 'right')],
    whole: [make('whole', 7, F(6, 2), F(7, 0), 'right')],
    sub: [make('sub', 4, F(0, 3), F(8, 1), 'sub')]
  };

  /** i 번째 학습지 문제, 없으면 null */
  function worksheet(kind, i) {
    var list = SHEETS[kind];
    return list[i || 0] || null;
  }

  // ------------------------------------------------------------------ 글

  function equation(q) {
    var a = fmt(q.a, q.d), b = fmt(q.b, q.d);
    if (q.pos === 'sub') return b + ' − ' + a + ' = □';
    return q.pos === 'left' ? '□ + ' + a + ' = ' + b : a + ' + □ = ' + b;
  }

  function questionText(q) { return equation(q); }

  function prompt() { return '□ 안에 알맞은 수를 구해 보세요'; }

  function guided() { return false; }

  /** 답 칸: 자연수 부분(진분수면 비워 둠)과 분수 */
  function lines() {
    return [['□ = ', { input: 'w', label: '자연수 부분', optional: true }, { frac: true, num: 'n', den: 'den' }]];
  }

  function inputKeys() { return ['w', 'n', 'den']; }

  function answerText(q) { return '□ = ' + fmt(q.ans, q.d); }

  function solutionLines(q) {
    var a = fmt(q.a, q.d), b = fmt(q.b, q.d);
    var out = q.pos === 'sub' ? [] : ['□ = ' + b + ' − ' + a];
    if (q.borrow) {
      var bb = { w: q.b.w - 1, n: q.b.n + q.d };
      var how = q.b.n ? b + '에서 1을 ' + q.d + '/' + ro(q.d) + ' 바꾸면 ' : eul(q.b.w) + ' ' + (bb.w ? bb.w + ' ' : '') + q.d + '/' + ro(q.d) + ' 바꾸면 ';
      out.push(how + (bb.w ? bb.w + ' ' : '') + bb.n + '/' + q.d);
      out.push('자연수끼리 ' + bb.w + ' − ' + q.a.w + ' = ' + q.ans.w + ', 분자끼리 ' + bb.n + ' − ' + q.a.n + ' = ' + q.ans.n);
    } else {
      out.push('자연수끼리 ' + q.b.w + ' − ' + q.a.w + ' = ' + q.ans.w + ', 분자끼리 ' + q.b.n + ' − ' + q.a.n + ' = ' + q.ans.n);
    }
    out.push('□ = ' + fmt(q.ans, q.d));
    return out;
  }

  function hint(q) {
    var s = '□ = ' + fmt(q.b, q.d) + ' − ' + fmt(q.a, q.d) + '. 분모는 그대로 두고 자연수끼리, 분자끼리 빼요.';
    if (q.borrow) {
      s += q.b.n ? ' 분자 ' + q.b.n + '에서 ' + eul(q.a.n) + ' 뺄 수 없으니 자연수에서 1을 빌려 ' + q.d + '/' + ro(q.d) + ' 바꿔요.'
        : ' ' + eul(q.b.w) + ' ' + (q.b.w - 1 ? (q.b.w - 1) + ' ' : '') + q.d + '/' + ro(q.d) + ' 바꿔서 빼요.';
    }
    return s;
  }

  // ------------------------------------------------------------------ 채점

  function parseNum(text) {
    var s = String(text == null ? '' : text)
      .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[\s,]+/g, '');
    if (!s) return { error: 'empty' };
    if (!/^\d{1,4}$/.test(s)) return { error: 'format' };
    return { value: Number(s) };
  }

  /**
   * 채점. value = {w, n, den} (w 는 비우면 0, 답이 자연수면 n = 0 도 받는다).
   * 돌려주는 값: {correct, ok, mistake, step}
   *   denom (분모를 바꿈), improper (값은 맞지만 가분수 그대로), added (더함), flip (분자를 거꾸로 뺌 — 받아내림 안 함),
   *   noBorrowWhole (빌려 놓고 자연수에서 1을 안 뺌), borrowTen (1을 10으로 빌림), keepNum (자연수에서 뺄 때 분자를 그대로),
   *   calc, null
   */
  function grade(q, value) {
    var d = q.d, w = value.w || 0, n = value.n, den = value.den;
    var ok = { w: false, n: false, den: den === d };
    var res = { correct: false, ok: ok, mistake: null, step: null };
    var ansU = units(q.ans, d);
    if (den === d && w === q.ans.w && n === q.ans.n) {
      ok.w = ok.n = true;
      res.correct = true;
      return res;
    }
    var aU = units(q.a, d), bU = units(q.b, d);
    // 값이 같은 다른 꼴 (약분·통분해도 맞는 수)
    if (den > 0 && (w * den + n) * d === ansU * den) {
      if (n >= den) { res.mistake = 'improper'; res.step = 'n'; ok.den = true; ok.w = false; return res; }
      ok.w = ok.n = ok.den = true;
      res.correct = true;
      return res;
    }
    ok.w = w === q.ans.w;
    ok.n = n === q.ans.n;
    res.step = !ok.den ? 'den' : !ok.w ? 'w' : 'n';
    if (den !== d) { res.mistake = 'denom'; return res; }
    var u = w * d + n;
    var m = null;
    if (u === aU + bU) m = 'added';
    else if (q.borrow && q.b.n && n === q.a.n - q.b.n && w === q.b.w - q.a.w) m = 'flip';
    else if (q.borrow && q.b.n && n === q.a.n - q.b.n && w === q.ans.w) m = 'flip';
    else if (q.borrow && q.b.n && w === q.ans.w && n === q.b.n + 10 - q.a.n && d !== 10) m = 'borrowTen';
    else if (q.borrow && u === ansU + d) m = q.b.n ? 'noBorrowWhole' : 'keepNum';
    else if (q.borrow && !q.b.n && n === q.a.n) m = 'keepNum';
    else if (Math.abs(u - ansU) <= 1 || ok.w || ok.n) m = 'calc';
    res.mistake = m;
    return res;
  }

  function tip(q, value, res) {
    var d = q.d;
    switch (res.mistake) {
      case 'denom': return '분모가 같은 분수의 뺄셈은 분모를 그대로 두고 분자끼리 빼요. 분모는 ' + ieyo(d) + '.';
      case 'improper': return '값은 맞아요. 분자가 분모보다 크거나 같으면 대분수로 바꿔 써요.';
      case 'added': return '□ = ' + fmt(q.b, d) + ' − ' + fmt(q.a, d) + '. 더하지 말고 빼요.';
      case 'flip': return '분자 ' + q.b.n + '에서 ' + eul(q.a.n) + ' 뺄 수 없어 거꾸로 뺐어요. 자연수에서 1을 빌려 ' + fmt(q.b, d) + (hard(q.b.n) ? '을 ' : '를 ') + fracRo({ w: q.b.w - 1, n: q.b.n + d }, d) + ' 바꿔요.';
      case 'noBorrowWhole': return '1을 빌려 왔으면 자연수는 ' + q.b.w + '에서 ' + ga(q.b.w - 1) + ' 돼요.';
      case 'keepNum': return eul(q.b.w) + ' ' + ((q.b.w - 1) ? (q.b.w - 1) + ' ' : '') + d + '/' + ro(d) + ' 바꾸고 빼요. 분자는 ' + d + ' − ' + q.a.n + '.';
      case 'borrowTen': return '빌려 온 1은 10이 아니라 ' + d + '/' + ieyo(d) + '.';
      case 'calc': return '방법은 맞아요. 뺄셈을 다시 살펴보세요.';
      default: return '□ = ' + fmt(q.b, d) + ' − ' + fmt(q.a, d) + (hard(q.a.n || q.a.w) ? '을' : '를') + ' 계산해요.';
    }
  }

  // ------------------------------------------------------------------ 식 그림 (HTML)

  function numHtml(x, d, box) {
    var s = '';
    if (x.w || !x.n) s += '<span class="fw">' + x.w + '</span>';
    if (x.n) s += '<span class="fr"><span class="fn">' + x.n + '</span><span class="fd">' + d + '</span></span>';
    return s;
  }

  /** 문제 식. reveal 이면 □ 자리에 답 */
  function figure(q, reveal) {
    var box = reveal ? '<span class="sq is-ans">' + numHtml(q.ans, q.d) + '</span>' : '<span class="sq">□</span>';
    var a = '<span class="num">' + numHtml(q.a, q.d) + '</span>';
    var b = '<span class="num">' + numHtml(q.b, q.d) + '</span>';
    if (q.pos === 'sub') {
      return '<div class="feq" role="img" aria-label="' + equation(q) + '">' + b + '<span class="op">−</span>' + a +
        '<span class="op">=</span>' + box + '</div>';
    }
    var left = q.pos === 'left' ? box + '<span class="op">+</span>' + a : a + '<span class="op">+</span>' + box;
    return '<div class="feq" role="img" aria-label="' + equation(q) + '">' + left + '<span class="op">=</span>' + b + '</div>';
  }

  return {
    KINDS: KINDS,
    mulberry32: mulberry32,
    fmt: fmt,
    generate: generate,
    worksheet: worksheet,
    equation: equation,
    questionText: questionText,
    prompt: prompt,
    guided: guided,
    lines: lines,
    inputKeys: inputKeys,
    answerText: answerText,
    solutionLines: solutionLines,
    hint: hint,
    parseNum: parseNum,
    grade: grade,
    tip: tip,
    figure: figure
  };
});
