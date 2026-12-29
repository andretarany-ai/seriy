// Весь звук синтезируется на лету, без аудиофайлов.
let ctx, out, verb, muted = false, noiseBuf;
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* старый iOS */ } // звук и при беззвучном режиме айфона
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.connect(ctx.destination);
    out = ctx.createGain(); out.gain.value = muted ? 0 : .8; out.connect(comp);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const len = ctx.sampleRate * 1.5, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); for (let i = 0; i < len; i++) b[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < 900 ? i / 900 : 1); }
    verb = ctx.createConvolver(); verb.buffer = ir; const vg = ctx.createGain(); vg.gain.value = .5; verb.connect(vg).connect(out);
  }
  if (ctx.state !== 'running') ctx.resume();
}
export function setMuted(m) { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : .8, ctx.currentTime, .02); }
const live = () => ctx && ctx.state === 'running';
function env(g, t, a, peak, d) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
function noise(t, { type = 'lowpass', f0 = 2000, f1 = f0, q = .7, a = .002, peak = .5, d = .2, wet = 0 }) {
  peak *= type === 'bandpass' ? 2.4 : type === 'highpass' ? 1.5 : 1; // узкие полосы тише, выравниваем
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d);
  const g = ctx.createGain(); env(g, t, a, peak, d); s.connect(f).connect(g).connect(out);
  if (wet) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w).connect(verb); }
  s.start(t, Math.random()); s.stop(t + a + d + .05);
}
function tone(t, { type = 'sine', f0 = 440, f1 = f0, a = .003, peak = .3, d = .2, wet = 0, lp = 0 }) {
  if (type === 'square') peak *= 1.5;
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d);
  const g = ctx.createGain(); env(g, t, a, peak, d); let n = o;
  if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(lp * .4, t); f.frequency.exponentialRampToValueAtTime(lp, t + .05); o.connect(f); n = f; }
  n.connect(g).connect(out); if (wet) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w).connect(verb); }
  o.start(t); o.stop(t + a + d + .05);
}
const S = {
  slam(t) { tone(t, { f0: 150, f1: 38, peak: .8, d: .32 }); noise(t, { f0: 1800, f1: 200, peak: .25, d: .12 }); },
  whoosh(t) { noise(t, { type: 'bandpass', f0: 300, f1: 2600, q: 1.2, a: .14, peak: .18, d: .2 }); },
  tick(t) { tone(t, { type: 'square', f0: 900, f1: 500, peak: .06, d: .04 }); },
  tap(t) { tone(t, { f0: 420, f1: 190, peak: .35, d: .09 }); },
  rise(t) { tone(t, { type: 'triangle', f0: 90, f1: 520, a: .25, peak: .3, d: .3 }); },
  heart(t) { tone(t, { f0: 95, f1: 42, peak: .9, d: .16 }); tone(t + .19, { f0: 78, f1: 38, peak: .7, d: .2 }); },
  star(t) { for (let i = 0; i < 7; i++) tone(t + i * .06, { f0: 900 * Math.pow(1.122, [0, 4, 7, 11, 14, 16, 19][i]), peak: .06, d: .35, wet: .6 }); },
  bad(t) { tone(t, { type: 'sawtooth', f0: 150, f1: 95, peak: .28, d: .3, lp: 1400 }); tone(t, { type: 'sawtooth', f0: 158, f1: 99, peak: .28, d: .3, lp: 1400 }); },
  good(t) { [523, 659, 784, 1047].forEach((f, i) => tone(t + i * .07, { type: 'triangle', f0: f, peak: .22, d: .25, wet: .2 })); },
  glitch(t) { for (let i = 0; i < 9; i++) noise(t + i * .055, { type: 'bandpass', f0: 400 + Math.random() * 5000, q: 6, peak: .5, d: .035 }); tone(t, { type: 'square', f0: 70, f1: 40, peak: .3, d: .5 }); },
  shot(t) {
    noise(t, { type: 'highpass', f0: 2600, f1: 900, a: .0008, peak: .8, d: .05, wet: .5 });
    noise(t, { f0: 5200, f1: 160, a: .001, peak: 1, d: .24, wet: .9 });
    tone(t, { f0: 190, f1: 34, a: .001, peak: 1, d: .2, wet: .3 });
    noise(t + .055, { type: 'bandpass', f0: 3400, f1: 2400, q: 3, peak: .13, d: .03 });
  },
  ding(t) { [1, 1.51, 2.32, 3.17, 4.4].forEach((k, i) => tone(t + .015, { f0: 1180 * k, peak: .2 / (i + 1), d: .7 / (1 + i * .5), wet: .35 })); },
  thock(t) { noise(t + .015, { type: 'bandpass', f0: 900, f1: 320, q: 1.4, peak: .6, d: .08, wet: .2 }); },
  brass(t) { const f = 4200 + Math.random() * 900; tone(t, { f0: f, peak: .035, d: .1, wet: .3 }); tone(t + .11, { f0: f * 1.06, peak: .02, d: .08, wet: .3 }); },
  empty(t) { noise(t, { type: 'bandpass', f0: 2600, q: 5, peak: .3, d: .025 }); },
  mag(t) { noise(t, { type: 'bandpass', f0: 1500, q: 4, peak: .5, d: .05 }); noise(t + .42, { type: 'bandpass', f0: 1900, q: 4, peak: .6, d: .05 }); noise(t + .74, { type: 'bandpass', f0: 2800, q: 4, peak: .5, d: .04 }); noise(t + .8, { type: 'bandpass', f0: 1700, q: 4, peak: .6, d: .05 }); },
  servo(t) { tone(t, { type: 'sawtooth', f0: 140, f1: 240, a: .03, peak: .035, d: .16, lp: 900 }); },
  jump(t) { tone(t, { type: 'square', f0: 210, f1: 460, peak: .09, d: .1, lp: 2600 }); },
  land(t) { noise(t, { f0: 700, f1: 200, peak: .18, d: .05 }); },
  die(t) { noise(t, { f0: 3800, f1: 240, peak: .55, d: .16 }); tone(t, { type: 'square', f0: 320, f1: 60, peak: .16, d: .2, lp: 1800 }); },
  check(t) { tone(t, { type: 'square', f0: 660, peak: .07, d: .07 }); tone(t + .08, { type: 'square', f0: 990, peak: .07, d: .14 }); },
  boom(t) { noise(t, { f0: 1400, f1: 90, peak: .5, d: .5, wet: .7 }); tone(t, { f0: 90, f1: 32, peak: .5, d: .35 }); for (let i = 0; i < 9; i++) noise(t + .25 + Math.random() * .6, { type: 'highpass', f0: 4200, peak: .08, d: .025, wet: .4 }); },
  // интерфейс и текст
  swipe(t) { noise(t, { type: 'bandpass', f0: 900, f1: 3800, q: .9, a: .09, peak: .13, d: .16 }); },
  flip(t) { for (let i = 0; i < 4; i++) noise(t + i * .045, { type: 'bandpass', f0: 1500 + i * 500, q: 3, peak: .22, d: .03 }); tone(t + .16, { f0: 260, f1: 130, peak: .3, d: .1 }); },
  slide(t) { noise(t, { type: 'bandpass', f0: 3200, f1: 500, q: 1.3, a: .05, peak: .22, d: .3 }); tone(t + .3, { f0: 140, f1: 60, peak: .4, d: .14 }); },
  swell(t) { [196, 294, 392].forEach((f, i) => tone(t + i * .06, { type: 'triangle', f0: f * .5, f1: f, a: .2, peak: .1, d: .4, wet: .4 })); },
  tumble(t) { for (let i = 0; i < 8; i++) { const a = t + .22 + i * .075; tone(a, { f0: 200 - i * 9, f1: 60, peak: .35, d: .08 }); noise(a, { f0: 1500, f1: 300, peak: .13, d: .04 }); } },
  pop(t) { tone(t, { f0: 330, f1: 760, peak: .2, d: .07 }); },
  hover(t) { tone(t, { f0: 620, f1: 700, peak: .045, d: .035 }); },
  key(t) { noise(t, { type: 'bandpass', f0: 2300, q: 3, peak: .25, d: .025 }); tone(t, { f0: 300, f1: 180, peak: .14, d: .04 }); },
  load(t, v = 0) { tone(t, { type: 'triangle', f0: 180 + v * 620, peak: .07, d: .06 }); },
  coin(t) { tone(t, { type: 'square', f0: 988, peak: .07, d: .07 }); tone(t + .08, { type: 'square', f0: 1319, peak: .07, d: .35, wet: .3 }); },
  // тир
  grab(t) { noise(t, { f0: 900, f1: 300, a: .05, peak: .25, d: .14 }); noise(t + .1, { type: 'bandpass', f0: 1900, q: 4, peak: .45, d: .05 }); noise(t + .19, { type: 'bandpass', f0: 1200, q: 3, peak: .35, d: .06 }); },
  beep(t) { tone(t, { type: 'square', f0: 620, peak: .09, d: .13, wet: .25 }); },
  go(t) { tone(t, { type: 'square', f0: 1240, peak: .11, d: .38, wet: .35 }); },
  ricochet(t) { const f = 2400 + Math.random() * 1500; noise(t + .02, { type: 'bandpass', f0: 1300, f1: 400, peak: .3, d: .07, wet: .4 }); if (Math.random() < .45) tone(t + .03, { f0: f, f1: f * .35, peak: .07, d: .35, wet: .6 }); },
  clank(t) { noise(t, { type: 'bandpass', f0: 700, f1: 380, q: 3, peak: .28, d: .09, wet: .35 }); tone(t, { f0: 320, f1: 290, peak: .09, d: .16, wet: .3 }); },
  fail(t) { [392, 370, 349, 262].forEach((f, i) => tone(t + i * .19, { type: 'triangle', f0: f, f1: i === 3 ? f * .84 : f, peak: .26, d: i === 3 ? .7 : .17, wet: .2 })); },
  // платформер
  step(t) { noise(t, { type: 'bandpass', f0: 1700 + Math.random() * 900, q: 1.2, peak: .08, d: .03 }); },
  scrape(t) { noise(t, { type: 'bandpass', f0: 2600 + Math.random() * 900, q: 1.5, peak: .06, d: .05 }); },
  walljump(t) { tone(t, { type: 'square', f0: 290, f1: 640, peak: .09, d: .1, lp: 2900 }); noise(t, { f0: 1600, f1: 400, peak: .15, d: .05 }); },
  crumble(t) { for (let i = 0; i < 7; i++) noise(t + i * .05 + Math.random() * .03, { type: 'bandpass', f0: 500 + Math.random() * 700, q: 2, peak: .22, d: .05 }); },
  spawn(t) { tone(t, { type: 'square', f0: 180, f1: 540, a: .02, peak: .06, d: .16, lp: 2000 }); },
  gift(t) { S.crumble(t); [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(t + .12 + i * .075, { type: 'square', f0: f, peak: .065, d: .22, wet: .35 })); },
  // показ
  spin(t) { noise(t, { type: 'bandpass', f0: 260, f1: 1900, q: 1.1, a: .45, peak: .24, d: .55 }); },
  camera(t) { noise(t, { type: 'bandpass', f0: 3400, q: 3, peak: .3, d: .02 }); noise(t + .07, { type: 'bandpass', f0: 2300, q: 3, peak: .3, d: .03 }); },
  zip(t) { for (let i = 0; i < 26; i++) noise(t + i * .016, { type: 'bandpass', f0: 1500 + i * 110, q: 5, peak: .15, d: .011 }); },
  heat(t) { tone(t, { type: 'sawtooth', f0: 55, f1: 110, a: .9, peak: .16, d: 1.5, lp: 700 }); tone(t, { type: 'triangle', f0: 220, f1: 660, a: 1.1, peak: .07, d: 1.2, wet: .5 }); for (let i = 0; i < 16; i++) noise(t + Math.random() * 1.9, { type: 'highpass', f0: 3800, peak: .07, d: .02 }); },
  wire(t) { for (let i = 0; i < 24; i++) noise(t + i * .06 + Math.random() * .03, { type: 'highpass', f0: 3200, peak: .09, d: .022, wet: .2 }); tone(t, { type: 'sawtooth', f0: 100, f1: 200, a: 1.1, peak: .08, d: .7, lp: 900 }); },
  glug(t) { [0, .13, .25, .4].forEach((d, i) => { tone(t + d, { f0: 230 + i * 50, f1: 520 + i * 70, a: .02, peak: .3, d: .08 }); noise(t + d, { type: 'bandpass', f0: 700, f1: 1400, q: 4, peak: .1, d: .07 }); }); },
  joke(t) { [311, 294, 277].forEach((f, i) => tone(t + .3 + i * .3, { type: 'sawtooth', f0: f, f1: f * .97, a: .03, peak: .2, d: .26, lp: 1500, wet: .2 })); tone(t + 1.2, { type: 'sawtooth', f0: 262, f1: 205, a: .03, peak: .22, d: 1, lp: 1300, wet: .3 }); },
  boing(t) { tone(t, { type: 'triangle', f0: 170, f1: 720, peak: .3, d: .16 }); tone(t + .15, { type: 'triangle', f0: 720, f1: 260, peak: .22, d: .24 }); },
  party(t) { noise(t, { f0: 2600, f1: 300, peak: .6, d: .12, wet: .4 }); tone(t, { f0: 240, f1: 60, peak: .5, d: .12 }); for (let i = 0; i < 12; i++) noise(t + .12 + Math.random() * .7, { type: 'highpass', f0: 5200, peak: .035, d: .03 }); },
  launch(t) { tone(t, { f0: 420, f1: 1500, a: .1, peak: .035, d: .55, wet: .3 }); },
  fanfare(t) {
    const br = (f, at, d, p = .13) => [1, 1.004, .5].forEach(k => tone(t + at, { type: 'sawtooth', f0: f * k, a: .03, peak: p, d, lp: 2600, wet: .3 }));
    const G = 392, C = 523.25, E = 659.25, G5 = 784, C6 = 1046.5;
    [[G, 0], [G, .16], [G, .32]].forEach(([f, a]) => br(f, a, .14));
    br(C, .48, .5); br(G, 1, .2); br(C, 1.2, .16); br(E, 1.38, .2);
    [C, E, G5].forEach(f => br(f, 1.62, .55, .09)); [E, G5, C6].forEach(f => br(f, 2.2, 1.7, .09));
    for (const a of [0, .48, 1.62, 2.2]) noise(t + a, { type: 'highpass', f0: 5000, peak: .16, d: a === 2.2 ? 1.4 : .3 }), tone(t + a, { f0: 110, f1: 60, peak: .5, d: .3 });
  },
};
export function play(n, v) { if (live() && !muted) S[n](ctx.currentTime + .001, v); }

// фоновые петли: гул тира, ветер, пилы, накал. Громкость можно крутить на ходу
const L = {
  range: [['noise', 'lowpass', 170, .5, .34], ['sine', null, 100, 0, .02], ['sawtooth', 'bandpass', 200, 4, .012]],
  wind: [['noise', 'bandpass', 480, .8, .075], ['noise', 'bandpass', 1150, 3, .018]],
  saw: [['noise', 'bandpass', 2900, 5, .3], ['sawtooth', 'lowpass', 88, 1, .1]],
  heat: [['sawtooth', 'lowpass', 55, 1, .07], ['noise', 'highpass', 5200, .5, .012]],
};
export function loop(name, vol = 1) {
  let g, src = [], want = vol, dead = false;
  const start = () => {
    if (g || dead || !live()) return; g = ctx.createGain(); g.gain.value = 0; g.connect(out);
    for (const [type, filt, f, q, a] of L[name]) {
      let s; if (type === 'noise') { s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; } else { s = ctx.createOscillator(); s.type = type; s.frequency.value = f; }
      const k = ctx.createGain(); k.gain.value = a; let n = s;
      if (filt) { const b = ctx.createBiquadFilter(); b.type = filt; b.frequency.value = type === 'noise' ? f : f * 5; b.Q.value = q; s.connect(b); n = b; if (name === 'wind') { const o = ctx.createOscillator(), d = ctx.createGain(); o.frequency.value = .13 + Math.random() * .1; d.gain.value = f * .4; o.connect(d).connect(b.frequency); o.start(); src.push(o); } }
      n.connect(k).connect(g); s.start(); src.push(s);
    }
    g.gain.setTargetAtTime(want, ctx.currentTime, .3);
  };
  start(); const iv = setInterval(start, 400);
  return {
    vol(v) { if (Math.abs(v - want) < .01) return; want = v; if (g) g.gain.setTargetAtTime(v, ctx.currentTime, .06); },
    stop() { if (dead) return; dead = true; clearInterval(iv); if (g) { g.gain.setTargetAtTime(0, ctx.currentTime, .12); setTimeout(() => { src.forEach(s => s.stop()); g.disconnect(); }, 800); } },
  };
}
