// "sets" pack: night environments for the "In this town..." series (hero's house, street, plaza, cemetery, forest edge, clock tower, cornfield).
import * as THREE from 'three';
import { NIGHT, GRADE } from '../shaders.js';
import { buildHouseInterior, buildHouseExterior, STAGE_HOUSE, POST_HOUSE, STAGE_HOUSE_DAY, POST_HOUSE_DAY, INTERIOR_CAMS, EXTERIOR_CAMS } from '../sets/house.js';
import { STAGE_STREET_DAY, POST_STREET_DAY } from '../sets/dayStreet.js';
import { STAGE_DAY_OPEN, POST_DAY_OPEN } from '../sets/dayLoc.js';
import { buildVillage, VILLAGE_CAMS, STAGE_VILLAGE, POST_VILLAGE } from '../sets/village.js';
import { buildStreet, STAGE_STREET, POST_STREET } from '../sets/nightStreet.js';
import { buildPlaza, buildClockSquare, STAGE_OPEN, STAGE_PLAZA, STAGE_TOWER, POST_OPEN } from '../sets/locations.js';
import { buildFxDemo, FX_STAGE, FX_POST, FX_CAMS } from '../fx/demo.js';
import { buildCemetery, buildForestEdge, buildCornfield, STAGE_CEMETERY, STAGE_FOREST, STAGE_CORN } from '../sets/wilds.js';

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

// ---- NORMAL (day, lively) versions: ids sets_*_day (mood:'normal' on the same builders)
for (const c of ['down_street', 'across_road', 'lamp_up']) add('sets_street_' + c + '_day', 'Day street: ' + c, 'sunny lively street, pastel houses, flowers, townsfolk', STAGE_STREET_DAY, POST_STREET_DAY, () => buildStreet({ mood: 'normal' }), c);
for (const c of Object.keys(INTERIOR_CAMS)) add('sets_house_' + c + '_day', 'Hero house by day: ' + c, 'interior, sunny, tidy', STAGE_HOUSE_DAY, POST_HOUSE_DAY, () => buildHouseInterior({ mood: 'normal' }), c);
for (const c of Object.keys(EXTERIOR_CAMS)) add('sets_house_' + c + '_day', 'Hero house exterior by day: ' + c, 'exterior, porch, flowers', { ...STAGE_HOUSE_DAY, hemiI: 1.15, keyI: 3.0, shadow: { extent: 16, size: 2048 } }, { ...GRADE.sunny, bloom: 0.3 }, () => buildHouseExterior({ mood: 'normal' }), c);

const DAYLOC = (id, title, note, mk, cam) => ITEMS.push({ id, cat: 'sets', title, note, stage: STAGE_DAY_OPEN, post: POST_DAY_OPEN, build(ctx) { const s = mk(); if (s.applyStage && ctx.stage) s.applyStage(ctx.stage); return { obj: s.obj, cam: s.cams[cam], update: (t, camera) => s.update(t, camera), post: s.post }; } });
DAYLOC('sets_plaza_wide_day', 'Day plaza: wide', 'market day: stalls, bunting, flag pole, town hall, townsfolk', () => buildPlaza({ mood: 'normal' }), 'wide');
DAYLOC('sets_plaza_cage_day', 'Day plaza: the dais', 'stepped dais with flower planters and a flag pole', () => buildPlaza({ mood: 'normal' }), 'cage_low');
DAYLOC('sets_plaza_scale_day', 'Day plaza: scale (R6 hero)', 'R6 hero beside the dais', () => buildPlaza({ mood: 'normal', figures: [{ preset: 'hero', pos: [1.7, 0.65, 1.5], ry: -0.7, act: 'idle' }] }), 'scale');
DAYLOC('sets_plaza_lottery_day', 'Day plaza: market stall', 'striped stall with fruit', () => buildPlaza({ mood: 'normal' }), 'lottery');
DAYLOC('sets_plaza_hall_day', 'Day plaza: town hall', 'toward the town hall across the cobbles', () => buildPlaza({ mood: 'normal' }), 'town_hall');
DAYLOC('sets_tower_up_day', 'Day clock tower square: looking up', 'brick tower, white dials, blue spire', () => buildClockSquare({ mood: 'normal' }), 'up');
DAYLOC('sets_tower_square_day', 'Day clock tower square: wide', 'fountain, cafe parasols, stalls, tower', () => buildClockSquare({ mood: 'normal' }), 'square');
DAYLOC('sets_tower_face_day', 'Day clock tower: the dial', 'white dial, hands tick', () => buildClockSquare({ mood: 'normal' }), 'face');
DAYLOC('sets_tower_fountain_day', 'Day clock tower square: fountain', 'running fountain with jets, tower beyond', () => buildClockSquare({ mood: 'normal', figures: [{ preset: 'hero', pos: [-0.2, 0, 7.0], ry: 0.5, act: 'idle' }] }), 'fountain');

// ---- the small daytime village (sets/village.js)
for (const [c, t, n] of [['lane', 'Village: the lane', 'thatched cottages, dirt lane, villagers'], ['well', 'Village: the green and the well', 'well, market stalls, bunting'], ['market', 'Village: market stalls', 'striped stalls, fruit, villagers'], ['fields', 'Village: the fields', 'golden wheat, crop rows, hay bales, windmill'], ['windmill', 'Village: the windmill', 'sails turn'], ['scale', 'Village: scale (R6 hero)', 'R6 hero on the lane']]) ITEMS.push({ id: 'sets_village_' + c, cat: 'sets', title: t, note: n, stage: STAGE_VILLAGE, post: POST_VILLAGE, build(ctx) { const s = buildVillage(c === 'scale' ? { figures: [{ preset: 'hero', pos: [-5.2, 0, -0.6], ry: 0.4, act: 'idle' }] } : {}); if (s.applyStage && ctx.stage) s.applyStage(ctx.stage); return { obj: s.obj, cam: s.cams[c], update: (tt, camera) => s.update(tt, camera), post: s.post }; } });

// ---- open-air locations (sets/locations.js, sets/wilds.js): the stage and post come from the built set
function addLoc(id, title, note, mk, cam, opts = {}) {
  ITEMS.push({ id, cat: 'sets', title, note, stage: opts.stage ?? ({ plaza: STAGE_PLAZA, tower: STAGE_TOWER, cemetery: STAGE_CEMETERY, forest: STAGE_FOREST, corn: STAGE_CORN }[id.split('_')[1]] ?? STAGE_OPEN), post: opts.post ?? POST_OPEN, build(ctx) {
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

const HERO_ABS = (x, y, z, ry, act = 'frozen') => [{ preset: 'hero', pos: [x, y, z], ry, act }];   // cemetery / forest builders add the terrain height to y
addLoc('sets_cemetery_gate', 'Cemetery: the gate', 'iron fence, half-open gate, stones climbing the hill, mausoleum candle', () => buildCemetery(), 'gate');
addLoc('sets_cemetery_graves', 'Cemetery: among the stones', 'low angle through leaning gravestones and mist', () => buildCemetery(), 'graves_low');
addLoc('sets_cemetery_mausoleum', 'Cemetery: mausoleum', 'door ajar, a candle burning inside', () => buildCemetery(), 'mausoleum');
addLoc('sets_cemetery_grave', 'Cemetery: the open grave', 'fresh grave, spade, lantern', () => buildCemetery(), 'open_grave');
addLoc('sets_cemetery_scale', 'Cemetery: scale (R6 hero at the gate)', 'R6 hero at the half-open gate', () => buildCemetery({ figures: HERO_ABS(0.9, 0, 13.6, Math.PI, 'frozen') }), 'scale');
addLoc('sets_forest_edge', 'Forest edge: wide', 'pine wall, trail, warning sign, town lights behind', () => buildForestEdge(), 'edge_wide');
addLoc('sets_forest_trail', 'Forest edge: the trail', 'dirt trail winding into the pines', () => buildForestEdge(), 'trail_in');
addLoc('sets_forest_flashlight', 'Forest edge: left behind', 'a sneaker and a flashlight still burning into the trees', () => buildForestEdge(), 'flashlight');
addLoc('sets_forest_back', 'Forest edge: from inside', 'looking back at the lit town from under the trees', () => buildForestEdge(), 'from_inside');
addLoc('sets_forest_scale', 'Forest edge: scale (R6 hero)', 'R6 hero at the tree line', () => buildForestEdge({ figures: HERO_ABS(0.35, 0, 0.5, Math.PI, 'listenAtDoor') }), 'scale');
addLoc('sets_corn_road', 'Cornfield: the road', 'dead corn walls, dirt road, scarecrow post, far farm', () => buildCornfield(), 'road');
addLoc('sets_corn_wall', 'Cornfield: inside the rows', 'looking into the corn from the field edge', () => buildCornfield(), 'corn_wall');
addLoc('sets_corn_post', 'Cornfield: the empty post', 'crossed pole, rags, burlap sack, crows', () => buildCornfield(), 'post');
addLoc('sets_corn_crows', 'Cornfield: crows over the moon', 'circling flock, big moon', () => buildCornfield(), 'crows');
addLoc('sets_corn_scale', 'Cornfield: scale (R6 hero)', 'R6 hero on the road', () => buildCornfield({ figures: [{ preset: 'hero', pos: [0.4, 0, 0.4], ry: Math.PI, act: 'frozen' }] }), 'scale');

// ---- FX demo: every effect module in one wet alley (fx/demo.js)
for (const c of Object.keys(FX_CAMS)) ITEMS.push({ id: 'sets_fx_demo' + (c === 'alley' ? '' : '_' + c), cat: 'sets', title: 'FX demo: ' + c, note: 'rain + ripples, lightning, breath vapour, lamp moths + dust beam, brazier embers, looming shadow on the wall', stage: FX_STAGE, post: FX_POST,
  build(ctx) { const s = buildFxDemo(); if (s.applyStage && ctx.stage) s.applyStage(ctx.stage); return { obj: s.obj, cam: s.cams[c], update: (t, camera) => s.update(t, camera), post: s.post }; } });
