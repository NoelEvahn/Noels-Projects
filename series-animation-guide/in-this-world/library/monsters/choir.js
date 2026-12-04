// THE CHOIR  ("In this town, what the Choir eats it keeps: it calls your name, in your last words, all night")
// ~4 m column of wet grey flesh (stacked, folded rings that bend and ripple), mouths of every size all over it with human teeth and
// tongues, a big gaping mouth on top, growths, drips, and two long tendril arms that end in more mouths. The mouths open and close like syllables.
//
//   const m = makeChoir({ detail: 'high' });  scene.add(m.root);
//   m.pose(CHOIR_POSES.call(t)); m.update(t);        // pose = closed-form joints; update = breathing, murmuring mouths
//
// Rig: { root, parts:{ base, segs[], torso, head (top ring), jaw (top mouth), armL, armR, tipL, tipR, mouths[] }, pose(p), update(t), heightM }
//   root faces +Z, base on y = 0, 1 unit = 1 m.   opts: { detail: 'high'|'low', seed }
// pose(p) keys (all optional):
//   lean (forward bend of the whole column, rad, + = toward +Z)  side (side bend)  twist  stretch (0..1 column grows)  yaw  pos:[x,y,z]
//   wave: [amp, speed, phase]  a peristaltic ripple travelling up the column (the "walk")
//   call (0..1, how loudly the mouths work)  gape (0..1, the top mouth)  murmur (rate multiplier, default 1)
//   armL / armR : { out, fwd, curl, len }   out = angle away from straight down (PI/2 horizontal, PI up), fwd = swing from sideways toward +Z (PI/2 = pointing forward), curl = tendril curl (rad per link), len 0..1 (0.55 tucked, 1 fully out)
//   tipL / tipR : mouth openness at the tendril ends (0..1)
// Every mouth is a real little mouth: a swollen lip pad, upper and lower lip tubes that move, a dark throat, a tongue, two rows of human teeth.
import * as THREE from 'three';
import { surface, displace } from '../shaders.js';
import { rng, lerp, clamp, smooth } from '/lib/util.js';

const L = lerp, TAU = Math.PI * 2, PI = Math.PI;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const NSEG = 13, SEGLEN = 0.3;
// the silhouette: wide wet foot, a belly swelling, a narrow neck, a flared head
const radiusAt = (i) => { const s = i / (NSEG - 1); return 0.40 + 0.78 * Math.pow(1 - s, 1.25) + 0.2 * Math.exp(-(((s - 0.4) / 0.14) ** 2)) + 0.22 * Math.exp(-(((s - 0.97) / 0.08) ** 2)) + (i === 0 ? 0.3 : 0); };

// ---- mouth geometry helpers (unit mouth: x in -1..1, lips round the slit, +Z out of the skin)
const NX = 18, NM = 8;
const lipIndex = (() => { const idx = []; for (let i = 0; i < NX - 1; i++) for (let j = 0; j < NM; j++) { const a = i * NM + j, b = i * NM + (j + 1) % NM, c = (i + 1) * NM + j, d = (i + 1) * NM + (j + 1) % NM; idx.push(a, b, c, b, d, c); } return idx; })();
const mkDyn = (nv, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); if (idx) g.setIndex(idx); return g; };
const wOf = (x) => Math.pow(Math.max(0, 1 - x * x), 0.8);
const rhoOf = (x) => 0.05 + 0.2 * Math.pow(Math.max(0, 1 - x * x), 0.45);
const cyU = (x, o) => 0.05 + wOf(x) * (0.15 + 0.12 * o);
const cyL = (x, o) => -(0.05 + wOf(x) * (0.15 + 1.1 * o));
// tooth: an egg-shaped human tooth, base at y = 0, hangs toward -y (up = mirrored)
const toothGeo = (up) => { const g = new THREE.SphereGeometry(0.5, 10, 8); g.scale(1, 1, 1); g.translate(0, -0.5, 0); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > -0.3) P.setY(i, Math.min(y, -0.0)); } if (up) g.scale(1, -1, 1); g.computeVertexNormals(); if (up) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); } return g; };
const TOOTH_D = toothGeo(false), TOOTH_U = toothGeo(true);
const TUBE_G = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
const NP = 30, NPM = 8;
const padIndex = (() => { const idx = []; for (let i = 0; i < NP; i++) for (let j = 0; j < NPM; j++) { const a = i * NPM + j, b = i * NPM + (j + 1) % NPM, c = ((i + 1) % NP) * NPM + j, d = ((i + 1) % NP) * NPM + (j + 1) % NPM; idx.push(a, b, c, b, d, c); } return idx; })();
const TONGUE_G = (() => { const g = new THREE.SphereGeometry(1, 16, 10); g.scale(0.55, 0.32, 0.4); return g; })();

export function makeChoir(opts = {}) {
  const o = { detail: 'high', seed: 13, ...opts }, hi = o.detail !== 'low', R = rng(o.seed);
  const root = new THREE.Group(), rig = new THREE.Group(); root.add(rig);
  const parts = { root, rig, segs: [], mouths: [] };

  // ---- materials: pale wet grey flesh, bruised lips, bone teeth, black throat
  const mkFlesh = (color, dark, vein, seed, rep = [2, 2]) => { const m = surface('skinPale', { color, dark, vein, repeat: rep, seed, normal: 2.2 }).clone(); m.roughness = 1; m.clearcoat = 0.22; m.clearcoatRoughness = 0.55; m.sheen = 0.25; m.sheenColor = new THREE.Color(0x8a7a88); return m; };
  const fleshSet = [mkFlesh(0xbcb4b0, 0x8a8286, 0x6a6078, 5), mkFlesh(0xa8a0ae, 0x7a7080, 0x58486a, 9, [3, 3]), mkFlesh(0xb0aaa6, 0x827c7c, 0x5a5a68, 12), mkFlesh(0xa89a9a, 0x786a6e, 0x5a4458, 17, [3, 2])];
  const fleshM = fleshSet[0], fleshDark = fleshSet[1];
  const lipM = new THREE.MeshPhysicalMaterial({ color: 0x6c5e66, roughness: 0.6, clearcoat: 0.3, clearcoatRoughness: 0.4, sheen: 0.15, sheenColor: new THREE.Color(0x6a5a64), side: THREE.DoubleSide });
  const padM = lipM;
  const toothM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.3, emissive: 0x100c06, emissiveIntensity: 0.4 });
  const throatM = new THREE.MeshStandardMaterial({ color: 0x060102, roughness: 1, side: THREE.DoubleSide });
  const tongueM = new THREE.MeshPhysicalMaterial({ color: 0x6a444c, roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.3 });
  const spitM = new THREE.MeshPhysicalMaterial({ color: 0xd8d0d4, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.45 });
  const wetM = new THREE.MeshPhysicalMaterial({ color: 0x1a0c10, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.88 });
  const bruiseTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 4, 32, 32, 31); gr.addColorStop(0, 'rgba(30,14,24,0.85)'); gr.addColorStop(0.55, 'rgba(50,28,40,0.45)'); gr.addColorStop(1, 'rgba(60,40,50,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const bruiseM = new THREE.MeshStandardMaterial({ color: 0xffffff, map: bruiseTex, transparent: true, depthWrite: false, roughness: 1 });

  // ---- a wet patch on the floor (does not move)
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(2.4, 48), wetM); puddle.rotation.x = -PI / 2; puddle.position.y = 0.012; puddle.scale.set(1, 1.1, 1); rig.add(puddle); parts.puddle = puddle;

  // ---- the spine: stacked, folded rings, each a group bent a little more than the one below it
  let parent = rig; const segs = parts.segs, meshes = [];
  const meshLump = (rad, ry, seed, idx) => {
    const g = new THREE.SphereGeometry(1, hi ? 44 : 24, hi ? 28 : 14); g.scale(rad * (1 + R() * 0.25), ry, rad * (1 + R() * 0.25));
    const P = g.attributes.position, ph = R() * TAU, k1 = 5 + (idx % 3), k2 = 9 + (idx % 4), sagK = 0.1 + R() * 0.16;
    for (let v = 0; v < P.count; v++) {          // deep vertical folds, a heavy sag in the lower half, lopsided bulges
      const x = P.getX(v), y = P.getY(v), z = P.getZ(v), th = Math.atan2(x, z), yn = y / ry;
      const f = 1 + 0.07 * Math.sin(th * k1 + ph + y * 2.2) + 0.045 * Math.sin(th * k2 - ph * 1.7 + y * 4) + 0.07 * Math.sin(th * 2 + ph * 0.6) + 0.05 * Math.sin(th * 3 + ph * 2.1) + (yn < 0 ? -yn * sagK : 0);
      P.setXYZ(v, x * f, y * (yn < 0 ? 1.0 + 0.2 * Math.sin(th * 2 + ph) : 1), z * f);
    }
    return displace(g, rad * 0.09, 2.6, seed);
  };
  for (let i = 0; i < NSEG; i++) {
    const sg = new THREE.Group(); sg.position.y = i === 0 ? 0 : SEGLEN; parent.add(sg); segs.push(sg);
    const rad = radiusAt(i) * (i === 0 ? 1 : 0.92 + R() * 0.2), flat = i === 0;
    const me = new THREE.Mesh(meshLump(rad, flat ? 0.34 : 0.5, o.seed + i * 7, i), i === 0 ? fleshSet[1] : fleshSet[Math.floor(R() * 4)]); me.position.set(i ? (R() - 0.5) * 0.3 * rad : 0, flat ? 0.2 : 0, i ? (R() - 0.5) * 0.12 * rad : 0); me.castShadow = true; me.receiveShadow = true; sg.add(me);
    me.userData.seg = sg; meshes.push(me);
    sg.userData = { rad, i, baseY: sg.position.y, wob: [(R() - 0.5) * 0.14, (R() - 0.5) * 0.14 + 0.05], mesh: me };
    parent = sg;
  }
  parts.torso = segs[4]; parts.head = segs[NSEG - 1]; parts.base = segs[0];
  const topSeg = segs[NSEG - 1], topR = radiusAt(NSEG - 1);
  const topCap = topSeg.userData.mesh;
  rig.updateMatrixWorld(true);

  // ---- raycast placement: find the exact outer skin point + smooth normal, and the ring that owns it (everything is at rest here)
  const ray = new THREE.Raycaster(), tri = new THREE.Triangle(), bary = new THREE.Vector3();
  function cast(wo, wd) {
    ray.set(wo, wd.clone().normalize()); const hits = ray.intersectObjects(meshes, false); if (!hits.length) return null;
    const h = hits[0], seg = h.object.userData.seg, geo = h.object.geometry, N = geo.attributes.normal, P = geo.attributes.position, f = h.face;
    tri.set(V3().fromBufferAttribute(P, f.a), V3().fromBufferAttribute(P, f.b), V3().fromBufferAttribute(P, f.c));
    const lp = h.object.worldToLocal(h.point.clone()); tri.getBarycoord(lp, bary);
    const nl = V3().fromBufferAttribute(N, f.a).multiplyScalar(bary.x).addScaledVector(V3().fromBufferAttribute(N, f.b), bary.y).addScaledVector(V3().fromBufferAttribute(N, f.c), bary.z).normalize();
    const nw = nl.transformDirection(h.object.matrixWorld), p = seg.worldToLocal(h.point.clone()), n = nw.transformDirection(seg.matrixWorld.clone().invert());
    return { seg, p, n: n.normalize() };
  }
  const castCol = (th, h) => cast(V3(Math.sin(th) * 5, h, Math.cos(th) * 5), V3(-Math.sin(th), 0, -Math.cos(th)));   // column-height h (world y at rest)

  // ---- one mouth
  const mouths = parts.mouths;
  // wraps vertices round the skin curvature (radius Rc) so the pad lies ON the surface instead of standing off it like a hoop
  function addMouth(parent, pos, normal, radius, aspect, roll, seedBase, kind = 'body', Rc = 1e6, upHint = V3(0, 1, 0)) {
    const r = rng(o.seed * 101 + seedBase), g = new THREE.Group();
    const sx = radius, sy = radius * aspect, sz = Math.max(sx, sy) * 0.9, big = kind === 'top' || radius > 0.2;
    const inner = new THREE.Group(); g.add(inner);
    const cr = Math.cos(roll), sr = Math.sin(roll), sag = (x, y) => { const u = x * sx * cr - y * sy * sr; return -(Rc - Math.sqrt(Math.max(0, Rc * Rc - u * u))) / sz; };
    const pad = new THREE.Mesh(mkDyn(NP * NPM, padIndex), padM); pad.visible = false;
    const hole = new THREE.Mesh(mkDyn(NX * 2, (() => { const ix = []; for (let i = 0; i < NX - 1; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; ix.push(a, c, b, b, c, d); } return ix; })()), throatM); inner.add(hole);
    const lipU = new THREE.Mesh(mkDyn(NX * NM, lipIndex), lipM), lipD = new THREE.Mesh(mkDyn(NX * NM, lipIndex), lipM); inner.add(lipU, lipD);
    const nT = kind === 'tip' ? 4 : (radius < 0.13 ? 4 : (kind === 'top' ? 9 : 6)), teeth = [];
    for (let k = 0; k < nT; k++) { const xk = (nT === 1 ? 0 : -0.76 + 1.52 * k / (nT - 1)) + (r() - 0.5) * 0.08; teeth.push({ x: xk, wU: 0.2 + r() * 0.16, wD: 0.19 + r() * 0.16, lU: 0.26 + r() * 0.32, lD: 0.22 + r() * 0.32, tU: (r() - 0.5) * 0.7, tD: (r() - 0.5) * 0.7, miss: r() < 0.16, c: Math.abs(xk) > 0.55 ? 1.25 : 1 }); }
    const tU = new THREE.InstancedMesh(TOOTH_D, toothM, nT), tD = new THREE.InstancedMesh(TOOTH_U, toothM, nT); tU.frustumCulled = tD.frustumCulled = false; inner.add(tU, tD);
    { const c = new THREE.Color(); for (let k = 0; k < nT; k++) { for (const im of [tU, tD]) { c.setRGB(0.5 + r() * 0.14, 0.42 + r() * 0.12, 0.24 + r() * 0.1); im.setColorAt(k, c); } } tU.instanceColor.needsUpdate = tD.instanceColor.needsUpdate = true; }
    const bruise = new THREE.Mesh((() => { const bg = new THREE.PlaneGeometry(2.9, 2.9, 8, 8), BP = bg.attributes.position; for (let i = 0; i < BP.count; i++) BP.setZ(i, sag(BP.getX(i), BP.getY(i)) + 0.0); return bg; })(), bruiseM); bruise.position.z = 0.004; bruise.renderOrder = 1; inner.add(bruise);
    const tongue = new THREE.Mesh(TONGUE_G, tongueM); inner.add(tongue);
    const strands = big ? [-0.28, 0.3].map((sxp) => { const s = new THREE.Mesh(TUBE_G, spitM); s.userData.x = sxp; inner.add(s); return s; }) : [];
    g.position.copy(pos);
    // orient: z out of the skin, mouth-up toward upHint
    const zn = normal.clone().normalize(), up = upHint.clone().sub(zn.clone().multiplyScalar(upHint.dot(zn)));
    if (up.lengthSq() < 1e-4) up.set(0, 0, 1).sub(zn.clone().multiplyScalar(zn.z)); up.normalize();
    const xn = V3().crossVectors(up, zn).normalize(), yn = V3().crossVectors(zn, xn);
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xn, yn, zn)); g.rotateZ(roll);
    const U = g.userData = { sx, sy, sz, ph: r() * TAU, rate: 0.7 + r() * 1.6, bias: r(), base: kind === 'body' ? 0.03 + r() * r() * 0.5 : 0.3, kind, open: 0, big, sag, nT, teeth, pad, hole, lipU, lipD, tU, tD, tongue, strands, inner, set: null };
    const dm = new THREE.Object3D(), zL = 0.1;
    U.set = (op) => {
      // lips
      for (const [mesh, s] of [[lipU, 1], [lipD, -1]]) {
        const P = mesh.geometry.attributes.position;
        for (let i = 0; i < NX; i++) {
          const x = -0.995 + 1.99 * i / (NX - 1), cy = s > 0 ? cyU(x, op) : cyL(x, op), rho = rhoOf(x) * (s > 0 ? 0.9 : 1.1), sg = sag(x, cy);
          for (let j = 0; j < NM; j++) { const a = j / NM * TAU; P.setXYZ(i * NM + j, x, cy + rho * Math.cos(a), zL + sg + rho * 0.55 * Math.sin(a)); }
        }
        P.needsUpdate = true; mesh.geometry.computeVertexNormals(); mesh.geometry.computeBoundingSphere();
      }
      // throat
      { const P = hole.geometry.attributes.position;
        for (let i = 0; i < NX; i++) { const x = -0.995 + 1.99 * i / (NX - 1), w = wOf(x), top = cyU(x, op) - rhoOf(x) * 0.2, bot = cyL(x, op) + rhoOf(x) * 0.2, z = (kind === 'top' ? 0.09 : 0.03) + sag(x, 0) - 0.04 * w; P.setXYZ(i * 2, x, top, z); P.setXYZ(i * 2 + 1, x, bot, z); }
        P.needsUpdate = true; hole.geometry.computeVertexNormals(); hole.geometry.computeBoundingSphere(); }
      // pad ring: a swollen rim round everything (wrapped on the skin), stretched to contain the open lips
      if (pad.visible) { const top = cyU(0, op) + 0.26, bot = -cyL(0, op) + 0.26, hh = (top + bot) / 2, cy0 = (top - bot) / 2, P = pad.geometry.attributes.position;
        for (let i = 0; i < NP; i++) { const f = i / NP * TAU, ex = 1.14 * Math.cos(f), ey = cy0 + hh * Math.sin(f), nx = Math.cos(f) / 1.14, ny = Math.sin(f) / hh, nl = Math.hypot(nx, ny);
          for (let j = 0; j < NPM; j++) { const a = j / NPM * TAU, rr = 0.3, rz = 0.1, ox = (nx / nl) * rr * Math.cos(a), oy = (ny / nl) * rr * Math.cos(a); P.setXYZ(i * NPM + j, ex + ox, ey + oy, 0.0 + sag(ex + ox, ey + oy) + rz * Math.sin(a) + 0.02); } }
        P.needsUpdate = true; pad.geometry.computeVertexNormals(); pad.geometry.computeBoundingSphere(); }
      // teeth
      teeth.forEach((t, k) => {
        const w = wOf(t.x), yu = cyU(t.x, op) - rhoOf(t.x) * 0.62, yd = cyL(t.x, op) + rhoOf(t.x) * 0.62, sgz = sag(t.x, 0), shrink = clamp(0.4 + op * 1.2, 0.4, 1);
        dm.position.set(t.x, yu + 0.03, zL + sgz + 0.03); dm.rotation.set(0, 0, t.tU); dm.scale.set(t.wU, t.lU * t.c * (0.7 + 0.3 * shrink), 0.16); dm.updateMatrix(); if (t.miss && k % 2) dm.scale.set(0, 0, 0), dm.updateMatrix(); tU.setMatrixAt(k, dm.matrix);
        dm.position.set(t.x, yd - 0.03, zL + sgz + 0.03); dm.rotation.set(0, 0, t.tD); dm.scale.set(t.wD, t.lD * t.c * (0.7 + 0.3 * shrink), 0.16); dm.updateMatrix(); tD.setMatrixAt(k, dm.matrix);
      });
      tU.instanceMatrix.needsUpdate = true; tD.instanceMatrix.needsUpdate = true;
      // tongue: rests on the lower lip, shows when open
      { const yl = cyL(0, op), sc = clamp((op - 0.12) * 3, 0, 1); tongue.visible = sc > 0.02; tongue.position.set(0, yl + 0.32 + 0.12 * op, 0.06 + sag(0, 0)); tongue.scale.set(0.82 * sc, 0.9 * sc * (0.6 + op * 0.8), 0.7 * sc); }
      // spit strands between the lips
      for (const s of strands) { const top = cyU(s.userData.x, op) - 0.12, bot = cyL(s.userData.x, op) + 0.12, len = top - bot, vis = op > 0.42 && len > 0.2; s.visible = vis; if (vis) { s.position.set(s.userData.x, (top + bot) / 2, zL + 0.02 + sag(s.userData.x, 0)); s.scale.set(0.014, len, 0.014); } }
    };
    U.set(0.3);
    g.scale.set(sx, sy, sz); parent.add(g); mouths.push(g); return g;
  }

  // ---- placing: dart-throw over the front of the column (lower = bigger), then the odd ones round the sides
  const placed = [];   // { th, h, r }
  const colRad = (h) => radiusAt(clamp(Math.round(h / SEGLEN), 0, NSEG - 1)) * 0.96;
  const topH = (NSEG - 1) * SEGLEN;
  let mid = 0;
  const tryMouth = (minR, maxR, tries, count, thR, hLo, hHi, gapK) => {
    let made = 0;
    for (let t = 0; t < tries && made < count; t++) {
      const h = hLo + R() * (hHi - hLo), th = (R() * 2 - 1) * thR, s = h / topH, r0 = L(maxR, minR, Math.pow(s, 0.7)) * (0.85 + R() * 0.3), rad = colRad(h);
      if (h < 0.55 || h > topH - 0.2) continue;
      let ok = true;
      for (const q of placed) { const dx = (th - q.th) * (rad + colRad(q.h)) * 0.5, dy = h - q.h; if (Math.hypot(dx, dy * 1.15) < (r0 + q.r) * gapK) { ok = false; break; } }
      if (!ok) continue;
      const hit = castCol(th, h); if (!hit) continue;
      const nrm = hit.n; if (nrm.y > 0.42 || nrm.y < -0.42) continue;
      placed.push({ th, h, r: r0 });
      const roll = (R() - 0.5) * (R() < 0.3 ? 2.2 : 0.7), asp = 0.5 + R() * 0.7;
      addMouth(hit.seg, hit.p.clone().addScaledVector(nrm, 0.015), nrm, r0, asp, roll, mid++, 'body', rad * 0.8);
      made++;
    }
  };
  tryMouth(0.17, 0.38, 1200, hi ? 26 : 12, 1.4, 0.6, topH - 0.5, 1.25);       // the big ones
  tryMouth(0.08, 0.14, 900, hi ? 18 : 6, 1.5, 0.6, topH - 0.4, 1.1);         // small ones in the gaps
  tryMouth(0.12, 0.2, 500, hi ? 5 : 2, 1.6, 0.9, topH - 1, 1.3);             // round the sides/back, the odd one peeking

  // the base mass: a few mouths on its wet top
  { const a0 = radiusAt(0);
    for (let k = 0; k < (hi ? 6 : 3); k++) {
      const th = -1.35 + 2.7 * (k + R() * 0.3) / (hi ? 5.5 : 2.5), rho = (0.78 + R() * 0.12) * a0, hit = cast(V3(Math.sin(th) * rho, 3, Math.cos(th) * rho), V3(0, -1, 0));
      if (!hit) continue; const nrm = hit.n; if (nrm.y < 0.3) continue;
      addMouth(hit.seg, hit.p.clone().addScaledVector(nrm, -0.01), nrm, 0.13 + R() * 0.07, 0.6 + R() * 0.4, (R() - 0.5) * 0.5, mid++, 'body', 2.5, V3(0, 0, -1));
    } }

  // the big mouth on top: tilted toward the front, the "face"
  { const dir = V3(0, 0.3, 0.95).normalize(), c0 = topSeg.userData.mesh.getWorldPosition(V3()).add(V3(0, 0.05, 0)), hit = cast(c0.clone().addScaledVector(dir, 3), dir.clone().negate());
    const n = hit ? hit.n : dir, p = hit ? hit.p : V3(0, 0.34, 0.3);
    const bm = addMouth(topSeg, p.clone().addScaledVector(n, -0.04), n, 0.55, 1.0, 0, 900, 'top', 1e6, V3(0, 1, 0.1)); parts.jaw = bm; }

  // ---- growths: wet lumps, boils and a couple of extra blind swellings, placed on the skin away from the mouths
  const lumps = [];
  for (let t = 0; t < 400 && lumps.length < (hi ? 22 : 8); t++) {
    const h = 0.4 + R() * (topH - 0.9), th = (R() * 2 - 1) * PI, r0 = 0.08 + R() * 0.2, rad = colRad(h);
    let ok = true; for (const q of placed) { const d = Math.abs(((th - q.th + PI * 3) % TAU) - PI); if (Math.hypot(d * rad, h - q.h) < (r0 + q.r) * 1.3) { ok = false; break; } }
    for (const q of lumps) { const d = Math.abs(((th - q.th + PI * 3) % TAU) - PI); if (Math.hypot(d * rad, h - q.h) < (r0 + q.r) * 1.2) ok = false; }
    if (!ok) continue;
    const hit = castCol(th, h); if (!hit) continue;
    const g = new THREE.SphereGeometry(1, 14, 10); g.scale(r0, r0 * (0.6 + R() * 0.9), r0); displace(g, r0 * 0.2, 5, o.seed + t);
    const me = new THREE.Mesh(g, fleshSet[Math.floor(R() * 4)]); me.position.copy(hit.p).addScaledVector(hit.n, r0 * 0.3); me.castShadow = true; hit.seg.add(me); lumps.push({ th, h, r: r0 });
  }

  // ---- hanging flaps of loose skin and long wet drips
  for (let k = 0; k < (hi ? 11 : 4); k++) {
    const h = 0.9 + R() * (topH - 1.6), th = (R() * 2 - 1) * PI * 0.95, hit = castCol(th, h); if (!hit) continue;
    const w = 0.16 + R() * 0.2, ln = 0.35 + R() * 0.55, g = new THREE.SphereGeometry(1, 14, 12); g.scale(w, ln, 0.045); g.translate(0, -ln * 0.92, 0); displace(g, 0.03, 4, o.seed + 300 + k);
    const gr = new THREE.Group(), me = new THREE.Mesh(g, fleshSet[Math.floor(R() * 4)]); me.castShadow = true; gr.add(me);
    const hn = V3(hit.n.x, 0, hit.n.z).normalize(); gr.position.copy(hit.p).addScaledVector(hn, 0.02); gr.quaternion.setFromUnitVectors(V3(0, 0, 1), hn); gr.rotateX(0.35 + R() * 0.3); gr.rotateZ((R() - 0.5) * 0.4); hit.seg.add(gr);
  }
  { const dg = new THREE.CylinderGeometry(0.03, 0.07, 1, 8, 1); dg.translate(0, -0.5, 0);
    const bulb = new THREE.SphereGeometry(0.05, 10, 8);
    for (let k = 0; k < (hi ? 22 : 8); k++) {
      const i = 1 + Math.floor(R() * 9), sg = segs[i], th = (R() * 2 - 1) * PI, len = 0.2 + R() * 0.8, rr = sg.userData.rad * 0.86;
      const d = new THREE.Group(); d.position.set(Math.sin(th) * rr, -0.2, Math.cos(th) * rr);
      const m1 = new THREE.Mesh(dg, wetM), m2 = new THREE.Mesh(bulb, wetM); m1.scale.set(1, len, 1); m2.position.y = -len; d.add(m1, m2); sg.add(d);
    } }

  // ---- tendril arms (a chain of tapering links; the end carries a mouth)
  const arms = [], tipM = fleshSet[1].clone(); tipM.color = new THREE.Color(0xa08e98);
  const NL = 10, LLEN = 0.32;
  for (const sgn of [1, -1]) {
    const sh = new THREE.Group(); const hostI = 9; sh.position.set(sgn * radiusAt(hostI) * 0.82, 0.0, 0.1); segs[hostI].add(sh);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), fleshDark); shoulder.scale.set(1, 0.9, 1); sh.add(shoulder);
    const links = []; let par = sh;
    for (let k = 0; k < NL; k++) {
      const lk = new THREE.Group(); lk.position.y = k ? LLEN : 0; par.add(lk); links.push(lk);
      const r0 = 0.2 * Math.pow(1 - k / NL, 1.15) + 0.035, r1 = 0.2 * Math.pow(1 - (k + 1) / NL, 1.15) + 0.035, g = new THREE.CylinderGeometry(r1, r0, LLEN * 1.1, 14, 3); g.translate(0, LLEN / 2, 0);
      const tm = k > 6 ? tipM : fleshSet[0], me = new THREE.Mesh(g, tm); me.castShadow = true; lk.add(me);
      const jt = new THREE.Mesh(new THREE.SphereGeometry(r0 * 1.06, 14, 10), tm); lk.add(jt);
      par = lk;
    }
    const tip = addMouth(links[NL - 1], V3(0, LLEN * 1.0, 0), V3(0, 1, 0), 0.1, 1.0, 0, 800 + (sgn > 0 ? 0 : 7), 'tip', 1e6, V3(0, 0, 1));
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
    segs.forEach((sg, i) => {
      const s = i / (NSEG - 1), wt = S.t * (j.wave[1] ?? 1), w = j.wave[0] * Math.sin(i * 0.65 - wt * 3 + (j.wave[2] ?? 0));
      const lw = Math.pow(s, 0.8) * 1.15;                                   // the upper rings bend more
      sg.rotation.set((j.lean / (NSEG - 2)) * (i === 0 ? 0 : 1) * (0.4 + lw) + w * 0.5 + (i ? sg.userData.wob[0] : 0), (j.twist / NSEG) * (i ? 1 : 0), (j.side / (NSEG - 2)) * (i ? 1 : 0) * (0.4 + lw) + w * 0.35 + (i ? sg.userData.wob[1] : 0) - (i ? 0.02 * (1 + lw) : 0));
      sg.position.y = sg.userData.baseY * (i ? 1 + j.stretch * 0.22 : 1);
    });
    arms.forEach((a, i) => {
      const k = { ...armDefault, ...(i ? j.armR : j.armL) }, sgn = a.sgn;
      // out = angle away from straight down (PI/2 horizontal, PI straight up); fwd = swing of the arm round the vertical from sideways toward +Z
      a.sh.rotation.order = 'YZX'; a.sh.rotation.set(0, -sgn * k.fwd, -sgn * (PI - k.out));
      const reach = clamp(k.len, 0.2, 1);
      a.links.forEach((lk, li) => {
        const sn = Math.sin(S.t * 0.9 + li * 0.75 + a.sgn * 1.7);
        lk.rotation.set(li ? k.curl * (0.2 + 1.7 * Math.pow(li / NL, 1.5)) + 0.14 * Math.sin(li * 2.3 + a.sgn * 1.9) + 0.07 * Math.sin(S.t * 1.2 + li * 0.8 + a.sgn) : 0, 0, li ? sgn * (0.1 + 0.02 * li) * Math.sin(li * 1.7 + sn) : 0);
        lk.scale.y = li === 0 ? 1 : L(0.6, 1, reach);
        if (li) lk.position.y = LLEN * L(0.6, 1, reach);
      });
    });
    updateMouths(S.t);
  }
  function updateMouths(t) {
    const call = S.call, mur = S.murmur;
    parts.mouths.forEach((g) => {
      const u = g.userData; let open;
      if (u.kind === 'top') open = clamp(0.62 + S.gape * 0.38 + call * 0.12 * (0.5 + 0.5 * Math.sin(t * u.rate * 2.1 * mur + u.ph)), 0, 1);
      else if (u.kind === 'tip') open = clamp(0.3 + (g === parts.tipL ? S.tipL : S.tipR) * 0.7 + call * 0.15 * Math.pow(0.5 + 0.5 * Math.sin(t * u.rate * 2 * mur + u.ph), 2), 0, 1);
      else {
        const syl = Math.pow(Math.max(0, Math.sin(t * u.rate * 2.4 * mur + u.ph) * Math.sin(t * u.rate * 0.7 * mur + u.ph * 2.3)), 1.2);
        open = clamp(u.base + call * (0.3 + 0.7 * u.bias) * syl * 1.7, 0, 1);
      }
      if (Math.abs(open - u.open) > 0.004 || u.open === 0) { u.open = open; u.set(open); }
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
  const rigObj = { root, parts, pose, update, opts: o, heightM: 3.9 };
  rig.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(root); rigObj.heightM = Math.round(bb.max.y * 100) / 100; root.userData.heightM = rigObj.heightM; root.userData.rig = rigObj;
  return rigObj;
}

// ------------------------------------------------------------------------------------------------ poses (closed form in t)
const sin = Math.sin;
export const CHOIR_POSES = {
  // standing, swaying a little, a low murmur from all the mouths, tendrils hanging
  idle: (t = 0) => ({ lean: 0.1 + 0.05 * sin(t * 0.5), side: 0.08 * sin(t * 0.37), call: 0.45, gape: 0.1 + 0.08 * sin(t * 0.8), murmur: 1, armL: { out: 0.3, fwd: 0.7, curl: 0.2 + 0.05 * sin(t * 0.6), len: 1 }, armR: { out: 0.3, fwd: 0.7, curl: 0.2 + 0.05 * sin(t * 0.6 + 1), len: 1 }, wave: [0.01, 0.6, 0] }),
  // slides forward: a peristaltic ripple runs up the column, the base drags
  walk: (t = 0) => ({ lean: 0.18 + 0.05 * sin(t * 1.4), side: 0.06 * sin(t * 0.7), call: 0.5, murmur: 1.2, wave: [0.075, 1.0, 0], armL: { out: 0.8, fwd: 0.5, curl: 0.3, len: 1 }, armR: { out: 0.8, fwd: 0.5, curl: 0.3, len: 1 } }),
  // leans down over whoever is below, the top mouth hanging open, tendrils spread
  loom: (t = 0) => { const k = 0.5 + 0.5 * sin(t * 0.7 - 1.2); return { lean: 0.5 + 0.3 * k, side: 0.05 * sin(t * 0.5), stretch: 0.2 + 0.3 * k, call: 0.6, gape: 0.35 + 0.35 * k, armL: { out: 1.5, fwd: 0.9, curl: 0.15, len: 1 }, armR: { out: 1.5, fwd: 0.9, curl: 0.15, len: 1 }, tipL: 0.4, tipR: 0.4, wave: [0.01, 0.6, 0] }; },
  // right tendril stretches out toward the viewer, its mouth open
  reach: (t = 0) => { const k = smooth(clamp(t / 1.2)); return { lean: 0.22 + 0.15 * k, call: 0.5, gape: 0.25, armR: { out: 0.5 + 1.0 * k, fwd: 0.55 + 0.85 * k, curl: 0.2 - 0.14 * k, len: 1 }, armL: { out: 0.5, fwd: 0.55, curl: 0.2, len: 1 }, tipR: 0.35 + 0.4 * k, wave: [0.01, 0.6, 0] }; },
  // tendril lunges and snaps, then drags back. Loops every 2.6 s
  grab: (t = 0) => { const p = ((t % 2.6) + 2.6) % 2.6, out = smooth(clamp(p / 0.5)), shut = smooth(clamp((p - 0.5) / 0.1)), back = smooth(clamp((p - 0.9) / 1.2)); const k = out * (1 - back);
    return { lean: 0.2 + 0.3 * k, call: 0.5, gape: 0.15 + 0.3 * k, armR: { out: 0.5 + 1.0 * k, fwd: 0.55 + 0.85 * k, curl: 0.2 - 0.16 * k, len: 1 }, armL: { out: 0.5, fwd: 0.55, curl: 0.2, len: 1 }, tipR: out * (1 - shut) * 0.95, wave: [0.01, 0.6, 0] }; },
  // the signature: every mouth opens in rolling waves, the top mouth stretched wide, the whole column straining upward
  call: (t = 0) => { const k = 0.5 + 0.5 * sin(t * 0.9 - 0.8); return { lean: -0.08 + 0.05 * sin(t * 0.6), stretch: 0.45 + 0.35 * k, call: 1.0, gape: 0.7 + 0.3 * k, murmur: 1.5, armL: { out: 2.3, fwd: 0.2, curl: 0.12, len: 1 }, armR: { out: 2.3, fwd: 0.2, curl: 0.12, len: 1 }, tipL: 0.6, tipR: 0.6, wave: [0.03, 1.2, 0] }; },
};
