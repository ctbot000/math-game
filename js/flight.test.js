/* flight.js 검증. test.html 에서 실행되고, node js/flight.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var S = global.Flight || require('./flight.js');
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

  // ---- 학습지 대표 5·5-1·5-2·5-3·5-4 ---------------------------------------
  var sp = S.worksheet('span'), sp2 = S.worksheet('span', 1), ar = S.worksheet('arrive'), zo = S.worksheet('zone'), z2 = S.worksheet('zone2');
  eq([sp, sp2, ar, zo, z2].map(S.answerText).join(' / '),
    '6시간 20분 / 6시간 55분 / 토요일 오전 7시 30분 / 8월 2일 오후 10시 10분 55초 / 7월 18일 오전 2시 25분 40초', '학습지 답');
  eq(JSON.stringify(sp.answer), '{"aH":2,"aM":5,"bH":4,"bM":15,"h":6,"m":20}', '대표 5 빈칸 (2시간 5분, 4시간 15분)');
  eq(JSON.stringify(ar.answer), '{"aH":2,"aM":0,"bH":7,"bM":30,"dc":1,"ap":0,"h":7,"m":30}', '5-1 빈칸');
  eq(zo.answer.h24 + ',' + z2.answer.diff, '22,13', '5-2 22시, 5-4 13시간');
  eq(S.questionText(sp), '선우네 가족은 일요일 오후 9시 55분에 인천 공항에서 비행기를 타고 다음 날 오전 4시 15분(한국 시각)에 싱가포르에 도착했습니다. ' +
    '선우네 가족이 비행기를 탄 시간은 몇 시간 몇 분일까요?', '대표 5 문장');
  eq(S.questionText(ar), '인천 공항에서 두바이까지는 비행기로 9시간 30분이 걸립니다. 금요일 오후 10시에 인천 공항을 출발한 비행기가 두바이에 도착하는 요일과 시각을 한국 시각으로 구해 보세요.', '5-1 문장');
  eq(S.questionText(z2), '서울이 4월 5일 오전 7시 19분일 때 몬트리올은 4월 4일 오후 6시 19분입니다. 지금 몬트리올이 7월 17일 오후 1시 25분 40초라면 서울은 몇 월 며칠 몇 시 몇 분 몇 초일까요?', '5-4 문장');
  eq([mis(sp, { aH: 14, aM: 5 }), mis(sp, { aH: 3, aM: 5 }), mis(sp, { aH: 3, aM: 55 }), mis(sp, { aH: 2, aM: 45 }), mis(sp, { bH: 16 }),
    mis(sp, { h: 5, m: 40 }), mis(sp, { h: 18, m: 20 })].join(), 'noPm,keepHour,noBorrow,borrow100,addTwelve,subtract,noPm', '대표 5 진단');
  eq([mis(sp2, { h: 5, m: 55 })].join(), 'calc', '5-3 은 받아올림 없음');
  eq([mis(ar, { aH: 14 }), mis(ar, { bH: 9 }), mis(ar, { bH: 11, bM: 30 }), mis(ar, { dc: 0 }), mis(ar, { dc: 0, ap: 1, h: 7 }), mis(ar, { ap: 1, h: 7 }),
    mis(ar, { h: 31 })].join(), 'noPm,lenOnly,addBoth,sameDay,noNext,noNext,over24', '5-1 진단');
  eq([mis(zo, { h24: 14 }), mis(zo, { h24: 2 }), mis(zo, { d: 3 }), mis(zo, { ap: 0 }), mis(zo, { h: 22 }), mis(zo, { d: 3, ap: 1, h: 2 })].join(),
    'wrongWay,absDiff,sameDate,ampm,h24,wrongWay', '5-2 진단');
  eq([mis(z2, { diff: 11 }), mis(z2, { diff: 1 }), mis(z2, { d: 17 }), mis(z2, { d: 17, ap: 0, h: 12 })].join(), 'diffRev,diffNoPm,sameDate,wrongWay', '5-4 진단');
  eq(withAns(sp, { aH: 1, h: 1 }).step, 0, '처음 틀린 묶음으로 진단');

  // ---- 무작위 문제 -------------------------------------------------------
  var TIPS = ['calc', 'noPm', 'keepHour', 'noBorrow', 'borrow100', 'addTwelve', 'noCarry', 'subtract', 'lenOnly', 'addBoth', 'sameDay', 'noNext',
    'ampm', 'over24', 'wrongWay', 'absDiff', 'sameDate', 'h24', 'diffRev', 'diffNoPm'];
  var OWN = { span: [0, 1, 2, 3, 4, 5, 6, 7], arrive: [0, 1, 2, 3, 4, 8, 9, 10, 11, 13], zone: [0, 12, 14, 15, 16, 17], zone2: [0, 12, 14, 16, 17, 18, 19] };
  var rng = S.mulberry32(2026);
  all(3000, '모든 종류: 정답은 정답, 수와 글이 맞음', function (i) {
    var k = S.KINDS[i % S.KINDS.length];
    var q = S.generate(k, rng);
    if (!withAns(q, {}).correct) return k + ' 정답 채점';
    var key = S.inputKeys(q).slice(-1)[0], o = {}; o[key] = q.answer[key] + 1;
    if (withAns(q, o).correct) return k + ' 오답이 정답';
    if (S.inputKeys(q).some(function (x) { return !(q.answer[x] >= 0 && q.answer[x] <= 99); })) return k + ' 칸 값';
    var txt = S.questionText(q) + S.solutionLines(q).join() + S.hint(q) + S.figure(q, true) + S.figure(q, false) + S.answerText(q) +
      JSON.stringify(S.lines(q)) + OWN[k].map(function (m) {
        return [0, 1, 2].map(function (st) { return S.tip(q, {}, { mistake: TIPS[m], step: st }); }).join();
      }).join();
    if (/undefined|NaN|null|Infinity|-\d/.test(txt)) return k + ' 글: ' + txt.match(/.{0,30}(undefined|NaN|null|Infinity|-\d).{0,10}/)[0];
    if (/ 0시|오전 12시|오후 12시/.test(S.questionText(q) + S.answerText(q))) return k + ' 헷갈리는 시각';
    if (k === 'span' && !(q.ans > 0 && q.ans < 15 * 3600)) return 'span 길이';
    if (k === 'arrive' && !(q.b > 0 && q.t < 86400)) return 'arrive 다음 날';
    return null;
  });
  var crossed = 0;
  for (var c = 0; c < 400; c++) { var z = S.generate(c % 2 ? 'zone' : 'zone2', rng); if (z.r.d !== z.d) crossed++; }
  eq(crossed > 200, true, '시차 문제는 대개 날짜가 바뀜 (' + crossed + '/400)');

  // ---- 입력 -------------------------------------------------------------
  eq(['22', ' ８시 ', '13시간', '7월', '18일'].map(function (t) { return S.parseNum(t).value; }).join(','), '22,8,13,7,18', '숫자 읽기');
  eq(S.parseNum('').error + ':' + S.parseNum('오후').error, 'empty:format', '빈칸·글자');

  global.FLIGHT_TEST_RESULTS = results;

  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
