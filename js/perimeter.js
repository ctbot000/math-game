/**
 * perimeter.js
 *
 * 둘레 응용의 계산 부분 — 문제 만들기, 채점, 풀이 글, 겹친 정사각형의 굵은 선. DOM 은 건드리지 않는다.
 *
 * 학습지(MATH MASTER) 7~12:
 *   7  grid  — 한 변 18 cm 정사각형 25개로 만든 큰 정사각형, 가장 큰 정사각형의 둘레: 18 × 5 = 90, 90 × 4 = 360 cm
 *       (학습지 번호는 9. 아래 번호는 학습지 번호)
 *   7  fold  — 6 cm × 9 cm 종이의 귀퉁이를 접어 남은 사각형 ㅁㅂㄷㄹ: 가로 9 − 6 = 3, 세로 6 → 3 + 6 + 3 + 6 = 18 cm
 *   8  cut   — 정사각형을 똑같은 직사각형 2개로, 직사각형 둘레 18 cm → 짧은 변 6개 = 18 → 3, 한 변 6, 둘레 24 cm
 *              (사진 속 아이는 「18 ÷ 4」를 쓰다 말았다 — 직사각형 둘레를 정사각형처럼 넷으로 나눔)
 *   10 chain — 크기가 같은 정사각형 4개를 반씩 겹쳐 놓은 굵은 선이 200 cm → 굵은 선 = 한 변 10개 → 20 cm
 *              (먼저 생각해 봐요: 한 변 4 cm 정사각형 2개 → 한 변 6개 = 24 cm)
 *   11 tiles — 여러 크기의 정사각형을 이어 붙인 직사각형, 4 cm 정사각형 옆에 2 cm 둘, 아래 6 cm, 왼쪽 10 cm
 *              → 가로 16, 세로 10, 네 변의 합 52 cm
 *   12 wire  — 세로가 가로보다 4 cm 긴 직사각형의 철사로 한 변 9 cm 정사각형 → 철사 36, 가로 + 세로 18
 *              → 가로 7 cm, 세로 11 cm
 *
 * 3학년 진도에 맞춰 나눗셈 대신 「10 × □ = 200」 같은 곱셈과 「□ + □ = 14」로 푼다.
 * 브라우저에서는 window.Perim, Node 에서는 module.exports 로 노출된다.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Perim = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var KINDS = ['grid', 'fold', 'cut', 'wire', 'tiles', 'chain'];

  // tiles: 가장 작은 정사각형(★)을 1로 본 각 정사각형의 한 변과 자리 [x, y, 한 변]
  var TILES = {
    big: [0, 0, 5],
    mid: [5, 0, 2],
    tiny: [7, 0, 1],
    tiny2: [7, 1, 1],
    right: [5, 2, 3]
  };
  var TILE_MULT = { tiny: 1, mid: 2, right: 3, big: 5 };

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

  function randInt(rng, lo, hi) {
    return lo + Math.floor(rng() * (hi - lo + 1));
  }

  function pick(rng, list) { return list[Math.floor(rng() * list.length)]; }

  // ------------------------------------------------------------------ 겹친 정사각형

  /**
   * 정사각형 k 개를 반씩 겹친 모양. 정사각형 i 는 (u, v) 좌표에서 [i·h, i·h + s]² (h = s/2).
   * 화면에서는 45° 돌려 마름모로 그린다. 각 변을 반으로 나눈 조각 8개 중 다른 정사각형 안에 들어가는 것은
   * 점선, 나머지는 굵은 선. 돌려주는 값: [{a: [u, v], b: [u, v], bold}]
   */
  function chainEdges(k, s) {
    var h = s / 2;
    var out = [];
    function inside(u, v, j) {
      var lo = j * h;
      return u > lo + 1e-9 && u < lo + s - 1e-9 && v > lo + 1e-9 && v < lo + s - 1e-9;
    }
    for (var i = 0; i < k; i++) {
      var o = i * h;
      var corners = [[o, o], [o + s, o], [o + s, o + s], [o, o + s]];
      for (var c = 0; c < 4; c++) {
        var p = corners[c];
        var q = corners[(c + 1) % 4];
        var m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        [[p, m], [m, q]].forEach(function (seg) {
          var mu = (seg[0][0] + seg[1][0]) / 2;
          var mv = (seg[0][1] + seg[1][1]) / 2;
          var hidden = false;
          for (var j = 0; j < k; j++) if (j !== i && inside(mu, mv, j)) hidden = true;
          out.push({ a: seg[0], b: seg[1], bold: !hidden });
        });
      }
    }
    return out;
  }

  // ------------------------------------------------------------------ 말

  /** 수 뒤 조사: 8은, 9는 (한자어로 읽는 끝자리) */
  function numJ(n, pair) {
    return n + ('013678'.indexOf(String(n).slice(-1)) >= 0 ? pair.charAt(0) : pair.charAt(1));
  }

  function sum4(a, b) { return a + ' + ' + b + ' + ' + a + ' + ' + b + ' = ' + 2 * (a + b); }

  // ------------------------------------------------------------------ 문제

  function make(kind, p) {
    var q = { kind: kind };
    Object.keys(p).forEach(function (k) { q[k] = p[k]; });
    var A = {};
    switch (kind) {
      case 'grid':
        q.k = Math.min(q.m, q.n);
        q.side = q.k * q.s;
        A.k = q.k; A.side = q.side; A.ans = 4 * q.side;
        break;
      case 'fold':
        q.w = q.W - q.H;
        A.sq = q.H; A.w = q.w; A.ans = 2 * (q.w + q.H);
        break;
      case 'cut':
        q.side = q.a * q.pieces;
        q.Pr = 2 * (q.a + q.side);
        A.a = q.a; A.side = q.side; A.ans = 4 * q.side;
        break;
      case 'wire':
        q.wire = 4 * q.sq;
        q.sum = 2 * q.sq;
        q.short = (q.sum - q.d) / 2;
        q.long = q.short + q.d;
        A.wire = q.wire; A.sum = q.sum;
        A.w = q.tall ? q.short : q.long;
        A.h = q.tall ? q.long : q.short;
        break;
      case 'tiles':
        q.label = TILE_MULT[q.which] * q.t;
        A.t = q.t; A.big = 5 * q.t; A.wid = 8 * q.t; A.ans = 26 * q.t;
        break;
      case 'chain':
        q.cnt = 2 * q.k + 2;
        q.P = q.cnt * q.s;
        A.cnt = q.cnt; A.ans = q.ask === 's' ? q.s : q.P;
        break;
    }
    q.answer = A;
    q.ans = A.ans;
    return q;
  }

  function generate(kind, rng) {
    rng = rng || Math.random;
    switch (kind) {
      case 'grid':
        if (rng() < 0.6) { var n = randInt(rng, 2, 6); return make('grid', { s: randInt(rng, 3, 20), m: n, n: n }); }
        for (;;) {
          var m = randInt(rng, 2, 7);
          var r = randInt(rng, 2, 7);
          if (m !== r) return make('grid', { s: randInt(rng, 2, 12), m: m, n: r });
        }
      case 'fold': {
        var H = randInt(rng, 3, 12);
        var w = randInt(rng, 2, Math.min(H + 3, 10));
        if (w === H) w = w > 2 ? w - 1 : w + 1;
        return make('fold', { H: H, W: H + w });
      }
      case 'cut': {
        var pieces = rng() < 0.7 ? 2 : 3;
        return make('cut', { a: randInt(rng, 2, pieces === 2 ? 12 : 9), pieces: pieces });
      }
      case 'wire':
        for (;;) {
          var sq = randInt(rng, 5, 20);
          var d = 2 * randInt(rng, 1, 4);
          if (sq - d / 2 >= 2) return make('wire', { sq: sq, d: d, tall: rng() < 0.6 });
        }
      case 'tiles':
        return make('tiles', { t: randInt(rng, 1, 5), which: pick(rng, ['mid', 'mid', 'tiny', 'right', 'big']) });
      default:
        return make('chain', { k: randInt(rng, 2, 5), s: 2 * randInt(rng, 2, 15), ask: rng() < 0.7 ? 's' : 'P' });
    }
  }

  /** 학습지 그대로 */
  function worksheet(kind) {
    switch (kind) {
      case 'grid': return make('grid', { s: 18, m: 5, n: 5 });
      case 'fold': return make('fold', { H: 6, W: 9 });
      case 'cut': return make('cut', { a: 3, pieces: 2 });
      case 'wire': return make('wire', { sq: 9, d: 4, tall: true });
      case 'tiles': return make('tiles', { t: 2, which: 'mid' });
      default: return make('chain', { k: 4, s: 20, ask: 's' });
    }
  }

  // ------------------------------------------------------------------ 글

  function questionText(q) {
    switch (q.kind) {
      case 'grid':
        if (q.m === q.n) {
          return '한 변이 ' + q.s + ' cm인 정사각형 ' + q.m * q.n + '개를 겹치지 않게 이어 붙여서 큰 정사각형을 만들었습니다. ' +
            '이 도형에서 찾을 수 있는 가장 큰 정사각형의 둘레는 몇 cm일까요?';
        }
        return '한 변이 ' + q.s + ' cm인 정사각형을 가로로 ' + q.m + '개, 세로로 ' + q.n + '개 겹치지 않게 이어 붙여서 직사각형을 만들었습니다. ' +
          '이 도형에서 찾을 수 있는 가장 큰 정사각형의 둘레는 몇 cm일까요?';
      case 'fold':
        return '다음과 같이 직사각형 모양의 종이를 접었을 때 만들어진 사각형 ㅁㅂㄷㄹ의 네 변의 길이의 합은 몇 cm일까요?';
      case 'cut':
        return '다음과 같이 정사각형을 모양과 크기가 같은 ' + q.pieces + '개의 직사각형으로 잘랐습니다. 잘라진 직사각형 한 개의 둘레가 ' +
          q.Pr + ' cm일 때 자르기 전 정사각형의 둘레는 몇 cm일까요?';
      case 'wire':
        return '철사를 겹치지 않게 사용하여 ' + (q.tall ? '세로가 가로보다' : '가로가 세로보다') + ' ' + q.d +
          ' cm 더 긴 직사각형을 만들었습니다. 이 철사를 펴서 모두 사용하여 정사각형 한 개를 만들었더니 한 변이 ' + q.sq +
          ' cm가 되었습니다. 처음에 만든 직사각형의 가로와 세로는 각각 몇 cm일까요?';
      case 'tiles':
        return '다음은 여러 가지 크기의 정사각형을 겹치지 않게 이어 붙인 것입니다. 가장 큰 직사각형의 네 변의 길이의 합은 몇 cm일까요?';
      default:
        if (q.ask === 's') {
          return '크기가 같은 정사각형 ' + q.k + '개를 겹쳐 놓은 것입니다. 이 도형에서 굵은 선의 길이가 ' + q.P +
            ' cm일 때 정사각형의 한 변은 몇 cm일까요?';
        }
        return '한 변이 ' + q.s + ' cm인 정사각형 ' + q.k + '개를 겹쳐 놓았을 때, 굵은 선의 길이는 몇 cm일까요?';
    }
  }

  /** 빈칸 줄. 글자는 문자열, 빈칸은 {input, unit}. guided 면 중간 단계 칸까지 */
  function lines(q, guided) {
    var cm = { unit: 'cm' };
    function box(key, unit) { return { input: key, unit: unit || cm.unit }; }
    if (q.kind === 'wire') {
      var tail = [['가로: ', box('w'), '   세로: ', box('h')]];
      if (!guided) return tail;
      return [['철사의 길이: ', box('wire')], ['가로 + 세로: ', box('sum')]].concat(tail);
    }
    var last = q.kind === 'chain' && q.ask === 's' ? '한 변: '
      : q.kind === 'chain' ? '굵은 선: '
        : q.kind === 'fold' || q.kind === 'tiles' ? '네 변의 합: ' : '둘레: ';
    var end = [[last, box('ans')]];
    if (!guided) return end;
    switch (q.kind) {
      case 'grid':
        return [['가장 큰 정사각형의 한 줄에 놓인 정사각형: ', box('k', '개')], ['가장 큰 정사각형의 한 변: ', box('side')]].concat(end);
      case 'fold':
        return [['ㄴㅂ: ', box('sq')], ['ㅂㄷ: ', box('w')]].concat(end);
      case 'cut':
        return [['직사각형의 짧은 변: ', box('a')], ['정사각형의 한 변: ', box('side')]].concat(end);
      case 'tiles':
        return [['가장 작은 정사각형의 한 변: ', box('t')], ['가장 큰 정사각형의 한 변: ', box('big')],
          ['가장 큰 직사각형의 가로: ', box('wid')]].concat(end);
      default:
        return [['굵은 선은 정사각형의 한 변 몇 개만큼? ', box('cnt', '개')]].concat(end);
    }
  }

  function inputKeys(q, guided) {
    return [].concat.apply([], lines(q, guided)).filter(function (t) { return typeof t !== 'string'; }).map(function (t) { return t.input; });
  }

  /** 풀이 줄. 마지막 줄 끝은 답 + 단위 */
  function solutionLines(q) {
    switch (q.kind) {
      case 'grid': {
        var first = q.m === q.n
          ? q.m * q.n + '개 = ' + q.m + ' × ' + q.m + ' → 한 줄에 ' + q.m + '개씩 ' + q.m + '줄, 가장 큰 정사각형은 전체 모양'
          : '가로 ' + q.m + '개, 세로 ' + q.n + '개 → 짧은 쪽에 맞춰 ' + q.k + '개씩 ' + q.k + '줄이 가장 큰 정사각형';
        return [first, '가장 큰 정사각형의 한 변 = ' + q.s + ' × ' + q.k + ' = ' + q.side + ' cm',
          '둘레 = ' + q.side + ' × 4 = ' + q.ans + ' cm'];
      }
      case 'fold':
        return [
          '접힌 삼각형 ㄴㅂㅁ은 정사각형의 반 → ㄴㅂ = ㄱㄴ = ' + q.H + ' cm',
          'ㅂㄷ = ' + q.W + ' − ' + q.H + ' = ' + q.w + ' cm, ㅁㅂ = ㄷㄹ = ' + q.H + ' cm',
          '네 변의 합 = ' + sum4(q.w, q.H) + ' cm'
        ];
      case 'cut': {
        var n = 2 * (q.pieces + 1);
        return [
          '직사각형의 긴 변 = 짧은 변 ' + q.pieces + '개 → 둘레 = 짧은 변 ' + n + '개',
          n + ' × □ = ' + q.Pr + ' → 짧은 변 = ' + q.a + ' cm',
          '정사각형의 한 변 = ' + q.a + ' × ' + q.pieces + ' = ' + q.side + ' cm',
          '둘레 = ' + q.side + ' × 4 = ' + q.ans + ' cm'
        ];
      }
      case 'wire':
        return [
          '철사 = 정사각형의 둘레 = ' + q.sq + ' × 4 = ' + q.wire + ' cm',
          '가로 + 세로 = 둘레의 반 = ' + q.sum + ' cm',
          '짧은 변 + 짧은 변 = ' + q.sum + ' − ' + q.d + ' = ' + (q.sum - q.d) + ' → 짧은 변 = ' + q.short + ' cm',
          '긴 변 = ' + q.short + ' + ' + q.d + ' = ' + q.long + ' cm',
          '가로 ' + q.answer.w + ' cm, 세로 ' + q.answer.h + ' cm'
        ];
      case 'tiles': {
        var mult = TILE_MULT[q.which];
        return [
          '가장 작은 정사각형의 한 변을 ★이라 하면: 둘째로 작은 것 = ★ 2개, 오른쪽 아래 = ★ 3개, 가장 큰 것 = ★ 2개 + ★ 3개 = ★ 5개',
          mult === 1 ? '★ = ' + q.t + ' cm' : q.label + ' cm는 ★ ' + mult + '개 → ' + mult + ' × ★ = ' + q.label + ' → ★ = ' + q.t + ' cm',
          '가장 큰 직사각형: 가로 = ★ 8개 = ' + 8 * q.t + ' cm, 세로 = ★ 5개 = ' + 5 * q.t + ' cm',
          '네 변의 합 = ' + sum4(8 * q.t, 5 * q.t) + ' cm'
        ];
      }
      default: {
        var out = [
          '정사각형 하나의 둘레는 한 변의 반짜리 조각 8개',
          '겹친 곳 ' + (q.k - 1) + '군데마다 4조각이 안으로 들어가요 → ' + 8 * q.k + ' − ' + 4 * (q.k - 1) + ' = ' +
            (4 * q.k + 4) + '조각 = 한 변 ' + q.cnt + '개'
        ];
        out.push(q.ask === 's'
          ? q.cnt + ' × □ = ' + q.P + ' → 한 변 = ' + q.s + ' cm'
          : '굵은 선 = ' + q.s + ' × ' + q.cnt + ' = ' + q.P + ' cm');
        return out;
      }
    }
  }

  // ------------------------------------------------------------------ 채점

  function parseNum(text) {
    var s = String(text == null ? '' : text)
      .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[\s,]+/g, '')
      .replace(/(cm|개)$/, '');
    if (!s) return { error: 'empty' };
    if (!/^\d{1,4}$/.test(s)) return { error: 'format' };
    return { value: Number(s) };
  }

  /** 마지막 답의 흔한 실수 */
  function diagnose(q, value) {
    var v = value.ans;
    switch (q.kind) {
      case 'grid':
        if (v === 4 * q.s) return 'oneSquare';
        if (v === q.side) return 'sideOnly';
        if (v === 4 * q.s * q.m * q.n) return 'allSquares';
        if (q.m !== q.n && v === 2 * (q.m + q.n) * q.s) return 'wholeRect';
        if (q.m !== q.n && v === 4 * Math.max(q.m, q.n) * q.s) return 'longer';
        return null;
      case 'fold':
        if (v === 2 * (q.W + q.H)) return 'original';
        if (v === 4 * q.H) return 'foldedSquare';
        if (v === 4 * q.w) return 'smallSquare';
        if (v === q.w + q.H) return 'twoSides';
        return null;
      case 'cut':
        if (v === q.Pr * q.pieces) return 'addedRects';
        if (v === q.Pr) return 'gaveRect';
        if (v === q.side) return 'sideOnly';
        if (v === 4 * q.a) return 'shortSquare';
        return null;
      case 'wire': {
        if (value.w === q.answer.h && value.h === q.answer.w) return 'swapped';
        var sh = q.tall ? value.w : value.h;
        var lg = q.tall ? value.h : value.w;
        if (sh === q.sq - q.d && lg === q.sq) return 'fullDiff';
        if (lg - sh === q.d && sh + lg === q.wire) return 'notHalved';
        if (lg - sh === q.d) return 'sumWrong';
        if (sh + lg === q.sum) return 'diffWrong';
        if (value.w === q.sq || value.h === q.sq) return 'gaveSquare';
        return null;
      }
      case 'tiles':
        if (v === 20 * q.t) return 'bigSquare';
        if (v === 48 * q.t) return 'allSquares';
        if (q.which !== 'tiny' && v === 26 * q.label) return 'labelAsTiny';
        if (v === 13 * q.t) return 'twoSides';
        return null;
      default:
        if (q.ask === 's') {
          if (v * 4 * q.k === q.P) return 'noOverlap';
          if (v * 4 === q.P) return 'oneSquare';
          if (v * (4 * q.k + 4) === q.P) return 'halves';
          return null;
        }
        if (v === 4 * q.k * q.s) return 'noOverlap';
        if (v === (4 * q.k + 4) * q.s) return 'halves';
        if (v === 4 * q.s) return 'oneSquare';
        return null;
    }
  }

  /**
   * 채점. value 는 빈칸 키 → 수.
   * 돌려주는 값: {correct, ok, mistake, step}. step 은 처음 틀린 칸. 마지막 답 칸이 틀렸으면 diagnose 로 진단.
   */
  function grade(q, value, guided) {
    var ok = {};
    var keys = inputKeys(q, guided);
    keys.forEach(function (k) { ok[k] = value[k] === q.answer[k]; });
    if (keys.every(function (k) { return ok[k]; })) return { correct: true, ok: ok, mistake: null };
    var step = keys.filter(function (k) { return !ok[k]; })[0];
    var final = step === 'ans' || step === 'w' || step === 'h';
    var mistake = final ? diagnose(q, value) : null;
    if (!mistake && step !== 'w' && step !== 'h' && [1, 2, 10].indexOf(Math.abs(value[step] - q.answer[step])) >= 0) mistake = 'calc';
    return { correct: false, ok: ok, mistake: mistake, step: step };
  }

  /** 실수마다 짚어 주는 말 */
  function mistakeText(q, mistake) {
    switch (mistake) {
      case 'oneSquare': return q.kind === 'chain' ? '정사각형 하나의 둘레로 생각했어요. 굵은 선은 여러 개를 이어요.' : '그건 작은 정사각형 하나의 둘레예요.';
      case 'sideOnly': return '그건 한 변이에요. 둘레는 네 변의 합이에요.';
      case 'allSquares': return '작은 정사각형의 둘레를 다 더하면 붙은 변까지 세게 돼요. 바깥 테두리만 재요.';
      case 'wholeRect': return '그건 전체 직사각형의 둘레예요. 그 안에서 가장 큰 정사각형을 찾아요.';
      case 'longer': return '긴 쪽에 맞추면 정사각형이 직사각형 밖으로 나가요. 짧은 쪽에 맞춰요.';
      case 'original': return '그건 접기 전 종이의 둘레예요. 묻는 건 사각형 ㅁㅂㄷㄹ이에요.';
      case 'foldedSquare': return '접힌 부분까지의 정사각형 둘레예요. 남은 사각형 ㅁㅂㄷㄹ만 재요.';
      case 'smallSquare': return 'ㅁㅂㄷㄹ은 정사각형이 아니에요. 세로는 종이의 세로와 같아요.';
      case 'twoSides': return '두 변만 더했어요. 네 변을 모두 더해요.';
      case 'addedRects': return '직사각형들의 둘레를 더하면 자른 선까지 세게 돼요.';
      case 'gaveRect': return '그건 직사각형 한 개의 둘레예요.';
      case 'shortSquare': return '짧은 변으로 정사각형을 만들었어요. 정사각형의 한 변은 짧은 변 ' + q.pieces + '개예요.';
      case 'swapped': return '가로와 세로가 바뀌었어요. ' + (q.tall ? '세로' : '가로') + '가 더 길어요.';
      case 'fullDiff': return '한쪽에서만 ' + q.d + ' cm를 빼면 둘레가 줄어요. 합을 먼저 구하고 차를 나눠요.';
      case 'notHalved': return '가로 + 세로는 철사의 반이에요. 직사각형에는 가로와 세로가 두 번씩 있어요.';
      case 'sumWrong': return '차는 맞아요. 가로 + 세로가 ' + q.sum + ' cm인지 확인해요.';
      case 'diffWrong': return '합은 맞아요. 두 변의 차가 ' + q.d + ' cm인지 확인해요.';
      case 'gaveSquare': return q.sq + ' cm는 정사각형의 한 변이에요.';
      case 'bigSquare': return '그건 가장 큰 정사각형의 둘레예요. 묻는 건 전체 직사각형이에요.';
      case 'labelAsTiny': return q.label + ' cm는 가장 작은 정사각형이 아니에요.';
      case 'noOverlap': return '겹친 부분을 빼지 않았어요. 겹친 곳의 선은 굵은 선이 아니에요.';
      case 'halves': return '반짜리 조각을 한 변으로 셌어요. 조각 2개가 한 변이에요.';
      case 'calc': return '방법은 맞아요. 계산을 다시 살펴보세요.';
      default: return '그림에서 각 길이가 무엇과 같은지 먼저 찾아보세요.';
    }
  }

  return {
    KINDS: KINDS,
    TILES: TILES,
    TILE_MULT: TILE_MULT,
    mulberry32: mulberry32,
    numJ: numJ,
    chainEdges: chainEdges,
    generate: generate,
    worksheet: worksheet,
    questionText: questionText,
    lines: lines,
    inputKeys: inputKeys,
    solutionLines: solutionLines,
    parseNum: parseNum,
    diagnose: diagnose,
    grade: grade,
    mistakeText: mistakeText
  };
});
