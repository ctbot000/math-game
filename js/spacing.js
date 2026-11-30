/**
 * spacing.js
 *
 * 간격 문제(나무 심기)의 계산 부분 — 문제 만들기, 채점, 풀이 글, 그림. DOM 은 건드리지 않는다.
 *
 * 학습지 (3. 나눗셈, 「물건을 2개 놓으면 간격이 1개 생긴다」):
 *   대표문제 8  40 m 도로 양쪽, 5 m 간격 → 간격 40 ÷ 5 = 8, 한쪽 8 + 1 = 9, 양쪽 9 × 2 = 18그루
 *              (사진 속 아이는 첫 빈칸 8을 채웠다)
 *   8-1        6 m 도로 한쪽, 2 m 간격 → 6 ÷ 2 + 1 = 4그루 (아이 답 「4그루」, 맞음)
 *   8-2        42 m 도로 양쪽, 6 m 간격, 가로등 → (42 ÷ 6 + 1) × 2 = 16개
 *   8-3        18 m 도로 양쪽에 14그루 → 한쪽 7그루, 간격 6군데 → 18 ÷ 6 = 3 m
 *   8-4        세 변이 16 m인 삼각형 둘레, 4 m 간격, 꼭짓점에도 → 둘레 48 ÷ 4 = 12그루 (닫힌 모양은 + 1 이 없다)
 *
 * 브라우저에서는 window.Gap, Node 에서는 module.exports 로 노출된다.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Gap = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // guide: 양쪽, 차례로 (대표문제 8), one: 한쪽 (8-1), both: 양쪽 (8-2), gap: 간격 구하기 (8-3), loop: 둘레 (8-4)
  var KINDS = ['guide', 'one', 'both', 'gap', 'loop'];

  var THINGS = {
    tree: { name: '나무', acc: '나무를', top: '나무는', subj: '나무가', unit: '그루', plant: '심으려고', done: '심었습니다', did: '심은', ifdo: '심는다면' },
    lamp: { name: '가로등', acc: '가로등을', top: '가로등은', subj: '가로등이', unit: '개', plant: '세우려고', done: '세웠습니다', did: '세운', ifdo: '세운다면' },
    flag: { name: '깃발', acc: '깃발을', top: '깃발은', subj: '깃발이', unit: '개', plant: '꽂으려고', done: '꽂았습니다', did: '꽂은', ifdo: '꽂는다면' }
  };

  var SHAPES = { 3: { name: '삼각형', sides: '세 변', corners: '세 꼭짓점' }, 4: { name: '정사각형', sides: '네 변', corners: '네 꼭짓점' } };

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

  // ------------------------------------------------------------------ 문제

  /**
   * kind, L(길이 또는 한 변), d(간격), thing, sides(둘레 모양의 변 수), N(gap: 양쪽 나무 수)
   * gaps: 한쪽 간격 수, one: 한쪽 나무 수, ans: 답
   */
  function make(kind, L, d, thing, extra) {
    var q = { kind: kind, L: L, d: d, thing: thing };
    Object.keys(extra || {}).forEach(function (k) { q[k] = extra[k]; });
    if (kind === 'loop') {
      q.per = q.sides * L;
      q.gaps = q.per / d;
      q.ans = q.gaps;
    } else {
      q.gaps = L / d;
      q.one = q.gaps + 1;
      q.ans = kind === 'one' ? q.one : kind === 'gap' ? d : q.one * 2;
      if (kind === 'gap') q.N = q.one * 2;
    }
    q.answer = kind === 'guide' ? { gaps: q.gaps, plus: 1, one: q.one, ans: q.ans } : { ans: q.ans };
    return q;
  }

  function generate(kind, rng) {
    rng = rng || Math.random;
    var d, g;
    switch (kind) {
      case 'loop': {
        var sides = rng() < 0.6 ? 3 : 4;
        d = randInt(rng, 2, 6); g = randInt(rng, 2, 6);
        return make('loop', d * g, d, pick(rng, ['tree', 'tree', 'flag']), { sides: sides });
      }
      case 'gap':
        d = randInt(rng, 2, 9); g = randInt(rng, 2, 9);
        return make('gap', d * g, d, pick(rng, ['tree', 'tree', 'lamp']));
      default:
        d = randInt(rng, 2, 9); g = randInt(rng, 2, kind === 'one' ? 12 : 10);
        return make(kind, d * g, d, kind === 'guide' ? 'tree' : pick(rng, ['tree', 'lamp', 'flag']));
    }
  }

  var SHEETS = {
    guide: function () { return make('guide', 40, 5, 'tree'); },
    one: function () { return make('one', 6, 2, 'tree'); },
    both: function () { return make('both', 42, 6, 'lamp'); },
    gap: function () { return make('gap', 18, 3, 'tree'); },
    loop: function () { return make('loop', 16, 4, 'tree', { sides: 3 }); }
  };

  function worksheet(kind) { return SHEETS[kind](); }

  // ------------------------------------------------------------------ 글

  function questionText(q) {
    var t = THINGS[q.thing];
    var tail = ' (단, ' + t.name + '의 두께는 생각하지 않습니다.)';
    if (q.kind === 'loop') {
      var sh = SHAPES[q.sides];
      return sh.sides + '이 각각 ' + q.L + ' m인 ' + sh.name + ' 모양의 땅의 둘레에 ' + q.d + ' m 간격으로 ' + t.acc + ' ' + t.plant +
        ' 합니다. ' + sh.corners + '에도 ' + t.acc + ' ' + t.ifdo + ' ' + t.top + ' 모두 몇 ' + t.unit + ' 필요할까요?' + tail;
    }
    if (q.kind === 'gap') {
      return '길이가 ' + q.L + ' m인 도로의 양쪽에 처음부터 끝까지 같은 간격으로 ' + t.acc + ' ' + t.done +
        '. 도로의 양쪽에 ' + t.did + ' ' + t.subj + ' 모두 ' + q.N + t.unit + '라면 ' +
        t.acc + ' 몇 m 간격으로 ' + t.did + ' 것일까요?' + tail;
    }
    return '길이가 ' + q.L + ' m인 도로의 ' + (q.kind === 'one' ? '한쪽' : '양쪽') + '에 처음부터 끝까지 ' + q.d + ' m 간격으로 ' +
      t.acc + ' ' + t.plant + ' 합니다. ' + t.top + ' 모두 몇 ' + t.unit + ' 필요할까요?' + tail;
  }

  function prompt(q) {
    if (q.kind === 'guide') return '빈칸을 차례로 채워 보세요';
    if (q.kind === 'gap') return '몇 m 간격인지 써 보세요';
    return THINGS[q.thing].subj + ' 모두 몇 ' + THINGS[q.thing].unit + '인지 써 보세요';
  }

  function guided(q) { return q.kind === 'guide'; }

  /** 빈칸 줄. 글자는 문자열, 빈칸은 {input, unit} */
  function lines(q) {
    var u = THINGS[q.thing].unit;
    if (q.kind === 'guide') {
      return [
        ['나무와 나무 사이의 간격의 수: ' + q.L + ' ÷ ' + q.d + ' = ', { input: 'gaps', unit: '군데' }],
        ['도로 한쪽: (간격의 수) + ', { input: 'plus' }, ' = ', { input: 'one', unit: u }],
        ['도로 양쪽: (한쪽) × 2 = ', { input: 'ans', unit: u }]
      ];
    }
    if (q.kind === 'gap') return [[{ input: 'ans', unit: 'm' }, ' 간격']];
    return [[{ input: 'ans', unit: u }]];
  }

  function inputKeys(q) {
    return [].concat.apply([], lines(q)).filter(function (t) { return typeof t !== 'string'; }).map(function (t) { return t.input; });
  }

  function answerText(q) {
    return q.kind === 'gap' ? q.ans + ' m' : q.ans + THINGS[q.thing].unit;
  }

  /** 풀이 줄. 마지막 줄 끝은 답 */
  function solutionLines(q) {
    var u = THINGS[q.thing].unit;
    var n = THINGS[q.thing].name;
    if (q.kind === 'loop') {
      return [
        '둘레: ' + q.L + ' × ' + q.sides + ' = ' + q.per + ' (m)',
        '둘레처럼 처음과 끝이 만나면 ' + n + ' 수 = 간격의 수: ' + q.per + ' ÷ ' + q.d + ' = ' + q.ans + '(' + u + ')'
      ];
    }
    if (q.kind === 'gap') {
      return [
        '도로 한쪽의 ' + n + ': ' + q.N + ' ÷ 2 = ' + q.one + '(' + u + ')',
        '한쪽의 간격의 수: ' + q.one + ' − 1 = ' + q.gaps + '(군데)',
        '간격: ' + q.L + ' ÷ ' + q.gaps + ' = ' + q.ans + ' (m)'
      ];
    }
    var out = [
      '간격의 수: ' + q.L + ' ÷ ' + q.d + ' = ' + q.gaps + '(군데)',
      '도로 한쪽의 ' + n + ': ' + q.gaps + ' + 1 = ' + q.one + '(' + u + ')'
    ];
    if (q.kind !== 'one') out.push('도로 양쪽: ' + q.one + ' × 2 = ' + q.ans + '(' + u + ')');
    return out;
  }

  function hint(q) {
    var n = THINGS[q.thing].name;
    if (q.kind === 'loop') {
      return '둘레를 먼저 구해요(' + q.L + ' × ' + q.sides + '). 둘레를 한 바퀴 돌면 처음 ' + n + '로 돌아오니 ' + n + ' 수와 간격의 수가 같아요.';
    }
    if (q.kind === 'gap') {
      return '양쪽 ' + q.N + THINGS[q.thing].unit + '의 반이 한쪽이에요. 한쪽 ' + n + ' 수보다 간격이 1 적어요. 길이 ÷ 간격의 수 = 간격.';
    }
    return n + ' 2개 사이에 간격이 1개예요. 간격의 수는 ' + q.L + ' ÷ ' + q.d + ', 처음부터 끝까지 놓으면 ' + THINGS[q.thing].top + ' 간격보다 1 많아요.' +
      (q.kind === 'one' ? '' : ' 양쪽이면 × 2.');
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

  /** 답 칸이 틀린 까닭 */
  function ansMistake(q, v) {
    var g = q.gaps;
    switch (q.kind) {
      case 'one':
        if (v === g) return 'noPlus';
        if (v === g + 2) return 'plusTwo';
        if (v === (g + 1) * 2) return 'bothSides';
        break;
      case 'loop':
        if (v === g + 1) return 'plusOne';
        if (v === g + q.sides) return 'plusVertex';
        if (v === q.L / q.d || v === q.L / q.d + 1) return 'oneSideOnly';
        if (v === (q.L / q.d + 1) * q.sides) return 'double';
        break;
      case 'gap':
        if (v === q.one || v === q.gaps) return 'gaveCount';
        if (v * q.one === q.L || v * q.N === q.L || v * (q.N - 1) === q.L) return 'noMinus';
        if (v * (q.N - 2) === q.L) return 'noHalf';
        break;
      default:
        if (v === g + 1) return 'oneSide';
        if (v === g * 2) return 'noPlus';
        if (v === g * 2 + 1) return 'plusOnce';
        if (v === (g + 2) * 2) return 'plusTwo';
        if (v === g) return 'gaveGaps';
    }
    return Math.abs(v - q.ans) <= 2 ? 'calc' : null;
  }

  /**
   * 채점. value 는 빈칸 키 → 수.
   * 돌려주는 값: {correct, ok, mistake, step}
   *   noPlus (간격의 수만), plusTwo, bothSides (한쪽인데 × 2), oneSide (양쪽인데 한쪽만), plusOnce (간격 × 2 + 1),
   *   gaveGaps, plusOne / plusVertex (둘레에 + 1, 꼭짓점 수를 더함), oneSideOnly (한 변만), double (변마다 + 1),
   *   gaveCount (간격 대신 그루 수), noMinus (나무 수로 나눔), noHalf (양쪽 나무 수로), plusWhy (+ 1 이 아님), calc, null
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
    if (step === 'gaps') res.mistake = v === q.L - q.d || v === q.L * q.d ? null : 'calc';
    else if (step === 'plus') res.mistake = 'plusWhy';
    else if (step === 'one') res.mistake = v === q.gaps ? 'noPlus' : 'calc';
    else res.mistake = ansMistake(q, v);
    return res;
  }

  function tip(q, value, res) {
    var n = THINGS[q.thing].name, u = THINGS[q.thing].unit;
    switch (res.mistake) {
      case 'noPlus': return '간격의 수만 셌어요. 처음부터 끝까지 놓으면 ' + THINGS[q.thing].top + ' 간격보다 1 많아요.';
      case 'plusTwo': return '+ 1이면 돼요. ' + n + ' 2개 사이에 간격이 1개예요.';
      case 'bothSides': return '도로의 한쪽에만 심어요. × 2는 하지 않아요.';
      case 'oneSide': return '한쪽만 셌어요. 도로의 양쪽이니 × 2를 해요.';
      case 'plusOnce': return '+ 1은 도로 한쪽마다 해요: (간격의 수 + 1) × 2.';
      case 'gaveGaps': return '간격의 수예요. ' + n + ' 수는 간격보다 1 많고, 양쪽이면 × 2를 해요.';
      case 'plusOne': return '둘레를 한 바퀴 돌면 처음 ' + n + '로 돌아와요. 닫힌 모양은 ' + n + ' 수 = 간격의 수예요.';
      case 'plusVertex': return '꼭짓점의 ' + n + '도 이미 간격 사이에 들어 있어요. 둘레 ÷ 간격이 곧 ' + n + ' 수예요.';
      case 'oneSideOnly': return '한 변만 셌어요. 둘레 전체(' + q.L + ' × ' + q.sides + ')로 구해요.';
      case 'double': return '변마다 + 1을 하면 꼭짓점의 ' + n + '를 두 번 세요.';
      case 'gaveCount': return '몇 m 간격인지 물었어요. 길이 ÷ 간격의 수를 구해요.';
      case 'noMinus': return '간격의 수는 한쪽 ' + n + ' 수(' + q.one + u + ')보다 1 적어요.';
      case 'noHalf': return '양쪽 ' + n + ' 수예요. 반으로 나누어 한쪽부터 구해요.';
      case 'plusWhy': return '물건을 2개 놓으면 간격이 1개 — ' + THINGS[q.thing].top + ' 간격보다 1 많아요.';
      case 'calc': return '방법은 맞아요. 계산을 다시 살펴보세요.';
      default: return '간격의 수부터 구해 보세요: ' + (q.kind === 'loop' ? '둘레' : '길이') + ' ÷ 간격.';
    }
  }

  // ------------------------------------------------------------------ 그림

  function tree(x, y, thing) {
    if (thing === 'lamp') {
      return '<g class="t"><line x1="' + x + '" y1="' + y + '" x2="' + x + '" y2="' + (y - 16) + '" stroke="#475569" stroke-width="1.8"/>' +
        '<circle cx="' + x + '" cy="' + (y - 18) + '" r="3.2" fill="#facc15" stroke="#a16207" stroke-width="1"/></g>';
    }
    if (thing === 'flag') {
      return '<g class="t"><line x1="' + x + '" y1="' + y + '" x2="' + x + '" y2="' + (y - 17) + '" stroke="#475569" stroke-width="1.6"/>' +
        '<path d="M' + x + ' ' + (y - 17) + 'l8 3-8 3z" fill="#f59e0b"/></g>';
    }
    return '<g class="t"><rect x="' + (x - 1.2) + '" y="' + (y - 7) + '" width="2.4" height="7" fill="#92400e"/>' +
      '<circle cx="' + x + '" cy="' + (y - 12) + '" r="6" fill="#22c55e" stroke="#15803d" stroke-width="1"/></g>';
  }

  function text(x, y, s, cls) {
    return '<text x="' + x + '" y="' + y + '" text-anchor="middle" class="' + (cls || 'lb') + '">' + s + '</text>';
  }

  /** 점 (x1, y1) → (x2, y2) 사이 위로 볼록한 점선 호 */
  function arc(x1, x2, y, h) {
    return '<path d="M' + x1 + ' ' + y + ' Q' + ((x1 + x2) / 2) + ' ' + (y - h) + ' ' + x2 + ' ' + y + '" class="arc"/>';
  }

  /**
   * SVG 그림. reveal 이면 나무를 모두 그린다.
   * 도로: 길이와 첫 간격만 (학습지 그림처럼 처음 두 그루와 마지막 한 그루), 둘레: 모양과 한 변, 첫 간격.
   */
  function figure(q, reveal) {
    var W = 340, out = [];
    if (q.kind === 'loop') return loopFigure(q, reveal);
    var x0 = 24, x1 = W - 24;
    var both = q.kind !== 'one';
    var yTop = 64, yBot = both ? yTop + 30 : yTop;
    var H = both ? yBot + 56 : yTop + 34;
    out.push('<svg viewBox="0 0 ' + W + ' ' + H + '" class="fig" role="img" aria-label="도로 그림">');
    if (both) {
      out.push('<rect x="' + x0 + '" y="' + yTop + '" width="' + (x1 - x0) + '" height="' + (yBot - yTop) + '" class="road"/>');
      out.push(text((x0 + x1) / 2, (yTop + yBot) / 2 + 4, '도로', 'road-lb'));
    } else {
      out.push('<line x1="' + x0 + '" y1="' + yTop + '" x2="' + x1 + '" y2="' + yTop + '" class="road-line"/>');
    }
    var step = (x1 - x0) / q.gaps;
    var xs = [];
    if (reveal) for (var i = 0; i <= q.gaps; i++) xs.push(x0 + step * i);
    else xs = [x0, x0 + Math.min(step, 44), x1];
    var first = xs[1] - x0;
    xs.forEach(function (x) {
      out.push(tree(x, yTop, q.thing));
      if (both) out.push(tree(x, yBot + 24, q.thing));
    });
    if (!reveal) out.push(text((xs[1] + x1) / 2, yTop - 8, '· · ·', 'dots'));
    // 첫 간격: 처음 두 그루 위의 점선 호
    out.push(arc(x0, x0 + first, yTop - 24, 10));
    out.push(text(x0 + first / 2, yTop - 36, q.kind === 'gap' && !reveal ? '? m' : q.d + ' m', 'lb-d'));
    // 전체 길이
    var yl = H - 6;
    out.push('<line x1="' + x0 + '" y1="' + (yl - 14) + '" x2="' + x1 + '" y2="' + (yl - 14) + '" class="dim"/>');
    out.push('<line x1="' + x0 + '" y1="' + (yl - 19) + '" x2="' + x0 + '" y2="' + (yl - 9) + '" class="dim"/>');
    out.push('<line x1="' + x1 + '" y1="' + (yl - 19) + '" x2="' + x1 + '" y2="' + (yl - 9) + '" class="dim"/>');
    out.push('<rect x="' + ((x0 + x1) / 2 - 22) + '" y="' + (yl - 22) + '" width="44" height="16" class="lb-bg"/>');
    out.push(text((x0 + x1) / 2, yl - 10, q.L + ' m', 'lb'));
    if (reveal) out.push(text(x1 - 30, 14, (both ? '한쪽 ' : '') + q.one + THINGS[q.thing].unit, 'cnt'));
    out.push('</svg>');
    return out.join('');
  }

  function loopFigure(q, reveal) {
    var out = [];
    var W = 300, H = 230;
    var pts = q.sides === 3
      ? [[60, 200], [240, 200], [150, 44]]
      : [[75, 200], [225, 200], [225, 50], [75, 50]];
    out.push('<svg viewBox="0 0 ' + W + ' ' + H + '" class="fig" role="img" aria-label="땅 그림">');
    out.push('<polygon points="' + pts.map(function (p) { return p.join(','); }).join(' ') + '" class="land"/>');
    var per = q.L / q.d;   // 한 변의 간격 수
    var marks = [];
    for (var s = 0; s < q.sides; s++) {
      var a = pts[s], b = pts[(s + 1) % q.sides];
      for (var k = 0; k < per; k++) {
        if (!reveal && !(s === 0 && k <= 1)) continue;
        marks.push([a[0] + (b[0] - a[0]) * k / per, a[1] + (b[1] - a[1]) * k / per]);
      }
    }
    marks.forEach(function (m) { out.push(tree(m[0], m[1], q.thing)); });
    var p0 = pts[0], p1 = pts[1];
    var fx = p0[0] + (p1[0] - p0[0]) / per;
    out.push(text((p0[0] + fx) / 2, p0[1] + 20, q.d + ' m', 'lb-d'));
    var b0 = pts[1], b1 = pts[2];
    out.push(text((b0[0] + b1[0]) / 2 + 30, (b0[1] + b1[1]) / 2 + 4, q.L + ' m', 'lb'));
    if (reveal) out.push(text(W / 2, 20, '모두 ' + q.ans + THINGS[q.thing].unit, 'cnt'));
    out.push('</svg>');
    return out.join('');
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
