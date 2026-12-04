# "In this world" builder rules (read fully before writing code)

Series: ~2 min vertical (9:16) horror shorts, "In this town, …" — one rule, the hero (a teen) and his family/crush live with it, a dark twist.
Tone: **dark, dread, nothing goofy.** Violence is never shown directly: shadows on walls, a door slamming, a shoe left behind, a scream cut off, a silhouette dragged out of frame. So monsters need **poses for reaching, looming, grabbing, dragging, crouching at a window**, and props that tell what happened after.

## Look (the user's split)
- **Monsters and environments: highly detailed.** Real texture work through `../shaders.js`: `surface(kind)` (procedural colour + roughness + normal maps: stone, mossStone, fur, flesh, porcelain, rust, brass, wood, rottenWood, bark, cloth, burlap, chitin, wax, skinPale, concrete, asphalt, brick, plaster, tile, glass, wetMetal), `furCards` (shard fur, the look of the reference monsters), `furShells` (soft fur/moss), `displace` (organic lumpy geometry), `eyeMat` + `halo` (glowing eyes, bloom catches them), `rimGlow`, `lightCone` (lamp/flashlight/flood beams), `fogCards`, `NIGHT.*` stage presets and `GRADE.*` post presets. Textures are allowed and wanted here (this overrides the old "geometry only" rule, which still applies to the doubling series library).
- **Monsters keep their own designs (they are NOT R6)**, rendered realistically: bevelled, textured, fur, cracks, glowing eyes, wrong proportions where it's scarier (too-long arms, too-tall). Giant ones are real giants (record `userData.heightM`). If a monster morphs from a person (e.g. the Tall Mother's disguise), only the person end of the morph is R6.
- **People (every human character): Roblox R6 blocky** (box head with a flat face decal, box torso, 4 box limbs, clothing as textures on the boxes, simple mesh hats/hair). Rig: `people/r6.js` (`makeR6(R6_PRESETS.hero)`). **Never use `/lib/character.js` for people.** This series has its **own new cast** (its own hero, sisters, crush, parents…), not the doubling series' hero or family.
- See `screenshots/core_surfaces.jpg` and `screenshots/core_fur_moon.jpg` for the kit in action.

## Code
- Plain ES modules, three.js 0.170.0: `import * as THREE from 'three'`. Import the shared series library with absolute paths: `/lib/util.js` (`rng, mat, glow, add, sph, box, cyl, cone, tor, rbox, shade, canvasTex, textBoard, clamp, lerp, smooth, easeInOut`), `/lib/sets/*.js`, `/lib/props/*.js`, `/lib/registry/*.js` packs (city, nature, landmarks, space, interiors, motion — see `/home/user/Noels-Projects/series-animation-guide/assets/library/INDEX.md` and `.../index/<pack>.md`). Reuse environments from there; tweak them for night/horror in your own files (wrap, re-light, re-texture, add decay), never edit the series library.
- In-folder imports are relative: `../shaders.js`.
- **Deterministic:** seeded `rng(seed)` only; no `Math.random`, `Date.now`, `performance.now`. Animation is a closed-form function of time: `update(t)`; never accumulate state between frames.
- **Rig API for every monster** (so episodes can animate them): `makeX(opts) -> { root, parts: {head, torso, armL, armR, legL, legR, jaw?, eyes?...}, pose(p), update(t), heightM }` where `pose(p)` takes named joint rotations, and export `X_POSES` with at least `idle(t)`, `walk(t)`, `loom(t)`, `reach(t)`, `grab(t)` plus the monster's signature move(s). Pivots at real joints (shoulder, hip, neck, jaw) so rotations look right. Feet at y=0, faces +Z, 1 unit = 1 m.
- **Performance** (software GL, ~1 s per 1080x1920 frame budget for a whole scene): InstancedMesh for anything repeated > ~20 times; fur card counts ≤ ~6000 per monster; texture size default 256 (512 only for hero surfaces); `detail: 'high' | 'low'` option.
- No clipping, no z-fighting (offset decals ≥ 0.005 m), no floating parts, no holes, no inside-out faces.

## Files you own (and only these)
- Module files named in your task (under `monsters/`, `people/`, `props/`, `sets/`, `fx/`).
- `registry/<pack>.js` — export `ITEMS`: `{ id, cat, title, note, stage, post, build(ctx) }`; `build` returns an Object3D or `{ obj, cam: {pos, target, fov, roll?}, update(t, cam), post? }`. Use `stage: NIGHT.moon` (etc.) and `post: GRADE.moon`. Ids start with `<pack>_`.
- `index/<pack>.md` — one table row per asset: function, options, size, poses, what animates, screenshot id(s).
- `screenshots/<id>.jpg` for every item you register. For each monster register at least: a hero shot (full body, moody), a **scale shot next to the hero** (`makeR6(R6_PRESETS.hero)`), a close-up of the face, and one action pose (reach/grab/loom).
Do NOT edit `shaders.js`, `post.js`, `viewer.html`, `registry.js`, other packs' files, or anything outside `in-this-world/library/`. If you need something in the shared kit, put a local helper in your own file and mention it in your report. Do not run git.

## Screenshots and self-review
```
cd /home/user/Noels-Projects/series-animation-guide/in-this-world/library
flock /tmp/claude-0/s/977053570405/scratchpad/shoot.lock env LIB_DEPS=/tmp/claude-0/s/977053570405/scratchpad/ws NODE_PATH=$(npm root -g) \
  node tools/shoot.mjs screenshots '^<pack>_<id>$' 900 1200 [t]
```
ALWAYS through `flock` (five builders share 4 CPUs). Shoot only the ids you changed. The optional last arg is the animation time t (default 0.6).
Then LOOK at every screenshot with the image reader and fix what fails: reads as nothing in a dark frame (use rim light, eye glow, a lamp cone — dark ≠ invisible), flat untextured surfaces, glitches, clipping, wrong scale, goofy/cute instead of scary. Iterate until each one is genuinely unsettling and reads in under a second.

## Deliverable
Quality over count. Finish with a short report: files, asset list (with rig/pose names), what animates, known limits.
