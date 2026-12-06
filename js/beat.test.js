/* beat.js 검증. test.html 에서 실행되고, node js/beat.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var S = global.Beat || require('./beat.js');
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
  function correct(q, w, n, den) { return S.grade(q, { w: w, n: n, den: den }).correct; }

  // ---- 학습지 ①~④ -------------------------------------------------------
  var sheet = [];
  S.KINDS.forEach(function (k) { for (var i = 0; S.worksheet(k, i); i++) sheet.push(S.worksheet(k, i)); });
  eq(sheet.map(function (q) { return S.expression(q) + ' = ' + S.answerText(q); }).join(' | '),
    '8/16 + 8/16 + 1 = 2 | 8/16 + 8/16 + 2 + 1 = 4 | 4/16 + 4/16 + 8/16 + 1 = 2 | 4/16 + 4/16 + 1 + 1 8/16 = 3',
    '학습지 ①~④ 식과 답');

  var q2 = S.worksheet('whole', 1), q3 = S.worksheet('whole', 2), q4 = S.worksheet('dot', 0);
  eq([correct(q2, 4, 0, 0), correct(q3, 2, 0, 0), correct(q3, 2, 0, 16)].join(), 'true,true,true',
    '②③ 정답 4, 2 (사진 속 아이 답), 0/16 을 써도 정답');
  eq(mistake(q4, 2, 16, 16), 'improper', '④ 사진 속 아이 답 2 16/16 — 값은 맞지만 1로 올리지 않음');
  eq(S.tip(q4, { w: 2, n: 16, den: 16 }, { mistake: 'improper' }),
    '값은 맞아요. 16/16은 1이에요 — 자연수로 올려 3이라고 써요.', '④ 가분수 팁');
  eq([mistake(q4, 2, 8, 16), mistake(q4, 1, 0, 0), mistake(q4, 0, 16, 32)].join(),
    'noDot,fracOnly,denom', '④ 실수: 점을 안 셈(2 8/16), 분수만(16/16 → 1), 분모끼리 더함');
  eq([mistake(q2, 3, 0, 0), mistake(q3, 2, 4, 16)].join(), 'halfOne,flags', '②③ 실수: 2분음표 1박, 꼬리 헷갈림');
  eq(S.solutionLines(q4).join(' | '),
    '4/16 + 4/16 + 1 + 1 8/16 | 분수끼리 4/16 + 4/16 + 8/16 = 16/16 = 1 | 자연수끼리 1 + 1 = 2 | 1 + 2 = 3', '④ 풀이');
  eq(S.solutionLines(S.worksheet('whole', 0)).slice(-2).join(' | '), '자연수끼리 1 | 1 + 1 = 2', '① 풀이 끝');

  // ---- 무작위 문제 -------------------------------------------------------
  var rng = S.mulberry32(2026);
  all(3000, '모든 종류: 단계 조건, 정답은 정답, 실수는 오답', function (i) {
    var k = S.KINDS[i % S.KINDS.length];
    var q = S.generate(k, rng);
    var has = function (key) { return q.notes.some(function (x) { return x.k === key; }); };
    if (q.u > 64 || q.notes.length < 3) return k + ' 크기';
    if (k !== 'frac' && q.ans.n) return k + ' 답이 자연수가 아님';
    if (k === 'frac' && !q.ans.n) return 'frac 답이 자연수';
    if (k === 'whole' && (has('qd') || has('ed') || has('t'))) return 'whole 음표';
    if (k === 'dot' && !(has('qd') || has('ed'))) return 'dot 점음표 없음';
    var txt = S.solutionLines(q).join() + S.hint(q) + S.figure(q, true) + S.tip(q, { w: 0, n: 1, den: 16 }, S.grade(q, { w: 0, n: 1, den: 16 }));
    if (/undefined|NaN/.test(txt)) return k + ' 글';
    if (!/ = /.test(S.solutionLines(q).slice(-1)[0]) || S.solutionLines(q).slice(-1)[0].split(' = ').pop() !== S.answerText(q)) return k + ' 풀이 끝';
    if (!S.grade(q, q.answer).correct) return k + ' 정답 채점';
    if (S.grade(q, { w: q.ans.w, n: q.ans.n + 1, den: 16 }).correct) return k + ' 오답이 정답';
    if (S.grade(q, { w: q.ans.w - 1, n: q.ans.n + 16, den: 16 }).mistake !== 'improper') return k + ' 가분수';
    return null;
  });

  // ---- 입력 -------------------------------------------------------------
  var qf = S.generate('frac', S.mulberry32(7));
  eq(S.grade(qf, { w: qf.ans.w, n: qf.ans.n / 2, den: 8 }).correct === (qf.ans.n % 2 === 0), true, '약분한 꼴도 정답');
  eq(['5', ' １２ '].map(function (t) { return S.parseNum(t).value; }).join(','), '5,12', '숫자 읽기');
  eq(S.parseNum('').error + ':' + S.parseNum('오').error, 'empty:format', '빈칸·글자');

  global.BEAT_TEST_RESULTS = results;

  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
