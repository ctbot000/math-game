/**
 * conditions.js
 *
 * 조건에 맞는 두 자리 수의 계산 부분 — 문제 만들기, 채점, 풀이 글. DOM 은 건드리지 않는다.
 *
 * 학습지 (3. 나눗셈):
 *   5-3  • 4와 7로 모두 나누어집니다. • 60보다 작습니다. • 십의 자리 수가 일의 자리 수보다 1만큼 더 작습니다. → 56
 *        (사진 속 아이는 28, 56을 먼저 쓰고 56을 골랐다 — 앞의 두 조건만 맞는 28 은 오답 진단 candidate)
 *   5-4  • 3, 6, 9로 모두 나누어집니다. • 55보다 작습니다. • 십의 자리 수를 2배 하면 일의 자리 수가 됩니다. → 36
 *        (아이는 3·6·9단을 줄줄이 써서 18, 36, 54를 찾았다)
 *   MATH MASTER 4  • 3, 4, 6으로 모두 나누어집니다. • 60보다 작습니다.
 *        • 일의 자리 수에서 십의 자리 수를 빼면 4가 됩니다. → 48
 *
 * 풀이의 줄기: 가장 큰 나누는 수의 단에서 범위 안의 두 자리 수를 늘어놓고, 나머지 수로도 나누어지는 것만 남긴 뒤
 *   자리 수 조건으로 하나를 고른다.
 * 브라우저에서는 window.Cond, Node 에서는 module.exports 로 노출된다.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Cond = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // list: 앞의 두 조건에 맞는 수를 모두 쓰고 답 (차례로), two: 두 수로 (5-3), three: 세 수로 (5-4),
  // sub: 세 수로, 자리 수를 빼서 (MATH MASTER 4)
  var KINDS = ['list', 'two', 'three', 'sub'];

  var SETS = {
    two: [[4, 7], [3, 5], [4, 5], [3, 7], [2, 9], [4, 6], [6, 9], [6, 8], [3, 8], [2, 7], [5, 6], [4, 9], [2, 5], [3, 4]],
    three: [[3, 6, 9], [2, 3, 4], [2, 4, 5], [4, 6, 8], [2, 6, 9], [3, 4, 6], [2, 3, 5], [2, 5, 6], [2, 3, 9], [3, 5, 6]]
  };

  var RELS = ['less', 'more', 'times', 'sum'];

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

  function pick(rng, list) { return list[Math.floor(rng() * list.length)]; }

  // ------------------------------------------------------------------ 말

  function last(n) { return String(n).slice(-1); }

  /** 4와, 7과 */
  function wa(n) { return n + ('013678'.indexOf(last(n)) >= 0 ? '과' : '와'); }

  /** 4가, 3이 */
  function ga(n) { return n + ('013678'.indexOf(last(n)) >= 0 ? '이' : '가'); }

  /** 9로, 6으로, 7로 (ㄹ 받침은 로) */
  function ro(n) { return n + ('036'.indexOf(last(n)) >= 0 ? '으로' : '로'); }

  // ------------------------------------------------------------------ 수

  function tens(n) { return Math.floor(n / 10); }
  function ones(n) { return n % 10; }

  function divAll(n, divs) { return divs.every(function (d) { return n % d === 0; }); }

  function inBound(q, n) { return q.cmp === 'lt' ? n < q.N : n > q.N; }

  function relOk(q, n) {
    var t = tens(n), o = ones(n);
    switch (q.rel) {
      case 'less': return o - t === q.k;
      case 'more': return t - o === q.k;
      case 'times': return t * q.k === o;
      case 'minus': return o - t === q.k;
      case 'tminus': return t - o === q.k;
      default: return t + o === q.k;
    }
  }

  /** 앞의 두 조건(나누어짐, 범위)에 맞는 두 자리 수 */
  function candidatesOf(q) {
    var out = [];
    for (var n = 10; n <= 99; n++) if (divAll(n, q.divs) && inBound(q, n)) out.push(n);
    return out;
  }

  function make(kind, divs, cmp, N, rel, k) {
    var q = { kind: kind, divs: divs.slice(), cmp: cmp, N: N, rel: rel, k: k };
    q.cands = candidatesOf(q);
    q.sols = q.cands.filter(function (n) { return relOk(q, n); });
    q.ans = q.sols[0];
    q.answer = { ans: q.ans };
    if (kind === 'list') q.cands.forEach(function (n, i) { q.answer['c' + i] = n; });
    return q;
  }

  /** ans 에 맞는 자리 수 조건 [rel, k] 들 */
  function relsFor(n) {
    var t = tens(n), o = ones(n), out = [];
    if (o > t) out.push(['less', o - t]);
    if (t > o) out.push(['more', t - o]);
    if (t > 0 && o % t === 0 && o / t >= 2 && o / t <= 4) out.push(['times', o / t]);
    out.push(['sum', t + o]);
    return out;
  }

  function generate(kind, rng) {
    rng = rng || Math.random;
    for (var tries = 0; tries < 5000; tries++) {
      var size = kind === 'three' || kind === 'sub' ? 'three' : kind === 'two' ? 'two' : rng() < 0.5 ? 'two' : 'three';
      var divs = pick(rng, SETS[size]);
      var cmp = rng() < 0.7 ? 'lt' : 'gt';
      var N = randInt(rng, 2, 9) * 10 + (rng() < 0.5 ? 0 : 5);
      var base = make(kind, divs, cmp, N, 'sum', 0);
      if (base.cands.length < 2 || base.cands.length > 5) continue;
      var ans = pick(rng, base.cands);
      var opts = kind === 'sub'
        ? (ones(ans) > tens(ans) ? [['minus', ones(ans) - tens(ans)]] : tens(ans) > ones(ans) ? [['tminus', tens(ans) - ones(ans)]] : [])
        : relsFor(ans);
      if (!opts.length) continue;
      var r = pick(rng, opts);
      var q = make(kind, divs, cmp, N, r[0], r[1]);
      if (q.sols.length === 1) return q;
    }
    throw new Error('generate: ' + kind);
  }

  var SHEETS = {
    two: function () { return make('two', [4, 7], 'lt', 60, 'less', 1); },
    three: function () { return make('three', [3, 6, 9], 'lt', 55, 'times', 2); },
    list: function () { return make('list', [3, 6, 9], 'lt', 55, 'times', 2); },
    sub: function () { return make('sub', [3, 4, 6], 'lt', 60, 'minus', 4); }
  };

  function worksheet(kind) { return SHEETS[kind](); }

  // ------------------------------------------------------------------ 글

  function divText(divs) {
    if (divs.length === 2) return wa(divs[0]) + ' ' + ro(divs[1]);
    return divs.slice(0, -1).join(', ') + ', ' + ro(divs[divs.length - 1]);
  }

  function relText(q) {
    switch (q.rel) {
      case 'less': return '십의 자리 수가 일의 자리 수보다 ' + q.k + '만큼 더 작습니다.';
      case 'more': return '십의 자리 수가 일의 자리 수보다 ' + q.k + '만큼 더 큽니다.';
      case 'times': return '십의 자리 수를 ' + q.k + '배 하면 일의 자리 수가 됩니다.';
      case 'minus': return '일의 자리 수에서 십의 자리 수를 빼면 ' + ga(q.k) + ' 됩니다.';
      case 'tminus': return '십의 자리 수에서 일의 자리 수를 빼면 ' + ga(q.k) + ' 됩니다.';
      default: return '십의 자리 수와 일의 자리 수의 합은 ' + q.k + '입니다.';
    }
  }

  /** 풀이에 쓰는 짧은 말: 「…인 수」 */
  function relShort(q) {
    switch (q.rel) {
      case 'less': return '십의 자리 수가 일의 자리 수보다 ' + q.k + '만큼 더 작은 수';
      case 'more': return '십의 자리 수가 일의 자리 수보다 ' + q.k + '만큼 더 큰 수';
      case 'times': return '십의 자리 수를 ' + q.k + '배 하면 일의 자리 수가 되는 수';
      case 'minus': return '일의 자리 수에서 십의 자리 수를 빼면 ' + ga(q.k) + ' 되는 수';
      case 'tminus': return '십의 자리 수에서 일의 자리 수를 빼면 ' + ga(q.k) + ' 되는 수';
      default: return '십의 자리 수와 일의 자리 수의 합이 ' + q.k + '인 수';
    }
  }

  function boundText(q) { return q.N + '보다 ' + (q.cmp === 'lt' ? '작습니다.' : '큽니다.'); }

  function questionText() { return '조건을 모두 만족시키는 두 자리 수를 구해 보세요.'; }

  /** 조건 세 줄 */
  function conditions(q) {
    return [divText(q.divs) + ' 모두 나누어집니다.', boundText(q), relText(q)];
  }

  /** 빈칸 줄. 글자는 문자열, 빈칸은 {input} */
  function lines(q) {
    var out = [];
    if (q.kind === 'list') {
      out.push(['첫째·둘째 조건에 맞는 수를 모두 써요']);
      var row = [];
      q.cands.forEach(function (_, i) {
        if (i) row.push(', ');
        row.push({ input: 'c' + i });
      });
      out.push(row);
    }
    out.push(['답: ', { input: 'ans' }]);
    return out;
  }

  function inputKeys(q) {
    return [].concat.apply([], lines(q)).filter(function (t) { return typeof t !== 'string'; }).map(function (t) { return t.input; });
  }

  /** 범위 안, 가장 큰 나누는 수의 단에 있는 두 자리 수 */
  function tableOf(q, d) {
    var out = [];
    for (var n = 10; n <= 99; n++) if (n % d === 0 && inBound(q, n)) out.push(n);
    return out;
  }

  /** 풀이 줄. 마지막 줄 끝은 답 */
  function solutionLines(q) {
    var divs = q.divs.slice().sort(function (x, y) { return y - x; });
    var range = q.N + '보다 ' + (q.cmp === 'lt' ? '작은' : '큰');
    var list = tableOf(q, divs[0]);
    var out = [ro(divs[0]) + ' 나누어지는 두 자리 수 중 ' + range + ' 수: ' + list.join(', ')];
    divs.slice(1).forEach(function (d) {
      list = list.filter(function (n) { return n % d === 0; });
      out.push(ro(d) + '도 나누어지는 수: ' + list.join(', '));
    });
    out.push('그중 ' + relShort(q) + ': ' + q.ans);
    return out;
  }

  // ------------------------------------------------------------------ 채점

  function parseNum(text) {
    var s = String(text == null ? '' : text)
      .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[\s,]+/g, '');
    if (!s) return { error: 'empty' };
    if (!/^\d{1,4}$/.test(s)) return { error: 'format' };
    return { value: Number(s) };
  }

  /** 한 수가 틀린 까닭 (답 칸) */
  function numMistake(q, v) {
    var two = v >= 10 && v <= 99;
    if (v === Number(String(q.ans).split('').reverse().join('')) && v !== q.ans) return 'swap';
    if (!two) return 'notTwoDigit';
    var dv = divAll(v, q.divs), bd = inBound(q, v), rl = relOk(q, v);
    if (dv && bd && !rl) return 'candidate';
    if (dv && !bd) return 'bound';
    if (!dv && q.divs.some(function (d) { return v % d === 0; })) return 'missedDiv';
    return null;
  }

  /**
   * 채점. value 는 빈칸 키 → 수.
   * 돌려주는 값: {correct, ok, mistake, step}
   *   candidate (앞의 두 조건만 맞음 — 사진 속 「28」), bound (범위 밖), missedDiv (나누어지지 않는 수가 있음),
   *   swap (십·일의 자리를 바꿈), notTwoDigit, repeat (같은 수를 두 번), missing (빠뜨린 수 — 목록 칸), null
   */
  function grade(q, value) {
    var ok = {};
    var res = { correct: false, ok: ok, mistake: null, step: null };
    var first = null;
    if (q.kind === 'list') {
      var used = {};
      q.cands.forEach(function (_, i) {
        var v = value['c' + i];
        var hit = q.cands.indexOf(v) >= 0 && !used[v];
        if (hit) used[v] = true;
        ok['c' + i] = hit;
        if (!hit && first === null) {
          first = 'c' + i;
          if (used[v]) res.mistake = 'repeat';
          else {
            var m = numMistake(q, v);
            res.mistake = m === 'candidate' || m === 'swap' ? null : m;
          }
        }
      });
    }
    ok.ans = value.ans === q.ans;
    if (!ok.ans && first === null) {
      first = 'ans';
      res.mistake = numMistake(q, value.ans);
    }
    res.correct = first === null;
    res.step = first;
    if (res.correct) res.mistake = null;
    return res;
  }

  return {
    KINDS: KINDS,
    mulberry32: mulberry32,
    tens: tens,
    ones: ones,
    relOk: relOk,
    inBound: inBound,
    divAll: divAll,
    generate: generate,
    worksheet: worksheet,
    questionText: questionText,
    conditions: conditions,
    divText: divText,
    relShort: relShort,
    lines: lines,
    inputKeys: inputKeys,
    solutionLines: solutionLines,
    parseNum: parseNum,
    grade: grade,
    wa: wa,
    ro: ro
  };
});
