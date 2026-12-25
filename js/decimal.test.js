/* decimal.js 검증. test.html 에서 실행되고, node js/decimal.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var S = global.Decimals || require('./decimal.js');
  var results = [];

  function eq(actual, expected, label) {
    var a = String(actual), e = String(expected);
    results.push({ pass: a === e, label: label, actual: a, expected: e });
  }
  function all(n, label, check) {
    var fail = 0, sample = null;
    for (var i = 0; i < n; i++) {
      var msg = check(i);
      if (msg) { fail++; if (!sample) sample = msg; }
    }
    eq(fail, 0, label + ' ' + n + '건' + (sample ? ' (첫 실패: ' + sample + ')' : ''));
  }
  function withAns(q, over) {
    var v = {};
    Object.keys(q.answer).forEach(function (k) { v[k] = q.answer[k]; });
    Object.keys(over || {}).forEach(function (k) { v[k] = over[k]; });
    return S.grade(q, v);
  }
  function mis(q, over) { return withAns(q, over).mistake; }

  // ---- 학습지 ------------------------------------------------------------
  [['f2d', 0, '0.72'], ['f2d', 1, '1.109'], ['d2f', 0, '771/100'], ['d2f', 1, '9114/1000'],
    ['write', 0, '13.536'], ['write', 1, '11.14'], ['read', 0, '형섭, 이 점 이영칠'],
    ['place', 0, '숫자 3, 5, 3, 8 / 나타내는 수 3, 0.5, 0.03, 0.008'],
    ['compose', 0, '99.51, 구십구 점 오일'], ['compose', 1, '36.402, 삼십육 점 사영이'],
    ['line', 0, '1.87 < 1.92'], ['odd', 0, '㉢'], ['rope', 0, '주황색']
  ].forEach(function (s) { eq(S.answerText(S.worksheet(s[0], s[1])), s[2], '학습지 ' + s[0] + ' ' + (s[1] + 1)); });
  eq(S.questionText(S.worksheet('write')), '십삼 점 오삼육', '학습지 2번 문제 글');
  eq(S.questionText(S.worksheet('read')), '형섭 2.207 이 점 이백칠 / 수지 1.647 일 점 육사칠', '학습지 3번 문제 글');
  eq(S.questionText(S.worksheet('compose', 1)), '10이 3개, 1이 6개, 0.1이 4개, 0.001이 2개인 수', '학습지 5번 문제 글');
  eq(S.questionText(S.worksheet('odd')), '㉠3.75 ㉡0.375의 10배 ㉢37.5의 100배 ㉣375/100 ㉤37.5의 1/10 ㉥375의 1/100', '학습지 7번 문제 글');
  eq(S.worksheet('rope').answer.c, '105.6', '학습지 8번 1.056 m = 105.6 cm');
  eq(S.worksheet('f2d', 2), null, '학습지는 두 문제');

  // ---- 진단 ---------------------------------------------------------------
  var W = S.worksheet;
  eq(mis(W('f2d'), { v: '7.2' }), 'shift', '72/100 = 7.2');
  eq(mis(W('f2d', 1), { v: '0.109' }), 'noInt', '1109/1000 = 0.109');
  eq(mis(W('d2f'), { num: 771, den: 10 }), 'den', '7.71 = 771/10');
  eq(mis(W('d2f'), { num: 71, den: 100 }), 'noInt', '7.71 = 71/100');
  eq(withAns(W('d2f'), { num: 7710, den: 1000 }).correct, true, '7710/1000 도 같은 수');
  eq(withAns(W('d2f'), { num: 0, den: 0 }).correct, false, '0/0 은 틀림');
  eq(mis(W('read'), { who: 1 }), 'who', '수지라고 함');
  eq(mis(W('read'), { r: '이점이백칠' }), 'asNumber', '이 점 이백칠');
  eq(mis(W('read'), { r: '이점이칠' }), 'skipZero', '이 점 이칠');
  eq(mis(W('read'), { r: '이점이공칠' }), 'gong', '이 점 이공칠');
  eq(mis(W('read'), { r: '이이영칠' }), 'noPoint', '점을 안 읽음');
  eq(mis(W('compose', 1), { v: '36.42' }), 'skipZero', '36.42');
  eq(mis(W('compose', 1), { v: '3.6402' }), 'shift', '3.6402');
  eq(mis(W('compose', 1), { r: '삼육점사영이' }), 'intSplit', '삼육 점 사영이');
  eq(mis(W('place'), { v1: '5', v2: '3', v3: '8' }), 'asDigit', '숫자를 그대로');
  eq(mis(W('place'), { v2: '0.3' }), 'shift', '0.3');
  eq(mis(W('line'), { pa: 12, pb: 7 }), 'swap', '두 점을 바꿈');
  eq(mis(W('line'), { sign: 0 }), 'sign', '부등호 반대');
  eq(mis(W('rope'), { c: '1056' }), 'mm', '1056 cm');
  eq(mis(W('rope'), { c: '10.56' }), 'shift', '10.56 cm');

  // ---- 만든 문제 ---------------------------------------------------------
  /** 그림에 적힌 셈을 따로 검산한다 */
  function checkFigs(html) {
    var hops = html.match(/소수점 옮기기: [\d.]+ → [\d.]+, (오른쪽|왼쪽) \d칸/g) || [];
    for (var i = 0; i < hops.length; i++) {
      var h = hops[i].match(/: ([\d.]+) → ([\d.]+), (\S+) (\d)/);
      var want = Number(h[1]) * Math.pow(10, h[3] === '오른쪽' ? +h[4] : -h[4]);
      if (Math.abs(want - Number(h[2])) > 1e-9) return hops[i];
    }
    var tables = html.match(/<table class="dc-pv">[\s\S]*?<\/table>/g) || [];
    for (var t = 0; t < tables.length; t++) {
      var sum = 0, total = null;
      (tables[t].match(/<tr class[\s\S]*?<\/tr>/g) || []).forEach(function (r) {
        var shown = Math.round(Number((r.match(/<td[^>]*>[^<]*/g) || []).map(function (c) { return c.replace(/<[^>]*>/, ''); }).join('')) * 1000);
        var m = r.match(/data-(m|sum)="(\d+)"/);
        if (shown !== Number(m[2])) total = NaN;
        else if (m[1] === 'sum') total = shown;
        else sum += shown;
      });
      if (total !== null && total !== sum) return '자리표 ' + sum + ' ≠ ' + total;
    }
    return null;
  }

  var rng = S.mulberry32(20261225);
  S.KINDS.forEach(function (k) {
    all(800, k + ' 무작위', function (n) {
      var q = W(k, n) || S.generate(k, rng), text = S.questionText(q);
      if (!withAns(q).correct) return '정답이 틀림 ' + text;
      var keys = [];
      S.lines(q).forEach(function (l) {
        l.forEach(function (t) {
          if (t.input) keys.push(t.input);
          else if (t.frac) keys.push(t.num, t.den);
          else if (t.marks) keys = keys.concat(t.keys);
          else if (t.table) t.rows.forEach(function (r) { keys = keys.concat(r.keys); });
        });
      });
      if (keys.join() !== S.inputKeys(q).join()) return '칸 ' + keys.join();
      var html = S.explain(q, { correct: true }, null) + S.board(q) + text + S.hint(q) + S.answerText(q);
      for (var i = 0; i < keys.length; i++) {
        var over = {}, a = q.answer[keys[i]];
        over[keys[i]] = keys[i] === 'who' ? 1 - a : keys[i] === 'pick' ? (a + 1) % 6 : keys[i] === 'sign' ? 1 : typeof a === 'number' ? a + 1 : a + (/[가-힣]/.test(a) ? '일' : /\./.test(a) ? '1' : '.1');
        var v = {};
        Object.keys(q.answer).forEach(function (x) { v[x] = x in over ? over[x] : q.answer[x]; });
        var res = S.grade(q, v);
        if (res.correct || res.ok[keys[i]] && k !== 'd2f') return '틀린 답을 맞다고 함 ' + text;
        var ex = S.explain(q, res, v);
        if (ex.split('dc-tipin').length !== 2) return '도움말 ' + text + ' ' + keys[i];
        html += ex;
      }
      if (/NaN|undefined|null|Infinity/.test(html)) return '글에 빈 값 ' + text;
      return checkFigs(html);
    });
  });

  all(800, '다른 하나는 꼭 하나', function () {
    var q = S.generate('odd', rng);
    var vs = q.forms.map(S.formValue);
    if (vs.filter(function (v) { return v !== q.m; }).length !== 1) return S.questionText(q);
    return vs.every(function (v) { return v === Math.floor(v); }) ? null : '0.001보다 작은 수 ' + S.questionText(q);
  });
  all(800, '잘못 읽은 말은 바른 말과 다르다', function () {
    var q = S.generate('read', rng);
    return q.said[q.wrong] !== S.koRead(q.m) && q.said[1 - q.wrong] === S.koRead(q.ms[1 - q.wrong]) ? null : S.questionText(q);
  });

  // ---- 입력 -------------------------------------------------------------
  eq(['0.72', ' ９９．５１ ', '36.4020', '03.5', '5'].map(function (t) { return S.parseField('dec', t).value; }).join(), '0.72,99.51,36.402,3.5,5', '소수 읽기');
  eq(['', '1,109', '.72', '1.2.3', '일'].map(function (t) { return S.parseField('dec', t).error; }).join(), 'empty,format,format,format,format', '잘못 쓴 소수');
  eq(S.parseField('ko', ' 이 점 이영칠 ').value + S.parseField('ko', '2.207').error, '이점이영칠format', '한글 읽기');
  eq([10, 0.05, 20.304].map(function (x) { return S.koRead(Math.round(x * 1000)); }).join('/'), '십/영 점 영오/이십 점 삼영사', '소수 소리');
  eq([S.tickAt(20), S.tickAt(132), S.tickAt(999), S.tickAt(-5)].join(), '0,7,20,0', '누른 곳의 눈금');

  global.DECIMAL_TEST_RESULTS = results;

  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
