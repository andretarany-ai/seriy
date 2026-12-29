// «Приз»: куртка, шапка и штаны с внутренним подогревом и бутылка воды за 4€.
import * as T from '../vendor/three.bundle.js';
import { play as snd, loop } from './audio.js';
import { makeWater } from './water.js';
const A = new URL('../assets/', import.meta.url).href, gsap = window.gsap, TOUCH = matchMedia('(pointer: coarse)').matches;

export async function load(progress) {
  const gl = new T.GLTFLoader(); gl.setMeshoptDecoder(T.MeshoptDecoder); const got = {}, bytes = n => e => { got[n] = e.loaded; progress(Math.min(1, Object.values(got).reduce((a, b) => a + b, 0) / 2.38e6) * .9); };
  const [jacket, hat, pants, hdr] = await Promise.all([...['jacket', 'hat9', 'pants12'].map(m => gl.loadAsync(`${A}models/${m}.glb`, bytes(m)).then(g => g.scene)), new T.HDRLoader().loadAsync(`${A}tex/brown_photostudio_02.hdr`, bytes('hdr'))]);
  await Promise.all(['900 40px Unbounded', '900 40px Sofia'].flatMap(f => [document.fonts.load(f, 'Ж'), document.fonts.load(f, '4')])).catch(() => {}); // надписи на бутылке рисуются этими шрифтами
  const g = new Show({ jacket, hat, pants }, hdr); await g.warm(); progress(1); return g;
}

// нить подогрева: змейка, посчитанная прямо в шейдере по координатам вещи
const HEAT = {
  jacket: `float torso=serp(vec2(p.x,p.y),.2,-.33,.27,.062);vec2 q=vec2(abs(p.x)-.27,p.y-.27);float a=.62;q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));float arm=serp(vec2(q.y,q.x),.045,.05,.6,.055);d=min(torso,arm);ord=abs(p.x)<.245?(p.y+.36)/.66:.4+q.x*.9;`,
  hat: `float an=atan(p.x,p.z);float y=p.y+.035*sin(an*10.);float i=clamp(floor((y+.36)/.13+.5),0.,5.);d=abs(y+.36-i*.13);ord=(p.y+.45)/.95;`,
  pants: `float cx=.075+(.42-p.y)*.115;d=serp(vec2(abs(p.x)-cx,p.y),.052,-.4,.4,.052);ord=(p.y+.42)/.86;`,
};
function heatable(root, kind, wire) {
  const u = { uHeat: { value: 0 }, uTime: { value: 0 }, uInv: { value: new T.Matrix4() }, uPulse: { value: 0 } }; const seen = new Map();
  root.traverse(o => {
    if (!o.isMesh) return; let m = seen.get(o.material);
    if (!m) {
      m = o.material.clone(); m.side = T.DoubleSide; seen.set(o.material, m);
      if (kind === 'jacket') { if (m.name === 'Giacca_Color') { m.color.set(0xff5a14); m.roughness = .38; m.envMapIntensity = .95; } if (m.name === 'Polsini') { m.color.set(0x241a2e); m.roughness = .95; } if (m.name === 'Cerniera') { m.metalness = .9; m.roughness = .3; } }
      if (kind === 'hat') { m.metalness = 0; m.roughness = .95; m.color.set(0x5a4bff); }
      if (kind === 'pants') { m.color.set(0xa9b4d8); }
      m.customProgramCacheKey = () => 'heat-' + kind; // иначе three переиспользует чужой шейдер
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, u);
        s.vertexShader = 'varying vec3 vH;uniform mat4 uInv;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvH=(uInv*modelMatrix*vec4(transformed,1.)).xyz;');
        s.fragmentShader = `varying vec3 vH;uniform float uHeat,uTime,uPulse;
        float serp(vec2 p,float w,float y0,float y1,float s){float N=floor((y1-y0)/s+.001);float i=clamp(floor((p.y-y0)/s),0.,N-1.);float cy=y0+(i+.5)*s;float dx=max(abs(p.x)-w,0.);float a=length(vec2(dx,p.y-cy));
          float side=mod(i,2.)<.5?1.:-1.;float up=length(vec2(p.x-side*w,0.));float dn=length(vec2(p.x+side*w,0.));float b=p.y>cy?up:dn;b=max(b,0.);if((p.y>cy&&i>N-1.5)||(p.y<cy&&i<.5))b=1.;return min(a,b);}
        ` + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          {vec3 p=vH;float d=1.,ord=0.;${HEAT[kind]}
          float on=smoothstep(0.,.16,uHeat*1.25-ord);float fl=.72+.28*sin(ord*26.-uTime*5.);
          diffuseColor.rgb*=mix(1.,.09,smoothstep(0.,.5,uHeat));
          float core=1.-smoothstep(${wire}*.45,${wire},d);float glow=exp(-d*${(0.42 / wire).toFixed(1)});
          totalEmissiveRadiance+=on*(core*vec3(3.2,1.5,.35)*fl+glow*vec3(1.25,.17,.02)*(.8+.4*uPulse));}`);
      };
    }
    o.material = m;
  });
  return u;
}

class Show {
  constructor(m, hdr) {
    const r = this.r = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    const s = this.s = new T.Scene(), pm = new T.PMREMGenerator(r); hdr.mapping = T.EquirectangularReflectionMapping; s.environment = pm.fromEquirectangular(hdr).texture; s.environmentIntensity = .6; hdr.dispose(); pm.dispose();
    const k = this.key = new T.DirectionalLight(0xfff1dd, 2.1); k.position.set(1.4, 2, 2); k.castShadow = true; k.shadow.mapSize.setScalar(TOUCH ? 1024 : 2048); Object.assign(k.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: .1, far: 8 }); k.shadow.normalBias = .012; k.shadow.bias = -.0004; s.add(k);
    const rim = new T.DirectionalLight(0x9db4ff, 2.6); rim.position.set(-2, 1, -1.8); s.add(rim);
    this.cam = new T.PerspectiveCamera(26, 1, .01, 30); this.it = {};
    for (const [n, w] of [['jacket', '.0052'], ['hat', '.012'], ['pants', '.0042']]) { const g = new T.Group(); m[n].traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); g.add(m[n]); g.visible = false; s.add(g); this.it[n] = { g, u: heatable(m[n], n, w) }; }
    const w = makeWater(), g = new T.Group(); g.add(w.root); g.visible = false; s.add(g); this.tag = w.tag;
    this.it.water = { g, u: { uHeat: { value: 0 }, uTime: { value: 0 }, uInv: { value: new T.Matrix4() }, uPulse: { value: 0 } } }; // греть нечего, поля для общего кода
    this.v = { az: 0, el: 0, d: 4, x: 0, y: 0 }; this.t = 0;
  }
  // прогрев: собираем шейдеры и отправляем вещи в видеопамять заранее, на крошечном холсте
  async warm() {
    this.r.setSize(64, 64, false); this.cam.position.set(0, 0, 4); const all = Object.values(this.it); all.forEach(i => i.g.visible = true);
    await this.r.compileAsync(this.s, this.cam); this.r.render(this.s, this.cam); all.forEach(i => i.g.visible = false);
  }
  size = () => { const w = innerWidth, h = innerHeight; this.a = w / h; this.cam.aspect = this.a; this.cam.updateProjectionMatrix(); this.r.setPixelRatio(Math.min(devicePixelRatio, TOUCH ? 2 : 2) * (this.q || 1)); this.r.setSize(w, h, false); const G = this.giant; if (G) { G.style.fontSize = '100px'; G.style.fontSize = 100 * w * .96 / G.firstChild.getBoundingClientRect().width * (new DOMMatrix(getComputedStyle(G).transform).a || 1) + 'px'; } };
  fit(w, h) { const t = Math.tan(this.cam.fov * Math.PI / 360); return Math.max(h / 2 / t, w / 2 / t / this.a); } // дистанция, чтобы вещь влезла
  frame = now => {
    this.raf = requestAnimationFrame(this.frame); const dt = Math.min(.05, (now - this.last) / 1000); this.last = now; this.t += dt; const v = this.v;
    this.fa = (this.fa || 0) + dt; if (++this.fn > 45) { if (this.fa / this.fn > .024 && (this.q || 1) > .55) { this.q = (this.q || 1) * .82; this.size(); } this.fa = this.fn = 0; } this.fn ||= 0;
    this.cam.position.set(v.x + Math.sin(v.az) * Math.cos(v.el) * v.d, v.y + Math.sin(v.el) * v.d, Math.cos(v.az) * Math.cos(v.el) * v.d); this.cam.lookAt(v.x, v.y, 0); this.key.position.set(1.4, 2, 2).applyAxisAngle(this.cam.up, v.az * .75);
    for (const k in this.it) { const i = this.it[k]; if (!i.g.visible) continue; i.u.uTime.value = this.t; i.u.uPulse.value = Math.sin(this.t * 4) * .5 + .5; i.g.updateMatrixWorld(); i.u.uInv.value.copy(i.g.matrixWorld).invert(); }
    this.r.render(this.s, this.cam);
  };
  async play(b) { this.hum = loop('heat', 0);
    this.el = document.createElement('div'); this.el.className = 'show'; b.append(this.el); this.back = document.createElement('div'); this.el.append(this.back, this.r.domElement); this.r.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; this.capEl = document.createElement('div'); this.capEl.className = 'cap'; this.el.append(this.capEl);
    addEventListener('resize', this.size); this.size(); this.last = performance.now(); this.raf = requestAnimationFrame(this.frame);
    await this.item('jacket', { bg: 'blue', ink: 'lemon', word: 'Куртка', h: 'Куртка с внутренним подогревом', p: 'Греет спину, грудь и рукава', w: 1.95, hh: 1.35, macro: [[-.6, .12, 1.0, .08, .1], [.5, .2, .85, -.08, -.08]] });
    await this.item('hat', { bg: 'lemon', ink: 'blue', word: 'Шапка', h: 'Шапка с внутренним подогревом', p: 'Уши больше не отваливаются', w: 1.4, hh: 1.75, macro: [[-.7, .12, 1.0, .16, -.22], [.3, .3, 1.15, -.1, .12]] });
    await this.item('pants', { bg: 'pink', ink: 'plum', word: 'Штаны', h: 'Штаны с внутренним подогревом', p: 'Греют везде, где надо', w: .8, hh: 1.5, macro: [[.95, .08, .55, .12, -.12], [-.25, .1, .5, 0, .34]] });
    await this.item('water', { bg: 'ice', ink: 'blue', word: 'Вода', h: 'Бутылка воды', p: 'Без подогрева. Всего 4€', w: .8, hh: 1.6 * (this.a < 1 ? 1 : 1.16), cold: 1, macro: [[-.75, .22, .85, .02, .42], [.25, .04, 1.4, .16, .1]] });
    await this.all();
  }
  paint(o, many) {
    this.el.style.setProperty('--bg', `var(--${o.bg})`); this.el.style.setProperty('--ink', `var(--${o.ink})`);
    const old = this.back, n = this.back = document.createElement('div'); n.style.cssText = `position:absolute;inset:0;background:var(--${o.bg});color:var(--${o.ink});overflow:hidden`; n.innerHTML = '<div class="giant"><span></span></div>'; n.querySelector('span').textContent = o.word; snd('swipe'); old.after(n); this.giant = n.firstChild; this.size(); requestAnimationFrame(this.size);
    gsap.fromTo(n, { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: .55, ease: 'expo.inOut', onComplete: () => old.remove() });
    gsap.fromTo(this.giant, { scaleY: 3, yPercent: 60 }, { scaleY: innerWidth < innerHeight ? 2.6 : 1.3, yPercent: 0, duration: 1.1, delay: .15, ease: 'expo.out' });
  }
  caption(h, p) { snd('pop'); const c = this.capEl; c.innerHTML = '<h2><span></span></h2><p><span></span></p>'; c.children[0].firstChild.textContent = h; c.children[1].firstChild.textContent = p; gsap.fromTo(c.children, { y: 70, opacity: 0, skewY: 4 }, { y: 0, opacity: 1, skewY: 0, duration: .6, ease: 'expo.out', stagger: .12 }); }
  swing(a) { gsap.fromTo(this.tag.rotation, { z: a }, { z: 0, duration: 2.2, ease: 'elastic.out(1.1,.22)', overwrite: true }); } // ценник качнулся
  async item(k, o) {
    const it = this.it[k], v = this.v, port = this.a < 1, D = this.fit(o.w * (port ? 1.02 : 1.15), o.hh * (port ? 1 : 1.12)), cy = port ? -.04 : -.09 * o.hh; for (const n in this.it) if (n !== k) gsap.to(this.it[n].g.scale, { x: .001, y: .001, z: .001, duration: .3, ease: 'back.in(2)', onComplete: () => this.it[n].g.visible = false });
    await new Promise(r => setTimeout(r, 250)); this.paint(o); snd('spin'); it.g.visible = true; it.g.rotation.set(0, 0, 0); it.u.uHeat.value = 0; this.capEl.replaceChildren(); it.g.scale.setScalar(1);
    const [m1, m2] = o.macro.map(m => port ? [m[0], m[1], m[2] * 1.35, m[3] * .6, m[4]] : m), t = gsap.timeline();
    // вылет с раскруткой
    t.fromTo(v, { az: -4.4, el: .5, d: D * 2.6, x: 0, y: cy }, { az: -.35, el: .08, d: D, duration: 1.35, ease: 'expo.out' }).add(() => this.caption(o.h, o.p), .55).add(() => snd('slam'), .3)
      .to(v, { az: .1, duration: .75, ease: 'none' })
      // макро: ткань вблизи
      .add(() => { snd('camera'); snd(k === 'jacket' ? 'zip' : o.cold ? 'glug' : 'swipe'); }).set(v, { az: m1[0], el: m1[1], d: m1[2], x: m1[3], y: m1[4] }).to(v, { az: m1[0] + .5, y: m1[4] + .06, duration: 1.5, ease: 'none' })
      .add(() => { snd('camera'); snd(k === 'pants' ? 'zip' : o.cold ? 'coin' : 'swipe'); if (o.cold) this.swing(.45); }).set(v, { az: m2[0], el: m2[1], d: m2[2], x: m2[3], y: m2[4] }).to(v, { az: m2[0] - .45, x: m2[3] + .07, duration: 1.4, ease: 'none' });
    if (o.cold) t.add(() => { snd('camera'); snd('spin'); this.swing(-.5); setTimeout(() => snd('coin'), 1500); }).set(v, { az: -.5, el: .05, d: D * .82, x: 0, y: cy }).to(v, { az: Math.PI * 2 + .05, d: D, duration: 2.6, ease: 'power2.inOut' }).add(() => this.swing(.35), '-=.5').to(v, { az: Math.PI * 2 + .12, duration: .7, ease: 'none' });
    // включаем подогрев и крутим
    else t.add(() => { snd('camera'); snd('heat'); this.hum.vol(1); setTimeout(() => snd('spin'), 900); gsap.fromTo(this.giant, { scaleX: 1 }, { scaleX: 1.04, duration: .12, yoyo: true, repeat: 1 }); }).set(v, { az: -.5, el: .05, d: D * .82, x: 0, y: cy }).to(it.u.uHeat, { value: 1, duration: 1.3, ease: 'power2.inOut' }, '<').to(v, { az: Math.PI * 2 - .1, d: D, duration: 3.3, ease: 'power2.inOut' }, '<').to(it.u.uHeat, { value: 0, duration: .5 }, '>-.55').to(v, { az: Math.PI * 2 + .12, duration: .3, ease: 'none' });
    await t; this.hum.vol(0); v.az = 0;
  }
  async all() {
    this.paint({ bg: 'plum', ink: 'tomato', word: 'Комплект' }); this.capEl.replaceChildren(); snd('slam'); setTimeout(() => { snd('heat'); this.hum.vol(1); }, 1000); setTimeout(() => snd('spin'), 2200); const v = this.v, P = { jacket: [.0, .1, 1.15, 0], hat: [0, .83, .34, .12], pants: [0, -.74, 1.32, -.03], water: [.8, -.8, .74, .2] };
    for (const k in P) { const { g, u } = this.it[k], [x, y, s, z] = P[k]; g.visible = true; gsap.killTweensOf(g.scale); g.position.set(x, y, z); gsap.fromTo(g.scale, { x: .001, y: .001, z: .001 }, { x: s, y: s, z: s, duration: .6, ease: 'back.out(1.8)' }); gsap.fromTo(u.uHeat, { value: 0 }, { value: 1, delay: 1.1, duration: .9 }); }
    const D = this.fit(2.35, 2.75); await gsap.timeline().fromTo(v, { az: -2.6, el: .15, d: D * 1.7, x: 0, y: -.16 }, { az: .1, d: D, el: .04, duration: 1.5, ease: 'expo.out' }).to(v, { az: Math.PI * 2, d: D * .93, duration: 2.6, ease: 'power1.in' });
  }
  destroy() { this.hum?.stop(); cancelAnimationFrame(this.raf); removeEventListener('resize', this.size); this.s.traverse(o => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { for (const k in m) if (m[k]?.isTexture) m[k].dispose(); m.dispose(); } }); this.r.dispose(); this.r.forceContextLoss(); }
}
