/* speed.js 검증. test.html 에서 실행되고, node js/speed.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var S = global.Speed || require('./speed.js');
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
  var UNIT = { km: 1000, m: 1, 시간: 3600, 시: 3600, 분: 60, 초: 1 };
  function val(text) {
    var v = 0;
    (text.match(/\d+(km|m|시간|시|분|초)/g) || []).forEach(function (t) { v += parseInt(t, 10) * UNIT[t.replace(/^\d+/, '')]; });
    return v;
  }
  function checkCalcs(html) {
    var labels = html.match(/class="sp-calc" aria-label="[^"]*"/g) || [];
    for (var i = 0; i < labels.length; i++) {
      var m = labels[i].match(/aria-label="(.*) ([−+×]) (.*) = (.*)"/);
      if (!m) return '세로셈 글 ' + labels[i];
      var a = val(m[1]), r = val(m[4]), got;
      if (m[2] === '×') got = a * Number(m[3]);
      else got = m[2] === '+' ? a + val(m[3]) : a - val(m[3]);
      var time = /[시분초]/.test(m[1]);
      if (time ? ((got - r) % 43200 + 43200) % 43200 !== 0 : got !== r) return '세로셈 ' + m[0];
    }
    return null;
  }

  // ---- 학습지 ------------------------------------------------------------
  var sheet = { dist: '55 km 800 m', arrive: '오후 4시', unitmin: '20분', ttime: '1시간 20분', back: '오전 8시 30분', depart: '오전 8시 30분', round: '80 km', count: '1시간은 3묶음, 40분은 2묶음', left: '아니요, 40분은 10분이 남아요', both: '20분', slots: '20분씩, 1시간은 3묶음, 40분은 2묶음',
    slotm: '1200 m', walk: '2 km 400 m', sumway: '4 km 360 m', apart: '4 km 360 m',
    cday: '오전 10시 1분 54초', chour: '오후 6시 56분 48초', chalf: '오후 7시 58분 45초' };
  S.KINDS.forEach(function (k) { eq(S.answerText(S.worksheet(k)), sheet[k], '학습지 ' + k); });
  eq(S.answerText(S.worksheet('round', 1)), '60 km', '학습지 8-3');
  eq(S.worksheet('dist', 1), null, '학습지는 한 문제씩');

  var d = S.worksheet('dist');
  eq([d.answer.pK, d.answer.pM, d.answer.n].join(), '6,200,9', '6-2 5분에 6 km 200 m, 9배');
  eq(mis(d, { aK: 54, aM: 1800 }), 'noCarry', '6-2 1000 m를 안 올림');
  eq(mis(d, { n: 5 }), 'diffTime', '6-2 더 간 25분만 셈');
  var a = S.worksheet('arrive');
  eq(mis(a, { eh: 16 }), 'h24', '8-1 16시');
  eq(mis(a, { eh: 3 }), 'noStart', '8-1 걸린 시간만');
  var um = S.worksheet('unitmin');
  eq([um.answer.kr, um.answer.mU].join(), '3,20', '8-2 앞 30 km는 10 km의 3배, 20분');
  eq(mis(um, { mU: 3 }), 'ratio', '8-2 앞 나눈 수를 분으로');
  eq(mis(um, { mU: 180 }), 'times', '8-2 앞 60에 곱함');
  eq(mis(um, { mU: 2 }), 'perKm', '8-2 앞 1 km에 2분');
  var tt = S.worksheet('ttime');
  eq([tt.answer.mU, tt.answer.n, tt.answer.Th, tt.answer.Tm].join(), '20,4,1,20', '8-2 앞 20분씩 4번 = 1시간 20분');
  eq(mis(tt, { Th: 0, Tm: 80 }), 'noHour', '8-2 앞 80분 그대로');
  var bk = S.worksheet('back');
  eq([bk.answer.h1, bk.answer.m1, bk.answer.dh, bk.answer.dm].join(), '8,50,8,30', '8-2 앞 9시 50분 → 8시 50분 → 8시 30분');
  eq(mis(bk, { h1: 10, m1: 50 }), 'add', '8-2 앞 시간을 더함');
  var bb = S.generate('back', S.mulberry32(7)), tries = 0;
  while (bb.answer.m1 >= bb.Tm && tries++ < 200) bb = S.generate('back', S.mulberry32(100 + tries));
  var v = { h1: bb.answer.h1, m1: bb.answer.m1, dh: bb.answer.h1, dm: bb.answer.m1 + 60 - bb.Tm };
  eq(mis(bb, v), 'keepHour', '8-2 앞 60분을 내리고 시를 그대로');
  var dp = S.worksheet('depart');
  eq([dp.answer.mU, dp.answer.Th, dp.answer.Tm].join(), '20,1,20', '8-2 10 km에 20분, 1시간 20분');
  eq(mis(dp, { dh: 11, dm: 10 }), 'add', '8-2 도착에 더함');
  eq(mis(dp, { Th: 0, Tm: 80 }), 'noHour', '8-2 80분 그대로');
  var r = S.worksheet('round');
  eq([r.answer.goH, r.answer.backM, r.answer.D2, r.answer.T].join(), '2,60,240,3', '대표 8 칸');
  eq(mis(r, { v: 90 }), 'avgHour', '대표 8 빠르기의 가운데 90');
  eq(mis(r, { v: 60 }), 'avgRaw', '대표 8 적힌 두 수의 가운데 60');
  eq(mis(r, { backM: 2 }), 'blocks', '대표 8 30분 묶음 수');
  var cn = S.worksheet('count');
  eq(mis(cn, { h: 100 }), 'hundred', '묶기 앞 1시간을 100분으로');
  eq(mis(cn, { k: 2 }), 'swap', '묶기 앞 묶음 수를 바꿈');
  var lf = S.worksheet('left');
  eq([lf.answer.k, lf.answer.rk, lf.answer.m, lf.answer.rm, lf.answer.ok].join(), '4,0,2,10,1', '묶기 앞 15분씩');
  eq(mis(lf, { m: 1, rm: 25 }), 'under', '묶기 앞 한 묶음 덜 묶음');
  eq(mis(lf, { m: 3, rm: 5 }), 'over', '묶기 앞 넘치게 묶음');
  eq(S.worksheet('left', 1).answer.ok, 0, '묶기 앞 20분씩은 둘 다 묶임');
  var bo = S.worksheet('both');
  eq([bo.answer.c0, bo.answer.c1, bo.answer.c2, bo.answer.u].join(), '0,0,1,20', '묶기 앞 10 ○ 20 ○ 30 ×');
  eq(mis(bo, { u: 30 }), 'notBoth', '묶기 앞 40분이 남는 30분');
  eq(mis(bo, { u: 10 }), 'smallUnit', '묶기 앞 더 긴 묶음이 있음');
  var sl = S.worksheet('slots');
  eq(mis(sl, { u: 10 }), 'smallUnit', '8-4 앞 10분씩은 더 짧은 묶음');
  eq(mis(sl, { k: 2 }), 'swap', '8-4 앞 묶음 수를 바꿈');
  var sm = S.worksheet('slotm');
  eq(mis(sm, { tm: 600 }), 'dropKm', '8-4 앞 3 km를 빠뜨림');
  eq(mis(sm, { per: 3600 }), 'whole', '8-4 앞 1시간 거리');
  eq(S.answerText(S.worksheet('slotm', 1)), '980 m', '8-4 앞 유라 20분');
  var wk = S.worksheet('walk');
  eq(mis(wk, { aK: 1, aM: 200 }), 'unit', '8-4 앞 한 묶음만');
  eq(mis(wk, { aK: 24, aM: 0 }), 'km100', '8-4 앞 100 m = 1 km로');
  eq(S.answerText(S.worksheet('walk', 1)), '1 km 960 m', '8-4 앞 유라 40분');
  var sw = S.worksheet('sumway');
  eq(mis(sw, { sK: 3, sM: 1360 }), 'noCarry', '8-4 앞 1000 m를 안 올림');
  eq(mis(sw, { sK: 3, sM: 360 }), 'lostCarry', '8-4 앞 올린 1 km를 빠뜨림');
  eq(mis(sw, { sK: 0, sM: 440 }), 'sameWay', '8-4 앞 뺌');
  var p = S.worksheet('apart');
  eq(mis(p, { sK: 0, sM: 440 }), 'sameWay', '8-4 뺌');
  eq(mis(p, { aK: 1, aM: 200 }), 'unit', '8-4 20분만');
  var c = S.worksheet('cday');
  eq(mis(c, { h: 9, m: 58, s: 6 }), 'wrongWay', '7-2 빼버림');
  eq(mis(c, { dm: 1, dss: 14 }), 'sec100', '7-2 100초 = 1분');
  var ch = S.worksheet('chour');
  eq(mis(ch, { hrs: 2 }), 'days', '7-3 2시간');
  eq(mis(ch, { ds: 8 }), 'perDay', '7-3 하루에 4초로');
  eq(mis(ch, { h: 6, m: 96, s: 88 }), 'borrow100', '7-3 100을 내림');
  var hf = S.worksheet('chalf');
  eq(mis(hf, { dd: 7, dh: 0 }), 'noHalf', '7-4 반나절 빠뜨림');
  eq(mis(hf, { ds: 70 }), 'noHalf', '7-4 70초');
  eq(mis(hf, { ds: 80 }), 'fullDay', '7-4 8일로');
  eq(mis(hf, { h: 19, m: 58, s: 45 }), 'h24', '7-4 19시');

  // ---- 만든 문제 ---------------------------------------------------------
  var rng = S.mulberry32(20261220);
  S.KINDS.forEach(function (k) {
    all(600, k + ' 무작위', function () {
      var q = S.generate(k, rng);
      if (!withAns(q, {}).correct) return '정답이 틀림 ' + S.questionText(q);
      var keys = S.inputKeys(q), lineKeys = [];
      S.lines(q).forEach(function (l) { l.forEach(function (t) { if (t && t.input) lineKeys.push(t.input); }); });
      if (keys.join() !== lineKeys.join()) return '칸 ' + keys.join() + ' / ' + lineKeys.join();
      if (keys.some(function (x) { var v = q.answer[x]; return !(v >= 0 && v < 10000 && v === Math.floor(v)); })) return '칸 값 ' + JSON.stringify(q.answer);
      if (S.steps(q).length !== S.lines(q).length) return '장 수';
      var off = {};
      off[keys[0]] = q.answer[keys[0]] + 1;
      var ex = S.explain(q, withAns(q, off), q.answer) + S.explain(q, { correct: true }, null);
      if (/NaN|undefined|null/.test(ex + S.questionText(q) + S.figure(q, true) + S.figure(q, false))) return '글에 빈 값 ' + S.questionText(q);
      // 조사: 정답 칸마다 틀리게 해 도움말까지 모두 본다
      var said = ex + S.questionText(q) + S.hint(q) + keys.map(function (x) { var o = {}; o[x] = q.answer[x] + 1; return S.explain(q, withAns(q, o), q.answer); }).join('');
      var jo = said.replace(/<[^>]+>/g, '').match(/(?:[013678]|분|시간)를 |[2459]을 |분로 /);
      if (jo) return '조사 ' + jo[0];
      if (ex.indexOf('sp-tipin') < 0) return '도움말 없음';
      var bad = checkCalcs(ex);
      if (bad) return bad;
      var xs = (S.figure(q, true) + S.figure(q, false) + ex.replace(/<svg class="fig sp-clock[\s\S]*?<\/svg>/g, '')).match(/ (?:cx|x)="-?[\d.]+"/g) || [];
      if (xs.some(function (m) { var v = Number(m.split('"')[1]); return v < 0 || v > 358; })) return '그림 밖 ' + S.questionText(q);
      return null;
    });
  });

  // ---- 진단 ---------------------------------------------------------------
  all(400, '틀린 칸의 단계', function (i) {
    var q = S.generate(S.KINDS[i % S.KINDS.length], rng);
    for (var gi = 0; gi < q.grp.length; gi++) {
      var off = {};
      off[q.grp[gi][0]] = q.answer[q.grp[gi][0]] + 1000;
      var res = withAns(q, off);
      if (res.correct || res.step !== gi) return q.kind + ' 단계 ' + gi + ' → ' + res.step;
    }
    return null;
  });

  var yes = 0;
  for (var y = 0; y < 400; y++) if (S.generate('left', rng).both) yes++;
  eq(yes > 120 && yes < 280, true, '남는 시간: 네·아니요 섞임 (' + yes + '/400)');

  var fastN = 0, borrow = 0;
  for (var j = 0; j < 400; j++) {
    var cq = S.generate(['cday', 'chour', 'chalf'][j % 3], rng);
    if (cq.fast) fastN++;
    var dq = S.generate('depart', rng);
    if (dq.a % 3600 / 60 < dq.T % 60) borrow++;
  }
  eq(fastN > 120 && fastN < 280, true, '빨라지는·늦어지는 시계 섞임 (' + fastN + '/400)');
  eq(borrow > 40, true, '출발 시각에 받아내림도 (' + borrow + '/400)');

  // ---- 입력 -------------------------------------------------------------
  eq(['55', ' ９km ', '800m', '13시간', '7일', '9배'].map(function (t) { return S.parseNum(t).value; }).join(','), '55,9,800,13,7,9', '숫자 읽기');
  eq(S.parseNum('').error + ':' + S.parseNum('오후').error, 'empty:format', '빈칸·글자');

  global.SPEED_TEST_RESULTS = results;

  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
