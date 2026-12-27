// Everything is synthesised, so there are no audio files.
const Sound = (() => {
  let ac, music, fx, timer, tune = 0, step = 0;
  const vol = { music: .5, fx: .8, mute: false };
  const init = () => {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    music = ac.createGain(); fx = ac.createGain(); music.connect(ac.destination); fx.connect(ac.destination); level();
  };
  const level = () => { if (ac) { music.gain.value = vol.mute ? 0 : vol.music * .22; fx.gain.value = vol.mute ? 0 : vol.fx * .5; } };
  const note = (f, at, len, type, out, g = .5) => {
    if (!ac) return;
    const o = ac.createOscillator(), a = ac.createGain(), t = ac.currentTime + at;
    o.type = type; o.frequency.value = f; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .015); a.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(a).connect(out); o.start(t); o.stop(t + len + .02);
  };
  const hz = n => 220 * 2 ** (n / 12);
  const FX = {
    tap: [[12, 0, .07]], good: [[12, 0, .15], [16, .08, .15], [19, .16, .25]], bad: [[3, 0, .18], [0, .12, .28]], step: [[7, 0, .06]], flip: [[14, 0, .06], [17, .04, .06]],
    win: [[7, 0, .2], [12, .13, .2], [16, .26, .2], [19, .39, .2], [24, .52, .6]], level: [[12, 0, .1], [15, .1, .1], [19, .2, .1], [24, .3, .1], [27, .4, .5]], hit: [[-12, 0, .3], [-5, .05, .2]],
  };
  // 16-step loops: [bass notes, melody notes]. The last one is for bosses.
  const T = [
    [[0, 0, -5, -5], [12, 0, 16, 0, 19, 0, 16, 14, 12, 0, 9, 0, 7, 0, 9, 0]], [[-3, -3, 0, -5], [9, 12, 0, 16, 0, 12, 9, 0, 7, 9, 0, 12, 0, 7, 4, 0]],
    [[2, -3, 2, 0], [14, 0, 0, 17, 0, 0, 21, 0, 19, 0, 0, 17, 0, 0, 14, 0]], [[0, 5, -3, -5], [24, 0, 0, 0, 19, 0, 16, 0, 21, 0, 0, 0, 19, 0, 12, 0]],
    [[-3, 0, 2, 5], [9, 9, 0, 12, 14, 0, 12, 0, 9, 9, 0, 16, 14, 0, 12, 0]], [[-3, -3, -4, -4], [9, 0, 9, 12, 0, 9, 8, 0, 9, 0, 9, 15, 0, 12, 8, 0]],
  ];
  const tick = () => {
    if (!ac || document.hidden || vol.mute || !vol.music) return;
    const [b, mel] = T[tune], s = step++ % 64;
    if (s % 4 === 0) note(hz(b[(s >> 4) % 4] - 12), 0, .5, 'triangle', music, .8);
    const n = mel[s % 16]; if (n) note(hz(n), 0, .34, tune === 5 ? 'square' : 'sine', music, tune === 5 ? .18 : .5);
  };
  return {
    vol, level, init, play: n => { init(); (FX[n] || []).forEach(([p, at, len]) => note(hz(p), at, len, n === 'bad' || n === 'hit' ? 'sawtooth' : 'triangle', fx, n === 'bad' ? .2 : .45)); },
    pad: i => { init(); note(hz([3, 7, 10, 15, 19, 22][i]), 0, .4, 'triangle', fx, .6); },
    music: i => { tune = i; if (!timer) timer = setInterval(tick, 190); },
  };
})();
