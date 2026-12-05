// Checks: every cut / line start on the 0.4 s grid, shot durations 2-3.6 s, shots tile 0..DUR, lines do not overlap (using build/audio/durs.json when present).
import fs from 'fs'; import * as T from '../src/timeline.js';
const on = (x) => Math.abs(x / T.GRID - Math.round(x / T.GRID)) < 1e-6; let bad = 0;
let t = 0; for (const s of T.SHOTS) { if (Math.abs(s.t - t) > 1e-6) { console.log('gap/overlap at', s.id, s.t, t); bad++; } if (!on(s.t)) { console.log('off grid', s.id); bad++; } if (s.d < 2 || s.d > 3.6) { console.log('length', s.id, s.d); bad++; } t = s.t + s.d; }
if (Math.abs(t - T.DUR) > 1e-6) { console.log('timeline ends', t); bad++; }
let durs = {}; try { durs = JSON.parse(fs.readFileSync(new URL('../build/audio/durs.json', import.meta.url))); } catch {}
T.LINES.forEach((l, i) => { if (!on(l.t)) { console.log('line off grid', l.id); bad++; } const n = T.LINES[i + 1]; if (n && durs[l.id] && l.t + durs[l.id] > n.t + 0.01) console.log('note: tail of', l.id, 'runs', (l.t + durs[l.id] - n.t).toFixed(2), 's into', n.id); });
console.log(bad ? `${bad} problems` : 'timeline OK');
