/* cut.js 검증. test.html 에서 실행되고, node js/cut.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var S = global.Cut || require('./cut.js');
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
  eq(S.questionText(g), '가로가 15 cm인 직사각형 모양의 종이를 한 변이 3 cm인 정사각형 모양으로 남김없이 잘랐더니 모두 10개가 되었습니다. 종이를 자르기 전 직사각형의 둘레는 몇 cm일까요?', '대표문제 7 문장');
  eq(S.inputKeys(g).join() + ' / ' + S.answerText(g), 'a,b,h,ans / 42 cm', '대표문제 7: 가로 5개, 세로 2개, 세로 6 cm, 둘레 42 cm');
  eq(S.grade(g, { a: 5, b: 2, h: 6, ans: 42 }).correct, true, '대표문제 7 정답 (사진 속 첫 칸 5)');
  eq([
    mistake(g, { a: 5, b: 5, h: 15, ans: 60 }),
    mistake(g, { a: 5, b: 2, h: 2, ans: 34 }),
    mistake(g, { a: 5, b: 2, h: 6, ans: 21 }),
    mistake(g, { a: 5, b: 2, h: 6, ans: 90 })
  ].join(), 'subtract,gaveCount,half,area', '대표문제 7 실수: 10 − 5, 세로 = 개수, 가로 + 세로, 넓이');

  var side = S.worksheet('side');
  eq(S.questionText(side).slice(0, 18) + ' / ' + S.answerText(side), '가로가 18 cm인 직사각형 모양 / 2 cm', '7-1 답 2 cm');
  eq([1, 18].map(function (v) { return mistake(side, { ans: v }); }).join(), 'gaveCount,lineUp', '7-1 실수: 1개, 9 × 2 = 18');

  var perim = S.worksheet('perim');
  eq(S.questionText(perim).slice(0, 4) + ' / ' + S.solutionLines(perim).join(' | '),
    '세로가  / 세로에 만들어지는 정사각형: 24 ÷ 6 = 4(개) | 가로에 만들어지는 정사각형: 20 ÷ 4 = 5(개) | 가로: 6 × 5 = 30 (cm) | 둘레: 30 + 24 + 30 + 24 = 108 (cm)',
    '7-2 풀이, 답 108 cm');
  eq([54, 720, 480].map(function (v) { return mistake(perim, { ans: v }); }).join(), 'half,area,addSmall', '7-2 실수');

  var rest = S.worksheet('rest');
  eq(S.solutionLines(rest).join(' | '),
    '남는 1 cm를 빼면 25 − 1 = 24 → 가로에 24 ÷ 4 = 6(개) | 세로에 만들어지는 정사각형: 18 ÷ 6 = 3(개) | 세로: 4 × 3 = 12 (cm) | 둘레: 25 + 12 + 25 + 12 = 74 (cm)',
    '7-3 풀이, 답 74 cm');
  eq([72, 37].map(function (v) { return mistake(rest, { ans: v }); }).join(), 'usedCut,half', '7-3 실수: 24 cm로 둘레, 가로 + 세로');

  var rect = S.worksheet('rect');
  eq(S.solutionLines(rect).join(' | '),
    '그림에서 작은 직사각형은 가로로 7개, 세로로 4줄 | 작은 직사각형의 세로: 28 ÷ 4 = 7 (cm) | 작은 직사각형의 가로 + 세로 = 24 ÷ 2 = 12 → 가로: 12 − 7 = 5 (cm) | 처음 직사각형의 가로: 5 × 7 = 35 (cm) | 둘레: (35 + 28) × 2 = 126 (cm)',
    '7-4 풀이, 답 126 cm');
  eq([154, 63].map(function (v) { return mistake(rect, { ans: v }); }).join(), 'square,half', '7-4 실수: 작은 정사각형으로, 가로 + 세로');

  // ---- 무작위 문제 -------------------------------------------------------
  var rng = S.mulberry32(2026);
  all(3000, '모든 종류: 글·그림·풀이 끝 = 답, 정답은 정답, 진단이 정답과 겹치지 않음', function (i) {
    var q = S.generate(S.KINDS[i % S.KINDS.length], rng);
    var txt = S.questionText(q) + S.solutionLines(q).join() + S.figure(q, false) + S.figure(q, true) + S.hint(q);
    if (/undefined|NaN/.test(txt)) return q.kind + ' 글';
    if (!S.solutionLines(q).slice(-1)[0].endsWith('= ' + q.ans + ' (cm)')) return q.kind + ' 풀이 끝';
    if (q.kind === 'rect' && q.sw === q.sh) return 'rect 정사각형';
    if (!S.grade(q, q.answer).correct) return q.kind + ' 정답 채점';
    var v = {};
    Object.keys(q.answer).forEach(function (k) { v[k] = q.answer[k]; });
    v.ans = q.ans + 1;
    return S.grade(q, v).correct ? q.kind + ' 오답이 정답' : null;
  });

  // ---- 입력 -------------------------------------------------------------
  eq(['42', ' ４２ '].map(function (t) { return S.parseNum(t).value; }).join(','), '42,42', '숫자 읽기');
  eq(S.parseNum('').error + ':' + S.parseNum('사십').error, 'empty:format', '빈칸·글자');

  global.CUT_TEST_RESULTS = results;

  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
