# Pack sets (night horror environments, NORMAL day versions, village, FX)

Files: `sets/house.js` (hero house + `buildHouseInterior/Exterior`), `sets/nightStreet.js` (`buildStreet`), `sets/locations.js` (`buildPlaza`, `buildClockSquare`), `sets/wilds.js` (`buildCemetery`, `buildForestEdge`, `buildCornfield`), `sets/town.js` (houses, road, fences, cars, power lines, puddles), `sets/flora.js` (trees, pines, corn, flowers, hills), `sets/kit.js` (shared surface/sky/lamp helpers), `sets/folk.js` (R6 day townsfolk), `sets/dayStreet.js`, `sets/dayLoc.js`, `sets/village.js`; `fx/*.js` (rain, lightning, vapour, embers, dust, moths, flicker, shadowCaster, demo); `registry/sets.js`.

Every builder returns `{ obj, cams, update(t, camera), post, stage?, anchors, applyStage(stage) }` and is registered with a camera (`cams[name]`). All animation is a closed-form function of `t`; people are R6 only (`people/r6.js`); deterministic seeded rng.
**NORMAL versions**: call the same builder with `{ mood: 'normal' }` (street, house interior/exterior, plaza, clock square) to get the sunny, lively daytime set (ids `sets_*_day`). Stages/posts to use: `STAGE_HOUSE_DAY/POST_HOUSE_DAY`, `STAGE_STREET_DAY/POST_STREET_DAY`, `STAGE_DAY_OPEN/POST_DAY_OPEN`, `STAGE_VILLAGE/POST_VILLAGE` (day stages have `ground: null`, the sets build their own ground).

## Night sets (mood horror)

| Asset | Function / options | Size | Cameras / poses | What animates | Screenshot ids |
|---|---|---|---|---|---|
| Hero house interior (3 AM) | `buildHouseInterior({tvOn, doorOpen, seed})`, stage `STAGE_HOUSE`, post `POST_HOUSE` | two-storey house ~11 x 14 m, floors at 0 / 2.85 m, ceilings 2.6 / 2.5 m: hall, stairs, kitchen, living room, up hall, bedroom | `INTERIOR_CAMS`: hall, hall_door, stairs_up, stairs_down, kitchen_fridge, kitchen_sink, living_window, living_tv, living_sofa, bedroom, bedroom_door, bedroom_bed, bedroom_window, up_hall | TV static glow, kitchen pot vapour, flickering hall/lamp light, dust in moon beams, curtain sway, clock tick | sets_house_hall, sets_house_hall_door, sets_house_stairs_up, sets_house_stairs_down, sets_house_kitchen_fridge, sets_house_kitchen_sink, sets_house_living_window, sets_house_living_tv, sets_house_living_sofa, sets_house_bedroom, sets_house_bedroom_door, sets_house_bedroom_bed, sets_house_bedroom_window, sets_house_up_hall |
| Hero house exterior | `buildHouseExterior({doorOpen, seed})` (front door is a real opening; `placeholderDoor` leaves a slot for `frontDoor()` from people_props) | house, porch, yard, street | `EXTERIOR_CAMS`: porch_front, porch_low, street_from_porch, house_front, window_up | porch lamp flicker, lit windows, grass sway | sets_house_porch_front, sets_house_porch_low, sets_house_street_from_porch, sets_house_house_front, sets_house_window_up |
| Night street | `buildStreet({seed, rainOn, hero, heroInterior, fogK, lights})` | ~120 m street: wet asphalt, sodium lamps, townhouses, fences, parked cars, power lines, puddles | down_street, across_road, lamp_up | lamp flicker + moths, fog, wind in grass, optional rain | sets_street_down_street, sets_street_across_road, sets_street_lamp_up |
| Plaza | `buildPlaza({figures:[{preset,pos,ry,act,t0}], seed})` | disc r 17 m: cage/dais, lottery table, town hall, lanterns | wide, cage_low, cage_top, lottery, scale, town_hall | lantern flicker, flag, mist, figures act | sets_plaza_wide, sets_plaza_cage, sets_plaza_lottery, sets_plaza_hall, sets_plaza_scale |
| Clock tower square | `buildClockSquare({figures, seed, clock})` (clock = seconds, default 3:00) | square 52 x 46 m, 30 m tower, dry fountain, shops | up, square, face, fountain | tower hands tick (red second hand), bell/vane sway, lamp flicker | sets_tower_up, sets_tower_square, sets_tower_face, sets_tower_fountain |
| Cemetery | `buildCemetery({figures, seed})` | hill ~110 x 90 m: iron gate, graves, mausoleum, open grave | gate, graves_low, mausoleum, open_grave, scale | candle flicker, mist, grass sway | sets_cemetery_gate, sets_cemetery_graves, sets_cemetery_mausoleum, sets_cemetery_grave, sets_cemetery_scale |
| Forest edge | `buildForestEdge({figures, seed, eyes})` | pine wall, trail, warning sign, town lights behind | edge_wide, trail_in, flashlight, from_inside, scale | glowing eyes blink (`eyes`), lantern flicker, grass sway | sets_forest_edge, sets_forest_trail, sets_forest_flashlight, sets_forest_back, sets_forest_scale |
| Cornfield | `buildCornfield({figures, seed, crowCount})` | dead-corn rows, road, scarecrow post | road, corn_wall, post, crows, scale | corn wave (wind), crows circle/perch | sets_corn_road, sets_corn_wall, sets_corn_post, sets_corn_crows, sets_corn_scale |
| FX demo | `buildFxDemo({hero, shadow:'stalk'\|'looming'\|'reach'..., seed})`, stage `FX_STAGE`, post `FX_POST` | brick alley with lamp, brazier, hero | alley, closeup | rain + ripples, lightning, breath vapour, lamp moths + dust beam, brazier embers, looming shadow on the wall | sets_fx_demo, sets_fx_demo_closeup |

## NORMAL (day, lively) sets, `mood: 'normal'`

| Asset | Function / options | Size | Cameras / poses | What animates | Screenshot ids |
|---|---|---|---|---|---|
| Hero house by day (interior) | `buildHouseInterior({mood:'normal'})` | same house, tidy: cream/pastel paint, bright curtains, rugs, flowers, sun through windows | same 14 `INTERIOR_CAMS` | curtains, clock, pot steam, passers-by in windows | sets_house_hall_day, ..._hall_door_day, ..._stairs_up_day, ..._stairs_down_day, ..._kitchen_fridge_day, ..._kitchen_sink_day, ..._living_window_day, ..._living_tv_day, ..._living_sofa_day, ..._bedroom_day, ..._bedroom_door_day, ..._bedroom_bed_day, ..._bedroom_window_day, ..._up_hall_day (prefix sets_house_) |
| Hero house by day (exterior) | `buildHouseExterior({mood:'normal'})` | terracotta roof, blue siding, green door, flower beds, picket fence | porch_front, porch_low, street_from_porch, house_front, window_up | grass/flower sway, trees, townsfolk, flag | sets_house_porch_front_day, ..._porch_low_day, ..._street_from_porch_day, ..._house_front_day, ..._window_up_day |
| Day street | `buildStreet({mood:'normal', seed, hero, people})` = `buildStreetDay` | same ~120 m street: pastel houses, white picket fences, blossom + leafy trees, flowerbeds, clean cars, utility poles | down_street, across_road, lamp_up | leaves/flowers/grass wind, townsfolk (walk/chat/wave/jog), traffic-free | sets_street_down_street_day, sets_street_across_road_day, sets_street_lamp_up_day |
| Day plaza | `buildPlaza({mood:'normal', figures, people})` = `buildPlazaDay` | market day: bunting, flagpole, flower planters, stalls, red-brick town hall | wide, cage_low, cage_top, lottery, scale, town_hall | bunting sway, flag, villagers chat / cheer / carry | sets_plaza_wide_day, sets_plaza_cage_day, sets_plaza_lottery_day, sets_plaza_scale_day, sets_plaza_hall_day |
| Day clock tower square | `buildClockSquare({mood:'normal', figures, clock, people})` = `buildClockSquareDay` | red-brick tower with white dial, running fountain, cafe parasols, stalls, bunting | up, square, face, fountain | hands (default 10:08), fountain jets + droplets (instanced), bunting, townsfolk | sets_tower_up_day, sets_tower_square_day, sets_tower_face_day, sets_tower_fountain_day |
| Small day village | `buildVillage({seed, people, figures})`, stage `STAGE_VILLAGE`, post `POST_VILLAGE`; `cottage({w,d,h,roof,wall,door,shut})` | green + dirt lane + 6 thatched cottages, well, market stalls, wheat fields, hay bales, windmill, hills | lane, well, market, fields, windmill, scale | windmill sails turn, well rope, bunting, wheat/grass/flower wind, villagers | sets_village_lane, sets_village_well, sets_village_market, sets_village_fields, sets_village_windmill, sets_village_scale |

## Day helpers (exported, reusable)

| Asset | Function / options | Size | Poses | What animates | Screenshot ids |
|---|---|---|---|---|---|
| Townsfolk | `folk([{who, pos, ry, act, path, speed, t0, scale, face}], {seed})`, `makeFolk(who, {scale})`; `who`: hero friend crush mum dad kid teen grandma shopkeeper baker farmer mayor jogger woman neighbour guard; call `group.userData.update(t)` | R6, kids 0.78 scale | `DAY_POSES`: idle, wave, chat, walk, carry, sweep, water, skip, jog, sit, look, point, cheer (ping-pong along `path`) | limbs and walk along path, closed form | seen in every day shot |
| Day props | `stall({w,d,awning,goods})`, `bunting(a,b,{n,sag,colors})`, `bench(color)`, `parasolTable({color})`, `flowerPlanter({r,h,colors})`, `well()`, `fountainWater({r,h,jet})` (dayLoc.js); `dayLamp()`, `daySky({cloud})` (kit.js) | 0.5 to 3 m | n/a | bunting flutter, fountain jets, well rope | sets_plaza_*_day, sets_tower_*_day, sets_village_* |
| Flora | `leafyTree({h,seed,kind:'green'\|blossom'..,crown})`, `flowers({area,count,colors,h})`, `dayBush(r,seed,kind,flowerColor)`, `hills({ring,count,color,far})`, `cornField`, `pines`, `bareTree`, `grassField` (kit.js); `updateFlora(t)` drives the wind | 1 to 12 m | n/a | wind sway (shader, closed form) | sets_street_*_day, sets_village_* |
| Town kit | `townHouse({day})`, `fence(len,h,{day})`, `parkedCar(color,kind,day)`, `hedge`, `roadSection({day})`, `powerLines`, `puddles`, `bins`, `letterbox`, `skylineBand`, `distantTower` | | n/a | none | sets_street_* |

## FX modules (`fx/`)

| Asset | Function / options | Size | Poses | What animates | Screenshot ids |
|---|---|---|---|---|---|
| Rain | `rain({area,height,count,speed,wind,ripples:{rect,y,count}})`, `userData.setIntensity(k)`, `update(t, cam)` | volume follows the camera | n/a | streaks, puddle ripples, lamp catch-lights | sets_fx_demo |
| Lightning | `lightning({seed,first,period,times,peak,pos})`, `userData.attach({sky,lights})`, `k(t)` | sky | multi-pulse flashes | sky dome + lights flash, jagged bolt | sets_fx_demo |
| Breath vapour | `breathVapour({origin,dir,period,puffs,size,rise,speed})`, `setBreathing(k)` | 0.35 m puffs | n/a | puffs drift/grow/fade (also chimney/steam) | sets_fx_demo_closeup |
| Embers | `embers({area,center,count,height,wind,color,size})` | additive points | n/a | rise, sway, flicker | sets_fx_demo |
| Dust motes | `dustMotes({center,box,count,beam:{origin,dir,angle,length}})` | box | n/a | drift, brighter in the beam | sets_fx_demo |
| Moths | `moths({count,radius})` (child of a lamp head) | 0.45 m orbit | n/a | erratic orbits, wing flicker | sets_fx_demo |
| Flicker | `flicker(t,o)`, `stutter(t,o)`, `flickerLight(light,base,o)`, `flickerMat(mat,base,o)` | | n/a | closed-form light flicker / dying-bulb stutter | all night sets |
| Shadow caster | `shadowCaster({light,target,kind:'stalk'\|'looming'\|'reach'\|'crouch'\|'drag'\|'hand'\|'peer',dist,scale,height,intensity,decay,angle,color,k,floorY,side,reach,soft,shadowSize})`; `.set({k,reach,sway,side,look})`, `.setKind()`, `.update(t)` | thin 4.4 m silhouette | kinds listed | real shadow of an invisible silhouette, falls over furniture; grows with `k` | sets_fx_demo, sets_fx_demo_closeup |

## Known limits
- Day interiors use a lift pass plus weak fills only when the camera is inside; extreme custom cameras may need `post.bloom` lowered.
- Folk close to a camera show blocky R6 detail; some day cameras were placed to keep stalls/trees out of frame.
- Small pink patches on the hero-house roof in `sets_house_house_front_day` (curtain geometry seen through gap).
- Day stages need `ground: null` (the sets bring their own ground); using a night stage with a day set will double the ground.
