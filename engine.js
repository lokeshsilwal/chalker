/* Chalker scoring engine. No interface code in here.
   A game is its settings plus the list of darts thrown. The whole state is
   replayed from that list, so undo is just "remove the last dart". */
(function (root) {
  'use strict';

  const CRICKET = [20, 19, 18, 17, 16, 15, 25];
  const CLOCK_BULL = 21;
  const value = ([n, m]) => n * m;
  const isDouble = ([, m]) => m === 2;

  function validDart(d) {
    if (!Array.isArray(d) || d.length !== 2) return false;
    const [n, m] = d;
    if (n === 0) return m === 1;
    if (n === 25) return m === 1 || m === 2;
    return Number.isInteger(n) && n >= 1 && n <= 20 && (m === 1 || m === 2 || m === 3);
  }

  function dartName([n, m]) {
    if (n === 0) return 'Miss';
    if (n === 25) return m === 2 ? 'Bull' : '25';
    return ['', '', 'D', 'T'][m] + n;
  }

  function resetLeg(cfg, p) {
    if (cfg.type === 'x01') {
      p.score = cfg.start;
      p.isIn = !cfg.doubleIn;
    } else if (cfg.type === 'cricket') {
      p.score = 0;
      p.marks = Object.fromEntries(CRICKET.map(n => [n, 0]));
    } else {
      p.target = 1;
    }
    p.last = null;
  }

  function newState(cfg) {
    const s = {
      players: cfg.players.map(() => ({
        legs: 0, darts: 0, points: 0, markCount: 0, high: 0, n180: 0, bestOut: 0
      })),
      leg: 0, turn: 0, visit: [], visitTotal: 0, visitStart: cfg.start || 0,
      over: false, winner: null, event: null,
      log: []   // one entry per finished visit, oldest first
    };
    s.players.forEach(p => resetLeg(cfg, p));
    return s;
  }

  function logVisit(cfg, s, bust) {
    const p = s.players[s.turn];
    s.log.push({ leg: s.leg, player: s.turn, darts: s.visit, total: bust ? 0 : s.visitTotal, bust,
      after: cfg.type === 'clock' ? p.target : p.score });
  }

  function endVisit(cfg, s, bust) {
    const p = s.players[s.turn];
    logVisit(cfg, s, bust);
    p.last = { darts: s.visit, total: bust ? 0 : s.visitTotal, bust };
    if (!bust) {
      p.high = Math.max(p.high, s.visitTotal);
      if (cfg.type === 'x01' && s.visitTotal === 180) {
        p.n180++;
        s.event = { type: '180', player: s.turn };
      }
    }
    s.turn = (s.turn + 1) % s.players.length;
    startVisit(s);
  }

  function startVisit(s) {
    s.visit = [];
    s.visitTotal = 0;
    s.visitStart = s.players[s.turn].score;
  }

  function winLeg(cfg, s, w) {
    const thrower = s.players[s.turn];
    logVisit(cfg, s, false);
    s.log[s.log.length - 1].won = w === s.turn;
    thrower.high = Math.max(thrower.high, s.visitTotal);
    const p = s.players[w];
    if (cfg.type === 'x01') p.bestOut = Math.max(p.bestOut, s.visitStart);
    p.legs++;
    if (p.legs >= cfg.legs) {
      s.over = true;
      s.winner = w;
      s.event = { type: 'match', player: w };
      return;
    }
    s.event = { type: 'leg', player: w };
    s.leg++;
    s.players.forEach(q => resetLeg(cfg, q));
    s.turn = s.leg % s.players.length;   // the throw moves round each leg
    startVisit(s);
  }

  function x01Dart(cfg, s, d) {
    const p = s.players[s.turn];
    if (!p.isIn) {
      if (!isDouble(d)) return false;
      p.isIn = true;
    }
    const left = p.score - value(d);
    const bust = left < 0 || (cfg.out === 'double' && (left === 1 || (left === 0 && !isDouble(d))));
    if (bust) {
      p.score = s.visitStart;
      p.points -= s.visitTotal;
      s.event = { type: 'bust', player: s.turn };
      endVisit(cfg, s, true);
      return true;
    }
    p.score = left;
    p.points += value(d);
    s.visitTotal += value(d);
    if (left === 0) { winLeg(cfg, s, s.turn); return true; }
    return false;
  }

  function cricketWinner(cfg, s) {
    const n = s.players.length;
    for (let i = 0; i < n; i++) {            // thrower is checked first
      const w = (s.turn + i) % n, p = s.players[w];
      if (!CRICKET.every(t => p.marks[t] >= 3)) continue;
      const others = s.players.filter(q => q !== p);
      if (cfg.variant === 'none') return w;
      if (cfg.variant === 'cutthroat' ? others.every(q => p.score <= q.score)
                                      : others.every(q => p.score >= q.score)) return w;
    }
    return -1;
  }

  function cricketDart(cfg, s, [n, m]) {
    const p = s.players[s.turn];
    if (!CRICKET.includes(n)) return false;
    const closing = Math.min(m, 3 - p.marks[n]);
    const extra = m - closing;
    const open = s.players.filter(q => q !== p && q.marks[n] < 3);
    p.marks[n] += closing;
    const scores = extra > 0 && cfg.variant !== 'none' && open.length > 0;
    p.markCount += closing + (scores ? extra : 0);
    if (scores) {
      if (cfg.variant === 'cutthroat') open.forEach(q => { q.score += extra * n; });
      else p.score += extra * n;
      s.visitTotal += extra * n;
    }
    const w = cricketWinner(cfg, s);
    if (w >= 0) { winLeg(cfg, s, w); return true; }
    return false;
  }

  function clockDart(cfg, s, [n, m]) {
    const p = s.players[s.turn];
    if (p.target === CLOCK_BULL) {
      if (n === 25) { s.visitTotal++; winLeg(cfg, s, s.turn); return true; }
      return false;
    }
    if (n !== p.target) return false;
    const next = Math.min(p.target + (cfg.skip ? m : 1), CLOCK_BULL);
    s.visitTotal += next - p.target;
    p.target = next;
    return false;
  }

  function applyDart(cfg, s, d) {
    if (s.over) return s;
    s.event = null;
    s.players[s.turn].darts++;
    s.visit.push(d);
    const fn = { x01: x01Dart, cricket: cricketDart, clock: clockDart }[cfg.type];
    const visitEnded = fn(cfg, s, d);
    if (!visitEnded && s.visit.length === 3) endVisit(cfg, s, false);
    return s;
  }

  function replay(cfg, darts) {
    const s = newState(cfg);
    darts.forEach(d => applyDart(cfg, s, d));
    return s;
  }

  /* ---- Checkout suggestions ---- */
  const DOUBLE_COST = { 20: 0, 16: 0, 18: 1, 12: 1, 10: 1, 8: 1, 14: 2, 4: 2, 6: 2, 2: 2.5 };
  const throwsList = [];
  for (let n = 1; n <= 20; n++) {
    throwsList.push({ d: [n, 1], c: 2 + (20 - n) * 0.02 });
    throwsList.push({ d: [n, 3], c: 3.5 + (20 - n) * 0.15 });
    throwsList.push({ d: [n, 2], c: 7 });
  }
  throwsList.push({ d: [25, 1], c: 4 }, { d: [25, 2], c: 6 });
  const doubleOuts = throwsList.filter(t => isDouble(t.d)).map(t => ({
    d: t.d, c: 4 + (t.d[0] === 25 ? 7 : (DOUBLE_COST[t.d[0]] ?? 3))
  }));
  const anyOuts = throwsList;
  const memo = new Map();

  function checkout(left, dartsLeft, out) {
    if (left < 1 || left > 180 || dartsLeft < 1) return null;
    const key = left + '/' + dartsLeft + '/' + out;
    if (!memo.has(key)) memo.set(key, search(left, dartsLeft, out));
    const r = memo.get(key);
    if (!r) return null;
    // biggest set-up dart first, finishing dart last
    return [...r.path.slice(0, -1).sort((a, b) => value(b) - value(a)), r.path[r.path.length - 1]];
  }

  function search(left, k, out) {
    let best = null;
    for (const t of (out === 'double' ? doubleOuts : anyOuts)) {
      if (value(t.d) === left && (!best || t.c < best.c)) best = { path: [t.d], c: t.c };
    }
    if (k > 1) {
      for (const t of throwsList) {
        const rest = left - value(t.d);
        if (rest < 1) continue;
        const sub = search2(rest, k - 1, out);
        if (sub && (!best || t.c + 4 + sub.c < best.c)) {
          best = { path: [t.d, ...sub.path], c: t.c + 4 + sub.c };
        }
      }
    }
    return best;
  }
  function search2(left, k, out) {
    const key = left + '/' + k + '/' + out;
    if (!memo.has(key)) memo.set(key, search(left, k, out));
    return memo.get(key);
  }

  const api = { CRICKET, CLOCK_BULL, validDart, dartName, value, newState, applyDart, replay, checkout };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);
