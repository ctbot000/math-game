/* 둘레 응용 게임 */
(function () {
  'use strict';

  var S = window.Perim;
  var STORE_KEY = 'perimeter-game/v2';
  var OLD_KEY = 'perimeter-game/v1';   // 단계를 차례로 열던 때의 기록. v2가 없을 때 한 번 옮겨 온다.
  var CHALLENGE_SECONDS = 90;
  var DONE_STREAK = 3;   // 한 단계에서 이만큼 연속으로 맞히면 그 단계에 완료 표시(✓)를 단다

  var STAGES = [
    { id: 'grid', label: '가장 큰 정사각형', hint: '한 변 18 cm 정사각형 25개로 만든 큰 정사각형 — 가장 큰 정사각형의 둘레는?' },
    { id: 'fold', label: '접은 종이', hint: '6 cm × 9 cm 종이의 귀퉁이를 접고 남은 사각형 ㅁㅂㄷㄹ의 네 변의 합' },
    { id: 'cut', label: '자른 정사각형', hint: '똑같은 직사각형 2개로 자른 정사각형 — 직사각형 둘레 18 cm면 정사각형 둘레는?' },
    { id: 'wire', label: '철사 다시 접기', hint: '세로가 4 cm 더 긴 직사각형의 철사로 한 변 9 cm 정사각형 — 가로와 세로는?' },
    { id: 'tiles', label: '이어 붙인 정사각형', hint: '4 cm 정사각형 옆의 작은 정사각형들로 큰 직사각형의 둘레 구하기' },
    { id: 'chain', label: '겹친 정사각형', hint: '정사각형 4개를 반씩 겹친 굵은 선이 200 cm면 한 변은?' },
    { id: 'mix', label: '혼합', hint: '모든 문제 무작위 — 실전 연습' }
  ];

  // 문제 종류마다 기본 점수. 여기에 연속 보너스가 붙는다.
  var POINTS = { grid: 14, fold: 16, cut: 18, wire: 22, tiles: 22, chain: 24 };

  var state = {
    mode: 'practice',
    stageId: STAGES[0].id,
    done: {},             // 완료한 단계 id → 완료한 횟수. 단계는 모두 열려 있다.
    sound: true,
    best: { streak: 0, challenge: 0 },
    phase: 'answer',      // answer | reveal | over
    q: null,
    lastSig: null,
    hint: false,
    score: 0,
    streak: 0,
    asked: 0,
    correct: 0,
    endsAt: 0,
    timerId: null,
    steps: false          // 풀이 칸(중간 단계)까지 채우기
  };

  var el = {};
  var inputs = [];        // {key, input}

  // 터치 화면에서는 입력칸에 바로 초점을 주지 않는다. 자판이 올라와 문제를 가린다.
  var coarsePointer = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

  // ------------------------------------------------------------------ 저장

  function hasStage(id) { return STAGES.some(function (s) { return s.id === id; }); }

  /** 예전 기록(v1)은 「여기까지 열림」 번호 하나만 남겼다. 그 앞 단계는 모두 3연속 정답을 넘긴 단계라 완료로 옮긴다. */
  function doneFromV1(saved) {
    var upTo = Math.max(0, Math.min(STAGES.length - 1, saved.unlocked | 0));
    return STAGES.slice(0, upTo).map(function (s) { return s.id; });
  }

  function loadPrefs() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      var old = raw ? null : localStorage.getItem(OLD_KEY);
      if (!raw && !old) return;
      var saved = JSON.parse(raw || old);
      ['mode', 'stageId', 'sound', 'steps'].forEach(function (k) {
        if (saved[k] !== undefined) state[k] = saved[k];
      });
      if (saved.best) {
        state.best.streak = saved.best.streak || 0;
        state.best.challenge = saved.best.challenge || 0;
      }
      // 단계가 중간에 늘어도 표시가 밀리지 않게 이름으로 기억한다
      (raw ? (Array.isArray(saved.done) ? saved.done : []) : doneFromV1(saved)).forEach(function (id) {
        if (hasStage(id)) state.done[id] = Math.max(1, (saved.counts && saved.counts[id]) | 0);
      });
      if (!hasStage(state.stageId)) state.stageId = STAGES[0].id;
      if (state.mode !== 'practice' && state.mode !== 'challenge') state.mode = 'practice';
    } catch (e) { /* 저장값이 깨졌으면 기본값으로 시작한다 */ }
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        mode: state.mode, stageId: state.stageId, steps: !!state.steps,
        done: STAGES.map(function (s) { return s.id; }).filter(function (id) { return state.done[id]; }),
        counts: state.done,
        sound: state.sound, best: state.best
      }));
    } catch (e) { /* 사파리 프라이빗 모드 등 — 저장 못 해도 진행 */ }
  }

  // ------------------------------------------------------------------ 소리

  var audioCtx = null;

  function beep(kind) {
    if (!state.sound) return;
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioCtx = audioCtx || new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var freqs = kind === 'good' ? [659.25, 987.77]
        : kind === 'bad' ? [233.08, 185.00]
          : kind === 'complete' ? [523.25, 659.25, 783.99, 1046.50]
            : [523.25];
      var now = audioCtx.currentTime;
      freqs.forEach(function (f, i) {
        var at = now + i * 0.085;
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = f;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.12, at + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(at);
        osc.stop(at + 0.2);
      });
    } catch (e) { /* 소리는 부가 기능 */ }
  }

  // ------------------------------------------------------------------ 단계

  function stageIndex(id) {
    for (var i = 0; i < STAGES.length; i++) if (STAGES[i].id === id) return i;
    return 0;
  }

  function stageHintText() {
    var st = STAGES[stageIndex(state.stageId)];
    if (state.done[st.id]) {
      return st.hint + ' · ✓ ' + state.done[st.id] + '번 완료 · 연속 ' + (state.streak % DONE_STREAK) + '/' + DONE_STREAK + ' → 한 번 더';
    }
    return st.hint + ' · 연속 ' + Math.min(state.streak, DONE_STREAK) + '/' + DONE_STREAK + ' → ✓ 완료';
  }

  /** 방금 완료한 단계 다음으로 해 볼 단계: 뒤쪽에서 먼저, 없으면 앞쪽에서 아직 안 한 단계 */
  function nextUndone(idx) {
    var order = STAGES.slice(idx + 1).concat(STAGES.slice(0, idx));
    return order.filter(function (s) { return !state.done[s.id]; })[0] || null;
  }

  function kindForStage() {
    if (state.stageId !== 'mix') return state.stageId;
    return S.KINDS[Math.floor(Math.random() * S.KINDS.length)];
  }

  function signature(q) {
    return q.kind + ':' + S.questionText(q);
  }

  function nextQuestion() {
    // 학습지 단계의 첫 문제는 학습지 그대로
    if (state.stageId !== 'mix' && state.lastSig === null) {
      var w = S.worksheet(state.stageId);
      state.lastSig = signature(w);
      return w;
    }
    var q = S.generate(kindForStage());
    if (signature(q) === state.lastSig) q = S.generate(q.kind);
    state.lastSig = signature(q);
    return q;
  }

  function isGuided() { return !!state.steps; }

  // ------------------------------------------------------------------ 글

  function promptFor(q) {
    if (isGuided(q)) return '빈칸을 차례로 채워 보세요';
    return '그림을 살펴보고 답을 써 보세요';
  }

  var HINTS = {
    grid: '작은 정사각형이 한 줄에 몇 개씩 놓였는지 먼저 찾아요. 가장 큰 정사각형의 한 변은 작은 정사각형 몇 개의 길이예요.',
    fold: '접힌 삼각형을 펴면 정사각형의 반이에요. 그래서 ㄴㅂ은 종이의 세로와 같아요. 남은 ㅂㄷ은 가로에서 그만큼 빼요.',
    cut: '직사각형의 긴 변은 짧은 변 몇 개와 같을까요? 둘레를 짧은 변 몇 개로 세어 봐요.',
    wire: '철사의 길이는 정사각형의 둘레와 같아요. 직사각형에서 가로 + 세로는 둘레의 반이에요. 그다음 합과 차로 두 변을 구해요.',
    tiles: '가장 작은 정사각형의 한 변을 ★이라 하고, 다른 정사각형의 한 변을 ★ 몇 개로 나타내 봐요.',
    chain: '겹친 곳은 변의 가운데에서 만나요. 굵은 선을 한 변의 반짜리 조각으로 세어 봐요.'
  };

  function hintFor(q) { return HINTS[q.kind]; }

  /** 틀린 답에 붙는 설명 {head, body} */
  function tipFor(q, value, res) {
    return { head: S.mistakeText(q, res.mistake), body: '' };
  }

  function answerText(q) {
    return q.kind === 'wire' ? '가로 ' + q.answer.w + ' cm, 세로 ' + q.answer.h + ' cm' : q.ans + ' cm';
  }

  // ------------------------------------------------------------------ 그림

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs, parent) {
    var node = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(node);
    return node;
  }

  function text(svg, x, y, str, cls) {
    var t = svgEl('text', { x: x.toFixed(1), y: y.toFixed(1), dy: '0.35em', class: cls || 'lab' }, svg);
    t.textContent = str;
    return t;
  }

  function rect(svg, x, y, w, h, cls) {
    return svgEl('rect', { x: x.toFixed(1), y: y.toFixed(1), width: w.toFixed(1), height: h.toFixed(1), class: cls }, svg);
  }

  function poly(svg, pts, cls) {
    return svgEl('polygon', { points: pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '), class: cls }, svg);
  }

  function arrow(svg, x, y) {
    svgEl('path', { d: 'M' + x + ' ' + (y - 4) + 'h14v-5l9 9-9 9v-5h-14z', class: 'arrow' }, svg);
  }

  function newSvg(w, h, label) {
    var svg = svgEl('svg', { viewBox: '0 0 ' + w + ' ' + h, width: w, height: h, class: 'figure', role: 'img' });
    svg.setAttribute('aria-label', label);
    return svg;
  }

  function drawGrid(q) {
    var c = Math.min(30, Math.floor(260 / Math.max(q.m, q.n)));
    var pad = 22;
    var svg = newSvg(q.m * c + pad * 2, q.n * c + pad * 2, '작은 정사각형 가로 ' + q.m + '개, 세로 ' + q.n + '개');
    for (var i = 0; i < q.m; i++) for (var j = 0; j < q.n; j++) rect(svg, pad + i * c, pad + j * c, c, c, 'cell');
    rect(svg, pad, pad, q.k * c, q.k * c, 'pick');
    text(svg, pad + c / 2, pad + q.n * c + 12, q.s + ' cm', 'lab small');
    text(svg, pad + q.k * c / 2, pad - 11, q.side + ' cm', 'lab good');
    return svg;
  }

  function drawFold(q, reveal) {
    var u = Math.min(16, 150 / q.W);
    var W = q.W * u, H = q.H * u, h = q.H * u;
    var x0 = 40, y0 = 14, gap = 56;
    var x1 = x0 + W + gap;
    var svg = newSvg(x1 + W + 30, H + 46, '가로 ' + q.W + ' cm, 세로 ' + q.H + ' cm인 직사각형 종이의 왼쪽 위 귀퉁이를 접은 모양');
    rect(svg, x0, y0, W, H, 'paper');
    text(svg, x0 - 6, y0 + H / 2, q.H + ' cm', 'lab end');
    text(svg, x0 + W / 2, y0 + H + 14, q.W + ' cm', 'lab');
    arrow(svg, x0 + W + 16, y0 + H / 2);
    // 접은 뒤: ㄱ(x1, y0) ㄴ(x1, y0+H) ㅁ(x1+h, y0) ㅂ(x1+h, y0+H) ㄷ(x1+W, y0+H) ㄹ(x1+W, y0)
    svgEl('path', { d: 'M' + x1 + ' ' + (y0 + H) + 'V' + y0 + 'H' + (x1 + h), class: 'dash' }, svg);
    poly(svg, [[x1, y0 + H], [x1 + h, y0 + H], [x1 + h, y0]], 'flap');
    rect(svg, x1 + h, y0, W - h, H, 'paper');
    var L = [['ㄱ', x1 - 8, y0 - 6], ['ㄴ', x1 - 8, y0 + H + 8], ['ㅁ', x1 + h, y0 - 8], ['ㅂ', x1 + h, y0 + H + 10],
      ['ㄷ', x1 + W + 9, y0 + H + 6], ['ㄹ', x1 + W + 9, y0 - 4]];
    L.forEach(function (l) { text(svg, l[1], l[2], l[0], 'mark'); });
    if (reveal) {
      text(svg, x1 + h / 2, y0 + H + 24, q.H + ' cm', 'lab good');
      text(svg, x1 + h + (W - h) / 2, y0 + H + 24, q.w + ' cm', 'lab good');
      text(svg, x1 + W + 8, y0 + H / 2, q.H + ' cm', 'lab good start');
    }
    return svg;
  }

  function drawCut(q, reveal) {
    var S2 = 120, x0 = 30, y0 = 18, gap = 56;
    var k = q.pieces, pw = S2 / k;
    var x1 = x0 + S2 + gap;
    var svg = newSvg(x1 + S2 + (k - 1) * 10 + 52, S2 + 46, '정사각형을 똑같은 직사각형 ' + k + '개로 자른 모양');
    rect(svg, x0, y0, S2, S2, 'shape');
    for (var i = 1; i < k; i++) svgEl('line', { x1: x0 + i * pw, y1: y0, x2: x0 + i * pw, y2: y0 + S2, class: 'dash' }, svg);
    arrow(svg, x0 + S2 + 16, y0 + S2 / 2);
    for (var j = 0; j < k; j++) rect(svg, x1 + j * (pw + 10), y0, pw, S2, 'shape');
    if (reveal) {
      text(svg, x1 + pw / 2, y0 + S2 + 14, q.a + ' cm', 'lab good');
      text(svg, x1 + k * pw + (k - 1) * 10 + 6, y0 + S2 / 2, q.side + ' cm', 'lab good start');
      text(svg, x0 + S2 / 2, y0 + S2 + 14, q.side + ' cm', 'lab good');
    }
    return svg;
  }

  function drawWire(q, reveal) {
    var w = q.answer.w, h = q.answer.h;
    var u = Math.min(9, 120 / Math.max(w, h, q.sq));
    var x0 = 50, y0 = 16, gap = 70;
    var x1 = x0 + w * u + gap;
    var H = Math.max(h, q.sq) * u;
    var svg = newSvg(x1 + q.sq * u + 30, H + 48, '철사로 만든 직사각형과, 그 철사를 펴서 만든 한 변 ' + q.sq + ' cm 정사각형');
    rect(svg, x0, y0, w * u, h * u, 'wire');
    text(svg, x0 + w * u / 2, y0 + h * u + 14, reveal ? w + ' cm' : '가로', reveal ? 'lab good' : 'lab');
    text(svg, x0 - 6, y0 + h * u / 2, reveal ? h + ' cm' : '세로', reveal ? 'lab good end' : 'lab end');
    arrow(svg, x0 + w * u + 22, y0 + H / 2);
    rect(svg, x1, y0, q.sq * u, q.sq * u, 'wire');
    text(svg, x1 + q.sq * u / 2, y0 + q.sq * u + 14, q.sq + ' cm', 'lab');
    return svg;
  }

  function drawTiles(q, reveal) {
    var u = 34, pad = 22;
    var svg = newSvg(8 * u + pad * 2, 5 * u + pad + 10, '여러 크기의 정사각형을 이어 붙여 만든 직사각형');
    Object.keys(S.TILES).forEach(function (key) {
      var t = S.TILES[key];
      rect(svg, pad + t[0] * u, pad + t[1] * u, t[2] * u, t[2] * u, 'shape');
      if (reveal) text(svg, pad + (t[0] + t[2] / 2) * u, pad + (t[1] + t[2] / 2) * u, t[2] * q.t + '', 'lab good');
    });
    var L = S.TILES[q.which];
    text(svg, pad + (L[0] + L[2] / 2) * u, pad - 11, q.label + ' cm', 'lab');
    return svg;
  }

  function drawChain(q, reveal) {
    var edges = S.chainEdges(q.k, q.s);
    var unitsW = Math.SQRT2 * (q.s + (q.k - 1) * q.s / 2);
    var sc = Math.min(300 / unitsW, 120 / (Math.SQRT2 * q.s));
    var pad = 24;
    var hgt = Math.SQRT2 * q.s * sc;
    function xy(p) { return [pad + (p[0] + p[1]) / Math.SQRT2 * sc, pad + hgt / 2 + (p[0] - p[1]) / Math.SQRT2 * sc]; }
    var svg = newSvg(unitsW * sc + pad * 2, hgt + pad * 2, '크기가 같은 정사각형 ' + q.k + '개를 반씩 겹쳐 놓은 모양');
    edges.filter(function (e) { return !e.bold; }).forEach(function (e) {
      var a = xy(e.a), b = xy(e.b);
      svgEl('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'dash' }, svg);
    });
    edges.filter(function (e) { return e.bold; }).forEach(function (e) {
      var a = xy(e.a), b = xy(e.b);
      svgEl('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: reveal ? 'bold is-good' : 'bold' }, svg);
    });
    if (q.ask === 'P' || reveal) {
      // 첫 정사각형의 왼쪽 위 변 (0,0)→(0,s)
      var m = xy([0, q.s / 2]);
      text(svg, m[0] - 8, m[1] - 10, q.s + ' cm', reveal && q.ask === 's' ? 'lab good end' : 'lab end');
    }
    return svg;
  }

  /** 문제 그림. grid 는 그림이 답을 알려 주니 풀이 때만 */
  function renderExpr(q, reveal) {
    var box = el.expr;
    box.innerHTML = '';
    var svg = null;
    switch (q.kind) {
      case 'grid': svg = reveal ? drawGrid(q) : null; break;
      case 'fold': svg = drawFold(q, reveal); break;
      case 'cut': svg = drawCut(q, reveal); break;
      case 'wire': svg = drawWire(q, reveal); break;
      case 'tiles': svg = drawTiles(q, reveal); break;
      default: svg = drawChain(q, reveal);
    }
    box.hidden = !svg;
    if (svg) box.appendChild(svg);
  }

  function renderStrip() { el.strip.hidden = true; }

  // ------------------------------------------------------------------ 화면

  function renderStages() {
    el.levelGroup.innerHTML = '';
    STAGES.forEach(function (st) {
      var b = document.createElement('button');
      b.type = 'button';
      b.dataset.stage = st.id;
      el.levelGroup.appendChild(b);
    });
    syncStages();
  }

  function syncStages() {
    Array.prototype.forEach.call(el.levelGroup.children, function (b, i) {
      var st = STAGES[i];
      var times = state.done[st.id] || 0;
      var done = times > 0;
      b.textContent = '';
      if (done) {
        var mark = document.createElement('span');
        mark.className = 'stage-done';
        mark.textContent = times > 1 ? '✓×' + times : '✓';
        mark.setAttribute('aria-hidden', 'true');
        b.appendChild(mark);
      }
      b.appendChild(document.createTextNode(st.label));
      b.classList.toggle('is-done', done);
      b.setAttribute('aria-label', st.label + (done ? ', ' + times + '번 완료' : ''));
      b.setAttribute('aria-pressed', String(st.id === state.stageId));
      b.title = st.hint + (done ? ' · ' + times + '번 완료' : ' · ' + DONE_STREAK + '연속 정답이면 완료');
    });
    el.levelHint.textContent = stageHintText();
  }

  function syncToggles() {
    Array.prototype.forEach.call(el.modeGroup.children, function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode));
    });
    Array.prototype.forEach.call(el.stepsGroup.children, function (b) {
      b.setAttribute('aria-pressed', String((b.dataset.steps === 'on') === !!state.steps));
    });
    syncStages();
    el.btnSound.setAttribute('aria-pressed', String(state.sound));
    el.btnSound.textContent = state.sound ? '🔊' : '🔇';
  }

  function renderStats() {
    el.statScore.textContent = String(state.score);
    el.statStreak.textContent = state.streak > 0 ? state.streak + ' 🔥' : '0';
    el.statAccuracy.textContent = state.asked
      ? Math.round((state.correct / state.asked) * 100) + '%'
      : '—';
    el.levelHint.textContent = stageHintText();

    if (state.mode === 'challenge') {
      var left = state.phase === 'over' ? 0 : Math.max(0, Math.ceil((state.endsAt - Date.now()) / 1000));
      el.statRightLabel.textContent = '남은 시간';
      el.statRight.textContent = left + '초';
      el.statRightTile.classList.toggle('is-low', left <= 10);
    } else {
      el.statRightLabel.textContent = '최고 연속';
      el.statRight.textContent = String(state.best.streak);
      el.statRightTile.classList.remove('is-low');
    }
  }

  function setMsg(cls, msg) {
    el.fieldLines.classList.remove('is-good', 'is-bad');
    if (cls) el.fieldLines.classList.add(cls);
    el.msgLines.textContent = msg || '';
  }

  function span(cls, text, parent) {
    var s = document.createElement('span');
    s.className = cls;
    s.textContent = text;
    if (parent) parent.appendChild(s);
    return s;
  }

  /** 문장 속 수를 강조해 그린다 */
  function renderStory(q) {
    el.story.innerHTML = '';
    S.questionText(q).split(/(\d+)/).forEach(function (part, i) {
      if (i % 2) span('num', part, el.story);
      else if (part) el.story.appendChild(document.createTextNode(part));
    });
  }

  function buildLines(q) {
    el.eqLines.innerHTML = '';
    inputs = [];
    S.lines(q, state.steps).forEach(function (line) {
      var row = document.createElement('div');
      var label = '';
      row.className = 'eq-line';
      line.forEach(function (t) {
        if (typeof t === 'string') {
          label = t;
          // 「 = 」 마디마다 끊기지 않는 덩어리로
          var text = span('eq-text', '', row);
          t.split(' = ').forEach(function (part, i, parts) {
            if (!part) {
              if (i < parts.length - 1) { span('eq-part', '=', text); text.appendChild(document.createTextNode(' ')); }
              return;
            }
            span('eq-part', part + (i < parts.length - 1 ? ' =' : ''), text);
            if (i < parts.length - 1) text.appendChild(document.createTextNode(' '));
          });
          return;
        }
        var box = span('in-box', '', row);
        var input = document.createElement('input');
        input.type = 'text';
        input.inputMode = 'numeric';
        input.maxLength = 6;
        input.spellcheck = false;
        input.setAttribute('aria-label', label.replace(/[:?]\s*$/, '').trim() || '답');
        box.appendChild(input);
        if (t.unit) span('u', t.unit, box);
        inputs.push({ key: t.input, input: input });
      });
      el.eqLines.appendChild(row);
    });
  }

  function renderQuestion() {
    var q = state.q;
    state.hint = false;
    el.prompt.textContent = promptFor(q);
    el.story.hidden = false;
    renderStory(q);
    renderExpr(q, false);
    renderStrip();
    buildLines(q);
    el.labelLines.textContent = isGuided(q) ? '풀이' : '답';
    setMsg(null, '');

    el.hintText.hidden = true;
    el.feedback.hidden = true;
    el.feedback.innerHTML = '';
    el.btnSubmit.textContent = '확인';
    el.btnHint.disabled = false;
    el.btnHint.setAttribute('aria-pressed', 'false');
    el.btnSkip.disabled = false;
    state.phase = 'answer';
    focusAnswer();
  }

  function focusAnswer() {
    if (coarsePointer || !inputs.length) return;
    var empty = inputs.filter(function (t) { return !t.input.value; })[0] || inputs[0];
    empty.input.focus({ preventScroll: true });
  }

  function renderFeedback(q, value, res, gained, doneStage) {
    var fb = el.feedback;
    fb.innerHTML = '';
    renderExpr(q, true);

    var verdict = document.createElement('div');
    verdict.className = 'verdict ' + (res.correct ? 'good' : 'bad');
    verdict.appendChild(document.createTextNode(
      res.correct ? '정답이에요! 🎉' : value === null ? '정답을 확인해 보세요' : '아쉬워요'));
    if (res.correct && gained > 0) span('score-delta', '+' + gained + '점', verdict);
    fb.appendChild(verdict);

    if (doneStage) {
      var mark = document.createElement('div');
      mark.className = 'unlock';
      var times = state.done[doneStage.id];
      var next = nextUndone(stageIndex(doneStage.id));
      mark.textContent = '✅ ' + DONE_STREAK + '연속 정답! 「' + doneStage.label + '」 단계 ' + (times > 1 ? times + '번째 ' : '') + '완료' +
        (times > 1 ? '' : next ? ' — 다음은 「' + next.label + '」' : ' — 모든 단계를 완료했어요 🏆');
      fb.appendChild(mark);
    }

    var line = document.createElement('div');
    line.className = 'answer-line';
    S.solutionLines(q).forEach(function (s, i) {
      if (i) line.appendChild(document.createElement('br'));
      line.appendChild(document.createTextNode(s));
    });
    line.appendChild(document.createElement('br'));
    line.appendChild(document.createTextNode('정답: '));
    var b = document.createElement('b');
    b.textContent = answerText(q);
    line.appendChild(b);
    fb.appendChild(line);

    if (!res.correct && value !== null) {
      var tp = tipFor(q, value, res);
      var tip = document.createElement('div');
      tip.className = 'tip';
      var head = document.createElement('b');
      head.textContent = tp.head;
      tip.appendChild(head);
      tip.appendChild(document.createTextNode(' ' + tp.body));
      fb.appendChild(tip);
    }
    fb.hidden = false;
  }

  // ------------------------------------------------------------------ 진행

  function newQuestion() {
    state.q = nextQuestion();
    el.result.hidden = true;
    el.form.hidden = false;
    el.prompt.hidden = false;
    renderQuestion();
    renderStats();
  }

  /** 입력을 읽는다. 빈칸이나 숫자 아닌 칸이 있으면 알려 주고 null */
  function readAnswer() {
    var value = {};
    for (var i = 0; i < inputs.length; i++) {
      var r = S.parseNum(inputs[i].input.value);
      if (r.error) {
        setMsg('is-bad', r.error === 'empty' ? '빈칸을 모두 채워 주세요.' : '숫자로 써 주세요.');
        inputs[i].input.focus();
        return null;
      }
      value[inputs[i].key] = r.value;
    }
    return value;
  }

  function trySubmit() {
    var value = readAnswer();
    if (value !== null) submitAnswer(value);
  }

  /** 채점하고 풀이를 보여 준다. value 가 null 이면 '모르겠어요'. */
  function submitAnswer(value) {
    if (state.phase !== 'answer') return;
    var q = state.q;
    var res = value === null ? { correct: false, ok: {}, mistake: null } : S.grade(q, value, state.steps);

    state.asked++;
    var gained = 0;
    var doneStage = null;
    if (res.correct) {
      state.correct++;
      state.streak++;
      gained = POINTS[q.kind] + Math.min(state.streak - 1, 5) * 2;
      state.score += gained;
      if (state.streak > state.best.streak) state.best.streak = state.streak;

      // 이 단계에서 DONE_STREAK 연속일 때마다 완료 횟수를 하나 올린다
      if (state.streak % DONE_STREAK === 0) {
        state.done[state.stageId] = (state.done[state.stageId] || 0) + 1;
        doneStage = STAGES[stageIndex(state.stageId)];
        syncStages();
      }
      savePrefs();
    } else {
      state.streak = 0;
    }

    state.phase = 'reveal';
    beep(doneStage ? 'complete' : res.correct ? 'good' : 'bad');
    inputs.forEach(function (t) {
      t.input.disabled = true;
      t.input.classList.add(res.ok[t.key] ? 'is-good' : 'is-bad');
    });
    setMsg(null, '');

    el.hintText.hidden = true;
    el.btnHint.setAttribute('aria-pressed', 'false');
    state.hint = false;

    renderFeedback(q, value, res, gained, doneStage);
    el.btnSubmit.textContent = '다음 문제 →';
    el.btnHint.disabled = true;
    el.btnSkip.disabled = true;
    renderStats();
    el.btnSubmit.focus({ preventScroll: true });
  }

  function toggleHint() {
    if (state.phase !== 'answer') return;
    state.hint = !state.hint;
    el.btnHint.setAttribute('aria-pressed', String(state.hint));
    el.hintText.hidden = !state.hint;
    if (state.hint) el.hintText.textContent = hintFor(state.q);
    focusAnswer();
  }

  function advance() {
    if (state.mode === 'challenge' && Date.now() >= state.endsAt) {
      finishChallenge();
      return;
    }
    newQuestion();
  }

  // ------------------------------------------------------------------ 도전 모드

  function startRound() {
    stopTimer();
    state.score = 0;
    state.streak = 0;
    state.asked = 0;
    state.correct = 0;
    state.phase = 'answer';
    state.lastSig = null;
    if (state.mode === 'challenge') {
      state.endsAt = Date.now() + CHALLENGE_SECONDS * 1000;
      state.timerId = setInterval(onTick, 200);
    }
    newQuestion();
  }

  function onTick() {
    if (state.mode !== 'challenge') { stopTimer(); return; }
    renderStats();
    if (Date.now() >= state.endsAt && state.phase !== 'reveal') finishChallenge();
  }

  function stopTimer() {
    if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
  }

  function finishChallenge() {
    stopTimer();
    state.phase = 'over';
    beep('done');

    var isBest = state.score > state.best.challenge;
    if (isBest) { state.best.challenge = state.score; savePrefs(); }

    el.form.hidden = true;
    el.feedback.hidden = true;
    el.story.hidden = true;
    el.expr.hidden = true;
    el.hintText.hidden = true;
    el.prompt.hidden = true;
    el.resultTitle.textContent = isBest ? '신기록! 🎉' : '시간 종료!';
    el.resultScore.textContent = String(state.score);
    el.resultDetail.textContent =
      '정답 ' + state.correct + ' / ' + state.asked +
      ' · 정확도 ' + (state.asked ? Math.round((state.correct / state.asked) * 100) : 0) + '%' +
      ' · 최고 기록 ' + state.best.challenge + '점';
    el.result.hidden = false;
    renderStats();
    el.btnRestart.focus();
  }

  // ------------------------------------------------------------------ 이벤트

  function bind() {
    el.modeGroup.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-mode]');
      if (!b || b.dataset.mode === state.mode) return;
      state.mode = b.dataset.mode;
      savePrefs();
      syncToggles();
      startRound();
    });

    el.levelGroup.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-stage]');
      if (!b || b.dataset.stage === state.stageId) return;
      state.stageId = b.dataset.stage;
      savePrefs();
      syncToggles();
      startRound();
    });

    el.stepsGroup.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-steps]');
      if (!b || (b.dataset.steps === 'on') === !!state.steps) return;
      state.steps = b.dataset.steps === 'on';
      savePrefs();
      syncToggles();
      if (state.phase === 'answer') renderQuestion();
    });

    el.btnSound.addEventListener('click', function () {
      state.sound = !state.sound;
      savePrefs();
      syncToggles();
      if (state.sound) beep('done');
    });

    el.btnGuide.addEventListener('click', function () {
      var open = el.guide.hidden;
      el.guide.hidden = !open;
      el.btnGuide.setAttribute('aria-pressed', String(open));
    });

    el.form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (state.phase === 'answer') trySubmit();
      else if (state.phase === 'reveal') advance();
    });

    el.eqLines.addEventListener('input', function () {
      if (state.phase === 'answer') setMsg(null, '');
    });

    el.btnHint.addEventListener('click', toggleHint);
    el.btnSkip.addEventListener('click', function () { submitAnswer(null); });
    el.btnRestart.addEventListener('click', startRound);

    // Enter 는 여기서 한 번만 처리한다. 입력칸의 암묵적 제출과 겹치면 한 번에 두 단계가 넘어간다.
    // 칸이 여럿이면 비어 있는 다음 칸으로 넘어가고, 다 찼으면 확인한다.
    document.addEventListener('keydown', function (e) {
      if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key !== 'Enter') return;
      var tag = e.target.tagName;
      if (tag === 'BUTTON' || tag === 'A' || state.phase === 'over') return;
      e.preventDefault();
      if (state.phase === 'reveal') { advance(); return; }
      var at = -1;
      inputs.forEach(function (t, k) { if (t.input === e.target) at = k; });
      if (at >= 0 && e.target.value) {
        var rest = inputs.slice(at + 1).concat(inputs.slice(0, at)).filter(function (t) { return !t.input.value; })[0];
        if (rest) { rest.input.focus(); return; }
      }
      trySubmit();
    });
  }

  // ------------------------------------------------------------------ 시작

  function cache() {
    var ids = {
      modeGroup: 'mode-group', stepsGroup: 'steps-group', levelGroup: 'level-group', levelHint: 'level-hint',
      guide: 'guide', btnGuide: 'btn-guide', btnSound: 'btn-sound',
      statScore: 'stat-score', statStreak: 'stat-streak', statAccuracy: 'stat-accuracy',
      statRight: 'stat-right', statRightLabel: 'stat-right-label', statRightTile: 'stat-right-tile',
      prompt: 'prompt', story: 'story', expr: 'expr', strip: 'strip', hintText: 'hint-text',
      form: 'answer-form', feedback: 'feedback',
      fieldLines: 'field-lines', eqLines: 'eq-lines', labelLines: 'label-lines', msgLines: 'msg-lines',
      btnSubmit: 'btn-submit', btnHint: 'btn-hint', btnSkip: 'btn-skip',
      result: 'result', resultTitle: 'result-title', resultScore: 'result-score',
      resultDetail: 'result-detail', btnRestart: 'btn-restart'
    };
    Object.keys(ids).forEach(function (k) { el[k] = document.getElementById(ids[k]); });
  }

  loadPrefs();
  cache();
  renderStages();
  syncToggles();
  bind();
  startRound();
})();
