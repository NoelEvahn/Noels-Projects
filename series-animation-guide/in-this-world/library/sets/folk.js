// Daytime townsfolk for the NORMAL (day, lively) versions of the sets. Every person is a Roblox R6 rig from people/r6.js (never /lib/character.js).
//   const f = folk([{ who:'mum', pos:[x,0,z], ry, act:'wave' }, { who:'kid', act:'skip', path:[[0,0],[6,0]], speed:0.6 }, ...]);  scene.add(f);  every frame: f.userData.update(t)
//   who:  hero friend crush mum dad kid teen grandma shopkeeper baker farmer mayor jogger woman neighbour guard         (cheerful day outfits, 'smile' face by default)
//   act:  idle | wave | chat | walk | carry | sweep | water | skip | sit | look | point | cheer     (all closed-form in t; no state)
//   path: [[x,z],[x,z],...] ping-pongs along the points (walk / carry / skip / jog) at `speed` m/s; the person faces the direction of travel
//   t0:   time offset so a crowd does not move in lock-step.   scale: overall size (kids use 0.78 by default)
import * as THREE from 'three';
import { makeR6, R6_PRESETS, R6_POSES } from '../people/r6.js';

const sin = Math.sin, cos = Math.cos, PI = Math.PI;
// day outfits: overrides on the series presets (each variant needs its own `key` so the clothes textures are cached separately)
const OUT = {
  hero: { base: 'hero' },
  friend: { base: 'friend' },
  crush: { base: 'crush' },
  mum: { base: 'mum', key: 'day_mum', top: { style: 'cardigan', color: 0xf0a0b4, inner: 0xfff4e4 }, bottom: { style: 'longSkirt', color: 0x4a8ac8, legs: 0xd8b49a } },
  dad: { base: 'dad', key: 'day_dad', top: { style: 'tee', color: 0x2ea8c8, sleeve: 'short' }, bottom: { style: 'cargo', color: 0xd8c8a0 }, shoes: { color: 0xf0f0ea, sole: 0xc8c8c0, laces: true } },
  kid: { base: 'sisterYoung', key: 'day_kid', scale: 0.78, top: { style: 'raincoat', color: 0xffd23a }, bottom: { style: 'dress', color: 0xffd23a, legs: 0xf4ece4 }, shoes: { color: 0xe04a4a, sole: 0xf0f0f0 } },
  teen: { base: 'sisterOlder', key: 'day_teen', top: { style: 'tee', color: 0xe85a8a, sleeve: 'short' }, bottom: { style: 'shorts', color: 0x4a6ac8 }, shoes: { color: 0xf4f4f0, sole: 0xc8c8c4, laces: true }, hat: null, hair: { style: 'longDown', color: 0x7a3418, length: 0.55 } },
  grandma: { base: 'grandma', key: 'day_nan', top: { style: 'cardigan', color: 0xc8a8e0, inner: 0xfff0e0 }, bottom: { style: 'longSkirt', color: 0x8a6aa0, pattern: 'floral', patternColor: 0xf0d0d8, legs: 0xc8b0a0 } },
  shopkeeper: { base: 'shopkeeper', key: 'day_shop', top: { style: 'apron', color: 0xfffaf0, accent: 0x2ea060, sleeve: 'rolled' } },
  baker: { base: 'shopkeeper', key: 'day_baker', skin: 0xe8c09a, top: { style: 'apron', color: 0xffffff, accent: 0xe8604a, sleeve: 'rolled' }, bottom: { style: 'trousers', color: 0x6a6a74 }, hair: { style: 'short', color: 0x6a3a1c }, extras: { moustache: 0x6a3a1c } },
  farmer: { base: 'dad', key: 'day_farmer', skin: 0xc8946a, top: { style: 'flannel', color: 0xc84a3a, pattern: 'plaid', patternColor: 0x6a1a14, sleeve: 'rolled' }, bottom: { style: 'jeans', color: 0x3a5a8a }, hat: { style: 'flatCap', color: 0xd8c070 }, extras: { beard: 0x8a6a40 } },
  mayor: { base: 'mayor', key: 'day_mayor', top: { style: 'suit', color: 0x3a4a78, accent: 0xd8a02c, chain: true }, bottom: { style: 'trousers', color: 0x3a4a78, belt: false } },
  jogger: { base: 'friend', key: 'day_jog', top: { style: 'tee', color: 0xff7a1a, sleeve: 'short' }, bottom: { style: 'shorts', color: 0x1a2a5a }, hat: { style: 'cap', color: 0x2ea8c8, brim: 0x1a7a98 } },
  woman: { base: 'mum', key: 'day_woman', skin: 0x8e5a3a, top: { style: 'cardigan', color: 0xffd23a, inner: 0xffffff }, bottom: { style: 'dress', color: 0xe8604a, legs: 0x8e5a3a }, hair: { style: 'bob', color: 0x1a120c } },
  neighbour: { base: 'neighbour', key: 'day_finch', top: { style: 'coat', color: 0xa87a48, inner: 0xe8e0c8 }, bottom: { style: 'trousers', color: 0x6a5a48 }, hat: { style: 'flatCap', color: 0x7a8a50 } },
  guard: { base: 'guard' },
};
const clamp01 = (x) => Math.max(0, Math.min(1, x));

// closed-form day poses (return the R6 pose object)
export const DAY_POSES = {
  idle: (t) => R6_POSES.idle(t),
  wave: (t) => ({ lean: [0.0, 0.05 * sin(t * 1.3), 0], head: [-0.05, 0.25 * sin(t * 0.8), 0.04], armR: [2.55 + 0.1 * sin(t * 4), 0, 0.45 + 0.28 * sin(t * 6.5)], armL: [0.03, 0, 0.1] }),
  cheer: (t) => ({ body: { y: 0.03 * Math.abs(sin(t * 5)) }, lean: [-0.06, 0, 0], head: [-0.25, 0, 0], armL: [2.9 + 0.1 * sin(t * 5), 0, 0.5], armR: [2.9 + 0.1 * sin(t * 5 + 1), 0, 0.5], legL: [0, 0, 0.08], legR: [0, 0, 0.08] }),
  chat: (t) => ({ lean: [0.02 * sin(t * 1.1), 0.12 * sin(t * 0.5), 0], head: [0.04 * sin(t * 2.3), 0.3 * sin(t * 0.7), 0.06 * sin(t * 0.9)], armL: [0.9 + 0.35 * sin(t * 2.1), 0, 0.15], armR: [0.25 + 0.1 * sin(t * 1.7), 0, 0.08], legL: [0, 0, 0.03], legR: [0, 0, 0.03] }),
  walk: (t) => R6_POSES.walk(t),
  carry: (t) => { const p = R6_POSES.walk(t); return { ...p, armL: [1.15, 0, 0.12], armR: [1.15, 0, 0.12] }; },
  sweep: (t) => ({ lean: [0.2, 0.18 * sin(t * 2.6), 0], head: [0.4, 0, 0], armL: [0.95 + 0.12 * sin(t * 2.6), 0, 0.05], armR: [0.85 + 0.12 * sin(t * 2.6), 0, 0.2], legL: [0, 0, 0.05], legR: [0.06 * sin(t * 2.6), 0, 0.05] }),
  water: (t) => ({ lean: [0.1, -0.1, 0], head: [0.3, -0.2, 0], armR: [1.0 + 0.04 * sin(t * 1.5), 0, 0.2], armL: [0.1, 0, 0.1], legL: [0, 0, 0.04], legR: [0, 0, 0.04] }),
  skip: (t) => { const w = t * PI * 2 * 1.4, s = sin(w); return { body: { y: 0.07 * Math.abs(s) }, lean: [0.05, 0.1 * s, 0], head: [-0.05, 0, 0.08 * s], legL: [0.7 * s, 0, 0], legR: [-0.7 * s, 0, 0], armL: [-0.8 * s, 0, 0.45], armR: [0.8 * s, 0, 0.45] }; },
  jog: (t) => R6_POSES.run(t),
  sit: (t) => ({ body: { y: -0.42 }, lean: [0.02 * sin(t * 1.2), 0.1 * sin(t * 0.4), 0], head: [0.03, 0.3 * sin(t * 0.5), 0.04], legL: [1.5, 0, 0.04], legR: [1.5, 0, 0.04], armL: [0.55, 0, 0.1], armR: [0.4 + 0.3 * Math.max(0, sin(t * 0.9)), 0, 0.12] }),
  look: (t) => ({ lean: [-0.08, 0.08 * sin(t * 0.3), 0], head: [-0.45, 0.35 * sin(t * 0.35), 0.05], armL: [0.04, 0, 0.1], armR: [0.04, 0, 0.1] }),
  point: (t) => ({ lean: [0, -0.15, 0], head: [-0.15, -0.35, 0], armR: [1.45 + 0.04 * sin(t * 2), 0, 0.25], armL: [0.05, 0, 0.1] }),
};
const MOVERS = { walk: 1, carry: 1, skip: 1, jog: 1 };
const POSE_FOR_MOVE = { walk: 'walk', carry: 'carry', skip: 'skip', jog: 'jog' };

// position along a ping-pong polyline at distance d
function along(path, d) {
  const seg = [], P = path.map((p) => new THREE.Vector2(p[0], p[1])); let total = 0;
  for (let i = 0; i < P.length - 1; i++) { const l = P[i].distanceTo(P[i + 1]); seg.push(l); total += l; }
  let u = d % (2 * total); const back = u > total; if (back) u = 2 * total - u;
  for (let i = 0; i < seg.length; i++) { if (u <= seg[i] || i === seg.length - 1) { const k = clamp01(u / seg[i]), a = P[i], b = P[i + 1]; const x = a.x + (b.x - a.x) * k, z = a.y + (b.y - a.y) * k; let dx = b.x - a.x, dz = b.y - a.y; if (back) { dx = -dx; dz = -dz; } return { x, z, dx, dz }; } u -= seg[i]; }
  return { x: P[0].x, z: P[0].y, dx: 0, dz: 1 };
}

export function makeFolk(who = 'mum', o = {}) {
  const spec = OUT[who] ?? OUT.mum, base = R6_PRESETS[spec.base], { base: _b, ...ov } = spec;
  const p = makeR6(base, { override: ov });
  if (o.scale) p.root.scale.setScalar(o.scale);
  return p;
}
export function folk(list = [], { seed = 1 } = {}) {
  const g = new THREE.Group(), ups = [];
  list.forEach((f, i) => {
    const p = makeFolk(f.who ?? 'mum', f), act = f.act ?? 'idle', pose = DAY_POSES[act] ?? DAY_POSES.idle, t0 = f.t0 ?? i * 1.37, face = f.face ?? 'smile';
    p.setFace(face); g.add(p.root);
    const pos = f.pos ?? [0, 0, 0], ry = f.ry ?? 0;
    p.root.position.set(pos[0], pos[1] ?? 0, pos[2]); p.root.rotation.y = ry;
    if (f.prop === 'basket' || act === 'carry') { const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.3), new THREE.MeshStandardMaterial({ color: 0xc8924a, roughness: 0.9 })); b.position.set(0, 0.98, 0.42); p.root.add(b);
      const fr = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshStandardMaterial({ color: 0xe84a3a, roughness: 0.6 })); fr.position.set(-0.08, 1.12, 0.42); p.root.add(fr); const fr2 = fr.clone(); fr2.material = new THREE.MeshStandardMaterial({ color: 0xffc83a, roughness: 0.6 }); fr2.position.set(0.1, 1.12, 0.44); p.root.add(fr2); }
    if (act === 'sweep' || f.prop === 'broom') { const br = new THREE.Group(); br.position.set(0.0, 0, 0.5); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 6), new THREE.MeshStandardMaterial({ color: 0x8a5a2a })); h.position.set(0, 0.8, 0); h.rotation.x = -0.35; br.add(h); const bs = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.12), new THREE.MeshStandardMaterial({ color: 0xd8b860, roughness: 1 })); bs.position.set(0, 0.07, 0.24); br.add(bs); p.root.add(br); ups.push((t) => { br.rotation.y = 0.18 * sin((t + t0) * 2.6); }); }
    if (act === 'water' || f.prop === 'can') { const cn = new THREE.Group(); cn.position.set(-0.28, 0.92, 0.45); const bd = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.2, 10), new THREE.MeshStandardMaterial({ color: 0x3aa0d8, roughness: 0.4, metalness: 0.3 })); cn.add(bd); const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.3, 6), bd.material); sp.position.set(0.18, 0.08, 0); sp.rotation.z = -0.9; cn.add(sp); p.root.add(cn); }
    const path = f.path, speed = f.speed ?? (act === 'jog' ? 2.6 : act === 'skip' ? 1.6 : 1.1);
    const poseName = path && POSE_FOR_MOVE[act] ? act : null;
    ups.push((t) => {
      const tt = t + t0;
      if (path && MOVERS[act]) { const w = along(path, tt * speed); p.root.position.set(w.x, pos[1] ?? 0, w.z); p.root.rotation.y = Math.atan2(w.dx, w.dz); p.pose(pose(tt * (speed / 1.1))); }
      else p.pose(pose(tt));
    });
  });
  g.userData.update = (t) => { for (const u of ups) u(t); };
  g.userData.people = list.length;
  return g;
}
