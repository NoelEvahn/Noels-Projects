# In This World

Dark "In this town…" horror shorts (9:16, ~2 min, WORLD format in `../MASTER_PROMPT.md`): one rule, the hero (a teen) and the people he loves living with it, a twist that lands hard. Nothing goofy. Sets and props also come in a normal, lively daytime version (`mood: 'normal'`) for other genres. Violence is never shown directly: shadows, sounds, cutaways, what's left behind.

| Path | What |
|---|---|
| `STORIES.md` | Story bible: the nine stories, chosen episode order |
| `library/` | This series' own asset library: monsters, people, horror props, night sets, FX, shader kit |
| `library/BUILDER_RULES.md` | Rules for anyone building assets here |
| `library/shaders.js` | Procedural textures (`surface(kind)`), fur cards/shells, glow, light cones, fog, night stage + grade presets |
| `library/post.js` | Post pass: soft bloom, colour grade, vignette, grain, chromatic aberration |
| `library/viewer.html`, `library/tools/shoot.mjs` | Viewer + screenshot tool (serves `/lib/` = `../assets/library`) |
| `episode-N/` | Episodes (brief, source, final video) |

Look: **monsters and environments detailed** (textures, normal maps, fur, glowing eyes, fog, beams); **people are Roblox R6 blocky** (`library/people/r6.js`) with this series' own cast: a new hero, his sisters, crush, parents — not the doubling series' characters.
Reuse: the doubling series' library (`../assets/library`) is imported read-only via `/lib/...`; this folder never edits it.

Screenshots:
```
cd series-animation-guide/in-this-world/library
LIB_DEPS=<dir with node_modules: three@0.170.0, @fontsource/anton> NODE_PATH=$(npm root -g) node tools/shoot.mjs screenshots '<id regex>' 900 1200 [t]
```

## Scene transitions: two modes (user, 2026-12-04)
Every episode's BRIEF.md states which mode it uses.
- **CUTS (default; Episode 1 "The Knock" uses this):** separate shots and scenes joined by cuts, on the 0.4 s grid, 2-3 s per shot (`../docs/LOOK_AND_VIDEO.md` pacing rules). Cut on action; sound (door slam, knock, a scream cut off) carries the jump between places.
- **ONE-TAKE (continuous camera, no cuts):** the camera never cuts; it travels between places and characters as one move. Example: from the house, out through the window or door, along the street, over the town, in through the hospital's window. Move it in smart, motivated ways: pass through walls, windows, keyholes and doors; follow a character, a sound or a light; fly over roofs; shrink or grow through objects. Keep it physically readable (continuous speed, no hard whip), keep the camera out of geometry, and keep every set you pass through fully built along the path (set dressing, no empty backs). It makes long journeys quicker and avoids the "weird" jump a cut gives. Build it as one camera path through the world (one scene graph, sets placed side by side), not as stitched shots.
Mixing is allowed: a one-take move can open or close an episode that otherwise uses cuts. Pick one mode per episode and write it in the brief.

