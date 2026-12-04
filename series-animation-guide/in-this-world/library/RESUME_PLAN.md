# Resume plan (after the usage-limit pause, 2026-12-04)

Do these in order when the user says their usage has reset.

1. **Planner writes `people/r6.js`**: `makeR6(preset)` is a Roblox R6 rig: box head with a flat face decal, box torso, 4 box limbs, clothing as canvas textures on the boxes, and mesh hats and hair. Joints: head, torso, armL, armR, legL, legR. Feet at y=0.
   - `R6_PRESETS` holds the new cast, invented for this series and not the doubling characters: hero (teen), sisters, crush, mum, dad, grandma, best friend, townsfolk.
   - Also: `R6_FACES` (decals) and `R6_POSES`.
   - Screenshot the cast lineup and send it to the user.
2. **Retrofit everything that used the round rig** (`/lib/character.js`) to `makeR6`:
   - `monsters/tall_mother.js`: the mum disguise becomes the R6 mum stretched too tall.
   - Scale and victim figures in `registry/monsters_a.js`, `registry/monsters_b.js` and `registry/monsters_c.js`. The Colossus stone faces become R6-style flat box faces.
   - `registry/core.js`: the fur demo figure.
   - `people/cast.js` and `people/poses.js`: rebuild on R6.
   - Any props or sets with people in them.

   Check with `grep -rn "character.js\|makeCharacter" --include=*.js .`; it must return nothing.
3. **Resume the five builders** with the R6 note: monsters A, B, C, people_props, sets.
4. **Report to the user:** when a monster or set is finished, send ONE screenshot that captures its look (send it as soon as it's done, not batched).

Status at the pause:
- **monsters A:** Tall Mother built, needs polish. Grinner, Choir and Reflection not started.
- **monsters B:** Timekeeper and Warden built, but some shots need re-framing. Eye has a rig, but needs fixes (faceted cloud lids, blown-out glow). Lantern not started.
- **monsters C:** Colossus done. Collector mostly done, but its latest shots haven't been viewed. Scarecrow and Moth Saint not started.
- **people_props:** 20 props written; only the door knock has been shot. The people are waiting for R6.
- **sets:** house hall, living room, kitchen and bedroom written; only part has been rendered. Plaza, cemetery, forest edge, clock tower, cornfield and the FX not started.
