/*
 * 나누어지는 수 구하기 — 문제 만들기·채점·그림 풀이. DOM 없음, 브라우저·Node 양쪽에서 로드한다.
 *
 * 모두 한 가지 식에서 나온다: (나누는 수) × (몫) + (나머지) = (나누어지는 수)
 * 가장 흔한 실수는 나머지를 몫에 먼저 더하는 것이다: 5 × (16 + 2) = 90. 나머지는 묶음이 아니라 낱개다.
 *
 * 문제 종류
 *   pic    그림 보고 전체 세기       5개씩 4묶음과 낱개 2개 → 22
 *   loose  묶음과 낱개               5개씩 16봉지와 낱개 2개 → 82
 *   box    □ 구하기                  □ ÷ 5 = 16 … 2 → 82
 *   word   어떤 수 구하기            6으로 나누었더니 몫 15, 나머지 4 → 94
 *   chain  앞 식의 몫을 쓰기         75 ÷ 5 = ●, ★ ÷ 4 = ● … 3 → 63
 *   share  나누어지는 수를 다시 나누기 ■ ÷ 4 = 12 … 3, ■ ÷ 5 = ● … ★ → 1
 *   big    나누어지는 수 중 가장 큰 수 ㉠ ÷ 6 = 24 … ♥ → 149
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.Dividend = api;
  else root.Dividend = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var KINDS = ['pic', 'loose', 'box', 'word', 'chain', 'share', 'big'];
  // [물건, 담는 것]. 물건은 모두 받침이 있어 조사가 '이'
  var THINGS = [['사탕', '봉지'], ['귤', '상자'], ['구슬', '주머니'], ['빵', '상자']];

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
  function last(n) { return String(n).slice(-1); }

  /** 수 뒤 조사: 끝 숫자를 읽은 소리의 받침으로 */
  function josa(n, withB, noB) { return n + ('013678'.indexOf(last(n)) >= 0 ? withB : noB); }
  /** 으로/로: ㄹ 받침(1·7·8)도 '로' */
  function ro(n) { return n + ('036'.indexOf(last(n)) >= 0 ? '으로' : '로'); }

  // ------------------------------------------------------------------ 문제
  // n 나누는 수, q 몫, r 나머지: 구하는 나누어지는 수의 식

  function makeCount(kind, n, q, r, thing) {
    return { kind: kind, n: n, q: q, r: r, thing: thing || null, answer: { m: n * q, v: n * q + r } };
  }
  function makeBox(n, q, r) { return { kind: 'box', n: n, q: q, r: r, answer: { v: n * q + r } }; }
  function makeWord(n, q, r) { return { kind: 'word', n: n, q: q, r: r, answer: { n: n, q: q, r: r, v: n * q + r } }; }
  /** 첫 식 (n1 × q) ÷ n1 = ● 의 몫이 둘째 식의 몫 */
  function makeChain(n1, q, n, r) { return { kind: 'chain', n1: n1, n: n, q: q, r: r, answer: { c: q, v: n * q + r } }; }
  /** ■ 를 구해서 n2 로 다시 나눈다 */
  function makeShare(n, q, r, n2) {
    var s = n * q + r;
    return { kind: 'share', n: n, q: q, r: r, n2: n2, answer: { s: s, c: Math.floor(s / n2), v: s % n2 } };
  }
  function makeBig(n, q) { return { kind: 'big', n: n, q: q, r: n - 1, answer: { h: n - 1, v: n * q + n - 1 } }; }

  // pic·loose 는 앞 단계로 만든 문제, 나머지는 학습지 그대로 (11, 15, 3, 17, 12번)
  var SHEETS = {
    pic: [makeCount('pic', 5, 4, 2)],
    loose: [makeCount('loose', 5, 16, 2, THINGS[0])],
    box: [makeBox(5, 16, 2)],
    word: [makeWord(6, 15, 4)],
    chain: [makeChain(5, 15, 4, 3)],
    share: [makeShare(4, 12, 3, 5)],
    big: [makeBig(6, 24)]
  };
  function worksheet(kind, i) { return (SHEETS[kind] || [])[i || 0] || null; }

  function generate(kind, rng) {
    rng = rng || Math.random;
    var n = randInt(rng, 3, 9), q = randInt(rng, 11, 29), r = randInt(rng, 1, n - 1), n1, n2, s;
    if (kind === 'pic') {
      n = randInt(rng, 3, 6);
      return makeCount('pic', n, randInt(rng, 2, 7), randInt(rng, 1, n - 1));
    }
    if (kind === 'loose') return makeCount('loose', n, q, r, pick(rng, THINGS));
    if (kind === 'box') return makeBox(n, q, r);
    if (kind === 'word') return makeWord(n, q, r);
    if (kind === 'big') return makeBig(n, q);
    if (kind === 'chain') {
      do { n1 = randInt(rng, 2, 8); q = randInt(rng, 11, Math.min(29, Math.floor(99 / n1))); } while (n1 === n);
      return makeChain(n1, q, n, r);
    }
    // share: 둘째 식도 나머지가 있고 몫이 29 이하
    do {
      n = randInt(rng, 3, 9); q = randInt(rng, 11, 24); r = randInt(rng, 1, n - 1); n2 = randInt(rng, 3, 9);
      s = n * q + r;
    } while (n2 === n || s % n2 === 0 || s / n2 >= 30 || s > 150);
    return makeShare(n, q, r, n2);
  }

  // ------------------------------------------------------------------ 문제 글

  function prompt(q) {
    switch (q.kind) {
      case 'pic': return q.n + '개씩 ' + q.q + '묶음과 낱개 ' + q.r + '개예요. ●는 모두 몇 개일까요?';
      case 'loose': return q.thing[0] + '이 한 ' + q.thing[1] + '에 ' + q.n + '개씩 ' + q.q + q.thing[1] + ' 있고, 낱개로 ' + q.r + '개 더 있어요. 모두 몇 개일까요?';
      case 'box': return '□ 안에 알맞은 수를 구해 보세요.';
      case 'word': return '어떤 수를 ' + ro(q.n) + ' 나누었더니 몫이 ' + q.q + '이고 나머지가 ' + josa(q.r, '이었', '였') + '습니다. 어떤 수를 구해 보세요.';
      case 'big': return '나눗셈식에서 ㉠이 될 수 있는 가장 큰 자연수를 구해 보세요.';
      default: return '같은 모양은 같은 수를 나타냅니다. ★에 알맞은 수를 구해 보세요.';
    }
  }

  function exprs(q) {
    switch (q.kind) {
      case 'pic': case 'loose': return [q.n + '개씩 ' + q.q + '묶음과 ' + q.r + '개'];
      case 'chain': return [q.n1 * q.q + ' ÷ ' + q.n1 + ' = ●', '★ ÷ ' + q.n + ' = ● … ' + q.r];
      case 'share': return ['■ ÷ ' + q.n + ' = ' + q.q + ' … ' + q.r, '■ ÷ ' + q.n2 + ' = ● … ★'];
      case 'big': return ['㉠ ÷ ' + q.n + ' = ' + q.q + ' … ♥'];
      default: return ['□ ÷ ' + q.n + ' = ' + q.q + ' … ' + q.r];
    }
  }
  function questionText(q) { return exprs(q).join(', '); }

  var SYM_CLS = { '●': 'is-dot', '■': 'is-sq', '★': 'is-star', '♥': 'is-heart' };
  function paint(text) {
    return text.replace(/[●■★♥]/g, function (c) { return '<span class="dv-sym ' + SYM_CLS[c] + '">' + c + '</span>'; });
  }

  function board(q) {
    if (q.kind === 'pic') return array(q.n, q.q, q.r, true);
    if (q.kind === 'loose' || q.kind === 'word') return '';
    return '<div class="dv-box">' + exprs(q).map(function (e) { return '<p>' + paint(e) + '</p>'; }).join('') + '</div>';
  }

  /** 답 칸. 토막: 글 | {html} | {input, label} */
  function lines(q) {
    function sym(s, key) { return [{ html: paint(s) + ' =' }, { input: key, label: s }]; }
    switch (q.kind) {
      case 'pic': case 'loose':
        return [['묶은 것: ' + q.n + ' × ' + q.q + ' =', { input: 'm', label: '묶은 수' }], ['모두', { input: 'v', label: '모두' }, '개']];
      case 'box': return [sym('□', 'v')];
      case 'word':
        return [['□ ÷', { input: 'n', label: '나누는 수' }, '=', { input: 'q', label: '몫' }, '…', { input: 'r', label: '나머지' }], sym('□', 'v')];
      case 'chain': return [sym('●', 'c'), sym('★', 'v')];
      case 'share': return [sym('■', 's'), sym('●', 'c').concat(sym('★', 'v'))];
      default: return [['가장 큰'].concat(sym('♥', 'h')), ['가장 큰'].concat(sym('㉠', 'v'))];
    }
  }

  function hint(q) {
    switch (q.kind) {
      case 'pic': case 'loose': return '묶은 것을 먼저 곱셈으로 구하고, 낱개 ' + q.r + '개를 더해요.';
      case 'box': return q.n + '개씩 ' + q.q + '묶음을 만들고 ' + q.r + '개가 남았어요. 처음에는 모두 몇 개였을까요?';
      case 'word': return '어떤 수를 □라 하고 나눗셈식으로 써 봐요. □는 ' + q.n + '개씩 ' + q.q + '묶음과 낱개 ' + q.r + '개예요.';
      case 'chain': return '첫째 식에서 ●를 구해서 둘째 식의 ● 자리에 넣어요.';
      case 'share': return '첫째 식에서 ■를 먼저 구해요. ' + q.n + '개씩 ' + q.q + '묶음과 낱개 ' + q.r + '개예요.';
      default: return '몫은 ' + ro(q.q) + ' 정해져 있어요. 남는 수 ♥가 가장 클 때 ㉠도 가장 커요.';
    }
  }

  function answerText(q) {
    if (q.kind === 'pic' || q.kind === 'loose') return q.answer.v + '개';
    return { box: '□', word: '□', chain: '★', share: '★', big: '㉠' }[q.kind] + ' = ' + q.answer.v;
  }

  // ------------------------------------------------------------------ 입력·채점

  function parseField(raw) {
    var s = String(raw).replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).replace(/\s+/g, '');
    if (!s) return { error: 'empty', msg: '빈칸을 채워 주세요.' };
    if (!/^\d{1,4}$/.test(s)) return { error: 'format', msg: '숫자로 써 주세요.' };
    return { value: Number(s) };
  }

  /** n × q + r 을 구하다 난 실수 */
  function buildMistake(q, x) {
    var n = q.n, m = n * q.q, r = q.r;
    if (x === n * (q.q + r)) return 'first';
    if (q.kind === 'big') {
      if (x === m + n) return 'next';
      if (x === r) return 'onlyRem';
      if (x > m + n) return 'over';
      if (x >= m) return 'notEdge';
    }
    if (x === m) return 'noRem';
    if (x === m - r) return 'minus';
    if (x === (n + r) * q.q) return 'addDiv';
    return Math.abs(x - m - r) % 10 === 0 ? 'carry' : 'calc';
  }

  /** 처음 틀린 칸 key 에서 난 실수 */
  function mistakeOf(q, v, key) {
    var a = q.answer;
    switch (key) {
      case 'm': return 'times';
      case 'n': case 'q': case 'r': return 'place';
      case 'h': return v.h === q.n ? 'same' : v.h > q.n ? 'tooBig' : 'remEdge';
      case 's': return buildMistake(q, v.s);
      case 'c': if (q.kind === 'chain') return 'quo1';
    }
    if (q.kind === 'share') {
      if (v.c === a.v && v.v === a.c) return 'swap';
      if (v.v >= q.n2) return 'more';
      return 'again';
    }
    return buildMistake(q, v.v);
  }

  function grade(q, v) {
    var ok = {}, wrong = null;
    Object.keys(q.answer).forEach(function (k) {
      ok[k] = v[k] === q.answer[k];
      if (!ok[k] && !wrong) wrong = k;
    });
    return { correct: !wrong, ok: ok, mistake: wrong ? mistakeOf(q, v, wrong) : null };
  }

  function tip(q, code) {
    var n = q.n, r = q.r, m = n * q.q;
    return {
      first: josa(r, '을', '를') + ' 몫에 먼저 더하면 ' + r + '묶음이 더 생겨요. 나머지 ' + josa(r, '은', '는') + ' 묶음이 아니라 낱개 ' + r + '개예요. 곱한 다음에 더해요.',
      noRem: '묶은 것만 셌어요. 남은 ' + r + '개도 더해야 해요.',
      minus: '남은 ' + r + '개를 뺐어요. 처음에는 남은 것까지 모두 있었으니 더해야 해요.',
      addDiv: '나머지를 나누는 수에 더했어요. ' + n + ' × ' + josa(q.q, '을', '를') + ' 먼저 하고 ' + r + '개를 더해요.',
      carry: '십의 자리가 달라요. 올림한 수를 잊지 않았는지 살펴봐요.',
      calc: n + ' × ' + josa(q.q, '을', '를') + ' 다시 계산하고 ' + r + '개를 더해요.',
      times: '10묶음씩 나누어 곱해 봐요. ' + split(n, q.q),
      place: '÷ 뒤에는 나누는 수 ' + n + ', = 뒤에는 몫 ' + q.q + ', … 뒤에는 나머지 ' + josa(r, '을', '를') + ' 써요.',
      quo1: '첫째 식부터 다시 계산해요. ' + q.n1 + ' × ● = ' + josa(q.n1 * q.q, '이에요', '예요') + '.',
      swap: '몫과 나머지를 바꿔 썼어요. = 바로 뒤가 몫 ●, … 뒤가 나머지 ★이에요.',
      more: '나머지가 나누는 수 ' + q.n2 + '보다 작아야 해요. 한 묶음을 더 만들어요.',
      again: (q.answer.s || '') + ' ÷ ' + josa(q.n2 || n, '을', '를') + ' 다시 해 봐요. ' + q.n2 + '개씩 묶고 남은 수를 세어요.',
      same: josa(n, '이', '가') + ' 남으면 한 묶음이 더 돼요. ♥는 ' + n + '보다 작아야 해요.',
      tooBig: '나머지 ♥는 나누는 수 ' + n + '보다 클 수 없어요.',
      remEdge: '♥는 더 클 수 있어요. ' + n + '보다 작은 수 가운데 가장 큰 수를 찾아요.',
      next: (m + n) + ' ÷ ' + n + ' = ' + josa(q.q + 1, '이라서', '라서') + ' 몫이 ' + q.q + '보다 커져요. 하나 작은 수여야 해요.',
      onlyRem: '그 수는 나머지 ♥예요. ㉠은 나누어지는 수, 곧 묶은 것과 남은 것을 모두 더한 수예요.',
      over: '너무 커요. 몫이 ' + q.q + '보다 커져요.',
      notEdge: '몫이 ' + q.q + '인 수는 맞아요. 하지만 ♥가 ' + r + '일 때 더 큰 수가 돼요.'
    }[code];
  }

  // ------------------------------------------------------------------ 그림

  function tens(q) { return Math.floor(q / 10) * 10; }
  /** 5 × 16 을 10묶음과 낱묶음으로 나눈 글 */
  function split(n, q) {
    var t = tens(q), o = q - t;
    if (!t || !o) return n + ' × ' + q + ' = ' + n * q;
    return n + ' × ' + t + ' = ' + n * t + ', ' + n + ' × ' + o + ' = ' + n * o + ' → ' + n * t + ' + ' + n * o + ' = ' + n * q;
  }

  /** 세로 한 줄이 한 묶음(n개). q 묶음 뒤에 남은 r 개는 덜 찬 점선 줄. extra 는 잘못 더한 묶음 수 */
  function array(n, q, r, plain, extra) {
    extra = extra || 0;
    var all = q + extra, W = all > 14 ? 11 : 17, R = W * 0.35, x = 2, s = '', marks = [];
    function col(filled, cls) {
      s += '<rect class="dv-col ' + cls + '" x="' + (x + 0.8) + '" y="1" width="' + (W - 1.6) + '" height="' + (n * W + 2) + '" rx="' + W * 0.35 + '"/>';
      for (var i = 0; i < n; i++) {
        s += '<circle class="' + (i < filled ? 'dv-on ' : 'dv-off ') + cls + '" cx="' + (x + W / 2) + '" cy="' + (2 + W / 2 + i * W) + '" r="' + R.toFixed(1) + '"/>';
      }
      x += W;
    }
    function mark(from, text, cls) { marks.push([(from + x) / 2, text, cls]); }
    var t = tens(q), at = x, c;
    for (c = 0; c < q; c++) {
      if (c === t && t) { mark(at, n * t, 'is-ten'); x += 6; at = x; } else if (c && c % 10 === 0) x += 3;
      col(n, c < t ? 'is-ten' : 'is-one');
    }
    if (q) mark(at, t === q ? n * t : n * (q - t), t === q ? 'is-ten' : 'is-one');
    if (extra) { x += 12; at = x; for (c = 0; c < extra; c++) col(n, 'is-rest'); mark(at, '+' + n * extra, 'is-rest'); }
    if (r) { x += 14; at = x; col(r, 'is-rest'); mark(at, '+' + r, 'is-rest'); x += 4; }
    var w = Math.ceil(x + 2), h = n * W + 4 + (plain ? 0 : 18);
    if (!plain) {
      marks.forEach(function (m) { s += '<text class="' + m[2] + '" x="' + m[0].toFixed(1) + '" y="' + (h - 3) + '">' + m[1] + '</text>'; });
    }
    return '<svg class="dv-array" data-total="' + (n * all + r) + '" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h +
      '" role="img" aria-label="' + n + '개씩 ' + all + '묶음' + (r ? '과 낱개 ' + r + '개' : '') + '">' + s + '</svg>';
  }

  function card(figs, good, text) {
    return '<div class="dv-case ' + (good ? 'is-good' : 'is-bad') + '">' + figs + '<p><b>' + (good ? '○' : '✕') + '</b> ' + text + '</p></div>';
  }
  function b(x) { return '<b>' + x + '</b>'; }

  /** 그림 풀이 장: {keys 이 장이 풀어 주는 칸, title, figs, say} */
  function steps(q) {
    var n = q.n, k = q.q, r = q.r, m = n * k, v = m + r, a = q.answer;
    var group = { keys: a.m ? ['m'] : [], title: n + '개씩 ' + k + '묶음', figs: array(n, k, 0), say: split(n, k).replace(/(\d+)$/, '<b>$1</b>') };
    function add(title, keys) { return { keys: keys, title: title, figs: array(n, k, r), say: n + ' × ' + k + ' + ' + r + ' = ' + m + ' + ' + r + ' = ' + b(v) }; }
    var check = { keys: [], title: '나눗셈으로 확인해요', figs: '', say: b(v) + ' ÷ ' + n + ' = ' + k + ' … ' + r + ' ✓' };
    switch (q.kind) {
      case 'pic': case 'loose': return [group, add('낱개 ' + r + '개를 더해요', ['v'])];
      case 'box': return [group, add('남은 ' + r + '개를 더해요', ['v']), check];
      case 'word': return [{
        keys: ['n', 'q', 'r'], title: '어떤 수를 □라 하고 식을 써요',
        figs: '<div class="dv-parts"><span>□<i>어떤 수</i></span>÷<span>' + n + '<i>나누는 수</i></span>=<span>' + k + '<i>몫</i></span>…<span class="is-rest">' + r + '<i>나머지</i></span></div>',
        say: '□는 ' + n + '개씩 ' + k + '묶음과 낱개 ' + r + '개예요.'
      }, { keys: ['v'], title: '묶은 것을 구하고 남은 것을 더해요', figs: array(n, k, r), say: split(n, k) + '<br>' + m + ' + ' + r + ' = ' + b(v) }, check];
      case 'chain': return [
        { keys: ['c'], title: '첫째 식에서 ' + paint('●') + '를 구해요', figs: array(q.n1, k, 0), say: q.n1 * k + ' ÷ ' + q.n1 + ' = ' + b(k) + ' → ' + paint('●') + ' = ' + k },
        { keys: ['v'], title: paint('★') + ' ÷ ' + n + ' = ' + k + ' … ' + r, figs: array(n, k, r), say: n + '개씩 ' + k + '묶음과 낱개 ' + r + '개<br>' + n + ' × ' + k + ' + ' + r + ' = ' + m + ' + ' + r + ' = ' + b(v) }, check];
      case 'share': return [
        { keys: ['s'], title: '첫째 식에서 ' + paint('■') + '를 구해요', figs: array(n, k, r), say: n + ' × ' + k + ' + ' + r + ' = ' + m + ' + ' + r + ' = ' + b(v) },
        { keys: ['c', 'v'], title: '같은 ' + v + '개를 ' + q.n2 + '개씩 다시 묶어요', figs: array(q.n2, a.c, a.v), say: v + ' ÷ ' + q.n2 + ' = ' + a.c + ' … ' + b(a.v) + ' → ' + paint('●') + ' = ' + a.c + ', ' + paint('★') + ' = ' + a.v }];
      default: return [
        {
          keys: ['h'], title: '가장 큰 나머지 ' + paint('♥') + '를 찾아요',
          figs: card(array(n, 0, r, true), true, r + '개 남음<br>묶을 수 없어요') + card(array(n, 1, 0, true), false, n + '개 남음<br>한 묶음 더 돼요'),
          say: paint('♥') + ' &lt; ' + n + ' → 가장 큰 ' + paint('♥') + ' = ' + b(r)
        },
        add(n + '개씩 ' + k + '묶음과 낱개 ' + r + '개', ['v']),
        { keys: [], title: '하나 더 크면 안 되는지 확인해요', figs: '', say: b(v) + ' ÷ ' + n + ' = ' + k + ' … ' + r + ' ✓<br>' + (v + 1) + ' ÷ ' + n + ' = ' + (k + 1) + ' … 0 → 몫이 ' + josa(k, '이', '가') + ' 아니에요 ✕' }];
    }
  }

  /** 나머지를 몫에 먼저 더한 실수: 낱개 r 개와 r 묶음을 나란히 보여 준다 */
  function contrast(q) {
    return '<div class="dv-figs">' + card(array(q.n, 0, q.r, true), true, '나머지 ' + q.r + ' = 낱개 ' + q.r + '개') +
      card(array(q.n, 0, 0, true, q.r), false, q.r + '묶음 = ' + q.n * q.r + '개') + '</div>';
  }

  /** 풀이 (HTML). 틀렸으면 처음 틀린 칸의 장에 도움말이 붙는다 */
  function explain(q, res, value) {
    var tipped = !value || res.correct;
    return '<ol class="dv-steps">' + steps(q).map(function (s, i) {
      var wrong = !tipped && s.keys.some(function (k) { return !res.ok[k]; });
      if (wrong) tipped = true;
      return '<li class="dv-step ' + ['is-a', 'is-b', 'is-d'][i] + (wrong ? ' is-wrong' : '') + '">' +
        '<div class="dv-step-head"><span class="dv-no">' + (i + 1) + '</span><span>' + s.title + '</span></div>' +
        (s.figs ? '<div class="dv-figs">' + s.figs + '</div>' : '') + '<p class="dv-say">' + s.say + '</p>' +
        (wrong ? '<div class="dv-tipin">' + tip(q, res.mistake) + '</div>' + (res.mistake === 'first' ? contrast(q) : '') : '') + '</li>';
    }).join('') + '</ol><p class="dv-final">답: <b>' + paint(answerText(q)) + '</b></p>';
  }

  return {
    KINDS: KINDS, mulberry32: mulberry32, worksheet: worksheet, generate: generate,
    paint: paint, prompt: prompt, questionText: questionText, board: board, lines: lines, hint: hint, answerText: answerText,
    parseField: parseField, grade: grade, explain: explain
  };
});
