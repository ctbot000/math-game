/**
 * quiz.js
 *
 * 「맞히면 얻고 틀리면 잃는 점수」 문제의 계산 부분 — 문제 만들기, 채점, 풀이 글, 점수 표(HTML 문자열).
 * DOM 은 건드리지 않는다.
 *
 * 학습지 (4. 곱셈, 최상위 S 「두 조건 중 한쪽만 선택하여 구한다」, 대표문제 8):
 *   맞히면 4점을 얻고 틀리면 1점을 잃는 퀴즈에서 50문제를 풀고 155점 → 틀린 문제는?
 *   50 × 4 = 200, 49 × 4 − 1 × 1 = 195, 48 × 4 − 2 × 1 = 190 … 한 문제 틀릴 때마다 5점씩 낮아진다.
 *   200 − 155 = 45, 45 ÷ 5 = 9 (개)
 *   사진 속 아이는 「낮아지는 점수」 칸에 1 을 썼다 — 잃는 1점만 보고 못 얻은 4점을 빠뜨림 (진단 penaltyOnly).
 *
 * 3학년 1학기라 나눗셈은 구구단 안: 틀린 문제는 9개까지, 낮아지는 점수는 9점까지.
 * 브라우저에서는 window.Quiz, Node 에서는 module.exports 로 노출된다.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Quiz = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // guide: 빈칸을 차례로 (대표문제 8), wrong: 틀린 문제 수, right: 맞힌 문제 수
  var KINDS = ['guide', 'wrong', 'right'];

  var NAMES = ['아영', '민준', '서연', '지훈', '하은', '수빈'];   // 모두 받침 있는 이름 → 「아영이가」
  var EVENTS = ['수학 퀴즈 대회', '낱말 퀴즈 대회', '과학 퀴즈 대회', '역사 퀴즈 대회'];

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

  // ------------------------------------------------------------------ 문제

  /** n 문제, 맞히면 p 점 얻고 틀리면 l 점 잃음, k 문제 틀림 */
  function make(kind, n, p, l, k, name, event) {
    var q = { kind: kind, n: n, p: p, l: l, k: k, name: name, event: event };
    q.full = n * p;                 // 모두 맞혔을 때
    q.drop = p + l;                 // 한 문제 틀릴 때마다 낮아지는 점수
    q.diff = q.drop * k;            // 모두 맞혔을 때와의 차이
    q.S = q.full - q.diff;          // 얻은 점수
    q.ans = kind === 'right' ? n - k : k;
    q.answer = kind === 'guide'
      ? { all: p, b: 1, c: 2, drop: q.drop, score: q.S, div: q.drop, ans: k }
      : { ans: q.ans };
    return q;
  }

  /** 수 뒤 조사: 끝자리 0·1·3·6·7·8 은 받침이 있다. 으로/로는 0·3·6 만 으로 (1·7·8 은 ㄹ 받침) */
  function iga(n) { return n + ('013678'.indexOf(String(n).slice(-1)) >= 0 ? '이' : '가'); }
  function euro(n) { return n + ('036'.indexOf(String(n).slice(-1)) >= 0 ? '으로' : '로'); }

  function intOrNull(x) { return x > 0 && x === Math.floor(x) ? x : null; }

  /** 답 칸의 [진단, 그 진단이 나오는 값] — 앞에 있을수록 먼저 본다 */
  function mistakeTable(q) {
    var D = q.diff, n = q.n;
    var asWrong = [
      ['noDiv', D],
      ['penaltyOnly', q.l === 1 ? null : intOrNull(D / q.l)],   // l = 1 이면 noDiv 와 같은 값
      ['gainOnly', intOrNull(D / q.p)],
      ['minus', q.p > q.l ? intOrNull(D / (q.p - q.l)) : null]
    ];
    if (q.kind === 'right') {
      return [['swap', q.k]].concat(asWrong.map(function (m) {
        return [m[0], m[1] !== null && m[1] < n ? n - m[1] : null];
      }));
    }
    return asWrong.concat([['swap', n - q.k]]);
  }

  function distinctMistakes(q) {
    var seen = {};
    seen[q.ans] = true;
    var t = mistakeTable(q);
    for (var i = 0; i < t.length; i++) {
      var v = t[i][1];
      if (v === null) continue;
      if (seen[v]) return false;
      seen[v] = true;
    }
    return true;
  }

  function generate(kind, rng) {
    rng = rng || Math.random;
    for (var tries = 0; tries < 5000; tries++) {
      var p = randInt(rng, 2, 6), l = randInt(rng, 1, 3);
      if (p + l > 9 || l >= p) continue;
      var n = randInt(rng, 2, 5) * 10 + (rng() < 0.5 ? 0 : randInt(rng, 1, 9));
      var k = randInt(rng, 4, 9);   // 표의 0·1·2 줄 다음 「⋮」 뒤에 오도록
      var q = make(kind, n, p, l, k, pick(rng, NAMES), pick(rng, EVENTS));
      if (q.S <= 0 || !distinctMistakes(q)) continue;
      return q;
    }
    throw new Error('generate: ' + kind);
  }

  var SHEETS = {
    guide: [make('guide', 50, 4, 1, 9, '아영', '수학 퀴즈 대회')],
    wrong: [],
    right: []
  };

  function worksheet(kind, i) { return SHEETS[kind][i || 0] || null; }

  // ------------------------------------------------------------------ 글

  function questionText(q) {
    var who = q.name + '이';
    return '어느 ' + q.event + '에서는 한 문제를 맞히면 ' + q.p + '점을 얻고, 틀리면 ' + q.l + '점을 잃습니다. ' +
      who + '가 이 퀴즈 대회에서 ' + q.n + '문제를 풀고 ' + q.S + '점을 얻었다면 ' + who + '가 ' +
      (q.kind === 'right' ? '맞힌' : '틀린') + ' 문제는 몇 개일까요?';
  }

  function prompt(q) {
    if (q.kind === 'guide') return '빈칸을 차례로 채워 보세요';
    return (q.kind === 'right' ? '맞힌' : '틀린') + ' 문제가 몇 개인지 써 보세요';
  }

  function guided(q) { return q.kind === 'guide'; }

  function lines(q) {
    var n = q.n, p = q.p, l = q.l;
    if (q.kind === 'guide') {
      return [
        [n + '문제를 모두 맞혔을 때 점수: ' + n + ' × ', { input: 'all' }, ' = ' + q.full + '(점)'],
        [(n - 1) + '문제를 맞히고 1문제를 틀렸을 때 점수: ' + (n - 1) + ' × ' + p + ' − ', { input: 'b' },
          ' × ' + l + ' = ' + (q.full - q.drop) + '(점)'],
        [(n - 2) + '문제를 맞히고 2문제를 틀렸을 때 점수: ' + (n - 2) + ' × ' + p + ' − ', { input: 'c' },
          ' × ' + l + ' = ' + (q.full - 2 * q.drop) + '(점)'],
        ['→ 한 문제를 틀릴 때마다 낮아지는 점수: ', { input: 'drop', unit: '점' }],
        ['모두 맞혔을 때와의 점수 차이: ' + q.full + ' − ', { input: 'score' }, ' = ' + q.diff + '(점)'],
        ['틀린 문제: ' + q.diff + ' ÷ ', { input: 'div' }, ' = ', { input: 'ans', unit: '개' }]
      ];
    }
    return [[(q.kind === 'right' ? '맞힌' : '틀린') + ' 문제 ', { input: 'ans', unit: '개', label: '답' }]];
  }

  function inputKeys(q) {
    return q.kind === 'guide' ? ['all', 'b', 'c', 'drop', 'score', 'div', 'ans'] : ['ans'];
  }

  function answerText(q) { return q.ans + '개'; }

  function solutionLines(q) {
    var out = [
      q.n + '문제를 모두 맞히면 ' + q.n + ' × ' + q.p + ' = ' + q.full + '(점)',
      '한 문제를 틀리면 ' + q.p + '점을 못 얻고 ' + q.l + '점을 잃으니 ' + q.p + ' + ' + q.l + ' = ' + q.drop + '(점)씩 낮아져요',
      '모두 맞혔을 때와의 차이: ' + q.full + ' − ' + q.S + ' = ' + q.diff + '(점)',
      '틀린 문제: ' + q.diff + ' ÷ ' + q.drop + ' = ' + q.k + '(개)'
    ];
    if (q.kind === 'right') out.push('맞힌 문제: ' + q.n + ' − ' + q.k + ' = ' + (q.n - q.k) + '(개)');
    out.push('확인: ' + (q.n - q.k) + ' × ' + q.p + ' − ' + q.k + ' × ' + q.l + ' = ' +
      (q.n - q.k) * q.p + ' − ' + q.k * q.l + ' = ' + q.S + '(점)');
    return out;
  }

  function hint(q) {
    return '모두 맞혔다고 하고 점수를 구해요. 한 문제를 틀리면 ' + q.p + '점을 못 얻는 데다 ' + q.l +
      '점을 잃기까지 하니, 점수가 얼마씩 낮아지는지 생각해 봐요.' +
      (q.kind === 'right' ? ' 틀린 문제 수를 구한 다음 전체에서 빼요.' : '');
  }

  // ------------------------------------------------------------------ 채점

  function parseNum(text) {
    var s = String(text == null ? '' : text)
      .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[\s,]+/g, '')
      .replace(/(개|점)$/, '');
    if (!s) return { error: 'empty' };
    if (!/^\d{1,4}$/.test(s)) return { error: 'format' };
    return { value: Number(s) };
  }

  function ansMistake(q, v) {
    var t = mistakeTable(q);
    for (var i = 0; i < t.length; i++) if (t[i][1] !== null && v === t[i][1]) return t[i][0];
    return 'calc';
  }

  /**
   * 채점. value = {ans} 또는 (guide) {all, b, c, drop, score, div, ans}
   * 돌려주는 값: {correct, ok, mistake, step}. 진단은 처음 틀린 칸으로 한다.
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
    if (step === 'b' || step === 'c') res.mistake = 'count';
    else if (step === 'drop' || step === 'div') {
      res.mistake = v === q.l ? 'penaltyOnly' : v === q.p ? 'gainOnly' : v === q.p - q.l ? 'minus' : 'calc';
    } else if (step === 'score') res.mistake = v === q.diff ? 'scoreSwap' : 'calc';
    else if (step === 'ans') res.mistake = ansMistake(q, v);
    else res.mistake = 'calc';
    return res;
  }

  function tip(q, value, res) {
    switch (res.mistake) {
      case 'count': return '여기에는 틀린 문제 수가 들어가요. 1문제를 틀렸으면 1, 2문제를 틀렸으면 2예요.';
      case 'penaltyOnly': return '잃는 ' + q.l + '점만 봤어요. 틀린 문제는 ' + q.p + '점도 못 얻으니 ' +
        q.p + ' + ' + q.l + ' = ' + q.drop + '점씩 낮아져요.';
      case 'gainOnly': return '못 얻은 ' + q.p + '점만 봤어요. ' + q.l + '점을 잃기도 하니 ' + q.drop + '점씩 낮아져요.';
      case 'minus': return '점수를 잃으면 더 낮아져요. ' + q.p + ' − ' + iga(q.l) + ' 아니라 ' + q.p + ' + ' + q.l + ' = ' + q.drop + '점이에요.';
      case 'scoreSwap': return '여기에는 얻은 점수 ' + q.S + '점이 들어가요.';
      case 'noDiv': return q.kind === 'right'
        ? '점수 차이에서 멈췄어요.'
        : '모두 맞혔을 때와의 점수 차이예요. 한 문제를 틀릴 때마다 ' + q.drop + '점씩 낮아지니 ' + euro(q.drop) + ' 나눠요.';
      case 'swap': return q.kind === 'right'
        ? '틀린 문제 수예요. 맞힌 문제는 ' + q.n + '에서 빼요.'
        : '맞힌 문제 수예요. 묻는 것은 틀린 문제예요.';
      default: return '모두 맞혔을 때 점수 − 얻은 점수 = 점수 차이, 그것을 한 문제마다 낮아지는 ' + q.drop + '점으로 나눠요.';
    }
  }

  // ------------------------------------------------------------------ 표

  /** 맞힌·틀린 문제 수와 점수 표. 차례 문제(guide)는 빈칸 줄이 같은 일을 하니 감춘다 */
  function figure(q, reveal) {
    if (q.kind === 'guide') return '';
    var rows = [0, 1, 2].map(function (k) {
      return '<tr><td>' + (q.n - k) + '</td><td>' + k + '</td><td>' + (q.full - k * q.drop) + '</td>' +
        (k ? '<td class="d">−' + q.drop + '</td>' : '<td></td>') + '</tr>';
    });
    rows.push('<tr class="gap"><td>⋮</td><td>⋮</td><td>⋮</td><td></td></tr>');
    rows.push('<tr class="last"><td>' + (reveal ? q.n - q.k : '?') + '</td><td>' + (reveal ? q.k : '?') + '</td><td>' + q.S +
      '</td><td></td></tr>');
    return '<table class="qt"><thead><tr><th>맞힌 문제</th><th>틀린 문제</th><th>점수</th><th></th></tr></thead><tbody>' +
      rows.join('') + '</tbody></table>';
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
