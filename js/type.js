// Движок кинетической типографики: сам разбивает фразу на строки под любой экран,
// растягивает каждую строку на всю ширину и оживляет её.
import { play } from './audio.js';
const stage = document.getElementById('stage');
const gsap = window.gsap;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mc = document.createElement('canvas').getContext('2d');
const FONT = { u: { css: '900 100px Unbounded', tr: -3.5, lh: 1.02 }, s: { css: '900 100px Sofia', tr: -1.5, lh: .88 } };
const rnd = gsap.utils.random;

const width = (s, f) => { mc.font = f.css; return mc.measureText(s).width + s.length * f.tr; };

function split(words, n, f) { // самое ровное деление на n строк
  const m = words.length, W = [];
  for (let i = 0; i < m; i++) { W[i] = []; for (let j = i; j < m; j++) W[i][j] = width(words.slice(i, j + 1).join(' '), f); }
  const best = Array.from({ length: n + 1 }, () => Array(m + 1).fill(null)); best[0][0] = { c: 0, cut: [] };
  for (let k = 1; k <= n; k++) for (let j = k; j <= m; j++) for (let i = k - 1; i < j; i++) {
    const p = best[k - 1][i]; if (!p) continue;
    const c = p.c + W[i][j - 1] ** 2; if (!best[k][j] || c < best[k][j].c) best[k][j] = { c, cut: [...p.cut, [i, j]] };
  }
  return best[n][m].cut.map(([i, j]) => ({ t: words.slice(i, j).join(' '), w: W[i][j - 1] }));
}
function layout(text, w, h, f, ratio) {
  const words = text.split(' '); let top = null;
  for (let n = 1; n <= Math.min(words.length, 9); n++) {
    const L = split(words, n, f); let s = L.map(l => 100 * w / l.w); const mn = Math.min(...s); s = s.map(x => Math.min(x, mn * ratio));
    const k = Math.min(1, h / s.reduce((a, x) => a + x * f.lh, 0)); s = s.map(x => x * k);
    const area = L.reduce((a, l, i) => a + l.w * s[i] / 100 * s[i], 0);
    if (!top || area > top.area) top = { area, lines: L.map((l, i) => ({ t: l.t, s: s[i] })) };
  }
  return top.lines;
}
const SIZE = .85, READ = 1.4; // общий размер текста и множитель времени на чтение
function build(el, o, h) {
  h *= SIZE;
  const f = FONT[o.font || 'u'], w = Math.min(innerWidth * (innerWidth < innerHeight ? .9 : .86), 1700) * SIZE;
  el.replaceChildren(); el.setAttribute('role', 'heading'); el.setAttribute('aria-level', '1'); el.setAttribute('aria-label', o.text);
  for (const l of layout(o.text, w, h, f, o.ratio || 1.9)) {
    const ln = document.createElement('span'); ln.className = 'line' + (o.mask ? ' mask' : ''); ln.style.fontSize = l.s.toFixed(1) + 'px'; ln.setAttribute('aria-hidden', 'true');
    l.t.split(' ').forEach((wd, i) => {
      if (i) ln.append(' ');
      const we = document.createElement('span'); we.className = 'word';
      for (const c of wd) { const s = document.createElement('span'); s.className = 'ch'; s.textContent = c; we.append(s); }
      ln.append(we);
    });
    el.append(ln);
  }
  for (const ln of el.children) { const r = document.createRange(); r.selectNodeContents(ln); const k = w / r.getBoundingClientRect().width; if (k < 1) ln.style.fontSize = parseFloat(ln.style.fontSize) * k + 'px'; }
  el.style.scale = o.tall ? `1 ${Math.min(3.4, Math.max(1, h * .72 / el.offsetHeight)).toFixed(2)}` : '';
}

// ——— появления. у каждой фразы своё, по смыслу
export const IN = {
  slam(b, q) { play('slam'); return gsap.timeline().fromTo(q('.line'), { scale: 3.4, opacity: 0 }, { scale: 1, opacity: 1, duration: .34, ease: 'power4.in', stagger: .12 }).add(() => shake(b, 16)); },
  roll(b, q) { play('whoosh'); return gsap.timeline().fromTo(q('.ch'), { yPercent: 125, rotate: 14 }, { yPercent: 0, rotate: 0, duration: .62, ease: 'expo.out', stagger: { amount: .42 } }); },
  weight(b, q) { play('swell'); return gsap.timeline().fromTo(q('.ch'), { fontVariationSettings: '"wght" 200', opacity: 0, y: '.35em' }, { fontVariationSettings: '"wght" 900', opacity: 1, y: 0, duration: .75, ease: 'back.out(1.6)', stagger: { amount: .4 } }); },
  slide(b, q) { play('slide'); return gsap.timeline().fromTo(q('.line'), { xPercent: i => i % 2 ? 115 : -115, skewX: i => i % 2 ? 24 : -24 }, { xPercent: 0, skewX: 0, duration: .7, ease: 'expo.out', stagger: .07 }); },
  rise(b, q) { play('rise'); return gsap.timeline().fromTo(q('.line'), { scaleY: 0, transformOrigin: '50% 100%' }, { scaleY: 1, duration: 1.15, ease: 'elastic.out(1,.38)', stagger: { each: .1, from: 'end' } }); },
  heart(b, q) {
    const d = deco(b); for (let i = 0; i < 3; i++) d.append(document.createElement('i'));
    const t = gsap.timeline().fromTo(q('.block'), { scale: .5, opacity: 0 }, { scale: 1, opacity: 1, duration: .3, ease: 'back.out(3)' });
    for (const at of [.3, 1.15]) t.add(() => play('heart'), at).to(q('.block'), { scale: 1.11, duration: .09, ease: 'power2.out' }, at).to(q('.block'), { scale: 1, duration: .1 }, at + .09).to(q('.block'), { scale: 1.07, duration: .09 }, at + .2).to(q('.block'), { scale: 1, duration: .35, ease: 'power2.out' }, at + .29)
      .fromTo(d.children, { scale: .2, opacity: .9 }, { scale: 3.2, opacity: 0, duration: .95, ease: 'power2.out', stagger: .12 }, at);
    return t;
  },
  stars(b, q) {
    const d = deco(b); play('star');
    for (let i = 0; i < 34; i++) {
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), z = rnd(12, 54); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', z); s.setAttribute('height', z);
      s.innerHTML = '<path fill="currentColor" d="M12 0c1.2 7.6 4.4 10.8 12 12-7.6 1.2-10.8 4.4-12 12-1.2-7.6-4.4-10.8-12-12 7.6-1.2 10.8-4.4 12-12z"/>';
      const edge = i % 2; s.style.left = rnd(1, 96) + '%'; s.style.top = (edge ? rnd(1, 17) : rnd(80, 96)) + '%'; d.append(s);
    }
    return gsap.timeline().fromTo(d.children, { scale: 0, rotate: -90 }, { scale: 1, rotate: 0, duration: .5, ease: 'back.out(3)', stagger: { amount: .8, from: 'random' } })
      .fromTo(q('.ch'), { x: () => rnd(-innerWidth, innerWidth) * .6, y: () => rnd(-innerHeight, innerHeight) * .6, scale: 0, rotate: () => rnd(-200, 200) }, { x: 0, y: 0, scale: 1, rotate: 0, duration: .95, ease: 'expo.out', stagger: { amount: .35, from: 'random' } }, 0)
      .to(d.children, { scale: .45, duration: .4, yoyo: true, repeat: 3, stagger: { amount: .5, from: 'random' } }, .9);
  },
  tumble(b, q) { play('tumble'); return gsap.timeline().fromTo(q('.word'), { y: () => -innerHeight, rotate: () => rnd(-50, 50) }, { y: 0, rotate: 0, duration: .85, ease: 'bounce.out', stagger: .05 }); },
  type(b, q) { const c = q('.ch'); return gsap.timeline().fromTo(c, { opacity: 0, scale: 1.7 }, { opacity: 1, scale: 1, duration: .16, ease: 'power3.out', stagger: { each: Math.min(.045, 1.3 / c.length), onStart: () => Math.random() < .5 && play('tick') } }); },
  flip(b, q) { play('flip'); gsap.set(q('.line'), { transformPerspective: 900 }); return gsap.timeline().fromTo(q('.line'), { rotateX: -95, transformOrigin: '50% 0%', opacity: 0 }, { rotateX: 0, opacity: 1, duration: .8, ease: 'back.out(1.7)', stagger: .09 }); },
};
export function shake(el, n = 12) { if (calm) return; gsap.fromTo(el, { x: 0 }, { keyframes: { x: [n, -n, n * .7, -n * .5, n * .2, 0], y: [-n * .6, n * .5, -n * .4, n * .2, 0, 0] }, duration: .36, ease: 'none', clearProps: 'x,y' }); }
function deco(b) { const d = document.createElement('div'); d.className = 'deco'; b.prepend(d); return d; }
const WIPE = {
  up: ['inset(100% 0 0 0)', 'inset(0% 0 0 0)'], down: ['inset(0 0 100% 0)', 'inset(0 0 0% 0)'], left: ['inset(0 0 0 100%)', 'inset(0 0 0 0%)'], right: ['inset(0 100% 0 0)', 'inset(0 0% 0 0)'],
  iris: ['circle(0% at 50% 50%)', 'circle(75% at 50% 50%)'], corner: ['circle(0% at 100% 100%)', 'circle(150% at 100% 100%)'],
  slash: ['polygon(0 0,0 0,-60% 100%,-60% 100%)', 'polygon(0 0,160% 0,100% 100%,-60% 100%)'], cut: null,
};
let current = null;
export function panel(o = {}) { // новая плашка поверх старой
  const b = document.createElement('section'); b.className = 'beat ' + (o.cls || ''); b.style.setProperty('--bg', `var(--${o.bg || 'blue'})`); b.style.setProperty('--ink', `var(--${o.ink || 'lemon'})`);
  const old = current; current = b; stage.append(b); stage.classList.remove('pass');
  const gone = () => { old?.remove(); }; const w = WIPE[o.wipe || 'up'];
  if (old) { old.inert = true; old.dispatchEvent(new Event('gone')); }
  if (old && w) play('swipe');
  if (!old || !w || calm) gone(); else gsap.fromTo(b, { clipPath: w[0] }, { clipPath: w[1], duration: .5, ease: 'expo.inOut', onComplete() { b.style.clipPath = ''; gone(); } });
  return b;
}
export async function drop(fade = .5) { const b = current; current = null; if (!b) return; stage.classList.add('pass'); b.dispatchEvent(new Event('gone')); await gsap.to(b, { opacity: 0, duration: fade }); b.remove(); }
export function button(label, cls = '') { const e = document.createElement('button'); e.type = 'button'; e.className = 'btn ' + cls; e.textContent = label; e.addEventListener('pointerdown', () => play('tap')); e.addEventListener('pointerenter', v => v.pointerType === 'mouse' && play('hover')); return e; }

/** Показать фразу. Без кнопок — ждёт и листает сама (тап ускоряет). С actions — возвращает плашку. */
export async function say(o) {
  const b = panel(o), q = s => b.querySelectorAll(s); b.classList.add('f-' + (o.font || 'u'));
  const block = document.createElement('div'); block.className = 'block'; b.append(block);
  let acts = null; if (o.actions) { acts = document.createElement('div'); acts.className = 'acts'; acts.style.flexDirection = 'column'; acts.style.alignItems = 'center'; acts.append(...o.actions); b.append(acts); }
  const room = () => innerHeight * (o.fill || .84) - (acts ? acts.offsetHeight + 50 : 0);
  build(block, o, room());
  const re = () => { tl.progress(1); build(block, o, room()); }; addEventListener('resize', re);
  b.addEventListener('gone', () => removeEventListener('resize', re));
  const tl = IN[o.in || 'roll'](b, q); if (o.wipe !== 'cut') tl.delay(.16);
  if (acts) tl.fromTo(acts.children, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: .5, ease: 'back.out(2)', stagger: { each: .08, onStart: () => play('pop') }, clearProps: 'transform,opacity' }, '>-.25');
  if (calm) tl.progress(1);
  if (acts) return b;
  const hold = (o.hold ?? 700 + o.text.length * 34) * READ + 300;
  await new Promise(res => {
    const t0 = performance.now(); let t; const done = () => { clearTimeout(t); removeEventListener('pointerdown', tap); removeEventListener('keydown', tap); res(); };
    const tap = e => { if (e.target.closest?.('#mute') || performance.now() - t0 < 350) return; done(); };
    addEventListener('pointerdown', tap); addEventListener('keydown', tap); t = setTimeout(done, tl.delay() * 1000 + tl.duration() * 700 + hold);
  });
  return b;
}
/** Фраза с кнопками; возвращает номер нажатой. */
export async function ask(o) {
  let hit; const p = new Promise(r => hit = r);
  const row = document.createElement('div'); row.className = 'acts';
  o.buttons.forEach((l, i) => { const e = button(l, i ? 'alt' : ''); e.addEventListener('click', () => hit(i), { once: true }); row.append(e); });
  await say({ ...o, actions: [row] }); return p;
}
export function loader(o) {
  const b = panel({ ...o, cls: 'load' }); b.innerHTML = '<div class="num">0</div><p></p>'; b.lastChild.textContent = o.text; const n = b.firstChild; const s = { v: 0 }; let heard = 0;
  const set = v => gsap.to(s, { v: Math.max(s.v, v * 100), duration: .35, overwrite: true, onUpdate() { n.textContent = Math.round(s.v); if (s.v - heard > 4) { heard = s.v; play('load', s.v / 100); } n.style.fontVariationSettings = `"wght" ${200 + s.v * 7}`; } });
  set(.02); return { set, done: () => set(1).then(() => play('coin')).then(() => new Promise(r => setTimeout(r, 200))), fail(retry) { n.textContent = 'Упс'; n.style.fontSize = 'min(22vw,30vh)'; b.lastChild.textContent = 'Не загрузилось. Проверь интернет.'; const x = button('Ещё раз'); x.onclick = retry; b.append(x); } };
}
