// Open-air night locations for "In This World": the lottery plaza (cage anchor + floodlights) and the clock tower square.
// Shared helpers (openBase / finish / addFigures / beam / stone helpers) are exported for sets/wilds.js (cemetery, forest edge, cornfield).
// Every builder returns { obj, anchors, update(t, cam), stage, post, cams, applyStage } like buildStreet.  1 unit = 1 m, y up, +z toward the main camera side.
import * as THREE from 'three';
import { GRADE, lightCone, halo, fogCards } from '../shaders.js';
import { cobbleMat, S, M, B, wbox, wplane, cylM, sphM, castAll, updatesOf, TAU, rng, shade, decay, groundMat, lightPool, nightSky, sodiumLamp, windowPane, MOON_DIR, flicker } from './kit.js';
import { MAT, townHouse, puddles, scatterPuddles, fence } from './town.js';
import { bareTree, updateFlora, rock } from './flora.js';
import { makeR6, R6_PRESETS } from '../people/r6.js';
import { buildPlazaDay, buildClockSquareDay, STAGE_DAY_OPEN, POST_DAY_OPEN } from './dayLoc.js';

export const STAGE_OPEN = { sky: ['#04060e', '#1d2a45', '#0a1020'], fog: [0x182238, 16, 120], key: 0x9db4ff, keyI: 3.6, hemiI: 0.62, hemiSky: 0x5a70b0, hemiGround: 0x22201a, fillC: 0x4a5a90, fillI: 0.2, rimC: 0xa0c0ff, rimI: 0.7, ground: null, env: 0.1, shadow: { extent: 18, size: 2048 }, keyDir: MOON_DIR };
export const STAGE_PLAZA = { ...STAGE_OPEN, hemiI: 1.0, fillI: 0.4, keyI: 3.0 };
export const STAGE_TOWER = { ...STAGE_OPEN, shadow: { extent: 22, size: 2048 } };
export const POST_OPEN = { ...GRADE.moon, bloom: 1.0, threshold: 0.78, vignette: 0.5, grain: 0.05 };

export function openBase({ groundKind = 'grass', size = 320, cloud = 0.55, ground = true, moonDir = MOON_DIR } = {}) {
  const root = new THREE.Group(), ups = [], sky = nightSky({ moonDir, cloud }); root.add(sky);
  if (ground) { const g = new THREE.Mesh(wplane(size, size, 4, [0, 0]), groundMat(groundKind)); g.position.y = -0.04; g.receiveShadow = true; root.add(g); }
  return { root, ups, sky };
}
export function finish({ root, ups, anchors = {}, cams, stage = STAGE_OPEN, post = POST_OPEN }) {
  castAll(root, true, true);
  const all = updatesOf(root); for (const f of ups) if (!all.includes(f)) all.push(f);
  const update = (t, cam) => { updateFlora(t); for (const u of all) u(t, cam); };
  return { obj: root, anchors, update, stage, post, cams, applyStage: (st) => { if (st) st.keyDir = stage.keyDir ?? MOON_DIR; } };
}
// R6 people for scale: list of { preset:'hero', pos:[x,y,z], ry, act:'frozen', t0 }
export function addFigures(root, ups, list = []) {
  for (const f of list) { const p = makeR6(R6_PRESETS[f.preset ?? 'hero']); p.root.position.set(...f.pos); p.root.rotation.y = f.ry ?? 0; root.add(p.root); ups.push((t) => p.act(f.act ?? 'idle', t + (f.t0 ?? 0))); }
}
// a visible light beam from a point along a direction (cone is built along -y, apex at the origin)
export function beam(root, ups, from, dir, { length = 12, radius = 2.4, k = 0.3, color = 0xdfe8ff, apex = 0.12 } = {}) {
  const c = lightCone({ length, radius, apex, color, intensity: k, dust: 0.8 }), g = new THREE.Group();
  g.position.set(...from); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(...dir).normalize()); g.add(c); root.add(g); ups.push((t) => c.userData.update(t)); return { g, c };
}
const stoneM = (c = 0x6a6e72, d = 0x25272b, o = {}) => S('stone', { color: c, dark: d, size: 256, ...o });
const mossM = (o = {}) => S('mossStone', { size: 256, ...o });
const ironM = (c = 0x2a2d32) => S('rust', { color: c, repeat: [1, 2], size: 128 });
const wetStone = (o) => { const m = S('stone', { size: 512, ...o }).clone(); m.roughness = 0.55; m.userData.shared = true; return m; };

// ================================================================== PLAZA (the Lottery)
export const PLAZA_CAMS = {
  wide: { pos: [-3.6, 1.8, 14.2], target: [0.4, 2.4, -2], fov: 64, keyDist: 26 },
  cage_low: { pos: [5.6, 0.85, 6.4], target: [0, 1.5, 0], fov: 58, keyDist: 20 },
  cage_top: { pos: [-1.5, 6.5, 9.5], target: [0, 0, 0], fov: 58, keyDist: 24 },
  lottery: { pos: [3.6, 1.25, 8.4], target: [6.5, 0.95, 5.3], fov: 54, keyDist: 20 },
  scale: { pos: [-4.2, 1.5, 8.2], target: [0.3, 1.1, 0.4], fov: 56, keyDist: 20 },
  town_hall: { pos: [0.5, 1.6, 8.5], target: [0, 4.2, -24], fov: 58, keyDist: 30 },
};
export function buildPlaza(o = {}) {
  if (o.mood === 'normal') return buildPlazaDay(o);   // market-day version (sets/dayLoc.js)
  const { figures = [], seed = 21 } = o, { root, ups } = openBase({ groundKind: 'dirt' });
  const r = rng(seed), RP = 17;
  // cobbled disc, ring bands, gutter drain
  const cob = cobbleMat({ base: 0x1c1e22, lite: 0x4e5054 }), discG = new THREE.CircleGeometry(RP, 72); { const p = discG.attributes.position, uv = discG.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.55, p.getY(i) / 0.55); }
  const disc = new THREE.Mesh(discG, cob); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.0; disc.receiveShadow = true; root.add(disc);
  { const kerb = new THREE.Mesh(new THREE.TorusGeometry(RP + 0.12, 0.14, 6, 96), stoneM(0x8a8a86, 0x35352f)); kerb.rotation.x = Math.PI / 2; kerb.position.y = 0.05; root.add(kerb); }
  // (no puddle discs on the plaza: they rendered as black holes)
  // ---- the cage plinth: octagonal stone dais with an iron anchor ring and chain eyes (the Warden's cage stands here)
  const dais = new THREE.Group(); root.add(dais);
  const dm = mossM({ color: 0x3c403c, dark: 0x101210, moss: 0.35, repeat: [3, 1] });
  M(dais, new THREE.CylinderGeometry(3.7, 3.9, 0.22, 8), dm, [0, 0.11, 0], [0, Math.PI / 8, 0], { cast: true });
  M(dais, new THREE.CylinderGeometry(3.15, 3.3, 0.25, 8), dm, [0, 0.345, 0], [0, Math.PI / 8, 0], { cast: true });
  M(dais, new THREE.CylinderGeometry(2.7, 2.8, 0.18, 8), stoneM(0x40444a, 0x141518, { repeat: [3, 1] }), [0, 0.56, 0], [0, Math.PI / 8, 0], { cast: true });
  const iron = S('wetMetal', { color: 0x8a9098, size: 128 }), chain = new THREE.Group(); dais.add(chain);
  { const kl = new THREE.SpotLight(0xdfe8ff, 70, 14, 0.26, 0.8, 1.4); kl.position.set(3.6, 3.4, 5.0); kl.target.position.set(0, 0.95, 0); dais.add(kl, kl.target); const kl2 = new THREE.PointLight(0xffc890, 16, 8, 1.6); kl2.position.set(-1.2, 1.5, 2.0); dais.add(kl2); }   // rim + key on the ring and chains
  { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.1, 10, 32), iron); ring.rotation.x = Math.PI / 2; ring.position.y = 0.66; ring.castShadow = true; dais.add(ring);
    { const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.34, 14), iron); hub.position.y = 0.82; hub.castShadow = true; dais.add(hub); const dr = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.06, 10, 28), iron); dr.position.y = 1.14; dr.rotation.y = 0.5; dr.castShadow = true; dais.add(dr); }   // standing anchor hub + D-ring so the cage point reads from low angles
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.9, 0.04, 20), iron); plate.position.y = 0.64; dais.add(plate);
    const links = new THREE.InstancedMesh(new THREE.TorusGeometry(0.1, 0.03, 6, 12), iron, 4 * 14), d = new THREE.Object3D(); let n = 0;
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + TAU / 16, ex = Math.cos(a) * 2.55, ez = Math.sin(a) * 2.55; const eye = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 14), iron); eye.position.set(ex, 0.68, ez); eye.rotation.y = a; dais.add(eye); const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 8), iron); bolt.position.set(ex, 0.65, ez); dais.add(bolt);
      if (k % 2 === 0) for (let i = 0; i < 14; i++) { const u = i / 13, rr = 2.55 + u * 1.5 + (u > 0.5 ? (u - 0.5) * 0.4 : 0), yy = Math.max(0.03, 0.62 - u * 0.62 - Math.sin(u * 3) * 0.02); d.position.set(Math.cos(a) * rr, i < 4 ? 0.62 - u * 0.5 : 0.03 + 0.012 * (i % 2), Math.sin(a) * rr); d.rotation.set(i % 2 ? Math.PI / 2 : 0, -a + (i % 2 ? 0 : Math.PI / 2), 0); d.updateMatrix(); if (n < links.count) links.setMatrixAt(n++, d.matrix); } }
    links.count = n; links.castShadow = true; chain.add(links); }
  // worn paving darker where the cage has stood for years + a stain
  { const st = new THREE.Mesh(new THREE.CircleGeometry(4.6, 40), new THREE.MeshBasicMaterial({ color: 0x050607, transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); st.rotation.x = -Math.PI / 2; st.position.y = 0.02; root.add(st); }
  // ---- floodlight towers (one flickers, one is dead)
  const flood = (ang, rad, mode) => {
    const g = new THREE.Group(), x = Math.cos(ang) * rad, z = Math.sin(ang) * rad; g.position.set(x, 0, z); root.add(g);
    const H = 9.2, tm = ironM(0x2c3036);
    M(g, new THREE.CylinderGeometry(0.2, 0.3, 0.7, 8), stoneM(0x777770, 0x333330), [0, 0.35, 0], [0, 0, 0], { cast: true });
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const leg = M(g, new THREE.CylinderGeometry(0.035, 0.05, H, 5), tm, [sx * 0.12, H / 2, sz * 0.12], [sz * 0.012, 0, -sx * 0.012], { cast: true }); }
    for (let i = 0; i < 9; i++) { const y = 0.9 + i * 0.95; B(g, [0.3, 0.025, 0.025], [0, y, 0.12], tm, { tile: 1, cast: false }); B(g, [0.3, 0.025, 0.025], [0, y + 0.45, -0.12], tm, { tile: 1, cast: false }); B(g, [0.025, 0.025, 0.3], [0.12, y + 0.2, 0], tm, { tile: 1, cast: false }); B(g, [0.025, 0.025, 0.3], [-0.12, y + 0.65, 0], tm, { tile: 1, cast: false }); }
    const head = new THREE.Group(); head.position.set(0, H + 0.25, 0); g.add(head); head.lookAt(0, 0.4, 0);   // Object3D.lookAt points +z at the (world) target, the lamp panel faces +z
    B(head, [1.7, 0.95, 0.35], [0, 0, 0], tm, { tile: 1 }); B(head, [1.9, 0.07, 0.5], [0, 0.53, 0.05], tm, { tile: 1 });
    const lampM = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xfff0d2, emissiveIntensity: mode === 'dead' ? 0.0 : 0.9, toneMapped: false });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const e = new THREE.Mesh(new THREE.CircleGeometry(0.2, 14), lampM); e.position.set(-0.55 + i * 0.55, -0.22 + j * 0.44, 0.19); head.add(e); }
    const target = new THREE.Vector3(0, 0.4, 0), from = new THREE.Vector3(x, H + 0.25, z), dir = target.clone().sub(from).normalize();
    let sp = null, h = null, bm = null;
    if (mode !== 'dead') {
      sp = new THREE.SpotLight(0xfff0d8, 170, 46, 0.62, 0.8, 1.5); sp.position.copy(from).addScaledVector(dir, 0.6); sp.target.position.copy(target); root.add(sp, sp.target);
      h = halo(0xfff0d0, 2.0, 0.4); h.position.set(0, 0, 0.35); head.add(h);
      bm = beam(root, ups, from.clone().addScaledVector(dir, 0.5).toArray(), dir.toArray(), { length: from.distanceTo(target) + 1, radius: 3.4, k: 0.2, color: 0xfff0dc });
    }
    ups.push((t) => { const f = mode === 'flicker' ? flicker(t, { seed: 7, rate: 9, depth: 0.35, drop: 0.2, dropRate: 4, dropLen: 0.5 }) : mode === 'dead' ? 0 : flicker(t, { seed: ang * 3, rate: 3, depth: 0.04 });
      lampM.emissiveIntensity = 0.9 * f; if (sp) sp.intensity = 170 * f; if (h) h.material.opacity = 0.3 + 0.5 * f; if (bm) bm.c.material.uniforms.uK.value = 0.2 * f; });
    return g;
  };
  flood(Math.PI * 0.25, 12.5, 'on'); flood(Math.PI * 0.75, 12.5, 'flicker'); flood(Math.PI * 1.25, 12.5, 'on'); flood(Math.PI * 1.75, 12.5, 'dead');
  // ---- town hall (north) + ring of houses
  const hall = townHouse({ w: 22, d: 11, floors: 3, fh: 3.2, seed: 5, kind: 'brick', color: 0x7a4c3e, lit: ['1-1', '1-3', '2-2', '0-1', '0-4'], shutters: false, chimney: false, steps: true, doorC: 0x2a1c18 }); hall.position.set(0, 0, -22); root.add(hall); ups.push(hall.userData.update);
  for (const [a, s] of [[-0.55, 11], [-0.25, 13], [0.25, 15], [0.55, 17], [2.5, 19], [3.0, 21], [3.5, 23], [-2.7, 25]]) { const rad = 29 + (s % 3) * 2, x = Math.sin(a) * rad, z = -Math.cos(a) * rad; if (z < -20 && Math.abs(x) < 14) continue; const hh = townHouse({ w: 9 + (s % 4), d: 9, floors: 2 + (s % 2), seed: s, kind: ['brick', 'siding', 'stucco'][s % 3], color: [0x6b7a78, 0x7a3f35, 0x8c8470, 0x5b6a80][s % 4], roofC: 0x2a3036, lit: s % 4 === 1 ? ['1-1'] : [], shutters: s % 2 === 0, chimney: s % 2 === 1 }); hh.position.set(x, 0, z); hh.rotation.y = Math.atan2(-x, -z); root.add(hh); ups.push(hh.userData.update); }
  // ---- the lottery table, notice board, benches, lamps, trees
  { const g = new THREE.Group(); g.position.set(6.4, 0, 5.4); g.rotation.y = -0.5; root.add(g); const wd = S('wood', { color: 0x4a3626, dark: 0x120c08, size: 128 });
    B(g, [1.4, 0.06, 0.8], [0, 0.78, 0], wd, { tile: 1 }); for (const sx of [-0.6, 0.6]) for (const sz of [-0.32, 0.32]) B(g, [0.06, 0.78, 0.06], [sx, 0.39, sz], wd, { tile: 1 });
    B(g, [0.34, 0.3, 0.34], [-0.1, 0.96, 0.02], new THREE.MeshStandardMaterial({ color: 0x0a0907, roughness: 0.45 }), { tile: 1 }); B(g, [0.36, 0.03, 0.36], [-0.1, 1.125, 0.02], new THREE.MeshStandardMaterial({ color: 0x0a0907, roughness: 0.45 }), { tile: 1 });
    const pm = new THREE.MeshStandardMaterial({ color: 0xcfc7b0, roughness: 0.9 });
    for (let i = 0; i < 18; i++) { const sl = M(g, new THREE.PlaneGeometry(0.07, 0.1), pm, [0.1 + (r() - 0.5) * 1.0, 0.812 + i * 0.0005, (r() - 0.5) * 0.6], [-Math.PI / 2, 0, r() * TAU]); sl.castShadow = false; }
    const lam = new THREE.Group(); lam.position.set(0.5, 0.81, 0.1); g.add(lam); cylM(lam, 0.07, 0.08, 0.2, 10, ironM(0x1c1e22), [0, 0.1, 0], {}); const gl = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffb060, emissiveIntensity: 3, toneMapped: false }); cylM(lam, 0.055, 0.055, 0.13, 8, gl, [0, 0.11, 0], { cast: false });
    const ll = new THREE.PointLight(0xffa850, 5, 6, 1.6); ll.position.set(0.5, 1.15, 0.1); g.add(ll); const hh = halo(0xffb060, 0.9, 0.8); hh.position.set(0.5, 1.0, 0.1); g.add(hh); ups.push((t) => { const f = flicker(t, { seed: 11, rate: 8, depth: 0.2, drop: 0.05, dropRate: 3, dropLen: 0.2 }); ll.intensity = 5 * f; gl.emissiveIntensity = 3 * f; });
    for (const sx of [-1.1, 1.1]) B(g, [0.04, 1.1, 0.04], [sx, 0.55, -0.7], wd, { tile: 1 }); }
  { const g = new THREE.Group(); g.position.set(-9.5, 0, 9.2); g.rotation.y = 0.6; root.add(g); const wd = S('rottenWood', { color: 0x3a2d22, dark: 0x120c08, size: 128 });
    B(g, [0.12, 2.3, 0.12], [-1.0, 1.15, 0], wd, { tile: 1 }); B(g, [0.12, 2.3, 0.12], [1.0, 1.15, 0], wd, { tile: 1 }); B(g, [2.3, 1.2, 0.07], [0, 1.5, 0], wd, { tile: 1 }); B(g, [2.5, 0.12, 0.2], [0, 2.3, 0.0], wd, { tile: 1 });
    const rr = rng(4); for (let i = 0; i < 9; i++) { const pm = new THREE.MeshStandardMaterial({ color: shade(0xcfc7b0, 0.6 + rr() * 0.4), roughness: 0.95 }); M(g, new THREE.PlaneGeometry(0.28 + rr() * 0.15, 0.36 + rr() * 0.2), pm, [-0.85 + (i % 3) * 0.85 + (rr() - 0.5) * 0.15, 1.15 + Math.floor(i / 3) * 0.4, 0.04 + i * 0.0006], [0, 0, (rr() - 0.5) * 0.3]); } }
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.35, g = new THREE.Group(); g.position.set(Math.cos(a) * 15.2, 0, Math.sin(a) * 15.2); g.rotation.y = -a + Math.PI / 2; root.add(g); const wd = S('wood', { color: 0x4a3626, dark: 0x120c08, size: 128 });
    B(g, [1.6, 0.06, 0.45], [0, 0.45, 0], wd, { tile: 1 }); B(g, [1.6, 0.4, 0.05], [0, 0.78, -0.2], wd, { tile: 1 }); for (const sx of [-0.7, 0.7]) B(g, [0.06, 0.45, 0.4], [sx, 0.22, 0], ironM(), { tile: 1 }); if (k % 3 === 1) g.rotation.z = 0.0; }
  for (const [x, z, sd] of [[-13.8, -7, 3], [14.5, -6, 4], [-15.5, 6, 6]]) { const t = bareTree({ h: 8.5 + sd, seed: sd + 20, spread: 0.7 }); t.position.set(x, 0, z); root.add(t); }
  for (const [ang, sd] of [[Math.PI * 0.5 + 0.55, 31], [Math.PI * 1.5, 33], [0.35, 35], [Math.PI - 0.5, 37]]) { const l = sodiumLamp({ h: 5.2, arm: 1.2, dir: ang + Math.PI, seed: sd, light: sd === 31 ? 38 : 0, radius: 3 }); l.position.set(Math.cos(ang) * 16.3, 0, Math.sin(ang) * 16.3); l.rotation.y = 0; root.add(l); l.userData.seed = sd; }
  const fogs = fogCards({ count: 20, area: [60, 60], y: [0.2, 1.4], size: 10, opacity: 0.14, color: 0x5a6d90, speed: 0.25, seed: 3 }); root.add(fogs); ups.push((t, cam) => fogs.userData.update(t, cam));
  addFigures(root, ups, figures);
  return finish({ root, ups, anchors: { cage: { pos: [0, 0.65, 0], radius: 2.55, note: 'octagonal dais top y=0.65, iron anchor ring at the centre, 8 chain eyes on a 2.55 m radius' }, lotteryTable: [6.4, 0.8, 5.4], floodlights: 4 }, cams: PLAZA_CAMS, stage: STAGE_PLAZA });
}

// ================================================================== CLOCK TOWER SQUARE
export const TOWER_CAMS = {
  up: { pos: [1.5, 1.3, 7.0], target: [0, 17.5, -14], fov: 72, keyDist: 30 },
  square: { pos: [-3.5, 1.7, 22.5], target: [1.0, 8.0, -10], fov: 62, keyDist: 32 },
  face: { pos: [5.5, 8.4, 6.5], target: [0, 15.8, -10.6], fov: 40, keyDist: 30 },
  fountain: { pos: [-3.2, 1.3, 11.5], target: [0.6, 2.2, 0.5], fov: 60, keyDist: 24 },
};
export function dialTex(sz = 256) {
  const c = document.createElement('canvas'); c.width = c.height = sz; const g = c.getContext('2d'), R = sz / 2;
  const gr = g.createRadialGradient(R, R, 0, R, R, R); gr.addColorStop(0, '#f2dfae'); gr.addColorStop(0.8, '#d6bd86'); gr.addColorStop(1, '#8a6c3c'); g.fillStyle = gr; g.fillRect(0, 0, sz, sz);
  g.strokeStyle = '#1a1208'; g.lineWidth = 7; g.beginPath(); g.arc(R, R, R - 8, 0, TAU); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(R, R, R * 0.74, 0, TAU); g.stroke();
  g.fillStyle = '#1a1208'; g.font = `bold ${sz * 0.1}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const rom = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU - Math.PI / 2; g.save(); g.translate(R + Math.cos(a) * R * 0.6, R + Math.sin(a) * R * 0.6); g.rotate(a + Math.PI / 2); g.fillText(rom[i], 0, 0); g.restore(); }
  for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; g.lineWidth = i % 5 ? 1.2 : 3; g.beginPath(); g.moveTo(R + Math.cos(a) * R * 0.84, R + Math.sin(a) * R * 0.84); g.lineTo(R + Math.cos(a) * R * 0.9, R + Math.sin(a) * R * 0.9); g.stroke(); }
  const n = g.getImageData(0, 0, sz, sz); for (let i = 0; i < sz * sz; i++) { const k = 0.82 + 0.18 * (Math.sin(i * 12.9898) * 43758.5453 % 1); n.data[i * 4] *= k; n.data[i * 4 + 1] *= k * 0.97; n.data[i * 4 + 2] *= k * 0.9; } g.putImageData(n, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function buildClockSquare(o = {}) {
  if (o.mood === 'normal') return buildClockSquareDay(o);   // bright-morning version (sets/dayLoc.js)
  const { figures = [], seed = 41, clock = 3 * 3600 } = o, { root, ups } = openBase({ groundKind: 'gravel' });
  const r = rng(seed);
  // square: wet cobbles, kerb ring, steps up to the tower base
  const cob = wetStone({ color: 0x5a5d62, dark: 0x1b1c1f, repeat: [30, 30] });
  const sq = new THREE.Mesh(new THREE.PlaneGeometry(52, 46), cob); sq.rotation.x = -Math.PI / 2; sq.position.set(0, 0, 4); sq.receiveShadow = true; root.add(sq);
  { const m = stoneM(0x777973, 0x2c2d2b, { repeat: [1, 1] }); for (const [w, d, x, z] of [[52, 0.4, 0, 27.2], [0.4, 46, 26.2, 4], [0.4, 46, -26.2, 4]]) B(root, [w, 0.16, d], [x, 0.04, z], m, { tile: 2 }); }
  root.add(puddles(scatterPuddles([-22, -6, 22, 24], 26, seed, 0.8, 3.2), 0.025));
  // ---- the tower: footing, shaft with string courses and buttresses, clock stage, belfry with a brass bell, pyramid spire
  const T = new THREE.Group(); T.position.set(0, 0, -14); root.add(T);
  const brick = MAT.brick(0x6d5448, 0x2a1d17), stone = S('concrete', { color: 0x8a8a84, dark: 0x3a3a36, size: 256 }), slate = S('stone', { color: 0x5a6878, dark: 0x1e242c, size: 256, repeat: [3, 3] });
  for (const [w, h, y] of [[9.4, 0.4, 0.2], [8.6, 0.4, 0.6], [7.8, 0.4, 1.0]]) B(T, [w, h, w], [0, y, 0], stone, { tile: 2 });
  B(T, [7.0, 15.5, 7.0], [0, 9.4, 0], brick, { tile: 3 });
  for (let i = 0; i < 4; i++) { B(T, [7.5, 0.22, 7.5], [0, 3.8 + i * 3.6, 0], stone, { tile: 2, cast: false }); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { B(T, [0.9, 6.5, 0.9], [sx * 3.65, 4.1, sz * 3.65], stone, { tile: 2 }); B(T, [0.7, 0.5, 0.7], [sx * 3.65, 7.5, sz * 3.65], stone, { tile: 2 }); }
  // narrow lancet windows (one lit, one boarded)
  for (const [y, side, lit] of [[5.0, 0, 0], [8.2, 0, 1], [11.4, 0, 0]]) for (const s of [0, 1, 2, 3]) { const g = new THREE.Group(); g.rotation.y = s * Math.PI / 2; g.position.y = y; T.add(g); B(g, [0.9, 1.9, 0.14], [0, 0, 3.5], stone, { tile: 1, cast: false }); const wm = new THREE.MeshStandardMaterial({ color: 0x05070b, roughness: 0.15, metalness: 0.4, emissive: lit && s === 0 ? 0xffa850 : 0x000000, emissiveIntensity: lit && s === 0 ? 1.4 : 0 }); M(g, new THREE.PlaneGeometry(0.6, 1.6), wm, [0, 0, 3.58]); const arch = new THREE.Mesh(new THREE.CircleGeometry(0.3, 14, 0, Math.PI), wm); arch.position.set(0, 0.8, 3.58); g.add(arch); }
  // clock stage
  const CY = 17.4, CW = 7.4;
  B(T, [CW, 4.2, CW], [0, CY + 0.2, 0], brick, { tile: 3 }); B(T, [CW + 0.7, 0.35, CW + 0.7], [0, CY - 2.05, 0], stone, { tile: 2 }); B(T, [CW + 0.7, 0.35, CW + 0.7], [0, CY + 2.45, 0], stone, { tile: 2 });
  const dial = dialTex(), dialM = new THREE.MeshStandardMaterial({ map: dial, emissiveMap: dial, emissive: 0xd8a868, emissiveIntensity: 0.62, roughness: 0.6, toneMapped: false }), hands = [];
  for (let s = 0; s < 4; s++) { const g = new THREE.Group(); g.rotation.y = s * Math.PI / 2; g.position.y = CY + 0.2; T.add(g);
    B(g, [4.9, 4.9, 0.18], [0, 0, CW / 2 + 0.03], stone, { tile: 2 }); const d = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48), dialM); d.position.set(0, 0, CW / 2 + 0.13); g.add(d);
    const bz = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.09, 6, 48), S('brass', { color: 0x8a6a30, size: 128 })); bz.position.set(0, 0, CW / 2 + 0.15); g.add(bz);
    const hm = new THREE.MeshStandardMaterial({ color: 0x0c0a08, roughness: 0.5, metalness: 0.6 }), mh = new THREE.Group(), hh = new THREE.Group(), sh = new THREE.Group(); for (const q of [mh, hh, sh]) { q.position.set(0, 0, CW / 2 + 0.18); g.add(q); }
    const mk = (grp, len, w, z, m) => { const bar = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.03), m); bar.position.set(0, len * 0.42, z); grp.add(bar); const tip = new THREE.Mesh(new THREE.ConeGeometry(w * 1.1, w * 4, 3), m); tip.position.set(0, len * 0.42 + len / 2 + w * 2, z); grp.add(tip); };
    mk(mh, 1.7, 0.1, 0.0, hm); mk(hh, 1.15, 0.15, 0.02, hm); const rm = new THREE.MeshBasicMaterial({ color: 0xa01810, toneMapped: false }); const sb = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.9, 0.01), rm); sb.position.set(0, 0.5, 0.04); sh.add(sb); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), hm); hub.rotation.x = Math.PI / 2; hub.position.z = CW / 2 + 0.2; g.add(hub);
    hands.push({ mh, hh, sh }); }
  const setClock = (secs) => { const s = Math.floor(secs), m = s / 60, h = m / 60; for (const q of hands) { q.sh.rotation.z = -(s % 60) / 60 * TAU; q.mh.rotation.z = -(m % 60) / 60 * TAU; q.hh.rotation.z = -(h % 12) / 12 * TAU; } };
  ups.push((t) => setClock(clock + t));
  // belfry: open arches, brass bell, louvres
  const BY = CY + 4.6;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(T, [1.0, 3.6, 1.0], [sx * 2.9, BY, sz * 2.9], stone, { tile: 2 });
  B(T, [7.4, 0.4, 7.4], [0, BY - 1.8, 0], stone, { tile: 2 }); B(T, [7.4, 0.4, 7.4], [0, BY + 1.8, 0], stone, { tile: 2 });
  { const bell = new THREE.Group(); bell.position.set(0, BY + 1.3, 0); T.add(bell); const prof = [[0.05, 0], [0.5, -0.1], [0.62, -0.5], [0.85, -1.05], [0.95, -1.3], [0.8, -1.35], [0.78, -1.2], [0.55, -0.7], [0.4, -0.35], [0.05, -0.2]].map((p) => new THREE.Vector2(p[0], p[1])); const bm = new THREE.Mesh(new THREE.LatheGeometry(prof, 20), S('brass', { color: 0x9a7634, size: 256 })); bm.castShadow = true; bell.add(bm); B(bell, [0.12, 0.6, 2.6], [0, 0.2, 0], ironM(), { tile: 1, cast: false });
    ups.push((t) => { bell.rotation.x = Math.sin(t * 0.7) * 0.02; }); }
  // pyramid spire + vane
  { const sp = new THREE.Mesh(new THREE.ConeGeometry(5.6, 8.0, 4), slate); sp.rotation.y = Math.PI / 4; sp.position.set(0, BY + 2.0 + 4.0, 0); sp.castShadow = true; T.add(sp);
    cylM(T, 0.04, 0.05, 2.6, 6, ironM(), [0, BY + 10.8, 0], {}); const vane = new THREE.Group(); vane.position.set(0, BY + 11.6, 0); T.add(vane); B(vane, [1.2, 0.05, 0.05], [0.0, 0, 0], ironM(), { tile: 1 }); const ar = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.4, 4), ironM()); ar.rotation.z = -Math.PI / 2; ar.position.x = 0.7; vane.add(ar); ups.push((t) => { vane.rotation.y = 0.9 + Math.sin(t * 0.4) * 0.5; }); }
  // door at the base (iron-banded, shut) + steps
  B(T, [2.2, 3.1, 0.3], [0, 1.55, 3.55], stone, { tile: 1 }); B(T, [1.6, 2.6, 0.18], [0, 1.3, 3.62], S('rottenWood', { color: 0x3a2c20, dark: 0x120c08, size: 256 }), { tile: 1 }); for (const y of [0.5, 1.2, 1.9]) B(T, [1.6, 0.08, 0.2], [0, y, 3.75], ironM(), { tile: 1, cast: false });
  for (let i = 0; i < 3; i++) B(T, [3.2 + i * 0.5, 0.17, 0.5], [0, 0.085 + 0 * i, 4.3 + (2 - i) * 0.45 - 0.6 + 0.9], stone, { tile: 1 });
  // the face lights the square: warm real light on the south dial, haze halo
  { const l = new THREE.PointLight(0xffc880, 110, 36, 1.5); l.position.set(0, CY + 0.3, 6.5); T.add(l); const h = halo(0xffc888, 8, 0.4); h.position.set(0, CY + 0.2, CW / 2 + 0.8); T.add(h); ups.push((t) => { const f = flicker(t, { seed: 5, rate: 4, depth: 0.06, drop: 0.015, dropRate: 2, dropLen: 0.2 }); l.intensity = 110 * f; h.material.opacity = 0.35 + 0.65 * f; }); }
  // ---- fountain (dry, algae-black basin, dead statue plinth)
  { const f = new THREE.Group(); f.position.set(0, 0, 3.5); root.add(f); const fm = mossM({ color: 0x66695f, dark: 0x1e201c, moss: 0.4 });
    M(f, new THREE.CylinderGeometry(3.0, 3.1, 0.7, 20), fm, [0, 0.35, 0], [0, 0, 0], { cast: true }); const inner = new THREE.Mesh(new THREE.CircleGeometry(2.55, 28), new THREE.MeshStandardMaterial({ color: 0x050709, roughness: 0.05, metalness: 0.3 })); inner.rotation.x = -Math.PI / 2; inner.position.y = 0.62; f.add(inner);
    M(f, new THREE.CylinderGeometry(0.45, 0.6, 1.8, 10), fm, [0, 1.2, 0], [0, 0, 0], { cast: true }); M(f, new THREE.CylinderGeometry(1.1, 0.5, 0.35, 12), fm, [0, 2.2, 0], [0, 0, 0], { cast: true }); M(f, new THREE.CylinderGeometry(0.2, 0.3, 1.2, 8), fm, [0, 2.85, 0], [0, 0, 0], { cast: true }); sphM(f, 0.32, fm, [0, 3.65, 0], { cast: true });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.17, 8, 28), fm); rim.rotation.x = Math.PI / 2; rim.position.y = 0.72; rim.castShadow = true; f.add(rim); for (let i = 0; i < 7; i++) { const a = r() * TAU, rr = 2.3 + r() * 0.5; const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.12 + r() * 0.1, 7), new THREE.MeshStandardMaterial({ color: 0x3a2c14, roughness: 1 })); leaf.rotation.x = -Math.PI / 2; leaf.position.set(Math.cos(a) * rr, 0.63, Math.sin(a) * rr); f.add(leaf); } }
  // ---- shops and houses framing the square (west, east, south corners)
  const around = [[-30, -6, 1.5707, 11], [-30, 8, 1.5707, 13], [-30, 22, 1.5707, 17], [30, -4, -1.5707, 19], [30, 10, -1.5707, 23], [30, 24, -1.5707, 29], [-16, -22, 0, 31], [16, -22, 0, 37], [-26, -18, 0.8, 41], [26, -18, -0.8, 43]];
  for (const [x, z, ry, s] of around) { const hh = townHouse({ w: 10 + (s % 3), d: 9, floors: 2 + (s % 2), fh: 3.0, seed: s, kind: ['brick', 'stucco', 'brick', 'siding'][s % 4], color: [0x7a4a3c, 0x6a665a, 0x6b4d44, 0x5b6a80][s % 4], roofC: 0x2a3036, lit: s % 4 === 1 ? ['1-1'] : s % 5 === 0 ? ['0-0'] : [], tv: s % 7 === 3 ? ['1-0'] : [], shutters: s % 2 === 0, chimney: s % 2 === 1, number: s }); hh.position.set(x, 0, z); hh.rotation.y = ry; root.add(hh); ups.push(hh.userData.update); }
  // street furniture: lamps (two with real light), benches, a newspaper stand, bins
  for (const [x, z, sd, L] of [[-12, 12, 51, 30], [12, 12, 52, 0], [-12, -6, 53, 0], [12, -6, 54, 30], [0, 22, 55, 0]]) { const l = sodiumLamp({ h: 5.2, arm: 1.1, dir: x < 0 ? -1.57 : 1.57, seed: sd, light: L, radius: 3 }); l.position.set(x, 0, z); l.userData.seed = sd; root.add(l); }
  for (const [x, z, ry] of [[-6, 9, 0.3], [6.5, 8.5, -0.4], [-8.5, 0, 1.4], [9, -1, -1.4]]) { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g); const wd = S('wood', { color: 0x4a3626, dark: 0x120c08, size: 128 }); B(g, [1.7, 0.06, 0.48], [0, 0.46, 0], wd, { tile: 1 }); B(g, [1.7, 0.42, 0.05], [0, 0.78, -0.22], wd, { tile: 1 }); for (const sx of [-0.75, 0.75]) B(g, [0.06, 0.46, 0.44], [sx, 0.23, 0], ironM(), { tile: 1 }); }
  for (const [x, z, sd] of [[-20, 18, 6], [20, 19, 7], [-14, -9, 8]]) { const t = bareTree({ h: 9 + sd * 0.4, seed: sd + 40, spread: 0.65 }); t.position.set(x, 0, z); root.add(t); }
  { const g = new THREE.Group(); g.position.set(10.5, 0, 14); root.add(g); B(g, [0.7, 1.3, 0.5], [0, 0.65, 0], S('rust', { color: 0x5a1c18, size: 128, repeat: [1, 1] }), { tile: 1 }); B(g, [0.62, 0.35, 0.02], [0, 1.0, 0.26], new THREE.MeshStandardMaterial({ color: 0xcfc7b0, roughness: 0.9 }), { tile: 1, cast: false }); }
  const fogs = fogCards({ count: 22, area: [70, 60], y: [0.3, 2.0], size: 11, opacity: 0.15, color: 0x5a6d90, speed: 0.25, seed: 9 }); fogs.position.set(0, 0, 4); root.add(fogs); ups.push((t, cam) => fogs.userData.update(t, cam));
  addFigures(root, ups, figures);
  return finish({ root, ups, anchors: { tower: [0, 0, -14], clockFace: [0, CY + 0.2, -14 + CW / 2], doorway: [0, 0, -10.2], fountain: [0, 0, 3.5] }, cams: TOWER_CAMS, stage: STAGE_TOWER });
}
