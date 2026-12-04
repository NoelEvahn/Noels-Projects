// Extra horror poses + faces for the R6 rig. people/r6.js is NOT edited: these are plain pose dictionaries (the same format as R6_POSES)
// plus a face layer built on the rig's own face decal.
//
//   import { HORROR_POSES, actH, setFaceX, blanketFor, holdProp } from './poses.js';
//   actH(p, 'handOverMouth', t, { face: 'terror' });   // pose + face in one call; also accepts every R6_POSES name
//   p.pose(HORROR_POSES.knock(t))                      // closed form in t (tremor / knocking animate)
//   setFaceX(p, 'tapeSmile')                           // R6_FACES names plus: tapeSmile, hollow, sleepy, rictus
//
// POSE FORMAT (radians): body:{x,y,z,rx,ry,rz} lean:[rx,ry,rz] head:[nod,turn,tilt] armL/armR/legL/legR:[fwd,twist,out]
// (fwd>0 = forward/up, out>0 = away from the body, negative out = across the chest). All poses are written for a rig facing +Z, feet at y=0.
// Props the pose expects are noted in `need` (door plane, wall corner, bed). Dimensions: arm/leg 0.76 m, torso 0.76 x 0.76 x 0.38, head 0.46 x 0.44.
import * as THREE from 'three';
import { R6_POSES, R6_POSE_FACE, R6_DIM } from './r6.js';

const sin = Math.sin, cos = Math.cos, PI = Math.PI;
const [, , TD] = R6_DIM.torso, [LW, LH, LD] = R6_DIM.limb;
const trem = (t, k = 1) => 0.012 * k * sin(t * 37) * sin(t * 11.3);
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const SIT = -(LH - LD / 2);                       // body.y that puts a sitting rig's legs flat on the floor

export const HORROR_POSES = {
  // a hand clamped over the mouth, the other fist pulled to the chest: the scream is swallowed. Best seen from the front or 3/4.
  handOverMouth: (t = 0, o = {}) => ({
    lean: [0.08, 0, 0], head: [0.06 + trem(t, 2), 0, 0],
    armR: [1.9, 0, -0.62], armL: [0.95, 0, -0.55], legL: [0, 0, 0.04], legR: [0.08, 0, 0.04], need: null,
  }),
  // thrown backwards by what is at the door: off balance, arms flung up and out
  stumbleBack: (t = 0, o = {}) => ({
    body: { rx: -0.2 - 0.02 * sin(t * 6), y: 0.0 }, lean: [-0.12, 0.1, 0], head: [-0.25, 0, 0.1],
    armL: [1.7, 0, 0.9], armR: [1.3, 0, 0.75], legL: [-0.45, 0, 0.1], legR: [0.35, 0, 0.1],
  }),
  // sits on the floor, legs out, hugging the shaking knees (arms forward over the shins)
  sitFloor: (t = 0, o = {}) => ({
    body: { y: SIT }, lean: [0.28 + trem(t, 1.5), 0, trem(t)], head: [0.55, 0.1, 0.04],
    armL: [1.45, 0, -0.15], armR: [1.4, 0, -0.15], legL: [PI / 2, 0, 0.08], legR: [PI / 2, 0, 0.08],
  }),
  // both knees down, face in the hands, shoulders shaking (cry face: 'crying')
  kneelCrying: (t = 0, o = {}) => {
    const sob = 0.5 + 0.5 * sin(t * 9);
    return { body: { y: SIT, z: -0.1 }, lean: [0.32 + sob * 0.04, 0, 0], head: [0.5, 0, 0.04],
      armL: [2.35, 0, -0.55], armR: [2.35, 0, -0.55], legL: [-PI / 2 + 0.06, 0, 0.06], legR: [-PI / 2 + 0.06, 0, 0.06] };
  },
  // pressed flat against a door behind (door plane z = -0.42), palms on the wood
  backAgainstDoor: (t = 0, o = {}) => ({
    body: { rx: 0 }, lean: [-0.2 + trem(t, 1), 0, 0], head: [-0.15, 0, 0],
    armL: [-0.62, 0, 0.5], armR: [-0.62, 0, 0.5], legL: [0.05, 0, 0.06], legR: [0.05, 0, 0.06],
  }),
  // sits up in bed, back to the headboard, blanket pulled up to the nose (use blanketFor + a bed; sits with the mattress top at y = 0)
  hideUnderBlanket: (t = 0, o = {}) => ({
    body: { y: SIT, z: -0.05 }, lean: [-0.12 + trem(t, 1), 0, 0], head: [0.1, 0, 0],
    armL: [0.5, 0, 0.12], armR: [0.5, 0, 0.12], legL: [PI / 2 - 0.05, 0, 0.05], legR: [PI / 2 - 0.05, 0, 0.05],
  }),
  // body behind a wall, only the head and one hand show past the corner on the rig's right (-X); k 0..1 = how far it leans out
  peekAroundCorner: (t = 0, o = {}) => {
    const k = smooth(o.k ?? 1);
    return { body: { rz: -0.06 * k, x: -0.12 * k }, lean: [0.1, 0.1 * k, -0.26 * k], head: [0.05, -0.2 * k, -0.16 * k + 0.02 * sin(t * 0.7)],
      armL: [1.05, 0, -0.55], armR: [0.08, 0, 0.1], legL: [0, 0, 0.03], legR: [0, 0, 0.05] };
  },
  // stooped to the peephole (door plane z = +0.62), one hand on the door
  lookThroughPeephole: (t = 0, o = {}) => ({
    body: { rx: 0.1 }, lean: [0.3, 0, 0], head: [-0.12, 0, 0],
    armR: [1.35, 0, 0.2], armL: [0.3, 0, 0.05], legL: [-0.2, 0, 0], legR: [0.15, 0, 0],
  }),
  // flashlight held out in the right hand, left hand bracing under it, creeping forward (attach a flashlight with holdProp)
  holdFlashlight: (t = 0, o = {}) => ({
    lean: [0.1, 0, 0], head: [0.0, 0.2 * sin(t * 0.7), 0],
    armR: [1.5, 0, 0.1], armL: [1.25, 0, -0.18], legL: [0.3, 0, 0], legR: [-0.2, 0, 0],
  }),
  // fist raised to knock (the Knock: someone at the door); t animates the knocking
  knock: (t = 0, o = {}) => {
    const k = Math.max(0, sin(t * 7.5)) ** 2;
    return { lean: [0.05, 0, 0], head: [0.05, 0, 0], armR: [1.4 + 0.18 * k, 0, 0.05], armL: [0.05, 0, 0.06], legL: [0, 0, 0.03], legR: [0.05, 0, 0.03] };
  },
  // arm out straight, pointing at something horrible, body frozen
  pointAt: (t = 0, o = {}) => ({
    lean: [-0.06, 0, 0], head: [0.0, 0, 0], armR: [1.5707, 0, 0.1 + trem(t, 4)], armL: [0.9, 0, -0.3],
    legL: [0.02, 0, 0.05], legR: [0.04, 0, 0.05],
  }),
  // turns round slowly, the head leading the body. k 0..1 = progress (or dur seconds from t=0). Starts with the back to us.
  slowTurn: (t = 0, o = {}) => {
    const dur = o.dur ?? 6, k = o.k ?? Math.max(0, Math.min(1, t / dur)), from = o.from ?? PI, to = o.to ?? 0;
    const e = smooth(k), eh = smooth(Math.min(1, k * 1.7)), body = from + (to - from) * e, head = from + (to - from) * eh;
    const rel = Math.max(-1.3, Math.min(1.3, ((head - body + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI));
    return { body: { ry: body }, head: [0.02, rel, 0], armL: [0.02, 0, 0.1], armR: [0.02, 0, 0.1], legL: [e < 0.98 ? sin(k * PI * 5) * 0.08 : 0, 0, 0], legR: [e < 0.98 ? -sin(k * PI * 5) * 0.08 : 0, 0, 0] };
  },
  // limp, face down in the dark; for what is left on the floor of a hallway (no face visible)
  collapse: (t = 0, o = {}) => ({
    body: { y: -(LH - LD / 2), rx: PI / 2 - 0.03 }, lean: [0, 0.1, 0], head: [-0.3, 0.7, 0],
    armL: [2.6, 0, 0.35], armR: [2.9, 0, 0.5], legL: [0, 0, 0.12], legR: [0, 0, 0.2],
  }),
};
for (const k of ['frozenStill', 'freeze']) HORROR_POSES[k] = (t, o) => R6_POSES.frozen(t, o);
HORROR_POSES.cower = (t, o) => R6_POSES.cower(t, o);
HORROR_POSES.scream = (t, o) => R6_POSES.scream(t, o);
HORROR_POSES.beingDragged = (t, o) => R6_POSES.beingDragged(t, o);
HORROR_POSES.listenAtDoor = (t, o) => R6_POSES.listenAtDoor(t, o);

const FACE_FOR = { ...R6_POSE_FACE, handOverMouth: 'scared', stumbleBack: 'terror', sitFloor: 'crying', kneelCrying: 'crying', backAgainstDoor: 'terror', hideUnderBlanket: 'scared',
  peekAroundCorner: 'scared', lookThroughPeephole: 'scared', holdFlashlight: 'scared', knock: 'neutral', pointAt: 'terror', slowTurn: 'numb', collapse: 'numb' };
export const POSE_NAMES = ['cower', 'frozen', 'handOverMouth', 'scream', 'beingDragged', 'kneelCrying', 'sitFloor', 'stumbleBack', 'backAgainstDoor', 'hideUnderBlanket',
  'peekAroundCorner', 'listenAtDoor', 'lookThroughPeephole', 'holdFlashlight', 'knock', 'pointAt', 'slowTurn', 'collapse'];

// pose + face in one call. `name` may be any HORROR_POSES or R6_POSES key; opts: { face, k (peek / turn progress), dur }
export function actH(p, name, t = 0, o = {}) {
  const fn = HORROR_POSES[name] ?? R6_POSES[name];
  if (!fn) throw new Error('unknown pose ' + name);
  const { need, ...pose } = fn(t, o);
  p.pose(pose);
  const face = o.face ?? FACE_FOR[name];
  if (face) setFaceX(p, face);
  return p;
}

// ------------------------------------------------------------------------------------------- extra faces
// Built from the rig's own face decal (canvas copy + overlay) so they match both the classic and the anime style. Cached per rig.
const XF = ['tapeSmile', 'hollow', 'sleepy', 'rictus'];
export const HORROR_FACES = XF;
export function setFaceX(p, name) {
  if (!XF.includes(name)) return p.setFace(name);
  p._xf = p._xf ?? {};
  if (!p._xf[name]) {
    const base = { tapeSmile: 'numb', hollow: 'neutral', sleepy: 'neutral', rictus: 'scared' }[name];
    p.setFace(base);
    const src = p.parts.face.material, W = 256, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'); g.drawImage(src.map.image, 0, 0);
    const skin = '#' + new THREE.Color(p.preset.skin).getHexString(), dark = '#141010';
    g.save(); g.translate(W / 2, H * 0.52); g.scale(1.42, 1.42); g.translate(-W / 2, -H * 0.52);                       // same framing the rig uses
    const ex = [W * 0.34, W * 0.66], ey = H * 0.44, my = H * 0.72;
    const wipe = (x, y, rx, ry) => { g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, PI * 2); g.fill(); g.globalCompositeOperation = 'source-over'; };
    if (name === 'tapeSmile') {                                                      // two tape strips and a grin of tape across the mouth
      g.fillStyle = '#d8d0b0'; g.strokeStyle = '#d8d0b0'; g.lineWidth = 12; g.lineCap = 'butt';
      g.beginPath(); g.moveTo(W * 0.2, my - 18); g.quadraticCurveTo(W * 0.5, my + 26, W * 0.8, my - 18); g.stroke();
      g.strokeStyle = 'rgba(70,60,40,0.55)'; g.lineWidth = 1.5; for (let i = 0; i < 9; i++) { const u = i / 8, x = W * (0.2 + 0.6 * u), y = my - 18 + 44 * u * (1 - u) * 1.0; g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x, y + 6); g.stroke(); }
    } else if (name === 'hollow') {                                                  // eyes gone black, mouth a thin line
      wipe(ex[0], ey, 24, 30); wipe(ex[1], ey, 24, 30); g.fillStyle = '#050505'; for (const x of ex) { g.beginPath(); g.ellipse(x, ey, 17, 24, 0, 0, PI * 2); g.fill(); }
      g.strokeStyle = dark; g.lineWidth = 5; g.beginPath(); g.moveTo(W * 0.4, my + 2); g.lineTo(W * 0.6, my + 2); g.stroke();
    } else if (name === 'sleepy') {                                                  // closed eyes, slack mouth
      for (const x of ex) { wipe(x, ey, 24, 30); g.strokeStyle = dark; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 20, ey - 2); g.quadraticCurveTo(x, ey + 12, x + 20, ey - 2); g.stroke(); }
      g.strokeStyle = dark; g.lineWidth = 5; g.beginPath(); g.moveTo(W * 0.43, my); g.lineTo(W * 0.57, my); g.stroke();
    } else if (name === 'rictus') {                                                  // the town smile held too long: wide eyes, a hard grin of teeth
      g.fillStyle = skin; g.fillRect(W * 0.25, my - 22, W * 0.5, 44);
      g.fillStyle = '#ece6d4'; g.beginPath(); g.moveTo(W * 0.2, my - 16); g.quadraticCurveTo(W * 0.5, my + 38, W * 0.8, my - 16); g.quadraticCurveTo(W * 0.5, my + 6, W * 0.2, my - 16); g.fill();
      g.strokeStyle = dark; g.lineWidth = 4; g.beginPath(); g.moveTo(W * 0.2, my - 16); g.quadraticCurveTo(W * 0.5, my + 38, W * 0.8, my - 16); g.quadraticCurveTo(W * 0.5, my + 6, W * 0.2, my - 16); g.stroke();
      g.lineWidth = 2; for (let i = 1; i < 12; i++) { const u = i / 12, x = W * (0.2 + 0.6 * u); g.beginPath(); g.moveTo(x, my - 14 + 8 * Math.sin(u * PI) * 0 - 2); g.lineTo(x, my + 22 * Math.sin(u * PI) - 4); g.stroke(); }
    }
    g.restore();
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    p._xf[name] = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
  }
  p.parts.face.material = p._xf[name];
  return p;
}

// ------------------------------------------------------------------------------------------- prop helpers
// Attach a prop to the right hand: the prop is authored upright with its grip at the origin and its business end along +y (flashlight).
// With the arm swung forward the hand's local -y points forward, so the prop is flipped to point along the arm.
export function holdProp(p, obj, { arm = 'armR', y = -LH + 0.04, z = 0.0, flip = true } = {}) {
  const a = p.parts[arm]; obj.position.set(0, y, z); if (flip) obj.rotation.x = PI; a.add(obj); return obj;
}

// A blanket drawn up over a sitting rig on a bed: draped sheet from the chin over the knees to the foot of the bed.
// The rig sits with its root at the mattress top (y=0), facing +z, as in HORROR_POSES.hideUnderBlanket.
export function blanketFor(p, { color = 0x5a4a6a, width = 0.5, seed = 5, toNose = 0 } = {}) {
  const g = new THREE.Group();
  const prof = [[1.06 + toNose, 0.3], [0.96, 0.32], [0.74, 0.36], [0.55, 0.42], [0.47, 0.56], [0.45, 0.82], [0.4, 1.0], [0.2, 1.12], [0.0, 1.2]];
  const at = (s) => { const f = s * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(f)), u = f - i, e = u * u * (3 - 2 * u); return [prof[i][0] + (prof[i + 1][0] - prof[i][0]) * e, prof[i][1] + (prof[i + 1][1] - prof[i][1]) * e]; };
  const nS = 28, nX = 24, pos = [], idx = [], uv = [];
  for (let i = 0; i <= nS; i++) for (let j = 0; j <= nX; j++) {
    const s = i / nS, x = (j / nX - 0.5) * 2, [y, z] = at(s), edge = Math.pow(Math.abs(x), 2.4), w = width * (1 + s * 0.7);
    const crease = sin(s * 15 + x * 4 + seed) * 0.014 + sin(x * 9 + s * 5 + seed * 2) * 0.01;
    pos.push(x * w, Math.max(0.0, y * (1 - edge * 0.9)) + crease, z + edge * 0.05 * s); uv.push(j / nX, s);
  }
  for (let i = 0; i < nS; i++) for (let j = 0; j < nX; j++) { const a = i * (nX + 1) + j, b = a + 1, c = a + nX + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; g.add(m);
  return g;
}
