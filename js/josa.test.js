/* 숫자 뒤 조사 검증. 홈의 모든 게임을 단계마다 풀어 보며 화면에 나온 글을 읽고, 숫자에 붙은 조사를 본다.
   게임 파일을 읽어 돌리므로 Node 로만 돈다: node js/josa.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var root = path.join(__dirname, '..');
var QUESTIONS = 60;   // 단계마다 풀어 보는 문제 수

function file(name) { return fs.readFileSync(path.join(root, name), 'utf8'); }

// ---- 규칙 ---------------------------------------------------------------
// 숫자나 그 단위를 읽은 끝소리에 받침이 있는지로 갈린다. 「으로」는 ㄹ 받침(일 칠 팔) 뒤에서도 「로」다.
var PAIRS = [['이에요', '예요'], ['이었', '였'], ['을', '를'], ['은', '는'], ['이', '가'], ['과', '와'], ['으로', '로']];
var UNIT = '시간|[분시초일월년개명원점권칸장번배줄쌍층박만억조]|묶음|그루|자루|송이|상자|봉지|접시|조각|도막|군데|가지|문제|자리|[cmk]?m²?|k?g|m?L|%|°';
var TAIL = '(?=[의는도만]?(?![가-힣]))';
// 띄어 쓴 이·가·과·와 는 다른 말일 수 있다: 2.4 이 점 사
var JOSA = new RegExp('(\\d+(?:\\/\\d+)?(?: ?(?:' + UNIT + '))?)' +
  '( ?(?:이에요|이?예요|이었|이?였)| ?(?:으로|[을를은는로])' + TAIL + '|[이가과와]' + TAIL + ')', 'g');

/** 읽은 끝소리의 받침: '' 없음, 'ㄹ', 'ㅇ' 그 밖의 받침 */
function batchim(word) {
  var c = word.replace(/\/\d+$/, '').slice(-1);   // 분수는 분자를 마지막에 읽는다
  if (/\d/.test(c)) return { 0: 'ㅇ', 1: 'ㄹ', 3: 'ㅇ', 6: 'ㅇ', 7: 'ㄹ', 8: 'ㄹ' }[c] || '';
  if (!/[가-힣]/.test(c)) return c === 'g' ? 'ㅇ' : '';   // 그램, 나머지는 미터 리터 퍼센트 도
  var jong = (c.charCodeAt(0) - 0xAC00) % 28;
  return jong === 8 ? 'ㄹ' : jong ? 'ㅇ' : '';
}

/** 조사가 틀린 곳을 앞말과 함께: ['… 가장 큰 수는 10예요 → 10이에요'] */
function wrongJosa(text) {
  return Array.from(text.matchAll(JOSA)).map(function (m) {
    var josa = m[2].trim().replace('이예요', '예요').replace('이였', '였');
    var pair = PAIRS.filter(function (p) { return p.indexOf(josa) >= 0; })[0];
    var end = batchim(m[1]);
    var right = pair[end && !(josa.slice(-1) === '로' && end === 'ㄹ') ? 0 : 1];
    return right === m[2].trim() ? '' : text.slice(0, m.index).split('\n').pop().slice(-24) + m[0] + ' → ' + m[1] + right;
  }).filter(Boolean);
}

// ---- 흉내 화면: 게임이 쓰는 만큼만 --------------------------------------
var VOID = /^(?:br|hr|img|input|link|meta)$/i;
var INLINE = /^(?:b|code|em|i|input|kbd|label|small|span|strong|sub|sup|tspan)$/i;   // 앞뒤 글과 이어 보이는 것

function Text(s) { this.data = String(s); }

function El(tag) {
  this.tagName = tag.toUpperCase();
  this.attrs = {};
  this.dataset = {};
  this.style = { setProperty: function () {} };
  this.childNodes = [];
  this.on = {};
  this.className = this.value = this.title = '';
  this.hidden = this.disabled = false;
  var el = this;
  function names() { return el.className.split(/\s+/).filter(Boolean); }
  this.classList = {
    contains: function (c) { return names().indexOf(c) >= 0; },
    toggle: function (c, on) {
      var rest = names().filter(function (x) { return x !== c; });
      if (on === undefined) on = !this.contains(c);
      el.className = (on ? rest.concat(c) : rest).join(' ');
    },
    add: function () { Array.from(arguments).forEach(function (c) { this.toggle(c, true); }, this); },
    remove: function () { Array.from(arguments).forEach(function (c) { this.toggle(c, false); }, this); }
  };
}

El.prototype = {
  get children() { return this.childNodes.filter(function (n) { return n instanceof El; }); },
  get firstChild() { return this.childNodes[0] || null; },
  get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; },
  get textContent() { return this.childNodes.map(function (n) { return n.data || n.textContent || ''; }).join(''); },
  set textContent(s) { this.childNodes = [new Text(s)]; },
  set innerHTML(s) { this.childNodes = []; parse(s, this); },
  insertAdjacentHTML: function (where, s) { parse(s, this); },
  insertRow: function () { return this.appendChild(new El('tr')); },
  insertCell: function () { return this.appendChild(new El('td')); },
  appendChild: function (n) {
    if (n.parentNode) n.remove();
    n.parentNode = this;
    this.childNodes.push(n);
    return n;
  },
  remove: function () {
    var self = this;
    this.parentNode.childNodes = this.parentNode.childNodes.filter(function (n) { return n !== self; });
    this.parentNode = null;
  },
  setAttribute: function (k, v) {
    this.attrs[k] = String(v);
    if (k === 'class') this.className = String(v);
    else if (/^data-/.test(k)) this.dataset[k.slice(5)] = String(v);
    else if (k === 'id' || k === 'title' || k === 'placeholder') this[k] = String(v);
    else if (k === 'hidden' || k === 'disabled') this[k] = true;
  },
  getAttribute: function (k) { return k in this.attrs ? this.attrs[k] : null; },
  removeAttribute: function (k) { delete this.attrs[k]; },
  addEventListener: function (type, f) { (this.on[type] = this.on[type] || []).push(f); },
  /** 태그, .이름, [data-이름] 을 이어 쓴 것까지 */
  matches: function (sel) {
    var el = this;
    return sel.match(/^[\w-]+|\.[\w-]+|\[[\w-]+\]/g).every(function (s) {
      return s[0] === '.' ? el.classList.contains(s.slice(1))
        : s[0] === '[' ? s.slice(6, -1) in el.dataset : el.tagName === s.toUpperCase();
    });
  },
  closest: function (sel) {
    for (var n = this; n; n = n.parentNode) if (n.matches(sel)) return n;
    return null;
  },
  querySelectorAll: function (sel) { return all(this).filter(function (n) { return n.matches(sel); }); },
  querySelector: function (sel) { return this.querySelectorAll(sel)[0] || null; },
  getBoundingClientRect: function () { return { left: 0, top: 0, width: 100, height: 100 }; },
  focus: function () {}, blur: function () {}, select: function () {}, scrollIntoView: function () {}
};

/** 안에 든 모든 요소 */
function all(el, list) {
  list = list || [];
  el.childNodes.forEach(function (n) { if (n instanceof El) { list.push(n); all(n, list); } });
  return list;
}

function parse(html, into) {
  var at = into;
  var re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|[^<]+/g;
  Array.from(html.matchAll(re)).forEach(function (m) {
    if (m[1]) { at = at.parentNode || at; return; }
    if (!m[2]) { if (m[0].slice(0, 2) !== '<!') at.appendChild(new Text(m[0])); return; }
    var el = at.appendChild(new El(m[2]));
    Array.from(m[3].matchAll(/([\w-]+)(?:="([^"]*)"|='([^']*)')?/g)).forEach(function (a) {
      el.setAttribute(a[1], a[2] || a[3] || '');
    });
    if (!VOID.test(m[2]) && m[3].slice(-1) !== '/') at = el;
  });
  return into;
}
Text.prototype.remove = El.prototype.remove;

/** 화면의 글. 이어 보이는 것은 붙이고 나머지는 줄을 바꾼다. 위아래로 쓴 분수(t-frac, fr, dc-fr)는 3/4 으로. */
function read(n) {
  if (n instanceof Text) return n.data;
  var s = n.childNodes.map(read).filter(Boolean).join(/(?:^|-)fr(?:ac)?$/.test(n.className) ? '/' : '');
  return INLINE.test(n.tagName) ? s : '\n' + [s, n.title, n.placeholder, n.attrs['aria-label']].filter(Boolean).join('\n') + '\n';
}

function fire(el, type) {
  var e = { type: type, target: el, preventDefault: function () {}, stopPropagation: function () {} };
  for (var n = el; n; n = n.parentNode) (n.on[type] || []).forEach(function (f) { f.call(n, e); });
}

function usable(b) {
  for (var n = b; n; n = n.parentNode) if (n.hidden || n.disabled) return false;
  return true;
}
function click(b) { if (usable(b)) fire(b, 'click'); }

/** 늘 같은 문제가 나오게 하는 난수 */
function dice(seed) {
  return function () {
    seed = (seed + 0x6D2B79F5) | 0;
    var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 게임 쪽을 흉내 화면에서 연다 */
function open(page) {
  var g = { doc: parse(file(page), new El('document')), random: dice(7), question: null };
  var doc = g.doc;
  var now = 0;
  var timers = [];
  var win = {
    document: doc,
    localStorage: { getItem: function () { return null; }, setItem: function () {} },
    matchMedia: function () { return { matches: false }; },
    addEventListener: function () {},
    setInterval: function (f) { return timers.push(f); },
    setTimeout: function (f) { return timers.push(f); },
    clearInterval: function (i) { delete timers[i - 1]; },
    clearTimeout: function (i) { delete timers[i - 1]; }
  };
  win.window = win.self = win;
  doc.body = doc;
  doc.createElement = function (tag) { return new El(tag); };
  doc.createElementNS = function (ns, tag) { return new El(tag); };
  doc.createTextNode = function (s) { return new Text(s); };
  doc.getElementById = function (id) { return all(doc).filter(function (n) { return n.id === id; })[0] || null; };
  g.wait = function (ms) { now += ms; timers.slice().forEach(function (f) { if (f) f(); }); };

  /** 문제에서 고를 수 있는 단추 */
  g.choices = function () {
    return doc.getElementById('card').querySelectorAll('button').filter(function (b) { return !/^btn-/.test(b.id || '') && usable(b); });
  };

  /** 문제에 있는 수나, 두 수를 더하고 빼고 곱하고 나눈 수 — 흔히 하는 실수가 여기서 나온다 */
  g.guesser = function () {
    var numbers = (JSON.stringify(g.question) + read(doc.getElementById('card'))).match(/\d+(?:\.\d+)?/g).map(Number);
    function pick(list) { return list[Math.floor(g.random() * list.length)]; }
    return function () {
      var a = pick(numbers), b = pick(numbers);
      return Math.round(Math.abs(pick([a, a, a, a + b, a - b, a * b, a / (b || 1), a + 1, a - 1, a * 2, a / 2])));
    };
  };

  /** 낸 문제를 적어 두고, 채점할 때는 가장 덜 나온 채점 결과가 되는 답으로 바꾼다 — 실수마다 다른 도움말을 고루 보려고.
   *  단추로 고르는 문제는 그대로 둔다. 고를 수 없는 답이 될 수 있다. */
  function watch(module) {
    var seen = {};
    Object.keys(module).forEach(function (name) {
      var real = module[name];
      if (/^(?:generate|worksheet)/.test(name)) {
        module[name] = function () { return (g.question = real.apply(this, arguments)); };
      } else if (name === 'grade') {
        module.grade = function (q, value, more) {
          var typed = value && typeof value === 'object' && !g.choices().length;
          var guess = g.guesser(), least = Infinity, best, key;
          for (var i = 0; typed && i < 60 && least; i++) {
            var v = JSON.parse(JSON.stringify(value));
            if (i) Object.keys(v).forEach(function (k) { if (typeof v[k] === 'number') v[k] = guess(); });
            var result = q.kind + JSON.stringify(real(q, v, more));
            if ((seen[result] || 0) < least) { least = seen[result] || 0; best = v; key = result; }
          }
          if (best) { seen[key] = least + 1; Object.assign(value, best); }
          return real(q, value, more);
        };
      }
    });
  }

  vm.createContext(win);
  vm.runInContext('Math', win).random = g.random;
  vm.runInContext('Date', win).now = function () { return now; };
  doc.querySelectorAll('script').forEach(function (s) {
    var before = Object.keys(win);
    vm.runInContext(file(s.attrs.src), win, { filename: s.attrs.src });
    Object.keys(win).forEach(function (k) { if (before.indexOf(k) < 0) watch(win[k]); });
  });
  return g;
}

/** 게임 하나를 모든 모드·모든 단계로 푼다. see(글, 단계) 는 화면이 바뀔 때마다 불린다. 단계마다 풀이까지 본 문제의 비율을 돌려준다. */
function play(page, see) {
  var g = open(page);
  var solved = {};
  function el(id) { return g.doc.getElementById(id); }

  el('mode-group').children.forEach(function (mode) {
    // 도전은 연습과 같은 문제다. 시간이 끝난 화면만 더 본다.
    var times = mode.dataset.mode === 'challenge' ? 2 : QUESTIONS;
    el('level-group').children.forEach(function (_, i) {
      click(mode);
      click(el('level-group').children[i]);
      var stage = page + ' 「' + el('level-group').children[i].textContent + '」';
      var shown = 0;
      see(read(g.doc), stage);
      for (var n = 0; n < times; n++) {
        click(el('btn-hint'));
        see(read(el('card')), stage);
        for (var c = Math.floor(g.random() * 8), list; c > 0 && (list = g.choices()).length; c--) click(list[Math.floor(g.random() * list.length)]);
        var guess = g.guesser();
        el('answer-form').querySelectorAll('input').forEach(function (input) { input.value = String(guess()); });
        fire(el('answer-form'), 'submit');
        see(read(el('card')), stage);
        click(el('btn-skip'));
        see(read(el('card')), stage);
        if (read(el('feedback')).trim()) shown++;
        fire(el('answer-form'), 'submit');   // 다음 문제
      }
      g.wait(1e6);      // 도전이면 시간이 끝난다
      see(read(g.doc), stage);
      solved[stage] = Math.min(shown / times, stage in solved ? solved[stage] : 1);
    });
  });
  return solved;
}

// ---- 규칙이 맞는지 ------------------------------------------------------
['답은 10이에요. 12를 3으로 나누면 4예요.', '7로 나누고 5와 6을 더한 11은 2의 배수가 아니에요', '1/4이에요', '3이고 2이고 8까지',
  '3분은 180초예요', '5 km를 2시간으로 나누고 3 kg을 4배로', '6일로', '2와 3분의 1', '90°와 1시였어요', '3 이 점']
  .forEach(function (ok) { assert.deepStrictEqual(wrongJosa(ok), [], ok); });
['10예요', '5이예요', '3를', '4을', '7으로', '6로', '0는', '2과의', '1/4예요', '9은', '8가', '5이 남아요', '60초이에요', '22분는', '3 km을', '2시이었습니다', '4 이예요', '10 를']
  .forEach(function (bad) { assert.strictEqual(wrongJosa(bad).length, 1, bad); });

// ---- 모든 게임 ----------------------------------------------------------
var pages = Array.from(file('index.html').matchAll(/class="game-card" href="(.*?)"/g), function (m) { return m[1]; });
var wrong = {};
assert.ok(pages.length);
pages.forEach(function (page) {
  var solved = play(page, function (text, stage) {
    wrongJosa(text).forEach(function (w) {
      wrong[page + w.replace(/\d+/g, '0').slice(-20)] = stage + ' ' + w;   // 수만 다른 것은 하나로 친다
    });
  });
  Object.keys(solved).forEach(function (stage) {
    assert.ok(solved[stage] > 0.5, stage + ': 풀이까지 가지 못했다. 화면의 짜임이 다른 게임이면 play() 를 고친다');
  });
});
wrong = Object.keys(wrong).map(function (k) { return wrong[k]; });
assert.ok(!wrong.length, '숫자 뒤 조사가 틀렸다 (끝소리에 받침이 있으면 을 은 이 과 이에요, 없으면 를 는 가 와 예요)\n  ' + wrong.join('\n  '));

console.log('PASS');
