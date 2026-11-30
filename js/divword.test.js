/* divword.js 검증. test.html 에서 실행되고, node js/divword.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var S = global.Divw || require('./divword.js');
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
  function one(kind, list) { var q = S.worksheet(kind); return list.map(function (v) { return mistake(q, { ans: v }); }).join(); }

  // ---- 학습지 (MATH MASTER) --------------------------------------------
  var tape = S.worksheet('tape');
  eq(S.questionText(tape).split('. ')[0] + '.', '길이가 12 m인 색 테이프를 민지, 하늘, 소연 세 사람이 똑같이 나누어 가졌습니다.', '1 문장');
  eq(S.answerText(tape) + ' / ' + one('tape', [4, 6]), '2 m / each,whole', '1 답 2 m, 실수: 4 m 그대로, 12 ÷ 2');

  var boxes = S.worksheet('boxes');
  eq(S.solutionLines(boxes).join(' | '), '처음 만두: 10 × 5 = 50(개) | 먹고 남은 만두: 50 − 1 = 49(개) | 필요한 상자: 49 ÷ 7 = 7(개)', '2 풀이, 답 7개');
  eq(one('boxes', [49]), 'gaveLeft', '2 실수: 남은 만두 수');

  var cards = S.worksheet('cards');
  eq(S.answerText(cards), '24 ÷ 8 = 3', '3 답: 24 ÷ 8 = 3');
  eq(S.grade(cards, { dd: 24, dv: 8, ans: 3 }).correct, true, '3 정답');
  eq([
    mistake(cards, { dd: 24, dv: 6, ans: 4 }),
    mistake(cards, { dd: 26, dv: 8, ans: 3 }),
    mistake(cards, { dd: 24, dv: 4, ans: 6 }),
    mistake(cards, { dd: 12, dv: 4, ans: 3 }),
    mistake(cards, { dd: 24, dv: 8, ans: 4 })
  ].join(), 'notBest,notExact,notCard,notCard,calc', '3 실수: 24 ÷ 6(먼저 생각해 봐요), 나누어떨어지지 않음, 4를 두 번, 없는 카드, 몫 계산');

  var wrong = S.worksheet('wrong');
  eq(S.questionText(wrong), '어떤 수를 4로 나눈 몫에서 6을 빼야 할 것을 잘못하여 어떤 수를 6으로 나눈 몫에서 4를 빼었더니 2가 되었습니다. 바르게 계산한 값은 얼마인지 구해 보세요.', '6 문장');
  eq(S.solutionLines(wrong).join(' | '),
    '잘못한 계산: (어떤 수) ÷ 6 − 4 = 2 → (어떤 수) ÷ 6 = 2 + 4 = 6 | 어떤 수: 6 × 6 = 36 | 바르게 계산: 36 ÷ 4 − 6 = 9 − 6 = 3',
    '6 풀이, 어떤 수 36, 답 3');
  eq([
    mistake(wrong, { n: 12, ans: 0 }), mistake(wrong, { n: 36, ans: 36 }), mistake(wrong, { n: 36, ans: 9 })
  ].join(), 'subFirst,gaveN,noSub', '6 실수: 2 × 6, 어떤 수를 답으로, 몫만');

  eq(S.answerText(S.worksheet('consec')) + ' / ' + one('consec', [8, 24, 9]), '7 / middle,gaveSum,otherEnd', '7 답 7, 실수: 가운데 8, 합 24, 가장 큰 수 9');
  eq(S.answerText(S.worksheet('share')) + ' / ' + one('share', [9, 8, 10]), '11개 / equal,gaveOther,parity', '8 답 11개, 실수: 똑같이 9, 민호 몫 8, 9 + 1');
  eq(S.solutionLines(S.worksheet('share')).slice(1, 3).join(' | '),
    '민호·선아 9개씩 → 연우 27 − 18 = 9(개): 민호보다 많지 않아요 | 민호·선아 8개씩 → 연우 27 − 16 = 11(개): 민호보다 많아요', '8 풀이');
  eq(S.answerText(S.worksheet('fold')) + ' / ' + one('fold', [14]), '7 cm / noHalf', '9 답 7 cm, 실수: 71 − 57 = 14');
  eq(S.answerText(S.worksheet('short')) + ' / ' + one('short', [16, 2, 48]), '8명 / gaveShort,divB,gaveTotal', '10 답 8명, 실수: 16, 16 ÷ 8, 연필 48자루');

  // ---- 무작위 문제 -------------------------------------------------------
  var rng = S.mulberry32(2026);
  all(4000, '모든 종류: 글·그림, 나누어떨어짐, 몫은 한 자리, 정답은 정답, 오답은 오답', function (i) {
    var q = S.generate(S.KINDS[i % S.KINDS.length], rng);
    var txt = S.questionText(q) + S.solutionLines(q).join() + S.hint(q) + S.answerText(q);
    if (/undefined|NaN|\d\.\d/.test(txt)) return q.kind + ' 글 ' + txt;
    if (/undefined|NaN/.test(S.figure(q, false) + S.figure(q, true))) return q.kind + ' 그림';
    if (!(q.ans >= 1) || q.ans % 1) return q.kind + ' 답 ' + q.ans;
    if (q.kind === 'cards' && q.eqs.some(function (e) { return e.dd % e.dv || e.q > 9; })) return 'cards 식';
    if (q.kind === 'wrong' && (q.n / q.b - q.a !== q.r || q.n % q.b)) return 'wrong 식';
    if (q.kind === 'share' && !(q.ans > (q.T - q.ans) / 2 && q.ans - 2 <= (q.T - q.ans + 2) / 2)) return 'share 최소 아님 ' + q.T;
    if (!S.grade(q, q.answer).correct) return q.kind + ' 정답 채점';
    var v = {};
    Object.keys(q.answer).forEach(function (k) { v[k] = q.answer[k]; });
    v.ans = q.ans + 1;
    return S.grade(q, v).correct ? q.kind + ' 오답이 정답' : null;
  });

  // ---- 입력 -------------------------------------------------------------
  eq(['7', ' ７ '].map(function (t) { return S.parseNum(t).value; }).join(','), '7,7', '숫자 읽기');
  eq(S.parseNum('').error + ':' + S.parseNum('일곱').error, 'empty:format', '빈칸·글자');

  global.DIVWORD_TEST_RESULTS = results;

  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
