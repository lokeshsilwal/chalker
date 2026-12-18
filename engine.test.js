/* Scoring tests. Run with:  node engine.test.js */
const E = require('./engine.js');
const assert = require('assert');
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok  ' + name); };
const P = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i }));
const x01 = o => ({ type: 'x01', start: 501, out: 'double', doubleIn: false, legs: 1, players: P(2), ...o });
const cri = o => ({ type: 'cricket', variant: 'standard', legs: 1, players: P(2), ...o });
const clk = o => ({ type: 'clock', skip: false, legs: 1, players: P(2), ...o });
const T = n => [n, 3], D = n => [n, 2], S = n => [n, 1], M = [0, 1];
const miss = [M, M, M];

test('three treble 20s is 180 and passes the throw', () => {
  const s = E.replay(x01(), [T(20), T(20), T(20)]);
  assert.equal(s.players[0].score, 321); assert.equal(s.turn, 1);
  assert.equal(s.event.type, '180'); assert.equal(s.players[0].n180, 1);
});
test('nine-dart finish wins with a 141 checkout', () => {
  const s = E.replay(x01({ players: P(1) }), [T(20), T(20), T(20), T(20), T(20), T(20), T(20), T(19), D(12)]);
  assert(s.over); assert.equal(s.players[0].darts, 9); assert.equal(s.players[0].points, 501);
  assert.equal(s.players[0].bestOut, 141);
});
test('bust below zero restores the visit and its points', () => {
  const c = x01({ start: 301 });
  const s = E.replay(c, [T(20), T(20), T(20), ...miss, T(20), S(1), T(20)]); // 121, 61, 60, 0 not on a double
  assert.equal(s.players[0].score, 121); assert.equal(s.event.type, 'bust');
  assert.equal(s.players[0].points, 180); assert.equal(s.turn, 1); assert.equal(s.players[0].last.bust, true);
});
test('leaving 1 is a bust on double out, fine on straight out', () => {
  const d = [T(20), T(20), T(20), ...miss, T(20), T(20)]; // 301 -> 121 -> 1
  assert.equal(E.replay(x01({ start: 301 }), d).event.type, 'bust');
  const s = E.replay(x01({ start: 301, out: 'straight' }), [...d, S(1)]);
  assert(s.over); assert.equal(s.winner, 0);
});
test('bust on the first dart ends the visit straight away', () => {
  const s = E.replay(x01({ start: 301 }), [T(20), T(20), T(20), ...miss, T(20), S(20), S(20), ...miss, S(20)]);
  assert.equal(s.players[0].score, 21); assert.equal(s.turn, 1); assert.equal(s.visit.length, 0);
});
test('double in: nothing scores until a double, and the bull counts as one', () => {
  const t = E.replay(x01({ start: 301, doubleIn: true, players: P(1) }), [S(20), [25, 2]]);
  assert.equal(t.players[0].score, 251);
});
test('170 finishes on the bull', () => {
  const s = E.replay(x01({ start: 170, players: P(1) }), [T(20), T(20), [25, 2]]);
  assert(s.over); assert.equal(s.players[0].bestOut, 170);
});
test('legs: winner needs the set number, throw alternates, scores reset', () => {
  const c = x01({ start: 40, legs: 2 });
  let s = E.replay(c, [D(20)]);
  assert(!s.over); assert.equal(s.turn, 1); assert.equal(s.players[0].score, 40); assert.equal(s.event.type, 'leg');
  s = E.replay(c, [D(20), ...miss, D(20)]);
  assert(s.over); assert.equal(s.winner, 0);
});
test('darts after the match are ignored', () => {
  const s = E.replay(x01({ start: 40 }), [D(20), T(20)]);
  assert.equal(s.players[0].darts, 1);
});
test('cricket: closing, scoring, and no score once everyone is closed', () => {
  let s = E.replay(cri(), [T(20), T(20), S(20)]);
  assert.equal(s.players[0].score, 80);
  s = E.replay(cri(), [T(20), T(20), S(20), T(20), M, M, T(20)]);
  assert.equal(s.players[0].score, 80);
});
test('cricket: a treble that closes with marks to spare scores the spare', () => {
  assert.equal(E.replay(cri(), [D(19), T(19)]).players[0].score, 38);
  assert.equal(E.replay(cri(), [[25, 2], [25, 2]]).players[0].score, 25);
});
test('cricket: closed everything but behind on points is not a win', () => {
  const d = [T(20), T(20), M, T(19), T(18), T(17), M, M, M, T(16), T(15), [25, 2], M, M, M, [25, 1]];
  // player 2 closes the 20s: all seven closed, but 0 v 60
  let s = E.replay(cri(), [...d, T(20)]);
  assert(E.CRICKET.every(n => s.players[1].marks[n] === 3));
  assert(!s.over); assert.equal(s.players[0].score, 60);
  // 57 is still short, the next treble 19 makes 114 and wins
  s = E.replay(cri(), [...d, T(20), T(19)]);
  assert(!s.over);
  s = E.replay(cri(), [...d, T(20), T(19), ...miss, T(19)]);
  assert(s.over); assert.equal(s.winner, 1);
});
test('cricket cut-throat gives points to open opponents, lowest wins', () => {
  const s = E.replay(cri({ variant: 'cutthroat', players: P(3) }), [T(20), T(20)]);
  assert.deepEqual(s.players.map(p => p.score), [0, 60, 60]);
});
test('cricket no-score: first to close wins', () => {
  const s = E.replay(cri({ variant: 'none', players: P(1) }), [T(20), T(19), T(18), T(17), T(16), T(15), [25, 2], [25, 1]]);
  assert(s.over);
});
test('around the clock: order, bull finish, skip option capped at bull', () => {
  let s = E.replay(clk(), [S(1), S(3), T(2)]);
  assert.equal(s.players[0].target, 3);
  const run = Array.from({ length: 20 }, (_, i) => S(i + 1));
  s = E.replay(clk({ players: P(1) }), [...run, S(20), [25, 1]]);
  assert(s.over);
  s = E.replay(clk({ skip: true, players: P(1) }), [T(1), T(4), T(7), T(10), T(13), T(16), T(19)]);
  assert.equal(s.players[0].target, E.CLOCK_BULL); assert(!s.over);
});
test('checkouts: every suggestion adds up, ends on a double; bogey numbers have none', () => {
  const none = [];
  for (let n = 2; n <= 180; n++) {
    const c = E.checkout(n, 3, 'double');
    if (!c) { none.push(n); continue; }
    assert.equal(c.reduce((a, d) => a + E.value(d), 0), n); assert.equal(c[c.length - 1][1], 2);
    assert(c.length <= 3);
  }
  assert.deepEqual(none, [159, 162, 163, 165, 166, 168, 169, ...Array.from({ length: 10 }, (_, i) => 171 + i)]);
  assert.equal(E.checkout(1, 3, 'double'), null);
  assert.deepEqual(E.checkout(180, 3, 'straight'), [T(20), T(20), T(20)]);
});
test('20,000 random games: invariants hold and undo equals replay', () => {
  let seed = 7; const r = n => (seed = (seed * 48271) % 2147483647) % n;
  const dart = () => { const n = r(22); return n === 0 ? M : n === 21 ? [25, 1 + r(2)] : [n, 1 + r(3)]; };
  let finished = 0;
  for (let g = 0; g < 20000; g++) {
    const players = P(1 + r(4)), legs = 1 + r(2);
    const c = [x01({ start: [301, 501][r(2)], out: ['double', 'straight'][r(2)], doubleIn: !r(2), players, legs }),
      cri({ variant: ['standard', 'cutthroat', 'none'][r(3)], players, legs }), clk({ skip: !r(2), players, legs })][r(3)];
    const s = E.newState(c), darts = [];
    while (!s.over && darts.length < 400) {
      const d = dart(); assert(E.validDart(d)); darts.push(d); E.applyDart(c, s, d);
      assert(s.visit.length < 3 || s.over); assert(s.turn < players.length);
      s.players.forEach(p => {
        if (c.type === 'x01') { assert(p.score >= 0 && p.score <= c.start); if (c.out === 'double') assert(p.score !== 1); }
        if (c.type === 'cricket') E.CRICKET.forEach(n => assert(p.marks[n] <= 3));
        if (c.type === 'clock') assert(p.target <= 21);
        assert(p.points >= 0);
      });
    }
    if (c.type === 'cricket' && !s.over) // nobody can be stuck with every number closed
      assert(!s.players.every(p => E.CRICKET.every(n => p.marks[n] >= 3)));
    if (s.over) finished++;
    if (g % 50 === 0 && darts.length) {
      const a = E.replay(c, darts.slice(0, -1)); E.applyDart(c, a, darts[darts.length - 1]); assert.deepEqual(a, s);
    }
  }
  console.log('    finished games: ' + finished);
});
console.log('\n' + passed + ' tests passed');
