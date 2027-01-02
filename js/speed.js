/**
 * speed.js
 *
 * 빠르기와 시계 (수학 3-1, 5. 길이와 시간 최상위 S) — 일정한 빠르기로 간 거리, 도착·출발 시각, 다녀온 빠르기,
 * 반대 방향으로 걸은 두 사람, 빨라지거나 늦어지는 시계. 문제 만들기, 채점, 그림 풀이(SVG/HTML 문자열). DOM 은 건드리지 않는다.
 *
 * 학습지:
 *   6-2     20분에 24 km 800 m → 45분: 5분에 6 km 200 m, 45분은 5분이 9번 → 55 km 800 m
 *   8-1     오후 1시 출발, 60 km, 1시간에 20 km → 3시간 → 오후 4시
 *   8-2     40 km, 도착 오전 9시 50분, 1시간에 30 km → 10 km에 20분, 40 km에 80분 = 1시간 20분 → 오전 8시 30분
 *   대표 8  120 km 할머니 댁, 갈 때 1시간에 60 km(2시간), 올 때 30분에 60 km(60분) → 3시간에 240 km → 1시간에 80 km
 *   8-3     90 km 수족관, 갈 때 1시간에 45 km, 올 때 30분에 45 km → 3시간에 180 km → 1시간에 60 km
 *   8-4     준수 1시간에 3 km 600 m, 유라 2 km 940 m, 반대 방향 40분 → 2 km 400 m + 1 km 960 m = 4 km 360 m
 *   7-2     하루에 38초 빨라짐, 3일 전 오전 10시 → 114초 = 1분 54초 → 오전 10시 1분 54초
 *   7-3     1시간에 4초 늦어짐, 2일 전 오후 7시 → 48시간 × 4초 = 192초 = 3분 12초 → 오후 6시 56분 48초
 *   7-4     하루에 10초 늦어짐, 7일 전 오전 8시 → 오늘 오후 8시: 7일 12시간 → 75초 = 1분 15초 → 오후 7시 58분 45초
 *
 * 브라우저에서는 window.Speed, Node 에서는 module.exports 로 노출된다.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Speed = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // dist: 간 거리, arrive: 도착 시각, unitmin·ttime·back: 출발 시각의 앞 단계, depart: 출발 시각, round: 다녀온 빠르기,
  // count·left·both: 똑같이 묶기의 앞 단계, slots·slotm·walk·sumway: 반대 방향의 앞 단계, apart: 반대 방향,
  // cday: 하루에 빨라지는(늦어지는) 시계, chour: 1시간에, chalf: 반나절이 더 지난 시계
  var KINDS = ['dist', 'arrive', 'unitmin', 'ttime', 'back', 'depart', 'round', 'count', 'left', 'both', 'slots', 'slotm', 'walk', 'sumway', 'apart', 'cday', 'chour', 'chalf'];

  var HOUR = 3600, HALF = 43200;
  var VISIT = ['큰아버지 댁', '할머니 댁', '이모 댁', '삼촌 댁', '고모 댁'];
  var SPOTS = ['계곡', '바닷가', '캠핑장', '수목원', '동물원', '박물관'];
  var TRIPS = [['수영이네 가족', '할머니 댁'], ['민지네 가족', '수족관'], ['서준이네 가족', '놀이공원'], ['하린이네 가족', '바닷가']];
  var WALKERS = [['준수', '유라'], ['도하', '서아'], ['지호', '하루'], ['민재', '수아']];
  var OWNERS = ['보라', '지우', '하나', '도윤', '세아'];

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
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }

  /** 낱말 뒤 조사: 마지막 글자 받침으로 고른다. 숫자는 읽는 소리로 (0 은 십·백의 ㅂ·ㄱ) */
  var DIGIT_JONG = { 0: 17, 1: 8, 3: 16, 6: 1, 7: 8, 8: 8 };
  function jong(word) {
    if (/\d$/.test(word)) return DIGIT_JONG[word.slice(-1)] || 0;
    var c = word.charCodeAt(word.length - 1) - 0xAC00;
    return c >= 0 && c < 11172 ? c % 28 : 0;
  }
  function josa(word, withB, noB) { return word + (jong(word) ? withB : noB); }
  function eul(word) { return josa(String(word), '을', '를'); }
  /** 으로/로 — ㄹ 받침 뒤에는 로 */
  function ro(word) { var j = jong(word); return word + (j && j !== 8 ? '으로' : '로'); }

  // ------------------------------------------------------------------ 글로 쓰기

  function kmm(v) { var k = Math.floor(v / 1000), m = v % 1000; return (k ? k + ' km' : '') + (k && m ? ' ' : '') + (m || !k ? m + ' m' : ''); }
  function sp(v) { return [Math.floor(v / 1000), v % 1000]; }
  function hms(v) { return [Math.floor(v / HOUR), Math.floor(v / 60) % 60, v % 60]; }
  function h12(v) { return Math.floor(v / HOUR) % 12 || 12; }
  function half(v) { return v >= HALF ? '오후' : '오전'; }
  /** 하루 중 초 → 오전 10시 1분 54초 */
  function clock(v) {
    var p = hms(v);
    return half(v) + ' ' + h12(v) + '시' + (p[1] || p[2] ? ' ' + p[1] + '분' : '') + (p[2] ? ' ' + p[2] + '초' : '');
  }
  /** 걸린 시간(초) → 1시간 20분 */
  function dur(v) {
    var p = hms(v);
    return [p[0] ? p[0] + '시간' : '', p[1] ? p[1] + '분' : '', p[2] ? p[2] + '초' : ''].filter(Boolean).join(' ') || '0초';
  }

  // ------------------------------------------------------------------ 문제

  /** 6-2: t1분에 D m → t2분에는? u = 두 시간의 최대공약수 (분) */
  function makeDist(t1, t2, D) {
    var u = gcd(t1, t2), k1 = t1 / u, k2 = t2 / u, per = D / k1, A = per * k2;
    var q = { kind: 'dist', t1: t1, t2: t2, D: D, u: u, k1: k1, k2: k2, per: per, ans: A };
    q.grp = [['pK', 'pM'], ['n'], ['aK', 'aM']];
    q.answer = { pK: sp(per)[0], pM: sp(per)[1], n: k2, aK: sp(A)[0], aM: sp(A)[1] };
    return q;
  }

  /** 8-1: 오후 start(초)에 출발, D km, 1시간에 r km */
  function makeArrive(start, D, r, place) {
    var q = { kind: 'arrive', s: start, D: D, r: r, hrs: D / r, place: place };
    q.e = start + q.hrs * HOUR;
    q.grp = [['hrs'], ['eh']];
    q.answer = { hrs: q.hrs, eh: h12(q.e) };
    return q;
  }

  /** 8-2: D km, 도착 arr(초), 1시간에 r km. u = gcd(D, r) km 를 가는 데 mU 분 */
  function makeDepart(arr, D, r, place) {
    var u = gcd(D, r), kr = r / u, n = D / u, mU = 60 / kr, T = n * mU;
    var q = { kind: 'depart', a: arr, D: D, r: r, u: u, kr: kr, n: n, mU: mU, T: T, place: place };
    q.d = arr - T * 60;
    q.grp = [['mU'], ['Th', 'Tm'], ['dh', 'dm']];
    q.answer = { mU: mU, Th: Math.floor(T / 60), Tm: T % 60, dh: h12(q.d), dm: hms(q.d)[1] };
    return q;
  }

  /** 8-2 앞 단계 1: 1시간에 r km → u km 에 몇 분 (r 은 u 의 kr 배) */
  function makeUnitmin(r, u) {
    var kr = r / u, q = { kind: 'unitmin', r: r, u: u, kr: kr, mU: 60 / kr };
    q.grp = [['kr'], ['mU']];
    q.answer = { kr: kr, mU: q.mU };
    return q;
  }

  /** 8-2 앞 단계 2: 1시간에 r km 로 D km → 걸리는 시간 */
  function makeTtime(D, r, place) {
    var q = makeDepart(0, D, r, place);
    q.kind = 'ttime';
    q.grp = [['mU'], ['n'], ['Th', 'Tm']];
    q.answer = { mU: q.mU, n: q.n, Th: Math.floor(q.T / 60), Tm: q.T % 60 };
    return q;
  }

  /** 8-2 앞 단계 3: 도착 arr(초) 에서 T 분을 거꾸로 — 시간 먼저, 분 나중 */
  function makeBack(arr, T, place) {
    var Th = Math.floor(T / 60), Tm = T % 60;
    var q = { kind: 'back', a: arr, T: T, Th: Th, Tm: Tm, place: place };
    q.mid = arr - Th * HOUR;
    q.d = q.mid - Tm * 60;
    q.grp = [['h1', 'm1'], ['dh', 'dm']];
    q.answer = { h1: h12(q.mid), m1: hms(q.mid)[1], dh: h12(q.d), dm: hms(q.d)[1] };
    return q;
  }

  /** 대표 8, 8-3: D km 를 갈 때 1시간에 r1 km, 올 때 30분에 r2 km */
  function makeRound(D, r1, r2, trip) {
    var goH = D / r1, b = D / r2, backM = 30 * b, T = goH + b / 2;
    var q = { kind: 'round', D: D, r1: r1, r2: r2, goH: goH, b: b, backM: backM, T: T, v: 2 * D / T, who: trip[0], place: trip[1] };
    q.grp = [['goH'], ['backM'], ['D2', 'T'], ['v']];
    q.answer = { goH: goH, backM: backM, D2: 2 * D, T: T, v: q.v };
    return q;
  }

  /** 8-4: 1시간에 a m, b m 씩 반대 방향으로 t분. u = gcd(t, 60) 분 단위로 나누어 센다 */
  function makeApart(a, b, t, names) {
    var u = gcd(t, 60), k = 60 / u, m = t / u, A = a / k * m, B = b / k * m;
    var q = { kind: 'apart', a: a, b: b, t: t, u: u, k: k, m: m, A: A, B: B, S: A + B, names: names };
    q.grp = [['aK', 'aM'], ['bK', 'bM'], ['sK', 'sM']];
    q.answer = { aK: sp(A)[0], aM: sp(A)[1], bK: sp(B)[0], bM: sp(B)[1], sK: sp(q.S)[0], sM: sp(q.S)[1] };
    return q;
  }

  /** 똑같이 묶기 앞 단계 1(count): 1시간과 t분을 u분씩 — 둘 다 나누어떨어진다. 앞 단계 2(left): 남는 시간도 구해 둘 다 묶이는지 본다 */
  function makePack(kind, t, u) {
    var q = { kind: kind, t: t, u: u, k: Math.floor(60 / u), m: Math.floor(t / u), rk: 60 % u, rm: t % u };
    q.both = !q.rk && !q.rm;
    q.grp = kind === 'count' ? [['h'], ['k'], ['m']] : [['k', 'rk'], ['m', 'rm'], ['ok']];
    q.answer = kind === 'count' ? { h: 60, k: q.k, m: q.m } : { k: q.k, rk: q.rk, m: q.m, rm: q.rm, ok: q.both ? 0 : 1 };
    return q;
  }

  /** 똑같이 묶기 앞 단계 3: 후보 cs 분마다 둘 다 묶이는지(0 ○, 1 ×) 보고, 그중 가장 긴 것(u)을 고른다 */
  function makeBoth(t, cs) {
    var q = makeSlots(t);
    q.kind = 'both';
    q.cs = cs;
    q.answer = {};
    cs.forEach(function (c, i) { q.answer['c' + i] = fits(t, c) ? 0 : 1; });
    q.answer.u = q.u;
    q.grp = cs.map(function (c, i) { return ['c' + i]; }).concat([['u']]);
    return q;
  }
  function fits(t, c) { return 60 % c === 0 && t % c === 0; }

  /** 8-4 앞 단계 1: 1시간과 t분을 가장 길게 똑같이 묶는 시간 u분 */
  function makeSlots(t) {
    var u = gcd(t, 60), q = { kind: 'slots', t: t, u: u, k: 60 / u, m: t / u };
    q.grp = [['u'], ['k'], ['m']];
    q.answer = { u: u, k: q.k, m: q.m };
    return q;
  }

  /** 8-4 앞 단계 2(slotm): 한 묶음 u분에 몇 m, 앞 단계 3(walk): t분 동안 걸은 거리 */
  function makeWalk(kind, a, t, name) {
    var u = gcd(t, 60), k = 60 / u, m = t / u, per = a / k;
    var q = { kind: kind, a: a, t: t, u: u, k: k, m: m, per: per, A: per * m, names: [name] };
    q.grp = kind === 'slotm' ? [['tm'], ['per']] : [['per'], ['aK', 'aM']];
    q.answer = kind === 'slotm' ? { tm: a, per: per } : { per: per, aK: sp(q.A)[0], aM: sp(q.A)[1] };
    return q;
  }

  /** 8-4 앞 단계 4: 반대 방향으로 A m, B m → 두 사람 사이 */
  function makeSumway(A, B, names) {
    var q = { kind: 'sumway', A: A, B: B, S: A + B, ms: A % 1000 + B % 1000, names: names };
    q.grp = [['ms'], ['sK', 'sM']];
    q.answer = { ms: q.ms, sK: sp(q.S)[0], sM: sp(q.S)[1] };
    return q;
  }

  /**
   * 7-2 ~ 7-4: g초씩 빨라지는(fast) 또는 늦어지는 시계. n일 전 t0 에 맞추고 오늘 t1 에 본다.
   *   cday  하루에 g초, t1 = t0          → n × g
   *   chour 1시간에 g초, t1 = t0         → 24n × g
   *   chalf 하루에 g초, t1 = t0 + 12시간 → n × g + g ÷ 2
   */
  function makeClock(kind, g, fast, n, t0, name) {
    var q = { kind: kind, g: g, fast: fast, n: n, t0: t0, t1: kind === 'chalf' ? t0 + HALF : t0, name: name };
    q.hrs = 24 * n;
    q.ds = kind === 'cday' ? n * g : kind === 'chour' ? q.hrs * g : n * g + g / 2;
    q.r = q.t1 + (fast ? q.ds : -q.ds);
    var p = hms(q.r);
    q.answer = { ds: q.ds, dm: Math.floor(q.ds / 60), dss: q.ds % 60, h: h12(q.r), m: p[1], s: p[2] };
    if (kind === 'chour') q.answer.hrs = q.hrs;
    if (kind === 'chalf') { q.answer.dd = n; q.answer.dh = 12; }
    var tail = [['ds'], ['dm', 'dss'], ['h', 'm', 's']];
    q.grp = kind === 'cday' ? tail : [kind === 'chour' ? ['hrs'] : ['dd', 'dh']].concat(tail);
    return q;
  }

  function isClock(q) { return q.kind === 'cday' || q.kind === 'chour' || q.kind === 'chalf'; }
  function groups(q) { return q.grp; }
  function inputKeys(q) { return [].concat.apply([], q.grp); }

  /** 시·분·초 빼기에서 받아내림 대신 100을 내린 값 */
  function sub100(t, d) {
    var a = hms(t), b = [0, Math.floor(d / 60), d % 60];
    if (a[2] < b[2]) { a[2] += 100; a[1] -= 1; }
    if (a[1] < b[1]) { a[1] += 100; a[0] -= 1; }
    return [a[0] % 12 || 12, a[1] - b[1], a[2] - b[2]];
  }

  /** 묶음마다 [진단, 값 배열] — 앞에 있을수록 먼저 본다 */
  function mistakeTable(q, gi) {
    var t = [];
    var key = q.grp[gi].join();
    if (q.kind === 'dist') {
      if (gi === 0) t.push(['kmOnly', [sp(q.D)[0] / q.k1, sp(q.D)[1]]]);
      else if (gi === 1) t.push(['diffTime', [(q.t2 - q.t1) / q.u]], ['firstCount', [q.k1]]);
      else {
        var pm = (q.per % 1000) * q.k2;
        if (pm >= 1000) t.push(['noCarry', [Math.floor(q.per / 1000) * q.k2, pm]]);
        t.push(['diffTime', sp(q.per * (q.t2 - q.t1) / q.u)]);
      }
    } else if (q.kind === 'arrive') {
      if (gi === 0) { if (q.D > q.r) t.push(['subtract', [q.D - q.r]]); }
      else {
        t.push(['h24', [Math.floor(q.e / HOUR)]], ['noStart', [q.hrs]]);
        if (h12(q.s) > q.hrs) t.push(['back', [h12(q.s) - q.hrs]]);
      }
    } else if (q.kind === 'depart') {
      if (gi === 0) t.push(['ratio', [q.kr]]);
      else if (gi === 1) { t.push(['noHour', [0, q.T]]); if (q.T >= 100) t.push(['hundred', [Math.floor(q.T / 100), q.T % 100]]); }
      else {
        var add = q.a + q.T * 60;
        if (add < HALF) t.push(['add', [h12(add), hms(add)[1]]]);
        var A = hms(q.a), dT = [Math.floor(q.T / 60), q.T % 60];
        if (A[1] < dT[1]) t.push(['noBorrow', [A[0] - dT[0], dT[1] - A[1]]], ['borrow100', [A[0] - dT[0] - 1, A[1] + 100 - dT[1]]]);
      }
    } else if (q.kind === 'unitmin') {
      if (gi === 1) { t.push(['ratio', [q.kr]], ['times', [60 * q.kr]]); if (60 % q.r === 0) t.push(['perKm', [60 / q.r]]); }
    } else if (q.kind === 'ttime') {
      if (gi === 0) t.push(['ratio', [q.kr]], ['times', [60 * q.kr]]);
      else if (gi === 1) { if (q.D % q.r === 0) t.push(['hourCount', [q.D / q.r]]); }
      else { t.push(['noHour', [0, q.T]]); if (q.T >= 100) t.push(['hundred', [Math.floor(q.T / 100), q.T % 100]]); }
    } else if (q.kind === 'back') {
      if (gi === 0) { var up = q.a + q.Th * HOUR; if (up < HALF) t.push(['add', [h12(up), hms(up)[1]]]); }
      else {
        var up2 = q.mid + q.Tm * 60, m1 = hms(q.mid)[1];
        if (up2 < HALF) t.push(['add', [h12(up2), hms(up2)[1]]]);
        if (m1 < q.Tm) t.push(['keepHour', [h12(q.mid), m1 + 60 - q.Tm]], ['noBorrow', [h12(q.mid), q.Tm - m1]], ['borrow100', [h12(q.mid) - 1, m1 + 100 - q.Tm]]);
      }
    } else if (q.kind === 'round') {
      if (gi === 1) t.push(['blocks', [q.b]], ['perHour', [60 * q.b]]);
      else if (gi === 2) t.push(['oneWay', [q.D, q.T]], ['minutes', [2 * q.D, 60 * q.goH + q.backM]]);
      else if (gi === 3) {
        if ((q.r1 + 2 * q.r2) % 2 === 0) t.push(['avgHour', [(q.r1 + 2 * q.r2) / 2]]);
        if ((q.r1 + q.r2) % 2 === 0) t.push(['avgRaw', [(q.r1 + q.r2) / 2]]);
        if (q.D % q.T === 0) t.push(['oneWayV', [q.D / q.T]]);
      }
    } else if (q.kind === 'count') {
      if (gi === 0) t.push(['hundred', [100]]);
      else t.push(['swap', [gi === 1 ? q.m : q.k]]);
    } else if (q.kind === 'left') {
      if (gi < 2) {
        var pn = gi ? q.m : q.k, pr = gi ? q.rm : q.rk;
        t.push(['under', [pn - 1, pr + q.u]]);
        if (pr) t.push(['over', [pn + 1, q.u - pr]]);
      }
    } else if (q.kind === 'both') {
      if (gi === q.cs.length) {
        q.cs.forEach(function (c) { if (!fits(q.t, c)) t.push(['notBoth', [c]]); });
        for (var e = 2; e < q.u; e++) if (q.u % e === 0) t.push(['smallUnit', [e]]);
      }
    } else if (q.kind === 'slots') {
      if (gi === 0) { for (var d = 2; d < q.u; d++) if (q.u % d === 0) t.push(['smallUnit', [d]]); }
      else t.push(['swap', [gi === 1 ? q.m : q.k]]);
    } else if (q.kind === 'slotm') {
      if (gi === 1) t.push(['whole', [q.a]]);
      else {
        t.push(['dropKm', [q.a % 1000]]);
        if (q.a % 1000 < 100) t.push(['glue', [Number(sp(q.a).join(''))]]);
      }
    } else if (q.kind === 'walk') {
      if (gi === 0) t.push(['whole', [q.a]]);
      else t.push(['hour', sp(q.a)], ['unit', sp(q.per)], ['km100', [Math.floor(q.A / 100), q.A % 100]]);
    } else if (q.kind === 'sumway') {
      if (gi === 0) t.push(['sameWay', [Math.abs(q.A % 1000 - q.B % 1000)]]);
      else {
        t.push(['sameWay', sp(Math.abs(q.A - q.B))]);
        if (q.ms >= 1000) t.push(['noCarry', [sp(q.A)[0] + sp(q.B)[0], q.ms]], ['lostCarry', [sp(q.A)[0] + sp(q.B)[0], q.ms - 1000]]);
      }
    } else if (q.kind === 'apart') {
      if (gi < 2) {
        var h = gi ? q.b : q.a;
        t.push(['hour', sp(h)]);
        if (q.m > 1) t.push(['unit', sp(h / q.k)]);
      } else {
        t.push(['sameWay', sp(Math.abs(q.A - q.B))]);
        if (q.A % 1000 + q.B % 1000 >= 1000) t.push(['noCarry', [sp(q.A)[0] + sp(q.B)[0], q.A % 1000 + q.B % 1000]]);
        t.push(['hourSum', sp(q.a + q.b)]);
      }
    } else if (key === 'hrs') {
      t.push(['days', [q.n]], ['twelve', [12 * q.n]]);
    } else if (key === 'dd,dh') {
      t.push(['noHalf', [q.n, 0]], ['nextDay', [q.n + 1, 0]]);
    } else if (key === 'ds') {
      if (q.kind === 'cday') t.push(['plusOne', [(q.n + 1) * q.g]]);
      if (q.kind === 'chour') t.push(['perDay', [q.n * q.g]], ['per12', [12 * q.n * q.g]]);
      if (q.kind === 'chalf') t.push(['noHalf', [q.n * q.g]], ['fullDay', [(q.n + 1) * q.g]]);
    } else if (key === 'dm,dss') {
      if (q.ds >= 100) t.push(['sec100', [Math.floor(q.ds / 100), q.ds % 100]]);
    } else {
      var w = q.t1 + (q.fast ? -q.ds : q.ds), wp = hms(w);
      t.push(['wrongWay', [h12(w), wp[1], wp[2]]]);
      if (!q.fast) {
        var b100 = sub100(q.t1, q.ds);
        if (b100.every(function (x) { return x >= 0; })) t.push(['borrow100', b100]);
      }
      if (q.r >= HALF) t.push(['h24', [Math.floor(q.r / HOUR), hms(q.r)[1], hms(q.r)[2]]]);
    }
    return t.filter(function (r) { return r[1].every(function (x) { return x >= 0 && x === Math.floor(x); }); });
  }

  function correctGroup(q, gi) { return q.grp[gi].map(function (k) { return q.answer[k]; }); }

  function distinctMistakes(q) {
    for (var gi = 0; gi < q.grp.length; gi++) {
      var seen = {};
      seen[correctGroup(q, gi).join()] = true;
      var t = mistakeTable(q, gi);
      for (var i = 0; i < t.length; i++) {
        var k = t[i][1].join();
        if (seen[k]) return false;
        seen[k] = true;
      }
    }
    return true;
  }

  function genOne(kind, rng) {
    if (kind === 'dist') {
      var t1 = pick(rng, [10, 15, 20, 30]), t2 = pick(rng, [25, 35, 40, 45, 50, 60, 70, 75, 80, 90]);
      var u = gcd(t1, t2);
      if (t2 <= t1 || u < 5 || t1 / u < 2 || t1 / u > 6 || t2 / u > 9) return null;
      var per = randInt(rng, 1, 9) * 1000 + randInt(rng, 1, 9) * 100;
      if ((per % 1000) * (t1 / u) >= 1000) return null;
      var q = makeDist(t1, t2, per * t1 / u);
      return q.ans % 1000 && q.ans < 100000 ? q : null;
    }
    if (kind === 'arrive') {
      var r = pick(rng, [10, 15, 20, 25, 30, 40, 45, 50, 60, 70, 80]), hrs = randInt(rng, 2, 6), h0 = randInt(rng, 1, 6);
      if (h0 + hrs > 11 || r * hrs > 300) return null;
      return makeArrive(HALF + h0 * HOUR + (rng() < 0.3 ? pick(rng, [10, 20, 30, 40]) * 60 : 0), r * hrs, r, pick(rng, VISIT));
    }
    if (kind === 'unitmin') {
      var r0 = pick(rng, [20, 30, 40, 45, 50, 60, 80, 90]), k0 = randInt(rng, 2, 6);
      if (r0 % k0 || 60 % k0 || r0 / k0 < 5) return null;
      return makeUnitmin(r0, r0 / k0);
    }
    if (kind === 'ttime' || kind === 'depart') {
      var rr = pick(rng, [20, 30, 40, 45, 50, 60]), D = randInt(rng, 3, 30) * 5;
      var uu = gcd(D, rr), kr = rr / uu, n = D / uu;
      if (kr < 2 || kr > 6 || n < 2 || n > 9 || n === kr || 60 % kr) return null;
      var T = n * 60 / kr;
      if (T <= 60 || T % 60 === 0 || T >= 180) return null;
      if (kind === 'ttime') return makeTtime(D, rr, pick(rng, SPOTS));
      var arr = randInt(rng, 8, 11) * HOUR + randInt(rng, 0, 11) * 5 * 60;
      if (arr - T * 60 < 6 * HOUR) return null;
      return makeDepart(arr, D, rr, pick(rng, SPOTS));
    }
    if (kind === 'back') {
      var TT = randInt(rng, 14, 34) * 5, at = randInt(rng, 8, 11) * HOUR + randInt(rng, 0, 11) * 5 * 60;
      if (TT % 60 < 10 || at - TT * 60 < 6 * HOUR) return null;
      var qb = makeBack(at, TT, pick(rng, SPOTS));
      // 분끼리 뺄 수 없는 문제를 더 자주
      if (hms(qb.mid)[1] >= qb.Tm && rng() < 0.6) return null;
      return qb;
    }
    if (kind === 'round') {
      var r1 = pick(rng, [30, 40, 45, 50, 60, 70, 80, 90]), goH = randInt(rng, 1, 3), DD = r1 * goH;
      var b = pick(rng, [2, 4, 6]);
      if (DD > 240 || DD % b) return null;
      var r2 = DD / b;
      if (r2 < 15 || 2 * r2 === r1 || (2 * DD) % (goH + b / 2)) return null;
      return makeRound(DD, r1, r2, pick(rng, TRIPS));
    }
    if (kind === 'count') {
      var tc = randInt(rng, 2, 11) * 5, uc = pick(rng, [5, 10, 15, 20, 30]);
      return fits(tc, uc) ? makePack(kind, tc, uc) : null;
    }
    if (kind === 'left') {
      var ql = makePack(kind, randInt(rng, 4, 11) * 5, pick(rng, [10, 12, 15, 20, 25, 30]));
      // 남김없이 묶이는 문제와 남는 문제를 비슷하게
      return ql.t <= ql.u || (!ql.both && rng() < 0.6) ? null : ql;
    }
    if (kind === 'both') {
      var tb = pick(rng, [15, 20, 30, 40, 40, 45, 50]), g = gcd(tb, 60), cs = [g];
      var pool = [4, 5, 6, 8, 10, 12, 15, 20, 25, 30].filter(function (c) { return c <= tb && c !== g; });
      cs.push(pick(rng, pool.filter(function (c) { return fits(tb, c); })), pick(rng, pool.filter(function (c) { return !fits(tb, c); })));
      return makeBoth(tb, cs.sort(function (x, y) { return x - y; }));
    }
    if (kind === 'slots') return makeSlots(pick(rng, [10, 15, 20, 25, 30, 35, 40, 40, 45, 45, 50, 50, 55]));
    if (kind === 'slotm' || kind === 'walk') {
      var tw = pick(rng, kind === 'walk' ? [40, 45, 50] : [10, 15, 20, 30]), kw = 60 / gcd(tw, 60);
      var qw = makeWalk(kind, kw * randInt(rng, Math.ceil(200 / kw), Math.floor(560 / kw)) * 10, tw, pick(rng, pick(rng, WALKERS)));
      return qw.a % 1000 && qw.A % 1000 ? qw : null;
    }
    if (kind === 'sumway') {
      var sA = randInt(rng, 60, 480) * 10, sB = randInt(rng, 60, 480) * 10;
      if (sA === sB || sA % 1000 === 0 || sB % 1000 === 0 || (sA + sB) % 1000 === 0) return null;
      // m 자리에서 올리는 문제를 더 자주
      if (sA % 1000 + sB % 1000 < 1000 && rng() < 0.6) return null;
      return makeSumway(sA, sB, pick(rng, WALKERS));
    }
    if (kind === 'apart') {
      var t = pick(rng, [10, 15, 20, 30, 40, 45, 50]), k = 60 / gcd(t, 60);
      var a = k * randInt(rng, Math.ceil(2000 / k / 10), Math.floor(5600 / k / 10)) * 10;
      var bb = k * randInt(rng, Math.ceil(2000 / k / 10), Math.floor(5600 / k / 10)) * 10;
      if (a === bb || a % 1000 === 0 || bb % 1000 === 0) return null;
      var qa = makeApart(a, bb, t, pick(rng, WALKERS));
      return qa.A % 1000 && qa.B % 1000 && qa.S % 1000 ? qa : null;
    }
    var fast = rng() < 0.5, c;
    if (kind === 'cday') {
      c = makeClock(kind, randInt(rng, 12, 59), fast, randInt(rng, 2, 7), (randInt(rng, 7, 11) + (rng() < 0.5 ? 12 : 0)) * HOUR, pick(rng, OWNERS));
    } else if (kind === 'chour') {
      c = makeClock(kind, randInt(rng, 2, 9), fast, randInt(rng, 1, 3), (randInt(rng, 7, 11) + (rng() < 0.5 ? 12 : 0)) * HOUR, pick(rng, OWNERS));
    } else {
      c = makeClock(kind, randInt(rng, 5, 20) * 2, fast, randInt(rng, 3, 9), randInt(rng, 6, 10) * HOUR, pick(rng, OWNERS));
    }
    // 오전·오후가 바뀌지 않고, 1분 넘게 10분 안으로
    if (c.ds < 61 || c.ds >= 600 || c.ds % 60 === 0 || half(c.r) !== half(c.t1) || h12(c.r) === 12) return null;
    return c;
  }

  function generate(kind, rng) {
    rng = rng || Math.random;
    for (var tries = 0; tries < 5000; tries++) {
      var q = genOne(kind, rng);
      if (q && distinctMistakes(q)) return q;
    }
    throw new Error('generate: ' + kind);
  }

  var SHEETS = {
    dist: [makeDist(20, 45, 24800)],
    arrive: [makeArrive(HALF + HOUR, 60, 20, '큰아버지 댁')],
    unitmin: [makeUnitmin(30, 10)],
    ttime: [makeTtime(40, 30, '계곡')],
    back: [makeBack(9 * HOUR + 50 * 60, 80, '계곡')],
    depart: [makeDepart(9 * HOUR + 50 * 60, 40, 30, '계곡')],
    round: [makeRound(120, 60, 60, TRIPS[0]), makeRound(90, 45, 45, TRIPS[1])],
    count: [makePack('count', 40, 20)],
    left: [makePack('left', 40, 15), makePack('left', 40, 20)],
    both: [makeBoth(40, [10, 20, 30])],
    slots: [makeSlots(40)],
    slotm: [makeWalk('slotm', 3600, 20, WALKERS[0][0]), makeWalk('slotm', 2940, 20, WALKERS[0][1])],
    walk: [makeWalk('walk', 3600, 40, WALKERS[0][0]), makeWalk('walk', 2940, 40, WALKERS[0][1])],
    sumway: [makeSumway(2400, 1960, WALKERS[0])],
    apart: [makeApart(3600, 2940, 40, WALKERS[0])],
    cday: [makeClock('cday', 38, true, 3, 10 * HOUR, '보라')],
    chour: [makeClock('chour', 4, false, 2, 19 * HOUR, '')],
    chalf: [makeClock('chalf', 10, false, 7, 8 * HOUR, '')]
  };

  function worksheet(kind, i) { return (SHEETS[kind] || [])[i || 0] || null; }

  // ------------------------------------------------------------------ 글

  function questionText(q) {
    if (q.kind === 'dist') {
      return '일정한 빠르기로 ' + q.t1 + '분 동안에 ' + kmm(q.D) + '를 달리는 자동차가 있습니다. 이 자동차가 같은 빠르기로 달린다면 ' +
        q.t2 + '분 동안에는 몇 km 몇 m를 달릴 수 있을까요?';
    }
    if (q.kind === 'arrive') {
      return clock(q.s) + '에 집에서 ' + q.D + ' km 떨어진 ' + ro(q.place) + ' 출발했습니다. 1시간에 ' + q.r + ' km의 빠르기로 갔다면 ' +
        q.place + '에 도착한 시각은 오후 몇 시' + (hms(q.s)[1] ? ' 몇 분' : '') + '인지 구해 보세요. (단, 빠르기는 일정합니다.)';
    }
    if (q.kind === 'unitmin') {
      return '1시간에 ' + q.r + ' km를 가는 빠르기로 ' + q.u + ' km를 가는 데 몇 분이 걸릴까요? (단, 빠르기는 일정합니다.)';
    }
    if (q.kind === 'ttime') {
      return '1시간에 ' + q.r + ' km의 빠르기로 집에서 ' + q.D + ' km 떨어진 ' + ro(q.place) + ' 가려고 합니다. 걸리는 시간은 몇 시간 몇 분일까요? (단, 빠르기는 일정합니다.)';
    }
    if (q.kind === 'back') {
      return '집에서 ' + q.place + '까지 가는 데 ' + dur(q.T * 60) + '이 걸립니다. ' + q.place + '에 ' + clock(q.a) +
        '에 도착했다면 집에서 출발한 시각은 오전 몇 시 몇 분일까요?';
    }
    if (q.kind === 'depart') {
      return '집에서 ' + q.D + ' km 떨어진 ' + q.place + '에 도착한 시각은 ' + josa(clock(q.a), '이었습니다', '였습니다') + '. 1시간에 ' + q.r +
        ' km의 빠르기로 갔다면 집에서 출발한 시각은 오전 몇 시 몇 분인지 구해 보세요. (단, 빠르기는 일정합니다.)';
    }
    if (q.kind === 'round') {
      return josa(q.who, '은', '는') + ' 집에서 ' + q.D + ' km 떨어진 ' + josa(q.place, '을', '를') + ' 자동차로 다녀왔습니다. 갈 때는 1시간에 ' +
        q.r1 + ' km의 빠르기로 가고, 집에 올 때는 30분에 ' + q.r2 + ' km의 빠르기로 왔습니다. ' + josa(q.who, '이', '가') + ' ' +
        josa(q.place, '을', '를') + ' 다녀오는 데 1시간에 몇 km를 달린 셈일까요?';
    }
    if (q.kind === 'count') return '1시간과 ' + q.t + '분을 각각 ' + q.u + '분씩 묶으려고 합니다. 1시간과 ' + q.t + '분은 각각 몇 묶음일까요?';
    if (q.kind === 'left') return '1시간과 ' + q.t + '분을 각각 ' + q.u + '분씩 묶으면 몇 묶음이 되고 몇 분이 남을까요? 둘 다 남김없이 묶을 수 있나요?';
    if (q.kind === 'both') {
      return '1시간과 ' + q.t + '분을 같은 시간씩 묶으려고 합니다. ' + q.cs.map(function (c) { return c + '분'; }).join(', ') +
        ' 중에서 둘 다 남김없이 묶을 수 있는 시간에 모두 ○표 하고, 그중 가장 긴 시간을 써 보세요.';
    }
    if (q.kind === 'slots') {
      return '1시간과 ' + q.t + '분을 같은 시간씩 남김없이 묶으려고 합니다. 한 묶음을 가장 길게 하면 몇 분씩 묶어야 할까요? 그때 1시간과 ' + q.t + '분은 각각 몇 묶음일까요?';
    }
    if (q.kind === 'slotm') {
      return josa(q.names[0], '은', '는') + ' 1시간에 ' + kmm(q.a) + '를 걷습니다. 같은 빠르기로 ' + q.u + '분 동안에는 몇 m를 걸을까요?';
    }
    if (q.kind === 'walk') {
      return josa(q.names[0], '은', '는') + ' 1시간에 ' + kmm(q.a) + '를 걷는 빠르기로 ' + q.t + '분 동안 걸었습니다. 걸은 거리는 몇 km 몇 m일까요? (단, 걷는 빠르기는 일정합니다.)';
    }
    if (q.kind === 'sumway') {
      return '두 사람이 같은 지점에서 동시에 출발하여 서로 반대 방향으로 걸었습니다. ' + josa(q.names[0], '은', '는') + ' ' + kmm(q.A) + ', ' +
        josa(q.names[1], '은', '는') + ' ' + kmm(q.B) + '를 걸었다면 두 사람 사이의 거리는 몇 km 몇 m일까요?';
    }
    if (q.kind === 'apart') {
      return josa(q.names[0], '은', '는') + ' 1시간에 ' + kmm(q.a) + '를 걷는 빠르기로, ' + josa(q.names[1], '은', '는') + ' 1시간에 ' + kmm(q.b) +
        '를 걷는 빠르기로 걷는다고 합니다. 두 사람이 같은 지점에서 동시에 출발하여 서로 반대 방향으로 ' + q.t +
        '분 동안 걸었다면 두 사람 사이의 거리는 몇 km 몇 m인지 구해 보세요. (단, 두 사람이 걷는 빠르기는 일정합니다.)';
    }
    var way = q.fast ? '빨라' : '늦어';
    var rest = '정확히 맞추었다면 오늘 ' + clock(q.t1) + '에 이 시계가 가리키는 시각은 ' + half(q.r) + ' 몇 시 몇 분 몇 초인지 구해 보세요.';
    if (q.kind === 'cday' && q.name) {
      return q.name + '의 시계는 하루에 ' + q.g + '초씩 ' + way + '집니다. ' + q.n + '일 전 ' + clock(q.t0) + '에 ' + q.name + '의 시계를 ' + rest;
    }
    return (q.kind === 'chour' ? '1시간에 ' : '하루에 ') + q.g + '초씩 ' + way + '지는 시계가 있습니다. 이 시계를 ' + q.n + '일 전 ' + clock(q.t0) + '에 ' + rest;
  }

  function prompt(q) {
    if (q.kind === 'dist' || q.kind === 'apart') return '같은 시간씩 묶어 세며 빈칸을 채워 보세요';
    if (isClock(q)) return '달라진 시간을 먼저 구해 빈칸을 채워 보세요';
    return '빈칸을 차례로 채워 보세요';
  }

  function guided() { return true; }

  var U = function (k, unit, label) { return { input: k, unit: unit, label: label || unit }; };

  function lines(q) {
    if (q.kind === 'dist') {
      return [
        [q.u + '분 동안 가는 거리: ', U('pK', 'km'), U('pM', 'm')],
        [q.t2 + '분은 ' + q.u + '분의 ', U('n', '배')],
        [q.t2 + '분 동안 가는 거리: ', U('aK', 'km'), U('aM', 'm')]
      ];
    }
    if (q.kind === 'arrive') {
      var mm = hms(q.s)[1];
      return [
        [q.D + ' km를 가는 데 걸린 시간: ', U('hrs', '시간')],
        ['도착한 시각: 오후 ', U('eh', '시')].concat(mm ? [mm + '분'] : [])
      ];
    }
    if (q.kind === 'unitmin') {
      return [
        [q.r + ' km는 ' + q.u + ' km의 ', U('kr', '배')],
        [q.u + ' km를 가는 데: ', U('mU', '분')]
      ];
    }
    if (q.kind === 'ttime') {
      return [
        [q.u + ' km를 가는 데: ', U('mU', '분')],
        [q.D + ' km는 ' + q.u + ' km의 ', U('n', '배')],
        [q.D + ' km를 가는 데: ', U('Th', '시간'), U('Tm', '분')]
      ];
    }
    if (q.kind === 'back') {
      return [
        [clock(q.a) + '에서 ' + q.Th + '시간 앞: 오전 ', U('h1', '시'), U('m1', '분')],
        ['거기서 ' + q.Tm + '분 더 앞: 오전 ', U('dh', '시'), U('dm', '분')]
      ];
    }
    if (q.kind === 'depart') {
      return [
        [q.u + ' km를 가는 데: ', U('mU', '분')],
        [q.D + ' km를 가는 데: ', U('Th', '시간'), U('Tm', '분')],
        ['출발한 시각: 오전 ', U('dh', '시'), U('dm', '분')]
      ];
    }
    if (q.kind === 'round') {
      return [
        ['갈 때 걸린 시간: ', U('goH', '시간')],
        ['올 때 걸린 시간: ', U('backM', '분')],
        ['다녀온 거리와 시간: ', U('D2', 'km'), ', ', U('T', '시간')],
        ['1시간에 ', U('v', 'km'), '를 달린 셈']
      ];
    }
    if (q.kind === 'count') {
      return [
        ['1시간 = ', U('h', '분')],
        ['1시간은 ' + q.u + '분씩 ', U('k', '묶음')],
        [q.t + '분은 ' + q.u + '분씩 ', U('m', '묶음')]
      ];
    }
    if (q.kind === 'left') {
      return [
        ['1시간: ', U('k', '묶음'), U('rk', '분'), ' 남음'],
        [q.t + '분: ', U('m', '묶음'), U('rm', '분'), ' 남음'],
        ['둘 다 남김없이 묶이나요? ', { input: 'ok', label: '둘 다 남김없이 묶이나요?', choices: ['네', '아니요'] }]
      ];
    }
    if (q.kind === 'both') {
      return q.cs.map(function (c, i) { return [c + '분씩: ', { input: 'c' + i, label: c + '분씩 둘 다 묶이면 ○', choices: ['○', '×'] }]; })
        .concat([['둘 다 묶이는 가장 긴 시간: ', U('u', '분')]]);
    }
    if (q.kind === 'slots') {
      return [
        ['한 묶음: ', U('u', '분')],
        ['1시간(60분)은 ', U('k', '묶음')],
        [q.t + '분은 ', U('m', '묶음')]
      ];
    }
    if (q.kind === 'slotm') {
      return [
        [kmm(q.a) + ' = ', U('tm', 'm')],
        [q.u + '분 동안 걷는 거리: ', U('per', 'm')]
      ];
    }
    if (q.kind === 'walk') {
      return [
        [q.u + '분 동안 걷는 거리: ', U('per', 'm')],
        [q.t + '분 동안 걸은 거리: ', U('aK', 'km'), U('aM', 'm')]
      ];
    }
    if (q.kind === 'sumway') {
      return [
        ['m끼리: ' + q.A % 1000 + ' m + ' + q.B % 1000 + ' m = ', U('ms', 'm')],
        ['두 사람 사이의 거리: ', U('sK', 'km'), U('sM', 'm')]
      ];
    }
    if (q.kind === 'apart') {
      return [
        [josa(q.names[0], '이', '가') + ' ' + q.t + '분 동안 걸은 거리: ', U('aK', 'km'), U('aM', 'm')],
        [josa(q.names[1], '이', '가') + ' ' + q.t + '분 동안 걸은 거리: ', U('bK', 'km'), U('bM', 'm')],
        ['두 사람 사이의 거리: ', U('sK', 'km'), U('sM', 'm')]
      ];
    }
    var way = q.fast ? '빨라진' : '늦어진';
    var tail = [
      [way + ' 시간: ', U('ds', '초')],
      [way + ' 시간을 분과 초로: ', U('dm', '분'), U('dss', '초')],
      ['시계가 가리키는 시각: ' + half(q.r) + ' ', U('h', '시'), U('m', '분'), U('s', '초')]
    ];
    if (q.kind === 'cday') return tail;
    if (q.kind === 'chour') return [[q.n + '일 동안 지난 시간: ', U('hrs', '시간')]].concat(tail);
    return [[clock(q.t0) + '부터 오늘 ' + clock(q.t1) + '까지: ', U('dd', '일'), U('dh', '시간')]].concat(tail);
  }

  function answerText(q) {
    if (q.kind === 'dist') return kmm(q.ans);
    if (q.kind === 'arrive') return clock(q.e);
    if (q.kind === 'unitmin') return q.mU + '분';
    if (q.kind === 'ttime') return dur(q.T * 60);
    if (q.kind === 'depart' || q.kind === 'back') return clock(q.d);
    if (q.kind === 'round') return q.v + ' km';
    if (q.kind === 'count') return '1시간은 ' + q.k + '묶음, ' + q.t + '분은 ' + q.m + '묶음';
    if (q.kind === 'left') {
      return q.both ? '네, 1시간은 ' + q.k + '묶음, ' + q.t + '분은 ' + q.m + '묶음'
        : '아니요, ' + [q.rk ? '1시간은 ' + q.rk + '분' : '', q.rm ? q.t + '분은 ' + q.rm + '분' : ''].filter(Boolean).join(', ') + '이 남아요';
    }
    if (q.kind === 'both') return q.u + '분';
    if (q.kind === 'slots') return q.u + '분씩, 1시간은 ' + q.k + '묶음, ' + q.t + '분은 ' + q.m + '묶음';
    if (q.kind === 'slotm') return q.per + ' m';
    if (q.kind === 'walk') return kmm(q.A);
    if (q.kind === 'apart' || q.kind === 'sumway') return kmm(q.S);
    return clock(q.r);
  }

  function hint(q) {
    if (q.kind === 'dist') return q.t1 + '분과 ' + q.t2 + '분을 모두 ' + q.u + '분씩 묶어 세요. ' + q.u + '분에 가는 거리를 먼저 구해요. 1000 m = 1 km.';
    if (q.kind === 'arrive') return '1시간에 ' + q.r + ' km씩 가요. ' + q.D + ' km에 ' + q.r + ' km가 몇 번 들어가는지 세면 걸린 시간이에요.';
    if (q.kind === 'unitmin') return q.r + ' km를 ' + q.u + ' km씩 나누면 몇 묶음인지 세요. 1시간(60분)도 같은 수의 묶음으로 나눠요.';
    if (q.kind === 'ttime') return q.u + ' km에 몇 분인지 먼저 구해요. ' + q.D + ' km는 ' + q.u + ' km가 몇 번인지 세어 곱하고, 60분 = 1시간으로 바꿔요.';
    if (q.kind === 'back') return '출발은 도착보다 앞이니 빼요. ' + q.Th + '시간을 먼저 빼고, 그다음 ' + q.Tm + '분을 빼요. 분이 모자라면 1시간을 60분으로 내려요.';
    if (q.kind === 'depart') return '1시간(60분)에 ' + q.r + ' km예요. ' + q.u + ' km씩 묶으면 한 묶음에 몇 분인지 구해요. 출발 시각은 도착 시각에서 거꾸로 빼요.';
    if (q.kind === 'round') return '갈 때와 올 때 걸린 시간을 따로 구해 더해요. 다녀온 거리는 ' + q.D + ' km의 두 배예요.';
    if (q.kind === 'count') return '1시간을 분으로 바꾼 다음, ' + q.u + '분이 몇 번 들어가는지 세요.';
    if (q.kind === 'left') return q.u + '분씩 뛰어 세어 넘지 않을 때까지 묶어요. 묶고 남은 시간이 둘 다 0분이면 남김없이 묶인 거예요.';
    if (q.kind === 'both') return '60과 ' + eul(q.t) + ' 후보마다 나누어 보세요. 둘 다 나누어떨어져야 ○예요.';
    if (q.kind === 'slots') return '60과 ' + eul(q.t) + ' 모두 나누어떨어지게 하는 수를 찾아요. 그중 가장 큰 수가 한 묶음이에요.';
    if (q.kind === 'slotm') return '먼저 km를 m로 바꿔요. 1시간은 ' + q.u + '분이 ' + q.k + '묶음이니 거리도 ' + q.k + '묶음으로 나눠요.';
    if (q.kind === 'walk') return q.u + '분씩 묶으면 1시간은 ' + q.k + '묶음, ' + q.t + '분은 ' + q.m + '묶음이에요. 한 묶음의 거리를 먼저 구해요.';
    if (q.kind === 'sumway') return '반대 방향이니 두 거리를 더해요. m끼리 더해 1000 m가 넘으면 1 km로 올려요.';
    if (q.kind === 'apart') return '1시간(60분)과 ' + q.t + '분을 모두 ' + q.u + '분씩 묶어 세요. 반대 방향이니 두 사람이 걸은 거리를 더해요.';
    if (q.kind === 'chour') return '하루는 24시간이에요. 지난 시간 동안 1시간에 ' + q.g + '초씩 ' + (q.fast ? '빨라져요.' : '늦어져요.');
    if (q.kind === 'chalf') return clock(q.t0) + '에서 ' + clock(q.t1) + '까지는 12시간, 하루의 반이에요. 반나절에는 ' + q.g + '초의 반만큼 달라져요.';
    return '하루에 ' + q.g + '초씩 ' + q.n + '일이에요. 60초 = 1분. ' + (q.fast ? '빨라졌으면 더해요.' : '늦어졌으면 빼요.');
  }

  // ------------------------------------------------------------------ 채점

  function parseNum(text) {
    var s = String(text == null ? '' : text)
      .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[\s,]+/g, '')
      .replace(/(km|m|시간|시|분|초|일|배|묶음)$/i, '');
    if (!s) return { error: 'empty' };
    if (!/^\d{1,4}$/.test(s)) return { error: 'format' };
    return { value: Number(s) };
  }

  /**
   * 채점. value = 칸마다 수. 돌려주는 값: {correct, ok, mistake, step}. step 은 처음 틀린 묶음의 번호.
   *   dist: kmOnly (km 만 나눔), diffTime (더 간 시간만 셈), firstCount, noCarry (1000 m 를 안 올림)
   *   arrive: subtract, h24 (24시간제 시), noStart (걸린 시간만), back (출발 시각에서 뺌)
   *   unitmin·ttime: ratio (나눈 수), times (60에 곱함), perKm (1 km 에 걸린 분), hourCount (1시간 묶음 수), noHour, hundred
   *   back: add (더함), keepHour (내리고 시를 그대로), noBorrow, borrow100
   *   depart: ratio (나눈 수), noHour (분 그대로), hundred (100분 = 1시간), add (도착에 더함), noBorrow, borrow100
   *   round: blocks (30분 묶음 수), perHour (1시간 묶음으로), oneWay (가는 길만), minutes (분 그대로), avgHour·avgRaw (빠르기의 가운데), oneWayV
   *   count: hundred, swap.  left: under (한 묶음 덜 묶음), over (넘치게 묶음).  both: notBoth (하나는 남음), smallUnit
   *   slots: smallUnit (더 짧은 묶음), swap (두 묶음 수를 바꿈)
   *   slotm·walk: dropKm (km 를 빠뜨림), glue (3 km 60 m = 360 m), whole (1시간 거리), hour, unit, km100 (100 m = 1 km)
   *   sumway: sameWay, noCarry, lostCarry (올린 1 km 를 빠뜨림)
   *   apart: hour (1시간 거리), unit (한 묶음만), sameWay (뺌), noCarry, hourSum
   *   시계: days·twelve (지난 시간), noHalf·nextDay, plusOne·perDay·per12·fullDay (달라진 초), sec100, wrongWay, borrow100, h24
   */
  function grade(q, value) {
    var ok = {};
    var res = { correct: false, ok: ok, mistake: null, step: null };
    inputKeys(q).forEach(function (k) { ok[k] = value[k] === q.answer[k]; });
    for (var gi = 0; gi < q.grp.length; gi++) {
      if (q.grp[gi].every(function (k) { return ok[k]; })) continue;
      res.step = gi;
      var got = q.grp[gi].map(function (k) { return value[k]; }).join();
      var t = mistakeTable(q, gi);
      res.mistake = 'calc';
      for (var i = 0; i < t.length; i++) if (t[i][1].join() === got) { res.mistake = t[i][0]; break; }
      return res;
    }
    res.correct = true;
    return res;
  }

  function tip(q, value, res) {
    var nm = q.names || [];
    switch (res.mistake) {
      case 'kmOnly': return 'km만 나누고 m는 그대로 두었어요. ' + sp(q.D)[1] + ' m도 ' + q.k1 + '묶음으로 똑같이 나눠요.';
      case 'diffTime':
        return res.step === 1 ? q.t2 + '분 전체가 ' + q.u + '분의 몇 배인지 세요. ' + (q.t2 - q.t1) + '분만 세면 안 돼요.'
          : (q.t2 - q.t1) + '분 동안 더 간 거리만 구했어요. ' + q.t2 + '분 전체 동안 간 거리를 물었어요.';
      case 'firstCount': return q.t1 + '분이 ' + q.u + '분의 ' + q.k1 + '배예요. 물은 것은 ' + q.t2 + '분이에요.';
      case 'noCarry': return '1000 m는 1 km예요. m 자리가 1000을 넘으면 km 자리로 올려요.';
      case 'subtract': return '빼지 말고 ' + q.D + ' km 안에 ' + q.r + ' km가 몇 번 들어가는지 세요: ' + q.D + ' ÷ ' + q.r + '.';
      case 'h24': return '24시간제로 썼어요. 문제에서 「' + half(isClock(q) ? q.r : q.e) + '」라고 했으니 12를 빼서 써요.';
      case 'noStart': return '걸린 시간이에요. 출발한 ' + clock(q.s) + '에 ' + q.hrs + '시간을 더해야 도착한 시각이에요.';
      case 'back': return '도착은 출발보다 뒤예요. 출발 시각에 걸린 시간을 더해요.';
      case 'ratio': return q.r + ' km를 ' + q.kr + '묶음으로 나눈 수예요. 60분도 ' + q.kr + '묶음으로 나누면 한 묶음이 몇 분인지 구해요.';
      case 'times': return '60분을 ' + q.kr + '묶음으로 나눠야 해요. 곱하면 1시간보다 길어져요.';
      case 'perKm': return '1 km를 가는 데 걸리는 시간이에요. ' + q.u + ' km를 물었어요.';
      case 'hourCount': return q.D + ' km에 ' + q.r + ' km(1시간 거리)가 몇 번인지 센 수예요. ' + q.u + ' km가 몇 번인지 세요.';
      case 'keepHour': return '1시간을 60분으로 내렸으니 시 자리는 1 작아져요.';
      case 'noHour': return q.T + '분은 60분보다 길어요. 60분 = 1시간으로 바꿔요.';
      case 'hundred': return '1시간은 60분이에요. 100분이 아니에요.';
      case 'add': return '출발은 도착보다 앞이에요. 도착 시각에서 걸린 시간을 빼요.';
      case 'noBorrow': return '분끼리 뺄 수 없으면 1시간을 60분으로 내려요. 거꾸로 빼면 안 돼요.';
      case 'borrow100': return '1시간은 60분, 1분은 60초예요. 100으로 내리면 안 돼요.';
      case 'blocks': return '30분 동안 가는 거리가 ' + q.b + '번 들어가요. 그러니 30분 × ' + ro(String(q.b)) + ' 시간을 구해요.';
      case 'perHour': return '올 때는 1시간이 아니라 30분에 ' + q.r2 + ' km예요. 30분 × ' + q.b + '.';
      case 'oneWay': return '갔다가 돌아왔으니 다녀온 거리는 ' + q.D + ' km의 두 배예요.';
      case 'minutes': return '분으로 쓴 시간이 섞였어요. ' + q.backM + '분 = ' + ro(dur(q.backM * 60)) + ' 바꿔 더해요.';
      case 'avgHour':
      case 'avgRaw':
        return '두 빠르기의 가운데가 아니에요. 갈 때와 올 때 걸린 시간이 달라요. 다녀온 거리 ' + 2 * q.D + ' km를 걸린 시간 ' + q.T + '시간으로 나눠요.';
      case 'oneWayV': return '편도 거리 ' + q.D + ' km를 나눴어요. 다녀온 거리 ' + 2 * q.D + ' km를 ' + q.T + '시간으로 나눠요.';
      case 'hour': return '1시간 동안 걸은 거리예요. ' + q.t + '분 동안은 ' + q.u + '분 묶음 ' + q.m + '개만큼이에요.';
      case 'unit': return q.u + '분 동안 걸은 거리예요. ' + q.t + '분은 ' + q.u + '분이 ' + q.m + '번이니 ' + q.m + '배 해요.';
      case 'smallUnit': return '남김없이 묶이지만 더 길게 묶을 수 있어요. 60과 ' + eul(q.t) + ' 모두 나누는 더 큰 수를 찾아요.';
      case 'under': return '남은 시간이 ' + q.u + '분과 같거나 더 길어요. 한 묶음 더 묶을 수 있어요.';
      case 'over': return '너무 많이 묶었어요. ' + (res.step ? q.t + '분' : '60분') + '을 넘지 않을 때까지만 묶고 남은 시간을 써요.';
      case 'notBoth': return value.u + '분씩 묶으면 ' + leftSay(q.t, value.u) + ' 둘 다 남김없이 묶이는 시간 중에서 골라요.';
      case 'swap': return '두 묶음 수가 바뀌었어요. 1시간(60분)이 ' + q.t + '분보다 길어서 묶음도 더 많아요.';
      case 'dropKm': return 'km도 m로 바꿔 더해요. ' + sp(q.a)[0] + ' km = ' + sp(q.a)[0] * 1000 + ' m예요.';
      case 'glue': return '수를 그대로 이어 쓰면 안 돼요. ' + sp(q.a)[0] * 1000 + ' m + ' + q.a % 1000 + ' m를 더해요.';
      case 'whole': return '1시간 동안 걷는 거리예요. ' + q.u + '분은 1시간을 ' + q.k + '묶음으로 나눈 것 중 하나예요.';
      case 'km100': return '1 km는 100 m가 아니라 1000 m예요. ' + q.A + ' m에서 1000 m씩 묶어요.';
      case 'lostCarry': return 'm 자리에서 올린 1 km를 km 자리에 더하지 않았어요.';
      case 'sameWay': return '서로 반대 방향으로 걸었으니 두 거리를 빼지 말고 더해요.';
      case 'hourSum': return '1시간 동안 걸은 거리를 더했어요. ' + q.t + '분 동안 걸은 거리를 더해요.';
      case 'days': return n2h(q) + '을 시간으로 바꿔요. 하루는 24시간이에요.';
      case 'twelve': return '하루는 24시간이에요. 12시간이 아니에요.';
      case 'noHalf':
        return res.step === 0 ? n2h(q) + ' 지나면 다시 ' + clock(q.t0) + '예요. ' + clock(q.t1) + '까지 12시간 더 지나요.'
          : '오늘 ' + clock(q.t1) + '까지는 ' + q.n + '일과 12시간이에요. 반나절(12시간)에 ' + q.g / 2 + '초도 더해요.';
      case 'nextDay': return clock(q.t0) + '에서 ' + clock(q.t1) + '까지는 하루가 아니라 12시간(반나절)이에요.';
      case 'plusOne': return q.n + '일 전에 맞추었으니 ' + q.n + '일 동안이에요. 하루를 더 세었어요.';
      case 'perDay': return '1시간에 ' + q.g + '초씩이에요. 하루(24시간)에는 ' + 24 * q.g + '초씩 달라져요.';
      case 'per12': return '하루는 24시간이에요. ' + q.hrs + '시간 × ' + q.g + '초.';
      case 'fullDay': return '마지막 12시간은 하루의 반이라 ' + q.g + '초의 반인 ' + q.g / 2 + '초만 달라져요.';
      case 'sec100': return '1분은 60초예요. 100초가 아니에요. ' + q.ds + '초에서 60초씩 묶어요.';
      case 'wrongWay':
        return q.fast ? '빨라지는 시계는 정확한 시각보다 앞서 있어요. ' + eul(dur(q.ds)) + ' 더해요.'
          : '늦어지는 시계는 정확한 시각보다 뒤처져 있어요. ' + eul(dur(q.ds)) + ' 빼요.';
      default: return defaultTip(q, res.step || 0, nm);
    }
  }

  /** c분씩 묶을 때 남는 시간을 말로 */
  function leftSay(t, c) {
    var r = [60 % c ? '1시간은 ' + 60 % c + '분' : '', t % c ? t + '분은 ' + t % c + '분' : ''].filter(Boolean);
    return r.length ? r.join(', ') + '이 남아요.' : '1시간도 ' + t + '분도 남지 않아요.';
  }

  function n2h(q) { return q.n + '일'; }

  function defaultTip(q, step, nm) {
    if (q.kind === 'dist') return [kmm(q.D) + '를 ' + q.k1 + '묶음으로 똑같이 나눠요.', q.t2 + ' ÷ ' + eul(q.u) + ' 계산해요.', kmm(q.per) + ' × ' + eul(q.k2) + ' 다시 계산해 보세요. 1000 m = 1 km.'][step];
    if (q.kind === 'arrive') return [q.D + ' ÷ ' + eul(q.r) + ' 다시 계산해 보세요.', clock(q.s) + '에서 ' + q.hrs + '시간 뒤예요.'][step];
    if (q.kind === 'unitmin') return [q.r + ' ÷ ' + eul(q.u) + ' 계산해요.', '60 ÷ ' + eul(q.kr) + ' 계산해요.'][step];
    if (q.kind === 'ttime') return ['60분을 ' + q.kr + '묶음으로 똑같이 나눠요.', q.D + ' ÷ ' + eul(q.u) + ' 계산해요.', q.mU + '분씩 ' + q.n + '번이에요. 60분 = 1시간.'][step];
    if (q.kind === 'back') return [clock(q.a) + '에서 시 자리만 ' + q.Th + ' 빼요.', clock(q.mid) + '에서 ' + q.Tm + '분을 빼요. 모자라면 1시간을 60분으로 내려요.'][step];
    if (q.kind === 'depart') return ['60분을 ' + q.kr + '묶음으로 똑같이 나눠요.', q.mU + '분씩 ' + q.n + '번이에요. 60분 = 1시간.', clock(q.a) + '에서 ' + eul(dur(q.T * 60)) + ' 빼요.'][step];
    if (q.kind === 'round') return [q.D + ' ÷ ' + eul(q.r1) + ' 다시 계산해 보세요.', '30분에 ' + q.r2 + ' km씩, ' + q.D + ' km는 몇 번인지 세요.',
      '거리는 ' + q.D + ' km의 두 배, 시간은 갈 때와 올 때를 더해요.', 2 * q.D + ' ÷ ' + eul(q.T) + ' 다시 계산해 보세요.'][step];
    if (q.kind === 'count') return ['1시간은 60분이에요.', '60 ÷ ' + eul(q.u) + ' 계산해요.', q.t + ' ÷ ' + eul(q.u) + ' 계산해요.'][step];
    if (q.kind === 'left') return ['60분에 ' + q.u + '분이 몇 번 들어가는지 세고, 남은 시간을 구해요.', q.t + '분에 ' + q.u + '분이 몇 번 들어가는지 세고, 남은 시간을 구해요.',
      leftSay(q.t, q.u) + (q.both ? ' 그러니 둘 다 남김없이 묶여요.' : ' 하나라도 남으면 「아니요」예요.')][step];
    if (q.kind === 'both') return step < q.cs.length ? q.cs[step] + '분씩 묶으면 ' + leftSay(q.t, q.cs[step]) + ' 둘 다 남지 않아야 ○예요.' : '○표 한 시간 중 가장 긴 것을 써요.';
    if (q.kind === 'slots') return ['60과 ' + eul(q.t) + ' 모두 나누는 가장 큰 수를 찾아요.', '60 ÷ ' + eul(q.u) + ' 계산해요.', q.t + ' ÷ ' + eul(q.u) + ' 계산해요.'][step];
    if (q.kind === 'slotm') return ['1 km = 1000 m예요. ' + sp(q.a)[0] * 1000 + ' m에 ' + q.a % 1000 + ' m를 더해요.', q.a + ' ÷ ' + eul(q.k) + ' 다시 계산해 보세요.'][step];
    if (q.kind === 'walk') return [kmm(q.a) + ' = ' + q.a + ' m를 ' + q.k + '묶음으로 나눠요.', q.per + ' m × ' + eul(q.m) + ' 계산하고 1000 m = 1 km로 바꿔요.'][step];
    if (q.kind === 'sumway') return ['m끼리 다시 더해 보세요.', 'km는 km끼리, m는 m끼리 더해요. 1000 m = 1 km.'][step];
    if (q.kind === 'apart') return step < 2 ? (step ? kmm(q.b) : kmm(q.a)) + '를 ' + q.k + '묶음으로 나눈 다음 ' + q.m + '묶음만큼이에요.'
      : '두 거리를 더해요. 1000 m = 1 km.';
    var last = q.grp.length - 1;
    if (step === last) return clock(q.t1) + (q.fast ? '에 ' : '에서 ') + eul(dur(q.ds)) + (q.fast ? ' 더해요.' : ' 빼요.') + ' 모자라면 1분 = 60초, 1시간 = 60분을 내려요.';
    if (step === last - 1) return '60초 = 1분이에요. ' + q.ds + '초에서 60초씩 묶어요.';
    if (step === last - 2) {
      if (q.kind === 'cday') return q.g + ' × ' + eul(q.n) + ' 다시 계산해 보세요.';
      if (q.kind === 'chour') return q.g + '초 × ' + eul(q.hrs) + ' 다시 계산해 보세요.';
      return q.g + ' × ' + q.n + ' + ' + eul(q.g / 2) + ' 다시 계산해 보세요.';
    }
    return q.kind === 'chour' ? '하루는 24시간이에요. 24 × ' + q.n + '.' : clock(q.t0) + '에서 오늘 ' + clock(q.t1) + '까지 세어 보세요.';
  }

  // ------------------------------------------------------------------ 그림

  var L = 14, W = 330;   // 띠 왼쪽 여백, 띠 너비 (SVG 너비는 W + 2L = 358)

  /** 글자 폭 어림 (px) — 한글은 글자 크기만큼, 숫자·기호는 0.6배, 띄어쓰기는 0.3배 */
  function textW(str, size) {
    var w = 0;
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      w += c >= 0xAC00 && c <= 0xD7A3 ? 1 : c === 32 ? 0.3 : 0.6;
    }
    return w * size;
  }

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  /**
   * 칸 띠 (SVG). 칸마다 너비 비율 w, 색 cls, 안쪽 글 text.
   *   blocks  [{w, cls, text}]
   *   braces  [{a, b, text, cls, top}] — a, b 는 칸 경계 번호 (0 ~ 칸 수). top 이면 위, 아니면 아래. 같은 쪽에서 차례로 쌓는다.
   *   ticks   [{at, text}] — 칸 경계 아래 글. 겹치면 뒤의 것을 건너뛴다 (마지막은 늘 쓴다).
   */
  function bar(o) {
    var total = o.blocks.reduce(function (s, b) { return s + b.w; }, 0), xs = [L];
    o.blocks.forEach(function (b) { xs.push(xs[xs.length - 1] + W * b.w / total); });
    var tops = (o.braces || []).filter(function (b) { return b.top; }), bots = (o.braces || []).filter(function (b) { return !b.top; });
    var y = 6 + tops.length * 24, H = 26, out = [];
    tops.forEach(function (br, i) {
      var by = y - 8 - (tops.length - 1 - i) * 24;
      out.push(brace(xs[br.a], xs[br.b], by, -1, br.text, br.cls));
    });
    o.blocks.forEach(function (b, i) {
      var w = xs[i + 1] - xs[i];
      out.push('<rect class="sp-blk ' + (b.cls || '') + '" x="' + xs[i].toFixed(1) + '" y="' + y + '" width="' + w.toFixed(1) + '" height="' + H + '"/>');
      if (b.text && textW(b.text, 11) <= w - 4) {
        out.push('<text class="sp-in" x="' + ((xs[i] + xs[i + 1]) / 2).toFixed(1) + '" y="' + (y + 17) + '" text-anchor="middle">' + esc(b.text) + '</text>');
      }
    });
    var ty = y + H;
    if (o.ticks && o.ticks.length) {
      var lastR = -1e9, ticks = o.ticks.slice();
      var place = ticks.map(function (tk) { return { x: xs[tk.at], w: textW(tk.text, 11), text: tk.text, cls: tk.cls }; });
      // 끝 글은 띠 안으로 당긴다
      place.forEach(function (p) { p.x = Math.min(Math.max(p.x, p.w / 2 + 1), W + 2 * L - p.w / 2 - 1); });
      var keep = place.map(function () { return false; });
      keep[place.length - 1] = true;
      var endL = place[place.length - 1].x - place[place.length - 1].w / 2;
      place.forEach(function (p, i) {
        if (i === place.length - 1) return;
        if (p.x - p.w / 2 >= lastR + 4 && p.x + p.w / 2 <= endL - 4) { keep[i] = true; lastR = p.x + p.w / 2; }
      });
      place.forEach(function (p, i) {
        out.push('<path class="sp-tick" d="M' + xs[o.ticks[i].at].toFixed(1) + ' ' + ty + 'v5"/>');
        if (keep[i] && p.text) out.push('<text class="sp-tk' + (p.cls ? ' ' + p.cls : '') + '" x="' + p.x.toFixed(1) + '" y="' + (ty + 17) + '" text-anchor="middle">' + esc(p.text) + '</text>');
      });
      ty += 22;
    }
    bots.forEach(function (br, i) {
      out.push(brace(xs[br.a], xs[br.b], ty + 8 + i * 28, 1, br.text, br.cls));
    });
    var h = ty + bots.length * 28 + 8;
    return '<svg class="fig sp" viewBox="0 0 ' + (W + 2 * L) + ' ' + h + '" style="max-width:420px" role="img" aria-label="' + esc(o.aria) + '">' +
      out.join('') + '</svg>';
  }

  /** 괄호 (dir −1 위, 1 아래) 와 글 */
  function brace(x1, x2, y, dir, text, cls) {
    var tx = (x1 + x2) / 2, w = textW(text, 12);
    tx = Math.min(Math.max(tx, w / 2 + 1), W + 2 * L - w / 2 - 1);
    return '<path class="sp-br ' + (cls || '') + '" d="M' + x1.toFixed(1) + ' ' + (y - dir * 5) + 'V' + y + 'H' + x2.toFixed(1) + 'V' + (y - dir * 5) + '"/>' +
      '<text class="sp-brl ' + (cls || '') + '" x="' + tx.toFixed(1) + '" y="' + (dir < 0 ? y - 5 : y + 15) + '" text-anchor="middle">' + esc(text) + '</text>';
  }

  function times(n, f) { var a = []; for (var i = 0; i < n; i++) a.push(f(i)); return a; }

  /** dist: u분 칸 k2 개, 앞 k1 칸이 t1분 */
  function distFig(q, reveal, mode) {
    var blocks = times(q.k2, function (i) {
      return { w: 1, cls: i < q.k1 ? 'is-a' : (reveal ? 'is-d' : ''), text: mode === 'unit' && i === 0 ? '' : q.u + '분' };
    });
    var braces = [{ a: 0, b: q.k1, text: q.t1 + '분 · ' + kmm(q.D), cls: 'is-a', top: true }];
    if (mode === 'unit') braces.unshift({ a: 0, b: 1, text: q.u + '분 · ' + kmm(q.per), cls: 'is-b', top: true });
    braces.push({ a: 0, b: q.k2, text: q.t2 + '분 · ' + (reveal ? kmm(q.ans) : '?'), cls: 'is-d' });
    var ticks = mode === 'count' ? times(q.k2, function (i) { return { at: i + 1, text: String(i + 1) + '번' }; }) : null;
    return bar({ blocks: blocks, braces: braces, ticks: ticks, aria: q.u + '분씩 묶은 시간 띠' });
  }

  /** arrive: r km 칸 hrs 개, 경계마다 시각 */
  function roadFig(q, reveal) {
    var blocks = times(q.hrs, function () { return { w: 1, cls: 'is-a', text: q.r + ' km' }; });
    var ticks = times(q.hrs + 1, function (i) {
      var t = q.s + i * HOUR;
      return { at: i, text: i === 0 ? clock(t) : i === q.hrs && !reveal ? '?' : i === q.hrs ? clock(t) : h12(t) + '시', cls: i === q.hrs && reveal ? 'is-on' : '' };
    });
    return bar({ blocks: blocks, ticks: ticks, aria: '1시간마다 간 거리',
      braces: [{ a: 0, b: q.hrs, text: '집 → ' + q.place + ' ' + q.D + ' km', cls: 'is-d', top: true },
        { a: 0, b: q.hrs, text: reveal ? q.hrs + '시간' : '? 시간', cls: 'is-a' }] });
  }

  /** depart: 1시간에 가는 r km 를 kr 칸으로 (mode 'hour'), 또는 D km 를 n 칸으로 */
  function departFig(q, reveal, mode) {
    if (mode === 'hour') {
      return bar({ blocks: times(q.kr, function () { return { w: 1, cls: 'is-a', text: q.u + ' km' }; }), aria: '1시간에 가는 거리를 똑같이 나눈 띠',
        braces: [{ a: 0, b: q.kr, text: q.r + ' km · 1시간 = 60분', cls: 'is-d', top: true }, { a: 0, b: 1, text: reveal ? q.mU + '분' : '? 분', cls: 'is-a' }] });
    }
    var count = mode === 'count';
    var blocks = times(q.n, function (i) { return { w: 1, cls: i < q.kr && mode === 'all' ? 'is-a' : 'is-b', text: reveal && !count ? q.mU + '분' : q.u + ' km' }; });
    var braces = [{ a: 0, b: q.n, text: '집 → ' + q.place + ' ' + q.D + ' km', cls: 'is-d', top: true }];
    if (mode === 'all') braces.push({ a: 0, b: q.kr, text: q.r + ' km · 1시간', cls: 'is-a', top: true });
    if (!count) braces.push({ a: 0, b: q.n, text: reveal ? q.T + '분 = ' + dur(q.T * 60) : q.kind === 'depart' ? '출발 ? → 도착 ' + clock(q.a) : '? 시간 ? 분', cls: 'is-b' });
    var ticks = count ? times(q.n, function (i) { return { at: i + 1, text: (i + 1) + '번' }; }) : null;
    return bar({ blocks: blocks, braces: braces, ticks: ticks, aria: q.u + ' km씩 묶은 길' });
  }

  /** back: 시간 띠 [Tm 분][1시간 × Th]. reveal 0 물음, 1 가운데 시각까지, 2 모두 */
  function backFig(q, reveal) {
    var short = function (v) { var m = hms(v)[1]; return h12(v) + '시' + (m ? ' ' + m + '분' : ''); };
    var blocks = [{ w: q.Tm / 60, cls: 'is-b', text: q.Tm + '분' }].concat(times(q.Th, function () { return { w: 1, cls: 'is-a', text: '1시간' }; }));
    var ticks = [{ at: 0, text: reveal > 1 ? '출발 ' + short(q.d) : '출발 ?', cls: reveal > 1 ? 'is-on' : '' },
      { at: 1, text: reveal ? short(q.mid) : '?' }];
    for (var i = 2; i <= q.Th; i++) ticks.push({ at: i, text: '' });
    ticks.push({ at: q.Th + 1, text: '도착 ' + short(q.a) });
    return bar({ blocks: blocks, ticks: ticks, aria: '도착 시각에서 거꾸로 센 시간 띠',
      braces: [{ a: 0, b: q.Th + 1, text: dur(q.T * 60) + ' 앞', cls: 'is-d', top: true }] });
  }

  /** round: 갈 때(1시간 칸) 또는 올 때(30분 칸) */
  function legFig(q, reveal, back) {
    var n = back ? q.b : q.goH;
    var blocks = times(n, function () { return { w: 1, cls: back ? 'is-b' : 'is-a', text: back ? q.r2 + ' km' : q.r1 + ' km' }; });
    var ticks = times(n, function (i) { return { at: i + 1, text: back ? 30 * (i + 1) + '분' : (i + 1) + '시간' }; });
    return bar({ blocks: blocks, ticks: ticks, aria: back ? '올 때 30분마다 간 거리' : '갈 때 1시간마다 간 거리',
      braces: [{ a: 0, b: n, text: (back ? '올 때 ' : '갈 때 ') + q.D + ' km', cls: back ? 'is-b' : 'is-a', top: true },
        { a: 0, b: n, text: reveal ? (back ? dur(q.backM * 60) : q.goH + '시간') : '? ' + (back ? '분' : '시간'), cls: back ? 'is-b' : 'is-a' }] });
  }

  /** round: 갈 때와 올 때를 시간 길이대로 이어 붙인 띠 */
  function bothFig(q) {
    var blocks = times(q.goH, function () { return { w: 2, cls: 'is-a', text: q.r1 + ' km' }; })
      .concat(times(q.b, function () { return { w: 1, cls: 'is-b', text: q.r2 + ' km' }; }));
    var ticks = times(q.goH + q.b, function (i) { return i < q.goH || (i - q.goH) % 2 ? { at: i + 1, text: (i < q.goH ? i + 1 : q.goH + (i - q.goH + 1) / 2) + '시간' } : null; })
      .filter(Boolean);
    return bar({ blocks: blocks, ticks: ticks, aria: '갈 때와 올 때를 이어 붙인 띠',
      braces: [{ a: 0, b: q.goH, text: '갈 때 ' + q.D + ' km', cls: 'is-a', top: true }, { a: q.goH, b: q.goH + q.b, text: '올 때 ' + q.D + ' km', cls: 'is-b', top: true },
        { a: 0, b: q.goH + q.b, text: q.T + '시간 동안 ' + 2 * q.D + ' km', cls: 'is-d' }] });
  }

  function evenFig(q, reveal) {
    return bar({ blocks: times(q.T, function () { return { w: 1, cls: 'is-d', text: reveal ? q.v + ' km' : '?' }; }), aria: '다녀온 거리를 시간마다 똑같이 나눈 띠',
      ticks: times(q.T, function (i) { return { at: i + 1, text: (i + 1) + '시간' }; }),
      braces: [{ a: 0, b: q.T, text: '다녀온 거리 ' + 2 * q.D + ' km', cls: 'is-d', top: true }] });
  }

  /** apart: 1시간을 u분 칸 k 개로, 앞 m 칸이 t분 */
  function hourFig(q, who, reveal) {
    var a = who ? q.b : q.a, cls = who ? 'is-b' : 'is-a';
    return bar({ blocks: times(q.k, function (i) { return { w: 1, cls: i < q.m ? cls : '', text: reveal ? a / q.k + ' m' : q.u + '분' }; }),
      aria: q.names[who] + '가 1시간 동안 걷는 거리를 나눈 띠',
      braces: [{ a: 0, b: q.k, text: '1시간(60분) · ' + kmm(a), cls: 'is-n', top: true },
        { a: 0, b: q.m, text: q.t + '분 · ' + (reveal ? kmm(who ? q.B : q.A) : '?'), cls: cls }] });
  }

  /** 60분 또는 t분(total)을 u분씩 묶은 띠. 길이를 견줄 수 있게 짧은 띠는 오른쪽을 비운다. reveal 아니면 첫 묶음만 */
  function packFig(total, u, reveal) {
    var n = Math.floor(total / u), r = total % u, cls = total === 60 ? 'is-b' : 'is-a';
    var blocks = reveal ? times(n, function () { return { w: u, cls: cls, text: u + '분' }; }) : [{ w: u, cls: cls, text: u + '분' }];
    var rest = total - blocks.length * u;
    if (rest) blocks.push({ w: rest, cls: reveal ? 'is-left' : '', text: reveal ? r + '분' : '' });
    var end = blocks.length, name = total === 60 ? '1시간 = 60분' : total + '분';
    if (total < 60) blocks.push({ w: 60 - total, cls: 'is-gap', text: '' });
    return bar({ blocks: blocks, aria: name + '을 ' + u + '분씩 묶은 띠',
      braces: [{ a: 0, b: end, text: name + (reveal ? ' · ' + n + '묶음' + (r ? ', ' + r + '분 남음' : '') : ''), cls: cls, top: true }] });
  }

  /** slots: 60분 띠에서 앞 t분. reveal 이면 u분씩 나눈다 */
  function slotsFig(q, reveal, mode) {
    var blocks = reveal ? times(q.k, function (i) { return { w: 1, cls: i < q.m ? 'is-a' : '', text: q.u + '분' }; })
      : [{ w: q.t, cls: 'is-a', text: '' }, { w: 60 - q.t, cls: '', text: '' }];
    var n = reveal && mode !== 'unit';
    return bar({ blocks: blocks, aria: '1시간 띠에서 ' + q.t + '분',
      braces: [{ a: 0, b: blocks.length, text: '1시간 = 60분' + (n ? ' · ' + q.k + '묶음' : ''), cls: 'is-n', top: true },
        { a: 0, b: reveal ? q.m : 1, text: q.t + '분' + (n ? ' · ' + q.m + '묶음' : ''), cls: 'is-a' }] });
  }

  /** 반대 방향으로 걸은 두 사람 */
  function apartFig(q, reveal) {
    var k = (W - 20) / q.S, xa = L + 10, xo = xa + q.A * k, xb = xo + q.B * k, y = 52, out = [];
    var lab = function (x, yy, text, cls, anchor) {
      return '<text class="' + cls + '" x="' + x.toFixed(1) + '" y="' + yy + '" text-anchor="' + (anchor || 'middle') + '">' + esc(text) + '</text>';
    };
    out.push('<path class="sp-walk is-a" d="M' + xo.toFixed(1) + ' ' + y + 'H' + (xa + 6).toFixed(1) + '"/><path class="sp-head is-a" d="M' + xa.toFixed(1) + ' ' + y + 'l9 -5v10z"/>');
    out.push('<path class="sp-walk is-b" d="M' + xo.toFixed(1) + ' ' + y + 'H' + (xb - 6).toFixed(1) + '"/><path class="sp-head is-b" d="M' + xb.toFixed(1) + ' ' + y + 'l-9 -5v10z"/>');
    out.push('<circle class="sp-pt" cx="' + xo.toFixed(1) + '" cy="' + y + '" r="5"/>');
    out.push(lab(xo, y - 30, '출발', 'sp-lab'));
    out.push(lab(xa, y - 12, '← ' + q.names[0], 'sp-lab is-a', 'start'));
    out.push(lab(xb, y - 12, q.names[1] + ' →', 'sp-lab is-b', 'end'));
    out.push(lab((xa + xo) / 2, y + 20, reveal || q.kind === 'sumway' ? kmm(q.A) : q.t + '분', 'sp-seglab'));
    out.push(lab((xo + xb) / 2, y + 20, reveal || q.kind === 'sumway' ? kmm(q.B) : q.t + '분', 'sp-seglab'));
    out.push(brace(xa, xb, y + 34, 1, '두 사람 사이 ' + (reveal ? kmm(q.S) : '?'), 'is-d'));
    return '<svg class="fig sp" viewBox="0 0 ' + (W + 2 * L) + ' ' + (y + 58) + '" style="max-width:420px" role="img" aria-label="반대 방향으로 걸은 두 사람">' +
      out.join('') + '</svg>';
  }

  /** 시계: 날마다 한 칸 (chalf 는 반 칸 더). mode 'span' 지난 시간, 'drift' 달라진 초, 'q' 문제 그림 */
  function daysFig(q, reveal, mode) {
    var sign = q.fast ? '+' : '−', perDay = q.kind === 'chour' ? 24 * q.g : q.g;
    var blocks = times(q.n, function () {
      return { w: 2, cls: mode === 'drift' ? 'is-a' : 'is-n', text: mode === 'drift' ? sign + perDay + '초' : mode === 'span' && q.kind === 'chour' ? '24시간' : '하루' };
    });
    if (q.kind === 'chalf') blocks.push({ w: 1.4, cls: mode === 'drift' ? 'is-b' : 'is-c', text: '' });
    var ticks = times(q.n + 1, function (i) { return { at: i, text: i === q.n ? (q.kind === 'chalf' ? '' : '오늘') : (q.n - i) + '일 전' }; });
    if (q.kind === 'chalf') ticks.push({ at: q.n + 1, text: '오늘 ' + clock(q.t1), cls: 'is-on' });
    var braces = [];
    // 반나절 칸은 좁아서 글을 칸 위에 쓴다
    if (q.kind === 'chalf') braces.push({ a: q.n, b: q.n + 1, text: mode === 'drift' ? sign + q.g / 2 + '초' : '12시간', cls: mode === 'drift' ? 'is-b' : 'is-d', top: true });
    if (mode === 'span') braces.push({ a: 0, b: blocks.length, text: q.kind === 'chour' ? q.hrs + '시간' : q.n + '일 12시간', cls: 'is-d' });
    else if (mode === 'drift' || reveal) braces.push({ a: 0, b: blocks.length, text: (q.fast ? '빨라진 시간 ' : '늦어진 시간 ') + dur(q.ds), cls: 'is-d' });
    else braces.push({ a: 0, b: blocks.length, text: (q.kind === 'chour' ? '1시간에 ' : '하루에 ') + q.g + '초씩 ' + (q.fast ? '빨라져요' : '늦어져요'), cls: 'is-d' });
    return bar({ blocks: blocks, ticks: ticks, braces: braces, aria: q.n + '일 동안 달라진 시계' });
  }

  /** ds 초를 60초 칸으로 */
  function secFig(q) {
    var blocks = times(q.answer.dm, function () { return { w: 60, cls: 'is-b', text: '60초' }; });
    blocks.push({ w: q.answer.dss, cls: 'is-a', text: q.answer.dss + '초' });
    var ticks = times(q.answer.dm, function (i) { return { at: i + 1, text: (i + 1) + '분' }; });
    return bar({ blocks: blocks, ticks: ticks, aria: q.ds + '초를 60초씩 묶은 띠',
      braces: [{ a: 0, b: blocks.length, text: q.ds + '초', cls: 'is-d', top: true }] });
  }

  /** 시곗바늘 시계 */
  function clockFace(v, label) {
    var h = Math.floor(v / HOUR) % 12, m = Math.floor(v / 60) % 60, s = v % 60;
    var cx = 70, cy = 84, r = 56, out = [];
    out.push('<text class="sp-lab" x="' + cx + '" y="14" text-anchor="middle">' + esc(label) + '</text>');
    out.push('<circle class="sp-face" cx="' + cx + '" cy="' + cy + '" r="' + r + '"/>');
    for (var i = 0; i < 60; i++) {
      var a = i * Math.PI / 30, big = i % 5 === 0, r1 = big ? r - 8 : r - 4;
      out.push('<line class="sp-mk' + (big ? ' is-big' : '') + '" x1="' + (cx + r1 * Math.sin(a)).toFixed(1) + '" y1="' + (cy - r1 * Math.cos(a)).toFixed(1) +
        '" x2="' + (cx + (r - 1) * Math.sin(a)).toFixed(1) + '" y2="' + (cy - (r - 1) * Math.cos(a)).toFixed(1) + '"/>');
      if (big) {
        var rn = r - 17;
        out.push('<text class="sp-cn" x="' + (cx + rn * Math.sin(a)).toFixed(1) + '" y="' + (cy - rn * Math.cos(a) + 4).toFixed(1) + '" text-anchor="middle">' + (i / 5 || 12) + '</text>');
      }
    }
    var hand = function (cls, ang, len, w) {
      var aa = ang * Math.PI / 180;
      return '<line class="' + cls + '" x1="' + cx + '" y1="' + cy + '" x2="' + (cx + len * Math.sin(aa)).toFixed(1) + '" y2="' +
        (cy - len * Math.cos(aa)).toFixed(1) + '" stroke-width="' + w + '" stroke-linecap="round"/>';
    };
    out.push(hand('sp-hh', (h + m / 60 + s / 3600) * 30, 28, 5));
    out.push(hand('sp-hm', (m + s / 60) * 6, 42, 3.5));
    out.push(hand('sp-hs', s * 6, 48, 1.2));
    out.push('<circle cx="' + cx + '" cy="' + cy + '" r="3.2" class="sp-pin"/>');
    return '<svg class="fig sp-clock" viewBox="0 0 140 146" style="max-width:150px" role="img" aria-label="' + esc(label + ' ' + clock(v)) + '">' + out.join('') + '</svg>';
  }

  function figure(q, reveal) {
    if (q.kind === 'dist') return distFig(q, reveal);
    if (q.kind === 'arrive') return roadFig(q, reveal);
    if (q.kind === 'unitmin') return departFig(q, reveal, 'hour');
    if (q.kind === 'ttime' || q.kind === 'depart') return departFig(q, reveal, 'q');
    if (q.kind === 'back') return backFig(q, reveal ? 2 : 0);
    if (q.kind === 'round') return legFig(q, reveal, false) + legFig(q, reveal, true);
    if (q.kind === 'count' || q.kind === 'left') return packFig(60, q.u, reveal) + packFig(q.t, q.u, reveal);
    if (q.kind === 'slots' || q.kind === 'both') return slotsFig(q, reveal);
    if (q.kind === 'slotm' || q.kind === 'walk') return hourFig(q, 0, reveal);
    if (q.kind === 'apart' || q.kind === 'sumway') return apartFig(q, reveal);
    return daysFig(q, reveal, 'q');
  }

  // ------------------------------------------------------------------ 그림 풀이

  /**
   * 세로셈 (HTML 표). 자리마다 수 칸과 단위 칸, 받아내림·받아올림은 위 수 위에 작게.
   *   cols   자리 순서, unit {자리: 단위} — 줄마다 ua, ub, ur 로 바꿀 수 있다
   *   a, b, r 위 수, 아래 수, 답 {자리: 수}. bNum 이면 아래 줄은 그 수 하나 (곱셈)
   *   op     '−', '+', '×'.  lend 받아내림 {자리: 새 수}, carry 받아올림 {자리: 수}
   */
  function calc(o) {
    var cols = o.cols, lend = o.lend || {}, carry = o.carry || {};
    var unitOf = function (u, c) { return (u && u[c]) || o.unit[c]; };
    var row = function (cls, head, vals, u) {
      return '<tr class="' + cls + '"><th>' + head + '</th>' + cols.map(function (c) {
        var v = vals[c];
        if (v == null) return '<td></td><td></td>';
        return '<td class="n">' + (cls === 'is-top' && lend[c] != null ? '<s>' + v + '</s>' : v) + '</td><td class="u">' + unitOf(u, c) + '</td>';
      }).join('') + '</tr>';
    };
    var marked = cols.some(function (c) { return lend[c] != null || carry[c] != null; });
    var mark = '<tr class="is-mark"><th></th>' + cols.map(function (c) {
      if (lend[c] != null) return '<td class="n is-lend">' + lend[c] + '</td><td></td>';
      if (carry[c] != null) return '<td class="n is-carry">' + carry[c] + '</td><td></td>';
      return '<td></td><td></td>';
    }).join('') + '</tr>';
    var txt = function (vals, u) { return cols.filter(function (c) { return vals[c] != null; }).map(function (c) { return vals[c] + unitOf(u, c); }).join(' '); };
    var bRow = o.bNum != null
      ? '<tr class="is-bot"><th>' + o.op + '</th>' + cols.map(function (c, i) { return i === cols.length - 1 ? '<td class="n">' + o.bNum + '</td><td></td>' : '<td></td><td></td>'; }).join('') + '</tr>'
      : row('is-bot', o.op, o.b, o.ub);
    var aria = txt(o.a, o.ua) + ' ' + o.op + ' ' + (o.bNum != null ? o.bNum : txt(o.b, o.ub)) + ' = ' + txt(o.r, o.ur);
    return '<table class="sp-calc" aria-label="' + aria + '">' + (marked ? mark : '') + row('is-top', '', o.a, o.ua) + bRow + row('is-res', '', o.r, o.ur) + '</table>';
  }

  var KM = { k: 'km', me: 'm' };
  function kmObj(v) { var p = sp(v); return { k: p[0], me: p[1] }; }

  /** 시각(초) ± 걸린 시간(초), 시·분·초 자리 (빈 자리는 뺀다). 12시간 시계의 수로 쓴다 */
  function calcTime(t, d, op, cols) {
    var a = hms(t), b = hms(d), r = hms(op === '+' ? t + d : t - d);
    var A = { h: h12(t), mi: a[1], s: a[2] }, B = { h: b[0] || null, mi: b[1], s: b[2] }, R = { h: h12(op === '+' ? t + d : t - d), mi: r[1], s: r[2] };
    var o = { cols: cols, unit: { h: '시', mi: '분', s: '초' }, ub: { h: '시간' }, a: A, b: B, r: R, op: op };
    if (op === '−') {
      var n = [A.h, A.mi, A.s], keys = ['h', 'mi', 's'], lend = {};
      if (cols.indexOf('s') >= 0 && n[2] < b[2]) { n[2] += 60; n[1] -= 1; }
      if (n[1] < b[1]) { n[1] += 60; n[0] -= 1; }
      keys.forEach(function (k, i) { if (n[i] !== [A.h, A.mi, A.s][i] && cols.indexOf(k) >= 0) lend[k] = n[i]; });
      o.lend = lend;
    } else {
      var carry = {};
      if (cols.indexOf('s') >= 0 && a[2] + b[2] >= 60) carry.mi = 1;
      if (a[1] + b[1] + (carry.mi || 0) >= 60) carry.h = 1;
      o.carry = carry;
    }
    return calc(o);
  }

  function wide(html) { return '<div class="sp-wide">' + html + '</div>'; }
  function chip(name, cls) { return '<span class="sp-chip ' + cls + '">' + name + '</span>'; }

  /** 시·분·초 빼기의 받아내림을 말로 */
  function lendSay(t, d) {
    var a = hms(t), b = hms(d), says = [];
    if (a[2] < b[2]) says.push(a[2] + '초에서 ' + b[2] + '초를 뺄 수 없으니 <b>1분을 60초</b>로 내려요');
    var m = a[1] - (a[2] < b[2] ? 1 : 0);
    if (m < b[1]) says.push((a[1] === 0 && a[2] < b[2] ? '분 자리도 모자라니 ' : '') + '<b>1시간을 60분</b>으로 내려요');
    return says.length ? says.join(', ') + '.' : '';
  }

  /**
   * 그림 풀이 — 풀이 줄과 짝을 이루는 장들. [{no, title, cls, figs, says, lines, fix}]
   *   no     풀이 줄 번호, cls 색 (is-a 주황, is-b 초록, is-d 파랑, is-n 회색), lines 이 장이 풀어 주는 줄, fix 이 장에서 짚을 진단
   */
  function steps(q) {
    var card = function (no, title, cls, figs, says, lines, fix) {
      return { no: no, title: title, cls: cls, figs: figs, says: says, lines: lines || [], fix: fix || [] };
    };
    if (q.kind === 'dist') {
      var Dp = sp(q.D), pp = sp(q.per), pm = (q.per % 1000) * q.k2;
      return [
        card('1', q.u + '분 동안 가는 거리', 'is-a', [wide(distFig(q, true, 'unit'))],
          [q.t1 + '분은 ' + q.u + '분이 ' + q.k1 + '번이에요 (' + q.t1 + ' ÷ ' + q.u + ' = ' + q.k1 + ').',
            kmm(q.D) + '를 ' + q.k1 + '묶음으로 똑같이 나눠요: ' + Dp[0] + ' km ÷ ' + q.k1 + ' = ' + pp[0] + ' km, ' + Dp[1] + ' m ÷ ' + q.k1 + ' = ' + pp[1] +
            ' m → <b>' + kmm(q.per) + '</b>'], [0]),
        card('2', q.t2 + '분은 ' + q.u + '분이 몇 번', 'is-b', [wide(distFig(q, true, 'count'))],
          [q.t2 + ' ÷ ' + q.u + ' = <b>' + q.k2 + '</b> → ' + q.u + '분이 ' + q.k2 + '번이에요.'], [1]),
        card('3', q.t2 + '분 동안 가는 거리', 'is-d',
          [calc({ cols: ['k', 'me'], unit: KM, a: { k: pp[0], me: pp[1] }, bNum: q.k2, op: '×', r: kmObj(q.ans), carry: pm >= 1000 ? { k: Math.floor(pm / 1000) } : null })],
          [q.u + '분에 ' + kmm(q.per) + '씩 ' + q.k2 + '번: ' + kmm(q.per) + ' × ' + q.k2,
            pm >= 1000 ? pp[1] + ' m × ' + q.k2 + ' = ' + pm + ' m = ' + kmm(pm) + ' → <b>' + Math.floor(pm / 1000) + ' km</b>를 km 자리로 올려요.' : 'km는 km끼리, m는 m끼리 곱해요.',
            '<b>' + kmm(q.ans) + '</b>를 달릴 수 있어요.'], [2])
      ];
    }
    if (q.kind === 'arrive') {
      return [
        card('1', '걸린 시간', 'is-a', [wide(roadFig(q, true))],
          ['1시간에 ' + q.r + ' km씩 가요. ' + q.D + ' km에 ' + q.r + ' km가 몇 번 들어갈까요?', q.D + ' ÷ ' + q.r + ' = ' + q.hrs + ' → <b>' + q.hrs + '시간</b>'], [0]),
        card('2', '도착한 시각', 'is-d', [calcTime(q.s, q.hrs * HOUR, '+', hms(q.s)[1] ? ['h', 'mi'] : ['h'])],
          ['출발한 ' + clock(q.s) + '에서 ' + q.hrs + '시간 뒤예요.', '→ <b>' + clock(q.e) + '</b>'], [1], ['h24'])
      ];
    }
    if (q.kind === 'unitmin' || q.kind === 'ttime') {
      var c1 = card('1', q.u + ' km를 가는 데 걸리는 시간', 'is-a', [wide(departFig(q, true, 'hour'))],
        ['1시간(60분)에 ' + q.r + ' km를 가요. ' + q.r + ' ÷ ' + q.u + ' = ' + q.kr + ' → ' + q.r + ' km는 ' + q.u + ' km가 ' + q.kr + '묶음이에요.',
          '60분도 ' + q.kr + '묶음으로 나눠요: 60 ÷ ' + q.kr + ' = <b>' + q.mU + '분</b>'], [0], ['ratio', 'times', 'perKm']);
      if (q.kind === 'unitmin') {
        return [card('1', q.r + ' km는 ' + q.u + ' km가 몇 번', 'is-b', [wide(departFig(q, false, 'hour'))],
          [q.r + ' km를 ' + q.u + ' km씩 나누면 ' + q.r + ' ÷ ' + q.u + ' = <b>' + q.kr + '</b>묶음이에요.'], [0]),
        card('2', q.u + ' km를 가는 데 걸리는 시간', 'is-a', [wide(departFig(q, true, 'hour'))],
          ['1시간(60분)도 ' + q.kr + '묶음으로 똑같이 나눠요.', '60 ÷ ' + q.kr + ' = <b>' + q.mU + '분</b>'], [1], ['ratio', 'times', 'perKm'])];
      }
      return [c1,
        card('2', q.D + ' km는 ' + q.u + ' km가 몇 번', 'is-b', [wide(departFig(q, false, 'count'))],
          [q.D + ' ÷ ' + q.u + ' = <b>' + q.n + '</b> → ' + q.u + ' km가 ' + q.n + '번이에요.'], [1], ['hourCount']),
        card('3', q.D + ' km를 가는 데 걸리는 시간', 'is-d', [wide(departFig(q, true, 'all'))],
          [q.mU + '분씩 ' + q.n + '번: ' + q.mU + ' × ' + q.n + ' = ' + q.T + '분',
            q.T + '분 = ' + 60 * Math.floor(q.T / 60) + '분 + ' + q.T % 60 + '분 = <b>' + dur(q.T * 60) + '</b>'], [2])];
    }
    if (q.kind === 'back') {
      var lsb = lendSay(q.mid, q.Tm * 60);
      return [
        card('1', q.Th + '시간 앞', 'is-a', [wide(backFig(q, 1)), calcTime(q.a, q.Th * HOUR, '−', ['h', 'mi'])],
          ['출발은 도착보다 앞이니 <b>빼요</b>. 시간부터: 시 자리에서 ' + eul(q.Th) + ' 빼요.', '→ <b>' + clock(q.mid) + '</b>'], [0], ['add']),
        card('2', q.Tm + '분 더 앞', 'is-d', [wide(backFig(q, 2)), calcTime(q.mid, q.Tm * 60, '−', ['h', 'mi'])],
          [clock(q.mid) + '에서 ' + q.Tm + '분을 빼요.' + (lsb ? ' ' + lsb : ''), '→ <b>' + clock(q.d) + '</b>'], [1], ['add', 'keepHour', 'noBorrow', 'borrow100'])
      ];
    }
    if (q.kind === 'depart') {
      var ls = lendSay(q.a, q.T * 60);
      return [
        card('1', q.u + ' km를 가는 데 걸리는 시간', 'is-a', [wide(departFig(q, true, 'hour'))],
          ['1시간(60분)에 ' + q.r + ' km를 가요. ' + q.r + ' km를 ' + q.u + ' km씩 ' + q.kr + '묶음으로 나누면 60분도 ' + q.kr + '묶음으로 나뉘어요.',
            '60 ÷ ' + q.kr + ' = <b>' + q.mU + '분</b>'], [0]),
        card('2', q.D + ' km를 가는 데 걸리는 시간', 'is-b', [wide(departFig(q, true, 'all'))],
          [q.D + ' km는 ' + q.u + ' km가 ' + q.n + '번 → ' + q.mU + '분 × ' + q.n + ' = ' + q.T + '분',
            q.T + '분 = ' + 60 * Math.floor(q.T / 60) + '분 + ' + q.T % 60 + '분 = <b>' + dur(q.T * 60) + '</b>'], [1]),
        card('3', '출발한 시각', 'is-d', [calcTime(q.a, q.T * 60, '−', ['h', 'mi'])],
          ['출발은 도착보다 ' + dur(q.T * 60) + ' 앞이에요. 도착 시각에서 거꾸로 빼요.' + (ls ? ' ' + ls : ''), '→ <b>' + clock(q.d) + '</b>'], [2], ['add'])
      ];
    }
    if (q.kind === 'round') {
      var avg = (q.r1 + 2 * q.r2) / 2;
      return [
        card('1', '갈 때 걸린 시간', 'is-a', [wide(legFig(q, true, false))],
          ['1시간에 ' + q.r1 + ' km씩: ' + q.D + ' ÷ ' + q.r1 + ' = ' + q.goH + ' → <b>' + q.goH + '시간</b>'], [0]),
        card('2', '올 때 걸린 시간', 'is-b', [wide(legFig(q, true, true))],
          ['30분에 ' + q.r2 + ' km씩: ' + q.D + ' km는 ' + q.r2 + ' km가 ' + q.b + '번', '30분 × ' + q.b + ' = <b>' + q.backM + '분</b> = ' + dur(q.backM * 60)], [1]),
        card('3', '다녀온 거리와 걸린 시간', 'is-d', [wide(bothFig(q))],
          ['거리: ' + q.D + ' km + ' + q.D + ' km = <b>' + 2 * q.D + ' km</b>', '시간: ' + chip('갈 때', 'is-a') + ' ' + q.goH + '시간 + ' + chip('올 때', 'is-b') + ' ' +
            dur(q.backM * 60) + ' = <b>' + q.T + '시간</b>'], [2]),
        card('4', '1시간에 몇 km', 'is-d', [wide(evenFig(q, true))],
          [2 * q.D + ' km를 ' + q.T + '시간 동안 달렸으니 ' + q.T + '묶음으로 똑같이 나눠요: ' + 2 * q.D + ' ÷ ' + q.T + ' = <b>' + q.v + '</b> → 1시간에 ' + q.v + ' km',
            avg !== q.v && avg === Math.floor(avg) ? '두 빠르기(1시간에 ' + q.r1 + ' km, ' + q.r2 * 2 + ' km)의 가운데 ' + avg + ' km가 아니에요 — 갈 때와 올 때 걸린 시간이 달라요.' : ''].filter(Boolean),
          [3])
      ];
    }
    if (q.kind === 'count') {
      return [
        card('1', '1시간은 몇 분', 'is-n', [], ['1시간 = <b>60분</b>'], [0]),
        card('2', '1시간은 몇 묶음', 'is-b', [wide(packFig(60, q.u, true))], ['60 ÷ ' + q.u + ' = <b>' + q.k + '묶음</b>'], [1]),
        card('3', q.t + '분은 몇 묶음', 'is-a', [wide(packFig(q.t, q.u, true))], [q.t + ' ÷ ' + q.u + ' = <b>' + q.m + '묶음</b>'], [2])
      ];
    }
    if (q.kind === 'left') {
      var packSay = function (total, n, r) {
        return [q.u + '분씩 ' + n + '묶음이면 ' + q.u + ' × ' + n + ' = ' + q.u * n + '분이에요.', total + ' − ' + q.u * n + ' = ' + r + ' → <b>' + n + '묶음, ' + r + '분</b> 남아요.'];
      };
      return [
        card('1', '1시간(60분)을 ' + q.u + '분씩', 'is-b', [wide(packFig(60, q.u, true))], packSay(60, q.k, q.rk), [0]),
        card('2', q.t + '분을 ' + q.u + '분씩', 'is-a', [wide(packFig(q.t, q.u, true))], packSay(q.t, q.m, q.rm), [1]),
        card('3', '둘 다 남김없이 묶이나요', 'is-d', [], [leftSay(q.t, q.u) + ' → <b>' + (q.both ? '네' : '아니요') + '</b>'], [2])
      ];
    }
    if (q.kind === 'both') {
      return q.cs.map(function (c, i) {
        return card(String(i + 1), c + '분씩 묶으면', fits(q.t, c) ? 'is-b' : 'is-n', [wide(packFig(60, c, true) + packFig(q.t, c, true))],
          [leftSay(q.t, c) + ' → <b>' + (fits(q.t, c) ? '○' : '×') + '</b>'], [i]);
      }).concat([card(String(q.cs.length + 1), '둘 다 묶이는 가장 긴 시간', 'is-d', [],
        ['○표 한 시간: ' + q.cs.filter(function (c) { return fits(q.t, c); }).map(function (c) { return c + '분'; }).join(', '), '그중 가장 긴 것은 <b>' + q.u + '분</b>이에요.'], [q.cs.length])]);
    }
    if (q.kind === 'slots') {
      return [
        card('1', '한 묶음은 몇 분', 'is-a', [wide(slotsFig(q, true, 'unit'))],
          ['60 ÷ ' + q.u + ' = ' + q.k + ', ' + q.t + ' ÷ ' + q.u + ' = ' + q.m + ' → 둘 다 남김없이 나누어떨어져요.', '이런 수 중 가장 큰 수는 ' + josa(String(q.u), '이에요', '예요') + ' → <b>' + q.u + '분</b>씩'], [0]),
        card('2', '1시간은 몇 묶음', 'is-n', [wide(slotsFig(q, true))], ['60 ÷ ' + q.u + ' = <b>' + q.k + '묶음</b>'], [1]),
        card('3', q.t + '분은 몇 묶음', 'is-b', [], ['위 그림에서 색칠한 칸이에요. ' + q.t + ' ÷ ' + q.u + ' = <b>' + q.m + '묶음</b>'], [2])
      ];
    }
    if (q.kind === 'slotm') {
      return [
        card('1', 'km를 m로', 'is-n', [wide(bar({ blocks: [{ w: sp(q.a)[0] * 1000, cls: 'is-d', text: sp(q.a)[0] * 1000 + ' m' }, { w: q.a % 1000, cls: 'is-b', text: q.a % 1000 + ' m' }],
          braces: [{ a: 0, b: 2, text: kmm(q.a) + ' = ' + q.a + ' m', cls: 'is-n', top: true }], aria: 'km를 m로 바꾼 띠' }))],
          ['1 km = 1000 m → ' + sp(q.a)[0] + ' km = ' + sp(q.a)[0] * 1000 + ' m', sp(q.a)[0] * 1000 + ' + ' + q.a % 1000 + ' = <b>' + q.a + ' m</b>'], [0]),
        card('2', q.u + '분 동안 걷는 거리', 'is-a', [wide(hourFig(q, 0, true))],
          ['1시간(60분)은 ' + q.u + '분이 ' + q.k + '묶음이니 거리도 ' + q.k + '묶음으로 나눠요.', q.a + ' ÷ ' + q.k + ' = <b>' + q.per + ' m</b>'], [1])
      ];
    }
    if (q.kind === 'walk') {
      return [
        card('1', q.u + '분 동안 걷는 거리', 'is-n', [wide(hourFig({ names: q.names, a: q.a, k: q.k, u: q.u, m: 1, t: q.u, A: q.per }, 0, true))],
          ['1시간(60분)은 ' + q.u + '분이 ' + q.k + '묶음이에요.', kmm(q.a) + ' = ' + q.a + ' m → ' + q.a + ' ÷ ' + q.k + ' = <b>' + q.per + ' m</b>'], [0]),
        card('2', q.t + '분 동안 걸은 거리', 'is-a', [wide(hourFig(q, 0, true))],
          [q.t + '분은 ' + q.u + '분이 ' + q.m + '묶음이에요.', q.per + ' m × ' + q.m + ' = ' + q.A + ' m = <b>' + kmm(q.A) + '</b>'], [1])
      ];
    }
    if (q.kind === 'sumway') {
      var up = q.ms >= 1000;
      return [
        card('1', 'm끼리 더하기', 'is-n', [wide(apartFig(q, false))],
          ['서로 반대 방향으로 걸었으니 두 거리를 <b>더해요</b>.', q.A % 1000 + ' + ' + q.B % 1000 + ' = <b>' + q.ms + ' m</b>' + (up ? ' = ' + kmm(q.ms) : '')], [0]),
        card('2', '두 사람 사이의 거리', 'is-d', [calc({ cols: ['k', 'me'], unit: KM, a: kmObj(q.A), b: kmObj(q.B), r: kmObj(q.S), op: '+', carry: up ? { k: 1 } : null })],
          [up ? '<b>1000 m = 1 km</b>를 km 자리로 올려요.' : 'km는 km끼리, m는 m끼리 더해요.', '→ <b>' + kmm(q.S) + '</b>'], [1])
      ];
    }
    if (q.kind === 'apart') {
      var leg = function (who) {
        var a = who ? q.b : q.a, X = who ? q.B : q.A, name = q.names[who];
        return card(String(who + 1), josa(name, '이', '가') + ' ' + q.t + '분 동안 걸은 거리', who ? 'is-b' : 'is-a', [wide(hourFig(q, who, true))],
          [(who ? '' : q.t + '분은 ' + q.u + '분이 ' + q.m + '번, 1시간(60분)은 ' + q.u + '분이 ' + q.k + '번이에요. ') +
            kmm(a) + ' = ' + a + ' m를 ' + q.k + '묶음으로: ' + a + ' ÷ ' + q.k + ' = ' + a / q.k + ' m',
          (q.m > 1 ? a / q.k + ' m × ' + q.m + ' = ' + X + ' m' : q.t + '분은 한 묶음이니 ' + X + ' m') + ' = <b>' + kmm(X) + '</b>'], [who], ['hour', 'unit']);
      };
      var cs = q.A % 1000 + q.B % 1000;
      return [leg(0), leg(1),
        card('3', '두 사람 사이의 거리', 'is-d', [wide(apartFig(q, true)),
          calc({ cols: ['k', 'me'], unit: KM, a: kmObj(q.A), b: kmObj(q.B), r: kmObj(q.S), op: '+', carry: cs >= 1000 ? { k: 1 } : null })],
          ['서로 반대 방향으로 걸었으니 두 거리를 <b>더해요</b>.', cs >= 1000 ? 'm끼리 ' + q.A % 1000 + ' + ' + q.B % 1000 + ' = ' + cs + ' m → <b>1000 m = 1 km</b>를 올려요.' : 'km는 km끼리, m는 m끼리 더해요.'],
          [2], ['sameWay'])];
    }
    // 시계
    var way = q.fast ? '빨라진' : '늦어진', sign = q.fast ? '더해요' : '빼요';
    var out = [], no = 1;
    if (q.kind === 'chour') {
      out.push(card(String(no++), '지난 시간', 'is-n', [wide(daysFig(q, true, 'span'))],
        [q.n + '일 전 ' + clock(q.t0) + '부터 오늘 ' + clock(q.t1) + '까지 꼭 ' + q.n + '일이에요.', '하루는 24시간 → 24 × ' + q.n + ' = <b>' + q.hrs + '시간</b>'], [0]));
    } else if (q.kind === 'chalf') {
      out.push(card(String(no++), '지난 시간', 'is-n', [wide(daysFig(q, true, 'span'))],
        [q.n + '일이 지나면 다시 ' + clock(q.t0) + '예요. 오늘 ' + clock(q.t1) + '까지는 <b>12시간</b>(반나절)이 더 지나요.', '→ <b>' + q.n + '일 12시간</b>'], [0]));
    }
    var dsSay = q.kind === 'cday' ? ['하루에 ' + q.g + '초씩 ' + q.n + '일: ' + q.g + ' × ' + q.n + ' = <b>' + q.ds + '초</b>']
      : q.kind === 'chour' ? ['1시간에 ' + q.g + '초씩이면 하루(24시간)에 ' + q.g + ' × 24 = ' + 24 * q.g + '초예요.',
        q.hrs + '시간 동안: ' + q.g + ' × ' + q.hrs + ' = <b>' + q.ds + '초</b>']
        : ['하루(24시간)에 ' + q.g + '초 → 반나절(12시간)에는 그 반인 ' + q.g / 2 + '초예요.', q.g + ' × ' + q.n + ' + ' + q.g / 2 + ' = <b>' + q.ds + '초</b>'];
    out.push(card(String(no++), way + ' 시간', 'is-a', [wide(daysFig(q, true, 'drift'))], dsSay, [no - 2]));
    out.push(card(String(no++), '초를 분과 초로', 'is-b', [wide(secFig(q))],
      ['60초 = 1분이에요. ' + q.ds + '초에서 60초를 ' + q.answer.dm + '번 묶으면 ' + q.answer.dss + '초가 남아요.', q.ds + '초 = <b>' + dur(q.ds) + '</b>'], [no - 2], ['sec100']));
    var ls2 = q.fast ? '' : lendSay(q.t1, q.ds);
    out.push(card(String(no++), '시계가 가리키는 시각', 'is-d', [calcTime(q.t1, q.ds, q.fast ? '+' : '−', ['h', 'mi', 's']), clockFace(q.r, '시계가 가리키는 시각')],
      [(q.fast ? '빨라지는 시계는 앞서 가요. ' : '늦어지는 시계는 뒤처져요. ') + '정확한 시각 ' + clock(q.t1) + (q.fast ? '에 ' : '에서 ') + eul(dur(q.ds)) + ' <b>' + sign + '</b>.' +
        (ls2 ? ' ' + ls2 : ''), '→ <b>' + clock(q.r) + '</b>'], [no - 2], ['wrongWay', 'borrow100', 'h24']));
    return out;
  }

  /** 그림 풀이를 글로만 (태그를 뺀 장마다 한 줄) */
  function solutionLines(q) {
    return steps(q).map(function (c) { return (c.no + ' ' + c.title + ': ' + c.says.join(' ')).replace(/<[^>]+>/g, ''); });
  }

  /** 풀고 난 뒤의 그림 풀이 (HTML). 틀렸으면 처음 틀린 곳을 풀어 주는 장에 도움말을 붙인다 */
  function explain(q, res, value) {
    var cards = steps(q), at = -1;
    if (res && !res.correct && value) {
      cards.forEach(function (c, i) { if (at < 0 && c.lines.indexOf(res.step) >= 0 && c.fix.indexOf(res.mistake) >= 0) at = i; });
      cards.forEach(function (c, i) { if (at < 0 && c.lines.indexOf(res.step) >= 0) at = i; });
      if (at < 0) at = cards.length - 1;
    }
    return '<ol class="sp-steps">' + cards.map(function (c, i) {
      return '<li class="sp-step ' + c.cls + (i === at ? ' is-wrong' : '') + '">' +
        '<div class="sp-step-head"><span class="sp-no">' + c.no + '</span><span>' + c.title + '</span></div>' +
        (c.figs.length ? '<div class="sp-figs">' + c.figs.join('') + '</div>' : '') +
        c.says.map(function (x) { return '<p class="sp-say">' + x + '</p>'; }).join('') +
        (i === at ? '<p class="sp-tipin">' + tip(q, value, res) + '</p>' : '') + '</li>';
    }).join('') + '</ol><p class="sp-final">정답: <b>' + answerText(q) + '</b></p>';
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
