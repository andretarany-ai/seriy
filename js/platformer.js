// Платформер в духе Super Meat Boy: пиксельный мир в низком разрешении, голова Сереги — поверх.
import { TS, W, H, STEP, PW, PH, makeLevel, newState, step, sawPos } from './platform-core.js';
import { play as snd, loop } from './audio.js';
const TOUCH = matchMedia('(pointer: coarse)').matches, gsap = window.gsap;
const UP = 14, DN = 18; // запас рядов сверху и снизу для высоких экранов
const C = { sky: ['#1a0833', '#2a0d4a', '#471461', '#7a1f6b', '#b8345f', '#ff6a45', '#ffae3d'], ink: '#14062a', b0: '#241046', b1: '#321a5c', b2: '#452a78', edge: '#6a4aa8', snow: '#eaf1ff', snow2: '#a9bdf0', red: '#ff4320', red2: '#b01f1a', lemon: '#ffd21f' };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };
const hash = (x, y) => { let n = (x * 374761393 + y * 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const px = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

function drawTiles(L) {
  const [c, g] = mk(W * TS, (H + UP + DN) * TS); const at = (x, y) => { x = Math.max(0, Math.min(W - 1, x)); y = Math.max(0, Math.min(H - 1, y)); return L.g[y][x] === 1; };
  for (let ty = -UP; ty < H + DN; ty++) for (let tx = 0; tx < W; tx++) {
    if (!at(tx, ty)) continue; const x = tx * TS, y = (ty + UP) * TS, u = at(tx, ty - 1) || ty <= 0, d = at(tx, ty + 1) || ty >= H - 1, l = at(tx - 1, ty), r = at(tx + 1, ty);
    let dep = 0; for (let k = 1; k < 5; k++) if (at(tx - k, ty) && at(tx + k, ty) && at(tx, ty - k) && at(tx, ty + k)) dep = k; else break;
    px(g, dep > 1 ? C.ink : dep ? '#1b0b38' : C.b0, x, y, TS, TS);
    if (dep < 2) { const off = ty % 2 * 8; for (const [bx, by] of [[off, 0], [(off + 8) % 16, 8]]) { px(g, hash(tx * 2 + bx, ty * 2 + by) > .55 ? C.b1 : dep ? '#200e40' : '#2a1450', x + bx % 16, y + by, 7, 7); if (hash(tx + bx * 7, ty + by * 3) > .82) px(g, C.b2, x + bx % 16 + 1, y + by + 1, 3, 1); } }
    if (!l) { px(g, C.edge, x, y, 1, TS); px(g, C.b2, x + 1, y, 1, TS); } if (!r) { px(g, C.b2, x + TS - 2, y, 1, TS); px(g, C.ink, x + TS - 1, y, 1, TS); }
    if (!d) { px(g, C.ink, x, y + TS - 2, TS, 2); for (let i = 0; i < TS; i += 3) { const n = hash(tx * 16 + i, ty) * 9 - 3 | 0; if (n > 0) { px(g, C.snow2, x + i, y + TS, 2, n); px(g, C.snow, x + i, y + TS, 1, n + 1); } } }
    if (!u) { for (let i = 0; i < TS; i++) { const n = 3 + (hash((tx * TS + i) >> 1, ty) * 4 | 0); px(g, C.snow2, x + i, y, 1, n + 1); px(g, C.snow, x + i, y - 1, 1, n); } }
  }
  return [c, g];
}
function drawFar(w, h, seed, col, win, base) { // силуэты заводов
  const [c, g] = mk(w, h); let x = 0, i = seed;
  while (x < w) { const bw = 18 + hash(i, 1) * 44 | 0, bh = base * (.35 + hash(i, 2) * .65) | 0; px(g, col, x, h - bh, bw, bh); if (hash(i, 3) > .6) { const cx = x + bw * .3 | 0; px(g, col, cx, h - bh - 34, 7, 34); px(g, col, cx - 1, h - bh - 36, 9, 3); } if (hash(i, 4) > .55) for (let k = 0; k < bw; k += 9) for (let j = 0; j < 7; j++) px(g, col, x + k + j, h - bh - j, 1, j);
    for (let wy = h - bh + 7; wy < h - 6; wy += 9) for (let wx = x + 4; wx < x + bw - 5; wx += 7) if (hash(wx * 3 + seed, wy) > .74) px(g, win, wx, wy, 3, 4); x += bw + (hash(i, 5) * 10 | 0) - 2; i++; }
  return c;
}
function sawFrames(r) { // циркулярка, честно по пикселям
  const n = r > 15 ? 14 : 10, R = r + 3, F = []; for (let f = 0; f < 6; f++) {
    const [c, g] = mk(R * 2 + 1, R * 2 + 1); for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const d = Math.hypot(x, y); let a = Math.atan2(y, x) / 6.2832 * n + f / 6; a -= Math.floor(a); const edge = r - 4 + (1 - a) * 6.5; if (d > edge + 1) continue;
      let col = d > edge - .4 ? C.ink : d > r - 5 ? '#eef3ff' : d > r - 6.4 ? '#5c6592' : ((Math.atan2(y, x) + 3.15) * 4 + f * .7 | 0) % 5 === 0 ? '#c2cdf0' : '#96a2cf';
      if (d < r * .34) col = '#5c6592'; if (d < r * .24) col = C.red; if (d < 1.6) col = C.ink; if (d > r - 6 && d < edge - .4 && ((Math.atan2(y, x) / 6.2832 * n + 40 | 0) % 4 === 0)) col = d > r - 3 ? C.red : '#ff7a5c'; px(g, col, x + R, y + R); } F.push(c);
  } return F;
}
function drawGift() {
  const [c, g] = mk(26, 26); px(g, C.ink, 1, 9, 24, 17); px(g, C.lemon, 2, 10, 22, 15); px(g, '#ffb01f', 2, 21, 22, 4); px(g, '#fff0a0', 3, 14, 2, 7); px(g, C.ink, 0, 7, 26, 8); px(g, '#ffe05c', 1, 8, 24, 5); px(g, C.red, 10, 8, 6, 17); px(g, '#ff8a6b', 11, 8, 2, 17); px(g, C.red2, 15, 13, 1, 12);
  for (const s of [0, 1]) { const f = (x, w) => s ? 26 - x - w : x; px(g, C.ink, f(3, 10), 0, 10, 8); px(g, C.red, f(4, 8), 1, 8, 6); px(g, '#ff8a6b', f(5, 4), 2, 4, 2); px(g, C.red2, f(7, 3), 4, 3, 2); } px(g, C.ink, 10, 3, 6, 5); px(g, C.red, 11, 4, 4, 4); return c;
}
function body(g, x, y, s, run) { // тельце 10×11, y — подошвы
  const f = s.face, air = !s.on, k = run | 0, R = (c, a, b, w, h) => px(g, c, f > 0 ? x + a : x + 10 - a - w, y + b, w, h);
  const legs = air ? (s.vy < 0 ? [[1, -4, 3, 3], [6, -3, 3, 3]] : [[0, -4, 3, 3], [7, -4, 3, 3]]) : Math.abs(s.vx) < 12 ? [[2, -4, 2, 4], [6, -4, 2, 4]] : [[[0, -4, 3, 3], [7, -4, 2, 4]], [[2, -4, 3, 3], [5, -4, 2, 4]], [[4, -4, 2, 4], [2, -5, 3, 3]], [[7, -4, 3, 3], [0, -5, 3, 3]]][k % 4];
  for (const [a, b, w, h] of legs) { R(C.ink, a, b, w, h); R(C.lemon, a, b + h - 1, w + 1, 1); }
  R(C.ink, 0, -12, 10, 9); R(C.red, 1, -11, 8, 7); R('#ff7a5c', 6, -11, 2, 6); R(C.red2, 1, -6, 8, 2); R(C.lemon, 4, -11, 2, 1);
  if (s.wall) R(C.red, 9, -11, 3, 3); else if (air) { R(C.red, -2, -12, 3, 3); R(C.red, 9, -12, 3, 3); } else { const m = [0, 1, 0, -1][k % 4] * (Math.abs(s.vx) > 12); R(C.red2, 3 + m * 3, -9, 3, 4); R(C.ink, 3 + m * 3, -5, 3, 1); }
}

let img; export async function load() { if (img) return; const i = new Image(); i.src = new URL('../assets/img/head.webp', import.meta.url).href; await i.decode(); img = i; }
export async function create(root) {
  await load();
  const [head, hg] = mk(56, 85); hg.imageSmoothingEnabled = true; hg.imageSmoothingQuality = 'high'; hg.drawImage(img, 0, 0, 56, 85);
  const cv = document.createElement('canvas'), out = cv.getContext('2d', { alpha: false }), [lo, g] = mk(8, 8); root.replaceChildren(cv);
  const L = makeLevel(), [tiles, tg] = drawTiles(L), saws = {}, gift = drawGift(); for (const s of L.saws) saws[s.r] ??= sawFrames(s.r);
  const far = drawFar(700, 170, 11, '#5e1a63', '#ff9a4a', 120), mid = drawFar(900, 150, 57, '#33104f', '#ffd21f', 105);
  let S, VW, VH, sky; const size = () => {
    const d = Math.min(devicePixelRatio || 1, 3), w = cv.width = innerWidth * d | 0, h = cv.height = innerHeight * d | 0; S = Math.max(1, Math.floor(Math.min(w / (w > h ? 340 : 205), h / 195))); VW = lo.width = Math.ceil(w / S); VH = lo.height = Math.ceil(h / S); g.imageSmoothingEnabled = false; out.imageSmoothingEnabled = false;
    let sg; [sky, sg] = mk(VW, VH); const n = C.sky.length; for (let y = 0; y < VH; y++) { const f = y / VH * (n - .6), i = f | 0; for (let x = 0; x < VW; x++) px(sg, C.sky[Math.min(n - 1, i + ((f - i) > [.2, .7, .45, .95][(x & 1) + (y & 1) * 2] ? 1 : 0))], x, y); }
    const cx = VW * .7 | 0, cy = VH * .5 | 0, R = Math.min(VW, VH) * .2 | 0; for (let y = -R; y <= R; y++) { const q = Math.sqrt(R * R - y * y) | 0; if (y > 0 && y % 7 < y / R * 4) continue; px(sg, y < 0 ? '#fff0a0' : C.lemon, cx - q, cy + y, q * 2, 1); }
  }; size(); addEventListener('resize', size);

  /* управление */
  const inp = { l: 0, r: 0, j: 0 }, KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'j', ArrowUp: 'j', KeyW: 'j', KeyZ: 'j', KeyX: 'j' }; let moved = false;
  const kd = e => { const k = KEY[e.code]; if (k) { inp[k] = 1; moved = true; e.preventDefault(); } }, ku = e => { const k = KEY[e.code]; if (k) inp[k] = 0; }, blur = () => { inp.l = inp.r = inp.j = 0; };
  addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', blur);
  const hud = document.createElement('div'); hud.className = 'hud on'; hud.innerHTML = `<div class="panel" style="transition:opacity .5s"><p>${TOUCH ? 'Добеги до подарка. От стен тоже можно отпрыгивать.' : 'Стрелки или A и D — бежать, пробел — прыгать. От стен тоже можно отпрыгивать. Добеги до подарка.'}</p></div>`; root.append(hud); const hint = hud.firstChild; if (TOUCH) hint.style.bottom = '130px', hint.style.background = 'none';
  const pads = {}; if (TOUCH) {
    for (const [k, p, n] of [['l', 'M16 4 6 12l10 8z', 'Влево'], ['r', 'M8 4l10 8-10 8z', 'Вправо'], ['j', 'M4 15l8-10 8 10z', 'Прыжок']]) { const b = document.createElement('button'); b.type = 'button'; b.className = 'pad ' + k; b.setAttribute('aria-label', n); b.innerHTML = `<svg viewBox="0 0 24 24"><path d="${p}"/></svg>`; root.append(b); pads[k] = b; }
    // палец может съезжать с кнопки на кнопку
    const T = e => { if (!e.target.closest?.('#mute')) e.preventDefault(); const now = { l: 0, r: 0, j: 0 }; for (const t of e.touches) { if (t.clientX > innerWidth * .58) { now.j = 1; continue; } const m = pads.l.getBoundingClientRect(); if (t.clientX < m.right + 6) now.l = 1; else now.r = 1; } for (const k in now) { if (now[k]) moved = true; inp[k] = now[k]; pads[k].classList.toggle('dn', !!now[k]); } };
    for (const e of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) root.addEventListener(e, T, { passive: false });
  }

  let s = newState(L), acc = 0, last = performance.now(), raf, dead = 0, done, won = 0, run = 0, stepN = 0, scr = 0, crN = 0, sq = 0, shakeT = 0, T0 = 0, trail = 0; const cam = { x: 0, y: 0 }, parts = [], snow = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), z: .4 + Math.random() }));
  const wind = loop('wind'), whir = loop('saw', 0);
  const boom = (x, y, n, cols, v = 150) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, k = Math.random() * v; parts.push({ x, y, vx: Math.cos(a) * k, vy: Math.sin(a) * k - 50, l: .3 + Math.random() * .6, c: cols[i % cols.length], s: 1 + Math.random() * 2.6 | 0 }); } };
  const stain = (x, y, vert) => { const Y = y + UP * TS; tg.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 5; i++) { const o = Math.random() * 10 - 5 | 0, d = Math.random() * Math.random() * 6 | 0; px(tg, Math.random() < .6 ? C.red : C.red2, (vert ? x + (vert > 0 ? d : -d - 1) : x + o) | 0, (vert ? Y + o : Y + d - 1) | 0, vert ? 1 : 2, vert ? 2 : 1); } tg.globalCompositeOperation = 'source-over'; };
  const focus = () => [s.x + PW / 2 + s.face * VW * .07 - VW / 2, s.y - VH * (TOUCH && VH > VW ? .44 : .55)];
  const clampCam = () => { cam.x = Math.max(0, Math.min(W * TS - VW, cam.x)); const lo = -UP * TS, hi = (H + DN) * TS - VH; cam.y = VH < H * TS ? Math.max(0, Math.min(H * TS - VH, cam.y)) : Math.max(lo, Math.min(hi, (H * TS - VH) * (TOUCH ? .22 : .5))); };
  [cam.x, cam.y] = focus(); clampCam();

  function tick() {
    if (won) { won += STEP; s.t += STEP; return; }
    if (dead > 0) { dead -= STEP; s.t += STEP; if (dead <= 0) { const t = s.t, c = s.c; s = newState(L, c); s.t = t; snd('spawn'); s.was = true; boom(s.x + 5, s.y + 10, 12, [C.snow, C.lemon], 80); } return; }
    step(L, s, inp); if (s.ev & 1) { snd(s.wh > 0 ? 'walljump' : 'jump'); sq = -.28; boom(s.x + 5, s.y + PH, 5, [C.snow, C.snow2], 60); } if (s.ev & 2) { snd('land'); sq = .3; boom(s.x + 5, s.y + PH, 7, [C.snow, C.snow2], 70); stain(s.x + 5, s.y + PH, 0); }
    if (s.ev & 8) { snd('check'); boom(s.x + 5, s.y, 16, [C.lemon, C.red], 120); }
    if (s.ev & 4) { snd('die'); dead = .42; shakeT = .25; boom(s.x + 5, s.y + 10, 46, [C.red, C.red, C.lemon, C.snow], 230); }
    if (s.ev & 16) { won = .001; snd('gift'); whir.vol(0); boom(L.gift.x * TS, L.gift.y * TS - 14, 60, [C.lemon, C.red, C.snow, '#ff9fd0'], 260); setTimeout(finish, 1300); }
    if ((trail += STEP) > .035) { trail = 0; if (s.on && Math.abs(s.vx) > 30) stain(s.x + 5, s.y + PH, 0); else if (s.wall) { stain(s.wall > 0 ? s.x + PW : s.x, s.y + 12, s.wall); if (s.vy > 0) boom(s.wall > 0 ? s.x + PW : s.x, s.y + 6, 1, [C.snow], 40); } }
    run += Math.abs(s.vx) * STEP * .085; if (s.on && (run / 2 | 0) !== stepN) { stepN = run / 2 | 0; snd('step'); } if (s.wall && s.vy > 40 && (scr += STEP) > .06) { scr = 0; snd('scrape'); } const cr = Object.keys(s.crumb).length; if (cr > crN) snd('crumble'); crN = cr; sq *= 1 - STEP * 11;
  }
  function finish() { const f = document.createElement('div'); f.style.cssText = 'position:absolute;inset:0;background:var(--plum);opacity:0'; root.append(f); gsap.to(f, { opacity: 1, duration: 2, ease: 'sine.inOut', onComplete: () => done?.() }); }
  function frame(now) {
    raf = requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; T0 += dt; acc += dt; while (acc >= STEP) { acc -= STEP; tick(); } if (moved && hint.style.opacity !== '0') hint.style.opacity = 0;
    if (!won) { let m = 1e9; for (const w of L.saws) { const [x, y] = sawPos(w, s.t); m = Math.min(m, Math.hypot(x - s.x, y - s.y) - w.r); } whir.vol(Math.round(Math.max(0, 1 - m / 110) ** 2 * 20) / 20 * .5); }
    const [fx, fy] = focus(), k = 1 - Math.exp(-dt * 7); cam.x += (fx - cam.x) * k; cam.y += (fy - cam.y) * k; clampCam(); shakeT = Math.max(0, shakeT - dt); const sh = shakeT * 22, X = Math.round(cam.x + (Math.random() - .5) * sh), Y = Math.round(cam.y + (Math.random() - .5) * sh);
    g.drawImage(sky, 0, 0); const hz = VH * .86 - (cam.y) * .1 | 0; for (const [c, p, o] of [[far, .12, 0], [mid, .3, 22]]) { const w = c.width; for (let x = -((X * p | 0) % w); x < VW; x += w) g.drawImage(c, x, hz - c.height + o); px(g, c === far ? '#5e1a63' : '#33104f', 0, hz + o, VW, VH); }
    for (const w of L.saws) { const [x, y] = sawPos(w, s.t); const f = saws[w.r][(s.t * 26 | 0) % 6]; const q = f.width >> 1; if (w.ax) px(g, C.ink, (w.x - w.ax) * TS - X | 0, w.y * TS - Y - 1, w.ax * 2 * TS, 2); if (w.ay) { const x0 = w.x * TS - X | 0; px(g, C.ink, x0 - 1, (w.y - w.ay) * TS - Y | 0, 2, w.ay * 2 * TS); } if (x - X > -40 && x - X < VW + 40) g.drawImage(f, Math.round(x - X) - q, Math.round(y - Y) - q); }
    g.drawImage(tiles, X, Y + UP * TS, VW, VH, 0, 0, VW, VH);
    for (let ty = 0; ty < H; ty++) for (let tx = 90; tx < 104; tx++) if (L.g[ty][tx] === 2) { const c = s.crumb[ty * W + tx]; if (c > .45 && c < 2.4) continue; const j = c < .45 ? (Math.random() * 3 | 0) - 1 : 0, x = tx * TS - X + j, y = ty * TS - Y; px(g, C.ink, x, y, 16, 12); px(g, '#8a5a3c', x + 1, y + 1, 14, 9); px(g, '#b07a4c', x + 1, y + 1, 14, 3); px(g, '#5c3828', x + 5, y + 4, 1, 5); px(g, '#5c3828', x + 11, y + 3, 1, 6); px(g, C.snow, x, y - 1, 16, 2); if (c >= 0) px(g, C.ink, x + 7, y + 1, 2, 8); }
    L.checks.forEach((c, i) => { if (!i) return; const x = c.x * TS - X, y = c.y * TS - Y, on = s.c >= i; px(g, C.ink, x, y - 26, 3, 26); px(g, C.snow2, x + 1, y - 26, 1, 25); for (let q = 0; q < 14; q++) { const w = Math.sin(T0 * 7 + q * .55) * 1.6 | 0; px(g, C.ink, x + 3 + q, y - 27 + w, 1, 11); px(g, on ? C.lemon : '#7a5ab8', x + 3 + q, y - 26 + w, 1, 9); } });
    { const x = L.gift.x * TS - X, y = L.gift.y * TS - Y, b = won ? 0 : Math.round(Math.sin(T0 * 4) * 2) - 3; for (let i = 0; i < 10; i++) { const a = i * .628 + T0 * .5, l = 26 + won * 90; g.fillStyle = i % 2 ? '#ffd21f44' : '#ffffff22'; g.beginPath(); g.moveTo(x, y - 14); g.lineTo(x + Math.cos(a) * l, y - 14 + Math.sin(a) * l); g.lineTo(x + Math.cos(a + .26) * l, y - 14 + Math.sin(a + .26) * l); g.fill(); } if (won) { const u = Math.min(1, won * 2.2); g.drawImage(gift, 0, 14, 26, 12, x - 13, y - 12, 26, 12); g.save(); g.translate(x + u * 16, y - 18 - Math.sin(u * 2.4) * 34); g.rotate(u * 1.4); g.drawImage(gift, 0, 0, 26, 14, -13, -7, 26, 14); g.restore(); } else g.drawImage(gift, x - 13, y - 26 + b); }
    const vis = dead <= 0; if (vis) body(g, Math.round(s.x - X), Math.round(s.y + PH - Y), s, run);
    for (let i = parts.length; i--;) { const p = parts[i]; p.l -= dt; if (p.l <= 0) { parts.splice(i, 1); continue; } p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; px(g, p.c, p.x - X | 0, p.y - Y | 0, p.s, p.s); }
    for (const f of snow) { f.y += dt * .09 * f.z * 200 / VH; f.x += dt * (.02 + Math.sin(T0 + f.z * 9) * .012); const x = ((f.x * VW - X * f.z * .5) % VW + VW) % VW, y = (f.y * VH) % VH; px(g, f.z > 1 ? C.snow : C.snow2, x | 0, y | 0, f.z > 1.15 ? 2 : 1, f.z > 1.15 ? 2 : 1); }
    out.drawImage(lo, 0, 0, VW * S, VH * S);
    if (vis) { const hw = 19, hh = 29, bob = s.on && Math.abs(s.vx) > 12 ? Math.abs(Math.sin(run * 1.57)) * 1.4 : Math.sin(T0 * 3) * .4; out.save(); out.translate(Math.round((s.x + PW / 2 - X) * S), Math.round((s.y + PH - 10 - Y - bob) * S)); out.rotate(Math.max(-.22, Math.min(.22, s.vx * .0011 + (s.on ? 0 : s.vy * .0003 * s.face)))); out.scale(s.face * (1 + sq * .5), 1 - sq * .6); out.drawImage(head, -hw / 2 * S, -hh * S, hw * S, hh * S); out.restore(); }
  }
  raf = requestAnimationFrame(frame);
  return {
    play: () => new Promise(r => done = r), get state() { return s; }, set state(v) { s = v; }, inp, L,
    destroy() { wind.stop(); whir.stop(); cancelAnimationFrame(raf); removeEventListener('resize', size); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', blur); root.replaceWith(root.cloneNode(false)); },
  };
}
