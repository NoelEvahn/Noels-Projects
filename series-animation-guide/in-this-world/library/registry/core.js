// Core kit demos: surfaces, fur, glow, light cones, fog, night presets.
import * as THREE from 'three';
import { surface, furCards, furShells, rimGlow, eyeMat, halo, lightCone, fogCards, NIGHT, GRADE, displace } from '../shaders.js';
import { makeR6, R6_PRESETS, R6_POSES, R6_POSE_FACE, R6_FACES } from '../people/r6.js';
import { sph, box, cyl, textBoard } from '/lib/util.js';

export const ITEMS = [];
const KINDS = ['stone', 'mossStone', 'concrete', 'asphalt', 'brick', 'plaster', 'tile', 'wood', 'rottenWood', 'bark', 'fur', 'flesh', 'skinPale', 'porcelain', 'rust', 'brass', 'wetMetal', 'cloth', 'burlap', 'chitin', 'wax', 'glass'];
ITEMS.push({ id: 'core_surfaces', cat: 'core', title: 'surface() kinds', note: KINDS.join(' '), stage: { sky: ['#1a1d24', '#2a2e36'], ground: null, keyI: 2.2, env: 0.35 }, post: { bloom: 0.3, vignette: 0.2, grain: 0.02 },
  build() {
    const g = new THREE.Group();
    KINDS.forEach((k, i) => { const x = (i % 4) - 1.5, y = 3.2 - Math.floor(i / 4) * 1.05;
      const m = new THREE.Mesh(sph(0.42, 64, 48), surface(k, { repeat: [2, 1] })); m.position.set(x * 1.0, y, 0); m.rotation.y = 0.6; g.add(m); });
    return { obj: g, cam: { pos: [0, 0.6, 9.5], target: [0, 0.6, 0], fov: 40 } };
  } });
ITEMS.push({ id: 'core_fur_moon', cat: 'core', title: 'furCards + furShells + eyeMat, NIGHT.moon', stage: NIGHT.moon, post: GRADE.moon,
  build() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(displace(new THREE.SphereGeometry(1, 64, 48), 0.08, 1.5, 3), surface('fur', { repeat: [3, 3] })); body.scale.set(1, 1.3, 0.9); body.position.y = 1.4; g.add(body);
    body.add(furCards(body, { count: 2600, length: 0.32, width: 0.12, color: 0x0c0c10, tip: 0x34343e, gravity: 0.5 }));
    for (const s of [-1, 1]) { const e = new THREE.Mesh(sph(0.13, 32, 16), eyeMat(0xffc040, 6)); e.position.set(s * 0.32, 1.85, 0.8); g.add(e); const h = halo(0xffa020, 0.9, 0.8); h.position.copy(e.position); g.add(h); }
    const moss = new THREE.Mesh(new THREE.SphereGeometry(0.5, 48, 32), surface('mossStone')); moss.position.set(1.7, 0.45, 0.4); g.add(moss); g.add(furShells(moss, { color: 0x24320f, tip: 0x6a8a2a, length: 0.05, density: 220 }));
    const ch = makeR6(R6_PRESETS.hero); ch.root.position.set(-1.15, 0, 1.1); ch.act('frozen', 0.6); ch.root.rotation.y = 0.4; g.add(ch.root);
    const cone = lightCone({ length: 6, radius: 1.8, intensity: 0.5 }); cone.position.set(-1.6, 6, 0.6); g.add(cone);
    const lamp = halo(0xffe0a0, 0.8, 1.2); lamp.position.set(-1.6, 6, 0.6); g.add(lamp);
    const fog = fogCards({ count: 18, area: [14, 8], y: [0.2, 0.9], size: 4, opacity: 0.3 }); g.add(fog);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), surface('asphalt', { repeat: [6, 6] })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
    return { obj: g, cam: { pos: [-0.35, 1.6, 7.0], target: [-0.3, 1.3, 0], fov: 40 }, update: (t, cam) => { cone.userData.update(t); fog.userData.update(t, cam); } };
  } });

// ------------------------------------------------------------------------------------------- R6 people (people/r6.js)
const STUDIO = { sky: ['#14161c', '#2a2e38'], ground: 0x24262c, keyI: 2.1, hemiI: 0.7, env: 0.35, keyPos: [3, 8, 7], shadow: { extent: 10 } };
const STUDIO_POST = { bloom: 0.25, vignette: 0.35, grain: 0.02, contrast: 1.05 };
function plate(text, sub, w = 0.95) { const tb = textBoard(w, w * 0.34, [{ text, size: 0.14, y: 0.36 }, { text: sub, size: 0.085, y: 0.72, color: '#a8acb8', weight: 600 }], { bg: '#0e1014', border: '#3a3e48', radius: 18 }); tb.rotation.x = -1.1; return tb; }
function floor(g, size = 40) { const f = new THREE.Mesh(new THREE.PlaneGeometry(size, size), surface('concrete', { repeat: [8, 8] })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; g.add(f); }
const ROWS = [
  ['sisterYoung', 'hero', 'crush', 'sisterOlder', 'friend'],
  ['mum', 'dad', 'grandma', 'neighbour'],
  ['mayor', 'guard', 'shopkeeper'],
];
ITEMS.push({ id: 'core_r6_lineup', cat: 'core', title: 'R6 cast lineup (people/r6.js)', note: 'makeR6(R6_PRESETS.<key>)', stage: STUDIO, post: STUDIO_POST,
  build({ renderer }) {
    const g = new THREE.Group(); floor(g);
    const wide = renderer && renderer.domElement.width > renderer.domElement.height;      // wide frame: 2 rows of 6, portrait: 3 rows of 4
    const keys = ['sisterYoung', 'hero', 'crush', 'sisterOlder', 'friend', 'mum', 'dad', 'grandma', 'neighbour', 'mayor', 'guard', 'shopkeeper'];
    const per = wide ? 6 : 4, sp = 1.62, rows = Math.ceil(keys.length / per);
    for (let r = 0; r < rows; r++) { const z = -r * 2.0, y = r * 0.5;
      if (r) { const riser = new THREE.Mesh(new THREE.BoxGeometry(per * sp + 0.6, y, 2.0), surface('wood', { repeat: [4, 1] })); riser.position.set(0, y / 2, z); riser.receiveShadow = riser.castShadow = true; g.add(riser); } }
    keys.forEach((k, n) => { const r = Math.floor(n / per), i = n % per, z = -r * 2.0, y = r * 0.5, x = (i - (per - 1) / 2) * sp, p = makeR6(R6_PRESETS[k]);
      p.root.position.set(x, y, z); p.root.rotation.y = -x * 0.04; p.act('idle', 0.3 + n); p.setFace(['hero', 'crush', 'sisterYoung', 'friend'].includes(k) ? 'smile' : 'neutral'); g.add(p.root);
      const pl = plate(R6_PRESETS[k].name, R6_PRESETS[k].role, 1.25); pl.position.set(x, y + 0.12, z + 0.78); g.add(pl); });
    return { obj: g, cam: wide ? { pos: [0, 3.0, 8.4], target: [0, 1.7, -1.0], fov: 40 } : { pos: [0, 4.4, 12.6], target: [0, 1.45, -2.0], fov: 40 } };
  } });
ITEMS.push({ id: 'core_r6_night', cat: 'core', title: 'R6 family at night (pyjama variants)', note: 'heroNight sisterOlderNight sisterYoungNight mumNight dadNight grandmaNight', stage: NIGHT.interior, post: GRADE.interior,
  build() {
    const g = new THREE.Group(); floor(g);
    const ks = ['grandmaNight', 'dadNight', 'mumNight', 'sisterOlderNight', 'heroNight', 'sisterYoungNight'], faces = ['numb', 'scared', 'neutral', 'scared', 'scared', 'crying'];
    ks.forEach((k, i) => { const p = makeR6(R6_PRESETS[k]); p.root.position.set(((i % 3) - 1) * 1.65 + (i < 3 ? 0 : 0.5), 0, i < 3 ? -1.6 : 0); p.act('frozen', i); p.setFace(faces[i]); g.add(p.root); });
    const lamp = new THREE.PointLight(0xffc080, 18, 9, 1.6); lamp.position.set(-2.6, 3.2, 0.8); g.add(lamp); const h = halo(0xffb060, 0.5, 1); h.position.copy(lamp.position); g.add(h);
    return { obj: g, cam: { pos: [0.3, 2.0, 7.2], target: [0.2, 1.05, -0.8], fov: 40 } };
  } });
const POSE_SHEETS = { core_r6_poses: ['idle', 'walk', 'run', 'frozen', 'reach'], core_r6_poses_fear: ['cower', 'beingDragged', 'scream', 'peek', 'listenAtDoor'] };
for (const [id, list] of Object.entries(POSE_SHEETS)) ITEMS.push({ id, cat: 'core', title: `R6_POSES on the hero: ${list.join(', ')}`, note: 'ch.act(name, t) = pose + matching face', stage: STUDIO, post: STUDIO_POST,
  build() {
    const g = new THREE.Group(); floor(g); const ps = [];
    const riser = new THREE.Mesh(new THREE.BoxGeometry(7, 0.9, 2.8), surface('wood', { repeat: [4, 1] })); riser.position.set(0, 0.45, -2.9); riser.castShadow = riser.receiveShadow = true; g.add(riser);
    list.forEach((n, i) => { const back = i >= 3, x = back ? (i - 3.5) * 2.0 : (i - 1) * 1.95, y = back ? 0.9 : 0, z = back ? -2.9 : 0, p = makeR6(R6_PRESETS.hero);
      p.root.position.set(x, y, z); p.root.rotation.y = n === 'beingDragged' ? -1.35 : n === 'listenAtDoor' || n === 'peek' ? 0.55 : 0.3; if (n === 'beingDragged') p.root.position.set(x + 0.15, y, z - 0.5); g.add(p.root); ps.push([p, n]);
      const pl = plate(n, `R6_POSES.${n}`, 1.1); pl.position.set(x, y + 0.01, z + 1.0); g.add(pl); });
    return { obj: g, cam: { pos: [0, 4.2, 11.8], target: [0, 1.15, -1.4], fov: 40 }, update: (t) => ps.forEach(([p, n]) => p.act(n, t)) };
  } });
ITEMS.push({ id: 'core_r6_faces', cat: 'core', title: 'R6_FACES (classic: hero, anime: crush)', note: R6_FACES.join(' '), stage: STUDIO, post: STUDIO_POST,
  build() {
    const g = new THREE.Group();
    R6_FACES.forEach((f, i) => ['hero', 'crush'].forEach((k, r) => {
      const p = makeR6(R6_PRESETS[k]); p.setFace(f); for (const q of ['legL', 'legR', 'armL', 'armR']) p.parts[q].visible = false;
      const row = r * 2 + Math.floor(i / 4); p.root.position.set((i % 4 - 1.5) * 1.0, 2.2 - row * 1.5 - 0.76, 0); g.add(p.root);
      const pl = textBoard(0.7, 0.14, [{ text: f, size: 0.3, y: 0.55 }], { bg: '#0e1014', border: null, radius: 10 }); pl.position.set(p.root.position.x, p.root.position.y + 0.86, 0.2); g.add(pl); }));
    return { obj: g, cam: { pos: [0, 0.45, 7.8], target: [0, 0.45, 0], fov: 46 } };
  } });
