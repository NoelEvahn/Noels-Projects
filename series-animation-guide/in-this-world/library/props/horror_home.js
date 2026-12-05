// Household horror props: photo frames, calendar, clocks, phone, flashlight, candles, mirror, knife block, dripping tap, child's drawing.
// Every item returns a Group; animated ones carry userData.update(t) (closed form). Textures via surface() / canvas.
import * as THREE from 'three';
import { mat, add, box, sph, cyl, cap, tor, rbox, cone, rng, canvasTex, shade, clamp, lerp, smooth } from '/lib/util.js';
import { surface, halo, lightCone, displace } from '../shaders.js';
import { wobble, paper } from './horror_kit.js';

const BRASS = (o = {}) => surface('brass', { repeat: [1, 1], size: 128, seed: 3, ...o });
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const css = (hex) => '#' + new THREE.Color(hex).getHexString();
const ctex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const newCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

// ============================================================================================== photo frames
const SKINS = { peach: '#f2b98f', tan: '#d99a6c', pale: '#f8d5b8', brown: '#9b6338' };
// The R6 cast (people/r6.js presets) as flat 2D art: square heads with a flat face, box torso, box arms and legs.
const PEOPLE = {
  hero: { skin: '#f0c4a0', hair: '#4a2e1c', shirt: '#d8a02c', cuff: '#b07c18', pants: '#2c3e66', shoe: '#eeeeea', h: 1, hat: 'cap', hatC: '#b8222a', brim: '#8a161c', hood: true, freckles: true },
  mum: { skin: '#e8b88c', hair: '#5a3a24', shirt: '#6a8ab0', inner: '#eee4d2', pants: '#2a3050', shoe: '#5a3a2a', h: 0.98, style: 'bob', skirt: true, anime: '#5a4030' },
  dad: { skin: '#d9a070', hair: '#2a1e16', shirt: '#3e5a3c', plaid: '#1e2a1c', pants: '#5a4632', shoe: '#3a2a1e', h: 1.08, style: 'short', beard: '#2a1e16', glasses: '#1a1a1a', w: 1.0 },
  kid: { skin: '#f6d0b0', hair: '#e0b860', shirt: '#e07888', pants: '#e07888', shoe: '#3a7a4a', h: 0.78, style: 'pigtails', tie: '#40a0d0', anime: '#3a78b0', blush: true, boots: true, dress: true },
  grandma: { skin: '#f6d8c0', hair: '#b8b4b0', shirt: '#9a80a8', inner: '#d8c8b8', pants: '#7a5a6a', shoe: '#2a2224', h: 0.93, style: 'bun', skirt: true, glasses: '#a88a40', floral: '#d8b8c0' },
  sister: { skin: '#f0c4a0', hair: '#7a3418', shirt: '#4c5a32', cuff: '#262a1c', pants: '#1c1c22', shoe: '#1a1614', h: 0.99, style: 'longDown', hat: 'beanie', hatC: '#5a2e70', anime: '#3a6040' },
};
function drawPerson(c, who, x, base, S, o = {}) {
  const p = PEOPLE[who], u = S * p.h / 5.3, bw = (p.w ?? 1);
  const rr = (X, Y, W, H, r = u * 0.05) => { c.beginPath(); c.roundRect(X, Y, W, H, r); c.fill(); };
  const legT = base - 2 * u, torT = base - 4 * u, hdW = 1.2 * u, hdH = 1.16 * u, hdT = torT - hdH, hy = hdT + hdH / 2;
  c.save(); c.translate(x, 0); c.lineJoin = 'round';
  const sh = (col, k) => { const q = new THREE.Color(col); q.multiplyScalar(k); return '#' + q.getHexString(); };
  // long hair behind
  if (p.style === 'longDown') { c.fillStyle = p.hair; rr(-hdW * 0.62, hdT, hdW * 1.24, hdH + 2.2 * u, u * 0.15); }
  // legs (+ boots) or skirt
  if (p.skirt) { c.fillStyle = p.pants; rr(-u, legT - 0.1 * u, 2 * u, 1.9 * u); c.fillStyle = p.skin; rr(-0.9 * u, base - 0.34 * u, 0.8 * u, 0.2 * u); rr(0.1 * u, base - 0.34 * u, 0.8 * u, 0.2 * u);
    if (p.floral) { c.fillStyle = p.floral; for (let k = 0; k < 10; k++) { c.beginPath(); c.arc(-0.8 * u + (k % 5) * 0.4 * u, legT + (k < 5 ? 0.4 : 0.95) * u, 0.07 * u, 0, 7); c.fill(); } } }
  else if (p.dress) { c.fillStyle = p.pants; rr(-u * 1.05, legT - 0.1 * u, 2.1 * u, 1.0 * u); c.fillStyle = '#e8e0e8'; rr(-u, legT + 0.9 * u, u * 0.9, 0.9 * u); rr(u * 0.1, legT + 0.9 * u, u * 0.9, 0.9 * u); }
  else { c.fillStyle = p.pants; rr(-u, legT, u * 0.98, 2 * u); rr(0.02 * u, legT, u * 0.98, 2 * u); c.fillStyle = sh(p.pants, 0.7); c.fillRect(-0.02 * u, legT + 0.1 * u, 0.04 * u, 1.9 * u); }
  c.fillStyle = p.shoe; rr(-1.04 * u, base - 0.34 * u, 1.04 * u, 0.34 * u, u * 0.08); rr(0, base - 0.34 * u, 1.04 * u, 0.34 * u, u * 0.08);
  if (p.boots) { rr(-u, base - 0.9 * u, 0.98 * u, 0.6 * u); rr(0.02 * u, base - 0.9 * u, 0.98 * u, 0.6 * u); }
  // arms: sleeve + hand
  const arm = (side, raised, around) => {
    const ax = side * 1.5 * u; c.save();
    if (raised) { c.translate(side * 1.5 * u, torT + 0.2 * u); c.rotate(side * 2.3); c.translate(-side * 1.5 * u, -(torT + 0.2 * u)); }
    if (around) { c.translate(side * 1.5 * u, torT + 0.2 * u); c.rotate(-side * 0.5); c.translate(-side * 1.5 * u, -(torT + 0.2 * u)); }
    c.fillStyle = p.shirt; rr(ax - u / 2, torT, u, 1.6 * u); c.fillStyle = p.cuff ?? sh(p.shirt, 0.8); c.fillRect(ax - u / 2, torT + 1.4 * u, u, 0.2 * u); c.fillStyle = p.skin; rr(ax - u / 2, torT + 1.6 * u, u, 0.4 * u); c.restore();
  };
  arm(-1, false, false); arm(1, o.wave, o.around);
  // torso
  c.fillStyle = p.shirt; rr(-u, torT, 2 * u, 2 * u);
  if (p.inner) { c.fillStyle = p.inner; rr(-0.34 * u, torT, 0.68 * u, 1.5 * u); c.strokeStyle = sh(p.shirt, 0.7); c.lineWidth = Math.max(1, u * 0.05); c.beginPath(); c.moveTo(-0.34 * u, torT); c.lineTo(-0.34 * u, torT + 2 * u); c.moveTo(0.34 * u, torT); c.lineTo(0.34 * u, torT + 2 * u); c.stroke(); }
  if (p.plaid) { c.globalAlpha = 0.5; c.fillStyle = p.plaid; for (let k = 0; k < 5; k++) { c.fillRect(-u + k * 0.42 * u, torT, 0.12 * u, 2 * u); c.fillRect(-u, torT + k * 0.42 * u, 2 * u, 0.12 * u); } c.globalAlpha = 1; }
  if (p.hood) { c.fillStyle = sh(p.shirt, 0.7); c.beginPath(); c.moveTo(-0.45 * u, torT); c.lineTo(0, torT + 0.45 * u); c.lineTo(0.45 * u, torT); c.fill(); rr(-0.6 * u, torT + 1.15 * u, 1.2 * u, 0.6 * u); }
  if (p.style === 'bob' || p.style === 'pigtails') { /* collar */ }
  // head
  c.fillStyle = p.skin; rr(-hdW / 2, hdT, hdW, hdH, u * 0.08);
  if (p.beard) { c.fillStyle = p.beard; rr(-hdW / 2, hy + 0.12 * u, hdW, hdH / 2 - 0.12 * u, u * 0.08); c.fillStyle = p.skin; rr(-0.2 * u, hy + 0.3 * u, 0.4 * u, 0.12 * u, u * 0.05); }
  // face (flat decal)
  const ey = hy - 0.02 * u;
  if (p.anime) { for (const sd of [-1, 1]) { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(sd * 0.28 * u, ey, 0.17 * u, 0.22 * u, 0, 0, 7); c.fill(); c.fillStyle = p.anime; c.beginPath(); c.ellipse(sd * 0.28 * u, ey + 0.02 * u, 0.11 * u, 0.17 * u, 0, 0, 7); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(sd * 0.28 * u, ey + 0.03 * u, 0.06 * u, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(sd * 0.25 * u, ey - 0.05 * u, 0.04 * u, 0, 7); c.fill(); } }
  else { c.fillStyle = '#16120e'; for (const sd of [-1, 1]) rr(sd * 0.28 * u - 0.05 * u, ey - 0.08 * u, 0.1 * u, 0.17 * u, u * 0.03); }
  if (p.blush) { c.fillStyle = 'rgba(240,120,120,0.5)'; for (const sd of [-1, 1]) { c.beginPath(); c.ellipse(sd * 0.42 * u, hy + 0.2 * u, 0.12 * u, 0.07 * u, 0, 0, 7); c.fill(); } }
  c.strokeStyle = p.beard ? '#d9b8a0' : '#6a2a22'; c.lineWidth = Math.max(1.2, u * 0.06); c.lineCap = 'round'; c.beginPath(); c.arc(0, hy + 0.12 * u, 0.2 * u, 0.25, Math.PI - 0.25); c.stroke();
  if (p.freckles) { c.fillStyle = 'rgba(150,80,40,0.5)'; for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) c.fillRect(sd * (0.4 + k * 0.07) * u - 0.02 * u, hy + 0.1 * u + (k % 2) * 0.06 * u, 0.04 * u, 0.04 * u); }
  if (p.glasses) { c.strokeStyle = p.glasses; c.lineWidth = Math.max(1.2, u * 0.05); for (const sd of [-1, 1]) c.strokeRect(sd * 0.28 * u - 0.19 * u, ey - 0.16 * u, 0.38 * u, 0.32 * u); c.beginPath(); c.moveTo(-0.09 * u, ey - 0.05 * u); c.lineTo(0.09 * u, ey - 0.05 * u); c.stroke(); }
  // hair / hats
  c.fillStyle = p.hair;
  if (p.style === 'short') { rr(-hdW / 2 - 0.03 * u, hdT - 0.1 * u, hdW + 0.06 * u, 0.36 * u, u * 0.06); }
  else if (p.style === 'bob') { rr(-hdW / 2 - 0.1 * u, hdT - 0.12 * u, hdW + 0.2 * u, 0.4 * u, u * 0.08); rr(-hdW / 2 - 0.1 * u, hdT, 0.2 * u, hdH + 0.25 * u, u * 0.06); rr(hdW / 2 - 0.1 * u, hdT, 0.2 * u, hdH + 0.25 * u, u * 0.06); }
  else if (p.style === 'bun') { rr(-hdW / 2 - 0.05 * u, hdT - 0.1 * u, hdW + 0.1 * u, 0.4 * u, u * 0.1); rr(-0.24 * u, hdT - 0.5 * u, 0.48 * u, 0.45 * u, u * 0.15); }
  else if (p.style === 'pigtails') { rr(-hdW / 2 - 0.05 * u, hdT - 0.1 * u, hdW + 0.1 * u, 0.36 * u, u * 0.08); for (const sd of [-1, 1]) { rr(sd * (hdW / 2 + 0.22 * u) - 0.17 * u, hdT + 0.12 * u, 0.34 * u, 0.85 * u, u * 0.15); } c.fillStyle = p.tie; for (const sd of [-1, 1]) c.fillRect(sd * (hdW / 2 + 0.22 * u) - 0.19 * u, hdT + 0.2 * u, 0.38 * u, 0.1 * u); }
  else if (p.style === 'longDown') { rr(-hdW / 2 - 0.05 * u, hdT - 0.1 * u, hdW + 0.1 * u, 0.4 * u, u * 0.08); rr(-hdW / 2 - 0.12 * u, hdT, 0.22 * u, hdH + 1.7 * u, u * 0.08); rr(hdW / 2 - 0.1 * u, hdT, 0.22 * u, hdH + 1.7 * u, u * 0.08); }
  if (p.hat === 'cap') { c.fillStyle = p.hatC; rr(-hdW / 2 - 0.04 * u, hdT - 0.22 * u, hdW + 0.08 * u, 0.48 * u, u * 0.14); c.fillStyle = p.brim; rr(-hdW / 2 - 0.1 * u, hdT + 0.22 * u, hdW + 0.2 * u, 0.12 * u, u * 0.05); }
  if (p.hat === 'beanie') { c.fillStyle = p.hatC; rr(-hdW / 2 - 0.05 * u, hdT - 0.3 * u, hdW + 0.1 * u, 0.56 * u, u * 0.2); c.fillStyle = sh(p.hatC, 0.75); c.fillRect(-hdW / 2 - 0.05 * u, hdT + 0.18 * u, hdW + 0.1 * u, 0.1 * u); }
  c.restore();
  return { x, y: hy, r: hdW * 0.75 };
}
// photo kinds: 'family' (all five, a sunny afternoon), 'dadHero' (dad's arm round the hero), 'wedding' (mum + dad), 'portrait' (hero school photo), 'noDad' (the family, a gap where dad stood)
export function drawPhoto(kind = 'family', { W = 320, H = 240, scratched = false, seed = 3, faded = 0.5, old = true } = {}) {
  const [cv, c] = newCanvas(W, H), r = rng(seed * 7 + 2);
  const sky = c.createLinearGradient(0, 0, 0, H * 0.62); sky.addColorStop(0, '#9fd0f0'); sky.addColorStop(1, '#d8ecf6'); c.fillStyle = kind === 'portrait' ? '#6a8fc0' : kind === 'wedding' ? '#c8b8d8' : sky; c.fillRect(0, 0, W, H);
  if (kind !== 'portrait' && kind !== 'wedding') { c.fillStyle = '#6cae58'; c.fillRect(0, H * 0.62, W, H * 0.4); c.fillStyle = '#5a9a4a'; for (let i = 0; i < 60; i++) c.fillRect(r() * W, H * 0.62 + r() * H * 0.4, 2, 5 + r() * 5); c.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { const x = r() * W, y = H * (0.1 + r() * 0.2); c.beginPath(); c.ellipse(x, y, 34, 12, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(x + 20, y - 7, 24, 11, 0, 0, 7); c.fill(); }
    c.fillStyle = '#c8302b'; c.fillRect(W * 0.78, H * 0.33, 70, 54); c.fillStyle = '#7a3020'; c.beginPath(); c.moveTo(W * 0.78 - 8, H * 0.33); c.lineTo(W * 0.78 + 35, H * 0.33 - 26); c.lineTo(W * 0.78 + 78, H * 0.33); c.fill(); }
  const base = H * 0.93, S = H * 0.86 * (kind === 'family' || kind === 'noDad' ? 0.56 : kind === 'portrait' ? 0.6 : 0.74);
  let faces = [];
  if (kind === 'family') { for (const [who, x, o] of [['grandma', W * 0.1, {}], ['sister', W * 0.25, {}], ['mum', W * 0.4, {}], ['dad', W * 0.55, {}], ['hero', W * 0.7, {}], ['kid', W * 0.86, { wave: true }]]) faces.push([who, drawPerson(c, who, x, base, S, o)]); }
  else if (kind === 'noDad') { for (const [who, x, o] of [['grandma', W * 0.12, {}], ['sister', W * 0.3, {}], ['mum', W * 0.48, {}], ['hero', W * 0.68, {}], ['kid', W * 0.86, { wave: true }]]) faces.push([who, drawPerson(c, who, x, base, S, o)]); }
  else if (kind === 'dadHero') { faces.push(['dad', drawPerson(c, 'dad', W * 0.4, base, S, {})]); faces.push(['hero', drawPerson(c, 'hero', W * 0.62, base, S * 0.9, {})]); }
  else if (kind === 'wedding') { faces.push(['mum', drawPerson(c, 'mum', W * 0.4, base, S, {})]); faces.push(['dad', drawPerson(c, 'dad', W * 0.62, base, S, {})]); c.fillStyle = '#fff'; c.beginPath(); c.arc(W * 0.4, H * 0.62, 12, 0, 7); c.fill(); }
  else if (kind === 'portrait') { c.fillStyle = '#6a8fc0'; c.fillRect(0, 0, W, H); const p = drawPerson(c, 'hero', W * 0.5, H * 1.52, H * 1.9, {}); faces.push(['hero', p]); }
  if (scratched) { const f = faces.find((a) => a[0] === scratched); if (f) { const p = f[1]; c.strokeStyle = 'rgba(15,12,10,0.95)'; c.lineWidth = 2.4; for (let i = 0; i < 26; i++) { c.beginPath(); c.moveTo(p.x - p.r * 1.1 + r() * 4, p.y - p.r * 1.1 + r() * p.r * 2.2); c.lineTo(p.x + p.r * 1.1 - r() * 4, p.y - p.r * 1.1 + r() * p.r * 2.2); c.stroke(); } c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(p.x - p.r * (1 - r() * 0.3), p.y - p.r + r() * p.r * 2); c.lineTo(p.x + p.r, p.y - p.r + r() * p.r * 2); c.stroke(); } } }
  if (!old) { const vg0 = c.createRadialGradient(W / 2, H / 2, H * 0.5, W / 2, H / 2, H * 0.95); vg0.addColorStop(0, 'rgba(0,0,0,0)'); vg0.addColorStop(1, 'rgba(30,20,10,0.18)'); c.fillStyle = vg0; c.fillRect(0, 0, W, H); return cv; }
  // old print: fade to sepia, soften, vignette, creases, dust
  c.fillStyle = `rgba(150,110,60,${0.18 + faded * 0.3})`; c.globalCompositeOperation = 'multiply'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over';
  c.fillStyle = `rgba(255,248,230,${0.1 + faded * 0.2})`; c.fillRect(0, 0, W, H);
  const vg = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(40,24,10,0.5)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(r() * W, 0); c.lineTo(r() * W, H); c.stroke(); c.beginPath(); c.moveTo(0, r() * H); c.lineTo(W, r() * H); c.stroke();
  for (let i = 0; i < 90; i++) { c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(40,30,20,0.3)'; c.fillRect(r() * W, r() * H, 1 + r(), 1 + r() * 2); }
  return cv;
}
// photoFrame({ kind, w, h (frame outer), wood: 0xhex, brass: bool, cracked: 0..1, scratched: 'dad', dust })
export function photoFrame(o = {}) {
  const { kind = 'family', w = 0.34, h = 0.26, wood = 0x4a3220, scratched = false, seed = 3, metal = false, cracked = 0, fallen = 0, old = true } = o;
  const g = new THREE.Group(), fm = metal ? BRASS({ color: 0xb89850 }) : surface('wood', { period: 1, color: wood, dark: shade(wood, 0.3), repeat: [1, 1], seed: seed + 20 });
  const fw = 0.028, d = 0.022;
  add(g, rbox(w, h, d, 0.006), fm, [0, 0, 0]);                                                                 // frame body
  const inner = new THREE.Mesh(new THREE.BoxGeometry(w - fw * 2 - 0.02, h - fw * 2 - 0.02, 0.004), mat(0xe8e0cc, { rough: 1 })); inner.position.z = d / 2 - 0.0005; g.add(inner);   // card mount
  const pw = w - fw * 2 - 0.045, ph = h - fw * 2 - 0.045;
  const cv = drawPhoto(kind, { scratched, seed, W: Math.round(240 * pw / ph), H: 240, faded: o.faded ?? 0.5, old });
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshStandardMaterial({ map: ctex(cv), roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); photo.position.z = d / 2 + 0.0025; g.add(photo);
  // frame lips (bevel look)
  for (const [px, py, pw2, ph2] of [[0, h / 2 - fw / 2, w, fw], [0, -h / 2 + fw / 2, w, fw], [-w / 2 + fw / 2, 0, fw, h], [w / 2 - fw / 2, 0, fw, h]]) add(g, rbox(pw2, ph2, 0.008, 0.003), fm, [px, py, d / 2 + 0.002]);
  // glass with optional crack
  const gcv = newCanvas(256, 192), gc = gcv[1]; gc.clearRect(0, 0, 256, 192);
  gc.fillStyle = 'rgba(255,255,255,0.05)'; gc.beginPath(); gc.moveTo(0, 0); gc.lineTo(130, 0); gc.lineTo(40, 192); gc.lineTo(0, 192); gc.fill();
  if (cracked > 0) { const rr = rng(seed + 9); const cx = 256 * 0.7, cy = 192 * 0.3; gc.strokeStyle = 'rgba(255,255,255,0.8)'; gc.lineWidth = 1.2; for (let i = 0; i < 6 + cracked * 6; i++) { let x = cx, y = cy, a = rr() * 6.28; gc.beginPath(); gc.moveTo(x, y); for (let k = 0; k < 8; k++) { a += (rr() - 0.5) * 0.7; const L = 12 + rr() * 22 * cracked; x += Math.cos(a) * L; y += Math.sin(a) * L; gc.lineTo(x, y); } gc.stroke(); } }
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshPhysicalMaterial({ map: ctex(gcv[0]), transparent: true, roughness: 0.05, metalness: 0, clearcoat: 1, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); glass.position.z = d / 2 + 0.0045; g.add(glass);
  add(g, box(0.004, 0.035, 0.012), mat(0x111111), [0, h / 2 + 0.012, -d / 2 - 0.004]);        // hanger
  g.userData = { photo };
  return g;
}
// A wall of frames, with the pale ghost of one that was taken down. Returns Group, origin at the wall plane (z=0), centre of the cluster.
export function photoWall({ seed = 2, day = false } = {}) {
  const g = new THREE.Group();
  const spec = day ? [
    { kind: 'family', w: 0.52, h: 0.4, x: -0.3, y: 0.2, rz: 0.01, wood: 0xc89a5a, old: false },
    { kind: 'dadHero', w: 0.3, h: 0.24, x: 0.15, y: 0.34, rz: -0.02, metal: true, old: false },
    { kind: 'wedding', w: 0.26, h: 0.34, x: 0.2, y: -0.0, rz: 0.012, wood: 0xf0e8d8, old: false },
    { kind: 'portrait', w: 0.2, h: 0.26, x: -0.45, y: -0.18, rz: -0.01, wood: 0x6a9ac8, old: false },
    { kind: 'family', w: 0.36, h: 0.27, x: -0.05, y: -0.24, rz: 0.02, wood: 0xd8a8b0, old: false },
    { kind: 'dadHero', w: 0.2, h: 0.26, x: 0.52, y: 0.12, rz: 0.015, wood: 0x7aaa6a, old: false },
  ] : [
    { kind: 'family', w: 0.52, h: 0.4, x: -0.3, y: 0.2, rz: 0.01 },
    { kind: 'dadHero', w: 0.3, h: 0.24, x: 0.15, y: 0.34, rz: -0.025, metal: true },
    { kind: 'wedding', w: 0.26, h: 0.34, x: 0.2, y: -0.0, rz: 0.012, wood: 0x2a2a2e },
    { kind: 'portrait', w: 0.2, h: 0.26, x: -0.45, y: -0.18, rz: -0.01, wood: 0x6a5238 },
    { kind: 'noDad', w: 0.36, h: 0.27, x: -0.05, y: -0.24, rz: 0.02, wood: 0x3a2a1c, scratched: false },
  ];
  if (!day) {
  // the missing frame's ghost (cleaner, brighter rectangle on the faded paper)
  const ghost = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.38), new THREE.MeshBasicMaterial({ color: 0xcfc3a8, transparent: true, opacity: 0.22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); ghost.position.set(0.52, 0.12, 0.002); g.add(ghost);
  add(g, box(0.004, 0.03, 0.004), mat(0x222222), [0.52, 0.3, 0.004]);                                      // the orphan nail
  }
  spec.forEach((s, i) => { const f = photoFrame({ ...s, seed: seed + i }); f.position.set(s.x, s.y, 0.012); f.rotation.z = s.rz; g.add(f); });
  return g;
}

// ============================================================================================== calendar
// Wall calendar with the days crossed out in red marker up to `crossed`, today circled, and a scrawl on the date. Origin: top centre nail.
export function calendar({ month = 'NOVEMBER', crossed = 17, circle = 18, startDay = 5, days = 30, seed = 4, note = '?', day = false } = {}) {
  const [cv, c] = newCanvas(512, 740), r = rng(seed * 11 + 3), W = 512, H = 740;
  paper(c, W, H, day ? '#fffdf6' : '#ece4d0', seed, day ? 0.02 : 0.09);
  if (day) {
    const sk = c.createLinearGradient(0, 24, 0, 292); sk.addColorStop(0, '#6ab8f0'); sk.addColorStop(1, '#d8f0ff'); c.fillStyle = sk; c.fillRect(24, 24, W - 48, 268);
    c.fillStyle = '#ffd84a'; c.beginPath(); c.arc(410, 90, 36, 0, 7); c.fill(); c.fillStyle = '#fff'; for (const [x, y] of [[110, 80], [260, 60]]) { c.beginPath(); c.ellipse(x, y, 46, 16, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(x + 26, y - 10, 30, 14, 0, 0, 7); c.fill(); }
    c.fillStyle = '#5ab85a'; c.beginPath(); c.moveTo(24, 292); c.quadraticCurveTo(160, 190, 300, 250); c.quadraticCurveTo(400, 210, W - 24, 240); c.lineTo(W - 24, 292); c.fill();
    c.fillStyle = '#f2e6c8'; c.fillRect(190, 168, 140, 96); c.fillStyle = '#d8503a'; c.beginPath(); c.moveTo(170, 170); c.lineTo(260, 108); c.lineTo(350, 170); c.fill(); c.fillStyle = '#7ab0e8'; c.fillRect(210, 190, 34, 34); c.fillRect(276, 190, 34, 34); c.fillStyle = '#8a4a2a'; c.fillRect(246, 222, 28, 42);
    for (const [x, y, col] of [[60, 250, '#f06a8a'], [96, 262, '#ffd23f'], [440, 258, '#f06a8a'], [472, 248, '#fff']]) { c.fillStyle = col; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); }
  }
  // picture on top: an autumn house (cheerful, ironic)
  if (!day) { const g1 = c.createLinearGradient(0, 0, 0, 280); g1.addColorStop(0, '#e9b86a'); g1.addColorStop(1, '#f2d9a0'); c.fillStyle = g1; c.fillRect(24, 24, W - 48, 268);
  c.fillStyle = '#7a4a2a'; c.fillRect(24, 230, W - 48, 62); c.fillStyle = '#b8503a'; c.fillRect(170, 128, 170, 110); c.fillStyle = '#6a2a20'; c.beginPath(); c.moveTo(150, 130); c.lineTo(255, 64); c.lineTo(360, 130); c.fill(); c.fillStyle = '#ffe9a8'; c.fillRect(205, 160, 40, 40); c.fillRect(270, 160, 40, 40); c.fillStyle = '#3a2418'; c.fillRect(246, 190, 28, 48);
  for (let i = 0; i < 5; i++) { const x = 60 + i * 95, y = 160 + r() * 30; c.fillStyle = ['#c8602a', '#d89030', '#a83a20'][i % 3]; c.beginPath(); c.arc(x, y, 34 + r() * 8, 0, 7); c.fill(); c.fillStyle = '#4a2a14'; c.fillRect(x - 4, y + 20, 8, 70); }
  }
  if (!day) { c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(24, 24, W - 48, 268); }
  c.fillStyle = '#2a2018'; c.font = '800 44px Inter, sans-serif'; c.textAlign = 'center'; c.fillText(month, W / 2, 352);
  c.font = '700 22px Inter, sans-serif'; c.fillStyle = '#5a4a3a'; ['S', 'M', 'T', 'W', 'T', 'F', 'S'].forEach((d, i) => c.fillText(d, 44 + i * 60 + 30, 396));
  const cell = (d) => { const i = d - 1 + startDay, col = i % 7, row = Math.floor(i / 7); return [44 + col * 60 + 30, 440 + row * 58]; };
  c.font = '600 26px Inter, sans-serif';
  for (let d = 1; d <= days; d++) { const [x, y] = cell(d); c.fillStyle = (d - 1 + startDay) % 7 === 0 ? '#a83a30' : '#2a2018'; c.fillText(String(d), x, y); }
  c.strokeStyle = 'rgba(60,50,40,0.5)'; c.lineWidth = 1.2; for (let i = 0; i <= 5; i++) { c.beginPath(); c.moveTo(44, 410 + i * 58); c.lineTo(W - 44, 410 + i * 58); c.stroke(); }
  // red marker X's: thick, quick, each one a little different
  if (day) for (let d = 1; d < circle; d++) { if (d % 4 !== 2) continue; const [x, y] = cell(d); c.fillStyle = ['#f06a8a', '#6ab8f0', '#ffd23f'][d % 3]; c.beginPath(); c.arc(x + 20, y - 22, 5, 0, 7); c.fill(); }
  for (let d = 1; d <= (day ? 0 : crossed); d++) { const [x, y] = cell(d), j = (k) => (r() - 0.5) * k;
    c.strokeStyle = `rgba(190,30,30,${0.85 + r() * 0.15})`; c.lineWidth = 4.5 + r() * 2.5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 27 + j(6), y - 30 + j(6)); c.lineTo(x + 27 + j(8), y + 12 + j(6)); c.stroke(); c.beginPath(); c.moveTo(x + 27 + j(6), y - 30 + j(6)); c.lineTo(x - 26 + j(8), y + 12 + j(6)); c.stroke(); }
  if (day && circle) { const [x, y] = cell(circle); c.strokeStyle = '#e0457a'; c.lineWidth = 5; c.beginPath(); c.ellipse(x, y - 9, 34, 29, 0.1, 0, 7); c.stroke(); c.fillStyle = '#e0457a'; c.font = '800 13px Inter, sans-serif'; c.textAlign = 'center'; c.fillText('PARTY!', x, y + 14); c.textAlign = 'left'; for (const [dx, dy] of [[-26, -34], [26, -36]]) { c.beginPath(); c.arc(x + dx, y + dy, 6, 0, 7); c.fill(); } }
  else if (circle) { const [x, y] = cell(circle); c.strokeStyle = '#b01818'; c.lineWidth = 6; for (let k = 0; k < 2; k++) { c.beginPath(); c.ellipse(x + (r() - 0.5) * 4, y - 9 + (r() - 0.5) * 4, 36 + k * 4, 31 + k * 3, r() * 0.3, 0.2, 6.9 + k * 0.3); c.stroke(); } c.fillStyle = '#b01818'; c.font = '800 34px Inter, sans-serif'; c.fillText(note, x + 52, y - 28); }
  const tex = ctex(cv);
  const g = new THREE.Group(), pw = 0.3, ph = pw * H / W;
  const geo = new THREE.PlaneGeometry(pw, ph, 12, 18); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); const curl = Math.max(0, (-y / ph - 0.3)) * Math.max(0, (x / pw + 0.1)); p.setZ(i, curl * curl * 0.06 + Math.sin(y * 20) * 0.0015); } geo.computeVertexNormals();
  const page = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide })); page.position.set(0, -ph / 2 - 0.012, 0.012); page.castShadow = true; g.add(page);
  add(g, box(pw, 0.012, 0.012), mat(0x2a2a2a, { metal: 0.5 }), [0, -0.006, 0.008]); add(g, box(pw, ph * 0.02, 0.008), mat(0xd0c8b4), [0, -ph - 0.012, 0.006]);
  add(g, cyl(0.004, 0.004, 0.02, 8), mat(0x111111), [0, 0.01, 0.0], [Math.PI / 2, 0, 0]); add(g, box(0.003, 0.05, 0.002), mat(0x111111), [-0.01, 0.0, 0.004], [0, 0, 0.6]);
  return g;
}

// ============================================================================================== clocks
// analogClock({ r, glow }) – hands at 3:00; the second hand ticks (closed form) and the face glows faintly.
export function analogClock({ r = 0.17, glow = true, hour = 3, minute = 0, tick = true, day = false } = {}) {
  const g = new THREE.Group(), brass = BRASS({ color: day ? 0xd8b050 : 0x8a6a30 });
  const S = 512, [cv, c] = newCanvas(S, S);
  c.fillStyle = day ? '#fffaee' : '#e6dcc0'; c.beginPath(); c.arc(S / 2, S / 2, S / 2, 0, 7); c.fill();
  const rr = rng(8); for (let i = 0; i < (day ? 0 : 1500); i++) { c.fillStyle = `rgba(90,70,40,${rr() * 0.07})`; c.fillRect(rr() * S, rr() * S, 2 + rr() * 3, 2); }
  const gr = c.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S / 2); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, day ? 'rgba(60,40,10,0.06)' : 'rgba(60,40,10,0.45)'); c.fillStyle = gr; c.beginPath(); c.arc(S / 2, S / 2, S / 2, 0, 7); c.fill();
  c.fillStyle = '#1c1812'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 54px Inter, sans-serif';
  for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2; c.fillText(String(i), S / 2 + Math.sin(a) * S * 0.37, S / 2 - Math.cos(a) * S * 0.37); }
  for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, L = i % 5 ? 10 : 20; c.strokeStyle = '#1c1812'; c.lineWidth = i % 5 ? 2 : 4; c.beginPath(); c.moveTo(S / 2 + Math.sin(a) * (S * 0.47 - L), S / 2 - Math.cos(a) * (S * 0.47 - L)); c.lineTo(S / 2 + Math.sin(a) * S * 0.47, S / 2 - Math.cos(a) * S * 0.47); c.stroke(); }
  const face = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshStandardMaterial({ map: ctex(cv), roughness: 0.6, emissive: glow ? 0xc8d8a0 : 0x000000, emissiveMap: ctex(cv), emissiveIntensity: glow ? 0.12 : 0 })); face.position.z = 0.012; g.add(face);
  add(g, tor(r + 0.006, 0.016, 12, 48), brass, [0, 0, 0.02]); add(g, cyl(r + 0.014, r + 0.014, 0.03, 48), mat(day ? 0xe8d8b8 : 0x20180e, { rough: 0.6 }), [0, 0, 0.0], [Math.PI / 2, 0, 0]);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.1, roughness: 0.02, clearcoat: 1, depthWrite: false })); glass.position.z = 0.04; g.add(glass);
  const mkHand = (len, wd, z, color, em) => { const h = new THREE.Group(); h.position.z = z; g.add(h); const m = new THREE.MeshStandardMaterial({ color, roughness: 0.5, emissive: em ?? 0x000000, emissiveIntensity: em ? 0.5 : 0 });
    const s = new THREE.Shape(); s.moveTo(-wd / 2, -len * 0.18); s.lineTo(wd / 2, -len * 0.18); s.lineTo(wd * 0.28, len * 0.96); s.lineTo(0, len); s.lineTo(-wd * 0.28, len * 0.96); s.closePath(); const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: false }), m); mesh.castShadow = false; h.add(mesh); return h; };
  const hh = mkHand(r * 0.52, 0.016, 0.022, 0x14110c, glow ? 0x9ab07a : null), mh = mkHand(r * 0.8, 0.011, 0.026, 0x14110c, glow ? 0x9ab07a : null), sh = mkHand(r * 0.88, 0.004, 0.03, 0xb02020);
  add(g, cyl(0.009, 0.009, 0.012, 14), brass, [0, 0, 0.032], [Math.PI / 2, 0, 0]);
  const upd = (t) => {
    const sec = tick ? Math.floor(t) + smooth(clamp((t % 1) * 7)) * 0 + (1 - Math.exp(-((t % 1)) * 30)) * (1 + Math.sin(((t % 1)) * 40) * 0.0) : t;   // tick with a tiny snap
    const wob = tick ? Math.exp(-(t % 1) * 14) * Math.sin((t % 1) * 60) * 0.03 : 0;
    sh.rotation.z = -((Math.floor(t) + (1 - Math.exp(-(t % 1) * 38))) / 60) * Math.PI * 2 + wob;
    mh.rotation.z = -(minute / 60) * Math.PI * 2; hh.rotation.z = -((hour % 12) / 12 + minute / 720) * Math.PI * 2;
  };
  upd(0); g.userData = { update: upd, r };
  return g;
}
// digitalClock({ h:3, m:0 }) bedside LED alarm clock: red 7-segment digits glow, colon blinks, halo + a little red light.
function seg7(c, x, y, w, h, d, col, off) {
  const S = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' }[d] ?? '';
  const t = w * 0.16, hz = (px, py) => { c.beginPath(); c.moveTo(px + t * 0.6, py); c.lineTo(px + w - t * 0.6, py); c.lineTo(px + w - t * 1.6, py + t * 0.9); c.lineTo(px + t * 1.6, py + t * 0.9); c.closePath(); c.fill(); };
  const vt = (px, py) => { c.beginPath(); c.moveTo(px, py + t * 0.6); c.lineTo(px + t * 0.9, py + t * 1.6); c.lineTo(px + t * 0.9, py + h / 2 - t * 0.7); c.lineTo(px, py + h / 2 - t * 0.2 + t * 0.2); c.closePath(); c.fill(); };
  const seg = { a: () => hz(x, y), g: () => hz(x, y + h / 2 - t * 0.45), d: () => hz(x, y + h - t * 0.9), f: () => vt(x, y), b: () => vt(x + w - t * 0.9, y), e: () => vt(x, y + h / 2), c: () => vt(x + w - t * 0.9, y + h / 2) };
  for (const k of 'abcdefg') { c.fillStyle = S.includes(k) ? col : off; seg[k](); }
}
export function digitalClock({ h = 3, m = 0, color = '#ff2a1a', size = 1, ampm = 'AM', lightK = 1, haloK = 0.9, bodyColor = 0x16161a } = {}) {
  const g = new THREE.Group(), body = mat(bodyColor, { rough: 0.45 });
  add(g, rbox(0.24 * size, 0.1 * size, 0.09 * size, 0.012), body, [0, 0.05 * size, 0]);
  add(g, box(0.2 * size, 0.012, 0.07 * size), mat(0x0a0a0c), [0, 0.1 * size + 0.002, 0]);
  const CW = 512, CH = 200, [cv, c] = newCanvas(CW, CH), [ev, e] = newCanvas(CW, CH);
  const draw = (blink) => {
    c.fillStyle = '#120204'; c.fillRect(0, 0, CW, CH); e.fillStyle = '#000'; e.fillRect(0, 0, CW, CH);
    const dg = [Math.floor(h / 10) || -1, h % 10, Math.floor(m / 10), m % 10], xs = [40, 150, 290, 400];
    dg.forEach((d, i) => { if (d >= 0) { seg7(c, xs[i], 36, 76, 128, d, color, '#2a0608'); seg7(e, xs[i], 36, 76, 128, d, color, '#000'); } });
    if (blink) for (const yy of [74, 128]) { c.fillStyle = color; e.fillStyle = color; c.fillRect(250, yy, 14, 14); e.fillRect(250, yy, 14, 14); }
    c.fillStyle = color; c.font = '700 22px Inter, sans-serif'; c.fillText(ampm, 456, 60); e.fillStyle = color; e.font = '700 22px Inter, sans-serif'; e.fillText(ampm, 456, 60);
  };
  draw(true); const tm = ctex(cv), te = ctex(ev);
  const sm = new THREE.MeshStandardMaterial({ map: tm, emissive: 0xffffff, emissiveMap: te, emissiveIntensity: 2.2, roughness: 0.3, toneMapped: false });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.2 * size, 0.2 * size * CH / CW), sm); scr.position.set(0, 0.05 * size, 0.0456 * size); g.add(scr);
  add(g, box(0.206 * size, 0.088 * size, 0.003), mat(0x050506, { rough: 0.2 }), [0, 0.05 * size, 0.0444 * size]);
  for (let i = 0; i < 3; i++) add(g, cyl(0.007, 0.007, 0.012, 10), mat(0x2a2a30), [(i - 1) * 0.045 * size, 0.1 * size + 0.01, 0.025 * size]);
  const hl = halo(new THREE.Color(color).getHex(), 0.9 * size, haloK); hl.position.set(0, 0.05 * size, 0.1 * size); g.add(hl);
  const pl = new THREE.PointLight(new THREE.Color(color).getHex(), 0.6 * lightK, 3.5, 2); pl.position.set(0, 0.08 * size, 0.2 * size); g.add(pl);
  let last = true;
  const upd = (t) => { const b = (t % 1) < 0.6; if (b !== last) { draw(b); tm.needsUpdate = true; te.needsUpdate = true; last = b; } pl.intensity = (0.55 + 0.05 * Math.sin(t * 100)) * lightK; };
  g.userData = { update: upd, light: pl };
  return g;
}

// ============================================================================================== phone
// phone({ lines: [[who, text],...], time: '3:00', typing: true }) glowing lock screen (canvas), blue spill light. Lies flat or stands: origin = centre of the body.
export function phone({ lines = [['MUM', '7 missed calls'], ['Unknown', "don't go outside"], ['MUM', 'where are you??']], time = '3:00', date = 'Tuesday 18 November', typing = true, light = true, day = false } = {}) {
  const g = new THREE.Group();
  const PW = 0.072, PH = 0.152, PD = 0.0085;
  add(g, rbox(PW, PH, PD, 0.011), mat(day ? 0xe8e4dc : 0x0e0e12, { rough: 0.3, metal: 0.4 }), [0, 0, 0]);
  const CW = 288, CH = 608, [cv, c] = newCanvas(CW, CH);
  const draw = (t) => {
    const gr = c.createLinearGradient(0, 0, 0, CH); if (day) { gr.addColorStop(0, '#4aa8f0'); gr.addColorStop(0.6, '#8ad0ff'); gr.addColorStop(1, '#ffd890'); } else { gr.addColorStop(0, '#0b1a33'); gr.addColorStop(1, '#14284a'); } c.fillStyle = gr; c.fillRect(0, 0, CW, CH);
    c.fillStyle = day ? '#24467c' : '#c8d8f0'; c.textAlign = 'center'; c.font = '600 18px Inter, sans-serif'; c.fillText(date, CW / 2, 92);
    c.font = '800 96px Inter, sans-serif'; c.fillStyle = day ? '#17336a' : '#f2f6ff'; c.fillText(time, CW / 2, 182);
    c.font = '600 14px Inter, sans-serif'; c.fillStyle = '#8fa8d0'; c.textAlign = 'left'; c.fillText('LTE', 22, 30); c.textAlign = 'right'; c.fillText('4%', CW - 22, 30);
    c.fillStyle = '#d04040'; c.fillRect(CW - 62, 20, 14, 8);
    lines.forEach(([who, txt], i) => { const y = 240 + i * 92; c.fillStyle = day ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.14)'; c.beginPath(); c.roundRect(16, y, CW - 32, 80, 16); c.fill(); c.fillStyle = day ? '#2a6ac0' : (who === 'Unknown' ? '#ff8a7a' : '#9ec8ff'); c.font = '700 15px Inter, sans-serif'; c.textAlign = 'left'; c.fillText(who, 32, y + 28); c.fillStyle = day ? '#1a2a40' : '#eef3ff'; c.font = '500 19px Inter, sans-serif'; c.fillText(txt, 32, y + 56); });
    if (typing) { const y = 240 + lines.length * 92; c.fillStyle = 'rgba(255,255,255,0.14)'; c.beginPath(); c.roundRect(16, y, 118, 56, 28); c.fill(); for (let k = 0; k < 3; k++) { const ph = Math.max(0, Math.sin(t * 6 - k * 0.8)); c.fillStyle = `rgba(230,240,255,${0.35 + 0.6 * ph})`; c.beginPath(); c.arc(46 + k * 26, y + 28 - ph * 4, 7, 0, 7); c.fill(); } }
    c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.roundRect(CW / 2 - 52, CH - 20, 104, 5, 3); c.fill();
  };
  draw(0); const tex = ctex(cv);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(PW - 0.006, PH - 0.01), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: day ? 0.16 : 1.5, roughness: day ? 0.75 : 0.15, toneMapped: !!day })); scr.position.z = PD / 2 + 0.0004; g.add(scr);
  add(g, cyl(0.0035, 0.0035, 0.002, 10), mat(0x050505), [0, PH / 2 - 0.007, PD / 2 + 0.0008], [Math.PI / 2, 0, 0]);
  add(g, rbox(0.03, 0.03, 0.002, 0.008), mat(0x1a1a22, { rough: 0.3 }), [-PW / 2 + 0.0, PH / 2 - 0.02, -PD / 2 - 0.0008]);
  const pl = new THREE.PointLight(0x7aa8ff, light ? 0.06 : 0, 1.6, 2); pl.position.set(0, 0, 0.12); g.add(pl);
  const hl = halo(0x6a98ff, 0.1, 0.22); hl.position.z = 0.02; hl.visible = !day; g.add(hl);
  let lastK = -1;
  const upd = (t) => { const k = Math.floor(t * 8); if (typing && k !== lastK) { draw(t); tex.needsUpdate = true; lastK = k; } pl.intensity = light ? 0.06 + 0.005 * Math.sin(t * 3) : 0; };
  g.userData = { update: upd, light: pl };
  return g;
}

// ============================================================================================== flashlight
// flashlight({ beam, intensity, flicker, length, radius }) authored UPRIGHT (+y), grip point at the origin (use with ch.hold + POSES.holdR / holdFlashlight).
// Beam = additive lightCone + a SpotLight along +y. flicker 0..1: dying battery (closed form).
export function flashlight({ beam = true, intensity = 1, flicker = 0, length = 5.5, radius = 1.3, color = 0xfff0cc, spot = true, haloSize = 0.5, spotK = 1, body = null } = {}) {
  const g = new THREE.Group(), metal = body ? mat(body, { rough: 0.45, metal: 0.3 }) : surface('wetMetal', { color: 0x4a4e56, repeat: [1, 1], size: 128 }), rubber = mat(body ? shade(body, 0.35) : 0x141416, { rough: 0.8 });
  add(g, cyl(0.0255, 0.0255, 0.17, 24), metal, [0, 0.0, 0]);
  add(g, cyl(0.027, 0.027, 0.1, 24), rubber, [0, -0.02, 0]);
  for (let i = 0; i < 6; i++) add(g, tor(0.0275, 0.0025, 6, 24), mat(0x0a0a0c, { rough: 0.9 }), [0, -0.062 + i * 0.0165, 0], [Math.PI / 2, 0, 0]);
  add(g, cyl(0.0255, 0.027, 0.012, 24), mat(0x222226, { metal: 0.6, rough: 0.4 }), [0, -0.09, 0]);
  add(g, cyl(0.026, 0.044, 0.05, 28, 1, true), metal, [0, 0.11, 0]);
  add(g, tor(0.044, 0.004, 8, 28), mat(0x303236, { metal: 0.7, rough: 0.3 }), [0, 0.136, 0], [Math.PI / 2, 0, 0]);
  add(g, cyl(0.04, 0.026, 0.045, 28, 1, true), mat(0xbfc4cc, { metal: 1, rough: 0.2, side: THREE.BackSide }), [0, 0.112, 0]);
  const lens = add(g, cyl(0.04, 0.04, 0.004, 28), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: beam ? 4 * intensity : 0.05, toneMapped: false }), [0, 0.1345, 0]);
  add(g, sph(0.0095, 10, 8), mat(0xaa2222, { rough: 0.5 }), [0.0, 0.045, 0.026], [0, 0, 0], [1, 1.5, 0.5]);
  const hl = halo(color, haloSize, 1.4 * intensity); hl.position.set(0, 0.15, 0); hl.visible = beam; g.add(hl);
  let cone = null, sp = null;
  if (beam) {
    cone = lightCone({ length, radius, color, intensity: 0.4 * intensity, dust: 0.7 }); cone.rotation.x = Math.PI; cone.position.y = 0.137; g.add(cone);   // apex at the lens, opens toward +y
    if (spot) { sp = new THREE.SpotLight(color, 24 * intensity * spotK, length * 1.6, Math.atan(radius / length) * 1.1, 0.7, 1.6); sp.position.set(0, 0.14, 0); sp.target.position.set(0, 3, 0); g.add(sp, sp.target); }
  }
  const upd = (t) => {
    const f = flicker > 0 ? (hash(Math.floor(t * 17)) < flicker * 0.45 ? 0.15 + 0.3 * hash(Math.floor(t * 41)) : 1 - flicker * 0.18 * hash(Math.floor(t * 9))) : 1;
    if (cone) { cone.userData.update(t); cone.material.uniforms.uK.value = 0.4 * intensity * f; }
    if (sp) sp.intensity = 24 * intensity * spotK * f; lens.material.emissiveIntensity = beam ? 4 * intensity * f : 0.05; hl.material.color.set(color).multiplyScalar(1.4 * intensity * f);
  };
  upd(0);
  g.userData = { update: upd, grip: { upright: true, hand: 'grip' }, beam: cone, spot: sp };
  return g;
}

// ============================================================================================== candles
function flameGeo() { const pts = []; const prof = [[0, 0], [0.5, 0.03], [0.8, 0.18], [0.78, 0.38], [0.5, 0.62], [0.2, 0.86], [0.0, 1.0]]; for (const [r, y] of prof) pts.push(new THREE.Vector2(r, y)); return new THREE.LatheGeometry(pts, 14); }
let _fg = null;
// candle cluster: candles({ n, seed, light, saucer })  – flames flicker, halos pulse, one warm PointLight flickers. Origin: base of the saucer.
export function candles({ n = 5, seed = 6, light = true, saucer = true, spread = 0.1, hMax = 0.22, waxColor = null, haloK = 0.8, flame = 1 } = {}) {
  _fg = _fg || flameGeo();
  const g = new THREE.Group(), r = rng(seed * 5 + 1), brass = BRASS({ color: 0xb8923e }), wax = waxColor ? surface('wax', { color: waxColor, dark: shade(waxColor, 0.85), repeat: [1, 2], size: 128 }) : surface('wax', { color: 0xd8c8a0, dark: 0xb8a478, repeat: [1, 2], size: 128 });
  if (saucer) { const pts = [[0.0, 0], [0.07, 0], [0.1, 0.008], [0.115, 0.02], [0.105, 0.022], [0.09, 0.012], [0.0, 0.012]].map(([a, b]) => new THREE.Vector2(a, b)); add(g, new THREE.LatheGeometry(pts, 36), brass, [0, 0, 0], [0, 0, 0], [spread / 0.1 * 0.9 + 0.5, 1, spread / 0.1 * 0.9 + 0.5]); add(g, new THREE.CylinderGeometry(0.09 * (spread / 0.1 + 0.2), 0.09 * (spread / 0.1 + 0.2), 0.004, 36), mat(0x9a8a6a, { rough: 0.5 }), [0, 0.011, 0]); }
  const flames = [], glows = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + r() * 0.5, rad = n === 1 ? 0 : spread * (0.5 + r() * 0.6), h = hMax * (0.4 + r() * 0.6), cr = 0.017 + r() * 0.008, x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    const c = new THREE.Group(); c.position.set(x, 0.012, z); g.add(c);
    const body = add(c, cyl(cr, cr * 1.04, h, 24), wax, [0, h / 2, 0]);
    add(c, cyl(cr * 0.82, cr * 0.9, 0.006, 20), mat(0xb89c68, { rough: 0.5 }), [0, h - 0.002, 0]);              // burn crater
    for (let k = 0; k < 3; k++) { const ang = r() * 6.28, dl = h * (0.2 + r() * 0.45); add(c, cap(0.0045, dl, 4, 8), wax, [Math.cos(ang) * cr * 1.0, h - dl / 2 - 0.004, Math.sin(ang) * cr * 1.0]); add(c, sph(0.0058, 8, 6), wax, [Math.cos(ang) * cr * 1.0, h - dl - 0.006, Math.sin(ang) * cr * 1.0]); }   // drips
    add(c, cyl(0.0013, 0.0013, 0.016, 6), mat(0x0a0a0a), [0, h + 0.006, 0]);
    const fl = new THREE.Mesh(_fg, new THREE.MeshBasicMaterial({ color: 0xffa838, toneMapped: false })); fl.position.set(0, h + 0.013, 0); fl.scale.set(0.0085, 0.032, 0.0085); c.add(fl);
    const core = new THREE.Mesh(_fg, new THREE.MeshBasicMaterial({ color: 0xfff4c0, toneMapped: false })); core.scale.set(0.0045, 0.018, 0.0045); core.position.set(0, h + 0.013, 0); c.add(core);
    const gl = halo(0xff9a30, 0.12, haloK); gl.position.set(0, h + 0.03, 0); c.add(gl);
    flames.push({ fl, core, c, ph: r() * 20, h }); glows.push(gl);
  }
  let pl = null; if (light) { pl = new THREE.PointLight(0xff9a40, 0.55, 4.5, 2); pl.position.set(0, hMax + 0.06, 0); g.add(pl); }
  const upd = (t) => {
    let sum = 0;
    flames.forEach((f, i) => {
      const w = Math.sin(t * 9.1 + f.ph) * 0.5 + Math.sin(t * 17.3 + f.ph * 1.7) * 0.3 + Math.sin(t * 31 + f.ph * 0.4) * 0.2, q = 0.85 + 0.2 * Math.sin(t * 6.2 + f.ph * 2);
      f.fl.scale.set(0.0085 * (1 + w * 0.06), 0.032 * (q + w * 0.08), 0.0085 * (1 - w * 0.05)); f.fl.rotation.z = w * 0.14; f.fl.rotation.x = Math.sin(t * 7 + f.ph) * 0.09;
      f.core.scale.set(0.0045, 0.018 * q, 0.0045); f.core.rotation.z = f.fl.rotation.z * 0.8;
      glows[i].material.color.set(0xff9a30).multiplyScalar((0.9 + 0.25 * w + 0.1 * q) * haloK / 0.8); sum += w;
    });
    if (pl) pl.intensity = 0.5 + 0.08 * (sum / flames.length) + 0.04 * Math.sin(t * 23);
  };
  upd(0); g.userData = { update: upd, light: pl };
  return g;
}

// ============================================================================================== mirror
// mirror({ crack: 0..1, figure: 0..1 (tall dark shape standing behind the reflection), w, h })  – setCrack(k) re-paints. Origin: centre, glass faces +z.
export function mirror({ crack = 0.6, figure = 0.0, w = 0.62, h = 0.98, seed = 5, oval = true, day = false } = {}) {
  const g = new THREE.Group(), PX = 384, PY = Math.round(384 * h / w);
  const [cv, c] = newCanvas(PX, PY);
  const paint = (k, fig) => {
    const r = rng(seed * 19 + 7);
    if (day) { const gd = c.createLinearGradient(0, 0, 0, PY); gd.addColorStop(0, '#f6efe2'); gd.addColorStop(0.7, '#e8dcc6'); gd.addColorStop(1, '#b89870'); c.fillStyle = gd; c.fillRect(0, 0, PX, PY);
      c.fillStyle = '#8ac8f4'; c.fillRect(PX * 0.1, PY * 0.1, PX * 0.34, PY * 0.34); c.fillStyle = '#e8f4ff'; c.beginPath(); c.ellipse(PX * 0.22, PY * 0.2, 36, 12, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(PX * 0.1 + PX * 0.17 - 3, PY * 0.1, 6, PY * 0.34); c.fillRect(PX * 0.1, PY * 0.27 - 3, PX * 0.34, 6);
      c.fillStyle = '#c85a3a'; c.fillRect(PX * 0.58, PY * 0.72, PX * 0.22, PY * 0.1); c.fillStyle = '#4aa04a'; for (const [dx, dy, rr2] of [[0.62, 0.62, 28], [0.7, 0.56, 34], [0.77, 0.64, 26]]) { c.beginPath(); c.arc(PX * dx, PY * dy, rr2, 0, 7); c.fill(); }
      c.fillStyle = '#e8b0c0'; c.fillRect(PX * 0.55, PY * 0.45, PX * 0.3, PY * 0.1); c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.moveTo(PX * 0.7, 0); c.lineTo(PX, 0); c.lineTo(PX * 0.5, PY); c.lineTo(PX * 0.3, PY); c.fill(); return; }
    // dim reflection of a dark room: wall, door frame, window glint, floor
    const gr = c.createLinearGradient(0, 0, 0, PY); gr.addColorStop(0, '#6a7284'); gr.addColorStop(0.55, '#4a4c58'); gr.addColorStop(1, '#2a2828'); c.fillStyle = gr; c.fillRect(0, 0, PX, PY);
    c.fillStyle = '#2b3a52'; c.fillRect(PX * 0.12, PY * 0.1, PX * 0.2, PY * 0.28); c.fillStyle = '#10141c'; c.fillRect(PX * 0.215, PY * 0.1, 5, PY * 0.28); c.fillRect(PX * 0.12, PY * 0.235, PX * 0.2, 5);
    c.fillStyle = 'rgba(10,8,8,0.9)'; c.fillRect(PX * 0.62, PY * 0.18, PX * 0.26, PY * 0.8); c.fillStyle = 'rgba(70,60,40,0.4)'; c.fillRect(PX * 0.62, PY * 0.6, PX * 0.26, 4);
    if (fig > 0) { c.fillStyle = `rgba(2,2,4,${0.95 * fig})`; const fx = PX * 0.48, base = PY * 0.9;
      c.beginPath(); c.ellipse(fx, PY * 0.1, PX * 0.045, PY * 0.045, 0, 0, 7); c.fill();                      // head
      c.fillRect(fx - 4, PY * 0.14, 8, PY * 0.09);                                                            // neck, too long
      c.beginPath(); c.moveTo(fx - PX * 0.07, PY * 0.23); c.lineTo(fx + PX * 0.07, PY * 0.23); c.lineTo(fx + PX * 0.05, base); c.lineTo(fx - PX * 0.05, base); c.fill();
      c.lineWidth = 7; c.strokeStyle = `rgba(2,2,4,${0.95 * fig})`; c.beginPath(); c.moveTo(fx - PX * 0.06, PY * 0.25); c.lineTo(fx - PX * 0.15, PY * 0.62); c.lineTo(fx - PX * 0.14, PY * 0.98); c.stroke(); c.beginPath(); c.moveTo(fx + PX * 0.06, PY * 0.25); c.lineTo(fx + PX * 0.15, PY * 0.62); c.lineTo(fx + PX * 0.14, PY * 0.98); c.stroke(); }
    // foxing (silver loss) near the edges
    for (let i = 0; i < 70; i++) { const a = r() * 6.28, d = 0.88 + r() * 0.16, x = PX / 2 + Math.cos(a) * PX * 0.5 * d, y = PY / 2 + Math.sin(a) * PY * 0.5 * d, s = 1 + r() * 4; c.fillStyle = `rgba(60,56,50,${0.15 + r() * 0.25})`; c.beginPath(); c.arc(x, y, s, 0, 7); c.fill(); }
    // a smear of dust
    c.fillStyle = 'rgba(180,176,166,0.07)'; for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(r() * PX, r() * PY, 30 + r() * 70, 8 + r() * 12, r() * 3, 0, 7); c.fill(); }
    if (k > 0) {
      const ix = PX * 0.58, iy = PY * 0.4, nR = 7 + Math.round(k * 9), rays = [];
      for (let i = 0; i < nR; i++) { const a = i / nR * 6.28 + (r() - 0.5) * 0.35, len = (0.22 + 0.9 * k) * PX * (0.45 + r() * 0.7); rays.push({ a, len, pts: (() => { const p = [[ix, iy]]; let x = ix, y = iy, aa = a; const n = 9; for (let s = 1; s <= n; s++) { aa += (r() - 0.5) * 0.28; x += Math.cos(aa) * len / n; y += Math.sin(aa) * len / n; p.push([x, y]); } return p; })() }); }
      // tinted shards between neighbouring rays
      for (let i = 0; i < nR; i++) { const A = rays[i], B = rays[(i + 1) % nR]; for (let s = 1; s < 8; s += 2) { const ra = A.pts[s], rb = B.pts[s], ra2 = A.pts[s + 1] ?? A.pts[s], rb2 = B.pts[s + 1] ?? B.pts[s]; if (s > 8 * Math.min(1, k * 1.6)) continue; c.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.03 + r() * 0.08})` : `rgba(0,0,0,${0.08 + r() * 0.2})`; c.beginPath(); c.moveTo(...ra); c.lineTo(...ra2); c.lineTo(...rb2); c.lineTo(...rb); c.closePath(); c.fill(); } }
      const stroke = (pts, wd, col) => { c.strokeStyle = col; c.lineWidth = wd; c.lineJoin = 'miter'; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); };
      for (const R of rays) { stroke(R.pts.map((p) => [p[0] + 1.4, p[1] + 1.4]), 1.6, 'rgba(255,255,255,0.55)'); stroke(R.pts, 2.2, 'rgba(4,4,6,0.95)');
        const b = R.pts[5 + (r() * 2 | 0)], ba = R.a + (r() - 0.5) * 1.4, bl = R.len * 0.3 * (0.5 + r() * 0.6); const bp = [b, [b[0] + Math.cos(ba) * bl * 0.5, b[1] + Math.sin(ba) * bl * 0.5], [b[0] + Math.cos(ba + 0.2) * bl, b[1] + Math.sin(ba + 0.2) * bl]]; stroke(bp, 1.4, 'rgba(4,4,6,0.9)'); }
      // concentric web
      if (k > 0.3) for (let ring = 2; ring < 2 + Math.round(k * 5); ring++) for (let i = 0; i < nR; i++) { const A = rays[i], B = rays[(i + 1) % nR]; if (r() < 0.25) continue; const a = A.pts[ring], b2 = B.pts[ring], mid = [(a[0] + b2[0]) / 2 + (r() - 0.5) * 7, (a[1] + b2[1]) / 2 + (r() - 0.5) * 7]; stroke([[a[0] + 1, a[1] + 1], [mid[0] + 1, mid[1] + 1], [b2[0] + 1, b2[1] + 1]], 1.2, 'rgba(255,255,255,0.45)'); stroke([a, mid, b2], 1.6, 'rgba(4,4,6,0.9)'); }
      // impact crush
      const gi = c.createRadialGradient(ix, iy, 0, ix, iy, 26); gi.addColorStop(0, 'rgba(0,0,0,0.95)'); gi.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gi; c.fillRect(ix - 30, iy - 30, 60, 60);
    }
  };
  paint(crack, figure); const tex = ctex(cv);
  const shape = new THREE.Shape(); const rr = (rx, ry) => { const s = new THREE.Shape(); if (oval) s.absellipse(0, 0, rx, ry, 0, Math.PI * 2, false, 0); else { s.moveTo(-rx, -ry); s.lineTo(rx, -ry); s.lineTo(rx, ry); s.lineTo(-rx, ry); s.closePath(); } return s; };
  const outer = rr(w / 2 + 0.05, h / 2 + 0.05), hole = new THREE.Path(); if (oval) hole.absellipse(0, 0, w / 2, h / 2, 0, Math.PI * 2, true, 0); else { hole.moveTo(-w / 2, -h / 2); hole.lineTo(-w / 2, h / 2); hole.lineTo(w / 2, h / 2); hole.lineTo(w / 2, -h / 2); hole.closePath(); }
  outer.holes.push(hole);
  const fr = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 48 }), BRASS({ color: day ? 0xe0bc60 : 0x8a6a30, repeat: [1, 1] })); fr.castShadow = true; fr.receiveShadow = true; g.add(fr);
  const gs = new THREE.Shape(); if (oval) gs.absellipse(0, 0, w / 2 + 0.004, h / 2 + 0.004, 0, Math.PI * 2, false, 0); else gs.moveTo(-w / 2, -h / 2), gs.lineTo(w / 2, -h / 2), gs.lineTo(w / 2, h / 2), gs.lineTo(-w / 2, h / 2), gs.closePath();
  const gg = new THREE.ShapeGeometry(gs, 48); { const p = gg.attributes.position, uv = gg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5); }
  const glass = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: day ? 0.5 : 0.3, roughness: 0.08, metalness: day ? 0.1 : 0.4 })); glass.position.z = 0.012; g.add(glass);
  // backboard + a hook ring
  add(g, tor(0.02, 0.005, 6, 14), BRASS(), [0, h / 2 + 0.07, 0.01], [0, 0, 0]);
  g.userData = { setCrack: (k, f = figure) => { c.clearRect(0, 0, PX, PY); paint(k, f); tex.needsUpdate = true; }, glass };
  return g;
}

// ============================================================================================== kitchen knife block
// knifeBlock({ missing: [slot indices] }) – block of beech with 5 knives; the missing ones leave dark empty slots. Origin: block centre on the counter.
export function knifeBlock({ missing = [3], seed = 3, wood: o_wood = null } = {}) {
  const g = new THREE.Group(), wood = o_wood ?? mat(0x9c7e56, { rough: 0.6 });
  const sh = new THREE.Shape(); sh.moveTo(-0.07, 0); sh.lineTo(0.07, 0); sh.lineTo(0.07, 0.17); sh.lineTo(-0.07, 0.25); sh.closePath();
  const bg = new THREE.ExtrudeGeometry(sh, { depth: 0.17, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }); bg.rotateY(-Math.PI / 2); bg.translate(0.085, 0, 0);
  const blk = new THREE.Mesh(bg, wood); blk.castShadow = blk.receiveShadow = true; g.add(blk);
  const steel = mat(0xc8ccd2, { metal: 1, rough: 0.22 }), dark = mat(0x16161a, { rough: 0.5 }), slope = Math.atan2(0.08, 0.14);
  const tops = [-0.065, -0.032, 0.0, 0.032, 0.065], lens = [0.2, 0.15, 0.11, 0.17, 0.09];
  tops.forEach((x, i) => {
    const zt = 0.0 + (i % 2 ? 0.0 : 0.0), y = 0.17 + (0.07 - zt) * 0.5715; // height of the top plane at z
    const yy = 0.2085 - (zt + 0.07) * 0.5715 + 0.0;
    // slot (dark inset) on the slanted top
    const slot = add(g, box(i === 2 ? 0.028 : 0.022, 0.003, 0.05 + (i === 2 ? 0.02 : 0)), mat(0x000000), [x, 0.2085 - (zt + 0.07) * 0.5715 + 0.0021 - 0.005 + 0.005, zt], [-slope, 0, 0]);
    slot.position.y = 0.17 + (0.07 - zt) * (0.08 / 0.14) + 0.0;
    if (missing.includes(i)) return;
    const k = new THREE.Group(); k.position.set(x, 0.17 + (0.07 - zt) * (0.08 / 0.14) + 0.004, zt); k.rotation.x = -0.2; g.add(k);
    const hl = 0.115; add(k, rbox(0.019, hl, 0.014, 0.006), dark, [0, hl / 2 + 0.008, 0]); for (let q = 0; q < 3; q++) add(k, sph(0.0035, 8, 6), BRASS(), [0, 0.03 + q * 0.035, 0.0072]);
    add(k, box(0.018, 0.02, 0.012), steel, [0, 0.0, 0.0]); add(k, cyl(0.007, 0.007, 0.018, 10), steel, [0, 0.018, 0]);
  });
  // the knife that is out: on the counter beside the block, blade toward the door
  g.userData = { slots: tops };
  return g;
}
// a loose chef knife lying on the counter (steel, blood-free)
export function chefKnife({ len = 0.2 } = {}) {
  const g = new THREE.Group(), steel = mat(0xc8ccd2, { metal: 1, rough: 0.2 });
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(len, 0.004); s.quadraticCurveTo(len * 1.02, 0.02, len * 0.96, 0.036); s.lineTo(0, 0.036); s.closePath();
  const bl = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.0018, bevelEnabled: false }), steel); bl.rotation.x = -Math.PI / 2; bl.position.set(0, 0.004, -0.018); bl.castShadow = true; g.add(bl);
  add(g, rbox(0.115, 0.016, 0.022, 0.007), mat(0x16161a, { rough: 0.5 }), [-0.062, 0.01, 0.0]); for (let q = 0; q < 3; q++) add(g, sph(0.0035, 8, 6), BRASS(), [-0.1 + q * 0.035, 0.0192, 0.0]);
  return g;
}

// ============================================================================================== dripping tap
// drippingTap({ rate }) sink + chrome tap, one heavy drop swells, falls, rings the water. update(t) closed form. Origin: sink centre at counter height y=0.
export function drippingTap({ rate = 0.72, wall = true, day = false } = {}) {
  const g = new THREE.Group(), por = surface('porcelain', { color: day ? 0xf6f4ee : 0xe8e4da, dark: day ? 0xe6e2d8 : 0xb8b2a4, crackAmount: 0.99, repeat: [1, 1], size: 128 }), chrome = mat(0xd8dde4, { metal: 1, rough: 0.12 });
  const outer = new THREE.Shape(); outer.moveTo(-0.3, -0.22); outer.lineTo(0.3, -0.22); outer.lineTo(0.3, 0.22); outer.lineTo(-0.3, 0.22); outer.closePath();
  const hole = new THREE.Path(); hole.moveTo(-0.24, -0.16); hole.lineTo(-0.24, 0.16); hole.lineTo(0.24, 0.16); hole.lineTo(0.24, -0.16); hole.closePath(); outer.holes.push(hole);
  const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3 }), por); rim.rotation.x = -Math.PI / 2; rim.position.y = -0.04; rim.castShadow = rim.receiveShadow = true; g.add(rim);
  add(g, box(0.5, 0.03, 0.34), por, [0, -0.125, 0]); add(g, box(0.5, 0.12, 0.014), por, [0, -0.08, 0.173]); add(g, box(0.5, 0.12, 0.014), por, [0, -0.08, -0.173]); add(g, box(0.014, 0.12, 0.34), por, [0.243, -0.08, 0]); add(g, box(0.014, 0.12, 0.34), por, [-0.243, -0.08, 0]);
  add(g, cyl(0.026, 0.026, 0.004, 24), mat(0x808890, { metal: 0.9, rough: 0.3 }), [0.0, -0.108, 0.02]);        // drain
  const WATER_Y = -0.11;
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.05, 28), new THREE.MeshStandardMaterial({ color: day ? 0x7ab8e0 : 0x1c2630, roughness: 0.04, metalness: day ? 0.1 : 0.6, transparent: true, opacity: day ? 0.7 : 0.85 })); water.rotation.x = -Math.PI / 2; water.position.set(0, WATER_Y, 0.02); g.add(water);
  // rust/limescale runs under the spout
  const run = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.12), new THREE.MeshBasicMaterial({ color: 0x8a5a30, transparent: true, opacity: 0.35, depthWrite: false })); run.rotation.x = -Math.PI / 2; run.position.set(0, -0.1075, 0.02 - 0.02); g.add(run);
  // tap: base, neck, curved spout (tube), two crosshead handles
  const tz = -0.15;
  add(g, cyl(0.035, 0.045, 0.03, 24), chrome, [0, 0.0, tz]); add(g, cyl(0.022, 0.022, 0.18, 20), chrome, [0, 0.105, tz]);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.19, tz), new THREE.Vector3(0, 0.215, tz + 0.04), new THREE.Vector3(0, 0.2, tz + 0.1), new THREE.Vector3(0, 0.15, tz + 0.15), new THREE.Vector3(0, 0.13, tz + 0.152)]);
  add(g, new THREE.TubeGeometry(curve, 26, 0.0155, 14), chrome, [0, 0, 0]);
  add(g, cyl(0.017, 0.012, 0.01, 14), chrome, [0, 0.128, tz + 0.152]);
  for (const s of [-1, 1]) { add(g, cyl(0.014, 0.014, 0.06, 14), chrome, [s * 0.09, 0.035, tz + 0.01], [0, 0, Math.PI / 2 - 0.0]); add(g, cyl(0.022, 0.02, 0.04, 20), mat(s < 0 ? 0x2a60c0 : 0xc03030, { rough: 0.3 }), [s * 0.14, 0.035, tz + 0.01], [0, 0, Math.PI / 2]); add(g, box(0.05, 0.008, 0.008), chrome, [s * 0.14, 0.035, tz + 0.01]); }
  if (wall) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), surface('tile', { period: 1, color: day ? 0xf4f2ea : 0xd8d4c6, dark: day ? 0xe0ddd2 : 0x9a9688, grout: day ? 0xc8c4b8 : 0x4a4840, repeat: [1, 1], seed: 3, size: 256 })); w.material.map.repeat.set(1, 1); w.position.set(0, 0.35, tz - 0.06); w.receiveShadow = true; g.add(w); }
  // water drop
  const dropM = new THREE.MeshPhysicalMaterial({ color: 0xcfe4ff, roughness: 0.03, transmission: 0, transparent: true, opacity: 0.85, clearcoat: 1, emissive: 0x4a6a90, emissiveIntensity: 0.35 });
  const drop = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), dropM); g.add(drop);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 32), new THREE.MeshBasicMaterial({ color: 0xcfe0f4, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(0, WATER_Y + 0.002, 0.02); g.add(ring);
  const ring2 = ring.clone(); ring2.material = ring.material.clone(); g.add(ring2);
  const sprays = []; for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 8, 6), dropM); g.add(s); sprays.push(s); }
  const spoutY = 0.118, tipZ = tz + 0.152;
  const upd = (t) => {
    const P = 1 / rate, ph = ((t * rate) % 1 + 1) % 1;
    const swell = 0.7, fall = 0.18;
    ring.material.opacity = 0; ring2.material.opacity = 0; sprays.forEach((s) => (s.visible = false));
    if (ph < swell) { const k = ph / swell, rad = 0.0035 + 0.0075 * k * k; drop.position.set(0, spoutY - rad * (1 + k * 0.6) * 0.9, tipZ); drop.scale.set(rad, rad * (1 + 0.9 * k * k * k), rad); }
    else if (ph < swell + fall) { const k = (ph - swell) / fall, dist = spoutY - WATER_Y - 0.01; drop.position.set(0, spoutY - 0.014 - dist * k * k, tipZ); drop.scale.set(0.0068, 0.0092, 0.0068); }
    else { drop.scale.set(0, 0, 0); }
    // landing + ripple (the water sits under the spout)
    const hit = swell + fall; if (ph >= hit) { const k = (ph - hit) / (1 - hit); ring.position.set(0, WATER_Y + 0.002, tipZ); ring2.position.copy(ring.position);
      ring.scale.setScalar(0.004 + 0.045 * Math.sqrt(k)); ring.material.opacity = 0.7 * (1 - k); const k2 = Math.max(0, k - 0.2) / 0.8; ring2.scale.setScalar(0.004 + 0.04 * Math.sqrt(k2)); ring2.material.opacity = k2 > 0 ? 0.45 * (1 - k2) : 0;
      sprays.forEach((s, i) => { const a = i / 4 * 6.28 + 0.5, v = 0.12, tt = k * 0.25; s.visible = k < 0.5; s.position.set(Math.cos(a) * 0.012 * k * 3, WATER_Y + v * tt - 4 * tt * tt * 0.5, tipZ + Math.sin(a) * 0.012 * k * 3); }); }
  };
  upd(0); g.userData = { update: upd };
  return g;
}

// ============================================================================================== child's drawing of a tall woman
// childDrawing({ w }) – crayon on paper, folded in four, pinned with two tacks (origin: paper centre, faces +z). The tall woman: black, too tall, long arms, the smile too wide.
export function childDrawing({ w = 0.21, seed = 8, tacks = true, day = false } = {}) {
  const PX = 850, PY = 1200, [cv, c] = newCanvas(PX, PY), r = rng(seed * 9 + 1);
  paper(c, PX, PY, '#f1ead8', seed, 0.1);
  const crayon = (pts, col, wd, passes = 3, jit = 2.2) => { for (let p = 0; p < passes; p++) { c.strokeStyle = col; c.globalAlpha = 0.55 + r() * 0.35; c.lineWidth = wd * (0.7 + r() * 0.5); c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); pts.forEach((q, i) => { const x = q[0] + (r() - 0.5) * jit, y = q[1] + (r() - 0.5) * jit; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); } c.globalAlpha = 1; };
  const scribble = (x0, y0, x1, y1, col, wd = 8, n = 18) => { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([lerp(x0, x1, t) + (i % 2 ? 1 : -1) * 6 * r(), lerp(y0, y1, t) + (i % 2 ? 7 : -7) * r() + r() * 4]); } crayon(pts, col, wd, 2); };
  const ell = (x, y, rx, ry, col, wd = 6, a0 = 0, a1 = 6.4) => { const pts = []; for (let i = 0; i <= 30; i++) { const a = lerp(a0, a1, i / 30); pts.push([x + Math.cos(a) * rx * (1 + (r() - 0.5) * 0.05), y + Math.sin(a) * ry * (1 + (r() - 0.5) * 0.05)]); } crayon(pts, col, wd, 2, 1.4); };
  for (let i = 0; i < 10; i++) { const q = []; for (let k = 0; k <= 30; k++) q.push([k * PX / 30, 1010 + i * 12 + (k % 2 ? 6 : -6) * r()]); crayon(q, '#4aa04a', 9, 2); }
  c.save(); c.translate(125, 0);
  // sun, grass, house
  for (let i = 0; i < 9; i++) scribble(70, 60 + i * 5, 130, 50 + i * 9, '#f2c230', 7, 6); ell(100, 90, 38, 38, '#f2a020', 6);
  for (let i = 0; i < 10; i++) scribble(10, 1010 + i * 12, 590, 1005 + i * 13, '#4aa04a', 9, 22);
  scribble(40, 880, 40, 960, '#4aa04a'); for (let i = 0; i < 24; i++) { const x = 20 + i * 24; crayon([[x, 1000], [x + 5, 975 + r() * 10]], '#2f8a3a', 5, 1); }
  crayon([[80, 760], [80, 960], [270, 960], [270, 760], [80, 760]], '#c24a2a', 7); crayon([[60, 770], [175, 670], [290, 770]], '#5a2a20', 7); for (let i = 0; i < 6; i++) scribble(90, 780 + i * 30, 262, 780 + i * 30, '#c24a2a', 6, 8);
  crayon([[130, 960], [130, 880], [190, 880], [190, 960]], '#4a2a14', 6); crayon([[210, 800], [210, 840], [250, 840], [250, 800], [210, 800]], '#4a8ad6', 5);
  // the family: four little colourful stick people by the house
  const stick = (x, y, s, col, hairCol) => { ell(x, y - s * 1.9, s * 0.36, s * 0.36, col, 5); crayon([[x, y - s * 1.55], [x, y - s * 0.55]], col, 5); crayon([[x - s * 0.6, y - s * 1.2], [x, y - s * 1.4], [x + s * 0.6, y - s * 1.2]], col, 5); crayon([[x, y - s * 0.55], [x - s * 0.4, y]], col, 5); crayon([[x, y - s * 0.55], [x + s * 0.4, y]], col, 5); ell(x - s * 0.12, y - s * 1.95, 2, 2, '#000', 3); ell(x + s * 0.12, y - s * 1.95, 2, 2, '#000', 3); crayon([[x - s * 0.12, y - s * 1.78], [x, y - s * 1.72], [x + s * 0.12, y - s * 1.78]], '#d03030', 3, 1); };
  stick(330, 990, 34, '#e53935'); stick(390, 990, 38, '#8a52c9'); stick(450, 990, 40, '#2fa66a'); stick(505, 990, 22, '#f2a000');
  if (day) {
    // a happy normal family, a rainbow and flowers
    for (let b = 0; b < 6; b++) { const col = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'][b]; ell(330, 560, 200 - b * 14, 200 - b * 14, col, 11, Math.PI, Math.PI * 2); }
    stick(560, 990, 44, '#e0457a'); stick(330, 990, 34, '#e53935'); stick(390, 990, 38, '#8a52c9'); stick(450, 990, 40, '#2fa66a'); stick(505, 990, 22, '#f2a000');
    for (const [fx, fy, fc] of [[60, 990, '#ff6a9a'], [200, 1000, '#ffb300'], [285, 985, '#ff6a9a']]) { ell(fx, fy - 40, 13, 13, fc, 7); crayon([[fx, fy - 28], [fx, fy + 4]], '#2f8a3a', 5, 1); }
    c.fillStyle = '#e0457a'; c.font = '800 46px Inter, sans-serif'; c.textAlign = 'left'; let cx2 = 70; for (const ch of 'MY FAMILY') { c.save(); c.translate(cx2, 1130 + (r() - 0.5) * 8); c.rotate((r() - 0.5) * 0.18); c.fillText(ch, 0, 0); c.restore(); cx2 += c.measureText(ch).width + 3; }
  } else {
  // THE TALL WOMAN: far taller than the house, black, thin, arms to her knees, a smile across the whole face
  const x = 470, top = 90, bot = 990;
  crayon([[x - 26, top + 110], [x - 30, top + 20], [x - 8, top - 4], [x + 22, top + 4], [x + 34, top + 60], [x + 26, top + 140]], '#0b0b10', 14, 3);                       // long hair
  for (let i = 0; i < 14; i++) crayon([[x - 24 + i * 4, top + 20], [x - 28 + i * 5 + r() * 8, top + 190 + r() * 40]], '#14141a', 5, 1);
  ell(x, top + 80, 42, 54, '#e8e0d2', 7); for (let i = 0; i < 6; i++) scribble(x - 34, top + 60 + i * 12, x + 34, top + 62 + i * 12, '#efe6d8', 9, 10);               // pale face
  ell(x - 15, top + 72, 5, 8, '#000', 9); ell(x + 15, top + 72, 5, 8, '#000', 9); for (let i = 0; i < 3; i++) { ell(x - 15, top + 72, 4 + i, 7 + i, '#000', 4); ell(x + 15, top + 72, 4 + i, 7 + i, '#000', 4); }
  crayon([[x - 40, top + 100], [x - 24, top + 118], [x, top + 124], [x + 24, top + 118], [x + 42, top + 98]], '#000', 8, 3);                                                // the smile, ear to ear
  for (let i = 0; i < 11; i++) crayon([[x - 36 + i * 7, top + 108 + Math.sin(i / 10 * 3.14) * 12], [x - 36 + i * 7, top + 120 + Math.sin(i / 10 * 3.14) * 13]], '#000', 2.5, 1);
  crayon([[x, top + 134], [x, top + 270]], '#0b0b10', 12, 3);                                                                                                                 // neck (too long)
  crayon([[x - 40, top + 270], [x + 40, top + 270], [x + 62, bot], [x - 62, bot], [x - 40, top + 270]], '#0b0b10', 10, 3); for (let i = 0; i < 26; i++) scribble(x - 44 + i * 1.5, top + 280 + i * 28, x + 44 - i * 1.5, top + 280 + i * 28, '#0b0b10', 14, 6);
  crayon([[x - 40, top + 290], [x - 78, top + 560], [x - 82, bot - 40]], '#0b0b10', 11, 3); crayon([[x + 40, top + 290], [x + 80, top + 560], [x + 86, bot - 30]], '#0b0b10', 11, 3);       // arms to the ground
  for (const s of [-1, 1]) for (let f = 0; f < 4; f++) crayon([[x + s * 84, bot - 36], [x + s * (84 + (f - 1.5) * 9), bot + 24 + (f % 2) * 8]], '#0b0b10', 4, 1);
  // a child's caption, shaky capitals
  if (!day) {
  c.fillStyle = '#4a3a8a'; c.font = '800 46px Inter, sans-serif'; c.textAlign = 'left'; const cap = 'THE NICE LADY'; let cx = 70; for (const ch of cap) { c.save(); c.translate(cx, 1130 + (r() - 0.5) * 8); c.rotate((r() - 0.5) * 0.18); c.globalAlpha = 0.85; c.fillText(ch, 0, 0); c.restore(); cx += c.measureText(ch).width + 3; }
  }
  }
  c.restore();
  // folds (quarters), crumple shading, a torn corner shadow
  c.strokeStyle = 'rgba(80,60,40,0.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(PX / 2, 0); c.lineTo(PX / 2, PY); c.moveTo(0, PY / 2); c.lineTo(PX, PY / 2); c.stroke(); c.strokeStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); c.moveTo(PX / 2 + 2, 0); c.lineTo(PX / 2 + 2, PY); c.moveTo(0, PY / 2 + 2); c.lineTo(PX, PY / 2 + 2); c.stroke();
  for (let i = 0; i < 14; i++) { c.strokeStyle = `rgba(80,60,40,${0.05 + r() * 0.1})`; c.lineWidth = 1 + r() * 2; c.beginPath(); let px = r() * PX, py = r() * PY; c.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (r() - 0.5) * 160; py += (r() - 0.5) * 160; c.lineTo(px, py); } c.stroke(); }
  const tex = ctex(cv), h = w * 1.414, g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(w, h, 14, 20); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x0 = p.getX(i) / w, y0 = p.getY(i) / h; p.setZ(i, Math.sin(x0 * 5 + y0 * 3) * 0.0035 + (x0 > 0.3 && y0 < -0.3 ? (x0 - 0.3) * (-0.3 - y0) * 0.1 : 0) + Math.abs(x0) * 0.0 + (Math.abs(x0) < 0.02 ? -0.002 : 0) + (Math.abs(y0) < 0.02 ? -0.002 : 0)); } geo.computeVertexNormals();
  const page = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide })); page.castShadow = false; page.receiveShadow = false; page.position.z = 0.012; g.add(page);
  if (tacks) for (const [tx, ty] of [[-w * 0.4, h * 0.47], [w * 0.4, h * 0.47]]) { add(g, cyl(0.007, 0.007, 0.003, 12), mat(0xcc2a2a, { rough: 0.3 }), [tx, ty, 0.02], [Math.PI / 2, 0, 0]); add(g, sph(0.004, 8, 6), mat(0xcc2a2a, { rough: 0.3 }), [tx, ty, 0.024]); }
  return g;
}
