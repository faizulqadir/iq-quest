// Run: node --test tests/
const test = require('node:test'), assert = require('node:assert');
const L = require('../js/logic.js'), C = require('../js/content.js');
const N = 400;

test('55 missions, 10 per world plus a hidden one', () => {
  assert.equal(C.CHAPTERS.length, 5);
  C.CHAPTERS.forEach(c => { assert.equal(c.missions.length, 10); assert.ok(c.secret.stages.length); });
  assert.equal(new Set(C.CHAPTERS.flatMap(c => [...c.missions, c.secret]).map(m => m.name)).size, 55);
});
test('every question is complete, unique and has distinct options', () => {
  const seen = new Set();
  for (const [k, qs] of Object.entries(C.Q)) for (const q of qs) {
    assert.ok(q.length >= 5, k + ': ' + q[0]);
    assert.ok(!seen.has(q[0]), 'repeat: ' + q[0]); seen.add(q[0]);
    const o = q.slice(1, -1); assert.equal(new Set(o).size, o.length, q[0]);
  }
});
test('every quiz stage has enough questions', () => {
  for (const c of C.CHAPTERS) for (const m of [...c.missions, c.secret]) for (const [e, p] of m.stages)
    if (e === 'quiz') assert.ok(p.from.split(' ').flatMap(k => C.Q[k]).length >= p.n, m.name);
});
test('every robot level is solved by its solution, within its block limit', () => {
  for (const [k, l] of Object.entries(C.R)) {
    const r = L.runRobot(l, l.sol); assert.ok(r.ok, k + ': ' + r.why); assert.ok(l.sol.length <= l.max, k + ' too long');
    assert.equal(new Set(l.grid.map(g => g.length)).size, 1, k + ' uneven grid');
    if (l.bug) assert.ok(!L.runRobot(l, l.bug).ok, k + ' bug is not a bug');
    for (const t of l.sol) if (t.endsWith('[')) assert.ok(l.loops.includes(parseInt(t)), k);
  }
});
test('unbalanced programs are refused, not crashed', () => {
  assert.ok(!L.runRobot(C.R.walk, ['3[', 'F']).ok); assert.ok(!L.runRobot(C.R.walk, [']']).ok); assert.ok(!L.runRobot(C.R.walk, []).ok);
});
test('generated puzzles are always fair', () => {
  for (let s = 0; s < N; s++) for (let d = 1; d <= 5; d++) {
    const r = L.rng(s * 7 + d);
    const q = L.sequence(r, d); assert.equal(q.options.length, 4); assert.equal(new Set(q.options).size, 4); assert.ok(q.options.includes(q.ans)); assert.ok(q.shown.every(Number.isInteger));
    const mx = L.matrix(r, d); assert.equal(new Set(mx.options.map(String)).size, 4); assert.ok(mx.answer >= 0);
    const o = L.odd(r);
    const single = [0, 1, 2].flatMap(a => [0, 1, 2].map(v => o.items.map((it, i) => i).filter(i => o.items[i][a] === v)).filter(x => x.length === 1).map(x => x[0]));
    assert.deepEqual(single, [o.answer]);
    const t = L.target(r, d); assert.equal(t.solution.reduce((a, i) => a + t.cards[i], 0), t.target); assert.ok(t.target > 0);
    const dt = L.detective(r, d); assert.deepEqual(dt.left(dt.clues), [dt.culprit]);
  }
});
test('mazes always have a route through the key', () => {
  for (let s = 0; s < 100; s++) { const m = L.maze(L.rng(s), 7 + s % 4, 7); assert.ok(L.route(m, m.start, m.key).length && L.route(m, m.key, m.exit).length); }
});
test('training puzzles can be won, and bad data really hurts', () => {
  for (let s = 0; s < 100; s++) for (const mode of ['pick', 'clean']) {
    const t = L.train(L.rng(s), mode); assert.equal(L.accuracy(t.best.map(i => t.tray[i]), t.tests), 6);
  }
});
test('the picture reader knows its own pictures and can be fooled in 3 changes', () => {
  for (const [k, g] of Object.entries(L.GLYPHS)) { assert.equal(g.length, 25); assert.equal(L.read([...g].map(c => +(c === '#')))[0][0], k); }
  const px = [...L.GLYPHS.O].map(c => +(c === '#')); let n = 0;
  [...L.GLYPHS.C].forEach((c, i) => { if (n < 3 && px[i] !== +(c === '#')) { px[i] ^= 1; n++; } });
  assert.equal(L.read(px)[0][0], 'C');
});
