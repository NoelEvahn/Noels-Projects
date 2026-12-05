# Pack people_props (R6 people, horror house props, shoes, normal day props)

Files: `people/r6.js` (rig), `people/cast.js` (named cast, `makeCast(name, opts)`), `people/poses.js` (`HORROR_POSES`, `actH`, `holdProp`, `blanketFor`, `setFaceX`), `people/people_items.js` (people sheets); props in `props/horror_kit.js` (`nightRoom`, lights, spills), `props/horror_door.js` (door, doormat, shoes, coat hooks), `props/horror_home.js` (photos, calendar, clocks, phone, flashlight, candles, mirror, knife block, tap, drawing), `props/horror_items.js` (the horror shots), `props/home_day.js` (the normal `_day` shots); registry `registry/people_props.js`. Screenshots are `screenshots/<id>.jpg` (900x1200; people sheets and `people_shoes_family` 1400x900). All animation is closed-form in `t` (seeded `rng`, no `Math.random` or `Date.now`). People are Roblox R6 only (`people/r6.js`, never `/lib/character.js`). Prop units are metres; props stand on y=0, front faces +Z.

## People (R6)

| Asset | Function / options | Size | Poses | What animates | Screenshot ids |
|---|---|---|---|---|---|
| R6 cast | `makeCast(name, {kit, robe})`; names in `CAST_NAMES` (hero Jonah, crush Ivy, friend Dez, sisterOlder Mara, sisterYoung Pip, mum, dad, grandma, night variants, guard, mayor, shopkeeper, neighbour, extras); `makeNight(who)` | 1 stud = 0.38 m; torso 2x2x1, limbs 1x2x1, head 1.2x1.16 | `R6_POSES` (idle walk run peek ...) and `HORROR_POSES` via `p.actH(pose, t, {face, k})`: cower frozen handOverMouth scream beingDragged kneelCrying sitFloor stumbleBack backAgainstDoor hideUnderBlanket peekAroundCorner listenAtDoor lookThroughPeephole holdFlashlight knock pointAt slowTurn collapse | tremor, breathing, pose `k` (peek, turn), knock fist | people_lineup_young, _lineup_night, _lineup_town, _lineup_extra, people_poses_a, _poses_b, _poses_d, people_pose_door_a, _pose_door_b, _pose_corner, _pose_bed, _pose_flashlight |
| Faces | `R6_FACES` via `p.setFace`; `HORROR_FACES` via `setFaceX` (tapeSmile, hollow, sleepy, rictus) | flat decal on the head box | n/a | none | people_faces, people_faces_extra |
| Crowd | `fearfulCrowd(seed, n, {area, focus, shape, poses, night})` | 12 to 20 figures | a different fear pose each | tremor | people_crowd, people_crowd_arc |

## Horror props (night, mood horror)

| Asset | Function / options | Size | Poses | What animates | Screenshot ids |
|---|---|---|---|---|---|
| Front door | `frontDoor({pattern, leak, feet, color, wreath, number, wallColor, outside})`; `door.userData.update` | 1.0 x 2.1 m slab in a wall opening | `knock(t)` pattern, open crack, feet under the door | knocks, light leak, door shake | people_door_knock, _door_open, _door_feet |
| Porch shoes | `shoe({kind: sneaker/boot/flat/child, color, sole, lace, accent, size, dirt, untied, seed})`; `shoePile('family' / 'pair' / 'child' / 'tidy')`; `doormat({text, w, d, worn, color, dark, ink})` | adult sneaker ~0.30 m; real relative sizes | family pile (boots, flats, sneaker upright and on its side with tread, kid's red shoe); pair; child shoe plus sock | none (static) | people_shoes_family (1400x900), _shoes_pair, _shoes_child |
| Coat hooks | `coatHooks({day})` | 1.3 m rail | olive parka, scarf, cap | sways | people_coat_hooks |
| Family photo wall | `photoWall({day})`, `photoFrame`, `drawPerson` (R6 flat art: hero, mum, dad, Pip, grandma, sister) | 6 frames, scale 1.15 | family photo of six; ghost frame and orphan nail (horror) | none | people_photo_wall |
| Calendar and clocks | `calendar({month, crossed, circle, startDay, days, day})`, `analogClock({r, glow, day})`, `digitalClock({size, color, ampm, lightK, haloK, bodyColor})` | calendar ~0.4 x 0.58 m | struck-out days, 3:00 | second hand ticks, colon blinks | people_calendar_clock |
| Phone | `phone({lines, time, date, typing, light, day})` | 7.2 x 15.2 cm | glowing lock screen | typing dots, light flicker | people_phone |
| Flashlight | `flashlight({beam, intensity, flicker, length, radius, haloSize, spotK, body})` | ~0.2 m | on a table, beam to a wall | dying-battery flicker | people_flashlight |
| Candles | `candles({n, hMax, spread, light, waxColor, haloK, flame})` | ~0.26 m | burning on a saucer | flame flicker | people_candles |
| Mirror | `mirror({day, crack, figure})` | oval ~0.5 x 0.8 m | cracked, a figure behind | none | people_mirror |
| Lottery, coffin, graves, smile tape, scratches | see `props/horror_items.js` | | | | people_lottery, _coffin, _graves, _smile_tape, _scratches |
| Knife block | `knifeBlock({missing, wood})`, `chefKnife` | block ~0.2 m | one knife missing | none | people_knife_block |
| Dripping tap | `drippingTap({rate, wall, day})` | sink 0.6 x 0.44 m | one drip per period | drop swell, fall, ripple, splash (closed form) | people_tap |
| Child's drawing | `childDrawing({w, day})` | A4-ish paper | tall woman with long arms | none | people_drawing |

## Normal (day) versions, mood `normal`

Same builders with `day: true` (or `light: false`, `beam: false`), `DAY.interior` and `GRADE.interiorDay` from `shaders.js` (shoes: `DAY.sunny`, `GRADE.sunny`), bloom 0.3 threshold 1.0. Floors and tables use a clean canvas wood (soft plank seams), because the shared `wood` recipe has near-black plank gaps.

| Asset | Contents | What animates | Screenshot id |
|---|---|---|---|
| Front door | red painted door, flower wreath, brass number, WELCOME mat, potted flowers | `knock(t)` (pattern empty by default) | people_door_day |
| Coat hooks | green parka, yellow scarf, blue cap, umbrella, keys; bench, cushion, basket | sway | people_coat_hooks_day |
| Family photos | six bright framed photos of the R6 family, no ghost, no gap | none | people_photo_wall_day |
| Calendar, clock | sunny June page with day 14 circled, analog clock 3:00 PM, digital clock, vase | clock hands, colon | people_calendar_clock_day |
| Phone | sunny lock screen with messages from mum and friends, on a pink duvet with a pillow and mug | typing dots | people_phone_day |
| Flashlight | yellow camping torch switched off on a picnic cloth with a mug and map | none | people_flashlight_day |
| Candles | pastel candles on a laid table with vase and fruit | flame flicker | people_candles_day |
| Mirror | clean oval gold mirror, window reflection, console table with plant and flowers | none | people_mirror_day |
| Knife block | all five knives, board with tomatoes, lemon, loaf, bright counter | none | people_knife_block_day |
| Kitchen tap | clean white sink and tiles, sponge, soap, mug | drip | people_tap_day |
| Child's drawing | rainbow, house, flowers, the whole family, "MY FAMILY" | none | people_drawing_day |
| Porch shoes | `shoePile('tidy')`: dad's boots, mum's pink flats, hero's sneakers, Pip's green wellies on a straw mat | none | people_shoes_day |

Known limits: shoes are blocky R6-style (lace crosses and bows are simple bars); the photo-wall ghost frame is a flat grey rectangle; the `door_open` floor spill is a flat slab; the calendar `PARTY!` caption is tiny (the circle carries it); porch pots sit outside the `people_shoes_day` frame; the phone screen in day mode uses a rougher surface so it does not glare. Console lines "pack failed to load: ice / sets" during a shoot come from other packs.
