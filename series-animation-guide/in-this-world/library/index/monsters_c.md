# Pack monsters_c (Colossus, Collector, Scarecrow King, Moth Saint)

Files: `monsters/colossus.js`, `collector.js`, `scarecrow.js`, `moth_saint.js`, registry `registry/monsters_c.js` (also holds the scene helpers `road`, `village`, `lampPost`, `alley`, `cornfield` (instanced corn; `lane` = one `[x,z]` or a list of them, clears corn along the camera line), `colossusScene`, `collectorScene`, `scarecrowScene`, `mothScene`). All rigs: `makeX(opts) -> { root, parts, pose(p), update(t), heightM }`, faces +Z, 1 unit = 1 m (the Moth Saint hovers: toes ~0.3 m above y = 0). All animation is closed-form in `t`. Screenshots are 900x1200 in `screenshots/<id>.jpg`. People (hero, victims) are R6 via `people/r6.js`; the monsters are not R6. Call `pose(POSES.x(t))` then `update(t)` every frame.

| Asset | Function / options | Size | Poses | What animates | Screenshot ids |
|---|---|---|---|---|---|
| The Colossus | `makeColossus({seed, faces:24, detail, moss:true, dad:true})` | 30 m stone golem of the town's dead | `COLOSSUS_POSES`: idle walk loom reach grab punch kneel (keys: bob lean twist roll, hx hy hz jaw, aL*/aR*, lL*/lR*, fl, cL/cR, plant) | ember glow in the seams, eye flicker, moss sway; feet and knees plant on y = 0 | monsters_c_colossus_hero, _scale (R6 hero), _face, _reach (R6 victim under the hand), _walk, _punch, _kneel |
| The Collector | `makeCollector({seed, detail})` | ~5 m, eight chitin legs | `COLLECTOR_POSES`: idle crawl walk loom climbWall reach grab snatch (keys: bob dz pitch lean twist roll, hx hy hz, aL*/aR*, spread, legs[8]{x,y,z}) | IK legs keep the feet planted, coat of kids' things, many-eyed face, breathing | monsters_c_collector_hero, _scale (R6 hero), _face, _coat, _climb (up a plaster wall), _snatch |
| The Scarecrow King | `makeScarecrow({seed, detail})`; `makeCrow(scale, eyeColor)` is exported and reusable | 6.4 m burlap giant on rotten poles | `SCARECROW_POSES`: idle walk loom reach grab rise burst (keys: bob lean twist roll, hx hy hz, jaw, aL*/aR*, lL*/lR*, cL/cR, fly 0..1.6 crow burst, peek) | ember eyes flicker, chest light and 7 chest crows (heads turn, beaks open), straw wind, torn rags hang straight down and sway, the `rise` pose slumps, snaps upright and bursts a 22-crow flock from the chest | monsters_c_scarecrow_hero, _scale (R6 hero), _face, _reach (R6 victim), _crows (flock burst), _chest, _walk, _grab |
| The Moth Saint | `makeMothSaint({seed, detail, swarm:true})` | ~4.2 m, hovering fur-robed figure, wingspan ~7.5 m | `MOTH_POSES`: idle walk (glide) loom reach grab bless (keys: bob lean twist roll, hx hy hz, jaw, eo eyes open, pro proboscis 0..1, aL*/aR*, cL/cR, lLf lLk lRf lRk dangling legs, wo wings open, wa flap amplitude, wf flap Hz, hr halo turn) | two rings of baby teeth turn in opposite directions behind the head, feathered antennae twitch, wings flutter, cloth ribbons sway, a swarm of ~60 small moths orbits, halo light flickers; `bless` opens the eyes on gold rings and unrolls the proboscis from the toothy smile | monsters_c_moth_hero, _scale (R6 hero), _face, _reach (R6 victim), _bless, _wing, _walk, _grab |

Options worth knowing
- `detail: 'low'` cuts fur and card counts to a third (scarecrow) and lowers segment counts on all four.
- Scarecrow: `rise(t + 4.6)` is the burst mid-flight (the registry's `_crows` shot); `fly` alone drives the flock for custom timing.
- Moth Saint: `swarm:false` removes the orbiting moths; `parts.halo` / `parts.halo2` are the tooth rings, `parts.eyes[i].userData.lidP` the eyelid pivots, `parts.proboscis` the mouth anchor.

Known limits
- Scarecrow: straw at the elbows and cuffs still fans out a little; the mouth interior is dark (threads read as stitches); `burst` pose was only checked through the crows shot.
- Moth Saint: the robe is stacked torn-cloth ribbons that read as cut paper at some angles; a few hair ribbons can cross the face; swarm moths read as small brown V shapes; wing bands are subtle but a little plaid in close-up.
- Colossus and Collector were not re-shot this session (their shots date from the previous session and were reviewed OK).
- Shoot shared: flock + `tools/shoot.mjs`.
