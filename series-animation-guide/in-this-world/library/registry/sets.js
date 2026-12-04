// "sets" pack: night environments for the "In this town..." series (hero's house, street, plaza, cemetery, forest edge, clock tower, cornfield).
import * as THREE from 'three';
import { NIGHT, GRADE } from '../shaders.js';
import { buildHouseInterior, buildHouseExterior, STAGE_HOUSE, POST_HOUSE, INTERIOR_CAMS, EXTERIOR_CAMS } from '../sets/house.js';
import { buildStreet, STAGE_STREET, POST_STREET } from '../sets/nightStreet.js';

export const ITEMS = [];
const MOD = { street: buildStreet };
function add(id, title, note, stage, post, mk, cam) {
  ITEMS.push({ id, cat: 'sets', title, note, stage, post, build(ctx) {
    const s = mk(); if (s.applyStage && ctx.stage) s.applyStage(ctx.stage); const c = s.cams[cam];
    return { obj: s.obj, cam: c, update: (t, camera) => s.update(t, camera), post: s.post };
  } });
}
for (const c of ['down_street', 'across_road', 'lamp_up']) add('sets_street_' + c, 'Night street: ' + c, 'wet asphalt, sodium lamps, fog', STAGE_STREET, POST_STREET, () => buildStreet(), c);

for (const c of Object.keys(INTERIOR_CAMS)) add('sets_house_' + c, 'Hero house at 3 AM: ' + c, 'interior', STAGE_HOUSE, POST_HOUSE, () => buildHouseInterior({ tvOn: c === 'living_tv' }), c);
for (const c of Object.keys(EXTERIOR_CAMS)) add('sets_house_' + c, 'Hero house exterior: ' + c, 'exterior, porch, street', { ...STAGE_HOUSE, hemiI: 0.5, fillI: 0.15, rimI: 0.5, shadow: { extent: 14, size: 2048 } }, POST_HOUSE, () => buildHouseExterior(), c);
