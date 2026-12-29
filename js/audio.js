// Весь звук синтезируется на лету, без аудиофайлов.
let ctx, out, verb, muted = false, noiseBuf;
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.connect(ctx.destination);
    out = ctx.createGain(); out.gain.value = muted ? 0 : .8; out.connect(comp);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const len = ctx.sampleRate * 1.5, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); for (let i = 0; i < len; i++) b[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < 900 ? i / 900 : 1); }
    verb = ctx.createConvolver(); verb.buffer = ir; const vg = ctx.createGain(); vg.gain.value = .5; verb.connect(vg).connect(out);
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export function setMuted(m) { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : .8, ctx.currentTime, .02); }
const live = () => ctx && ctx.state === 'running';
function env(g, t, a, peak, d) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
function noise(t, { type = 'lowpass', f0 = 2000, f1 = f0, q = .7, a = .002, peak = .5, d = .2, wet = 0 }) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d);
  const g = ctx.createGain(); env(g, t, a, peak, d); s.connect(f).connect(g).connect(out);
  if (wet) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w).connect(verb); }
  s.start(t, Math.random()); s.stop(t + a + d + .05);
}
function tone(t, { type = 'sine', f0 = 440, f1 = f0, a = .003, peak = .3, d = .2, wet = 0, lp = 0 }) {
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
  fanfare(t) {
    const br = (f, at, d, p = .13) => [1, 1.004, .5].forEach(k => tone(t + at, { type: 'sawtooth', f0: f * k, a: .03, peak: p, d, lp: 2600, wet: .3 }));
    const G = 392, C = 523.25, E = 659.25, G5 = 784, C6 = 1046.5;
    [[G, 0], [G, .16], [G, .32]].forEach(([f, a]) => br(f, a, .14));
    br(C, .48, .5); br(G, 1, .2); br(C, 1.2, .16); br(E, 1.38, .2);
    [C, E, G5].forEach(f => br(f, 1.62, .55, .09)); [E, G5, C6].forEach(f => br(f, 2.2, 1.7, .09));
    for (const a of [0, .48, 1.62, 2.2]) noise(t + a, { type: 'highpass', f0: 5000, peak: .16, d: a === 2.2 ? 1.4 : .3 }), tone(t + a, { f0: 110, f1: 60, peak: .5, d: .3 });
  },
};
export function play(n) { if (live() && !muted) S[n](ctx.currentTime + .001); }
