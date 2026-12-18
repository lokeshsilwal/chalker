/* Chalker interface. Scoring lives in engine.js. */
(() => {
  'use strict';
  const E = window.Engine;
  const $ = s => document.querySelector(s);
  const KEY = 'chalker.v1';
  const MAX_PLAYERS = 8;
  const NAME_MAX = 18;

  /* ---------- small helpers ---------- */
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...kids.flat(Infinity).filter(k => k != null && k !== false));
    return el;
  }
  const NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, ...kids) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
    el.append(...kids);
    return el;
  }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
  const cleanName = s => String(s).replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();

  /* ---------- saved data ---------- */
  const defaults = () => ({
    players: [], history: [], game: null, input: 'board', lineup: [],
    setup: { game: '501', out: 'double', doubleIn: false, variant: 'standard', skip: false, legs: 1 }
  });

  function gameOk(g) {
    try {
      const c = g.cfg;
      if (!['x01', 'cricket', 'clock'].includes(c.type) || !c.players.length || !(c.legs >= 1)) return false;
      if (c.type === 'x01' && !(c.start > 1)) return false;
      if (!c.players.every(p => p && p.id && typeof p.name === 'string')) return false;
      if (!g.darts.every(E.validDart)) return false;
      E.replay(c, g.darts);
      return true;
    } catch { return false; }
  }

  function load() {
    const d = defaults();
    let raw;
    try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { return d; }
    if (!raw || typeof raw !== 'object') return d;
    if (Array.isArray(raw.players)) d.players = raw.players.filter(p => p && p.id && typeof p.name === 'string');
    if (Array.isArray(raw.history)) d.history = raw.history.filter(r => r && r.id && Array.isArray(r.players) && r.players[r.winner] && r.players.every(p => p && p.id));
    if (Array.isArray(raw.lineup)) d.lineup = raw.lineup.filter(id => d.players.some(p => p.id === id)).slice(0, MAX_PLAYERS);
    if (raw.game && gameOk(raw.game)) d.game = raw.game;
    if (raw.input === 'keys') d.input = 'keys';
    const allowed = { game: ['301', '501', '701', 'cricket', 'clock'], out: ['double', 'straight'], doubleIn: [true, false],
      variant: ['standard', 'cutthroat', 'none'], skip: [true, false], legs: [1, 2, 3, 4, 5] };
    for (const k of Object.keys(allowed)) if (raw.setup && allowed[k].includes(raw.setup[k])) d.setup[k] = raw.setup[k];
    return d;
  }

  let S = load();
  let saveWarned = false;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch {
      if (!saveWarned) toast('This browser is blocking storage, so names and games will not be kept.', 5000);
      saveWarned = true;
    }
  }

  const playerById = id => S.players.find(p => p.id === id);
  const nameOf = p => (playerById(p.id) || p).name;   // follows renames, survives deletion
  const live = () => (S.game ? E.replay(S.game.cfg, S.game.darts) : null);

  function gameTitle(c) {
    return c.type === 'x01' ? String(c.start) : c.type === 'cricket' ? 'Cricket' : 'Around the clock';
  }
  function gameDetail(c) {
    const bits = [];
    if (c.type === 'x01') bits.push(c.out === 'double' ? 'double out' : 'any out', c.doubleIn && 'double in');
    if (c.type === 'cricket') bits.push({ cutthroat: 'cut-throat', none: 'no points' }[c.variant]);
    if (c.type === 'clock') bits.push(c.skip && 'skip ahead');
    bits.push(c.legs > 1 && 'first to ' + c.legs + ' legs');
    return bits.filter(Boolean).join(', ');
  }
  const average = p => (p.darts ? p.points / p.darts * 3 : 0);

  /* ---------- toast and confirm ---------- */
  let toastTimer;
  function toast(msg, ms = 1800, kind = '') {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'show ' + kind;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = ''; }, ms);
  }
  function clearToast() { clearTimeout(toastTimer); $('#toast').className = ''; }

  function dialog(build) {
    return new Promise(resolve => {
      const d = h('dialog', {});
      const close = v => { d.returnValue = ''; d.remove(); resolve(v); };
      d.append(...build(close));
      d.addEventListener('cancel', e => { e.preventDefault(); close(null); });
      document.body.append(d);
      d.showModal();
    });
  }
  const confirmBox = (title, text, yes) => dialog(close => [
    h('h2', {}, title), h('p', {}, text),
    h('div', { class: 'dialog-actions' },
      h('button', { class: 'btn quiet', onclick: () => close(false) }, 'Cancel'),
      h('button', { class: 'btn main', onclick: () => close(true) }, yes))
  ]);

  /* ---------- players ---------- */
  function nameProblem(name, exceptId) {
    if (!name) return 'Type a name first.';
    if (S.players.some(p => p.id !== exceptId && p.name.toLowerCase() === name.toLowerCase())) return name + ' is already saved.';
    return '';
  }
  function addPlayer(raw) {
    const name = cleanName(raw), problem = nameProblem(name);
    if (problem) { toast(problem, 2400); return null; }
    const p = { id: uid(), name };
    S.players.push(p);
    save();
    return p;
  }
  async function renamePlayer(p) {
    const name = await dialog(close => {
      const input = h('input', { type: 'text', id: 'rename', value: p.name, maxlength: NAME_MAX, autocomplete: 'off', 'aria-label': 'Name' });
      const err = h('p', { class: 'error', role: 'alert' });
      const submit = e => {
        e.preventDefault();
        const n = cleanName(input.value), problem = nameProblem(n, p.id);
        if (problem) err.textContent = problem; else close(n);
      };
      return [h('form', { onsubmit: submit }, h('h2', {}, 'Rename ' + p.name), input, err,
        h('div', { class: 'dialog-actions' },
          h('button', { type: 'button', class: 'btn quiet', onclick: () => close(null) }, 'Cancel'),
          h('button', { class: 'btn main' }, 'Save name')))];
    });
    if (name) { p.name = name; save(); render(); }
  }
  async function deletePlayer(p) {
    if (!await confirmBox('Delete ' + p.name + '?', 'This removes the saved name and its stats. It cannot be undone.', 'Delete')) return;
    S.players = S.players.filter(q => q.id !== p.id);
    S.lineup = S.lineup.filter(id => id !== p.id);
    save(); render();
  }

  function statsFor(id) {
    const st = { games: 0, wins: 0, points: 0, darts: 0, n180: 0, bestOut: 0, marks: 0, cricketDarts: 0 };
    for (const r of S.history) {
      const i = r.players.findIndex(p => p.id === id);
      if (i < 0) continue;
      const p = r.players[i];
      if (r.players.length > 1) { st.games++; if (r.winner === i) st.wins++; }
      if (r.type === 'x01') {
        st.points += p.points; st.darts += p.darts; st.n180 += p.n180;
        st.bestOut = Math.max(st.bestOut, p.bestOut);
      }
      if (r.type === 'cricket') { st.marks += p.markCount; st.cricketDarts += p.darts; }
    }
    return st;
  }

  /* ---------- game actions ---------- */
  function buildCfg() {
    const o = S.setup, players = S.lineup.map(id => ({ id, name: playerById(id).name }));
    const base = { players, legs: o.legs };
    if (o.game === 'cricket') return { type: 'cricket', variant: o.variant, ...base };
    if (o.game === 'clock') return { type: 'clock', skip: o.skip, ...base };
    return { type: 'x01', start: Number(o.game), out: o.out, doubleIn: o.doubleIn, ...base };
  }
  function startGame(cfg) {
    S.game = { id: uid(), cfg, darts: [] };
    save();
    go('game');
  }
  async function startFromSetup() {
    if (!S.lineup.length) { toast('Pick at least one player.', 2400); return; }
    const s = live();
    if (s && !s.over && S.game.darts.length &&
      !await confirmBox('Start a new game?', 'The ' + gameTitle(S.game.cfg) + ' game in progress will be lost.', 'Start new game')) return;
    startGame(buildCfg());
  }
  function recordFinish(s) {
    const c = S.game.cfg;
    S.history = S.history.filter(r => r.id !== S.game.id);
    S.history.unshift({
      id: S.game.id, date: Date.now(), type: c.type, title: gameTitle(c), winner: s.winner,
      players: s.players.map((p, i) => ({
        id: c.players[i].id, name: c.players[i].name, legs: p.legs, darts: p.darts,
        points: p.points, markCount: p.markCount, n180: p.n180, bestOut: p.bestOut
      }))
    });
    S.history.length = Math.min(S.history.length, 1000);
  }
  function throwDart(d) {
    if (!S.game || !E.validDart(d) || live().over) return;
    S.game.darts.push(d);
    const s = live();
    if (s.over) recordFinish(s);
    save();
    if (navigator.vibrate) navigator.vibrate(s.event ? [30, 40, 60] : 12);
    const ev = s.event, who = ev && nameOf(S.game.cfg.players[ev.player]);
    if (ev && ev.type === 'bust') toast('Bust. ' + who + ' stays on ' + s.players[ev.player].score, 2200, 'red');
    else if (ev && ev.type === '180') toast('180!', 2200, 'big');
    else if (ev && ev.type === 'leg') toast(who + ' wins the leg', 2600);
    else clearToast();
    if (s.over) render(); else updateGame(s);
  }
  function undo() {
    if (!S.game || !S.game.darts.length) return;
    S.game.darts.pop();
    S.history = S.history.filter(r => r.id !== S.game.id);  // in case it had been recorded as finished
    save(); clearToast();
    render();
  }

  /* ---------- dartboard ---------- */
  const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  // Doubles and trebles are drawn wider than on a real board so a thumb can hit them.
  const R = { bull: 19, outer: 38, trebleIn: 78, trebleOut: 112, doubleIn: 143, doubleOut: 177, edge: 203 };

  function wedge(i, r1, r2) {
    const a = (i * 18 - 9 - 90) * Math.PI / 180, b = a + Math.PI / 10;
    const pt = (r, t) => (r * Math.cos(t)).toFixed(2) + ' ' + (r * Math.sin(t)).toFixed(2);
    return `M${pt(r1, a)}L${pt(r2, a)}A${r2} ${r2} 0 0 1 ${pt(r2, b)}L${pt(r1, b)}A${r1} ${r1} 0 0 0 ${pt(r1, a)}Z`;
  }
  function makeBoard(onDart) {
    const g = svg('svg', { viewBox: '-205 -205 410 410', class: 'board' });
    g.append(svg('circle', { r: R.edge, class: 'surround' }));
    const add = (el, n, m, label) => {
      el.dataset.n = n; el.dataset.m = m;
      if (onDart) {
        el.setAttribute('role', 'button'); el.setAttribute('aria-label', label);
        el.addEventListener('click', () => { flash(el); onDart([n, m]); });
      }
      g.append(el);
    };
    ORDER.forEach((n, i) => {
      const dark = i % 2 === 0;
      const bed = dark ? 'seg black' : 'seg sisal', ring = dark ? 'seg red' : 'seg green';
      add(svg('path', { d: wedge(i, R.outer, R.trebleIn), class: bed }), n, 1, 'Single ' + n);
      add(svg('path', { d: wedge(i, R.trebleIn, R.trebleOut), class: ring }), n, 3, 'Treble ' + n);
      add(svg('path', { d: wedge(i, R.trebleOut, R.doubleIn), class: bed }), n, 1, 'Single ' + n);
      add(svg('path', { d: wedge(i, R.doubleIn, R.doubleOut), class: ring }), n, 2, 'Double ' + n);
      const t = (i * 18 - 90) * Math.PI / 180, r = 190;
      const num = svg('text', { x: (r * Math.cos(t)).toFixed(1), y: (r * Math.sin(t)).toFixed(1), class: 'num' }, String(n));
      num.dataset.n = n;
      g.append(num);
    });
    add(svg('circle', { r: R.outer, class: 'seg green' }), 25, 1, 'Outer bull, 25');
    add(svg('circle', { r: R.bull, class: 'seg red' }), 25, 2, 'Inner bull, 50');
    g.append(svg('g', { class: 'aim' }));   // drawn last so neighbouring segments cannot cover it
    if (!onDart) g.setAttribute('aria-hidden', 'true');
    return g;
  }
  function flash(el) {
    el.classList.remove('hit');
    void el.getBoundingClientRect();
    el.classList.add('hit');
    setTimeout(() => el.classList.remove('hit'), 350);
  }

  function makeKeys(onDart) {
    let mult = 1;
    const mods = [['Single', 1], ['Double', 2], ['Treble', 3]].map(([label, m]) =>
      h('button', { class: 'mod', onclick: () => setMult(mult === m ? 1 : m), 'data-m': m }, label));
    const setMult = m => {
      mult = m;
      mods.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.m) === m)));
    };
    const nums = Array.from({ length: 20 }, (_, i) => h('button', { class: 'key', 'data-n': i + 1,
      onclick: () => { const m = mult; setMult(1); onDart([i + 1, m]); } }, String(i + 1)));
    const bulls = [['25', 1], ['Bull', 2]].map(([label, m]) => h('button', { class: 'key', 'data-n': 25,
      onclick: () => { setMult(1); onDart([25, m]); } }, label));
    setMult(1);
    return h('div', { class: 'keys' }, h('div', { class: 'mods' }, mods), h('div', { class: 'pad' }, nums), h('div', { class: 'mods' }, bulls));
  }

  /* ---------- game screen ---------- */
  let ui = null;   // live references while the game screen is open

  function markIcon(n) {
    const g = svg('svg', { viewBox: '0 0 24 24', class: 'mark' });
    if (n >= 1) g.append(svg('path', { d: 'M6.5 18 17.5 6' }));
    if (n >= 2) g.append(svg('path', { d: 'M6.5 6.4 17.4 17.6' }));
    if (n >= 3) g.append(svg('circle', { cx: 12, cy: 12, r: 10 }));
    return g;
  }

  function scoreboard(s) {
    const c = S.game.cfg, n = c.players.length;
    const legs = p => c.legs > 1 && h('span', { class: 'legs' }, plural(p.legs, 'leg'));
    if (c.type === 'cricket') {
      const word = k => ['no marks', 'one mark', 'two marks', 'closed'][k];
      return h('div', { class: 'cricket-wrap' }, h('table', { class: 'cricket' + (n > 4 ? ' tight' : '') },
        h('thead', {}, h('tr', {}, h('td', {}), c.players.map((p, i) =>
          h('th', { scope: 'col', class: i === s.turn ? 'on' : null, 'aria-current': i === s.turn ? 'true' : null },
            h('span', { class: 'who' }, nameOf(p)), h('b', {}, c.variant === 'none' ? '' : String(s.players[i].score)), legs(s.players[i]))))),
        h('tbody', {}, E.CRICKET.map(t => h('tr', { class: s.players.every(p => p.marks[t] >= 3) ? 'dead' : null },
          h('th', { scope: 'row' }, t === 25 ? 'Bull' : String(t)),
          s.players.map((p, i) => h('td', { class: i === s.turn ? 'on' : null, 'aria-label': word(p.marks[t]) }, markIcon(p.marks[t]))))))));
    }
    return h('div', { class: 'scores n' + Math.min(n, 3) + (n > 4 ? ' many' : '') }, c.players.map((p, i) => {
      const q = s.players[i], on = i === s.turn;
      let sub;
      if (c.type === 'x01') {
        sub = !q.isIn ? 'Needs a double' : q.last ? (q.last.bust ? 'Bust' : 'Last ' + q.last.total) : 'To throw';
        if (!q.last && q.isIn && !on) sub = 'Waiting';
        if (q.darts && n <= 2) sub += ', avg ' + average(q).toFixed(1);
      } else sub = q.target === E.CLOCK_BULL ? 'Last target' : (q.target - 1) + ' of 21 done';
      const big = c.type === 'x01' ? q.score : q.target === E.CLOCK_BULL ? 'Bull' : q.target;
      return h('div', { class: 'score' + (on ? ' on' : ''), 'aria-current': on ? 'true' : null },
        h('span', { class: 'who' }, nameOf(p)), h('b', {}, String(big)), h('span', { class: 'sub' }, sub), legs(q));
    }));
  }

  /* Every visit so far, newest round first */
  function history(s) {
    const c = S.game.cfg, n = c.players.length, legs = [];
    s.log.forEach(v => (legs[v.leg] = legs[v.leg] || []).push(v));
    const cell = v => {
      if (!v) return h('td', {});
      const darts = v.darts.map(E.dartName).join(' ');
      if (c.type === 'x01') return h('td', { class: v.bust ? 'bust' : null }, h('b', {}, v.bust ? 'Bust' : String(v.total)),
        h('span', {}, v.won ? 'Finished' : v.after + ' left'), n <= 3 && h('small', {}, darts));
      return h('td', {}, h('b', { class: 'darts' }, darts), h('span', {}, v.won ? 'Finished'
        : c.type === 'clock' ? 'On ' + (v.after === E.CLOCK_BULL ? 'bull' : v.after)
        : c.variant === 'none' ? '' : plural(v.after, 'point')));
    };
    return [h('h2', {}, 'Score history'),
      !legs.length && h('p', { class: 'note' }, 'Each turn is listed here once it is finished.'),
      ...legs.map((visits, leg) => {
        const rounds = [];
        visits.forEach((v, i) => { (rounds[Math.floor(i / n)] = rounds[Math.floor(i / n)] || [])[v.player] = v; });
        return [c.legs > 1 && h('h3', {}, 'Leg ' + (leg + 1)),
          h('div', { class: 'table-wrap' }, h('table', { class: 'log', style: n > 3 ? 'min-width:' + (58 + n * 86) + 'px' : null },
            h('thead', {}, h('tr', {}, h('th', { scope: 'col', class: 'round' }, 'Turn'), c.players.map(p => h('th', { scope: 'col' }, nameOf(p))))),
            h('tbody', {}, rounds.map((r, i) => h('tr', {}, h('th', { scope: 'row', class: 'round' }, String(i + 1)),
              c.players.map((_, k) => cell(r[k])))).reverse())))];
      }).reverse()].flat(Infinity).filter(Boolean);
  }

  function updateGame(s = live()) {
    const c = S.game.cfg;
    ui.history.replaceChildren(...history(s));
    ui.board.replaceChildren(scoreboard(s));
    const on = ui.board.querySelector('.on');
    if (on && on.offsetParent) {   // keep whoever is throwing in view, without moving the page
      const box = ui.board.firstChild, a = on.getBoundingClientRect(), b = box.getBoundingClientRect();
      if (a.top < b.top || a.bottom > b.bottom) box.scrollTop += a.top - b.top;
      if (a.left < b.left || a.right > b.right) box.scrollLeft += a.left - b.left - 50;
    }

    ui.visit.replaceChildren(...[0, 1, 2].map(i => h('span', { class: 'slot' + (s.visit[i] ? ' filled' : '') },
      s.visit[i] ? E.dartName(s.visit[i]) : '')));
    const p = s.players[s.turn];
    let hint = nameOf(c.players[s.turn]) + ' to throw', path = null;
    if (c.type === 'x01' && p.isIn) {
      path = E.checkout(p.score, 3 - s.visit.length, c.out);
      if (path) hint = 'Finish: ' + path.map(E.dartName).join(', ');
    }
    ui.hint.textContent = hint;
    ui.hint.classList.toggle('finish', !!path);
    ui.undo.disabled = !S.game.darts.length;

    // Quieten numbers that cannot score, and point at the next target
    const useful = n => c.type === 'x01' ? true
      : c.type === 'cricket' ? E.CRICKET.includes(n) && !s.players.every(q => q.marks[n] >= 3)
      : n === (p.target === E.CLOCK_BULL ? 25 : p.target);
    ui.pad.querySelectorAll('[data-n]').forEach(el => {
      const n = Number(el.dataset.n);
      el.classList.toggle('off', !useful(n));
    });
    const aim = ui.pad.querySelector('.aim');
    if (aim) aim.replaceChildren(...(path ? [...ui.pad.querySelectorAll(`.seg[data-n="${path[0][0]}"][data-m="${path[0][1]}"]`)] : [])
      .map(el => { const o = el.cloneNode(); ['role', 'aria-label', 'data-n', 'data-m', 'class'].forEach(a => o.removeAttribute(a)); return o; }));
  }

  function gameScreen() {
    const s = live();
    if (s.over) return resultScreen(s);
    const c = S.game.cfg, detail = gameDetail(c);
    ui = { board: h('div', { class: 'scoreboard' }), visit: h('div', { class: 'visit', 'aria-label': 'This visit' }),
      hint: h('p', { class: 'hint' }), undo: h('button', { class: 'btn quiet', onclick: undo }, 'Undo'),
      history: h('section', { class: 'history', 'aria-label': 'Score history' }),
      pad: S.input === 'keys' ? makeKeys(throwDart) : makeBoard(throwDart) };
    const swap = h('button', { class: 'link', onclick: () => { S.input = S.input === 'keys' ? 'board' : 'keys'; save(); render(); } },
      S.input === 'keys' ? 'Use board' : 'Use keys');
    return h('div', {}, h('div', { class: 'game ' + c.type },
      h('header', { class: 'game-head' },
        h('button', { class: 'link', onclick: () => go('play') }, 'Leave'),
        h('h1', {}, gameTitle(c), detail && h('small', {}, detail)),
        h('button', { class: 'link', onclick: () => showRules(c.type) }, 'Rules')),
      ui.board,
      h('div', { class: 'throwing' },
        h('div', { class: 'strip' }, ui.hint, swap),
        h('div', { class: 'strip' }, ui.visit, h('button', { class: 'btn quiet', onclick: () => throwDart([0, 1]) }, 'Miss'), ui.undo),
        h('div', { class: 'pad-wrap' }, ui.pad))), ui.history);
  }

  function resultScreen(s) {
    const c = S.game.cfg, solo = c.players.length === 1, w = nameOf(c.players[s.winner]);
    const cols = c.type === 'x01' ? [['Average', p => average(p).toFixed(1)], ['Best visit', p => p.high], ['Best finish', p => p.bestOut || 'None'], ['180s', p => p.n180]]
      : c.type === 'cricket' ? [c.variant !== 'none' && ['Points', p => p.score], ['Marks per visit', p => (p.darts ? p.markCount / p.darts * 3 : 0).toFixed(1)]].filter(Boolean)
      : [['Reached', (p, i) => i === s.winner ? 'Done' : p.target === E.CLOCK_BULL ? 'Bull' : p.target]];
    if (c.legs > 1) cols.unshift(['Legs', p => p.legs]);
    cols.push(['Darts', p => p.darts]);
    const order = [...c.players.slice(1), c.players[0]].map(p => ({ id: p.id, name: nameOf(p) }));
    return h('div', { class: 'page result' },
      h('h1', {}, solo ? w + ' finished in ' + plural(s.players[0].darts, 'dart') : w + ' wins'),
      h('p', {}, [gameTitle(c), gameDetail(c)].filter(Boolean).join(', ')),
      h('div', { class: 'table-wrap' }, h('table', { class: 'stats' },
        h('thead', {}, h('tr', {}, h('td', {}), c.players.map((p, i) => h('th', { scope: 'col', class: i === s.winner ? 'win' : null }, nameOf(p))))),
        h('tbody', {}, cols.map(([label, f]) => h('tr', {}, h('th', { scope: 'row' }, label), s.players.map((p, i) => h('td', {}, String(f(p, i))))))))),
      h('button', { class: 'btn main wide', onclick: () => startGame({ ...c, players: order }) }, 'Play again'),
      !solo && h('p', { class: 'note' }, nameOf(order[0]) + ' throws first next time.'),
      h('button', { class: 'btn quiet wide', onclick: () => go('play') }, 'Change game or players'),
      h('button', { class: 'btn quiet wide', onclick: undo }, 'Undo last dart'),
      h('section', { class: 'history' }, history(s)));
  }

  /* ---------- play (setup) screen ---------- */
  let draft = '';
  function choice(label, options, current, set) {
    return h('div', { class: 'opt', role: 'group', 'aria-label': label }, h('span', {}, label),
      h('div', { class: 'seg-ctl' }, options.map(([v, text]) =>
        h('button', { 'aria-pressed': String(v === current), onclick: () => { set(v); save(); render(); } }, text))));
  }
  function addForm(after) {
    const input = h('input', { type: 'text', id: 'new-name', placeholder: 'Add a player', 'aria-label': 'New player name', maxlength: NAME_MAX,
      autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'done', value: draft, oninput: e => { draft = e.target.value; } });
    return h('form', { class: 'add', onsubmit: e => {
      e.preventDefault();
      const p = addPlayer(input.value);
      if (!p) { input.focus(); return; }
      draft = '';
      after(p); save(); render();
      $('#new-name').focus();
    } }, input, h('button', { class: 'btn quiet' }, 'Add'));
  }

  function playScreen() {
    const o = S.setup, set = k => v => { o[k] = v; }, s = live();
    const toggle = id => {
      if (S.lineup.includes(id)) S.lineup = S.lineup.filter(x => x !== id);
      else if (S.lineup.length >= MAX_PLAYERS) return toast('A game takes up to ' + MAX_PLAYERS + ' players.', 2400);
      else S.lineup.push(id);
      save(); render();
    };
    const pick = (v, text, cls) => h('button', { class: 'pick ' + cls, 'aria-pressed': String(o.game === v),
      onclick: () => { o.game = v; save(); render(); } }, text);
    const shuffle = () => {
      const a = S.lineup;
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      save(); render();
      toast(playerById(a[0]).name + ' throws first');
    };
    return h('div', { class: 'page play' },
      h('header', { class: 'top' }, h('h1', {}, 'Chalker'), makeBoard(null)),
      s && !s.over && h('button', { class: 'resume', onclick: () => go('game') },
        h('b', {}, 'Resume ' + gameTitle(S.game.cfg)),
        h('span', {}, S.game.cfg.players.map((p, i) => nameOf(p) + (S.game.cfg.type === 'x01' ? ' ' + s.players[i].score : '')).join(', '))),
      h('section', {}, h('h2', {}, 'Game'),
        h('div', { class: 'picks' }, pick('301', '301', 'big'), pick('501', '501', 'big'), pick('701', '701', 'big'),
          pick('cricket', 'Cricket', 'word'), pick('clock', 'Around the clock', 'word')),
        o.game === 'cricket' ? choice('Scoring', [['standard', 'Standard'], ['cutthroat', 'Cut-throat'], ['none', 'No points']], o.variant, set('variant'))
          : o.game === 'clock' ? choice('Doubles and trebles', [[false, 'Move one'], [true, 'Skip ahead']], o.skip, set('skip'))
          : [choice('Start', [[false, 'Straight in'], [true, 'Double in']], o.doubleIn, set('doubleIn')),
             choice('Finish', [['double', 'Double out'], ['straight', 'Any out']], o.out, set('out'))],
        choice('Legs to win', [1, 2, 3, 4, 5].map(n => [n, String(n)]), o.legs, set('legs'))),
      h('section', {},
        h('div', { class: 'row' }, h('h2', {}, 'Players'), S.lineup.length > 1 && h('button', { class: 'link', onclick: shuffle }, 'Shuffle order')),
        h('p', { class: 'note' }, S.players.length ? 'Tap names in throwing order.' : 'Add the first player. Names are saved for next time.'),
        S.players.length > 0 && h('div', { class: 'chips' }, S.players.map(p => {
          const i = S.lineup.indexOf(p.id);
          return h('button', { class: 'chip', 'aria-pressed': String(i >= 0), onclick: () => toggle(p.id) }, i >= 0 && h('i', {}, String(i + 1)), p.name);
        })),
        addForm(p => { if (S.lineup.length < MAX_PLAYERS) S.lineup.push(p.id); })),
      h('div', { class: 'start' }, h('button', { class: 'btn main wide', onclick: startFromSetup },
        'Start ' + ({ cricket: 'cricket', clock: 'around the clock' }[o.game] || o.game))),
      installNote());
  }

  /* ---------- players and rules screens ---------- */
  function playersScreen() {
    const sorted = [...S.players].sort((a, b) => a.name.localeCompare(b.name));
    return h('div', { class: 'page' }, h('h1', {}, 'Players'),
      addForm(p => toast(p.name + ' saved')),
      !sorted.length && h('p', { class: 'empty' }, 'No saved players yet. Names you add here are ready to pick for every game.'),
      h('ul', { class: 'people' }, sorted.map(p => {
        const t = statsFor(p.id), bits = [];
        if (t.games) bits.push('Won ' + t.wins + ' of ' + t.games);
        if (t.darts) bits.push('Average ' + (t.points / t.darts * 3).toFixed(1));
        if (t.bestOut) bits.push('Best finish ' + t.bestOut);
        if (t.n180) bits.push('180s: ' + t.n180);
        if (t.cricketDarts) bits.push((t.marks / t.cricketDarts * 3).toFixed(1) + ' cricket marks per visit');
        return h('li', {}, h('div', {}, h('b', {}, p.name), h('span', {}, bits.join(', ') || 'No finished games yet')),
          h('button', { class: 'link', 'aria-label': 'Rename ' + p.name, onclick: () => renamePlayer(p) }, 'Rename'),
          h('button', { class: 'link', 'aria-label': 'Delete ' + p.name, onclick: () => deletePlayer(p) }, 'Delete'));
      })),
      S.history.length > 0 && h('section', {}, h('h2', {}, 'Recent games'),
        h('ul', { class: 'people' }, S.history.slice(0, 10).map(r => {
          const others = r.players.filter((_, i) => i !== r.winner).map(nameOf).join(', ');
          return h('li', {}, h('div', {}, h('b', {}, r.title),
            h('span', {}, nameOf(r.players[r.winner]) + (others ? ' beat ' + others : ' finished in ' + plural(r.players[0].darts, 'dart')))),
            h('time', {}, new Date(r.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })));
        }))));
  }

  const ruleBody = r => r.parts.map(([title, lines]) => [h('h3', {}, title), h('ul', {}, lines.map(l => h('li', {}, l)))]);
  function rulesScreen() {
    return h('div', { class: 'page rules' }, h('h1', {}, 'Rules'),
      RULES.map((r, i) => h('details', { open: i === 0 }, h('summary', {}, r.title), ruleBody(r))));
  }
  function showRules(type) {
    const r = RULES.find(x => x.id === type);
    dialog(close => [h('h2', {}, r.title), h('div', { class: 'rules scroll', tabindex: '0' }, ruleBody(r)),
      h('div', { class: 'dialog-actions' }, h('button', { class: 'btn main', onclick: () => close() }, 'Back to game'))]);
  }

  /* ---------- installing on a phone ---------- */
  let installEvent = null;
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e;
    if (route() === 'play' && !(document.activeElement && document.activeElement.id === 'new-name')) render(); });
  window.addEventListener('appinstalled', () => { installEvent = null; if (route() === 'play') render(); });
  function installNote() {
    if (installed()) return null;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (installEvent) return h('section', { class: 'install' }, h('p', {}, 'Keep Chalker on your home screen. It works without a connection.'),
      h('button', { class: 'btn quiet', onclick: async () => {
        const e = installEvent; installEvent = null;
        try { await e.prompt(); } catch { /* the browser withdrew the offer */ }
        render();
      } }, 'Install'));
    return h('section', { class: 'install' }, h('p', {}, ios
      ? 'To install: tap Share in Safari, then Add to Home Screen. Do this before adding names, because the installed app keeps its own list.'
      : 'To install: open your browser menu and choose Install app or Add to home screen.'));
  }

  /* ---------- navigation ---------- */
  const SCREENS = { play: playScreen, players: playersScreen, rules: rulesScreen, game: gameScreen };
  function route() {
    const r = location.hash.slice(1);
    if (r === 'game' && !S.game) return 'play';
    return Object.hasOwn(SCREENS, r) ? r : 'play';
  }
  function go(r) { if (location.hash === '#' + r) { render(); scrollTo(0, 0); } else location.hash = r; }
  function render() {
    const r = route();
    ui = null;
    const inPlay = r === 'game' && !live().over;
    document.body.classList.toggle('playing', inPlay);
    $('#screen').replaceChildren(SCREENS[r]());
    if (ui) updateGame();
    document.querySelectorAll('#tabs a').forEach(a => {
      if (a.hash === '#' + (r === 'game' ? 'play' : r)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    keepAwake(inPlay);
  }
  window.addEventListener('hashchange', () => {
    document.querySelectorAll('dialog').forEach(d => d.dispatchEvent(new Event('cancel')));
    clearToast(); render(); scrollTo(0, 0);
  });

  /* Keep the screen on during a game, where the phone allows it */
  let lock = null, wantLock = false;
  async function keepAwake(on) {
    wantLock = on;
    if (!('wakeLock' in navigator)) return;
    try {
      if (on && !lock && document.visibilityState === 'visible') {
        const l = await navigator.wakeLock.request('screen');
        if (!wantLock || lock) { l.release(); return; }
        lock = l;
        l.addEventListener('release', () => { if (lock === l) lock = null; });
      } else if (!on && lock) { const l = lock; lock = null; await l.release(); }
    } catch { /* low battery mode and similar: carry on without it */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && wantLock) keepAwake(true); });

  // Another tab changed the data: pick it up rather than overwrite it
  window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) { S = load(); render(); } });

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  render();
})();
