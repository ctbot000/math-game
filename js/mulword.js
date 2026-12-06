/**
 * mulword.js
 *
 * 곱셈 문장제 (마술 상자 규칙 · 같은 수만큼 산 종이 · 며칠 걸려 심는 나무) 계산 부분 — 문제 만들기, 채점, 풀이 글,
 * 표(HTML 문자열). DOM 은 건드리지 않는다.
 *
 * 학습지 (4. 곱셈, 최상위 S):
 *   7.  7명이 한 시간 동안 나무를 8그루 심는다. 같은 빠르기로 7명이 하루에 6시간씩 심으면 240그루는 며칠?
 *       8 × 6 = 48 (하루), 48 × 5 = 240 → 5일. 「7명」은 이미 8그루 안에 들어 있다.
 *   10. 구슬 2개를 넣으면 5개, 4개 → 11개, 6개 → 17개가 나오는 마술 상자에 12개를 넣으면?
 *       (먼저 생각해 봐요: 2 → 5, 3 → 7, 4 → 9 의 규칙은?) 넣은 수 × 3 − 1 → 12 × 3 − 1 = 35.
 *       사진 속 지운 답은 흐려서 확실하지 않다 — 「먼저 생각해 봐요」 규칙(× 2 + 1)을 그대로 쓰면 25 (진단 warmRule).
 *   11. 한 장에 36원인 노란색 종이를 사면 남는 돈이 없고, 같은 수만큼 30원인 파란색 종이를 사면 30원이 남는다.
 *       가진 돈은? 한 장에 6원 차이, 30 ÷ 6 = 5(장), 36 × 5 = 180(원).
 *
 * 3학년 1학기라 나눗셈은 구구단 안에서만 하고, 넘으면 곱셈으로 맞춰 본다 (48 × □ = 240).
 * 브라우저에서는 window.Mulw, Node 에서는 module.exports 로 노출된다.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Mulw = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // box: 마술 상자 규칙, paper: 같은 수만큼 산 종이, tree: 며칠 걸려 심는 나무
  var KINDS = ['box', 'paper', 'tree'];

  var NAMES = ['지현', '민준', '서연', '지훈', '하은', '수빈'];   // 모두 받침 있는 이름 → 「지현이가」
  var THINGS = [['구슬', '마술 상자'], ['공', '요술 상자'], ['사탕', '신기한 상자'], ['별 스티커', '마법 상자']];
  var PAPERS = [['노란색 종이', '파란색 종이'], ['빨간색 색종이', '초록색 색종이'], ['연필', '지우개'], ['공책', '수첩']];
  var PAPER_UNIT = { '노란색 종이': '장', '빨간색 색종이': '장', '연필': '자루', '공책': '권' };
  var WORKS = [['나무', '그루', '심는다고', '심는다면', '심는'], ['꽃', '송이', '심는다고', '심는다면', '심는'],
    ['상자', '개', '포장한다고', '포장한다면', '포장하는']];

  // ------------------------------------------------------------------ 난수

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randInt(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }

  /** 수 뒤 조사: 끝자리 0·1·3·6·7·8 은 받침이 있다 */
  function hard(n) { return '013678'.indexOf(String(n).slice(-1)) >= 0; }
  function eul(n) { return n + (hard(n) ? '을' : '를'); }
  function euro(n) { return n + ('036'.indexOf(String(n).slice(-1)) >= 0 ? '으로' : '로'); }
  function ieyo(n) { return n + (hard(n) ? '이에요' : '예요'); }
  function sgn(b) { return b > 0 ? ' + ' + b : ' − ' + (-b); }

  /** 낱말 뒤 조사: 마지막 글자 받침으로 고른다 — josa('연필', '과', '와') */
  function jong(word) {
    var c = word.charCodeAt(word.length - 1) - 0xAC00;
    return c >= 0 && c < 11172 ? c % 28 : 0;
  }
  function josa(word, withB, noB) { return word + (jong(word) ? withB : noB); }
  function ro(word) { var j = jong(word); return word + (j && j !== 8 ? '으로' : '로'); }

  // ------------------------------------------------------------------ 문제

  /** 마술 상자: 넣은 수 x → a × x + b. 보기는 x0, x0 + 2, x0 + 4, n 개를 넣으면? */
  function makeBox(a, b, x0, n, thing, warm) {
    var q = { kind: 'box', a: a, b: b, n: n, thing: thing[0], box: thing[1], warm: !!warm };
    q.xs = [x0, x0 + 2, x0 + 4];
    q.ys = q.xs.map(function (x) { return a * x + b; });
    q.ans = a * n + b;
    q.answer = { two: 2 * a, one: a, off: Math.abs(b), ans: q.ans };
    return q;
  }

  /** 종이: 비싼 것 p1, 싼 것 p2 를 c 장씩 — 비싼 것은 남는 돈 없이, 싼 것은 r 원 남음 */
  function makePaper(p1, p2, c, name, items) {
    var q = { kind: 'paper', p1: p1, p2: p2, c: c, name: name, items: items, unit: PAPER_UNIT[items[0]] };
    q.d = p1 - p2;
    q.r = q.d * c;
    q.ans = p1 * c;
    q.answer = { gap: q.d, cnt: c, ans: q.ans };
    return q;
  }

  /** 나무: k 명이 한 시간에 h 그루, 하루 t 시간씩, 모두 T 그루 → 며칠 */
  function makeTree(k, h, t, days, work) {
    var q = { kind: 'tree', k: k, h: h, t: t, days: days, work: work };
    q.day = h * t;
    q.T = q.day * days;
    q.ans = days;
    q.answer = { day: q.day, ans: days };
    return q;
  }

  /** 답 칸의 [진단, 그 진단이 나오는 값] — 앞에 있을수록 먼저 본다 */
  function mistakeTable(q) {
    if (q.kind === 'box') {
      var t = [];
      if (q.warm) t.push(['warmRule', 2 * q.n + 1]);
      var half = q.xs.indexOf(q.n / 2);
      if (half >= 0) t.push(['double', 2 * q.ys[half]]);
      t.push(['noOff', q.a * q.n], ['offWrong', q.a * q.n - q.b], ['perTwo', 2 * q.a * q.n + q.b]);
      return t;
    }
    if (q.kind === 'paper') {
      return [['count', q.c], ['cheap', q.p2 * q.c], ['remain', q.r], ['gapAns', q.d]];
    }
    return [['hours', q.T / q.h], ['byT', q.T / q.t], ['dayAns', q.day]];
  }

  function distinctMistakes(q) {
    var seen = {};
    seen[q.ans] = true;
    var t = mistakeTable(q);
    for (var i = 0; i < t.length; i++) {
      var v = t[i][1];
      if (v <= 0 || seen[v]) return false;
      seen[v] = true;
    }
    return true;
  }

  function generate(kind, rng) {
    rng = rng || Math.random;
    for (var tries = 0; tries < 5000; tries++) {
      var q;
      if (kind === 'box') {
        var a = randInt(rng, 2, 5), b = randInt(rng, -3, 3), x0 = randInt(rng, 1, 3);
        if (!b || a * x0 + b <= 0) continue;
        var n = randInt(rng, 8, 15);
        q = makeBox(a, b, x0, n, pick(rng, THINGS), false);
      } else if (kind === 'paper') {
        var d = randInt(rng, 2, 9), c = randInt(rng, 3, 9);
        var p2 = randInt(rng, 2, 9) * 10 + (rng() < 0.5 ? 0 : randInt(rng, 1, 9));
        q = makePaper(p2 + d, p2, c, pick(rng, NAMES), pick(rng, PAPERS));
        if (q.ans > 999) continue;
      } else {
        var h = randInt(rng, 3, 9), t = randInt(rng, 2, 9), days = randInt(rng, 3, 9);
        if (h === t || h * t < 12) continue;
        q = makeTree(randInt(rng, 3, 9), h, t, days, pick(rng, WORKS));
      }
      if (!distinctMistakes(q)) continue;
      return q;
    }
    throw new Error('generate: ' + kind);
  }

  var SHEETS = {
    box: [makeBox(3, -1, 2, 12, THINGS[0], true)],
    paper: [makePaper(36, 30, 5, '지현', PAPERS[0])],
    tree: [makeTree(7, 8, 6, 5, WORKS[0])]
  };

  function worksheet(kind, i) { return SHEETS[kind][i || 0] || null; }

  // ------------------------------------------------------------------ 글

  function questionText(q) {
    if (q.kind === 'box') {
      var th = q.thing;
      return th + ' ' + q.xs.map(function (x, i) {
        return x + '개를 넣으면 ' + q.ys[i] + '개가 나오' + (i < 2 ? '고, ' : '는 ');
      }).join('') + '규칙이 있는 ' + q.box + '가 있습니다. 이 ' + q.box + '에 ' + th + ' ' + q.n +
        '개를 넣으면 ' + josa(th, '이', '가') + ' 몇 개 나올까요?';
    }
    if (q.kind === 'paper') {
      var u = q.unit, it = q.items, who = q.name + '이';
      return '한 ' + u + '에 ' + q.p1 + '원인 ' + josa(it[0], '과', '와') + ' 한 ' + u + '에 ' + q.p2 + '원인 ' + josa(it[1], '이', '가') + ' 있습니다. ' +
        who + '가 가지고 있는 돈으로 ' + josa(it[0], '을', '를') + ' 사면 남는 돈이 없고, 같은 수만큼 ' + josa(it[1], '을', '를') + ' 사면 ' +
        q.r + '원이 남습니다. ' + who + '가 가지고 있는 돈은 얼마일까요?';
    }
    var w = q.work;
    return q.k + '명이 한 시간 동안 ' + josa(w[0], '을', '를') + ' ' + q.h + w[1] + ' ' + w[2] + ' 합니다. 같은 빠르기로 ' + q.k +
      '명이 하루에 ' + q.t + '시간씩 ' + josa(w[0], '을', '를') + ' ' + w[3] + ' ' + q.T + w[1] + '를 ' + w[4] + ' 데 며칠이 걸릴까요?';
  }

  function prompt() { return '빈칸을 차례로 채워 보세요'; }

  function guided() { return true; }

  function lines(q) {
    // 뒤 줄이 앞 칸의 답을 드러내지 않게 쓴다
    if (q.kind === 'box') {
      return [
        ['넣은 ' + josa(q.thing, '이', '가') + ' 2개 늘면 나오는 ' + josa(q.thing, '은', '는') + ' ', { input: 'two', unit: '개' }, ' 늘어요'],
        ['→ 넣은 ' + josa(q.thing, '이', '가') + ' 1개 늘 때마다 ', { input: 'one', unit: '개' }, '씩 늘어요'],
        [q.xs[0] + '개를 넣으면 ' + q.xs[0] + ' × (1개마다 느는 수)보다 ', { input: 'off', unit: '개' },
          q.b > 0 ? ' 더 많이 나와요' : ' 더 적게 나와요'],
        [q.n + '개를 넣으면 ', { input: 'ans', unit: '개' }, ' 나와요']
      ];
    }
    if (q.kind === 'paper') {
      return [
        ['한 ' + q.unit + '의 값 차이: ' + q.p1 + ' − ' + q.p2 + ' = ', { input: 'gap', unit: '원' }],
        ['남는 ' + q.r + '원은 그 차이가 모인 것 → 산 ' + q.unit + ' 수: ', { input: 'cnt', unit: q.unit }],
        ['가지고 있는 돈: ' + q.p1 + ' × (산 ' + q.unit + ' 수) = ', { input: 'ans', unit: '원' }]
      ];
    }
    var w = q.work;
    return [
      ['하루에 ' + w[4] + ' ' + w[0] + ': ' + q.h + ' × ' + q.t + ' = ', { input: 'day', unit: w[1] }],
      ['(하루에 ' + w[4] + ' 양) × (날 수) = ' + q.T + w[1] + ' → ', { input: 'ans', unit: '일' }]
    ];
  }

  function inputKeys(q) {
    return q.kind === 'box' ? ['two', 'one', 'off', 'ans'] : q.kind === 'paper' ? ['gap', 'cnt', 'ans'] : ['day', 'ans'];
  }

  function answerText(q) {
    return q.ans + (q.kind === 'box' ? '개' : q.kind === 'paper' ? '원' : '일');
  }

  function solutionLines(q) {
    if (q.kind === 'box') {
      return [
        '넣은 수가 2개씩 늘 때 나오는 수는 ' + q.ys[1] + ' − ' + q.ys[0] + ' = ' + 2 * q.a + '(개)씩 늘어요 → 1개마다 ' + q.a + '개',
        '규칙: 넣은 수 × ' + q.a + sgn(q.b) + ' (' + q.xs.map(function (x, i) {
          return x + ' × ' + q.a + sgn(q.b) + ' = ' + q.ys[i];
        }).join(', ') + ')',
        q.n + ' × ' + q.a + sgn(q.b) + ' = ' + q.ans + '(개)'
      ];
    }
    if (q.kind === 'paper') {
      return [
        '한 ' + q.unit + '에 ' + q.p1 + ' − ' + q.p2 + ' = ' + q.d + '(원)씩 차이 나요',
        '남는 ' + q.r + '원은 ' + q.d + '원씩 모인 것: ' + q.r + ' ÷ ' + q.d + ' = ' + q.c + '(' + q.unit + ')',
        '가지고 있는 돈: ' + q.p1 + ' × ' + q.c + ' = ' + q.ans + '(원)',
        '확인: ' + q.p2 + ' × ' + q.c + ' + ' + q.r + ' = ' + q.p2 * q.c + ' + ' + q.r + ' = ' + q.ans + '(원)'
      ];
    }
    var w = q.work;
    return [
      q.k + '명이 함께 한 시간에 ' + q.h + w[1] + ' — 사람 수는 이미 들어 있어요',
      '하루에 ' + q.h + ' × ' + q.t + ' = ' + q.day + '(' + w[1] + ')',
      q.day + ' × ' + q.days + ' = ' + q.T + ' → ' + q.days + '일'
    ];
  }

  function hint(q) {
    if (q.kind === 'box') return '나오는 수가 얼마씩 늘어나는지 보고, 넣은 수에 몇을 곱한 다음 얼마를 더하거나 빼는지 찾아요.';
    if (q.kind === 'paper') return '같은 수만큼 사면 한 ' + q.unit + '마다 ' + q.p1 + ' − ' + q.p2 + ' = ' + q.d + '(원)씩 덜 써요. 남은 ' + q.r + '원은 그 차이가 모인 거예요.';
    return '하루에 몇 ' + josa(q.work[1], '을', '를') + ' ' + q.work[4] + '지 먼저 구해요. ' + q.k + '명은 한 시간에 ' + q.h + q.work[1] + '에 이미 들어 있어요.';
  }

  // ------------------------------------------------------------------ 채점

  function parseNum(text) {
    var s = String(text == null ? '' : text)
      .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[\s,]+/g, '')
      .replace(/(개|원|일|장|그루|송이|자루|권)$/, '');
    if (!s) return { error: 'empty' };
    if (!/^\d{1,4}$/.test(s)) return { error: 'format' };
    return { value: Number(s) };
  }

  function ansMistake(q, v) {
    var t = mistakeTable(q);
    for (var i = 0; i < t.length; i++) if (v === t[i][1]) return t[i][0];
    return 'calc';
  }

  /**
   * 채점. value = 칸마다 수. 돌려주는 값: {correct, ok, mistake, step}. 진단은 처음 틀린 칸으로 한다.
   *   box: perOne (2개 늘 때를 1개로), perTwo (1개마다를 2개로), warmRule (먼저 생각해 봐요 규칙 × 2 + 1),
   *        double (6개 → 17개니 12개 → 34개), noOff (곱하기만), offWrong (더하기·빼기를 거꾸로)
   *   paper: count (장 수를 답으로), cheap (싼 것 값으로), remain (남는 돈), gapAns (차이를 답으로)
   *   tree: people (사람 수까지 곱함), hours (걸린 시간), byT (하루 시간으로만 나눔), dayAns (하루 양을 답으로)
   */
  function grade(q, value) {
    var ok = {};
    var keys = inputKeys(q);
    var res = { correct: false, ok: ok, mistake: null, step: null };
    keys.forEach(function (k) { ok[k] = value[k] === q.answer[k]; });
    if (keys.every(function (k) { return ok[k]; })) { res.correct = true; return res; }
    var step = keys.filter(function (k) { return !ok[k]; })[0];
    var v = value[step];
    res.step = step;
    var m = 'calc';
    if (step === 'ans') m = ansMistake(q, v);
    else if (step === 'two' && v === q.a) m = 'perOne';
    else if (step === 'one' && v === 2 * q.a) m = 'perTwo';
    else if (step === 'cnt' && v === q.r) m = 'noDiv';
    else if (step === 'day' && v === q.day * q.k) m = 'people';
    res.mistake = m;
    return res;
  }

  function tip(q, value, res) {
    var w = q.work;
    switch (res.mistake) {
      case 'perOne': return '넣은 수가 ' + q.xs[0] + '개에서 ' + q.xs[1] + '개로 2개 늘 때 나오는 수는 ' + q.ys[0] + '개에서 ' + q.ys[1] + '개로 늘어요.';
      case 'perTwo': return '2개 늘 때 ' + 2 * q.a + '개씩이니 1개 늘 때는 그 반인 ' + q.a + '개씩이에요.';
      case 'warmRule': return '「먼저 생각해 봐요」의 규칙(× 2 + 1)을 그대로 썼어요. 이 상자는 ' + q.xs[0] + ' → ' + q.ys[0] + ', ' + q.xs[1] + ' → ' + q.ys[1] + (hard(q.ys[1]) ? '이라' : '라') + ' 넣은 수 × ' + q.a + sgn(q.b).slice(0, 3) + ieyo(Math.abs(q.b)) + '.';
      case 'double': return q.n + '개는 ' + q.n / 2 + '개의 2배지만 나오는 수까지 2배가 되지는 않아요. ' + q.n + ' × ' + q.a + sgn(q.b).slice(0, 3) + euro(Math.abs(q.b)) + ' 구해요.';
      case 'noOff': return '곱하기만 했어요. ' + q.n + ' × ' + q.a + (q.b > 0 ? '에 ' + eul(q.b) + ' 더해요' : '에서 ' + eul(-q.b) + ' 빼요') + '.';
      case 'offWrong': return (q.b > 0 ? '더해야' : '빼야') + ' 해요. ' + q.xs[0] + ' × ' + q.a + ' = ' + q.a * q.xs[0] + (hard(q.a * q.xs[0]) ? '이고' : '고') + ' 나온 수는 ' + q.ys[0] + '개예요.';
      case 'count': return '산 ' + q.unit + ' 수예요. 가진 돈은 ' + q.p1 + ' × ' + q.c + '원이에요.';
      case 'cheap': return '남는 돈이 있는 ' + q.items[1] + ' 값이에요. 남는 ' + q.r + '원도 더하거나, 남는 돈이 없는 ' + ro(q.items[0]) + ' ' + q.p1 + ' × ' + q.c + '.';
      case 'remain': return '남는 돈이에요. 가진 돈 전체를 구해요.';
      case 'gapAns': return '한 ' + q.unit + '의 값 차이예요. 몇 ' + josa(q.unit, '을', '를') + ' 샀는지 구해 ' + q.p1 + '원에 곱해요.';
      case 'noDiv': return '남는 ' + q.r + '원은 한 ' + q.unit + '에 ' + q.d + '원씩 모인 거예요. ' + q.d + ' × □ = ' + q.r + '.';
      case 'people': return q.k + '명이 함께 한 시간에 ' + q.h + w[1] + '예요. 사람 수 ' + eul(q.k) + ' 또 곱하지 않아요.';
      case 'hours': return '모두 ' + w[4] + ' 데 걸리는 시간이에요. ' + q.T / q.h + '시간을 하루 ' + q.t + '시간씩 나눠요.';
      case 'byT': return '하루 ' + q.t + '시간만 썼어요. 하루에 ' + w[4] + ' 양은 ' + q.h + ' × ' + q.t + ' = ' + q.day + w[1] + '예요.';
      case 'dayAns': return '하루에 ' + w[4] + ' 양이에요. ' + q.day + ' × □ = ' + q.T + '에서 □를 구해요.';
      default:
        if (q.kind === 'box') return '규칙은 넣은 수 × ' + q.a + sgn(q.b).slice(0, 3) + ieyo(Math.abs(q.b)) + '. 계산을 다시 살펴보세요.';
        if (q.kind === 'paper') return '차이 ' + q.d + '원 × ' + q.unit + ' 수 = 남는 ' + q.r + '원. 계산을 다시 살펴보세요.';
        return '하루 양 × 날 수 = ' + q.T + '. 곱셈으로 맞춰 보세요.';
    }
  }

  // ------------------------------------------------------------------ 표

  function figure(q, reveal) {
    if (q.kind === 'box') {
      var head = '<tr><th>넣은 ' + q.thing + '</th>' + q.xs.map(function (x) { return '<td>' + x + '</td>'; }).join('') +
        '<td class="gap">⋯</td><td class="last">' + q.n + '</td></tr>';
      var body = '<tr><th>나온 ' + q.thing + '</th>' + q.ys.map(function (y) { return '<td>' + y + '</td>'; }).join('') +
        '<td class="gap">⋯</td><td class="last">' + (reveal ? q.ans : '?') + '</td></tr>';
      return '<table class="qt mw">' + head + body + '</table>';
    }
    if (q.kind === 'paper') {
      var rows = [1, 2, 3].map(function (n) {
        return '<tr><td>' + n + '</td><td>' + q.p1 * n + '</td><td>' + q.p2 * n + '</td><td class="d">' + q.d * n + '</td></tr>';
      });
      rows.push('<tr class="gap"><td>⋮</td><td>⋮</td><td>⋮</td><td></td></tr>');
      rows.push('<tr class="last"><td>' + (reveal ? q.c : '?') + '</td><td>' + (reveal ? q.ans : '?') + '</td><td>' +
        (reveal ? q.p2 * q.c : '?') + '</td><td class="d">' + q.r + '</td></tr>');
      return '<table class="qt"><thead><tr><th>' + q.unit + ' 수</th><th>' + q.items[0] + '</th><th>' + q.items[1] +
        '</th><th>차이</th></tr></thead><tbody>' + rows.join('') + '</tbody></table>';
    }
    return '';
  }

  return {
    KINDS: KINDS,
    mulberry32: mulberry32,
    generate: generate,
    worksheet: worksheet,
    questionText: questionText,
    prompt: prompt,
    guided: guided,
    lines: lines,
    inputKeys: inputKeys,
    answerText: answerText,
    solutionLines: solutionLines,
    hint: hint,
    parseNum: parseNum,
    grade: grade,
    tip: tip,
    figure: figure
  };
});
