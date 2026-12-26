/* 소수 알아보기 게임 */
(function () {
  'use strict';

  var S = window.Decimals;
  var STORE_KEY = 'decimal-game/v1';
  var CHALLENGE_SECONDS = 90;
  var DONE_STREAK = 3;   // 한 단계에서 이만큼 연속으로 맞히면 그 단계에 완료 표시(✓)를 단다

  var STAGES = [
    { id: 'f2d', label: '분수 → 소수', hint: '1번 72/100 → 0.01이 72개 → 0.72' },
    { id: 'd2f', label: '소수 → 분수', hint: '1번 7.71 → 소수점 아래 두 자리 → 771/100' },
    { id: 'write', label: '소수로 쓰기', hint: '2번 십삼 점 오삼육 → 13.536' },
    { id: 'read', label: '잘못 읽은 사람', hint: '3번 2.207은 「이 점 이백칠」이 아니라 「이 점 이영칠」' },
    { id: 'place', label: '자리와 나타내는 수', hint: '4번 3.538 → 3, 0.5, 0.03, 0.008' },
    { id: 'compose', label: '설명하는 소수', hint: '5번 10이 3개, 1이 6개, 0.1이 4개, 0.001이 2개 → 36.402' },
    { id: 'line', label: '수직선과 비교', hint: '6번 1.87과 1.92를 수직선에 나타내고 비교' },
    { id: 'odd', label: '다른 하나 찾기', hint: '7번 10배, 1/10, 분수로 나타낸 수 가운데 다른 하나' },
    { id: 'rope', label: 'm와 cm 비교', hint: '8번 1.056 m = 105.6 cm, 123 cm와 비교' },
    { id: 'mix', label: '혼합', hint: '모든 문제 무작위 — 실전 연습' }
  ];

  // 문제 종류마다 기본 점수. 여기에 연속 보너스가 붙는다.
  var POINTS = { f2d: 8, d2f: 10, write: 8, read: 12, place: 14, compose: 14, line: 14, odd: 14, rope: 12 };

  var state = {
    mode: 'practice',
    stageId: STAGES[0].id,
    done: {},             // 완료한 단계 id → 완료한 횟수. 단계는 모두 열려 있다.
    sound: true,
    best: { streak: 0, challenge: 0 },
    phase: 'answer',      // answer | reveal | over
    q: null,
    lastSig: null,
    sheetAt: 0,           // 이 단계에서 낸 학습지 문제 수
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

  function loadPrefs() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      var saved = JSON.parse(raw);
      ['mode', 'stageId', 'sound'].forEach(function (k) {
        if (saved[k] !== undefined) state[k] = saved[k];
      });
      if (saved.best) {
        state.best.streak = saved.best.streak || 0;
        state.best.challenge = saved.best.challenge || 0;
      }
      // 단계가 중간에 늘어도 표시가 밀리지 않게 이름으로 기억한다
      (Array.isArray(saved.done) ? saved.done : []).forEach(function (id) {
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

  function signature(q) {
    return q.kind + ':' + S.questionText(q);
  }

  function nextQuestion() {
    // 단계의 처음 몇 문제는 학습지 그대로, 차례로
    if (state.stageId !== 'mix') {
      var w = S.worksheet(state.stageId, state.sheetAt);
      if (w) {
        state.sheetAt++;
        state.lastSig = signature(w);
        return w;
      }
    }
    var q = S.generate(kindForStage());
    if (signature(q) === state.lastSig) q = S.generate(q.kind);
    state.lastSig = signature(q);
    return q;
  }

  /** 답 줄이 여럿이면 번호를 붙인다 — 같은 번호의 그림 풀이 장이 그 줄을 풀어 준다 */
  function isGuided(q) { return S.lines(q).length > 1; }

  /** 문제 판 (없으면 숨긴다) */
  function renderBoard(q) {
    var html = S.board(q);
    el.expr.innerHTML = html;
    el.expr.hidden = !html;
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
      if (done) span('stage-done', times > 1 ? '✓×' + times : '✓', b).setAttribute('aria-hidden', 'true');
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

  /** 한 줄 글 칸 */
  function makeInput(key, type, label) {
    var input = document.createElement('input');
    input.type = 'text';
    input.inputMode = type === 'ko' ? 'text' : type === 'int' ? 'numeric' : 'decimal';
    input.maxLength = type === 'ko' ? 16 : 8;
    input.spellcheck = false;
    input.autocomplete = 'off';
    if (type === 'ko') input.className = 'is-ko';
    input.setAttribute('aria-label', label);
    inputs.push({ key: key, input: input, type: type });
    return input;
  }

  /** 여럿 가운데 하나 고르기. items: [{html, text}] */
  function makeChoice(cls, items, key, label) {
    var grp = document.createElement('span');
    grp.className = cls;
    grp.setAttribute('role', 'radiogroup');
    grp.setAttribute('aria-label', label);
    grp.tabIndex = -1;
    grp.value = '';
    items.forEach(function (c, ci) {
      var b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = c.html;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-label', c.text);
      b.setAttribute('aria-checked', 'false');
      b.addEventListener('click', function () {
        if (state.phase !== 'answer') return;
        grp.value = String(ci);
        Array.prototype.forEach.call(grp.children, function (x, xi) { x.setAttribute('aria-checked', String(xi === ci)); });
        setMsg(null, '');
        focusEmpty();
      });
      grp.appendChild(b);
    });
    inputs.push({ key: key, input: grp, choices: items });
    return grp;
  }

  /** 수직선에 두 수 놓기: 수 단추로 고르고 수직선을 누르거나 끈다. 좌우 화살표로 한 칸씩 */
  function makeMarks(t) {
    var q = state.q;
    var box = document.createElement('div');
    box.className = 'dc-marks';
    var chips = span('dc-chips', '', box);
    var pane = document.createElement('div');
    pane.className = 'dc-pane';
    box.appendChild(pane);
    var active = 0;
    var btns = t.names.map(function (name, k) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'dc-chip ' + (k ? 'is-b' : 'is-a');
      b.textContent = name;
      b.value = '';
      b.addEventListener('click', function () { active = k; draw(); });
      b.addEventListener('keydown', function (e) {
        if (state.phase !== 'answer' || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
        e.preventDefault();
        active = k;
        var at = b.value === '' ? 10 : Number(b.value) + (e.key === 'ArrowRight' ? 1 : -1);
        put(Math.max(0, Math.min(20, at)));
      });
      chips.appendChild(b);
      inputs.push({ key: t.keys[k], input: b, mark: name });
      return b;
    });

    function draw() {
      pane.innerHTML = S.lineFig(q, btns.map(function (b, k) {
        return { i: b.value === '' ? null : Number(b.value), cls: (k ? 'is-b' : 'is-a') + (k === active ? ' is-on' : ''), label: t.names[k] };
      }));
      btns.forEach(function (b, k) {
        b.setAttribute('aria-pressed', String(k === active));
        b.setAttribute('aria-label', t.names[k] + (b.value === '' ? ', 아직 놓지 않음' : ', 왼쪽 끝에서 ' + b.value + '칸'));
      });
    }
    function put(i) {
      btns[active].value = String(i);
      setMsg(null, '');
      draw();
    }
    function fromEvent(e) {
      var r = pane.firstChild.getBoundingClientRect();
      put(S.tickAt((e.clientX - r.left) / r.width * 340));
    }
    var dragging = false;
    pane.addEventListener('pointerdown', function (e) {
      if (state.phase !== 'answer') return;
      dragging = true;
      try { pane.setPointerCapture(e.pointerId); } catch (err) { /* 합성 이벤트 */ }
      fromEvent(e);
    });
    pane.addEventListener('pointermove', function (e) { if (dragging && state.phase === 'answer') fromEvent(e); });
    pane.addEventListener('pointerup', function () {
      if (!dragging) return;
      dragging = false;
      if (btns[1 - active].value === '') { active = 1 - active; draw(); }   // 다음 수를 놓을 차례
    });
    pane.addEventListener('pointercancel', function () { dragging = false; });
    draw();
    return box;
  }

  function makeTable(t) {
    var table = document.createElement('table');
    table.className = 'dc-table';
    var tr = table.insertRow();
    [''].concat(t.head).forEach(function (h) {
      var th = document.createElement('th');
      th.textContent = h;
      tr.appendChild(th);
    });
    t.rows.forEach(function (r) {
      var row = table.insertRow();
      var th = document.createElement('th');
      th.textContent = r.name;
      row.appendChild(th);
      r.keys.forEach(function (k, i) { row.insertCell().appendChild(makeInput(k, r.type, t.head[i] + ' ' + r.name)); });
    });
    return table;
  }

  function buildLines(q) {
    el.eqLines.innerHTML = '';
    inputs = [];
    var guided = isGuided(q);
    S.lines(q).forEach(function (line, li) {
      var row = document.createElement('div');
      row.className = 'eq-line' + (guided ? ' is-step' : '');
      if (guided) span('eq-no', String(li + 1), row).setAttribute('aria-hidden', 'true');
      line.forEach(function (t) {
        if (typeof t === 'string') { span('eq-part', t.trim(), row); return; }
        if (t.html) { span('eq-part', '', row).innerHTML = t.html; return; }
        if (t.table) { row.appendChild(makeTable(t)); return; }
        if (t.marks) { row.appendChild(makeMarks(t)); return; }
        if (t.cards) { row.appendChild(makeChoice('dc-cards', t.cards, t.input, t.label)); return; }
        if (t.choices) {
          row.appendChild(makeChoice('in-choice', t.choices.map(function (c) { return { html: c.replace('<', '&lt;'), text: c }; }), t.input, t.label));
          return;
        }
        if (t.frac) {
          var fr = span('in-frac', '', row);
          fr.appendChild(makeInput(t.num, 'int', '분자'));
          span('bar', '', fr);
          fr.appendChild(makeInput(t.den, 'int', '분모'));
          return;
        }
        var box = span('in-box', '', row);
        box.appendChild(makeInput(t.input, t.type, t.label));
        if (t.unit) span('u', t.unit, box);
      });
      el.eqLines.appendChild(row);
    });
  }

  function renderQuestion() {
    var q = state.q;
    state.hint = false;
    el.prompt.textContent = S.prompt(q);
    renderBoard(q);
    buildLines(q);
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

  /** 고르고 나면 비어 있는 다음 칸으로 */
  function focusEmpty() {
    var next = inputs.filter(function (t) { return !t.input.value; })[0];
    if (next && !coarsePointer) next.input.focus({ preventScroll: true });
  }

  function renderFeedback(q, value, res, gained, doneStage) {
    var fb = el.feedback;
    fb.innerHTML = '';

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

    // 그림 풀이: 소수점 옮기기, 자리표, 수직선. 틀렸으면 처음 틀린 곳의 장에 도움말이 붙는다.
    fb.insertAdjacentHTML('beforeend', S.explain(q, res, value));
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

  /** 입력을 읽는다. 빈칸이나 잘못 쓴 칸이 있으면 알려 주고 null */
  function readAnswer() {
    var value = {};
    for (var i = 0; i < inputs.length; i++) {
      var t = inputs[i], msg = null;
      if (t.choices || t.mark) {
        if (!t.input.value) msg = t.mark ? '수직선을 눌러 ' + t.mark + '의 자리를 나타내 주세요.' : '하나를 골라 주세요.';
        else value[t.key] = Number(t.input.value);
      } else {
        var r = S.parseField(t.type, t.input.value);
        if (r.error) msg = r.msg;
        else value[t.key] = r.value;
      }
      if (msg) {
        setMsg('is-bad', msg);
        t.input.focus();
        return null;
      }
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
      if (t.choices) Array.prototype.forEach.call(t.input.children, function (b) { b.disabled = true; });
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
    if (state.hint) el.hintText.textContent = S.hint(state.q);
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
    state.sheetAt = 0;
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
      if (e.isComposing || e.keyCode === 229 || e.altKey || e.ctrlKey || e.metaKey) return;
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
      prompt: 'prompt', expr: 'expr', hintText: 'hint-text',
      form: 'answer-form', feedback: 'feedback',
      fieldLines: 'field-lines', eqLines: 'eq-lines', msgLines: 'msg-lines',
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
