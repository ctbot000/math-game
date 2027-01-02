/**
 * beat.js
 *
 * 음표 박자 수의 합 (분모가 같은 분수의 덧셈) 계산 부분 — 문제 만들기, 채점, 풀이 글, 악보 그림. DOM 은 건드리지 않는다.
 *
 * 학습지 (기적의 계산법 응용UP 8권 16쪽, 응용 UP 분수의 덧셈 ③, 4학년):
 *   음표 표 — 2분음표 2, 점 4분음표 1 8/16, 4분음표 1, 점 8분음표 12/16, 8분음표 8/16, 16분음표 4/16, 32분음표 2/16
 *   ① ♪ ♪ ♩          8/16 + 8/16 + 1 = 2           (보기)
 *   ② ♪ ♪ 𝅗𝅥 ♩        8/16 + 8/16 + 2 + 1 = 4
 *   ③ 16 16 ♪ ♩      4/16 + 4/16 + 8/16 + 1 = 2
 *   ④ 16 16 ♩ ♩.     4/16 + 4/16 + 1 + 1 8/16 = 3   (사진 속 아이는 2 16/16 에서 멈췄다)
 *
 * 박자는 16분의 몇(units)으로 다룬다. 4분음표 = 16.
 * 브라우저에서는 window.Beat, Node 에서는 module.exports 로 노출된다.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Beat = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // whole: 점 없는 음표, 답이 자연수 / dot: 점음표가 섞임 / frac: 32분음표까지, 답이 대분수
  var KINDS = ['whole', 'dot', 'frac'];
  var D = 16;

  // 학습지 표의 차례
  var NOTES = {
    h: { name: '2분음표', u: 32, open: true, flags: 0, dot: false },
    qd: { name: '점 4분음표', u: 24, open: false, flags: 0, dot: true },
    q: { name: '4분음표', u: 16, open: false, flags: 0, dot: false },
    ed: { name: '점 8분음표', u: 12, open: false, flags: 1, dot: true },
    e: { name: '8분음표', u: 8, open: false, flags: 1, dot: false },
    s: { name: '16분음표', u: 4, open: false, flags: 2, dot: false },
    t: { name: '32분음표', u: 2, open: false, flags: 3, dot: false }
  };
  var ORDER = ['h', 'qd', 'q', 'ed', 'e', 's', 't'];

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

  // ------------------------------------------------------------------ 수

  function hard(n) { return '013678'.indexOf(String(n).slice(-1)) >= 0; }
  /** 읽을 때 마지막 수 — 분수는 분자를 마지막에 읽는다 */
  function last(u) { return u % D || Math.floor(u / D); }
  function eulU(u) { return hard(last(u)) ? '을' : '를'; }
  function ieyoU(u) { return fmt(u) + (hard(last(u)) ? '이에요' : '예요'); }

  /** 16분의 u → 「2」, 「1 8/16」, 「12/16」 */
  function fmt(u) {
    var w = Math.floor(u / D), n = u % D;
    if (!n) return String(w);
    return (w ? w + ' ' : '') + n + '/' + D;
  }

  function total(notes) {
    return notes.reduce(function (s, x) { return s + NOTES[x.k].u; }, 0);
  }

  /** notes: [{k, p}] — p 는 음 높이 (0 = 맨 아랫줄, 8 = 맨 윗줄) */
  function make(kind, notes) {
    var q = { kind: kind, d: D, notes: notes };
    q.u = total(notes);
    q.ans = { w: Math.floor(q.u / D), n: q.u % D };
    q.answer = { w: q.ans.w, n: q.ans.n, den: q.ans.n ? D : 0 };
    return q;
  }

  var POOLS = {
    whole: ['h', 'q', 'q', 'e', 'e', 'e', 's', 's', 's'],
    dot: ['h', 'qd', 'qd', 'q', 'ed', 'ed', 'e', 'e', 's', 's'],
    frac: ['h', 'qd', 'q', 'ed', 'e', 'e', 's', 's', 't', 't', 't']
  };

  function generate(kind, rng) {
    rng = rng || Math.random;
    for (var tries = 0; tries < 5000; tries++) {
      var len = randInt(rng, 3, 6);
      var ks = [];
      for (var i = 0; i < len; i++) ks.push(pick(rng, POOLS[kind]));
      var u = ks.reduce(function (s, k) { return s + NOTES[k].u; }, 0);
      if (u > 64 || u < 20) continue;
      var hasFrac = ks.some(function (k) { return NOTES[k].u % D; });
      var hasDot = ks.some(function (k) { return NOTES[k].dot; });
      var hasWhole = ks.some(function (k) { return NOTES[k].u >= D; });
      if (!hasFrac || !hasWhole) continue;
      if (kind === 'whole' && u % D) continue;
      if (kind === 'dot' && (!hasDot || u % D)) continue;
      if (kind === 'frac' && !(u % D)) continue;
      // 분수끼리 더하면 1을 넘는 문제만 — 받아올림이 이 단원의 핵심
      var fr = ks.reduce(function (s, k) { return s + NOTES[k].u % D; }, 0);
      if (fr < D) continue;
      return make(kind, ks.map(function (k) { return { k: k, p: randInt(rng, 0, 8) }; }));
    }
    throw new Error('generate: ' + kind);
  }

  function N(k, p) { return { k: k, p: p }; }

  // 단계마다 학습지 문제를 차례로 낸다
  var SHEETS = {
    whole: [
      make('whole', [N('e', 2), N('e', 3), N('q', 2)]),
      make('whole', [N('e', 7), N('e', 3), N('h', 0), N('q', 5)]),
      make('whole', [N('s', 3), N('s', 3), N('e', 4), N('q', 5)])
    ],
    dot: [make('dot', [N('s', 2), N('s', 2), N('q', 0), N('qd', 5)])],
    frac: []
  };

  /** i 번째 학습지 문제, 없으면 null */
  function worksheet(kind, i) {
    return SHEETS[kind][i || 0] || null;
  }

  // ------------------------------------------------------------------ 글

  function expression(q) {
    return q.notes.map(function (x) { return fmt(NOTES[x.k].u); }).join(' + ');
  }

  function questionText(q) {
    return q.notes.map(function (x) { return NOTES[x.k].name; }).join(', ');
  }

  function prompt() { return '악보에서 한 마디의 박자 수의 합을 구해 보세요'; }

  function guided() { return false; }

  /** 답 칸: 자연수 부분과 분수 (둘 다 비워 둘 수 있다) */
  function lines() {
    return [['박자 수의 합 = ', { input: 'w', label: '자연수 부분', optional: true },
      { frac: true, num: 'n', den: 'den', optional: true }]];
  }

  function inputKeys() { return ['w', 'n', 'den']; }

  function answerText(q) { return fmt(q.u); }

  function parts(q) {
    var fr = [], wh = [];
    q.notes.forEach(function (x) {
      var u = NOTES[x.k].u;
      if (u % D) fr.push(u % D);
      if (u >= D) wh.push(Math.floor(u / D));
    });
    return { fr: fr, wh: wh };
  }

  function sum(list) { return list.reduce(function (s, x) { return s + x; }, 0); }

  function solutionLines(q) {
    var p = parts(q), fs = sum(p.fr), ws = sum(p.wh);
    var out = [expression(q)];
    var fl = '분수끼리 ' + p.fr.map(function (n) { return n + '/' + D; }).join(' + ') + ' = ' + fs + '/' + D;
    if (fs >= D) fl += ' = ' + fmt(fs);
    out.push(fl);
    out.push('자연수끼리 ' + (p.wh.length > 1 ? p.wh.join(' + ') + ' = ' : '') + ws);
    out.push(fmt(fs) + ' + ' + ws + ' = ' + fmt(q.u));
    return out;
  }

  function hint(q) {
    var s = '음표마다 표에서 박자 수를 찾아 더해요. 분모는 16 그대로, 분자끼리 더하고 자연수끼리 더해요.';
    if (sum(parts(q).fr) >= D) s += ' 16/16은 1이에요 — 자연수로 올려요.';
    return s;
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

  function sumWith(q, map) {
    return q.notes.reduce(function (s, x) {
      return s + (map[x.k] !== undefined ? map[x.k] : NOTES[x.k].u);
    }, 0);
  }

  /** 흔한 실수마다 아이가 낼 합 (16분의 몇) */
  function mistakes(q) {
    var has = function (k) { return q.notes.some(function (x) { return x.k === k; }); };
    var p = parts(q);
    var out = [];
    if (has('qd') || has('ed')) out.push({ m: 'noDot', u: sumWith(q, { qd: 16, ed: 8 }) });
    if (has('h')) out.push({ m: 'halfOne', u: sumWith(q, { h: 16 }) });
    if (has('e') || has('s') || has('t')) out.push({ m: 'flags', u: sumWith(q, { e: 4, s: 8, t: 4 }) });
    if (p.wh.length) out.push({ m: 'fracOnly', u: sum(p.fr) });
    return out.filter(function (x) { return x.u !== q.u; });
  }

  /**
   * 채점. value = {w, n, den} (비운 칸은 0, 답이 자연수면 분수 칸은 비워 둔다).
   * 돌려주는 값: {correct, ok, mistake, step}
   *   improper (값은 맞지만 16/16 같은 가분수 그대로), denom (분모끼리 더함), noDot (점을 안 셈),
   *   halfOne (2분음표를 1박으로), flags (꼬리 수 헷갈림), fracOnly (자연수 박자를 빠뜨림), calc, null
   */
  function grade(q, value) {
    var w = value.w || 0, n = value.n || 0, den = value.den || 0;
    var ok = { w: false, n: false, den: false };
    var res = { correct: false, ok: ok, mistake: null, step: null };
    if (w === q.ans.w && (n === q.ans.n && (den === (q.ans.n ? D : 0) || (!n && den === D)))) {
      ok.w = ok.n = ok.den = true;
      res.correct = true;
      return res;
    }
    var val = den ? (w * den + n) * D / den : w * D;  // 16분의 몇 (정수가 아닐 수 있다)
    if (den && val === q.u) {
      if (n >= den) { res.mistake = 'improper'; res.step = 'n'; ok.den = true; return res; }
      ok.w = ok.n = ok.den = true;           // 약분한 꼴 (1/2 등) 도 정답
      res.correct = true;
      return res;
    }
    ok.w = w === q.ans.w;
    ok.n = n === q.ans.n;
    ok.den = den === (q.ans.n ? D : 0) || (!n && !q.ans.n);
    res.step = !ok.w ? 'w' : !ok.n ? 'n' : 'den';
    if (den && den !== D && den % D === 0 && n % 2 === 0) { res.mistake = 'denom'; return res; }
    var hit = mistakes(q).filter(function (x) { return x.u === val; })[0];
    if (hit) res.mistake = hit.m;
    else if (Math.abs(val - q.u) <= 4 || (ok.w && n) || (ok.n && n)) res.mistake = 'calc';
    return res;
  }

  function tip(q, value, res) {
    var p = parts(q), fs = sum(p.fr);
    switch (res.mistake) {
      case 'improper':
        return '값은 맞아요. ' + value.n + '/' + value.den + (hard(value.n) ? '은 ' : '는 ') +
          ieyoU(value.n * D / value.den) + ' — 자연수로 올려 ' + fmt(q.u) +
          (hard(last(q.u)) ? '이라고' : '라고') + ' 써요.';
      case 'denom': return '분모가 같은 분수를 더할 때는 분모는 16 그대로 두고 분자끼리만 더해요.';
      case 'noDot': return '점이 붙으면 박자가 반만큼 늘어나요. 점 4분음표는 1 8/16박, 점 8분음표는 12/16박이에요.';
      case 'halfOne': return '속이 빈 2분음표는 1박이 아니라 2박이에요.';
      case 'flags': return '꼬리를 세어 봐요. 꼬리 1개는 8분음표 8/16, 2개는 16분음표 4/16, 3개는 32분음표 2/16박이에요.';
      case 'fracOnly': return '분수만 더했어요. 4분음표 1박, 2분음표 2박 같은 자연수 박자도 더해요: ' + fmt(fs) + ' + ' + sum(p.wh) + '.';
      case 'calc': return '음표는 맞게 찾았어요. ' + (fs >= D ? '분자의 합 ' + fs + '/16에서 16/16을 1로 바꿔 자연수에 더해요.' : '덧셈을 다시 살펴보세요.');
      default: return expression(q) + eulU(NOTES[q.notes[q.notes.length - 1].k].u) + ' 계산해요.';
    }
  }

  // ------------------------------------------------------------------ 악보 그림 (SVG)

  var STAFF_BOTTOM = 70, STEP = 5;

  /** 음표 하나. x: 머리 가운데, p: 높이 */
  function noteSvg(k, x, y, up) {
    var nt = NOTES[k], s = '';
    s += '<ellipse cx="' + x + '" cy="' + y + '" rx="6.2" ry="4.4" transform="rotate(-22 ' + x + ' ' + y + ')" class="' +
      (nt.open ? 'nh-open' : 'nh') + '"/>';
    var sx = up ? x + 5.6 : x - 5.6;
    var ey = up ? y - 32 : y + 32;
    s += '<line x1="' + sx + '" y1="' + (up ? y - 1 : y + 1) + '" x2="' + sx + '" y2="' + ey + '" class="stem"/>';
    for (var f = 0; f < nt.flags; f++) {
      var fy = up ? ey + f * 7 : ey - f * 7;
      s += up
        ? '<path d="M' + sx + ' ' + fy + 'c1 5 10 7 8 17c2-7-3-10-8-12z" class="flag"/>'
        : '<path d="M' + sx + ' ' + fy + 'c1-5 10-7 8-17c2 7-3 10-8 12z" class="flag"/>';
    }
    return s;
  }

  function dotSvg(x, y, onLine) {
    return '<circle cx="' + (x + 10) + '" cy="' + (onLine ? y - STEP : y) + '" r="2.1" class="nh"/>';
  }

  /** 박자 수 글: 분수는 위아래로 쌓는다 */
  function beatLabel(u, x, y) {
    var w = Math.floor(u / D), n = u % D, s = '';
    if (!n) return '<text x="' + x + '" y="' + (y + 6) + '" class="bt" text-anchor="middle">' + w + '</text>';
    var fx = w ? x + 5 : x;
    if (w) s += '<text x="' + (x - 9) + '" y="' + (y + 6) + '" class="bt" text-anchor="middle">' + w + '</text>';
    s += '<text x="' + fx + '" y="' + (y - 3) + '" class="bt-f" text-anchor="middle">' + n + '</text>';
    s += '<line x1="' + (fx - 8) + '" y1="' + (y + 1) + '" x2="' + (fx + 8) + '" y2="' + (y + 1) + '" class="bt-bar"/>';
    s += '<text x="' + fx + '" y="' + (y + 13) + '" class="bt-f" text-anchor="middle">' + D + '</text>';
    return s;
  }

  function staffSvg(q, reveal) {
    var gap = 54, left = 34, n = q.notes.length;
    var width = left + gap * (n - 1) + 36;
    var h = reveal ? 112 : 92;
    // 음표 수에 맞춘 크기 — 음표가 적어도 크게 늘어나지 않는다
    var s = '<svg class="fig staff" viewBox="0 0 ' + width + ' ' + h + '" style="width:' + Math.round(width * 1.3) + 'px" role="img" aria-label="악보: ' + questionText(q) + '">';
    for (var l = 0; l < 5; l++) {
      var ly = STAFF_BOTTOM - l * 2 * STEP;
      s += '<line x1="6" y1="' + ly + '" x2="' + (width - 6) + '" y2="' + ly + '" class="sl"/>';
    }
    s += '<line x1="6" y1="30" x2="6" y2="70" class="bar"/><line x1="' + (width - 6) + '" y1="30" x2="' + (width - 6) + '" y2="70" class="bar"/>';
    q.notes.forEach(function (x, i) {
      var cx = left + i * gap, cy = STAFF_BOTTOM - x.p * STEP;
      s += noteSvg(x.k, cx, cy, x.p < 4);
      if (NOTES[x.k].dot) s += dotSvg(cx, cy, x.p % 2 === 0);
      if (reveal) s += beatLabel(NOTES[x.k].u, cx, 96);
    });
    return s + '</svg>';
  }

  /** 학습지의 음표 표 */
  function tableHtml() {
    var head = '', sym = '', val = '';
    ORDER.forEach(function (k) {
      var nt = NOTES[k];
      head += '<th><span class="nb">' + nt.name.replace(' ', '&nbsp;').replace('음표', '</span><span class="nb">음표') + '</span></th>';
      var g = noteSvg(k, 13, 42, true) + (nt.dot ? dotSvg(13, 42, false) : '');
      sym += '<td><svg class="mini" viewBox="0 0 34 50" aria-hidden="true">' + g + '</svg></td>';
      var u = nt.u, w = Math.floor(u / D), n = u % D;
      val += '<td>' + (w ? '<span class="fw">' + w + '</span>' : '') +
        (n ? '<span class="fr"><span class="fn">' + n + '</span><span class="fd">' + D + '</span></span>' : '') + '</td>';
    });
    return '<div class="nt-wrap"><table class="nt"><tr><th class="rh">음표</th>' + head + '</tr>' +
      '<tr><th class="rh">기호</th>' + sym + '</tr><tr><th class="rh">박자 수</th>' + val + '</tr></table></div>';
  }

  /** 음표 표와 악보. reveal 이면 음표 밑에 박자 수 */
  function figure(q, reveal) {
    return '<div class="beat-fig">' + tableHtml() + staffSvg(q, reveal) + '</div>';
  }

  return {
    KINDS: KINDS,
    NOTES: NOTES,
    mulberry32: mulberry32,
    fmt: fmt,
    generate: generate,
    worksheet: worksheet,
    expression: expression,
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
