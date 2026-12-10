/* lentime.js 검증. test.html 에서 실행되고, node js/lentime.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var S = global.Lent || require('./lentime.js');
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

  // ---- 학습지 1-3·1-4·5·8 -----------------------------------------------
  var tape = S.worksheet('tape'), road = S.worksheet('road'), clock = S.worksheet('clock'), day = S.worksheet('day');
  eq([tape, road, clock, day].map(S.answerText).join(' / '), '9 cm 8 mm / 2 km 300 m / 1시간 20분 42초 / 12시간 44분', '학습지 답');
  eq(JSON.stringify(tape.answer), '{"sCm":46,"sMm":4,"aCm":9,"aMm":8}', '1-3 빈칸');
  eq(JSON.stringify(road.answer) + JSON.stringify(day.answer), '{"now":850,"aKm":2,"aM":300}{"pm":19,"h":12,"m":44}', '1-4·8 빈칸');
  eq(JSON.stringify(clock.answer), '{"sh":2,"sm":47,"ss":30,"eh":4,"em":8,"es":12,"h":1,"m":20,"s":42}', '5 빈칸 (아이 답과 같음)');
  eq([mis(tape, { sCm: 45, sMm: 14 }), mis(tape, { aCm: 46, aMm: 4 }), mis(tape, { aCm: 10, aMm: 2 }), mis(tape, { aCm: 9, aMm: 98 })].join(),
    'noCarry,sumAns,noBorrow,borrow100', '1-3 진단');
  eq([mis(road, { now: 2550 }), mis(road, { now: 1700 }), mis(road, { aKm: 0, aM: 850 }), mis(road, { aKm: 1, aM: 450 }), mis(road, { aKm: 0, aM: 600 })].join(),
    'nowAdd,nowGo,nowAns,noBack,subBoth', '1-4 진단');
  eq([mis(clock, { sh: 3 }), mis(clock, { h: 2, m: 39, s: 18 }), mis(clock, { h: 1, m: 20, s: 82 })].join(), 'hourNext,noBorrow,calc', '5 진단');
  eq([mis(day, { pm: 7 }), mis(day, { h: 0, m: 44 }), mis(day, { h: 13, m: 16 }), mis(day, { h: 12, m: 84 })].join(),
    'noPm,noPm,noBorrow,borrow100', '8 진단');
  eq(withAns(tape, { sCm: 1, aCm: 1 }).step, 0, '처음 틀린 묶음으로 진단');

  // ---- 무작위 문제 -------------------------------------------------------
  var TIPS = {
    tape: ['calc', 'noCarry', 'sumAns', 'noBorrow', 'borrow100'],
    road: ['calc', 'nowAdd', 'nowGo', 'nowBack', 'nowAns', 'noBack', 'subBoth', 'addAll'],
    clock: ['calc', 'hourNext', 'swap', 'noBorrow', 'borrow100'],
    day: ['calc', 'noPm', 'noPmAbs', 'noBorrow', 'borrow100']
  };
  var rng = S.mulberry32(2026);
  all(3000, '모든 종류: 정답은 정답, 수와 글이 맞음', function (i) {
    var k = S.KINDS[i % S.KINDS.length];
    var q = S.generate(k, rng);
    if (!withAns(q, {}).correct) return k + ' 정답 채점';
    var key = S.inputKeys(q).slice(-1)[0], o = {}; o[key] = q.answer[key] + 1;
    if (withAns(q, o).correct) return k + ' 오답이 정답';
    if (!(q.ans > 0)) return k + ' 답 ' + q.ans;
    if (S.inputKeys(q).some(function (x) { return !(q.answer[x] >= 0 && q.answer[x] <= 9999); })) return k + ' 칸 값';
    var txt = S.questionText(q) + S.solutionLines(q).join() + S.hint(q) + S.figure(q, true) + S.figure(q, false) +
      JSON.stringify(S.lines(q)) + TIPS[k].map(function (m) { return S.tip(q, {}, { mistake: m, step: 1 }) + S.tip(q, {}, { mistake: m, step: 0 }); }).join();
    if (/undefined|NaN|null|Infinity/.test(txt)) return k + ' 글';
    if (k === 'clock' && q.e >= 12 * 3600) return 'clock 12시 넘음';
    if (k === 'day' && !(q.rise < 12 * 60 && q.set >= 12 * 60)) return 'day 오전·오후';
    return null;
  });

  // ---- 입력 -------------------------------------------------------------
  eq(['46', ' ８mm ', '2km', '12시간', '850 m'].map(function (t) { return S.parseNum(t).value; }).join(','), '46,8,2,12,850', '숫자 읽기');
  eq(S.parseNum('').error + ':' + S.parseNum('사').error, 'empty:format', '빈칸·글자');

  global.LENTIME_TEST_RESULTS = results;

  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
