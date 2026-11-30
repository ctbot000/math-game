/**
 * quotient.js
 *
 * 몫이 같은 나눗셈의 계산 부분 — 문제 만들기, 채점, 풀이 글. DOM 은 건드리지 않는다.
 *
 * 학습지 (3. 나눗셈, 「나누어지는 수는 나누는 수의 곱이다」):
 *   대표문제 4  8 ÷ ㉠ = ㉡ ÷ 3, ㉠ + ㉡ = 10, ㉠ < ㉡ → ㉠ = 4, ㉡ = 6
 *   4-1        10 ÷ □ = 8 ÷ 4 → 5  (사진 속 아이는 상자 밑에 먼저 몫 「2」를 썼다 — 오답 진단 gaveQuot)
 *   4-2        9 ÷ ㉠ = ㉡ ÷ 2, 몫은 한 자리 수 → (1, 18), (3, 6), (9, 2)
 *   4-3        10 ÷ ㉠ = ㉡ ÷ 3, ㉡ = ㉠ + 1 → ㉠ = 5, ㉡ = 6
 *   4-4        12 ÷ ㉠ = ㉡ ÷ 3, 서로 다른 한 자리 수, ㉠ < ㉡ → ㉠ = 4, ㉡ = 9
 *   MATH MASTER 5  6 ÷ ㉠ = ㉡ ÷ 5, ㉠ 은 한 자리 수, ㉡ 은 두 자리 수, ㉠ + ㉡ = 13 → ㉠ = 3, ㉡ = 10
 *
 * 풀이의 줄기: a ÷ ㉠ 이 나누어떨어지려면 ㉠ 은 a 를 나눌 수 있는 수(곱해서 a 가 되는 수).
 *   ㉠ 마다 몫 a ÷ ㉠ 을 구하고, ㉡ = 몫 × c. 그중 조건에 맞는 것을 고른다.
 * 브라우저에서는 window.Quot, Node 에서는 module.exports 로 노출된다.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Quot = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // box: □ 하나, sum: ㉠ + ㉡ (차례로), pairs: 모든 경우, diff: ㉡ − ㉠, digit: 서로 다른 한 자리 수,
  // place: ㉠ 한 자리·㉡ 두 자리 수와 합 (MATH MASTER 5)
  var KINDS = ['box', 'sum', 'pairs', 'diff', 'digit', 'place'];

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

  /** 수 뒤 조사: 10을, 9를, 10이, 9가 (한자어로 읽는 끝자리) */
  function josa(n, pair) {
    return n + ('013678'.indexOf(String(n).slice(-1)) >= 0 ? pair.charAt(0) : pair.charAt(1));
  }

  // ------------------------------------------------------------------ 수

  /** a 를 나눌 수 있는 수 (작은 것부터) */
  function divisors(a) {
    var out = [];
    for (var d = 1; d <= a; d++) if (a % d === 0) out.push(d);
    return out;
  }

  /** ㉠ 후보마다 {g, q, n}: a ÷ g = q, ㉡ = q × c */
  function candidates(a, c) {
    return divisors(a).map(function (g) { return { g: g, q: a / g, n: a / g * c }; });
  }

  /** ㉠ 은 한 자리 수, ㉡ 은 두 자리 수 */
  function placeOk(r) { return r.g <= 9 && r.n >= 10 && r.n <= 99; }

  /** 문제 조건에 맞는 후보인가 */
  function fits(q, r) {
    switch (q.kind) {
      case 'sum': return r.g < r.n && r.g + r.n === q.S;
      case 'pairs': return r.q <= 9;
      case 'diff': return r.n - r.g === q.d;
      case 'digit': return r.g <= 9 && r.n <= 9 && r.g !== r.n && r.g < r.n;
      case 'place': return placeOk(r) && r.g + r.n === q.S;
      default: return false;
    }
  }

  function make(kind, a, c, extra) {
    var q = { kind: kind, a: a, c: c };
    Object.keys(extra || {}).forEach(function (k) { q[k] = extra[k]; });
    if (kind === 'box') {
      q.quot = q.b / c;
      q.x = a / q.quot;
      q.answer = { x: q.x };
      return q;
    }
    q.rows = candidates(a, c);
    q.sols = q.rows.filter(function (r) { return fits(q, r); });
    if (kind === 'pairs') {
      q.answer = {};
      q.sols.forEach(function (r, i) { q.answer['g' + i] = r.g; q.answer['n' + i] = r.n; });
    } else {
      var sol = q.sols[0] || {};
      q.answer = { g: sol.g, n: sol.n };
      if (kind === 'sum') q.rows.forEach(function (r, i) { q.answer['r' + i] = r.n; });
    }
    return q;
  }

  function composite(rng, lo, hi) {
    var a;
    do { a = randInt(rng, lo, hi); } while (divisors(a).length < 3);
    return a;
  }

  function generate(kind, rng) {
    rng = rng || Math.random;
    var a, c, list, r, tries = 0;
    for (;;) {
      tries++;
      switch (kind) {
        case 'sum': {
          a = composite(rng, 4, 12); c = randInt(rng, 2, 5);
          list = candidates(a, c).filter(function (x) { return x.g < x.n; });
          r = pick(rng, list);
          var same = list.filter(function (x) { return x.g + x.n === r.g + r.n; });
          if (same.length === 1) return make('sum', a, c, { S: r.g + r.n });
          break;
        }
        case 'pairs': {
          a = composite(rng, 6, 20); c = randInt(rng, 2, 5);
          var sols = candidates(a, c).filter(function (x) { return x.q <= 9; });
          if (sols.length >= 2 && sols.length <= 5) return make('pairs', a, c);
          break;
        }
        case 'diff': {
          a = composite(rng, 4, 20); c = randInt(rng, 2, 5);
          list = candidates(a, c);
          var ok = list.filter(function (x) { return x.n > x.g && x.n - x.g <= 9; });
          if (!ok.length) break;
          r = pick(rng, ok);
          if (list.filter(function (x) { return x.n - x.g === r.n - r.g; }).length === 1) {
            return make('diff', a, c, { d: r.n - r.g });
          }
          break;
        }
        case 'place': {
          a = composite(rng, 4, 12); c = randInt(rng, 2, 9);
          list = candidates(a, c).filter(placeOk);
          if (!list.length) break;
          r = pick(rng, list);
          var qp = make('place', a, c, { S: r.g + r.n });
          // 답이 하나뿐이고, 자리 수가 안 맞는 후보(함정)가 하나는 있게
          if (qp.sols.length === 1 && qp.rows.length <= 6 && qp.rows.some(function (x) { return !placeOk(x); })) return qp;
          break;
        }
        case 'digit': {
          a = composite(rng, 6, 36); c = randInt(rng, 2, 5);
          var q0 = make('digit', a, c, {});
          // 답이 하나뿐이고, 함정(두 자리 수나 같은 수)이 하나는 있게
          if (q0.sols.length === 1 && q0.rows.length >= 4 && q0.rows.length <= 6) return q0;
          break;
        }
        default: {
          var quot = randInt(rng, 2, 9);
          c = randInt(rng, 2, 9);
          var x = randInt(rng, 2, 9);
          if (x !== c && quot * x !== quot * c) return make('box', quot * x, c, { b: quot * c });
          break;
        }
      }
      if (tries > 5000) throw new Error('generate: ' + kind);
    }
  }

  var SHEETS = {
    sum: function () { return make('sum', 8, 3, { S: 10 }); },
    box: function () { return make('box', 10, 4, { b: 8 }); },
    pairs: function () { return make('pairs', 9, 2); },
    diff: function () { return make('diff', 10, 3, { d: 1 }); },
    digit: function () { return make('digit', 12, 3); },
    place: function () { return make('place', 6, 5, { S: 13 }); }
  };

  function worksheet(kind) { return SHEETS[kind](); }

  // ------------------------------------------------------------------ 글

  function equation(q) {
    if (q.kind === 'box') return q.a + ' ÷ □ = ' + q.b + ' ÷ ' + q.c;
    return q.a + ' ÷ ㉠ = ㉡ ÷ ' + q.c;
  }

  function questionText(q) {
    switch (q.kind) {
      case 'box': return '□ 안에 알맞은 수를 구해 보세요.';
      case 'sum': return '㉠과 ㉡의 합이 ' + q.S + '일 때, ㉠과 ㉡에 알맞은 수를 구해 보세요. (단, ㉠ < ㉡)';
      case 'pairs': return '㉠과 ㉡에 알맞은 수를 (㉠, ㉡)이라고 쓸 때, (㉠, ㉡)이 될 수 있는 경우를 모두 구해 보세요. (단, 몫은 한 자리 수입니다.)';
      case 'diff': return '㉡이 ㉠보다 ' + q.d + '만큼 더 큰 수일 때, ㉠과 ㉡에 알맞은 수를 각각 구해 보세요.';
      case 'place': return '㉠은 한 자리 수, ㉡은 두 자리 수이고 ㉠과 ㉡의 합이 ' + q.S + '입니다. ㉠과 ㉡에 알맞은 수를 각각 구해 보세요.';
      default: return '㉠과 ㉡은 서로 다른 한 자리 수입니다. ㉠과 ㉡에 알맞은 수를 각각 구해 보세요. (단, ㉠ < ㉡)';
    }
  }

  /** 빈칸 줄. 글자는 문자열, 빈칸은 {input} */
  function lines(q) {
    if (q.kind === 'box') {
      return [[q.a + ' ÷ ', { input: 'x' }, ' = ' + q.b + ' ÷ ' + q.c]];
    }
    if (q.kind === 'pairs') {
      return q.sols.map(function (r, i) {
        return ['(', { input: 'g' + i }, ', ', { input: 'n' + i }, ')'];
      });
    }
    var out = [];
    if (q.kind === 'sum') {
      out.push([josa(q.a, '을를') + ' 나눌 수 있는 수: ' + divisors(q.a).join(', ')]);
      q.rows.forEach(function (r, i) {
        out.push(['㉠ = ' + r.g + ': ' + q.a + ' ÷ ' + r.g + ' = ' + r.q + ' → ㉡ = ' + r.q + ' × ' + q.c + ' = ', { input: 'r' + i }]);
      });
    }
    out.push(['㉠ = ', { input: 'g' }, '   ㉡ = ', { input: 'n' }]);
    return out;
  }

  function inputKeys(q) {
    return [].concat.apply([], lines(q)).filter(function (t) { return typeof t !== 'string'; }).map(function (t) { return t.input; });
  }

  function answerText(q) {
    if (q.kind === 'box') return '□ = ' + q.x;
    if (q.kind === 'pairs') return q.sols.map(function (r) { return '(' + r.g + ', ' + r.n + ')'; }).join(', ');
    return '㉠ = ' + q.answer.g + ', ㉡ = ' + q.answer.n;
  }

  /** 풀이 표의 줄마다 붙는 말: 조건에 맞으면 ok */
  function rowNote(q, r) {
    var ok = fits(q, r);
    var why;
    switch (q.kind) {
      case 'sum':
        why = r.g >= r.n ? '㉠ < ㉡ 아님' : '합 ' + (r.g + r.n);
        break;
      case 'pairs':
        why = ok ? '몫 ' + r.q : '몫 ' + josa(r.q, '은는') + ' 두 자리 수';
        break;
      case 'diff':
        why = '㉡ − ㉠ = ' + (r.n > r.g ? r.n - r.g : '?');
        if (r.n <= r.g) why = '㉡이 더 작아요';
        break;
      case 'place':
        why = r.g > 9 ? '㉠이 두 자리 수' : r.n < 10 ? '㉡이 한 자리 수' : r.n > 99 ? '㉡이 세 자리 수' : '합 ' + (r.g + r.n);
        break;
      default:
        why = r.g > 9 || r.n > 9 ? '두 자리 수' : r.g === r.n ? '같은 수' : r.g > r.n ? '㉠ < ㉡ 아님' : '';
    }
    return { ok: ok, text: why };
  }

  function conditionText(q) {
    switch (q.kind) {
      case 'sum': return '㉠ + ㉡ = ' + q.S + ('013678'.indexOf(String(q.S).slice(-1)) >= 0 ? '이고' : '고') + ' ㉠ < ㉡';
      case 'pairs': return '몫이 한 자리 수';
      case 'diff': return '㉡ − ㉠ = ' + q.d;
      case 'place': return '㉠ 한 자리, ㉡ 두 자리, ㉠ + ㉡ = ' + q.S;
      default: return '서로 다른 한 자리 수이고 ㉠ < ㉡';
    }
  }

  /** 풀이 줄. 마지막 줄 끝은 답 */
  function solutionLines(q) {
    if (q.kind === 'box') {
      return [
        q.b + ' ÷ ' + q.c + ' = ' + q.quot + ' → ' + q.a + ' ÷ □ = ' + q.quot,
        '□ × ' + q.quot + ' = ' + q.a + ' → □ = ' + q.x
      ];
    }
    var out = [josa(q.a, '을를') + ' 나눌 수 있는 수(곱해서 ' + josa(q.a, '이가') + ' 되는 수): ' + divisors(q.a).join(', ')];
    q.rows.forEach(function (r) {
      out.push('㉠ = ' + r.g + ' → ' + q.a + ' ÷ ' + r.g + ' = ' + r.q + ' → ㉡ = ' + r.q + ' × ' + q.c + ' = ' + r.n);
    });
    out.push(conditionText(q) + '인 경우: ' + answerText(q));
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

  function findRow(q, g) {
    for (var i = 0; i < q.rows.length; i++) if (q.rows[i].g === g) return q.rows[i];
    return null;
  }

  /** ㉠·㉡ 한 쌍이 틀린 까닭 */
  function pairMistake(q, g, n) {
    var r = findRow(q, g);
    var back = findRow(q, n);
    if (back && back.n === g && fits(q, back)) return 'swap';
    if (!r) return offList(q, g, n);
    if (n === r.q) return 'noTimes';
    if (n !== r.n) return Math.abs(n - r.n) <= 2 || Math.abs(n - r.n) === 10 ? 'calc' : null;
    // 식은 맞는데 조건이 틀림
    switch (q.kind) {
      case 'sum': return r.g >= r.n ? 'order' : 'otherPair';
      case 'pairs': return 'bigQuot';
      case 'diff': return 'otherPair';
      case 'place': return placeOk(r) ? 'otherPair' : 'place';
      default: return r.g === r.n ? 'same' : r.g > 9 || r.n > 9 ? 'twoDigit' : 'order';
    }
  }

  /** ㉠ 이 a 를 나눌 수 없는 수 */
  function offList(q, g, n) {
    if (q.kind === 'diff' && n - g === q.d) return 'onlyDiff';
    if ((q.kind === 'sum' || q.kind === 'place') && n + g === q.S) return 'onlySum';
    return 'notDivisor';
  }

  /**
   * 채점. value 는 빈칸 키 → 수.
   * 돌려주는 값: {correct, ok, mistake, step}
   *   box: gaveQuot (몫을 그대로 — 학습지의 「2」), multiplied (a × 몫), copied (오른쪽 나누는 수), calc
   *   ㉠·㉡: noTimes (㉡ 을 몫으로), swap (㉠·㉡ 자리 바꿈), notDivisor (a 를 나눌 수 없는 ㉠),
   *     onlySum / onlyDiff (합·차만 맞추고 식은 안 맞음), otherPair (식은 맞는데 합·차가 다름),
   *     order (㉠ < ㉡ 아님), bigQuot (몫이 두 자리), same (같은 수), twoDigit (두 자리 수),
   *     place (㉠ 한 자리·㉡ 두 자리가 아님), repeat (같은 경우를 두 번), calc, null
   */
  function grade(q, value) {
    var ok = {};
    var keys = inputKeys(q);
    var res = { correct: false, ok: ok, mistake: null, step: null };

    if (q.kind === 'pairs') {
      var used = {};
      var first = null;
      q.sols.forEach(function (_, i) {
        var g = value['g' + i], n = value['n' + i];
        var hit = q.sols.some(function (r) { return r.g === g && r.n === n; }) && !used[g];
        if (hit) used[g] = true;
        ok['g' + i] = ok['n' + i] = hit;
        if (!hit && first === null) {
          first = i;
          var r = findRow(q, g);
          res.mistake = used[g] && r && r.n === n ? 'repeat' : pairMistake(q, g, n);
        }
      });
      res.correct = first === null;
      if (first !== null) res.step = 'g' + first;
      else res.mistake = null;
      return res;
    }

    keys.forEach(function (k) { ok[k] = value[k] === q.answer[k]; });
    if (keys.every(function (k) { return ok[k]; })) { res.correct = true; return res; }
    var step = keys.filter(function (k) { return !ok[k]; })[0];
    res.step = step;
    var v = value[step];

    if (q.kind === 'box') {
      if (v === q.quot) res.mistake = 'gaveQuot';
      else if (v === q.a * q.quot) res.mistake = 'multiplied';
      else if (v === q.c) res.mistake = 'copied';
      else if (Math.abs(v - q.x) <= 1) res.mistake = 'calc';
      return res;
    }
    if (step.charAt(0) === 'r') {
      var row = q.rows[Number(step.slice(1))];
      res.mistake = v === row.q ? 'noTimes' : Math.abs(v - row.n) <= 2 || Math.abs(v - row.n) === 10 ? 'calc' : null;
      return res;
    }
    res.mistake = pairMistake(q, value.g, value.n);
    return res;
  }

  return {
    KINDS: KINDS,
    mulberry32: mulberry32,
    divisors: divisors,
    candidates: candidates,
    fits: fits,
    generate: generate,
    worksheet: worksheet,
    equation: equation,
    questionText: questionText,
    lines: lines,
    inputKeys: inputKeys,
    answerText: answerText,
    rowNote: rowNote,
    conditionText: conditionText,
    josa: josa,
    solutionLines: solutionLines,
    parseNum: parseNum,
    grade: grade
  };
});
