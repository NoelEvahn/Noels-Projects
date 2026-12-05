// Episode 1 page. window.renderOut(t) draws film second t synchronously; window.renderFrame(i) returns a JPEG data URL (tools/render.mjs).
// Every frame is a pure function of its index.
import * as THREE from 'three';
import { makeRenderer, makeCamera, lookFrom, aimKey } from '/lib/stage.js';
import { makePost } from '/itw/post.js';
import * as TL from './timeline.js';
import * as HUD from './hud.js';
import { buildWorld } from './world.js';
import { SHOT_FNS } from './shots.js';

const q = new URLSearchParams(location.search);
const SCALE = parseFloat(q.get('scale') || '1');
const W = Math.round(1080 * SCALE), H = Math.round(1920 * SCALE);
const gl = new OffscreenCanvas(W, H), out = document.getElementById('out'); out.width = W; out.height = H;
const renderer = makeRenderer(gl, W, H), post = makePost(renderer, W, H), camera = makeCamera(W, H, 50), g2 = out.getContext('2d');
await document.fonts.load('100px Anton');
const fetchJson = async (u) => { try { const r = await fetch(u); return r.ok ? await r.json() : null; } catch { return null; } };
const WORDS = (await fetchJson('/ep/build/audio/words.json')) ?? {};
const fallbackWords = (line) => { const ws = line.text.split(' '); const per = (line.kind === 'narr' ? 0.36 : 0.4); return ws.map((w, i) => ({ w, t0: line.t + i * per, t1: line.t + (i + 1) * per })); };
const wordsOf = (line) => WORDS[line.id] ?? fallbackWords(line);

const world = await buildWorld();
const ctx = { THREE, world, camera };
world.mode('in');

function draw(i) {
  const f = i / TL.FPS, shot = TL.shotAt(f), u = f - shot.t;
  world.reset();
  const fn = SHOT_FNS[shot.id]; if (!fn) throw new Error('no shot ' + shot.id);
  const r = fn(u, shot.d, world, f) || {};
  world.mode(r.mode ?? 'in');
  const c = r.cam;
  // handheld: tiny deterministic drift, plus a thump on every knock
  const hh = r.still ? 0 : 1, kp = TL.knockPulse(f) * (r.thump ?? 1);
  const jx = hh * (0.004 * Math.sin(f * 1.7) + 0.003 * Math.sin(f * 3.9 + 1)) + kp * 0.014 * Math.sin(f * 61), jy = hh * (0.004 * Math.sin(f * 1.3 + 2) + 0.003 * Math.sin(f * 4.3)) + kp * 0.012 * Math.sin(f * 53 + 1);
  camera.near = 0.04; camera.far = 400;
  lookFrom(camera, c.pos, c.target, c.fov ?? 50, c.roll ?? 0);
  camera.translateX(jx); camera.translateY(jy); camera.updateMatrixWorld(true);
  aimKey(world.stage, new THREE.Vector3(...c.target), c.keyDist ?? 18);
  world.set.update(f, camera);
  if (r.porchOff != null) world.porchLamp(r.porchOff); else if (world.lamp) world.lamp.visible = true;
  for (const v of [world.X.vapourMum, world.X.vapourJ]) if (v.visible) v.userData.update(f);
  if (world.X.shadow.obj.visible) world.X.shadow.update(f);
  world.A.tm.update(f);
  renderer.toneMappingExposure = (r.post && r.post.exposure) ?? r.exposure ?? 1;
  post.render(world.stage.scene, camera, { ...world.post, ...(r.post ?? {}) }, f);
  g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, W, H); g2.drawImage(gl, 0, 0, W, H);
  g2.save(); g2.scale(SCALE, SCALE);
  if (r.peephole) HUD.drawPeephole(g2, r.peephole === true ? 1 : r.peephole);
  if (r.flash) HUD.drawFlash(g2, r.flash, r.flashColor);
  HUD.drawChapter(g2, f); HUD.drawChyron(g2, f);
  for (const v of TL.LINES) {
    const ws = wordsOf(v), a = ws[0].t0 - 0.02, b = ws[ws.length - 1].t1 + 0.35; if (f < a || f > b) continue;
    HUD.drawWords(g2, v, f, ws, r.capY ?? 1560, v.kind === 'narr' ? {} : { fill: '#ffd21f', key: '#ffffff' });
  }
  // dips to black: a cut can fade through black for dread (r.dipIn / r.dipOut in seconds)
  let fade = 0; if (r.dipIn) fade = Math.max(fade, 1 - u / r.dipIn); if (r.dipOut) fade = Math.max(fade, 1 - (shot.d - u) / r.dipOut); if (r.black) fade = 1; if (r.fadeTo != null) fade = Math.max(fade, r.fadeTo);
  HUD.drawFade(g2, fade);
  g2.restore();
}
window.renderOut = (t) => draw(Math.min(TL.FRAMES - 1, Math.round(t * TL.FPS)));
window.renderFrame = (i) => { draw(i); return out.toDataURL('image/jpeg', parseFloat(q.get('q') || '0.92')); };
window.VH_SCENES = TL.SHOTS.map((s) => ({ name: s.id, t0: s.t, t1: s.t + s.d }));
window.__dbg = { world, camera, THREE, TL, renderer, post, gl };
window.READY = true;
