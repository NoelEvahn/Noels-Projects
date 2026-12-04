// "sets" pack: night environments for the "In this town..." series (hero's house, street, plaza, cemetery, forest edge, clock tower, cornfield).
import * as THREE from 'three';
import { NIGHT, GRADE } from '../shaders.js';
import { STAGE_OPEN, POST_OPEN } from '../sets/locations.js';
import { buildHouseInterior, buildHouseExterior, STAGE_HOUSE, POST_HOUSE, INTERIOR_CAMS, EXTERIOR_CAMS } from '../sets/house.js';
import { buildStreet, STAGE_STREET, POST_STREET } from '../sets/nightStreet.js';
import { buildPlaza, PLAZA_CAMS, buildClockSquare, TOWER_CAMS } from '../sets/locations.js';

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

// ---- open-air locations (sets/locations.js, sets/wilds.js): the stage and post come from the built set
function addLoc(id, title, note, mk, cam, opts = {}) {
  ITEMS.push({ id, cat: 'sets', title, note, stage: opts.stage ?? (id.startsWith('sets_plaza') ? { ...STAGE_OPEN, hemiI: 1.0, fillI: 0.4, keyI: 3.0 } : STAGE_OPEN), post: opts.post ?? POST_OPEN, build(ctx) {
    const s = mk(); if (s.applyStage && ctx.stage) s.applyStage(ctx.stage); return { obj: s.obj, cam: s.cams[cam], update: (t, camera) => s.update(t, camera), post: s.post };
  } });
}
const HERO_AT = (x, z, ry, act = 'frozen') => [{ preset: 'hero', pos: [x, 0, z], ry, act }];
addLoc('sets_plaza_wide', 'Plaza: wide', 'cobbled plaza, cage dais, floodlights, town hall', () => buildPlaza(), 'wide');
addLoc('sets_plaza_cage', 'Plaza: the cage anchor', 'octagonal dais with iron ring and chains, low angle', () => buildPlaza(), 'cage_low');
addLoc('sets_plaza_scale', 'Plaza: scale (R6 hero)', 'R6 hero beside the dais', () => buildPlaza({ figures: HERO_AT(1.7, 1.5, -0.7, 'frozen').map((f) => ({ ...f, pos: [1.7, 0.65, 1.5] })) }), 'scale');
addLoc('sets_plaza_lottery', 'Plaza: lottery table', 'black box, paper slips, lantern', () => buildPlaza(), 'lottery');
addLoc('sets_plaza_hall', 'Plaza: town hall', 'toward the town hall across the cobbles', () => buildPlaza(), 'town_hall');
addLoc('sets_tower_up', 'Clock tower square: looking up', 'brick tower, lit dial, belfry, spire', () => buildClockSquare(), 'up');
addLoc('sets_tower_square', 'Clock tower square: wide', 'square, dry fountain, shops, tower', () => buildClockSquare(), 'square');
addLoc('sets_tower_face', 'Clock tower: the dial', 'brass bezel, hands at 3:00, red second hand ticks', () => buildClockSquare(), 'face');
addLoc('sets_tower_fountain', 'Clock tower square: fountain', 'dry basin, black water, tower beyond', () => buildClockSquare({ figures: HERO_AT(-0.2, 7.0, 0.5, 'idle') }), 'fountain');
