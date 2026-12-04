# Handoff: In This World asset build (2026-12-04, after the usage-limit pause)

This replaces `RESUME_PLAN.md`. Read with `BUILDER_RULES.md`, `../STORIES.md` and `../README.md`.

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

## Step 1 (orchestrator, before any builder): write `people/r6.js`
- `makeR6(preset) -> { root, parts: { head, torso, armL, armR, legL, legR, face }, pose(p), setFace(name), update(t) }`.
  - About 2 m tall with hair; feet at y=0; faces +Z.
  - Pivots at the neck, shoulders (top of the arm) and hips (top of the leg), like R6.
  - Slightly bevelled boxes; matte plastic (rough ~0.6).
  - Clothing is canvas textures per box face (shirt front and back, sleeves, trousers or skirt, shoes).
  - Face is a decal plane on the head front (canvas: eyes, brows, mouth; Roblox-style faces).
  - Hair and hats are simple meshes: blocky hair caps, long hair panels, cap, beanie.
- `R6_PRESETS`, a new cast with distinct, readable colours and silhouettes:
  - the hero (teen boy)
  - 2 sisters (one older, one younger)
  - the crush
  - mum, dad, grandma
  - best friend
  - mayor, guard, shopkeeper, old neighbour
  - pyjama/night variants of the family
- `R6_FACES`: neutral, smile, scared (wide eyes), terror, crying, numb, scream, plus a slightly-wrong version for the Tall Mother's mum disguise (too-wide smile).
- `R6_POSES`: idle, walk, run, cower, frozen, peek, listenAtDoor, scream, beingDragged, reach.
- Register `core_r6_lineup` and `core_r6_poses` in `registry/core.js`, screenshot them, and send the lineup to the user.
- Then swap the `core_fur_moon` figure to R6.

## Step 2: five fresh builders, one section each

Each gets: BUILDER_RULES.md, the "Confirmed decisions" above, its section below, and "use `people/r6.js` for every person".

Shoot command (always through flock):
```
cd /home/user/Noels-Projects/series-animation-guide/in-this-world/library
flock <scratchpad>/shoot.lock env LIB_DEPS=<dir with node_modules three@0.170.0 + @fontsource/anton> NODE_PATH=$(npm root -g) node tools/shoot.mjs screenshots '^<id>$' 900 1200 [t]
```
A new session must install the deps into its own scratchpad: `npm i three@0.170.0 @fontsource/anton@5.1.0`. Then update the paths in BUILDER_RULES.md.

### A. monsters_a
Files: `monsters/tall_mother.js`, `monsters/grinner.js`, `monsters/choir.js`, `monsters/reflection.js`, `registry/monsters_a.js`, `index/monsters_a.md`.
- **Done:** Tall Mother: ~4 m, porcelain mask, nightgown, backward knees, `disguise` morph. Poses idle, walk, peek, knock, loom, reach, grab, drag, headTilt. Registered shots: hero, scale, disguise; the screenshots folder has more (walk, knock, peek, drag, face, headtilt).
- **Fix first:**
  - Make the disguise start (`disguise: 1`) the R6 mum, stretched slightly too tall, with the too-wide-smile face. Keep the morph toward the monster.
  - Scale shot uses the R6 hero.
  - Fix the peek pose; add hair sheen.
- **Then build:** the Grinner, the Choir, and the Reflection (= the **R6 hero** gone wrong: cracked-glass look, black glossy eyes, too-wide still smile, mirrored). Full specs are in the original task text in BUILDER_RULES/STORIES; the old brief: Grinner = black shard fur + wall of square teeth, ~3 m, too-long arms; Choir = 3.5 m wet flesh column of many mouths.
- Write `index/monsters_a.md`.

### B. monsters_b
Files: `monsters/b_kit.js`, `monsters/timekeeper.js`, `monsters/warden.js`, `monsters/eye.js`, `monsters/lantern.js`, `registry/monsters_b.js`, `index/monsters_b.md`.
- **Done:** Timekeeper rig and shots (hero, scale, face, reach). Warden rig plus cage (hero, scale, face, reach, lock). Eye rig with one shot (eye_face).
- **Fix:**
  - Delete the `monsters_b_dbg_*` items.
  - Re-frame the Warden hero and Timekeeper reach shots.
  - Eye: faceted cloud-lid lumps (smooth them); sclera and glows are blown out (tone down).
  - Scale heroes: R6.
  - Several Warden screenshots are missing from `screenshots/`; re-shoot all of pack B.
- **Then build:** the remaining Eye shots (street-level view up past houses), and the Lantern (fur mountain ~20 m, furnace slit eyes, `dim` option).
- Write `index/monsters_b.md`.

### C. monsters_c
Files: `monsters/colossus.js`, `monsters/collector.js`, `monsters/scarecrow.js`, `monsters/moth_saint.js`, `registry/monsters_c.js`, `index/monsters_c.md`.
- **Done:** Colossus, reviewed and good; its stone faces stay as they are (monster part). Collector mostly built.
- **Fix:**
  - Scale and victim heroes become R6 (`colossus_scale`, `colossus_reach`, `collector_scale`; `registry/monsters_c.js` uses `hero()` and `POSES` from the old rig).
  - Re-shoot and view `colossus_reach` (new camera, cowering victim).
  - Collector:
    - The face reads cartoonish ("Jason mask", googly eyes); make it unsettling.
    - The coat items read as red and green blocks; they need to read as real backpacks, shoes and jackets.
    - The climb shot is too dark (a lamp and a brighter stage were just added; check them).
    - View all Collector shots.
- **Then build:** Scarecrow King (burlap head, sickle crown and fingers, straw, crows in its chest, ~6 m) and Moth Saint (moth wings with eye spots, baby-tooth halo, ~4 m).
- Write `index/monsters_c.md`.

### D. people_props
Files: `people/cast.js`, `people/poses.js`, `people/people_items.js`, `props/horror_*.js`, `registry/people_props.js`, `index/people_props.md`.
- **Done:** 20 props in `props/horror_items.js` and others; only `people_door_knock` has been shot.
- **Do:**
  - Delete every `dbg_*` item and `screenshots/dbg_*.jpg`.
  - Rebuild `cast.js`, `poses.js` and `people_items.js` on R6. Use extra cast and poses beyond what's in r6.js, in your own files; do not edit r6.js.
  - Shoot and review every prop, fixing what fails.
  - Pose sheets and crowd: `fearfulCrowd` with R6 people.
  - Write `index/people_props.md`.

### E. sets
Files: `sets/*.js` (house, nightStreet, town, flora, kit), `fx/*.js`, `registry/sets.js`, `index/sets.md`.
- **Done:** house hall, stairs, up_hall, porch and front exterior, plus the night street (shot). `buildLiving`, `buildKitchen` and `buildBedroom` are written, but not yet rendered.
- **Do:**
  - Render and fix living room, kitchen and bedroom.
  - Retune the hall and up_hall lighting.
  - Build the plaza (cage anchor, floodlights), cemetery, forest edge, clock tower square and cornfield.
  - Build an FX demo item.
  - Any scale figures are R6.
  - Write `index/sets.md`.

## Step 3: orchestrator review
- After each builder finishes:
  - Look at its screenshots.
  - Send the user one screenshot per finished monster or set.
  - Check `grep -rn "character.js\|makeCharacter" --include=*.js .` returns nothing.
  - Commit and push to `main`.
- Then plan Episode 1, "The Knock": BRIEF.md per `../../MASTER_PROMPT.md` WORLD format.
