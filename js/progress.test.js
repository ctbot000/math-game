/* progress.js 검증. 게임 파일을 읽어 맞춰 보므로 Node 로만 돈다: node js/progress.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var P = require('./progress.js');
var root = path.join(__dirname, '..');

function file(name) { return fs.readFileSync(path.join(root, name), 'utf8'); }

// ---- 목록과 게임 파일이 같은지 ------------------------------------------
var pages = Array.from(file('index.html').matchAll(/class="game-card" href="(.*?)"/g), function (m) { return m[1]; });
assert.deepStrictEqual(P.GAMES.map(function (g) { return g.page; }), pages);

P.GAMES.forEach(function (g) {
  var src = file('js/' + file(g.page).match(/js\/([\w-]*game)\.js/)[1] + '.js');
  var list = src.match(/var (?:STAGES|LEVELS) = \[[\s\S]*?\n  \];/)[0];
  var ids = Array.from(list.matchAll(/\{ id: '(\w+)'/g), function (m) { return m[1]; });
  assert.strictEqual(g.stages, ids.join(' '), g.page);
  assert.strictEqual(g.key, src.match(/STORE_KEY = '(.*?)'/)[1], g.page);
});

// ---- 기록 읽기 ----------------------------------------------------------
function game(page) { return P.GAMES.filter(function (g) { return g.page === page; })[0]; }
function read(page, store) {
  return P.read(game(page), function (k) {
    return store[k] === undefined ? null : typeof store[k] === 'string' ? store[k] : JSON.stringify(store[k]);
  });
}

assert.deepStrictEqual(read('angles.html', {}), { total: 8, done: 0, times: 0 });
assert.deepStrictEqual(read('angles.html', { 'angle-game/v1': { unlocked: 6 } }), { total: 8, done: 6, times: 6 });
assert.deepStrictEqual(read('angles.html', { 'angle-game/v1': { unlocked: 6 }, 'angle-game/v2': { done: ['sum'] } }),
  { total: 8, done: 1, times: 1 }, 'v2 가 먼저');
assert.deepStrictEqual(read('angles.html', { 'angle-game/v2': { done: ['sum', 'mix', '없음'], counts: { sum: 4, mix: 1 } } }),
  { total: 8, done: 2, times: 5 }, '되풀이 횟수');
assert.deepStrictEqual(read('speed.html', { 'speed-game/v1': { done: ['dist', 'back'] } }), { total: 19, done: 2, times: 2 });
assert.deepStrictEqual(read('flight.html', { 'flight-game/v1': { unlockedId: 'zone2' } }), { total: 7, done: 3, times: 3 });
assert.deepStrictEqual(read('angles.html', { 'angle-game/v2': '{깨짐' }), { total: 8, done: 0, times: 0 });

console.log('PASS');
