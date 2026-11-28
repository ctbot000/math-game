/* stairs.js 검증. test.html 에서 실행되고, node js/stairs.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var S = global.Stairs || require('./stairs.js');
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

  // ---- 학습지 8-3 -------------------------------------------------------
  var w = S.worksheet();
  eq(S.questionText(w), '한 변이 1 cm인 정사각형 모양의 색종이를 그림과 같은 규칙으로 이어 붙여 도형을 만듭니다. 둘레가 32 cm인 도형을 만들려면 색종이는 몇 장 필요할까요?', '8-3 문장');
  eq(S.solutionLines(w).join(' | '),
    '둘레: 첫째 4 cm, 둘째 8 cm, 셋째 12 cm, … → 4 cm씩 늘어나요 | 4 × 8 = 32 → 둘레가 32 cm인 도형은 여덟째 도형 | 여덟째 도형의 색종이: 1 + 2 + 3 + 4 + 5 + 6 + 7 + 8 = 36장',
    '8-3 풀이, 답 36장');
  eq(S.grade(w, { ans: 36 }).correct, true, '8-3 정답');
  eq([8, 64, 32, 45, 28, 37].map(function (v) { return mistake(w, { ans: v }); }).join(),
    'gaveStep,square,gavePerim,offByOne,offByOne,calc', '8-3 실수: 사진 속 「8장」, 8×8, 둘레, 한 단계 어긋남, 계산');

  // ---- 둘레 규칙 --------------------------------------------------------
  var perims = [];
  for (var n = 1; n <= 15; n++) perims.push(S.countPerimeter(n));
  eq(perims.join(), '4,8,12,16,20,24,28,32,36,40,44,48,52,56,60', '계단 둘레를 칸 단위로 직접 세면 4n');
  eq(S.columns(3).join() + ' / ' + S.tri(8), '3,2,1 / 36', '열 높이, 1 + … + 8');
  eq([1, 2, 8, 10, 12].map(S.ordinal).join(), '첫째,둘째,여덟째,열째,열두째', '몇째');

  // ---- 종류별 -----------------------------------------------------------
  var g = S.generate('guided', S.mulberry32(3));
  eq(S.inputKeys(g).join(), 'n,ans', '차례로: 몇째, 장 수');
  eq(mistake(g, { n: g.P, ans: g.T }), 'gavePerim', '몇째 칸에 둘레');

  var side = S.generate('side', S.mulberry32(5));
  while (side.s === 1 || side.P / 4 === side.n) side = S.generate('side', Math.random);
  eq(mistake(side, { ans: S.tri(side.P / 4) }), 'ignoredSide', '한 변을 1 cm로 봄');

  var rv = S.generate('reverse', S.mulberry32(9));
  while (rv.n === 7) rv = S.generate('reverse', Math.random);   // 일곱째는 28장 = 28 cm
  eq(mistake(rv, { ans: 4 * rv.T }) + ',' + mistake(rv, { ans: rv.T }), 'perSquare,gaveCount', '장 수 → 둘레 실수');

  // ---- 무작위 문제 -------------------------------------------------------
  var rng = S.mulberry32(2026);
  all(2000, '모든 종류: 둘레 = 4·n·s, 장 수 = 1 + … + n, 풀이 끝 = 답, 정답은 정답', function (i) {
    var q = S.generate(S.KINDS[i % S.KINDS.length], rng);
    if (q.P !== S.countPerimeter(q.n) * q.s) return q.kind + ' 둘레';
    if (q.T !== q.n * (q.n + 1) / 2) return q.kind + ' 장 수';
    if (q.n < 3 || q.n > 12 || (q.kind !== 'side' && q.s !== 1)) return q.kind + ' 범위';
    var last = S.solutionLines(q).slice(-1)[0].match(/(\d+)\s*(cm|장)$/);
    if (!last || Number(last[1]) !== q.ans) return q.kind + ' 풀이 끝';
    if (/undefined|NaN/.test(S.questionText(q) + S.solutionLines(q).join())) return q.kind + ' 글';
    return S.grade(q, q.answer).correct ? null : q.kind + ' 정답 채점';
  });

  // ---- 입력 -------------------------------------------------------------
  eq(['36', ' ３６ ', '36장', '32 cm', '8째', '8번째'].map(function (t) { return S.parseNum(t).value; }).join(','), '36,36,36,32,8,8', '숫자 읽기');
  eq(S.parseNum('').error + ':' + S.parseNum('서른').error, 'empty:format', '빈칸·글자');

  global.STAIRS_TEST_RESULTS = results;

  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
