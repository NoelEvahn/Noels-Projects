// Probe: for the given frames print each visible actor's bounding box and where it lands on screen (NDC, y up; |x|,|y|<=1 is inside the frame).
//   node tools/probe.mjs --shots id,id [--at 0.5]   (frame at fraction of the shot)   or  --frames 10,20
import { createRequire } from 'module';
const req = createRequire(import.meta.url), tryReq = (n) => { try { return req(n); } catch { return req(req.resolve(n, { paths: [process.env.LIB_DEPS || ''] })); } };
const { chromium } = tryReq('playwright');
import { startServer } from './server.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const { srv, port } = await startServer();
const { SHOTS } = await import('../src/timeline.js');
const sel = arg('shots', null)?.split(','); const ats = (arg('at', '0.1,0.5,0.9')).split(',').map(Number);
let frames = []; for (const s of SHOTS) { if (sel && !sel.includes(s.id)) continue; for (const a of ats) frames.push([s.id, Math.round((s.t + s.d * a) * 30)]); }
if (arg('frames', null)) frames = arg('frames').split(',').map((x) => ['f', +x]);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 108, height: 192 } });
page.on('pageerror', (e) => console.log('pageerror', (e.stack || e.message).slice(0, 600)));
await page.goto(`http://127.0.0.1:${port}/ep/index.html?scale=0.1`, { waitUntil: 'load' });
await page.waitForFunction('window.READY === true', null, { timeout: 300000 });
for (const [id, i] of frames) {
  const r = await page.evaluate((i) => {
    window.renderFrame(i); const { world, camera, THREE } = window.__dbg; const out = []; camera.updateMatrixWorld(true);
    const P = (v) => { const p = v.clone().project(camera); return [+p.x.toFixed(2), +p.y.toFixed(2)]; };
    const items = Object.entries(world.A).map(([k, a]) => [k, a.root]);
    for (const [k, root] of items) { if (!root.visible) continue; const b = new THREE.Box3().setFromObject(root); const c = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) c.push(new THREE.Vector3(x, y, z));
      const ps = c.map(P); const xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]);
      out.push(`${k} box x[${b.min.x.toFixed(2)},${b.max.x.toFixed(2)}] y[${b.min.y.toFixed(2)},${b.max.y.toFixed(2)}] z[${b.min.z.toFixed(2)},${b.max.z.toFixed(2)}]  screen x[${Math.min(...xs)},${Math.max(...xs)}] y[${Math.min(...ys)},${Math.max(...ys)}]`); }
    const cp = camera.position; out.unshift(`cam ${cp.x.toFixed(2)},${cp.y.toFixed(2)},${cp.z.toFixed(2)} fov ${camera.fov.toFixed(0)}`); return out.join('\n   ');
  }, i);
  console.log(`${id} f${i} (${(i / 30).toFixed(1)}s)\n   ${r}`);
}
await browser.close(); srv.close();
