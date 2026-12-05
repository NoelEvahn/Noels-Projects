// Regenerates BRIEF.md's tables from src/timeline.js (the single source of truth): node tools/make_brief.mjs
import fs from 'fs';
import * as T from '../src/timeline.js';
const f1 = (x) => x.toFixed(1);
const chName = { 1: 'I. THE RULE', 2: 'II. ONE YEAR AGO', 3: 'III. TONIGHT', 4: 'IV. THE DOOR' };
const shotRows = T.SHOTS.map((s) => `| ${s.i + 1} | ${f1(s.t)}-${f1(s.t + s.d)} | ${f1(s.d)} | ${s.id} | ${s.note} | ${s.hit} | ${s.motion} | ${s.ref} |`).join('\n');
const who = { narr: 'Narrator (Piper en_US-ryan-high)', mum: 'Mum in the house (Kokoro bf_emma, faint low double)', realmum: 'Mum outside (Kokoro bf_emma)', pip: 'Pip (Kokoro bf_lily, +3 st)', mara: 'Mara (Kokoro bf_isabella)', jonah: 'Jonah (Kokoro bm_lewis)' };
const speech = T.LINES.map((l, i) => { const n = T.LINES[i + 1]; return `| ${l.id} | ${f1(l.t)} | ${n ? f1(n.t) : '120.0'} | ${who[l.who]} | ${l.fx ?? '-'} | ${l.text} |`; }).join('\n');
const knocks = T.KNOCKS.map(f1).join(', ');
const md = `# Episode 1: "The Knock"

**Format: WORLD** ("In this town...", \`../../../MASTER_PROMPT.md\`), 120.0 s, 1080x1920 (9:16), 30 fps. **Scene transitions: CUTS** (separate shots on the 0.4 s grid, 2-3 s per shot, cut on action; sound carries the jump between places). Not one-take.

**Premise (one line):** in this town, at 3 AM someone knocks in the voice of someone you love; open the door and you will not find a body, only your shoes.

**Hero:** Jonah (R6 teen, "Joey" to his mum), with sisters Mara (older) and Pip (younger), Dad (Tom), Mum (Ruth). People are R6 only (\`library/people/r6.js\`); monsters keep their library designs (the Tall Mother, \`library/monsters/tall_mother.js\`, at disguise 1 = the R6 mum stretched to about 2.3 m with a wrong smile).

## Story and twist
The rule: the knock comes at 3 AM in the voice of someone you love; whoever opens the door is gone by morning, only their shoes are left. A year ago it knocked in Mum's voice and Dad opened. Mum then "came home" the next dawn. Every night since, the knock has used her voice and "Mum", who sits up in the kitchen, tells the kids to ignore it. **Twist:** tonight (night 365) the voice at the door says "Joey", a name only the real Mum used and the Mum in the kitchen never has. Jonah opens the door: the real Mum has stood outside for a year, knocking every night, frost on her coat. The Mum in the kitchen has been the Tall Mother since the morning Dad vanished. Run. The Tall Mother does not follow; she shuts the door behind them, lines up their shoes in the hall, and the next night the family is the one outside, knocking and begging while she answers in their voices ("Go away. It uses their voices.").
Ending: the voiced share outro in the narrator's voice, "Share this with someone who would open the door."

## Hook (HOOKS_AND_FORMATS)
Frame 1 is Jonah's frightened face in bed lit by the red 3:00 clock, the first knock lands at 0.4 s, the yellow chapter card "IN THIS TOWN..." pops over the action at once; music (a low drone) starts with the first frame and the narrator speaks at 0.8 s. The hook loops: the last frame cuts to black on "open the door", which is the same act the first knock asks for (H4 loop).

## Chapters (title card: Anton, yellow, top band)
${T.CHAPTERS.map((c) => `- ${c.num || '-'} ${c.title} at ${f1(c.t)} s (${f1(c.d)} s)`).join('\n')}
Night chyron (white Anton, top band): ${T.CHYRONS.map((c) => `${c.text} @ ${f1(c.t)}`).join(', ')}.

## Shot list (${T.SHOTS.length} shots; every cut on the 0.4 s grid)
| # | time (s) | len | id | what | hit | motion (3 or more besides the hero) | size reference |
|---|---|---|---|---|---|---|---|
${shotRows}

Shots by chapter: ${[1, 2, 3, 4].map((c) => `${chName[c]} = ${T.SHOTS.filter((s) => s.ch === c).length}`).join(', ')}.

## Speech timeline (one table, 0.4 s grid, checked for overlaps by tools/check_timeline.mjs)
| id | start | next start | voice | fx | line |
|---|---|---|---|---|---|
${speech}

Captions: word by word, white with key words yellow (narration); yellow (character lines); Anton, bottom third (y 1560). Word timings come from the real TTS audio (\`build/audio/words.json\`, written by \`audio/build_audio.py\`) and are checked by faster-whisper tiny.en.

## Knocks (film seconds; each also thumps the camera and shudders the door)
${knocks}

## SFX (synthesised in numpy, well under speech)
Knocks (wood body + click + room), the front door creak and latch at 25.9 s and 83.0 s, the door slam at 101.1 s, a dying porch-light hum at 102 s, a faint wind bed. No whoosh on cuts. The library risers and the vine boom are not used (wrong tone for horror).

## Music
Own dark ambient, 120 s (numpy): A1 drone with a flat-sixth rub, a tritone pad from chapter II, sparse glass pings, a heartbeat that creeps in at 52 s and quickens to the door, a short silence at 85.9 s when the door opens, a rising saw cluster 90.4-93.5 s cut dead at "Run." (93.6 s), and a thin tail under the share line. Music starts on frame 1.

## Mix
-14 LUFS integrated (loudnorm two-pass, then limiter), true peak at most -1 dBTP after AAC. Narration about -16.5 LUFS as a stem, character lines about -17, music about -22 and ducked 5 dB under narration and 2.5 dB under lines, SFX about -29 stem level and ducked under speech. No sub-bass in the voices (35 Hz high-pass on the master).

## Look
Night house from the series library (hero house interior + porch + street): moonlit blues, warm porch and lamp pools, red clock light in the bedroom, dawn grade (desaturated, pale) for "In the morning". People R6 blocky, monsters detailed. Violence is never shown: a clawed arm slides across the frame (shadow_reach), a door shuts, shoes are left.

## Defect checklist (LOOK_AND_VIDEO), checked on contact sheets of every shot start / middle / end
- No clipping through walls, ceilings (2.6 m), pendant lamps, banisters; Tall Mother (2.3 m disguised) stays inside doors and under lamps.
- Camera never inside geometry; hero stays where he was across angle changes.
- No blown-out light (exposure per shot), faces readable, nothing goofy; captions never over the face.
- Chapter card and night chyron never overlap (NIGHT 365 moved to 54.4 s).
- A hit at least every 2-3 s, 3 or more moving things, a size reference per shot.
- Every cut on the 0.4 s grid; captions match the audio (ASR check); no overlapping speech.

## Report format
Files, what is finished, what is not, known limits, with one best image per stage (brief, frames, render, audio, final).

## Build and files
\`src/timeline.js\` (timeline), \`src/shots.js\` (47 shots), \`src/world.js\`, \`src/main.js\`, \`src/hud.js\`; \`tools/run.sh\` (render through the shared lock), \`tools/sheet.py\` (contact sheets), \`tools/probe.mjs\`; \`audio/build_audio.py\`; \`tools/make_brief.mjs\` regenerates the tables above.
`;
fs.writeFileSync(new URL('../BRIEF.md', import.meta.url), md); console.log('BRIEF.md', md.length);
