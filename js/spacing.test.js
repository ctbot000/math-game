/* spacing.js 검증. test.html 에서 실행되고, node js/spacing.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var S = global.Gap || require('./spacing.js');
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

  function mistake(q, value) { return S.grade(q, value).mistake; }

  // ---- 학습지 ----------------------------------------------------------
  var g = S.worksheet('guide');
  eq(S.questionText(g), '길이가 40 m인 도로의 양쪽에 처음부터 끝까지 5 m 간격으로 나무를 심으려고 합니다. 나무는 모두 몇 그루 필요할까요? (단, 나무의 두께는 생각하지 않습니다.)', '대표문제 8 문장');
  eq(S.inputKeys(g).join() + ' / ' + S.answerText(g), 'gaps,plus,one,ans / 18그루', '대표문제 8: 간격 8, + 1, 한쪽 9, 양쪽 18');
  eq(S.grade(g, { gaps: 8, plus: 1, one: 9, ans: 18 }).correct, true, '대표문제 8 정답 (사진 속 첫 칸 8)');
  eq([
    mistake(g, { gaps: 8, plus: 1, one: 9, ans: 9 }),
    mistake(g, { gaps: 8, plus: 1, one: 9, ans: 16 }),
    mistake(g, { gaps: 8, plus: 1, one: 8, ans: 16 }),
    mistake(g, { gaps: 8, plus: 2, one: 10, ans: 20 })
  ].join(), 'oneSide,noPlus,noPlus,plusWhy', '대표문제 8 실수: 한쪽만, + 1 빠짐, 한쪽 = 간격, + 2');

  var one = S.worksheet('one');
  eq(S.answerText(one) + ' / ' + S.solutionLines(one).join(' | '), '4그루 / 간격의 수: 6 ÷ 2 = 3(군데) | 도로 한쪽의 나무: 3 + 1 = 4(그루)', '8-1 답 4그루 (사진 속 아이 답)');
  eq([3, 5, 8].map(function (v) { return mistake(one, { ans: v }); }).join(), 'noPlus,plusTwo,bothSides', '8-1 실수');

  var both = S.worksheet('both');
  eq(S.questionText(both), '길이가 42 m인 도로의 양쪽에 처음부터 끝까지 6 m 간격으로 가로등을 세우려고 합니다. 가로등은 모두 몇 개 필요할까요? (단, 가로등의 두께는 생각하지 않습니다.)', '8-2 문장');
  eq(S.answerText(both) + ' / ' + [8, 14, 15].map(function (v) { return mistake(both, { ans: v }); }).join(), '16개 / oneSide,noPlus,plusOnce', '8-2 답 16개, 실수');

  var gap = S.worksheet('gap');
  eq(S.questionText(gap), '길이가 18 m인 도로의 양쪽에 처음부터 끝까지 같은 간격으로 나무를 심었습니다. 도로의 양쪽에 심은 나무가 모두 14그루라면 나무를 몇 m 간격으로 심은 것일까요? (단, 나무의 두께는 생각하지 않습니다.)', '8-3 문장');
  eq(S.solutionLines(gap).join(' | '), '도로 한쪽의 나무: 14 ÷ 2 = 7(그루) | 한쪽의 간격의 수: 7 − 1 = 6(군데) | 간격: 18 ÷ 6 = 3 (m)', '8-3 풀이, 답 3 m');
  eq([7, 6].map(function (v) { return mistake(gap, { ans: v }); }).join(), 'gaveCount,gaveCount', '8-3 실수: 그루 수, 간격 수');

  var loop = S.worksheet('loop');
  eq(S.questionText(loop), '세 변이 각각 16 m인 삼각형 모양의 땅의 둘레에 4 m 간격으로 나무를 심으려고 합니다. 세 꼭짓점에도 나무를 심는다면 나무는 모두 몇 그루 필요할까요? (단, 나무의 두께는 생각하지 않습니다.)', '8-4 문장');
  eq(S.answerText(loop) + ' / ' + [13, 15, 4, 5].map(function (v) { return mistake(loop, { ans: v }); }).join(), '12그루 / plusOne,plusVertex,oneSideOnly,oneSideOnly', '8-4 답 12그루, 실수');

  // ---- 무작위 문제 -------------------------------------------------------
  var rng = S.mulberry32(2026);
  all(3000, '모든 종류: 글·그림·풀이 끝 = 답, 정답은 정답, 흔한 실수는 정답이 아님', function (i) {
    var q = S.generate(S.KINDS[i % S.KINDS.length], rng);
    var txt = S.questionText(q) + S.solutionLines(q).join() + S.figure(q, false) + S.figure(q, true);
    if (/undefined|NaN/.test(txt)) return q.kind + ' 글';
    if (!new RegExp('= ' + q.ans + ' ?\\([^)]*\\)$').test(S.solutionLines(q).slice(-1)[0])) return q.kind + ' 풀이 끝';
    if (q.kind === 'loop' && q.L % q.d) return 'loop 꼭짓점';
    if (!S.grade(q, q.answer).correct) return q.kind + ' 정답 채점';
    var v = {};
    Object.keys(q.answer).forEach(function (k) { v[k] = q.answer[k]; });
    v.ans = q.ans + 1;
    return S.grade(q, v).correct ? q.kind + ' 오답이 정답' : null;
  });

  // ---- 입력 -------------------------------------------------------------
  eq(['18', ' １８ '].map(function (t) { return S.parseNum(t).value; }).join(','), '18,18', '숫자 읽기');
  eq(S.parseNum('').error + ':' + S.parseNum('열').error, 'empty:format', '빈칸·글자');

  global.SPACING_TEST_RESULTS = results;

  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
