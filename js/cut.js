/**
 * cut.js
 *
 * 자른 도형의 수로 처음 직사각형의 변의 길이·둘레를 구하는 계산 부분 — 문제 만들기, 채점, 풀이 글, 그림.
 * DOM 은 건드리지 않는다.
 *
 * 학습지 (3. 나눗셈, 「자른 도형의 수로 처음 도형의 변의 길이를 구한다」):
 *   대표문제 7  가로 15 cm, 한 변 3 cm 정사각형 10개 → 가로 15 ÷ 3 = 5개, 세로 10 ÷ 5 = 2개, 세로 3 × 2 = 6 cm,
 *              둘레 15 + 6 + 15 + 6 = 42 cm (사진 속 아이는 첫 빈칸 5를 채웠다)
 *   7-1        가로 18 cm, 한 변 2 cm 정사각형 9개 → 가로 9개, 세로 1개 → 세로 2 cm
 *   7-2        세로 24 cm, 한 변 6 cm 정사각형 20개 → 세로 4개, 가로 5개 → 가로 30 cm, 둘레 108 cm
 *   7-3        가로 25 cm, 한 변 4 cm 정사각형 18개, 가로로 1 cm 남음 → 가로 24 ÷ 4 = 6개, 세로 3개 → 세로 12 cm,
 *              둘레 (25 + 12) × 2 = 74 cm (자른 24 cm 가 아니라 처음 가로 25 cm 로 둘레를 구한다)
 *   7-4        세로 28 cm, 똑같은 직사각형 28개(가로 7개 × 세로 4줄), 작은 직사각형 둘레 24 cm
 *              → 작은 세로 28 ÷ 4 = 7, 작은 가로 24 ÷ 2 − 7 = 5, 큰 가로 5 × 7 = 35 → 둘레 (35 + 28) × 2 = 126 cm
 *
 * 브라우저에서는 window.Cut, Node 에서는 module.exports 로 노출된다.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Cut = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // guide: 둘레, 차례로 (대표문제 7), side: 세로 구하기 (7-1), perim: 둘레 (7-2), rest: 남는 부분 (7-3), rect: 작은 직사각형 (7-4)
  var KINDS = ['guide', 'side', 'perim', 'rest', 'rect'];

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

  /**
   * s: 정사각형 한 변 (rect 는 작은 직사각형 가로 sw, 세로 sh), a: 가로 개수, b: 세로 개수, r: 가로로 남는 길이,
   * given: 'w' | 'h' (문제에 적힌 변), W·H: 처음 직사각형, n: 개수, ans
   */
  function make(kind, o) {
    var q = { kind: kind };
    Object.keys(o).forEach(function (k) { q[k] = o[k]; });
    q.n = q.a * q.b;
    if (kind === 'rect') {
      q.W = q.sw * q.a;
      q.H = q.sh * q.b;
      q.sp = (q.sw + q.sh) * 2;
      q.given = 'h';
    } else {
      q.r = q.r || 0;
      q.W = q.s * q.a + q.r;
      q.H = q.s * q.b;
      q.given = q.given || 'w';
    }
    q.P = (q.W + q.H) * 2;
    q.ans = kind === 'side' ? (q.given === 'w' ? q.H : q.W) : q.P;
    q.answer = kind === 'guide' ? { a: q.a, b: q.b, h: q.H, ans: q.P } : { ans: q.ans };
    return q;
  }

  function generate(kind, rng) {
    rng = rng || Math.random;
    for (var tries = 0; tries < 2000; tries++) {
      var s = randInt(rng, 2, 9), a = randInt(rng, 2, 8), b = randInt(rng, 2, 5);
      switch (kind) {
        case 'side':
          b = randInt(rng, 1, 4);
          if (a * b > 32 || s * a > 60) continue;
          return make('side', { s: s, a: a, b: b, given: rng() < 0.7 ? 'w' : 'h' });
        case 'rest': {
          s = randInt(rng, 3, 9);
          var r = randInt(rng, 1, s - 1);
          if (a * b > 32 || s * a + r > 70) continue;
          return make('rest', { s: s, a: a, b: b, r: r });
        }
        case 'rect': {
          var sw = randInt(rng, 2, 9), sh = randInt(rng, 2, 9);
          a = randInt(rng, 3, 8); b = randInt(rng, 2, 5);
          if (sw === sh || a * b > 40 || sh * b > 50) continue;
          return make('rect', { sw: sw, sh: sh, a: a, b: b });
        }
        default:
          if (a === b || a * b > 32 || s * a > 60 || s * b > 50) continue;
          return make(kind, { s: s, a: a, b: b, given: kind === 'perim' && rng() < 0.5 ? 'h' : 'w' });
      }
    }
    throw new Error('generate: ' + kind);
  }

  var SHEETS = {
    guide: function () { return make('guide', { s: 3, a: 5, b: 2 }); },
    side: function () { return make('side', { s: 2, a: 9, b: 1 }); },
    perim: function () { return make('perim', { s: 6, a: 5, b: 4, given: 'h' }); },
    rest: function () { return make('rest', { s: 4, a: 6, b: 3, r: 1 }); },
    rect: function () { return make('rect', { sw: 5, sh: 7, a: 7, b: 4 }); }
  };

  function worksheet(kind) { return SHEETS[kind](); }

  // ------------------------------------------------------------------ 글

  function givenText(q) { return q.given === 'w' ? '가로가 ' + q.W + ' cm인' : '세로가 ' + q.H + ' cm인'; }

  function questionText(q) {
    if (q.kind === 'rect') {
      return '그림과 같이 직사각형 모양의 종이를 모양과 크기가 같은 직사각형 ' + q.n + '개로 나누었습니다. ' +
        '나누어진 작은 직사각형 한 개의 둘레가 ' + q.sp + ' cm일 때 처음 직사각형 모양 종이의 둘레는 몇 cm일까요?';
    }
    if (q.kind === 'rest') {
      return '가로가 ' + q.W + ' cm인 직사각형 모양의 종이를 한 변이 ' + q.s + ' cm인 정사각형 모양으로 똑같이 잘랐더니 가로로 ' + q.r +
        ' cm가 남고 정사각형은 모두 ' + q.n + '개가 되었습니다. 종이를 자르기 전 직사각형의 둘레는 몇 cm일까요?';
    }
    var head = givenText(q) + ' 직사각형 모양의 종이를 한 변이 ' + q.s + ' cm인 정사각형 모양으로 남김없이 잘랐더니 모두 ' + q.n + '개가 되었습니다. ';
    if (q.kind === 'side') return head + '종이를 자르기 전 직사각형의 ' + (q.given === 'w' ? '세로' : '가로') + '는 몇 cm일까요?';
    return head + '종이를 자르기 전 직사각형의 둘레는 몇 cm일까요?';
  }

  function prompt(q) {
    if (q.kind === 'guide') return '빈칸을 차례로 채워 보세요';
    if (q.kind === 'side') return (q.given === 'w' ? '세로' : '가로') + '의 길이를 써 보세요';
    return '처음 직사각형의 둘레를 써 보세요';
  }

  function guided(q) { return q.kind === 'guide'; }

  function lines(q) {
    if (q.kind === 'guide') {
      return [
        ['가로에 만들어지는 정사각형: ' + q.W + ' ÷ ' + q.s + ' = ', { input: 'a', unit: '개' }],
        ['세로에 만들어지는 정사각형: ' + q.n + ' ÷ (가로의 개수) = ', { input: 'b', unit: '개' }],
        ['직사각형의 세로: ' + q.s + ' × (세로의 개수) = ', { input: 'h', unit: 'cm' }],
        ['둘레: ' + q.W + ' + (세로) + ' + q.W + ' + (세로) = ', { input: 'ans', unit: 'cm' }]
      ];
    }
    return [[{ input: 'ans', unit: 'cm' }]];
  }

  function inputKeys(q) {
    return [].concat.apply([], lines(q)).filter(function (t) { return typeof t !== 'string'; }).map(function (t) { return t.input; });
  }

  function answerText(q) { return q.ans + ' cm'; }

  function solutionLines(q) {
    if (q.kind === 'rect') {
      return [
        '그림에서 작은 직사각형은 가로로 ' + q.a + '개, 세로로 ' + q.b + '줄',
        '작은 직사각형의 세로: ' + q.H + ' ÷ ' + q.b + ' = ' + q.sh + ' (cm)',
        '작은 직사각형의 가로 + 세로 = ' + q.sp + ' ÷ 2 = ' + (q.sp / 2) + ' → 가로: ' + (q.sp / 2) + ' − ' + q.sh + ' = ' + q.sw + ' (cm)',
        '처음 직사각형의 가로: ' + q.sw + ' × ' + q.a + ' = ' + q.W + ' (cm)',
        '둘레: (' + q.W + ' + ' + q.H + ') × 2 = ' + q.P + ' (cm)'
      ];
    }
    var out = [];
    if (q.kind === 'rest') {
      out.push('남는 ' + q.r + ' cm를 빼면 ' + q.W + ' − ' + q.r + ' = ' + (q.W - q.r) + ' → 가로에 ' + (q.W - q.r) + ' ÷ ' + q.s + ' = ' + q.a + '(개)');
    } else if (q.given === 'w') {
      out.push('가로에 만들어지는 정사각형: ' + q.W + ' ÷ ' + q.s + ' = ' + q.a + '(개)');
    } else {
      out.push('세로에 만들어지는 정사각형: ' + q.H + ' ÷ ' + q.s + ' = ' + q.b + '(개)');
    }
    if (q.given === 'w') {
      out.push('세로에 만들어지는 정사각형: ' + q.n + ' ÷ ' + q.a + ' = ' + q.b + '(개)');
      out.push('세로: ' + q.s + ' × ' + q.b + ' = ' + q.H + ' (cm)');
    } else {
      out.push('가로에 만들어지는 정사각형: ' + q.n + ' ÷ ' + q.b + ' = ' + q.a + '(개)');
      out.push('가로: ' + q.s + ' × ' + q.a + ' = ' + q.W + ' (cm)');
    }
    if (q.kind !== 'side') {
      out.push('둘레: ' + q.W + ' + ' + q.H + ' + ' + q.W + ' + ' + q.H + ' = ' + q.P + ' (cm)');
    }
    return out;
  }

  function hint(q) {
    if (q.kind === 'rect') {
      return '그림에서 세로로 몇 줄인지 세어 작은 직사각형의 세로를 구해요(' + q.H + ' ÷ 줄 수). 작은 직사각형의 둘레 ÷ 2 = 가로 + 세로.';
    }
    if (q.kind === 'rest') {
      return '남는 ' + q.r + ' cm를 빼고 가로에 정사각형이 몇 개인지 구해요. 둘레는 자르기 전 종이, 곧 가로 ' + q.W + ' cm로 구해요.';
    }
    var known = q.given === 'w' ? '가로' : '세로', other = q.given === 'w' ? '세로' : '가로';
    return known + '에 정사각형이 몇 개 들어가는지 먼저 구해요(' + (q.given === 'w' ? q.W : q.H) + ' ÷ ' + q.s + '). 모두 ' + q.n + '개이니 ' +
      other + '에는 ' + q.n + ' ÷ (' + known + '의 개수)개, ' + other + '의 길이는 ' + q.s + ' × (그 개수).';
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

  /** 둘레 칸이 틀린 까닭 */
  function perimMistake(q, v) {
    var W = q.W, H = q.H;
    if (v === W + H) return 'half';
    if (v === W * 2 + H || v === W + H * 2) return 'missSide';
    if (v === W * H) return 'area';
    if (q.kind === 'rest' && v === (W - q.r + H) * 2) return 'usedCut';
    if (q.kind === 'rect') {
      if (v === (q.sh * q.a + H) * 2) return 'square';
      if (v === q.sp * q.n || v === q.sp * q.a) return 'addSmall';
      if (v === (q.sh * q.a + q.sw * q.b) * 2) return 'swapSmall';
    } else if (v === q.s * 4 * q.n) return 'addSmall';
    if (v === W || v === H) return 'oneSide';
    return Math.abs(v - q.ans) <= 4 ? 'calc' : null;
  }

  /**
   * 채점. value 는 빈칸 키 → 수.
   * 돌려주는 값: {correct, ok, mistake, step}
   *   gaveCount (길이 대신 개수), lineUp (모두 한 줄로), half (가로 + 세로만), missSide (세 변만), area (넓이),
   *   usedCut (남는 부분을 빼고 둘레 — 7-3), square (작은 직사각형을 정사각형으로), swapSmall (작은 직사각형의 가로·세로 바꿈),
   *   addSmall (작은 도형의 둘레를 모두 더함), oneSide, calc, null
   */
  function grade(q, value) {
    var ok = {};
    var keys = inputKeys(q);
    var res = { correct: false, ok: ok, mistake: null, step: null };
    keys.forEach(function (k) { ok[k] = value[k] === q.answer[k]; });
    if (keys.every(function (k) { return ok[k]; })) { res.correct = true; return res; }
    var step = keys.filter(function (k) { return !ok[k]; })[0];
    var v = value[step];
    res.step = step;
    if (step === 'a' || step === 'b') res.mistake = step === 'b' && v === q.n - q.a ? 'subtract' : 'calc';
    else if (step === 'h') res.mistake = v === q.b ? 'gaveCount' : 'calc';
    else if (q.kind === 'side') {
      var other = q.given === 'w' ? q.b : q.a;
      res.mistake = v === other ? 'gaveCount' : v === q.s * q.n ? 'lineUp' : v === (q.given === 'w' ? q.W : q.H) ? 'oneSide' : Math.abs(v - q.ans) <= 2 ? 'calc' : null;
    } else res.mistake = perimMistake(q, v);
    return res;
  }

  function tip(q, value, res) {
    switch (res.mistake) {
      case 'gaveCount': return '정사각형의 개수예요. 길이는 한 변 ' + q.s + ' cm × (개수)예요.';
      case 'lineUp': return '정사각형을 모두 한 줄로 늘어놓은 길이예요. 가로에 몇 개 들어가는지부터 구해요.';
      case 'oneSide': return '이미 아는 변이에요. 다른 변의 길이를 구해요.';
      case 'half': return '가로 + 세로만 더했어요. 둘레는 네 변의 합: (가로 + 세로) × 2.';
      case 'missSide': return '변을 하나 빠뜨렸어요. 둘레는 네 변의 합이에요.';
      case 'area': return '가로 × 세로는 넓이예요. 둘레는 네 변의 길이를 더해요.';
      case 'usedCut': return '둘레는 자르기 전 종이로 구해요. 가로는 남은 ' + q.r + ' cm까지 넣어 ' + q.W + ' cm예요.';
      case 'square': return '작은 도형은 정사각형이 아니라 직사각형이에요. 가로 = 둘레 ÷ 2 − 세로.';
      case 'swapSmall': return '작은 직사각형의 가로와 세로가 바뀌었어요. 세로가 ' + q.b + '줄이니 세로는 ' + q.H + ' ÷ ' + q.b + '.';
      case 'addSmall': return '작은 도형의 둘레를 더하면 자른 선까지 들어가요. 처음 직사각형의 가로와 세로를 구해요.';
      case 'subtract': return '개수는 빼지 않고 나누어요: 모두 ' + q.n + '개 ÷ 가로의 개수.';
      case 'calc': return '방법은 맞아요. 계산을 다시 살펴보세요.';
      default: return '한 줄에 정사각형이 몇 개인지부터 구해 보세요.';
    }
  }

  // ------------------------------------------------------------------ 그림

  function text(x, y, s, cls) {
    return '<text x="' + x + '" y="' + y + '" text-anchor="middle" class="' + (cls || 'lb') + '">' + s + '</text>';
  }

  /** (x1, y1) → (x2, y2) 를 잇는 점선 호. (dx, dy) 쪽으로 볼록하다 (꼭대기는 그 절반만큼 떨어진다) */
  function arc(x1, y1, x2, y2, dx, dy) {
    var cx = (x1 + x2) / 2 + dx * 2, cy = (y1 + y2) / 2 + dy * 2;
    return '<path d="M' + x1 + ' ' + y1 + ' Q' + cx + ' ' + cy + ' ' + x2 + ' ' + y2 + '" class="arc"/>';
  }

  /**
   * SVG 그림. 처음 직사각형을 비율대로 그리고, 적힌 변에 길이를 단다.
   * 정사각형 문제는 학습지처럼 첫 정사각형만 점선으로, reveal 이면 모두. 작은 직사각형 문제는 처음부터 모두(학습지 그림).
   */
  function figure(q, reveal) {
    var maxW = 240, maxH = 140;
    var k = Math.min(maxW / q.W, maxH / q.H);
    var w = q.W * k, h = q.H * k;
    var X = 50 + (maxW - w) / 2, Y = 38;
    var Wsvg = 360, Hsvg = Y + h + (reveal ? 54 : 36);
    var out = ['<svg viewBox="0 0 ' + Wsvg + ' ' + Hsvg + '" class="fig" role="img" aria-label="직사각형 그림">'];
    out.push('<rect x="' + X + '" y="' + Y + '" width="' + w + '" height="' + h + '" class="paper"/>');
    var cw = (q.kind === 'rect' ? q.sw : q.s) * k, ch = (q.kind === 'rect' ? q.sh : q.s) * k;
    var all = reveal || q.kind === 'rect';
    var cells = [];
    for (var i = 0; i < q.a; i++) for (var j = 0; j < q.b; j++) if (all || (i === 0 && j === 0)) cells.push([i, j]);
    cells.forEach(function (c) {
      out.push('<rect x="' + (X + c[0] * cw) + '" y="' + (Y + c[1] * ch) + '" width="' + cw + '" height="' + ch + '" class="cell"/>');
    });
    if (q.kind === 'rest') {
      var rx = X + q.a * q.s * k;
      out.push('<rect x="' + rx + '" y="' + Y + '" width="' + (q.r * k) + '" height="' + h + '" class="left"/>');
      out.push(arc(rx, Y + h + 2, rx + q.r * k, Y + h + 2, 0, 9));
      out.push(text(rx + q.r * k / 2 + 10, Y + h + 26, q.r + ' cm', 'lb-d'));
    }
    // 길이 표시
    var showW = q.given === 'w' || reveal, showH = q.given === 'h' || reveal;
    // 길이마다 그 범위를 점선 호로 (위쪽 가로, 오른쪽 세로)
    if (showW) {
      out.push(arc(X, Y - 3, X + w, Y - 3, 0, -12));
      out.push(text(X + w / 2, Y - 19, q.W + ' cm', q.given === 'w' ? 'lb' : 'lb-a'));
    }
    if (showH) {
      out.push(arc(X + w + 3, Y, X + w + 3, Y + h, 12, 0));
      out.push('<text x="' + (X + w + 19) + '" y="' + (Y + h / 2 + 4) + '" class="' + (q.given === 'h' ? 'lb' : 'lb-a') + '">' + q.H + ' cm</text>');
    }
    if (!all) out.push(text(X + cw / 2, Y + ch / 2 + 4, q.s, 'lb-s'));
    if (reveal) {
      out.push(text(X + w / 2, Y + h + (q.kind === 'rest' ? 46 : 28), '가로 ' + q.a + '개 × 세로 ' + q.b + (q.kind === 'rect' ? '줄' : '개') + ' = ' + q.n + '개', 'cnt'));
    }
    out.push('</svg>');
    return out.join('');
  }

  return {
    KINDS: KINDS,
    mulberry32: mulberry32,
    generate: generate,
    worksheet: worksheet,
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
