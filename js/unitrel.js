/**
 * unitrel.js
 *
 * 단위 사이의 관계 (길이 · 시간) — 「□배」로 이어진 단위 사슬의 계산 부분. 문제 만들기, 채점, 풀이 글,
 * 그림(SVG 문자열). DOM 은 건드리지 않는다.
 *
 * 학습지 (수학 3-1, 5. 길이와 시간, 최상위 S BASIC CONCEPT):
 *   9 (1-3 길이 단위 사이의 관계). 5mm → 50cm → 5m → 500m → 5km 위로 □배씩, 아래로 5mm → 5m, 5m → 5km.
 *      답 100, 10, 100, 10, 1000, 1000. 5mm → 50cm 는 수만 보면 10배, 단위만 보면 10배지만 둘 다 바뀌어 100배.
 *   6 (2-3 시간 단위 사이의 관계). 1초 → 1분 → 1시간 → 1일, 답 60, 60, 24.
 *      아이는 앞 두 칸에 60, 60 을 쓰고 마지막 칸은 비워 두었다 — 같은 규칙으로 60 을 쓰기 쉬운 칸 (진단 day60).
 *
 * 브라우저에서는 window.Unitr, Node 에서는 module.exports 로 노출된다.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Unitr = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // len: 길이 단위 사슬, time: 시간 단위 사슬
  var KINDS = ['len', 'time'];

  var MARKS = ['㉠', '㉡', '㉢', '㉣', '㉤', '㉥', '㉦'];

  // 길이: 1mm 를 기준으로 한 자릿수 (1cm = 10mm, 1m = 1000mm, 1km = 1000000mm)
  var LEN_EXP = { mm: 0, cm: 1, m: 3, km: 6 };
  var LEN_UNITS = ['mm', 'cm', 'm', 'km'];
  // 시간: 1초 를 기준으로 한 크기
  var TIME_SEC = { '초': 1, '분': 60, '시간': 3600, '일': 86400 };
  var TIME_UNITS = ['초', '분', '시간', '일'];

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
  function pow10(e) { var v = 1; while (e-- > 0) v *= 10; return v; }

  /** 수 뒤 조사: 끝자리 0·1·3·6·7·8 은 받침이 있다 */
  function euro(n) { return n + ('036'.indexOf(String(n).slice(-1)) >= 0 ? '으로' : '로'); }

  // ------------------------------------------------------------------ 문제

  /** 한 칸의 크기 — 길이는 mm, 시간은 초 */
  function size(kind, node) {
    return kind === 'len' ? node.n * pow10(LEN_EXP[node.u]) : node.n * TIME_SEC[node.u];
  }

  /** 한 단위가 다른 단위의 몇 배인지 (작은 → 큰) */
  function unitRatio(kind, ua, ub) {
    return kind === 'len' ? pow10(LEN_EXP[ub] - LEN_EXP[ua]) : TIME_SEC[ub] / TIME_SEC[ua];
  }

  /**
   * nodes: [{n, u}], bottom: [[i, j]] — 위로는 이웃한 칸끼리, 아래로는 bottom 의 칸끼리 「□배」.
   * 화살표 표시는 위 화살표를 왼쪽부터 ㉠ ㉡ …, 이어서 아래 화살표.
   */
  function makeChain(kind, nodes, bottom) {
    var q = { kind: kind, nodes: nodes, arcs: [], answer: {} };
    var i;
    for (i = 0; i + 1 < nodes.length; i++) q.arcs.push({ from: i, to: i + 1, top: true });
    (bottom || []).forEach(function (b) { q.arcs.push({ from: b[0], to: b[1], top: false }); });
    q.arcs.forEach(function (a, k) {
      a.key = 'a' + k;
      a.mark = MARKS[k];
      a.ans = size(kind, nodes[a.to]) / size(kind, nodes[a.from]);
      q.answer[a.key] = a.ans;
    });
    return q;
  }

  function nodeText(node) { return node.n + node.u; }

  function generate(kind, rng) {
    rng = rng || Math.random;
    for (var tries = 0; tries < 5000; tries++) {
      var q;
      if (kind === 'len') {
        var d = randInt(rng, 1, 9);
        var count = rng() < 0.6 ? 5 : 4;
        var e = randInt(rng, 0, 1), exps = [e];
        for (var i = 1; i < count; i++) { e += randInt(rng, 1, 3); exps.push(e); }
        if (e > 7) continue;
        var nodes = [], lastU = 0, bad = false;
        exps.forEach(function (ex) {
          // 수가 1 ~ 999 가 되는 단위 중에서, 앞 칸보다 작은 단위는 쓰지 않는다
          var ok = [];
          for (var u = lastU; u < LEN_UNITS.length; u++) {
            var p = ex - LEN_EXP[LEN_UNITS[u]];
            if (p >= 0 && p <= 2) ok.push(u);
          }
          if (!ok.length) { bad = true; return; }
          var uu = pick(rng, ok);
          lastU = uu;
          nodes.push({ n: d * pow10(ex - LEN_EXP[LEN_UNITS[uu]]), u: LEN_UNITS[uu] });
        });
        if (bad) continue;
        var bottom = count === 5 ? [[0, 2], [2, 4]] : [pick(rng, [[0, 2], [1, 3]])];
        q = makeChain('len', nodes, bottom);
        if (q.arcs.some(function (a) { return a.ans > 10000; })) continue;
        // 수만 보면 틀리는 화살표가 적어도 하나는 있게
        if (!q.arcs.some(function (a) { return q.nodes[a.to].n / q.nodes[a.from].n !== a.ans; })) continue;
      } else {
        var k = randInt(rng, 1, 9);
        q = makeChain('time', TIME_UNITS.map(function (u) { return { n: k, u: u }; }),
          [pick(rng, [[0, 2], [1, 3], [0, 3]])]);
      }
      return q;
    }
    throw new Error('generate: ' + kind);
  }

  var SHEETS = {
    len: [makeChain('len', [{ n: 5, u: 'mm' }, { n: 50, u: 'cm' }, { n: 5, u: 'm' }, { n: 500, u: 'm' }, { n: 5, u: 'km' }],
      [[0, 2], [2, 4]])],
    time: [makeChain('time', TIME_UNITS.map(function (u) { return { n: 1, u: u }; }), [])]
  };

  function worksheet(kind, i) { return SHEETS[kind][i || 0] || null; }

  // ------------------------------------------------------------------ 글

  function questionText(q) {
    return q.nodes.map(nodeText).join(', ') + ' 사이의 관계입니다. □ 안에 알맞은 수를 써넣으세요.';
  }

  function prompt(q) {
    return MARKS.slice(0, q.arcs.length).join(', ') + '에 알맞은 수를 구해 보세요';
  }

  function guided() { return true; }

  function arcText(q, a) { return a.mark + ' ' + nodeText(q.nodes[a.from]) + ' → ' + nodeText(q.nodes[a.to]) + ': '; }

  function lines(q) {
    return q.arcs.map(function (a) {
      return [arcText(q, a), { input: a.key, unit: '배', label: a.mark }];
    });
  }

  function inputKeys(q) { return q.arcs.map(function (a) { return a.key; }); }

  function answerText(q) {
    return q.arcs.map(function (a) { return a.mark + ' ' + a.ans; }).join(', ');
  }

  /** 위 화살표 몇 개를 건너는지 */
  function spanned(q, a) {
    return q.arcs.filter(function (b) { return b.top && b.from >= a.from && b.to <= a.to; });
  }

  /** b 를 a 의 단위로 나타낸 글: 「50cm = 500mm」 */
  function convText(q, a) {
    var na = q.nodes[a.from], nb = q.nodes[a.to];
    if (na.u === nb.u) return '';
    return nodeText(nb) + ' = ' + nb.n * unitRatio(q.kind, na.u, nb.u) + na.u;
  }

  function solutionLines(q) {
    return q.arcs.map(function (a) {
      var na = q.nodes[a.from];
      if (!a.top) {
        var sp = spanned(q, a);
        return a.mark + ' ' + sp.map(function (b) { return b.ans + '배'; }).join('의 ') + ' → ' +
          sp.map(function (b) { return b.ans; }).join(' × ') + ' = ' + a.ans + '(배)';
      }
      var conv = convText(q, a);
      return a.mark + ' ' + (conv ? conv + ' → ' : '') + nodeText(na) + ' × ' + a.ans + ' = ' +
        (conv ? size(q.kind, q.nodes[a.to]) / size(q.kind, { n: 1, u: na.u }) + na.u : nodeText(q.nodes[a.to]));
    });
  }

  function hint(q) {
    if (q.kind === 'len') return '같은 단위로 바꿔서 비교해요. 1cm = 10mm, 1m = 100cm, 1km = 1000m. 아래 화살표는 위 화살표의 배를 곱해요.';
    return '1분 = 60초, 1시간 = 60분, 1일 = 24시간. 아래 화살표는 위 화살표의 배를 곱해요.';
  }

  // ------------------------------------------------------------------ 채점

  function parseNum(text) {
    var s = String(text == null ? '' : text)
      .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[\s,]+/g, '')
      .replace(/배$/, '');
    if (!s) return { error: 'empty' };
    if (!/^\d{1,6}$/.test(s)) return { error: 'format' };
    return { value: Number(s) };
  }

  /** 한 화살표의 진단 */
  function arcMistake(q, a, v) {
    var na = q.nodes[a.from], nb = q.nodes[a.to];
    if (!a.top) {
      var sp = spanned(q, a);
      var sum = sp.reduce(function (s, b) { return s + b.ans; }, 0);
      if (v === sum) return 'add';
    }
    if (q.kind === 'time') {
      if (a.top && nb.u === '일' && v === 60) return 'day60';
      if (a.top && nb.u === '일' && v === 12) return 'twelve';
      if (a.top && a.ans === 60 && v === 100) return 'hundred';
      return 'calc';
    }
    var ur = unitRatio('len', na.u, nb.u);
    if (na.u !== nb.u && v === ur && ur !== a.ans) return 'unitOnly';
    if (nb.n % na.n === 0 && v === nb.n / na.n) return 'numOnly';
    if (v === a.ans * 10 || v * 10 === a.ans) return 'zeros';
    return 'calc';
  }

  /**
   * 채점. value = 칸마다 수. 돌려주는 값: {correct, ok, mistake, step}. 진단은 처음 틀린 칸으로 한다.
   *   len: unitOnly (단위만 보고 5mm → 50cm 를 10배), numOnly (수만 보고 5m → 500m 처럼),
   *        zeros (0 의 개수), add (아래 화살표를 더해서 100 + 10 = 110)
   *   time: day60 (1시간 → 1일도 60배), twelve (하루를 12시간), hundred (1분 = 100초), add (60 + 60 = 120)
   */
  function grade(q, value) {
    var ok = {};
    var res = { correct: false, ok: ok, mistake: null, step: null };
    q.arcs.forEach(function (a) { ok[a.key] = value[a.key] === a.ans; });
    var wrong = q.arcs.filter(function (a) { return !ok[a.key]; });
    if (!wrong.length) { res.correct = true; return res; }
    res.step = wrong[0].key;
    res.mistake = arcMistake(q, wrong[0], value[wrong[0].key]);
    return res;
  }

  function arcByKey(q, key) {
    for (var i = 0; i < q.arcs.length; i++) if (q.arcs[i].key === key) return q.arcs[i];
    return q.arcs[0];
  }

  function tip(q, value, res) {
    var a = arcByKey(q, res.step);
    var na = q.nodes[a.from], nb = q.nodes[a.to];
    var conv = convText(q, a);
    var same = conv ? conv + '이고, ' + nodeText(na) + '의 ' + a.ans + '배예요.' : '';
    switch (res.mistake) {
      case 'add': {
        var sp = spanned(q, a);
        return a.mark + ' 배는 더하지 않고 곱해요. ' + sp.map(function (b) { return b.ans + '배'; }).join('의 ') + ' → ' +
          sp.map(function (b) { return b.ans; }).join(' × ') + ' = ' + a.ans + '(배).';
      }
      case 'day60': return '1분 = 60초, 1시간 = 60분이지만 1일은 24시간이에요. 1시간 → 1일은 24배.';
      case 'twelve': return '하루는 낮과 밤을 합쳐 24시간이에요. 1시간 → 1일은 24배.';
      case 'hundred': return '시간은 100씩이 아니라 60씩 올라가요. 1분 = 60초, 1시간 = 60분.';
      case 'unitOnly':
        return a.mark + ' 단위만 봤어요. ' + na.u + ' → ' + nb.u + '는 ' + unitRatio('len', na.u, nb.u) + '배지만 수도 ' + na.n + '에서 ' +
          euro(nb.n) + ' 바뀌었어요. ' + same;
      case 'numOnly': return a.mark + ' 수만 봤어요. 단위도 ' + na.u + '에서 ' + nb.u + '로 바뀌었어요. ' + same;
      case 'zeros': return a.mark + ' 0의 개수를 다시 세어 봐요. ' + (same || nodeText(na) + ' × ' + a.ans + ' = ' + nodeText(nb) + '.');
      default:
        if (!a.top) return a.mark + ' 위 화살표의 배를 곱해요: ' + spanned(q, a).map(function (b) { return b.ans; }).join(' × ') + '.';
        if (q.kind === 'time') return '1분 = 60초, 1시간 = 60분, 1일 = 24시간이에요.';
        return a.mark + ' 같은 단위로 바꿔 봐요. ' + (same || nodeText(na) + ' × ' + a.ans + ' = ' + nodeText(nb) + '.');
    }
  }

  // ------------------------------------------------------------------ 그림

  var NW = 76, NH = 40, GAP = 32, TOP = 62;

  function figure(q, reveal) {
    var n = q.nodes.length;
    var W = n * NW + (n - 1) * GAP;
    var hasBottom = q.arcs.some(function (a) { return !a.top; });
    var H = TOP + NH + (hasBottom ? 80 : 6);
    var cx = function (i) { return i * (NW + GAP) + NW / 2; };
    var out = [];
    out.push('<svg class="fig ur" viewBox="-6 -2 ' + (W + 12) + ' ' + (H + 4) + '" style="max-width:' + Math.round(W * 1.05) +
      'px" role="img" aria-label="단위 사이의 관계 그림">');
    out.push('<defs><marker id="ur-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
      '<path d="M0 1L10 5L0 9z" class="ur-head"/></marker></defs>');
    q.arcs.forEach(function (a) {
      var x1 = cx(a.from), x2 = cx(a.to), mx = (x1 + x2) / 2;
      var y = a.top ? TOP : TOP + NH, cy = a.top ? -10 : TOP + NH + 80;
      out.push('<path class="ur-arc" d="M' + (x1 + 8) + ' ' + y + 'Q' + mx + ' ' + cy + ' ' + (x2 - 6) + ' ' + (y + (a.top ? -2 : 2)) +
        '" marker-end="url(#ur-arr)"/>');
      var ly = a.top ? 14 : TOP + NH + 42;
      var text = reveal ? String(a.ans) : a.mark;
      var bw = Math.max(36, text.length * 11 + 14);
      out.push('<rect class="ur-box' + (reveal ? ' is-ans' : '') + '" x="' + (mx - bw / 2 - 10) + '" y="' + (ly - 14) + '" width="' + bw +
        '" height="28" rx="5"/>');
      out.push('<text class="ur-val" x="' + (mx - 10) + '" y="' + (ly + 6) + '" text-anchor="middle">' + text + '</text>');
      out.push('<text class="ur-bae" x="' + (mx + bw / 2 - 6) + '" y="' + (ly + 6) + '">배</text>');
    });
    q.nodes.forEach(function (nd, i) {
      var x = i * (NW + GAP);
      out.push('<rect class="ur-node" x="' + x + '" y="' + TOP + '" width="' + NW + '" height="' + NH + '" rx="7"/>');
      out.push('<text class="ur-name" x="' + (x + NW / 2) + '" y="' + (TOP + NH / 2 + 7) + '" text-anchor="middle">' + nodeText(nd) + '</text>');
    });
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
