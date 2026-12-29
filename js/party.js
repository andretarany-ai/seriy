// Конфетти и салют на одном канвасе.
import { play } from './audio.js';
const COL = ['#ff4320', '#ffd21f', '#dfe9ff', '#ff9fd0', '#2417e0', '#fff'];
const cv = document.getElementById('fx'), g = cv.getContext('2d');
let conf = [], spk = [], rockets = [], run = false, W, H, last;
const rnd = (a, b) => a + Math.random() * (b - a);
function size() { const d = Math.min(devicePixelRatio, 2); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); }
addEventListener('resize', () => run && size());
function start() { if (run) return; run = true; size(); last = performance.now(); requestAnimationFrame(loop); }
export function cannons(n = 90) {
  start(); play('party');
  for (const side of [0, 1]) for (let i = 0; i < n; i++) {
    const a = rnd(-1.45, -.75), v = rnd(.7, 1.75) * Math.max(H, 620);
    conf.push({ x: side ? W + 10 : -10, y: H * rnd(.75, .95), vx: Math.cos(a) * v * (side ? -1 : 1) * .8, vy: Math.sin(a) * v, w: rnd(6, 15), h: rnd(10, 26), r: rnd(0, 6), vr: rnd(-9, 9), t: rnd(0, 6), vt: rnd(5, 14), c: COL[i % COL.length], s: i % 5 === 0, life: rnd(3.5, 6) });
  }
}
export function firework(x = rnd(.12, .88) * innerWidth) { start(); play('launch'); rockets.push({ x, y: H, vy: -rnd(.95, 1.25) * H, ty: rnd(.12, .42) * H, c: COL[Math.random() * COL.length | 0] }); }
let run_id = 0;
export async function show(sec = 7) { const id = ++run_id, end = performance.now() + sec * 1000; cannons(); while (id === run_id && performance.now() < end) { firework(); if (Math.random() < .4) firework(); await new Promise(r => setTimeout(r, rnd(280, 620))); } }
export function clear() { run_id++; conf = []; spk = []; rockets = []; }
function loop(now) {
  const dt = Math.min(.033, (now - last) / 1000); last = now; g.clearRect(0, 0, W, H);
  rockets = rockets.filter(r => {
    r.y += r.vy * dt; r.vy *= 1 - .9 * dt; g.fillStyle = r.c; g.fillRect(r.x - 2, r.y, 4, 22);
    if (r.y > r.ty && r.vy < -60) return true;
    play('boom'); const n = 64, c2 = COL[Math.random() * COL.length | 0], R = rnd(.28, .5) * Math.min(W, H) * 2.1;
    for (let i = 0; i < n; i++) { const a = i / n * 6.283, k = i % 2 ? 1 : .58; spk.push({ x: r.x, y: r.y, px: r.x, py: r.y, vx: Math.cos(a) * R * k, vy: Math.sin(a) * R * k, c: i % 2 ? r.c : c2, l: 1, d: rnd(.7, 1.05) }); }
    return false;
  });
  g.lineCap = 'round';
  spk = spk.filter(s => { s.px = s.x; s.py = s.y; s.vx *= 1 - 2.1 * dt; s.vy = s.vy * (1 - 2.1 * dt) + 170 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.l -= dt * s.d; if (s.l <= 0) return false; g.strokeStyle = s.c; g.lineWidth = 5 * s.l + .5; g.beginPath(); g.moveTo(s.x - s.vx * .035, s.y - s.vy * .035); g.lineTo(s.x, s.y); g.stroke(); return true; });
  conf = conf.filter(p => {
    p.vx *= 1 - 1.5 * dt; p.vy = p.vy * (1 - 1.5 * dt) + 620 * dt; p.x += (p.vx + Math.sin(p.t) * 40) * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.t += p.vt * dt; p.life -= dt;
    if (p.y > H + 40 || p.life < 0) return false;
    g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c;
    if (p.s) { g.strokeStyle = p.c; g.lineWidth = 4; g.beginPath(); for (let i = 0; i < 12; i++) g.lineTo(i * 4 - 22, Math.sin(i + p.t) * 6); g.stroke(); } else { g.scale(1, Math.cos(p.t)); g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }
    g.restore(); return true;
  });
  if (conf.length + spk.length + rockets.length) requestAnimationFrame(loop); else { run = false; g.clearRect(0, 0, W, H); }
}
