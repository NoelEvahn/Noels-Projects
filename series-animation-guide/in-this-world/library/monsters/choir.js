// THE CHOIR  ("In this town, what the Choir eats it keeps: it calls your name, in your last words, all night")
// ~3.5 m column of wet flesh (a stack of lumpy rings that bend and ripple), mouths of every size all over it with real teeth, a
// big mouth on top, two long tendril arms that end in more mouths. Mouths open and close like syllables.
//
//   const m = makeChoir({ detail: 'high' });  scene.add(m.root);
//   m.pose(CHOIR_POSES.call(t)); m.update(t);        // pose = closed-form joints; update = breathing, murmuring mouths, drip shimmer
//
// Rig: { root, parts:{ base, segs[], torso, head (top ring), jaw (top mouth), armL, armR, tipL, tipR, mouths[] }, pose(p), update(t), heightM }
//   root faces +Z, base on y = 0, 1 unit = 1 m.   opts: { detail: 'high'|'low', seed }
// pose(p) keys (all optional):
//   lean (forward bend of the whole column, rad, + = toward +Z)  side (side bend)  twist  stretch (0..1 column grows)  yaw  pos:[x,y,z]
//   wave: [amp, speed, phase]  a peristaltic ripple travelling up the column (the "walk")
//   call (0..1, how loudly the mouths work)  gape (0..1, the top mouth)  murmur (rate multiplier, default 1)
//   armL / armR : { out, fwd, curl, len }   out = angle away from straight down (PI/2 horizontal, PI up), fwd = swing from sideways toward +Z (PI/2 = pointing forward), curl = tendril curl (rad per link), len 0..1 (0.55 tucked, 1 fully out)
//   tipL / tipR : mouth openness at the tendril ends (0..1)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surface, displace } from '../shaders.js';
import { rng, lerp, clamp, smooth } from '/lib/util.js';

const L = lerp, TAU = Math.PI * 2, PI = Math.PI;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const NSEG = 14, SEGLEN = 0.25;
const radiusAt = (i) => { const s = i / (NSEG - 1); return 0.34 + 0.62 * Math.pow(1 - s, 1.7) + (i === 0 ? 0.55 : 0); };

// one mouth, closed, radius 1 in the XY plane, facing +Z: lip ring + two rows of teeth (merged), group 0 = lips, group 1 = teeth
function mouthGeo(r, tooth = 1) {
  const lips = [], teeth = [];
  const ring = new THREE.TorusGeometry(1, 0.27, 12, 40); lips.push(ring);
  const lip2 = new THREE.TorusGeometry(0.8, 0.12, 8, 36); lip2.translate(0, 0, 0.1); lips.push(lip2);
  const n = 8 + Math.floor(r() * 3);
  for (const up of [true, false]) for (let k = 0; k < n; k++) {
    const a0 = up ? 0.2 * PI : 1.2 * PI, phi = a0 + (k + 0.5) / n * 0.6 * PI + (r() - 0.5) * 0.05, len = (0.3 + r() * 0.14) * tooth, w = (0.19 + r() * 0.06) * tooth;
    const g = new THREE.BoxGeometry(w, len, 0.16, 1, 1, 1); g.translate(0, -len / 2, 0);
    g.rotateZ(phi - PI / 2 + (r() - 0.5) * 0.12); const rad = 0.86; g.translate(Math.cos(phi) * rad, Math.sin(phi) * rad, 0.05); teeth.push(g);
  }
  return mergeGeometries([mergeGeometries(lips), mergeGeometries(teeth)], true);
}

export function makeChoir(opts = {}) {
  const o = { detail: 'high', seed: 13, ...opts }, hi = o.detail !== 'low', R = rng(o.seed);
  const root = new THREE.Group(), rig = new THREE.Group(); root.add(rig);
  const parts = { root, rig, segs: [], mouths: [] };

  // ---- materials: wet flesh, lips, teeth, dark throat
  const fleshBase = surface('flesh', { color: 0xb09088, dark: 0x4a1c24, vein: 0x2a0e22, repeat: [2, 2], seed: 5, normal: 1.4 });
  const fleshM = fleshBase.clone(); fleshM.clearcoat = 0.9; fleshM.clearcoatRoughness = 0.12; fleshM.sheen = 0.5; fleshM.sheenColor = new THREE.Color(0xff9a90);
  const fleshDark = surface('flesh', { color: 0x8a4a48, dark: 0x3a1418, vein: 0x240e1c, repeat: [3, 3], seed: 9, normal: 1.4 }).clone(); fleshDark.clearcoat = 0.9; fleshDark.clearcoatRoughness = 0.12;
  const lipM = new THREE.MeshPhysicalMaterial({ color: 0x84303a, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.6, sheenColor: new THREE.Color(0xff8a90) });
  const toothM = new THREE.MeshPhysicalMaterial({ color: 0xe4d8b8, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2, emissive: 0x1a160e, emissiveIntensity: 0.4 });
  const throatM = new THREE.MeshStandardMaterial({ color: 0x0a0204, roughness: 1 });
  const tongueM = fleshDark.clone(); tongueM.color = new THREE.Color(0xd08080);
  const wetM = new THREE.MeshPhysicalMaterial({ color: 0x1a0608, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.88 });

  // ---- a wet patch on the floor (does not move)
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(2.3, 48), wetM); puddle.rotation.x = -PI / 2; puddle.position.y = 0.012; puddle.scale.set(1, 1.1, 1); rig.add(puddle); parts.puddle = puddle;

  // ---- mouth factory
  const hole = new THREE.CircleGeometry(0.97, 28), tongueG = (() => { const g = new THREE.SphereGeometry(1, 16, 10); g.scale(0.55, 0.3, 0.3); return g; })();
  const mouths = parts.mouths;
  // wraps a mouth's vertices round the cylinder it sits on (radius Rc) so the lips lie on the surface instead of standing off it like hoops
  const wrap = (geo, sx, sy, sz, roll, Rc, sink) => {
    const g = geo.clone(), P = g.attributes.position, cr = Math.cos(roll), sr = Math.sin(roll);
    for (let i = 0; i < P.count; i++) { const u = P.getX(i) * sx * cr - P.getY(i) * sy * sr, d = Rc - Math.sqrt(Math.max(0, Rc * Rc - u * u)); P.setZ(i, P.getZ(i) - d / sz - sink); }
    P.needsUpdate = true; g.computeVertexNormals(); return g;
  };
  function addMouth(parent, pos, normal, radius, aspect, roll, seedBase, kind = 'body', Rc = 1e6) {
    const r = rng(o.seed * 101 + seedBase), g = new THREE.Group();
    const sx = radius, sy = radius * aspect, sz = (sx + sy) * 0.5, sink = kind === 'body' ? 0.12 : 0.04;
    const inner = new THREE.Group(); g.add(inner);
    const geo = wrap(mouthGeo(r, kind === 'top' ? 1.25 : 1), sx, sy, sz, roll, Rc, sink);
    const lipMesh = new THREE.Mesh(geo, [lipM, toothM]); lipMesh.castShadow = true; inner.add(lipMesh);
    const h = new THREE.Mesh(wrap(hole, sx, sy, sz, roll, Rc, sink - 0.04), throatM); inner.add(h);
    const tg = new THREE.Mesh(wrap(tongueG, sx, sy, sz, roll, Rc, sink - 0.06), tongueM); tg.position.set(0, -0.32, 0.06); inner.add(tg);
    g.position.copy(pos); g.quaternion.setFromUnitVectors(V3(0, 0, 1), normal.clone().normalize()); g.rotateZ(roll);
    g.userData = { sx, sy, sz, ph: r() * TAU, rate: 0.7 + r() * 1.6, bias: r(), kind, open: 0, tong: tg, inner };
    g.scale.set(sx, sy, sz); parent.add(g); mouths.push(g); return g;
  }

  // ---- the spine: stacked lumpy rings, each a group bent a little more than the one below it
  let parent = rig; const segs = parts.segs;
  const meshLump = (rad, ry, seed) => { const g = new THREE.SphereGeometry(1, hi ? 36 : 22, hi ? 24 : 14); g.scale(rad, ry, rad); return displace(g, rad * 0.075, 3.2, seed); };
  for (let i = 0; i < NSEG; i++) {
    const sg = new THREE.Group(); sg.position.y = i === 0 ? 0 : SEGLEN; parent.add(sg); segs.push(sg);
    const rad = radiusAt(i) * (i === 0 ? 1 : 0.9 + R() * 0.24), flat = i === 0;
    const me = new THREE.Mesh(meshLump(rad, flat ? 0.34 : 0.34, o.seed + i * 7), i % 3 === 1 ? fleshDark : fleshM); me.position.y = flat ? 0.2 : 0; me.castShadow = true; me.receiveShadow = true; sg.add(me);
    sg.userData = { rad, i, baseY: sg.position.y, wob: [(R() - 0.5) * 0.12, (R() - 0.5) * 0.12] };
    parent = sg;
  }
  parts.torso = segs[4]; parts.head = segs[NSEG - 1];

  // mouths on the rings: packed onto the front half in angular slots (neighbouring rings offset), big low, smaller high; the base mass gets some too
  let mid = 0;
  for (let i = 1; i < NSEG - 1; i++) {
    const rad = segs[i].userData.rad, n = hi ? 5 : 3, s = i / (NSEG - 1), off = (i % 2) * 0.5;
    for (let k = 0; k < n; k++) {
      const th = -1.45 + 2.9 * (k + off + R() * 0.25) / (n - (hi ? 0.5 : 0.5)) + (R() < 0.18 ? Math.PI : 0), y = (R() - 0.5) * 0.1;
      const rr = (0.15 + R() * 0.12) * (1.15 - s * 0.45), nrm = V3(Math.sin(th), 0, Math.cos(th)), p = nrm.clone().multiplyScalar(rad * 0.985).setY(y);
      addMouth(segs[i], p, nrm, rr, 0.7 + R() * 0.8, R() * TAU, mid++, 'body', rad);
    }
  }
  { const r0 = radiusAt(0), a0 = r0, b0 = 0.34;   // base mass: an ellipsoid a0 x b0 centred at y 0.2
    for (let k = 0; k < (hi ? 7 : 4); k++) {
      const th = -1.7 + 3.4 * (k + R() * 0.3) / (hi ? 6.5 : 3.5), rho = (0.55 + R() * 0.5) * a0, y = 0.2 + b0 * Math.sqrt(Math.max(0.02, 1 - (rho / a0) ** 2));
      const x = Math.sin(th) * rho, z = Math.cos(th) * rho, nrm = V3(x / (a0 * a0), (y - 0.2) / (b0 * b0), z / (a0 * a0)).normalize();
      addMouth(segs[0], V3(x, y, z), nrm, 0.2 + R() * 0.12, 0.7 + R() * 0.7, R() * TAU, mid++, 'body', 3);
    } }
  // the big mouth on top, tilted a little toward the front (this is the "face")
  const topSeg = segs[NSEG - 1], topR = radiusAt(NSEG - 1);
  const topCap = new THREE.Mesh(meshLump(topR, 0.36, o.seed + 99), fleshDark); topCap.position.y = 0.1; topSeg.add(topCap);
  const bigMouth = addMouth(topSeg, V3(0, 0.34, 0.2), V3(0, 0.55, 0.85), 0.27, 1.25, PI, 900, 'top');
  parts.jaw = bigMouth;

  // ---- tendril arms (a chain of links; the end carries a mouth)
  const arms = [];
  const NL = 7, LLEN = 0.42;
  for (const sgn of [1, -1]) {
    const sh = new THREE.Group(); const hostI = 9; sh.position.set(sgn * radiusAt(hostI) * 0.9, 0.0, 0.05); segs[hostI].add(sh);
    const links = []; let par = sh;
    for (let k = 0; k < NL; k++) {
      const lk = new THREE.Group(); lk.position.y = k ? LLEN : 0; par.add(lk); links.push(lk);
      const rad0 = 0.17 * (1 - k / NL * 0.6) + 0.04, g = new THREE.CylinderGeometry(rad0 * 0.88, rad0, LLEN * 1.12, 14, 3); g.translate(0, LLEN / 2, 0);
      const me = new THREE.Mesh(displace(g, rad0 * 0.2, 4, 40 + k + (sgn > 0 ? 0 : 20)), fleshM); me.castShadow = true; lk.add(me);
      const jt = new THREE.Mesh(new THREE.SphereGeometry(rad0 * 1.02, 12, 8), fleshM); lk.add(jt);
      par = lk;
    }
    const tipPos = V3(0, LLEN * 1.0, 0), tip = addMouth(links[NL - 1], tipPos, V3(0, 1, 0), 0.13, 1.1, 0, 800 + (sgn > 0 ? 0 : 7), 'tip');
    tip.userData.kind = 'tip';
    arms.push({ sgn, sh, links, tip });
  }
  parts.armL = arms[0].sh; parts.armR = arms[1].sh; parts.tipL = arms[0].tip; parts.tipR = arms[1].tip;

  // ---- pose
  const S = { t: 0, posed: false, base: null, call: 0.2, gape: 0, murmur: 1, tipL: 0, tipR: 0, stretch: 0, wave: [0, 1, 0] };
  const J = { lean: 0, side: 0, twist: 0, stretch: 0, yaw: 0, call: 0.2, gape: 0, murmur: 1, tipL: 0, tipR: 0, wave: [0, 1, 0] };
  const armDefault = { out: 0.6, fwd: 0.1, curl: 0.18, len: 0.55 };
  function applyPose(p = {}) {
    const j = { ...J, ...p }; S.base = j; S.call = j.call; S.gape = j.gape; S.murmur = j.murmur; S.tipL = j.tipL; S.tipR = j.tipR; S.wave = j.wave; S.stretch = j.stretch;
    rig.position.set(...(j.pos ?? [0, 0, 0])); rig.rotation.y = j.yaw;
    S.waveT = S.t;
    segs.forEach((sg, i) => {
      const s = i / (NSEG - 1), wt = S.t * (j.wave[1] ?? 1), w = j.wave[0] * Math.sin(i * 0.65 - wt * 3 + (j.wave[2] ?? 0));
      const lw = Math.pow(s, 0.8) * 1.15;                                   // the upper rings bend more
      sg.rotation.set((j.lean / (NSEG - 2)) * (i === 0 ? 0 : 1) * (0.4 + lw) + w * 0.5 + (i ? sg.userData.wob[0] : 0), (j.twist / NSEG) * (i ? 1 : 0), (j.side / (NSEG - 2)) * (i ? 1 : 0) * (0.4 + lw) + w * 0.35 + (i ? sg.userData.wob[1] : 0));
      sg.position.y = sg.userData.baseY * (i ? 1 + j.stretch * 0.22 : 1);
    });
    arms.forEach((a, i) => {
      const k = { ...armDefault, ...(i ? j.armR : j.armL) }, sgn = a.sgn;
      // out = angle away from straight down (PI/2 horizontal, PI straight up); fwd = swing of the arm round the vertical from sideways toward +Z
      a.sh.rotation.order = 'YZX'; a.sh.rotation.set(0, -sgn * k.fwd, -sgn * (PI - k.out));
      const reach = clamp(k.len, 0.2, 1);
      a.links.forEach((lk, li) => {
        const taper = li === 0 ? 0 : 1;
        lk.rotation.set(-k.curl * taper * (0.4 + li * 0.18) + 0.05 * Math.sin(S.t * 1.2 + li * 0.8 + a.sgn), 0, sgn * 0.04 * Math.sin(S.t * 0.9 + li));
        lk.scale.y = li === 0 ? 1 : L(0.55, 1, reach);
        if (li) lk.position.y = LLEN * L(0.55, 1, reach);
      });
    });
    updateMouths(S.t);
  }
  function updateMouths(t) {
    const call = S.call, mur = S.murmur;
    parts.mouths.forEach((g, i) => {
      const u = g.userData; let open;
      if (u.kind === 'top') open = clamp(0.1 + S.gape * 0.95 + call * 0.25 * (0.5 + 0.5 * Math.sin(t * u.rate * 2.1 * mur + u.ph)), 0, 1);
      else if (u.kind === 'tip') open = clamp((i < 0 ? 0 : (g === parts.tipL ? S.tipL : S.tipR)) + call * 0.2 * Math.pow(0.5 + 0.5 * Math.sin(t * u.rate * 2 * mur + u.ph), 2), 0, 1);
      else {
        const syl = Math.pow(Math.max(0, Math.sin(t * u.rate * 2.4 * mur + u.ph) * Math.sin(t * u.rate * 0.7 * mur + u.ph * 2.3)), 1.5);
        open = clamp(0.03 + call * (0.25 + 0.75 * u.bias) * syl * 1.6, 0, 1);
      }
      u.open = open; const k = L(0.1, 1, Math.pow(open, 0.8));
      u.inner.scale.set(L(0.96, 1.03, open), k, 1); u.tong.position.y = -0.32 + 0.1 * Math.sin(t * 3 + u.ph) * open;
    });
  }
  const pose = (p) => { S.posed = true; applyPose(p); };
  function update(t) {
    S.t = t;
    if (!S.posed) applyPose(CHOIR_POSES.idle(t)); else applyPose(S.base);
    // slow breathing swell that travels up the column
    segs.forEach((sg, i) => { if (i) { const b = 1 + 0.018 * Math.sin(t * 1.3 - i * 0.5); sg.scale.set(b, 1, b); } });
  }
  applyPose(CHOIR_POSES.idle(0)); update(0);
  const rigObj = { root, parts, pose, update, opts: o, heightM: 3.5 };
  rig.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(root); rigObj.heightM = Math.round(bb.max.y * 100) / 100; root.userData.heightM = rigObj.heightM; root.userData.rig = rigObj;
  return rigObj;
}

// ------------------------------------------------------------------------------------------------ poses (closed form in t)
const sin = Math.sin;
export const CHOIR_POSES = {
  // standing, swaying a little, a low murmur from all the mouths, tendrils hanging
  idle: (t = 0) => ({ lean: 0.1 + 0.05 * sin(t * 0.5), side: 0.08 * sin(t * 0.37), call: 0.28, gape: 0.04 + 0.04 * sin(t * 0.8), murmur: 1, armL: { out: 0.55, fwd: 0.1, curl: 0.2 + 0.05 * sin(t * 0.6) }, armR: { out: 0.55, fwd: 0.1, curl: 0.2 + 0.05 * sin(t * 0.6 + 1) }, wave: [0.01, 0.6, 0] }),
  // slides forward: a peristaltic ripple runs up the column, the base drags
  walk: (t = 0) => ({ lean: 0.18 + 0.05 * sin(t * 1.4), side: 0.06 * sin(t * 0.7), call: 0.35, murmur: 1.2, wave: [0.075, 1.0, 0], armL: { out: 0.8, fwd: 0.3, curl: 0.3 }, armR: { out: 0.8, fwd: 0.3, curl: 0.3 } }),
  // leans down over whoever is below, the top mouth hanging open, tendrils spread
  loom: (t = 0) => { const k = 0.5 + 0.5 * sin(t * 0.7 - 1.2); return { lean: 0.5 + 0.3 * k, side: 0.05 * sin(t * 0.5), stretch: 0.2 + 0.3 * k, call: 0.5, gape: 0.35 + 0.35 * k, armL: { out: 1.5, fwd: 0.9, curl: 0.15, len: 0.9 }, armR: { out: 1.5, fwd: 0.9, curl: 0.15, len: 0.9 }, tipL: 0.4, tipR: 0.4, wave: [0.01, 0.6, 0] }; },
  // right tendril stretches out toward the viewer, its mouth open
  reach: (t = 0) => { const k = smooth(clamp(t / 1.2)); return { lean: 0.22 + 0.15 * k, call: 0.4, gape: 0.2, armR: { out: 0.6 + 0.9 * k, fwd: 0.1 + 1.3 * k, curl: 0.06, len: 0.55 + 0.45 * k }, armL: { out: 0.55, fwd: 0.1, curl: 0.2 }, tipR: 0.35 + 0.4 * k, wave: [0.01, 0.6, 0] }; },
  // tendril lunges and snaps, then drags back. Loops every 2.6 s
  grab: (t = 0) => { const p = ((t % 2.6) + 2.6) % 2.6, out = smooth(clamp(p / 0.5)), shut = smooth(clamp((p - 0.5) / 0.1)), back = smooth(clamp((p - 0.9) / 1.2)); const k = out * (1 - back);
    return { lean: 0.2 + 0.3 * k, call: 0.4, gape: 0.1 + 0.3 * k, armR: { out: 0.6 + 0.9 * k, fwd: 0.1 + 1.3 * k, curl: 0.04, len: 0.55 + 0.45 * k }, armL: { out: 0.55, fwd: 0.1, curl: 0.2 }, tipR: out * (1 - shut) * 0.95, wave: [0.01, 0.6, 0] }; },
  // the signature: every mouth opens in rolling waves, the top mouth stretched wide, the whole column straining upward
  call: (t = 0) => { const k = 0.5 + 0.5 * sin(t * 0.9 - 0.8); return { lean: -0.08 + 0.05 * sin(t * 0.6), stretch: 0.45 + 0.35 * k, call: 1.0, gape: 0.7 + 0.3 * k, murmur: 1.5, armL: { out: 2.3, fwd: 0.2, curl: 0.12, len: 1 }, armR: { out: 2.3, fwd: 0.2, curl: 0.12, len: 1 }, tipL: 0.6, tipR: 0.6, wave: [0.03, 1.2, 0] }; },
};
