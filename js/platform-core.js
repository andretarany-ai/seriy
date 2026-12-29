// Чистая физика и уровень, без отрисовки. Время идёт фиксированным шагом 1/120 с.
export const TS = 16, W = 120, H = 24, STEP = 1 / 120;
export const PW = 10, PH = 21;
const P = { run: 158, accG: 1500, accA: 1050, fricG: 1900, fricA: 420, grav: 980, fall: 330, jump: 335, cut: .45, slide: 78, wjx: 178, wjy: 318, coyote: .1, buffer: .12, wallHold: .11 };

export function makeLevel() {
  const g = Array.from({ length: H }, () => new Uint8Array(W));
  const fill = (x0, y0, x1, y1, v = 1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = v; };
  fill(0, 0, 1, H - 1); fill(118, 0, 119, H - 1); fill(0, 0, W - 1, 1);
  // 1. разбег
  fill(0, 20, 16, 23); fill(20, 20, 34, 23); fill(25, 18, 27, 19);
  // 2. островок над пилами
  fill(38, 18, 39, 18); fill(43, 20, 60, 23);
  // 3. шахта: прыжки от стены к стене
  fill(50, 2, 51, 15); fill(56, 9, 66, 23); fill(55, 15, 55, 15);
  // 4. острова над пропастью
  fill(70, 10, 72, 10); fill(76, 9, 77, 9); fill(81, 11, 83, 11); fill(87, 12, 93, 23);
  // 5. крошащиеся плиты
  for (const x of [96, 97, 100, 101]) g[12][x] = 2;
  fill(104, 14, 119, 23);
  const saws = [
    { x: 18.5, y: 22.6, r: 20 }, { x: 31, y: 20.1, r: 15 },
    { x: 36.4, y: 22.4, r: 20 }, { x: 41.2, y: 22.4, r: 20 },
    { x: 63, y: 9, r: 12, ax: 1.7, sp: 1.5 },
    { x: 74.5, y: 10, r: 11, ay: 3.2, sp: 1.35 }, { x: 79.5, y: 10, r: 11, ay: 3.2, sp: 1.35, ph: 2 },
    { x: 98.9, y: 16, r: 18 }, { x: 107, y: 14.1, r: 12 },
  ];
  return { g, saws, checks: [{ x: 4, y: 20 }, { x: 45, y: 20 }, { x: 58, y: 9 }, { x: 89, y: 12 }], gift: { x: 113, y: 14 } };
}
export const sawPos = (s, t) => [(s.x + (s.ax || 0) * Math.sin((t * s.sp || 0) + (s.ph || 0))) * TS, (s.y + (s.ay || 0) * Math.sin((t * s.sp || 0) + (s.ph || 0))) * TS];
export function newState(L, c = 0) { const k = L.checks[c]; return { x: k.x * TS, y: k.y * TS - PH, vx: 0, vy: 0, on: true, wall: 0, face: 1, co: 0, buf: 0, wh: 0, was: false, t: 0, c, crumb: {}, ev: 0 }; }
// события кадра: 1 прыжок, 2 приземление, 4 смерть, 8 чекпоинт, 16 финиш
export function step(L, s, inp) {
  const dt = STEP; s.t += dt; s.ev = 0;
  const solid = (tx, ty) => { if (tx < 0 || tx >= W) return true; if (ty < 0) return true; if (ty >= H) return false; const v = L.g[ty][tx]; if (v !== 2) return v === 1; const c = s.crumb[ty * W + tx]; return !(c > .45 && c < 2.4); };
  const hit = (x, y) => { for (let ty = Math.floor(y / TS); ty <= Math.floor((y + PH - .01) / TS); ty++) for (let tx = Math.floor(x / TS); tx <= Math.floor((x + PW - .01) / TS); tx++) if (solid(tx, ty)) return true; return false; };
  for (const k in s.crumb) { s.crumb[k] += dt; if (s.crumb[k] > 2.6) delete s.crumb[k]; }
  const press = inp.j && !s.was; s.was = !!inp.j; s.buf = press ? P.buffer : s.buf - dt; s.co = s.on ? P.coyote : s.co - dt;
  const d = (inp.r ? 1 : 0) - (inp.l ? 1 : 0); if (d) s.face = d; s.wh -= dt;
  const acc = s.on ? P.accG : P.accA;
  if (d && s.wh <= 0) { if (Math.sign(s.vx) !== d && s.on) s.vx = 0; s.vx = Math.max(-P.run, Math.min(P.run, s.vx + d * acc * dt)); }
  else if (!d && s.wh <= 0) { const f = (s.on ? P.fricG : P.fricA) * dt; s.vx = Math.abs(s.vx) <= f ? 0 : s.vx - Math.sign(s.vx) * f; }
  s.wall = s.on ? 0 : hit(s.x + 2, s.y) ? 1 : hit(s.x - 2, s.y) ? -1 : 0;
  if (s.buf > 0) {
    if (s.co > 0) { s.vy = -P.jump; s.buf = s.co = 0; s.on = false; s.ev |= 1; }
    else if (s.wall) { s.vy = -P.wjy; s.vx = -s.wall * P.wjx; s.face = -s.wall; s.wh = P.wallHold; s.buf = 0; s.wall = 0; s.ev |= 1; }
  }
  if (!inp.j && s.vy < -90) s.vy += (-s.vy) * (1 - P.cut) * dt * 22;
  s.vy = Math.min(P.fall, s.vy + P.grav * dt); if (s.wall && d === s.wall && s.vy > P.slide) s.vy = P.slide;
  const nx = s.x + s.vx * dt; if (hit(nx, s.y)) { s.x = s.vx > 0 ? Math.floor((nx + PW) / TS) * TS - PW : Math.floor(nx / TS + 1) * TS; if (hit(s.x, s.y)) s.x = Math.round(s.x); s.vx = 0; } else s.x = nx;
  const ny = s.y + s.vy * dt, on0 = s.on; s.on = false;
  if (hit(s.x, ny)) { if (s.vy > 0) { s.y = Math.floor((ny + PH) / TS) * TS - PH; s.on = true; if (!on0 && s.vy > 120) s.ev |= 2; const ty = Math.floor((s.y + PH + 1) / TS); for (const tx of [Math.floor(s.x / TS), Math.floor((s.x + PW - .01) / TS)]) if (L.g[ty]?.[tx] === 2) for (const n of [tx, tx ^ 1]) if (L.g[ty][n] === 2) s.crumb[ty * W + n] ??= 0; } else s.y = Math.floor(ny / TS + 1) * TS; s.vy = 0; } else s.y = ny;
  const cx = s.x + PW / 2, cy = s.y + PH / 2;
  if (s.y > H * TS + 30) s.ev |= 4;
  for (const w of L.saws) { const [x, y] = sawPos(w, s.t); const dx = Math.max(s.x - x, 0, x - s.x - PW), dy = Math.max(s.y - y, 0, y - s.y - PH); if (dx * dx + dy * dy < (w.r - 3) ** 2) s.ev |= 4; }
  for (let i = s.c + 1; i < L.checks.length; i++) { const k = L.checks[i]; if (s.on && cx >= k.x * TS - 6 && Math.abs(s.y + PH - k.y * TS) < 3) { s.c = i; s.ev |= 8; } }
  if (Math.hypot(cx - L.gift.x * TS, cy - (L.gift.y * TS - 12)) < 18) s.ev |= 16;
  return s;
}
