// Core kit demos: surfaces, fur, glow, light cones, fog, night presets.
import * as THREE from 'three';
import { surface, furCards, furShells, rimGlow, eyeMat, halo, lightCone, fogCards, NIGHT, GRADE, displace } from '../shaders.js';
import { makeCharacter, PRESETS, POSES } from '/lib/character.js';
import { sph, box, cyl } from '/lib/util.js';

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
    const ch = makeCharacter(PRESETS.hero); ch.root.position.set(-1.6, 0, 0.6); ch.pose(POSES.idle ? POSES.idle(0) : {}); g.add(ch.root);
    const cone = lightCone({ length: 6, radius: 1.8, intensity: 0.5 }); cone.position.set(-1.6, 6, 0.6); g.add(cone);
    const lamp = halo(0xffe0a0, 0.8, 1.2); lamp.position.set(-1.6, 6, 0.6); g.add(lamp);
    const fog = fogCards({ count: 18, area: [14, 8], y: [0.2, 0.9], size: 4, opacity: 0.3 }); g.add(fog);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), surface('asphalt', { repeat: [6, 6] })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
    return { obj: g, cam: { pos: [0, 1.6, 6.5], target: [0, 1.3, 0], fov: 40 }, update: (t, cam) => { cone.userData.update(t); fog.userData.update(t, cam); } };
  } });
