// The 15 mini-games. Each is (board, settings, ctx) => auto, where auto() returns the next correct
// thing to tap. The hint button and the test bot both use it.
// ctx: r random, d difficulty 1-5, right(), miss(text, free), say(text, mood), next(why, fn), done(why), wait(ms, fn), key(fn)
const h = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e[k] = v;
    else if (k === 'class') e.className = v; else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter(k => k != null)); if (tag === 'button') e.type = 'button';
  return e;
};
const Games = (() => {
  // Shared "pick one" round: a wrong pick is explained away and can be tried again.
  function pickOne(el, ctx, { ask, top, options, answer, why, cls = '' }, next) {
    let over = false;
    const btns = options.map((o, i) => h('button', { class: 'opt', onclick: () => {
      if (over) return;
      if (i === answer) { over = true; btns[i].classList.add('ok'); ctx.right(); ctx.next(why, next); }
      else { btns[i].disabled = true; btns[i].classList.add('no'); ctx.miss('Not that one. Have another look.'); }
    } }, o));
    el.replaceChildren(h('p', { class: 'ask' }, ask), top || '', h('div', { class: 'opts ' + cls }, btns));
    return () => btns[answer];
  }
  // Runs n rounds, each made by make(i).
  function rounds(el, ctx, n, make) {
    let auto; const go = i => { if (i >= n) return ctx.done(); ctx.round(i, n); auto = make(i, () => go(i + 1)); };
    go(0); return () => auto();
  }
  const svgOpt = (html, label) => { const s = h('span', { class: 'pic', html }); s.append(h('span', { class: 'sr' }, label)); return s; };
  const tileName = ([s, n, f]) => `${n + 1} ${['solid', 'empty', 'striped'][f]} ${['circle', 'square', 'triangle'][s]}${n ? 's' : ''}`;

  const G = {
    quiz(el, p, ctx) {
      const qs = ctx.r.shuffle(p.from.split(' ').flatMap(k => Q[k])).slice(0, p.n);
      return rounds(el, ctx, qs.length, (i, nx) => {
        const q = qs[i], opts = ctx.r.shuffle(q.slice(1, -1));
        return pickOne(el, ctx, { ask: q[0], options: opts, answer: opts.indexOf(q[1]), why: q[q.length - 1], cls: 'long' }, nx);
      });
    },
    seq(el, p, ctx) {
      return rounds(el, ctx, p.n, (i, nx) => {
        const s = Logic.sequence(ctx.r, Math.min(5, ctx.d + (i > 1)));
        return pickOne(el, ctx, { ask: 'What number comes next?', top: h('div', { class: 'seq' }, s.shown.map(v => h('b', {}, v)), h('b', { class: 'q' }, '?')), options: s.options.map(String), answer: s.options.indexOf(s.ans), why: s.why, cls: 'four' }, nx);
      });
    },
    matrix(el, p, ctx) {
      return rounds(el, ctx, p.n, (i, nx) => {
        const x = Logic.matrix(ctx.r, ctx.d);
        return pickOne(el, ctx, { ask: 'Which tile completes the grid?', top: h('div', { class: 'matrix' }, x.cells.map(c => svgOpt(Art.tile(c), tileName(c))), h('span', { class: 'pic q' }, '?')), options: x.options.map(o => svgOpt(Art.tile(o), tileName(o))), answer: x.answer, why: x.why, cls: 'four pics' }, nx);
      });
    },
    odd(el, p, ctx) {
      return rounds(el, ctx, p.n, (i, nx) => {
        const x = Logic.odd(ctx.r);
        return pickOne(el, ctx, { ask: 'Five of these share something. Which one does not?', options: x.items.map(o => svgOpt(Art.tile(o), tileName(o))), answer: x.answer, why: x.why, cls: 'three pics' }, nx);
      });
    },
    memory(el, p, ctx) {
      const pairs = p.set ? PAIR[p.set] : Array.from({ length: p.pairs }, (_, i) => [i, i]);
      const cards = ctx.r.shuffle(pairs.flatMap(([a, b], i) => [{ i, v: a }, { i, v: b }]));
      let open = [], left = pairs.length, bad = 0, lock = false;
      const show = (c, on) => { c.b.classList.toggle('open', on); c.b.setAttribute('aria-label', on ? (p.set ? c.v : 'Picture ' + (c.i + 1)) : 'Hidden card'); c.b.replaceChildren(on ? (p.set ? c.v : h('span', { class: 'pic', html: Art.glyph(c.i) })) : ''); };
      cards.forEach(c => { c.b = h('button', { class: 'card', 'aria-label': 'Hidden card', onclick: () => {
        if (lock || c.done || open.includes(c)) return;
        show(c, true); open.push(c); Sound.play('flip');
        if (open.length < 2) return;
        const [a, b] = open; open = [];
        if (a.i === b.i) { a.done = b.done = true; a.b.classList.add('ok'); b.b.classList.add('ok'); ctx.right(true); if (!--left) ctx.done('You found every pair.'); }
        else { lock = true; bad++; if (bad > pairs.length && bad % 3 === 0) ctx.miss('Try to picture where each card was.'); ctx.wait(800, () => { show(a, false); show(b, false); lock = false; }); }
      } }); });
      el.replaceChildren(h('p', { class: 'ask' }, p.set === 'capital' ? 'Match each country with its capital.' : p.set ? 'Match each word with its meaning.' : 'Find the matching pairs.'), h('div', { class: 'cards' + (p.set ? ' words' : '') }, cards.map(c => c.b)));
      return () => lock ? null : (open[0] ? cards.find(c => c !== open[0] && c.i === open[0].i) : cards.find(c => !c.done))?.b;
    },
    mirror(el, p, ctx) {
      return rounds(el, ctx, p.n, (i, nx) => {
        const x = Logic.mirror(ctx.r, ctx.d), my = x.right.map(a => a.map(() => 0)), cells = [];
        let over = false;
        const grid = h('div', { class: 'mirror', style: `--n:${x.n * 2}` }, x.left.flatMap((row, y) => [
          ...row.map(v => h('i', { class: v ? 'on' : '' })),
          ...my[y].map((_, k) => { const b = h('button', { 'aria-label': `Row ${y + 1}, square ${k + 1}`, 'aria-pressed': 'false', onclick: () => { if (over) return; my[y][k] ^= 1; b.classList.toggle('on', !!my[y][k]); b.setAttribute('aria-pressed', !!my[y][k]); Sound.play('tap'); } }); cells.push([b, y, k]); return b; }),
        ]));
        const check = h('button', { class: 'btn', onclick: () => {
          if (over) return; const n = cells.filter(([, y, k]) => my[y][k] !== x.right[y][k]).length;
          if (n) ctx.miss(`${n} ${n === 1 ? 'square is' : 'squares are'} not right yet.`); else { over = true; ctx.right(); ctx.next('Each side is a flipped copy of the other. That is called symmetry.', nx); }
        } }, 'Check');
        el.replaceChildren(h('p', { class: 'ask' }, 'Tap squares on the right so it mirrors the left.'), grid, h('div', { class: 'row' }, check));
        return () => cells.find(([, y, k]) => my[y][k] !== x.right[y][k])?.[0] || check;
      });
    },
    target(el, p, ctx) {
      return rounds(el, ctx, p.n, (i, nx) => {
        const x = Logic.target(ctx.r, ctx.d), on = new Set(); let over = false;
        const btns = x.cards.map((v, k) => h('button', { class: 'num', 'aria-pressed': 'false', onclick: () => { if (over) return; on.has(k) ? on.delete(k) : on.add(k); btns[k].classList.toggle('on', on.has(k)); btns[k].setAttribute('aria-pressed', on.has(k)); Sound.play('tap'); } }, String(v).replace('-', '−')));
        const check = h('button', { class: 'btn', onclick: () => {
          if (over) return; const c = [...on].map(k => x.cards[k]), s = c.reduce((a, b) => a + b, 0);
          if (!on.size) return ctx.say('Tap some cards first.', 'think');
          if (s !== x.target) return ctx.miss(`Those add up to ${s}. You need ${Math.abs(x.target - s)} ${s < x.target ? 'more' : 'less'}.`);
          over = true; ctx.right(); ctx.next(c.join(' + ').replace(/\+ -/g, '− ') + ` = ${s}`, nx);
        } }, 'Check');
        el.replaceChildren(h('p', { class: 'ask' }, 'Pick cards that add up to exactly'), h('div', { class: 'goal' }, x.target), h('div', { class: 'nums' }, btns), h('div', { class: 'row' }, check));
        return () => { const k = x.cards.findIndex((_, k) => on.has(k) !== x.solution.includes(k)); return k < 0 ? check : btns[k]; };
      });
    },
    maze(el, p, ctx) {
      const mz = Logic.maze(ctx.r, p.w, p.h); let pos = mz.start.slice(), got = false, steps = 0, over = false, sx, sy;
      const same = (a, b) => a[0] === b[0] && a[1] === b[1], cells = [];
      const grid = h('div', { class: 'maze', style: `--w:${p.w};--h:${p.h}`, role: 'img', 'aria-label': 'Maze' });
      for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const o = mz.open[y][x], c = h('i', { style: ['Top', 'Right', 'Bottom', 'Left'].map((s, k) => o[k] ? '' : `border-${s.toLowerCase()}-color:#1f3fae;`).join('') }); cells.push(c); grid.append(c); }
      const at = ([x, y]) => cells[y * p.w + x], me = h('div', { class: 'me', html: Art.byte({ ...ctx.look, head: true }) }); grid.append(me);
      at(mz.key).innerHTML = '<svg viewBox="0 0 40 40"><circle cx="14" cy="14" r="8" fill="none" stroke="#e0930a" stroke-width="5"/><path d="m20 20 13 13M27 27l5-5" stroke="#e0930a" stroke-width="5"/></svg>';
      at(mz.exit).innerHTML = '<svg viewBox="0 0 40 40"><path d="M8 36V14q12-18 24 0v22z" fill="#8f6bff"/><circle cx="26" cy="24" r="2.5" fill="#fff"/></svg>';
      const draw = () => { me.style.left = pos[0] / p.w * 100 + '%'; me.style.top = pos[1] / p.h * 100 + '%'; };
      const go = k => {
        if (over) return; if (!mz.open[pos[1]][pos[0]][k]) return Sound.play('bad');
        pos = [pos[0] + Logic.DIRS[k][0], pos[1] + Logic.DIRS[k][1]]; steps++; draw(); Sound.play('step');
        if (!got && same(pos, mz.key)) { got = true; at(mz.key).innerHTML = ''; ctx.right(); ctx.say('Got the key! Now find the door.', 'happy'); }
        if (same(pos, mz.exit)) { if (got) { over = true; ctx.right(); ctx.done(`You used ${steps} steps. The shortest way is ${mz.best}.`); } else ctx.say('Locked! Find the key first.', 'think'); }
        const extra = steps - Math.ceil(mz.best * 1.5); if (extra > 0 && extra % 12 === 0) ctx.miss('That is a long walk. Trace the path with your eyes first.');
      };
      const pad = ['Up', 'Right', 'Down', 'Left'].map((n, k) => h('button', { class: 'key k' + k, 'aria-label': n, onclick: () => go(k), html: Art.icon('up') }));
      ctx.key(e => { const k = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(e.key); if (k >= 0) { e.preventDefault(); go(k); } });
      grid.onpointerdown = e => { sx = e.clientX; sy = e.clientY; };
      grid.onpointerup = e => { const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.max(Math.abs(dx), Math.abs(dy)) > 18) go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0)); };
      el.replaceChildren(h('p', { class: 'ask' }, 'Get the key, then reach the door. Swipe, use the arrows, or tap the pad.'), h('div', { class: 'split' }, grid, h('div', { class: 'pad' }, pad))); draw();
      return () => over ? null : pad[Logic.route(mz, pos, got ? mz.exit : mz.key)[0]];
    },
    simon(el, p, ctx) {
      const n = ctx.d > 3 ? 6 : 4, seq = Array.from({ length: p.to }, () => ctx.r.int(0, n - 1)); let len = p.from, i = 0, listen = false;
      const pads = Array.from({ length: n }, (_, k) => h('button', { class: 'spad', style: `--c:${['#1f9fe8', '#ff8a1f', '#19b48f', '#e0559a', '#8f6bff', '#e0a800'][k]}`, 'aria-label': 'Stone ' + (k + 1), html: Art.glyph(k), onclick: () => {
        if (!listen) return; flash(k);
        if (k !== seq[i]) { listen = false; ctx.miss('Not quite. Watch the song again.'); return ctx.wait(1000, play); }
        if (++i === len) { listen = false; ctx.right(); if (len === p.to) return ctx.done(`You remembered ${len} in a row.`); len++; msg.textContent = 'Yes! One more note.'; ctx.wait(900, play); }
      } }));
      const flash = k => { pads[k].classList.add('lit'); Sound.pad(k); ctx.wait(300, () => pads[k].classList.remove('lit')); };
      const msg = h('p', { class: 'ask' }, 'Watch the stones light up, then repeat the song.');
      const play = () => { i = 0; listen = false; msg.textContent = `Watch: ${len} notes`; seq.slice(0, len).forEach((k, j) => ctx.wait(500 + j * 560, () => flash(k))); ctx.wait(500 + len * 560, () => { listen = true; msg.textContent = 'Your turn'; }); };
      const start = h('button', { class: 'btn', onclick: () => { start.remove(); play(); } }, 'Play the song');
      el.replaceChildren(msg, h('div', { class: 'simon n' + n }, pads), start);
      return () => start.isConnected ? start : listen ? pads[seq[i]] : null;
    },
    order(el, p, ctx) {
      const x = p.chain ? Logic.chain(ctx.r, ctx.d) : p, n = x.items.length; let cur, sel = -1, over = false;
      do cur = ctx.r.shuffle(x.items); while (cur.every((v, i) => v === x.items[i]));
      const list = h('ol', { class: 'order' });
      const draw = focus => { list.replaceChildren(...cur.map((v, i) => h('li', {}, h('button', { class: sel === i ? 'sel' : '', 'aria-pressed': sel === i, onclick: () => tap(i) }, h('b', {}, i + 1), v)))); if (focus >= 0) list.children[focus].firstChild.focus({ preventScroll: true }); };
      const tap = i => { if (over) return; Sound.play('tap'); if (sel < 0) sel = i; else { [cur[sel], cur[i]] = [cur[i], cur[sel]]; sel = -1; } draw(i); };
      const check = h('button', { class: 'btn', onclick: () => {
        if (over) return; const ok = cur.map((v, i) => v === x.items[i]);
        [...list.children].forEach((li, i) => li.classList.toggle('ok', ok[i] && !p.chain));
        if (ok.every(Boolean)) { over = true; ctx.right(); ctx.done(x.why || 'Every step is in its place.'); }
        else ctx.miss(p.chain ? 'One of the clues does not fit yet. Check them one by one.' : `${ok.filter(Boolean).length} of ${n} are in the right place.`);
      } }, 'Check');
      el.replaceChildren(...[h('p', { class: 'ask' }, x.ask), x.clues && h('ul', { class: 'clues' }, x.clues.map(c => h('li', {}, c))), h('p', { class: 'tip' }, 'Tap two to swap them.'), list, h('div', { class: 'row' }, check)].filter(Boolean)); draw();
      return () => {
        const bad = cur.findIndex((v, i) => v !== x.items[i]); if (bad < 0) return sel < 0 ? check : list.children[sel].firstChild;
        const want = cur.indexOf(x.items[bad]); return list.children[sel < 0 ? bad : sel === bad ? want : sel].firstChild;
      };
    },
    sort(el, p, ctx) {
      const items = ctx.r.shuffle(p.items); let i = 0;
      const card = h('div', { class: 'sortcard' }), bins = p.bins.map((b, k) => h('button', { class: 'bin b' + k, onclick: () => {
        if (i >= items.length) return;
        if (items[i][1] !== k) return ctx.miss(`Not ${b.toLowerCase()}. Try another box.`);
        ctx.right(true); bins[k].append(h('small', {}, items[i][0])); i++; ctx.round(i, items.length);
        if (i === items.length) { card.textContent = 'All sorted!'; ctx.done(); } else card.textContent = items[i][0];
      } }, h('b', {}, b)));
      card.textContent = items[0][0]; ctx.round(0, items.length);
      el.replaceChildren(h('p', { class: 'ask' }, p.ask), card, h('div', { class: 'bins' }, bins));
      return () => items[i] && bins[items[i][1]];
    },
    detective(el, p, ctx) {
      return rounds(el, ctx, p.n, (i, nx) => {
        const x = Logic.detective(ctx.r, ctx.d), out = new Set(); let over = false;
        const btns = x.suspects.map((s, k) => h('button', { class: 'sus', 'aria-pressed': 'false', 'aria-label': `Robot ${k + 1}: ${s.color}, ${s.hat === 'none' ? 'no hat' : s.hat}, ${s.eyes} eyes`, onclick: () => { if (over) return; out.has(k) ? out.delete(k) : out.add(k); btns[k].classList.toggle('out', out.has(k)); btns[k].setAttribute('aria-pressed', out.has(k)); Sound.play('tap'); } }, h('span', { html: Art.byte({ ...s, head: true }) }), h('small', {}, s.color)));
        const acc = h('button', { class: 'btn', onclick: () => {
          if (over) return; if (x.suspects.length - out.size !== 1) return ctx.say('Cross out robots until only one is left.', 'think');
          if (out.has(x.culprit)) return ctx.miss('That robot does not match every clue. Read them again.');
          over = true; btns[x.culprit].classList.add('ok'); ctx.right(); ctx.next('Only this robot matches every clue.', nx);
        } }, 'This is the one');
        el.replaceChildren(h('p', { class: 'ask' }, 'Cross out every robot that breaks a clue.'), h('ul', { class: 'clues' }, x.text.map(t => h('li', {}, t))), h('div', { class: 'suspects' }, btns), h('div', { class: 'row' }, acc));
        return () => { const k = x.suspects.findIndex((_, k) => out.has(k) === (k === x.culprit)); return k < 0 ? acc : btns[k]; };
      });
    },
    robot(el, p, ctx) {
      const W = p.grid[0].length, H = p.grid.length; let prog = (p.bug || []).slice(), cur = prog.length, busy = false, fails = 0;
      const NAME = { F: 'Forward', L: 'Turn left', R: 'Turn right', '?R': 'If blocked, turn right', '?L': 'If blocked, turn left', ']': 'End' }, name = t => NAME[t] || `Repeat ${parseInt(t)}`;
      const face = t => t === 'F' ? h('span', { html: Art.icon('up') }) : t === 'L' || t === 'R' ? h('span', { html: Art.icon(t === 'L' ? 'left' : 'right') }) : t[0] === '?' ? h('span', { class: 'iff', html: 'If blocked' + Art.icon(t === '?L' ? 'left' : 'right') }) : name(t);
      const kind = t => t.endsWith('[') || t === ']' ? 'loop' : t[0] === '?' ? 'if' : 'move';
      const map = h('div', { class: 'grid', style: `--w:${W};--h:${H}`, role: 'img', 'aria-label': `Map with ${H} rows. ${p.grid.map(r => [...r].map(c => ({ S: 'start', G: 'flag', '*': 'gem', '#': 'wall', '.': 'floor' })[c]).join(' ')).join('; ')}` });
      const me = h('div', { class: 'me', html: `<i class="nose"></i>${Art.byte({ ...ctx.look, head: true })}` });
      const reset = () => { map.replaceChildren(...p.grid.flatMap((row, y) => [...row].map((c, x) => { const e = h('i', { class: { '#': 'wall', G: 'flag' }[c] || '' }); if (c === '*') e.innerHTML = '<svg viewBox="0 0 40 40"><path d="M20 5 34 16 20 36 6 16z" fill="#25d0c0"/><path d="M20 5 34 16 20 36z" fill="#138f84"/></svg>'; if (c === 'G') e.innerHTML = '<svg viewBox="0 0 40 40"><path d="M11 36V5" stroke="#12163f" stroke-width="4"/><path d="M13 5q10-4 22 6-10 8-22 6z" fill="#ff5d7a"/></svg>'; if (c === 'S') place(x, y, 1); return e; })), me); };
      let rot = 1; const place = (x, y, dir) => { me.style.left = x / W * 100 + '%'; me.style.top = y / H * 100 + '%'; rot += ((dir - rot) % 4 + 6) % 4 - 2; me.style.setProperty('--r', rot * 90 - 90 + 'deg'); };
      const strip = h('div', { class: 'prog', 'aria-label': 'Your program' }), count = h('span', { class: 'count' });
      const draw = () => { let dep = 0; count.textContent = `${prog.length} of ${p.max} blocks`; strip.replaceChildren(...(prog.length ? prog.map((t, i) => { if (t === ']') dep--; const b = h('button', { class: `tok ${kind(t)}${cur === i + 1 ? ' sel' : ''}${dep > 0 ? ' in' : ''}`, 'aria-label': `Step ${i + 1}: ${name(t)}`, onclick: () => { if (!busy) { cur = i + 1; draw(); } } }, face(t)); if (t.endsWith('[')) dep++; return b; }) : [h('span', { class: 'tip' }, 'Tap blocks below to build your program.')])); };
      const add = t => { if (busy) return; if (prog.length >= p.max) return ctx.say(`Only ${p.max} blocks fit. ${p.loops ? 'Can a Repeat save some?' : 'Remove one first.'}`, 'think'); prog.splice(cur, 0, t); cur++; draw(); Sound.play('tap'); };
      const toks = ['F', 'L', 'R', ...(p.ifs || []), ...(p.loops || []).flatMap(n => [n + '[']), ...(p.loops ? [']'] : [])], pal = Object.fromEntries(toks.map(t => [t, h('button', { class: 'tok ' + kind(t), 'aria-label': 'Add ' + name(t), onclick: () => add(t) }, face(t))]));
      const del = h('button', { class: 'btn ghost', onclick: () => { if (busy || !cur) return; prog.splice(--cur, 1); draw(); Sound.play('tap'); } }, 'Remove');
      const run = h('button', { class: 'btn', onclick: () => {
        if (busy) return; if (!prog.length) return ctx.say('Add some blocks first.', 'think');
        const out = Logic.runRobot(p, prog); busy = true; reset(); const dt = Math.max(110, Math.min(330, 5200 / (out.steps.length || 1)));
        out.steps.forEach((s, i) => ctx.wait(dt * (i + 1), () => { place(s.x, s.y, s.dir); [...strip.children].forEach((b, k) => b.classList.toggle('run', k === s.at)); const c = map.children[s.y * W + s.x]; if (p.grid[s.y][s.x] === '*') c.innerHTML = ''; if (s.bump) { me.classList.add('bump'); Sound.play('hit'); } else Sound.play('step'); }));
        ctx.wait(dt * (out.steps.length + 1) + 250, () => {
          me.classList.remove('bump'); [...strip.children].forEach(b => b.classList.remove('run'));
          if (out.ok) { ctx.right(); return ctx.done(p.loops ? 'Repeats keep code short and easy to fix.' : 'You wrote a working program.'); }
          busy = false; reset(); ctx.miss(out.why, ++fails < 2); // the first failed run is free: testing is part of coding
        });
      } }, 'Run');
      ctx.round(0, 1); reset(); draw();
      el.replaceChildren(h('p', { class: 'ask' }, p.bug ? 'This program has a bug. Tap a block, remove it, and fix the code.' : p.grid.some(r => r.includes('*')) ? 'Collect every gem and reach the flag.' : 'Guide BYTE to the flag.'), h('div', { class: 'split' }, map, h('div', { class: 'code' }, h('div', { class: 'row between' }, h('b', {}, 'Program'), count), strip, h('div', { class: 'pal' }, Object.values(pal)), h('div', { class: 'row' }, del, run))));
      return () => {
        if (busy) return null; let k = 0; while (k < prog.length && prog[k] === p.sol[k]) k++;
        if (k < prog.length) return cur === k + 1 ? del : strip.children[k];
        if (k === p.sol.length) return run; return cur === k ? pal[p.sol[k]] : strip.children[k - 1];
      };
    },
    train(el, p, ctx) {
      const clean = p.mode === 'clean', x = Logic.train(ctx.r, p.mode), on = new Set(clean ? x.tray.keys() : []), N = ['Zog', 'Blip']; let busy = false;
      const label = t => t.wrong ? t.shown : t.label;
      const cards = x.tray.map((t, i) => h('button', { class: 'crit' + (clean ? ' on' : ''), 'aria-pressed': clean, 'aria-label': `${N[label(t)]}, ${t.a > .5 ? 'tall' : 'short'}, ${t.b > .5 ? 'long' : 'short'} horns`, onclick: () => {
        if (busy) return; if (!on.has(i) && !clean && on.size >= 4) return ctx.say('BYTE can study 4 at a time. Tap one to put it back.', 'think');
        on.has(i) ? on.delete(i) : on.add(i); cards[i].classList.toggle('on', on.has(i)); cards[i].setAttribute('aria-pressed', on.has(i)); Sound.play('tap');
      } }, h('span', { html: Art.critter(t) }), h('b', {}, N[label(t)])));
      const tests = h('div', { class: 'tests' }), draw = () => tests.replaceChildren(...x.tests.map(t => h('div', { class: 'crit test' }, h('span', { html: Art.critter(t) }), h('b', {}, '?')))); draw();
      const go = h('button', { class: 'btn', onclick: () => {
        if (busy) return; const ex = [...on].map(i => ({ ...x.tray[i], label: label(x.tray[i]) }));
        if (clean ? ex.length < 3 : ex.length !== 4) return ctx.say(clean ? 'Keep at least 3 examples.' : 'Pick 4 examples first.', 'think');
        busy = true; draw();
        x.tests.forEach((t, k) => ctx.wait(420 * (k + 1), () => { const g = Logic.nearest(ex, t).label, ok = g === t.label; tests.children[k].classList.add(ok ? 'ok' : 'no'); tests.children[k].lastChild.textContent = N[g]; Sound.play(ok ? 'step' : 'bad'); }));
        ctx.wait(420 * 7 + 200, () => {
          const s = Logic.accuracy(ex, x.tests), bad = clean && [...on].some(i => x.tray[i].wrong);
          if (s >= (clean ? 6 : 5) && !bad) { ctx.right(); return ctx.done(`BYTE got ${s} of 6. ` + (clean ? 'With the wrong labels gone, BYTE learns the real pattern.' : 'A balanced mix of examples works best.')); }
          busy = false; ctx.miss(`BYTE got ${s} of 6. ` + (bad ? 'There is still a wrong label in there.' : new Set(ex.map(e => e.label)).size < 2 ? 'BYTE has only seen one kind!' : 'Try examples that look more typical of each kind.'));
        });
      } }, 'Train and test');
      el.replaceChildren(h('p', { class: 'ask' }, clean ? 'Two examples have the wrong label. Tap them to throw them out.' : 'Pick 4 good examples to teach BYTE.'), h('p', { class: 'tip' }, 'Zogs are short with long horns. Blips are tall with short horns.'), h('div', { class: 'tray' }, cards), h('p', { class: 'tip' }, 'New creatures BYTE has never seen:'), tests, h('div', { class: 'row' }, go), h('p', { class: 'tip' }, 'BYTE copies the label of the most similar example. This is a real, very simple method called nearest neighbour.'));
      return () => { if (busy) return null; const extra = x.tray.findIndex((_, i) => on.has(i) && !x.best.includes(i)), need = x.tray.findIndex((_, i) => !on.has(i) && x.best.includes(i)); return extra >= 0 ? cards[extra] : need >= 0 ? cards[need] : go; };
    },
    pixels(el, p, ctx) {
      const fool = p.mode === 'fool', to01 = k => [...Logic.GLYPHS[k]].map(c => +(c === '#')), want = to01(fool ? 'C' : 'X'), base = fool ? to01('O') : Array(25).fill(0), px = base.slice(); let over = false;
      const flips = () => px.filter((v, i) => v !== base[i]).length, bars = h('div', { class: 'bars' });
      const mini = k => h('span', { class: 'mini' }, to01(k).map(v => h('i', { class: v ? 'on' : '' })));
      const draw = () => { const s = Object.fromEntries(Logic.read(px)); bars.replaceChildren(...Object.keys(Logic.GLYPHS).map(k => h('div', { class: 'bar' }, mini(k), h('b', {}, k), h('span', { class: 'tr' }, h('i', { style: `width:${s[k] * 100}%` })), h('em', {}, Math.round(s[k] * 100) + '%')))); };
      const btns = px.map((v, i) => h('button', { class: v ? 'on' : '', 'aria-label': `Row ${Math.floor(i / 5) + 1}, pixel ${i % 5 + 1}`, 'aria-pressed': !!v, onclick: () => {
        if (over) return; if (fool && px[i] === base[i] && flips() >= 3) return ctx.say('Only 3 changes allowed. Tap a changed pixel to undo it.', 'think');
        px[i] ^= 1; btns[i].classList.toggle('on', !!px[i]); btns[i].setAttribute('aria-pressed', !!px[i]); btns[i].classList.toggle('chg', fool && px[i] !== base[i]); Sound.play('tap'); draw();
        const [k, s] = Logic.read(px)[0];
        if (fool ? k !== 'O' : k === 'X' && s >= .92) { over = true; ctx.right(); ctx.done(fool ? `Now the computer reads ${k}! Small changes can fool a picture reader. That is why people test AI so carefully.` : 'The computer sees only squares, on or off. It compares them with pictures it knows.'); }
      } }));
      el.replaceChildren(h('p', { class: 'ask' }, fool ? 'The computer reads this as O. Change up to 3 pixels to fool it.' : 'Draw an X. Get the computer at least 92% sure.'), h('div', { class: 'split' }, h('div', { class: 'px' }, btns), bars)); draw(); ctx.round(0, 1);
      return () => btns[px.findIndex((v, i) => v !== want[i])];
    },
  };
  return G;
})();
