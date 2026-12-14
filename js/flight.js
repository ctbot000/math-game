/**
 * flight.js
 *
 * 하루를 넘는 시간과 시차 (수학 3-1, 5. 길이와 시간 — 최상위 「오전 12시간과 오후 12시간이 하루 24시간이다」).
 * 밤을 넘긴 비행 시간, 도착 요일과 시각, 시차로 다른 나라 시각, 시차를 먼저 구하고 시각 구하기.
 * 문제 만들기, 채점, 풀이 글, 그림(SVG/HTML 문자열). DOM 은 건드리지 않는다.
 *
 * 학습지 (64쪽 정답과 풀이):
 *   대표문제 5  일요일 오후 9시 55분 출발, 다음 날 오전 4시 15분 싱가포르 도착 → 2시간 5분 + 4시간 15분 = 6시간 20분.
 *   5-3        토요일 오후 8시 55분 출발, 다음 날 오전 3시 50분 자카르타 도착 → 3시간 5분 + 3시간 50분 = 6시간 55분.
 *   5-1        두바이까지 9시간 30분, 금요일 오후 10시 출발 → 토요일 오전 7시 30분. 아이는 「토요일」을 썼다.
 *   5-2        서울이 런던보다 8시간 빠름. 서울 8월 3일 오전 6시 10분 55초 → 런던 8월 2일 오후 10시 10분 55초.
 *   5-4        서울 4월 5일 오전 7시 19분 = 몬트리올 4월 4일 오후 6시 19분 → 13시간 차이.
 *              몬트리올 7월 17일 오후 1시 25분 40초 → 서울 7월 18일 오전 2시 25분 40초.
 *
 * 시각은 하루 0시부터의 초. 브라우저에서는 window.Flight, Node 에서는 module.exports 로 노출된다.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Flight = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // span: 밤을 넘긴 시간, arrive: 도착 요일과 시각, zone: 시차, zone2: 시차 구하기
  var KINDS = ['span', 'arrive', 'zone', 'zone2'];

  var DAY = 86400, HOUR = 3600, HALF = 43200;
  var DAYS = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  var WHO = ['선우네 가족', '연지 아버지', '하은이 이모', '도윤이네 가족', '민서 삼촌'];
  var PLACES = ['싱가포르', '자카르타', '방콕', '하노이', '시드니', '두바이', '발리'];
  // 서울이 몇 시간 빠른지 (여름 기준)
  var CITIES = [['런던', 8], ['파리', 7], ['로마', 7], ['모스크바', 6], ['두바이', 5], ['방콕', 2], ['뉴욕', 13], ['몬트리올', 13], ['밴쿠버', 16]];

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

  function hms(v) { return [Math.floor(v / HOUR), Math.floor(v / 60) % 60, v % 60]; }
  function mod(v) { return ((v % DAY) + DAY) % DAY; }
  function h12(v) { return Math.floor(v / HOUR) % 12 || 12; }
  function isPm(v) { return v >= HALF ? 1 : 0; }

  /** 하루 중 시각 → 오전 6시 10분 55초 */
  function clock(v) {
    var p = hms(v);
    return (p[0] < 12 ? '오전 ' : '오후 ') + h12(v) + '시' + (p[1] || p[2] ? ' ' + p[1] + '분' : '') + (p[2] ? ' ' + p[2] + '초' : '');
  }
  /** 24시간제 → 21시 55분 */
  function clock24(v) {
    var p = hms(v);
    return p[0] + '시' + (p[1] || p[2] ? ' ' + p[1] + '분' : '') + (p[2] ? ' ' + p[2] + '초' : '');
  }
  /** 걸린 시간 → 6시간 20분 */
  function dur(v) {
    var p = hms(v);
    return [p[0] ? p[0] + '시간' : '', p[1] ? p[1] + '분' : '', p[2] ? p[2] + '초' : ''].filter(Boolean).join(' ') || '0분';
  }
  function date(mo, d) { return mo + '월 ' + d + '일'; }

  // ------------------------------------------------------------------ 문제

  /** 밤을 넘긴 시간: day 요일 오후 s 에 출발, 다음 날 오전 e 에 도착 */
  function makeSpan(day, s, e, who, place) {
    var q = { kind: 'span', day: day, s: s, e: e, who: who, place: place, a: DAY - s };
    q.ans = q.a + e;
    q.answer = {
      aH: hms(q.a)[0], aM: hms(q.a)[1], bH: hms(e)[0], bM: hms(e)[1], h: hms(q.ans)[0], m: hms(q.ans)[1]
    };
    return q;
  }

  /** 도착 요일과 시각: day 요일 s 에 출발, len 동안 날아 다음 날 도착 */
  function makeArrive(day, s, len, place) {
    var q = { kind: 'arrive', day: day, s: s, len: len, place: place, a: DAY - s };
    q.b = len - q.a;
    q.t = s + len - DAY;
    q.days = [DAYS[day], DAYS[(day + 1) % 7]];
    q.answer = { aH: hms(q.a)[0], aM: hms(q.a)[1], bH: hms(q.b)[0], bM: hms(q.b)[1], dc: 1, ap: isPm(q.t), h: h12(q.t), m: hms(q.t)[1] };
    return q;
  }

  /** 날짜와 시각 from 에서 delta 초 뒤 (앞이면 음수) */
  function shift(mo, d, t, delta) {
    var v = t + delta;
    return { mo: mo, d: d + Math.floor(v / DAY), t: mod(v) };
  }

  function timeAnswer(r) {
    return { mo: r.mo, d: r.d, ap: isPm(r.t), h: h12(r.t), m: hms(r.t)[1], s: hms(r.t)[2] };
  }

  /** 시차: 서울이 city 보다 diff 시간 빠르다. toCity 면 서울 시각 → city 시각, 아니면 반대 */
  function makeZone(city, diff, mo, d, t, toCity) {
    var q = { kind: 'zone', city: city, diff: diff, mo: mo, d: d, t: t, toCity: toCity };
    q.delta = (toCity ? -1 : 1) * diff * HOUR;
    q.r = shift(mo, d, t, q.delta);
    q.answer = timeAnswer(q.r);
    q.answer.h24 = Math.floor(q.r.t / HOUR);
    return q;
  }

  /** 시차 구하기: 서울 ref 일 때 city 는 ref − diff. city 가 ask 이면 서울은? */
  function makeZone2(city, diff, ref, ask) {
    var q = { kind: 'zone2', city: city, diff: diff, ref: ref, ask: ask, toCity: false, delta: diff * HOUR };
    q.refCity = shift(ref.mo, ref.d, ref.t, -diff * HOUR);
    q.mo = ask.mo; q.d = ask.d; q.t = ask.t;
    q.r = shift(ask.mo, ask.d, ask.t, q.delta);
    q.answer = timeAnswer(q.r);
    q.answer.diff = diff;
    return q;
  }

  /** 단계마다 [칸 묶음] — 처음 틀린 묶음으로 진단한다 */
  function groups(q) {
    if (q.kind === 'span') return [['aH', 'aM'], ['bH', 'bM'], ['h', 'm']];
    if (q.kind === 'arrive') return [['aH', 'aM'], ['bH', 'bM'], ['dc', 'ap', 'h', 'm']];
    if (q.kind === 'zone') return [['h24'], ['mo', 'd', 'ap', 'h', 'm', 's']];
    return [['diff'], ['mo', 'd', 'ap', 'h', 'm', 's']];
  }

  function inputKeys(q) { return [].concat.apply([], groups(q)); }

  function tAns(r) { var a = timeAnswer(r); return [a.mo, a.d, a.ap, a.h, a.m, a.s]; }
  function hm(v) { return [Math.floor(v / HOUR), Math.floor(v / 60) % 60]; }

  /** 각 묶음의 [진단, 값 배열] — 앞에 있을수록 먼저 본다 */
  function mistakeTable(q, gi) {
    var t = [];
    if (q.kind === 'span' || q.kind === 'arrive') {
      var S = hm(q.s);
      if (gi === 0) {
        t.push(['noPm', hm(DAY - (q.s - HALF))]);
        if (S[1]) t.push(['keepHour', [24 - S[0], 60 - S[1]]], ['noBorrow', [24 - S[0], S[1]]], ['borrow100', [23 - S[0], 100 - S[1]]]);
      } else if (q.kind === 'span') {
        if (gi === 1) t.push(['addTwelve', hm(q.e + HALF)]);
        else {
          var A = hm(q.a), B = hm(q.e);
          if (A[1] + B[1] >= 60) t.push(['noCarry', [A[0] + B[0], A[1] + B[1]]]);
          var s12 = q.s - HALF;
          t.push(['subtract', hm(Math.abs(s12 - q.e))], ['noPm', hm(DAY - s12 + q.e)]);
        }
      } else if (gi === 1) {
        t.push(['lenOnly', hm(q.len)], ['addBoth', hm(q.len + q.a)]);
      } else {
        // 오후를 빼고 12시간 시계로 더하면 오전·오후만 뒤바뀐다 (토요일 오후 7시 30분)
        var r = q.answer;
        t.push(['sameDay', [0, r.ap, r.h, r.m]], ['noNext', [0, 1 - r.ap, r.h, r.m]], ['noNext', [1, 1 - r.ap, r.h, r.m]]);
      }
    } else if (gi === 0) {
      if (q.kind === 'zone') {
        t.push(['wrongWay', [Math.floor(mod(q.t - q.delta) / HOUR)]], ['absDiff', [Math.abs(Math.floor(q.t / HOUR) - q.diff)]]);
      } else {
        t.push(['diffRev', [24 - q.diff]], ['diffNoPm', [Math.abs(h12(q.ref.t) - h12(q.refCity.t))]]);
      }
    } else {
      var a = tAns(q.r);
      t.push(['wrongWay', tAns(shift(q.mo, q.d, q.t, -q.delta))], ['sameDate', [a[0], q.d].concat(a.slice(2))],
        ['ampm', [a[0], a[1], 1 - a[2]].concat(a.slice(3))]);
    }
    return t.filter(function (r) { return r[1].every(function (x) { return x >= 0; }); });
  }

  function correctGroup(q, gi) {
    return groups(q)[gi].map(function (k) { return q.answer[k]; });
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

  /** 오전 0시·낮 12시처럼 헷갈리는 시각은 피한다 */
  function plain(v) { var h = Math.floor(v / HOUR); return h !== 0 && h !== 12; }

  function generate(kind, rng) {
    rng = rng || Math.random;
    for (var tries = 0; tries < 5000; tries++) {
      var q;
      if (kind === 'span') {
        var s = randInt(rng, 19, 23) * HOUR + randInt(rng, 1, 11) * 300;
        var e = randInt(rng, 1, 8) * HOUR + randInt(rng, 0, 11) * 300;
        q = makeSpan(randInt(rng, 0, 6), s, e, pick(rng, WHO), pick(rng, PLACES));
      } else if (kind === 'arrive') {
        var s2 = randInt(rng, 17, 23) * HOUR + (rng() < 0.4 ? 0 : randInt(rng, 1, 11) * 300);
        var len = randInt(rng, 3, 14) * HOUR + randInt(rng, 0, 11) * 300;
        q = makeArrive(randInt(rng, 0, 6), s2, len, pick(rng, PLACES));
        if (q.b <= 0 || q.t >= DAY || !plain(q.t)) continue;
      } else if (kind === 'zone') {
        var c = pick(rng, CITIES), toCity = rng() < 0.6;
        var t = randInt(rng, 1, 23) * HOUR + randInt(rng, 0, 59) * 60 + randInt(rng, 1, 59);
        q = makeZone(c[0], c[1], randInt(rng, 1, 12), randInt(rng, 2, 27), t, toCity);
        if (!plain(t) || !plain(q.r.t)) continue;
        if (q.r.d === q.d && rng() < 0.8) continue;          // 대개 날짜가 바뀐다
      } else {
        var c2 = pick(rng, CITIES.filter(function (x) { return x[1] >= 5; }));
        var ref = { mo: randInt(rng, 1, 12), d: randInt(rng, 2, 27), t: randInt(rng, 1, c2[1] - 1) * HOUR + randInt(rng, 1, 59) * 60 };
        var at = randInt(rng, 1, 23) * HOUR + randInt(rng, 0, 59) * 60 + randInt(rng, 1, 59);
        q = makeZone2(c2[0], c2[1], ref, { mo: randInt(rng, 1, 12), d: randInt(rng, 2, 27), t: at });
        if (!plain(ref.t) || !plain(q.refCity.t) || !plain(at) || !plain(q.r.t) || q.refCity.d === ref.d) continue;
        if (q.r.d === q.d && rng() < 0.7) continue;
      }
      if (!distinctMistakes(q)) continue;
      return q;
    }
    throw new Error('generate: ' + kind);
  }

  var SHEETS = {
    span: [makeSpan(0, 21 * HOUR + 55 * 60, 4 * HOUR + 15 * 60, '선우네 가족', '싱가포르'),
      makeSpan(6, 20 * HOUR + 55 * 60, 3 * HOUR + 50 * 60, '연지 아버지', '자카르타')],
    arrive: [makeArrive(5, 22 * HOUR, 9 * HOUR + 30 * 60, '두바이')],
    zone: [makeZone('런던', 8, 8, 3, 6 * HOUR + 10 * 60 + 55, true)],
    zone2: [makeZone2('몬트리올', 13, { mo: 4, d: 5, t: 7 * HOUR + 19 * 60 }, { mo: 7, d: 17, t: 13 * HOUR + 25 * 60 + 40 })]
  };

  function worksheet(kind, i) { return (SHEETS[kind] || [])[i || 0] || null; }

  // ------------------------------------------------------------------ 글

  function questionText(q) {
    if (q.kind === 'span') {
      return josa(q.who, '은', '는') + ' ' + DAYS[q.day] + ' ' + clock(q.s) + '에 인천 공항에서 비행기를 타고 다음 날 ' + clock(q.e) +
        '(한국 시각)에 ' + q.place + '에 도착했습니다. ' + josa(q.who, '이', '가') + ' 비행기를 탄 시간은 몇 시간 몇 분일까요?';
    }
    if (q.kind === 'arrive') {
      return '인천 공항에서 ' + q.place + '까지는 비행기로 ' + josa(dur(q.len), '이', '가') + ' 걸립니다. ' + DAYS[q.day] + ' ' + clock(q.s) +
        '에 인천 공항을 출발한 비행기가 ' + q.place + '에 도착하는 요일과 시각을 한국 시각으로 구해 보세요.';
    }
    var head = '서울은 ' + q.city + '보다 ' + q.diff + '시간 빠릅니다. ';
    if (q.kind === 'zone') {
      var from = q.toCity ? '서울' : q.city, to = q.toCity ? q.city : '서울';
      return head + josa(from, '이', '가') + ' ' + date(q.mo, q.d) + ' ' + clock(q.t) + '이면' + ' ' +
        josa(to, '은', '는') + ' 몇 월 며칠 몇 시 몇 분 몇 초일까요?';
    }
    return '서울이 ' + date(q.ref.mo, q.ref.d) + ' ' + clock(q.ref.t) + '일 때 ' + josa(q.city, '은', '는') + ' ' +
      date(q.refCity.mo, q.refCity.d) + ' ' + clock(q.refCity.t) + '입니다. 지금 ' + josa(q.city, '이', '가') + ' ' +
      date(q.mo, q.d) + ' ' + josa(clock(q.t), '이라면', '라면') + ' 서울은 몇 월 며칠 몇 시 몇 분 몇 초일까요?';
  }

  function prompt(q) {
    if (q.kind === 'span') return '밤 12시(24시)를 기준으로 나누어 빈칸을 채워 보세요';
    if (q.kind === 'arrive') return '밤 12시(24시)까지와 그 뒤로 나누어 빈칸을 채워 보세요';
    return '빈칸을 채우고 오전·오후를 골라 보세요';
  }

  function guided() { return true; }

  var U = function (k, unit, label) { return { input: k, unit: unit, label: label || unit }; };
  var AP = { input: 'ap', choices: ['오전', '오후'], label: '오전 또는 오후' };

  function lines(q) {
    if (q.kind === 'span') {
      return [
        [clock(q.s) + ' → 밤 12시: ', U('aH', '시간'), U('aM', '분')],
        ['밤 12시 → ' + clock(q.e) + ': ', U('bH', '시간'), U('bM', '분')],
        ['비행기를 탄 시간: ', U('h', '시간'), U('m', '분')]
      ];
    }
    if (q.kind === 'arrive') {
      return [
        [clock(q.s) + ' → 밤 12시: ', U('aH', '시간'), U('aM', '분')],
        ['밤 12시 뒤에 더 나는 시간: ', U('bH', '시간'), U('bM', '분')],
        ['도착: ', { input: 'dc', choices: q.days, label: '요일' }, AP, U('h', '시'), U('m', '분')]
      ];
    }
    var to = q.kind === 'zone' && q.toCity ? q.city : '서울';
    var first = q.kind === 'zone'
      ? [to + ' 시각을 24시간제로: ', U('h24', '시', '24시간제 시')]
      : ['서울이 ' + q.city + '보다 빠른 시간: ', U('diff', '시간')];
    return [first, [to + ': ', U('mo', '월'), U('d', '일'), AP, U('h', '시'), U('m', '분'), U('s', '초')]];
  }

  function answerText(q) {
    if (q.kind === 'span') return dur(q.ans);
    if (q.kind === 'arrive') return q.days[1] + ' ' + clock(q.t);
    return date(q.r.mo, q.r.d) + ' ' + clock(q.r.t);
  }

  function solutionLines(q) {
    if (q.kind === 'span' || q.kind === 'arrive') {
      var out = [clock(q.s) + ' = ' + clock24(q.s) + ', 밤 12시 = 24시 → 24시 − ' + clock24(q.s) + ' = ' + dur(q.a)];
      if (q.kind === 'span') {
        out.push('밤 12시부터 다음 날 ' + clock(q.e) + '까지 ' + dur(q.e));
        out.push(dur(q.a) + ' + ' + dur(q.e) + ' = ' + dur(q.ans) + (hm(q.a)[1] + hm(q.e)[1] >= 60 ? ' (60분 = 1시간으로 올려요)' : ''));
      } else {
        out.push(dur(q.len) + ' − ' + dur(q.a) + ' = ' + dur(q.b) + ' — 밤 12시 뒤로 ' + dur(q.b) + ' 더 날아요');
        out.push('다음 날 ' + q.days[1] + ' 0시 + ' + dur(q.b) + ' = ' + clock24(q.t) + ' = ' + clock(q.t));
      }
      return out;
    }
    var from = q.kind === 'zone' && q.toCity ? '서울' : q.city, to = q.kind === 'zone' && q.toCity ? q.city : '서울';
    var out2 = [];
    if (q.kind === 'zone2') {
      out2.push(date(q.refCity.mo, q.refCity.d) + ' ' + clock(q.refCity.t) + ' = ' + clock24(q.refCity.t) + ', 밤 12시까지 ' +
        dur(DAY - q.refCity.t) + ', 그 뒤 ' + dur(q.ref.t) + ' → 서울이 ' + q.diff + '시간 빨라요');
    }
    var h = Math.floor(q.t / HOUR), sign = q.delta < 0 ? '−' : '+';
    var raw = Math.floor((q.t + q.delta) / HOUR);
    var step = from + ' ' + clock(q.t) + (isPm(q.t) ? ' = ' + clock24(q.t) : '') + ' → ' + h + '시 ' + sign + ' ' + q.diff + '시간';
    if (raw < 0) step += ' — 뺄 수 없으니 하루 전으로: ' + (h + 24) + '시 − ' + q.diff + '시간 = ' + (raw + 24) + '시, 날짜는 하루 전';
    else if (raw >= 24) step += ' = ' + raw + '시 — 24시를 넘으니 ' + raw + ' − 24 = ' + (raw - 24) + '시, 날짜는 하루 뒤';
    else step += ' = ' + raw + '시';
    out2.push(step);
    out2.push(to + ': ' + date(q.r.mo, q.r.d) + ' ' + clock24(q.r.t) + ' = ' + clock(q.r.t));
    return out2;
  }

  function hint(q) {
    if (q.kind === 'span') return '오후 시각에 12를 더해 24시간제로 바꾸고, 밤 12시(24시)까지와 그 뒤로 나누어 더해요.';
    if (q.kind === 'arrive') return '출발해서 밤 12시까지 몇 시간인지 먼저 구해요. 남은 비행 시간은 다음 날 0시부터 세요.';
    if (q.kind === 'zone') {
      return (q.toCity ? '서울이 빠르니 ' + q.city + '는 ' + q.diff + '시간 빼요.' : '서울이 빠르니 ' + q.diff + '시간 더해요.') +
        ' 0시를 지나 거꾸로 가면 하루 전, 24시를 넘으면 하루 뒤예요.';
    }
    return '먼저 두 시각이 몇 시간 차이인지 구해요. 날짜가 하루 다르니 밤 12시를 기준으로 나누어 세요.';
  }

  // ------------------------------------------------------------------ 채점

  function parseNum(text) {
    var s = String(text == null ? '' : text)
      .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[\s,]+/g, '')
      .replace(/(시간|시|분|초|월|일)$/, '');
    if (!s) return { error: 'empty' };
    if (!/^\d{1,4}$/.test(s)) return { error: 'format' };
    return { value: Number(s) };
  }

  /**
   * 채점. value = 칸마다 수 (고르는 칸은 고른 순서 0, 1). 돌려주는 값: {correct, ok, mistake, step}.
   *   span·arrive 첫 칸: noPm (오후 시각에 12를 안 더함), keepHour (60분을 내리고 시는 그대로), noBorrow, borrow100
   *   span: addTwelve (오전 시각에 12를 더함), noCarry (60분을 안 올림), subtract (두 시각을 그냥 뺌), noPm
   *   arrive: lenOnly·addBoth (남은 비행 시간), sameDay (요일이 그대로), noNext (12시간 시계로 더해 오전·오후가 뒤바뀜), over24
   *   zone: wrongWay (거꾸로 더하거나 뺌), absDiff (시에서 시차를 거꾸로 뺌), sameDate, ampm, h24 (24시간제로 씀)
   *   zone2: diffRev (24 − 시차), diffNoPm (오전·오후를 무시한 시끼리 차), 나머지는 zone 과 같다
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
      if (res.mistake === 'calc' && gi === gs.length - 1) {
        if (q.kind === 'arrive' && value.h === Math.floor((q.s + q.len) / HOUR) && value.m === q.answer.m) res.mistake = 'over24';
        else if ((q.kind === 'zone' || q.kind === 'zone2') && value.h === Math.floor(q.r.t / HOUR) && value.h > 12 &&
          value.m === q.answer.m && value.s === q.answer.s) res.mistake = 'h24';
      }
      return res;
    }
    res.correct = true;
    return res;
  }

  function tip(q, value, res) {
    var to = q.kind === 'zone' && q.toCity ? q.city : '서울';
    switch (res.mistake) {
      case 'noPm': return josa(clock(q.s), '은', '는') + ' ' + josa(clock24(q.s), '이에요', '예요') + '. 오후 시각은 12를 더해 24시간제로 바꾼 뒤 밤 12시(24시)까지 세요.';
      case 'keepHour': return '1시간을 60분으로 내렸으면 시에서 1을 빼요. 24시 − ' + clock24(q.s) + ' = ' + dur(q.a) + '.';
      case 'noBorrow': return '0분에서 ' + hm(q.s)[1] + '분을 뺄 수 없어요. 24시를 23시 60분으로 바꿔서 빼요.';
      case 'borrow100': return '1시간은 60분이에요. 100분으로 내리면 안 돼요.';
      case 'addTwelve': return josa(clock(q.e), '은', '는') + ' 밤 12시에서 ' + dur(q.e) + ' 지난 시각이에요. 오전 시각은 그대로예요.';
      case 'noCarry': return '분끼리 더해 60분이 넘으면 1시간으로 올려요.';
      case 'subtract':
        return '두 시각을 그냥 빼면 안 돼요. 날짜가 바뀌었으니 밤 12시까지 ' + dur(q.a) + ', 그 뒤로 ' + josa(dur(q.e), '을', '를') + ' 더해요.';
      case 'lenOnly': return '비행 시간 전체예요. 밤 12시 전에 이미 ' + dur(q.a) + ' 날았으니 그만큼 빼요.';
      case 'addBoth': return '밤 12시 전에 난 ' + josa(dur(q.a), '은', '는') + ' 비행 시간에서 빼야 해요.';
      case 'sameDay': return '밤 12시를 지나면 다음 날이에요. ' + q.days[0] + ' 다음 날은 ' + q.days[1] + '이에요.';
      case 'noNext':
        return josa(clock(q.s), '은', '는') + ' ' + josa(clock24(q.s), '이에요', '예요') + '. ' + clock24(q.s) + ' + ' + josa(dur(q.len), '은', '는') + ' 밤 12시를 넘어 다음 날 ' + josa(clock(q.t), '이에요', '예요') + '.';
      case 'ampm':
        return josa(clock24(q.r.t), '은', '는') + ' ' + josa(clock(q.r.t), '이에요', '예요') + '. 낮 12시 전은 오전, 뒤는 오후.';
      case 'over24':
        return clock24(q.s) + ' + ' + dur(q.len) + '처럼 24시를 넘으면 24를 빼고 하루 뒤로 넘겨요. 다음 날 ' + josa(clock(q.t), '이에요', '예요') + '.';
      case 'wrongWay':
        return q.delta < 0
          ? '서울이 ' + q.diff + '시간 빠르니 ' + q.city + '는 서울보다 ' + q.diff + '시간 늦어요. 더하지 말고 빼요.'
          : '서울이 ' + q.diff + '시간 빠르니 서울은 ' + q.city + '보다 ' + q.diff + '시간 뒤예요. 빼지 말고 더해요.';
      case 'absDiff':
        return Math.floor(q.t / HOUR) + '시에서 ' + q.diff + '시간을 뺄 수 없으면 하루 전 ' + (Math.floor(q.t / HOUR) + 24) + '시로 바꿔서 빼요.';
      case 'sameDate':
        return Math.floor((q.t + q.delta) / HOUR) < 0
          ? '0시보다 앞으로 갔으니 하루 전이에요. ' + to + '는 ' + date(q.r.mo, q.r.d) + '.'
          : '24시를 넘었으니 하루 뒤예요. ' + to + '는 ' + date(q.r.mo, q.r.d) + '.';
      case 'h24': return josa(clock24(q.r.t), '은', '는') + ' 오후 ' + h12(q.r.t) + '시예요. 오후를 골랐으면 12를 빼서 써요.';
      case 'diffRev':
        return josa(q.city, '이', '가') + ' 하루 전이니 ' + q.city + ' 시각이 더 늦어요. ' + clock24(q.refCity.t) + '에서 밤 12시까지 ' +
          dur(DAY - q.refCity.t) + ', 그 뒤 ' + josa(dur(q.ref.t), '을', '를') + ' 더해요.';
      case 'diffNoPm':
        return josa(clock(q.refCity.t), '은', '는') + ' ' + clock24(q.refCity.t) + '이고, 날짜도 하루 달라요. 밤 12시를 기준으로 나누어 세요.';
      default:
        if (q.kind === 'span') {
          return ['24시 − ' + josa(clock24(q.s), '을', '를') + ' 다시 계산해 보세요.', '밤 12시(0시)부터 ' + clock(q.e) + '까지는 ' + josa(dur(q.e), '이에요', '예요') + '.',
            '두 시간을 더해요. 60분 = 1시간.'][res.step || 0];
        }
        if (q.kind === 'arrive') {
          return ['24시 − ' + josa(clock24(q.s), '을', '를') + ' 다시 계산해 보세요.', dur(q.len) + ' − ' + josa(dur(q.a), '을', '를') + ' 다시 계산해 보세요.',
            '다음 날 0시부터 ' + dur(q.b) + ' 지난 시각이에요.'][res.step || 0];
        }
        if (res.step === 0 && q.kind === 'zone2') return '두 시각 사이가 몇 시간인지 밤 12시를 기준으로 나누어 세요.';
        if (res.step === 0) return josa(clock(q.t), '은', '는') + ' ' + josa(clock24(q.t), '이에요', '예요') + '. 여기서 ' + q.diff + '시간 ' + (q.delta < 0 ? '빼요.' : '더해요.');
        return '날짜, 오전·오후, 시·분·초를 하나씩 확인해 보세요. 분과 초는 그대로예요.';
    }
  }

  // ------------------------------------------------------------------ 그림

  /** 밤 12시를 가운데 둔 시간 띠 (span·arrive) */
  function timeline(q, reveal) {
    var s = q.s, e = q.kind === 'span' ? DAY + q.e : q.s + q.len;
    var hide = q.kind === 'arrive' && !reveal;   // 도착 시각은 풀기 전에 띠에서 드러내지 않는다
    var H0 = Math.floor(s / HOUR), H1 = hide ? H0 + 16 : Math.max(Math.ceil(e / HOUR), H0 + 6);
    if (hide) e = H1 * HOUR;
    var L = 14, W = 330, k = W / ((H1 - H0) * HOUR), X = function (v) { return (L + (v - H0 * HOUR) * k).toFixed(1); };
    var out = [], mid = X(DAY), y = 58;
    var days = q.kind === 'span' ? [DAYS[q.day], DAYS[(q.day + 1) % 7]] : q.days;
    out.push('<text class="fl-day" x="' + (Number(mid) - 8) + '" y="14" text-anchor="end">← ' + days[0] + '</text>');
    out.push('<text class="fl-day" x="' + (Number(mid) + 8) + '" y="14">' + days[1] + ' →</text>');
    out.push('<path class="fl-axis" d="M' + L + ' ' + y + 'H' + (L + W) + '"/>');
    for (var h = H0; h <= H1; h++) {
      var x = X(h * HOUR), hh = h % 24 || 24;
      out.push('<path class="fl-tick" d="M' + x + ' ' + (y - 5) + 'v10"/>');
      out.push('<text class="fl-num" x="' + x + '" y="' + (y + 19) + '" text-anchor="middle">' + hh + '</text>');
    }
    out.push('<path class="fl-mid" d="M' + mid + ' 20V' + (y + 26) + '"/>');
    out.push('<circle class="fl-pt" cx="' + X(s) + '" cy="' + y + '" r="4.5"/>');
    out.push('<text class="fl-lab" x="' + X(s) + '" y="' + (y - 12) + '" text-anchor="middle">출발</text>');
    if (!hide) {
      out.push('<circle class="fl-pt" cx="' + X(e) + '" cy="' + y + '" r="4.5"/>');
      out.push('<text class="fl-lab" x="' + X(e) + '" y="' + (y - 12) + '" text-anchor="middle">도착</text>');
    }
    var by = y + 40;
    var seg = function (x1, x2, text, cls) {
      return '<path class="fl-seg ' + cls + '" d="M' + x1 + ' ' + by + 'H' + x2 + 'M' + x1 + ' ' + (by - 5) + 'v10M' + x2 + ' ' + (by - 5) + 'v10"/>' +
        '<text class="fl-seglab" x="' + ((Number(x1) + Number(x2)) / 2).toFixed(1) + '" y="' + (by + 17) + '" text-anchor="middle">' + text + '</text>';
    };
    out.push(seg(X(s), mid, reveal ? dur(DAY - s) : '?', 'is-a'));
    out.push(seg(mid, X(e), reveal ? dur(e - DAY) : hide ? '? 더 날아요 — 도착 ?' : '?', 'is-b' + (hide ? ' is-open' : '')));
    return '<svg class="fig fl" viewBox="0 0 ' + (W + 2 * L) + ' ' + (by + 24) + '" style="max-width:420px" role="img" aria-label="밤 12시를 지나는 시간 띠">' +
      out.join('') + '</svg>' + (reveal ? '<p class="fl-note">' + (q.kind === 'span' ? '비행기를 탄 시간: ' + dur(q.ans) : '도착: ' + answerText(q)) + '</p>' : '');
  }

  function figure(q, reveal) {
    if (q.kind === 'span' || q.kind === 'arrive') return timeline(q, reveal);
    var to = q.kind === 'zone' && q.toCity ? q.city : '서울', from = to === '서울' ? q.city : '서울';
    var rows = [];
    if (q.kind === 'zone2') {
      rows.push(['서울', date(q.ref.mo, q.ref.d) + ' ' + clock(q.ref.t)], [q.city, date(q.refCity.mo, q.refCity.d) + ' ' + clock(q.refCity.t)]);
    }
    var cells = function (r, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><th>' + r[0] + '</th><td>' + r[1] + '</td></tr>'; };
    var html = rows.length ? '<table class="qt fl-tab"><caption>' + (reveal ? '서울이 ' + q.diff + '시간 빨라요' : '같은 순간') + '</caption>' +
      rows.map(function (r) { return cells(r); }).join('') + '</table>' : '';
    return html + '<table class="qt fl-tab">' + (rows.length ? '<caption>지금</caption>' : '') + cells([from, date(q.mo, q.d) + ' ' + clock(q.t)]) +
      cells([to, reveal ? answerText(q) : '?'], 'last') + '</table>';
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
