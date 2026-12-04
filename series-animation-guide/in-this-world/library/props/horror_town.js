// Town-square horror props: lottery drum + paper slips, coffin, gravestones, smile tape.
import * as THREE from 'three';
import { mat, add, box, sph, cyl, cap, tor, rbox, cone, rng, canvasTex, shade, clamp, lerp, smooth } from '/lib/util.js';
import { surface, displace } from '../shaders.js';
import { paper } from './horror_kit.js';

const BRASS = (o = {}) => surface('brass', { repeat: [1, 1], size: 128, seed: 3, ...o });
const ctex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const newCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

// ============================================================================================== lottery drum
// lotteryDrum({ n, speed }) – a wire-cage drum on a wooden stand with a crank, full of folded paper slips that tumble (closed form).
// userData: update(t), slipsMesh, drum (rotating group). Origin: floor under the drum; axis along x, drum centre at y=0.62.
export function lotteryDrum({ n = 110, speed = 1.1, seed = 4 } = {}) {
  const g = new THREE.Group(), wood = surface('wood', { period: 1, color: 0x6a4428, dark: 0x24150a, repeat: [1, 1], seed: 17 }), brass = BRASS({ color: 0xb8923e });
  const AX = 0.62, DR = 0.27, DL = 0.46;
  // stand: two A-frame uprights + base rails
  for (const s of [-1, 1]) {
    const x = s * (DL / 2 + 0.07);
    for (const z of [-1, 1]) { const leg = add(g, box(0.05, 0.78, 0.05), wood, [x, 0.36, z * 0.17], [z * 0.2, 0, 0]); }
    add(g, box(0.05, 0.05, 0.4), wood, [x, 0.04, 0]); add(g, box(0.05, 0.06, 0.2), wood, [x, AX - 0.02, 0]);
    add(g, cyl(0.035, 0.035, 0.03, 20), brass, [x * 0.97, AX, 0], [0, 0, Math.PI / 2]);
  }
  add(g, box(DL + 0.2, 0.04, 0.04), wood, [0, 0.1, 0.18]); add(g, box(DL + 0.2, 0.04, 0.04), wood, [0, 0.1, -0.18]);
  // rotating cage
  const drum = new THREE.Group(); drum.position.y = AX; g.add(drum);
  for (const s of [-1, 1]) { add(drum, tor(DR, 0.012, 10, 40), brass, [s * DL / 2, 0, 0], [0, Math.PI / 2, 0]); add(drum, cyl(0.04, 0.04, 0.02, 20), brass, [s * (DL / 2 + 0.01), 0, 0], [0, 0, Math.PI / 2]); }
  add(drum, cyl(0.012, 0.012, DL + 0.24, 12), brass, [0, 0, 0], [0, 0, Math.PI / 2]);
  const BARS = 18; for (let i = 0; i < BARS; i++) { const a = i / BARS * Math.PI * 2; add(drum, cyl(0.0045, 0.0045, DL, 8), brass, [0, Math.cos(a) * DR, Math.sin(a) * DR], [0, 0, Math.PI / 2]); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(drum, cyl(0.0035, 0.0035, DR, 6), brass, [s * DL / 2, Math.cos(a) * DR / 2, Math.sin(a) * DR / 2], [a - Math.PI / 2 * 0 + Math.PI / 2 * 0, 0, 0]).rotation.set(-a + Math.PI / 2 * 0, 0, 0); }
  // little hatch on the cage
  add(drum, rbox(0.14, 0.012, 0.1, 0.004), mat(0x241a10, { rough: 0.5 }), [0, DR + 0.002, 0]);
  // crank handle on the +x axle
  const crank = new THREE.Group(); crank.position.set(DL / 2 + 0.12, AX, 0); g.add(crank);
  add(crank, cyl(0.011, 0.011, 0.2, 10), brass, [0, -0.1, 0]); add(crank, cyl(0.014, 0.014, 0.1, 12), wood, [0.05, -0.2, 0], [0, 0, Math.PI / 2]); add(crank, sph(0.016, 10, 8), brass, [0.0, -0.2, 0]);
  add(g, cyl(0.011, 0.011, 0.07, 10), brass, [DL / 2 + 0.085, AX, 0], [0, 0, Math.PI / 2]);
  // paper slips (instanced): folded little rectangles, off-white / cream / grey, each its own spin
  const slipG = new THREE.BoxGeometry(0.045, 0.002, 0.03), slipM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  const slips = new THREE.InstancedMesh(slipG, slipM, n); slips.castShadow = true; slips.frustumCulled = false; drum.add(slips);
  const r = rng(seed * 23 + 9), S = [];
  const tones = [0xf2ecd8, 0xe8e0c8, 0xded8c6, 0xf6f2e6, 0xd8d0b8];
  for (let i = 0; i < n; i++) { S.push({ x: (r() - 0.5) * (DL - 0.05), rad: 0.03 + Math.pow(r(), 0.55) * (DR - 0.04), a0: r() * 6.28, w: 0.25 + r() * 0.7, rx: r() * 6, ry: r() * 6, rz: r() * 6, sp: (r() - 0.5) * 2.5 }); slips.setColorAt(i, new THREE.Color(tones[Math.floor(r() * tones.length)])); }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), SC = new THREE.Vector3(1, 1, 1);
  const upd = (t) => {
    const th = t * speed * 1.6;
    drum.rotation.x = th; crank.rotation.x = th;
    for (let i = 0; i < n; i++) { const s = S[i]; const a = s.a0 + th * s.w * 0.0 + Math.sin(t * 0.8 * s.w + s.rx) * 0.4 + s.w * th * 0.55;   // slips ride the cage up the side then slide back down
      const lift = Math.sin(a - th) ;
      const ang = th * 0.38 * s.w + s.a0 * 0.2 + Math.max(0, Math.sin(th * 0.9 + s.a0)) * 0.8 - 1.9;   // mostly settled in the low half, riding up and tumbling
      const y = Math.cos(ang) * s.rad, z = Math.sin(ang) * s.rad;
      // convert to drum-local: the slips live in the cage's frame, so counter-rotate by -th to stay roughly in world space
      const wy = Math.cos(ang - th) * 0, wz = 0;
      V.set(s.x, Math.cos(ang - th) * s.rad, Math.sin(ang - th) * s.rad); const loc = V.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), th);
      E.set(s.rx + t * s.sp, s.ry + t * s.sp * 0.7, s.rz); Q.setFromEuler(E); M.compose(loc, Q, SC); slips.setMatrixAt(i, M); }
    slips.instanceMatrix.needsUpdate = true;
  };
  upd(0); g.userData = { update: upd, drum, crank, slips };
  return g;
}
// one unfolded slip, held up or lying on a table, with a black spot (the marked slip)
export function paperSlip({ marked = true, w = 0.075, h = 0.05, seed = 2 } = {}) {
  const [cv, c] = newCanvas(300, 200), r = rng(seed); paper(c, 300, 200, '#efe8d4', seed, 0.1);
  if (marked) { c.fillStyle = '#0c0c10'; c.beginPath(); c.arc(150, 100, 52, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 5; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(150 + Math.cos(i) * 52, 100 + Math.sin(i) * 52); c.lineTo(150 + Math.cos(i) * (58 + r() * 8), 100 + Math.sin(i) * (58 + r() * 8)); c.stroke(); } }
  c.strokeStyle = 'rgba(80,60,40,0.3)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(150, 0); c.lineTo(150, 200); c.moveTo(0, 100); c.lineTo(300, 100); c.stroke();
  const geo = new THREE.PlaneGeometry(w, h, 8, 6), p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 90) * 0.002 + p.getX(i) * p.getY(i) * 0.6); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: ctex(cv), roughness: 0.9, side: THREE.DoubleSide })); m.castShadow = true; return m;
}
// the black box the slips used to come from + a table of slips (scene dressing for the lottery square)
export function lotteryTable({ seed = 5 } = {}) {
  const g = new THREE.Group(), r = rng(seed), wood = surface('wood', { period: 1, color: 0x70502e, dark: 0x2a1a0c, repeat: [1, 1], seed: 4 });
  add(g, box(1.5, 0.05, 0.8), wood, [0, 0.76, 0]); for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, box(0.06, 0.74, 0.06), wood, [sx * 0.68, 0.37, sz * 0.34]);
  add(g, box(0.6, 0.004, 0.45), mat(0x4a1010, { rough: 0.95 }), [-0.4, 0.787, 0.0]);                         // faded cloth
  const bk = add(g, box(0.26, 0.26, 0.26), surface('wood', { period: 1, color: 0x1a1612, dark: 0x080604, repeat: [1, 1] }), [0.45, 0.92, 0.0], [0, 0.3, 0]);      // the black box
  add(g, box(0.28, 0.02, 0.28), mat(0x0c0a08, { rough: 0.7 }), [0.45, 1.06, 0.0], [0, 0.3, 0]);
  for (let i = 0; i < 18; i++) { const s = paperSlip({ marked: i === 4, seed: i + 2 }); s.scale.setScalar(0.5 + r() * 0.2); s.rotation.set(-Math.PI / 2 + (r() - 0.5) * 0.1, 0, r() * 6.28); s.position.set(-0.55 + r() * 0.5, 0.79 + i * 0.0015, (r() - 0.5) * 0.4); g.add(s); }
  return g;
}

// ============================================================================================== coffin
// coffin({ open: 0..1, stand }) – tapered six-sided coffin, stepped lid with brass handles; open slides the lid off diagonally. Origin: floor, long axis along z (head at -z).
const COF = [[-0.2, -1.0], [0.2, -1.0], [0.33, -0.5], [0.14, 1.0], [-0.14, 1.0], [-0.33, -0.5]];
const inset = (pts, d) => { const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cz = pts.reduce((a, p) => a + p[1], 0) / pts.length; return pts.map(([x, z]) => { const L = Math.hypot(x - cx, z - cz); return [x - (x - cx) / L * d, z - (z - cz) / L * d]; }); };
const poly = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z))); s.closePath(); return s; };
export function coffin({ open = 0.35, stand = true, wood: wc = 0x4a2418 } = {}) {
  const g = new THREE.Group(), wood = surface('wood', { period: 1, color: wc, dark: shade(wc, 0.25), repeat: [1, 1], seed: 8, size: 256 }), brass = BRASS({ color: 0xc09a48 }), silk = surface('cloth', { color: 0xc8b8b0, dark: 0x6a5a58, repeat: [2, 2], dirt: 0.5, size: 128 });
  const H = 0.42, base = stand ? 0.48 : 0.0;
  const body = new THREE.Group(); body.position.y = base; g.add(body);
  const sh = poly(COF); sh.holes.push(new THREE.Path(poly(inset(COF, 0.05)).getPoints()));
  const tub = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: H, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3 }), wood); tub.rotation.x = -Math.PI / 2; tub.castShadow = tub.receiveShadow = true; body.add(tub);
  // inner lining + floor + pillow
  const inn = new THREE.Mesh(new THREE.ExtrudeGeometry(poly(inset(COF, 0.055)), { depth: 0.03, bevelEnabled: false }), silk); inn.rotation.x = -Math.PI / 2; inn.position.y = 0.04; body.add(inn);
  const lin = new THREE.Mesh(new THREE.ExtrudeGeometry((() => { const s = poly(inset(COF, 0.052)); s.holes.push(new THREE.Path(poly(inset(COF, 0.068)).getPoints())); return s; })(), { depth: H - 0.04, bevelEnabled: false }), mat(0xe0d0c8, { rough: 0.95 })); lin.rotation.x = -Math.PI / 2; lin.position.y = 0.02; body.add(lin);
  add(body, rbox(0.3, 0.07, 0.24, 0.03), mat(0xe8dcd4, { rough: 1 }), [0, 0.1, -0.78]);
  add(body, box(0.4, 0.004, 1.9), mat(0x000000, { rough: 1, transparent: true, opacity: 0.0 }), [0, 0.07, 0]);
  // handles (3 per side) + corner caps
  for (const s of [-1, 1]) for (const z of [-0.45, 0.05, 0.55]) { const xx = s * (0.16 + (z + 1) / 2 * 0.0 + 0.1 * (1 - (z + 0.5) / 2.0) + (0.3 - 0.02) * 0 ); const hx = s * (0.245 - (z + 0.5) * 0.085); add(body, tor(0.04, 0.007, 8, 20, Math.PI), brass, [hx, H * 0.55, z], [0, s * Math.PI / 2, Math.PI]).rotation.set(0, s * Math.PI / 2 + s * 0.07, Math.PI); add(body, rbox(0.03, 0.04, 0.008, 0.003), brass, [hx + s * 0.003, H * 0.55 + 0.03, z], [0, s * Math.PI / 2 + s * 0.07, 0]); }
  // lid: stepped top; slides diagonally off when open
  const lid = new THREE.Group(); lid.position.y = base + H; g.add(lid);
  const L1 = new THREE.Mesh(new THREE.ExtrudeGeometry(poly(inset(COF, -0.025)), { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 3 }), wood); L1.rotation.x = -Math.PI / 2; L1.castShadow = true; lid.add(L1);
  const L2 = new THREE.Mesh(new THREE.ExtrudeGeometry(poly(inset(COF, 0.06)), { depth: 0.045, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 4 }), wood); L2.rotation.x = -Math.PI / 2; L2.position.y = 0.055; L2.castShadow = true; lid.add(L2);
  add(lid, rbox(0.1, 0.06, 0.004, 0.003), brass, [0, 0.135, -0.5], [-Math.PI / 2, 0, 0]);                                  // name plate
  for (const z of [-0.98, 0.98]) add(lid, sph(0.02, 10, 8), brass, [0, 0.07, z * 0.95]);
  // trestles
  if (stand) for (const z of [-0.55, 0.62]) { const tr = new THREE.Group(); tr.position.z = z; g.add(tr); add(tr, box(0.7, 0.05, 0.08), wood, [0, base - 0.025, 0]); for (const s of [-1, 1]) add(tr, box(0.06, base + 0.05, 0.07), wood, [s * 0.3, base / 2, 0], [0, 0, s * 0.12]); add(tr, box(0.62, 0.04, 0.05), wood, [0, 0.2, 0]); }
  const setOpen = (k) => { const e = smooth(k); lid.position.set(e * 0.55, base + H + e * 0.0, -e * 0.15); lid.rotation.set(0, e * 0.22, e * 0.0); if (k > 0.55) { lid.rotation.z = (k - 0.55) * 0.9; lid.position.y = base + H + (k - 0.55) * 0.35; } };
  setOpen(open);
  g.userData = { setOpen, update: () => {} };
  return g;
}

// ============================================================================================== gravestones
// gravestones({ n, seed }) – a small plot of weathered stones: arch, cross, obelisk, ledger, leaning, broken. Origin: centre of the plot on y=0; rows along x.
function engrave(text, dates, w = 256, h = 320) {
  const [cv, c] = newCanvas(w, h); c.clearRect(0, 0, w, h); c.textAlign = 'center'; c.fillStyle = '#000';
  c.font = '800 34px Inter, sans-serif'; c.fillText(text, w / 2, h * 0.34); c.font = '600 22px Inter, sans-serif'; c.fillText(dates, w / 2, h * 0.5);
  c.fillRect(w * 0.34, h * 0.6, w * 0.32, 4);
  return cv;
}
export function gravestones({ n = 7, seed = 3, moss = true } = {}) {
  const g = new THREE.Group(), r = rng(seed * 41 + 7);
  const st = (k) => surface(k && moss ? 'mossStone' : 'stone', { color: 0x8a867c, dark: 0x3a3834, moss: 0x3f5a28, repeat: [1, 1], seed: Math.floor(r() * 90), size: 256 });
  const names = [['BELOVED', '1931 – 1987'], ['AT REST', '1902 – 1958'], ['ANNA', '1966 – 1999'], ['REMEMBERED', '1944 – 2003'], ['SLEEPS', '1889 – 1930'], ['FORGIVEN', '1975 – 2001'], ['WAITING', '1952 – 1990']];
  const kinds = ['arch', 'cross', 'obelisk', 'arch', 'ledger', 'broken', 'arch'];
  for (let i = 0; i < n; i++) {
    const kind = kinds[i % kinds.length], mt = st(r() < 0.6), s = new THREE.Group();
    const x = ((i % 4) - 1.5) * 0.75 + (r() - 0.5) * 0.25, z = Math.floor(i / 4) * -0.8 + (r() - 0.5) * 0.3;
    s.position.set(x, 0, z); s.rotation.y = (r() - 0.5) * 0.35; s.rotation.z = (r() - 0.5) * 0.12;
    const wst = 0.5 + r() * 0.15, hst = 0.8 + r() * 0.3;
    if (kind === 'arch') {
      const sp = new THREE.Shape(); sp.moveTo(-wst / 2, 0); sp.lineTo(wst / 2, 0); sp.lineTo(wst / 2, hst - wst / 2); sp.absarc(0, hst - wst / 2, wst / 2, 0, Math.PI, false); sp.lineTo(-wst / 2, 0);
      const m = new THREE.Mesh(displace(new THREE.ExtrudeGeometry(sp, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 3, curveSegments: 16 }), 0.008, 5, i + 1), mt); m.position.set(0, 0.12, -0.05); m.castShadow = m.receiveShadow = true; s.add(m);
      add(s, box(wst + 0.16, 0.14, 0.34), mt, [0, 0.07, 0.0]);
      const et = new THREE.Mesh(new THREE.PlaneGeometry(wst * 0.82, wst * 0.82 * 1.25), new THREE.MeshStandardMaterial({ alphaMap: ctex(engrave(...names[i % names.length])), color: 0x15130f, transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); et.position.set(0, 0.12 + hst * 0.55, 0.0705 + 0.015); s.add(et);
    } else if (kind === 'cross') {
      add(s, box(0.7, 0.14, 0.4), mt, [0, 0.07, 0]); add(s, box(0.34, 0.5, 0.3), mt, [0, 0.39, 0]); const v = add(s, box(0.14, 1.05, 0.1), mt, [0, 1.1, 0]); add(s, box(0.55, 0.14, 0.1), mt, [0, 1.35, 0]); v.rotation.z = 0.02;
    } else if (kind === 'obelisk') {
      add(s, box(0.6, 0.16, 0.6), mt, [0, 0.08, 0]); add(s, box(0.46, 0.3, 0.46), mt, [0, 0.31, 0]); add(s, cyl(0.12, 0.2, 1.1, 4), mt, [0, 1.0, 0], [0, Math.PI / 4, 0]); add(s, cone(0.17, 0.2, 4), mt, [0, 1.64, 0], [0, Math.PI / 4, 0]);
    } else if (kind === 'ledger') {
      add(s, box(0.8, 0.1, 1.5), mt, [0, 0.05, 0.5]); add(s, box(0.6, 0.1, 1.3), mt, [0, 0.14, 0.5]); add(s, box(0.5, 0.5, 0.1), mt, [0, 0.25, -0.2], [0.0, 0, 0]);
    } else {  // broken: jagged top
      const sp = new THREE.Shape(); sp.moveTo(-wst / 2, 0); sp.lineTo(wst / 2, 0); sp.lineTo(wst / 2, hst * 0.6); sp.lineTo(wst * 0.2, hst * 0.78); sp.lineTo(wst * 0.05, hst * 0.62); sp.lineTo(-wst * 0.2, hst * 0.9); sp.lineTo(-wst / 2, hst * 0.5); sp.closePath();
      const m = new THREE.Mesh(displace(new THREE.ExtrudeGeometry(sp, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 }), 0.012, 6, 9), mt); m.position.set(0, 0.12, -0.05); m.castShadow = true; s.add(m); add(s, box(wst + 0.14, 0.14, 0.32), mt, [0, 0.07, 0]);
      add(s, box(0.22, 0.14, 0.12), mt, [0.5, 0.07, 0.4], [0.2, 0.7, 0.3]);                                                                                 // fallen chunk
    }
    g.add(s);
  }
  return g;
}

// ============================================================================================== smile tape
// smileTape({ onWall }) – a roll of tape (printed with a repeating grin) beside a wide grin and two eyes made of tape strips on a plaster panel.
function ribbon(points, width, lift = 0.0015, seed = 1) {
  const r = rng(seed), pos = [], idx = [], uv = [], N = points.length;
  points.forEach((p, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(N - 1, i + 1)], t = new THREE.Vector3().subVectors(b, a).normalize(), side = new THREE.Vector3(-t.y, t.x, 0).normalize();
    const wob = (i === 0 || i === N - 1) ? 0.004 : 0;
    for (const s of [-1, 1]) { const q = p.clone().addScaledVector(side, s * width / 2); q.z += lift + wob * (r() * 0.5 + 0.5) + Math.sin(i * 1.7 + s) * 0.0007; pos.push(q.x, q.y, q.z); uv.push(i / (N - 1), s > 0 ? 1 : 0); } });
  for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function smileTape({ w = 0.9, h = 0.7, seed = 3, wall: withWall = true } = {}) {
  const g = new THREE.Group();
  const wall = withWall && new THREE.Mesh(new THREE.PlaneGeometry(w, h), surface('plaster', { color: 0xa89f8a, dark: 0x4a4436, repeat: [1, 1], seed: 12 })); if (wall) { wall.material.map.repeat.set(1, 1); wall.position.z = 0; wall.receiveShadow = true; g.add(wall); }
  const [cv, c] = newCanvas(512, 32); c.fillStyle = '#d7ca96'; c.fillRect(0, 0, 512, 32); c.fillStyle = 'rgba(40,30,10,0.55)';
  for (let i = 0; i < 8; i++) { const x = 32 + i * 64; c.beginPath(); c.arc(x, 16, 9, 0, 7); c.stroke(); c.fillRect(x - 4, 11, 2.5, 4); c.fillRect(x + 2, 11, 2.5, 4); c.strokeStyle = 'rgba(40,30,10,0.55)'; c.lineWidth = 1.6; c.beginPath(); c.arc(x, 17, 5, 0.2, Math.PI - 0.2); c.stroke(); }
  const tapeM = new THREE.MeshPhysicalMaterial({ map: ctex(cv), color: 0xffffff, roughness: 0.28, clearcoat: 0.6, transparent: true, opacity: 0.94, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const grin = []; for (let i = 0; i <= 40; i++) { const u = i / 40 * 2 - 1; grin.push(new THREE.Vector3(u * 0.32, -0.12 + 0.22 * u * u * 0.9 - 0.1 * (1 - u * u) * 0.0 - 0.0, 0.003)); }
  grin.forEach((p) => { p.y = -0.05 - 0.14 * (1 - Math.pow(Math.abs(p.x / 0.32), 2.2)) + 0.0; p.y = -(0.14 * (1 - Math.pow(p.x / 0.32, 2))) + 0.1; });
  const mouth = new THREE.Mesh(ribbon(grin, 0.036, 0.002, seed), tapeM); mouth.castShadow = true; g.add(mouth);
  for (const s of [-1, 1]) { const eye = []; for (let i = 0; i <= 8; i++) eye.push(new THREE.Vector3(s * 0.16, 0.14 + (i / 8 - 0.5) * 0.17, 0.003)); const em = new THREE.Mesh(ribbon(eye, 0.036, 0.002, seed + s), tapeM); g.add(em); }
  // the roll: a tube of tape lying on its side below, with a tail
  const roll = new THREE.Group(); roll.position.set(0.0, -0.58 + 0.0, 0.1); roll.rotation.x = 0; g.add(roll); roll.position.set(0.26, -0.28, 0.06);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.036, 36, 1, true), tapeM); ring.rotation.x = Math.PI / 2; roll.add(ring);
  const ring2 = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.036, 28, 1, true), mat(0x7a6a40, { rough: 0.6, side: THREE.BackSide })); ring2.rotation.x = Math.PI / 2; roll.add(ring2);
  for (const z of [-0.018, 0.018]) add(roll, new THREE.RingGeometry(0.036, 0.055, 36), tapeM, [0, 0, z]);
  add(roll, tor(0.046, 0.006, 8, 24), mat(0x2a2418, { rough: 0.8 }), [0, 0, 0.0], [0, 0, 0], [1, 1, 0.5]).visible = false;
  const tail = []; for (let i = 0; i <= 12; i++) { const u = i / 12; tail.push(new THREE.Vector3(0.055 + u * 0.12, -0.03 - u * u * 0.12, 0.0)); }
  const tl = new THREE.Mesh(ribbon(tail, 0.036, 0.0, seed + 5), tapeM); tl.rotation.x = Math.PI / 2; tl.rotation.z = 0; tl.position.set(0, 0, 0.018); roll.add(tl);
  return g;
}
