/**
 * tape.js
 *
 * 겹쳐 이어 붙인 테이프 문제의 계산 부분 — 문제 만들기, 채점, 풀이 글, 그림(SVG 문자열).
 * DOM 은 건드리지 않는다.
 *
 * 학습지 (4. 곱셈, 101쪽):
 *   4-2  58 cm 테이프 7장을 일정하게 겹쳐 전체 352 cm → 몇 cm씩 겹쳤나?      58 × 7 = 406, 406 − 352 = 54, 54 ÷ 6 = 9
 *   4-3  같은 테이프 8장을 10 cm씩 겹쳐 3 m 30 cm → 한 장의 길이는?          330 + 10 × 7 = 400, 50 × 8 = 400 → 50
 *   4-4  24 cm(세로 10 cm) 테이프 6장, 네 변의 합 2 m 48 cm → 몇 cm씩?      (가로 + 10) × 2 = 248 → 가로 114,
 *                                                                          24 × 6 = 144, 144 − 114 = 30, 30 ÷ 5 = 6
 * 3학년 1학기라 구구단 밖의 나눗셈은 곱셈으로 되짚는다(50 × 8 = 400).
 *
 * 브라우저에서는 window.Tape, Node 에서는 module.exports 로 노출된다.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Tape = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // overlap: 겹친 길이 (4-2), piece: 한 장의 길이 (4-3), rect: 네 변의 합으로 겹친 길이 (4-4)
  var KINDS = ['overlap', 'piece', 'rect'];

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

  // ------------------------------------------------------------------ 문제

  /** n 장, 한 장 w cm, o cm씩 겹침, (rect) 세로 h cm */
  function make(kind, n, w, o, h) {
    var q = { kind: kind, n: n, w: w, o: o, h: h || 0 };
    q.L = n * w - (n - 1) * o;          // 이어 붙인 전체 길이
    q.P = 2 * (q.L + q.h);              // rect: 네 변의 합
    q.ans = kind === 'piece' ? w : o;
    q.answer = { ans: q.ans };
    return q;
  }

  /** 오답 후보끼리, 또 정답과 겹치지 않아야 진단이 하나로 정해진다 */
  function distinctMistakes(q) {
    var seen = {};
    var vals = mistakeTable(q).map(function (m) { return m[1]; }).filter(function (v) { return v !== null; });
    vals.push(q.ans);
    for (var i = 0; i < vals.length; i++) {
      if (seen[vals[i]]) return false;
      seen[vals[i]] = true;
    }
    return true;
  }

  function generate(kind, rng) {
    rng = rng || Math.random;
    for (var tries = 0; tries < 5000; tries++) {
      var q, n, w, o;
      if (kind === 'overlap') {
        n = randInt(rng, 4, 9); w = randInt(rng, 25, 90); o = randInt(rng, 2, 9);
        q = make('overlap', n, w, o);
      } else if (kind === 'piece') {
        n = randInt(rng, 4, 9); w = randInt(rng, 3, 9) * 10; o = randInt(rng, 1, 3) * 5;
        if (o * 3 > w) continue;
        q = make('piece', n, w, o);
        if (q.L < 100) continue;
      } else {
        n = randInt(rng, 4, 8); w = randInt(rng, 15, 40); o = randInt(rng, 2, 9);
        var h = randInt(rng, 5, 15);
        if (o * 3 > w || h >= w) continue;
        q = make('rect', n, w, o, h);
        if (q.P < 100) continue;
      }
      if (!distinctMistakes(q)) continue;
      return q;
    }
    throw new Error('generate: ' + kind);
  }

  var SHEETS = {
    overlap: [make('overlap', 7, 58, 9)],
    piece: [make('piece', 8, 50, 10)],
    rect: [make('rect', 6, 24, 6, 10)]
  };

  function worksheet(kind, i) { return SHEETS[kind][i || 0] || null; }

  // ------------------------------------------------------------------ 글

  /** 352 → '3 m 52 cm', 300 → '3 m' (붙임 공백) */
  function mcm(cm) {
    // 줄바꿈에 길이가 쪼개지지 않도록 붙임 공백
    if (cm < 100) return cm + '\u00a0cm';
    var m = Math.floor(cm / 100), r = cm % 100;
    return m + '\u00a0m' + (r ? '\u00a0' + r + '\u00a0cm' : '');
  }

  function questionText(q) {
    if (q.kind === 'overlap') {
      return '길이가 ' + q.w + ' cm인 테이프 ' + q.n + '장을 그림과 같이 일정한 간격으로 겹치게 이어 붙였더니 전체 길이가 ' +
        q.L + ' cm가 되었습니다. 테이프를 몇 cm씩 겹치게 붙였을까요?';
    }
    if (q.kind === 'piece') {
      return '길이가 같은 테이프 ' + q.n + '장을 그림과 같이 ' + q.o + ' cm씩 겹치게 이어 붙여 길이가 ' + mcm(q.L) +
        '인 테이프를 만들었습니다. 테이프 한 장의 길이는 몇 cm일까요?';
    }
    return '길이가 ' + q.w + ' cm인 테이프 ' + q.n + '장을 그림과 같이 일정한 간격으로 겹치게 이어 붙였습니다. ' +
      '이어 붙인 테이프의 네 변의 길이의 합이 ' + mcm(q.P) + '일 때 몇 cm씩 겹치게 붙였을까요?';
  }

  function prompt(q) {
    return q.kind === 'piece' ? '테이프 한 장의 길이를 써 보세요' : '몇 cm씩 겹쳤는지 써 보세요';
  }

  function guided() { return false; }

  function lines(q) {
    return [[q.kind === 'piece' ? '한 장의 길이 ' : '겹친 길이 ', { input: 'ans', unit: 'cm', label: '답' }]];
  }

  function inputKeys() { return ['ans']; }

  function answerText(q) { return q.ans + ' cm'; }

  function solutionLines(q) {
    var n = q.n, k = n - 1;
    if (q.kind === 'overlap') {
      return [
        '테이프 ' + n + '장의 길이의 합: ' + q.w + ' × ' + n + ' = ' + q.w * n + ' (cm)',
        '겹친 길이의 합: ' + q.w * n + ' − ' + q.L + ' = ' + (q.w * n - q.L) + ' (cm)',
        '겹친 곳: ' + n + ' − 1 = ' + k + '군데',
        '한 곳에서 겹친 길이: ' + (q.w * n - q.L) + ' ÷ ' + k + ' = ' + q.o + ' (cm)'
      ];
    }
    if (q.kind === 'piece') {
      var out = [];
      if (q.L >= 100) out.push(mcm(q.L) + ' = ' + q.L + ' cm');
      return out.concat([
        '겹친 곳: ' + n + ' − 1 = ' + k + '군데, 겹친 길이의 합: ' + q.o + ' × ' + k + ' = ' + q.o * k + ' (cm)',
        '테이프 ' + n + '장의 길이의 합: ' + q.L + ' + ' + q.o * k + ' = ' + n * q.w + ' (cm)',
        '한 장의 길이를 □라 하면 □ × ' + n + ' = ' + n * q.w + ', ' + q.w / 10 + ' × ' + n + ' = ' + n * q.w / 10 +
          '이므로 ' + q.w + ' × ' + n + ' = ' + n * q.w + ' → □ = ' + q.w + ' (cm)'
      ]);
    }
    var half = q.L + q.h;
    return [
      mcm(q.P) + ' = ' + q.P + ' cm',
      '(가로 + ' + q.h + ') × 2 = ' + q.P + '이니 가로 + ' + q.h + ' = ' + half + ', 가로 = ' + half + ' − ' + q.h + ' = ' + q.L + ' (cm)',
      '테이프 ' + n + '장의 길이의 합: ' + q.w + ' × ' + n + ' = ' + q.w * n + ' (cm)',
      '겹친 길이의 합: ' + q.w * n + ' − ' + q.L + ' = ' + (q.w * n - q.L) + ' (cm)',
      '겹친 곳 ' + n + ' − 1 = ' + k + '군데 → ' + (q.w * n - q.L) + ' ÷ ' + k + ' = ' + q.o + ' (cm)'
    ];
  }

  function hint(q) {
    if (q.kind === 'overlap') {
      return '테이프 ' + q.n + '장을 겹치지 않게 늘어놓은 길이에서 전체 길이를 빼면 겹친 길이의 합이에요. 겹친 곳은 ' + q.n + '군데가 아니라 ' + (q.n - 1) + '군데예요.';
    }
    if (q.kind === 'piece') {
      return '겹친 만큼 길이가 줄었어요. 전체 길이에 겹친 길이의 합(' + (q.n - 1) + '군데)을 더하면 테이프 ' + q.n + '장의 길이의 합이에요.';
    }
    return '네 변은 가로 둘, 세로 둘이에요. 세로 ' + q.h + ' cm 두 개를 빼고 반으로 나누면 가로 길이예요. 그다음은 겹친 길이 구하기와 같아요.';
  }

  // ------------------------------------------------------------------ 채점

  function parseNum(text) {
    var s = String(text == null ? '' : text)
      .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[\s,]+/g, '')
      .replace(/cm$/i, '');
    if (!s) return { error: 'empty' };
    if (!/^\d{1,4}$/.test(s)) return { error: 'format' };
    return { value: Number(s) };
  }

  function intOrNull(x) { return x > 0 && x === Math.floor(x) ? x : null; }

  /** [진단, 그 진단이 나오는 값] — 앞에 있을수록 먼저 본다 */
  function mistakeTable(q) {
    var n = q.n, k = n - 1, D = n * q.w - q.L;
    if (q.kind === 'overlap') {
      return [['noDiv', D], ['byN', intOrNull(D / n)], ['sum', n * q.w]];
    }
    if (q.kind === 'piece') {
      return [['noDiv', n * q.w], ['byN', intOrNull((q.L + n * q.o) / n)],
        ['minus', intOrNull((q.L - k * q.o) / n)], ['noOverlap', intOrNull(q.L / n)]];
    }
    return [['noDiv', D], ['noHeight', intOrNull((n * q.w - q.P / 2) / k)], ['byN', intOrNull(D / n)],
      ['oneHeight', intOrNull((n * q.w - (q.P - q.h) / 2) / k)], ['width', q.L]];
  }

  /**
   * 채점. value = {ans}
   * 돌려주는 값: {correct, ok, mistake, step}
   */
  function grade(q, value) {
    var v = value.ans;
    var res = { correct: v === q.ans, ok: { ans: v === q.ans }, mistake: null, step: null };
    if (res.correct) return res;
    res.step = 'ans';
    var t = mistakeTable(q);
    for (var i = 0; i < t.length; i++) {
      if (t[i][1] !== null && v === t[i][1]) { res.mistake = t[i][0]; break; }
    }
    return res;
  }

  function tip(q, value, res) {
    var k = q.n - 1;
    switch (res.mistake) {
      case 'noDiv': return q.kind === 'piece'
        ? '테이프 ' + q.n + '장의 길이의 합이에요. 한 장의 길이는 이것을 ' + q.n + '장으로 똑같이 나눠야 해요.'
        : '겹친 길이의 합이에요. 겹친 곳 ' + k + '군데로 똑같이 나눠야 한 곳의 길이예요.';
      case 'byN': return '테이프 ' + q.n + '장을 이으면 겹친 곳은 ' + q.n + '군데가 아니라 ' + k + '군데예요. 그림에서 겹친 곳을 세어 봐요.';
      case 'sum': return '테이프 ' + q.n + '장의 길이의 합이에요. 여기서 전체 길이를 빼면 겹친 길이의 합이에요.';
      case 'minus': return '겹친 만큼 전체 길이가 줄었으니, 겹친 길이는 빼는 게 아니라 더해야 테이프 길이의 합이 돼요.';
      case 'noOverlap': return '겹친 길이를 생각하지 않았어요. 겹친 곳 ' + k + '군데의 길이를 더한 다음 나눠요.';
      case 'noHeight': return '네 변의 합의 절반은 가로 + 세로예요. 세로 ' + q.h + ' cm를 빼야 가로 길이예요.';
      case 'oneHeight': return '세로는 왼쪽과 오른쪽 두 변이에요. ' + q.h + ' cm를 두 번 빼야 해요.';
      case 'width': return '이어 붙인 테이프의 가로 길이예요. 여기서 몇 cm씩 겹쳤는지 더 구해야 해요.';
      default: return q.kind === 'piece'
        ? '전체 길이 + 겹친 길이의 합 = 테이프 ' + q.n + '장의 길이의 합이에요.'
        : '테이프 길이의 합 − 전체 길이 = 겹친 길이의 합, 그것을 ' + k + '군데로 나눠요.';
    }
  }

  // ------------------------------------------------------------------ 그림

  function arcPath(x1, y1, x2, y2, dx, dy) {
    var mx = (x1 + x2) / 2 + dx, my = (y1 + y2) / 2 + dy;
    return '<path class="arc" d="M' + x1 + ' ' + y1 + ' Q' + mx + ' ' + my + ' ' + x2 + ' ' + y2 + '"/>';
  }

  function label(x, y, text, cls, anchor) {
    return '<text class="' + (cls || 'lb') + '" x="' + x + '" y="' + y + '" text-anchor="' + (anchor || 'middle') + '">' + text + '</text>';
  }

  /** 앞의 세 장과 「…」. reveal 이면 구한 길이를 적는다 */
  function figure(q, reveal) {
    var T = 120, O = Math.max(14, Math.min(40, Math.round(q.o / q.w * T)));
    var H = q.kind === 'rect' ? 44 : 22;
    var X0 = q.kind === 'rect' ? 64 : 16, Y = 46;
    var show = Math.min(3, q.n);
    var step = T - O;
    var right = X0 + (show - 1) * step + T;
    var W = right + 34, Hsvg = Y + H + 40;
    var s = '<svg class="fig" viewBox="0 0 ' + W + ' ' + Hsvg + '" role="img" aria-label="겹쳐 이어 붙인 테이프">';
    var i;
    for (i = 0; i < show; i++) {
      s += '<rect class="tp" x="' + (X0 + i * step) + '" y="' + Y + '" width="' + T + '" height="' + H + '"/>';
    }
    for (i = 1; i < show; i++) {
      s += '<rect class="tp-o" x="' + (X0 + i * step) + '" y="' + Y + '" width="' + O + '" height="' + H + '"/>';
    }
    if (q.n > show) s += label(right + 16, Y + H / 2 + 5, '…', 'dots');

    var oLabel = q.kind === 'piece' ? q.o + ' cm' : (reveal ? q.o + ' cm' : '? cm');
    var ox = X0 + step;
    s += arcPath(ox, Y + H + 2, ox + O, Y + H + 2, 0, 12);
    s += label(ox + O / 2, Y + H + 24, oLabel, q.kind === 'piece' ? 'lb' : 'lb-d');

    if (q.kind === 'piece') {
      s += arcPath(X0, Y - 2, X0 + T, Y - 2, 0, -26);
      s += label(X0 + T / 2, Y - 18, reveal ? q.w + ' cm' : '? cm', 'lb-d');
    } else {
      s += arcPath(X0, Y - 2, X0 + T, Y - 2, 0, -26);
      s += label(X0 + T / 2, Y - 18, q.w + ' cm');
      if (q.kind === 'rect' && show > 1) {
        s += arcPath(X0 + step, Y - 2, X0 + step + T, Y - 2, 0, -50);
        s += label(X0 + step + T / 2, Y - 30, q.w + ' cm');
      }
    }
    if (q.kind === 'rect') {
      s += arcPath(X0 - 2, Y, X0 - 2, Y + H, -22, 0);
      s += label(X0 - 16, Y + H / 2 + 5, q.h + ' cm', 'lb', 'end');
    }
    return s + '</svg>';
  }

  return {
    KINDS: KINDS,
    mulberry32: mulberry32,
    generate: generate,
    worksheet: worksheet,
    mcm: mcm,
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
