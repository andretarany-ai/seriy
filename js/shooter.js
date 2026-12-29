// Тир. Three.js, PBR-материалы, инстансинг, HDR-рендер с кинематографичной цветокоррекцией.
import * as T from '../vendor/three.bundle.js';
import { makeGripHand } from './hand.js';
import { play as snd, loop } from './audio.js';

export const GOAL = 25, TIME = 60, MAG = 8;
const TOUCH = matchMedia('(pointer: coarse)').matches;
const A = new URL('../assets/', import.meta.url).href;
const rnd = (a, b) => a + Math.random() * (b - a), clamp = T.MathUtils.clamp, damp = T.MathUtils.damp;
const V = (x, y, z) => new T.Vector3(x, y, z);
const gsap = window.gsap;

/* ——— загрузка с процентами ——— */
export async function load(progress) {
  const names = ['gun', 'hand', 'wooden_table_02', 'ammo_box', 'hanging_industrial_lamp', 'wooden_military_crate', 'Barrel_01'];
  const texes = ['concrete_floor_worn_001', 'concrete_wall_008', 'rubber_tiles'].flatMap(n => ['Diffuse', 'nor_gl', 'arm'].map(k => `${n}_${k}`)).concat('fabric_leather_01_nor_gl', 'knitted_fleece_nor_gl');
  const got = {}, bytes = n => e => { got[n] = e.loaded; progress(Math.min(1, Object.values(got).reduce((a, b) => a + b, 0) / 3.44e6) * .9); }; // 3.44 МБ — всё, что качает тир
  const gl = new T.GLTFLoader(); gl.setMeshoptDecoder(T.MeshoptDecoder); const tl = new T.TextureLoader();
  const [models, tex, hdr] = await Promise.all([
    Promise.all(names.map(n => gl.loadAsync(`${A}models/${n}.glb`, bytes(n)).then(g => g.scene))),
    Promise.all(texes.map(n => tl.loadAsync(`${A}tex/${n}.webp`).then(x => (bytes(n)({ loaded: 27e3 }), x)))),
    new T.HDRLoader().loadAsync(`${A}tex/industrial_workshop_foundry.hdr`, bytes('hdr')),
  ]);
  const m = Object.fromEntries(names.map((n, i) => [n, models[i]])), t = Object.fromEntries(texes.map((n, i) => [n, tex[i]]));
  const g = new Range(m, t, hdr); await g.warm(); progress(1); return g;
}

const GRADE = {
  uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uExp: { value: 1.05 }, uHurt: { value: 0 }, uAsp: { value: 1 }, uFade: { value: 1 } },
  vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;uniform float uT,uExp,uHurt,uAsp,uFade;
  vec3 aces(vec3 x){const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(b*x,0.,1.);}
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uT)*43758.5453);}
  void main(){vec2 d=v-.5;float r=dot(d,d);vec2 o=d*r*(.012+uHurt*.03);
    vec3 c=vec3(texture2D(tDiffuse,v+o).r,texture2D(tDiffuse,v).g,texture2D(tDiffuse,v-o).b);
    c=clamp(c,0.,60.);c=aces(c*uExp*1.5);
    float l=dot(c,vec3(.2126,.7152,.0722));
    c+=mix(vec3(-.018,.012,.042),vec3(.045,.016,-.04),smoothstep(.08,.72,l))*(1.-l*.6); // тени в циан, света в янтарь
    c=mix(vec3(l),c,.98);c=mix(c,c*c*(3.-2.*c),.32);
    vec2 q=d*vec2(mix(1.,uAsp,.35),1.);c*=1.-smoothstep(.22,.95,length(q)*1.12)*.72;
    c=pow(max(c,0.),vec3(1./2.2));c+=(h(gl_FragCoord.xy)-.5)*.045*(1.-l*.6);
    gl_FragColor=vec4(c*uFade,1.);}`,
};

function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
const softDot = (stops) => canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([o, c]) => r.addColorStop(o, c)); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });

class Range {
  constructor(m, t, hdr) {
    this.m = m; this.t = t;
    const r = this.r = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NoToneMapping; r.info.autoReset = false;
    this.dpr = Math.min(devicePixelRatio, TOUCH ? 1.6 : 2); this.q = 1;
    const s = this.s = new T.Scene(); s.background = new T.Color(0x05070a); s.fog = new T.FogExp2(0x0c1218, .032);
    const pm = new T.PMREMGenerator(r); hdr.mapping = T.EquirectangularReflectionMapping; s.environment = pm.fromEquirectangular(hdr).texture; s.environmentIntensity = .32; hdr.dispose(); pm.dispose();
    this.cam = new T.PerspectiveCamera(45, 1, .02, 60); this.cam.rotation.order = 'YXZ'; s.add(this.cam);
    this.solid = []; this.yaw = 0; this.pitch = -.02; this.kick = { p: 0, y: 0 }; this.state = 'idle'; this.T = 0; this.rc = new T.Raycaster();
    this.room(); this.lights(); this.props(); this.targetsInit(); this.gunInit(); this.fx();
    const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: TOUCH ? 2 : 4 });
    this.comp = new T.EffectComposer(r, rt); this.comp.addPass(new T.RenderPass(s, this.cam));
    this.bloom = new T.UnrealBloomPass(new T.Vector2(256, 256), .42, .75, 1.1); this.comp.addPass(this.bloom);
    this.grade = new T.ShaderPass(GRADE); this.comp.addPass(this.grade);
    this.look(0);
  }
  pbr(n, rx, ry, o = {}) {
    const g = k => { const x = this.t[`${n}_${k}`].clone(); x.wrapS = x.wrapT = T.RepeatWrapping; x.repeat.set(rx, ry); x.anisotropy = 8; if (k === 'Diffuse') x.colorSpace = T.SRGBColorSpace; x.needsUpdate = true; return x; };
    const arm = g('arm'); return new T.MeshStandardMaterial({ map: g('Diffuse'), normalMap: g('nor_gl'), roughnessMap: arm, metalnessMap: arm, metalness: 1, ...o });
  }
  box(w, h, d, mat, x, y, z, solid = true) { const o = new T.Mesh(new T.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; this.s.add(o); if (solid) this.solid.push(o); return o; }

  room() {
    const L = 27, W = 7.4, H = 3.5, zc = -L / 2 + 2.5;
    const plane = (w, h, mat, x, y, z, rx, ry) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), mat); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.receiveShadow = true; this.s.add(o); this.solid.push(o); return o; };
    plane(W, L, this.pbr('concrete_floor_worn_001', 3, 11, { roughness: .62, envMapIntensity: 1.5 }), 0, 0, zc, -Math.PI / 2, 0);
    const wall = this.pbr('concrete_wall_008', 9, 1.2, { color: 0xa9b0b4 });
    plane(L, H, wall, -W / 2, H / 2, zc, 0, Math.PI / 2); plane(L, H, wall, W / 2, H / 2, zc, 0, -Math.PI / 2);
    plane(W, L, this.pbr('concrete_wall_008', 3, 9, { color: 0x50565c }), 0, H, zc, Math.PI / 2, 0);
    plane(W, H, wall, 0, H / 2, 2.5, 0, Math.PI);
    const back = plane(W, H, this.pbr('rubber_tiles', 5, 2.4, { color: 0x8a8f94 }), 0, H / 2, -23.6, -.12, 0); back.scale.y = 1.05;
    // акустический поролон: 2 стены, один draw call
    const cone = new T.ConeGeometry(.115, .1, 4, 1); cone.rotateY(Math.PI / 4); cone.scale(1.22, 1, 1.22);
    const foamM = new T.MeshStandardMaterial({ color: 0x23282d, roughness: .96, flatShading: true });
    const rows = 9, cols = TOUCH ? 60 : 88, foam = new T.InstancedMesh(cone, foamM, rows * cols * 2); const o = new T.Object3D(); let i = 0;
    for (const sd of [-1, 1]) for (let a = 0; a < cols; a++) { if (a % 11 === 10) { continue; } for (let b = 0; b < rows; b++) { o.position.set(sd * (W / 2 - .05), 1.12 + b * .2, .6 - a * .2); o.rotation.set(0, 0, sd * Math.PI / 2); o.updateMatrix(); foam.setMatrixAt(i++, o.matrix); } }
    foam.count = i; foam.receiveShadow = true; this.s.add(foam);
    // потолочные отбойники
    const baf = new T.InstancedMesh(new T.BoxGeometry(W, .62, .09), new T.MeshStandardMaterial({ color: 0x39302a, roughness: .82 }), 8);
    for (let k = 0; k < 8; k++) { o.position.set(0, H - .26, -3.2 - k * 2.7); o.rotation.set(-.32, 0, 0); o.updateMatrix(); baf.setMatrixAt(k, o.matrix); } baf.castShadow = true; this.s.add(baf);
    // разметка дистанций
    const line = canvasTex(512, 64, (g) => { g.fillStyle = '#e8b21a'; for (let x = 0; x < 512; x += 64) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 32, 64); g.lineTo(x + 64, 0); g.lineTo(x + 32, 0); g.fill(); } g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 900; k++) { g.globalAlpha = Math.random() * .8; g.fillRect(Math.random() * 512, Math.random() * 64, Math.random() * 7, 2); } });
    const lm = new T.MeshStandardMaterial({ map: line, transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const z of [-1.5, -6.2, -11.2, -16.2]) { const p = new T.Mesh(new T.PlaneGeometry(W, .16), lm); p.rotation.x = -Math.PI / 2; p.position.set(0, .004, z); p.receiveShadow = true; this.s.add(p); }
    // низкие стенки, из-за которых лезут мишени
    const bm = this.pbr('concrete_wall_008', 2.2, .3, { color: 0xc0bdb4 });
    this.walls = [-7.2, -12, -17].map((z, k) => { const w = [4.4, 5.2, 5.8][k], h = .62; this.box(w, h, .26, bm, 0, h / 2, z); const cap = this.box(w + .06, .05, .32, new T.MeshStandardMaterial({ color: 0xffb81c, roughness: .5 }), 0, h + .02, z, false); cap.material.map = line.clone(); cap.material.map.wrapS = T.RepeatWrapping; cap.material.map.repeat.set(4, 1); cap.material.color.set(0xffffff); return { z, w, h }; });
  }
  lights() {
    const s = this.s; s.add(new T.HemisphereLight(0x9fb8d8, 0x2a2018, .28));
    const key = this.key = new T.SpotLight(0xffc98f, 26, 9, .72, .75, 2); key.position.set(-.75, 3.1, .15); key.target.position.set(.05, .8, -.95); key.castShadow = true; key.shadow.mapSize.setScalar(TOUCH ? 1024 : 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .012; key.shadow.camera.near = .4; key.shadow.camera.far = 8; key.shadow.radius = 4; s.add(key, key.target);
    const cool = new T.SpotLight(0x8fc4ff, 7, 6, .8, 1, 2); cool.position.set(1.9, 2.5, .5); cool.target.position.set(.1, .9, -1); s.add(cool, cool.target);
    this.pools = [[-7.1, 0xffd9a8, 95], [-11.9, 0xffe2bd, 125], [-16.9, 0xd9ecff, 160]].map(([z, c, p], i) => { const l = new T.SpotLight(c, p, 14, .82, .85, 2); l.position.set(0, 2.32, z + 2.1); l.target.position.set(0, .5, z - .5); if (!TOUCH || i === 0) { l.castShadow = true; l.shadow.mapSize.setScalar(1024); l.shadow.bias = -.0006; l.shadow.normalBias = .02; } s.add(l, l.target); return l; });
    this.flashL = new T.PointLight(0xffb45a, 0, 9, 1.8); this.flashL.position.set(.05, -.05, -.8); this.cam.add(this.flashL);
    // лампы — инстансы одной модели
    const src = this.m.hanging_industrial_lamp; src.updateMatrixWorld(true); const at = []; for (const z of [-5, -9.8, -14.7]) for (const x of [-2.1, 0, 2.1]) at.push([x, z]);
    const o = new T.Object3D();
    src.traverse(ms => { if (!ms.isMesh) return; const mat = ms.material.clone(); if (mat.name.includes('glass') || mat.emissiveMap) { mat.emissive.set(0xffd9a0); mat.emissiveIntensity = 2.6; } const im = new T.InstancedMesh(ms.geometry, mat, at.length); at.forEach(([x, z], i) => { o.position.set(x, 3.12, z); o.rotation.set(0, i * 1.3, 0); o.scale.setScalar(.72); o.updateMatrix(); im.setMatrixAt(i, o.matrix.clone().multiply(ms.matrixWorld)); }); im.frustumCulled = false; s.add(im); });
    // объёмный свет
    const cg = new T.CylinderGeometry(.16, 1.45, 2.3, 28, 1, true); cg.translate(0, -1.15, 0);
    const cm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { c: { value: new T.Color(0xffd9a6) }, t: { value: 0 } },
      vertexShader: 'varying vec2 v;varying float f;varying vec3 w;void main(){v=uv;vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);w=p.xyz;vec3 n=normalize(mat3(modelMatrix*instanceMatrix)*normal);f=abs(dot(n,normalize(cameraPosition-p.xyz)));gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: 'varying vec2 v;varying float f;varying vec3 w;uniform vec3 c;uniform float t;void main(){float n=.8+.2*sin(w.x*3.+w.y*2.1+t*.35)*sin(w.z*2.3-t*.22);float a=pow(clamp(v.y,0.,1.),2.2)*pow(clamp(f,0.,1.),2.4)*n*.085;gl_FragColor=vec4(c*a,1.);}' });
    const cones = this.cones = new T.InstancedMesh(cg, cm, at.length); at.forEach(([x, z], i) => { o.position.set(x, 2.5, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); cones.setMatrixAt(i, o.matrix); }); cones.frustumCulled = false; s.add(cones);
    // пыль в воздухе
    const n = TOUCH ? 220 : 480, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) pos.set([rnd(-2.6, 2.6), rnd(.3, 2.8), rnd(-14, -.6)], i * 3);
    const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(pos, 3)); this.dust = new T.Points(dg, new T.PointsMaterial({ color: 0xffe3bd, size: .011, transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending, map: softDot([[0, '#fff'], [1, '#0000']]) })); s.add(this.dust);
  }
  props() {
    const put = (n, x, y, z, ry, k = 1) => { const o = this.m[n].clone(); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(k); o.traverse(c => { if (c.isMesh) { c.castShadow = c.receiveShadow = true; } }); this.s.add(o); return o; };
    const tb = put('wooden_table_02', 0, 0, -.92, 0, 1.12); tb.traverse(c => { if (c.isMesh) { c.material.color.set(0xb9b2ac); if (c.material.map) c.material.map.anisotropy = 8; } }); this.tableY = .8 * 1.12;
    put('ammo_box', -.42, this.tableY, -.98, .5, 1);
    // ящики и бочки — инстансы
    const inst = (n, list) => { const src = this.m[n]; src.updateMatrixWorld(true); const o = new T.Object3D(); src.traverse(ms => { if (!ms.isMesh) return; const im = new T.InstancedMesh(ms.geometry, ms.material, list.length); list.forEach(([x, y, z, ry, k = 1], i) => { o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.setScalar(k); o.updateMatrix(); im.setMatrixAt(i, o.matrix.clone().multiply(ms.matrixWorld)); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; this.s.add(im); this.solid.push(im); }); };
    inst('wooden_military_crate', [[-2.95, 0, -4.4, 1.35], [2.95, 0, -8.9, -1.5], [2.9, .47, -9, -1.36], [-3, 0, -10.2, 1.62], [2.95, 0, -14.4, 1.5], [-2.95, 0, -15.2, 1.4], [-2.98, .47, -15.2, 1.66]]);
    inst('Barrel_01', [[3.05, 0, -4.6, .4], [2.7, 0, -5.4, 2.2], [-3.05, 0, -8.4, 1], [-3, 0, -13.1, 3], [-2.5, 0, -13.5, .3], [3.1, 0, -12.6, 5], [3, 0, -18.4, 2], [-3, 0, -18.7, 1]]);
  }

  /* ——— мишени ——— */
  targetsInit() {
    const steel = new T.MeshStandardMaterial({ color: 0x55595c, metalness: 1, roughness: .42 });
    const torso = new T.Shape(); [[-.12, .84], [.12, .84], [.12, .66], [.23, .56], [.23, .14], [.14, 0], [-.14, 0], [-.23, .14], [-.23, .56], [-.12, .66]].forEach(([x, y], i) => i ? torso.lineTo(x, y) : torso.moveTo(x, y));
    const card = canvasTex(256, 448, (g, w, h) => { g.fillStyle = '#b98a55'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,225,180' : '70,40,10'},${Math.random() * .09})`; g.fillRect(Math.random() * w, Math.random() * h, rnd(6, 60), 1); } g.strokeStyle = '#5a3a18'; g.lineWidth = 4; g.strokeRect(w * .27, h * .27, w * .46, h * .42); g.strokeRect(w * .37, h * .05, w * .26, h * .1); g.fillStyle = '#ff4320'; g.beginPath(); g.arc(w / 2, h * .46, 30, 0, 7); g.fill(); });
    const uvFit = (geo, x0, y0, w, h) => { const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - x0) / w, (p.getY(i) - y0) / h); return geo; };
    const rings = canvasTex(512, 512, (g) => { ['#f3efe6', '#1c1c1f', '#f3efe6', '#1c1c1f', '#ff4320'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(256, 256, 256 - i * 50, 0, 7); g.fill(); }); g.fillStyle = '#fff'; g.beginPath(); g.arc(256, 256, 12, 0, 7); g.fill(); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .05})`; g.fillRect(Math.random() * 512, Math.random() * 512, rnd(2, 40), 1); } });
    const plate = canvasTex(256, 256, (g) => { g.fillStyle = '#e9e6df'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 90; i++) { const x = Math.random() * 256, y = Math.random() * 256, r = rnd(2, 9); g.fillStyle = `rgba(90,88,84,${rnd(.3, .9)})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = 'rgba(200,198,190,.7)'; g.beginPath(); g.arc(x, y, r * .4, 0, 7); g.fill(); } });
    const kinds = {
      torso: { make: () => { const g = new T.Group(); const a = new T.Mesh(uvFit(new T.ExtrudeGeometry(torso, { depth: .012, bevelEnabled: false }), -.23, 0, .46, .84), new T.MeshStandardMaterial({ map: card, roughness: .92 })); a.position.y = .34; const st = new T.Mesh(new T.BoxGeometry(.05, .5, .03), new T.MeshStandardMaterial({ color: 0x9c7446, roughness: .9 })); st.position.set(0, .12, -.02); g.add(a, st); return g; }, hit: (x, y, m) => { y -= .34; return (Math.abs(x) < .23 + m && y > -m && y < .58 + m) || (Math.abs(x) < .12 + m && y >= .56 && y < .84 + m); }, sound: 'thock' },
      plate: { make: () => { const g = new T.Group(); const c = new T.CylinderGeometry(.19, .19, .022, 40); c.rotateX(Math.PI / 2); const a = new T.Mesh(c, new T.MeshStandardMaterial({ map: plate, metalness: .45, roughness: .5 })); a.position.y = .82; const st = new T.Mesh(new T.CylinderGeometry(.018, .018, .7, 10), steel); st.position.y = .3; g.add(a, st); return g; }, hit: (x, y, m) => Math.hypot(x, y - .82) < .19 + m, sound: 'ding' },
      rings: { make: () => { const g = new T.Group(); const c = new T.CylinderGeometry(.27, .27, .025, 48); c.rotateX(Math.PI / 2); const front = new T.MeshStandardMaterial({ map: rings, roughness: .8 }); const a = new T.Mesh(c, [steel, front, front]); a.position.y = .84; const st = new T.Mesh(new T.CylinderGeometry(.02, .02, .7, 10), steel); st.position.y = .28; g.add(a, st); return g; }, hit: (x, y, m) => Math.hypot(x, y - .84) < .27 + m, sound: 'thock' },
    };
    const holeG = new T.CircleGeometry(.02, 12), holeM = new T.MeshBasicMaterial({ color: 0x050505, polygonOffset: true, polygonOffsetFactor: -3 });
    this.tg = []; const cyc = ['torso', 'rings', 'plate', 'torso', 'rings', 'plate', 'rings', 'torso', 'plate'];
    this.walls.forEach((w, wi) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const kind = cyc[(wi * 3 + i + j * 4) % 9], k = kinds[kind], root = new T.Group(), g = k.make(), hole = new T.Mesh(holeG, holeM); g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); hole.visible = false; hole.position.z = .016; g.add(hole); root.add(g);
      root.position.set((i - 1) * w.w * .31 + (j ? .28 : -.28) * (wi + 1) * .5, w.h - .34, w.z - .3); g.position.y = -1.3; g.visible = false; this.s.add(root);
      this.tg.push({ ...k, kind, g, hole, root, x0: root.position.x, lane: wi * 3 + i, up: 0, on: false, t: 0, fall: 0, move: 0, ph: rnd(0, 6) });
    } });
  }
  spawn() {
    const busy = new Set(this.tg.filter(t => t.on || t.up > .02).map(t => t.lane)); let free = this.tg.filter(t => !t.on && t.up < .01 && !busy.has(t.lane) && t !== this.lastT); if (!free.length) return;
    const near = this.hits < 5 ? free.filter(t => t.lane < 6) : free; if (near.length) free = near;
    const t = this.lastT = free[Math.random() * free.length | 0]; Object.assign(t, { on: true, t: rnd(4.2, 5.6), fall: 0, clk: 0, up: .011, v: 0, move: this.hits > 6 && Math.random() < .4 ? rnd(.25, .5) : 0 }); t.g.rotation.set(0, 0, 0); t.g.visible = true; t.hole.visible = false; snd('servo');
  }
  tickTargets(dt) {
    if (this.state === 'play') { const n = this.tg.filter(t => t.on).length; this.cool -= dt; if (n < 3 && this.cool < 0) { this.spawn(); this.cool = n < 1 ? .12 : .32; } }
    for (const t of this.tg) {
      if (!t.g.visible) continue;
      if (t.on) { t.t -= dt; t.v += ((1 - t.up) * 260 - t.v * 21) * dt; t.up += t.v * dt; if (t.t < 0 || this.state === 'over') t.on = false; t.ph += dt * 1.7; t.root.position.x = t.x0 + Math.sin(t.ph) * t.move * Math.min(1, t.up); }
      else if (t.fall) { t.fall += dt; t.g.rotation.x = -Math.min(1.5, t.fall * t.fall * 34); if (t.fall > .22 && !t.clk) { t.clk = 1; snd('clank'); } if (t.fall > .34) t.up = damp(t.up, 0, 14, dt); }
      else t.up = damp(t.up, 0, 11, dt);
      t.g.position.y = -1.3 * (1 - t.up); if (!t.on && t.up < .01) { t.up = 0; t.g.visible = false; }
    }
  }

  /* ——— оружие ——— */
  gunInit() {
    const g = this.gun = new T.Group(), src = this.m.gun; this.gunM = src; g.add(src);
    const n = k => src.getObjectByName('service_pistol_' + k); this.slide = n('slide_a'); this.trig = n('trigger_a'); this.hammer = n('hammer_a'); this.mag = n('magazine_loaded'); const bul = n('bullet');
    this.slide0 = this.slide.position.x; src.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material.envMapIntensity = 3; } });
    // магазин и патроны лежат на столе
    const lay = (o, x, z, r, y) => { const h = new T.Group(); h.position.set(x, this.tableY + y, z); h.rotation.y = r; o.removeFromParent(); o.position.set(0, 0, 0); h.add(o); this.s.add(h); return h; };
    this.mag.rotation.set(-Math.PI / 2, 0, 0); lay(this.mag, .3, -.86, .7, .011);
    const bm = bul.clone(); bul.removeFromParent(); const bc = 9; bm.updateMatrixWorld(true);
    const im = new T.InstancedMesh(bul.geometry, bul.material, bc), o = new T.Object3D(); const bs = bul.scale; bul.geometry.computeBoundingBox(); const bb = bul.geometry.boundingBox.getCenter(V()); 
    for (let i = 0; i < bc; i++) { const up = i < 6; o.position.set(.36 + (i % 3) * .017 + (up ? 0 : rnd(-.03, .04)), this.tableY + (up ? .0145 : .0055), -.72 - (up ? (i / 3 | 0) * .017 : .05 + (i - 6) * .021)); o.rotation.set(up ? 0 : Math.PI / 2, 0, up ? 0 : rnd(0, 6)); o.scale.copy(bs); o.updateMatrix(); im.setMatrixAt(i, o.matrix.clone().multiply(new T.Matrix4().makeTranslation(-bb.x, -bb.y, -bb.z))); }
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false; this.s.add(im);
    // перчатка и рукав
    const gl = this.t.fabric_leather_01_nor_gl; gl.wrapS = gl.wrapT = T.RepeatWrapping; gl.repeat.set(5, 5);
    const glove = new T.MeshStandardMaterial({ color: 0x1b1d20, roughness: .62, normalMap: gl, normalScale: new T.Vector2(1.3, 1.3), envMapIntensity: 2.2 });
    this.hand = makeGripHand(this.m.hand, glove); g.add(this.hand);
    const fl = this.t.knitted_fleece_nor_gl; fl.wrapS = fl.wrapT = T.RepeatWrapping; fl.repeat.set(4, 6);
    const prof = [[.0355, 0], [.041, .012], [.0405, .03], [.036, .042], [.044, .055], [.053, .1], [.05, .15], [.058, .21], [.062, .3], [.068, .5]].map(([r, y]) => new T.Vector2(r, y));
    const sl = new T.Mesh(new T.LatheGeometry(prof, 32), new T.MeshStandardMaterial({ color: 0x2a3140, roughness: .85, normalMap: fl, normalScale: new T.Vector2(2.6, 2.6), side: T.DoubleSide, envMapIntensity: 1.6 }));
    const p = sl.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .055 * Math.sin(y * 85 + a * 2) * Math.min(1, y * 14) + .03 * Math.sin(a * 5 + y * 30); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } sl.geometry.computeVertexNormals(); sl.castShadow = true;
    this.sleeve = sl; const wrist = V(.039, .066, .009).applyMatrix4(new T.Matrix4().makeBasis(V(0, 0, 1), V(-1, 0, 0), V(0, -1, 0))); sl.position.copy(wrist); sl.rotation.z = Math.PI / 2 + .5; sl.rotation.y = .8; this.hand.add(sl);
    // дульная вспышка
    const fm = canvasTex(256, 256, (g) => { g.translate(128, 128); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { g.rotate(rnd(.4, 1)); const l = rnd(50, 126), gr = g.createLinearGradient(0, 0, l, 0); gr.addColorStop(0, 'rgba(255,236,180,.95)'); gr.addColorStop(.4, 'rgba(255,150,40,.5)'); gr.addColorStop(1, 'rgba(255,70,0,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, -15); g.quadraticCurveTo(l * .5, -9, l, 0); g.quadraticCurveTo(l * .5, 9, 0, 15); g.fill(); } const r = g.createRadialGradient(0, 0, 0, 0, 0, 60); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = r; g.fillRect(-60, -60, 120, 120); });
    this.flash = new T.Sprite(new T.SpriteMaterial({ map: fm, blending: T.AdditiveBlending, depthWrite: false, transparent: true, color: new T.Color(1.9, 1.35, .9), fog: false })); this.flash.visible = false; this.flash.position.set(.2, .062, 0); g.add(this.flash);
    this.hand.visible = false; g.position.set(.02, this.tableY + .017, -.83); g.rotation.set(-Math.PI / 2, 0, .42); this.s.add(g);
    this.sway = { x: 0, y: 0 }; this.rec = { z: 0, r: 0, vz: 0, vr: 0 }; this.slideT = 0; this.reload = 0; this.ammo = MAG;
  }
  fx() {
    // гильзы
    const cg = new T.CylinderGeometry(.0048, .0048, .019, 10), brass = new T.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: .28, envMapIntensity: 3 });
    this.shells = new T.InstancedMesh(cg, brass, 48); this.shells.frustumCulled = false; this.shells.castShadow = true; this.sh = []; const o = this.o = new T.Object3D();
    for (let i = 0; i < 48; i++) { const old = i > 25; const e = { p: V(old ? rnd(.1, 1.5) : 0, old ? .006 : -5, old ? rnd(-1.2, .3) : 0), v: V(), r: V(Math.PI / 2, 0, rnd(0, 6)), w: V(), on: false }; this.sh.push(e); this.put(i); } this.shN = 0; this.s.add(this.shells);
    // следы от пуль
    const hm = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 30); r.addColorStop(0, '#000'); r.addColorStop(.24, '#0b0b0b'); r.addColorStop(.3, 'rgba(190,185,175,.85)'); r.addColorStop(.55, 'rgba(120,115,110,.4)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
    this.holes = new T.InstancedMesh(new T.PlaneGeometry(.075, .075), new T.MeshStandardMaterial({ map: hm, transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), 90); this.holes.frustumCulled = false; this.hn = 0;
    for (let i = 0; i < 90; i++) { const old = i > 40; o.position.set(old ? rnd(-2.8, 2.8) : 0, old ? rnd(.6, 2.2) : -9, old ? -23.42 : 0); o.rotation.set(-.12, 0, 0); o.scale.setScalar(rnd(.8, 1.6)); o.updateMatrix(); this.holes.setMatrixAt(i, o.matrix); } this.s.add(this.holes);
    // искры
    this.spN = 140; this.sp = Array.from({ length: this.spN }, () => ({ p: V(0, -9, 0), v: V(), l: 0, c: 0 }));
    this.sparks = new T.InstancedMesh(new T.BoxGeometry(.008, .008, .05), new T.MeshBasicMaterial({ color: 0xffffff }), this.spN); this.sparks.frustumCulled = false; for (let i = 0; i < this.spN; i++) this.sparks.setColorAt(i, new T.Color(0, 0, 0)); this.spI = 0; this.s.add(this.sparks);
    // дым
    const sm = softDot([[0, 'rgba(225,225,230,.55)'], [.5, 'rgba(200,205,215,.18)'], [1, 'rgba(180,190,200,0)']]); this.smoke = Array.from({ length: 12 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: sm, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; this.s.add(s); return { s, l: 0, v: V() }; }); this.smI = 0;
  }
  put(i) { const e = this.sh[i], o = this.o; o.position.copy(e.p); o.rotation.set(e.r.x, e.r.y, e.r.z); o.scale.setScalar(1); o.updateMatrix(); this.shells.setMatrixAt(i, o.matrix); this.shells.instanceMatrix.needsUpdate = true; }
  burst(p, n, dir, hot) { for (let i = 0; i < n; i++) { const e = this.sp[this.spI++ % this.spN]; e.p.copy(p); e.v.copy(dir).multiplyScalar(rnd(.6, 3.2)).add(V(rnd(-2, 2), rnd(-.6, 2.8), rnd(-1, 1.4))); e.l = rnd(.2, .55); e.c = hot; } }
  puff(p, v, k = 1) { const e = this.smoke[this.smI++ % 12]; e.s.position.copy(p); e.v.copy(v); e.l = 1; e.k = k; e.s.visible = true; e.s.material.rotation = rnd(0, 6); }

  shoot() {
    if (this.state !== 'play' || this.reload > 0) return;
    if (this.slideT > .0 && this.slideT < .085) return;
    if (this.ammo <= 0) { this.startReload(); return; }
    this.ammo--; this.shots++; snd('shot'); this.slideT = .0001; this.rec.vz += 1.5; this.rec.vr += 6.6; this.kick.p += TOUCH ? .008 : .013; this.kick.y += rnd(-.005, .005);
    this.flash.visible = true; this.flash.material.rotation = rnd(0, 6); this.flash.scale.setScalar(rnd(.13, .21)); this.flashT = .045; this.flashL.intensity = 4.5; navigator.vibrate?.(18);
    const muz = this.gun.localToWorld(V(.19, .062, 0)); this.puff(muz, V(rnd(-.1, .1), .25, -.8), .6);
    const e = this.sh[this.shN % 26], i = this.shN++ % 26; e.p.copy(this.gun.localToWorld(V(.045, .075, .01))); e.v.set(rnd(.9, 1.6), rnd(1.4, 2.1), rnd(-.1, .6)).applyQuaternion(this.cam.quaternion); e.w.set(rnd(-22, 22), rnd(-22, 22), rnd(-22, 22)); e.on = true; e.b = 0; snd('brass');
    const o = this.cam.getWorldPosition(V()), d = this.cam.getWorldDirection(V()); const slack = TOUCH ? .011 : .0025; let best = null;
    for (const t of this.tg) { if (!t.on || t.up < .3) continue; const z = t.root.position.z, k = (z - o.z) / d.z; if (k <= 0) continue; const x = o.x + d.x * k - t.root.position.x, y = o.y + d.y * k - t.root.position.y - t.g.position.y, wy = o.y + d.y * k; const w = this.walls.find(w => Math.abs(w.z - z) < 1); if (wy < w.h + .02 && Math.abs(o.x + d.x * k) < w.w / 2) continue; if (t.hit(x, y, slack * k) && (!best || k < best.k)) best = { t, k, x, y, exact: t.hit(x, y, 0) }; }
    if (best) {
      const { t } = best, p = o.clone().addScaledVector(d, best.k); t.on = false; t.fall = .0001; this.hits++; snd(t.sound); if (best.exact) { t.hole.position.set(best.x, best.y, .017); t.hole.visible = true; }
      this.burst(p, t.kind === 'plate' ? 26 : 10, V(0, .4, 1), t.kind === 'plate'); this.puff(p, V(0, .15, .3), .8); this.hud.hit(); this.cool = Math.min(this.cool, .16);
      if (this.hits >= GOAL) this.finish(true);
    } else {
      this.rc.set(o, d); this.rc.far = 40; const h = this.rc.intersectObjects(this.solid, false)[0];
      if (h) { snd('ricochet'); const n = h.face.normal.clone(); if (h.instanceId == null) n.transformDirection(h.object.matrixWorld); else n.set(0, 0, 1); const q = this.o; q.position.copy(h.point).addScaledVector(n, .004); q.quaternion.setFromUnitVectors(V(0, 0, 1), n); q.scale.setScalar(rnd(.8, 1.3)); q.updateMatrix(); this.holes.setMatrixAt(this.hn++ % 41, q.matrix); this.holes.instanceMatrix.needsUpdate = true; this.burst(h.point, 9, n, false); this.puff(h.point, n.multiplyScalar(.5), 1.1); }
    }
    this.hud.draw(); if (!this.ammo && this.state === 'play') setTimeout(() => this.startReload(), 160);
  }
  startReload() { if (this.reload > 0 || this.ammo === MAG || this.state !== 'play') return; this.reload = 1; snd('mag'); }

  /* ——— кадр ——— */
  look(dt) { this.cam.rotation.set(this.pitch + this.kick.p, this.yaw + this.kick.y, 0); }
  frame = (now) => {
    this.raf = requestAnimationFrame(this.frame); const raw = (now - this.last) / 1000; this.last = now; const dt = clamp(raw, .001, .04); this.T += dt;
    this.tune(raw); this.grade.uniforms.uT.value = this.T % 10; this.cones.material.uniforms.t.value = this.T; this.dust.position.set(Math.sin(this.T * .11) * .3, Math.sin(this.T * .17) * .12, Math.sin(this.T * .07) * .4);
    if (this.state === 'idle') { const a = this.T * .23; this.cam.position.set(.03 + Math.sin(a) * .09, 1.33 + Math.sin(a * 1.4) * .02, -.32 + Math.cos(a) * .03); this.cam.lookAt(.02, this.tableY - (this.port ? .1 : .05), -.86); }
    if (this.state === 'play' || this.state === 'over' || this.state === 'pause') { this.kick.p = damp(this.kick.p, 0, 9, dt); this.kick.y = damp(this.kick.y, 0, 9, dt); this.look(dt); }
    if (this.state === 'play') { this.left -= dt; if (this.left <= 0) { this.left = 0; this.finish(false); } this.hud.time(); }
    if (this.armed) this.pose(dt); if (this.state !== 'pause') this.tickTargets(dt); this.tickFx(dt); this.r.info.reset(); this.comp.render(dt);
  };
  pose(dt) { // пистолет в руке: дыхание, инерция, отдача, перезарядка
    const R = this.rec, k = 420, c = 26; R.vz += (-R.z * k - R.vz * c) * dt; R.z += R.vz * dt; R.vr += (-R.r * k - R.vr * c) * dt; R.r += R.vr * dt;
    const s = this.sway; s.x = damp(s.x, (this.dx || 0), 10, dt); s.y = damp(s.y, (this.dy || 0), 10, dt); this.dx = damp(this.dx || 0, 0, 14, dt); this.dy = damp(this.dy || 0, 0, 14, dt);
    let dip = 0, roll = 0; if (this.reload > 0) { this.reload -= dt / .95; const t = 1 - this.reload; dip = Math.sin(Math.PI * clamp(t, 0, 1)); roll = dip * .5; if (t > .86 && !this.racked) { this.racked = true; this.slideT = .0001; } if (this.reload <= 0) { this.reload = 0; this.racked = false; this.ammo = MAG; this.hud.draw(); } }
    const b = this.port ? { x: .03, y: -.128, z: -.45 } : { x: .062, y: -.128, z: -.44 }; const t = this.T;
    this.gun.position.set(b.x + Math.sin(t * 1.1) * .0012 + clamp(s.x, -.03, .03), b.y + Math.sin(t * 1.9) * .0016 + clamp(s.y, -.03, .03) - dip * .1, b.z + R.z);
    this.gun.rotation.set(0, Math.PI / 2 + (this.port ? .035 : .075) + s.x * 1.6, 0); this.gun.rotateZ(.012 + R.r - dip * .55 + s.y * 1.2); this.gun.rotateX(roll + s.x * 2);
    if (this.slideT > 0) { this.slideT += dt; const q = this.slideT; const f = q < .025 ? q / .025 : Math.max(0, 1 - (q - .025) / .06); this.slide.position.x = this.slide0 - f * .032; if (q > .1) this.slideT = 0; } else this.slide.position.x = this.slide0 - (this.ammo === 0 && !this.racked ? .032 : 0);
    this.trig.rotation.z = this.slideT > 0 ? -.25 : 0;
  }
  tickFx(dt) {
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this.flash.visible = false; } this.flashL.intensity = damp(this.flashL.intensity, 0, 34, dt);
    this.sh.forEach((e, i) => { if (!e.on) return; e.v.y -= 9.8 * dt; e.p.addScaledVector(e.v, dt); e.r.addScaledVector(e.w, dt); const onT = Math.abs(e.p.x) < .63 && e.p.z > -1.31 && e.p.z < -.53, fl = onT && e.p.y > this.tableY - .06 ? this.tableY + .005 : .005; if (e.p.y < fl && e.v.y < 0) { e.p.y = fl; e.v.y *= -.38; e.v.x *= .6; e.v.z *= .6; e.w.multiplyScalar(.5); if (++e.b > 3) { e.on = false; e.r.x = Math.PI / 2; e.r.y = 0; } } this.put(i); });
    const o = this.o, c = this._c ??= new T.Color(); for (let i = 0; i < this.spN; i++) { const e = this.sp[i]; if (e.l > 0) { e.l -= dt; e.v.y -= 7 * dt; e.p.addScaledVector(e.v, dt); } const k = Math.max(0, e.l) * 2.4; o.position.copy(e.p); o.lookAt(e.p.x + e.v.x, e.p.y + e.v.y, e.p.z + e.v.z); o.scale.setScalar(k > 0 ? Math.min(1, k + .2) : 0); o.updateMatrix(); this.sparks.setMatrixAt(i, o.matrix); e.c ? c.setRGB(7 * k, 3.2 * k, .8 * k) : c.setRGB(.42, .38, .33); this.sparks.setColorAt(i, c); } this.sparks.instanceMatrix.needsUpdate = true; this.sparks.instanceColor.needsUpdate = true;
    for (const e of this.smoke) if (e.l > 0) { e.l -= dt * 1.5; e.s.position.addScaledVector(e.v, dt); e.v.multiplyScalar(1 - 2.5 * dt); e.s.scale.setScalar((.09 + (1 - e.l) * .5) * e.k); e.s.material.opacity = Math.max(0, e.l) * .34; if (e.l <= 0) e.s.visible = false; }
  }
  tune(raw) { // если устройство не тянет — мягко снижаем качество, а не кадры
    if (raw > .5) return; this.acc = (this.acc || 0) + raw; this.fn = (this.fn || 0) + 1; if (this.acc < 1.4) return; const ms = this.acc / this.fn * 1000; this.acc = this.fn = 0;
    if (this.was) { const w = this.was; this.was = 0; if (ms > w.ms * .9) { this.q = w.q; this.bloom.enabled = true; this.fixed = 1; this.size(); return; } } // не помогло — значит, частоту держит система (режим энергосбережения), возвращаем качество
    if (this.fixed && ms < 45) return;
    if (ms > 21 && this.q > .5) { this.was = this.fixed ? 0 : { ms, q: this.q }; this.q = Math.max(.5, this.q * .8); if (this.q < .6) this.bloom.enabled = false; this.size(); } else if (ms < 13 && this.q < 1 && (this.upd || 0) < 3) { this.upd = (this.upd || 0) + 1; this.q = Math.min(1, this.q * 1.1); this.size(); }
  }
  size = () => {
    const w = innerWidth, h = innerHeight, a = w / h; this.port = a < .8; this.cam.aspect = a; this.cam.fov = clamp(2 * Math.atan(Math.tan(T.MathUtils.degToRad(17)) / a) * 57.3, 42, 64); this.cam.updateProjectionMatrix();
    this.r.setPixelRatio(this.dpr * this.q); this.r.setSize(w, h, false); this.comp.setPixelRatio(this.dpr * this.q); this.comp.setSize(w, h); this.bloom.setSize(w * this.dpr * this.q * .5, h * this.dpr * this.q * .5); this.grade.uniforms.uAsp.value = a;
  };

  // прогрев за экраном загрузки: шейдеры собраны, текстуры и геометрия уже в видеопамяти, в игре ничего не дёргается
  async warm() {
    this.size(); const hid = []; this.s.traverse(o => { hid.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
    try { this.r.setRenderTarget(this.comp.renderTarget1); const p = this.r.compileAsync(this.s, this.cam); this.r.setRenderTarget(null); await p; this.comp.render(.016); }
    finally { for (const [o, v, f] of hid) { o.visible = v; o.frustumCulled = f; } }
    await new Promise(r => setTimeout(r, 30)); this.comp.render(.016);
  }

  /* ——— экран и управление ——— */
  mount(root) {
    this.root = root; root.replaceChildren(this.r.domElement); addEventListener('resize', this.size); this.size(); this.last = performance.now();
    const h = document.createElement('div'); h.className = 'hud'; h.innerHTML = `<div class="hits"><span>0</span><small>/${GOAL}</small></div><div class="time">60</div><div class="ammo">${'<b></b>'.repeat(MAG)}</div><div class="cross"><i></i></div>`; root.append(h);
    const [hits, time, ammo, cross] = h.children; const self = this;
    this.hud = { el: h, hit() { gsap.fromTo(cross.firstChild, { opacity: 1, scale: 1.7 }, { opacity: 0, scale: 1, duration: .32, overwrite: true }); gsap.fromTo(hits, { scale: 1.35, transformOrigin: '0 0' }, { scale: 1, duration: .25, overwrite: true }); }, draw() { hits.firstChild.textContent = self.hits; [...ammo.children].forEach((b, i) => b.classList.toggle('x', i >= self.ammo)); }, time() { const t = Math.ceil(self.left); if (t !== self.lt) { self.lt = t; time.textContent = t; time.classList.toggle('low', t <= 10); if (t <= 10 && t > 0) snd(t <= 3 ? 'beep' : 'key'); } } };
    this.raf = requestAnimationFrame(this.frame);
  }
  panel(html, label) { return new Promise(res => { const p = document.createElement('div'); p.className = 'panel ' + (html.mid ? 'mid' : ''); p.innerHTML = `<h2>${html.h || ''}</h2><p>${html.p || ''}</p>`; if (!html.h) p.firstChild.remove(); const b = document.createElement('button'); b.className = 'btn'; b.type = 'button'; b.textContent = label; p.append(b); this.root.append(p); this.pn = p; gsap.from(p.children, { y: 40, opacity: 0, duration: .5, stagger: .08, ease: 'back.out(2)' }); b.onclick = e => { e.stopPropagation(); snd('tap'); p.remove(); res(); }; }); }
  controls() {
    const el = this.r.domElement, aim = (dx, dy, k) => { this.yaw = clamp(this.yaw - dx * k, -.42, .42); this.pitch = clamp(this.pitch - dy * k, -.26, .2); this.dx = clamp((this.dx || 0) - dx * k * .22, -.03, .03); this.dy = clamp((this.dy || 0) + dy * k * .22, -.03, .03); };
    const on = (t, e, f, o) => { t.addEventListener(e, f, o); (this.off ??= []).push(() => t.removeEventListener(e, f, o)); }; const live = () => this.state === 'play';
    if (TOUCH) {
      const fire = document.createElement('button'); fire.className = 'fire'; fire.type = 'button'; fire.textContent = 'огонь'; this.hud.el.append(fire); const pts = new Map();
      const dn = e => { e.preventDefault(); pts.set(e.pointerId, [e.clientX, e.clientY]); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ок */ } if (e.currentTarget === fire && live()) { fire.classList.add('dn'); this.shoot(); } };
      const mv = e => { const p = pts.get(e.pointerId); if (!p) return; const k = T.MathUtils.degToRad(this.cam.fov) / innerHeight * 1.25; if (live()) aim(e.clientX - p[0], e.clientY - p[1], k); p[0] = e.clientX; p[1] = e.clientY; };
      const up = e => { pts.delete(e.pointerId); fire.classList.remove('dn'); }; for (const t of [el, fire]) { on(t, 'pointerdown', dn); on(t, 'pointermove', mv); on(t, 'pointerup', up); on(t, 'pointercancel', up); }
    } else {
      el.style.cursor = 'none'; let locked = false;
      this.lock = async () => { try { await el.requestPointerLock(); } catch { /* останется обычный курсор */ } };
      on(document, 'pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === el; if (was && !locked && live()) this.pause(); });
      on(document, 'mousemove', e => { if (!live()) return; if (locked) aim(e.movementX, e.movementY, .00115); else { const y = -(e.clientX / innerWidth - .5) * .84, p = -(e.clientY / innerHeight - .5) * .5; this.dx = clamp((y - this.yaw) * .1, -.03, .03); this.yaw = y; this.pitch = clamp(p, -.26, .2); } });
      on(document, 'mousedown', e => { if (e.button === 0 && live() && !e.target.closest('button')) this.shoot(); });
    }
    on(document, 'keydown', e => { if (e.code === 'KeyR') this.startReload(); if (e.code === 'Space' && !e.repeat) { e.preventDefault(); this.shoot(); } });
    on(document, 'visibilitychange', () => { if (document.hidden && live()) this.pause(); });
  }
  async pause() { this.state = 'pause'; await this.panel({ h: 'Пауза', mid: 1 }, 'Продолжить'); this.lock?.(); this.state = 'play'; }

  async pickup() {
    this.state = 'cine'; const g = this.gun, c = this.cam; snd('whoosh');
    const q0 = c.quaternion.clone(), p0 = c.position.clone(), q1 = new T.Quaternion().setFromEuler(new T.Euler(-.02, 0, 0, 'YXZ')), p1 = V(0, 1.56, -.18);
    // рука приходит снизу, берёт пистолет — и он уходит в прицел
    this.hand.visible = true; const hp = this.hand.position.clone(); const h = { t: 0 };
    await gsap.to(h, { t: 1, duration: .55, ease: 'power3.out', onUpdate: () => this.hand.position.set(hp.x - (1 - h.t) * .55, hp.y, hp.z + (1 - h.t) * .02) }); snd('grab');
    const wp = g.position.clone(), wq = g.quaternion.clone(); const s = { t: 0 }; this.cam.updateMatrixWorld();
    await gsap.to(s, { t: 1, duration: 1.15, ease: 'power2.inOut', onUpdate: () => {
      const t = s.t; c.position.lerpVectors(p0, p1, t); c.quaternion.slerpQuaternions(q0, q1, t); c.updateMatrixWorld();
      const tp = V(this.port ? .03 : .062, -.128, -.44).applyMatrix4(c.matrixWorld), tq = c.quaternion.clone().multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2 + (this.port ? .035 : .075)));
      g.position.lerpVectors(wp, tp, t); g.position.y += Math.sin(t * Math.PI) * .05; g.quaternion.slerpQuaternions(wq, tq, t);
    } });
    c.add(g); this.armed = true; this.yaw = 0; this.pitch = -.02; this.look();
  }
  async count() { const c = document.createElement('div'); c.className = 'count'; this.hud.el.append(c); for (const n of [3, 2, 1]) { c.textContent = n; snd('beep'); gsap.fromTo(c, { scale: 1.8, opacity: 0 }, { scale: 1, opacity: 1, duration: .25, ease: 'power3.out' }); await new Promise(r => setTimeout(r, 620)); } c.remove(); snd('go'); }
  async play() {
    this.hum = loop('range'); this.ctl = this.controls(); let first = true, need = GOAL;
    for (;;) {
      const how = TOUCH ? 'Веди пальцем по экрану, чтобы целиться. Стреляй красной кнопкой.' : 'Целься мышкой, стреляй левой кнопкой. R — перезарядка.';
      if (first) await this.panel({ p: `${GOAL} попаданий за минуту. ${how}` }, 'Старт');
      this.hits = this.shots = 0; this.ammo = MAG; this.reload = 0; this.left = TIME; this.cool = 0; this.lt = 0; this.hud.draw(); this.hud.time();
      if (!TOUCH) this.lock(); if (first) await this.pickup(); first = false; this.hud.el.classList.add('on'); await this.count(); this.hud.draw(); this.state = 'play';
      const win = await new Promise(r => this.end = r);
      if (win) break; document.exitPointerLock?.(); await new Promise(r => setTimeout(r, 700)); this.hud.el.classList.remove('on');
      await this.panel({ h: `${this.hits} из ${need}`, p: 'Время вышло. Почти, давай еще раз.', mid: 1 }, 'Заново');
    }
    document.exitPointerLock?.(); await new Promise(r => setTimeout(r, 1100)); this.hud.el.classList.remove('on');
  }
  finish(win) { if (this.state !== 'play') return; this.state = 'over'; if (win) setTimeout(() => snd('good'), 250); else snd('fail'); this.end(win); }
  destroy() {
    this.hum?.stop();
    cancelAnimationFrame(this.raf); this.off?.forEach(f => f()); removeEventListener('resize', this.size); this.root?.replaceChildren();
    this.s.traverse(o => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { for (const k in m) if (m[k]?.isTexture) m[k].dispose(); m.dispose(); } }); this.comp.dispose?.(); this.r.dispose(); this.r.forceContextLoss();
  }
}
