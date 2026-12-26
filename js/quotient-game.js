/* 몫이 같은 나눗셈 게임 */
(function () {
  'use strict';

  var S = window.Quot;
  var STORE_KEY = 'quotient-game/v2';
  var OLD_KEY = 'quotient-game/v1';   // 단계를 차례로 열던 때의 기록. v2가 없을 때 한 번 옮겨 온다.
  var CHALLENGE_SECONDS = 90;
  var DONE_STREAK = 3;   // 한 단계에서 이만큼 연속으로 맞히면 그 단계에 완료 표시(✓)를 단다

  var STAGES = [
    { id: 'box', label: '□ 구하기', hint: '10 ÷ □ = 8 ÷ 4 — 오른쪽 몫부터 구해요' },
    { id: 'sum', label: '차례로', hint: '8 ÷ ㉠ = ㉡ ÷ 3, ㉠ + ㉡ = 10 — ㉠ 후보마다 ㉡을 구해 표로' },
    { id: 'pairs', label: '모든 경우', hint: '9 ÷ ㉠ = ㉡ ÷ 2 — 몫이 한 자리 수인 (㉠, ㉡)을 모두' },
    { id: 'diff', label: '차가 정해진 수', hint: '10 ÷ ㉠ = ㉡ ÷ 3, ㉡이 ㉠보다 1 큼' },
    { id: 'digit', label: '한 자리 수', hint: '12 ÷ ㉠ = ㉡ ÷ 3, 서로 다른 한 자리 수, ㉠ < ㉡' },
    { id: 'place', label: '한 자리·두 자리', hint: 'MATH MASTER 5 — 6 ÷ ㉠ = ㉡ ÷ 5, ㉠ 한 자리, ㉡ 두 자리, 합 13' },
    { id: 'mix', label: '혼합', hint: '모든 문제 무작위 — 실전 연습' }
  ];

  // 문제 종류마다 기본 점수. 여기에 연속 보너스가 붙는다.
  var POINTS = { box: 12, sum: 18, pairs: 24, diff: 20, digit: 22, place: 20 };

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

  function signature(q) {
    return q.kind + ':' + S.questionText(q) + S.equation(q);
  }

  function nextQuestion() {
    // 단계의 첫 문제는 학습지 그대로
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

  function isGuided(q) { return q.kind === 'sum'; }

  // ------------------------------------------------------------------ 글

  function promptFor(q) {
    if (q.kind === 'box') return '□ 안에 알맞은 수를 써 보세요';
    if (isGuided(q)) return '빈칸을 차례로 채워 보세요';
    if (q.kind === 'pairs') return '될 수 있는 (㉠, ㉡)을 모두 써 보세요 · 순서는 상관없어요';
    return '㉠과 ㉡에 알맞은 수를 써 보세요';
  }

  function hintFor(q) {
    if (q.kind === 'box') {
      return '오른쪽 ' + q.b + ' ÷ ' + q.c + '의 몫을 먼저 구해요. 왼쪽도 몫이 같아야 하니 ' +
        q.a + ' ÷ □ = (그 몫) → □ × (그 몫) = ' + ieyo(q.a) + '.';
    }
    return S.josa(q.a, '을를') + ' 나눌 수 있는 수는 곱해서 ' + S.josa(q.a, '이가') + ' 되는 수: ' + S.divisors(q.a).join(', ') +
      '. ㉠이 이 중 하나일 때마다 몫 ' + q.a + ' ÷ ㉠을 구하고, ㉡ = 몫 × ' + q.c + '. 그중 「' + S.conditionText(q) + '」인 것을 골라요.';
  }

  /** 받침 있는 수인가 (10, 3 → 예, 2, 9 → 아니요) */
  function hard(n) { return '013678'.indexOf(String(n).slice(-1)) >= 0; }
  /** 10이에요, 9예요 */
  function ieyo(n) { return n + (hard(n) ? '이에요' : '예요'); }
  /** 10이지만, 9지만 */
  function ijiman(n) { return n + (hard(n) ? '이지만' : '지만'); }

  /** 틀린 답에 붙는 설명 {head, body} */
  function tipFor(q, value, res) {
    var body = '';
    switch (res.mistake) {
      case 'gaveQuot':
        return { head: S.josa(q.quot, '은는') + ' 몫이에요. ' + q.a + ' ÷ □ = ' + S.josa(q.quot, '이가') + ' 되는 □를 찾아야 해요: □ × ' + q.quot + ' = ' + q.a + '.', body: body };
      case 'multiplied':
        return { head: q.a + ' × ' + S.josa(q.quot, '이가') + ' 아니라, ' + S.josa(q.a, '을를') + ' 나누어서 몫이 ' + S.josa(q.quot, '이가') + ' 되는 수예요.', body: body };
      case 'copied':
        return { head: '나누는 수가 같으면 나누어지는 수도 같아야 해요. 몫을 먼저 구해 보세요.', body: body };
      case 'noTimes':
        return { head: '㉡ ÷ ' + q.c + ' = 몫이니 ㉡은 몫이 아니라 몫 × ' + ieyo(q.c) + '.', body: body };
      case 'swap':
        return { head: '㉠과 ㉡의 자리가 바뀌었어요. ㉠은 ' + q.a + ' ÷ ㉠의 나누는 수예요.', body: body };
      case 'notDivisor':
        return { head: '㉠은 ' + S.josa(q.a, '을를') + ' 나눌 수 있는 수여야 해요: ' + S.divisors(q.a).join(', ') + '.', body: body };
      case 'onlySum':
        return { head: '합은 ' + ijiman(q.S) + ' 나눗셈 식이 맞지 않아요. ㉠ 후보마다 ㉡을 먼저 구해요.', body: body };
      case 'onlyDiff':
        return { head: '차는 ' + ijiman(q.d) + ' 나눗셈 식이 맞지 않아요. ㉠ 후보마다 ㉡을 먼저 구해요.', body: body };
      case 'otherPair':
        return { head: '식은 맞지만 ' + S.josa(q.kind !== 'diff' ? '합이 ' + q.S : '㉡ − ㉠이 ' + q.d, '이가') + ' 아니에요.', body: body };
      case 'order':
        return { head: '㉠ < ㉡이어야 해요.', body: body };
      case 'place':
        return { head: '㉠은 한 자리 수, ㉡은 두 자리 수여야 해요.', body: body };
      case 'bigQuot':
        return { head: '몫이 두 자리 수인 경우는 빼야 해요.', body: body };
      case 'same':
        return { head: '㉠과 ㉡은 서로 다른 수여야 해요.', body: body };
      case 'twoDigit':
        return { head: '㉠과 ㉡은 둘 다 한 자리 수여야 해요.', body: body };
      case 'repeat':
        return { head: '같은 경우를 두 번 썼어요. 다른 ㉠도 살펴보세요.', body: body };
      case 'calc':
        return { head: '방법은 맞아요. 곱셈이나 나눗셈을 다시 살펴보세요.', body: body };
      default:
        return { head: S.josa(q.a, '을를') + ' 나눌 수 있는 수를 먼저 모두 찾아보세요.', body: body };
    }
  }

  // ------------------------------------------------------------------ 그림

  /** 문제 식 상자 (□ 문제는 빈칸 줄이 곧 식이라 숨긴다) */
  function renderExpr(q) {
    var box = el.expr;
    box.innerHTML = '';
    box.hidden = q.kind === 'box';
    if (box.hidden) return;
    span('eq-box', S.equation(q), box);
  }

  /** 풀이 표: ㉠ 후보마다 몫과 ㉡, 조건에 맞는 줄은 초록 */
  function renderStrip(q, reveal) {
    var box = el.strip;
    box.innerHTML = '';
    if (!reveal || q.kind === 'box') { box.hidden = true; return; }
    box.hidden = false;
    var table = document.createElement('table');
    table.className = 'cand';
    var head = table.insertRow();
    ['㉠', q.a + ' ÷ ㉠ (몫)', '㉡ = 몫 × ' + q.c, S.conditionText(q)].forEach(function (t) {
      var th = document.createElement('th');
      th.textContent = t;
      head.appendChild(th);
    });
    q.rows.forEach(function (r) {
      var note = S.rowNote(q, r);
      var tr = table.insertRow();
      tr.className = note.ok ? 'is-fit' : '';
      [r.g, q.a + ' ÷ ' + r.g + ' = ' + r.q, r.q + ' × ' + q.c + ' = ' + r.n, (note.ok ? '✓ ' : '✗ ') + note.text].forEach(function (t) {
        tr.insertCell().textContent = t;
      });
    });
    box.appendChild(table);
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

  function buildLines(q) {
    el.eqLines.innerHTML = '';
    inputs = [];
    var guided = isGuided(q);
    S.lines(q).forEach(function (line, li) {
      var row = document.createElement('div');
      var isRow = line.some(function (t) { return typeof t !== 'string' && t.input.charAt(0) === 'r'; });
      row.className = 'eq-line' + (guided && li === 0 ? ' is-note' : '') + (isRow ? ' is-row' : '');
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
        input.maxLength = 3;
        input.spellcheck = false;
        var k = t.input.charAt(0);
        input.setAttribute('aria-label', k === 'x' ? '□' : k === 'g' ? '㉠' : '㉡');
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
    renderExpr(q);
    renderStrip(q, false);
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
    renderStrip(q, true);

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
    // ㉠ 후보별 줄은 표가 보여 주니 □ 문제만 풀이 줄을 다 쓴다
    var sol = S.solutionLines(q);
    if (q.kind !== 'box') sol = [sol[0]];
    sol.forEach(function (s, i) {
      if (i) line.appendChild(document.createElement('br'));
      line.appendChild(document.createTextNode(s));
    });
    line.appendChild(document.createElement('br'));
    line.appendChild(document.createTextNode('정답: '));
    var b = document.createElement('b');
    b.textContent = S.answerText(q);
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
