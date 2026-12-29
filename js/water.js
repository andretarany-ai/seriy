// Бутылка воды с ценником. Собрана кодом, поэтому ничего не скачивает.
import * as T from '../vendor/three.bundle.js';

const R = .215, TOP = .7, BOT = -.7, LEVEL = .5;
// профиль бутылки: [радиус, высота]
const BODY = [[.0, -.665], [.1, -.672], [.15, -.7], [.185, -.69], [.208, -.655], [R, -.6], [R, -.52], [.205, -.5], [.205, -.485], [R, -.465], [R, -.415], [.205, -.395], [.205, -.38], [R, -.36], [R, -.31], [.21, -.295], [.21, .1], [R, .115], [R, .15], [.204, .17], [.204, .185], [R, .205], [.213, .25], [.2, .32], [.17, .4], [.128, .47], [.094, .515], [.083, .54], [.083, .56], [.108, .565], [.108, .582], [.08, .588], [.08, .66]];
const curve = pts => new T.CatmullRomCurve3(pts.map(([x, y]) => new T.Vector3(x, y, 0)), false, 'catmullrom', .35).getPoints(170).map(p => new T.Vector2(Math.max(0, p.x), p.y));
function lathe(pts, seg = 80) {
  const g = new T.LatheGeometry(pts, seg), p = g.attributes.position; // дно «лепестками», как у настоящей
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = T.MathUtils.smoothstep(-y, .56, .69); if (k <= 0) continue; const x = p.getX(i), z = p.getZ(i), l = Math.hypot(x, z), c = Math.cos(Math.atan2(z, x) * 5) * .5 + .5, f = 1 - k * c * .13; p.setXYZ(i, x * f, y + k * c * .035 * Math.min(1, l / .12), z * f); }
  g.computeVertexNormals();
  const n = g.attributes.normal, m = pts.length; for (let j = 0; j < m; j++) { const a = j, b = seg * m + j, v = new T.Vector3().fromBufferAttribute(n, a).add(new T.Vector3().fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } // без шва
  return g;
}
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
// прозрачный пластик: в лоб почти не виден, по краям и в бликах плотный
function clear(o, base, edge, key) {
  const m = new T.MeshPhysicalMaterial({ transparent: true, depthWrite: false, metalness: 0, ...o }); m.customProgramCacheKey = () => key;
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
    float fr=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.4);
    gl_FragColor.a=clamp(${base.toFixed(3)}+fr*${edge.toFixed(3)}+dot(totalSpecular,vec3(.45)),0.,1.);`); };
  return m;
}

export function makeWater() {
  const root = new T.Group(), add = (g, m, p = root) => { const o = new T.Mesh(g, m); p.add(o); return o; };
  const pts = curve(BODY);
  // вода: тот же профиль чуть уже, срезанный по уровню
  const wp = pts.filter(p => p.y < LEVEL).map(p => new T.Vector2(Math.max(0, p.x - .007), p.y + .004)); wp.push(new T.Vector2(0, wp.at(-1).y));
  add(lathe(wp), clear({ color: 0x3f9dff, roughness: .08, side: T.FrontSide }, .3, .5, 'water')).renderOrder = 1;
  const shell = add(lathe(pts), clear({ color: 0xbfe0ff, roughness: .06, clearcoat: 1, clearcoatRoughness: .04, side: T.DoubleSide, envMapIntensity: 1.5 }, .05, .55, 'pet')); shell.renderOrder = 2; shell.castShadow = false;

  // этикетка
  const label = canvas(2048, 512, (g, w, h) => {
    g.fillStyle = '#2417e0'; g.fillRect(0, 0, w, h);
    for (const [c, y, a, f] of [['#4a8dff', .66, 26, 6], ['#dfe9ff', .8, 22, 8]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * y + Math.sin(x / w * Math.PI * 2 * f) * a); g.lineTo(w, h); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    for (const x of [w * .25, w * .75]) { g.fillStyle = '#ffd21f'; g.font = '900 176px Unbounded'; g.letterSpacing = '-9px'; g.fillText('Вода', x, h * .54); g.fillStyle = '#210a3a'; g.font = '900 62px Sofia'; g.letterSpacing = '0px'; g.fillText('питьевая, 0,5 л', x, h * .95); }
  });
  const lb = add(new T.CylinderGeometry(R + .001, R + .001, .375, 96, 1, true, -Math.PI / 2), new T.MeshPhysicalMaterial({ map: label, roughness: .34, clearcoat: .5, clearcoatRoughness: .3 })); lb.position.y = -.0975; lb.castShadow = lb.receiveShadow = true;
  add(lb.geometry, new T.MeshStandardMaterial({ color: 0xc9d4ee, roughness: .8, side: T.BackSide })).position.y = -.0975;

  // крышка с насечкой
  const cp = []; for (const [r, y] of [[0, .13], [.09, .13], [.099, .124], [.102, .112], [.102, .03], [.1, .026], [.1, .022], [.103, .018], [.103, 0]]) cp.push(new T.Vector2(r, y));
  const cg = new T.LatheGeometry(cp, 144), q = cg.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i), s = Math.floor(i / cp.length); if (y > .028 && y < .115 && s % 4 > 1) q.setXYZ(i, q.getX(i) * .955, y, q.getZ(i) * .955); } cg.computeVertexNormals();
  const cap = add(cg, new T.MeshPhysicalMaterial({ color: 0x1a35ff, roughness: .38, clearcoat: .3, side: T.DoubleSide })); cap.position.y = .592; cap.castShadow = true;

  // капли конденсата
  const N = 420, dr = new T.InstancedMesh(new T.SphereGeometry(1, 12, 8), clear({ color: 0xe8f4ff, roughness: .02, envMapIntensity: 2 }, .1, .6, 'drop'), N), o = new T.Object3D(); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) {
    let y; do y = -.62 + rnd() * 1.06; while (y > -.29 && y < .1); const a = rnd() * 6.283; let j = pts.findIndex(p => p.y > y && p.x > .1); const r = pts[j].x, e = pts[Math.min(j + 1, pts.length - 1)], sl = Math.atan2(r - e.x, e.y - pts[j].y), s = .0028 + rnd() ** 3 * .0085;
    o.position.set(Math.sin(a) * r, y, Math.cos(a) * r); o.rotation.set(-sl, a, 0, 'YXZ'); o.scale.set(s, s * (1 + rnd() * .5), s * .55); o.updateMatrix(); dr.setMatrixAt(i, o.matrix);
  }
  dr.renderOrder = 3; root.add(dr);

  // ценник на верёвке: качается вокруг горлышка
  const tag = new T.Group(); tag.position.set(0, .53, .1); root.add(tag);
  const W = .3, H = .4, cut = .075, sh = new T.Shape([[-W / 2, -H], [W / 2, -H], [W / 2, -cut], [W / 2 - cut, 0], [-W / 2 + cut, 0], [-W / 2, -cut]].map(([x, y]) => new T.Vector2(x, y))); const hole = new T.Path(); hole.absarc(0, -.045, .017, 0, 6.2832, true); sh.holes.push(hole);
  const eg = new T.ExtrudeGeometry(sh, { depth: .007, bevelEnabled: true, bevelSize: .003, bevelThickness: .002, bevelSegments: 2, curveSegments: 20 }); const uv = eg.attributes.uv, ps = eg.attributes.position; for (let i = 0; i < ps.count; i++) uv.setXY(i, ps.getX(i) / W + .5, 1 + ps.getY(i) / H);
  const price = canvas(768, 1024, (g, w, h) => {
    g.fillStyle = '#ffd21f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#210a3a'; g.lineWidth = 9; g.beginPath(); g.arc(w / 2, h * .1125, 66, 0, 7); g.stroke();
    g.fillStyle = '#ff4320'; g.textAlign = 'left'; g.font = '900 470px Unbounded'; g.fillText('4', 40, h * .7);
    // знак евро рисуем сами: в шрифте сайта его нет
    const x = 565, y = h * .7 - 168, r = 132; g.strokeStyle = '#ff4320'; g.lineWidth = 72; g.beginPath(); g.arc(x, y, r, -.85, .85, true); g.stroke(); g.lineWidth = 40; for (const d of [-36, 36]) { g.beginPath(); g.moveTo(x - r - 72, y + d); g.lineTo(x + 52, y + d); g.stroke(); }
    g.fillStyle = '#210a3a'; g.textAlign = 'center'; g.font = '900 104px Sofia'; g.fillText('за бутылку воды', w / 2, h * .89);
  });
  const board = new T.Group(); board.position.set(.13, -.16, .15); board.rotation.set(-.05, .24, .1); tag.add(board);
  const card = add(eg, new T.MeshStandardMaterial({ map: price, color: 0xcfc4b4, roughness: .85, envMapIntensity: .55 }), board); card.castShadow = card.receiveShadow = true;
  const cord = new T.MeshStandardMaterial({ color: 0xff4320, roughness: .9 }), rope = p => { const c = add(new T.TubeGeometry(new T.CatmullRomCurve3(p.map(v => new T.Vector3(...v))), 40, .0055, 8), cord, tag); c.castShadow = true; };
  const ring = add(new T.TorusGeometry(.09, .0065, 8, 48), cord); ring.rotation.x = Math.PI / 2; ring.position.y = .545;
  board.updateMatrix(); const e = new T.Vector3(0, -.045, .004).applyMatrix4(board.matrix);
  rope([[-.02, .012, -.01], [.02, -.05, .06], [e.x - .012, e.y + .05, e.z + .006], [e.x, e.y + .004, e.z + .014], [e.x, e.y - .012, e.z - .004]]); rope([[.03, .012, -.016], [.07, -.05, .05], [e.x + .014, e.y + .05, e.z - .002], [e.x, e.y + .004, e.z - .014], [e.x, e.y - .012, e.z - .004]]);
  return { root, tag };
}
