/* remain.js 검증. test.html 에서 실행되고, node js/remain.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var S = global.Remain || require('./remain.js');
  var results = [];
  function eq(actual, expected, label) {
    var a = String(actual), e = String(expected);
    results.push({ pass: a === e, label: label, actual: a, expected: e });
  }
  var W = S.worksheet;
  function mis(q, v) { return S.grade(q, v).mistake; }

  // ---- 학습지 ------------------------------------------------------------
  eq(S.questionText(W('max')), '㉠ ÷ 8 = ㉡ … ●', '학습지 5번 식');
  eq(S.answerText(W('max')), '● = 7', '학습지 5번 답');
  eq(S.questionText(W('min')), '■ ÷ ● = ★ … 5', '학습지 6번 식');
  eq(S.answerText(W('min')), '● = 6', '학습지 6번 답');
  eq(S.answerText(W('left')), '23 ÷ 8 = 2 … 7', '묶고 남는 수');
  eq(S.answerText(W('rem')), '● = 0, 1, 2, 3, 4', '5로 나눈 나머지');
  eq(S.answerText(W('div')), '● = 5, 6, 7, 8, 9, 10, 11, 12', '나머지가 4인 나누는 수');
  eq(W('max', 1), null, '학습지는 한 문제');

  // ---- 진단 --------------------------------------------------------------
  eq([[0, 8], [0, 9], [0, 6], [2, 7], [1, 7], [0, 0]].map(function (a) { return mis(W('max'), { sign: a[0], v: a[1] }); }).join(),
    'same,wrongSide,notEdge,wrongSide,same,notEdge', '5번 오답');
  eq([[2, 5], [2, 4], [2, 7], [0, 6], [1, 6]].map(function (a) { return mis(W('min'), { sign: a[0], v: a[1] }); }).join(),
    'same,wrongSide,notEdge,wrongSide,same', '6번 오답');
  eq([[1, 15], [2, 9], [7, 2], [2, 6], [3, 7]].map(function (a) { return mis(W('left'), { q: a[0], r: a[1] }); }).join(),
    'more,tooBig,swap,rest,quo', '묶고 남는 수 오답');
  eq([[1, 2, 3, 4], [0, 1, 2, 3, 4, 5], [0, 1, 6], [0, 1]].map(function (a) { return mis(W('rem'), { set: a }); }).join(),
    'zero,same,wrongSide,miss', '나머지 고르기 오답');
  eq([[4, 5, 6], [3], [5]].map(function (a) { return mis(W('div'), { set: a }); }).join(), 'same,wrongSide,miss', '나누는 수 고르기 오답');
  eq(S.grade(W('rem'), { set: [4, 2, 0, 1, 3] }).correct, true, '고른 순서는 상관없다');

  // ---- 만든 문제 ---------------------------------------------------------
  /** 실제 나눗셈으로 따로 구한 답: 나누어지는 수를 모두 넣어 본다 */
  function brute(q) {
    var seen = {}, a, d;
    if (q.kind === 'left') return [Math.floor(q.total / q.n), q.total % q.n].join();
    if (q.kind === 'rem' || q.kind === 'max') {
      for (a = 0; a < 200; a++) seen[a % q.n] = 1;
    } else {
      for (d = 1; d <= 60; d++) for (a = 0; a < 200; a++) if (a % d === q.r) seen[d] = 1;
    }
    var xs = Object.keys(seen).map(Number);
    if (q.pool) return xs.filter(function (x) { return q.pool.indexOf(x) >= 0; }).join();
    return String(Math[q.kind].apply(null, xs));
  }
  function given(q) { return q.kind === 'left' ? q.answer.q + ',' + q.answer.r : String(q.pool ? q.answer.set : q.answer.v); }

  var rng = S.mulberry32(20261231);
  S.KINDS.forEach(function (k) {
    var fail = 0, sample = '';
    for (var i = 0; i < 600; i++) {
      var q = W(k, i) || S.generate(k, rng), msg = check(q);
      if (msg) { fail++; sample = sample || msg + ' ' + S.questionText(q); }
    }
    eq(fail, 0, k + ' 무작위 600건' + (sample ? ' (첫 실패: ' + sample + ')' : ''));
  });

  function check(q) {
    if (brute(q) !== given(q)) return '답 ' + brute(q) + ' ≠ ' + given(q);
    if (!S.grade(q, q.answer).correct) return '정답이 틀림';
    var keys = [];
    S.lines(q).forEach(function (l) { l.forEach(function (t) { if (t.input) keys.push(t.input); }); });
    if (keys.join() !== Object.keys(q.answer).join()) return '칸 ' + keys.join();
    var html = S.prompt(q) + S.board(q) + S.hint(q) + S.explain(q, { correct: true, ok: {} }, null);

    // 그림의 동그라미 수가 식과 같은지
    var figs = html.match(/<div class="rm-bundles"[\s\S]*?<\/div>/g) || [];
    for (var f = 0; f < figs.length; f++) {
      if ((figs[f].match(/rm-on/g) || []).length !== Number(figs[f].match(/data-total="(\d+)"/)[1])) return '그림 동그라미 수';
    }
    var eqs = html.match(/(\d+) ÷ (?:<b>)?(\d+)(?:<\/b>)? = (\d+) … (?:<b>)?(\d+)/g) || [];
    for (var e = 0; e < eqs.length; e++) {
      var m = eqs[e].replace(/<\/?b>/g, '').match(/\d+/g).map(Number);
      if (Math.floor(m[0] / m[1]) !== m[2] || m[0] % m[1] !== m[3]) return '풀이 식 ' + eqs[e];
    }

    // 틀린 답은 모두 틀렸다고 하고 도움말을 하나만 붙인다
    var wrongs = [];
    if (q.pool) {
      q.pool.forEach(function (x) {
        var at = q.answer.set.indexOf(x);
        wrongs.push({ set: at < 0 ? q.answer.set.concat(x) : q.answer.set.filter(function (y) { return y !== x; }) });
      });
    } else {
      keys.forEach(function (key) {
        for (var x = 0; x <= (key === 'sign' ? 2 : 40); x++) {
          if (x === q.answer[key]) continue;
          var v = {};
          keys.forEach(function (o) { v[o] = o === key ? x : q.answer[o]; });
          wrongs.push(v);
        }
      });
    }
    for (var w = 0; w < wrongs.length; w++) {
      var res = S.grade(q, wrongs[w]);
      if (res.correct) return '틀린 답을 맞다고 함 ' + JSON.stringify(wrongs[w]);
      var ex = S.explain(q, res, wrongs[w]);
      if (ex.split('rm-tipin').length !== 2) return '도움말 ' + JSON.stringify(wrongs[w]);
      html += ex;
    }
    return /NaN|undefined|null|Infinity/.test(html) ? '글에 빈 값' : null;
  }

  // ---- 입력 --------------------------------------------------------------
  eq([' 7 ', '７', '07'].map(function (t) { return S.parseField(t).value; }).join(), '7,7,7', '수 읽기');
  eq(['', '칠', '-1', '6.5'].map(function (t) { return S.parseField(t).error; }).join(), 'empty,format,format,format', '잘못 쓴 수');

  global.REMAIN_TEST_RESULTS = results;
  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
