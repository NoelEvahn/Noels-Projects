// FX demo scene: every effect module in fx/ in one wet alley, so an episode builder can see what each one looks like and how it is wired.
//   rain (+ ripples), lightning (sky flash + a flash light + the window pane), breath vapour on an R6 hero, a lamp with moths and a dust beam,
//   a brazier with embers + flicker, and a shadowCaster putting a looming silhouette on the brick wall behind the hero.
// buildFxDemo() -> { obj, update(t, cam), cams, stage, post, anchors }.  Everything is a closed-form function of t.
import * as THREE from 'three';
import { GRADE, halo, fogCards } from '../shaders.js';
import { S, B, M, cylM, sphM, castAll, updatesOf, TAU, groundMat, nightSky, sodiumLamp, lightPool, MOON_DIR } from '../sets/kit.js';
import { MAT, puddles } from '../sets/town.js';
import { STAGE_OPEN } from '../sets/locations.js';
import { makeR6, R6_PRESETS } from '../people/r6.js';
import { rain } from './rain.js';
import { lightning } from './lightning.js';
import { breathVapour } from './vapour.js';
import { dustMotes } from './dust.js';
import { embers } from './embers.js';
import { flicker } from './flicker.js';
import { shadowCaster } from './shadowCaster.js';

export const FX_STAGE = { ...STAGE_OPEN, hemiI: 0.35, keyI: 1.0, fillI: 0.2, fog: [0x16203a, 8, 60], shadow: { extent: 10, size: 2048 } };
export const FX_POST = { ...GRADE.moon, bloom: 1.05, threshold: 0.75, vignette: 0.55, grain: 0.06 };
export const FX_CAMS = {
  alley: { pos: [0.2, 1.55, 7.4], target: [-0.1, 1.7, -1.5], fov: 62, keyDist: 14 },
  closeup: { pos: [-0.5, 1.7, 2.6], target: [-1.2, 1.55, -1.2], fov: 46, keyDist: 14 },
};
export function buildFxDemo({ hero = true, shadow = 'stalk', seed = 5 } = {}) {
  const root = new THREE.Group(), ups = [];
  const sky = nightSky({ moonDir: MOON_DIR, cloud: 0.7 }); root.add(sky);
  // ground: wet cobbles, a few puddles; back wall: old brick with a window
  const g = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), S('stone', { color: 0x484b50, dark: 0x16171a, size: 512, repeat: [30, 30] })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; root.add(g);
  root.add(puddles([{ x: -0.3, z: 1.4, rx: 1.3, rz: 0.7 }, { x: 2.6, z: 0.4, rx: 0.9, rz: 0.5 }, { x: -3.0, z: 2.6, rx: 1.0, rz: 0.6 }], 0.03));
  const brick = MAT.brick(0xa47c64, 0x3a2418);
  B(root, [16, 6, 0.5], [0, 3, -3.45], brick, { tile: 3 });
  B(root, [1.5, 1.7, 0.3], [-3.6, 2.0, -3.15], S('wood', { color: 0x3a2a1c, dark: 0x100a06, size: 128 }), { tile: 1, cast: false });   // window frame
  const paneM = new THREE.MeshStandardMaterial({ color: 0x0a0e18, roughness: 0.05, metalness: 0.4, emissive: 0xaec4ff, emissiveIntensity: 0 });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.4), paneM); pane.position.set(-3.6, 2.0, -2.99); root.add(pane);
  for (const [w, h, x, y] of [[0.05, 1.4, 0, 0], [1.2, 0.05, 0, 0.1]]) B(root, [w, h, 0.04], [-3.6 + x, 2.0 + y, -2.97], S('wood', { color: 0x3a2a1c, dark: 0x100a06, size: 64 }), { tile: 1, cast: false });
  // lightning: sky flash + a cold flash light on the alley + the window pane
  const L = lightning({ seed, first: 0.35, period: 7, pos: [-8, 18, -40], peak: 3, bolt: true }); root.add(L);
  const flashL = new THREE.PointLight(0xaec4ff, 0, 22, 1.4); flashL.position.set(-1, 4, 2); root.add(flashL); L.userData.attach({ sky, lights: [{ light: flashL, gain: 70, base: 0 }] });
  ups.push((t, cam) => { L.userData.update(t, cam); paneM.emissiveIntensity = 3.5 * L.userData.k(t); });
  // rain with ripples on the cobbles (follows the camera)
  const rn = rain({ area: [14, 14], height: 9, count: 6500, ripples: { rect: [-5, -2.6, 5, 8], y: 0.034, count: 200, size: 0.2, rate: 2.6, opacity: 0.18 }, intensity: 1, opacity: 1.5, width: 0.03, length: 1.3, lamps: [{ pos: [-3.2, 4.6, -1.6], color: 0xffc890, radius: 3.6 }, { pos: [3.6, 1.6, -1.4], color: 0xff8a40, radius: 2.0 }] }); root.add(rn); ups.push((t, cam) => rn.userData.update(t, cam));
  // street lamp with moths, a dust beam and flicker
  const lamp = sodiumLamp({ h: 4.8, arm: 1.2, dir: 1.57, seed: 3, light: 36, radius: 2.6 }); lamp.position.set(-4.4, 0, -1.6); lamp.userData.seed = 3; root.add(lamp);
  const dm = dustMotes({ center: [-3.3, 2.4, -1.6], box: [2.2, 4, 2.2], count: 90, color: 0xffd0a0, beam: { origin: [-3.2, 4.8, -1.6], dir: [0, -1, 0], angle: 0.5, length: 5 }, seed: 3 }); root.add(dm); ups.push((t) => dm.userData.update(t));
  // brazier: barrel, glowing coals, flickering light, rising embers
  { const b = new THREE.Group(); b.position.set(3.6, 0, -1.4); root.add(b); cylM(b, 0.36, 0.3, 0.9, 14, S('rust', { color: 0x4a2e20, size: 128, repeat: [2, 1] }), [0, 0.45, 0], {});
    const coal = new THREE.MeshStandardMaterial({ color: 0x200800, emissive: 0xff5a14, emissiveIntensity: 2.4, toneMapped: false }); const cm = new THREE.Mesh(new THREE.CircleGeometry(0.31, 14), coal); cm.rotation.x = -Math.PI / 2; cm.position.y = 0.88; b.add(cm);
    const fl = new THREE.PointLight(0xff7a30, 14, 9, 1.6); fl.position.set(0, 1.15, 0.1); b.add(fl); const h = halo(0xff8a30, 1.4, 0.8); h.position.set(0, 1.0, 0); b.add(h);
    const em = embers({ area: [0.5, 0.05, 0.5], center: [3.6, 0.9, -1.4], count: 90, height: 3.4, wind: [0.5, 0, -0.1], size: 0.05 }); root.add(em); const pl = lightPool(0xff7a30, 2.4, 0.5, 0.04); pl.position.set(0, 0, 0); b.add(pl);
    ups.push((t) => { const f = flicker(t, { seed: 12, rate: 9, depth: 0.3, drop: 0.04, dropRate: 3, dropLen: 0.15 }); fl.intensity = 14 * f; coal.emissiveIntensity = 2.4 * f; h.material.opacity = 0.45 + 0.55 * f; pl.material.opacity = 0.4 + 0.6 * f; em.userData.update(t); }); }
  // the hero, frozen, breathing visible vapour
  if (hero) { const p = makeR6(R6_PRESETS.hero); p.root.position.set(-0.4, 0, -0.5); p.root.rotation.y = 0.35; root.add(p.root); p.root.traverse((m) => { if (m.isMesh && m.material) { const dim = (q) => { if (!q || !q.clone || !q.color) return q; const c = q.clone(); c.color.multiplyScalar(0.42); return c; }; m.material = Array.isArray(m.material) ? m.material.map(dim) : dim(m.material); } });
    const v = breathVapour({ origin: [0, -0.06, 0.28], dir: [0, 0.12, 1], period: 2.6, hold: 0.8, size: 0.34 }); p.parts.head.add(v);
    ups.push((t, cam) => { p.act('frozen', t); v.userData.update(t, cam); }); }
  // a looming silhouette cast on the wall (the monster itself is never in the frame)
  { const sc = shadowCaster({ light: [3.6, 0.55, 3.4], target: [0.4, 2.2, -3.15], kind: shadow, dist: 4.4, scale: 1.0, height: 4.4, intensity: 30, decay: 0.6, angle: 0.7, color: 0xffc890, k: 0.5, floorY: -0.9, side: 1, reach: 0.6, soft: 5, shadowSize: 512 }); root.add(sc.obj); ups.push((t) => sc.update(t)); }
  const fogs = fogCards({ count: 14, area: [20, 14], y: [0.2, 1.4], size: 5, opacity: 0.16, color: 0x5a6d90, speed: 0.3, seed: 2 }); fogs.position.set(0, 0, 0); root.add(fogs); ups.push((t, cam) => fogs.userData.update(t, cam));
  castAll(root, true, true);
  const all = updatesOf(root); for (const f of ups) if (!all.includes(f)) all.push(f);
  return { obj: root, update: (t, cam) => { for (const u of all) u(t, cam); }, cams: FX_CAMS, stage: FX_STAGE, post: FX_POST, anchors: { wall: [0, 0, -3.2], brazier: [3.6, 0, -1.4], lamp: [-4.4, 0, -1.6], hero: [-1.3, 0, -0.9] }, applyStage: (st) => { if (st) st.keyDir = MOON_DIR; } };
}
