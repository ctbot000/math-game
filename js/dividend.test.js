/* dividend.js 검증. test.html 에서 실행되고, node js/dividend.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var S = global.Dividend || require('./dividend.js');
  var results = [];
  function eq(actual, expected, label) {
    var a = String(actual), e = String(expected);
    results.push({ pass: a === e, label: label, actual: a, expected: e });
  }
  var W = S.worksheet;
  function mis(q, v) { return S.grade(q, v).mistake; }

  // ---- 학습지 ------------------------------------------------------------
  [['box', '□ ÷ 5 = 16 … 2', '□ = 82', '11번'], ['word', '□ ÷ 6 = 15 … 4', '□ = 94', '15번'],
    ['chain', '75 ÷ 5 = ●, ★ ÷ 4 = ● … 3', '★ = 63', '3번'], ['share', '■ ÷ 4 = 12 … 3, ■ ÷ 5 = ● … ★', '★ = 1', '17번'],
    ['big', '㉠ ÷ 6 = 24 … ♥', '㉠ = 149', '12번']].forEach(function (x) {
    eq(S.questionText(W(x[0])), x[1], '학습지 ' + x[3] + ' 식');
    eq(S.answerText(W(x[0])), x[2], '학습지 ' + x[3] + ' 답');
  });
  eq(S.prompt(W('word')), '어떤 수를 6으로 나누었더니 몫이 15이고 나머지가 4였습니다. 어떤 수를 구해 보세요.', '15번 글');
  eq(JSON.stringify(W('share').answer), '{"s":51,"c":10,"v":1}', '17번 차례로');
  eq([S.answerText(W('pic')), S.answerText(W('loose'))].join(), '22개,82개', '앞 단계 답');

  // ---- 진단: 학습지에 적힌 답 90·114·72 는 모두 나머지를 몫에 먼저 더한 것 ----
  eq([mis(W('box'), { v: 90 }), mis(W('word'), { n: 6, q: 15, r: 4, v: 114 }), mis(W('chain'), { c: 15, v: 72 })].join(), 'first,first,first', '나머지를 몫에 더함');
  eq([80, 78, 112, 72, 83].map(function (v) { return mis(W('box'), { v: v }); }).join(), 'noRem,minus,addDiv,carry,calc', '11번 오답');
  eq([[5, 150], [5, 5], [5, 200], [5, 148], [5, 144], [6, 150], [7, 151], [4, 148]].map(function (a) { return mis(W('big'), { h: a[0], v: a[1] }); }).join(),
    'next,onlyRem,over,notEdge,notEdge,same,tooBig,remEdge', '12번 오답');
  eq([[60, 12, 0], [51, 1, 10], [51, 9, 6], [51, 10, 2]].map(function (a) { return mis(W('share'), { s: a[0], c: a[1], v: a[2] }); }).join(),
    'first,swap,more,again', '17번 오답');
  eq(mis(W('word'), { n: 15, q: 6, r: 4, v: 94 }), 'place', '15번 식 자리');
  eq(mis(W('chain'), { c: 14, v: 59 }), 'quo1', '3번 첫째 식');

  // ---- 만든 문제 ---------------------------------------------------------
  /** 나누어지는 수를 모두 넣어 보아, 문제 글에 적힌 식에 맞는 답만 모은다 */
  function brute(q) {
    var t = S.questionText(q).match(/\d+/g).map(Number), out = [], a;
    function div(x, n, k, r) { return Math.floor(x / n) === k && (r === null || x % n === r); }
    for (a = 1; a < 400; a++) {
      if (q.kind === 'share') { if (div(a, t[0], t[1], t[2])) out.push(a % t[3]); }
      else if (q.kind === 'chain') { if (div(a, t[2], t[0] / t[1], t[3])) out.push(a); }
      else if (div(a, t[0], t[1], q.kind === 'big' ? null : t[2])) out.push(a);
    }
    if (q.kind === 'big') return out.pop();
    return out.join();
  }

  var rng = S.mulberry32(20270101);
  S.KINDS.forEach(function (k) {
    var fail = 0, sample = '';
    for (var i = 0; i < 400; i++) {
      var q = W(k, i) || S.generate(k, rng), msg = check(q);
      if (msg) { fail++; sample = sample || msg + ' ' + S.questionText(q); }
    }
    eq(fail, 0, k + ' 무작위 400건' + (sample ? ' (첫 실패: ' + sample + ')' : ''));
  });

  function checkHtml(html) {
    // 그림의 동그라미 수
    var figs = html.match(/<svg class="dv-array"[\s\S]*?<\/svg>/g) || [], i, m;
    for (i = 0; i < figs.length; i++) {
      if ((figs[i].match(/class="dv-on/g) || []).length !== Number(figs[i].match(/data-total="(\d+)"/)[1])) return '그림 동그라미 수';
    }
    // 글 속의 식
    var text = html.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<br>|<\/p>|<\/div>/g, ' | ').replace(/<[^>]*>/g, '');
    var divs = text.match(/\d+ ÷ \d+ = \d+( … \d+)?/g) || [];
    for (i = 0; i < divs.length; i++) {
      m = divs[i].match(/\d+/g).map(Number);
      if (Math.floor(m[0] / m[1]) !== m[2] || m[0] % m[1] !== (m[3] || 0)) return '풀이 식 ' + divs[i];
    }
    var sums = text.match(/\d+( [×+] \d+)+( = \d+( [×+] \d+)*)+/g) || [];
    for (i = 0; i < sums.length; i++) {
      var vals = sums[i].split(' = ').map(function (e) {
        return e.split(' + ').reduce(function (s, p) { return s + p.split(' × ').reduce(function (x, y) { return x * Number(y); }, 1); }, 0);
      });
      if (vals.some(function (x) { return x !== vals[0]; })) return '풀이 식 ' + sums[i];
    }
    return /NaN|undefined|null|Infinity/.test(html) ? '글에 빈 값' : null;
  }

  function check(q) {
    if (String(brute(q)) !== String(q.answer.v)) return '답 ' + brute(q) + ' ≠ ' + q.answer.v;
    if (!S.grade(q, q.answer).correct) return '정답이 틀림';
    var keys = [];
    S.lines(q).forEach(function (l) { l.forEach(function (t) { if (t.input) keys.push(t.input); }); });
    if (keys.join() !== Object.keys(q.answer).join()) return '칸 ' + keys.join();
    var bad = checkHtml(S.prompt(q) + S.board(q) + S.hint(q) + S.explain(q, { correct: true, ok: {} }, null));
    if (bad) return bad;

    // 틀린 답은 모두 틀렸다고 하고 도움말을 하나만 붙인다
    var seen = {};
    for (var k = 0; k < keys.length; k++) {
      for (var x = 0; x <= 320; x++) {
        if (x === q.answer[keys[k]]) continue;
        var v = {};
        keys.forEach(function (o) { v[o] = o === keys[k] ? x : q.answer[o]; });
        var res = S.grade(q, v);
        if (res.correct) return '틀린 답을 맞다고 함 ' + JSON.stringify(v);
        if (seen[res.mistake]) continue;
        seen[res.mistake] = 1;
        var ex = S.explain(q, res, v);
        if (ex.split('dv-tipin').length !== 2) return '도움말 ' + JSON.stringify(v);
        bad = checkHtml(ex);
        if (bad) return bad + ' ' + JSON.stringify(v);
      }
    }
    return null;
  }

  // ---- 입력 --------------------------------------------------------------
  eq([' 82 ', '８２', '082'].map(function (t) { return S.parseField(t).value; }).join(), '82,82,82', '수 읽기');
  eq(['', '팔', '-1', '6.5'].map(function (t) { return S.parseField(t).error; }).join(), 'empty,format,format,format', '잘못 쓴 수');

  global.DIVIDEND_TEST_RESULTS = results;
  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
