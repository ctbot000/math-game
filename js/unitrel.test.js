/* unitrel.js 검증. test.html 에서 실행되고, node js/unitrel.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var S = global.Unitr || require('./unitrel.js');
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

  function withAns(q, over) {
    var v = {};
    Object.keys(q.answer).forEach(function (k) { v[k] = q.answer[k]; });
    Object.keys(over).forEach(function (k) { v[k] = over[k]; });
    return S.grade(q, v);
  }
  function mis(q, over) { return withAns(q, over).mistake; }

  // ---- 학습지 9·6 -------------------------------------------------------
  var len = S.worksheet('len'), time = S.worksheet('time');
  eq(S.answerText(len), '㉠ 100, ㉡ 10, ㉢ 100, ㉣ 10, ㉤ 1000, ㉥ 1000', '9 답');
  eq(S.answerText(time), '㉠ 60, ㉡ 60, ㉢ 24', '6 답');
  eq([mis(len, { a0: 10 }), mis(len, { a1: 100 }), mis(len, { a2: 1000 }), mis(len, { a4: 110 }), mis(len, { a5: 110 }), mis(len, { a3: 7 })].join(),
    'unitOnly,unitOnly,zeros,add,add,calc', '9 진단');
  eq([mis(time, { a2: 60 }), mis(time, { a2: 12 }), mis(time, { a0: 100 }), mis(time, { a1: 30 })].join(),
    'day60,twelve,hundred,calc', '6 진단');
  eq(withAns(len, { a1: 1, a3: 1 }).step, 'a1', '처음 틀린 칸으로 진단');
  eq(S.tip(len, {}, withAns(len, { a0: 10 })), '㉠ 단위만 봤어요. mm → cm는 10배지만 수도 5에서 50으로 바뀌었어요. 50cm = 500mm이고, 5mm의 100배예요.', '9 ㉠ 팁');
  eq(S.solutionLines(len)[4] + ' / ' + S.solutionLines(len)[0], '㉤ 100배의 10배 → 100 × 10 = 1000(배) / ㉠ 50cm = 500mm → 5mm × 100 = 500mm', '9 풀이');
  eq(S.solutionLines(time)[2], '㉢ 1일 = 24시간 → 1시간 × 24 = 24시간', '6 풀이');
  var nl = S.generate('len', S.mulberry32(1));
  eq(/numOnly|unitOnly|zeros|calc/.test(mis(nl, { a0: nl.nodes[1].n / nl.nodes[0].n === nl.arcs[0].ans ? 1 : 3 })), true, '무작위 진단 동작');

  // ---- 무작위 문제 -------------------------------------------------------
  var TIPS = ['calc', 'add', 'day60', 'twelve', 'hundred', 'unitOnly', 'numOnly', 'zeros'];
  var rng = S.mulberry32(2026);
  all(3000, '모든 종류: 정답은 정답, 수와 글이 맞음', function (i) {
    var k = S.KINDS[i % S.KINDS.length];
    var q = S.generate(k, rng);
    if (!withAns(q, {}).correct) return k + ' 정답 채점';
    if (withAns(q, { a0: q.answer.a0 + 1 }).correct) return k + ' 오답이 정답';
    var bad = q.arcs.filter(function (a) { return !(a.ans >= 2 && a.ans <= 100000 && a.ans === Math.round(a.ans)); });
    if (bad.length) return k + ' 배 ' + bad[0].ans;
    if (q.nodes.some(function (n) { return n.n < 1 || n.n > 999; })) return k + ' 칸의 수';
    var txt = S.questionText(q) + S.solutionLines(q).join() + S.hint(q) + S.figure(q, true) + S.figure(q, false) +
      JSON.stringify(S.lines(q)) + q.arcs.map(function (a) {
        return TIPS.map(function (m) { return S.tip(q, {}, { mistake: m, step: a.key }); }).join();
      }).join();
    if (/undefined|NaN|null|Infinity/.test(txt)) return k + ' 글';
    // 아래 화살표는 위 화살표의 곱
    var prodOk = q.arcs.every(function (a) {
      if (a.top) return true;
      return a.ans === q.arcs.filter(function (b) { return b.top && b.from >= a.from && b.to <= a.to; })
        .reduce(function (p, b) { return p * b.ans; }, 1);
    });
    if (!prodOk) return k + ' 아래 화살표';
    if (k === 'len' && q.arcs.every(function (a) { return q.nodes[a.to].n / q.nodes[a.from].n === a.ans; })) return 'len 단위가 안 바뀜';
    return null;
  });

  // ---- 입력 -------------------------------------------------------------
  eq(['100', ' １０００배 ', '86,400'].map(function (t) { return S.parseNum(t).value; }).join(','), '100,1000,86400', '숫자 읽기');
  eq(S.parseNum('').error + ':' + S.parseNum('백').error, 'empty:format', '빈칸·글자');

  global.UNITREL_TEST_RESULTS = results;

  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
