// 2D overlay on the 1080x1920 canvas: chapter cards, chyron, captions (word by word), fades. Pure functions of film time.
import { CHAPTERS, CHYRONS } from './timeline.js';
export const W = 1080, H = 1920, M = 70;
const ease = (t) => { t = Math.min(1, Math.max(0, t)); return 1 - Math.pow(1 - t, 3); };
const back = (t) => { t = Math.min(1, Math.max(0, t)) - 1; return t * t * (2.7 * t + 1.7) + 1; };
const AN = 'Anton, Impact, sans-serif';
function sf(g, text, x, y, fill, stroke, lw) { g.lineJoin = 'round'; if (lw > 0) { g.lineWidth = lw; g.strokeStyle = stroke; g.strokeText(text, x, y); } g.fillStyle = fill; g.fillText(text, x, y); }
function fit(g, text, family, maxPx, maxW) { let px = maxPx; g.font = `${px}px ${family}`; const w = g.measureText(text).width; if (w > maxW) px = Math.floor(px * maxW / w); return px; }

const keyIdx = (line, words) => {
  const norm = (s) => s.toUpperCase().replace(/[^A-Z0-9'-]/g, ''), full = words.map((w) => norm(w.w)), s = new Set();
  for (const kk of line.key ?? []) { const kw = kk.split(' ').map(norm); for (let i = 0; i + kw.length <= full.length; i++) if (kw.every((q, j) => full[i + j] === q)) kw.forEach((_, j) => s.add(i + j)); }
  return s;
};
function wordsLine(g, shown, words, keys, y, px, fill, key, k) {
  g.save(); g.translate(W / 2, y); g.scale(k, k); g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `${px}px ${AN}`;
  const sp = g.measureText(' ').width; let total = 0; const ws = shown.map((w) => { const m = g.measureText(w.w.toUpperCase()).width; total += m; return m; }); total += sp * (shown.length - 1);
  let x = -total / 2; shown.forEach((w, i) => { sf(g, w.w.toUpperCase(), x, 0, keys.has(words.indexOf(w)) ? key : fill, '#08080c', Math.max(9, px * 0.12)); x += ws[i] + sp; }); g.restore();
}
// caption in chunks of up to 3 words, word by word. narration: white + yellow keys; dialogue: yellow
export function drawWords(g, line, t, words, y, { fill = '#ffffff', key = '#ffd21f', maxPx = 104, chunk = 3 } = {}) {
  if (!words?.length) return; const t1 = words[words.length - 1].t1 + 0.35; if (t < words[0].t0 - 0.02 || t > t1) return;
  const chunks = []; for (let i = 0; i < words.length; i += chunk) chunks.push(words.slice(i, i + chunk));
  let cur = null; for (const c of chunks) if (t >= c[0].t0 - 0.02) cur = c; if (!cur) return;
  const shown = cur.filter((w) => t >= w.t0 - 0.02), txt = shown.map((w) => w.w.toUpperCase()).join(' ');
  const px = fit(g, txt, AN, maxPx, W - 2 * M - 30); wordsLine(g, shown, words, keyIdx(line, words), y, px, fill, key, back((t - cur[0].t0) / 0.16));
}
// chapter title card: big yellow Anton in the top band, numeral above it, quick pop in, fade out
export function drawChapter(g, t) {
  for (const c of CHAPTERS) {
    const a = t - c.t; if (a < -0.02 || a > c.d) continue;
    const k = a < 0.25 ? back(a / 0.25) : 1, f = a > c.d - 0.35 ? 1 - ease((a - (c.d - 0.35)) / 0.35) : 1;
    g.save(); g.globalAlpha = Math.max(0, f); g.translate(W / 2, 250); g.scale(k, k); g.textAlign = 'center'; g.textBaseline = 'middle';
    if (c.num) { g.font = `60px ${AN}`; sf(g, c.num, 0, -92, '#ffffff', '#08080c', 10); }
    const px = fit(g, c.title, AN, 150, W - 2 * M - 10); g.font = `${px}px ${AN}`; sf(g, c.title, 0, 0, '#ffd21f', '#08080c', Math.max(14, px * 0.12));
    g.restore();
  }
}
export function drawChyron(g, t) {
  for (const c of CHYRONS) {
    const a = t - c.t; if (a < 0 || a > c.d) continue; const f = Math.min(1, a / 0.15) * (a > c.d - 0.3 ? 1 - ease((a - (c.d - 0.3)) / 0.3) : 1);
    g.save(); g.globalAlpha = f; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `84px ${AN}`; sf(g, c.text, W / 2, 250, '#ffffff', '#08080c', 12);
    g.fillStyle = '#c4161c'; g.fillRect(W / 2 - 150, 306, 300, 8); g.restore();
  }
}
export function drawFade(g, a, color = '0,0,0') { if (a <= 0) return; g.save(); g.fillStyle = `rgba(${color},${Math.min(1, a)})`; g.fillRect(0, 0, W, H); g.restore(); }
export function drawFlash(g, a, color = '255,240,215') { if (a <= 0) return; g.save(); g.fillStyle = `rgba(${color},${Math.min(1, a)})`; g.fillRect(0, 0, W, H); g.restore(); }
// peephole: everything outside a circle is black; a soft dark ring and a faint lens tint
export function drawPeephole(g, k = 1) {
  g.save(); g.fillStyle = '#000'; g.beginPath(); g.rect(0, 0, W, H); const r = 470 * k; g.arc(W / 2, H * 0.47, r, 0, Math.PI * 2, true); g.fill('evenodd');
  const gr = g.createRadialGradient(W / 2, H * 0.47, r * 0.6, W / 2, H * 0.47, r); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.85)'); g.fillStyle = gr; g.beginPath(); g.arc(W / 2, H * 0.47, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#2a2420'; g.lineWidth = 16; g.beginPath(); g.arc(W / 2, H * 0.47, r + 6, 0, Math.PI * 2); g.stroke(); g.restore();
}
