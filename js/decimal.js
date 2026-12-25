/*
 * 소수 알아보기 — 문제 만들기·채점·그림 풀이. DOM 없음, 브라우저·Node 양쪽에서 로드한다.
 *
 * 소수는 부동소수점 오차가 없게 0.001 을 1 로 센 정수(m)로만 다룬다: 3.75 → 3750.
 * 아이가 쓴 소수는 글자 그대로 다듬어(canon) 견준다.
 *
 * 문제 종류
 *   f2d     분수 → 소수            72/100 → 0.72
 *   d2f     소수 → 분수            7.71 → 771/100
 *   write   한글로 읽은 소수 쓰기   십삼 점 오삼육 → 13.536
 *   read    잘못 읽은 사람 찾기     2.207 「이 점 이백칠」 → 이 점 이영칠
 *   place   자리의 숫자·나타내는 수 3.538
 *   compose 설명하는 소수 쓰고 읽기 10이 3개, 1이 6개, 0.1이 4개, 0.001이 2개 → 36.402
 *   line    수직선에 나타내고 비교  1.87 < 1.92
 *   odd     나타내는 수가 다른 하나 37.5의 100배
 *   rope    m 와 cm 길이 비교       1.056 m 와 123 cm
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.Decimals = api;
  else root.Decimals = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var KINDS = ['f2d', 'd2f', 'write', 'read', 'place', 'compose', 'line', 'odd', 'rope'];
  var MARKS = ['㉠', '㉡', '㉢', '㉣', '㉤', '㉥'];
  var SIGNS = ['>', '=', '<'];

  // ------------------------------------------------------------------ 난수

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function randInt(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
  function shuffle(rng, arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = randInt(rng, 0, i), t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  // ------------------------------------------------------------------ 수와 글

  /** 3750 → '3.75', 70 → '0.07', 375000 → '375' */
  function fmt(m) {
    var f = ('00' + (m % 1000)).slice(-3).replace(/0+$/, '');
    return Math.floor(m / 1000) + (f ? '.' + f : '');
  }
  /** 소수점 아래 자리 수 */
  function places(m) { return (fmt(m).split('.')[1] || '').length; }

  /** 글자로 쓴 소수를 다듬는다: '03.750' → '3.75' */
  function canon(s) {
    var p = s.split('.');
    var f = (p[1] || '').replace(/0+$/, '');
    return (p[0].replace(/^0+(?=\d)/, '')) + (f ? '.' + f : '');
  }

  var KO = '영일이삼사오육칠팔구';

  /** 자연수를 읽는다 (0~999). 207 → 이백칠 */
  function koInt(n) {
    if (!n) return '영';
    var out = '';
    [[100, '백'], [10, '십'], [1, '']].forEach(function (u) {
      var d = Math.floor(n / u[0]) % 10;
      if (d) out += (d === 1 && u[1] ? '' : KO[d]) + u[1];
    });
    return out;
  }
  function koDigits(s) { return s.split('').map(function (d) { return KO[+d]; }).join(''); }

  /** 소수를 읽는다. 2207 → '이 점 이영칠' */
  function koRead(m) {
    var p = fmt(m).split('.');
    return koInt(+p[0]) + (p[1] ? ' 점 ' + koDigits(p[1]) : '');
  }
  function squash(s) { return String(s).replace(/\s+/g, ''); }

  /** 받침. 수는 끝 숫자를 읽은 소리로 (0 영·1 일·3 삼·6 육·7 칠·8 팔) */
  function jong(word) {
    var c = String(word).slice(-1);
    if (/\d/.test(c)) return '013678'.indexOf(c) >= 0;
    var k = c.charCodeAt(0) - 0xAC00;
    return k >= 0 && k < 11172 && k % 28 > 0;
  }
  function josa(word, withB, noB) { return word + (jong(word) ? withB : noB); }

  function frac(n, d) { return '<span class="dc-fr"><span>' + n + '</span><span>' + d + '</span></span>'; }

  // ------------------------------------------------------------------ 문제

  function digitsOf(m) { return ('00' + (m % 1000)).slice(-3); }

  function makeF2d(num, den) {
    var m = num * 1000 / den;
    return { kind: 'f2d', num: num, den: den, m: m, z: String(den).length - 1, answer: { v: fmt(m) }, grp: [['v']] };
  }
  function makeD2f(m) {
    var z = places(m), den = Math.pow(10, z);
    return { kind: 'd2f', m: m, z: z, num: m * den / 1000, den: den, answer: { num: m * den / 1000, den: den }, grp: [['num', 'den']] };
  }
  function makeWrite(m) { return { kind: 'write', m: m, answer: { v: fmt(m) }, grp: [['v']] }; }

  /** 잘못 읽는 법. how: number 소수 부분을 자연수처럼, skip 0 을 빠뜨림, split 자연수 부분을 한 자씩 */
  function misread(m, how) {
    var p = fmt(m).split('.');
    if (how === 'number') return koInt(+p[0]) + ' 점 ' + koInt(+p[1]);
    if (how === 'skip') return koInt(+p[0]) + ' 점 ' + koDigits(p[1].replace(/0/g, ''));
    return koDigits(p[0]) + ' 점 ' + koDigits(p[1]);
  }
  /** wrong: 잘못 읽은 사람 (0·1) */
  function makeRead(ms, wrong, how, names) {
    return {
      kind: 'read', ms: ms, wrong: wrong, how: how, names: names, m: ms[wrong],
      said: ms.map(function (m, i) { return i === wrong ? misread(m, how) : koRead(m); }),
      answer: { who: wrong, r: squash(koRead(ms[wrong])) }, grp: [['who'], ['r']]
    };
  }

  function makePlace(m) {
    var d = [Math.floor(m / 1000)].concat(digitsOf(m).split('').map(Number));
    var a = {};
    d.forEach(function (x, i) { a['d' + i] = String(x); });
    d.forEach(function (x, i) { a['v' + i] = fmt(x * Math.pow(10, 3 - i)); });
    return { kind: 'place', m: m, d: d, answer: a, grp: [['d0', 'd1', 'd2', 'd3'], ['v0', 'v1', 'v2', 'v3']] };
  }

  /** 자리마다 몇 개인지: [10, 1, 0.1, 0.01, 0.001] */
  function makeCompose(c) {
    var m = 0;
    c.forEach(function (x, i) { m += x * Math.pow(10, 4 - i); });
    return { kind: 'compose', c: c, m: m, answer: { v: fmt(m), r: squash(koRead(m)) }, grp: [['v'], ['r']] };
  }

  /** lo 에서 step 씩 20 칸짜리 수직선. i, j 는 두 수의 눈금 */
  function makeLine(lo, step, i, j) {
    return {
      kind: 'line', lo: lo, step: step, a: lo + i * step, b: lo + j * step,
      answer: { pa: i, pb: j, sign: i < j ? 2 : 0 }, grp: [['pa', 'pb'], ['sign']]
    };
  }

  /**
   * 같은 수를 여러 모양으로. form: {t:'plain', v} | {t:'frac', n, d} | {t:'mul', v, k} | {t:'div', v, k}
   */
  function formValue(f) {
    if (f.t === 'plain') return f.v;
    if (f.t === 'frac') return f.n * 1000 / f.d;
    return f.t === 'mul' ? f.v * f.k : f.v / f.k;
  }
  function formHtml(f) {
    if (f.t === 'plain') return fmt(f.v);
    if (f.t === 'frac') return frac(f.n, f.d);
    return fmt(f.v) + '의 ' + (f.t === 'mul' ? f.k + '배' : frac(1, f.k));
  }
  function formText(f) {
    if (f.t === 'plain') return fmt(f.v);
    if (f.t === 'frac') return f.n + '/' + f.d;
    return fmt(f.v) + '의 ' + (f.t === 'mul' ? f.k + '배' : '1/' + f.k);
  }
  function makeOdd(m, forms) {
    var at = -1;
    forms.forEach(function (f, i) { if (formValue(f) !== m) at = i; });
    return { kind: 'odd', m: m, forms: forms, answer: { pick: at }, grp: [['pick']] };
  }

  /** m: 첫째 길이(0.001 m = 1), cm: 둘째 길이 */
  function makeRope(m, cm, names, thing, longer) {
    var first = m > cm * 10;
    return {
      kind: 'rope', m: m, cm: cm, names: names, thing: thing, longer: longer,
      answer: { c: fmt(m * 100), who: first === longer ? 0 : 1 }, grp: [['c'], ['who']]
    };
  }

  var SHEETS = {
    f2d: [makeF2d(72, 100), makeF2d(1109, 1000)],
    d2f: [makeD2f(7710), makeD2f(9114)],
    write: [makeWrite(13536), makeWrite(11140)],
    read: [makeRead([2207, 1647], 0, 'number', ['형섭', '수지'])],
    place: [makePlace(3538)],
    compose: [makeCompose([9, 9, 5, 1, 0]), makeCompose([3, 6, 4, 0, 2])],
    line: [makeLine(1800, 10, 7, 12)],
    odd: [makeOdd(3750, [
      { t: 'plain', v: 3750 }, { t: 'mul', v: 375, k: 10 }, { t: 'mul', v: 37500, k: 100 },
      { t: 'frac', n: 375, d: 100 }, { t: 'div', v: 37500, k: 10 }, { t: 'div', v: 375000, k: 100 }])],
    rope: [makeRope(1056, 123, ['보라색', '주황색'], '끈', true)]
  };
  function worksheet(kind, i) { return (SHEETS[kind] || [])[i || 0] || null; }

  /** 소수점 아래 n 자리 소수. 가운데에 0 이 자주 들게 하고 끝자리는 0 이 아니다 */
  function genNum(rng, intLo, intHi, n) {
    var f = '';
    for (var i = 0; i < n - 1; i++) f += rng() < 0.3 ? 0 : randInt(rng, 1, 9);
    f += randInt(rng, 1, 9);
    return randInt(rng, intLo, intHi) * 1000 + Number((f + '00').slice(0, 3));
  }

  var NAMES = ['형섭', '수지', '민준', '서연', '지호', '하은', '도윤', '유나'];
  var COLORS = ['보라색', '주황색', '초록색', '파란색', '노란색', '분홍색'];

  function generate(kind, rng) {
    rng = rng || Math.random;
    var n = rng() < 0.5 ? 2 : 3, m;
    if (kind === 'f2d') {
      m = genNum(rng, 0, rng() < 0.5 ? 0 : 9, n);
      return makeF2d(m / Math.pow(10, 3 - n), Math.pow(10, n));
    }
    if (kind === 'd2f') return makeD2f(genNum(rng, 0, rng() < 0.4 ? 0 : 9, n));
    if (kind === 'write') return makeWrite(genNum(rng, rng() < 0.7 ? 10 : 0, rng() < 0.3 ? 20 : 99, n));
    if (kind === 'read') {
      var ms = [genNum(rng, 0, 29, 3), genNum(rng, 0, 29, 3)];
      while (ms[1] === ms[0]) ms[1] = genNum(rng, 0, 29, 3);
      var w = randInt(rng, 0, 1), hows = ['number', 'number'];
      if (/\..*0/.test(fmt(ms[w]))) hows.push('skip', 'skip');
      if (ms[w] >= 11000) hows.push('split');
      return makeRead(ms, w, pick(rng, hows), shuffle(rng, NAMES).slice(0, 2));
    }
    if (kind === 'place') {
      var d = [1, 2, 3, 4].map(function () { return randInt(rng, 1, 9); });
      // 같은 숫자라도 자리에 따라 나타내는 수가 다르다
      if (rng() < 0.5) { var t = shuffle(rng, [0, 1, 2, 3]); d[t[0]] = d[t[1]]; }
      return makePlace(d[0] * 1000 + d[1] * 100 + d[2] * 10 + d[3]);
    }
    if (kind === 'compose') {
      var c = [randInt(rng, 1, 9), randInt(rng, 1, 9), randInt(rng, 1, 9), randInt(rng, 1, 9), n === 3 ? randInt(rng, 1, 9) : 0];
      // 빠진 자리: 문제에 나오지 않는 자리에 0 을 써야 한다
      if (rng() < 0.65) c[randInt(rng, 1, n)] = 0;
      return makeCompose(c);
    }
    if (kind === 'line') {
      var step = rng() < 0.7 ? 10 : 1;
      var lo = randInt(rng, 1, step === 10 ? 60 : 500) * step * 10;
      var at = [1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13, 14, 16, 17, 18, 19];
      var i = pick(rng, at), j = pick(rng, at);
      while (Math.abs(i - j) < 2) j = pick(rng, at);
      return makeLine(lo, step, i, j);
    }
    if (kind === 'odd') {
      m = genNum(rng, 1, 9, 2);
      var h = m / 10;
      var same = shuffle(rng, [
        { t: 'plain', v: m }, { t: 'frac', n: h, d: 100 }, { t: 'mul', v: h, k: 10 },
        { t: 'div', v: m * 10, k: 10 }, { t: 'div', v: m * 100, k: 100 }, { t: 'div', v: m * 1000, k: 1000 }]).slice(0, 5);
      var other = pick(rng, [
        { t: 'mul', v: h, k: 100 }, { t: 'mul', v: m * 10, k: 10 }, { t: 'mul', v: m * 10, k: 100 },
        { t: 'div', v: m * 10, k: 100 }, { t: 'div', v: m * 100, k: 10 }, { t: 'div', v: m * 100, k: 1000 },
        { t: 'frac', n: h, d: 10 }, { t: 'frac', n: h, d: 1000 }]);
      return makeOdd(m, shuffle(rng, same.concat([other])));
    }
    // rope
    m = genNum(rng, rng() < 0.3 ? 0 : 1, 3, 3);
    if (m < 500) m += 1000;
    var cm = Math.floor(m / 10) + randInt(rng, 3, 30) * (rng() < 0.5 ? 1 : -1);
    return makeRope(m, cm, shuffle(rng, COLORS).slice(0, 2), pick(rng, ['끈', '리본', '색 테이프']), rng() < 0.7);
  }

  // ------------------------------------------------------------------ 문제 글

  function composeText(q) {
    return q.c.map(function (x, i) { return x ? ['10', '1', '0.1', '0.01', '0.001'][i] + '이 ' + x + '개' : ''; })
      .filter(Boolean).join(', ') + '인 수';
  }

  function prompt(q) {
    switch (q.kind) {
      case 'f2d': return '분수를 소수로 나타내세요.';
      case 'd2f': return '소수를 분수로 나타내세요.';
      case 'write': return '소수로 쓰세요.';
      case 'read': return '소수를 잘못 읽은 사람을 찾고, 바르게 읽으세요.';
      case 'place': return '빈 곳에 알맞은 수를 쓰세요.';
      case 'compose': return '설명하는 소수를 쓰고 읽어 보세요.';
      case 'line': return '수직선에 두 수를 각각 나타내고, 크기를 비교하세요.';
      case 'odd': return '나타내는 수가 다른 하나를 찾으세요.';
      default: return '두 길이를 비교하세요.';
    }
  }

  /** 문제를 한 줄 글로 (같은 문제인지 가릴 때와 테스트에) */
  function questionText(q) {
    switch (q.kind) {
      case 'f2d': return q.num + '/' + q.den;
      case 'd2f': case 'place': return fmt(q.m);
      case 'write': return koRead(q.m);
      case 'read': return q.names.map(function (n, i) { return n + ' ' + fmt(q.ms[i]) + ' ' + q.said[i]; }).join(' / ');
      case 'compose': return composeText(q);
      case 'line': return fmt(q.a) + ' ○ ' + fmt(q.b) + ' (' + fmt(q.lo) + '~' + fmt(q.lo + 20 * q.step) + ')';
      case 'odd': return q.forms.map(function (f, i) { return MARKS[i] + formText(f); }).join(' ');
      default: return q.names[0] + ' ' + q.thing + '의 길이는 ' + fmt(q.m) + ' m이고, ' + q.names[1] + ' ' + q.thing + '의 길이는 ' + q.cm +
        ' cm입니다. 어떤 색 ' + q.thing + '의 길이가 더 ' + (q.longer ? '길까요?' : '짧을까요?');
    }
  }

  function face(i) {
    var hair = i ? '<path d="M9 20a15 15 0 0 1 30 0q-15-9-30 0z" fill="#eab308"/><circle cx="41" cy="27" r="5" fill="#eab308"/>'
      : '<path d="M11 17a15 15 0 0 1 26 0q-13-5-26 0z" fill="#b91c1c"/>';
    return '<svg class="dc-face" viewBox="0 0 48 44" aria-hidden="true"><circle cx="24" cy="23" r="15" fill="#fbbf8f"/>' + hair +
      '<circle cx="19" cy="24" r="1.8" fill="#1f2937"/><circle cx="29" cy="24" r="1.8" fill="#1f2937"/>' +
      '<path d="M19 30q5 4 10 0" fill="none" stroke="#1f2937" stroke-width="1.6" stroke-linecap="round"/></svg>';
  }

  /** 문제 판 (HTML). 없으면 빈 글 */
  function board(q) {
    if (q.kind === 'write') return '<p class="dc-box">' + koRead(q.m) + '</p>';
    if (q.kind === 'compose') return '<p class="dc-box is-text">' + composeText(q) + '</p>';
    if (q.kind === 'rope') return '<p class="dc-box is-story">' + questionText(q) + '</p>';
    if (q.kind === 'place') return '<p class="dc-box is-num">' + fmt(q.m) + '</p>';
    if (q.kind === 'read') {
      return '<div class="dc-people">' + q.names.map(function (n, i) {
        return '<div class="dc-person"><p class="dc-bubble">' + q.said[i] + '</p><div class="dc-hold">' + face(i) +
          '<span class="dc-sign">' + fmt(q.ms[i]) + '</span></div><p class="dc-name">' + n + '</p></div>';
      }).join('') + '</div>';
    }
    return '';
  }

  /**
   * 답 칸. 토막: 글 | {html} | {input, label, type:'dec'|'int'|'ko', unit} | {frac, num, den}
   *   | {choices, input, label} | {cards, input} | {table} | {marks}
   */
  function lines(q) {
    switch (q.kind) {
      case 'f2d': return [[{ html: frac(q.num, q.den) }, '→', { input: 'v', type: 'dec', label: '소수' }]];
      case 'd2f': return [[fmt(q.m), '→', { frac: true, num: 'num', den: 'den' }]];
      case 'write': return [['→', { input: 'v', type: 'dec', label: '소수' }]];
      case 'read': return [
        ['잘못 읽은 사람', { choices: q.names, input: 'who', label: '잘못 읽은 사람' }],
        ['바르게 읽기', { input: 'r', type: 'ko', label: '바르게 읽기' }]];
      case 'place': return [[{
        table: true, head: ['일의 자리', '소수 첫째 자리', '소수 둘째 자리', '소수 셋째 자리'],
        rows: [{ name: '숫자', keys: q.grp[0], type: 'int' }, { name: '나타내는 수', keys: q.grp[1], type: 'dec' }]
      }]];
      case 'compose': return [
        ['쓰기', { input: 'v', type: 'dec', label: '쓰기' }],
        ['읽기', { input: 'r', type: 'ko', label: '읽기' }]];
      case 'line': return [
        [{ marks: true, keys: ['pa', 'pb'], names: [fmt(q.a), fmt(q.b)] }],
        [fmt(q.a), { choices: SIGNS, input: 'sign', label: '크기 비교' }, fmt(q.b)]];
      case 'odd': return [[{ cards: q.forms.map(function (f, i) { return { html: '<b>' + MARKS[i] + '</b> ' + formHtml(f), text: MARKS[i] + ' ' + formText(f) }; }), input: 'pick', label: '다른 하나' }]];
      default: return [
        [fmt(q.m) + ' m = ', { input: 'c', type: 'dec', unit: 'cm', label: 'cm로 바꾼 길이' }],
        ['더 ' + (q.longer ? '긴' : '짧은') + ' ' + q.thing, { choices: q.names, input: 'who', label: '색' }]];
    }
  }
  function inputKeys(q) { return [].concat.apply([], q.grp); }

  function answerText(q) {
    switch (q.kind) {
      case 'f2d': case 'write': return fmt(q.m);
      case 'd2f': return q.num + '/' + q.den;
      case 'read': return q.names[q.wrong] + ', ' + koRead(q.m);
      case 'place': return '숫자 ' + q.d.join(', ') + ' / 나타내는 수 ' + q.grp[1].map(function (k) { return q.answer[k]; }).join(', ');
      case 'compose': return fmt(q.m) + ', ' + koRead(q.m);
      case 'line': return fmt(q.a) + ' ' + SIGNS[q.answer.sign] + ' ' + fmt(q.b);
      case 'odd': return MARKS[q.answer.pick];
      default: return q.names[q.answer.who];
    }
  }

  function hint(q) {
    switch (q.kind) {
      case 'f2d': return '1/' + q.den + ' = ' + fmt(1000 / q.den) + '이에요. ' + fmt(1000 / q.den) + '이 ' + q.num + '개면 소수점 아래가 몇 자리일까요?';
      case 'd2f': return '소수점 아래가 ' + q.z + '자리예요. 한 자리면 분모가 10, 두 자리면 100, 세 자리면 1000이에요.';
      case 'write': return '「점」 앞은 자연수처럼, 「점」 뒤는 한 글자에 숫자 하나씩이에요. 「영」도 한 자리예요.';
      case 'read': return '소수점 아래는 「백·십」 없이 숫자를 하나씩 읽어요. 0도 「영」으로 꼭 읽어요.';
      case 'place': return '소수 첫째 자리는 0.1, 둘째 자리는 0.01, 셋째 자리는 0.001이 몇 개인지 나타내요.';
      case 'compose': return '십·일·0.1·0.01·0.001 자리를 차례로 떠올려요. 문제에 나오지 않은 자리에는 무엇을 쓸까요?';
      case 'line': return '작은 눈금 10칸이 ' + fmt(10 * q.step) + '이니 한 칸은 ' + fmt(q.step) + '이에요. 큰 눈금에서부터 세어 보세요.';
      case 'odd': return '10배면 소수점이 오른쪽으로 한 칸, 1/10이면 왼쪽으로 한 칸 옮겨져요. 하나씩 소수로 바꿔 보세요.';
      default: return '1 m = 100 cm예요. m를 cm로 바꾸면 소수점이 오른쪽으로 두 칸 옮겨져요.';
    }
  }

  // ------------------------------------------------------------------ 입력과 채점

  function half(text) {
    return String(text).replace(/[０-９．]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); });
  }

  /** 칸 하나를 읽는다. {value} 또는 {error, msg} */
  function parseField(type, text) {
    var t = squash(half(text));
    if (!t) return { error: 'empty', msg: '빈칸을 모두 채워 주세요.' };
    if (type === 'ko') {
      return /^[가-힣]+$/.test(t) ? { value: t } : { error: 'format', msg: '한글로 읽어 주세요. 예: 삼 점 일사' };
    }
    if (type === 'int') return /^\d+$/.test(t) ? { value: Number(t) } : { error: 'format', msg: '숫자로 써 주세요.' };
    if (t.indexOf(',') >= 0) return { error: 'format', msg: '소수점은 쉼표가 아니라 점(.)으로 찍어요.' };
    if (/^\.\d+$/.test(t)) return { error: 'format', msg: '소수점 앞에도 숫자를 써요. 자연수 부분이 없으면 0을 써요.' };
    if (!/^\d+(\.\d+)?$/.test(t)) return { error: 'format', msg: '0.25처럼 숫자와 점(.)으로 써 주세요.' };
    return { value: canon(t) };
  }

  function grade(q, value) {
    var ok = {};
    inputKeys(q).forEach(function (k) { ok[k] = String(value[k]) === String(q.answer[k]); });
    // 크기가 같은 분수(7710/1000)도 맞다
    if (q.kind === 'd2f' && value.den > 0 && value.num * q.den === q.num * value.den) ok.num = ok.den = true;
    var step = -1;
    q.grp.forEach(function (g, i) { if (step < 0 && g.some(function (k) { return !ok[k]; })) step = i; });
    return { correct: step < 0, ok: ok, step: step, mistake: step < 0 ? null : mistakeOf(q, value, step) };
  }

  /** 자리가 밀렸나: v 가 m 의 10·100·1000배나 그 1/10… 이면 true */
  function shifted(v, m) {
    var d = function (s) { return s.replace('.', '').replace(/^0+|0+$/g, ''); };
    return d(v) === d(fmt(m));
  }
  /** 0 을 빠뜨렸나 (자연수 부분이 0 뿐인 「0.」은 빼고 본다) */
  function lostZero(v, m) {
    var cut = function (s) { return s.replace(/^0\./, '.'); };
    var a = cut(fmt(m)), b = cut(v);
    return a.indexOf('0') >= 0 && a !== b && a.replace(/0/g, '') === b.replace(/0/g, '');
  }
  function readMistake(r, m) {
    if (r.indexOf('공') >= 0 && r.replace(/공/g, '영') === squash(koRead(m))) return 'gong';
    if (r.indexOf('점') < 0) return 'noPoint';
    if (r === squash(misread(m, 'number')) || /점.*[십백천]/.test(r)) return 'asNumber';
    if (r === squash(misread(m, 'skip'))) return 'skipZero';
    if (r === squash(misread(m, 'split'))) return 'intSplit';
    return 'other';
  }

  function mistakeOf(q, v, step) {
    switch (q.kind) {
      case 'f2d':
        if (v.v === fmt(q.m % 1000) && q.m >= 1000) return 'noInt';
        return shifted(v.v, q.m) ? 'shift' : 'other';
      case 'd2f':
        if (v.num === q.num) return 'den';
        if (q.m >= 1000 && v.num === q.num % q.den && v.den === q.den) return 'noInt';
        return v.den === q.den ? 'num' : 'other';
      case 'write':
        if (lostZero(v.v, q.m)) return 'skipZero';
        return shifted(v.v, q.m) ? 'shift' : 'other';
      case 'read': return step === 0 ? 'who' : readMistake(v.r, q.m);
      case 'place':
        if (step === 0) return 'digit';
        if (q.d.every(function (d, i) { return v['v' + i] === String(d); })) return 'asDigit';
        return q.d.some(function (d, i) { return v['v' + i] !== q.answer['v' + i] && shifted(v['v' + i], d * 1000); }) ? 'shift' : 'other';
      case 'compose':
        if (step === 1) return readMistake(v.r, q.m);
        if (lostZero(v.v, q.m)) return 'skipZero';
        return shifted(v.v, q.m) ? 'shift' : 'other';
      case 'line':
        if (step === 1) return v.sign === 1 ? 'equal' : 'sign';
        return v.pa === q.answer.pb && v.pb === q.answer.pa ? 'swap' : 'mark';
      case 'odd': return 'same';
      default:
        if (step === 1) return 'who';
        if (v.c === fmt(q.m * 1000)) return 'mm';
        return shifted(v.c, q.m) ? 'shift' : 'other';
    }
  }

  function readTip(q, mk) {
    switch (mk) {
      case 'gong': return '소수의 0은 「공」이 아니라 「영」으로 읽어요.';
      case 'noPoint': return '소수점도 「점」이라고 읽어요.';
      case 'asNumber': return '소수점 아래에는 「백·십」을 붙이지 않아요. 숫자를 하나씩 읽어요.';
      case 'skipZero': return '0도 한 자리예요. 「영」을 빠뜨리지 말고 읽어요.';
      case 'intSplit': return '소수점 앞은 자연수처럼 읽어요: ' + koInt(Math.floor(q.m / 1000)) + '.';
      default: return '「' + koRead(q.m) + '」이에요. 한 글자씩 맞춰 보세요.';
    }
  }

  function tip(q, v, res) {
    var mk = res.mistake;
    switch (q.kind) {
      case 'f2d':
        if (mk === 'noInt') return '분자가 분모보다 커요. 1보다 큰 수이니 자연수 부분 ' + Math.floor(q.m / 1000) + '도 써야 해요.';
        if (mk === 'shift') return '분모 ' + q.den + '에는 0이 ' + q.z + '개 → 소수점 아래도 ' + q.z + '자리여야 해요.';
        return '분자 ' + q.num + '의 숫자는 그대로 두고 소수점만 찍어요.';
      case 'd2f':
        if (mk === 'den') return '소수점 아래가 ' + q.z + '자리이니 분모는 0이 ' + q.z + '개인 ' + q.den + '이에요.';
        if (mk === 'noInt') return '자연수 부분 ' + josa(String(Math.floor(q.m / 1000)), '이', '가') + ' 빠졌어요. 소수점만 지운 ' + josa(String(q.num), '이', '가') + ' 분자예요.';
        return '분자는 ' + fmt(q.m) + '에서 소수점만 지운 수 ' + josa(String(q.num), '이에요.', '예요.');
      case 'write':
        if (mk === 'skipZero') return '「영」도 한 자리예요. 0을 써서 자리를 지켜야 해요.';
        if (mk === 'shift') return '「점」이 있는 곳에 소수점을 찍어요.';
        return '「점」 뒤는 한 글자가 숫자 하나예요.';
      case 'read':
        if (mk === 'who') return josa(q.names[1 - q.wrong], '은', '는') + ' 숫자를 하나씩 바르게 읽었어요.';
        return readTip(q, mk);
      case 'place':
        if (mk === 'digit') return '숫자 줄에는 ' + fmt(q.m) + '의 숫자를 왼쪽부터 하나씩 옮겨 써요.';
        if (mk === 'asDigit') return '숫자가 같아도 자리마다 나타내는 수가 달라요. 0.1·0.01·0.001이 몇 개인지 생각해요.';
        if (mk === 'shift') return '둘째 자리는 0.01, 셋째 자리는 0.001이에요. 소수점 뒤의 0 개수를 다시 보세요.';
        return '자리의 숫자에 1, 0.1, 0.01, 0.001을 맞춰 보세요.';
      case 'compose':
        if (res.step === 1) return readTip(q, mk);
        if (mk === 'skipZero') return '문제에 없는 자리가 있어요. 그 자리에 0을 써야 뒤의 숫자가 제자리를 지켜요.';
        if (mk === 'shift') return '1의 개수 바로 뒤에 소수점을 찍어요.';
        return '자리표에 개수를 하나씩 넣어 보세요.';
      case 'line':
        if (mk === 'swap') return '두 수의 자리가 서로 바뀌었어요.';
        if (mk === 'mark') return '작은 눈금 한 칸은 ' + fmt(q.step) + '이에요. 가까운 큰 눈금에서 몇 칸인지 세어요.';
        if (mk === 'equal') return '수직선에서 점의 자리가 다르니 같은 수가 아니에요.';
        return '수직선에서 오른쪽에 있는 수가 더 커요. 벌어진 쪽이 큰 수를 향해요.';
      case 'odd': return MARKS[v.pick] + '은 ' + fmt(formValue(q.forms[v.pick])) + ' — 다른 것들과 같은 수예요.';
      default:
        if (mk === 'mm') return '1000배를 하면 mm가 돼요. cm로 바꿀 때는 100배 — 소수점을 두 칸만 옮겨요.';
        if (mk === 'shift') return '1 m = 100 cm이니 소수점을 오른쪽으로 두 칸 옮겨요.';
        if (mk === 'who') return '같은 단위 cm로 비교해요: ' + fmt(q.m * 100) + ' cm와 ' + q.cm + ' cm. 물은 것은 더 ' + (q.longer ? '긴' : '짧은') + ' 쪽이에요.';
        return '숫자는 그대로, 소수점만 두 칸 옮겨요.';
    }
  }

  // ------------------------------------------------------------------ 그림

  /**
   * 소수점 옮기기. shift > 0 이면 오른쪽(10배씩), < 0 이면 왼쪽(1/10씩).
   * 새로 붙인 0 은 빨강, 지워지는 0 은 흐리게.
   */
  function hopFig(m, shift) {
    var p = fmt(m).split('.');
    var ds = (p[0] + (p[1] || '')).split('').map(function (c) { return { c: c }; });
    var a = p[0].length, b = a + shift;
    while (b < 1) { ds.unshift({ c: '0', add: true }); a++; b++; }
    while (b > ds.length) ds.push({ c: '0', add: true });
    var i;
    for (i = 0; i < b - 1 && ds[i].c === '0'; i++) ds[i].gone = true;
    for (i = ds.length - 1; i >= b && ds[i].c === '0'; i--) ds[i].gone = true;
    var CW = 30, X = 20, W = X * 2 + CW * ds.length, Y = 34;
    var to = shift > 0 ? m * Math.pow(10, shift) : m / Math.pow(10, -shift);
    var s = ds.map(function (d, k) {
      return '<text class="dc-dg' + (d.add ? ' is-add' : '') + (d.gone ? ' is-gone' : '') + '" x="' + (X + CW * k + CW / 2) + '" y="' + Y + '" text-anchor="middle">' + d.c + '</text>';
    }).join('');
    s += '<circle class="dc-dot is-from" cx="' + (X + CW * a) + '" cy="' + (Y - 2) + '" r="3.2"/>';
    var dir = shift > 0 ? 1 : -1;
    for (i = 0; i < Math.abs(shift); i++) {
      var x1 = X + CW * (a + dir * i), x2 = x1 + dir * CW;
      s += '<path class="dc-hop" d="M' + x1 + ' ' + (Y + 7) + ' Q' + (x1 + x2) / 2 + ' ' + (Y + 27) + ' ' + x2 + ' ' + (Y + 9) + '"/>' +
        '<text class="dc-hn" x="' + (x1 + x2) / 2 + '" y="' + (Y + 32) + '" text-anchor="middle">' + (i + 1) + '</text>';
    }
    var xe = X + CW * b;
    s += '<path class="dc-tip" d="M' + xe + ' ' + (Y + 5) + ' l-4.5 7 h9 z"/>' +
      (b < ds.length ? '<circle class="dc-dot" cx="' + xe + '" cy="' + (Y - 2) + '" r="4"/>' : '');
    return '<svg class="dc-hopfig" viewBox="0 0 ' + W + ' 72" style="width:' + Math.round(W * 1.15) + 'px" role="img" aria-label="소수점 옮기기: ' + fmt(m) + ' → ' + fmt(to) + ', ' +
      (shift > 0 ? '오른쪽' : '왼쪽') + ' ' + Math.abs(shift) + '칸">' + s + '</svg>';
  }

  /** 100 칸 모눈에 n 칸 색칠 */
  function gridFig(n) {
    var s = '';
    for (var i = 0; i < 100; i++) {
      s += '<rect class="dc-cell' + (i < n ? ' is-on' : '') + '" x="' + (Math.floor(i / 10) * 12 + 1) + '" y="' + (i % 10 * 12 + 1) + '" width="12" height="12"/>';
    }
    return '<svg class="dc-grid" viewBox="0 0 122 122" role="img" aria-label="100칸 중 ' + n + '칸">' + s + '</svg>';
  }

  var HEAD = { 3: '1000', 2: '100', 1: '10', 0: '1', '-1': '0.1', '-2': '0.01', '-3': '0.001' };

  /**
   * 자리표. rows [{name, m, cls, pad}] — pad 는 이 자리까지 0 을 채운다. o.hi 강조할 자리, o.zero 빨갛게 볼 0 의 자리
   */
  function pvTable(rows, o) {
    o = o || {};
    var top = 0, low = 0;
    rows.forEach(function (r) {
      top = Math.max(top, String(Math.floor(r.m / 1000)).length - 1);
      low = Math.min(low, -places(r.m));
    });
    var es = [];
    for (var e = top; e >= low; e--) es.push(e);
    var cells = function (fn, tag) {
      return es.map(function (e) { return fn(e) + (e === 0 && low < 0 ? '<' + tag + ' class="pt">' + (tag === 'td' ? '.' : '') + '</' + tag + '>' : ''); }).join('');
    };
    return '<table class="dc-pv">' + '<tr><th></th>' + cells(function (e) { return '<th class="p' + e + (o.hi === e ? ' is-hi' : '') + '">' + HEAD[e] + '</th>'; }, 'th') + '</tr>' +
      rows.map(function (r) {
        var t = String(Math.floor(r.m / 1000)).length - 1, l = -places(r.m);
        return '<tr class="' + (r.cls || '') + '"' + (r.cls === 'is-sum' ? ' data-sum="' + r.m + '"' : ' data-m="' + r.m + '"') + '><th>' + (r.name || '') + '</th>' + cells(function (e) {
          var show = e <= t && e >= l;
          var d = Math.floor(r.m / Math.pow(10, e + 3)) % 10;
          return '<td class="p' + e + (o.hi === e ? ' is-hi' : '') + (show && !d && o.zero && o.zero.indexOf(e) >= 0 ? ' is-zero' : '') + '">' + (show ? d : '') + '</td>';
        }, 'td').replace('<td class="pt">.</td>', l < 0 ? '<td class="pt">.</td>' : '<td class="pt"></td>') + '</tr>';
      }).join('') + '</table>';
  }

  /** 숫자와 읽는 소리를 위아래로 짝짓는다 */
  function readTab(m) {
    var p = fmt(m).split('.');
    var top = [p[0], '.'].concat(p[1].split('')), bot = [koInt(+p[0]), '점'].concat(koDigits(p[1]).split(''));
    var row = function (arr) {
      return '<tr>' + arr.map(function (x, i) { return '<td class="' + (i === 0 ? 'is-int' : i === 1 ? 'is-pt' : top[i] === '0' ? 'is-zero' : 'is-dec') + '">' + x + '</td>'; }).join('') + '</tr>';
    };
    return '<table class="dc-read" data-m="' + m + '">' + row(top) + row(bot) + '</table>';
  }

  /** 수직선. marks [{i, cls, label}] — 첫째는 높은 막대, 둘째는 낮은 막대 */
  function lineFig(q, marks) {
    var X = 20, GAP = 15, Y = 62, s = '<line class="dc-ax" x1="6" y1="' + Y + '" x2="334" y2="' + Y + '"/>';
    for (var i = 0; i <= 20; i++) {
      var big = i % 10 === 0, mid = i % 5 === 0, x = X + GAP * i, h = big ? 11 : mid ? 8 : 5;
      s += '<line class="dc-tk' + (big ? ' is-big' : '') + '" x1="' + x + '" y1="' + (Y - h) + '" x2="' + x + '" y2="' + (Y + h) + '"/>';
      if (mid) s += '<text class="dc-tl" x="' + x + '" y="' + (Y + 27) + '" text-anchor="middle">' + fmt(q.lo + i * q.step) + '</text>';
    }
    marks.forEach(function (k, n) {
      if (k.i === null || k.i === undefined) return;
      var mx = X + GAP * k.i, top = n ? 38 : 20;
      s += '<g class="dc-mk ' + k.cls + '"><line x1="' + mx + '" y1="' + Y + '" x2="' + mx + '" y2="' + top + '"/><circle cx="' + mx + '" cy="' + Y + '" r="5.5"/>' +
        '<text x="' + Math.max(18, Math.min(322, mx)) + '" y="' + (top - 5) + '" text-anchor="middle">' + k.label + '</text></g>';
    });
    return '<svg class="dc-line" viewBox="0 0 340 94" role="img" aria-label="' + fmt(q.lo) + '부터 ' + fmt(q.lo + 20 * q.step) + '까지의 수직선">' + s + '</svg>';
  }
  /** 수직선 그림 안의 x(0~340) → 가장 가까운 눈금 */
  function tickAt(x) { return Math.max(0, Math.min(20, Math.round((x - 20) / 15))); }

  function ropeFig(q) {
    var a = q.m / 10, b = q.cm, k = 300 / Math.max(a, b), small = Math.min(a, b) * k + 10;
    var one = function (y, len, cls, text) {
      return '<text class="dc-rl" x="10" y="' + (y - 6) + '">' + text + '</text><rect class="dc-rope ' + cls + '" x="10" y="' + y + '" width="' + (len * k).toFixed(1) + '" height="14" rx="5"/>';
    };
    return '<svg class="dc-line" viewBox="0 0 324 104" role="img" aria-label="두 길이의 그림">' +
      one(22, a, 'is-a', q.names[0] + ' ' + fmt(q.m * 100) + ' cm') + one(68, b, 'is-b', q.names[1] + ' ' + b + ' cm') +
      '<line class="dc-cut" x1="' + small.toFixed(1) + '" y1="14" x2="' + small.toFixed(1) + '" y2="94"/></svg>';
  }

  // ------------------------------------------------------------------ 그림 풀이

  function wide(html) { return '<div class="dc-wide">' + html + '</div>'; }

  function digitPlace(e) { return { 1: '십의 자리', 0: '일의 자리', '-1': '소수 첫째 자리', '-2': '소수 둘째 자리', '-3': '소수 셋째 자리' }[e]; }

  function hopSay(f) {
    var z = String(f.k || f.d).length - 1, right = f.t === 'mul';
    return (right ? f.k + '배는 0이 ' : '1/' + (f.k || f.d) + '은 0이 ') + z + '개 → 소수점을 <b>' + (right ? '오른쪽' : '왼쪽') + '으로 ' + z + '칸</b>';
  }

  /** 풀이 장 [{title, cls, figs, says, lines, fix}] — lines 는 이 장이 풀어 주는 답 줄, fix 는 여기서 짚을 실수 */
  function steps(q) {
    var card = function (title, cls, figs, says, ls, fix) { return { title: title, cls: cls, figs: figs, says: says, lines: ls, fix: fix || [] }; };
    var u;
    switch (q.kind) {
      case 'f2d':
        u = fmt(1000 / q.den);
        return [
          card('분모 ' + q.den + ' → ' + u, 'is-a', q.den === 100 && q.num < 100 ? [gridFig(q.num)] : [],
            [frac(1, q.den) + ' = ' + u + '이니 ' + frac(q.num, q.den) + '에는 ' + u + '이 <b>' + q.num + '개</b> 있어요.',
              '분모에 0이 ' + q.z + '개 → 소수점 아래도 <b>' + q.z + '자리</b>'], [], []),
          card('소수점을 왼쪽으로 ' + q.z + '칸', 'is-d', [hopFig(q.num * 1000, -q.z)],
            [q.num + '의 맨 끝에서 왼쪽으로 ' + q.z + '칸 가서 소수점을 찍어요.' + (q.num < q.den / 10 || String(q.num).length <= q.z ? ' 숫자가 모자라면 앞에 <b class="is-r">0</b>을 써요.' : ''),
              '→ <b>' + fmt(q.m) + '</b>'], [0])];
      case 'd2f':
        return [
          card('소수점 아래 자리 수 → 분모', 'is-a', [pvTable([{ m: q.m }], { hi: -q.z })],
            ['소수점 아래가 ' + q.z + '자리, 끝자리는 ' + fmt(1000 / q.den) + ' = ' + frac(1, q.den) + '의 자리예요.', '→ 분모는 <b>' + q.den + '</b>'], [0], ['den']),
          card('소수점을 지운 수 → 분자', 'is-d', [hopFig(q.m, q.z)],
            [fmt(q.m) + '에는 ' + josa(fmt(1000 / q.den), '이', '가') + ' <b>' + q.num + '개</b> 있어요.', '→ ' + frac(q.num, q.den)], [0], ['num', 'noInt', 'other'])];
      case 'write':
        return [card('소리와 숫자를 짝지어요', 'is-d', [readTab(q.m)],
          ['「점」 앞 「' + koInt(Math.floor(q.m / 1000)) + '」 → ' + Math.floor(q.m / 1000) + ', 「점」 뒤는 한 글자에 숫자 하나씩.', '→ <b>' + fmt(q.m) + '</b>'], [0])];
      case 'read':
        return [
          card('누가 잘못 읽었을까요?', 'is-a', [wide(q.names.map(function (n, i) {
            var bad = i === q.wrong;
            return '<p class="dc-check ' + (bad ? 'is-bad' : 'is-good') + '"><span>' + (bad ? '✗' : '✓') + '</span> ' + n + ' <b>' + fmt(q.ms[i]) + '</b> 「' + q.said[i] + '」</p>';
          }).join(''))],
          [q.how === 'number' ? '소수점 아래 ' + josa(fmt(q.m).split('.')[1], '을', '를') + ' 자연수처럼 읽었어요.'
            : q.how === 'skip' ? '0을 읽지 않고 건너뛰었어요.'
              : '소수점 앞 ' + josa(String(Math.floor(q.m / 1000)), '을', '를') + ' 한 자씩 읽었어요. 소수점 앞은 자연수처럼 읽어요.',
            '→ <b>' + q.names[q.wrong] + '</b>'], [0]),
          card('바르게 읽기', 'is-d', [readTab(q.m)], ['소수점 앞은 자연수처럼, 소수점 아래는 숫자를 하나씩 읽어요.', '→ <b>' + koRead(q.m) + '</b>'], [1])];
      case 'place':
        return [
          card('숫자는 그대로 옮겨요', 'is-a', [pvTable([{ m: q.m }])], [fmt(q.m) + ' → <b>' + q.d.join(', ') + '</b>'], [0]),
          card('자리마다 나타내는 수', 'is-d',
            [pvTable(q.d.map(function (d, i) { return { name: ['1이 ', '0.1이 ', '0.01이 ', '0.001이 '][i] + d + '개', m: d * Math.pow(10, 3 - i) }; }).concat([{ name: '합', m: q.m, cls: 'is-sum' }]))],
            ['→ <b>' + q.grp[1].map(function (k) { return q.answer[k]; }).join(', ') + '</b>. 모두 더하면 다시 ' + josa(fmt(q.m), '이', '가') + ' 돼요.'], [1])];
      case 'compose':
        var rows = [], zero = [], low = -places(q.m);
        q.c.forEach(function (x, i) {
          if (x) rows.push({ name: ['10', '1', '0.1', '0.01', '0.001'][i] + '이 ' + x + '개', m: x * Math.pow(10, 4 - i) });
          else if (1 - i >= low) zero.push(1 - i);
        });
        return [
          card('자리표에 넣어요', 'is-a', [pvTable(rows.concat([{ name: '합', m: q.m, cls: 'is-sum' }]), { zero: zero })],
            [zero.length ? zero.map(digitPlace).join(', ') + '는 문제에 없어요 → <b class="is-r">0</b>을 써요.' : '개수를 자리마다 하나씩 써요.', '→ <b>' + fmt(q.m) + '</b>'], [0]),
          card('읽어요', 'is-d', [readTab(q.m)], ['→ <b>' + koRead(q.m) + '</b>'], [1])];
      case 'line':
        var near = function (v) {
          var i = (v - q.lo) / q.step, b = Math.round(i / 5) * 5;
          return '<b>' + fmt(v) + '</b>: ' + fmt(q.lo + b * q.step) + '에서 ' + (i > b ? '오른쪽' : '왼쪽') + '으로 ' + Math.abs(i - b) + '칸';
        };
        var hi = 1;
        while (Math.floor(q.a / Math.pow(10, hi + 3)) === Math.floor(q.b / Math.pow(10, hi + 3))) hi--;
        var A = Math.floor(q.a / Math.pow(10, hi + 3)) % 10, B = Math.floor(q.b / Math.pow(10, hi + 3)) % 10;
        return [
          card('눈금 한 칸은 ' + fmt(q.step), 'is-a',
            [wide(lineFig(q, [{ i: q.answer.pa, cls: 'is-a', label: fmt(q.a) }, { i: q.answer.pb, cls: 'is-b', label: fmt(q.b) }]))],
            [fmt(q.lo) + '부터 ' + fmt(q.lo + 10 * q.step) + '까지 10칸 → 한 칸은 ' + fmt(q.step), near(q.a), near(q.b)], [0]),
          card('크기 비교', 'is-d', [pvTable([{ m: q.a }, { m: q.b }], { hi: hi })],
            ['오른쪽에 있을수록 커요. 자리로 봐도 높은 자리부터 같다가 ' + digitPlace(hi) + '에서 ' + A + ' ' + (A < B ? '&lt;' : '&gt;') + ' ' + josa(String(B), '이에요.', '예요.'),
              '→ <b>' + fmt(q.a) + ' ' + (q.a < q.b ? '&lt;' : '&gt;') + ' ' + fmt(q.b) + '</b>'], [1])];
      case 'odd':
        var o = q.forms[q.answer.pick];
        var ov = formValue(o);
        return [
          card('모두 소수로 바꿔요', 'is-a', [pvTable(q.forms.map(function (f, i) { return { name: MARKS[i], m: formValue(f), cls: i === q.answer.pick ? 'is-odd' : '' }; }))],
            ['10배 → 오른쪽으로 1칸, 100배 → 2칸. ' + frac(1, 10) + ' → 왼쪽으로 1칸, ' + frac(1, 100) + ' → 2칸', '다섯 개는 모두 <b>' + fmt(q.m) + '</b>'], [0]),
          card(MARKS[q.answer.pick] + ' ' + formHtml(o), 'is-d',
            [hopFig(o.t === 'frac' ? o.n * 1000 : o.v, (o.t === 'mul' ? 1 : -1) * (String(o.k || o.d).length - 1))],
            [hopSay(o), '→ ' + fmt(ov) + '. 혼자 달라요!'], [])];
      default:
        var aL = q.m > q.cm * 10;
        return [
          card('m를 cm로', 'is-a', [hopFig(q.m, 2)], ['1 m = 100 cm → 100배 하면 소수점이 <b>오른쪽으로 2칸</b>', fmt(q.m) + ' m = <b>' + fmt(q.m * 100) + ' cm</b>'], [0]),
          card('같은 단위로 비교', 'is-d', [wide(ropeFig(q))],
            [fmt(q.m * 100) + ' cm ' + (aL ? '&gt;' : '&lt;') + ' ' + q.cm + ' cm', '더 ' + (q.longer ? '긴' : '짧은') + ' ' + q.thing + ' → <b>' + q.names[q.answer.who] + '</b>'], [1])];
    }
  }

  /** 풀고 난 뒤의 그림 풀이 (HTML). 틀렸으면 처음 틀린 줄을 푸는 장에 도움말을 붙인다 */
  function explain(q, res, value) {
    var cards = steps(q), at = -1;
    if (res && !res.correct && value) {
      cards.forEach(function (c, i) { if (at < 0 && c.lines.indexOf(res.step) >= 0 && c.fix.indexOf(res.mistake) >= 0) at = i; });
      cards.forEach(function (c, i) { if (at < 0 && c.lines.indexOf(res.step) >= 0) at = i; });
    }
    var ans = q.kind === 'd2f' ? frac(q.num, q.den) : answerText(q).replace(/</g, '&lt;');
    return '<ol class="dc-steps">' + cards.map(function (c, i) {
      return '<li class="dc-step ' + c.cls + (i === at ? ' is-wrong' : '') + '">' +
        '<div class="dc-step-head"><span class="dc-no">' + (i + 1) + '</span><span>' + c.title + '</span></div>' +
        (c.figs.length ? '<div class="dc-figs">' + c.figs.join('') + '</div>' : '') +
        c.says.map(function (x) { return '<p class="dc-say">' + x + '</p>'; }).join('') +
        (i === at ? '<p class="dc-tipin">' + tip(q, value, res) + '</p>' : '') + '</li>';
    }).join('') + '</ol><p class="dc-final">정답: <b>' + ans + '</b></p>';
  }

  return {
    KINDS: KINDS, mulberry32: mulberry32, generate: generate, worksheet: worksheet,
    fmt: fmt, canon: canon, koRead: koRead, formValue: formValue,
    prompt: prompt, questionText: questionText, board: board, lines: lines, inputKeys: inputKeys, answerText: answerText,
    hint: hint, parseField: parseField, grade: grade, tip: tip,
    lineFig: lineFig, tickAt: tickAt, steps: steps, explain: explain
  };
});
