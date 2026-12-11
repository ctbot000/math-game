/* fraceq.js 검증. test.html 에서 실행되고, node js/fraceq.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var S = global.Frac || require('./fraceq.js');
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

  function mistake(q, w, n, den) { return S.grade(q, { w: w, n: n, den: den }).mistake; }

  // ---- 학습지 ①~⑩ -------------------------------------------------------
  var sheet = [];
  S.KINDS.forEach(function (k) { for (var i = 0; S.worksheet(k, i); i++) sheet.push(S.worksheet(k, i)); });
  eq(sheet.map(function (q) { return S.equation(q) + ' → ' + S.fmt(q.ans, q.d); }).join(' | '),
    '4/9 + □ = 8/9 → 4/9 | □ + 6 4/6 = 8 5/6 → 2 1/6 | □ + 4 5/10 = 7 7/10 → 3 2/10 | ' +
    '3 4/5 + □ = 5 1/5 → 1 2/5 | 3 8/9 + □ = 9 5/9 → 5 6/9 | □ + 8/11 = 3 2/11 → 2 5/11 | □ + 6 4/5 = 10 1/5 → 3 2/5 | ' +
    '□ + 2 5/8 = 3 2/8 → 5/8 | 8 4/15 + □ = 9 2/15 → 13/15 | 6 2/7 + □ = 7 → 5/7 | 8 1/4 − 3/4 = □ → 7 2/4',
    '학습지 ①~⑩ 식과 답');

  var q2 = S.worksheet('borrow', 0);
  eq(S.grade(q2, { w: 1, n: 2, den: 5 }).correct, true, '② 정답 1 2/5 (사진 속 아이 답)');
  eq(S.grade(S.worksheet('borrow', 1), { w: 5, n: 6, den: 9 }).correct, true, '⑤ 정답 5 6/9 (사진 속 아이 답)');
  eq(S.grade(S.worksheet('proper', 0), { w: 0, n: 4, den: 9 }).correct, true, '① 정답 4/9, 자연수 칸은 비워도 됨');
  eq(S.solutionLines(q2).join(' | '),
    '□ = 5 1/5 − 3 4/5 | 5 1/5에서 1을 5/5로 바꾸면 4 6/5 | 자연수끼리 4 − 3 = 1, 분자끼리 6 − 4 = 2 | □ = 1 2/5', '② 풀이');
  eq(S.solutionLines(S.worksheet('whole', 0)).slice(1, 3).join(' | '),
    '7을 6 7/7로 바꾸면 6 7/7 | 자연수끼리 6 − 6 = 0, 분자끼리 7 − 2 = 5', '⑨ 풀이');
  eq([
    mistake(q2, 2, 3, 5), mistake(q2, 2, 2, 5), mistake(q2, 9, 0, 5), mistake(q2, 0, 7, 5), mistake(q2, 1, 2, 0),
    mistake(q2, 1, 7, 5)
  ].join(), 'flip,noBorrowWhole,added,improper,denom,borrowTen', '② 실수: 거꾸로 뺌, 자연수 안 줄임, 더함, 가분수, 분모, 1 = 10');
  var q9 = S.worksheet('whole', 0);
  eq([mistake(q9, 1, 2, 7), mistake(q9, 1, 5, 7)].join(), 'keepNum,keepNum', '⑨ 실수: 7 − 6 = 1에 분자 2 그대로, 1 5/7');
  eq(S.grade(S.worksheet('mixed', 1), { w: 3, n: 1, den: 5 }).correct, true, '④ 3 1/5 도 같은 값이면 정답');

  var q10 = S.worksheet('sub', 0);
  eq(S.solutionLines(q10).join(' | '), '8 1/4에서 1을 4/4로 바꾸면 7 5/4 | 자연수끼리 7 − 0 = 7, 분자끼리 5 − 3 = 2 | □ = 7 2/4', '뺄셈 10 풀이');
  eq([mistake(q10, 7, 2, 4), mistake(q10, 8, 2, 4), mistake(q10, 6, 6, 4), mistake(q10, 8, 2, 4)].join(), ',flip,improper,flip', '뺄셈 10: 정답, 거꾸로 뺀 8 2/4');
  eq(S.grade(q10, { w: 7, n: 2, den: 4 }).correct + ' ' + S.figure(q10, false).indexOf('−'), 'true ' + S.figure(q10, false).indexOf('−'), '뺄셈 10 그림');

  // ---- 무작위 문제 -------------------------------------------------------
  var rng = S.mulberry32(2026);
  all(4000, '모든 종류: 식이 맞음, 단계 조건, 정답은 정답, 흔한 실수는 오답', function (i) {
    var k = S.KINDS[i % S.KINDS.length];
    var q = S.generate(k, rng);
    var d = q.d;
    var u = function (x) { return x.w * d + x.n; };
    if (u(q.a) + u(q.ans) !== u(q.b) || u(q.ans) <= 0) return k + ' 식';
    if (q.ans.n === 0) return k + ' 답이 자연수';
    if (k === 'proper' && (q.a.w || q.b.w || q.ans.w)) return 'proper 자연수';
    if (k === 'mixed' && (q.borrow || !q.ans.w || !q.a.w)) return 'mixed';
    if (k === 'borrow' && (!q.borrow || !q.ans.w)) return 'borrow';
    if (k === 'small' && (q.ans.w || !q.a.w)) return 'small';
    if (k === 'whole' && q.b.n) return 'whole';
    if (k === 'sub' && (!q.borrow || q.pos !== 'sub')) return 'sub';
    var txt = S.solutionLines(q).join() + S.hint(q) + S.figure(q, true);
    if (/undefined|NaN/.test(txt)) return k + ' 글';
    if (S.solutionLines(q).slice(-1)[0] !== S.answerText(q)) return k + ' 풀이 끝';
    if (!S.grade(q, q.answer).correct) return k + ' 정답 채점';
    if (S.grade(q, { w: q.ans.w, n: q.ans.n + 1, den: d }).correct) return k + ' 오답이 정답';
    return null;
  });

  // ---- 입력 -------------------------------------------------------------
  eq(['5', ' １２ '].map(function (t) { return S.parseNum(t).value; }).join(','), '5,12', '숫자 읽기');
  eq(S.parseNum('').error + ':' + S.parseNum('오').error, 'empty:format', '빈칸·글자');

  global.FRACEQ_TEST_RESULTS = results;

  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
