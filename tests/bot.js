// Plays the whole game in a real browser: every mission, every story, every hidden mission.
// Usage: npm run bot   (add a folder name to save screenshots there)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..'), shots = process.argv[2];
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = http.createServer((q, s) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, { 'content-type': TYPES[f.split('.').pop()] || 'text/plain' }); s.end(d); }); });
(async () => {
  await new Promise(r => server.listen(0, r)); const base = `http://localhost:${server.address().port}/`;
  const b = await chromium.launch(), errors = [];
  const newPage = async (w, hgt, extra) => { const c = await b.newContext({ reducedMotion: 'reduce', viewport: { width: w, height: hgt }, ...extra }), p = await c.newPage();  p.setDefaultTimeout(6000); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text())); return p; };
  const shot = async (n, pg) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await pg.screenshot({ path: `${shots}/${n}.png` }); } };
  const tools = p => {
    const has = s => p.evaluate(s => !!document.querySelector(s), s);
    const wide = async where => { const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 0, `${where} is ${over}px too wide`); };
    const tapThrough = async () => { while (await has('.bubble')) await p.click('.bubble'); };
    // Taps whatever App.auto() points at, with real browser clicks. A board that redraws mid-click is simply read again.
    const solve = async label => {
      const end = Date.now() + 40000; let last = '';
      while (Date.now() < end) {
        if (await has('#app.result')) return;
        const el = (await p.evaluateHandle(() => App.auto())).asElement();
        if (!el) { await p.waitForTimeout(8); continue; }
        await el.click({ timeout: 1500 }).catch(e => { last = e.message; });
      }
      await shot('stuck', p); throw new Error(`Stuck in ${label}: ${last}`);
    };
    return { has, wide, tapThrough, solve };
  };
  // One player per world, all at once. Each starts with the earlier worlds finished, then unlocks its own from mission 1.
  const world = async c => {
    const p = await newPage(390, 844, { hasTouch: true, isMobile: true }), { has, wide, tapThrough, solve } = tools(p), seen = new Set();
    await p.goto(base + '?bot');
    if (c) { await p.evaluate(c => { const s = App.state(); for (let k = 0; k < c; k++) for (let i = 0; i < 10; i++) s.m[k + '-' + i] = { s: 3, b: 1000, p: 1 }; localStorage.setItem('iqquest', JSON.stringify(s)); }, c); await p.reload(); }
    await wide('home'); if (!c) await shot('m-home', p); await p.click('[data-go=play]'); await shot('m-story' + c, p); await tapThrough();
    const names = await p.evaluate(c => CHAPTERS[c].missions.map(m => m.stages[0][0]), c);
    for (let i = 0; i < 10; i++) {
      if (!(await has('#app.brief'))) { await wide('map ' + c); await shot('m-map' + c, p); await p.click(`.node[data-i="${i}"]`); }
      const title = await p.textContent('h1'); await p.click('[data-start]'); await wide(title);
      if (!seen.has(names[i])) { seen.add(names[i]); await shot('m-' + names[i], p); } if (i === 9) await shot('m-boss' + c, p);
      await solve(title);
      const s = await p.evaluate(k => App.state().m[k], c + '-' + i); assert.equal(s?.s, 3, title + ' should give 3 stars to a perfect run');
      if (c + i === 0) await shot('m-result', p);
      await p.click('[data-on]');
    }
    await tapThrough(); // the story after the boss, then the next world's opening, or the ending
    if (c === 4) { await shot('m-ending', p); await wide('ending'); await p.click('[data-back=home]'); await p.click('[data-go=play]'); await tapThrough(); }
    else assert.equal(await p.textContent('h1'), await p.evaluate(c => CHAPTERS[c + 1].name, c), 'the next world opens');
    await p.click(`[data-c="${c}"]`); await tapThrough(); await p.click('.secret'); await p.click('[data-start]'); await solve('hidden ' + c); await p.click('[data-on]');
    if (c === 4) {
      await p.click('[data-back=home]'); await p.click('[data-go=daily]'); await solve('daily'); await p.click('[data-on]');
      for (const g of ['look', 'me', 'set']) { await p.click(`[data-go=${g}]`); await wide(g); await shot('m-' + g, p); await p.click('[data-back]'); }
      const n = await p.evaluate(() => App.stats().done); assert.equal(n, 51);
      await p.reload(); assert.equal(await p.evaluate(() => App.stats().done), n); // saved
      await p.evaluate(() => localStorage.setItem('iqquest', '{broken')); await p.reload(); assert.equal(await p.evaluate(() => App.stats().done), n); console.log('Save, reload and recovery work.');
    }
    console.log(`World ${c + 1}: 11 missions played.`);
  };
  const extras = async () => {
  // Losing: a boss can be failed and tried again, and mistakes lower the stars but never block.
  const q = await newPage(1280, 800); await q.goto(base + '?bot'); await q.evaluate(() => { const s = App.state(); for (let i = 0; i < 9; i++) s.m['0-' + i] = { s: 1, b: 100, p: 1 }; s.seen.in0 = 1; });
  await shot('d-home', q); await q.click('[data-go=play]'); await shot('d-map', q); await q.click('.node[data-i="9"]'); await shot('d-brief', q); await q.click('[data-start]'); await shot('d-boss', q);
  for (let k = 0; k < 60 && !(await q.evaluate(() => /Out of hearts/.test(document.querySelector('.board').textContent))); k++) { const e = (await q.evaluateHandle(() => { const a = App.auto(); return document.querySelector('.foot.on .btn') || [...document.querySelectorAll('.opt:not(:disabled)')].find(o => o !== a) || a; })).asElement(); await e.click(); }
  await q.click('.foot .btn'); assert.equal(await q.locator('.hearts .on').count(), 5); console.log('Losing a boss and retrying works.');
  // Keyboard only in the maze.
  await q.evaluate(() => { App.state().m['0-9'] = { s: 1, b: 1, p: 1 }; }); await q.click('[data-quit]'); await q.click('[data-leave]'); await q.click('.node[data-i="5"]'); await q.click('[data-start]');
  for (let k = 0; k < 200 && !(await q.evaluate(() => !!document.querySelector('.foot.on'))); k++) await q.keyboard.press(await q.evaluate(() => 'Arrow' + App.auto().getAttribute('aria-label')));
  assert.ok(await q.evaluate(() => !!document.querySelector('.foot.on'))); await shot('d-maze', q); console.log('Maze works by keyboard.');
  };
  await Promise.all([0, 1, 2, 3, 4].map(world).concat(extras()));
  // Offline after the first visit.
  const o = await newPage(820, 1180); await o.goto(base); await o.evaluate(() => navigator.serviceWorker.ready); await o.waitForTimeout(400); await o.context().setOffline(true); server.closeAllConnections(); await o.reload(); assert.ok(await o.locator('.title h1').isVisible()); await shot('t-home', o); console.log('Opens offline.');
  assert.deepEqual(errors, []); console.log('No browser errors.'); await b.close(); server.close();
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
