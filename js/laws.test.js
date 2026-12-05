/* laws.js 검증. test.html 에서 실행되고, node js/laws.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var S = global.Laws || require('./laws.js');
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

  function mistake(q, x) { return S.grade(q, { x: x }).mistake; }

  // ---- 학습지 (1)~(4) ----------------------------------------------------
  eq(S.KINDS.map(function (k) { var q = S.worksheet(k); return S.equation(q) + ' → ' + q.ans; }).join(' | '),
    '23 × 3 = □ × 23 → 3 | 4 × (10 × 2) = (4 × □) × 2 → 10 | ' +
    '(20 + 10) × 3 = □ × 3 + 10 × 3 → 20 | 12 × (3 + 6) = 12 × 3 + □ × 6 → 12',
    '학습지 (1)~(4) 식과 답');
  eq(S.KINDS.map(function (k) { return S.worksheet(k, 1); }).join(), ',,,', '학습지 문제는 단계마다 하나');

  var q3 = S.worksheet('distL'), q4 = S.worksheet('distR');
  eq(mistake(q3, 60), 'product', '(3) 사진 속 오답 60 = 20 × 3');
  eq(mistake(q3, 90), 'total', '(3) 식 전체의 값 90');
  eq(mistake(q3, 30), 'sum', '(3) 괄호 안의 합 30');
  eq(mistake(q3, 10), 'other', '(3) 식에 있는 다른 수 10');
  eq(mistake(q4, 1), null, '(4) 사진 속 오답 1 — 진단 없음(calc)');
  eq(mistake(q4, 42), 'oneTerm', '(4) 옆 계산 12 × 3 + 6 = 42');
  eq(mistake(q4, 72), 'product', '(4) 12 × 6 = 72');
  eq(mistake(q4, 108), 'total', '(4) 식 전체의 값 108');
  eq(mistake(S.worksheet('assoc'), 40), 'product', '(2) 4 × 10 = 40');
  eq(S.grade(S.worksheet('comm'), { x: 3 }).correct, true, '(1) 정답 3 (사진 속 아이 답)');
  eq(S.grade(S.worksheet('assoc'), { x: 10 }).correct, true, '(2) 정답 10 (사진 속 아이 답)');

  eq(S.solutionLines(q3).slice(1).join(' / '),
    '왼쪽: (20 + 10) × 3 = 30 × 3 = 90 / 오른쪽: 20 × 3 + 10 × 3 = 60 + 30 = 90', '(3) 풀이');
  eq(S.solutionLines(S.worksheet('assoc')).slice(1, 3).join(' / '),
    '왼쪽: 4 × (10 × 2) = 4 × 20 = 80 / 오른쪽: (4 × 10) × 2 = 40 × 2 = 80', '(2) 풀이');
  eq(S.hint(q4).slice(0, 40), '12 × (3 + 6)은 3에도 6에도 각각 12를 곱해 더해요. □에는', '(4) 힌트 조사');
  eq(S.hint(q3).slice(0, 23), '(20 + 10)에 3을 곱하면, 20에도', '(3) 힌트 조사');

  var l = S.lines(q3)[0];
  eq(l[0] + '[' + l[1].input + ']' + l[2], '(20 + 10) × 3 = [x] × 3 + 10 × 3', '(3) 빈칸 줄');
  l = S.lines(q4)[0];
  eq(l[0] + '[' + l[1].input + ']' + l[2], '12 × (3 + 6) = 12 × 3 + [x] × 6', '(4) 빈칸 줄');

  // ---- 무작위 ----------------------------------------------------------
  var rng = S.mulberry32(7);
  var holes = {};
  all(800, '무작위 문제', function (i) {
    var k = S.KINDS[i % 4];
    var q = S.generate(k, rng);
    holes[k + q.hole] = true;
    var full = q.right.slice(); full[q.hole] = q.ans;
    if (S.evalTokens(full) !== q.value) return k + ' 양쪽 값 ' + S.equation(q);
    if (q.right.filter(function (t) { return t === '□'; }).length !== 1) return k + ' 빈칸 수';
    var txt = S.solutionLines(q).join() + S.hint(q) + S.lines(q)[0].map(function (t) { return typeof t === 'string' ? t : ''; }).join();
    if (/undefined|NaN/.test(txt)) return k + ' 글';
    if (/[013678]\)?(를|는) |[2459]\)?(을|은) /.test(txt)) return k + ' 조사 ' + txt;
    if (!S.grade(q, q.answer).correct) return k + ' 정답 채점';
    if (S.grade(q, { x: q.ans + 1 }).correct) return k + ' 오답이 정답';
    // 빈칸에 다른 수를 넣으면 양쪽 값이 달라야 답이 하나
    full[q.hole] = q.ans + 1;
    if (S.evalTokens(full) === q.value) return k + ' 답이 둘';
    return null;
  });
  eq(Object.keys(holes).length, 15, '빈칸 자리 고루 (결합법칙은 괄호 방향 둘)');

  // ---- 입력 -------------------------------------------------------------
  eq(['5', ' １２ '].map(function (t) { return S.parseNum(t).value; }).join(','), '5,12', '숫자 읽기');
  eq(S.parseNum('').error + ':' + S.parseNum('오').error, 'empty:format', '빈칸·글자');

  global.LAWS_TEST_RESULTS = results;

  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
