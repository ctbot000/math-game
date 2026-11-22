/* overlap.js 검증. test.html 에서 실행되고, node js/overlap.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var O = global.Overlap || require('./overlap.js');
  var results = [];

  function eq(actual, expected, label) {
    var a = String(actual);
    var e = String(expected);
    results.push({ pass: a === e, label: label, actual: a, expected: e });
  }

  function all(n, label, check) {
    var fail = 0;
    var sample = null;
    for (var i = 0; i < n; i++) {
      var msg = check(i);
      if (msg) {
        fail++;
        if (!sample) sample = msg;
      }
    }
    eq(fail, 0, label + ' ' + n + '건' + (sample ? ' (첫 실패: ' + sample + ')' : ''));
  }

  function mistakes(q, values) {
    return values.map(function (v) { return O.grade(q, { ans: v }).mistake; }).join(',');
  }

  function dist(p, r) { return Math.sqrt((p[0] - r[0]) * (p[0] - r[0]) + (p[1] - r[1]) * (p[1] - r[1])); }

  // ---- 대표문제 5 -------------------------------------------------------
  var rep = O.worksheet('sguided');
  eq(O.questionText(rep),
    '직사각형 ㉮와 정사각형 ㉯가 다음과 같이 겹쳐져 있습니다. 직사각형 ㉮의 둘레가 26 cm일 때 정사각형 ㉯의 한 변은 몇 cm일까요? (단, 겹쳐진 모양은 직사각형입니다.)',
    '대표문제 5 문장');
  eq(O.solutionLines(rep).join(' | '),
    '㉮의 세로를 □ cm라 하면 8 + □ + 8 + □ = 26 | □ + □ = 26 − 8 − 8 = 10이니 □ = 5 cm | 겹쳐진 부분의 세로 = 5 − 3 = 2 cm | ㉯의 한 변 = 2 + 4 = 6 cm',
    '대표문제 5 풀이, 답 6 cm');
  eq(O.inputKeys(rep).join() + ' → ' + [10, 5, 2, 6].join(), 'twoH,H,h,ans → 10,5,2,6', '대표문제 5 빈칸: □ + □, □, 겹쳐진 세로, ㉯의 한 변');
  eq(O.grade(rep, { twoH: 10, H: 5, h: 2, ans: 6 }).correct, true, '대표문제 5 정답');
  eq([
    O.grade(rep, { twoH: 18, H: 9, h: 6, ans: 10 }).mistake,
    O.grade(rep, { twoH: 5, H: 5, h: 2, ans: 6 }).mistake,
    O.grade(rep, { twoH: 10, H: 10, h: 7, ans: 11 }).mistake,
    O.grade(rep, { twoH: 10, H: 5, h: 8, ans: 12 }).mistake,
    O.grade(rep, { twoH: 10, H: 5, h: 2, ans: 7 }).mistake
  ].join(), 'oneWidth,gaveOne,notHalved,addedTop,addedLabels', '대표문제 5 차례로: 처음 틀린 칸의 실수');

  // ---- 5-1 --------------------------------------------------------------
  var w1 = O.worksheet('side');
  eq(O.questionText(w1).indexOf('둘레가 32 cm일 때 정사각형 ㉯의 한 변') > 0, true, '5-1 문장');
  eq(O.solutionLines(w1).slice(-2).join(' | '), '겹쳐진 부분의 세로 = 6 − 2 = 4 cm | ㉯의 한 변 = 4 + 3 = 7 cm', '5-1 풀이, 답 7 cm');
  eq(O.grade(w1, { ans: 7 }).correct, true, '5-1 정답');
  eq(mistakes(w1, [6, 4, 5, 9, 13, 17, 12, 11, 8]),
    'gaveHeight,gaveOverlap,addedLabels,forgotTop,notHalved,forgotWidth,oneWidth,usedWidth,calc',
    '5-1 실수: ㉮의 세로, 겹친 세로, 2 + 3, 6 + 3, 반 안 함, 가로 안 뺌, 가로 하나만, 가로를 세로로, 계산');

  // ---- 5-3 --------------------------------------------------------------
  var w3 = O.worksheet('height');
  eq(O.questionText(w3),
    '직사각형 ㉮와 정사각형 ㉯가 다음과 같이 겹쳐져 있습니다. 직사각형 ㉮의 둘레가 28 cm이고, 정사각형 ㉯의 둘레가 16 cm일 때 직사각형 ㉮의 세로는 몇 cm일까요? (단, 겹쳐진 모양은 직사각형입니다.)',
    '5-3 문장');
  eq(O.solutionLines(w3).join(' | '),
    '㉯의 한 변: 4 + 4 + 4 + 4 = 16이니 4 cm | 겹쳐진 부분의 가로 = 4 − 1 = 3 cm | ㉮의 가로 = 6 + 3 = 9 cm | ㉮의 세로를 □ cm라 하면 9 + □ + 9 + □ = 28 | □ + □ = 28 − 9 − 9 = 10이니 □ = 5 cm',
    '5-3 풀이, 답 5 cm');
  eq(O.grade(w3, { ans: 5 }).correct, true, '5-3 정답');
  eq(mistakes(w3, [9, 4, 3, 8, 10, 1, 6]), 'gaveWidth,gaveSquare,addedRight,forgotOverlap,notHalved,squareHalved,calc',
    '5-3 실수: 가로, ㉯의 한 변, 1 cm 더함, 겹친 가로 빠뜨림, 반 안 함, ㉯ 둘레를 반으로, 계산');
  var h3 = O.generate('hguided', O.mulberry32(5));
  eq(O.inputKeys(h3).join(), 'S,w,W,twoH,ans', '㉮의 세로 차례로: ㉯의 한 변, 겹친 가로, ㉮의 가로, □ + □, □');
  eq(O.grade(h3, { S: h3.Q / 2, w: 1, W: 1, twoH: 1, ans: 1 }).mistake, 'squareHalved', '㉯의 둘레를 반으로 나눔');

  // ---- 5-2 --------------------------------------------------------------
  var w2 = O.worksheet('tilt');
  eq(O.questionText(w2),
    '직사각형 ㉮의 세로와 정사각형 ㉯의 한 변의 길이가 같고, 직사각형 ㉮의 가로는 세로의 2배입니다. 두 사각형이 겹쳐진 부분에 생긴 삼각형의 세 변의 길이의 합이 12 cm일 때 직사각형 ㉮의 둘레는 몇 cm일까요?',
    '5-2 문장');
  eq(O.solutionLines(w2).join(' | '),
    '삼각형의 나머지 한 변 = 12 − 4 − 5 = 3 cm | ㉯의 한 변 = 3 + 3 = 6 cm = ㉮의 세로 | ㉮의 가로 = 6 + 6 = 12 cm | ㉮의 둘레 = 6 + 12 + 6 + 12 = 36 cm',
    '5-2 풀이, 답 36 cm');
  eq(O.grade(w2, { ans: 36 }).correct, true, '5-2 정답');
  eq(mistakes(w2, [6, 12, 18, 24, 42, 48, 28, 35]),
    'gaveSide,gaveWidth,halfPerimeter,squarePerimeter,wrongLeg,usedHyp,plusNotTimes,calc',
    '5-2 실수: ㉯의 한 변, 가로, 반 둘레, ㉯의 둘레, 4 cm에 이음, 5 cm에 이음, 2배를 +2로, 계산');
  var t2 = O.generate('tguided', O.mulberry32(8));
  eq(O.inputKeys(t2).join(), 'x,S,W,ans', '삼각형 차례로: 나머지 한 변, ㉯의 한 변, ㉮의 가로, 둘레');
  eq(O.grade(t2, { x: t2.x, S: t2.g + t2.o, W: 1, ans: 1 }).mistake, 'wrongLeg', '주어진 변에 밖으로 나온 부분을 이음');

  // 학습지 그림: 5-2 의 기울어진 ㉯는 ㉮의 변 위에 5 cm, 꼭짓점이 직각
  var g2 = O.shapes(w2);
  var V = g2.B[0];
  eq([g2.O[1], g2.O[2]].map(function (p) { return p.join(':'); }).join(' '), '12:1 12:6', '5-2 삼각형이 ㉮의 오른쪽 변 1 cm 아래부터 꼭짓점까지');
  eq([dist(V, g2.O[1]), dist(V, g2.O[2])].map(function (v) { return v.toFixed(6); }).join(), '4.000000,3.000000', '5-2 삼각형의 두 변 4 cm, 3 cm');

  // ---- 무작위 문제 -------------------------------------------------------
  var rng = O.mulberry32(2026);
  all(3000, '모든 종류: 길이가 맞고, 틀린 방법의 값이 정답과 다르고, 풀이 끝 = 답, 정답은 정답', function (i) {
    var kind = O.KINDS[i % O.KINDS.length];
    var q = O.generate(kind, rng);
    if (q.fam === 'S') {
      if (q.P !== 2 * (q.W + q.H) || q.S !== q.H - q.a + q.b || q.h < 1 || q.a < 1 || q.b < 1 || q.H >= q.W) return kind + ' 길이';
    } else if (q.fam === 'H') {
      if (q.Q !== 4 * q.S || q.W !== q.d + q.S - q.c || q.w < 1 || q.P !== 2 * (q.W + q.H) || q.H >= q.W) return kind + ' 길이';
      if (q.top < 1 || q.top >= q.H || q.top + q.S <= q.H) return kind + ' ㉯의 자리';
    } else {
      if (q.x * q.x + q.g * q.g !== q.r * q.r || q.S !== q.x + q.o || q.S <= q.r || q.ans !== 2 * (q.S + q.m * q.S)) return kind + ' 길이';
      if (q.m === 3 && q.S > 9) return kind + ' 3배는 구구단 안에서';
    }
    if (O.inputKeys(q).join() !== Object.keys(q.answer).join()) return kind + ' 빈칸';
    for (var k in q.answer) {
      var same = O.suspects(q, k).filter(function (s) { return s[0] === q.answer[k]; })[0];
      if (same) return kind + ' ' + k + ' 틀린 방법 ' + same[1] + ' = 정답 ' + q.answer[k];
    }
    var last = O.solutionLines(q).slice(-1)[0].match(/= (\d+) cm(?: = ㉮의 세로)?$/);
    if (!last || Number(last[1]) !== q.ans) return kind + ' 풀이 끝';
    return O.grade(q, q.answer).correct ? null : kind + ' 정답 채점';
  });

  // ---- 도형 --------------------------------------------------------------
  function isSquare(poly, side) {
    for (var i = 0; i < 4; i++) {
      if (Math.abs(dist(poly[i], poly[(i + 1) % 4]) - side) > 1e-9) return false;
      var a = poly[(i + 3) % 4];
      var b = poly[i];
      var c = poly[(i + 1) % 4];
      if (Math.abs((a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1])) > 1e-9) return false;
    }
    return true;
  }

  function bbox(poly) {
    var xs = poly.map(function (p) { return p[0]; });
    var ys = poly.map(function (p) { return p[1]; });
    return [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)];
  }

  var grng = O.mulberry32(77);
  all(3000, '도형: ㉯는 한 변이 맞는 정사각형, 겹친 부분 = 두 도형이 겹친 곳, 표시한 길이 = 적힌 길이', function (i) {
    var q = O.generate(O.KINDS[i % O.KINDS.length], grng);
    var g = O.shapes(q);
    if (!isSquare(g.B, q.S)) return q.kind + ' ㉯ 정사각형';
    var a = bbox(g.A);
    if (Math.abs(a[2] - a[0] - q.W) > 1e-9 || Math.abs(a[3] - a[1] - q.H) > 1e-9) return q.kind + ' ㉮ 크기';
    var bad = g.dims.filter(function (d) { return Math.abs(dist(d.p[0], d.p[1]) - d.v) > 1e-9; })[0];
    if (bad) return q.kind + ' ' + bad.key + ' 길이 ' + dist(bad.p[0], bad.p[1]) + ' ≠ ' + bad.v;
    if (q.fam !== 'T') {
      var b = bbox(g.B);
      var cut = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
      if (bbox(g.O).join() !== cut.join()) return q.kind + ' 겹친 부분';
      // ㉯는 ㉮의 모서리 하나만 덮는다: ㉮의 꼭짓점 하나만 ㉯ 안에
      var inB = g.A.filter(function (p) { return O.insidePoly(p, g.B); }).length;
      var inA = g.B.filter(function (p) { return O.insidePoly(p, g.A); }).length;
      if (inB !== 1 || inA !== 1) return q.kind + ' 겹친 모양 ' + inB + '/' + inA;
    } else {
      // ㉯의 꼭짓점 하나(직각)만 ㉮ 안에, 겹친 삼각형의 두 점은 ㉮의 변 위에
      if (!O.insidePoly(g.B[0], g.A)) return q.kind + ' 직각 꼭짓점이 ㉮ 밖';
      if (g.B.slice(1).some(function (p) { return O.insidePoly(p, g.A); })) return q.kind + ' ㉯의 다른 꼭짓점이 ㉮ 안';
      var onEdge = function (p) { return Math.abs(p[0] - a[0]) < 1e-9 || Math.abs(p[0] - a[2]) < 1e-9; };
      if (!onEdge(g.O[1]) || !onEdge(g.O[2])) return q.kind + ' 삼각형 꼭짓점이 ㉮의 변 위에 없음';
      if (g.A.filter(function (p) { return O.insidePoly(p, g.B); }).length !== 0) return q.kind + ' ㉮의 꼭짓점이 ㉯ 안';
    }
    return null;
  });

  // ---- 그림 배치 ----------------------------------------------------------
  function segsCross(p, r, s, t) {
    function cr(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); }
    var d1 = cr(s, t, p);
    var d2 = cr(s, t, r);
    var d3 = cr(p, r, s);
    var d4 = cr(p, r, t);
    return ((d1 > 1e-6 && d2 < -1e-6) || (d1 < -1e-6 && d2 > 1e-6)) && ((d3 > 1e-6 && d4 < -1e-6) || (d3 < -1e-6 && d4 > 1e-6));
  }

  var frng = O.mulberry32(404);
  var dropped = 0;
  var finds = 0;
  var worksheets = ['sguided', 'side', 'height', 'tilt'].map(function (k) { return O.worksheet(k); });
  all(1800, '그림 배치 (문제 전과 후): 글자 칸이 선·곡선·다른 글자와 겹치지 않고, ㉮ ㉯는 제 도형 안, 곡선은 도형을 넘지 않고, 답 뒤에도 그림이 그 자리', function (i) {
    var q = i < worksheets.length ? worksheets[i] : O.generate(O.KINDS[i % O.KINDS.length], frng);
    var before = O.figure(q, false);
    var after = O.figure(q, true);
    var nFind = O.shapes(q).dims.filter(function (d) { return d.role === 'find'; }).length;
    finds += nFind;
    dropped += nFind - after.dims.filter(function (d) { return d.role === 'find'; }).length;
    var figs = [before, after];
    for (var f = 0; f < 2; f++) {
      var fig = figs[f];
      var tag = q.kind + (f ? ' 답 뒤' : ' 답 전');
      var arcs = [].concat.apply([], fig.dims.map(function (d) { return d.arcSegs; }));
      var boxes = fig.dims.map(function (d) { return d.label; }).concat(fig.marks.map(function (m) { return m.box; }));
      for (var j = 0; j < fig.dims.length; j++) {
        var d = fig.dims[j];
        if (d.cramped) return tag + ' ' + d.key + ' 자리 없음';
        if (fig.edges.some(function (e) { return O.segHitsBox(e[0], e[1], d.label, 0); })) return tag + ' ' + d.key + ' 글자가 선에 닿음';
        if (arcs.some(function (e) { return O.segHitsBox(e[0], e[1], d.label, 0); })) return tag + ' ' + d.key + ' 글자가 곡선에 닿음';
        // 곡선의 양 끝 조각은 도형 위에서 시작하니 빼고, 나머지가 도형의 선을 넘지 않는지
        var inner = d.arcSegs.slice(1, -1);
        if (inner.some(function (sg) { return fig.edges.some(function (e) { return segsCross(sg[0], sg[1], e[0], e[1]); }); })) return tag + ' ' + d.key + ' 곡선이 선을 넘음';
      }
      for (var a = 0; a < boxes.length; a++) {
        for (var b = a + 1; b < boxes.length; b++) if (O.boxesHit(boxes[a], boxes[b], 0)) return tag + ' 글자끼리 겹침';
      }
      var mA = fig.marks[0];
      var mB = fig.marks[1];
      if (!O.insidePoly([mA.x, mA.y], fig.polys.A) || O.insidePoly([mA.x, mA.y], fig.polys.B)) return tag + ' ㉮ 글자 자리';
      if (!O.insidePoly([mB.x, mB.y], fig.polys.B) || O.insidePoly([mB.x, mB.y], fig.polys.A)) return tag + ' ㉯ 글자 자리';
      if (fig.marks.some(function (m) { return fig.edges.some(function (e) { return O.segHitsBox(e[0], e[1], m.box, 0); }); })) return tag + ' ㉮ ㉯ 글자가 선에 닿음';
      var need = O.shapes(q).dims.filter(function (x) { return x.role !== 'find'; }).length;
      if (fig.dims.filter(function (x) { return x.role !== 'find'; }).length !== need) return tag + ' 주는 길이가 빠짐';
    }
    // 주는·묻는 길이 글자는 답을 내도 그 자리
    var moved = before.dims.filter(function (d, k) {
      var e = after.dims[k];
      return e.key !== d.key || e.label.cx !== d.label.cx || e.label.cy !== d.label.cy;
    })[0];
    if (moved) return q.kind + ' ' + moved.key + ' 글자가 답 뒤에 움직임';
    if (before.viewBox.join() !== after.viewBox.join()) return q.kind + ' 답 뒤에 그림 크기가 바뀜';
    return null;
  });
  eq(dropped / finds < 0.2, true, '구한 길이 중 자리가 없어 빠지는 것은 20% 미만 (' + dropped + '/' + finds + ')');

  // ---- 입력 -------------------------------------------------------------
  eq(['6', ' ６ ', '6cm', '6 cm', '36CM'].map(function (t) { return O.parseNum(t).value; }).join(','), '6,6,6,6,36', '숫자 읽기');
  eq(O.parseNum('').error + ':' + O.parseNum('여섯').error, 'empty:format', '빈칸·글자');

  global.OVERLAP_TEST_RESULTS = results;

  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
