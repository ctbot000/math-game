/* tape.js 검증. test.html 에서 실행되고, node js/tape.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var S = global.Tape || require('./tape.js');
  var results = [];

  function eq(actual, expected, label) {
    var a = String(actual).replace(/\u00a0/g, ' ');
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

  function mistake(q, v) { return S.grade(q, { ans: v }).mistake; }

  // ---- 학습지 4-2 ~ 4-4 --------------------------------------------------
  var q2 = S.worksheet('overlap'), q3 = S.worksheet('piece'), q4 = S.worksheet('rect');
  eq([q2.L, q3.L, q4.P].join(','), '352,330,248', '학습지 전체 길이·네 변의 합');
  eq([q2.ans, q3.ans, q4.ans].join(','), '9,50,6', '학습지 답');
  eq(S.worksheet('overlap', 1), null, '학습지 문제는 단계마다 하나');
  eq(S.questionText(q2), '길이가 58 cm인 테이프 7장을 그림과 같이 일정한 간격으로 겹치게 이어 붙였더니 전체 길이가 352 cm가 되었습니다. 테이프를 몇 cm씩 겹치게 붙였을까요?', '4-2 문장');
  eq(S.questionText(q3), '길이가 같은 테이프 8장을 그림과 같이 10 cm씩 겹치게 이어 붙여 길이가 3 m 30 cm인 테이프를 만들었습니다. 테이프 한 장의 길이는 몇 cm일까요?', '4-3 문장');
  eq(S.questionText(q4), '길이가 24 cm인 테이프 6장을 그림과 같이 일정한 간격으로 겹치게 이어 붙였습니다. 이어 붙인 테이프의 네 변의 길이의 합이 2 m 48 cm일 때 몇 cm씩 겹치게 붙였을까요?', '4-4 문장');

  eq(S.solutionLines(q2).join(' / '),
    '테이프 7장의 길이의 합: 58 × 7 = 406 (cm) / 겹친 길이의 합: 406 − 352 = 54 (cm) / 겹친 곳: 7 − 1 = 6군데 / 한 곳에서 겹친 길이: 54 ÷ 6 = 9 (cm)', '4-2 풀이');
  eq(S.solutionLines(q3).slice(-1)[0], '한 장의 길이를 □라 하면 □ × 8 = 400, 5 × 8 = 40이므로 50 × 8 = 400 → □ = 50 (cm)', '4-3 풀이 끝 — 곱셈으로');
  eq(S.solutionLines(q4)[1], '(가로 + 10) × 2 = 248이니 가로 + 10 = 124, 가로 = 124 − 10 = 114 (cm)', '4-4 가로');

  eq([54, 406].map(function (v) { return mistake(q2, v); }).join(), 'noDiv,sum', '4-2 오답');
  eq([400, 41, 330].map(function (v) { return mistake(q3, v); }).join(), 'noDiv,,', '4-3 오답 (나누어떨어지지 않는 값은 진단 없음)');
  eq([30, 4, 5, 114].map(function (v) { return mistake(q4, v); }).join(), 'noDiv,noHeight,byN,width', '4-4 오답');
  eq(S.grade(q4, { ans: 6 }).correct, true, '4-4 정답');

  // ---- 무작위 ----------------------------------------------------------
  var rng = S.mulberry32(11);
  all(900, '무작위 문제', function (i) {
    var k = S.KINDS[i % 3];
    var q = S.generate(k, rng);
    if (q.L !== q.n * q.w - (q.n - 1) * q.o) return k + ' 길이';
    if (q.o * 2 >= q.w) return k + ' 겹침이 너무 큼';
    if (k !== 'piece' && q.o > 9) return k + ' 구구단 밖 나눗셈';
    if (k === 'piece' && q.w % 10) return k + ' 한 장이 몇십이 아님';
    var txt = S.questionText(q) + S.solutionLines(q).join() + S.hint(q) + S.figure(q, true) + S.figure(q, false);
    if (/undefined|NaN/.test(txt)) return k + ' 글';
    if (!S.grade(q, q.answer).correct) return k + ' 정답 채점';
    if (S.grade(q, { ans: q.ans + 1 }).correct) return k + ' 오답이 정답';
    var vb = S.figure(q, true).match(/viewBox="0 0 (\d+) (\d+)"/);
    if (!vb || +vb[1] > 480) return k + ' 그림 폭';
    return null;
  });

  // ---- 입력 -------------------------------------------------------------
  eq(['9', ' ５０ ', '6cm'].map(function (t) { return S.parseNum(t).value; }).join(','), '9,50,6', '숫자 읽기');
  eq(S.parseNum('').error + ':' + S.parseNum('구').error, 'empty:format', '빈칸·글자');

  global.TAPE_TEST_RESULTS = results;

  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
