/**
 * lentime.js
 *
 * 길이와 시간의 계산 (수학 3-1, 5. 길이와 시간) — 겹친 테이프(cm·mm), 되돌아온 길(km·m), 시계로 잰 시간(시·분·초),
 * 낮의 길이(오전·오후). 문제 만들기, 채점, 풀이 글, 그림(SVG/HTML 문자열). DOM 은 건드리지 않는다.
 *
 * 학습지:
 *   1-3 (121쪽) 28 cm 5 mm 파란색 테이프와 17 cm 9 mm 빨간색 테이프를 겹쳐 이으니 36 cm 6 mm → 겹친 부분은?
 *       28 cm 5 mm + 17 cm 9 mm = 46 cm 4 mm, 46 cm 4 mm − 36 cm 6 mm = 9 cm 8 mm.
 *   1-4 (121쪽) 집에서 3 km 150 m 떨어진 공원. 1 km 700 m 갔다가 850 m 되돌아옴 → 공원까지 몇 km 몇 m 더?
 *       지금 집에서 1 km 700 m − 850 m = 850 m, 3 km 150 m − 850 m = 2 km 300 m.
 *   5   (118쪽) 시계 — 시작 2시 47분 30초, 끝 4시 8분 12초 → 1시간 20분 42초. 아이는 맞혔다.
 *   8   (119쪽) 해가 뜬 시각 오전 6시 47분, 해가 진 시각 오후 7시 31분 → 낮의 길이 12시간 44분.
 *
 * 브라우저에서는 window.Lent, Node 에서는 module.exports 로 노출된다.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Lent = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // tape: 겹친 테이프, road: 되돌아온 길, clock: 시계로 잰 시간, day: 낮의 길이
  var KINDS = ['tape', 'road', 'clock', 'day'];

  var NAMES = ['수지', '정우', '지우', '서아', '도하', '유나'];   // 받침 없는 이름 → 「수지는」, 「정우가」
  var COLORS = [['파란색', '빨간색'], ['노란색', '초록색'], ['빨간색', '파란색'], ['초록색', '노란색']];
  var PLACES = [['공원', '물'], ['도서관', '우산'], ['수영장', '수건'], ['할머니 댁', '선물']];
  var TASKS = ['수학 공부', '독서', '피아노 연습', '숙제'];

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

  /** 낱말 뒤 조사: 마지막 글자 받침으로 고른다 */
  function jong(word) {
    var c = word.charCodeAt(word.length - 1) - 0xAC00;
    return c >= 0 && c < 11172 ? c % 28 : 0;
  }
  function josa(word, withB, noB) { return word + (jong(word) ? withB : noB); }

  // ------------------------------------------------------------------ 글로 쓰기

  function cmmm(v) { var c = Math.floor(v / 10), m = v % 10; return (c ? c + ' cm' : '') + (c && m ? ' ' : '') + (m || !c ? m + ' mm' : ''); }
  function kmm(v) { var k = Math.floor(v / 1000), m = v % 1000; return (k ? k + ' km' : '') + (k && m ? ' ' : '') + (m || !k ? m + ' m' : ''); }
  function hms(v) {
    var h = Math.floor(v / 3600), m = Math.floor(v / 60) % 60, s = v % 60;
    return [h ? h + '시간' : '', m ? m + '분' : '', s ? s + '초' : ''].filter(Boolean).join(' ') || '0초';
  }
  function clockText(v) {   // 시각: 2시 47분 30초
    var h = Math.floor(v / 3600), m = Math.floor(v / 60) % 60, s = v % 60;
    return h + '시' + (m ? ' ' + m + '분' : '') + (s ? ' ' + s + '초' : '');
  }
  function ampm(v) {        // 하루 중 분 → 오전 6시 47분 / 오후 7시 31분
    var h = Math.floor(v / 60), m = v % 60;
    return (h < 12 ? '오전 ' + h : '오후 ' + (h === 12 ? 12 : h - 12)) + '시' + (m ? ' ' + m + '분' : '');
  }

  // ------------------------------------------------------------------ 문제

  /** 테이프: a, b, 전체 t (모두 mm) */
  function makeTape(a, b, t, colors) {
    var q = { kind: 'tape', a: a, b: b, t: t, colors: colors, sum: a + b, ans: a + b - t };
    q.answer = { sCm: Math.floor(q.sum / 10), sMm: q.sum % 10, aCm: Math.floor(q.ans / 10), aMm: q.ans % 10 };
    return q;
  }

  /** 길: 집에서 d (m) 떨어진 곳, go 만큼 갔다가 back 만큼 되돌아옴 */
  function makeRoad(d, go, back, name, place) {
    var q = { kind: 'road', d: d, go: go, back: back, name: name, place: place[0], thing: place[1] };
    q.now = go - back;
    q.ans = d - q.now;
    q.answer = { now: q.now, aKm: Math.floor(q.ans / 1000), aM: q.ans % 1000 };
    return q;
  }

  /** 시계: 시작 s, 끝 e (자정부터 초, 12시간 안) */
  function makeClock(s, e, name, task) {
    var q = { kind: 'clock', s: s, e: e, name: name, task: task, ans: e - s };
    var sp = function (v) { return [Math.floor(v / 3600), Math.floor(v / 60) % 60, v % 60]; };
    var a = sp(s), b = sp(e), c = sp(q.ans);
    q.answer = { sh: a[0], sm: a[1], ss: a[2], eh: b[0], em: b[1], es: b[2], h: c[0], m: c[1], s: c[2] };
    return q;
  }

  /** 낮의 길이: 해 뜬 시각 rise, 해 진 시각 set (자정부터 분) */
  function makeDay(rise, set) {
    var q = { kind: 'day', rise: rise, set: set, ans: set - rise };
    q.answer = { pm: Math.floor(set / 60), h: Math.floor(q.ans / 60), m: q.ans % 60 };
    return q;
  }

  /** 단계마다 [칸 묶음] — 처음 틀린 묶음으로 진단한다 */
  function groups(q) {
    if (q.kind === 'tape') return [['sCm', 'sMm'], ['aCm', 'aMm']];
    if (q.kind === 'road') return [['now'], ['aKm', 'aM']];
    if (q.kind === 'clock') return [['sh', 'sm', 'ss'], ['eh', 'em', 'es'], ['h', 'm', 's']];
    return [['pm'], ['h', 'm']];
  }

  function inputKeys(q) { return [].concat.apply([], groups(q)); }

  // 받아내림을 안 하고 자리마다 큰 수에서 작은 수를 뺀 값 / 받아내릴 때 base 대신 100을 쓴 값
  function colSub(x, y, bases, wrongBase) {
    // x, y: 큰 단위부터의 자리값 배열. bases: 아래 자리마다 한 단위 = 몇 (예: [60, 60])
    var out = x.slice(), i;
    for (i = out.length - 1; i > 0; i--) {
      if (out[i] < y[i]) { out[i] += wrongBase || bases[i - 1]; out[i - 1] -= 1; }
      out[i] -= y[i];
    }
    out[0] -= y[0];
    return out;
  }
  function absSub(x, y) { return x.map(function (v, i) { return Math.abs(v - y[i]); }); }

  /** 각 묶음의 [진단, 값 배열] — 앞에 있을수록 먼저 본다 */
  function mistakeTable(q, gi) {
    var t = [];
    if (q.kind === 'tape') {
      if (gi === 0) t.push(['noCarry', [Math.floor(q.a / 10) + Math.floor(q.b / 10), q.a % 10 + q.b % 10]]);
      else {
        var S = [Math.floor(q.sum / 10), q.sum % 10], T = [Math.floor(q.t / 10), q.t % 10];
        t.push(['sumAns', S], ['noBorrow', absSub(S, T)], ['borrow100', colSub(S, T, [10], 100)]);
      }
    } else if (q.kind === 'road') {
      if (gi === 0) t.push(['nowAdd', [q.go + q.back]], ['nowGo', [q.go]], ['nowBack', [q.back]]);
      else {
        var sp = function (v) { return [Math.floor(v / 1000), v % 1000]; };
        t.push(['nowAns', sp(q.now)], ['noBack', sp(q.d - q.go)], ['subBoth', sp(q.d - q.go - q.back)], ['addAll', sp(q.d + q.now)]);
      }
    } else if (q.kind === 'clock') {
      if (gi < 2) {
        var v = gi ? q.e : q.s;
        var h = Math.floor(v / 3600), m = Math.floor(v / 60) % 60, s = v % 60;
        t.push(['hourNext', [h + 1, m, s]], ['swap', [Math.round(m / 5) || 12, h * 5 % 60, s]]);
      } else {
        var sp3 = function (v) { return [Math.floor(v / 3600), Math.floor(v / 60) % 60, v % 60]; };
        var E = sp3(q.e), Sx = sp3(q.s);
        t.push(['noBorrow', absSub(E, Sx)], ['borrow100', colSub(E, Sx, [60, 60], 100)]);
      }
    } else {
      if (gi === 0) t.push(['noPm', [Math.floor(q.set / 60) - 12]]);
      else {
        var R = [Math.floor(q.rise / 60), q.rise % 60], P = [Math.floor(q.set / 60), q.set % 60];
        var P12 = [P[0] - 12, P[1]];
        t.push(['noPm', colSub(P12, R, [60])], ['noPmAbs', absSub(P12, R)], ['noBorrow', absSub(P, R)],
          ['borrow100', colSub(P, R, [60], 100)]);
      }
    }
    return t.filter(function (r) { return r[1].every(function (x) { return x >= 0; }); });
  }

  function correctGroup(q, gi) {
    var g = groups(q)[gi];
    return g.map(function (k) { return q.answer[k]; });
  }

  function distinctMistakes(q) {
    for (var gi = 0; gi < groups(q).length; gi++) {
      var seen = {};
      seen[correctGroup(q, gi).join()] = true;
      var t = mistakeTable(q, gi);
      for (var i = 0; i < t.length; i++) {
        var key = t[i][1].join();
        if (seen[key]) return false;
        seen[key] = true;
      }
    }
    return true;
  }

  function generate(kind, rng) {
    rng = rng || Math.random;
    for (var tries = 0; tries < 5000; tries++) {
      var q;
      if (kind === 'tape') {
        var a = randInt(rng, 15, 39) * 10 + randInt(rng, 1, 9), b = randInt(rng, 12, 29) * 10 + randInt(rng, 1, 9);
        var o = randInt(rng, 3, 12) * 10 + randInt(rng, 1, 9);
        if ((a % 10) + (b % 10) < 10 && rng() < 0.7) continue;           // 대개 mm 끼리 받아올림
        q = makeTape(a, b, a + b - o, pick(rng, COLORS));
        if (o >= Math.min(a, b) || (q.sum % 10) >= (q.t % 10) && rng() < 0.7) continue;   // 대개 받아내림
      } else if (kind === 'road') {
        var d = randInt(rng, 2, 5) * 1000 + randInt(rng, 1, 9) * 50;
        var go = randInt(rng, 1, 2) * 1000 + randInt(rng, 2, 19) * 50;
        var back = randInt(rng, 3, 19) * 50;
        if (go >= d || back >= go || go - back >= 1000) continue;   // 지금 거리는 학습지처럼 1 km 안
        q = makeRoad(d, go, back, pick(rng, NAMES), pick(rng, PLACES));
        if (q.ans % 1000 === 0) continue;
      } else if (kind === 'clock') {
        var s = randInt(rng, 1, 9) * 3600 + randInt(rng, 1, 59) * 60 + randInt(rng, 1, 59);
        var e = s + randInt(rng, 1, 2) * 3600 + randInt(rng, 10, 59) * 60 + randInt(rng, 1, 59) - 3600 * (rng() < 0.4 ? 1 : 0);
        if (e - s < 20 * 60 || e >= 12 * 3600) continue;
        q = makeClock(s, e, pick(rng, NAMES), pick(rng, TASKS));
        if (rng() < 0.7 && (e % 60 >= s % 60 || Math.floor(e / 60) % 60 >= Math.floor(s / 60) % 60)) continue;
        if (Math.floor(e / 60) % 60 === Math.floor(s / 60) % 60) continue;
      } else {
        var rise = randInt(rng, 5, 7) * 60 + randInt(rng, 1, 59), set = randInt(rng, 17, 20) * 60 + randInt(rng, 1, 59);
        if (rng() < 0.75 && set % 60 >= rise % 60) continue;
        q = makeDay(rise, set);
      }
      if (!distinctMistakes(q)) continue;
      return q;
    }
    throw new Error('generate: ' + kind);
  }

  var SHEETS = {
    tape: [makeTape(285, 179, 366, COLORS[0])],
    road: [makeRoad(3150, 1700, 850, '수지', PLACES[0])],
    clock: [makeClock(2 * 3600 + 47 * 60 + 30, 4 * 3600 + 8 * 60 + 12, '정우', TASKS[0])],
    day: [makeDay(6 * 60 + 47, 19 * 60 + 31)]
  };

  function worksheet(kind, i) { return SHEETS[kind][i || 0] || null; }

  // ------------------------------------------------------------------ 글

  function questionText(q) {
    if (q.kind === 'tape') {
      return '길이가 ' + cmmm(q.a) + '인 ' + q.colors[0] + ' 테이프와 ' + cmmm(q.b) + '인 ' + q.colors[1] +
        ' 테이프를 겹치게 한 줄로 길게 이어 붙였더니 전체 길이가 ' + cmmm(q.t) + '였습니다. 겹친 부분의 길이는 몇 cm 몇 mm일까요?';
    }
    if (q.kind === 'road') {
      return q.name + '는 집에서 ' + kmm(q.d) + ' 떨어진 ' + josa(q.place, '에', '에') + ' 자전거를 타고 가고 있습니다. 집에서 ' +
        josa(q.place, '을', '를') + ' 향해 ' + kmm(q.go) + '를 갔다가 ' + josa(q.thing, '을', '를') + ' 사기 위해 가던 길을 ' +
        kmm(q.back) + '만큼 되돌아왔습니다. ' + q.name + '가 ' + q.place + '에 가려면 몇 km 몇 m를 더 가야 할까요?';
    }
    if (q.kind === 'clock') {
      return q.name + '가 ' + josa(q.task, '을', '를') + ' 시작한 시각과 끝낸 시각입니다. ' + q.name + '가 ' + josa(q.task, '을', '를') +
        ' 한 시간은 몇 시간 몇 분 몇 초일까요?';
    }
    return '오늘 해가 뜬 시각과 해가 진 시각입니다. 오늘 낮의 길이는 몇 시간 몇 분일까요?';
  }

  function prompt(q) {
    return q.kind === 'clock' ? '시계를 읽고 빈칸을 차례로 채워 보세요' : '빈칸을 차례로 채워 보세요';
  }

  function guided() { return true; }

  function lines(q) {
    // 뒤 줄이 앞 칸의 답을 드러내지 않게 쓴다
    if (q.kind === 'tape') {
      return [
        ['두 테이프의 길이의 합: ', { input: 'sCm', unit: 'cm' }, ' ', { input: 'sMm', unit: 'mm' }],
        ['겹친 부분: (길이의 합) − ' + cmmm(q.t) + ' = ', { input: 'aCm', unit: 'cm' }, ' ', { input: 'aMm', unit: 'mm' }]
      ];
    }
    if (q.kind === 'road') {
      return [
        ['지금 집까지: ' + kmm(q.go) + ' − ' + kmm(q.back) + ' = ', { input: 'now', unit: 'm' }],
        ['더 가야 할 거리: ', { input: 'aKm', unit: 'km' }, ' ', { input: 'aM', unit: 'm' }]
      ];
    }
    if (q.kind === 'clock') {
      return [
        ['시작한 시각: ', { input: 'sh', unit: '시' }, ' ', { input: 'sm', unit: '분' }, ' ', { input: 'ss', unit: '초' }],
        ['끝낸 시각: ', { input: 'eh', unit: '시' }, ' ', { input: 'em', unit: '분' }, ' ', { input: 'es', unit: '초' }],
        ['걸린 시간: ', { input: 'h', unit: '시간' }, ' ', { input: 'm', unit: '분' }, ' ', { input: 's', unit: '초' }]
      ];
    }
    var p = q.set - 12 * 60;
    return [
      ['해가 진 시각 ' + ampm(q.set) + '은 ', { input: 'pm', unit: '시' }, ' ' + (p % 60) + '분'],
      ['낮의 길이: ', { input: 'h', unit: '시간' }, ' ', { input: 'm', unit: '분' }]
    ];
  }

  function answerText(q) {
    if (q.kind === 'tape') return cmmm(q.ans);
    if (q.kind === 'road') return kmm(q.ans);
    if (q.kind === 'clock') return hms(q.ans);
    return hms(q.ans * 60);
  }

  function solutionLines(q) {
    if (q.kind === 'tape') {
      return [
        '두 테이프를 그냥 이으면 ' + cmmm(q.a) + ' + ' + cmmm(q.b) + ' = ' + cmmm(q.sum) +
          ((q.a % 10) + (q.b % 10) >= 10 ? ' (' + ((q.a % 10) + (q.b % 10)) + ' mm = 1 cm' + ((q.a + q.b) % 10 ? ' ' + ((q.a + q.b) % 10) + ' mm' : '') + ')' : ''),
        '겹친 만큼 짧아졌으니 ' + cmmm(q.sum) + ' − ' + cmmm(q.t) + ' = ' + cmmm(q.ans) +
          ((q.sum % 10) < (q.t % 10) ? ' (1 cm를 10 mm로 내려요)' : '')
      ];
    }
    if (q.kind === 'road') {
      return [
        '갔다가 되돌아왔으니 지금 집에서 ' + kmm(q.go) + ' − ' + kmm(q.back) + ' = ' + q.now + ' m',
        q.place + '까지 ' + kmm(q.d) + ' − ' + q.now + ' m = ' + kmm(q.ans) + ((q.d % 1000) < (q.now % 1000) ? ' (1 km를 1000 m로 내려요)' : '')
      ];
    }
    if (q.kind === 'clock') {
      return [
        '시작 ' + clockText(q.s) + ', 끝 ' + clockText(q.e) + ' — 짧은바늘은 시, 긴바늘은 분, 가장 가는 바늘은 초',
        clockText(q.e) + ' − ' + clockText(q.s) + ' = ' + hms(q.ans) + ' (모자라면 1분 = 60초, 1시간 = 60분을 내려요)'
      ];
    }
    var P = q.set;
    return [
      ampm(q.set) + ' = ' + Math.floor(P / 60) + '시 ' + (P % 60) + '분 (오후는 12를 더해요)',
      Math.floor(P / 60) + '시 ' + (P % 60) + '분 − ' + Math.floor(q.rise / 60) + '시 ' + (q.rise % 60) + '분 = ' + hms(q.ans * 60) +
        ((P % 60) < (q.rise % 60) ? ' (1시간 = 60분을 내려요)' : '')
    ];
  }

  function hint(q) {
    if (q.kind === 'tape') return '두 테이프를 겹치지 않고 이은 길이에서 전체 길이를 빼면 겹친 부분이에요. 10 mm = 1 cm.';
    if (q.kind === 'road') return '되돌아온 만큼 집 쪽으로 왔어요. 지금 집에서 얼마나 떨어져 있는지 먼저 구해요. 1 km = 1000 m.';
    if (q.kind === 'clock') return '짧은바늘은 시, 긴바늘은 분, 가장 가는 바늘은 초. 끝낸 시각에서 시작한 시각을 빼요.';
    return '오후 시각은 12를 더해 하루 24시간으로 나타낸 뒤 빼요. 오후 7시는 19시.';
  }

  // ------------------------------------------------------------------ 채점

  function parseNum(text) {
    var s = String(text == null ? '' : text)
      .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[\s,]+/g, '')
      .replace(/(cm|mm|km|m|시간|시|분|초)$/i, '');
    if (!s) return { error: 'empty' };
    if (!/^\d{1,4}$/.test(s)) return { error: 'format' };
    return { value: Number(s) };
  }

  /**
   * 채점. value = 칸마다 수. 돌려주는 값: {correct, ok, mistake, step}. step 은 처음 틀린 묶음의 번호.
   *   tape: noCarry (46 cm 14 mm 처럼 올리지 않음), sumAns (합을 답으로), noBorrow (자리마다 큰 수 − 작은 수), borrow100
   *   road: nowAdd·nowGo·nowBack (지금 거리), nowAns (지금 거리를 답으로), noBack (되돌아온 것을 뺌), subBoth (둘 다 뺌), addAll
   *   clock: hourNext (짧은바늘이 지난 수를 읽지 않고 다음 수를), swap (짧은·긴바늘을 바꿔 읽음), noBorrow, borrow100
   *   day: noPm (오후를 24시간으로 안 바꿈), noPmAbs, noBorrow, borrow100
   */
  function grade(q, value) {
    var ok = {};
    var res = { correct: false, ok: ok, mistake: null, step: null };
    inputKeys(q).forEach(function (k) { ok[k] = value[k] === q.answer[k]; });
    var gs = groups(q);
    for (var gi = 0; gi < gs.length; gi++) {
      if (gs[gi].every(function (k) { return ok[k]; })) continue;
      res.step = gi;
      var got = gs[gi].map(function (k) { return value[k]; }).join();
      var t = mistakeTable(q, gi);
      res.mistake = 'calc';
      for (var i = 0; i < t.length; i++) if (t[i][1].join() === got) { res.mistake = t[i][0]; break; }
      if (res.mistake === 'calc' && q.kind === 'tape' && gi === 0 && value.sCm * 10 + value.sMm === q.sum) res.mistake = 'noCarry';
      return res;
    }
    res.correct = true;
    return res;
  }

  function tip(q, value, res) {
    switch (res.mistake) {
      case 'noCarry': return 'mm끼리 더해 10 mm가 넘으면 1 cm로 올려요. ' + ((q.a % 10) + (q.b % 10)) + ' mm = 1 cm' + (q.sum % 10 ? ' ' + (q.sum % 10) + ' mm' : '') + '.';
      case 'sumAns': return '두 테이프를 이은 길이예요. 여기서 전체 길이 ' + cmmm(q.t) + '를 빼야 겹친 부분이에요.';
      case 'nowAdd': return '되돌아오면 집 쪽으로 가까워져요. ' + kmm(q.go) + '에서 ' + kmm(q.back) + '를 빼요.';
      case 'nowGo': return '되돌아온 ' + kmm(q.back) + '도 생각해요. 지금 집에서 ' + kmm(q.go) + ' − ' + kmm(q.back) + '만큼 떨어져 있어요.';
      case 'nowBack': return '되돌아온 거리예요. 지금 집에서 떨어진 거리는 ' + kmm(q.go) + ' − ' + kmm(q.back) + '예요.';
      case 'nowAns': return '지금 집에서 떨어진 거리예요. ' + q.place + '까지 ' + kmm(q.d) + '에서 이만큼 빼요.';
      case 'noBack': return '되돌아온 ' + kmm(q.back) + '를 빠뜨렸어요. 되돌아온 만큼 더 가야 해요.';
      case 'subBoth': return '되돌아온 거리는 빼지 않고 더해야 해요 — 되돌아온 만큼 다시 가야 하니까요.';
      case 'addAll': return '지금 거리를 ' + kmm(q.d) + '에서 빼요.';
      case 'hourNext': return '짧은바늘이 두 수 사이에 있으면 지나온 작은 수를 읽어요.';
      case 'swap': return '짧은바늘이 시, 긴바늘이 분이에요.';
      case 'noPm': return ampm(q.set) + '는 낮 12시가 지난 뒤예요. 12를 더해 ' + Math.floor(q.set / 60) + '시로 바꿔서 빼요.';
      case 'noPmAbs': return ampm(q.set) + '는 ' + Math.floor(q.set / 60) + '시예요. 12를 더해서 빼요.';
      case 'noBorrow':
        if (q.kind === 'tape') return 'mm끼리 뺄 수 없으면 1 cm를 10 mm로 내려요. 거꾸로 빼면 안 돼요.';
        return '분(초)끼리 뺄 수 없으면 1시간을 60분(1분을 60초)으로 내려요. 거꾸로 빼면 안 돼요.';
      case 'borrow100':
        if (q.kind === 'tape') return '1 cm는 10 mm예요. 100 mm가 아니에요.';
        return '1시간은 60분, 1분은 60초예요. 100으로 내리면 안 돼요.';
      default:
        if (q.kind === 'tape') return res.step ? '(길이의 합) − (전체 길이)를 다시 계산해 보세요. 1 cm = 10 mm.' : 'cm끼리, mm끼리 더해요. 10 mm = 1 cm.';
        if (q.kind === 'road') return res.step ? kmm(q.d) + ' − ' + q.now + ' m를 다시 계산해 보세요. 1 km = 1000 m.' : kmm(q.go) + ' − ' + kmm(q.back) + '를 다시 계산해 보세요.';
        if (q.kind === 'clock') return res.step < 2 ? '짧은바늘은 시, 긴바늘은 분, 가장 가는 바늘은 초. 작은 눈금 한 칸이 1분(1초)이에요.' : '초끼리, 분끼리, 시끼리 빼요. 모자라면 60을 내려요.';
        return res.step ? Math.floor(q.set / 60) + '시 ' + (q.set % 60) + '분에서 ' + Math.floor(q.rise / 60) + '시 ' + (q.rise % 60) + '분을 빼요.' : '오후 시각에는 12를 더해요.';
    }
  }

  // ------------------------------------------------------------------ 그림

  function clockSvg(v, label, x) {
    var h = Math.floor(v / 3600) % 12, m = Math.floor(v / 60) % 60, s = v % 60;
    var cx = x + 70, cy = 92, r = 58, out = [];
    out.push('<text class="lt-cap" x="' + cx + '" y="18" text-anchor="middle">' + label + '</text>');
    out.push('<circle class="lt-face" cx="' + cx + '" cy="' + cy + '" r="' + r + '"/>');
    for (var i = 0; i < 60; i++) {
      var a = i * Math.PI / 30, big = i % 5 === 0, r1 = big ? r - 8 : r - 4;
      out.push('<line class="lt-tick' + (big ? ' is-big' : '') + '" x1="' + (cx + r1 * Math.sin(a)).toFixed(1) + '" y1="' + (cy - r1 * Math.cos(a)).toFixed(1) +
        '" x2="' + (cx + (r - 1) * Math.sin(a)).toFixed(1) + '" y2="' + (cy - (r - 1) * Math.cos(a)).toFixed(1) + '"/>');
      if (big) {
        var rn = r - 17, n = i / 5 || 12;
        out.push('<text class="lt-num" x="' + (cx + rn * Math.sin(a)).toFixed(1) + '" y="' + (cy - rn * Math.cos(a) + 4).toFixed(1) + '" text-anchor="middle">' + n + '</text>');
      }
    }
    var hand = function (cls, ang, len, w) {
      var a = ang * Math.PI / 180;
      return '<line class="' + cls + '" x1="' + cx + '" y1="' + cy + '" x2="' + (cx + len * Math.sin(a)).toFixed(1) + '" y2="' +
        (cy - len * Math.cos(a)).toFixed(1) + '" stroke-width="' + w + '" stroke-linecap="round"/>';
    };
    out.push(hand('lt-hour', (h + m / 60 + s / 3600) * 30, 30, 5));
    out.push(hand('lt-min', (m + s / 60) * 6, 44, 3.5));
    out.push(hand('lt-sec', s * 6, 50, 1.2));
    out.push('<circle cx="' + cx + '" cy="' + cy + '" r="3.2" class="lt-pin"/>');
    return out.join('');
  }

  function figure(q, reveal) {
    if (q.kind === 'clock') {
      return '<svg class="fig lt" viewBox="0 0 320 160" style="max-width:340px" role="img" aria-label="시작한 시각과 끝낸 시각의 시계">' +
        clockSvg(q.s, '시작한 시각', 0) + clockSvg(q.e, '끝낸 시각', 180) + '</svg>';
    }
    if (q.kind === 'day') {
      return '<table class="qt lt-tab"><tr><th>해가 뜬 시각</th><td>' + ampm(q.rise) + '</td></tr><tr><th>해가 진 시각</th><td>' +
        ampm(q.set) + '</td></tr>' + (reveal ? '<tr class="last"><th>낮의 길이</th><td>' + hms(q.ans * 60) + '</td></tr>' : '') + '</table>';
    }
    if (q.kind === 'tape') {
      var W = 300, k = W / q.sum, wa = q.a * k, wb = q.b * k, x2 = wa - q.ans * k;
      return '<svg class="fig lt" viewBox="-4 0 ' + (W + 8) + ' 96" style="max-width:380px" role="img" aria-label="겹쳐 이은 두 테이프">' +
        '<text class="lt-lab" x="' + (wa / 2) + '" y="14" text-anchor="middle">' + cmmm(q.a) + '</text>' +
        '<rect class="lt-a" x="0" y="22" width="' + wa.toFixed(1) + '" height="18"/>' +
        '<rect class="lt-b" x="' + x2.toFixed(1) + '" y="40" width="' + wb.toFixed(1) + '" height="18"/>' +
        '<rect class="lt-ov" x="' + x2.toFixed(1) + '" y="22" width="' + (q.ans * k).toFixed(1) + '" height="36"/>' +
        '<text class="lt-lab" x="' + (x2 + wb / 2).toFixed(1) + '" y="74" text-anchor="middle">' + cmmm(q.b) + '</text>' +
        '<path class="lt-dim" d="M0 84H' + (x2 + wb).toFixed(1) + 'M0 80v8M' + (x2 + wb).toFixed(1) + ' 80v8"/>' +
        '<text class="lt-lab is-total" x="' + ((x2 + wb) / 2).toFixed(1) + '" y="95" text-anchor="middle">전체 ' + cmmm(q.t) + '</text>' +
        '<text class="lt-ovl" x="' + (x2 + q.ans * k / 2).toFixed(1) + '" y="35" text-anchor="middle">' + (reveal ? '' : '?') + '</text>' +
        (reveal ? '<text class="lt-ovl" x="' + (x2 + q.ans * k / 2).toFixed(1) + '" y="14" text-anchor="middle"></text>' : '') +
        '</svg>' + (reveal ? '<p class="lt-note">겹친 부분: ' + cmmm(q.ans) + '</p>' : '');
    }
    // road: 집 ── 공원, 간 곳과 되돌아온 곳
    var Wr = 300, kr = Wr / q.d, gx = q.go * kr, nx = q.now * kr;
    return '<svg class="fig lt" viewBox="-12 0 ' + (Wr + 24) + ' 104" style="max-width:400px" role="img" aria-label="집에서 공원까지의 길">' +
      '<path class="lt-road" d="M0 40H' + Wr + '"/>' +
      '<circle class="lt-pt" cx="0" cy="40" r="5"/><circle class="lt-pt" cx="' + Wr + '" cy="40" r="5"/>' +
      '<text class="lt-lab" x="0" y="62" text-anchor="middle">집</text><text class="lt-lab" x="' + Wr + '" y="62" text-anchor="middle">' + q.place + '</text>' +
      '<path class="lt-go" d="M2 28H' + gx.toFixed(1) + '"/><text class="lt-lab" x="' + (gx / 2).toFixed(1) + '" y="20" text-anchor="middle">' + kmm(q.go) + ' 감</text>' +
      '<path class="lt-back" d="M' + gx.toFixed(1) + ' 50H' + nx.toFixed(1) + '"/><text class="lt-lab" x="' + ((gx + nx) / 2).toFixed(1) + '" y="78" text-anchor="middle">' + kmm(q.back) + ' 되돌아옴</text>' +
      '<circle class="lt-me" cx="' + nx.toFixed(1) + '" cy="40" r="5"/>' +
      '<text class="lt-lab is-total" x="' + (Wr / 2) + '" y="100" text-anchor="middle">집 ~ ' + q.place + ' ' + kmm(q.d) +
      (reveal ? ' · 남은 거리 ' + kmm(q.ans) : '') + '</text></svg>';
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
