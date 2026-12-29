// Рука в перчатке, обхватывающая рукоять. Кости в исходнике лежат плоским списком —
// собираем их в цепочки, чтобы пальцы гнулись по-настоящему.
import * as T from '../vendor/three.bundle.js';

const FINGERS = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const JOINTS = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];

export const GRIP = {
  pos: [-0.036, 0.004, -0.006],
  rot: [0.0, -0.55, 0.06],
  curl: {
    'thumb': [[0, .62, 0], [-.5, 0, .0], [-.55, 0, 0]],
    'index-finger': [null, [-.5, .1, 0], [-.75, 0, 0], [-.45, 0, 0]],
    'middle-finger': [null, [-.95, 0, 0], [-1.3, 0, 0], [-.7, 0, 0]],
    'ring-finger': [null, [-1.0, 0, 0], [-1.3, 0, 0], [-.7, 0, 0]],
    'pinky-finger': [null, [-1.05, 0, 0], [-1.3, 0, 0], [-.7, 0, 0]],
  },
};

export function makeGripHand(gltfScene, material, grip = GRIP) {
  gltfScene.updateMatrixWorld(true);
  const bones = {};
  gltfScene.traverse(o => {
    if (o.isBone) bones[o.name] = o;
    if (o.isSkinnedMesh) { o.material = material; o.frustumCulled = false; o.castShadow = true; }
  });
  for (const f of FINGERS) {
    const chain = JOINTS.map(j => bones[`${f}-${j}`]).filter(Boolean);
    for (let i = 1; i < chain.length; i++) chain[i - 1].attach(chain[i]);
    (grip.curl[f] || []).forEach((r, i) => {
      if (!r) return;
      chain[i].rotateY(r[1]); chain[i].rotateZ(r[2]); chain[i].rotateX(r[0]);
    });
  }
  // оси: пальцы вперёд (+X пистолета), ладонь к рукояти (-Z), большой палец вверх (+Y)
  const base = new T.Group();
  base.matrixAutoUpdate = false;
  base.matrix.makeBasis(new T.Vector3(0, 0, 1), new T.Vector3(-1, 0, 0), new T.Vector3(0, -1, 0));
  base.add(gltfScene);
  const hand = new T.Group();
  hand.add(base);
  hand.position.set(...grip.pos);
  hand.rotation.set(...grip.rot);
  hand.userData.trigger = bones['index-finger-phalanx-intermediate'];
  return hand;
}
