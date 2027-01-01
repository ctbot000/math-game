/* 게임 목록에 보여 줄 완료 기록. 게임마다 localStorage 에 남긴 것을 읽기만 한다. */
(function (global) {
  'use strict';

  // 단계 이름은 각 게임의 STAGES 와 같아야 한다 (progress.test.js 가 맞춰 본다)
  var GAMES = [
    { page: 'numbers.html', key: 'korean-number-game/v2', stages: 'l1 l2 l3 l4 l5 mix' },
    { page: 'angles.html', key: 'angle-game/v2', stages: 'compare classify measure draw estimate sum shape mix' },
    { page: 'stacks.html', key: 'stack-game/v2', stages: 'layers grow next nth mix' },
    { page: 'times.html', key: 'time-game/v2', stages: 'split join compare diff story mix' },
    { page: 'sumdiff.html', key: 'sumdiff-game/v2', stages: 'remove half guided story tguided tstory mix' },
    { page: 'digits.html', key: 'digit-game/v2', stages: 'single diffMax diffMin sheet mix' },
    { page: 'distance.html', key: 'distance-game/v2', stages: 'part oguided overlap cguided chain mix' },
    { page: 'consec.html', key: 'consec-game/v2', stages: 'tri cguided cons even rguided range mix' },
    { page: 'near.html', key: 'near-game/v2', stages: 'pguided tens hund three cguided cards mix' },
    { page: 'riddle.html', key: 'riddle-game/v2', stages: 'guided three pguided pair sub mix' },
    { page: 'wrongcalc.html', key: 'wrongcalc-game/v2', stages: 'one misread guided two symbol mix' },
    { page: 'bundle.html', key: 'bundle-game/v2', stages: 'one guided two other mix' },
    { page: 'overlap.html', key: 'overlap-game/v2', stages: 'sguided side hguided height tguided tilt mix' },
    { page: 'stairs.html', key: 'stairs-game/v2', stages: 'perim guided sheet side reverse mix' },
    { page: 'perimeter.html', key: 'perimeter-game/v2', stages: 'grid fold cut wire tiles chain mix' },
    { page: 'quotient.html', key: 'quotient-game/v2', stages: 'box sum pairs diff digit place mix' },
    { page: 'conditions.html', key: 'conditions-game/v2', stages: 'two list three sub mix' },
    { page: 'spacing.html', key: 'spacing-game/v2', stages: 'guide one both gap loop mix' },
    { page: 'cut.html', key: 'cut-game/v2', stages: 'guide side perim rest rect mix' },
    { page: 'divword.html', key: 'divword-game/v2', stages: 'tape boxes cards wrong consec share fold short mix' },
    { page: 'fraceq.html', key: 'fraceq-game/v2', stages: 'proper mixed borrow small whole sub mix' },
    { page: 'laws.html', key: 'laws-game/v2', stages: 'comm assoc distL distR mix' },
    { page: 'tape.html', key: 'tape-game/v2', stages: 'overlap piece rect mix' },
    { page: 'quiz.html', key: 'quiz-game/v2', stages: 'guide wrong right mix' },
    { page: 'beat.html', key: 'beat-game/v2', stages: 'whole dot frac mix' },
    { page: 'mulword.html', key: 'mulword-game/v2', stages: 'box paper tree mix' },
    { page: 'unitrel.html', key: 'unitrel-game/v2', stages: 'len time mix' },
    { page: 'lentime.html', key: 'lentime-game/v2', stages: 'tape road clock day walk candle mix' },
    { page: 'flight.html', key: 'flight-game/v2', stages: 'span arrive zone gap gap2 zone2 mix' },
    { page: 'speed.html', key: 'speed-game/v1', stages: 'dist arrive unitmin ttime back depart round count left both slots slotm walk sumway apart cday chour chalf mix' },
    { page: 'decimal.html', key: 'decimal-game/v1', stages: 'f2d d2f write read place compose line odd rope mix' },
    { page: 'remain.html', key: 'remain-game/v1', stages: 'left rem max div min mix' },
    { page: 'dividend.html', key: 'dividend-game/v1', stages: 'pic loose box word chain share big mix' }
  ];

  // flight-game/v1 은 저장하던 때의 단계 순서가 지금과 다르다 (flight-game.js 의 doneFromV1 참고)
  var FLIGHT_V1 = ['span', 'arrive', 'zone', 'zone2', 'mix'];

  /** 차례로 열던 때의 기록: 마지막으로 열린 단계 앞은 모두 완료 */
  function doneFromV1(game, saved) {
    var order = game.page === 'flight.html' ? FLIGHT_V1 : game.stages.split(' ');
    var upTo = order.indexOf(saved.unlockedId);
    if (upTo < 0) upTo = Math.max(0, Math.min(order.length - 1, saved.unlocked | 0));
    return order.slice(0, upTo);
  }

  /** 한 게임의 {total 단계 수, done 완료한 단계 수, times 되풀이까지 더한 완료 횟수} */
  function read(game, getItem) {
    var ids = game.stages.split(' ');
    var out = { total: ids.length, done: 0, times: 0 };
    try {
      var raw = getItem(game.key);
      var old = raw ? null : getItem(game.key.replace('/v2', '/v1'));
      if (!raw && !old) return out;
      var saved = JSON.parse(raw || old);
      // v1 부터 완료 표시로 시작한 게임은 v1 에도 done 이 있다
      var done = Array.isArray(saved.done) ? saved.done : raw ? [] : doneFromV1(game, saved);
      ids.forEach(function (id) {
        if (done.indexOf(id) < 0) return;
        out.done++;
        out.times += Math.max(1, (saved.counts && saved.counts[id]) | 0);
      });
    } catch (e) { /* 저장값이 깨졌거나 저장소를 못 쓰면 0 으로 보여 준다 */ }
    return out;
  }

  function render() {
    var sum = { total: 0, done: 0, times: 0 };
    GAMES.forEach(function (game) {
      var p = read(game, function (k) { return global.localStorage.getItem(k); });
      sum.total += p.total;
      sum.done += p.done;
      sum.times += p.times;

      var text = document.querySelector('.game-card[href="' + game.page + '"] .game-text');
      if (!text) return;
      var line = text.querySelector('.game-progress');
      if (!line) {
        line = document.createElement('span');
        line.className = 'game-progress';
        text.appendChild(line);
      }
      line.classList.toggle('is-started', p.done > 0);
      line.textContent = label(p);
    });
    var total = document.getElementById('progress-total');
    total.textContent = '전체 ' + label(sum);
    total.hidden = false;
  }

  function label(p) {
    if (!p.done) return '0/' + p.total + ' 단계';
    return '✓ ' + p.done + '/' + p.total + ' 단계 완료 · 모두 ' + p.times + '번' + (p.done === p.total ? ' 🏆' : '');
  }

  global.Progress = { GAMES: GAMES, read: read, label: label };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.Progress;

  if (typeof document !== 'undefined' && document.getElementById('progress-total')) {
    // 게임에서 뒤로 돌아오면 브라우저가 옛 화면을 그대로 살려 내므로 그때도 다시 그린다
    global.addEventListener('pageshow', render);
  }
})(typeof window !== 'undefined' ? window : globalThis);
