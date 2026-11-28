/* perimeter.js 검증. test.html 에서 실행되고, node js/perimeter.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var P = global.Perim || require('./perimeter.js');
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

  function last(q) { return P.solutionLines(q).slice(-1)[0]; }
  function mis(q, v, guided) { return P.grade(q, v, guided).mistake; }

  // ---- 학습지 정답 ------------------------------------------------------
  var g = P.worksheet('grid');
  eq(P.questionText(g), '한 변이 18 cm인 정사각형 25개를 겹치지 않게 이어 붙여서 큰 정사각형을 만들었습니다. 이 도형에서 찾을 수 있는 가장 큰 정사각형의 둘레는 몇 cm일까요?', '9 문장');
  eq(g.ans + ' / ' + last(g), '360 / 둘레 = 90 × 4 = 360 cm', '9 답 360 cm');
  eq([72, 90, 1800].map(function (v) { return mis(g, { ans: v }); }).join(), 'oneSquare,sideOnly,allSquares', '9 실수');

  var f = P.worksheet('fold');
  eq(f.ans + ' / ' + last(f), '18 / 네 변의 합 = 3 + 6 + 3 + 6 = 18 cm', '7 답 18 cm');
  eq([30, 24, 12, 9].map(function (v) { return mis(f, { ans: v }); }).join(), 'original,foldedSquare,smallSquare,twoSides', '7 실수');

  var c = P.worksheet('cut');
  eq(P.questionText(c), '다음과 같이 정사각형을 모양과 크기가 같은 2개의 직사각형으로 잘랐습니다. 잘라진 직사각형 한 개의 둘레가 18 cm일 때 자르기 전 정사각형의 둘레는 몇 cm일까요?', '8 문장');
  eq(c.ans + ' / ' + P.solutionLines(c).join(' | '),
    '24 / 직사각형의 긴 변 = 짧은 변 2개 → 둘레 = 짧은 변 6개 | 6 × □ = 18 → 짧은 변 = 3 cm | 정사각형의 한 변 = 3 × 2 = 6 cm | 둘레 = 6 × 4 = 24 cm',
    '8 답 24 cm');
  eq([36, 18, 6, 12].map(function (v) { return mis(c, { ans: v }); }).join(), 'addedRects,gaveRect,sideOnly,shortSquare', '8 실수');

  var ch = P.worksheet('chain');
  eq(ch.ans + ' / ' + last(ch), '20 / 10 × □ = 200 → 한 변 = 20 cm', '10 답 20 cm');
  eq([P.grade(ch, { cnt: 10, ans: 20 }, true).correct, mis(ch, { ans: 12 }), mis(ch, { ans: 50 }), mis(ch, { ans: 10 })].join(),
    'true,,oneSquare,halves', '10 실수: 겹침 무시(12.5라 해당 없음), 하나의 둘레, 반 조각');
  var two = null;
  for (var i = 0; i < 20000 && !two; i++) {
    var cand = P.generate('chain', P.mulberry32(i));
    if (cand.k === 2 && cand.s === 4 && cand.ask === 'P') two = cand;
  }
  eq(two ? two.ans + ',' + mis(two, { ans: 32 }) : '없음', '24,noOverlap', '먼저 생각해 봐요: 4 cm 2개 → 24 cm, 겹침 무시 32');

  var t = P.worksheet('tiles');
  eq(t.ans + ' / ' + P.solutionLines(t)[1] + ' / ' + last(t),
    '52 / 4 cm는 ★ 2개 → 2 × ★ = 4 → ★ = 2 cm / 네 변의 합 = 16 + 10 + 16 + 10 = 52 cm', '11 답 52 cm');
  eq([40, 96, 104].map(function (v) { return mis(t, { ans: v }); }).join(), 'bigSquare,allSquares,labelAsTiny', '11 실수');

  var w = P.worksheet('wire');
  eq(P.questionText(w), '철사를 겹치지 않게 사용하여 세로가 가로보다 4 cm 더 긴 직사각형을 만들었습니다. 이 철사를 펴서 모두 사용하여 정사각형 한 개를 만들었더니 한 변이 9 cm가 되었습니다. 처음에 만든 직사각형의 가로와 세로는 각각 몇 cm일까요?', '12 문장');
  eq(w.answer.w + ',' + w.answer.h + ' / ' + last(w), '7,11 / 가로 7 cm, 세로 11 cm', '12 답 가로 7 cm, 세로 11 cm');
  eq([{ w: 11, h: 7 }, { w: 5, h: 9 }, { w: 16, h: 20 }, { w: 8, h: 12 }, { w: 8, h: 10 }].map(function (v) { return mis(w, v); }).join(),
    'swapped,fullDiff,notHalved,sumWrong,diffWrong', '12 실수');
  eq(P.inputKeys(w, true).join(), 'wire,sum,w,h', '12 차례로 칸');

  // ---- 겹친 정사각형의 굵은 선 ---------------------------------------------
  all(4, '정사각형 k개를 반씩 겹치면 굵은 반 조각 4k + 4개', function (i) {
    var k = i + 2;
    var bold = P.chainEdges(k, 4).filter(function (e) { return e.bold; }).length;
    return bold === 4 * k + 4 ? null : k + '개: ' + bold;
  });

  // ---- 무작위 문제 -------------------------------------------------------
  var rng = P.mulberry32(2026);
  all(3000, '모든 종류: 정수 답, 풀이 끝 = 답, 정답은 정답(차례로 포함), 정답이 진단에 걸리지 않음', function (i) {
    var q = P.generate(P.KINDS[i % P.KINDS.length], rng);
    var keys = Object.keys(q.answer);
    for (var j = 0; j < keys.length; j++) {
      var v = q.answer[keys[j]];
      if (!(v > 0) || v !== Math.floor(v)) return q.kind + ' ' + keys[j] + '=' + v;
    }
    var nums = last(q).match(/(\d+) cm$/);
    var want = q.kind === 'wire' ? q.answer.h : q.ans;
    if (!nums || Number(nums[1]) !== want) return q.kind + ' 풀이 끝';
    if (/undefined|NaN/.test(P.questionText(q) + P.solutionLines(q).join())) return q.kind + ' 글';
    if (!P.grade(q, q.answer, false).correct || !P.grade(q, q.answer, true).correct) return q.kind + ' 정답 채점';
    if (q.kind === 'fold' && q.W <= q.H) return 'fold 모양';
    if (q.kind === 'wire' && q.short < 2) return 'wire 짧은 변';
    return null;
  });

  // ---- 입력 -------------------------------------------------------------
  eq(['360', ' ３６０ ', '360cm', '10개'].map(function (s) { return P.parseNum(s).value; }).join(), '360,360,360,10', '숫자 읽기');
  eq(P.parseNum('').error + ':' + P.parseNum('스물').error, 'empty:format', '빈칸·글자');
  eq([P.numJ(8, '은는'), P.numJ(9, '은는'), P.numJ(20, '은는')].join(), '8은,9는,20은', '수 뒤 조사');

  global.PERIMETER_TEST_RESULTS = results;

  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
