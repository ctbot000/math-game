/* quotient.js 검증. test.html 에서 실행되고, node js/quotient.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var S = global.Quot || require('./quotient.js');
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
  var box = S.worksheet('box');
  eq(S.equation(box) + ' → ' + S.answerText(box), '10 ÷ □ = 8 ÷ 4 → □ = 5', '4-1 답 5');
  eq(S.solutionLines(box).join(' | '), '8 ÷ 4 = 2 → 10 ÷ □ = 2 | □ × 2 = 10 → □ = 5', '4-1 풀이');
  eq([2, 20, 4, 6, 9].map(function (v) { return mistake(box, { x: v }); }).join(),
    'gaveQuot,multiplied,copied,calc,', '4-1 실수: 사진 속 「2」(몫), 10 × 2, 4를 그대로, 계산');

  var sum = S.worksheet('sum');
  eq(S.answerText(sum), '㉠ = 4, ㉡ = 6', '대표문제 4 답');
  eq(S.inputKeys(sum).join(), 'r0,r1,r2,r3,g,n', '대표문제 4: ㉠ 후보마다 ㉡, 그다음 답');
  eq(S.solutionLines(sum).join(' | '),
    '8을 나눌 수 있는 수(곱해서 8이 되는 수): 1, 2, 4, 8 | ㉠ = 1 → 8 ÷ 1 = 8 → ㉡ = 8 × 3 = 24 | ㉠ = 2 → 8 ÷ 2 = 4 → ㉡ = 4 × 3 = 12 | ㉠ = 4 → 8 ÷ 4 = 2 → ㉡ = 2 × 3 = 6 | ㉠ = 8 → 8 ÷ 8 = 1 → ㉡ = 1 × 3 = 3 | ㉠ + ㉡ = 10이고 ㉠ < ㉡인 경우: ㉠ = 4, ㉡ = 6',
    '대표문제 4 풀이');
  var full = { r0: 24, r1: 12, r2: 6, r3: 3, g: 4, n: 6 };
  eq(S.grade(sum, full).correct, true, '대표문제 4 정답 (사진 속 24, 12)');
  eq([
    mistake(sum, { r0: 24, r1: 12, r2: 2, r3: 3, g: 4, n: 6 }),
    mistake(sum, { r0: 24, r1: 12, r2: 6, r3: 3, g: 6, n: 4 }),
    mistake(sum, { r0: 24, r1: 12, r2: 6, r3: 3, g: 3, n: 7 })
  ].join(), 'noTimes,swap,onlySum', '대표문제 4 실수: ㉡ = 몫, 자리 바꿈, 합만 맞춤');

  var pairs = S.worksheet('pairs');
  eq(S.answerText(pairs), '(1, 18), (3, 6), (9, 2)', '4-2 답');
  eq(S.grade(pairs, { g0: 9, n0: 2, g1: 1, n1: 18, g2: 3, n2: 6 }).correct, true, '4-2 순서는 상관없음');
  eq(mistake(pairs, { g0: 1, n0: 18, g1: 1, n1: 18, g2: 3, n2: 6 }), 'repeat', '4-2 같은 경우 두 번');
  eq(mistake(pairs, { g0: 1, n0: 18, g1: 3, n1: 3, g2: 9, n2: 2 }), 'noTimes', '4-2 ㉡ = 몫');
  var p12 = S.generate('pairs', S.mulberry32(1));
  while (p12.a !== 12) p12 = S.generate('pairs', Math.random);
  var v12 = {};
  p12.sols.forEach(function (r, i) { v12['g' + i] = r.g; v12['n' + i] = r.n; });
  v12.g0 = 1; v12.n0 = 12 * p12.c;
  eq(mistake(p12, v12) + ' / ' + S.rowNote(p12, p12.rows[0]).text, 'bigQuot / 몫 12는 두 자리 수', '몫이 두 자리 (12 ÷ 1)');

  var diff = S.worksheet('diff');
  eq(S.questionText(diff) + ' ' + S.answerText(diff), '㉡이 ㉠보다 1만큼 더 큰 수일 때, ㉠과 ㉡에 알맞은 수를 각각 구해 보세요. ㉠ = 5, ㉡ = 6', '4-3 답');
  eq([
    mistake(diff, { g: 6, n: 5 }), mistake(diff, { g: 5, n: 2 }), mistake(diff, { g: 3, n: 4 }), mistake(diff, { g: 2, n: 15 })
  ].join(), 'swap,noTimes,onlyDiff,otherPair', '4-3 실수');

  var digit = S.worksheet('digit');
  eq(S.answerText(digit), '㉠ = 4, ㉡ = 9', '4-4 답');
  eq([
    mistake(digit, { g: 6, n: 6 }), mistake(digit, { g: 3, n: 12 }), mistake(digit, { g: 9, n: 4 }), mistake(digit, { g: 4, n: 3 })
  ].join(), 'same,twoDigit,swap,noTimes', '4-4 실수: 같은 수, 두 자리, 자리 바꿈, ㉡ = 몫');

  var place = S.worksheet('place');
  eq(S.equation(place) + ' → ' + S.answerText(place), '6 ÷ ㉠ = ㉡ ÷ 5 → ㉠ = 3, ㉡ = 10', 'MATH MASTER 5 답');
  eq(S.solutionLines(place).slice(1).join(' | '),
    '㉠ = 1 → 6 ÷ 1 = 6 → ㉡ = 6 × 5 = 30 | ㉠ = 2 → 6 ÷ 2 = 3 → ㉡ = 3 × 5 = 15 | ㉠ = 3 → 6 ÷ 3 = 2 → ㉡ = 2 × 5 = 10 | ㉠ = 6 → 6 ÷ 6 = 1 → ㉡ = 1 × 5 = 5 | ㉠ 한 자리, ㉡ 두 자리, ㉠ + ㉡ = 13인 경우: ㉠ = 3, ㉡ = 10',
    'MATH MASTER 5 풀이');
  eq([
    mistake(place, { g: 10, n: 3 }), mistake(place, { g: 3, n: 2 }), mistake(place, { g: 6, n: 5 }), mistake(place, { g: 2, n: 15 }), mistake(place, { g: 4, n: 9 })
  ].join(), 'swap,noTimes,place,otherPair,onlySum', 'MATH MASTER 5 실수: 자리 바꿈, ㉡ = 몫, ㉡이 한 자리, 합이 다름, 합만');

  eq(S.divisors(12).join() + ' / ' + [10, 9, 12, 8].map(function (n) { return S.josa(n, '을를'); }).join(), '1,2,3,4,6,12 / 10을,9를,12를,8을', '나눌 수 있는 수, 조사');

  // ---- 무작위 문제 -------------------------------------------------------
  var rng = S.mulberry32(2026);
  all(3000, '모든 종류: 답이 식과 조건을 만족, 답이 하나(또는 모든 경우), 정답은 정답', function (i) {
    var q = S.generate(S.KINDS[i % S.KINDS.length], rng);
    var txt = S.questionText(q) + S.solutionLines(q).join() + S.answerText(q);
    if (/undefined|NaN/.test(txt)) return q.kind + ' 글';
    if (q.kind === 'box') {
      if (q.a / q.x !== q.b / q.c || q.a % q.x || q.b % q.c) return 'box 식';
      if (q.x === q.c) return 'box 쉬움';
    } else {
      if (q.kind !== 'pairs' && q.sols.length !== 1) return q.kind + ' 답 ' + q.sols.length + '개';
      if (q.sols.some(function (r) { return q.a / r.g !== r.n / q.c; })) return q.kind + ' 식';
      if (q.rows.length > 6) return q.kind + ' 후보가 너무 많음';
    }
    if (!S.solutionLines(q).slice(-1)[0].endsWith(S.answerText(q))) return q.kind + ' 풀이 끝';
    return S.grade(q, q.answer).correct ? null : q.kind + ' 정답 채점';
  });

  // ---- 입력 -------------------------------------------------------------
  eq(['5', ' ５ ', '18'].map(function (t) { return S.parseNum(t).value; }).join(','), '5,5,18', '숫자 읽기');
  eq(S.parseNum('').error + ':' + S.parseNum('다섯').error, 'empty:format', '빈칸·글자');

  global.QUOTIENT_TEST_RESULTS = results;

  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
