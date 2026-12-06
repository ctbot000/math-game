/* mulword.js 검증. test.html 에서 실행되고, node js/mulword.test.js 로도 돌릴 수 있다. */
(function (global) {
  'use strict';

  var S = global.Mulw || require('./mulword.js');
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

  // ---- 학습지 7·10·11 ---------------------------------------------------
  var box = S.worksheet('box'), paper = S.worksheet('paper'), tree = S.worksheet('tree');
  eq([S.answerText(box), S.answerText(paper), S.answerText(tree)].join(), '35개,180원,5일', '학습지 10·11·7 답');
  eq(JSON.stringify(box.answer), '{"two":6,"one":3,"off":1,"ans":35}', '10 빈칸');
  eq(JSON.stringify(paper.answer) + JSON.stringify(tree.answer), '{"gap":6,"cnt":5,"ans":180}{"day":48,"ans":5}', '11·7 빈칸');
  eq([mis(box, { ans: 25 }), mis(box, { ans: 34 }), mis(box, { ans: 36 }), mis(box, { ans: 37 }), mis(box, { two: 3 }),
    mis(box, { one: 6 })].join(), 'warmRule,double,noOff,offWrong,perOne,perTwo',
  '10 실수: 먼저 생각해 봐요 규칙(25), 6개 → 17개의 2배(34), 곱하기만, 거꾸로, 1개·2개 헷갈림');
  eq([mis(paper, { ans: 5 }), mis(paper, { ans: 150 }), mis(paper, { ans: 30 }), mis(paper, { ans: 6 }), mis(paper, { cnt: 30 })].join(),
    'count,cheap,remain,gapAns,noDiv', '11 실수: 장 수, 파란색 값, 남는 돈, 차이, 나누지 않음');
  eq([mis(tree, { day: 336 }), mis(tree, { ans: 30 }), mis(tree, { ans: 40 }), mis(tree, { ans: 48 })].join(),
    'people,hours,byT,dayAns', '7 실수: 7명까지 곱함, 30시간, 240 ÷ 6, 하루 양');
  eq(S.tip(box, { ans: 25 }, { mistake: 'warmRule' }),
    '「먼저 생각해 봐요」의 규칙(× 2 + 1)을 그대로 썼어요. 이 상자는 2 → 5, 4 → 11이라 넣은 수 × 3 − 1이에요.', '10 팁');
  eq(S.questionText(paper).split(" 지현")[0], '한 장에 36원인 노란색 종이와 한 장에 30원인 파란색 종이가 있습니다.', '11 문장');

  // ---- 무작위 문제 -------------------------------------------------------
  var TIPS = {
    box: ['calc', 'perOne', 'perTwo', 'double', 'noOff', 'offWrong'],
    paper: ['calc', 'count', 'cheap', 'remain', 'gapAns', 'noDiv'],
    tree: ['calc', 'people', 'hours', 'byT', 'dayAns']
  };
  var rng = S.mulberry32(2026);
  all(3000, '모든 종류: 정답은 정답, 진단은 하나로, 글에 빈 값 없음', function (i) {
    var k = S.KINDS[i % S.KINDS.length];
    var q = S.generate(k, rng);
    if (!withAns(q, {}).correct) return k + ' 정답 채점';
    if (withAns(q, { ans: q.ans + 1 }).correct) return k + ' 오답이 정답';
    var txt = S.questionText(q) + S.solutionLines(q).join() + S.hint(q) + S.figure(q, true) +
      JSON.stringify(S.lines(q)) + TIPS[k].map(function (m) {
        return S.tip(q, {}, { mistake: m });
      }).join();
    if (/undefined|NaN|null/.test(txt)) return k + ' 글';
    if (/(연필|공책|수첩|꽃|구슬|사탕|공)(를|가|는|와) /.test(txt)) return k + ' 조사';
    if (k === 'box' && (q.ans <= 0 || q.xs.indexOf(q.n) >= 0)) return 'box 수';
    if (k === 'paper' && (q.r % q.d || q.c < 2)) return 'paper 수';
    if (k === 'tree' && q.T !== q.h * q.t * q.days) return 'tree 수';
    // 뒤 줄이 앞 칸의 답을 드러내지 않는다
    var shown = S.lines(q).map(function (l) { return l.filter(function (t) { return typeof t === 'string'; }).join(' '); });
    if (k === 'paper' && shown[2].indexOf(' ' + q.c + ' ') >= 0) return 'paper 장 수가 보임';
    return null;
  });

  // ---- 입력 -------------------------------------------------------------
  eq(['35', ' １８０원 ', '5일'].map(function (t) { return S.parseNum(t).value; }).join(','), '35,180,5', '숫자 읽기');
  eq(S.parseNum('').error + ':' + S.parseNum('오').error, 'empty:format', '빈칸·글자');

  global.MULWORD_TEST_RESULTS = results;

  if (typeof window === 'undefined' && typeof process !== 'undefined') {
    var failed = results.filter(function (x) { return !x.pass; });
    failed.forEach(function (x) { console.log('✗ ' + x.label + '  기대: ' + x.expected + '  실제: ' + x.actual); });
    console.log((failed.length ? 'FAIL ' + failed.length : 'PASS ' + results.length) + ' / ' + results.length);
    process.exitCode = failed.length ? 1 : 0;
  }
})(typeof window !== 'undefined' ? window : globalThis);
