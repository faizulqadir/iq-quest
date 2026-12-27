// Screens, saving and progress.
const App = (() => {
  const root = document.getElementById('app'), live = document.getElementById('live');
  const params = new URLSearchParams(location.search), FAST = params.has('bot') ? .02 : 1; // ?bot speeds up waits for tests
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  // ---- Save: versioned, with a backup copy in case the main one is damaged ----
  const fresh = () => ({ v: 1, xp: 0, m: {}, skills: {}, hat: 'none', color: 'blue', seen: {}, badges: [], daily: [], improved: 0, found: {}, set: { music: .5, fx: .8, mute: false, calm: false, big: false, level: 0 } });
  const read = k => { try { const s = JSON.parse(localStorage.getItem(k)); return s && s.v === 1 && s.m ? s : null; } catch { return null; } };
  const load = () => { const s = read('iqquest') || read('iqquest.bak'), f = fresh(); return s ? { ...f, ...s, set: { ...f.set, ...s.set } } : f; };
  let S = load();
  const save = () => { try { const old = localStorage.getItem('iqquest'); if (read('iqquest')) localStorage.setItem('iqquest.bak', old); localStorage.setItem('iqquest', JSON.stringify(S)); } catch { /* private mode: play on without saving */ } };

  const id = (c, i) => i === 10 ? c + '-s' : c + '-' + i;
  const mission = (c, i) => i === 10 ? CHAPTERS[c].secret : CHAPTERS[c].missions[i];
  const rec = (c, i) => S.m[id(c, i)];
  const chOpen = c => c === 0 || !!rec(c - 1, 9);
  const open = (c, i) => chOpen(c) && (i === 10 ? !!S.found[c] : i === 0 || !!rec(c, i - 1));
  const chStars = c => { let n = 0; for (let i = 0; i < 11; i++) n += rec(c, i)?.s || 0; return n; };
  const need = n => 25 * n * (n - 1), level = () => { let n = 1; while (S.xp >= need(n + 1)) n++; return n; };
  const stats = () => { const r = Object.entries(S.m); return { done: r.length, main: r.filter(([k]) => !k.endsWith('s')).length, secret: r.filter(([k]) => k.endsWith('s')).length, perfect: r.filter(([, v]) => v.s === 3).length, stars: r.reduce((a, [, v]) => a + v.s, 0), boss: [0, 1, 2, 3, 4].map(c => !!rec(c, 9)), daily: S.daily.length, improved: S.improved, allround: Object.keys(SKILLS).every(k => (S.skills[k]?.[0] || 0) >= 10) }; };
  const current = () => { for (let c = 0; c < 5; c++) for (let i = 0; i < 10; i++) if (!rec(c, i)) return [c, i]; return [4, 9]; };

  // ---- Screen helpers ----
  let timers = [], keyFn = null, live_ = 0;
  const applySet = () => { Object.assign(Sound.vol, { music: S.set.music, fx: S.set.fx, mute: S.set.mute }); Sound.level(); document.documentElement.classList.toggle('calm', S.set.calm); document.documentElement.classList.toggle('big', S.set.big); };
  function screen(cls, html) {
    timers.forEach(clearTimeout); timers = []; keyFn = null; live_++; auto = null;
    root.className = cls; root.innerHTML = html; scrollTo(0, 0);
    const t = root.querySelector('h1'); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); }
  }
  let auto = null;
  const on = (sel, fn) => root.querySelectorAll(sel).forEach(e => e.onclick = ev => { Sound.play('tap'); fn(e, ev); });
  const byte = (mood, o = {}) => Art.byte({ color: S.color, hat: S.hat, mood, ...o });
  const starRow = n => `<span class="stars" role="img" aria-label="${n} of 3 stars">${[1, 2, 3].map(i => Art.star(i <= n)).join('')}</span>`;
  const top = (title, back = 'home') => `<header class="top"><button class="round" data-back="${back}" aria-label="Back">${Art.icon('back')}</button><h1>${title}</h1></header>`;
  const backs = () => on('[data-back]', e => e.dataset.back === 'map' ? map() : home());

  // ---- Home ----
  function home() {
    const [c, i] = current(), started = stats().done > 0, lv = level(), pc = Math.round((S.xp - need(lv)) / (need(lv + 1) - need(lv)) * 100), doneToday = S.daily.includes(today());
    screen('home', `${Art.scene(c)}<div class="hero"><div class="title"><h1>IQ Quest</h1><p>The Digital Universe</p></div><div class="buddy">${byte('happy')}</div>
      <div class="menu"><button class="btn big" data-go="play">${started ? 'Continue' : 'Play'}<small>${esc(rec(4, 9) ? 'Replay any mission' : mission(c, i).name)}</small></button>
      <div class="tiles"><button data-go="daily">${doneToday ? 'Daily done' : 'Daily challenge'}<small>${doneToday ? 'New one tomorrow' : '3 quick rounds'}</small></button><button data-go="look">My BYTE<small>Colours and hats</small></button><button data-go="me">Progress<small>${stats().stars} stars, ${S.badges.length} badges</small></button><button data-go="set">Settings<small>Sound, text, privacy</small></button></div>
      <div class="lvl"><b>Level ${lv}</b><span class="tr"><i style="width:${pc}%"></i></span><em>${S.xp} XP</em></div></div></div>`);
    Sound.music(c);
    on('[data-go]', e => ({ play: () => enter(rec(4, 9) ? 0 : c), daily, look, me, set: settings })[e.dataset.go]());
  }
  const enter = c => S.seen['in' + c] ? map(c) : story(CHAPTERS[c].intro, c, () => { S.seen['in' + c] = 1; save(); map(c); });

  // ---- Story: tap through, or skip ----
  function story(lines, c, next, calm) {
    let i = 0; const g = c;
    const draw = () => {
      const [who, text] = lines[i], pic = who === 'byte' ? byte(i % 2 ? 'wow' : 'happy') : who === 'glitch' ? Art.boss(4, calm && i > 2) : Art.boss(g, true);
      screen('story', `${Art.scene(c)}<button class="skip" data-skip>Skip</button><div class="talk"><div class="who">${pic}</div><button class="bubble" data-next><b>${who === 'byte' ? 'BYTE' : who === 'glitch' ? 'GLITCH' : esc(CHAPTERS[g].guardian)}</b><span>${esc(text)}</span><em>${i < lines.length - 1 ? 'Tap to continue' : 'Let\'s go'}</em></button></div>`);
      on('[data-next]', () => ++i < lines.length ? draw() : next()); on('[data-skip]', next); root.querySelector('.bubble').focus({ preventScroll: true });
    };
    Sound.music(c); draw();
  }

  // ---- World map ----
  let ch = 0;
  function map(c = ch) {
    ch = c; const C = CHAPTERS[c], tall = innerWidth < innerHeight * .95 || innerWidth < 640;
    const pos = Array.from({ length: 10 }, (_, i) => {
      const n = tall ? 3 : 5, row = Math.floor(i / n), col = i % n, x = row % 2 ? n - 1 - col : col;
      return tall ? (i === 9 ? [50, 88] : [18 + x * 32, 12 + row * 25 + (col % 2) * 5]) : [11 + x * 19.5, (row ? 74 : 26) + (col % 2 ? 7 : -5)];
    });
    const cur = Array.from({ length: 10 }, (_, i) => i).find(i => open(c, i) && !rec(c, i)), sp = tall ? [[16, 87], [84, 87], [16, 87], [84, 87], [16, 87]][c] : [[60, 49], [31, 50], [70, 49], [40, 51], [60, 50]][c];
    screen('map', `${Art.scene(c)}<header class="top"><button class="round" data-back="home" aria-label="Back">${Art.icon('back')}</button><h1>${C.name}</h1><span class="chip">${chStars(c)} / 33 stars</span></header>
      <div class="field"><svg class="path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pos.map(p => p.join()).join(' ')}"/></svg>
      ${pos.map(([x, y], i) => { const r = rec(c, i), o = open(c, i); return `<button class="node${r ? ' done' : ''}${o ? '' : ' shut'}${i === cur ? ' cur' : ''}${i === 9 ? ' bossn' : ''}" style="left:${x}%;top:${y}%" data-i="${i}" aria-label="Mission ${i + 1}: ${esc(C.missions[i].name)}${o ? r ? ', ' + r.s + ' stars' : '' : ', locked'}"><span class="disc">${o ? i === 9 ? Art.boss(c, !!r) : i + 1 : Art.icon('lock')}</span>${r ? starRow(r.s) : ''}<small>${esc(C.missions[i].name)}</small></button>`; }).join('')}
      <button class="secret${S.found[c] ? ' found' : ''}" style="left:${sp[0]}%;top:${sp[1]}%" aria-label="${S.found[c] ? 'Hidden mission: ' + esc(C.secret.name) : 'Something odd in the scenery'}">${Art.secret(c)}${rec(c, 10) ? starRow(rec(c, 10).s) : ''}</button></div>
      <nav class="worlds" aria-label="Worlds">${CHAPTERS.map((k, j) => `<button data-c="${j}" class="${j === c ? 'on' : ''}" aria-label="${k.name}${chOpen(j) ? '' : ', locked'}" ${chOpen(j) ? '' : 'disabled'}>${Art.crystal(!!rec(j, 9), ['#4fdba6', '#ff8fc0', '#4cc3ff', '#a98bff', '#ffc02e'][j])}<small>${k.name}</small></button>`).join('')}</nav><p class="toast" role="status"></p>`);
    Sound.music(c); backs();
    const toast = t => { const e = root.querySelector('.toast'); e.textContent = t; e.classList.add('on'); timers.push(setTimeout(() => e.classList.remove('on'), 4500)); };
    on('.node', e => { const i = +e.dataset.i; open(c, i) ? brief(c, i) : toast(chOpen(c) ? `Finish mission ${i} first.` : 'This world is still locked.'); });
    on('[data-c]', e => enter(+e.dataset.c));
    on('.secret', () => { if (S.found[c]) return brief(c, 10); if (chStars(c) < 12) return toast(`You found something! It opens with 12 stars from this world. You have ${chStars(c)}.`); S.found[c] = 1; save(); Sound.play('win'); brief(c, 10); });
    if (!S.found[c] && rec(c, 4)) toast('BYTE: ' + C.clue);
  }

  // ---- Mission briefing ----
  function brief(c, i) {
    const M = mission(c, i), r = rec(c, i), boss = i === 9;
    screen('brief', `${Art.scene(c)}<div class="sheet"><div class="pic2">${boss ? Art.boss(c) : byte('happy')}</div><p class="tag">${i === 10 ? 'Hidden mission' : boss ? 'Boss battle' : 'Mission ' + (c * 10 + i + 1)} · ${SKILLS[M.skill]}</p><h1>${esc(M.name)}</h1><p>${esc(M.goal)}</p>${boss ? '<p class="tip">You have 5 hearts. If they run out, just try again.</p>' : ''}${r ? `<p class="tip">Best score ${r.b}</p>${starRow(r.s)}` : ''}<div class="row"><button class="btn ghost" data-back="map">Map</button><button class="btn" data-start>Start</button></div></div>`);
    backs(); on('[data-start]', () => play({ c, i, M, boss }));
  }

  // ---- Playing ----
  function play({ c, i, M, boss, daily: day, seed }) {
    const last = day ? null : rec(c, i), d = Math.max(1, Math.min(5, M.d + S.set.level - (S.ease === id(c, i) ? 1 : 0))), r = Logic.rng(seed ?? (Math.random() * 1e9 | 0)), n = M.stages.length;
    let st = 0, misses = 0, hearts = 5, hints = 0, busy = false;
    screen('play', `${Art.scene(c)}<header class="top"><button class="round" data-quit aria-label="Leave mission">${Art.icon('x')}</button><h1>${esc(M.name)}</h1><button class="chip" data-hint>${Art.icon('bulb')}Hint</button></header>
      <div class="arena"><aside><div class="foe">${boss ? Art.boss(c) : ''}</div><div class="pal2">${byte('happy')}</div><p class="speech" role="status"></p>${boss ? `<div class="hearts" role="img"></div>` : ''}</aside><section class="panel"><div class="prog2" aria-hidden="true">${M.stages.map(() => '<span class="tr"><i></i></span>').join('')}</div><div class="board"></div><div class="foot"></div></section></div>
      <div class="ask2" hidden><div class="sheet"><h2>Leave this mission?</h2><p>Your stars from earlier are safe.</p><div class="row"><button class="btn ghost" data-leave>Leave</button><button class="btn" data-stay>Keep playing</button></div></div></div>`);
    if (boss) root.classList.add('isboss'); Sound.music(boss ? 5 : c);
    const board = root.querySelector('.board'), foot = root.querySelector('.foot'), sp = root.querySelector('.speech'), face = root.querySelector('.pal2'), bars = root.querySelectorAll('.prog2 i'), hs = root.querySelector('.hearts'), my = live_;
    const wait = (ms, fn) => timers.push(setTimeout(() => my === live_ && fn(), ms * FAST));
    const say = (t, mood = 'happy') => { sp.textContent = t; face.innerHTML = byte(mood); };
    const heartsUp = () => { if (hs) { hs.innerHTML = [1, 2, 3, 4, 5].map(k => `<span class="${k <= hearts ? 'on' : ''}">${Art.icon('heart')}</span>`).join(''); hs.setAttribute('aria-label', hearts + ' hearts left'); } };
    const sk = S.skills[M.skill] = S.skills[M.skill] || [0, 0];
    const cheer = ['Yes!', 'Got it!', 'You are on fire!', 'Exactly right!', 'Beep boop, brilliant!', 'I knew you could!'];
    let engine = null, nextBtn = null;
    const button = (why, label, fn) => { nextBtn = h('button', { class: 'btn', onclick: () => { nextBtn = null; foot.replaceChildren(); foot.classList.remove('on'); fn(); } }, label); foot.replaceChildren(why ? h('p', {}, why) : '', nextBtn); foot.classList.add('on'); nextBtn.focus({ preventScroll: true }); foot.scrollIntoView({ block: 'nearest', behavior: S.set.calm ? 'auto' : 'smooth' }); };
    const ctx = {
      r, d, look: { color: S.color, hat: S.hat }, wait, say, key: f => keyFn = f,
      round: (a, b) => bars[st].style.width = a / b * 100 + '%',
      right(quiet) { sk[0]++; sk[1]++; Sound.play('good'); if (!quiet || Math.random() < .3) say(cheer[Math.random() * cheer.length | 0], 'happy'); },
      miss(t, free) {
        Sound.play('bad'); say(t, 'think'); if (free) return; misses++; sk[1]++;
        if (boss) { hearts--; heartsUp(); if (hearts <= 0) lose(); }
      },
      next: (why, fn) => button(why, 'Next', fn),
      done(why) {
        bars[st].style.width = '100%'; keyFn = null; const f = root.querySelector('.foe'); if (boss) { f.classList.remove('hit'); void f.offsetWidth; f.classList.add('hit'); Sound.play('hit'); }
        const fin = st === n - 1, go = () => fin ? finish() : (st++, stage());
        why || boss || n > 1 ? button(why || (fin ? 'All done!' : 'Round complete!'), fin ? 'Finish' : 'Next round', go) : wait(500, go);
      },
    };
    const stage = () => { const [g, p] = M.stages[st]; engine = null; say(st ? 'Next round. Ready?' : boss ? 'Stay calm. We have got this!' : 'Take your time. Speed does not matter.', 'happy'); engine = Games[g](board, p, ctx); };
    const lose = () => { busy = true; timers.forEach(clearTimeout); timers = []; engine = null; board.replaceChildren(h('p', { class: 'ask' }, 'Out of hearts, but not out of ideas.'), h('p', {}, 'You know this boss a little better now. Nothing is lost.')); say('That was close! Again?', 'sad'); S.ease = id(c, i); save(); button('', 'Try again', () => play({ c, i, M, boss })); };
    const finish = () => {
      const stars = misses <= 1 ? 3 : misses <= 4 ? 2 : 1, score = Math.max(100, 1000 - misses * 90), was = level(), had = S.badges.slice(); let xp;
      if (day) { xp = S.daily.includes(today()) ? 0 : 40; if (xp) S.daily.push(today()); }
      else { xp = last ? 5 + Math.max(0, stars - last.s) * 10 : 20 + stars * 10 + (boss ? 30 : 0); if (last && score > last.b) S.improved++; S.m[id(c, i)] = { s: Math.max(stars, last?.s || 0), b: Math.max(score, last?.b || 0), p: (last?.p || 0) + 1 }; S.ease = stars === 1 ? id(c, i) : null; }
      S.xp += xp; const got = BADGES.filter(([k, , f]) => !had.includes(k) && f(stats())).map(b => b[0]); S.badges.push(...got); S.xp += got.length * 20; save();
      result({ c, i, M, stars, score, xp: xp + got.length * 20, got, up: level() > was ? level() : 0, day, first: !last, boss });
    };
    auto = () => root.querySelector('.ask2:not([hidden]) [data-stay]') || nextBtn || (engine && !busy ? engine() : null);
    on('[data-hint]', () => { const e = auto(); if (!e) return say('Watch closely.', 'think'); if (e !== nextBtn && ++hints > 1) { misses++; say('Here is the next step. Extra hints cost a few points.', 'think'); } else say('Try the one that is glowing. The first hint is free.', 'think'); e.classList.add('glow'); e.scrollIntoView({ block: 'nearest' }); setTimeout(() => e.classList.remove('glow'), 2600); });
    const dlg = root.querySelector('.ask2'); on('[data-quit]', () => { dlg.hidden = false; dlg.querySelector('[data-stay]').focus(); }); on('[data-stay]', () => dlg.hidden = true); on('[data-leave]', () => day ? home() : map(c));
    heartsUp(); stage();
  }

  // ---- Result ----
  function result({ c, i, M, stars, score, xp, got, up, day, first, boss }) {
    const items = up ? [...HATS, ...COLORS].filter(x => x[2] === up).map(x => x[1]) : [];
    screen('result', `${Art.scene(c)}<div class="sheet"><div class="pic2">${byte('happy')}</div><h1>${day ? 'Daily challenge done!' : boss ? (c === 4 ? 'GLITCH is free!' : 'Boss freed!') : stars === 3 ? 'Brilliant!' : stars === 2 ? 'Great work!' : 'You did it!'}</h1>${starRow(stars)}<p>${stars === 3 ? 'Sharp thinking from start to finish.' : 'Every try makes you better. Replay it any time for more stars.'}</p>
      <dl><div><dt>Score</dt><dd>${score}</dd></div><div><dt>XP</dt><dd>+${xp}</dd></div></dl>${up ? `<p class="won"><b>Level ${up}!</b> ${items.length ? 'Unlocked: ' + items.join(', ') : ''}</p>` : ''}${got.map(g => `<p class="won">${Art.star(1)}<span><b>${esc(g)}</b> ${esc(BADGES.find(b => b[0] === g)[1])}</span></p>`).join('')}
      <div class="row">${day ? '' : '<button class="btn ghost" data-again>Replay</button>'}<button class="btn" data-on>Continue</button></div></div>`);
    Sound.play(up ? 'level' : 'win'); if (!S.set.calm) confetti();
    on('[data-again]', () => play({ c, i, M, boss }));
    on('[data-on]', () => day ? home() : boss && first ? story(CHAPTERS[c].outro, c, () => c < 4 ? enter(c + 1) : ending(), c === 4) : i < 9 ? brief(c, i + 1) : map(c));
  }
  const confetti = () => root.append(h('div', { class: 'confetti', 'aria-hidden': 'true' }, Array.from({ length: 26 }, (_, i) => h('i', { style: `left:${i * 3.9}%;animation-delay:${(i * 7 % 10) / 12}s;background:${['#ffc02e', '#ff5d7a', '#25d0c0', '#8f6bff', '#fff'][i % 5]}` }))));
  function ending() {
    const s = stats(); screen('ending', `${Art.scene(3)}<div class="sheet"><div class="pair">${byte('happy')}${Art.boss(4, true)}</div><h1>The universe is awake again</h1><p>You freed five guardians, relit five crystals and gave GLITCH a second chance.</p><div class="cr">${['#4fdba6', '#ff8fc0', '#4cc3ff', '#a98bff', '#ffc02e'].map(k => Art.crystal(1, k)).join('')}</div><p><b>${s.stars}</b> stars so far. ${s.secret < 5 ? `${5 - s.secret} hidden missions are still out there.` : 'You found every hidden mission!'}</p><div class="row"><button class="btn" data-back="home">Home</button></div></div>`);
    backs(); Sound.play('win'); if (!S.set.calm) confetti();
  }

  // ---- Daily challenge: the same for everyone on a given date ----
  function daily() {
    const seed = +today().replace(/-/g, ''), r = Logic.rng(seed), pool = [['seq', { n: 2 }], ['matrix', { n: 2 }], ['odd', { n: 2 }], ['target', { n: 2 }], ['detective', { n: 1 }], ['mirror', { n: 1 }], quiz('science world space', 3), quiz('animal nature invent', 3), quiz('code ai aifact', 3), ['simon', { from: 3, to: 5 }], ['maze', { w: 7, h: 7 }]];
    play({ c: seed % 5, i: -1, M: { name: 'Daily challenge', skill: r.pick(['logic', 'knowledge', 'memory']), d: 2, stages: r.shuffle(pool).slice(0, 3) }, daily: true, seed });
  }

  // ---- My BYTE ----
  function look() {
    const lv = level(), opt = (list, key) => list.map(([k, n, l]) => `<button data-k="${key}" data-v="${k}" class="${S[key] === k ? 'on' : ''}" aria-pressed="${S[key] === k}" ${lv < l ? 'disabled' : ''}>${Art.byte({ color: key === 'color' ? k : S.color, hat: key === 'hat' ? k : 'none', head: true })}<small>${lv < l ? 'Level ' + l : n}</small></button>`).join('');
    screen('sheetpage look', `${top('My BYTE')}<div class="cols"><div class="stand">${byte('happy')}</div><div><h2>Colour</h2><div class="choices">${opt(COLORS, 'color')}</div><h2>Hat</h2><div class="choices">${opt(HATS, 'hat')}</div></div></div>`);
    backs(); on('[data-k]', e => { S[e.dataset.k] = e.dataset.v; save(); look(); root.querySelector(`[data-v="${e.dataset.v}"]`).focus(); });
  }

  // ---- Progress ----
  function me() {
    const s = stats(), pct = k => { const [a, b] = S.skills[k] || [0, 0]; return b ? Math.round(a / b * 100) : 0; };
    const open_ = []; for (let c = 0; c < 5; c++) for (let i = 0; i < 10; i++) if (open(c, i) && (rec(c, i)?.s || 0) < 3) open_.push([c, i]);
    open_.sort((a, b) => pct(mission(...a).skill) - pct(mission(...b).skill)); const tip = open_[0];
    screen('sheetpage', `${top('Progress')}<div class="cols"><div><div class="nums3"><p><b>${s.done}</b>of 55 missions</p><p><b>${s.stars}</b>stars</p><p><b>${level()}</b>level</p></div><h2>Skills</h2><p class="tip">How often your answers were right. This is not an IQ score.</p>${Object.entries(SKILLS).map(([k, n]) => `<div class="skill"><span>${n}</span><span class="tr"><i style="width:${pct(k)}%"></i></span><em>${S.skills[k]?.[1] ? pct(k) + '%' : 'New'}</em></div>`).join('')}${tip ? `<button class="btn wide" data-tip>Good to try next<small>${esc(mission(...tip).name)}</small></button>` : ''}</div>
      <div><h2>Badges <em>${S.badges.length} of ${BADGES.length}</em></h2><ul class="badges">${BADGES.map(([n, t]) => { const o = S.badges.includes(n); return `<li class="${o ? 'on' : ''}">${Art.star(o)}<span><b>${n}</b><small>${t}${o ? '' : ' (locked)'}</small></span></li>`; }).join('')}</ul></div></div>`);
    backs(); on('[data-tip]', () => brief(...tip));
  }

  // ---- Settings ----
  function settings() {
    const sw = (k, n, t) => `<label class="set"><span><b>${n}</b><small>${t}</small></span><input type="checkbox" id="s-${k}" data-s="${k}" ${S.set[k] ? 'checked' : ''}></label>`, sl = (k, n) => `<label class="set"><b>${n}</b><input type="range" id="s-${k}" data-s="${k}" min="0" max="1" step="0.1" value="${S.set[k]}"></label>`;
    screen('sheetpage', `${top('Settings')}<div class="cols"><div><h2>Sound</h2>${sl('music', 'Music')}${sl('fx', 'Effects')}${sw('mute', 'Mute everything', 'Silence music and effects')}<h2>Comfort</h2>${sw('calm', 'Reduce motion', 'Less movement on screen')}${sw('big', 'Larger text', 'Easier to read')}<h2>Difficulty</h2><div class="seg" role="group" aria-label="Difficulty">${['Gentle', 'Normal', 'Tough'].map((n, k) => `<button data-l="${k - 1}" class="${S.set.level === k - 1 ? 'on' : ''}" aria-pressed="${S.set.level === k - 1}">${n}</button>`).join('')}</div><p class="tip">After a hard run, the same mission also gets a little easier by itself.</p></div>
      <div><h2>For grown-ups</h2><p>IQ Quest is free. It has no ads, purchases, accounts, chat or outside links. It collects nothing: progress is stored only in this browser on this device, and clearing the browser's data removes it.</p><p>The skill bars show practice, not intelligence. The creature-training games use a real but tiny learning method, and the picture reader compares pixels. Neither sends anything anywhere.</p><h2>Start over</h2><p>This erases all stars, badges and hats on this device.</p><button class="btn ghost" data-wipe>Erase progress</button></div></div>`);
    backs();
    root.querySelectorAll('[data-s]').forEach(e => e.oninput = () => { S.set[e.dataset.s] = e.type === 'checkbox' ? e.checked : +e.value; applySet(); save(); if (e.dataset.s === 'fx') Sound.play('good'); });
    on('[data-l]', e => { S.set.level = +e.dataset.l; save(); root.querySelectorAll('[data-l]').forEach(b => { const o = b === e; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o); }); });
    let sure = false; on('[data-wipe]', e => { if (!sure) { sure = true; e.textContent = 'Tap again to erase everything'; return; } const set = S.set; S = { ...fresh(), set }; save(); save(); home(); });
  }

  // ---- Start ----
  addEventListener('keydown', e => { if (keyFn) keyFn(e); });
  addEventListener('pointerdown', () => Sound.init(), { once: true });
  let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => root.classList.contains('map') && map(), 200); });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches && !read('iqquest')) S.set.calm = true;
  applySet(); home();
  try { if (location.protocol.startsWith('http') && !params.has('bot')) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch { /* blocked here: the game still works online */ }
  return { auto: () => auto && auto(), state: () => S, stats };
})();
