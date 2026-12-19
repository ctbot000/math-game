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

  /** 그림 풀이 속 세로셈을 하나씩 검산한다. 틀리면 그 까닭, 맞으면 null */
  var SEC = { 일: 86400, 시간: 3600, 시: 3600, 분: 60, 초: 1, 월: 0 };
  function secs(text) {
    var v = 0;
    (text.match(/\d+(월|일|시간|시|분|초)/g) || []).forEach(function (t) { v += parseInt(t, 10) * SEC[t.replace(/\d+/, '')]; });
    return v;
  }
  function calcProblem(html) {
    var tables = html.split('<table class="fl-calc"').slice(1);
    for (var i = 0; i < tables.length; i++) {
      var tb = tables[i].split('</table>')[0];
      var m = tb.match(/aria-label="(.*) ([−+]) (.*) = (.*?)"/);
      if (!m) return '식 없음';
      var a = secs(m[1]), b = secs(m[3]), r = secs(m[4]);
      if ((m[2] === '+' ? a + b : a - b) !== r) return m[0];
      // 자리마다 [수, 단위] — 받아내린 위 수도 값이 같아야 한다
      var rows = {};
      tb.split('<tr class="').slice(1).forEach(function (tr) {
        var cls = tr.split('"')[0], cells = tr.split('<td').slice(1).map(function (td) { return td.replace(/^[^>]*>/, '').replace(/<[^>]+>|<\/td>.*$/g, ''); });
        rows[cls] = cells;
      });
      if (rows['is-mark']) {
        var before = 0, after = 0, units = rows['is-top'];
        for (var c = 0; c < units.length; c += 2) {
          if (!units[c]) continue;
          var u = SEC[units[c + 1]], lent = rows['is-mark'][c];
          before += parseInt(units[c], 10) * u;
          after += (/is-lend/.test(tb.split('<tr class="is-mark"')[1].split('</tr>')[0].split('<td')[c + 1]) ? parseInt(lent, 10) : parseInt(units[c], 10)) * u;
        }
        if (/is-lend/.test(tb) && before !== after) return '받아내림 ' + m[0];
      }
      if (m[2] === '+') {
        // 받아올림 표시는 아래 자리 합이 60분(분 → 시) 또는 24시(시 → 일)를 넘을 때만
        var top = rows['is-top'], bot = rows['is-bot'], mark = rows['is-mark'] || [];
        for (var c2 = 0; c2 + 2 < top.length; c2 += 2) {
          var lo = (parseInt(top[c2 + 2], 10) || 0) + (parseInt(bot[c2 + 2], 10) || 0);
          var base = /시/.test(top[c2 + 3] || bot[c2 + 3] || '') ? 24 : /분/.test(top[c2 + 3] || bot[c2 + 3] || '') ? 60 : 0;
          if (!!(base && lo >= base) !== !!mark[c2]) return '받아올림 ' + m[0];
        }
      }
    }
    return null;
  }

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

  // ---- 같은 날 시차·밤을 넘긴 시차 (시차 → 시차 구하기 사이) ---------------
  var g1 = S.worksheet('gap'), g2 = S.worksheet('gap2');
  eq(S.questionText(g1), '서울이 8월 3일 오후 6시 10분일 때 런던은 8월 3일 오전 10시 10분입니다. 서울은 런던보다 몇 시간 빠를까요?', '같은 날 시차 문장');
  eq(S.questionText(g2), '서울이 4월 5일 오전 7시 19분일 때 몬트리올은 4월 4일 오후 6시 19분입니다. 서울은 몬트리올보다 몇 시간 빠를까요?', '밤을 넘긴 시차 문장 (5-4 앞 절반)');
  eq(JSON.stringify(g1.answer) + ' ' + JSON.stringify(g2.answer), '{"sH":18,"cH":10,"diff":8} {"aH":5,"aM":41,"bH":7,"bM":19,"diff":13}', '두 단계 빈칸');
  eq(S.answerText(g1) + ' / ' + S.answerText(g2), '8시간 / 13시간', '두 단계 답');
  eq(JSON.stringify(S.lines(g1)[0]), '["서울 오후 6시 10분 = ",{"input":"sH","unit":"시","label":"서울 24시간제 시"},"10분"]', '분은 칸 뒤에 그대로');
  eq([mis(g1, { sH: 6 }), mis(g1, { cH: 22 }), mis(g1, { diff: 4 }), mis(g1, { diff: 9 })].join(), 'to24,am12,diffNoPm,calc', '같은 날 시차 진단');
  eq([mis(g2, { aH: 17 }), mis(g2, { aH: 6 }), mis(g2, { aH: 6, aM: 19 }), mis(g2, { aH: 5, aM: 81 }), mis(g2, { bH: 19 }),
    mis(g2, { diff: 12 }), mis(g2, { diff: 11 }), mis(g2, { diff: 1 })].join(),
  'noPm,keepHour,noBorrow,borrow100,addTwelve,noCarry,diffRev,diffNoPm', '밤을 넘긴 시차 진단');
  eq(S.tip(g1, {}, { mistake: 'to24', step: 0 }), '오후 6시 10분은 18시 10분이에요. 오후 시각은 12를 더해 24시간제로 바꿔요.', '도움말: 오후에 12');
  eq(S.tip(g1, {}, { mistake: 'am12', step: 1 }), '오전 10시 10분은 낮 12시 전이라 그대로 10시 10분이에요. 오전 시각에는 12를 더하지 않아요.', '도움말: 오전은 그대로');
  eq(S.tip(g1, {}, { mistake: 'diffNoPm', step: 2 }), '오전·오후가 달라서 6시와 10시를 바로 빼면 안 돼요. 오후 6시 10분을 18시 10분으로 바꾼 다음 빼요.', '도움말: 오전·오후 무시');
  eq(S.tip(g2, {}, { mistake: 'noCarry', step: 2 }), '41분 + 19분 = 60분 = 1시간이에요. 시간에 1을 올려요.', '도움말: 60분 올림');
  eq(S.tip(zo, {}, { mistake: 'wrongWay' }) + ' ' + S.hint(zo), '서울이 8시간 빠르니 런던은 서울보다 8시간 늦어요. 더하지 말고 빼요. ' +
    '서울이 빠르니 런던은 8시간 빼요. 0시를 지나 거꾸로 가면 하루 전, 24시를 넘으면 하루 뒤예요.', '도시 이름 뒤 조사 (런던은)');

  // ---- 그림: 문제 그림은 시간 띠, 풀고 나면 풀이 줄마다 그림 풀이 한 장 ---------
  var svgs = function (f) { return (f.match(/<svg/g) || []).length; };
  eq([S.figure(g1, false), S.figure(g2, false), S.figure(zo, false), S.figure(zo, true), S.figure(z2, true)].map(svgs).join(),
    '1,1,0,0,0', '문제 그림의 시간 띠 수 (시차 두 단계는 표만)');
  eq([S.explain(zo, null, null), S.explain(z2, null, null)].map(svgs).join(), '1,2', '그림 풀이의 시간 띠 (시차 구하기는 밤 12시 띠와 옮기는 띠)');
  var cards = function (q) { return S.steps(q).map(function (c) { return c.no; }).join(''); };
  eq([sp, ar, zo, g1, g2, z2].map(cards).join(' / '), '먼저123 / 먼저123 / 먼저12 / 1·23 / 먼저123 / 먼저12', '장 번호 = 풀이 줄 번호');
  var calcs = function (q) { return (S.explain(q, null, null).match(/class="fl-calc" aria-label="[^"]*"/g) || []).map(function (m) { return m.split('"')[3]; }); };
  eq(calcs(sp).join(' / '), '24시 0분 − 21시 55분 = 2시간 5분 / 4시 15분 − 0시 0분 = 4시간 15분 / 2시간 5분 + 4시간 15분 = 6시간 20분', '대표 5 세로셈');
  eq(calcs(ar).join(' / '), '24시 − 22시 = 2시간 / 9시간 30분 − 2시간 0분 = 7시간 30분 / 0시 0분 + 7시간 30분 = 7시 30분', '5-1 세로셈');
  eq(calcs(zo).join(' / '), '8월 3일 6시 10분 55초 − 8시간 = 8월 2일 22시 10분 55초', '5-2 세로셈 (날짜까지)');
  eq(calcs(z2).join(' / '), '24시 0분 − 18시 19분 = 5시간 41분 / 5시간 41분 + 7시간 19분 = 13시간 0분 / ' +
    '7월 17일 13시 25분 40초 + 13시간 = 7월 18일 2시 25분 40초', '5-4 세로셈');
  var marks = function (q, cls) { return (S.explain(q, null, null).match(new RegExp('class="n ' + cls + '">\\d+', 'g')) || []).map(function (m) { return m.split('>')[1]; }).join(); };
  eq([marks(sp, 'is-lend'), marks(zo, 'is-lend'), marks(g2, 'is-carry'), marks(z2, 'is-carry'), marks(sp2, 'is-carry')].join(' / '),
    '23,60 / 2,30 / 1 / 1,1 / ', '받아내림 (24시 → 23시 60분, 3일 6시 → 2일 30시)·받아올림 (60분 → 1시간, 24시간 → 1일)');
  eq(/<s>24<\/s>.*<s>0<\/s>/.test(S.explain(sp, null, null)) && /<s>3<\/s>.*<s>6<\/s>/.test(S.explain(zo, null, null)), true, '받아내린 수에 빗금');
  var lit = function (q) { return (S.explain(q, null, null).match(/class="is-on is-[abc]">\d+/g) || []).map(function (m) { return m.split('>')[1]; }).join(); };
  eq([lit(sp), lit(ar), lit(zo), lit(g1), lit(z2)].join(' / '), '4,21 / 22,7 / 6,22 / 10,18 / 7,13,18,2', '오전·오후 표에 칠한 24시간제 칸');
  eq(/3일 6시 = 2일 30시/.test(S.explain(zo, null, null)) && />30</.test(S.figure(zo, false) + S.explain(zo, null, null)), true, '시차 풀이: 6시 = 전날 30시');
  var tipAt = function (q, over) {
    var res = withAns(q, over), html = S.explain(q, res, {});
    var i = html.split('<li ').findIndex(function (li) { return /fl-tipin/.test(li); });
    return i > 0 ? S.steps(q)[i - 1].no + ':' + res.mistake : 'none';
  };
  eq([tipAt(sp, { aH: 14, aM: 5 }), tipAt(sp, { aH: 3, aM: 55 }), tipAt(sp, { bH: 16 }), tipAt(sp, { h: 5, m: 40 }), tipAt(g1, { diff: 4 }),
    tipAt(zo, { d: 3 }), tipAt(zo, { ap: 0 }), tipAt(z2, { diff: 11 }), tipAt(z2, { ap: 1 }), tipAt(ar, { dc: 0 })].join(' '),
  '먼저:noPm 1:noBorrow 먼저:addTwelve 3:subtract 3:diffNoPm 1:sameDate 2:ampm 1:diffRev 2:ampm 3:sameDay', '도움말은 틀린 곳을 풀어 주는 장에');
  eq(/fl-tipin|is-wrong/.test(S.explain(sp, withAns(sp, {}), {}) + S.explain(sp, { correct: false, ok: {}, mistake: null }, null)), false,
    '맞혔거나 모르겠어요면 도움말 없음');
  eq(/낮 12시|fl-noon/.test(S.figure(g1, false)) && />오전<.*>오후</.test(S.figure(g1, false)), true, '같은 날 시차: 낮 12시 선과 오전·오후');
  eq(/5시간 41분 \+ 7시간 19분 = 13시간/.test(S.figure(g2, true)) && !/5시간 41분/.test(S.figure(g2, false)), true, '밤을 넘긴 시차: 풀기 전에는 ?');

  // ---- 무작위 문제 -------------------------------------------------------
  var TIPS = ['calc', 'noPm', 'keepHour', 'noBorrow', 'borrow100', 'addTwelve', 'noCarry', 'subtract', 'lenOnly', 'addBoth', 'sameDay', 'noNext',
    'ampm', 'over24', 'wrongWay', 'absDiff', 'sameDate', 'h24', 'diffRev', 'diffNoPm', 'to24', 'am12'];
  var OWN = { span: [0, 1, 2, 3, 4, 5, 6, 7], arrive: [0, 1, 2, 3, 4, 8, 9, 10, 11, 13], zone: [0, 12, 14, 15, 16, 17], zone2: [0, 12, 14, 16, 17, 18, 19],
    gap: [0, 19, 20, 21], gap2: [0, 1, 2, 3, 4, 5, 6, 18, 19] };
  var rng = S.mulberry32(2026);
  all(3000, '모든 종류: 정답은 정답, 수와 글이 맞음', function (i) {
    var k = S.KINDS[i % S.KINDS.length];
    var q = S.generate(k, rng);
    if (!withAns(q, {}).correct) return k + ' 정답 채점';
    var key = S.inputKeys(q).slice(-1)[0], o = {}; o[key] = q.answer[key] + 1;
    if (withAns(q, o).correct) return k + ' 오답이 정답';
    if (S.inputKeys(q).some(function (x) { return !(q.answer[x] >= 0 && q.answer[x] <= 99); })) return k + ' 칸 값';
    var ex = S.explain(q, withAns(q, o), o);
    var txt = S.questionText(q) + S.solutionLines(q).join() + S.hint(q) + S.figure(q, true) + S.figure(q, false) + S.answerText(q) + ex +
      JSON.stringify(S.lines(q)) + OWN[k].map(function (m) {
        return [0, 1, 2].map(function (st) { return S.tip(q, {}, { mistake: TIPS[m], step: st }); }).join();
      }).join();
    if (/undefined|NaN|null|Infinity|-\d/.test(txt)) return k + ' 글: ' + txt.match(/.{0,30}(undefined|NaN|null|Infinity|-\d).{0,10}/)[0];
    if (/ 0시|오전 12시|오후 12시/.test(S.questionText(q) + S.answerText(q))) return k + ' 헷갈리는 시각';
    if (k === 'span' && !(q.ans > 0 && q.ans < 15 * 3600)) return 'span 길이';
    if (k === 'arrive' && !(q.b > 0 && q.t < 86400)) return 'arrive 다음 날';
    if (k === 'gap' && !(q.refCity.d === q.ref.d && q.answer.sH - q.answer.cH === q.diff)) return 'gap 같은 날';
    if (k === 'gap2' && !(q.refCity.d === q.ref.d - 1 && q.s > 13 * 3600 && q.e < 12 * 3600 && q.a + q.e === q.diff * 3600)) return 'gap2 하루 전 오후';
    var bad = calcProblem(ex);
    if (bad) return k + ' 세로셈: ' + bad;
    if (['<li', '<table', '<tr', '<p'].some(function (t) { return ex.split(t + ' ').length + ex.split(t + '>').length !== ex.split('</' + t.slice(1) + '>').length + 1; })) return k + ' 태그 짝';
    // 그림의 점과 이름표는 그림 안에 (SVG 너비 358)
    var xs = (S.figure(q, true) + S.figure(q, false) + ex).match(/ (?:cx|x)="-?[\d.]+"/g) || [];
    if (xs.some(function (m) { var v = Number(m.split('"')[1]); return v < 0 || v > 358; })) return k + ' 그림 밖';
    return null;
  });
  var mixed = 0, cityFirst = 0;
  for (var g = 0; g < 400; g++) {
    var gq = S.generate('gap', rng);
    if ((gq.ref.t >= 43200) !== (gq.refCity.t >= 43200)) mixed++;
    if (S.generate('gap2', rng).cityFirst) cityFirst++;
  }
  eq(mixed > 240 && mixed < 400, true, '같은 날 시차는 대개 오전·오후가 다름 (' + mixed + '/400)');
  eq(cityFirst > 80 && cityFirst < 220, true, '도시 시각을 먼저 말하는 문장도 (' + cityFirst + '/400)');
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
