/* quiz.js 검증. test.html 에서 실행되고, node js/quiz.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var S = global.Quiz || require('./quiz.js');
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

  function withKey(q, key, v) {
    var value = {};
    Object.keys(q.answer).forEach(function (k) { value[k] = q.answer[k]; });
    value[key] = v;
    return S.grade(q, value);
  }

  function text(line) { return line.map(function (t) { return typeof t === 'string' ? t : '[' + t.input + ']'; }).join(''); }

  // ---- 대표문제 8 ---------------------------------------------------------
  var g = S.worksheet('guide');
  eq(S.questionText(g), '어느 수학 퀴즈 대회에서는 한 문제를 맞히면 4점을 얻고, 틀리면 1점을 잃습니다. 아영이가 이 퀴즈 대회에서 50문제를 풀고 155점을 얻었다면 아영이가 틀린 문제는 몇 개일까요?', '대표문제 8 문장');
  eq(S.lines(g).map(text).join(' / '),
    '50문제를 모두 맞혔을 때 점수: 50 × [all] = 200(점) / 49문제를 맞히고 1문제를 틀렸을 때 점수: 49 × 4 − [b] × 1 = 195(점) / ' +
    '48문제를 맞히고 2문제를 틀렸을 때 점수: 48 × 4 − [c] × 1 = 190(점) / → 한 문제를 틀릴 때마다 낮아지는 점수: [drop] / ' +
    '모두 맞혔을 때와의 점수 차이: 200 − [score] = 45(점) / 틀린 문제: 45 ÷ [div] = [ans]', '대표문제 8 빈칸 줄');
  eq(JSON.stringify(g.answer), '{"all":4,"b":1,"c":2,"drop":5,"score":155,"div":5,"ans":9}', '대표문제 8 빈칸 답');
  eq(S.grade(g, g.answer).correct, true, '대표문제 8 정답');
  var r = withKey(g, 'drop', 1);
  eq(r.step + ':' + r.mistake, 'drop:penaltyOnly', '사진 속 아이 답 — 낮아지는 점수 1');
  eq(S.tip(g, null, r), '잃는 1점만 봤어요. 틀린 문제는 4점도 못 얻으니 4 + 1 = 5점씩 낮아져요.', '1점 진단 글');
  eq(withKey(g, 'drop', 3).mistake + ',' + withKey(g, 'drop', 4).mistake + ',' + withKey(g, 'score', 45).mistake + ',' +
    withKey(g, 'b', 4).mistake + ',' + withKey(g, 'ans', 45).mistake, 'minus,gainOnly,scoreSwap,count,noDiv', '대표문제 8 다른 오답');
  eq(S.worksheet('wrong'), null, '틀린 문제 단계는 무작위');

  eq(S.solutionLines(g).join(' / '),
    '50문제를 모두 맞히면 50 × 4 = 200(점) / 한 문제를 틀리면 4점을 못 얻고 1점을 잃으니 4 + 1 = 5(점)씩 낮아져요 / ' +
    '모두 맞혔을 때와의 차이: 200 − 155 = 45(점) / 틀린 문제: 45 ÷ 5 = 9(개) / 확인: 41 × 4 − 9 × 1 = 164 − 9 = 155(점)', '대표문제 8 풀이');

  // ---- 무작위 ----------------------------------------------------------
  var rng = S.mulberry32(5);
  all(900, '무작위 문제', function (i) {
    var k = S.KINDS[i % 3];
    var q = S.generate(k, rng);
    if (q.S <= 0 || q.S !== (q.n - q.k) * q.p - q.k * q.l) return k + ' 점수';
    if (q.drop > 9 || q.k > 9) return k + ' 구구단 밖 나눗셈';
    if (q.k < 4) return k + ' 표의 앞 줄과 겹침';
    var txt = S.questionText(q) + S.solutionLines(q).join() + S.hint(q) + S.figure(q, true) + S.figure(q, false) +
      S.lines(q).map(text).join() + S.tip(q, null, { mistake: 'noDiv' }) + S.tip(q, null, { mistake: 'minus' });
    if (/undefined|NaN/.test(txt)) return k + ' 글';
    if (/[2459]이 아니라|[013678]가 아니라|[0369]로 나눠|[124578]으로 나눠/.test(txt)) return k + ' 조사 ' + txt;
    if (!S.grade(q, q.answer).correct) return k + ' 정답 채점';
    if (S.grade(q, { ans: q.ans + 1, all: q.p, b: 1, c: 2, drop: q.drop, score: q.S, div: q.drop }).correct) return k + ' 오답이 정답';
    if (k === 'right' && S.grade(q, { ans: q.k }).mistake !== 'swap') return k + ' swap';
    if (k === 'wrong' && S.grade(q, { ans: q.diff }).mistake !== 'noDiv') return k + ' noDiv';
    return null;
  });

  // ---- 입력 -------------------------------------------------------------
  eq(['9', ' １５５ ', '9개', '5점'].map(function (t) { return S.parseNum(t).value; }).join(','), '9,155,9,5', '숫자 읽기');
  eq(S.parseNum('').error + ':' + S.parseNum('구').error, 'empty:format', '빈칸·글자');

  global.QUIZ_TEST_RESULTS = results;

  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
