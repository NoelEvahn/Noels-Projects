# Pack monsters_b (Timekeeper, Warden, Eye, Lantern)

Files: `monsters/timekeeper.js`, `warden.js`, `eye.js`, `lantern.js`, shared helper `monsters/b_kit.js` (`street()`, `mk()`, `boxUV`), registry `registry/monsters_b.js`. All rigs: `makeX(opts) -> { root, parts, pose(p), update(t, cam), heightM }`, feet at y=0, faces +Z, 1 unit = 1 m. All animation is closed-form in `t`. Screenshots are 900x1200 in `screenshots/<id>.jpg`.

| Asset | Function / options | Size | Poses | What animates | Screenshot ids |
|---|---|---|---|---|---|
| The Timekeeper | `makeTimekeeper({detail, seed, time:[h,m], glow})` | 26-28 m | `TIMEKEEPER_POSES`: idle walk loom reach grab jawOpen(t,k) freezeTime(t,k,t0) | clock hands tick toward midnight, gears turn, pendulum swings, bells ring, steam vents, jaw | monsters_b_timekeeper_hero, _scale (R6 hero at its foot), _face, _reach (hand down a street) |
| The Warden | `makeWarden({detail, seed, light})` | 15.2 m | `WARDEN_POSES`: idle walk loom reach grab leanOnBars reachThrough headTilt(t,k) | breathing, red lamp pulse, chains sway, head tilt | monsters_b_warden_hero, _scale (open padlock, R6 hero), _face, _reach (through the bars), _lock |
| Warden cage | `makeWardenCage({locked, ajar, w, d, h, detail, floods})` -> `{root, parts:{door,lock,shackle,towers,lamps,beacons}, update(t)}` | cage ~40 m wide | n/a | floodlight flicker, beacons, door ajar when `locked:false` | used by all warden shots |
| The Eye | `makeEye({detail, seed, size, dilate, blink, beam, beamLength, beamWidth})`, `track(v)` | ball radius 100 m (~300 m with lids) | `EYE_POSES`: idle walk loom reach grab blink(t,t0) stare | pupil dilates, lids blink, lightning veins and storm lids, optional beam that lifts things | monsters_b_eye_face, _street, _scale (R6 hero), _beam (hero lifted, shoes on the road) |
| The Lantern | `makeLantern({detail, seed, dim, face, light, halo})` | 20 m | `LANTERN_POSES`: idle walk loom reach grab blaze dimOut(t,k) lookDown | eye glow flicker and flare, blink and lids, drifting embers (shader), breathing bob, arms and fingers; `dim` banks the eyes to red coals; `face:1` shows Grandma's ghosted face inside each pupil | monsters_b_lantern_hero, _scale (R6 hero), _face, _reach (hand over a street), _dim, _pupils |

Options worth knowing
- Lantern `light` scales the eye point lights, `halo` the glow sprites: use about 0.3 for close-ups so the fur is not washed out.
- Lantern pupils (`face: 1`) use a procedural canvas face (pale, stretched, mouth open) in a dark pupil; no R6 face map is used for it.
- `b_kit.street({seed, z0, z1, road, lit, lampEvery})` builds a night street of houses, lamps and windows; `userData.update(t)` flickers the lamps.

Known limits: Eye lightning bolts are mostly hidden by the lids in the face shot; the Lantern silhouette is a mound (no legs visible by design); fur cards total about 5000 per Lantern (budget 6000).
