/**
 * laws.js
 *
 * 곱셈의 계산 법칙(교환법칙·결합법칙·분배법칙) 빈칸 채우기의 계산 부분 — 문제 만들기, 채점, 풀이 글.
 * DOM 은 건드리지 않는다.
 *
 * 학습지 (3-2 BASIC CONCEPT, 곱셈의 계산 법칙 6번):
 *   (1) 23 × 3 = □ × 23                → 3 (교환법칙)
 *   (2) 4 × (10 × 2) = (4 × □) × 2     → 10 (결합법칙)
 *   (3) (20 + 10) × 3 = □ × 3 + 10 × 3 → 20 (분배법칙) — 사진 속 아이는 20 × 3 을 계산한 「60」을 썼고,
 *       위에 식 전체의 값 「90」도 적었다 (오답 진단 product, total)
 *   (4) 12 × (3 + 6) = 12 × 3 + □ × 6  → 12 — 아이는 「1」을 썼고 옆에 12 × 3 + 6 = 42 를 계산했다
 *       (뒤의 6 에는 12 를 곱하지 않음 — 오답 진단 oneTerm)
 *
 * 식은 토큰 배열로 다룬다: 수, '□', 연산 기호와 괄호 문자열. 빈칸은 하나.
 * 브라우저에서는 window.Laws, Node 에서는 module.exports 로 노출된다.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Laws = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // comm: 교환법칙, assoc: 결합법칙, distL: (a + b) × c, distR: a × (b + c)
  var KINDS = ['comm', 'assoc', 'distL', 'distR'];

  var NAMES = { comm: '교환법칙', assoc: '결합법칙', distL: '분배법칙', distR: '분배법칙' };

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

  // ------------------------------------------------------------------ 식

  /** 양쪽 식의 토큰. 오른쪽의 hole 번째 수 자리가 빈칸 */
  function sides(q) {
    var a = q.a, b = q.b, c = q.c;
    switch (q.kind) {
      case 'comm':
        return { left: [a, '×', b], right: [b, '×', a] };
      case 'assoc':
        return q.dir === 'lr'
          ? { left: [a, '×', '(', b, '×', c, ')'], right: ['(', a, '×', b, ')', '×', c] }
          : { left: ['(', a, '×', b, ')', '×', c], right: [a, '×', '(', b, '×', c, ')'] };
      case 'distL':
        return { left: ['(', a, '+', b, ')', '×', c], right: [a, '×', c, '+', b, '×', c] };
      default:
        return { left: [a, '×', '(', b, '+', c, ')'], right: [a, '×', b, '+', a, '×', c] };
    }
  }

  /** 오른쪽 식에서 빈칸으로 만들 수 있는 수 자리 (토큰 인덱스) */
  function numberSlots(tokens) {
    var out = [];
    tokens.forEach(function (t, i) { if (typeof t === 'number') out.push(i); });
    return out;
  }

  function make(kind, a, b, c, hole, dir) {
    var q = { kind: kind, a: a, b: b, c: c, dir: dir || 'lr' };
    var s = sides(q);
    var slots = numberSlots(s.right);
    q.hole = slots[hole % slots.length];
    q.left = s.left;
    q.right = s.right.slice();
    q.ans = q.right[q.hole];
    q.right[q.hole] = '□';
    q.value = evalTokens(s.left);
    q.answer = { x: q.ans };
    return q;
  }

  /** + 와 × 와 괄호만 있는 식의 값 */
  function evalTokens(tokens) {
    var i = 0;
    function factor() {
      var t = tokens[i++];
      if (t === '(') { var v = expr(); i++; return v; }
      return t;
    }
    function term() {
      var v = factor();
      while (tokens[i] === '×') { i++; v *= factor(); }
      return v;
    }
    function expr() {
      var v = term();
      while (tokens[i] === '+') { i++; v += term(); }
      return v;
    }
    return expr();
  }

  function text(tokens) {
    return tokens.join(' ').replace(/\( /g, '(').replace(/ \)/g, ')');
  }

  function equation(q) { return text(q.left) + ' = ' + text(q.right); }

  function generate(kind, rng) {
    rng = rng || Math.random;
    for (var tries = 0; tries < 2000; tries++) {
      var a, b, c, hole = randInt(rng, 0, 3);
      switch (kind) {
        case 'comm':
          a = randInt(rng, 11, 99); b = randInt(rng, 2, 9);
          if (rng() < 0.5) { var t = a; a = b; b = t; }
          return make('comm', a, b, 0, hole);
        case 'assoc':
          a = randInt(rng, 2, 9); b = randInt(rng, 2, 25); c = randInt(rng, 2, 9);
          if (a === b || b === c || a === c) continue;
          return make('assoc', a, b, c, hole, rng() < 0.5 ? 'lr' : 'rl');
        case 'distL':
          a = randInt(rng, 2, 9) * 10; b = randInt(rng, 1, 9) * (rng() < 0.5 ? 10 : 1); c = randInt(rng, 2, 9);
          if (a === b || a === c || b === c) continue;
          return make('distL', a, b, c, hole);
        default:
          a = randInt(rng, 11, 30); b = randInt(rng, 2, 9); c = randInt(rng, 2, 9);
          if (b === c || a === b || a === c) continue;
          return make('distR', a, b, c, hole);
      }
    }
    throw new Error('generate: ' + kind);
  }

  // hole 은 오른쪽 식의 몇째 수인지 (0 부터)
  var SHEETS = {
    comm: [make('comm', 23, 3, 0, 0)],
    assoc: [make('assoc', 4, 10, 2, 1)],
    distL: [make('distL', 20, 10, 3, 0)],
    distR: [make('distR', 12, 3, 6, 2)]
  };

  function worksheet(kind, i) { return SHEETS[kind][i || 0] || null; }

  // ------------------------------------------------------------------ 글

  function questionText(q) { return equation(q); }

  function prompt() { return '□ 안에 알맞은 수를 써넣으세요'; }

  function guided() { return false; }

  /** 빈칸 줄: 오른쪽 식의 □ 자리에 입력칸 */
  function lines(q) {
    var before = text(q.right.slice(0, q.hole)), after = text(q.right.slice(q.hole + 1));
    var line = [text(q.left) + ' = ' + (before ? before + ' ' : '')];
    line.push({ input: 'x', label: '□' });
    if (after) line.push(' ' + after);
    return [line];
  }

  function inputKeys() { return ['x']; }

  function answerText(q) { return '□ = ' + q.ans; }

  function lawText(kind) {
    switch (kind) {
      case 'comm': return '교환법칙: 곱하는 순서를 바꾸어도 결과는 같아요 (a × b = b × a)';
      case 'assoc': return '결합법칙: 어느 두 수를 먼저 곱해도 결과는 같아요 (a × (b × c) = (a × b) × c)';
      case 'distL': return '분배법칙: 두 수의 합에 곱한 것은 두 수에 각각 곱해 더한 것과 같아요 ((a + b) × c = a × c + b × c)';
      default: return '분배법칙: 두 수의 합에 곱한 것은 두 수에 각각 곱해 더한 것과 같아요 (a × (b + c) = a × b + a × c)';
    }
  }

  /** 식을 한 단계씩 계산한 글: 30 × 3 = 90 */
  function steps(tokens) {
    var out = [text(tokens)];
    var t = tokens.slice();
    // 괄호 안부터
    var open = t.indexOf('(');
    if (open >= 0) {
      var close = t.indexOf(')');
      var inner = evalTokens(t.slice(open + 1, close));
      t.splice(open, close - open + 1, inner);
      out.push(text(t));
    }
    // 곱셈 묶음을 값으로
    if (t.indexOf('+') >= 0 && t.indexOf('×') >= 0) {
      var parts = text(t).split(' + ').map(function (p) { return String(evalTokens(p.split(' ').map(function (x) { return isNaN(x) ? x : Number(x); }))); });
      out.push(parts.join(' + '));
    }
    var v = evalTokens(tokens);
    if (out[out.length - 1] !== String(v)) out.push(String(v));
    return out.join(' = ');
  }

  function solutionLines(q) {
    var full = q.right.slice();
    full[q.hole] = q.ans;
    return [
      lawText(q.kind),
      '왼쪽: ' + steps(q.left),
      '오른쪽: ' + steps(full)
    ];
  }

  /** 수 뒤 조사: 끝자리가 0·1·3·6·7·8 이면 받침 있는 말 */
  function josa(n, withB, without) { return n + ('013678'.indexOf(String(n).replace(/\D+$/, '').slice(-1)) >= 0 ? withB : without); }

  function hint(q) {
    switch (q.kind) {
      case 'comm': return '곱하는 두 수의 자리만 바뀌어요. 양쪽에 같은 수가 있어야 해요.';
      case 'assoc': return '세 수는 그대로이고 괄호(먼저 곱하는 두 수)만 바뀌어요.';
      case 'distL': return '(' + q.a + ' + ' + q.b + ')에 ' + josa(q.c, '을', '를') + ' 곱하면, ' + q.a + '에도 ' + q.b + '에도 각각 ' + josa(q.c, '을', '를') + ' 곱해 더해요. □에는 곱한 값이 아니라 곱하기 전의 수가 들어가요.';
      default: return q.a + ' × (' + q.b + ' + ' + josa(q.c + ')', '은', '는') + ' ' + q.b + '에도 ' + q.c + '에도 각각 ' + josa(q.a, '을', '를') + ' 곱해 더해요. □에는 곱한 값이 아니라 곱하는 수가 들어가요.';
    }
  }

  // ------------------------------------------------------------------ 채점

  function parseNum(text) {
    var s = String(text == null ? '' : text)
      .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[\s,]+/g, '');
    if (!s) return { error: 'empty' };
    if (!/^\d{1,5}$/.test(s)) return { error: 'format' };
    return { value: Number(s) };
  }

  /** □ 가 들어 있는 곱 (□ × 3 이면 답 × 3) */
  function holeProduct(q) {
    var t = q.right, i = q.hole;
    var lo = i, hi = i;
    while (t[lo - 1] === '×' && t[lo - 2] !== ')') lo -= 2;
    while (t[hi + 1] === '×' && t[hi + 2] !== '(') hi += 2;
    var full = t.slice(lo, hi + 1);
    full[i - lo] = q.ans;
    return full.length > 1 ? evalTokens(full) : null;
  }

  /**
   * 채점. value = {x}
   * 돌려주는 값: {correct, ok, mistake, step}
   *   product (□ 대신 □ 가 든 곱의 값 — 사진 속 「60」), total (식 전체의 값 — 「90」), sum (괄호 안의 합),
   *   oneTerm (한쪽에만 곱한 값 — 12 × 3 + 6 = 42), other (식에 있는 다른 수), calc, null
   */
  function grade(q, value) {
    var v = value.x;
    var res = { correct: v === q.ans, ok: { x: v === q.ans }, mistake: null, step: null };
    if (res.correct) return res;
    res.step = 'x';
    var nums = q.left.filter(function (t) { return typeof t === 'number'; });
    var hp = holeProduct(q);
    if (hp !== null && v === hp) res.mistake = 'product';
    else if (v === q.value) res.mistake = 'total';
    else if (q.kind === 'distL' && v === q.a + q.b) res.mistake = 'sum';
    else if (q.kind === 'distR' && v === q.b + q.c) res.mistake = 'sum';
    else if (q.kind === 'distR' && (v === q.a * q.b + q.c || v === q.b + q.a * q.c)) res.mistake = 'oneTerm';
    else if (q.kind === 'distL' && (v === q.a * q.c + q.b || v === q.a + q.b * q.c)) res.mistake = 'oneTerm';
    else if (nums.indexOf(v) >= 0) res.mistake = 'other';
    return res;
  }

  function tip(q, value, res) {
    switch (res.mistake) {
      case 'product': return '□에는 곱한 값이 아니라 곱하기 전의 수가 들어가요. □ 옆의 「×」까지 보고 그 앞의 수를 찾아요.';
      case 'total': return '식 전체의 값이에요. □에는 식 속 수 하나가 들어가요.';
      case 'sum': return '괄호 안의 합이에요. 분배법칙은 두 수에 각각 곱해요.';
      case 'oneTerm': return '괄호 안의 두 수 모두에 곱해야 해요. 한 수에만 곱하면 값이 달라져요.';
      case 'other': return '식에 있는 수지만 그 자리가 아니에요. 같은 자리의 수끼리 짝지어 봐요.';
      default: return NAMES[q.kind] + '이에요. 양쪽 식에 같은 수가 어떻게 놓였는지 비교해 봐요.';
    }
  }

  function figure() { return ''; }

  return {
    KINDS: KINDS,
    mulberry32: mulberry32,
    evalTokens: evalTokens,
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
