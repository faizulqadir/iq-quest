// Pure puzzle logic: no DOM, so Node can test it.
const Logic = {
  // Seeded random, so a daily challenge is the same for everyone on that day.
  rng(seed) {
    let a = seed >>> 0;
    const next = () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const r = {
      next,
      int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
      pick: a => a[Math.floor(next() * a.length)],
      shuffle: arr => {
        const o = arr.slice();
        for (let i = o.length - 1; i > 0; i--) {
          const j = Math.floor(next() * (i + 1));
          [o[i], o[j]] = [o[j], o[i]];
        }
        return o;
      },
    };
    return r;
  },

  // ---- Number sequences ----
  sequence(r, d) {
    const kinds = ['add', 'sub', 'mul', 'alt', 'grow', 'square', 'fib'].slice(0, Math.min(7, 2 + d));
    const k = r.pick(kinds);
    const s = [];
    let why;
    if (k === 'add') { const a = r.int(1, 12), n = r.int(2, 4 + d * 2); for (let i = 0; i < 6; i++) s.push(a + n * i); why = `Add ${n} each time.`; }
    if (k === 'sub') { const n = r.int(2, 3 + d), a = n * 6 + r.int(1, 20); for (let i = 0; i < 6; i++) s.push(a - n * i); why = `Take away ${n} each time.`; }
    if (k === 'mul') { const n = r.int(2, 3), a = r.int(1, 4); for (let i = 0; i < 6; i++) s.push(a * n ** i); why = `Multiply by ${n} each time.`; }
    if (k === 'alt') { const a = r.int(1, 9), p = r.int(3, 8), m = r.int(1, 2); let v = a; for (let i = 0; i < 6; i++) { s.push(v); v += i % 2 ? -m : p; } why = `Add ${p}, then take away ${m}, and repeat.`; }
    if (k === 'grow') { let v = r.int(1, 8); const b = r.int(1, 3); for (let i = 0; i < 6; i++) { s.push(v); v += b + i; } why = `The jump gets 1 bigger every time, starting from ${b}.`; }
    if (k === 'square') { const a = r.int(1, 4); for (let i = 0; i < 6; i++) s.push((a + i) ** 2); why = `Square numbers: ${a}×${a}, ${a + 1}×${a + 1}, ${a + 2}×${a + 2} and so on.`; }
    if (k === 'fib') { let x = r.int(1, 3), y = r.int(2, 5); for (let i = 0; i < 6; i++) { s.push(x); [x, y] = [y, x + y]; } why = 'Each number is the sum of the two before it.'; }
    const ans = s[5], step = Math.max(1, Math.abs(s[5] - s[4]));
    const wrong = new Set();
    for (const w of r.shuffle([ans + 1, ans - 1, ans + 2, ans + step, ans - step, ans + 10])) if (w !== ans && w >= 0 && wrong.size < 3) wrong.add(w);
    return { shown: s.slice(0, 5), ans, options: r.shuffle([ans, ...wrong]), why };
  },

  // ---- Picture grid: each of shape, count and fill follows a rule across rows or columns ----
  matrix(r, d) {
    const rule = () => r.pick(d < 2 ? ['row', 'col'] : ['row', 'col', 'diag', 'diag']);
    const perm = () => r.shuffle([0, 1, 2]);
    const rules = [rule(), rule(), rule()];
    if (!rules.includes('col') && !rules.includes('diag')) rules[1] = 'col';
    if (!rules.includes('row') && !rules.includes('diag')) rules[0] = 'row';
    const ps = [perm(), perm(), perm()];
    const at = (a, x, y) => ps[a][rules[a] === 'row' ? y : rules[a] === 'col' ? x : (x + y) % 3];
    const cell = (x, y) => [0, 1, 2].map(a => at(a, x, y));
    const cells = [];
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) cells.push(cell(x, y));
    const ans = cells[8], opts = [ans], seen = new Set([ans.join()]);
    while (opts.length < 4) {
      const o = ans.slice(); o[r.int(0, 2)] = r.int(0, 2);
      if (r.next() < .3) o[r.int(0, 2)] = r.int(0, 2);
      if (!seen.has(o.join())) { seen.add(o.join()); opts.push(o); }
    }
    const names = ['shape', 'number of shapes', 'fill'], how = { row: 'stays the same along a row', col: 'stays the same down a column', diag: 'appears once in every row and column' };
    const options = r.shuffle(opts);
    return { cells: cells.slice(0, 8), options, answer: options.indexOf(ans), why: names.map((n, i) => `The ${n} ${how[rules[i]]}.`).join(' ') };
  },

  // ---- Odd one out: five share one trait. Every other trait value appears twice, so only one answer fits ----
  odd(r) {
    const key = r.int(0, 2), common = r.int(0, 2), other = (common + r.int(1, 2)) % 3, oddAt = r.int(0, 5);
    const cols = [0, 1, 2].map(a => a === key ? null : r.shuffle([0, 0, 1, 1, 2, 2]));
    const items = Array.from({ length: 6 }, (_, i) => [0, 1, 2].map(a => a === key ? (i === oddAt ? other : common) : cols[a][i]));
    return { items, answer: oddAt, why: `The other five all have the same ${['shape', 'number of shapes', 'fill'][key]}.` };
  },

  // ---- Mirror picture ----
  mirror(r, d) {
    const n = d < 3 ? 3 : 4, rows = d < 2 ? 4 : 5;
    const left = Array.from({ length: rows }, () => Array.from({ length: n }, () => r.next() < .45 ? 1 : 0));
    if (left.flat().every(v => !v)) left[0][0] = 1;
    return { n, rows, left, right: left.map(a => a.slice().reverse()) };
  },

  // ---- Number cards that add to a target ----
  target(r, d) {
    const n = 5 + Math.min(2, Math.floor(d / 2)), hi = 6 + d * 3;
    const cards = Array.from({ length: n }, () => r.int(1, hi));
    if (d > 3) cards[0] = -r.int(1, 5);
    const pick = r.shuffle(cards.map((_, i) => i)).slice(0, d > 2 ? 4 : 3);
    let sum = pick.reduce((a, i) => a + cards[i], 0);
    if (sum <= 0) { cards[pick[0]] += 12; sum += 12; }
    return { cards, target: sum, solution: pick };
  },

  // ---- Maze with a key ----
  maze(r, w, h) {
    const open = Array.from({ length: h }, () => Array.from({ length: w }, () => [0, 0, 0, 0])); // N E S W
    const D = Logic.DIRS, seen = new Set(['0,0']), st = [[0, 0]];
    while (st.length) {
      const [x, y] = st[st.length - 1];
      const go = r.shuffle([0, 1, 2, 3]).find(k => { const X = x + D[k][0], Y = y + D[k][1]; return X >= 0 && Y >= 0 && X < w && Y < h && !seen.has(X + ',' + Y); });
      if (go === undefined) { st.pop(); continue; }
      const X = x + D[go][0], Y = y + D[go][1];
      open[y][x][go] = 1; open[Y][X][(go + 2) % 4] = 1; seen.add(X + ',' + Y); st.push([X, Y]);
    }
    // A few extra openings make real choices between routes.
    for (let i = 0; i < Math.floor(w * h / 12); i++) {
      const x = r.int(0, w - 2), y = r.int(0, h - 1); open[y][x][1] = 1; open[y][x + 1][3] = 1;
    }
    const m = { w, h, open, start: [0, 0], exit: [w - 1, h - 1], key: r.next() < .5 ? [w - 1, 0] : [0, h - 1] };
    m.best = Logic.route(m, m.start, m.key).length + Logic.route(m, m.key, m.exit).length;
    return m;
  },
  DIRS: [[0, -1], [1, 0], [0, 1], [-1, 0]],
  route(m, a, b) {
    const q = [a], from = { [a]: null };
    while (q.length) {
      const c = q.shift();
      if (c[0] === b[0] && c[1] === b[1]) break;
      m.open[c[1]][c[0]].forEach((o, k) => {
        const n = [c[0] + Logic.DIRS[k][0], c[1] + Logic.DIRS[k][1]];
        if (o && !(n in from)) { from[n] = [c, k]; q.push(n); }
      });
    }
    const path = [];
    for (let c = b; from[c]; c = from[c][0]) path.unshift(from[c][1]);
    return path;
  },

  // ---- Robot programs. Tokens: F L R, "4[" ... "]", ?R / ?L = if the way ahead is blocked, turn ----
  runRobot(level, tokens) {
    const g = level.grid, H = g.length, W = g[0].length;
    let x, y, dir = 1, budget = 400;
    const gems = new Set();
    g.forEach((row, j) => [...row].forEach((c, i) => { if (c === 'S') { x = i; y = j; } if (c === '*') gems.add(i + ',' + j); }));
    const total = gems.size, steps = [];
    const free = (i, j) => i >= 0 && j >= 0 && i < W && j < H && g[j][i] !== '#';
    let depth = 0;
    for (const t of tokens) { if (t.endsWith('[')) depth++; if (t === ']') depth--; if (depth < 0) return { ok: false, steps, why: 'There is an End with no Repeat before it.' }; }
    if (depth) return { ok: false, steps, why: 'A Repeat has no End. Add one to close it.' };
    let state = null;
    const exec = (from, to) => {
      for (let i = from; i < to && !state; i++) {
        const t = tokens[i];
        if (--budget < 0) { state = 'long'; return; }
        const [dx, dy] = Logic.DIRS[dir];
        if (t.endsWith('[')) {
          let dep = 1, j = i;
          while (dep) { j++; if (tokens[j].endsWith('[')) dep++; if (tokens[j] === ']') dep--; }
          for (let k = 0; k < parseInt(t); k++) { if (state) return; exec(i + 1, j); }
          i = j; continue;
        }
        if (t === 'L') dir = (dir + 3) % 4;
        if (t === 'R') dir = (dir + 1) % 4;
        if (t === '?R' && !free(x + dx, y + dy)) dir = (dir + 1) % 4;
        if (t === '?L' && !free(x + dx, y + dy)) dir = (dir + 3) % 4;
        if (t === 'F') {
          if (!free(x + dx, y + dy)) { steps.push({ x, y, dir, at: i, bump: true }); state = 'bump'; return; }
          x += dx; y += dy; gems.delete(x + ',' + y);
        }
        steps.push({ x, y, dir, at: i, gems: total - gems.size });
        if (g[y][x] === 'G' && !gems.size) { state = 'ok'; return; }
      }
    };
    exec(0, tokens.length);
    const why = state === 'bump' ? 'BYTE bumped into a wall. Look at the last step that ran.'
      : gems.size ? 'BYTE still has data gems to collect.' : 'BYTE stopped before reaching the flag.';
    return { ok: state === 'ok', steps, why };
  },

  // ---- Detective: enough true clues to leave exactly one suspect ----
  TRAITS: { color: ['blue', 'orange', 'pink', 'green'], hat: ['none', 'cap', 'crown', 'wizard'], eyes: ['round', 'square', 'visor'] },
  detective(r, d) {
    const T = Logic.TRAITS, keys = Object.keys(T), n = d < 3 ? 6 : 8, seen = new Set(), sus = [];
    while (sus.length < n) {
      const s = {}; keys.forEach(k => s[k] = r.pick(T[k]));
      const id = Object.values(s).join(); if (!seen.has(id)) { seen.add(id); sus.push(s); }
    }
    const culprit = r.int(0, n - 1), c = sus[culprit];
    const pool = [];
    keys.forEach(k => { pool.push({ k, v: c[k], is: true }); T[k].forEach(v => { if (v !== c[k]) pool.push({ k, v, is: false }); }); });
    const left = cl => sus.map((s, i) => i).filter(i => cl.every(q => (sus[i][q.k] === q.v) === q.is));
    // Prefer "is not" clues when harder.
    let clues = [];
    for (const q of r.shuffle(pool).sort((a, b) => d > 2 ? a.is - b.is : 0)) {
      if (left(clues).length === 1) break;
      if (left([...clues, q]).length < left(clues).length) clues.push(q);
    }
    for (const q of clues.slice()) { const t = clues.filter(z => z !== q); if (left(t).length === 1) clues = t; }
    const say = q => q.k === 'color' ? `The culprit ${q.is ? 'is' : 'is not'} ${q.v}.`
      : q.k === 'eyes' ? `The culprit ${q.is ? 'has' : 'does not have'} ${q.v === 'visor' ? 'a visor' : q.v + ' eyes'}.`
      : q.v === 'none' ? (q.is ? 'The culprit wears nothing on their head.' : 'The culprit wears something on their head.')
      : `The culprit ${q.is ? 'wears' : 'does not wear'} a ${q.v === 'wizard' ? 'wizard hat' : q.v}.`;
    return { suspects: sus, culprit, clues, text: clues.map(say), left };
  },

  // ---- Put names in order from comparison clues ----
  chain(r, d) {
    const names = r.shuffle(['Pixel', 'Bolt', 'Nova', 'Chip', 'Echo', 'Dot']).slice(0, d < 3 ? 4 : 5);
    const [more, less, ask] = r.pick([['faster', 'slower', 'fastest to slowest'], ['taller', 'shorter', 'tallest to shortest'], ['older', 'younger', 'oldest to youngest']]);
    const clues = [];
    for (let i = 0; i < names.length - 1; i++) clues.push(r.next() < .5 ? `${names[i]} is ${more} than ${names[i + 1]}.` : `${names[i + 1]} is ${less} than ${names[i]}.`);
    return { items: names, clues: r.shuffle(clues), ask: `Line the robots up from ${ask}.` };
  },

  // ---- A real, tiny learning method: nearest neighbour on two features ----
  nearest(examples, p) {
    let best = null, bd = 9;
    for (const e of examples) { const dd = Math.hypot(e.a - p.a, e.b - p.b); if (dd < bd) { bd = dd; best = e; } }
    return best;
  },
  accuracy: (ex, tests) => tests.filter(t => (Logic.nearest(ex, t) || {}).label === t.label).length,
  train(r, mode) {
    for (;;) {
      const mk = label => {
        const c = label ? [.72, .3] : [.3, .7], j = () => (r.next() + r.next() - 1) * .3;
        return { label, a: Math.min(1, Math.max(0, c[0] + j())), b: Math.min(1, Math.max(0, c[1] + j())) };
      };
      const tray = r.shuffle([0, 0, 0, 0, 1, 1, 1, 1].map(mk)), tests = r.shuffle([0, 0, 0, 1, 1, 1].map(mk));
      if (mode === 'clean') {
        const bad = [r.pick(tray.filter(t => !t.label)), r.pick(tray.filter(t => t.label))];
        bad.forEach(b => { b.wrong = true; b.shown = 1 - b.label; });
        const good = tray.filter(t => !t.wrong), dirty = tray.map(t => ({ ...t, label: t.wrong ? t.shown : t.label }));
        // Mislabelled ones must be clearly wrong, and removing them must clearly help.
        if (bad.some(b => (b.a - b.b) * (b.label ? 1 : -1) < .25)) continue;
        if (Logic.accuracy(good, tests) === 6 && Logic.accuracy(dirty, tests) < 6) return { tray, tests, best: tray.map((t, i) => i).filter(i => !tray[i].wrong) };
        continue;
      }
      const combos = [];
      for (let m = 0; m < 256; m++) { const ix = [...Array(8).keys()].filter(i => m >> i & 1); if (ix.length === 4) combos.push(ix); }
      const best = combos.find(ix => ix.filter(i => tray[i].label).length === 2 && Logic.accuracy(ix.map(i => tray[i]), tests) === 6);
      if (best) return { tray, tests, best };
    }
  },

  // ---- 5x5 picture reader: compares pixels with stored pictures ----
  GLYPHS: {
    O: '.###.#...##...##...#.###.', C: '.#####....#....#.....####',
    T: '#####..#....#....#....#..', X: '#...#.#.#...#...#.#.#...#',
  },
  read(px) {
    return Object.entries(Logic.GLYPHS).map(([k, g]) => [k, [...g].filter((c, i) => (c === '#') === !!px[i]).length / 25]).sort((a, b) => b[1] - a[1]);
  },
};
if (typeof module !== 'undefined') module.exports = Logic;
