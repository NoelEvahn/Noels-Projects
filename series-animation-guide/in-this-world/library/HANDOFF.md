# Handoff: In This World asset build (2026-12-04, second pause at the usage limit)

This replaces the previous handoff. Read with `BUILDER_RULES.md`, `../STORIES.md` and `../README.md`.

## Confirmed decisions (the user's own, don't re-ask)
- **Series:** dark "In this town…" horror shorts, about 2 min, 9:16. Nothing goofy. Violence is never shown directly: shadows, sound, cutaways, what's left behind.
- **Episode 1 is "The Knock"** (story 3 in STORIES.md), with the Tall Mother.
- **People:** every human character is **Roblox R6 blocky**: box head with a flat face decal, box torso, 4 box limbs, clothing as textures on the boxes, simple mesh hats and hair. References are a classic R6 noob with a cap, and an R6 girl in a black and red sailor outfit with long brown hair and wide cartoon eyes.
- **New cast:** the series has its **own invented cast**: a teen hero, his **sisters**, his **crush**, mum, dad, grandma, best friend, townsfolk. **Never** use the doubling series' hero or family, or `/lib/character.js`, for people.
- **Monsters keep their designs and are NOT R6.** Where a monster morphs from a person, only the person start of the morph becomes R6. The Tall Mother at `disguise: 1` passes as the R6 mum; her monster end state stays as built.
- **Detail split:** monsters and environments are highly detailed (textures, fur, glow, fog); people are simple and blocky.
- **Screenshots to the user:** when a monster or set is finished, send the user **one** screenshot that captures its look, right away.
- **Git:** commit and push straight to `main`. No branches, no worktrees.
- **Builders:** Sonnet 5.5 High, one area each, own files only (BUILDER_RULES.md).
- **Usage limit:** follow the user's own instructions.
- **Lively versions too (user, 2026-12-04):** houses, towns and places should not only be dark and dilapidated. Keep every horror version, and add a **normal version**: bright, lively, well-kept, lived-in (daytime, warm colours, clean paint, flowers, curtains, lit windows, people's things). Mostly **small towns and villages**, plus nature such as **mountains**, so the library serves many genres. Build it as an option on the same builder (`mood: 'normal' | 'horror'`, default stays horror) rather than a second copy. Day lighting: `DAY.sunny / golden / snow / overcast / interior` stages and `GRADE.sunny / golden / snow / overcast / interiorDay` in `shaders.js`.
- **Episode 2 is story 10, "Feeding the Gods"** (the icy mountain town that feeds ice to the gods; see STORIES.md), after Episode 1.

## Where things stand (updated 2026-12-05: all five builders finished)
- **All monsters done and sent to the user:** Colossus, Collector, Scarecrow King, Moth Saint, Tall Mother, Grinner, Choir, Reflection, Timekeeper, Warden, Eye, Lantern.
- **Night sets done:** hero house (interior + exterior), street, plaza, clock tower square, cemetery, forest edge, cornfield, FX demo.
- **Normal (day) versions done:** house rooms + exterior, street, plaza, clock square (`mood: 'normal'`, ids `sets_*_day`), new village (`sets_village_*`), 12 house props (`people_*_day`).
- **People + props done:** R6 cast, crowds, shoes, 18 horror props.
- **Episode 2 (`ice` pack) done:** mountains day/night, icy village (lively + horror), bunker hatch, machinery hall (wide, crusher, mat, jam, horror), steam sea, world below, cliff swarm.
- **Indexes:** `index/{monsters_a,monsters_b,monsters_c,people_props,sets,ice}.md`.
- **Known polish items:** Moth Saint robe reads a bit like cut paper; steam-sea clouds are smooth balls, not volumetric; pink patches on the house roof in `sets_house_house_front_day`; Reflection cracks a little thick.
- **Next:** Episode 1 "The Knock" BRIEF.md (per `../../MASTER_PROMPT.md` WORLD format), then Episode 2 "Feeding the Gods".

## Setup for the new session (orchestrator)
1. Toolchain in the new scratchpad: `npm i three@0.170.0 @fontsource/anton@5.1.0`, then replace the scratchpad path in BUILDER_RULES.md's shoot command.
2. The builders' notes below mention helper scripts (`shoot.sh`, `shootb.sh`) in the old scratchpad; those are gone. Use the flock shoot command in BUILDER_RULES.md.
3. Give each builder a progress signal: append `DONE <pack> <asset> <best screenshot id>` to `<scratchpad>/progress.log` when an asset is finished; the orchestrator watches it, reviews the shot, sends the user one screenshot, commits and pushes to `main`.
4. Start five fresh Sonnet 5.5 High builders, one per section below, each with BUILDER_RULES.md, "Confirmed decisions" and its own section.

## Step 2: five builders, one section each
Each builder's own notes from the end of this session follow, lightly edited. Paths are under `series-animation-guide/in-this-world/library/`.

### A. monsters_a

Files: monsters/tall_mother.js, monsters/grinner.js, monsters/choir.js, registry/monsters_a.js (also holds Grinner + Choir scenes). index/monsters_a.md NOT written yet.
No /lib/character.js imports remain in my files (grep clean). Registry loads. Shoot: see BUILDER_RULES.md (flock + shoot.mjs, 900 1200).

#### Done (reviewed OK, DONE lines logged)
- Tall Mother: ids monsters_a_tall_mother_{hero,face,reach,walk,knock,headtilt,drag,peek,scale,mum,disguise}.
  - disguise 1 = R6 mum (R6_PRESETS.mum, setFace('wrongSmile'), scaled 1.18 tall, thin x, +0.14 skin-box neck). Embedded in tall_mother.js as parts.r6.
  - d 0..0.55 monster (own lathe rig, humanises to M_MAX 0.35), 0.55..0.66 plain opacity cross-fade (transparent + depthWrite off only during blend), 0.66..1 R6 mum shrinks from 3.4 m to 2.3 m. R6 copies the solved monster arm/leg/head directions each pose().
  - Peek fixed (mask at peephole, pos z, camera behind/side), hair sheen added (fresnel + strand bands in hairMat), scale shot uses R6 hero.
  - Note: some tall_mother shots (face/reach/walk/knock/headtilt/drag/hero) were last shot at 700x933; reshoot at 900x1200 for consistency. Knock fist/door contact not verified.
- Grinner: monsters/grinner.js, makeGrinner / GRINNER_POSES {idle, walk, loom, reach, grab, grin, window}. ~3 m, shard fur, 3 rows of square teeth (instanced), jaw hinge, slit eyes, long arms with claws, IK rig like Tall Mother (copied solve2/setLimb).
  - ids monsters_a_grinner_{hero,face,grin,reach,walk,scale}. Orchestrator approved. Not shot yet: loom, grab, window poses (no registry items; add if wanted).

#### Partly done: Choir (monsters/choir.js, makeChoir / CHOIR_POSES {idle, walk, loom, reach, grab, call})
- Exists and animates: 14 stacked lumpy flesh rings (bend/lean/wave ripple), flat base mass, wet puddle, 2 tendril arms (7 links, FK, mouth at tips), big mouth on top, ~60 mouths with lips/teeth/hole/tongue that open as syllables (call, gape, murmur params).
- Registry ids exist: monsters_a_choir_{hero,face,call,reach,loom,scale}; only hero and call were shot (latest hero shot reviewed, call shot is stale). No DONE line.
- What is wrong (fix list):
  1. Mouths read as pink slits/claws, not mouths: teeth almost never visible, lips too thin and curved wrongly, mostly closed. Make them bigger, deeper, with clear dark throat + visible teeth even at idle (raise base open to ~0.25, idle call higher), thicker flesh lip pad, maybe a flesh dimple around each.
  2. Mouths are wrapped round a cylinder (wrap() in choir.js) but still float/poke on the scalloped rings and the base mass; consider flatter rings (less scallop), or fewer, larger mouths placed by raycast.
  3. Body reads as a stack of donuts/worm tower; add irregular growths, vertical folds, drips, a few more varied ring radii; make it creepier (paler wet grey flesh, darker mouths). Colours currently salmon/purple.
  4. Tendrils are plain hot-dog tubes (idle hang looks like stubby arms); give them more curl/taper, thinner at the tip, and check the reach/grab poses (the arm out/fwd parametrisation: out = angle from straight down, fwd = swing from sideways to +Z, shoulder rotation order YZX).
  5. Top mouth ring floats on the cap; seat it into the top ring, tilt forward.
  6. Shoot and review face, reach, loom, scale, call at 900x1200; then DONE line.

#### Not started
- Reflection (monsters/reflection.js): the R6 hero gone wrong (cracked-glass look, black glossy eyes, too-wide still smile, mirrored). Plan: makeR6(R6_PRESETS.hero) + overrides; glass-crack overlay (canvas cracks on a shell slightly larger than the boxes or facet decal), glossy black eyes via a custom face (own decal plane, R6 face decals are made inside r6.js, do not edit it), mirror (negative X scale or pose flipped) and a lag-by-one-second update(t) = pose(t-1) variant, plus an opposite-side mirror plane with cracks as the scene. Needs: makeReflection(opts) -> { root, parts, pose, update, heightM }, REFLECTION_POSES {idle, walk, loom, reach, grab, + 'still' (stays while the real hero moves)}, registry items (hero, scale, face, reach) and DONE line.
- index/monsters_a.md (table: function, options, size, poses, animates, screenshot ids) for all four monsters.

#### Known issues / tips
- Software GL: one shoot ~2-8 s; the disguise strip item is slow (~8 s).
- furCards instance cards parent to an invisible sampling mesh trick (grinner.js fur(): sample mesh never added, cards added to the pivot group).
- Local helpers (no shared-kit edits): solve2/setLimb IK in tall_mother.js and grinner.js, limbGeo/ellipsoid in grinner.js, mouthGeo/wrap in choir.js, monScene()/spot()/porch()/heroR6() in registry/monsters_a.js.
- Progress log lines already appended: Tall Mother (x2, latest after the fix), Grinner.

### B. monsters_b
Lib: /home/user/Noels-Projects/series-animation-guide/in-this-world/library. Shoot helper: /tmp/claude-0/s/706719734397/scratchpad/shootb.sh '<id regex>' [w h t] (flock built in; ~30 s startup). Shots at 600x800 for review; final shots should be 900x1200 (default of the script).

#### Done (reviewed OK, DONE lines appended)
- Timekeeper: monsters_b_timekeeper_{hero,scale,face,reach}. Reach re-framed (street with houses, hand reaching, face turned to camera). Scale uses R6 hero.
- Warden: monsters_b_warden_{hero,scale,face,reach,lock}. Hero = leanOnBars from a high 3/4 view; face camera above the gate lintel; scale/reach R6 hero (cower). dbg items and screenshots deleted.
- Eye: monsters_b_eye_{face,street,scale,beam}. Lids now welded smooth lumps with triplanar vertex-colour shading (no facets), sclera/iris/glows toned down, EYEGRADE post. Street shots use b_kit street(); beam shot has R6 hero lifted in beam + shoes on road.
- /lib/character.js import removed from registry/monsters_b.js (R6 only via people/r6.js, withHero helper).

#### Partly done: Lantern (monsters/lantern.js, registry items monsters_b_lantern_{hero,scale,face,reach,dim,pupils})
Rig exists: makeLantern({dim, face, light, detail}), LANTERN_POSES idle/walk/loom/reach/grab/blaze/dimOut/lookDown, shard fur, furnace-slit eyes (canvas lens), embers, eye+underglow lights. hero/face/dim look good (creepy). Last shoot of scale/reach reviewed; dim, pupils and hero (after the underglow light) NOT re-reviewed.
Fix list:
1. Arms are invisible/too dark (reach shot shows no arm; hero shows only claw tips): check arm geometry/pose (shoulder pivot torso (±7.4,7.6,1.6)), probably buried in the mound fur or unlit; lift reach arm, brighten, maybe tweak low2 underglow.
2. lantern_scale: R6 hero not visible (only dark box at right edge); place hero ~ (0,0,24) in profile, lit, camera framing him + creature; was at (3.2,27).
3. lantern_face: over-lit warm wash on fur (lights 20/85/60 too strong at close range); lower for close-ups or per-item `light` option (opts.light gain exists).
4. Review lantern_dim (dim 0.9) and lantern_pupils (Grandma face via R6 grandma face map in round pupils, face:1) for the first time.
5. Hero looks fine but silhouette is a blob; consider taller hump / head sizing if time. Cards total ~5000 (budget 6000).
Then append DONE for Lantern (best shot probably monsters_b_lantern_face or hero).

#### Not started
- index/monsters_b.md (one row per asset: function, options, size, poses, animates, screenshot ids). Rig info: Timekeeper 26-28 m (TIMEKEEPER_POSES idle walk loom reach grab jawOpen freezeTime), Warden 15.2 m + cage (WARDEN_POSES idle walk loom reach grab leanOnBars reachThrough headTilt; makeWardenCage {locked, ajar}), Eye 100 m ball radius (EYE_POSES idle walk loom reach grab blink stare; opts size, beamLength, beamWidth added), Lantern 20 m. Also the index folder does not exist yet (mkdir index).
- Re-shoot all of pack B at 900x1200 after final fixes (earlier shots were mixed 600x800/900x1200); view timekeeper_face once more (slightly low framing, acceptable).
- Send user one screenshot per finished monster (orchestrator).

#### Files owned
monsters/{b_kit,timekeeper,warden,eye,lantern}.js, registry/monsters_b.js, screenshots/monsters_b_*.jpg.
Local helpers: b_kit.js got street({seed,z0,z1,road,lit,lampEvery}) (houses/lamps/windows, userData.update), boxUV now creates missing uv/normals; eye.js got mergeVertices import and beamWidth option; registry has withHero(g,x,z,ry,pose,t,y,tweak), eyeStreet(), lanternScene().
Known minor: eye roof tint pale in lit shots; Eye lightning bolts mostly hidden by lids in face shot.

### C. monsters_c
Files: monsters/colossus.js, collector.js, scarecrow.js, registry/monsters_c.js. NOT yet existing: monsters/moth_saint.js, index/monsters_c.md.
Registry loads (all shots rendered OK on last run). No /lib/character.js import left; people via ../people/r6.js (hero(x,z,ry,act,t) helper in registry; act = R6 pose name).

#### Done (reviewed OK, DONE lines already logged)
- The Colossus: ids monsters_c_colossus_{hero,scale,face,reach,walk,punch,kneel}. scale + reach now R6 (reach = low wide-angle cam, R6 victim cowering under hand, streetlamp + point light). walk/punch/kneel/face/hero not re-shot this session (unchanged, previously good).
- The Collector: ids monsters_c_collector_{hero,scale,face,coat,climb,snatch}. coat = new extra close-up shot. Items rebuilt as textured slabs (backpacks w/ canvas texture, hoodies, sneaker pairs on laces), shingled rows. Face = child-sized wrong face (sunken black eye holes, lank fringe, small round mouth, tiny extra beads). Hero reframed (frontal, no leg across body), wall = smooth plaster (brick moire removed; alley() has `brick` option).

#### Partly done: Scarecrow King (monsters/scarecrow.js, exports makeScarecrow, SCARECROW_POSES, makeCrow)
Rig: parts root,hips,torso,neck,head,jaw,armL/R,foreL/R,handL/R,legL/R,shinL/R,footL/R,eyes,chestCrows,flock. Pose keys bob lean twist roll hx hy hz jaw aLf aLs aLe aLr (aR*), lLf lLs lLk (lR*), cL cR, fly (crow burst 0..1.6), peek. Poses: idle walk loom reach grab rise burst. 6.4 m, burlap sack head split cranium/jaw, taut threads across torn mouth, sickle crown, sickle-blade fingers, chest hole with 7 crows, ember eyes, straw via furCards.
Registered (shot, rendered): monsters_c_scarecrow_{hero,scale,face,reach,crows,chest} (cornfield helper cornfield() in registry, instanced stalks, `lane` clears corn in front of camera).
Fix list:
1. Face shot: too dark; raise front fill (PointLight in scarecrowScene) or rim; jaw/mouth interior not readable; burlap reads as basket weave.
2. Straw cards read as porcupine spikes: shorter, wider, fewer, less saturated orange (they pick up chest light).
3. Chest crows: heads read as dark beads at distance; check chest + crows shots after crow rework (slimmer body, long neck, long beak, scale 1.0) - NOT viewed after the rework. Flock burst (`rise` pose, fly) not viewed since changes.
4. Hero: legs thin/dark, silhouette weak; head halo was too big (now 0.38). Scale shot, crows, chest not reviewed this session at all.
5. Reach: victim now under right hand (hand ~(-1.6,0.94,2.5) with reach pose lean .75); looks ok-ish, fingers hard to see in the dark.
6. No DONE line yet for Scarecrow.

#### Not started
- Moth Saint (~4 m): plan = hovering pale fur-robed figure, moth wings with eye spots (canvas texture on shape geometry, flutter), pectinate antennae, baby-tooth halo (instanced teeth ring, slowly spinning), faint serene wrong face. Rig keys idea: hover bob, lean, hx hy hz jaw, arms a*, wings wf/wo, halo spin. Poses idle walk(glide) loom reach grab + bless. Shots needed: hero, scale (R6 hero), face, one action. Register in registry/monsters_c.js (append before the closing, after Scarecrow block), file monsters/moth_saint.js.
- index/monsters_c.md (one table row per asset: function, options, size, poses, animates, screenshot ids).

#### Local helpers / notes
- makeCrow(scale, eyeColor) in scarecrow.js (reusable). cornfield(), alley(), road(), village(), lampPost() live in registry/monsters_c.js.
- Collector options: makeCollector({seed, detail}); poses idle crawl walk loom climbWall reach grab snatch.
- Stage presets used: BIG (colossus), ALLEY (sodium), FIELD (moon, front fill via PointLight).
- Shoot: flock <scratchpad>/shoot.lock env LIB_DEPS=<scratchpad>/ws NODE_PATH=$(npm root -g) node tools/shoot.mjs screenshots '^monsters_c_<id>$' 900 1200 [t]. Debug trick: console.warn in update shows in the shoot output.
- Another builder's pack (monsters_a) once logged "Identifier lightCone already declared": not mine.

### D. people_props
No git. Shoot via /tmp/claude-0/s/706719734397/scratchpad/shoot.sh '<regex>' (env W/H; default 900x1200; people sheets + shoes_family use W=1400 H=900). stack.sh crops; montage dir pp/.

#### DONE (reviewed OK) - people half, on R6 (no character.js/makeCharacter)
people/cast.js (CAST, makeCast, makeFamily, makeNight, fearfulCrowd(seed,n,{area,focus,shape,poses,night}), kit addRobe/addSlippers/addBackpack/addDutyKit/addScarf)
people/poses.js (HORROR_POSES, actH, setFaceX tapeSmile/hollow/sleepy/rictus, holdProp, blanketFor)
people/people_items.js ids: people_lineup_young/night/town/extra, people_poses_a/b, people_pose_door_a/b, people_pose_corner, people_pose_bed, people_pose_flashlight, people_faces, people_faces_extra (tapeSmile faint but ok), people_crowd, people_crowd_arc. DONE line written (people/crowd set -> people_lineup_night).

#### PARTLY DONE
- Shoes (props/horror_door.js shoe()/shoePile() rebuilt as blocky R6-style boxes; porch scenes in horror_items.js re-lit). people_shoes_family (1400x900), _pair, _child shot and acceptable; could still use: warmer lighting, child's sock/lace still hot-white bloom, optional green wellies for Pip. Not yet signalled DONE.

#### NOT STARTED (all props still in first-pass state; screenshots in screenshots/people_*.jpg are old)
Fix list (horror_items.js lighting mostly; lower spot/point intensities, bloom blows paper/emissive):
- door_knock: too orange, door should read painted green; tame letterbox/hinge hot spots (lower 0xffa860 point + spot; add cool fill).
- door_open: far too dark; add interior fill (warm point ~6), frontal-ish camera, light fan on floor.
- door_feet: only light bars visible; pull camera back (~[0.3,0.45,2.3], fov 42), light lower door/wall so two foot-gaps read.
- coat_hooks: scarf is a glowing red stripe column (blown), coat ok; lower lights, darker scarf colour.
- photo_wall: BLOWN-OUT frames (spot 60 -> ~12, points lower) AND drawPerson()/drawPhoto in horror_home.js still paints old rounded cast; repaint as R6 blocky cast (square heads, box torso/limbs, hero red cap/shirt, etc.).
- calendar_clock: calendar glows (spot 28 -> ~7); clock ok; red digital clock fine.
- phone: camera/framing wrong (blue blur); frame phone screen flat on sheets from above-side, lower halo, shorter fog.
- flashlight: body hard to see; brighter fill, camera show body + beam from the side.
- candles: bloom too wide (halo size/threshold), reduce halo 0.2 -> 0.12.
- mirror: remove bokeh dots (foxing circles in paint(), ~260 arcs -> fewer/smaller/darker), show the figure (figure alpha), lower emissiveIntensity 0.55.
- lottery: ok-ish, reduce drum glow.
- coffin: closer camera, better floor, tone down candles.
- graves: fine.
- smile_tape: too glowing, wall should fill frame (add plaster wall behind, scale tape up, spot 45 -> ~10).
- knife_block: floor tiles/colour odd, missing slot not obvious, block red; check wood/lighting.
- tap: ok (check bloom).
- scratches: too hot (spot 80 -> ~25).
- drawing: totally blown (spot 40 -> ~9, points 5/3 -> 2.5/2).
Then shoot each at 900x1200 and view.

#### Remaining chores
- Delete people/dbg_tmp.js, remove `import DBG` + `...DBG` from registry/people_props.js, rm screenshots/people_dbg_*.jpg (21 files).
- Write index/people_props.md (dir doesn't exist): one row per asset (function, options, size, poses, animates, screenshot id).
- Append DONE line for props set (best id e.g. people_candles or people_coffin) when finished.
- grep -rn "character.js\|makeCharacter" in my files (should be clean). registry/monsters_a/b/c.js still import character.js (not mine).
- Final report via SubagentHandback.

#### Files (mine)
people/{cast,poses,people_items,dbg_tmp}.js, props/horror_{door,home,items,kit,scene_bits,town}.js, registry/people_props.js, screenshots/people_*.jpg
Notes: nightRoom floor period:1 already applied via sed to all surface('wood'/'tile'); NIGHT.interior fog 4-22 blacks out far scenes (people STAGE uses fog [0x0a0908,18,70]); software GL so size affects framing.

### E. sets
Rules: touch only sets/*.js fx/*.js registry/sets.js index/sets.md screenshots/sets_*.jpg; no git; shoot via
/tmp/claude-0/s/706719734397/scratchpad/shoot_sets.sh '^sets_xxx$' 0.6 900 1200 (flock inside); seeded rng only; R6 only via people/r6.js.

#### Done (shots reviewed OK; DONE lines appended)
hall (sets_house_hall), living room (sets_house_living_tv, living_sofa), kitchen (sets_house_kitchen_sink), bedroom (sets_house_bedroom, bedroom_door, bedroom_bed),
cemetery (sets_cemetery_gate/graves/mausoleum/grave/scale), forest edge (sets_forest_edge/trail/flashlight/back/scale), cornfield (sets_corn_road/wall/post/crows/scale).

#### Partly done
- plaza (sets_plaza_wide/cage/scale/lottery/hall) and clock tower (sets_tower_up/square/face/fountain): built + registered, but last tweaks (spots 170 not 420, cobble repeat 30, stucco 0x6a665a) NOT re-shot. Re-shoot, check hero not blown white, plaza_wide is dark (maybe raise STAGE_PLAZA fill/hemi). Then DONE lines "plaza sets_plaza_cage", "clock tower square sets_tower_square".
- up_hall / stairs_up / stairs_down / hall_door / kitchen_fridge / *_window cams: shot earlier, not given a final look; up_hall lighting retuned (fills in house.js furnish). No DONE line yet for up_hall, stairs, street/porch/front.
- FX demo: fx/demo.js written (buildFxDemo, FX_STAGE, FX_POST, FX_CAMS alley/closeup) and passes node --check, but NEVER run, NOT registered, NOT shot. API guesses to verify against fx/*.js headers (rain ripples opts, lightning attach/k/update, breathVapour opts, dustMotes beam opts, embers opts, flicker opts, shadowCaster opts, fogCards signature, puddles list format, MAT.brick). To register: in registry/sets.js import {buildFxDemo,FX_STAGE,FX_POST,FX_CAMS} from '../fx/demo.js' and push item id 'sets_fx_demo' (mirror addLoc but with FX_STAGE); stage must be static per item (viewer calls makeStage before build).

#### Not started
- index/sets.md (index/ folder doesn't exist: create it; one row per asset: function, options, size, poses, animates, screenshot ids).
- FX demo DONE line.

#### Known issues / fix list
- forest from_inside cam: big dark pine near camera; offset cam x toward trail centre.
- pines faceted close-up; fridge has weak cold glow; puddles read as black discs; bedroom wall slightly saturated blue (acceptable).
- Fixed earlier (mention in report): buildStreet `ups` were never run (nightStreet.js now merges ups into updatesOf list); flora.js cornGeo merge bug (uv attr deleted).

#### Files
sets/kit.js (+paintMat), sets/house.js (fills via h.fills scaled by insideK, INTERIOR_CAMS), sets/nightStreet.js, sets/flora.js, sets/town.js (existing),
sets/locations.js (STAGE_OPEN/PLAZA/TOWER, POST_OPEN, openBase, finish, addFigures, beam, buildPlaza, buildClockSquare),
sets/wilds.js (STAGE_CEMETERY/FOREST/CORN, buildCemetery/ForestEdge/Cornfield), fx/demo.js (new, unverified), registry/sets.js (addLoc helper chooses stage by id.split('_')[1]), screenshots/sets_*.jpg.
R6 poses used: frozen, idle, listenAtDoor (hero preset). Animates: clock hands + red second hand, flicker floodlights, crows, windmill, scarecrow burlap, TV, fridge flicker, fog.

#### Orchestrator review fix list (kitchen, cemetery, cornfield APPROVED; do these next)
- forest_trail: pines are flat low-poly facets, read plain. Needs bark/needle texture, more fog, a light source, more detail (flora.js pines).
- living_tv: sofa back fills the lower half of the frame. Reframe (INTERIOR_CAMS living_tv in house.js).
- bedroom: foreground chair blocks the frame and the room reads flat. Move cam/chair, add depth lighting (INTERIOR_CAMS bedroom in house.js).
- hall: giant cropped lampshade top-left. Move camera and/or pendant (INTERIOR_CAMS hall / hall pendant in house.js).

### New work for the lively versions and Episode 2 (added 2026-12-04, after each builder's fix list)
- **B (after Lantern + index):** new pack `ice` (`registry/ice.js`, already listed in `registry.js` PACKS; files `sets/mountains.js`, `sets/ice_town.js`, `index/ice.md`, `screenshots/ice_*.jpg`). Build: snowy mountain range + peaks (rock, snow, pines, valley; reusable for any genre, day and night); the sunny icy mountain-top village (lively: timber houses, smoking chimneys, banners, ice-digging pits with R6 diggers, collectors' ball-shaping benches, droppers at the sacred drop hole/shrine); the steam sea round the peak hiding the world; the bunker hatch, and the machinery hall (ice balls rolling on a conveyor, crusher/compressor, glowing heat mat, steam pipes and vents, a jam point); the clear view of a beautiful world below once the steam lifts. `mood` normal/horror where it makes sense (sky going dark).
- **D (after the props fix list):** a **normal version** of the house props (door, coat hooks, photo wall, calendar/clock, phone, flashlight, candles, mirror, knife block, tap, drawing, shoes): clean, bright, lived-in, `mood: 'normal'`; register `people_*_day` ids, lit with `DAY.interior`/`GRADE.interiorDay`.
- **E (after its fix list):** a **normal version** of the house rooms (hall, living room, kitchen, bedroom, up hall, stairs) and of the town street / plaza / clock square: sunny, lively, tidy, flowers, curtains, colourful doors, R6 townsfolk; plus a small **village** set (cottages, lane, well, market stalls, fences, fields). `mood` option on the existing builders; `sets_*_day` ids.

## Step 3: orchestrator review (unchanged)
- After each finished asset: look at its screenshots, send the user one per finished monster or set, check `grep -rn "character.js\|makeCharacter" --include=*.js .` returns nothing, and commit + push to `main`.
- Then plan Episode 1, "The Knock": BRIEF.md per `../../MASTER_PROMPT.md` WORLD format.
