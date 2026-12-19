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
 * 「시차」(시차를 알려 주고 시각 구하기)와 「시차 구하기」(시차를 먼저 알아내고 시각 구하기) 사이를 잇는 두 단계:
 *   같은 날 시차    서울 8월 3일 오후 6시 10분 = 런던 8월 3일 오전 10시 10분 → 18시 10분 − 10시 10분 = 8시간 (5-2 를 거꾸로).
 *   밤을 넘긴 시차  5-4 의 앞 절반만 — 몬트리올 오후 6시 19분 → 밤 12시 5시간 41분, → 서울 오전 7시 19분 7시간 19분, 합 13시간.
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

  // span: 밤을 넘긴 시간, arrive: 도착 요일과 시각, zone: 시차, gap: 같은 날 시차, gap2: 밤을 넘긴 시차, zone2: 시차 구하기
  var KINDS = ['span', 'arrive', 'zone', 'gap', 'gap2', 'zone2'];

  var DAY = 86400, HOUR = 3600, HALF = 43200;
  var DAYS = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  var WHO = ['선우네 가족', '연지 아버지', '하은이 이모', '도윤이네 가족', '민서 삼촌'];
  var PLACES = ['싱가포르', '자카르타', '방콕', '하노이', '시드니', '두바이', '발리'];
  // 서울이 몇 시간 빠른지 (여름 기준)
  var CITIES = [['런던', 8], ['파리', 7], ['로마', 7], ['모스크바', 6], ['두바이', 5], ['방콕', 2], ['뉴욕', 13], ['몬트리올', 13], ['밴쿠버', 16]];
  // 두 시각으로 시차를 알아내는 문제는 5시간 넘게 차이 나는 도시만
  var FAR = CITIES.filter(function (x) { return x[1] >= 5; });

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

  /** 같은 날 시차: 서울이 ref 일 때 city 는 같은 날 ref − diff. 24시간제로 바꿔 빼면 시차 */
  function makeGap(city, diff, ref, cityFirst) {
    var q = { kind: 'gap', city: city, diff: diff, ref: ref, cityFirst: !!cityFirst };
    q.refCity = shift(ref.mo, ref.d, ref.t, -diff * HOUR);
    q.answer = { sH: Math.floor(ref.t / HOUR), cH: Math.floor(q.refCity.t / HOUR), diff: diff };
    return q;
  }

  /**
   * 밤을 넘긴 시차: city 는 하루 전 오후 s, 서울은 오전 e. 밤을 넘긴 시간(span)처럼 밤 12시로 나누어 더한다 —
   * s, e, a 를 span 과 같은 뜻으로 두어 앞 두 줄의 진단과 도움말을 함께 쓴다.
   */
  function makeGap2(city, diff, ref, cityFirst) {
    var q = { kind: 'gap2', city: city, diff: diff, ref: ref, cityFirst: !!cityFirst };
    q.refCity = shift(ref.mo, ref.d, ref.t, -diff * HOUR);
    q.s = q.refCity.t; q.e = ref.t; q.a = DAY - q.s;
    q.answer = { aH: hms(q.a)[0], aM: hms(q.a)[1], bH: hms(q.e)[0], bM: hms(q.e)[1], diff: diff };
    return q;
  }

  /** 단계마다 [칸 묶음] — 처음 틀린 묶음으로 진단한다 */
  function groups(q) {
    if (q.kind === 'span') return [['aH', 'aM'], ['bH', 'bM'], ['h', 'm']];
    if (q.kind === 'arrive') return [['aH', 'aM'], ['bH', 'bM'], ['dc', 'ap', 'h', 'm']];
    if (q.kind === 'gap') return [['sH'], ['cH'], ['diff']];
    if (q.kind === 'gap2') return [['aH', 'aM'], ['bH', 'bM'], ['diff']];
    if (q.kind === 'zone') return [['h24'], ['mo', 'd', 'ap', 'h', 'm', 's']];
    return [['diff'], ['mo', 'd', 'ap', 'h', 'm', 's']];
  }

  function inputKeys(q) { return [].concat.apply([], groups(q)); }

  function tAns(r) { var a = timeAnswer(r); return [a.mo, a.d, a.ap, a.h, a.m, a.s]; }
  function hm(v) { return [Math.floor(v / HOUR), Math.floor(v / 60) % 60]; }

  /** 각 묶음의 [진단, 값 배열] — 앞에 있을수록 먼저 본다 */
  function mistakeTable(q, gi) {
    var t = [];
    if (q.kind === 'gap') {
      // 서울·도시 시각을 24시간제로, 그다음 시차
      var v = gi === 0 ? q.ref.t : q.refCity.t;
      if (gi < 2) t.push(isPm(v) ? ['to24', [h12(v)]] : ['am12', [Math.floor(v / HOUR) + 12]]);
      else if (isPm(q.ref.t) !== isPm(q.refCity.t)) t.push(['diffNoPm', [Math.abs(h12(q.ref.t) - h12(q.refCity.t))]]);
    } else if (q.kind === 'span' || q.kind === 'arrive' || q.kind === 'gap2') {
      var S = hm(q.s);
      if (gi === 0) {
        t.push(['noPm', hm(DAY - (q.s - HALF))]);
        if (S[1]) t.push(['keepHour', [24 - S[0], 60 - S[1]]], ['noBorrow', [24 - S[0], S[1]]], ['borrow100', [23 - S[0], 100 - S[1]]]);
      } else if (gi === 1 && q.kind !== 'arrive') {
        t.push(['addTwelve', hm(q.e + HALF)]);
      } else if (q.kind === 'gap2') {
        var A2 = hm(q.a), B2 = hm(q.e);
        if (A2[1] + B2[1] >= 60) t.push(['noCarry', [A2[0] + B2[0]]]);
        t.push(['diffRev', [24 - q.diff]], ['diffNoPm', [Math.abs(h12(q.e) - h12(q.s))]]);
      } else if (q.kind === 'span') {
        var A = hm(q.a), B = hm(q.e);
        if (A[1] + B[1] >= 60) t.push(['noCarry', [A[0] + B[0], A[1] + B[1]]]);
        var s12 = q.s - HALF;
        t.push(['subtract', hm(Math.abs(s12 - q.e))], ['noPm', hm(DAY - s12 + q.e)]);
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
      } else if (kind === 'gap') {
        var c3 = pick(rng, FAR);
        var st = randInt(rng, c3[1] + 1, 23) * HOUR + (rng() < 0.3 ? 0 : randInt(rng, 1, 59) * 60);
        q = makeGap(c3[0], c3[1], { mo: randInt(rng, 1, 12), d: randInt(rng, 1, 28), t: st }, rng() < 0.35);
        if (!plain(q.ref.t) || !plain(q.refCity.t)) continue;
        if (isPm(q.ref.t) === isPm(q.refCity.t) && rng() < 0.7) continue;   // 대개 오전·오후가 다르다
      } else if (kind === 'gap2') {
        // 도시는 하루 전 오후, 서울은 오전 — 5-4 처럼
        var c4 = pick(rng, FAR);
        var et = randInt(rng, 1, 11) * HOUR + randInt(rng, 1, 59) * 60;
        q = makeGap2(c4[0], c4[1], { mo: randInt(rng, 1, 12), d: randInt(rng, 2, 28), t: et }, rng() < 0.35);
        if (q.refCity.d === q.ref.d || q.s <= 13 * HOUR) continue;
      } else {
        var c2 = pick(rng, FAR);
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
    // 5-2 의 런던 8시간을 거꾸로, 5-4 의 앞 절반
    gap: [makeGap('런던', 8, { mo: 8, d: 3, t: 18 * HOUR + 10 * 60 })],
    gap2: [makeGap2('몬트리올', 13, { mo: 4, d: 5, t: 7 * HOUR + 19 * 60 })],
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
    if (q.kind === 'gap' || q.kind === 'gap2') {
      var A = ['서울', q.ref], B = [q.city, q.refCity];
      if (q.cityFirst) { var x = A; A = B; B = x; }
      return josa(A[0], '이', '가') + ' ' + date(A[1].mo, A[1].d) + ' ' + clock(A[1].t) + '일 때 ' + josa(B[0], '은', '는') + ' ' +
        date(B[1].mo, B[1].d) + ' ' + clock(B[1].t) + '입니다. 서울은 ' + q.city + '보다 몇 시간 빠를까요?';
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
    if (q.kind === 'span' || q.kind === 'gap2') return '밤 12시(24시)를 기준으로 나누어 빈칸을 채워 보세요';
    if (q.kind === 'arrive') return '밤 12시(24시)까지와 그 뒤로 나누어 빈칸을 채워 보세요';
    if (q.kind === 'gap') return '두 시각을 24시간제로 바꾸어 빈칸을 채워 보세요';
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
    if (q.kind === 'gap') {
      // 분은 두 도시가 같으니 칸 뒤에 그대로 쓴다
      var to24 = function (name, v, key) {
        var row = [name + ' ' + clock(v) + ' = ', U(key, '시', name + ' 24시간제 시')];
        if (hms(v)[1]) row.push(hms(v)[1] + '분');
        return row;
      };
      return [to24('서울', q.ref.t, 'sH'), to24(q.city, q.refCity.t, 'cH'), ['서울이 ' + q.city + '보다 빠른 시간: ', U('diff', '시간')]];
    }
    if (q.kind === 'gap2') {
      return [
        [q.city + ' ' + clock(q.s) + ' → 밤 12시: ', U('aH', '시간'), U('aM', '분')],
        ['밤 12시 → 서울 ' + clock(q.e) + ': ', U('bH', '시간'), U('bM', '분')],
        ['서울이 ' + q.city + '보다 빠른 시간: ', U('diff', '시간')]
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
    if (q.kind === 'gap' || q.kind === 'gap2') return q.diff + '시간';
    return date(q.r.mo, q.r.d) + ' ' + clock(q.r.t);
  }

  /** 그림 풀이를 글로만 (태그를 뺀 장마다 한 줄) */
  function solutionLines(q) {
    return steps(q).map(function (c) { return (c.no + ' ' + c.title + ': ' + c.says.join(' ')).replace(/<[^>]+>/g, ''); });
  }

  function hint(q) {
    if (q.kind === 'span') return '오후 시각에 12를 더해 24시간제로 바꾸고, 밤 12시(24시)까지와 그 뒤로 나누어 더해요.';
    if (q.kind === 'arrive') return '출발해서 밤 12시까지 몇 시간인지 먼저 구해요. 남은 비행 시간은 다음 날 0시부터 세요.';
    if (q.kind === 'gap') return '오후 시각은 12를 더해 24시간제로 바꿔요. 날짜가 같으니 서울 시각에서 ' + q.city + ' 시각을 빼요. 분은 똑같아요.';
    if (q.kind === 'gap2') return '날짜가 하루 달라요. ' + q.city + ' 시각에서 밤 12시까지, 밤 12시에서 서울 시각까지 나누어 더해요.';
    if (q.kind === 'zone') {
      return (q.toCity ? '서울이 빠르니 ' + josa(q.city, '은', '는') + ' ' + q.diff + '시간 빼요.' : '서울이 빠르니 ' + q.diff + '시간 더해요.') +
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
      case 'noCarry':
        return q.kind === 'gap2'
          ? hm(q.a)[1] + '분 + ' + hm(q.e)[1] + '분 = 60분 = 1시간이에요. 시간에 1을 올려요.'
          : '분끼리 더해 60분이 넘으면 1시간으로 올려요.';
      case 'to24':
      case 'am12':
        var gv = res.step === 0 ? q.ref.t : q.refCity.t;
        return res.mistake === 'to24'
          ? josa(clock(gv), '은', '는') + ' ' + josa(clock24(gv), '이에요', '예요') + '. 오후 시각은 12를 더해 24시간제로 바꿔요.'
          : josa(clock(gv), '은', '는') + ' 낮 12시 전이라 그대로 ' + josa(clock24(gv), '이에요', '예요') + '. 오전 시각에는 12를 더하지 않아요.';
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
          ? '서울이 ' + q.diff + '시간 빠르니 ' + josa(q.city, '은', '는') + ' 서울보다 ' + q.diff + '시간 늦어요. 더하지 말고 빼요.'
          : '서울이 ' + q.diff + '시간 빠르니 서울은 ' + q.city + '보다 ' + q.diff + '시간 뒤예요. 빼지 말고 더해요.';
      case 'absDiff':
        return Math.floor(q.t / HOUR) + '시에서 ' + q.diff + '시간을 뺄 수 없으면 하루 전 ' + (Math.floor(q.t / HOUR) + 24) + '시로 바꿔서 빼요.';
      case 'sameDate':
        return Math.floor((q.t + q.delta) / HOUR) < 0
          ? '0시보다 앞으로 갔으니 하루 전이에요. ' + josa(to, '은', '는') + ' ' + date(q.r.mo, q.r.d) + '.'
          : '24시를 넘었으니 하루 뒤예요. ' + josa(to, '은', '는') + ' ' + date(q.r.mo, q.r.d) + '.';
      case 'h24': return josa(clock24(q.r.t), '은', '는') + ' 오후 ' + h12(q.r.t) + '시예요. 오후를 골랐으면 12를 빼서 써요.';
      case 'diffRev':
        return josa(q.city, '이', '가') + ' 하루 전이니 ' + q.city + ' 시각이 더 늦어요. ' + clock24(q.refCity.t) + '에서 밤 12시까지 ' +
          dur(DAY - q.refCity.t) + ', 그 뒤 ' + josa(dur(q.ref.t), '을', '를') + ' 더해요.';
      case 'diffNoPm':
        if (q.kind === 'gap') {
          var pm = isPm(q.ref.t) ? q.ref.t : q.refCity.t;
          return '오전·오후가 달라서 ' + h12(q.ref.t) + '시와 ' + h12(q.refCity.t) + '시를 바로 빼면 안 돼요. ' + josa(clock(pm), '을', '를') + ' ' +
            josa(clock24(pm), '으로', '로') + ' 바꾼 다음 빼요.';
        }
        return josa(clock(q.refCity.t), '은', '는') + ' ' + clock24(q.refCity.t) + '이고, 날짜도 하루 달라요. 밤 12시를 기준으로 나누어 세요.';
      default:
        if (q.kind === 'gap') {
          var gs = [q.ref.t, q.refCity.t];
          return ['서울 ' + josa(clock(gs[0]), '을', '를') + ' 24시간제로 다시 바꿔 보세요.', q.city + ' ' + josa(clock(gs[1]), '을', '를') + ' 24시간제로 다시 바꿔 보세요.',
            clock24(gs[0]) + ' − ' + josa(clock24(gs[1]), '을', '를') + ' 다시 계산해 보세요. 분은 똑같으니 시끼리 빼요.'][res.step || 0];
        }
        if (q.kind === 'span' || q.kind === 'gap2') {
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

  var FL = 14, FW = 330;   // 띠 왼쪽 여백, 띠 너비 (SVG 너비는 FW + 2 × FL)

  /** 글자 폭 어림 (px) — 한글은 글자 크기만큼, 숫자·기호는 0.6배, 띄어쓰기는 0.3배 */
  function textW(str, size) {
    var w = 0;
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      w += c >= 0xAC00 && c <= 0xD7A3 ? 1 : c === 32 ? 0.3 : 0.6;
    }
    return w * size;
  }

  /**
   * 시간 띠 (SVG 문자열). 눈금 위에 점을 찍고 그 사이를 괄호나 화살표로 잇는다.
   *   lo, hi  보이는 범위 (시, 정수). 0 은 첫날 0시, 24 는 그날 밤 12시. 앞날은 음수.
   *   num     눈금 수 (h → 글). 없으면 24시간제로 쓰고 밤 12시는 24.
   *   cut     {t, cls, left, right, halves} — 밤 12시(날짜)나 낮 12시(오전·오후)를 가르는 세로선과 양쪽 글.
   *           halves 면 양쪽 글을 선 옆이 아니라 왼쪽·오른쪽 칸 가운데에 쓴다.
   *   top     cut 이 없을 때 위 가운데 글 {text, cls}
   *   pts     [{t, lines: [이름, 시각]}] — 두 줄 이름표가 서로 겹치면 첫 줄만 쓴다.
   *   plus    [[h, 글]] — 눈금 수 아래 둘째 줄 (전날에 이어 센 수: 6시 = 30시)
   *   segs    [{a, b, text, cls}] — 아래 괄호, arrow {a, b, text} — 아래 화살표 (a → b)
   */
  function strip(o) {
    var L = FL, W = FW, SW = W + 2 * L, lo = o.lo, hi = o.hi, X, cx, labs;
    var wOf = function (p) { return Math.max(textW(p.lines[0], 12), p.lines[1] ? textW(p.lines[1], 11) : 0); };
    var scale = function () {
      var k = W / ((hi - lo) * HOUR);
      X = function (v) { return (L + (v - lo * HOUR) * k).toFixed(1); };
      cx = o.cut ? Number(X(o.cut.t)) : null;
    };
    // 두 줄 이름표는 점 쪽 칸(그림 끝과 가르는 선 사이) 안에서 점에 가장 가깝게 둔다. 칸이 좁으면 그쪽으로 띠를 늘린다.
    var fit = function () {
      for (var tries = 0; ; tries++) {
        scale();
        labs = o.pts.map(function (p) {
          var px = Number(X(p.t)), half = wOf(p) / 2, before = cx !== null && p.t < o.cut.t;   // 반올림한 자리 말고 시각으로
          var a = cx !== null && !before ? cx + 4 : 2, b = before ? cx - 4 : SW - 2;
          return { x: Math.min(Math.max(px, a + half), b - half), half: half, room: b - a >= 2 * half, before: before };
        });
        var tight = labs.filter(function (l) { return !l.room; })[0];
        if (!tight || tries >= 6) return;
        if (tight.before && lo > (o.min == null ? -99 : o.min)) lo--;
        else if (!tight.before && hi < (o.max == null ? 99 : o.max)) hi++;
        else return;
      }
    };
    var two = o.pts.length > 0 && o.pts.every(function (p) { return p.lines.length > 1; });
    if (two) {
      fit();
      // 서로 겹치면 이름만 쓰고 띠도 처음대로
      if (labs.length === 2 && Math.abs(labs[1].x - labs[0].x) < labs[0].half + labs[1].half + 8) { two = false; lo = o.lo; hi = o.hi; }
    }
    scale();
    var y = two ? 70 : 58, out = [];
    if (o.cut) {
      var cls = o.cut.labCls || 'fl-day';
      if (o.cut.halves) {
        [[L, cx, o.cut.left], [cx, L + W, o.cut.right]].forEach(function (h) {
          if (h[1] - h[0] >= textW(h[2], 12) + 10) {
            out.push('<text class="' + cls + '" x="' + ((h[0] + h[1]) / 2).toFixed(1) + '" y="14" text-anchor="middle">' + h[2] + '</text>');
          }
        });
      } else {
        out.push('<text class="' + cls + '" x="' + (cx - 8) + '" y="14" text-anchor="end">' + o.cut.left + '</text>');
        out.push('<text class="' + cls + '" x="' + (cx + 8) + '" y="14">' + o.cut.right + '</text>');
      }
    } else if (o.top) {
      out.push('<text class="' + o.top.cls + '" x="' + (L + W / 2) + '" y="14" text-anchor="middle">' + o.top.text + '</text>');
    }
    out.push('<path class="fl-axis" d="M' + L + ' ' + y + 'H' + (L + W) + '"/>');
    var thin = W / (hi - lo) < 16;   // 눈금 사이가 좁으면 수는 두 시간마다 (밤 12시는 늘 쓴다)
    for (var h = lo; h <= hi; h++) {
      var x = X(h * HOUR), on = o.on && o.on.indexOf(h) >= 0;
      out.push('<path class="fl-tick" d="M' + x + ' ' + (y - 5) + 'v10"/>');
      // 강조한 눈금(on)은 늘 쓰고, 그 바로 옆 수는 비운다
      if (thin && !on && (h % 2 || (o.on && (o.on.indexOf(h - 1) >= 0 || o.on.indexOf(h + 1) >= 0)))) continue;
      out.push('<text class="fl-num' + (on ? ' is-on' : '') + '" x="' + x + '" y="' + (y + 19) + '" text-anchor="middle">' + (o.num ? o.num(h) : (h % 24 + 24) % 24 || 24) + '</text>');
    }
    if (o.cut) out.push('<path class="' + o.cut.cls + '" d="M' + X(o.cut.t) + ' 20V' + (y + 26) + '"/>');
    o.pts.forEach(function (p, i) {
      var px = X(p.t);
      out.push('<circle class="fl-pt" cx="' + px + '" cy="' + y + '" r="4.5"/>');
      if (!two) {
        out.push('<text class="fl-lab" x="' + px + '" y="' + (y - 12) + '" text-anchor="middle">' + p.lines[0] + '</text>');
        return;
      }
      var lx = labs[i].x.toFixed(1);
      out.push('<text class="fl-lab" x="' + lx + '" y="' + (y - 27) + '" text-anchor="middle">' + p.lines[0] + '</text>');
      out.push('<text class="fl-time" x="' + lx + '" y="' + (y - 13) + '" text-anchor="middle">' + p.lines[1] + '</text>');
    });
    var plus = o.plus || [];
    plus.forEach(function (pl, i) {
      if (thin && (plus.length - 1 - i) % 2) return;   // 점 바로 아래 수는 남긴다
      out.push('<text class="fl-plus" x="' + X(pl[0] * HOUR) + '" y="' + (y + 32) + '" text-anchor="middle">' + pl[1] + '</text>');
    });
    var by = y + 40 + (plus.length ? 12 : 0);
    (o.segs || []).forEach(function (sg) {
      var x1 = X(sg.a), x2 = X(sg.b);
      out.push('<path class="fl-seg ' + sg.cls + '" d="M' + x1 + ' ' + by + 'H' + x2 + 'M' + x1 + ' ' + (by - 5) + 'v10M' + x2 + ' ' + (by - 5) + 'v10"/>' +
        '<text class="fl-seglab" x="' + ((Number(x1) + Number(x2)) / 2).toFixed(1) + '" y="' + (by + 17) + '" text-anchor="middle">' + sg.text + '</text>');
    });
    if (o.arrow) {
      var a1 = Number(X(o.arrow.a)), a2 = Number(X(o.arrow.b)), dir = a2 > a1 ? 1 : -1;
      out.push('<path class="fl-arrow" d="M' + a1 + ' ' + (by - 5) + 'v10M' + a1 + ' ' + by + 'H' + (a2 - dir * 6).toFixed(1) + '"/>');
      var bx = (a2 - dir * 9).toFixed(1);
      out.push('<path class="fl-head" d="M' + a2 + ' ' + by + 'L' + bx + ' ' + (by - 5) + 'V' + (by + 5) + 'Z"/>');
      out.push('<text class="fl-seglab" x="' + ((a1 + a2) / 2).toFixed(1) + '" y="' + (by + 17) + '" text-anchor="middle">' + o.arrow.text + '</text>');
    }
    return '<svg class="fig fl" viewBox="0 0 ' + (W + 2 * L) + ' ' + (by + 24) + '" style="max-width:420px" role="img" aria-label="' + o.aria + '">' +
      out.join('') + '</svg>' + (o.note ? '<p class="fl-note">' + o.note + '</p>' : '');
  }

  /** 밤 12시를 가운데 둔 시간 띠 (span·arrive) */
  function timeline(q, reveal) {
    var s = q.s, e = q.kind === 'span' ? DAY + q.e : q.s + q.len;
    var hide = q.kind === 'arrive' && !reveal;   // 도착 시각은 풀기 전에 띠에서 드러내지 않는다
    var H0 = Math.floor(s / HOUR), H1 = hide ? H0 + 16 : Math.max(Math.ceil(e / HOUR), H0 + 6);
    if (hide) e = H1 * HOUR;
    var days = q.kind === 'span' ? [DAYS[q.day], DAYS[(q.day + 1) % 7]] : q.days;
    var pts = [{ t: s, lines: ['출발'] }];
    if (!hide) pts.push({ t: e, lines: ['도착'] });
    return strip({
      lo: H0, hi: H1, pts: pts, aria: '밤 12시를 지나는 시간 띠',
      cut: { t: DAY, cls: 'fl-mid', left: '← ' + days[0], right: days[1] + ' →' },
      segs: [{ a: s, b: DAY, text: reveal ? dur(DAY - s) : '?', cls: 'is-a' },
        { a: DAY, b: e, text: reveal ? dur(e - DAY) : hide ? '? 더 날아요 — 도착 ?' : '?', cls: 'is-b' + (hide ? ' is-open' : '') }],
      note: reveal ? (q.kind === 'span' ? '비행기를 탄 시간: ' + dur(q.ans) : '도착: ' + answerText(q)) : ''
    });
  }

  /** 같은 날 두 도시의 시각 (gap) — 낮 12시 선으로 오전·오후를 가르고, 눈금은 24시간제 */
  function gapFig(q, reveal) {
    var c = q.refCity.t, s = q.ref.t;
    var lo = Math.max(0, Math.floor(c / HOUR) - 2), hi = Math.min(24, Math.ceil(s / HOUR) + 2);
    while (hi - lo < 8) { if (lo > 0) lo--; if (hi - lo < 8 && hi < 24) hi++; }
    var noon = lo < 12 && hi > 12;
    return strip({
      lo: lo, hi: hi, min: 0, max: 24, num: function (h) { return h; }, aria: '같은 날 두 도시의 시각',
      on: reveal ? [Math.floor(c / HOUR), Math.floor(s / HOUR)] : null,
      cut: noon ? { t: HALF, cls: 'fl-noon', labCls: 'fl-half', halves: true, left: '오전', right: '오후' } : null,
      top: { text: s < HALF ? '오전' : '오후', cls: 'fl-half' },
      pts: [{ t: c, lines: [q.city, clock(c)] }, { t: s, lines: ['서울', clock(s)] }],
      segs: [{ a: c, b: s, text: reveal ? q.diff + '시간' : '? 시간', cls: 'is-d' }],
      note: reveal ? clock24(s) + ' − ' + clock24(c) + ' = ' + q.diff + '시간 → 서울이 ' + q.diff + '시간 빨라요' : ''
    });
  }

  /** 날짜가 다른 두 도시의 시각 (gap2, zone2 풀이) — 밤 12시로 나누어 더한다 */
  function nightFig(q, reveal, bare) {
    var c = q.refCity.t, s = DAY + q.ref.t;
    var lo = Math.floor(c / HOUR) - 1, hi = Math.max(Math.ceil(s / HOUR) + 1, lo + 8);
    return strip({
      lo: lo, hi: hi, aria: '밤 12시를 지나는 두 도시의 시각',
      cut: { t: DAY, cls: 'fl-mid', left: '← ' + date(q.refCity.mo, q.refCity.d), right: date(q.ref.mo, q.ref.d) + ' →' },
      pts: [{ t: c, lines: [q.city, clock(c)] }, { t: s, lines: ['서울', clock(q.ref.t)] }],
      segs: [{ a: c, b: DAY, text: reveal ? dur(DAY - c) : '?', cls: 'is-a' }, { a: DAY, b: s, text: reveal ? dur(q.ref.t) : '?', cls: 'is-b' }],
      note: reveal && !bare ? dur(DAY - c) + ' + ' + dur(q.ref.t) + ' = ' + q.diff + '시간 → 서울이 ' + q.diff + '시간 빨라요' : ''
    });
  }

  /** 시차만큼 앞뒤로 옮기기 (zone, zone2 풀이) — 밤 12시를 넘으면 둘째 줄에 전날에 이어 센 수(25, 26, …) */
  function shiftFig(q, bare) {
    var from = q.t, to = q.t + q.delta;
    var fromName = q.kind === 'zone' && q.toCity ? '서울' : q.city, toName = fromName === '서울' ? q.city : '서울';
    var lo = Math.floor(Math.min(from, to) / HOUR) - 1, hi = Math.ceil(Math.max(from, to) / HOUR) + 1;
    while (hi - lo < 8) { lo--; if (hi - lo < 8) hi++; }
    var o = {
      lo: lo, hi: hi, aria: '시차만큼 옮긴 시각',
      pts: [{ t: from, lines: [fromName, clock(q.t)] }, { t: to, lines: [toName, clock(q.r.t)] }],
      arrow: { a: from, b: to, text: (q.delta < 0 ? '− ' : '+ ') + q.diff + '시간' }
    };
    if (to >= 0 && to < DAY) {
      o.top = { text: date(q.mo, q.d), cls: 'fl-day' };
      return strip(o);
    }
    var cut = to < 0 ? 0 : 24, late = Math.floor(Math.max(from, to) / HOUR);
    var early = to < 0 ? q.r : q, next = to < 0 ? q : q.r;
    o.cut = { t: cut * HOUR, cls: 'fl-mid', left: '← ' + date(early.mo, early.d), right: date(next.mo, next.d) + ' →' };
    o.plus = [];
    for (var h = cut + 1; h <= late; h++) o.plus.push([h, String(h - cut + 24)]);
    var H = late - cut;
    if (!bare) o.note = to < 0 ? H + '시를 전날에 이어 세면 ' + (H + 24) + '시 → ' + (H + 24) + '시 − ' + q.diff + '시간 = ' + Math.floor(mod(to) / HOUR) + '시'
      : Math.floor(from / HOUR) + '시 + ' + q.diff + '시간 = ' + late + '시 → 다음 날 ' + H + '시';
    return strip(o);
  }

  function figure(q, reveal) {
    if (q.kind === 'span' || q.kind === 'arrive') return timeline(q, reveal);
    if (q.kind === 'gap') return gapFig(q, reveal);
    if (q.kind === 'gap2') return nightFig(q, reveal);
    var to = q.kind === 'zone' && q.toCity ? q.city : '서울', from = to === '서울' ? q.city : '서울';
    var rows = [];
    if (q.kind === 'zone2') {
      rows.push(['서울', date(q.ref.mo, q.ref.d) + ' ' + clock(q.ref.t)], [q.city, date(q.refCity.mo, q.refCity.d) + ' ' + clock(q.refCity.t)]);
    }
    var cells = function (r, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><th>' + r[0] + '</th><td>' + r[1] + '</td></tr>'; };
    var html = rows.length ? '<table class="qt fl-tab"><caption>' + (reveal ? '서울이 ' + q.diff + '시간 빨라요' : '같은 순간') + '</caption>' +
      rows.map(function (r) { return cells(r); }).join('') + '</table>' : '';
    // 풀이의 시간 띠는 그림 풀이(explain)의 장 안에 둔다
    return html + '<table class="qt fl-tab">' + (rows.length ? '<caption>지금</caption>' : '') + cells([from, date(q.mo, q.d) + ' ' + clock(q.t)]) +
      cells([to, reveal ? answerText(q) : '?'], 'last') + '</table>';
  }

  // ------------------------------------------------------------------ 그림 풀이

  var UNIT = { mo: '월', d: '일', h: '시', m: '분', s: '초' };
  var DUR = { h: '시간' };   // 걸린 시간은 시 자리를 '시간'으로

  function hr(v) { return Math.floor(v / HOUR); }
  function parts(v) { var p = hms(v); return { h: p[0], m: p[1], s: p[2] }; }

  /** {h: 2, m: 5} → 2시간 5분 (cols 순서, 빈 자리는 건너뛴다) */
  function calcText(cols, vals, u) {
    return cols.filter(function (c) { return vals[c] != null; })
      .map(function (c) { return vals[c] + ((u && u[c]) || UNIT[c]); }).join(' ');
  }

  /**
   * 세로셈 (HTML 표). 자리마다 수 칸과 단위 칸을 두고, 받아내림·받아올림은 위 수 위에 작게 쓴다.
   *   cols        자리 순서 — 'mo' 월, 'd' 일, 'h' 시, 'm' 분, 's' 초
   *   a, b, r     위 수, 아래 수, 답 — {자리: 수}. 없는 자리는 비운다
   *   ua, ub, ur  단위 {자리: 글}. 빠진 자리는 UNIT (걸린 시간은 DUR)
   *   op          '−' 또는 '+'
   *   lend        받아내림 {자리: 새 수} — 원래 수에는 빗금을 긋는다
   *   carry       받아올림 {자리: 1}
   */
  function calc(o) {
    var cols = o.cols, lend = o.lend || {}, carry = o.carry || {};
    var row = function (cls, head, vals, u) {
      return '<tr class="' + cls + '"><th>' + head + '</th>' + cols.map(function (c) {
        var v = vals[c];
        if (v == null) return '<td></td><td></td>';
        return '<td class="n">' + (cls === 'is-top' && lend[c] != null ? '<s>' + v + '</s>' : v) + '</td>' +
          '<td class="u">' + ((u && u[c]) || UNIT[c]) + '</td>';
      }).join('') + '</tr>';
    };
    var marked = cols.some(function (c) { return lend[c] != null || carry[c] != null; });
    var mark = '<tr class="is-mark"><th></th>' + cols.map(function (c) {
      if (lend[c] != null) return '<td class="n is-lend">' + lend[c] + '</td><td></td>';
      if (carry[c] != null) return '<td class="n is-carry">' + carry[c] + '</td><td></td>';
      return '<td></td><td></td>';
    }).join('') + '</tr>';
    var aria = calcText(cols, o.a, o.ua) + ' ' + o.op + ' ' + calcText(cols, o.b, o.ub) + ' = ' + calcText(cols, o.r, o.ur);
    return '<table class="fl-calc" aria-label="' + aria + '">' + (marked ? mark : '') +
      row('is-top', '', o.a, o.ua) + row('is-bot', o.op, o.b, o.ub) + row('is-res', '', o.r, o.ur) + '</table>';
  }

  /** 24시 − 출발 시각. 분이 있으면 24시를 23시 60분으로 받아내린다 */
  function calcToMidnight(v) {
    var p = parts(v);
    if (!p.m) return calc({ cols: ['h'], a: { h: 24 }, b: { h: p.h }, r: { h: 24 - p.h }, ur: DUR, op: '−' });
    return calc({ cols: ['h', 'm'], a: { h: 24, m: 0 }, b: { h: p.h, m: p.m }, r: { h: 23 - p.h, m: 60 - p.m }, ur: DUR, op: '−',
      lend: { h: 23, m: 60 } });
  }

  /** 오전 시각 − 0시: 밤 12시(0시)부터 세면 시각이 곧 걸린 시간 */
  function calcFromMidnight(v) {
    var p = parts(v);
    return calc({ cols: p.m ? ['h', 'm'] : ['h'], a: { h: p.h, m: p.m }, b: { h: 0, m: 0 }, r: { h: p.h, m: p.m }, ur: DUR, op: '−' });
  }

  /** 걸린 시간끼리 더하기·빼기. 분끼리 60이 넘으면 받아올리고, 모자라면 1시간을 60분으로 받아내린다 */
  function calcDur(x, y, op) {
    var X = parts(x), Y = parts(y), R = parts(op === '+' ? x + y : x - y);
    var o = { cols: X.m || Y.m || R.m ? ['h', 'm'] : ['h'], a: X, b: Y, r: R, ua: DUR, ub: DUR, ur: DUR, op: op };
    if (op === '+' && X.m + Y.m >= 60) o.carry = { h: 1 };
    if (op === '−' && X.m < Y.m) o.lend = { h: X.h - 1, m: X.m + 60 };
    return calc(o);
  }

  /** 날짜까지 쓴 시각 ± 시차. 0시 아래로 가면 1일을 24시간으로 받아내리고, 24시를 넘으면 1일로 받아올린다 */
  function calcShift(q) {
    var A = parts(q.t), R = parts(q.r.t), raw = A.h + q.delta / HOUR;
    A.mo = q.mo; A.d = q.d; R.mo = q.r.mo; R.d = q.r.d;
    var o = { cols: ['mo', 'd', 'h', 'm', 's'], a: A, b: { h: q.diff }, ub: DUR, r: R, op: q.delta < 0 ? '−' : '+' };
    if (raw < 0) o.lend = { d: q.d - 1, h: A.h + 24 };
    if (raw >= 24) o.carry = { d: 1 };
    return calc(o);
  }

  /**
   * 오전·오후 → 24시간제 표 (HTML). 위 줄은 시계의 수 1~11, 오전 줄은 그대로, 오후 줄은 12를 더한 수.
   * marks [{t, cls}] 의 시각이 있는 칸을 칠한다 (is-a 주황, is-b 초록, is-c 보라). 0시·12시는 문제에 안 나와 표에도 없다.
   */
  function ampm(marks) {
    var at = function (pm, h) {
      var m = marks.filter(function (k) { return isPm(k.t) === pm && h12(k.t) === h; })[0];
      return m ? m.cls : '';
    };
    var hs = [];
    for (var h = 1; h <= 11; h++) hs.push(h);
    var head = '<tr class="is-head"><th></th>' + hs.map(function (h) {
      var c = at(0, h) || at(1, h);
      return '<td' + (c ? ' class="' + c + '"' : '') + '>' + h + '</td>';
    }).join('') + '</tr>';
    var line = function (pm) {
      return '<tr><th>' + (pm ? '오후<small>+12</small>' : '오전') + '</th>' + hs.map(function (h) {
        var c = at(pm, h);
        return '<td' + (c ? ' class="is-on ' + c + '"' : '') + '>' + (h + 12 * pm) + '</td>';
      }).join('') + '</tr>';
    };
    return '<table class="fl-ampm" aria-label="오전·오후 시각과 24시간제: ' +
      marks.map(function (k) { return clock(k.t) + ' = ' + clock24(k.t); }).join(', ') + '">' +
      '<caption>시계의 수 → 24시간제</caption>' + head + line(0) + line(1) + '</table>';
  }

  /** 시간 띠는 한 줄을 다 쓰고, 그 아래로 세로셈·표가 나란히 온다 */
  function wide(html) { return '<div class="fl-wide">' + html + '</div>'; }

  function chip(name, cls) { return '<span class="fl-chip ' + cls + '">' + name + '</span>'; }

  /** 오전·오후 시각 → 24시간제 한 줄 */
  function to24Say(name, cls, t) {
    return chip(name, cls) + ' ' + clock(t) + ' → <b>' + clock24(t) + '</b>' +
      (isPm(t) ? ' (오후는 12를 더해요: ' + h12(t) + ' + 12 = ' + hr(t) + ')' : ' (오전은 그대로)');
  }

  /** 24시간제 → 오전·오후 한 줄 */
  function from24Say(t) {
    return josa(clock24(t), '은', '는') + (isPm(t) ? ' 오후 줄에 있어요: ' + hr(t) + ' − 12 = ' + h12(t) + ' → <b>' + clock(t) + '</b>'
      : ' 오전 줄에 있어요 → <b>' + clock(t) + '</b>');
  }

  /**
   * 그림 풀이 — 풀이 줄과 짝을 이루는 장들. [{no, title, cls, figs: [HTML], says: [HTML], lines, fix}]
   *   no     1, 2, 3 은 풀이 줄 번호 (같은 날 시차는 두 줄을 한 장에 '1·2'), '먼저'는 시각을 24시간제로 바꾸는 준비
   *   cls    시간 띠의 같은 구간과 같은 색 (is-a 주황, is-b 초록, is-d 파랑, is-n 회색)
   *   lines  이 장이 풀어 주는 풀이 줄, fix 이 장에서 짚을 진단 — 틀린 곳의 도움말을 붙일 장을 고른다 (fix 가 먼저)
   */
  function steps(q) {
    var card = function (no, title, cls, figs, says, lines, fix) {
      return { no: no, title: title, cls: cls, figs: figs, says: says, lines: lines || [], fix: fix || [] };
    };
    var lendSay = function (v) {
      return hm(v)[1] ? ' 0분에서 ' + hm(v)[1] + '분을 뺄 수 없으니 24시를 <b>23시 60분</b>으로 바꿔 빼요.' : '';
    };
    var sumSay = function (a, b) {
      var m = hm(a)[1] + hm(b)[1];
      return m >= 60 ? '분끼리 ' + hm(a)[1] + ' + ' + hm(b)[1] + ' = ' + m + '분 → <b>60분 = 1시간</b>을 시간 자리로 올려요.'
        : '분은 분끼리, 시간은 시간끼리 더해요.';
    };
    var toMid = function (title, v) {
      return card('1', title, 'is-a', [calcToMidnight(v)], ['밤 12시는 <b>24시</b>예요. 24시에서 ' + josa(clock24(v), '을', '를') + ' 빼요.' + lendSay(v)], [0]);
    };

    if (q.kind === 'span') {
      return [
        card('먼저', '두 시각을 24시간제로', 'is-n', [ampm([{ t: q.s, cls: 'is-a' }, { t: q.e, cls: 'is-b' }])],
          [to24Say('출발', 'is-a', q.s), to24Say('도착', 'is-b', q.e)], [], ['noPm', 'addTwelve']),
        toMid('출발 → 밤 12시', q.s),
        card('2', '밤 12시 → 도착', 'is-b', [calcFromMidnight(q.e)],
          ['밤 12시는 다음 날 <b>0시</b>예요. 0시부터 세면 도착 시각 ' + josa(clock24(q.e), '이', '가') + ' 곧 걸린 시간이에요.'], [1]),
        card('3', '두 시간을 더해요', 'is-d', [calcDur(q.a, q.e, '+')],
          [sumSay(q.a, q.e), '비행기를 탄 시간은 <b>' + dur(q.ans) + '</b>' + (jong(dur(q.ans)) ? '이에요.' : '예요.')], [2])
      ];
    }
    if (q.kind === 'arrive') {
      var lenM = hm(q.len)[1], aM = hm(q.a)[1];
      return [
        card('먼저', '출발 시각을 24시간제로', 'is-n', [ampm([{ t: q.s, cls: 'is-a' }])], [to24Say('출발', 'is-a', q.s)], [], ['noPm']),
        toMid('출발 → 밤 12시', q.s),
        card('2', '밤 12시 뒤에 더 나는 시간', 'is-b', [calcDur(q.len, q.a, '−')],
          ['전체 ' + dur(q.len) + ' 가운데 밤 12시 전에 ' + dur(q.a) + ' 날았어요. 남은 시간은 빼서 구해요.' +
            (lenM < aM ? ' ' + lenM + '분에서 ' + aM + '분을 뺄 수 없으니 1시간을 <b>60분</b>으로 바꿔 빼요.' : '')], [1]),
        card('3', '도착 요일과 시각', 'is-d', [calc({ cols: hm(q.b)[1] ? ['h', 'm'] : ['h'], a: { h: 0, m: 0 }, b: parts(q.b), ub: DUR, r: parts(q.t), op: '+' }),
          ampm([{ t: q.t, cls: 'is-b' }])],
        ['밤 12시를 지나면 다음 날이에요: ' + q.days[0] + ' → <b>' + q.days[1] + '</b>', '다음 날 0시부터 ' + dur(q.b) + ' 더 날아요. ' + from24Say(q.t)], [2])
      ];
    }
    if (q.kind === 'gap') {
      var c = q.refCity.t, s = q.ref.t;
      return [
        card('1·2', '두 시각을 24시간제로', 'is-n', [ampm([{ t: c, cls: 'is-a' }, { t: s, cls: 'is-b' }])],
          [to24Say('서울', 'is-b', s), to24Say(q.city, 'is-a', c)], [0, 1]),
        card('3', '24시간제로 바꾼 두 시각을 빼요', 'is-d',
          [calc({ cols: hm(s)[1] ? ['h', 'm'] : ['h'], a: parts(s), b: parts(c), r: { h: q.diff, m: 0 }, ur: DUR, op: '−' })],
          ['날짜가 같으니 서울 시각에서 ' + q.city + ' 시각을 바로 빼요.' + (hm(s)[1] ? ' 분은 똑같아서 시끼리만 빼면 돼요.' : ''),
            '→ 서울이 <b>' + q.diff + '시간</b> 빨라요'], [2])
      ];
    }
    if (q.kind === 'gap2') {
      return [
        card('먼저', '두 시각을 24시간제로', 'is-n', [ampm([{ t: q.s, cls: 'is-a' }, { t: q.e, cls: 'is-b' }])],
          [to24Say(q.city, 'is-a', q.s), to24Say('서울', 'is-b', q.e),
            '날짜가 하루 달라요(' + date(q.refCity.mo, q.refCity.d) + ' → ' + date(q.ref.mo, q.ref.d) + '). 밤 12시를 기준으로 나누어 세요.'],
          [], ['noPm', 'addTwelve']),
        toMid(q.city + ' → 밤 12시', q.s),
        card('2', '밤 12시 → 서울', 'is-b', [calcFromMidnight(q.e)],
          ['밤 12시는 다음 날 <b>0시</b>예요. 0시부터 서울 ' + clock(q.e) + '까지 ' + josa(dur(q.e), '이에요', '예요') + '.'], [1]),
        card('3', '두 시간을 더해요', 'is-d', [calcDur(q.a, q.e, '+')], [sumSay(q.a, q.e), '→ 서울이 <b>' + q.diff + '시간</b> 빨라요'], [2])
      ];
    }

    // zone, zone2 — 시차만큼 옮기고 오전·오후로
    var from = q.kind === 'zone' && q.toCity ? '서울' : q.city;
    var H0 = hr(q.t), raw = H0 + q.delta / HOUR;
    var way = q.delta < 0
      ? '서울이 ' + q.diff + '시간 빠르니 ' + josa(q.city, '은', '는') + ' ' + q.diff + '시간 늦어요 → <b>' + q.diff + '시간 빼요</b>.'
      : '서울이 ' + q.diff + '시간 빠르니 서울은 ' + q.city + '보다 ' + q.diff + '시간 뒤예요 → <b>' + q.diff + '시간 더해요</b>.';
    var over = raw < 0
      ? H0 + '시에서 ' + q.diff + '시간을 뺄 수 없으니 <b>1일을 24시간</b>으로 내려요: ' + q.d + '일 ' + H0 + '시 = ' + (q.d - 1) + '일 ' + (H0 + 24) + '시'
      : raw >= 24 ? '시끼리 ' + H0 + ' + ' + q.diff + ' = ' + raw + ' → <b>24시간을 1일</b>로 올려요: ' + raw + '시 = 1일 ' + (raw - 24) + '시'
        : '0시와 24시 사이라 날짜는 그대로예요.';
    var shiftTitle = q.diff + '시간 ' + (q.delta < 0 ? '빼요' : '더해요');
    var backSays = [from24Say(q.r.t) + (q.r.d !== q.d ? ' — 날짜는 ' + date(q.r.mo, q.r.d) : '')];
    if (q.kind === 'zone') {
      return [
        card('먼저', from + ' 시각을 24시간제로', 'is-n', [ampm([{ t: q.t, cls: 'is-a' }])], [to24Say(from, 'is-a', q.t)]),
        card('1', shiftTitle, 'is-d', [wide(shiftFig(q, true)), calcShift(q)], [way, over], [0], ['wrongWay', 'absDiff', 'sameDate']),
        card('2', '오전·오후로 써요', 'is-b', [ampm([{ t: q.r.t, cls: 'is-b' }])], backSays, [1], ['ampm', 'h24'])
      ];
    }
    var rc = q.refCity.t;
    return [
      card('먼저', '시각을 모두 24시간제로', 'is-n', [ampm([{ t: rc, cls: 'is-a' }, { t: q.ref.t, cls: 'is-b' }, { t: q.t, cls: 'is-c' }])],
        [to24Say(q.city, 'is-a', rc), to24Say('서울', 'is-b', q.ref.t), to24Say('지금 ' + q.city, 'is-c', q.t)]),
      card('1', '시차 알아내기', 'is-d', [wide(nightFig(q, true, true)), calcToMidnight(rc), calcDur(DAY - rc, q.ref.t, '+')],
        [josa(q.city, '이', '가') + ' 하루 전이라 밤 12시를 기준으로 나누어 세요.' + lendSay(rc), sumSay(DAY - rc, q.ref.t),
          '→ 서울이 <b>' + q.diff + '시간</b> 빨라요'], [0]),
      card('2', '지금 시각에 ' + shiftTitle, 'is-d', [wide(shiftFig(q, true)), calcShift(q), ampm([{ t: q.r.t, cls: 'is-b' }])],
        [way, over].concat(backSays), [1])
    ];
  }

  /** 풀고 난 뒤의 그림 풀이 (HTML). 틀렸으면 처음 틀린 곳을 풀어 주는 장에 도움말을 붙인다 */
  function explain(q, res, value) {
    var cards = steps(q), at = -1;
    if (res && !res.correct && value) {
      cards.forEach(function (c, i) { if (at < 0 && c.fix.indexOf(res.mistake) >= 0) at = i; });
      cards.forEach(function (c, i) { if (at < 0 && c.lines.indexOf(res.step) >= 0) at = i; });
      if (at < 0) at = cards.length - 1;
    }
    return '<ol class="fl-steps">' + cards.map(function (c, i) {
      return '<li class="fl-step ' + c.cls + (i === at ? ' is-wrong' : '') + '">' +
        '<div class="fl-step-head"><span class="fl-no">' + c.no + '</span><span>' + c.title + '</span></div>' +
        (c.figs.length ? '<div class="fl-figs">' + c.figs.join('') + '</div>' : '') +
        c.says.map(function (x) { return '<p class="fl-say">' + x + '</p>'; }).join('') +
        (i === at ? '<p class="fl-tipin">' + tip(q, value, res) + '</p>' : '') + '</li>';
    }).join('') + '</ol><p class="fl-final">정답: <b>' + answerText(q) + '</b></p>';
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
    steps: steps,
    explain: explain,
    hint: hint,
    parseNum: parseNum,
    grade: grade,
    tip: tip,
    figure: figure
  };
});
