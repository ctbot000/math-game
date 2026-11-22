/**
 * overlap.js
 *
 * 겹쳐진 사각형의 계산 부분 — 문제 만들기, 그림 배치, 채점, 풀이 글. DOM 은 건드리지 않는다.
 *
 * 직사각형 ㉮와 정사각형 ㉯가 겹쳐 있다 (학습지 대표문제 5, 5-1, 5-2, 5-3).
 *   대표문제 5: ㉮의 둘레 26 cm, 가로 8 cm, ㉮의 윗변에서 ㉯의 윗변까지 3 cm, ㉮의 아랫변에서 ㉯의 아랫변까지 4 cm
 *     → 8 + □ + 8 + □ = 26, □ + □ = 10, □ = 5 (㉮의 세로) → 겹쳐진 부분의 세로 5 − 3 = 2 → ㉯의 한 변 2 + 4 = 6 cm
 *   5-1: 둘레 32 cm, 가로 10 cm, 2 cm, 3 cm → ㉮의 세로 6, 겹쳐진 세로 4, ㉯의 한 변 7 cm
 *   5-3: ㉮의 둘레 28 cm, ㉯의 둘레 16 cm, ㉯가 ㉮ 밖으로 1 cm 나오고 ㉮의 왼쪽 변에서 ㉯까지 6 cm
 *     → ㉯의 한 변 4, 겹쳐진 가로 4 − 1 = 3, ㉮의 가로 6 + 3 = 9, □ + □ = 28 − 9 − 9 = 10 → ㉮의 세로 5 cm
 *   5-2: ㉮의 세로 = ㉯의 한 변, ㉮의 가로 = 세로의 2배. 기울어진 ㉯와 겹친 삼각형의 세 변의 합 12 cm,
 *     그림에 삼각형의 두 변 4 cm·5 cm, ㉯의 변이 ㉮ 밖으로 나온 부분 3 cm
 *     → 나머지 한 변 12 − 4 − 5 = 3, ㉯의 한 변 3 + 3 = 6 = ㉮의 세로, 가로 12, 둘레 6 + 12 + 6 + 12 = 36 cm
 *
 * 그림은 적힌 길이대로 그린다. 기울어진 ㉯와 겹친 삼각형은 ㉯의 꼭짓점이 직각이라, 세 변이 3·4·5 처럼
 * 맞는 수여야 맞게 그려진다 (TRIPLES).
 *
 * 브라우저에서는 window.Overlap, Node 에서는 module.exports 로 노출된다.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Overlap = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // sguided·side: ㉯의 한 변 (대표문제 5·5-1), hguided·height: ㉮의 세로 (5-3), tguided·tilt: 기울어진 ㉯ (5-2)
  var KINDS = ['sguided', 'side', 'hguided', 'height', 'tguided', 'tilt'];
  var FAMILY = { sguided: 'S', side: 'S', hguided: 'H', height: 'H', tguided: 'T', tilt: 'T' };

  // 겹친 삼각형의 세 변 [짧은 변, 긴 변, 가장 긴 변]. 가장 긴 변이 ㉮의 변 위에 놓인다.
  var TRIPLES = [[3, 4, 5], [6, 8, 10], [5, 12, 13]];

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

  // ------------------------------------------------------------------ 문제

  var NO_FLIP = { x: false, y: false };

  /** 그림 배율 (px/cm). 도형 전체가 가로 bw, 세로 bh cm 일 때 */
  function scaleFor(bw, bh) {
    return Math.max(12, Math.min(40, 400 / bw, 260 / bh));
  }

  /**
   * ㉯의 한 변 (대표문제 5·5-1). ㉮는 가로 W, 세로 H. ㉯의 윗변은 ㉮의 윗변에서 a 아래, ㉯의 아랫변은 ㉮의 아랫변에서 b 아래.
   * 겹쳐진 부분의 세로 h = H − a, ㉯의 한 변 S = h + b.
   */
  function makeS(kind, W, H, a, b, flip) {
    var h = H - a;
    var q = { kind: kind, fam: 'S', W: W, H: H, a: a, b: b, h: h, S: h + b, P: 2 * (W + H), flip: flip || NO_FLIP };
    q.ans = q.S;
    q.answer = kind === 'sguided' ? { twoH: 2 * H, H: H, h: h, ans: q.S } : { ans: q.S };
    return q;
  }

  // a = h 이면 「a + b」(겹친 부분을 빼먹은 답)가 정답과 같아지고, a = b 이면 ㉮의 세로가 곧 답이 된다. 둘 다 뺀다.
  function okS(W, H, a, b) {
    var h = H - a;
    var S = h + b;
    return H >= 3 && H < W && W + H <= 22 && a >= 1 && h >= 1 && a !== h && b >= 1 && b !== a &&
      S >= 3 && S <= 12 && S <= 2 * (W - 2);
  }

  /**
   * ㉮의 세로 (5-3). ㉯(한 변 S, 둘레 Q)가 ㉮의 오른쪽 변 밖으로 c 나오고, ㉮의 왼쪽 변에서 ㉯의 왼쪽 변까지 d.
   * 겹쳐진 부분의 가로 w = S − c, ㉮의 가로 W = d + w, 세로 H = 둘레의 반 − W.
   */
  function makeH(kind, S, c, d, H, flip) {
    var w = S - c;
    var W = d + w;
    var q = { kind: kind, fam: 'H', S: S, Q: 4 * S, c: c, d: d, w: w, W: W, H: H, P: 2 * (W + H), flip: flip || NO_FLIP };
    // 그림에서 ㉯의 윗변 자리 (㉮의 윗변에서 아래로). 겹쳐진 부분의 세로는 H − top.
    // ㉯가 ㉮ 밖으로 나온 두 띠(옆으로 c, 아래로 top + S − H) 중 하나는 ㉯ 글자가 들어갈 만큼 넓게.
    var top = Math.max(1, Math.round(H / 3), H - S + 1);
    while (top < H - 1 && Math.max(c, top + S - H) * scaleFor(W + c, top + S) < 30) top++;
    q.top = top;
    q.ans = H;
    q.answer = kind === 'hguided' ? { S: S, w: w, W: W, twoH: 2 * H, ans: H } : { ans: H };
    return q;
  }

  // 답이 ㉯의 한 변·겹쳐진 가로·주어진 길이와 같으면, 그 수를 그대로 쓴 답이 맞아 버린다.
  function okH(S, c, d, H) {
    var w = S - c;
    var W = d + w;
    return S >= 3 && S <= 9 && c >= 1 && w >= 1 && d >= 2 && H >= 2 && H < W && W + c <= 20 && W + H <= 25 &&
      [S, w, c, d].indexOf(H) < 0;
  }

  /**
   * 기울어진 ㉯ (5-2). 겹친 삼각형의 두 변 g(그림), r(그림, ㉮의 변 위), 나머지 한 변 x(구할 것),
   * ㉯의 변이 ㉮ 밖으로 나온 부분 o. ㉯의 한 변 S = x + o = ㉮의 세로, ㉮의 가로 = 세로의 m배.
   */
  function makeT(kind, x, g, r, o, m, flip) {
    var S = x + o;
    var q = { kind: kind, fam: 'T', x: x, g: g, r: r, o: o, S: S, m: m, W: m * S, H: S, T: x + g + r, flip: flip || NO_FLIP };
    q.ans = 2 * (S + m * S);
    q.answer = kind === 'tguided' ? { x: x, S: S, W: m * S, ans: q.ans } : { ans: q.ans };
    return q;
  }

  // r 은 ㉮의 세로(= S) 위에 놓이니 S 보다 짧아야 하고, 3배일 때는 구구단 안에서.
  function okT(x, r, o, m) {
    var S = x + o;
    return o >= 1 && S >= r + 1 && S <= (m === 2 ? 14 : 9);
  }

  /** 학습지 문제. 없는 단계(차례로 ㉮의 세로·삼각형)는 null */
  function worksheet(kind) {
    switch (kind) {
      case 'sguided': return makeS('sguided', 8, 5, 3, 4);       // 대표문제 5
      case 'side': return makeS('side', 10, 6, 2, 3);            // 5-1
      case 'height': return makeH('height', 4, 1, 6, 5);         // 5-3
      case 'tilt': return makeT('tilt', 3, 4, 5, 3, 2);          // 5-2
      default: return null;
    }
  }

  function generate(kind, rng) {
    rng = rng || Math.random;
    var fam = FAMILY[kind];
    for (;;) {
      if (fam === 'S') {
        var W = randInt(rng, 6, 13);
        var H = randInt(rng, 3, Math.min(W - 1, 22 - W));
        var a = randInt(rng, 1, H - 1);
        var b = randInt(rng, 1, 7);
        if (okS(W, H, a, b)) return makeS(kind, W, H, a, b, { x: rng() < 0.5, y: rng() < 0.3 });
      } else if (fam === 'H') {
        var S = randInt(rng, 3, 9);
        var c = randInt(rng, 1, Math.min(4, S - 1));
        var d = randInt(rng, 2, 9);
        var Hh = randInt(rng, 2, d + S - c - 1);
        if (okH(S, c, d, Hh)) return makeH(kind, S, c, d, Hh, { x: rng() < 0.5, y: rng() < 0.3 });
      } else {
        var k = rng();
        var tr = TRIPLES[k < 0.6 ? 0 : k < 0.9 ? 1 : 2];
        var longX = rng() < 0.5;
        var m = rng() < 0.3 ? 3 : 2;
        var o = randInt(rng, 1, 8);
        var x = longX ? tr[1] : tr[0];
        if (okT(x, tr[2], o, m)) return makeT(kind, x, longX ? tr[0] : tr[1], tr[2], o, m, { x: rng() < 0.3, y: rng() < 0.5 });
      }
    }
  }

  // ------------------------------------------------------------------ 글

  function questionText(q) {
    var head = '직사각형 ㉮와 정사각형 ㉯가 다음과 같이 겹쳐져 있습니다. ';
    var tail = ' (단, 겹쳐진 모양은 직사각형입니다.)';
    if (q.fam === 'S') {
      return head + '직사각형 ㉮의 둘레가 ' + q.P + ' cm일 때 정사각형 ㉯의 한 변은 몇 cm일까요?' + tail;
    }
    if (q.fam === 'H') {
      return head + '직사각형 ㉮의 둘레가 ' + q.P + ' cm이고, 정사각형 ㉯의 둘레가 ' + q.Q +
        ' cm일 때 직사각형 ㉮의 세로는 몇 cm일까요?' + tail;
    }
    return '직사각형 ㉮의 세로와 정사각형 ㉯의 한 변의 길이가 같고, 직사각형 ㉮의 가로는 세로의 ' + q.m +
      '배입니다. 두 사각형이 겹쳐진 부분에 생긴 삼각형의 세 변의 길이의 합이 ' + q.T +
      ' cm일 때 직사각형 ㉮의 둘레는 몇 cm일까요?';
  }

  function isGuided(q) { return /guided$/.test(q.kind); }

  /** 빈칸 줄. 글자는 문자열, 빈칸은 {input, unit}. 빈칸이 없는 줄은 안내 줄 */
  function lines(q) {
    var cm = 'cm';
    if (q.kind === 'sguided') {
      return [
        ['직사각형 ㉮의 세로를 □ cm라 하면'],
        [q.W + ' + □ + ' + q.W + ' + □ = ' + q.P + '이니 □ + □ = ', { input: 'twoH' }],
        ['□ = ', { input: 'H', unit: cm }],
        ['겹쳐진 부분의 세로 = ㉮의 세로 − ' + q.a + ' = ', { input: 'h', unit: cm }],
        ['정사각형 ㉯의 한 변 = 겹쳐진 부분의 세로 + ' + q.b + ' = ', { input: 'ans', unit: cm }]
      ];
    }
    if (q.kind === 'hguided') {
      return [
        ['정사각형은 네 변의 길이가 같아요 — 한 변을 네 번 더하면 ' + q.Q + ' cm'],
        ['정사각형 ㉯의 한 변 = ', { input: 'S', unit: cm }],
        ['겹쳐진 부분의 가로 = ㉯의 한 변 − ' + q.c + ' = ', { input: 'w', unit: cm }],
        ['직사각형 ㉮의 가로 = ' + q.d + ' + 겹쳐진 부분의 가로 = ', { input: 'W', unit: cm }],
        ['㉮의 세로를 □ cm라 하면 (가로) + □ + (가로) + □ = ' + q.P],
        ['□ + □ = ', { input: 'twoH' }],
        ['□ = ', { input: 'ans', unit: cm }]
      ];
    }
    if (q.kind === 'tguided') {
      return [
        ['삼각형의 나머지 한 변 = ' + q.T + ' − ' + q.g + ' − ' + q.r + ' = ', { input: 'x', unit: cm }],
        ['정사각형 ㉯의 한 변 = 나머지 한 변 + ' + q.o + ' = ', { input: 'S', unit: cm }],
        ['㉮의 세로 = ㉯의 한 변이고, 가로는 세로의 ' + q.m + '배'],
        ['직사각형 ㉮의 가로 = ', { input: 'W', unit: cm }],
        ['직사각형 ㉮의 둘레 = ', { input: 'ans', unit: cm }]
      ];
    }
    var item = q.fam === 'S' ? '정사각형 ㉯의 한 변' : q.fam === 'H' ? '직사각형 ㉮의 세로' : '직사각형 ㉮의 둘레';
    return [[item + ': ', { input: 'ans', unit: cm }]];
  }

  function inputKeys(q) {
    return [].concat.apply([], lines(q)).filter(function (t) { return typeof t !== 'string'; }).map(function (t) { return t.input; });
  }

  /** 3 → '3 + 3', m 번 더하기 */
  function repeat(v, m) {
    var parts = [];
    for (var i = 0; i < m; i++) parts.push(v);
    return parts.join(' + ');
  }

  /** 세로 두 개(□ + □)를 구하고 반으로 */
  function heightLines(W, P, H) {
    return [
      '㉮의 세로를 □ cm라 하면 ' + W + ' + □ + ' + W + ' + □ = ' + P,
      '□ + □ = ' + P + ' − ' + W + ' − ' + W + ' = ' + 2 * H + '이니 □ = ' + H + ' cm'
    ];
  }

  /** 풀이 줄. 마지막 줄 끝은 「= 답 cm」 */
  function solutionLines(q) {
    if (q.fam === 'S') {
      return heightLines(q.W, q.P, q.H).concat([
        '겹쳐진 부분의 세로 = ' + q.H + ' − ' + q.a + ' = ' + q.h + ' cm',
        '㉯의 한 변 = ' + q.h + ' + ' + q.b + ' = ' + q.S + ' cm'
      ]);
    }
    if (q.fam === 'H') {
      return [
        '㉯의 한 변: ' + repeat(q.S, 4) + ' = ' + q.Q + '이니 ' + q.S + ' cm',
        '겹쳐진 부분의 가로 = ' + q.S + ' − ' + q.c + ' = ' + q.w + ' cm',
        '㉮의 가로 = ' + q.d + ' + ' + q.w + ' = ' + q.W + ' cm'
      ].concat(heightLines(q.W, q.P, q.H));
    }
    return [
      '삼각형의 나머지 한 변 = ' + q.T + ' − ' + q.g + ' − ' + q.r + ' = ' + q.x + ' cm',
      '㉯의 한 변 = ' + q.x + ' + ' + q.o + ' = ' + q.S + ' cm = ㉮의 세로',
      '㉮의 가로 = ' + repeat(q.S, q.m) + ' = ' + q.W + ' cm',
      '㉮의 둘레 = ' + q.S + ' + ' + q.W + ' + ' + q.S + ' + ' + q.W + ' = ' + q.ans + ' cm'
    ];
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

  /**
   * 틀린 방법으로 나오는 값 → 실수 이름. 앞에 있는 것이 먼저. 정답과 같은 값은 grade 가 건너뛴다.
   * key 는 빈칸 이름 (ans 는 마지막 답).
   */
  function suspects(q, key) {
    var out = [];
    function add(v, name) { if (v > 0 && Math.round(v) === v) out.push([v, name]); }
    if (q.fam === 'S') {
      var lowAB = function (H) { return H - q.a + q.b; };   // ㉮의 세로를 H 로 잘못 구했을 때의 답
      if (key === 'twoH') { add(q.H, 'gaveOne'); add(q.P - q.W, 'oneWidth'); add(q.P / 2, 'halfOnly'); }
      if (key === 'H') { add(2 * q.H, 'notHalved'); add(q.W + q.H, 'forgotWidth'); add((q.P - q.W) / 2, 'oneWidth'); }
      if (key === 'h') { add(q.H + q.a, 'addedTop'); add(q.a, 'gaveTop'); }
      if (key === 'ans') {
        add(q.H, 'gaveHeight');
        add(q.h, 'gaveOverlap');
        add(q.a + q.b, 'addedLabels');
        add(q.H + q.b, 'forgotTop');
        add(lowAB(2 * q.H), 'notHalved');
        add(lowAB(q.W + q.H), 'forgotWidth');
        add(lowAB((q.P - q.W) / 2), 'oneWidth');
        add(q.W - q.a + q.b, 'usedWidth');
      }
    } else if (q.fam === 'H') {
      var half = q.P / 2;
      if (key === 'S') { add(q.Q / 2, 'squareHalved'); add(q.Q, 'squarePerimeter'); }
      if (key === 'w') { add(q.S + q.c, 'addedRight'); add(q.S, 'forgotRight'); }
      if (key === 'W') { add(q.d + q.S, 'forgotRight'); add(q.d, 'forgotOverlap'); }
      if (key === 'twoH') { add(q.H, 'gaveOne'); add(q.P - q.W, 'oneWidth'); }
      if (key === 'ans') {
        add(q.W, 'gaveWidth');
        add(q.S, 'gaveSquare');
        add(half - (q.d + q.S), 'forgotRight');
        add(half - (q.d + q.S + q.c), 'addedRight');
        add(half - q.d, 'forgotOverlap');
        add(2 * q.H, 'notHalved');
        add(half - (q.d + 2 * q.S - q.c), 'squareHalved');
      }
    } else {
      var per = 2 * (1 + q.m);   // 둘레 = 세로 × 2(1 + m)
      if (key === 'x') { add(q.T - q.g, 'oneSide'); add(q.T - q.r, 'oneSide'); }
      if (key === 'S') { add(q.x, 'forgotOuter'); add(q.g + q.o, 'wrongLeg'); add(q.r + q.o, 'usedHyp'); }
      if (key === 'W') { add(q.S + q.m, 'plusNotTimes'); add(q.S, 'gaveSide'); }
      if (key === 'ans') {
        add(q.S, 'gaveSide');
        add(q.W, 'gaveWidth');
        add(q.S + q.W, 'halfPerimeter');
        add(4 * q.S, 'squarePerimeter');
        add(per * (q.g + q.o), 'wrongLeg');
        add(per * (q.r + q.o), 'usedHyp');
        add(per * q.x, 'forgotOuter');
        add(2 * (q.S + q.S + q.m), 'plusNotTimes');
      }
    }
    return out;
  }

  function isSlip(v, expected) {
    return [1, 9, 10, 11].indexOf(Math.abs(v - expected)) >= 0;
  }

  /**
   * 채점. value 는 빈칸 키 → 수.
   * 돌려주는 값: {correct, ok, mistake, step} — step 은 처음 틀린 빈칸, mistake 는 suspects 의 이름·'calc'·null
   */
  function grade(q, value) {
    var ok = {};
    var keys = inputKeys(q);
    keys.forEach(function (k) { ok[k] = value[k] === q.answer[k]; });
    if (keys.every(function (k) { return ok[k]; })) return { correct: true, ok: ok, mistake: null };
    var step = keys.filter(function (k) { return !ok[k]; })[0];
    var v = value[step];
    var expected = q.answer[step];
    var mistake = null;
    var list = suspects(q, step);
    for (var i = 0; i < list.length; i++) {
      if (list[i][0] !== expected && list[i][0] === v) { mistake = list[i][1]; break; }
    }
    if (!mistake && isSlip(v, expected)) mistake = 'calc';
    return { correct: false, ok: ok, mistake: mistake, step: step };
  }

  // ------------------------------------------------------------------ 도형

  function rectPts(x0, y0, x1, y1) { return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }

  /**
   * 도형과 길이 표시 (cm, 학습지 방향에서 만들고 flip 대로 뒤집는다).
   * dims: {key, p: [시작, 끝], away: 곡선이 이 점에서 멀어지는 쪽으로 휜다, role: given|ask|find, v, desc}
   *   given 은 그림에 주는 길이, ask 는 묻는 길이(? cm → 답), find 는 답을 낸 뒤 보여 주는 길이
   * marks: ㉮·㉯ 글자 자리 후보 (앞이 먼저)
   */
  function shapes(q) {
    var A, B, O, dims, markA, markB;
    var fx = q.flip.x;
    var fy = q.flip.y;
    if (q.fam === 'S') {
      var L = q.W - q.S / 2;                 // ㉯의 왼쪽 변. 겹쳐진 부분의 가로는 ㉯의 한 변의 반으로 그린다.
      var bot = q.a + q.S;
      A = rectPts(0, 0, q.W, q.H);
      B = rectPts(L, q.a, L + q.S, bot);
      O = rectPts(L, q.a, q.W, q.H);
      dims = [
        { key: 'W', p: [[0, 0], [q.W, 0]], away: [q.W / 2, q.H], role: 'given', v: q.W, desc: '㉮의 가로' },
        { key: 'a', p: [[q.W, 0], [q.W, q.a]], away: [L, q.a / 2], role: 'given', v: q.a,
          desc: fy ? '㉮의 아랫변에서 ㉯의 아랫변까지' : '㉮의 윗변에서 ㉯의 윗변까지' },
        { key: 'b', p: [[L, q.H], [L, bot]], away: [L + q.S, (q.H + bot) / 2], role: 'given', v: q.b,
          desc: fy ? '㉯의 윗변에서 ㉮의 윗변까지' : '㉮의 아랫변에서 ㉯의 아랫변까지' },
        { key: 'S', p: [[L + q.S, q.a], [L + q.S, bot]], away: [L, (q.a + bot) / 2], role: 'ask', v: q.S, desc: '㉯의 한 변' },
        { key: 'H', p: [[0, 0], [0, q.H]], away: [q.W, q.H / 2], role: 'find', v: q.H, desc: '㉮의 세로' },
        { key: 'h', p: [[L, q.a], [L, q.H]], away: [q.W, (q.a + q.H) / 2], role: 'find', v: q.h, desc: '겹쳐진 부분의 세로' }
      ];
      markA = [[L / 2, q.H / 2], [L / 2, q.H / 3], [L / 2, q.H * 2 / 3]];
      markB = [[(q.W + L + q.S) / 2, (q.H + bot) / 2], [(q.W + L + q.S) / 2, (q.a + bot) / 2], [L + q.S / 2, (q.H + bot) / 2]];
    } else if (q.fam === 'H') {
      var t = q.top;
      var R = q.W + q.c;                     // ㉯의 오른쪽 변
      A = rectPts(0, 0, q.W, q.H);
      B = rectPts(q.d, t, R, t + q.S);
      O = rectPts(q.d, t, q.W, q.H);
      dims = [
        { key: 'd', p: [[0, q.H], [q.d, q.H]], away: [q.d / 2, 0], role: 'given', v: q.d,
          desc: fx ? '㉮의 오른쪽 변에서 ㉯의 오른쪽 변까지' : '㉮의 왼쪽 변에서 ㉯의 왼쪽 변까지' },
        { key: 'c', p: [[q.W, t], [R, t]], away: [q.W + q.c / 2, t + q.S], role: 'given', v: q.c, desc: '㉯가 ㉮ 밖으로 나온 가로' },
        { key: 'H', p: [[0, 0], [0, q.H]], away: [q.W, q.H / 2], role: 'ask', v: q.H, desc: '㉮의 세로' },
        { key: 'W', p: [[0, 0], [q.W, 0]], away: [q.W / 2, q.H], role: 'find', v: q.W, desc: '㉮의 가로' },
        { key: 'S', p: [[R, t], [R, t + q.S]], away: [q.d, t + q.S / 2], role: 'find', v: q.S, desc: '㉯의 한 변' },
        { key: 'w', p: [[q.d, t], [q.W, t]], away: [(q.d + q.W) / 2, q.H], role: 'find', v: q.w, desc: '겹쳐진 부분의 가로' }
      ];
      markA = [[q.d / 2, q.H / 2], [q.d / 2, q.H / 3], [q.d / 2, q.H * 2 / 3]];
      var below = t + q.S - q.H;             // ㉯가 ㉮ 아래로 나온 세로
      var bottomFirst = Math.min(q.S, below) >= Math.min(q.c, q.S);
      var bottom = [q.d + q.S / 2, (q.H + t + q.S) / 2];
      var right = [q.W + q.c / 2, t + q.S / 2];
      markB = bottomFirst ? [bottom, right] : [right, bottom];
    } else {
      var X = q.W;
      var S = q.S;
      var C = [X, S];                        // ㉮의 꼭짓점 = 삼각형의 꼭짓점
      var Tp = [X, S - q.r];                 // ㉯의 변이 ㉮의 변과 만나는 점
      var V = [X - q.x * q.g / q.r, S - q.x * q.x / q.r];   // ㉯의 꼭짓점 (직각)
      var u = [(C[0] - V[0]) / q.x, (C[1] - V[1]) / q.x];
      var v = [(Tp[0] - V[0]) / q.g, (Tp[1] - V[1]) / q.g];
      var P1 = [V[0] + S * u[0], V[1] + S * u[1]];
      var P2 = [V[0] + S * v[0], V[1] + S * v[1]];
      var P3 = [P1[0] + S * v[0], P1[1] + S * v[1]];
      A = rectPts(0, 0, X, S);
      B = [V, P1, P3, P2];
      O = [V, Tp, C];
      dims = [
        { key: 'g', p: [V, Tp], away: C, role: 'given', v: q.g, desc: '삼각형의 한 변' },
        { key: 'r', p: [Tp, C], away: V, role: 'given', v: q.r, desc: '㉮의 변 위에 있는 삼각형의 한 변' },
        { key: 'o', p: [C, P1], away: P3, role: 'given', v: q.o, desc: '㉯의 변에서 ㉮ 밖으로 나온 부분' },
        { key: 'x', p: [V, C], away: Tp, role: 'find', v: q.x, desc: '삼각형의 나머지 한 변' },
        { key: 'H', p: [[0, 0], [0, S]], away: [X, S / 2], role: 'find', v: S, desc: '㉮의 세로' },
        { key: 'W', p: [[0, 0], [X, 0]], away: [X / 2, S], role: 'find', v: X, desc: '㉮의 가로' },
        { key: 'S', p: [P1, P3], away: V, role: 'find', v: S, desc: '㉯의 한 변' }
      ];
      markA = [[V[0] / 2, S / 2], [V[0] / 2, S / 3], [V[0] / 2, S * 2 / 3]];
      // ㉯ 안쪽: 대각선 위 몇 곳, 그다음 두 변 쪽으로 치우친 곳 (u 쪽 α, v 쪽 β 만큼)
      // 그다음 ㉯ 전체를 고루 (작게 그려지면 가운데가 길이 글자로 찰 수 있다)
      var fr = [[0.72, 0.72], [0.62, 0.62], [0.84, 0.84], [0.5, 0.5], [0.8, 0.45], [0.45, 0.8], [0.65, 0.3], [0.3, 0.65]];
      [0.2, 0.35, 0.5, 0.65, 0.8].forEach(function (al) {
        [0.2, 0.35, 0.5, 0.65, 0.8].forEach(function (be) { fr.push([al, be]); });
      });
      markB = fr.map(function (f) { return [V[0] + S * (f[0] * u[0] + f[1] * v[0]), V[1] + S * (f[0] * u[1] + f[1] * v[1])]; });
    }
    function F(p) { return [fx ? -p[0] : p[0], fy ? -p[1] : p[1]]; }
    function Fs(ps) { return ps.map(F); }
    return {
      A: Fs(A), B: Fs(B), O: Fs(O),
      dims: dims.map(function (d) {
        return { key: d.key, p: Fs(d.p), away: F(d.away), role: d.role, v: d.v, desc: d.desc };
      }),
      markA: Fs(markA), markB: Fs(markB)
    };
  }

  // ------------------------------------------------------------------ 그림 배치

  var FONT = 16;          // 길이 글자 크기 (px)
  var MARK = 20;          // ㉮ ㉯ 글자 칸
  var PAD = 2.5;          // 글자 칸과 선 사이 여유

  /** 대략의 글자 폭 (px). 실제보다 조금 넉넉하게 */
  function textWidth(text, size) {
    var w = 0;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      w += /[0-9?]/.test(ch) ? 0.6 : ch === ' ' ? 0.3 : ch === 'c' ? 0.52 : ch === 'm' ? 0.86 : 1;
    }
    return w * size;
  }

  function boxAt(cx, cy, w, h) { return { x: cx - w / 2, y: cy - h / 2, w: w, h: h, cx: cx, cy: cy }; }

  /** 선분이 상자(여유 pad 만큼 넓힌)와 만나는지 — Liang–Barsky */
  function segHitsBox(p, r, b, pad) {
    var x0 = b.x - pad;
    var y0 = b.y - pad;
    var x1 = b.x + b.w + pad;
    var y1 = b.y + b.h + pad;
    var dx = r[0] - p[0];
    var dy = r[1] - p[1];
    var t0 = 0;
    var t1 = 1;
    var P = [-dx, dx, -dy, dy];
    var Q = [p[0] - x0, x1 - p[0], p[1] - y0, y1 - p[1]];
    for (var i = 0; i < 4; i++) {
      if (P[i] === 0) {
        if (Q[i] < 0) return false;
      } else {
        var k = Q[i] / P[i];
        if (P[i] < 0) {
          if (k > t1) return false;
          if (k > t0) t0 = k;
        } else {
          if (k < t0) return false;
          if (k < t1) t1 = k;
        }
      }
    }
    return true;
  }

  /** 두 선분이 서로 가로지르는지 (끝점이 닿는 것은 빼고) */
  function segsCross(p, r, s, t) {
    function cr(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); }
    var d1 = cr(s, t, p);
    var d2 = cr(s, t, r);
    var d3 = cr(p, r, s);
    var d4 = cr(p, r, t);
    return ((d1 > 1e-6 && d2 < -1e-6) || (d1 < -1e-6 && d2 > 1e-6)) && ((d3 > 1e-6 && d4 < -1e-6) || (d3 < -1e-6 && d4 > 1e-6));
  }

  function boxesHit(a, b, pad) {
    return a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
  }

  /** 점이 볼록다각형 안에 있는지 (꼭짓점 차례는 어느 쪽이든) */
  function insidePoly(pt, poly) {
    var sign = 0;
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i];
      var b = poly[(i + 1) % poly.length];
      var cr = (b[0] - a[0]) * (pt[1] - a[1]) - (b[1] - a[1]) * (pt[0] - a[0]);
      if (Math.abs(cr) < 1e-9) return false;
      var s = cr > 0 ? 1 : -1;
      if (sign && s !== sign) return false;
      sign = s;
    }
    return true;
  }

  function edgesOf(poly) {
    return poly.map(function (pt, i) { return [pt, poly[(i + 1) % poly.length]]; });
  }

  /** 점선 곡선: p1 → p2, away 반대쪽으로 휜다 (inward 이면 away 쪽으로). 꼭대기(apex)와 바깥 방향(n), 꺾은선 조각까지 */
  function makeArc(p1, p2, away, inward) {
    var dx = p2[0] - p1[0];
    var dy = p2[1] - p1[1];
    var len = Math.sqrt(dx * dx + dy * dy);
    var t = [dx / len, dy / len];
    var n = [-t[1], t[0]];
    var mid = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
    if (((away[0] - mid[0]) * n[0] + (away[1] - mid[1]) * n[1] > 0) !== !!inward) n = [-n[0], -n[1]];
    var k = Math.max(7, Math.min(15, len * 0.16));
    var c = [mid[0] + n[0] * 2 * k, mid[1] + n[1] * 2 * k];
    var pts = [];
    for (var i = 0; i <= 16; i++) {
      var s = i / 16;
      pts.push([
        (1 - s) * (1 - s) * p1[0] + 2 * (1 - s) * s * c[0] + s * s * p2[0],
        (1 - s) * (1 - s) * p1[1] + 2 * (1 - s) * s * c[1] + s * s * p2[1]
      ]);
    }
    return {
      d: 'M' + r1(p1[0]) + ' ' + r1(p1[1]) + ' Q' + r1(c[0]) + ' ' + r1(c[1]) + ' ' + r1(p2[0]) + ' ' + r1(p2[1]),
      apex: [mid[0] + n[0] * k, mid[1] + n[1] * k],
      n: n,
      t: t,
      segs: pts.slice(1).map(function (pt, i) { return [pts[i], pt]; })
    };
  }

  function r1(v) { return Math.round(v * 10) / 10; }

  var SHIFTS = [0, 6, -6, 12, -12, 18, -18, 26, -26, 34, -34, 44, -44];
  var PUSHES = [0, 6, 12, 20];

  /**
   * 그림 배치 (px). reveal 이면 묻는 길이에 답을 쓰고, 구한 길이(find)도 그린다.
   * 돌려주는 값: {viewBox: [x, y, w, h], polys: {A, B, O}, dims: [{key, role, text, desc, d, label, leader}], marks: [{text, x, y}]}
   *   label 은 글자 상자 {x, y, w, h, cx, cy}, leader 는 글자가 곡선에서 멀어졌을 때 잇는 선 [x1, y1, x2, y2] 또는 null.
   *   viewBox 와 주는 길이·묻는 길이·㉮ ㉯ 자리는 reveal 과 상관없이 같다. 구한 길이는 자리가 없으면 그리지 않는다.
   */
  function figure(q, reveal) {
    var g = shapes(q);
    var pts = g.A.concat(g.B);
    var minX = Math.min.apply(null, pts.map(function (p) { return p[0]; }));
    var maxX = Math.max.apply(null, pts.map(function (p) { return p[0]; }));
    var minY = Math.min.apply(null, pts.map(function (p) { return p[1]; }));
    var maxY = Math.max.apply(null, pts.map(function (p) { return p[1]; }));
    var s = scaleFor(maxX - minX, maxY - minY);
    function P(p) { return [(p[0] - minX) * s, (p[1] - minY) * s]; }
    var polys = { A: g.A.map(P), B: g.B.map(P), O: g.O.map(P) };
    var edges = edgesOf(polys.A).concat(edgesOf(polys.B));

    var all = g.dims.map(function (d) {
      var arc = makeArc(P(d.p[0]), P(d.p[1]), P(d.away));
      return { dim: d, arc: arc, p1: P(d.p[0]), p2: P(d.p[1]), away: P(d.away) };
    });
    var allArcSegs = [].concat.apply([], all.map(function (a) { return a.arc.segs; }));

    function clearOf(box, segs, boxes) {
      for (var i = 0; i < segs.length; i++) if (segHitsBox(segs[i][0], segs[i][1], box, PAD)) return false;
      for (var j = 0; j < boxes.length; j++) if (boxesHit(box, boxes[j], 3)) return false;
      return true;
    }

    var taken = [];

    /** 곡선 꼭대기 바깥에 글자 상자를 놓는다. 막히면 곡선을 따라·바깥으로 밀어 본다 */
    function place(arc, w, h, segs) {
      var n = arc.n;
      var t = arc.t;
      var support = (w / 2) * Math.abs(n[0]) + (h / 2) * Math.abs(n[1]);
      var base = [arc.apex[0] + n[0] * (support + 3), arc.apex[1] + n[1] * (support + 3)];
      for (var i = 0; i < PUSHES.length; i++) {
        for (var j = 0; j < SHIFTS.length; j++) {
          var cx = base[0] + n[0] * PUSHES[i] + t[0] * SHIFTS[j];
          var cy = base[1] + n[1] * PUSHES[i] + t[1] * SHIFTS[j];
          var box = boxAt(cx, cy, w, h);
          if (clearOf(box, segs, taken)) return { box: box, moved: PUSHES[i] + Math.abs(SHIFTS[j]) };
        }
      }
      return null;
    }

    var dims = [];
    function placeDim(a) {
      var d = a.dim;
      var text = d.role === 'ask' && !reveal ? '? cm' : d.v + ' cm';
      // 묻는 길이는 「? cm」와 답 중 긴 쪽 크기로 자리를 잡아, 답을 내도 글자가 움직이지 않게
      var w = Math.max(textWidth(d.v + ' cm', FONT), textWidth(text, FONT)) + 10;
      var h = FONT + 8;
      // 모든 곡선(구한 길이 곡선까지)을 피한다. 그래서 주는·묻는 길이 자리는 reveal 과 상관없이 같고,
      // 나중에 그려지는 곡선이 먼저 놓인 글자를 지나가지 않는다.
      var arc = a.arc;
      var spot = place(arc, w, h, edges.concat(allArcSegs));
      if (!spot && d.role === 'find') {
        // 구한 길이는 반대쪽(도형 안)으로 휘어 본다. 그 곡선이 놓인 글자나 도형의 선을 지나면 안 된다.
        var back = makeArc(a.p1, a.p2, a.away, true);
        var inner = back.segs.slice(1, -1);
        var blocked = inner.some(function (sg) {
          return taken.some(function (b) { return segHitsBox(sg[0], sg[1], b, PAD); }) ||
            edges.some(function (e) { return segsCross(sg[0], sg[1], e[0], e[1]); });
        });
        if (!blocked) {
          spot = place(back, w, h, edges.concat(allArcSegs, back.segs));
          if (spot) {
            arc = back;
            allArcSegs = allArcSegs.concat(back.segs);   // 뒤에 놓을 글자가 이 곡선을 피하도록
          }
        }
      }
      if (!spot) {
        if (d.role === 'find') return;       // 구한 길이는 자리가 없으면 풀이 글로만
        spot = { box: boxAt(arc.apex[0] + arc.n[0] * (h / 2 + 3), arc.apex[1] + arc.n[1] * (h / 2 + 3), w, h), moved: 0, cramped: true };
      }
      taken.push(spot.box);
      var leader = null;
      if (spot.moved > 10) {
        // 상자에서 곡선 꼭대기에 가장 가까운 점까지
        var bx = Math.max(spot.box.x, Math.min(arc.apex[0], spot.box.x + spot.box.w));
        var by = Math.max(spot.box.y, Math.min(arc.apex[1], spot.box.y + spot.box.h));
        leader = [r1(arc.apex[0]), r1(arc.apex[1]), r1(bx), r1(by)];
      }
      dims.push({
        key: d.key, role: d.role, text: text, desc: d.desc + ' ' + text,
        d: arc.d, label: spot.box, leader: leader, cramped: !!spot.cramped, arcSegs: arc.segs
      });
    }

    // 주는·묻는 길이 → ㉮ ㉯ 글자 → (답 뒤) 구한 길이. 앞의 둘은 reveal 과 상관없이 같은 자리다.
    all.filter(function (a) { return a.dim.role !== 'find'; }).forEach(placeDim);

    var marks = [];
    [['㉮', g.markA, polys.B], ['㉯', g.markB, polys.A]].forEach(function (m) {
      // 제 도형 안이면서 다른 도형 밖인 자리만
      var cands = m[1].map(P).filter(function (c) { return !insidePoly(c, m[2]); });
      var spot = cands.filter(function (c) {
        return clearOf(boxAt(c[0], c[1], MARK, MARK), edges.concat(allArcSegs), taken);
      })[0] || cands[0];
      var box = boxAt(spot[0], spot[1], MARK, MARK);
      taken.push(box);
      marks.push({ text: m[0], x: spot[0], y: spot[1], box: box });
    });

    // 구한 길이는 답 전에도 자리를 잡아 둔다. viewBox 가 같아야 답을 낼 때 그림이 옆으로 움직이지 않는다.
    all.filter(function (a) { return a.dim.role === 'find'; }).forEach(placeDim);

    // 보이는 모든 것을 감싸는 viewBox
    var xs = [];
    var ys = [];
    function addPt(p) { xs.push(p[0]); ys.push(p[1]); }
    polys.A.concat(polys.B).forEach(addPt);
    dims.forEach(function (d) {
      d.arcSegs.forEach(function (sg) { addPt(sg[0]); addPt(sg[1]); });
      addPt([d.label.x, d.label.y]);
      addPt([d.label.x + d.label.w, d.label.y + d.label.h]);
    });
    marks.forEach(function (m) { addPt([m.box.x, m.box.y]); addPt([m.box.x + m.box.w, m.box.y + m.box.h]); });
    var vx = Math.floor(Math.min.apply(null, xs)) - 4;
    var vy = Math.floor(Math.min.apply(null, ys)) - 4;
    var vw = Math.ceil(Math.max.apply(null, xs)) + 4 - vx;
    var vh = Math.ceil(Math.max.apply(null, ys)) + 4 - vy;
    if (!reveal) dims = dims.filter(function (d) { return d.role !== 'find'; });

    return {
      viewBox: [vx, vy, vw, vh],
      scale: s,
      polys: polys,
      dims: dims,
      marks: marks,
      edges: edges
    };
  }

  /** 그림을 글로 (화면 읽기 프로그램용) */
  function ariaLabel(q) {
    var given = shapes(q).dims.filter(function (d) { return d.role !== 'find'; }).map(function (d) {
      return d.desc + ' ' + (d.role === 'ask' ? '? cm' : d.v + ' cm');
    });
    var shade = q.fam === 'T' ? '겹쳐진 부분은 삼각형' : '겹쳐진 부분은 직사각형';
    return '직사각형 ㉮와 정사각형 ㉯가 겹친 그림. ' + shade + '. ' + given.join(', ');
  }

  return {
    KINDS: KINDS,
    FAMILY: FAMILY,
    TRIPLES: TRIPLES,
    mulberry32: mulberry32,
    generate: generate,
    worksheet: worksheet,
    questionText: questionText,
    isGuided: isGuided,
    lines: lines,
    inputKeys: inputKeys,
    solutionLines: solutionLines,
    parseNum: parseNum,
    suspects: suspects,
    grade: grade,
    shapes: shapes,
    figure: figure,
    ariaLabel: ariaLabel,
    // 테스트용
    segHitsBox: segHitsBox,
    boxesHit: boxesHit,
    insidePoly: insidePoly
  };
});
