import { say, ask, loader, panel, drop, button, shake, calm } from './type.js';
import { unlock, setMuted, play } from './audio.js';
import * as party from './party.js';
import { open, token } from './vault.js';

const gsap = window.gsap, $ = s => document.querySelector(s);
const wait = ms => new Promise(r => setTimeout(r, ms));
const DEV = ['localhost', '127.0.0.1'].includes(location.hostname);
const answers = JSON.parse(sessionStorage.getItem('answers') || '[]');
token(); // запоминаем ссылку с подарком сразу

for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, unlock, { passive: true });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('contextmenu', e => { if (!e.target.closest('output')) e.preventDefault(); });
$('#mute').onclick = e => { const m = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', m); setMuted(m); e.currentTarget.blur(); };

/* ——— 1. поздравление ——— */
async function hello() {
  // браузеры не дают звук до первого касания, поэтому начинаем с него
  await ask({ text: 'Серега, тебе подарок', font: 's', in: 'weight', bg: 'plum', ink: 'pink', wipe: 'cut', fill: .7, buttons: ['Открыть'] });
  await say({ text: 'Серега,', tall: true, in: 'slam', bg: 'blue', ink: 'lemon', wipe: 'iris', hold: 650 });
  await say({ text: 'с днем рождения тебя!', in: 'weight', bg: 'lemon', ink: 'blue', wipe: 'slash', hold: 900 });
  await say({ text: 'Мы желаем тебе', in: 'roll', mask: true, bg: 'ice', ink: 'blue', wipe: 'up', hold: 350 });
  await say({ text: 'счастья,', tall: true, in: 'flip', bg: 'tomato', ink: 'lemon', wipe: 'left', hold: 420 });
  await say({ text: 'здоровья,', tall: true, in: 'flip', bg: 'pink', ink: 'tomato', wipe: 'right', hold: 420 });
  await say({ text: 'шоб хуй стояв', in: 'rise', bg: 'blue', ink: 'pink', wipe: 'up', hold: 700, ratio: 3 });
  await say({ text: 'и сердце билось,', in: 'heart', bg: 'tomato', ink: 'ice', wipe: 'iris', hold: 300, fill: .72 });
  await say({ text: 'діточок як на небі зірочок!', in: 'stars', bg: 'plum', ink: 'lemon', wipe: 'down', hold: 900, fill: .6 });
  await say({ text: 'И, так как мы не можем поздравить тебя лично, мы решили тебе сделать подарок так.', font: 's', in: 'slide', bg: 'ice', ink: 'plum', wipe: 'corner', hold: 2300 });
  await say({ text: 'НО!', tall: true, in: 'slam', bg: 'tomato', ink: 'plum', wipe: 'cut', hold: 500 });
  await say({ text: 'Просто так получить ты его не сможешь, ибо нехуй расслабляться.', font: 's', in: 'tumble', bg: 'lemon', ink: 'plum', wipe: 'cut', hold: 1700 });
  await say({ text: 'Чтобы его получить надо пройти несколько заданий.', font: 's', in: 'roll', mask: true, bg: 'pink', ink: 'blue', wipe: 'slash', hold: 1500 });
  if (await ask({ text: 'Готов?', in: 'weight', bg: 'blue', ink: 'lemon', wipe: 'iris', buttons: ['Да', 'Нет'] })) await nope();
}
async function nope() {
  play('glitch'); const st = $('#stage'), fl = $('#flash');
  if (!calm) {
    const t = gsap.timeline();
    for (let i = 0; i < 11; i++) t.set(st, { x: gsap.utils.random(-70, 70), y: gsap.utils.random(-50, 50), skewX: gsap.utils.random(-14, 14), scale: gsap.utils.random(1, 1.3), filter: i % 3 ? 'none' : 'invert(1)' }, i * .055);
    for (const at of [.02, .36, .7]) t.set(fl, { opacity: 1 }, at).set(fl, { opacity: 0 }, at + .042); // не чаще трёх вспышек в секунду
    t.set(st, { clearProps: 'all' }, .64); await wait(640);
  }
  await ask({ text: 'ответ неверный', in: 'slam', bg: 'tomato', ink: 'ice', wipe: 'cut', buttons: ['готов'] });
}

/* ——— 2. стельки ——— */
// DE 844198 «Elektrisch beheizte Einlegesohle» и DE 829638 — оба выданы в 1952 году
async function insoles() {
  await say({ text: 'Хорошо, тогда не будем медлить!', in: 'slide', bg: 'lemon', ink: 'tomato', wipe: 'slash', hold: 900 });
  await say({ text: 'Начнем с обычного вопроса.', in: 'roll', mask: true, bg: 'pink', ink: 'plum', wipe: 'left', hold: 900 });
  let win; const p = new Promise(r => win = r);
  const grid = document.createElement('div'), note = document.createElement('p'); grid.className = 'quiz'; note.className = 'note'; note.setAttribute('role', 'status');
  for (const y of ['1937', '1978', '1952', '1896']) {
    const e = button(y); grid.append(e);
    e.onclick = async () => {
      if (y === '1952') { play('good'); answers[0] = y; keep(); gsap.to(e, { scale: 1.12, duration: .12, yoyo: true, repeat: 3 }); note.textContent = ''; await wait(480); win(); return; }
      e.disabled = true; e.classList.add('no'); miss(note, b);
    };
  }
  const b = await say({ text: 'Когда были запатентованы электрические стельки в ГЕРМАНИИ?', font: 's', in: 'flip', bg: 'blue', ink: 'ice', wipe: 'up', actions: [grid, note] });
  await p;
  await say({ text: 'Окей, думаю для тебя было это легко.', in: 'weight', bg: 'ice', ink: 'blue', wipe: 'corner', hold: 1300 });
}
function miss(note, b) { play('bad'); note.textContent = 'мимо, пробуй еще'; shake(b, 14); gsap.fromTo(note, { scale: 1.6 }, { scale: 1, duration: .4, ease: 'back.out(3)' }); }

/* ——— 3 и 4. игры ——— */
// всё тяжёлое скачивается и прогревается один раз, до первого экрана
const preload = {
  sv: 0, pv: 0,
  shooter() { return this.s ??= import('./shooter.js').then(m => m.load(v => this.sv = v)).catch(e => { this.s = null; throw e; }); },
  prize() { return this.p ??= import('./prize.js').then(m => m.load(v => this.pv = v)).catch(e => { this.p = null; throw e; }); },
};
async function boot(step) {
  if (step > 5) return; const shoot = step < 3;
  const jobs = () => Promise.all([shoot && preload.shooter(), preload.prize(), step < 4 && import('./platformer.js').then(m => m.load())]);
  await loading(jobs, () => shoot ? preload.sv * .6 + preload.pv * .4 : preload.pv, { text: 'Готовим сюрприз', bg: 'plum', ink: 'pink', wipe: 'cut' });
}
// сцена уже готова; если телефон успел выгрузить графику (сайт долго был свёрнут), собираем её заново
async function ready(k, o) {
  const v = { shooter: 'sv', prize: 'pv' }[k], p = { shooter: 's', prize: 'p' }[k]; let g = await preload[p]?.catch(() => null);
  if (g && !g.r.getContext().isContextLost()) return g;
  g?.destroy(); preload[p] = null; preload[v] = 0; return loading(() => preload[k](), () => preload[v], o);
}
async function loading(job, val, o) {
  for (;;) {
    const l = loader(o), t = setInterval(() => l.set(Math.min(.97, val() || 0)), 120);
    try { const r = await job(); clearInterval(t); await l.done(); return r; }
    catch (e) { console.error(e); clearInterval(t); await new Promise(r => l.fail(r)); }
  }
}
async function range() {
  await say({ text: 'Давай тогда проверим твой аим?', in: 'slam', bg: 'tomato', ink: 'lemon', wipe: 'slash', hold: 1100 });
  const g = await ready('shooter', { text: 'Заряжаем тир', bg: 'plum', ink: 'tomato', wipe: 'up' });
  panel({ bg: 'plum', wipe: 'up' }); await wait(520);
  const root = $('#game'); root.hidden = false; g.mount(root); drop(.9); if (DEV) window.__dev.range = g;
  await g.play(); preload.s = null;
  await ask({ text: 'И тут ты хорош. Может, платформер будет тяжелее?', font: 's', in: 'slide', bg: 'pink', ink: 'blue', wipe: 'iris', buttons: ['Проверим'] });
  g.destroy(); root.hidden = true;
}
async function jumper() {
  const m = await import('./platformer.js'); const root = $('#game'); root.hidden = false;
  const g = await m.create(root); panel({ bg: 'plum', wipe: 'up' }); await wait(520); drop(.6); if (DEV) window.__dev.jump = g;
  await g.play(); // сама плавно гасит экран
  panel({ bg: 'plum', wipe: 'cut' }); g.destroy(); root.hidden = true;
}

/* ——— 5. возраст ——— */
async function age() {
  await wait(500);
  await say({ text: 'Ну, походу ты доказал, что достоин.', font: 's', in: 'weight', bg: 'plum', ink: 'ice', wipe: 'cut', hold: 1500 });
  let win; const p = new Promise(r => win = r);
  const f = document.createElement('form'), note = document.createElement('p'); f.className = 'askrow'; f.noValidate = true; note.className = 'note'; note.setAttribute('role', 'status');
  f.innerHTML = '<input inputmode="numeric" maxlength="3" autocomplete="off" aria-label="Сколько тебе лет" placeholder="?">'; const ok = button('Ответить'); ok.type = 'submit'; f.append(ok);
  f.firstChild.addEventListener('input', () => play('key'));
  f.onsubmit = async e => { e.preventDefault(); const i = f.firstChild; if (i.value.trim() === '28') { i.blur(); answers[1] = '28'; keep(); play('good'); await wait(250); win(); } else { miss(note, b); i.select(); } };
  const b = await say({ text: 'Последний вопрос: сколько тебе уже лет?', font: 's', in: 'flip', bg: 'lemon', ink: 'blue', wipe: 'slash', actions: [f, note], fill: .7 });
  await p;
}

/* ——— 6. приз (почти) ——— */
async function congrats() {
  const done = ask({ text: 'Поздравляем, вот твой приз!', in: 'slam', bg: 'blue', ink: 'lemon', wipe: 'iris', buttons: ['Забрать'], fill: .74 });
  play('fanfare'); party.show(8); await done; party.clear();
  const show = await ready('prize', { text: 'Распаковываем', bg: 'lemon', ink: 'blue', wipe: 'up' });
  const b = panel({ bg: 'blue', ink: 'lemon', wipe: 'slash' }); if (DEV) window.__dev.show = show; await show.play(b); show.destroy();
  setTimeout(() => play('joke'), 250);
  await say({ text: 'Шутка', tall: true, in: 'slam', bg: 'tomato', ink: 'lemon', wipe: 'cut', hold: 1500 });
  await tired();
}
async function tired() {
  let win; const p = new Promise(r => win = r), btn = button('Да, заебал уже'); let n = 0;
  const b = await say({ text: 'Ладно, я устал это делать, хочешь уже забрать свой приз?', font: 's', in: 'tumble', bg: 'ice', ink: 'blue', wipe: 'up', actions: [btn], fill: .8 });
  const hop = () => {
    const r = btn.getBoundingClientRect();
    if (btn.style.position !== 'fixed') { btn.parentElement.style.minHeight = r.height + 'px'; Object.assign(btn.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', margin: 0, zIndex: 4, background: 'var(--tomato)', color: 'var(--lemon)' }); b.append(btn); }
    let x, y, i = 0; do { x = gsap.utils.random(14, innerWidth - r.width - 14); y = gsap.utils.random(64, innerHeight - r.height - 20); } while (i++ < 60 && Math.hypot(x - r.left, y - r.top) < Math.min(innerWidth, innerHeight) * .42);
    play('boing'); return gsap.timeline().to(btn, { left: x, duration: .42, ease: 'power1.inOut' }).to(btn, { keyframes: { top: [r.top, Math.max(10, Math.min(r.top, y) - 110), y] }, duration: .42, ease: 'none' }, 0).fromTo(btn, { rotate: 0 }, { rotate: 360 * (n % 2 ? 1 : -1), duration: .42 }, 0);
  };
  btn.onclick = async () => { if (btn.dataset.busy) return; btn.dataset.busy = 1; n++; await hop(); if (n >= 3) win(); else delete btn.dataset.busy; };
  await p;
}

/* ——— 7. финал ——— */
async function final() {
  const code = token() ? await open(token(), answers) : null;
  const b = panel({ bg: 'blue', ink: 'lemon', wipe: 'iris', cls: 'final' });
  b.innerHTML = `<h1>Поздравляем с днем рождения!</h1><div class="card"><svg class="wire" aria-hidden="true"><path/><path/></svg><p class="lead">Вот твой приз:</p><output></output><p class="lead on">На пополнение</p></div>
  <p class="ps">п.с. По логичным причинам мы не можем проверить этот код на работоспособность, должно быть все ок, но если что - напиши, заменим. Еще раз хэппи берздей!</p>`;
  const out = b.querySelector('output'), card = b.querySelector('.card'), on = b.querySelector('.on');
  if (code) {
    out.textContent = code; const c = button('Скопировать'); on.after(c);
    c.onclick = async () => { play('coin'); try { await navigator.clipboard.writeText(code); c.textContent = 'Скопировано'; } catch { getSelection().selectAllChildren(out); c.textContent = 'Выделено'; } };
  } else { out.className = 'msg'; out.textContent = 'Код спрятан в ссылке, которую тебе прислали. Открой сайт именно по ней, целиком, и он появится здесь.'; on.remove(); addEventListener('hashchange', () => location.reload(), { once: true }); }
  const wire = () => { // рамка — та самая нить подогрева
    const w = card.clientWidth, h = card.clientHeight, a = Math.max(9, Math.min(w, h) * .034), P = [];
    const side = (x0, y0, dx, dy, len) => { const n = Math.max(6, Math.round(len / (a * 2.1) / 2) * 2), s = len / n; for (let i = 0; i < n; i++) { const o = i % 2 ? a : -a * .25; const px = i * s, qx = (i + 1) * s; P.push([x0 + dx * px + dy * -o, y0 + dy * px + dx * o], [x0 + dx * qx + dy * -o, y0 + dy * qx + dx * o]); } };
    side(a, a, 1, 0, w - 2 * a); side(w - a, a, 0, 1, h - 2 * a); side(w - a, h - a, -1, 0, w - 2 * a); side(a, h - a, 0, -1, h - 2 * a);
    const d = 'M' + P.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z';
    card.querySelectorAll('path').forEach((e, i) => { e.setAttribute('d', d); e.setAttribute('stroke', i ? 'var(--lemon)' : 'var(--tomato)'); e.setAttribute('stroke-width', i ? a * .34 : a * .95); });
  };
  wire(); addEventListener('resize', wire);
  play('fanfare'); party.show(5);
  const paths = card.querySelectorAll('path');
  gsap.timeline({ delay: .3 }).from(b.querySelector('h1'), { scale: 2.6, opacity: 0, duration: .4, ease: 'power4.in', onComplete: () => { play('slam'); play('wire'); } })
    .fromTo(paths, { strokeDasharray: i => paths[i].getTotalLength() + ' 99999', strokeDashoffset: i => paths[i].getTotalLength() }, { strokeDashoffset: 0, duration: 1.5, ease: 'power2.inOut', stagger: .12, onComplete: () => paths.forEach(e => e.removeAttribute('style')) })
    .from(card.querySelectorAll('.lead,output,.btn'), { yPercent: 60, opacity: 0, duration: .5, ease: 'back.out(2)', stagger: .12 }, '-=.6')
    .from(b.querySelector('.ps'), { opacity: 0, y: 20, duration: .6 }, '-=.1')
    .fromTo(paths[0], { strokeOpacity: 1 }, { strokeOpacity: .55, duration: 1.1, repeat: -1, yoyo: true, ease: 'sine.inOut' });
}

/* ——— сценарий: после случайной перезагрузки продолжаем с того же места ——— */
function keep(i) { try { if (i != null) sessionStorage.setItem('step', i); sessionStorage.setItem('answers', JSON.stringify(answers)); } catch { /* приватный режим */ } }
const STEPS = [hello, insoles, range, jumper, age, congrats, final];
(async () => {
  await Promise.all(['900 40px Unbounded', '900 40px Sofia'].flatMap(f => [document.fonts.load(f, 'Ж'), document.fonts.load(f, '1!')])).catch(() => {});
  let i = +(sessionStorage.getItem('step') || 0);
  if (DEV) { const s = new URLSearchParams(location.search).get('step'); if (s != null) { i = +s; answers[0] = '1952'; answers[1] = '28'; } window.__dev = { party, STEPS, preload }; }
  await boot(i);
  for (; i < STEPS.length; i++) { keep(i); await STEPS[i](); }
})();
