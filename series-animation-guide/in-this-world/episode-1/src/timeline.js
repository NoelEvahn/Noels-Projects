// Episode 1 "The Knock": the one timeline everything reads (shots, speech, knocks, chapter cards). 30 fps, 120.0 s, every cut and line on the 0.4 s grid.
export const FPS = 30, DUR = 120, FRAMES = FPS * DUR;
export const GRID = 0.4;

// ---- chapters (title card, Anton yellow, top band) ------------------------------------------------------------------------------------
export const CHAPTERS = [
  { id: 'c1', t: 0.0, d: 2.8, num: '', title: 'IN THIS TOWN...' },
  { id: 'c2', t: 20.0, d: 2.4, num: 'II', title: 'ONE YEAR AGO' },
  { id: 'c3', t: 52.0, d: 2.4, num: 'III', title: 'TONIGHT' },
  { id: 'c4', t: 86.0, d: 2.4, num: 'IV', title: 'THE DOOR' },
];
// chyron (small Anton, top band, white): night counter
export const CHYRONS = [
  { t: 38.4, d: 2.4, text: 'NIGHT 1' }, { t: 40.8, d: 2.4, text: 'NIGHT 100' }, { t: 43.2, d: 2.4, text: 'NIGHT 364' },
  { t: 54.4, d: 2.0, text: 'NIGHT 365' }, { t: 105.6, d: 2.4, text: 'NIGHT 366' },
];

// ---- shots: [id, duration, chapter, what happens, hit (the beat that lands), motion (things moving besides the hero), size reference] -----
const S = [
  ['bed_face', 2.4, 1, 'Jonah sits up in bed, eyes open; red clock glows; knock', 'knock #1 + door-thump on the face', 'clock glow flicker, curtain sway, dust in the moon beam', 'pillow and bed frame'],
  ['clock', 2.0, 1, 'close on the red 3:00 clock; knock #2', 'knock #2 on the beat', 'LED flicker, phone glow pulse, slow push-in', 'phone and mug beside it'],
  ['door_knock', 2.8, 1, 'hall: the front door seen from inside, light leaks under it; knock #3 shakes it', 'door shudder', 'pendant lamp swing, dust, grandfather clock pendulum', 'door and coat rack'],
  ['street_shoes', 2.8, 1, 'empty street at night, one pair of shoes standing in the road', 'pan stops on the shoes', 'lamp flicker + moths, fog drift, grass sway', 'house and parked car'],
  ['boots_low', 2.4, 1, 'low camera on the boots, lamp behind', 'push to the laces', 'moths in the lamp cone, fog, puddle glints', 'kerb and road line'],
  ['lawn_shoes', 2.4, 1, 'across the road: pairs of shoes on lawns and steps of other houses', 'whip-free slide reveals the third pair', 'lamp flicker, bare tree sway, fog', 'houses and fences'],
  ['house_front', 2.8, 1, 'the hero house from the road, one upstairs window lit; knock heard', 'knock', 'porch light flicker, rocking chair, fog', 'whole two-storey house'],
  ['dad_boots', 2.4, 1, 'Dad\'s boots on the hall mat, door glow behind', 'push to the boots', 'door-gap light flicker, dust', 'boots against a doormat'],
  ['dad_at_door', 2.8, 2, 'a year ago: Dad (R6) at the door, ear to the wood, hand on the chain', 'chyron-free; the voice answers', 'pendulum, lamp sway, dust', 'Dad against the door'],
  ['peephole', 2.4, 2, 'peephole view: Mum on the porch, smiling too wide', 'the smile', 'porch light flicker, fisheye breathing', 'Mum framed by the door'],
  ['door_open', 2.8, 2, 'Dad opens: porch light floods the hall, he is a silhouette', 'light flood', 'light beams, dust, door swing', 'Dad in the doorway'],
  ['shadow_reach', 2.4, 2, 'hall wall: a long shadow arm reaches over Dad\'s shadow; the light dies', 'shadow lunge + cut to dark', 'lamp flicker, door creak', 'Dad\'s shadow vs the arm'],
  ['dawn_boots', 2.8, 2, 'porch at dawn: only Dad\'s boots stand on the mat, door ajar', 'the boots, the door ajar', 'dawn fog, birds-free mist drift, door swing', 'boots on the mat, porch steps'],
  ['mum_returns', 2.8, 2, 'hall: Mum stands smiling in the kitchen doorway, the kids on the stairs', 'Mum steps into frame', 'pendulum, stair kids shift, dust', 'Mum vs doorway and kids'],
  ['mum_hug', 2.4, 2, 'Mum kneels? no: Pip hugs her leg, Mum pats her head, wrong smile', 'head pat', 'breathing, hair sway, dust', 'Pip against Mum\'s leg'],
  ['night1', 2.4, 2, 'NIGHT 1: Pip under the blanket, clock 3:00, knock', 'knock', 'curtain sway, clock flicker, dust', 'bed and blanket'],
  ['night100', 2.4, 2, 'NIGHT 100: Mara on the landing with headphones, jaw set', 'knock, Mara flinches', 'pendant sway, dust', 'banister and Mara'],
  ['night364', 2.4, 2, 'NIGHT 364: Jonah staring at the ceiling, knock, he does not flinch', 'knock, no flinch', 'curtain, clock, dust beam', 'bed, pillow'],
  ['kitchen_tea', 3.2, 2, 'kitchen: Mum stands in the dark making tea she never drinks', 'kettle steam rolls', 'steam, fridge flicker, hanging lamp', 'cooker, table, chairs'],
  ['jonah_awake', 3.2, 2, 'Jonah lies awake, the ceiling above, clock reads 3:00', 'slow push on the eye', 'curtain, moon dust, clock', 'pillow'],
  ['clock365', 2.0, 3, 'NIGHT 365: clock 3:00, knock', 'knock', 'LED flicker', 'phone, mug'],
  ['jonah_wakes', 2.4, 3, 'Jonah sits up and swings his legs out of bed', 'feet touch the floor', 'curtain, moon dust, lamp flicker', 'bed, nightstand'],
  ['stairs_down', 2.4, 3, 'POV down the stairs: kitchen light across the hall floor', 'camera dips down the flight', 'light flicker, dust, rail rhythm', 'banister and stair height'],
  ['descend', 2.4, 3, 'Jonah walks down the stairs, side-on', 'step', 'pendant lamp, kitchen glow flicker', 'stairs and rail'],
  ['kitchen_mum', 3.2, 3, 'Mum at the table, cold tea: "Go back to bed, Jonah."', 'Mum looks up', 'steam, fridge flicker, lamp', 'table, chairs, cup'],
  ['siblings', 2.4, 3, 'landing: Mara and Pip watching through the balusters', 'Pip grips the bear', 'pendant, dust, rail shadow', 'balusters and the two girls'],
  ['joey_knock', 2.8, 3, 'the front door: three knocks, "Joey? Joey, it\'s me."', 'knock x3', 'door shudder, light gap flicker, dust', 'door and mat'],
  ['jonah_face', 2.0, 3, 'close on Jonah: the name lands', 'realisation (eyes widen)', 'hall lamp, dust', 'Jonah face'],
  ['mum_tilt', 2.4, 3, 'Mum in the kitchen doorway, head tilts slowly: "It\'s using my voice."', 'head tilt', 'hair sway, steam, lamp', 'Mum vs door frame'],
  ['scale', 2.4, 3, 'low wide: Mum towers over Jonah, Mara, Pip', 'Mum steps and the three lean back', 'pendant, dust, floor light', 'Mum next to three kids'],
  ['to_door', 2.4, 3, 'Jonah walks toward the door, Mara reaches: "Jonah, don\'t."', 'Mara\'s hand misses him', 'pendulum, lamp, dust', 'hall length'],
  ['mum_dont', 2.0, 3, 'close on Mum: flat voice "Jonah. Don\'t open it."', 'the smile stays', 'hair, steam, lamp', 'Mum face'],
  ['hand_knob', 2.0, 3, 'close on the hand: chain off, knob turns', 'chain falls', 'door light flicker', 'hand and knob'],
  ['open', 3.2, 3, 'the door swings out: porch light floods in', 'light flood + creak', 'light beams, fog, dust', 'Jonah in the doorway'],
  ['real_mum', 2.4, 4, 'Mum on the porch in a long coat, frost on her shoulders: "Joey."', 'her face', 'frost, breath vapour, porch light', 'Mum vs door frame'],
  ['embrace', 2.4, 4, 'Jonah steps out and Mum holds him, eyes shut', 'the hug', 'breath vapour, porch flicker', 'two figures'],
  ['unmask', 2.8, 4, 'over Mum\'s shoulder: the Mum in the hall unfolds into the Tall Mother', 'the morph, head tilts', 'hair, rags, fog, light', 'Tall Mother vs doorway'],
  ['run_cmd', 2.0, 4, 'close on real Mum: "Run."', 'the word', 'breath vapour', 'face'],
  ['run_street', 2.8, 4, 'the family runs barefoot down the road, fog, lamps', 'run', 'lamp flicker, fog, houses pass', 'house, car'],
  ['tm_doorway', 2.4, 4, 'the Tall Mother stands in the open door, watches, head tilting', 'head tilt', 'hair, porch light flicker, fog', 'door frame (2.15 m) vs 4 m'],
  ['door_shut', 2.0, 4, 'the door closes by itself; the porch light dies', 'slam', 'light dies, fog', 'door'],
  ['shoes_hall', 2.8, 4, 'inside, dark: a long hand lines up the family\'s shoes by the door', 'hand sets the last shoe', 'door-gap light, dust', 'shoes, door'],
  ['next_night', 2.4, 4, 'NIGHT 366: the family huddles on the porch, Jonah raises his fist', 'fist rises', 'breath vapour, porch flicker, fog', 'porch and steps'],
  ['plea', 2.8, 4, 'Jonah knocks: "Mum? It\'s me. Please."', 'knock x3', 'door shudder, breath, fog', 'door and Jonah'],
  ['listen', 2.8, 4, 'inside: the Tall Mother at the table faces the door, smiling: "Go away. It uses their voices."', 'smile widens', 'steam, lamp, hair', 'table and chair'],
  ['house_end', 2.8, 4, 'wide: the house, the small figures at the door, one window lit', 'last knock', 'porch flicker, fog, tree sway', 'whole house'],
  ['porch_end', 3.6, 4, 'close on the door and the huddled family; the share line plays; loops to frame 1', 'last knock', 'breath, fog, porch flicker', 'door, family'],
];
let t0 = 0;
export const SHOTS = S.map(([id, d, ch, note, hit, motion, ref], i) => { const s = { i, id, t: +t0.toFixed(2), d, ch, note, hit, motion, ref }; t0 += d; return s; });
export const SHOT_END = +t0.toFixed(2);
export const shotAt = (t) => { for (let k = SHOTS.length - 1; k >= 0; k--) if (t >= SHOTS[k].t - 1e-6) return SHOTS[k]; return SHOTS[0]; };

// ---- speech: narrator (Piper ryan, Jonah's first-person voice), dialogue (Kokoro, one voice per character; both Mums use the same voice on purpose)
// kind: narr | line.  who: narr jonah mum pip mara.  fx: door (muffled through the front door), room (dry room), flat (flat deadpan delivery).
export const LINES = [
  { id: 'n01', t: 0.8, kind: 'narr', who: 'narr', text: 'In this town, at three in the morning, someone knocks.', key: ['three', 'knocks.'] },
  { id: 'n02', t: 5.2, kind: 'narr', who: 'narr', text: 'It always sounds like someone you love.', key: ['love.'] },
  { id: 'n03', t: 8.4, kind: 'narr', who: 'narr', text: "Open the door, and you won't find a body.", key: ['body.'] },
  { id: 'n04', t: 12.0, kind: 'narr', who: 'narr', text: 'Only your shoes.', key: ['shoes.'] },
  { id: 'n05', t: 14.8, kind: 'narr', who: 'narr', text: 'So nobody opens it.', key: ['nobody'] },
  { id: 'n06', t: 17.6, kind: 'narr', who: 'narr', text: "Dad's boots are still by our door.", key: ['boots'] },
  { id: 'n07', t: 20.0, kind: 'narr', who: 'narr', text: "A year ago, it knocked in Mum's voice.", key: ['year', "Mum's"] },
  { id: 'd01', t: 23.2, kind: 'line', who: 'mum', fx: 'door', text: "Tom? Tom, it's me. Let me in.", key: [] },
  { id: 'n08', t: 26.0, kind: 'narr', who: 'narr', text: 'Dad opened the door.', key: ['opened'] },
  { id: 'n09', t: 30.4, kind: 'narr', who: 'narr', text: 'In the morning, there were only his boots.', key: ['only', 'boots.'] },
  { id: 'n10', t: 33.6, kind: 'narr', who: 'narr', text: 'Then Mum came home.', key: ['Mum'] },
  { id: 'd02', t: 36.4, kind: 'line', who: 'mum', fx: 'room', text: "Don't listen to it, sweetheart.", key: [] },
  { id: 'n11', t: 38.8, kind: 'narr', who: 'narr', text: 'It came back every night, in her voice.', key: ['every', 'night,'] },
  { id: 'n12', t: 42.0, kind: 'narr', who: 'narr', text: 'Mum said to ignore it. So we did.', key: ['ignore'] },
  { id: 'n13', t: 45.6, kind: 'narr', who: 'narr', text: 'She sits up in the kitchen every night, so we are never alone.', key: ['kitchen', 'alone.'] },
  { id: 'n14', t: 52.4, kind: 'narr', who: 'narr', text: 'Night three hundred and sixty-five.', key: ['three', 'hundred', 'sixty-five.'] },
  { id: 'd03', t: 55.6, kind: 'line', who: 'mum', fx: 'door', text: 'Jonah... open the door.', key: [] },
  { id: 'n15', t: 58.8, kind: 'narr', who: 'narr', text: 'Tonight, I went downstairs.', key: ['downstairs.'] },
  { id: 'd04', t: 61.6, kind: 'line', who: 'mum', fx: 'flat', text: 'Go back to bed, Jonah.', key: [] },
  { id: 'd05', t: 64.8, kind: 'line', who: 'pip', fx: 'room', text: "Mummy, it's doing it again.", key: [] },
  { id: 'd06', t: 67.2, kind: 'line', who: 'mum', fx: 'door', text: "Joey? Joey, it's me.", key: ['Joey?'] },
  { id: 'n16', t: 70.0, kind: 'narr', who: 'narr', text: 'She had not called me that in a year.', key: ['year.'] },
  { id: 'd07', t: 73.2, kind: 'line', who: 'mum', fx: 'flat', text: "It's using my voice, sweetheart.", key: [] },
  { id: 'd08', t: 76.8, kind: 'line', who: 'mara', fx: 'room', text: "Jonah, don't.", key: [] },
  { id: 'd09', t: 79.2, kind: 'line', who: 'mum', fx: 'flat', text: "Jonah. Don't open it.", key: [] },
  { id: 'd10', t: 86.8, kind: 'line', who: 'realmum', fx: 'room', text: 'Joey.', key: ['Joey.'] },
  { id: 'd11', t: 88.8, kind: 'line', who: 'realmum', fx: 'room', text: "I've knocked every night.", key: [] },
  { id: 'd12', t: 93.6, kind: 'line', who: 'realmum', fx: 'room', text: 'Run.', key: ['Run.'] },
  { id: 'n17', t: 95.6, kind: 'narr', who: 'narr', text: 'We ran.', key: ['ran.'] },
  { id: 'n18', t: 97.2, kind: 'narr', who: 'narr', text: "She didn't follow.", key: [] },
  { id: 'n19', t: 98.8, kind: 'narr', who: 'narr', text: "She didn't need to.", key: ['need'] },
  { id: 'n20', t: 103.2, kind: 'narr', who: 'narr', text: 'She kept our shoes by the door.', key: ['shoes'] },
  { id: 'd13', t: 108.4, kind: 'line', who: 'jonah', fx: 'room', text: "Mum? It's me. Please.", key: [] },
  { id: 'd14', t: 111.2, kind: 'line', who: 'mum', fx: 'door', text: 'Go away. It uses their voices.', key: [] },
  { id: 'n21', t: 116.4, kind: 'narr', who: 'narr', text: 'Share this with someone who would open the door.', key: ['open', 'door.'], share: true },
];

// ---- knocks (film seconds): they drive the door shudder, the camera thump and the SFX
export const KNOCKS = [0.4, 1.2, 2.0, 3.2, 4.8, 5.6, 6.4, 8.0, 21.2, 22.0, 22.8, 39.2, 41.6, 44.0, 52.4, 53.2, 54.0, 57.2, 66.8, 67.6, 68.4, 109.2, 110.0, 110.8, 114.4, 115.2, 116.0];
// short rapid-fire: they hit the door; used by the door and the camera
export const knockPulse = (t) => { let k = 0; for (const x of KNOCKS) { const a = t - x; if (a >= 0 && a < 0.5) k = Math.max(k, Math.exp(-a * 9)); } return k; };

export const MUSIC_END = DUR;
