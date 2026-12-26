/* 겹쳐진 사각형 게임 */
(function () {
  'use strict';

  var S = window.Overlap;
  var STORE_KEY = 'overlap-game/v2';
  var OLD_KEY = 'overlap-game/v1';   // 단계를 차례로 열던 때의 기록. v2가 없을 때 한 번 옮겨 온다.
  var CHALLENGE_SECONDS = 90;
  var DONE_STREAK = 3;   // 한 단계에서 이만큼 연속으로 맞히면 그 단계에 완료 표시(✓)를 단다

  var STAGES = [
    { id: 'sguided', label: '㉯의 한 변 차례로', hint: '둘레로 ㉮의 세로 → 겹쳐진 부분의 세로 → ㉯의 한 변' },
    { id: 'side', label: '㉯의 한 변', hint: '㉮의 둘레가 32 cm, 가로가 10 cm일 때 정사각형 ㉯의 한 변은?' },
    { id: 'hguided', label: '㉮의 세로 차례로', hint: '㉯의 한 변 → 겹쳐진 부분의 가로 → ㉮의 가로 → ㉮의 세로' },
    { id: 'height', label: '㉮의 세로', hint: '㉮의 둘레가 28 cm, ㉯의 둘레가 16 cm일 때 직사각형 ㉮의 세로는?' },
    { id: 'tguided', label: '삼각형 차례로', hint: '삼각형의 나머지 한 변 → ㉯의 한 변 → ㉮의 가로 → 둘레' },
    { id: 'tilt', label: '삼각형', hint: '겹친 삼각형의 세 변의 합이 12 cm — 가로가 세로의 2배인 ㉮의 둘레는?' },
    { id: 'mix', label: '혼합', hint: '모든 문제 무작위 — 실전 연습' }
  ];

  // 문제 종류마다 기본 점수. 여기에 연속 보너스가 붙는다.
  var POINTS = { sguided: 14, side: 18, hguided: 16, height: 22, tguided: 16, tilt: 22 };

  var KEY_NAMES = {
    twoH: '□ + □', H: '㉮의 세로', h: '겹쳐진 부분의 세로', S: '㉯의 한 변',
    w: '겹쳐진 부분의 가로', W: '㉮의 가로', x: '삼각형의 나머지 한 변'
  };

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
    timerId: null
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
      ['mode', 'stageId', 'sound'].forEach(function (k) {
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
        mode: state.mode, stageId: state.stageId,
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

  /** 글이 같아도 그림의 길이가 다르면 다른 문제 */
  function signature(q) {
    return q.kind + ':' + S.questionText(q) + ':' +
      [q.W, q.H, q.a, q.b, q.c, q.d, q.g, q.r, q.o, q.flip.x, q.flip.y].join();
  }

  function nextQuestion() {
    // 학습지가 있는 단계의 첫 문제는 학습지 그대로
    if (state.lastSig === null && state.stageId !== 'mix') {
      var w = S.worksheet(state.stageId);
      if (w) {
        state.lastSig = signature(w);
        return w;
      }
    }
    var q = S.generate(kindForStage());
    if (signature(q) === state.lastSig) q = S.generate(q.kind);
    state.lastSig = signature(q);
    return q;
  }

  // ------------------------------------------------------------------ 글

  function promptFor(q) {
    if (S.isGuided(q)) return '그림을 보고 빈칸을 차례로 채워 보세요';
    return '그림을 보고 답을 써 보세요';
  }

  function hintFor(q) {
    if (q.fam === 'S') {
      return '㉮의 둘레는 가로 + 세로 + 가로 + 세로예요. 둘레에서 가로 ' + q.W + ' cm를 두 번 빼면 세로 두 개가 남아요. ' +
        '그림에서 ㉮의 세로 = ' + q.a + ' cm + 겹쳐진 부분의 세로, ㉯의 한 변 = 겹쳐진 부분의 세로 + ' + q.b + ' cm예요.';
    }
    if (q.fam === 'H') {
      return '정사각형은 네 변의 길이가 같아요. 한 변을 네 번 더하면 ㉯의 둘레 ' + q.Q + ' cm예요. ' +
        '그림에서 ㉯의 한 변 = 겹쳐진 부분의 가로 + ' + q.c + ' cm, ㉮의 가로 = ' + q.d + ' cm + 겹쳐진 부분의 가로예요. ' +
        '가로를 구하면 둘레에서 가로를 두 번 빼서 세로 두 개를 구해요.';
    }
    return '삼각형의 세 변의 합 ' + q.T + ' cm에서 그림의 두 변 ' + q.g + ' cm, ' + q.r + ' cm를 빼면 나머지 한 변이에요. ' +
      '나머지 한 변과 ㉮ 밖으로 나온 ' + q.o + ' cm가 한 줄로 이어져 ㉯의 한 변이 되고, 그게 ㉮의 세로예요. ' +
      '가로는 세로의 ' + q.m + '배, 둘레는 세로 + 가로 + 세로 + 가로.';
  }

  /** 틀린 답에 붙는 한 줄 설명. 풀이는 바로 위에 있으니 되풀이하지 않는다 */
  function tipFor(q, res) {
    var heads = {
      // 세로 두 개 구하기 (S·H 공통)
      gaveOne: '이 칸은 □ + □ — 세로 두 개예요.',
      oneWidth: '둘레에는 가로가 두 번 들어 있어요. 가로를 두 번 빼요.',
      halfOnly: '둘레의 반은 가로 + 세로예요. 둘레에서 가로를 두 번 빼야 □ + □예요.',
      notHalved: '세로 두 개(□ + □)를 세로 하나로 썼어요. 반으로 나눠요.',
      forgotWidth: '둘레의 반(가로 + 세로)을 세로로 썼어요. 둘레에서 가로를 두 번 빼요.',
      // ㉯의 한 변 (S)
      addedTop: '겹쳐진 부분의 세로는 ㉮의 세로보다 짧아요. ' + q.a + ' cm를 빼요.',
      gaveTop: '그건 ㉯ 밖의 길이예요. 겹쳐진 부분의 세로 = ㉮의 세로 − ' + q.a + ' cm.',
      gaveHeight: '그건 ㉮의 세로예요. 겹쳐진 부분의 세로를 구해 ㉯의 한 변까지 가요.',
      gaveOverlap: '그건 겹쳐진 부분의 세로예요. ' + q.b + ' cm를 더하면 ㉯의 한 변이에요.',
      addedLabels: q.a + ' cm와 ' + q.b + ' cm만 더하면 겹쳐진 부분이 빠져요. ㉯의 한 변 = 겹쳐진 부분의 세로 + ' + q.b + ' cm.',
      forgotTop: '㉮의 세로에는 ㉯ 밖의 ' + q.a + ' cm도 들어 있어요. 빼고 나서 ' + q.b + ' cm를 더해요.',
      usedWidth: '㉮의 가로가 아니라 세로에서 ' + q.a + ' cm를 빼요.',
      // ㉮의 세로 (H)
      squareHalved: '정사각형은 변이 네 개예요. 한 변을 네 번 더해 ' + q.Q + ' cm가 되는 수를 찾아요.',
      squarePerimeter: q.fam === 'T' ? '그건 정사각형 ㉯의 둘레예요. 묻는 건 직사각형 ㉮의 둘레.'
        : '그건 ㉯의 둘레예요. 한 변은 네 번 더해 ' + q.Q + ' cm가 되는 수예요.',
      addedRight: q.c + ' cm는 ㉮ 밖으로 나온 부분이에요. ㉯의 한 변에서 빼야 겹쳐진 부분의 가로예요.',
      forgotRight: '㉯의 한 변에는 ㉮ 밖의 ' + q.c + ' cm도 들어 있어요. 빼야 겹쳐진 부분의 가로예요.',
      forgotOverlap: '㉮의 가로는 ' + q.d + ' cm에 겹쳐진 부분의 가로까지 더한 길이예요.',
      gaveWidth: q.fam === 'T' ? '그건 ㉮의 가로예요. 둘레는 세로 + 가로 + 세로 + 가로.'
        : '그건 ㉮의 가로예요. 둘레에서 가로를 두 번 빼서 세로를 구해요.',
      gaveSquare: '그건 ㉯의 한 변이에요. ㉮의 가로를 먼저 구해요.',
      // 기울어진 ㉯ (T)
      oneSide: '세 변의 합에서 그림의 두 변을 모두 빼요.',
      forgotOuter: '㉯의 한 변은 삼각형의 나머지 한 변에 ㉮ 밖으로 나온 ' + q.o + ' cm까지 더한 길이예요.',
      wrongLeg: q.o + ' cm와 한 줄로 이어진 변은 그림에 길이가 없는 나머지 한 변이에요.',
      usedHyp: q.r + ' cm는 ㉮의 변 위에 있어요. ㉯의 변은 나머지 한 변과 ' + q.o + ' cm로 이루어져요.',
      plusNotTimes: '가로는 세로의 ' + q.m + '배 — 세로를 ' + q.m + '번 더해요.',
      gaveSide: '그건 ㉯의 한 변, 곧 ㉮의 세로예요. 가로를 구해 둘레까지 가요.',
      halfPerimeter: '세로와 가로를 한 번씩만 더했어요. 둘레에는 두 번씩 들어가요.',
      calc: '방법은 맞아요. 덧셈과 뺄셈을 다시 살펴보세요.'
    };
    var fallback = q.fam === 'S' ? '그림에서 ㉮의 세로와 ㉯의 한 변이 어떤 길이로 이루어졌는지 살펴보세요.'
      : q.fam === 'H' ? '㉯의 한 변 → 겹쳐진 부분의 가로 → ㉮의 가로 → ㉮의 세로 차례로 구해 보세요.'
        : '나머지 한 변 → ㉯의 한 변(= ㉮의 세로) → ㉮의 가로 → 둘레 차례로 구해 보세요.';
    return heads[res.mistake] || fallback;
  }

  // ------------------------------------------------------------------ 그림

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs, parent) {
    var n = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(n);
    return n;
  }

  function pointsAttr(poly) {
    return poly.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
  }

  /**
   * ㉮ ㉯ 와 겹쳐진 부분, 길이 표시. 그림에 주는 길이는 점선 곡선, 묻는 길이는 색 곡선(? cm),
   * reveal 이면 답과 구한 길이(초록)를 쓴다.
   */
  function drawFigure(q, reveal) {
    var f = S.figure(q, reveal);
    var vb = f.viewBox;
    var svg = svgEl('svg', { viewBox: vb.join(' '), width: vb[2], height: vb[3], class: 'figure', role: 'img' });
    svg.setAttribute('aria-label', S.ariaLabel(q));
    // 칠한 겹친 부분을 먼저, 그 위에 두 도형의 선
    svgEl('polygon', { points: pointsAttr(f.polys.O), class: 'ov ov-' + q.fam }, svg);
    svgEl('polygon', { points: pointsAttr(f.polys.A), class: 'shape' }, svg);
    svgEl('polygon', { points: pointsAttr(f.polys.B), class: 'shape' }, svg);
    f.dims.forEach(function (d) {
      var cls = d.role === 'ask' ? (reveal ? 'shown' : 'asked') : d.role;
      svgEl('path', { d: d.d, class: 'arc ' + cls }, svg);
      if (d.leader) {
        svgEl('line', { x1: d.leader[0], y1: d.leader[1], x2: d.leader[2], y2: d.leader[3], class: 'leader ' + cls }, svg);
      }
      var L = d.label;
      svgEl('rect', { x: L.x.toFixed(1), y: L.y.toFixed(1), width: L.w.toFixed(1), height: L.h.toFixed(1), rx: 7, class: 'lab-bg ' + cls }, svg);
      var t = svgEl('text', { x: L.cx.toFixed(1), y: L.cy.toFixed(1), dy: '0.35em', class: 'lab ' + cls }, svg);
      t.textContent = d.text;
    });
    f.marks.forEach(function (m) {
      var t = svgEl('text', { x: m.x.toFixed(1), y: m.y.toFixed(1), dy: '0.35em', class: 'mark' }, svg);
      t.textContent = m.text;
    });
    return svg;
  }

  function renderFigure(reveal) {
    el.figure.innerHTML = '';
    el.figure.appendChild(drawFigure(state.q, reveal));
  }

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

  function keyName(q, key) {
    if (key === 'ans') return q.fam === 'S' ? '㉯의 한 변' : q.fam === 'H' ? '㉮의 세로' : '㉮의 둘레';
    return KEY_NAMES[key] || key;
  }

  function buildLines(q) {
    el.eqLines.innerHTML = '';
    inputs = [];
    S.lines(q).forEach(function (line) {
      var row = document.createElement('div');
      var note = line.every(function (t) { return typeof t === 'string'; });
      row.className = 'eq-line' + (note ? ' is-note' : '');
      if (note) {
        // 안내 줄은 보통 글처럼 낱말 사이에서 줄을 바꾼다
        span('note-text', line.join(''), row);
        el.eqLines.appendChild(row);
        return;
      }
      line.forEach(function (t) {
        if (typeof t === 'string') {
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
        input.setAttribute('aria-label', keyName(q, t.input));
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
    el.figure.hidden = false;
    renderFigure(false);
    buildLines(q);
    el.labelLines.textContent = S.isGuided(q) ? '풀이' : '답';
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
    renderFigure(true);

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
    b.textContent = q.ans + ' cm';
    line.appendChild(b);
    fb.appendChild(line);

    if (!res.correct && value !== null) {
      var tip = document.createElement('div');
      tip.className = 'tip';
      var head = document.createElement('b');
      head.textContent = tipFor(q, res);
      tip.appendChild(head);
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
    var res = value === null ? { correct: false, ok: {}, mistake: null } : S.grade(q, value);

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
    el.figure.hidden = true;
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
      modeGroup: 'mode-group', levelGroup: 'level-group', levelHint: 'level-hint',
      guide: 'guide', btnGuide: 'btn-guide', btnSound: 'btn-sound',
      statScore: 'stat-score', statStreak: 'stat-streak', statAccuracy: 'stat-accuracy',
      statRight: 'stat-right', statRightLabel: 'stat-right-label', statRightTile: 'stat-right-tile',
      prompt: 'prompt', story: 'story', figure: 'figure', hintText: 'hint-text',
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
