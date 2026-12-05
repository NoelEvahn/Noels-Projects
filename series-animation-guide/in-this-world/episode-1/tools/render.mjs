// Parallel deterministic renderer (software GL). Serves the library + this episode, opens index.html in headless Chromium (SwiftShader).
//   LIB_DEPS=<dir with node_modules: three@0.170.0, @fontsource/anton> NODE_PATH=$(npm root -g) node tools/render.mjs --from 0 --to 3599 --scale 0.5 --workers 2 --out <dir> [--step 1] [--frames 0,30,61] [--shots id,id] [--mid]
// Frames are written as <out>/f00000.jpg (already rendered frames are skipped unless FORCE=1). Always run through the shared flock when other jobs use the CPUs.
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const req = createRequire(import.meta.url), tryReq = (n) => { try { return req(n); } catch { return req(req.resolve(n, { paths: [process.env.LIB_DEPS || ''] })); } };
const { chromium } = tryReq('playwright');
import { startServer } from './server.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const flag = (k) => process.argv.includes('--' + k);
const from = +arg('from', 0), to = +arg('to', 3599), step = +arg('step', 1), scale = +arg('scale', 1), workers = +arg('workers', 2), out = path.resolve(arg('out', 'frames')), quality = arg('q', '0.92');
const list = arg('frames', null), shots = arg('shots', null);
fs.mkdirSync(out, { recursive: true });
const { srv, port } = await startServer();
let frames = list ? list.split(',').map(Number) : [];
if (!list) for (let i = from; i <= to; i += step) frames.push(i);
if (shots || flag('mid') || flag('edges')) {   // pick frames by shot: --mid = middle of every shot (or of --shots), --edges = first and last frame
  const { SHOTS } = await import('../src/timeline.js'); const sel = shots ? shots.split(',') : null; frames = [];
  for (const s of SHOTS) { if (sel && !sel.includes(s.id)) continue; const a = Math.round(s.t * 30), b = Math.round((s.t + s.d) * 30) - 1;
    if (flag('edges')) frames.push(a + 1, b - 1); else if (flag('mid') || sel) frames.push(Math.round((a + b) / 2)); }
}
frames = frames.filter((i) => process.env.FORCE || !fs.existsSync(path.join(out, `f${String(i).padStart(5, '0')}.jpg`)));
console.log('frames to render', frames.length, 'scale', scale, 'workers', workers);
let next = 0, done = 0; const t0 = Date.now();
async function worker(id) {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: Math.round(1080 * scale), height: Math.round(1920 * scale) } });
  page.on('pageerror', (e) => console.log(`[w${id} pageerror]`, (e.stack || e.message).slice(0, 900)));
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall|GL Driver/.test(m.text())) console.log(`[w${id}]`, m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${port}/ep/index.html?scale=${scale}&q=${quality}`, { waitUntil: 'load' });
  await page.waitForFunction('window.READY === true', null, { timeout: 300000 });
  await page.evaluate((i) => window.renderFrame(i), frames[0] ?? 0).catch(() => {});   // warm-up draw (shader compile / first texture uploads), result discarded
  while (true) {
    const k = next++; if (k >= frames.length) break; const i = frames[k];
    try { const url = await page.evaluate((i) => window.renderFrame(i), i); fs.writeFileSync(path.join(out, `f${String(i).padStart(5, '0')}.jpg`), Buffer.from(url.split(',')[1], 'base64')); }
    catch (e) { console.log('FAIL frame', i, e.message.slice(0, 300)); }
    done++; if (done % 25 === 0) console.log(`${done}/${frames.length} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  await browser.close();
}
await Promise.all(Array.from({ length: Math.min(workers, frames.length || 1) }, (_, i) => worker(i)));
console.log('done', done, 'frames in', ((Date.now() - t0) / 1000).toFixed(0), 's'); srv.close();
