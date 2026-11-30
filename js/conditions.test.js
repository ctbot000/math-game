/* conditions.js 검증. test.html 에서 실행되고, node js/conditions.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var S = global.Cond || require('./conditions.js');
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

  // ---- 학습지 5-3 -------------------------------------------------------
  var w3 = S.worksheet('two');
  eq(S.conditions(w3).join(' / '), '4와 7로 모두 나누어집니다. / 60보다 작습니다. / 십의 자리 수가 일의 자리 수보다 1만큼 더 작습니다.', '5-3 조건');
  eq(S.solutionLines(w3).join(' | '),
    '7로 나누어지는 두 자리 수 중 60보다 작은 수: 14, 21, 28, 35, 42, 49, 56 | 4로도 나누어지는 수: 28, 56 | 그중 십의 자리 수가 일의 자리 수보다 1만큼 더 작은 수: 56',
    '5-3 풀이, 답 56');
  eq(S.grade(w3, { ans: 56 }).correct, true, '5-3 정답');
  eq([28, 84, 14, 65, 7].map(function (v) { return mistake(w3, { ans: v }); }).join(),
    'candidate,bound,missedDiv,swap,notTwoDigit', '5-3 실수: 사진 속 「28」, 60 넘음, 7로만, 자리 바꿈, 한 자리');

  // ---- 학습지 5-4 -------------------------------------------------------
  var w4 = S.worksheet('three');
  eq(S.conditions(w4).join(' / '), '3, 6, 9로 모두 나누어집니다. / 55보다 작습니다. / 십의 자리 수를 2배 하면 일의 자리 수가 됩니다.', '5-4 조건');
  eq(S.solutionLines(w4).join(' | '),
    '9로 나누어지는 두 자리 수 중 55보다 작은 수: 18, 27, 36, 45, 54 | 6으로도 나누어지는 수: 18, 36, 54 | 3으로도 나누어지는 수: 18, 36, 54 | 그중 십의 자리 수를 2배 하면 일의 자리 수가 되는 수: 36',
    '5-4 풀이, 답 36');
  eq([18, 24, 63].map(function (v) { return mistake(w4, { ans: v }); }).join(), 'candidate,missedDiv,swap', '5-4 실수: 18, 3·6으로만(24), 63');

  var mm = S.worksheet('sub');
  eq(S.conditions(mm).join(' / '), '3, 4, 6으로 모두 나누어집니다. / 60보다 작습니다. / 일의 자리 수에서 십의 자리 수를 빼면 4가 됩니다.', 'MATH MASTER 4 조건');
  eq(S.solutionLines(mm).slice(-2).join(' | '), '3으로도 나누어지는 수: 12, 24, 36, 48 | 그중 일의 자리 수에서 십의 자리 수를 빼면 4가 되는 수: 48', 'MATH MASTER 4 풀이, 답 48');
  eq([36, 84, 30].map(function (v) { return mistake(mm, { ans: v }); }).join(), 'candidate,swap,missedDiv', 'MATH MASTER 4 실수: 36(차 3), 자리 바꿈, 6으로만');

  var lst = S.worksheet('list');
  eq(S.inputKeys(lst).join(), 'c0,c1,c2,ans', '차례로: 후보 셋, 답');
  eq(S.grade(lst, { c0: 54, c1: 18, c2: 36, ans: 36 }).correct, true, '후보 순서는 상관없음');
  eq([
    mistake(lst, { c0: 18, c1: 18, c2: 36, ans: 36 }),
    mistake(lst, { c0: 18, c1: 27, c2: 36, ans: 36 }),
    mistake(lst, { c0: 18, c1: 36, c2: 72, ans: 36 })
  ].join(), 'repeat,missedDiv,bound', '후보 칸 실수: 두 번, 6으로 안 나누어짐, 55 넘음');

  eq([4, 7, 6, 10].map(S.wa).join() + ' / ' + [9, 6, 7, 3, 10].map(S.ro).join(), '4와,7과,6과,10과 / 9로,6으로,7로,3으로,10으로', '조사');

  // ---- 무작위 문제 -------------------------------------------------------
  var rng = S.mulberry32(2026);
  all(4000, '모든 종류: 답 하나, 후보 2~5개, 풀이 끝 = 답, 정답은 정답', function (i) {
    var q = S.generate(S.KINDS[i % S.KINDS.length], rng);
    if (q.sols.length !== 1) return q.kind + ' 답 ' + q.sols.length + '개';
    if (q.cands.length < 2 || q.cands.length > 5) return q.kind + ' 후보 ' + q.cands.length;
    if (!S.divAll(q.ans, q.divs) || !S.inBound(q, q.ans) || !S.relOk(q, q.ans)) return q.kind + ' 답이 조건을 안 맞음';
    if ((q.kind === 'three' || q.kind === 'sub') && q.divs.length !== 3) return q.kind + ' 나누는 수';
    if (q.kind === 'sub' && !/minus/.test(q.rel)) return 'sub 자리 조건 ' + q.rel;
    var txt = S.conditions(q).join() + S.solutionLines(q).join();
    if (/undefined|NaN|: $|: ,/.test(txt)) return q.kind + ' 글 ' + txt;
    if (!new RegExp(': ' + q.ans + '$').test(S.solutionLines(q).slice(-1)[0])) return q.kind + ' 풀이 끝';
    return S.grade(q, q.answer).correct ? null : q.kind + ' 정답 채점';
  });

  // ---- 입력 -------------------------------------------------------------
  eq(['56', ' ５６ '].map(function (t) { return S.parseNum(t).value; }).join(','), '56,56', '숫자 읽기');
  eq(S.parseNum('').error + ':' + S.parseNum('오십육').error, 'empty:format', '빈칸·글자');

  global.CONDITIONS_TEST_RESULTS = results;

  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
