// TEMPORARY debug items (deleted before finishing)
import * as THREE from 'three';
import { NIGHT, GRADE } from '../shaders.js';
import { makeCast } from './cast.js';
import { actH, blanketFor, holdProp } from './poses.js';
import { nightRoom, pointLight, spotLight } from '../props/horror_kit.js';
import { cornerWall, doorSlab, bed } from '../props/horror_scene_bits.js';
import { flashlight } from '../props/horror_home.js';
export const ITEMS = [];
const STAGE = { ...NIGHT.interior, fog: [0x0a0908, 18, 70] };
const NAMES = ['cower','frozen','handOverMouth','scream','beingDragged','kneelCrying','sitFloor','stumbleBack','backAgainstDoor','hideUnderBlanket','peekAroundCorner','listenAtDoor','lookThroughPeephole','holdFlashlight','knock','pointAt','slowTurn','collapse','peek','run','reach'];
for (const name of NAMES) ITEMS.push({ id: 'people_dbg_' + name, cat: 'dbg', title: name, stage: STAGE, post: { ...GRADE.interior, bloom: 0.3 },
  build() {
    const g = new THREE.Group();
    g.add(nightRoom({ w: 14, d: 10, h: 3.6, back: -2.2, floor: 'concrete', floorColor: 0x6a655c, floorDark: 0x2a2825, wallColor: 0x8a8272 }));
    g.add(new THREE.HemisphereLight(0x8a98b8, 0x30281e, 1.0));
    const dl = new THREE.DirectionalLight(0xdde8ff, 2.6); dl.position.set(-3, 5, 6); g.add(dl); const d2 = new THREE.DirectionalLight(0xffb070, 1.0); d2.position.set(4, 2, 4); g.add(d2);
    [[-1.75, 0], [0, 0.8], [1.75, 1.57]].forEach(([x, ry]) => {
      const cell = new THREE.Group(); cell.position.set(x, 0, 0); cell.rotation.y = ry; g.add(cell);
      const p = makeCast(name === 'peekAroundCorner' ? 'crush' : 'heroNight'); cell.add(p.root);
      if (/Door|Peephole|knock/.test(name)) cell.add(doorSlab({ z: name === 'backAgainstDoor' ? -0.42 : name === 'listenAtDoor' ? 0.52 : 0.62, front: name !== 'backAgainstDoor' }));
      if (name === 'peekAroundCorner') cell.add(cornerWall({ edge: -0.02, len: 1.7 }));
      if (name === 'hideUnderBlanket') { const b = bed({ top: 0, w: 1.7, len: 2.1, z0: -0.7 }); b.position.y = 0; cell.add(b); cell.add(blanketFor(p, { width: 0.8, toNose: 0.14 })); p.root.position.y = 0; cell.position.y = 0.52; }
      if (name === 'holdFlashlight') { { const f = flashlight({ beam: false }); f.scale.setScalar(2.4); holdProp(p, f, { y: -0.7 }); }; }
      actH(p, name, 0.5, { k: 1 });
    });
    return { obj: g, cam: { pos: [0, 1.5, 9.6], target: [0, 1.0, 0], fov: 40 } };
  } });
