/**
 * divword.js
 *
 * 나눗셈 문장제(MATH MASTER) 계산 부분 — 문제 만들기, 채점, 풀이 글, 그림. DOM 은 건드리지 않는다.
 *
 * 학습지 (수학 3-1, 3. 나눗셈 MATH MASTER):
 *   1   12 m 색 테이프를 세 사람이 똑같이 → 4 m, 다시 반으로 나누어 한 도막 사용 → 남은 2 m
 *   2   만두 10개씩 5접시 = 50개, 1개 먹고 7개씩 상자에 → 49 ÷ 7 = 7개
 *   3   수 카드 2, 4, 6, 8 중 3장으로 (두 자리 수) ÷ (한 자리 수), 몫이 가장 작게 → 24 ÷ 8 = 3
 *   6   어떤 수 ÷ 4 − 6 을 잘못하여 어떤 수 ÷ 6 − 4 = 2 → 어떤 수 36 → 36 ÷ 4 − 6 = 3
 *   7   연속하는 세 수의 합 ÷ 3 = 8 → 가운데 수 8 → 가장 작은 수 7
 *   8   구슬 27개, 민호 = 선아, 연우는 민호보다 많이 → 민호·선아 8개씩, 연우 27 − 16 = 11개
 *   9   71 cm 종이테이프를 겹치도록 접었더니 57 cm → 겹친 ㉠ 은 두 번 줄어드니 (71 − 57) ÷ 2 = 7 cm
 *   10  6자루씩 주면 남지 않고 8자루씩 주면 16자루 모자람 → 한 명에 2자루씩 더, 16 ÷ 2 = 8명
 *   (4 는 조건에 맞는 수, 5 는 몫이 같은 나눗셈 게임에 단계로 들어갔다)
 *
 * 3학년 1학기 나눗셈은 곱셈구구 안이라 나누어떨어지고 몫이 한 자리 수인 문제만 만든다.
 * 브라우저에서는 window.Divw, Node 에서는 module.exports 로 노출된다.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Divw = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var KINDS = ['tape', 'boxes', 'cards', 'wrong', 'consec', 'share', 'fold', 'short'];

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
  function pick(rng, list) { return list[Math.floor(rng() * list.length)]; }

  // ------------------------------------------------------------------ 말

  function hard(n) { return '013678'.indexOf(String(n).slice(-1)) >= 0; }
  function eul(n) { return n + (hard(n) ? '을' : '를'); }
  function ga(n) { return n + (hard(n) ? '이' : '가'); }
  function ieyo(n) { return n + (hard(n) ? '이에요' : '예요'); }
  /** 받침 있는 낱말: 구슬은, 딱지는 */
  var TOPIC = { 구슬: '구슬은', 사탕: '사탕은', 딱지: '딱지는' };
  function ro(n) { return n + ('036'.indexOf(String(n).slice(-1)) >= 0 ? '으로' : '로'); }

  var PEOPLE = ['민지', '하늘', '소연', '지우'];
  var COUNT = { 2: '두', 3: '세', 4: '네' };

  // ------------------------------------------------------------------ 문제

  function make(kind, o) {
    var q = { kind: kind };
    Object.keys(o).forEach(function (k) { q[k] = o[k]; });
    switch (kind) {
      case 'tape':     // L m 를 p 명이, 다시 k 도막, 한 도막 사용
        q.each = q.L / q.p; q.piece = q.each / q.k; q.ans = q.each - q.piece; break;
      case 'boxes':    // a 개씩 b 접시, c 개 먹고 d 개씩 상자
        q.total = q.a * q.b; q.left = q.total - q.c; q.ans = q.left / q.d; break;
      case 'cards':
        q.eqs = cardEqs(q.cards);
        q.best = Math.min.apply(null, q.eqs.map(function (e) { return e.q; }));
        q.ans = q.best;
        var e0 = q.eqs.filter(function (e) { return e.q === q.best; })[0];
        q.answer = { dd: e0.dd, dv: e0.dv, ans: q.best };
        return q;
      case 'wrong':    // 어떤 수 ÷ a − b 를 ÷ b − a 로, 결과 r
        q.n = (q.r + q.a) * q.b; q.ans = q.n / q.a - q.b;
        q.answer = { n: q.n, ans: q.ans };
        return q;
      case 'consec':   // 합 ÷ 3 = m, 가장 작은/큰 수
        q.sum = q.m * 3; q.ans = q.end === 'small' ? q.m - 1 : q.m + 1; break;
      case 'share':    // T 개, 두 사람 같게, 셋째가 더 많게, 셋째의 가장 적은 수
        q.each = Math.floor((q.T - 1) / 3); q.ans = q.T - q.each * 2; break;
      case 'fold':     // L cm 를 접어 F cm
        q.ans = (q.L - q.F) / 2; break;
      default:         // short: a 자루씩 남지 않음, b 자루씩이면 s 모자람
        q.s = (q.b - q.a) * q.n; q.ans = q.n; break;
    }
    q.answer = { ans: q.ans };
    return q;
  }

  /** 카드 셋으로 만드는 나누어떨어지는 (두 자리 수) ÷ (한 자리 수), 몫은 한 자리 */
  function cardEqs(cards) {
    var out = [];
    cards.forEach(function (x, i) {
      cards.forEach(function (y, j) {
        cards.forEach(function (z, k) {
          if (i === j || j === k || i === k) return;
          var dd = x * 10 + y;
          if (dd % z === 0 && dd / z <= 9) out.push({ dd: dd, dv: z, q: dd / z });
        });
      });
    });
    return out;
  }

  function generate(kind, rng) {
    rng = rng || Math.random;
    for (var tries = 0; tries < 5000; tries++) {
      switch (kind) {
        case 'tape': {
          var p = randInt(rng, 2, 4), k = rng() < 0.6 ? 2 : 3, m = randInt(rng, 1, 3);
          var L = p * k * m;
          if (L < 6) continue;
          return make('tape', { L: L, p: p, k: k });
        }
        case 'boxes': {
          var a = randInt(rng, 3, 10), b = randInt(rng, 2, 9), c = randInt(rng, 1, 3), d = randInt(rng, 3, 9);
          var left = a * b - c;
          if (left % d || left / d > 9 || left / d < 2 || (a * b) % d === 0) continue;
          return make('boxes', { a: a, b: b, c: c, d: d, thing: pick(rng, ['만두', '쿠키', '사과']) });
        }
        case 'cards': {
          var pool = [1, 2, 3, 4, 5, 6, 7, 8, 9], cards = [];
          while (cards.length < 4) {
            var x = pool.splice(Math.floor(rng() * pool.length), 1)[0];
            cards.push(x);
          }
          cards.sort(function (u, v) { return u - v; });
          var eqs = cardEqs(cards);
          if (eqs.length < 2) continue;
          return make('cards', { cards: cards });
        }
        case 'wrong': {
          var wa = randInt(rng, 2, 9), wb = randInt(rng, 2, 9), r = randInt(rng, 1, 7);
          if (wa === wb) continue;
          var n = (r + wa) * wb;
          if (n % wa || n / wa > 9 || n / wb > 9 || n / wa - wb < 1 || n < 10) continue;
          return make('wrong', { a: wa, b: wb, r: r });
        }
        case 'consec':
          return make('consec', { m: randInt(rng, 3, 9), end: rng() < 0.6 ? 'small' : 'big' });
        case 'share':
          return make('share', { T: randInt(rng, 13, 40), thing: pick(rng, ['구슬', '사탕', '딱지']) });
        case 'fold': {
          var g = randInt(rng, 3, 15), F = randInt(rng, 30, 80);
          if (F + 2 * g > 99) continue;
          return make('fold', { L: F + 2 * g, F: F });
        }
        default: {
          var sa = randInt(rng, 2, 7), sb = sa + randInt(rng, 1, 3), sn = randInt(rng, 3, 9);
          if (sb > 9 || (sb - sa) * sn > 30) continue;
          return make('short', { a: sa, b: sb, n: sn });
        }
      }
    }
    throw new Error('generate: ' + kind);
  }

  var SHEETS = {
    tape: function () { return make('tape', { L: 12, p: 3, k: 2 }); },
    boxes: function () { return make('boxes', { a: 10, b: 5, c: 1, d: 7, thing: '만두' }); },
    cards: function () { return make('cards', { cards: [2, 4, 6, 8] }); },
    wrong: function () { return make('wrong', { a: 4, b: 6, r: 2 }); },
    consec: function () { return make('consec', { m: 8, end: 'small' }); },
    share: function () { return make('share', { T: 27, thing: '구슬' }); },
    fold: function () { return make('fold', { L: 71, F: 57 }); },
    short: function () { return make('short', { a: 6, b: 8, n: 8 }); }
  };

  function worksheet(kind) { return SHEETS[kind](); }

  // ------------------------------------------------------------------ 글

  var UNIT = { tape: 'm', boxes: '개', cards: '', wrong: '', consec: '', share: '개', fold: 'cm', short: '명' };

  function questionText(q) {
    switch (q.kind) {
      case 'tape': {
        var names = PEOPLE.slice(0, q.p);
        return '길이가 ' + q.L + ' m인 색 테이프를 ' + names.join(', ') + ' ' + COUNT[q.p] + ' 사람이 똑같이 나누어 가졌습니다. 민지는 나누어 가진 색 테이프를 다시 ' +
          (q.k === 2 ? '반으로 나누어' : '똑같이 세 도막으로 나누어') + ' 그중에서 한 도막을 종이꽃을 만드는 데 사용했습니다. 민지에게 남은 색 테이프는 몇 m일까요?';
      }
      case 'boxes':
        return q.thing + '를 한 접시에 ' + q.a + '개씩 담으면 ' + q.b + '접시가 됩니다. 그중 ' + q.thing + ' ' + q.c + '개를 먹고 상자에 똑같이 나누어 포장하려고 합니다. ' +
          '상자 한 개에 ' + q.thing + '가 ' + q.d + '개씩 들어간다면 상자는 몇 개 필요할까요?';
      case 'cards':
        return '4장의 수 카드 중에서 3장을 골라 한 번씩만 사용하여 몫이 가장 작게 되는 (두 자리 수) ÷ (한 자리 수)를 만들었을 때 몫을 구해 보세요.';
      case 'wrong':
        return '어떤 수를 ' + ro(q.a) + ' 나눈 몫에서 ' + eul(q.b) + ' 빼야 할 것을 잘못하여 어떤 수를 ' + ro(q.b) + ' 나눈 몫에서 ' + eul(q.a) +
          ' 빼었더니 ' + ga(q.r) + ' 되었습니다. 바르게 계산한 값은 얼마인지 구해 보세요.';
      case 'consec':
        return '연속하는 세 수의 합을 3으로 나눈 몫이 ' + q.m + '일 때 연속하는 세 수 중 가장 ' + (q.end === 'small' ? '작은' : '큰') + ' 수를 구해 보세요.';
      case 'share':
        return q.thing + ' ' + q.T + '개를 민호, 선아, 연우 세 사람이 나누어 가지려고 합니다. 민호와 선아는 같은 수만큼 가지고, 연우는 민호보다 더 많이 가지려고 할 때, ' +
          '연우가 가질 수 있는 가장 적은 ' + TOPIC[q.thing] + ' 몇 개일까요?';
      case 'fold':
        return '길이가 ' + q.L + ' cm인 직사각형 모양의 종이테이프를 그림과 같이 겹치도록 접었더니 길이가 ' + q.F + ' cm가 되었습니다. ㉠의 길이를 구해 보세요.';
      default:
        return '연필을 ㉮ 모둠 학생들에게 똑같이 나누어 주려고 합니다. 한 학생에게 ' + q.a + '자루씩 주면 남는 연필이 없고, ' + q.b + '자루씩 주면 ' + q.s +
          '자루가 모자랍니다. ㉮ 모둠 학생은 몇 명일까요?';
    }
  }

  function prompt(q) {
    switch (q.kind) {
      case 'cards': return '나눗셈식과 몫을 써 보세요';
      case 'wrong': return '어떤 수와 바르게 계산한 값을 써 보세요';
      default: return '답을 써 보세요';
    }
  }

  function guided(q) { return q.kind === 'wrong'; }

  function lines(q) {
    if (q.kind === 'cards') return [[{ input: 'dd', label: '두 자리 수' }, ' ÷ ', { input: 'dv', label: '한 자리 수' }, ' = ', { input: 'ans', label: '몫' }]];
    if (q.kind === 'wrong') {
      return [
        ['어떤 수: ', { input: 'n', label: '어떤 수' }],
        ['바르게 계산한 값: ', { input: 'ans', label: '바르게 계산한 값' }]
      ];
    }
    if (q.kind === 'fold') return [['㉠ = ', { input: 'ans', unit: 'cm' }]];
    return [[{ input: 'ans', unit: UNIT[q.kind] }]];
  }

  function inputKeys(q) {
    return [].concat.apply([], lines(q)).filter(function (t) { return typeof t !== 'string'; }).map(function (t) { return t.input; });
  }

  function answerText(q) {
    if (q.kind === 'cards') {
      return q.eqs.filter(function (e) { return e.q === q.best; }).map(function (e) { return e.dd + ' ÷ ' + e.dv; }).join(' 또는 ') + ' = ' + q.best;
    }
    if (q.kind === 'wrong') return '어떤 수 ' + q.n + ', 바르게 계산한 값 ' + q.ans;
    var u = UNIT[q.kind];
    return q.ans + (u === 'm' || u === 'cm' ? ' ' + u : u);
  }

  function solutionLines(q) {
    switch (q.kind) {
      case 'tape':
        return [
          '한 사람이 가진 색 테이프: ' + q.L + ' ÷ ' + q.p + ' = ' + q.each + ' (m)',
          '한 도막: ' + q.each + ' ÷ ' + q.k + ' = ' + q.piece + ' (m)',
          '남은 색 테이프: ' + q.each + ' − ' + q.piece + ' = ' + q.ans + ' (m)'
        ];
      case 'boxes':
        return [
          '처음 ' + q.thing + ': ' + q.a + ' × ' + q.b + ' = ' + q.total + '(개)',
          '먹고 남은 ' + q.thing + ': ' + q.total + ' − ' + q.c + ' = ' + q.left + '(개)',
          '필요한 상자: ' + q.left + ' ÷ ' + q.d + ' = ' + q.ans + '(개)'
        ];
      case 'cards':
        return [
          '몫이 작으려면 나누어지는 수는 작게, 나누는 수는 크게',
          '나누어떨어지는 식: ' + q.eqs.slice().sort(function (x, y) { return x.q - y.q || x.dd - y.dd; })
            .map(function (e) { return e.dd + ' ÷ ' + e.dv + ' = ' + e.q; }).join(', '),
          '몫이 가장 작은 식: ' + answerText(q)
        ];
      case 'wrong':
        return [
          '잘못한 계산: (어떤 수) ÷ ' + q.b + ' − ' + q.a + ' = ' + q.r + ' → (어떤 수) ÷ ' + q.b + ' = ' + q.r + ' + ' + q.a + ' = ' + (q.r + q.a),
          '어떤 수: ' + q.b + ' × ' + (q.r + q.a) + ' = ' + q.n,
          '바르게 계산: ' + q.n + ' ÷ ' + q.a + ' − ' + q.b + ' = ' + (q.n / q.a) + ' − ' + q.b + ' = ' + q.ans
        ];
      case 'consec':
        return [
          '세 수의 합: ' + q.m + ' × 3 = ' + q.sum,
          '연속하는 세 수의 가운데 수는 합 ÷ 3 = ' + q.m + ' → 세 수는 ' + (q.m - 1) + ', ' + q.m + ', ' + (q.m + 1),
          '가장 ' + (q.end === 'small' ? '작은' : '큰') + ' 수: ' + q.ans
        ];
      case 'share':
        return [
          '민호와 선아가 같은 수만큼 가지니 연우 = ' + q.T + ' − (민호 × 2)',
          '민호·선아 ' + (q.each + 1) + '개씩 → 연우 ' + q.T + ' − ' + ((q.each + 1) * 2) + ' = ' + (q.T - (q.each + 1) * 2) + '(개): 민호보다 많지 않아요',
          '민호·선아 ' + q.each + '개씩 → 연우 ' + q.T + ' − ' + (q.each * 2) + ' = ' + q.ans + '(개): 민호보다 많아요',
          '연우가 가질 수 있는 가장 적은 ' + q.thing + ': ' + q.ans + '(개)'
        ];
      case 'fold':
        return [
          '접으면 ㉠만큼이 세 겹으로 겹쳐서 길이가 ㉠의 2배만큼 줄어요',
          '줄어든 길이: ' + q.L + ' − ' + q.F + ' = ' + (q.L - q.F) + ' (cm)',
          '㉠: ' + (q.L - q.F) + ' ÷ 2 = ' + q.ans + ' (cm)'
        ];
      default:
        return [
          q.a + '자루씩에서 ' + q.b + '자루씩으로 바꾸면 한 학생에게 ' + q.b + ' − ' + q.a + ' = ' + (q.b - q.a) + '(자루)씩 더 줘요',
          '모자란 ' + q.s + '자루는 학생 수만큼 더 준 연필: 학생 수 = ' + q.s + ' ÷ ' + (q.b - q.a) + ' = ' + q.ans + '(명)'
        ];
    }
  }

  function hint(q) {
    switch (q.kind) {
      case 'tape': return '한 사람이 가진 길이부터: ' + q.L + ' ÷ ' + q.p + '. 그것을 ' + q.k + '도막으로 나누어 한 도막을 쓰면, 남은 것은 나머지 도막이에요.';
      case 'boxes': return '처음 ' + q.thing + '는 ' + q.a + ' × ' + q.b + '개. 먹은 ' + q.c + '개를 빼고 ' + q.d + '개씩 나누어요.';
      case 'cards': return '몫이 작으려면 나누어지는 두 자리 수는 작게, 나누는 수는 크게. 나누어떨어지는지 확인해요.';
      case 'wrong': return '잘못한 계산을 거꾸로 풀어 어떤 수부터: (어떤 수) ÷ ' + q.b + ' = ' + q.r + ' + ' + q.a + '. 그다음 바르게 ÷ ' + q.a + ' − ' + q.b + '.';
      case 'consec': return '연속하는 세 수의 합 ÷ 3은 가운데 수예요.';
      case 'share': return '먼저 똑같이 나누어 봐요: ' + q.T + ' ÷ 3. 연우가 민호보다 많아야 하니 민호·선아를 1개씩 줄여 봐요.';
      case 'fold': return '접힌 ㉠ 부분은 테이프가 세 겹이에요. 길이가 ㉠의 몇 배만큼 줄었을까요?';
      default: return q.a + '자루씩 주다가 ' + q.b + '자루씩 주면 한 학생에게 몇 자루씩 더 주게 될까요? 모자란 ' + q.s + '자루가 그만큼씩 모인 거예요.';
    }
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

  /** 카드 셋을 한 번씩만 썼나 */
  function usesCards(q, dd, dv) {
    if (dd < 10 || dd > 99 || dv < 1 || dv > 9) return false;
    var used = [Math.floor(dd / 10), dd % 10, dv];
    var left = q.cards.slice();
    return used.every(function (d) {
      var i = left.indexOf(d);
      if (i < 0) return false;
      left.splice(i, 1);
      return true;
    });
  }

  function gradeCards(q, value, res) {
    var ok = res.ok;
    var dd = value.dd, dv = value.dv, v = value.ans;
    var cardsOk = usesCards(q, dd, dv);
    var exact = cardsOk && dd % dv === 0;
    var best = exact && dd / dv === q.best;
    ok.dd = ok.dv = best;
    ok.ans = best && v === q.best;
    res.correct = ok.dd && ok.ans;
    if (res.correct) return res;
    res.step = !best ? 'dd' : 'ans';
    if (!cardsOk) res.mistake = 'notCard';
    else if (!exact) res.mistake = 'notExact';
    else if (dd / dv !== v) { res.mistake = 'calc'; res.step = 'ans'; }
    else res.mistake = 'notBest';
    return res;
  }

  /**
   * 채점. value 는 빈칸 키 → 수.
   * 돌려주는 값: {correct, ok, mistake, step}
   *   tape: each (나누어 가진 길이 그대로), piece (쓴 도막), boxes: noEat, gaveLeft, addEat,
   *   cards: notCard, notExact, notBest, calc, wrong: subFirst (어떤 수를 거꾸로 못 풂), gaveN, gaveWrong,
   *   consec: middle, gaveSum, otherEnd, share: equal, gaveOther, fold: noHalf, short: gaveShort, divB, gaveTotal, calc, null
   */
  function grade(q, value) {
    var ok = {};
    var res = { correct: false, ok: ok, mistake: null, step: null };
    if (q.kind === 'cards') return gradeCards(q, value, res);
    var keys = inputKeys(q);
    keys.forEach(function (k) { ok[k] = value[k] === q.answer[k]; });
    if (keys.every(function (k) { return ok[k]; })) { res.correct = true; return res; }
    var step = keys.filter(function (k) { return !ok[k]; })[0];
    var v = value[step];
    res.step = step;
    var m = null;
    switch (q.kind) {
      case 'tape':
        if (v === q.each) m = 'each';
        else if (v === q.piece && q.k !== 2) m = 'piece';
        else if (v === q.L - q.piece || v === q.L / q.k) m = 'whole';
        break;
      case 'boxes':
        if (v === q.left) m = 'gaveLeft';
        else if (v * q.d === q.total) m = 'noEat';
        else if (v * q.d === q.total + q.c) m = 'addEat';
        break;
      case 'wrong':
        if (step === 'n') {
          if (v === (q.r - q.a) * q.b || v === q.r * q.b + q.a || v === q.r * q.b) m = 'subFirst';
          else if (v === (q.r + q.b) * q.a) m = 'swapAB';
        } else if (v === q.n) m = 'gaveN';
        else if (v === q.r) m = 'gaveWrong';
        else if (v === q.n / q.a) m = 'noSub';
        break;
      case 'consec':
        if (v === q.m) m = 'middle';
        else if (v === q.sum) m = 'gaveSum';
        else if (v === (q.end === 'small' ? q.m + 1 : q.m - 1)) m = 'otherEnd';
        break;
      case 'share':
        if (q.T % 3 === 0 && v === q.T / 3) m = 'equal';
        else if (v === q.each || v === Math.floor(q.T / 3)) m = 'gaveOther';
        else if (q.T % 3 === 0 && v === q.T / 3 + 1) m = 'parity';
        break;
      case 'fold':
        if (v === q.L - q.F) m = 'noHalf';
        else if ((q.L - q.F) % 3 === 0 && v === (q.L - q.F) / 3) m = 'third';
        break;
      default:
        if (v === q.s) m = 'gaveShort';
        else if (v * q.b === q.s) m = 'divB';
        else if (v === q.a * q.n) m = 'gaveTotal';
        else if (v * q.a === q.s) m = 'divA';
    }
    res.mistake = m || (Math.abs(v - q.answer[step]) <= 1 ? 'calc' : null);
    return res;
  }

  function tip(q, value, res) {
    switch (res.mistake) {
      case 'each': return '민지가 나누어 가진 길이예요. 그중 한 도막을 썼으니 그만큼 빼요.';
      case 'piece': return '사용한 한 도막의 길이예요. 남은 길이를 물었어요.';
      case 'whole': return '색 테이프 전체가 아니라 민지가 가진 ' + q.each + ' m에서 생각해요.';
      case 'gaveLeft': return '남은 ' + q.thing + ' 수예요. 상자 한 개에 ' + q.d + '개씩이니 ÷ ' + eul(q.d) + ' 해요.';
      case 'noEat': return '먹은 ' + q.c + '개를 빼야 해요.';
      case 'addEat': return '먹은 ' + q.c + '개는 더하지 않고 빼요.';
      case 'notCard': return '수 카드 ' + q.cards.join(', ') + ' 중 3장을 한 번씩만 써야 해요.';
      case 'notExact': return '나누어떨어지지 않아요. 몫이 딱 떨어지는 식을 찾아요.';
      case 'notBest': return '나누어떨어지지만 몫이 더 작은 식이 있어요.';
      case 'subFirst': return '거꾸로 풀 때는 뺀 ' + eul(q.a) + ' 다시 더해요: (어떤 수) ÷ ' + q.b + ' = ' + q.r + ' + ' + q.a + '.';
      case 'swapAB': return '잘못한 계산은 ÷ ' + ieyo(q.b) + '. 어떤 수 = ' + q.b + ' × (' + q.r + ' + ' + q.a + ').';
      case 'gaveN': return '어떤 수예요. 바르게 계산한 값(÷ ' + q.a + ' − ' + q.b + ')을 구해요.';
      case 'gaveWrong': return '잘못 계산한 값이에요. 어떤 수를 먼저 구해요.';
      case 'noSub': return '몫에서 ' + eul(q.b) + ' 빼는 것까지 해요.';
      case 'middle': return '가운데 수예요. 가장 ' + (q.end === 'small' ? '작은 수는 1 작아요' : '큰 수는 1 커요') + '.';
      case 'gaveSum': return '세 수의 합이에요. 합 ÷ 3이 가운데 수예요.';
      case 'otherEnd': return '반대쪽 끝 수예요. 가장 ' + (q.end === 'small' ? '작은' : '큰') + ' 수를 물었어요.';
      case 'equal': return '셋이 똑같이 가지면 연우가 더 많지 않아요. 민호·선아를 1개씩 줄여 봐요.';
      case 'gaveOther': return '민호(선아)가 가지는 수예요. 연우는 ' + q.T + '에서 두 사람 몫을 뺀 수예요.';
      case 'parity': return '민호와 선아가 같은 수라 둘의 합은 짝수예요. 연우 = ' + q.T + ' − (짝수)인지 확인해요.';
      case 'noHalf': return '줄어든 ' + (q.L - q.F) + ' cm는 ㉠의 2배예요. ÷ 2를 해요.';
      case 'third': return '㉠ 부분은 세 겹이지만 줄어든 길이는 ㉠의 2배예요.';
      case 'gaveShort': return '모자란 연필 수예요. 한 학생에게 ' + (q.b - q.a) + '자루씩 더 주니 ÷ ' + eul(q.b - q.a) + ' 해요.';
      case 'divB': return '모자란 ' + q.s + '자루는 ' + q.b + '자루씩이 아니라 더 준 ' + (q.b - q.a) + '자루씩이 모인 거예요.';
      case 'divA': return '모자란 ' + q.s + '자루는 더 준 ' + (q.b - q.a) + '자루씩이 모인 거예요.';
      case 'gaveTotal': return '연필 수예요. 학생 수를 물었어요.';
      case 'calc': return '방법은 맞아요. 계산을 다시 살펴보세요.';
      default: return '힌트를 보고 차례로 풀어 보세요.';
    }
  }

  // ------------------------------------------------------------------ 그림

  function text(x, y, s, cls) {
    return '<text x="' + x + '" y="' + y + '" text-anchor="middle" class="' + (cls || 'lb') + '">' + s + '</text>';
  }

  /** 수 카드와 종이테이프만 그림이 있다 */
  function figure(q, reveal) {
    if (q.kind === 'cards') {
      var out = ['<svg viewBox="0 0 260 74" class="fig fig-cards" role="img" aria-label="수 카드 ' + q.cards.join(', ') + '">'];
      q.cards.forEach(function (c, i) {
        var x = 14 + i * 60;
        out.push('<rect x="' + x + '" y="8" width="46" height="58" rx="8" class="card c' + i + '"/>');
        out.push(text(x + 23, 48, c, 'card-n c' + i));
      });
      out.push('</svg>');
      return out.join('');
    }
    if (q.kind !== 'fold') return '';
    // 왼쪽 띠는 접힌 곳까지, 오른쪽 띠는 ㉠ 만큼 앞에서 시작해 아래로 비껴 이어진다 (학습지 그림처럼)
    var k = 300 / q.F;
    var x0 = 30, x1 = 30 + 300, g = Math.max((q.L - q.F) / 2 * k, 16);
    var foldX = x0 + 300 * 0.56;
    var startX = foldX - g;
    var o = ['<svg viewBox="0 0 360 132" class="fig" role="img" aria-label="접은 종이테이프">'];
    o.push('<rect x="' + x0 + '" y="40" width="' + (foldX - x0) + '" height="24" class="tape"/>');
    o.push('<rect x="' + startX + '" y="56" width="' + (x1 - startX) + '" height="26" class="tape"/>');
    o.push('<rect x="' + startX + '" y="56" width="' + g + '" height="8" class="tape fold"/>');
    o.push('<path d="M' + startX + ' 56 L' + foldX + ' 82" class="crease"/>');
    o.push('<path d="M' + startX + ' 64 H' + foldX + '" class="crease"/>');
    // 전체 길이
    o.push('<line x1="' + x0 + '" y1="22" x2="' + x1 + '" y2="22" class="dim"/>');
    o.push('<line x1="' + x0 + '" y1="16" x2="' + x0 + '" y2="38" class="dim"/><line x1="' + x1 + '" y1="16" x2="' + x1 + '" y2="54" class="dim"/>');
    o.push('<rect x="' + ((x0 + x1) / 2 - 26) + '" y="13" width="52" height="16" class="lb-bg"/>');
    o.push(text((x0 + x1) / 2, 26, q.F + ' cm', 'lb'));
    // ㉠
    o.push('<line x1="' + startX + '" y1="96" x2="' + foldX + '" y2="96" class="arc-g"/>');
    o.push('<line x1="' + startX + '" y1="89" x2="' + startX + '" y2="103" class="arc-g"/><line x1="' + foldX + '" y1="89" x2="' + foldX + '" y2="103" class="arc-g"/>');
    o.push(text((startX + foldX) / 2, 120, reveal ? '㉠ = ' + q.ans + ' cm' : '㉠', 'lb-d'));
    o.push('</svg>');
    return o.join('');
  }

  return {
    KINDS: KINDS,
    mulberry32: mulberry32,
    cardEqs: cardEqs,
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
