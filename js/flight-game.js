/* 하루를 넘는 시간과 시차 게임 */
(function () {
  'use strict';

  var S = window.Flight;
  var STORE_KEY = 'flight-game/v2';
  var OLD_KEY = 'flight-game/v1';   // 단계를 차례로 열던 때의 기록. v2가 없을 때 한 번 옮겨 온다.
  var CHALLENGE_SECONDS = 90;
  var DONE_STREAK = 3;   // 한 단계에서 이만큼 연속으로 맞히면 그 단계에 완료 표시(✓)를 단다

  var STAGES = [
    { id: 'span', label: '밤을 넘긴 시간', hint: '대표 5 오후 9시 55분 → 밤 12시 2시간 5분, → 오전 4시 15분 4시간 15분, 합 6시간 20분' },
    { id: 'arrive', label: '도착 요일과 시각', hint: '5-1 금요일 오후 10시 + 9시간 30분 → 밤 12시 뒤로 7시간 30분 → 토요일 오전 7시 30분' },
    { id: 'zone', label: '시차', hint: '5-2 서울 8월 3일 6시 − 8시간 → 하루 전 30시 − 8시간 = 22시 → 런던 8월 2일 오후 10시' },
    { id: 'gap', label: '같은 날 시차', hint: '서울 8월 3일 오후 6시 10분, 런던 8월 3일 오전 10시 10분 → 18시 10분 − 10시 10분 = 8시간' },
    { id: 'gap2', label: '밤을 넘긴 시차', hint: '5-4 몬트리올 4월 4일 오후 6시 19분 → 밤 12시 5시간 41분, → 서울 4월 5일 오전 7시 19분 7시간 19분, 합 13시간' },
    { id: 'zone2', label: '시차 구하기', hint: '5-4 몬트리올 오후 6시 19분 → 서울 다음 날 오전 7시 19분: 13시간 빨라요' },
    { id: 'mix', label: '혼합', hint: '모든 문제 무작위 — 실전 연습' }
  ];

  // 문제 종류마다 기본 점수. 여기에 연속 보너스가 붙는다.
  var POINTS = { span: 12, arrive: 14, zone: 16, gap: 14, gap2: 16, zone2: 18 };

  // 같은 날 시차·밤을 넘긴 시차를 넣기 전 단계 순서. 그때 저장한 unlocked 는 이 순서의 번호다.
  var V1_ORDER = ['span', 'arrive', 'zone', 'zone2', 'mix'];
  var ADDED = ['gap', 'gap2'];       // 차례로 열던 때 끝 무렵에 끼워 넣은 단계

  var state = {
    mode: 'practice',
    stageId: STAGES[0].id,
    done: {},             // 완료 표시를 단 단계 id → true. 단계는 모두 열려 있다.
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

  /**
   * 예전 기록(flight-game/v1)은 「여기까지 열림」 하나만 남겼다. 그 앞 단계는 모두 3연속 정답을 넘긴 단계라
   * 완료로 옮긴다. 같은 날 시차·밤을 넘긴 시차는 기록을 옮기며 저절로 열렸을 수 있으니 완료로 치지 않는다.
   */
  function doneFromV1(saved) {
    var upTo = hasStage(saved.unlockedId) ? saved.unlockedId
      : V1_ORDER[Math.max(0, Math.min(V1_ORDER.length - 1, saved.unlocked | 0))];
    return STAGES.slice(0, stageIndex(upTo))
      .map(function (s) { return s.id; })
      .filter(function (id) { return ADDED.indexOf(id) < 0; });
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
        if (hasStage(id)) state.done[id] = true;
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
    if (state.done[st.id]) return st.hint + ' · ✓ 완료한 단계';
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

  function isGuided(q) { return !!(S.guided && S.guided(q)); }

  /** 그림 (없으면 숨긴다) */
  function renderExpr(q, reveal) {
    var svg = S.figure ? S.figure(q, !!reveal) : '';
    el.expr.innerHTML = svg;
    el.expr.hidden = !svg;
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
      var done = !!state.done[st.id];
      b.textContent = '';
      if (done) span('stage-done', '✓', b).setAttribute('aria-hidden', 'true');
      b.appendChild(document.createTextNode(st.label));
      b.classList.toggle('is-done', done);
      b.setAttribute('aria-label', st.label + (done ? ', 완료' : ''));
      b.setAttribute('aria-pressed', String(st.id === state.stageId));
      b.title = st.hint + (done ? ' · 완료' : ' · ' + DONE_STREAK + '연속 정답이면 완료');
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

  function fracText(text, parent) { parent.appendChild(document.createTextNode(text)); }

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
    var guided = isGuided(q);
    S.lines(q).forEach(function (line, li) {
      var row = document.createElement('div');
      row.className = 'eq-line' + (guided ? ' is-step' : '');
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
        if (t.frac) {
          var fr = span('in-frac', '', row);
          [t.num, t.den].forEach(function (key, k) {
            var fi = document.createElement('input');
            fi.type = 'text';
            fi.inputMode = 'numeric';
            fi.maxLength = 3;
            fi.spellcheck = false;
            fi.setAttribute('aria-label', k ? '분모' : '분자');
            fr.appendChild(fi);
            if (!k) span('bar', '', fr);
            inputs.push({ key: key, input: fi });
          });
          return;
        }
        if (t.choices) {
          var grp = span('in-choice', '', row);
          grp.setAttribute('role', 'radiogroup');
          grp.setAttribute('aria-label', t.label);
          grp.tabIndex = -1;
          grp.value = '';
          t.choices.forEach(function (c, ci) {
            var b = document.createElement('button');
            b.type = 'button';
            b.textContent = c;
            b.setAttribute('role', 'radio');
            b.setAttribute('aria-checked', 'false');
            b.addEventListener('click', function () {
              if (state.phase !== 'answer') return;
              grp.value = String(ci);
              Array.prototype.forEach.call(grp.children, function (x, xi) { x.setAttribute('aria-checked', String(xi === ci)); });
              setMsg(null, '');
              var next = inputs.filter(function (x) { return !x.input.value; })[0];
              if (next && !coarsePointer) next.input.focus({ preventScroll: true });
            });
            grp.appendChild(b);
          });
          inputs.push({ key: t.input, input: grp, choices: t.choices });
          return;
        }
        var box = span('in-box', '', row);
        var input = document.createElement('input');
        input.type = 'text';
        input.inputMode = 'numeric';
        input.maxLength = 2;
        input.spellcheck = false;
        input.setAttribute('aria-label', t.label || '답');
        box.appendChild(input);
        if (t.unit) span('u', t.unit, box);
        if (t.optional) input.placeholder = ' ';
        inputs.push({ key: t.input, input: input, optional: t.optional });
      });
      el.eqLines.appendChild(row);
    });
  }

  function renderQuestion() {
    var q = state.q;
    state.hint = false;
    el.prompt.textContent = S.prompt(q);
    el.story.hidden = false;
    renderStory(q);
    renderExpr(q, false);
    buildLines(q);
    el.labelLines.textContent = isGuided(q) ? '풀이' : '답';
    el.labelLines.parentNode.querySelector('.eg').textContent = isGuided(q) ? '빈칸에 숫자만' : '숫자만';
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
      var next = nextUndone(stageIndex(doneStage.id));
      mark.textContent = '✅ ' + DONE_STREAK + '연속 정답! 「' + doneStage.label + '」 단계 완료' +
        (next ? ' — 다음은 「' + next.label + '」' : ' — 모든 단계를 완료했어요 🏆');
      fb.appendChild(mark);
    }

    var line = document.createElement('div');
    line.className = 'answer-line';
    S.solutionLines(q).forEach(function (s, i) {
      if (i) line.appendChild(document.createElement('br'));
      fracText(s, line);
    });
    line.appendChild(document.createElement('br'));
    line.appendChild(document.createTextNode('정답: '));
    var b = document.createElement('b');
    fracText(S.answerText(q), b);
    line.appendChild(b);
    fb.appendChild(line);

    if (!res.correct && value !== null) {
      var tip = document.createElement('div');
      tip.className = 'tip';
      var head = document.createElement('b');
      fracText(S.tip(q, value, res), head);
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
      if (inputs[i].optional && !inputs[i].input.value.trim()) { value[inputs[i].key] = 0; continue; }
      if (inputs[i].choices && !inputs[i].input.value) {
        setMsg('is-bad', inputs[i].choices.join('·') + ' 중에서 골라 주세요.');
        inputs[i].input.focus();
        return null;
      }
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

      if (state.streak >= DONE_STREAK && !state.done[state.stageId]) {
        state.done[state.stageId] = true;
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
      prompt: 'prompt', story: 'story', expr: 'expr', hintText: 'hint-text',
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
