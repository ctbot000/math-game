/**
 * stairs.js
 *
 * 계단 모양 둘레의 계산 부분 — 문제 만들기, 채점, 풀이 글. DOM 은 건드리지 않는다.
 *
 * 학습지 8-3: 「한 변이 1 cm인 정사각형 모양의 색종이를 그림과 같은 규칙으로 이어 붙여 도형을 만듭니다.
 *   둘레가 32 cm인 도형을 만들려면 색종이는 몇 장 필요할까요?」
 *   그림: 1장, 2 + 1장, 3 + 2 + 1장 … 계단 모양.
 *   계단의 꺾인 변을 바깥으로 밀면 한 변이 n칸인 정사각형이 되니 둘레는 4, 8, 12, … (4 cm씩).
 *   4 × 8 = 32 → 여덟째 도형, 색종이는 1 + 2 + … + 8 = 36장.
 *   (사진 속 아이는 「8장」이라고 썼다 — 몇째 도형인지를 장 수로 착각. 오답 진단 gaveStep.)
 *
 * n째 도형: 왼쪽 열부터 높이 n, n−1, …, 1 (아래 맞춤). 색종이 T(n) = 1 + … + n 장, 둘레 4·n·s cm.
 * 브라우저에서는 window.Stairs, Node 에서는 module.exports 로 노출된다.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Stairs = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // perim: 몇째 도형의 둘레, guided: 몇째인지 → 장 수 차례로, sheet: 둘레 → 장 수 (학습지),
  // side: 한 변이 2·3 cm, reverse: 장 수 → 둘레
  var KINDS = ['perim', 'guided', 'sheet', 'side', 'reverse'];

  var ORDINALS = ['', '첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째', '일곱째', '여덟째', '아홉째', '열째',
    '열한째', '열두째', '열셋째', '열넷째', '열다섯째'];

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

  function randInt(rng, lo, hi) {
    return lo + Math.floor(rng() * (hi - lo + 1));
  }

  // ------------------------------------------------------------------ 수

  /** 1 + 2 + … + n */
  function tri(n) { return n * (n + 1) / 2; }

  /** n째 도형의 각 열 높이 (왼쪽부터) */
  function columns(n) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(n - i);
    return out;
  }

  /** 칸 단위 둘레를 직접 센다 (테스트용 — 4n 이 맞는지 확인) */
  function countPerimeter(n) {
    var h = columns(n);
    var p = 0;
    for (var i = 0; i < n; i++) {
      p += 2;                                   // 아래, 위
      var left = i === 0 ? 0 : h[i - 1];
      p += Math.abs(h[i] - left);               // 왼쪽 열과의 높이 차
    }
    return p + h[n - 1];                        // 맨 오른쪽 변
  }

  function ordinal(n) { return ORDINALS[n] || n + '째'; }

  function sumText(n) {
    var parts = [];
    for (var i = 1; i <= n; i++) parts.push(i);
    return parts.join(' + ') + ' = ' + tri(n);
  }

  // ------------------------------------------------------------------ 문제

  function make(kind, n, s) {
    var q = { kind: kind, n: n, s: s };
    q.P = 4 * n * s;
    q.T = tri(n);
    q.ask = kind === 'perim' || kind === 'reverse' ? 'perim' : 'count';
    q.ans = q.ask === 'perim' ? q.P : q.T;
    q.unit = q.ask === 'perim' ? ' cm' : '장';
    q.answer = { ans: q.ans };
    if (kind === 'guided') q.answer.n = n;
    return q;
  }

  function generate(kind, rng) {
    rng = rng || Math.random;
    switch (kind) {
      case 'perim': return make(kind, randInt(rng, 4, 12), 1);
      case 'guided': return make(kind, randInt(rng, 4, 10), 1);
      case 'sheet': return make(kind, randInt(rng, 5, 12), 1);
      case 'side': return make(kind, randInt(rng, 3, 9), randInt(rng, 2, 3));
      default: return make('reverse', randInt(rng, 4, 10), 1);
    }
  }

  function worksheet() { return make('sheet', 8, 1); }

  // ------------------------------------------------------------------ 글

  function questionText(q) {
    var head = '한 변이 ' + q.s + ' cm인 정사각형 모양의 색종이를 그림과 같은 규칙으로 이어 붙여 도형을 만듭니다. ';
    if (q.kind === 'perim') return head + ordinal(q.n) + ' 도형의 둘레는 몇 cm일까요?';
    if (q.kind === 'reverse') return head + '색종이 ' + q.T + '장을 모두 사용하여 규칙에 맞는 도형을 만들었습니다. 만든 도형의 둘레는 몇 cm일까요?';
    return head + '둘레가 ' + q.P + ' cm인 도형을 만들려면 색종이는 몇 장 필요할까요?';
  }

  /** 빈칸 줄. 글자는 문자열, 빈칸은 {input, unit, pre} */
  function lines(q) {
    if (q.kind === 'guided') {
      return [
        ['둘레가 ' + 4 * q.s + ' cm씩 늘어나요: 첫째 ' + 4 * q.s + ' cm, 둘째 ' + 8 * q.s + ' cm, 셋째 ' + 12 * q.s + ' cm, …'],
        ['둘레가 ' + q.P + ' cm인 도형: ', { input: 'n', unit: '째' }],
        ['색종이: ', { input: 'ans', unit: '장' }]
      ];
    }
    if (q.ask === 'perim') return [['둘레: ', { input: 'ans', unit: 'cm' }]];
    return [['색종이: ', { input: 'ans', unit: '장' }]];
  }

  function inputKeys(q) {
    return [].concat.apply([], lines(q)).filter(function (t) { return typeof t !== 'string'; }).map(function (t) { return t.input; });
  }

  function growthLine(q) {
    var d = 4 * q.s;
    return '둘레: 첫째 ' + d + ' cm, 둘째 ' + 2 * d + ' cm, 셋째 ' + 3 * d + ' cm, … → ' + d + ' cm씩 늘어나요';
  }

  /** 풀이 줄. 마지막 줄 끝은 답 + 단위 */
  function solutionLines(q) {
    var d = 4 * q.s;
    var ord = ordinal(q.n);
    if (q.kind === 'perim') {
      return [growthLine(q), ord + ' 도형의 둘레: ' + d + ' × ' + q.n + ' = ' + q.P + ' cm'];
    }
    if (q.kind === 'reverse') {
      return [
        '색종이: 첫째 1장, 둘째 1 + 2 = 3장, 셋째 1 + 2 + 3 = 6장, …',
        sumText(q.n) + ' → ' + q.T + '장은 ' + ord + ' 도형',
        growthLine(q),
        ord + ' 도형의 둘레: ' + d + ' × ' + q.n + ' = ' + q.P + ' cm'
      ];
    }
    return [
      growthLine(q),
      d + ' × ' + q.n + ' = ' + q.P + ' → 둘레가 ' + q.P + ' cm인 도형은 ' + ord + ' 도형',
      ord + ' 도형의 색종이: ' + sumText(q.n) + '장'
    ];
  }

  // ------------------------------------------------------------------ 채점

  function parseNum(text) {
    var s = String(text == null ? '' : text)
      .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[\s,]+/g, '')
      .replace(/(cm|장|째|번째)$/, '');
    if (!s) return { error: 'empty' };
    if (!/^\d{1,4}$/.test(s)) return { error: 'format' };
    return { value: Number(s) };
  }

  /**
   * 채점. value 는 빈칸 키 → 수.
   * 돌려주는 값: {correct, ok, mistake, step}
   *   gaveStep (몇째 도형인지를 답으로 — 학습지의 「8장」), square (n × n, 계단이 아니라 꽉 찬 정사각형),
   *   gavePerim (둘레를 그대로), perSquare (색종이마다 4변을 다 셈), ignoredSide (한 변을 1 cm로 봄),
   *   gaveCount (둘레 대신 장 수), offByOne (한 단계 앞·뒤 도형), calc (계산 실수), null (그 밖)
   */
  function grade(q, value) {
    var ok = {};
    var keys = inputKeys(q);
    keys.forEach(function (k) { ok[k] = value[k] === q.answer[k]; });
    if (keys.every(function (k) { return ok[k]; })) return { correct: true, ok: ok, mistake: null };
    var step = keys.filter(function (k) { return !ok[k]; })[0];
    var v = value[step];
    var mistake = null;
    if (step === 'n') {
      if (v === q.P) mistake = 'gavePerim';
      else if (v === q.n + 1 || v === q.n - 1) mistake = 'offByOne';
    } else if (q.ask === 'count') {
      if (v === q.n) mistake = 'gaveStep';
      else if (v === q.n * q.n) mistake = 'square';
      else if (v === q.P) mistake = 'gavePerim';
      else if (q.s > 1 && v === tri(q.P / 4)) mistake = 'ignoredSide';
      else if (v === tri(q.n + 1) || v === tri(q.n - 1)) mistake = 'offByOne';
    } else {
      if (v === 4 * q.s * q.T) mistake = 'perSquare';
      else if (v === q.T) mistake = 'gaveCount';
      else if (v === q.n) mistake = 'gaveStep';
      else if (v === 4 * q.s * (q.n + 1) || v === 4 * q.s * (q.n - 1)) mistake = 'offByOne';
    }
    if (!mistake && [1, 2, 10].indexOf(Math.abs(v - q.answer[step])) >= 0) mistake = 'calc';
    return { correct: false, ok: ok, mistake: mistake, step: step };
  }

  return {
    KINDS: KINDS,
    mulberry32: mulberry32,
    tri: tri,
    columns: columns,
    countPerimeter: countPerimeter,
    ordinal: ordinal,
    generate: generate,
    worksheet: worksheet,
    questionText: questionText,
    lines: lines,
    inputKeys: inputKeys,
    solutionLines: solutionLines,
    parseNum: parseNum,
    grade: grade
  };
});
