/*
 * 나머지와 나누는 수 — 문제 만들기·채점·그림 풀이. DOM 없음, 브라우저·Node 양쪽에서 로드한다.
 *
 * 모두 한 가지 사실에서 나온다: 나머지는 나누는 수보다 작다 (같거나 크면 한 묶음이 더 된다).
 *
 * 문제 종류
 *   left  묶고 남는 수                 23 ÷ 8 = 2 … 7
 *   rem   나머지가 될 수 있는 수 모두   ㉠ ÷ 5 = ㉡ … ●  →  0, 1, 2, 3, 4
 *   max   나머지가 될 수 있는 가장 큰 수 ㉠ ÷ 8 = ㉡ … ●  →  7
 *   div   나누는 수가 될 수 있는 수 모두 ■ ÷ ● = ★ … 4  →  5, 6, 7, …
 *   min   나누는 수가 될 수 있는 가장 작은 수 ■ ÷ ● = ★ … 5  →  6
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.Remain = api;
  else root.Remain = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var KINDS = ['left', 'rem', 'max', 'div', 'min'];
  var SIGNS = ['<', '=', '>'];
  // [나누어지는 수, 몫] 자리에 쓰는 기호. 구하는 수는 늘 ●
  var SYMBOLS = [['㉠', '㉡'], ['■', '★'], ['▲', '◆'], ['㉮', '㉯']];

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function randInt(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
  function range(lo, hi) {
    var a = [];
    for (var i = lo; i <= hi; i++) a.push(i);
    return a;
  }

  /** 수 뒤 조사: 끝 숫자를 읽은 소리의 받침으로 (0·1·3·6·7·8) */
  function josa(n, withB, noB) { return n + ('013678'.indexOf(String(n).slice(-1)) >= 0 ? withB : noB); }

  // ------------------------------------------------------------------ 문제

  function makeLeft(n, quo, r) {
    return { kind: 'left', n: n, quo: quo, r: r, total: n * quo + r, answer: { q: quo, r: r } };
  }
  /** n: 나누는 수를 알 때 */
  function makeRem(n, sym) {
    return { kind: 'rem', n: n, sym: sym, pool: range(0, 11), answer: { set: range(0, n - 1) } };
  }
  function makeMax(n, sym) { return { kind: 'max', n: n, sym: sym, answer: { sign: 0, v: n - 1 } }; }
  /** r: 나머지를 알 때 */
  function makeDiv(r, sym) {
    return { kind: 'div', r: r, sym: sym, pool: range(1, 12), answer: { set: range(r + 1, 12) } };
  }
  function makeMin(r, sym) { return { kind: 'min', r: r, sym: sym, answer: { sign: 2, v: r + 1 } }; }

  // max·min 은 학습지 5·6번 그대로, 나머지는 그 앞 단계로 만든 문제
  var SHEETS = {
    left: [makeLeft(8, 2, 7), makeLeft(6, 2, 5)],
    rem: [makeRem(5, SYMBOLS[0])],
    max: [makeMax(8, SYMBOLS[0])],
    div: [makeDiv(4, SYMBOLS[1])],
    min: [makeMin(5, SYMBOLS[1])]
  };
  function worksheet(kind, i) { return (SHEETS[kind] || [])[i || 0] || null; }

  function generate(kind, rng) {
    rng = rng || Math.random;
    var sym = pick(rng, SYMBOLS), n;
    if (kind === 'left') {
      n = randInt(rng, 3, 9);
      return makeLeft(n, randInt(rng, 1, Math.min(9, Math.floor(40 / n))), rng() < 0.12 ? 0 : randInt(rng, 1, n - 1));
    }
    if (kind === 'rem') return makeRem(randInt(rng, 3, 9), sym);
    if (kind === 'max') return makeMax(rng() < 0.7 ? randInt(rng, 3, 9) : randInt(rng, 10, 30), sym);
    if (kind === 'div') return makeDiv(randInt(rng, 1, 9), sym);
    return makeMin(rng() < 0.7 ? randInt(rng, 1, 9) : randInt(rng, 10, 29), sym);
  }

  // ------------------------------------------------------------------ 문제 글

  function prompt(q) {
    switch (q.kind) {
      case 'left': return '●를 ' + q.n + '개씩 묶으면 몇 묶음이고 몇 개가 남을까요?';
      case 'rem': return '나눗셈식에서 ●가 될 수 있는 수를 모두 고르세요.';
      case 'max': return '나눗셈식에서 ●가 될 수 있는 가장 큰 자연수를 구해 보세요.';
      case 'div': return '나눗셈식에서 ●가 될 수 있는 수를 모두 고르세요.';
      default: return '나눗셈식에서 ●가 될 수 있는 가장 작은 자연수를 구해 보세요.';
    }
  }
  function knowsDivisor(q) { return q.kind === 'rem' || q.kind === 'max'; }

  function questionText(q) {
    if (q.kind === 'left') return q.total + ' ÷ ' + q.n;
    return knowsDivisor(q) ? q.sym[0] + ' ÷ ' + q.n + ' = ' + q.sym[1] + ' … ●'
      : q.sym[0] + ' ÷ ● = ' + q.sym[1] + ' … ' + q.r;
  }

  var SYM_CLS = { '●': 'is-dot', '■': 'is-sq', '★': 'is-star', '▲': 'is-tri', '◆': 'is-dia' };
  function paint(text) {
    return text.replace(/[●■★▲◆]/g, function (c) { return '<span class="rm-sym ' + SYM_CLS[c] + '">' + c + '</span>'; });
  }

  function board(q) {
    if (q.kind === 'left') return '<div class="rm-loose">' + tray(10, q.total, 'is-loose', q.total) + '</div>';
    return '<p class="rm-box">' + paint(questionText(q)) + '</p>';
  }

  /** 답 칸. 토막: 글 | {html} | {input, label} | {input, choices, label} | {input, pool, label} */
  function lines(q) {
    if (q.kind === 'left') {
      return [[q.total + ' ÷ ' + q.n + ' =', { input: 'q', label: '몫' }, '…', { input: 'r', label: '나머지' }]];
    }
    if (q.pool) return [[{ input: 'set', pool: q.pool, label: '●가 될 수 있는 수' }]];
    return [
      [{ html: paint('●') }, { input: 'sign', choices: SIGNS, label: '부등호' }, String(q.kind === 'max' ? q.n : q.r)],
      [{ html: '가장 ' + (q.kind === 'max' ? '큰 ' : '작은 ') + paint('●') + ' =' }, { input: 'v', label: '●' }]
    ];
  }

  function hint(q) {
    switch (q.kind) {
      case 'left': return q.n + '개씩 묶고, 남은 것이 ' + q.n + '개보다 적은지 살펴보세요.';
      case 'rem': case 'max': return q.n + '개씩 묶을 때, 남은 것이 ' + q.n + '개면 어떻게 될까요?';
      default: return josa(q.r, '이', '가') + ' 남았어요. 남은 ' + q.r + '개로 한 묶음을 더 만들 수 있으면 안 돼요. 한 묶음은 몇 개여야 할까요?';
    }
  }

  function answerText(q) {
    if (q.kind === 'left') return questionText(q) + ' = ' + q.quo + ' … ' + q.r;
    return '● = ' + (q.pool ? q.answer.set.join(', ') : q.answer.v);
  }

  // ------------------------------------------------------------------ 입력·채점

  function parseField(raw) {
    var s = String(raw).replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).replace(/\s+/g, '');
    if (!s) return { error: 'empty', msg: '빈칸을 채워 주세요.' };
    if (!/^\d{1,4}$/.test(s)) return { error: 'format', msg: '숫자로 써 주세요.' };
    return { value: Number(s) };
  }

  function mistakeOf(q, v, ok) {
    if (q.kind === 'left') {
      if (v.r >= q.n) return v.q * q.n + v.r === q.total ? 'more' : 'tooBig';
      if (v.q === q.r && v.r === q.quo) return 'swap';
      return ok.q ? 'rest' : 'quo';
    }
    if (q.pool) {
      var bad = v.set.filter(function (x) { return q.answer.set.indexOf(x) < 0; });
      if (bad.indexOf(q.kind === 'rem' ? q.n : q.r) >= 0) return 'same';
      if (bad.length) return 'wrongSide';
      return q.kind === 'rem' && v.set.indexOf(0) < 0 ? 'zero' : 'miss';
    }
    if (!ok.sign) return v.sign === 1 ? 'same' : 'wrongSide';
    if (v.v === (q.kind === 'max' ? q.n : q.r)) return 'same';
    if (q.kind === 'max' ? v.v > q.n : v.v < q.r) return 'wrongSide';
    return 'notEdge';
  }

  function grade(q, v) {
    var ok = {}, correct = true;
    Object.keys(q.answer).forEach(function (k) {
      ok[k] = k === 'set' ? v.set.slice().sort(function (a, b) { return a - b; }).join() === q.answer.set.join() : v[k] === q.answer[k];
      if (!ok[k]) correct = false;
    });
    return { correct: correct, ok: ok, mistake: correct ? null : mistakeOf(q, v, ok) };
  }

  function tip(q, m, v) {
    if (q.kind === 'left') {
      return {
        more: '남은 ' + v.r + '개로 ' + q.n + '개짜리 묶음을 더 만들 수 있어요. 나머지는 ' + q.n + '보다 작아야 해요.',
        tooBig: '나머지는 나누는 수 ' + q.n + '보다 작아야 해요.',
        swap: '몫과 나머지를 바꿔 썼어요. 앞이 묶음 수, … 뒤가 남은 수예요.',
        rest: q.total + '에서 ' + q.n + ' × ' + q.quo + ' = ' + q.n * q.quo + '만큼 빼면 남은 수예요.',
        quo: q.n + '개씩 몇 묶음이 되는지 다시 세어 봐요.'
      }[m];
    }
    if (knowsDivisor(q)) {
      return {
        same: josa(q.n, '이', '가') + ' 남으면 ' + q.n + '개짜리 묶음이 하나 더 돼요. ' + josa(q.n, '은', '는') + ' 나머지가 될 수 없어요.',
        wrongSide: '나머지는 나누는 수 ' + q.n + '보다 클 수 없어요.',
        zero: '남는 것이 없으면 나머지는 0이에요. 0도 골라야 해요.',
        miss: q.n + '보다 작은 수를 빠짐없이 골라요.',
        notEdge: '더 큰 수도 될 수 있어요. ' + q.n + ' 바로 앞의 수를 찾아요.'
      }[m];
    }
    return {
      same: q.r + '개씩 묶으면 남은 ' + q.r + '개도 한 묶음이 돼요. 나누는 수는 ' + q.r + '보다 커야 해요.',
      wrongSide: '나누는 수는 나머지 ' + q.r + '보다 작을 수 없어요.',
      miss: q.r + '보다 큰 수를 빠짐없이 골라요.',
      notEdge: '더 작은 수도 될 수 있어요. ' + q.r + ' 바로 다음 수를 찾아요.'
    }[m];
  }

  // ------------------------------------------------------------------ 그림

  /** size 칸짜리 묶음 상자에 동그라미 filled 개. perRow 는 한 줄 칸 수, 상자 없는 낱개는 is-loose */
  function tray(perRow, filled, cls, size) {
    var W = 19, cols = Math.min(perRow, size), rows = Math.ceil(size / perRow);
    var w = cols * W + 8, h = rows * W + 8, s = '';
    for (var i = 0; i < size; i++) {
      s += '<circle class="' + (i < filled ? 'rm-on' : 'rm-off') + '" cx="' + (4 + W / 2 + (i % perRow) * W) +
        '" cy="' + (4 + W / 2 + Math.floor(i / perRow) * W) + '" r="7"/>';
    }
    return '<svg class="rm-tray ' + (cls || '') + '" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h +
      '" role="img" aria-label="' + (cls === 'is-loose' ? '동그라미 ' + filled + '개' : size + '칸에 ' + filled + '개') + '">' +
      '<rect class="rm-tb" x="1.5" y="1.5" width="' + (w - 3) + '" height="' + (h - 3) + '" rx="8"/>' + s + '</svg>';
  }
  function box(size, filled, cls) { return tray(size > 10 ? 10 : size > 5 ? 5 : size, filled, cls, size); }

  function card(figs, good, text) {
    return '<div class="rm-case ' + (good ? 'is-good' : 'is-bad') + '">' + figs + '<p><b>' + (good ? '○' : '✕') + '</b> ' + text + '</p></div>';
  }

  /** n 씩 quo 묶음과 남은 r 개 */
  function bundles(n, quo, r) {
    var s = '';
    for (var i = 0; i < quo; i++) s += box(n, n, 'is-full');
    return '<div class="rm-bundles" data-n="' + n + '" data-total="' + (n * quo + r) + '">' + s + (r ? box(n, r, 'is-rest') : '') + '</div>';
  }

  /** 수 띠. good(x) 인 수는 초록, best 는 별 */
  function strip(xs, good, best) {
    return '<div class="rm-strip">' + xs.map(function (x) {
      if (x === null) return '<span class="rm-gap">…</span>';
      return '<span class="rm-cell ' + (good(x) ? 'is-ok' : 'is-no') + (x === best ? ' is-best' : '') + '">' + x + '</span>';
    }).join('') + '</div>';
  }

  /** 그림 풀이 장: {keys 이 장이 풀어 주는 칸, title, figs, say} */
  function steps(q) {
    var n = q.n, r = q.r;
    if (q.kind === 'left') {
      return [
        { keys: ['q'], title: n + '개씩 묶어요', figs: bundles(n, q.quo, r), say: n + ' × ' + q.quo + ' = ' + n * q.quo + ' → <b>' + q.quo + '묶음</b>' },
        r ? { keys: ['r'], title: '남은 수를 세어요', figs: box(n, r, 'is-rest'), say: q.total + ' − ' + n * q.quo + ' = <b>' + r + '</b>. ' + n + '칸을 다 못 채우니 더 묶을 수 없어요 (' + r + ' &lt; ' + n + ').' }
          : { keys: ['r'], title: '남은 수를 세어요', figs: '', say: q.total + ' − ' + n * q.quo + ' = <b>0</b>. 남는 것이 없으면 나머지는 0이에요.' }
      ];
    }
    var first, second, check;
    if (knowsDivisor(q)) {
      first = {
        title: n + '개씩 묶고 남은 것을 봐요',
        figs: card(box(n, n - 1, 'is-rest'), true, (n - 1) + '개 남음<br>묶을 수 없어요') + card(box(n, n, 'is-over'), false, n + '개 남음<br>한 묶음 더 돼요'),
        say: '나머지는 나누는 수보다 작아요 → ' + paint('●') + ' &lt; ' + n
      };
      second = q.pool
        ? { title: n + '보다 작은 수를 모두 골라요', figs: strip(q.pool, function (x) { return x < n; }), say: '0부터 ' + (n - 1) + '까지예요. 남는 것이 없으면 나머지는 <b>0</b>이에요.' }
        : { title: n + '보다 작은 수 가운데 가장 큰 수', figs: strip(n <= 9 ? range(1, Math.min(n + 1, 9)) : [1, 2, null].concat(range(n - 3, n + 1)), function (x) { return x < n; }, n - 1), say: n + ' 바로 앞의 수: ' + n + ' − 1 = <b>' + (n - 1) + '</b>' };
      check = [n, n - 1];
    } else {
      first = {
        title: '남은 ' + r + '개로 한 묶음이 되는지 봐요',
        figs: card(box(r, r, 'is-over'), false, r + '개씩 묶으면<br>한 묶음 더 돼요') + card(box(r + 1, r, 'is-rest'), true, (r + 1) + '개씩 묶으면<br>묶을 수 없어요'),
        say: '나누는 수는 나머지보다 커요 → ' + paint('●') + ' &gt; ' + r
      };
      second = q.pool
        ? { title: r + '보다 큰 수를 모두 골라요', figs: strip(q.pool, function (x) { return x > r; }), say: (r + 1) + '부터 모두 될 수 있어요. ' + josa(r, '은', '는') + ' 될 수 없어요.' }
        : { title: r + '보다 큰 수 가운데 가장 작은 수', figs: strip((r > 3 ? [null] : []).concat(range(Math.max(1, r - 2), r + 4), [null]), function (x) { return x > r; }, r + 1), say: r + ' 바로 다음 수: ' + r + ' + 1 = <b>' + (r + 1) + '</b>' };
      check = [r + 1, r];
    }
    first.keys = q.pool ? ['set'] : ['sign'];
    second.keys = q.pool ? [] : ['v'];
    if (q.pool) return [first, second];
    var quo = check[0] > 9 ? 1 : 2, total = check[0] * quo + check[1];
    return [first, second, {
      keys: [], title: '예를 들어 확인해요', figs: bundles(check[0], quo, check[1]),
      say: total + ' ÷ ' + (q.kind === 'min' ? '<b>' + check[0] + '</b>' : check[0]) + ' = ' + quo + ' … ' + (q.kind === 'max' ? '<b>' + check[1] + '</b>' : check[1])
    }];
  }

  /** 풀이 (HTML). 틀렸으면 처음 틀린 칸의 장에 도움말이 붙는다 */
  function explain(q, res, value) {
    var tipped = !value || res.correct;
    return '<ol class="rm-steps">' + steps(q).map(function (s, i) {
      var wrong = !tipped && s.keys.some(function (k) { return !res.ok[k]; });
      if (wrong) tipped = true;
      return '<li class="rm-step ' + ['is-a', 'is-b', 'is-d'][i] + (wrong ? ' is-wrong' : '') + '">' +
        '<div class="rm-step-head"><span class="rm-no">' + (i + 1) + '</span>' + s.title + '</div>' +
        (s.figs ? '<div class="rm-figs">' + s.figs + '</div>' : '') + '<p class="rm-say">' + s.say + '</p>' +
        (wrong ? '<p class="rm-tipin">' + tip(q, res.mistake, value) + '</p>' : '') + '</li>';
    }).join('') + '</ol><p class="rm-final">답: <b>' + paint(answerText(q)) + '</b></p>';
  }

  return {
    KINDS: KINDS, mulberry32: mulberry32, worksheet: worksheet, generate: generate,
    paint: paint, prompt: prompt, questionText: questionText, board: board, lines: lines, hint: hint, answerText: answerText,
    parseField: parseField, grade: grade, explain: explain
  };
});
