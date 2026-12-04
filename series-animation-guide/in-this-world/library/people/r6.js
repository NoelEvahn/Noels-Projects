// Roblox-R6-style people for "In This World": every human in the series uses this rig.
//   const p = makeR6(R6_PRESETS.hero);          scene.add(p.root)
//   p.pose(R6_POSES.walk(t))                    named joints, see POSE FORMAT below
//   p.setFace('terror')                         any key of R6_FACES
//   p.play('walk'); p.update(t)                 or play(fn) with fn(t) -> pose; update(t) is closed-form (no state)
//   p.act('cower', t)                           pose + the face that suits it (R6_POSE_FACE)
// Body: 6 slightly bevelled boxes (head, torso, 2 arms, 2 legs), matte plastic. Clothes are canvas textures on the box
// faces, the face is a decal on the head front, hair/hats are simple blocky meshes. ~1.95 m with hair, feet at y=0, faces +Z.
// Pivots: neck (bottom of head), shoulders (top of each arm), hips (top of each leg), like R6.
//
// POSE FORMAT (all optional, radians; anything left out goes back to rest):
//   body:  { y, rx, ry, rz }   whole body about the hip line (y = drop in metres, rx>0 = tips forward)
//   lean:  [rx, ry, rz]        upper body (torso + head + arms) about the hip line, rx>0 = forward
//   head:  [nod, turn, tilt]   nod>0 = look down, turn>0 = look to its left (+X)
//   armL/armR/legL/legR: [fwd, twist, out]   fwd>0 = swing forward/up (PI = straight overhead), out>0 = away from the body
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { shade } from '/lib/util.js';

const S = 0.38;                                     // one "stud" in metres
export const R6_DIM = { torso: [2 * S, 2 * S, S], limb: [S, 2 * S, S], head: [1.2 * S, 1.16 * S, 1.16 * S] };
const [TW, TH, TD] = R6_DIM.torso, [LW, LH, LD] = R6_DIM.limb, [HW, HH, HD] = R6_DIM.head;
const PI = Math.PI;

// ------------------------------------------------------------------------------------------- small helpers
const css = (c) => '#' + new THREE.Color(c).getHexString();
const _geo = new Map();
function rgeo(w, h, d, r = 0.028) { const k = [w, h, d, r].join(); if (!_geo.has(k)) _geo.set(k, new RoundedBoxGeometry(w, h, d, 2, r)); return _geo.get(k); }
const _mats = new Map();
function plastic(color, map = null, key = null) {
  const k = key ?? 'c' + color;
  if (_mats.has(k)) return _mats.get(k);
  const m = new THREE.MeshStandardMaterial({ color: map ? 0xffffff : color, map, roughness: 0.6, metalness: 0 });
  _mats.set(k, m); return m;
}
const _tex = new Map();
function tex(key, w, h, draw) {
  if (_tex.has(key)) return _tex.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  _tex.set(key, t); return t;
}
function mesh(geo, m, parent, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const o = new THREE.Mesh(geo, m); o.position.set(...pos); o.rotation.set(...rot); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
}
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const ell = (g, x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, PI * 2); g.fill(); };
const line = (g, pts, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
// soft fabric shading: darker edges, faint folds (keeps big flat colour fields from looking dead)
function fabric(g, w, h, col, seed = 1) {
  g.fillStyle = css(col); g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(0,0,0,0.16)'); gr.addColorStop(0.18, 'rgba(0,0,0,0)'); gr.addColorStop(0.82, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.16)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(0,0,0,0.07)'; g.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) { const x = ((i * 37 + seed * 13) % 90) / 100 * w + 0.05 * w; g.beginPath(); g.moveTo(x, h * 0.1 + i * 5); g.quadraticCurveTo(x + 6, h * 0.5, x - 3, h * 0.9 - i * 4); g.stroke(); }
}
function pattern(g, w, h, kind, col, y0 = 0, y1 = h) {
  if (!kind) return;
  g.save(); g.beginPath(); g.rect(0, y0, w, y1 - y0); g.clip();
  g.fillStyle = css(col); g.strokeStyle = css(col);
  if (kind === 'stripesV') for (let x = 4; x < w; x += 16) g.fillRect(x, y0, 5, y1 - y0);
  if (kind === 'stripesH') for (let y = y0 + 6; y < y1; y += 18) g.fillRect(0, y, w, 6);
  if (kind === 'dots') for (let y = y0 + 8, r = 0; y < y1; y += 18, r++) for (let x = (r % 2) * 9 + 6; x < w; x += 18) ell(g, x, y, 3, 3);
  if (kind === 'plaid') { g.globalAlpha = 0.35; for (let x = 0; x < w; x += 22) g.fillRect(x, y0, 7, y1 - y0); for (let y = y0; y < y1; y += 22) g.fillRect(0, y, w, 7); g.globalAlpha = 0.6; g.lineWidth = 1.5; for (let x = 11; x < w; x += 22) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); } }
  if (kind === 'floral') for (let y = y0 + 10, r = 0; y < y1; y += 22, r++) for (let x = (r % 2) * 11 + 8; x < w; x += 22) { for (let k = 0; k < 5; k++) ell(g, x + 3.5 * Math.cos(k * 1.257), y + 3.5 * Math.sin(k * 1.257), 2.4, 2.4); }
  g.restore();
}

// ------------------------------------------------------------------------------------------- clothing textures
// torso faces: 'front' | 'back' | 'side'   (128 x 128 for front/back, 64 x 128 for sides)
function drawTorso(g, w, h, side, P) {
  const top = P.top, skin = css(P.skin), base = top.color, acc = top.accent ?? shade(base, 0.6);
  fabric(g, w, h, base, 3);
  pattern(g, w, h, top.pattern, top.patternColor ?? shade(base, 0.7));
  const front = side === 'front', back = side === 'back', sideF = side === 'side';
  const st = top.style;
  if (st === 'hoodie') {
    if (front) { g.fillStyle = css(shade(base, 0.72)); rr(g, w * 0.22, h * 0.6, w * 0.56, h * 0.26, 8);                 // kangaroo pocket
      g.fillStyle = css(shade(base, 0.6)); g.beginPath(); g.moveTo(w * 0.28, 0); g.lineTo(w * 0.5, h * 0.2); g.lineTo(w * 0.72, 0); g.fill();    // hood opening
      line(g, [[w * 0.43, h * 0.12], [w * 0.42, h * 0.38]], 3, '#e8e4dc'); line(g, [[w * 0.57, h * 0.12], [w * 0.58, h * 0.38]], 3, '#e8e4dc'); }
    if (back) { g.fillStyle = css(shade(base, 0.8)); rr(g, w * 0.2, -10, w * 0.6, h * 0.42, 22); }                     // hood lying on the back
    g.fillStyle = css(shade(base, 0.75)); g.fillRect(0, h * 0.9, w, h * 0.1);                                      // ribbed hem
  } else if (st === 'sailor') {
    const col = css(acc);
    if (front) { g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 0.5, h * 0.42); g.lineTo(w, 0); g.lineTo(w * 0.82, 0); g.lineTo(w * 0.5, h * 0.28); g.lineTo(w * 0.18, 0); g.fill();
      g.fillStyle = skin; g.beginPath(); g.moveTo(w * 0.3, 0); g.lineTo(w * 0.5, h * 0.22); g.lineTo(w * 0.7, 0); g.fill();
      line(g, [[w * 0.06, 0], [w * 0.5, h * 0.38], [w * 0.94, 0]], 2.5, '#f2f0ea');
      g.fillStyle = col; ell(g, w * 0.4, h * 0.42, 11, 8, -0.3); ell(g, w * 0.6, h * 0.42, 11, 8, 0.3); ell(g, w * 0.5, h * 0.42, 6, 6);   // bow
      g.beginPath(); g.moveTo(w * 0.47, h * 0.44); g.lineTo(w * 0.4, h * 0.62); g.lineTo(w * 0.47, h * 0.58); g.fill(); g.beginPath(); g.moveTo(w * 0.53, h * 0.44); g.lineTo(w * 0.6, h * 0.62); g.lineTo(w * 0.53, h * 0.58); g.fill(); }
    if (back) { g.fillStyle = col; g.fillRect(w * 0.08, 0, w * 0.84, h * 0.38); line(g, [[w * 0.14, 0], [w * 0.14, h * 0.32], [w * 0.86, h * 0.32], [w * 0.86, 0]], 2.5, '#f2f0ea'); }
    g.fillStyle = css(shade(base, 0.8)); g.fillRect(0, h * 0.92, w, h * 0.08);
  } else if (st === 'shirt' || st === 'flannel') {
    if (front) { g.fillStyle = css(shade(base, 0.85)); g.beginPath(); g.moveTo(w * 0.3, 0); g.lineTo(w * 0.45, h * 0.16); g.lineTo(w * 0.5, h * 0.06); g.lineTo(w * 0.55, h * 0.16); g.lineTo(w * 0.7, 0); g.fill();
      g.fillStyle = skin; g.beginPath(); g.moveTo(w * 0.42, 0); g.lineTo(w * 0.5, h * 0.1); g.lineTo(w * 0.58, 0); g.fill();
      line(g, [[w * 0.5, h * 0.12], [w * 0.5, h]], 1.5, 'rgba(0,0,0,0.35)');
      g.fillStyle = 'rgba(240,236,226,0.9)'; for (let i = 0; i < 5; i++) ell(g, w * 0.53, h * (0.24 + i * 0.15), 2.2, 2.2);
      g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1.5; g.strokeRect(w * 0.62, h * 0.24, w * 0.18, h * 0.16); }
  } else if (st === 'cardigan') {
    const inner = css(top.inner ?? 0xefe6d6);
    if (front) { g.fillStyle = inner; g.beginPath(); g.moveTo(w * 0.34, 0); g.lineTo(w * 0.66, 0); g.lineTo(w * 0.58, h); g.lineTo(w * 0.42, h); g.fill();
      g.fillStyle = skin; g.beginPath(); g.moveTo(w * 0.4, 0); g.lineTo(w * 0.5, h * 0.12); g.lineTo(w * 0.6, 0); g.fill();
      line(g, [[w * 0.34, 0], [w * 0.42, h]], 2, css(shade(base, 0.6))); line(g, [[w * 0.66, 0], [w * 0.58, h]], 2, css(shade(base, 0.6)));
      g.fillStyle = css(shade(base, 0.55)); for (let i = 0; i < 4; i++) ell(g, w * 0.385 + i * 0.012 * w, h * (0.3 + i * 0.17), 2.6, 2.6);
      g.fillStyle = css(shade(base, 0.8)); rr(g, w * 0.1, h * 0.62, w * 0.2, h * 0.18, 4); rr(g, w * 0.7, h * 0.62, w * 0.2, h * 0.18, 4); }
    g.fillStyle = css(shade(base, 0.8)); g.fillRect(0, h * 0.91, w, h * 0.09);
  } else if (st === 'suit' || st === 'uniform' || st === 'coat') {
    if (front) {
      if (st === 'suit') { g.fillStyle = '#ece8e0'; g.beginPath(); g.moveTo(w * 0.32, 0); g.lineTo(w * 0.5, h * 0.55); g.lineTo(w * 0.68, 0); g.fill();
        g.fillStyle = css(acc); g.beginPath(); g.moveTo(w * 0.46, h * 0.05); g.lineTo(w * 0.54, h * 0.05); g.lineTo(w * 0.56, h * 0.42); g.lineTo(w * 0.5, h * 0.5); g.lineTo(w * 0.44, h * 0.42); g.fill();
        g.fillStyle = css(shade(base, 0.7)); g.beginPath(); g.moveTo(w * 0.32, 0); g.lineTo(w * 0.5, h * 0.55); g.lineTo(w * 0.38, h * 0.3); g.lineTo(w * 0.26, h * 0.08); g.fill();
        g.beginPath(); g.moveTo(w * 0.68, 0); g.lineTo(w * 0.5, h * 0.55); g.lineTo(w * 0.62, h * 0.3); g.lineTo(w * 0.74, h * 0.08); g.fill();
        if (top.chain) { line(g, [[w * 0.18, h * 0.02], [w * 0.3, h * 0.36], [w * 0.5, h * 0.46], [w * 0.7, h * 0.36], [w * 0.82, h * 0.02]], 4, '#c8a040'); g.fillStyle = '#e0b850'; ell(g, w * 0.5, h * 0.5, 7, 7); }
      } else if (st === 'uniform') { g.fillStyle = css(shade(base, 0.75)); g.beginPath(); g.moveTo(w * 0.32, 0); g.lineTo(w * 0.5, h * 0.14); g.lineTo(w * 0.68, 0); g.fill();
        g.fillStyle = skin; g.beginPath(); g.moveTo(w * 0.42, 0); g.lineTo(w * 0.5, h * 0.09); g.lineTo(w * 0.58, 0); g.fill();
        line(g, [[w * 0.5, h * 0.14], [w * 0.5, h]], 1.5, 'rgba(0,0,0,0.4)');
        g.fillStyle = '#d8c060'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -PI / 2 + k * PI / 5, r = k % 2 ? 4.5 : 10; g.lineTo(w * 0.3 + r * Math.cos(a), h * 0.32 + r * Math.sin(a)); } g.fill();   // badge
        g.fillStyle = css(shade(base, 0.7)); g.fillRect(w * 0.6, h * 0.26, w * 0.2, h * 0.13);
        g.fillStyle = '#16161a'; g.fillRect(0, h * 0.82, w, h * 0.12); g.fillStyle = '#9a9aa0'; g.fillRect(w * 0.44, h * 0.83, w * 0.12, h * 0.1);
      } else { g.fillStyle = css(shade(base, 0.75)); g.beginPath(); g.moveTo(w * 0.3, 0); g.lineTo(w * 0.48, h * 0.45); g.lineTo(w * 0.52, h * 0.45); g.lineTo(w * 0.7, 0); g.fill();
        g.fillStyle = css(top.inner ?? 0x6a6458); g.beginPath(); g.moveTo(w * 0.38, 0); g.lineTo(w * 0.5, h * 0.4); g.lineTo(w * 0.62, 0); g.fill();
        line(g, [[w * 0.5, h * 0.45], [w * 0.5, h]], 1.5, 'rgba(0,0,0,0.45)'); g.fillStyle = '#2a2018'; for (let i = 0; i < 3; i++) ell(g, w * 0.55, h * (0.55 + i * 0.13), 3, 3);
        g.fillStyle = css(shade(base, 0.8)); rr(g, w * 0.1, h * 0.66, w * 0.24, h * 0.14, 3); rr(g, w * 0.66, h * 0.66, w * 0.24, h * 0.14, 3); }
    }
    if (back && st === 'uniform') { g.fillStyle = '#16161a'; g.fillRect(0, h * 0.82, w, h * 0.12); }
    if (sideF && st === 'uniform') { g.fillStyle = '#16161a'; g.fillRect(0, h * 0.82, w, h * 0.12); }
  } else if (st === 'apron') {
    if (front) { g.fillStyle = skin; g.beginPath(); g.moveTo(w * 0.4, 0); g.lineTo(w * 0.5, h * 0.12); g.lineTo(w * 0.6, 0); g.fill();
      g.fillStyle = css(acc); rr(g, w * 0.2, h * 0.14, w * 0.6, h * 0.9, 6); line(g, [[w * 0.26, h * 0.16], [w * 0.34, 0]], 4, css(acc)); line(g, [[w * 0.74, h * 0.16], [w * 0.66, 0]], 4, css(acc));
      g.fillStyle = css(shade(acc, 0.75)); rr(g, w * 0.32, h * 0.56, w * 0.36, h * 0.2, 4); }
    else { g.fillStyle = css(acc); g.fillRect(0, h * 0.56, w, h * 0.05); }
  } else if (st === 'nightgown' || st === 'dress' || st === 'raincoat') {
    if (front) { g.fillStyle = skin; g.beginPath(); g.arc(w * 0.5, 0, w * 0.17, 0, PI); g.fill();
      if (st === 'nightgown') { g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2; for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(w * (0.34 + k * 0.04), h * 0.15, 3, 0, PI); g.stroke(); } line(g, [[w * 0.5, h * 0.15], [w * 0.5, h * 0.45]], 1.5, 'rgba(0,0,0,0.25)'); }
      if (st === 'raincoat') { line(g, [[w * 0.5, h * 0.15], [w * 0.5, h]], 2, css(shade(base, 0.6))); g.fillStyle = '#f0e8d0'; for (let i = 0; i < 3; i++) rr(g, w * 0.53, h * (0.3 + i * 0.2), 10, 4, 2); g.fillStyle = css(shade(base, 0.8)); rr(g, w * 0.12, h * 0.65, w * 0.22, h * 0.14, 3); }
      if (st === 'dress') { g.fillStyle = css(acc); g.fillRect(0, h * 0.62, w, h * 0.06); } }
    if (back && st === 'raincoat') { g.fillStyle = css(shade(base, 0.82)); rr(g, w * 0.18, -8, w * 0.64, h * 0.34, 18); }
  } else if (st === 'pyjama') {
    if (front) { g.fillStyle = css(shade(base, 0.8)); g.beginPath(); g.moveTo(w * 0.3, 0); g.lineTo(w * 0.5, h * 0.2); g.lineTo(w * 0.7, 0); g.fill();
      g.fillStyle = skin; g.beginPath(); g.moveTo(w * 0.38, 0); g.lineTo(w * 0.5, h * 0.15); g.lineTo(w * 0.62, 0); g.fill();
      line(g, [[w * 0.5, h * 0.2], [w * 0.5, h]], 2, css(shade(base, 0.7))); g.fillStyle = '#f4f0e8'; for (let i = 0; i < 4; i++) ell(g, w * 0.54, h * (0.3 + i * 0.17), 2.5, 2.5);
      g.fillStyle = css(shade(base, 0.85)); g.fillRect(w * 0.64, h * 0.26, w * 0.16, h * 0.14); }
  } else if (st === 'bomber') {
    const inner = css(top.inner ?? 0x8a8a8a);
    if (front) { g.fillStyle = inner; g.fillRect(w * 0.38, 0, w * 0.24, h * 0.9); g.fillStyle = css(acc); g.fillRect(0, 0, w * 0.4, h * 0.06); g.fillRect(w * 0.6, 0, w * 0.4, h * 0.06);
      line(g, [[w * 0.38, 0], [w * 0.38, h * 0.9]], 2, '#202020'); line(g, [[w * 0.62, 0], [w * 0.62, h * 0.9]], 2, '#202020'); line(g, [[w * 0.14, h * 0.5], [w * 0.24, h * 0.68]], 3, 'rgba(0,0,0,0.4)'); }
    g.fillStyle = css(acc); g.fillRect(0, h * 0.9, w, h * 0.1);
  } else { // 'tee'
    if (front) { g.fillStyle = skin; g.beginPath(); g.arc(w * 0.5, 0, w * 0.15, 0, PI); g.fill(); g.strokeStyle = css(shade(base, 0.7)); g.lineWidth = 3; g.beginPath(); g.arc(w * 0.5, 0, w * 0.155, 0, PI); g.stroke();
      if (top.print) { g.fillStyle = css(top.print); g.font = `700 ${w * 0.22}px Anton, sans-serif`; g.textAlign = 'center'; g.fillText(top.printText ?? '★', w * 0.5, h * 0.58); } }
    g.fillStyle = css(shade(base, 0.85)); g.fillRect(0, h * 0.94, w, h * 0.06);
  }
  if (P.bottom.style !== 'dress' && P.bottom.style !== 'gown' && st !== 'apron' && st !== 'uniform' && st !== 'nightgown' && st !== 'raincoat' && st !== 'coat' && P.bottom.belt !== false && st !== 'hoodie' && st !== 'bomber' && st !== 'cardigan' && st !== 'pyjama') {
    g.fillStyle = css(P.bottom.color); g.fillRect(0, h * 0.94, w, h * 0.06);                                          // waistband
  }
}
// arm side faces (64 x 128): sleeve, cuff, hand
function drawArm(g, w, h, P) {
  const top = P.top, skin = css(P.skin), sleeve = top.sleeve ?? 'long', col = top.sleeveColor ?? top.color;
  g.fillStyle = skin; g.fillRect(0, 0, w, h);
  const end = sleeve === 'long' ? 0.8 : sleeve === 'short' ? 0.34 : sleeve === 'rolled' ? 0.5 : 0;
  if (end > 0) { fabric(g, w, h * end, col, 7); pattern(g, w, h, top.pattern, top.patternColor ?? shade(top.color, 0.7), 0, h * end);
    g.fillStyle = css(top.cuff ?? shade(col, 0.72)); g.fillRect(0, h * end - 8, w, 8); }
  if (top.style === 'sailor' && end > 0) { g.fillStyle = '#f2f0ea'; g.fillRect(0, h * end - 14, w, 3); }
  if (top.style === 'uniform') { g.fillStyle = css(shade(col, 0.6)); rr(g, w * 0.2, h * 0.08, w * 0.6, h * 0.14, 3); }
  g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, h * 0.9, w, h * 0.1);                                               // hand shading
}
// leg side faces (64 x 128): trousers / shorts / skirt / dress, socks, shoes
function drawLeg(g, w, h, P, side) {
  const b = P.bottom, skin = css(P.skin), shoeH = P.shoes.boot ? 0.3 : 0.17;
  g.fillStyle = css(b.legs ?? P.skin); g.fillRect(0, 0, w, h);                      // tights or skin under short garments
  const len = { trousers: 1, jeans: 1, pyjama: 1, gown: 1, cargo: 0.5, shorts: 0.42, skirt: 0.36, dress: 0.6, longSkirt: 0.9 }[b.style] ?? 1;
  fabric(g, w, h * len, b.color, 11); pattern(g, w, h, b.pattern, b.patternColor ?? shade(b.color, 0.7), 0, h * len);
  if (b.style === 'jeans') { g.strokeStyle = 'rgba(230,200,120,0.55)'; g.lineWidth = 1.2; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(side === 'front' ? w * 0.85 : w * 0.12, 0); g.lineTo(side === 'front' ? w * 0.85 : w * 0.12, h); g.stroke(); g.setLineDash([]);
    if (side === 'front') { g.fillStyle = 'rgba(255,255,255,0.08)'; ell(g, w * 0.5, h * 0.48, w * 0.3, h * 0.1); } }
  if (b.style === 'cargo' && side !== 'back') { g.fillStyle = css(shade(b.color, 0.8)); rr(g, w * 0.15, h * 0.18, w * 0.7, h * 0.2, 3); }
  if (b.style === 'skirt' || b.style === 'dress') { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, h * len - 4, w, 4); if (b.trim) { g.fillStyle = css(b.trim); g.fillRect(0, h * len - 10, w, 3); } }
  if (P.socks) { g.fillStyle = css(P.socks); g.fillRect(0, h * (1 - shoeH - (P.socksH ?? 0.16)), w, h * ((P.socksH ?? 0.16) + 0.02)); }
  if (!P.shoes.bare) {
    g.fillStyle = css(P.shoes.color); g.fillRect(0, h * (1 - shoeH), w, h * shoeH);
    g.fillStyle = css(P.shoes.sole ?? 0xe8e4dc); g.fillRect(0, h * 0.95, w, h * 0.05);
    if (P.shoes.laces && side === 'front') { line(g, [[w * 0.3, h * 0.86], [w * 0.7, h * 0.86]], 2, '#f0f0f0'); line(g, [[w * 0.3, h * 0.9], [w * 0.7, h * 0.9]], 2, '#f0f0f0'); }
  } else { g.fillStyle = 'rgba(0,0,0,0.1)'; g.fillRect(0, h * 0.95, w, h * 0.05); }
}

// ------------------------------------------------------------------------------------------- faces
// Transparent decal, drawn for a face 'style': 'classic' (black oval Roblox eyes) or 'anime' (big cartoon eyes with lashes).
export const R6_FACES = ['neutral', 'smile', 'scared', 'terror', 'crying', 'numb', 'scream', 'wrongSmile'];
function drawFace(g, W, H, name, P) {
  const anime = P.faceStyle === 'anime', iris = css(P.eyeColor ?? 0x4a3020), dark = '#141010';
  const k = anime ? 1.22 : 1.42; g.translate(W / 2, H * 0.52); g.scale(k, k); g.translate(-W / 2, -H * 0.52);   // bold features, like Roblox decals
  const ex = [W * 0.34, W * 0.66], ey = H * 0.44;
  const browA = (lift, inner) => { for (const [i, x] of ex.entries()) { const s = i ? 1 : -1; line(g, [[x - s * 20, ey - 42 - lift - inner], [x + s * 20, ey - 42 - lift]], 6, dark); } };  // inner>0 = worried (inner ends raised)
  const classicEye = (x, rx, ry, pupil = 0) => { g.fillStyle = dark; ell(g, x, ey, rx, ry); g.fillStyle = '#ffffff'; ell(g, x - rx * 0.3, ey - ry * 0.4, rx * 0.3, ry * 0.22); };
  const wideEye = (x, rx, ry, pr) => { g.fillStyle = '#fbfaf6'; ell(g, x, ey, rx, ry); g.strokeStyle = dark; g.lineWidth = 4; g.beginPath(); g.ellipse(x, ey, rx, ry, 0, 0, PI * 2); g.stroke(); g.fillStyle = dark; ell(g, x, ey, pr, pr); };
  const animeEye = (x, s, open = 1) => { const rx = 22, ry = 30 * open;
    g.fillStyle = '#fbfaf6'; ell(g, x, ey, rx, ry); g.fillStyle = iris; ell(g, x, ey + 3, rx * 0.8, ry * 0.85); g.fillStyle = dark; ell(g, x, ey + 4, rx * 0.42, ry * 0.5);
    g.fillStyle = '#ffffff'; ell(g, x - 6, ey - ry * 0.4, 6, 7 * open); ell(g, x + 7, ey + ry * 0.35, 3, 3);
    line(g, [[x - rx - 4, ey - ry * 0.55], [x, ey - ry - 3], [x + rx + 4, ey - ry * 0.55]], 6, dark); line(g, [[x + s * (rx + 2), ey - ry * 0.6], [x + s * (rx + 11), ey - ry * 0.95]], 4, dark); };
  const eyes = (kind) => {
    if (kind === 'normal') { if (anime) { animeEye(ex[0], -1); animeEye(ex[1], 1); } else { classicEye(ex[0], 11, 20); classicEye(ex[1], 11, 20); } }
    if (kind === 'wide') { if (anime) { for (const [i, x] of ex.entries()) { wideEye(x, 25, 32, 7); line(g, [[x - 26, ey - 22], [x, ey - 35], [x + 26, ey - 22]], 5, dark); } } else { wideEye(ex[0], 19, 25, 8); wideEye(ex[1], 19, 25, 8); } }
    if (kind === 'pin') { wideEye(ex[0], 24, 31, 4.5); wideEye(ex[1], 24, 31, 4.5); }
    if (kind === 'half') { for (const x of ex) { if (anime) { animeEye(x, x < W / 2 ? -1 : 1, 0.75); } else classicEye(x, 11, 14); g.fillStyle = css(P.skin); g.fillRect(x - 30, ey - 40, 60, 30); line(g, [[x - 22, ey - 10], [x + 22, ey - 10]], 5, dark); }
      g.fillStyle = 'rgba(70,50,70,0.35)'; for (const x of ex) ell(g, x, ey + 30, 18, 6); }
    if (kind === 'shut') for (const x of ex) line(g, [[x - 22, ey - 2], [x - 6, ey + 8], [x + 8, ey + 8], [x + 22, ey - 2]], 6, dark);
    if (kind === 'squeeze') for (const [i, x] of ex.entries()) { const s = i ? 1 : -1; line(g, [[x - s * 20, ey - 12], [x + s * 14, ey], [x - s * 20, ey + 12]], 6, dark); }
  };
  const mouth = (kind) => { const mx = W * 0.5, my = H * 0.72;
    if (kind === 'flat') line(g, [[mx - 18, my], [mx + 18, my]], 6, dark);
    if (kind === 'smile') line(g, [[mx - 34, my - 10], [mx - 16, my + 6], [mx + 16, my + 6], [mx + 34, my - 10]], 6, dark);
    if (kind === 'small') line(g, [[mx - 12, my - 2], [mx, my + 3], [mx + 12, my - 2]], 5, dark);
    if (kind === 'o') { g.fillStyle = dark; ell(g, mx, my, 10, 13); }
    if (kind === 'gasp') { g.fillStyle = dark; ell(g, mx, my + 4, 17, 24); g.fillStyle = '#7a2a30'; ell(g, mx, my + 16, 10, 8); g.fillStyle = '#efeae0'; g.fillRect(mx - 12, my - 18, 24, 5); }
    if (kind === 'frown') line(g, [[mx - 26, my + 10], [mx - 10, my - 2], [mx + 10, my - 2], [mx + 26, my + 10]], 6, dark);
    if (kind === 'wobble') line(g, [[mx - 24, my + 8], [mx - 12, my], [mx, my + 6], [mx + 12, my], [mx + 24, my + 8]], 5, dark);
    if (kind === 'scream') { g.fillStyle = dark; g.beginPath(); g.ellipse(mx, my + 8, 28, 40, 0, 0, PI * 2); g.fill(); g.fillStyle = '#6a1e24'; ell(g, mx, my + 30, 18, 14); g.fillStyle = '#efeae0'; g.fillRect(mx - 20, my - 28, 40, 7); }
    if (kind === 'wrong') { // too wide, too many teeth, corners pulled up past the cheeks
      g.fillStyle = dark; g.beginPath(); g.moveTo(W * 0.06, my - 34); g.quadraticCurveTo(mx, my + 52, W * 0.94, my - 34); g.quadraticCurveTo(mx, my + 14, W * 0.06, my - 34); g.fill();
      g.save(); g.clip(); g.fillStyle = '#ece6d4'; g.fillRect(0, my - 40, W, 34); g.strokeStyle = '#3a3026'; g.lineWidth = 2; for (let x = W * 0.08; x < W * 0.94; x += 11) { g.beginPath(); g.moveTo(x, my - 40); g.lineTo(x, my + 10); g.stroke(); } g.restore();
      line(g, [[W * 0.06, my - 34], [W * 0.02, my - 44]], 4, dark); line(g, [[W * 0.94, my - 34], [W * 0.98, my - 44]], 4, dark); }
  };
  const tears = () => { g.fillStyle = 'rgba(120,180,240,0.85)'; for (const x of ex) { g.fillRect(x - 4, ey + 16, 8, H * 0.3); ell(g, x, ey + 16 + H * 0.3, 6, 7); } };
  const sweat = () => { g.fillStyle = 'rgba(140,200,250,0.9)'; g.beginPath(); g.moveTo(W * 0.86, H * 0.18); g.quadraticCurveTo(W * 0.92, H * 0.3, W * 0.86, H * 0.32); g.quadraticCurveTo(W * 0.8, H * 0.3, W * 0.86, H * 0.18); g.fill(); };
  const blush = () => { if (!P.blush) return; g.fillStyle = 'rgba(230,110,120,0.35)'; ell(g, W * 0.22, H * 0.6, 18, 9); ell(g, W * 0.78, H * 0.6, 18, 9); };
  switch (name) {
    case 'smile': eyes('normal'); blush(); mouth('smile'); break;
    case 'scared': eyes('wide'); browA(6, 10); mouth('o'); break;
    case 'terror': eyes('pin'); browA(12, 16); mouth('gasp'); sweat(); break;
    case 'crying': eyes('shut'); browA(4, 14); tears(); mouth('wobble'); break;
    case 'numb': eyes('half'); mouth('flat'); break;
    case 'scream': eyes('squeeze'); browA(0, 18); mouth('scream'); break;
    case 'wrongSmile': if (anime) { animeEye(ex[0], -1); animeEye(ex[1], 1); } else { wideEye(ex[0], 14, 20, 9); wideEye(ex[1], 14, 20, 9); } mouth('wrong'); break;
    default: eyes('normal'); blush(); mouth(anime ? 'small' : 'flat');
  }
  if (P.freckles) { g.fillStyle = 'rgba(120,70,40,0.5)'; for (const [x, y] of [[0.24, 0.58], [0.28, 0.62], [0.2, 0.62], [0.76, 0.58], [0.72, 0.62], [0.8, 0.62]]) ell(g, W * x, H * y, 2.5, 2.5); }
  if (P.stubble) { g.fillStyle = 'rgba(40,30,25,0.18)'; g.beginPath(); g.moveTo(W * 0.1, H * 0.62); g.quadraticCurveTo(W * 0.5, H * 1.08, W * 0.9, H * 0.62); g.lineTo(W * 0.9, H); g.lineTo(W * 0.1, H); g.fill(); }
}

// ------------------------------------------------------------------------------------------- hair + hats + extras
// All built on the head pivot (origin = bottom centre of the head). Head box spans y 0..HH, x ±HW/2, z ±HD/2.
function buildHair(head, P) {
  const hr = P.hair; if (!hr || hr.style === 'bald') return;
  const m = plastic(hr.color, null, 'hair' + hr.color);
  m.roughness = 0.5;
  const w = HW + 0.03, d = HD + 0.03, top = HH, st = hr.style;
  const capH = st === 'buzz' ? 0.03 : 0.07;
  if (st !== 'combover') mesh(rgeo(w, capH, d, 0.02), m, head, [0, top + capH / 2 - 0.01, 0]);                         // crown
  const back = (len) => mesh(rgeo(w, len, 0.05, 0.02), m, head, [0, top - len / 2 + 0.02, -HD / 2 - 0.02]);
  const sides = (len, z0 = -0.03) => { for (const s of [-1, 1]) mesh(rgeo(0.045, len, d * 0.62, 0.015), m, head, [s * (HW / 2 + 0.018), top - len / 2 + 0.02, z0 - 0.06]); };
  if (st === 'buzz') { back(0.18); sides(0.12); }
  if (st === 'short' || st === 'messy') { back(0.3); sides(0.18); mesh(rgeo(w, 0.07, 0.05, 0.02), m, head, [0, top - 0.02, HD / 2 + 0.012]);
    if (st === 'messy') for (let i = 0; i < 5; i++) mesh(rgeo(0.09, 0.06, 0.12, 0.015), m, head, [-0.16 + i * 0.08, top + 0.07, 0.08 - (i % 2) * 0.1], [0.3 - (i % 2) * 0.5, 0, (i - 2) * 0.18]); }
  if (st === 'combover') { back(0.22); sides(0.2); }
  if (st === 'bob') { back(0.38); for (const s of [-1, 1]) mesh(rgeo(0.06, 0.4, d * 0.9, 0.02), m, head, [s * (HW / 2 + 0.025), top - 0.18, -0.01]); mesh(rgeo(w, 0.09, 0.05, 0.02), m, head, [0, top - 0.035, HD / 2 + 0.012], [0, 0, 0.05]); }
  if (st === 'long' || st === 'ponytail' || st === 'pigtails' || st === 'bun' || st === 'longDown') {
    if (st === 'long' || st === 'longDown') {
      back(HH + 0.02);
      const len = hr.length ?? 0.5;
      mesh(rgeo(w + 0.02, len, 0.06, 0.025), m, head, [0, -len / 2 + 0.02, -TD / 2 - 0.045]);                            // panel down the back, clear of the torso
      for (const s of [-1, 1]) mesh(rgeo(0.06, HH + 0.04, d * 0.92, 0.02), m, head, [s * (HW / 2 + 0.026), top / 2 - 0.02, -0.005]);  // side curtains to the jaw
      // fringe: swept, leaves the eyes clear
      mesh(rgeo(w * 0.62, 0.08, 0.05, 0.02), m, head, [-0.07, top - 0.03, HD / 2 + 0.013], [0, 0, -0.12]);
      mesh(rgeo(w * 0.36, 0.06, 0.05, 0.02), m, head, [0.15, top - 0.025, HD / 2 + 0.012], [0, 0, 0.1]);
      if (hr.sheen !== false) mesh(rgeo(w * 0.7, 0.012, d * 0.7, 0.005), plastic(shade(hr.color, 1.9), null, 'sheen' + hr.color), head, [0, top + 0.052, -0.02]);
    } else { back(0.32); sides(0.2); mesh(rgeo(w, 0.07, 0.05, 0.02), m, head, [0, top - 0.025, HD / 2 + 0.012]); }
    if (st === 'ponytail') { mesh(rgeo(0.12, 0.08, 0.08, 0.02), plastic(hr.tie ?? 0xc03040), head, [0, top - 0.12, -HD / 2 - 0.07]); mesh(rgeo(0.13, 0.42, 0.1, 0.04), m, head, [0, top - 0.36, -HD / 2 - 0.1], [-0.15, 0, 0]); }
    if (st === 'pigtails') for (const s of [-1, 1]) { mesh(rgeo(0.07, 0.07, 0.07, 0.02), plastic(hr.tie ?? 0xe060a0), head, [s * (HW / 2 + 0.06), top - 0.16, -0.04]); mesh(rgeo(0.1, 0.32, 0.1, 0.04), m, head, [s * (HW / 2 + 0.1), top - 0.34, -0.05], [0, 0, s * 0.25]); }
    if (st === 'bun') { mesh(rgeo(0.2, 0.16, 0.2, 0.07), m, head, [0, top + 0.1, -0.08]); }
  }
}
function buildHat(head, P) {
  const h = P.hat; if (!h) return;
  const m = plastic(h.color), w = HW + 0.05, d = HD + 0.05, top = HH;
  if (h.style === 'cap' || h.style === 'capBack') {
    mesh(rgeo(w, 0.14, d, 0.04), m, head, [0, top + 0.03, 0]);
    const f = h.style === 'cap' ? 1 : -1;
    mesh(rgeo(w * 0.9, 0.025, 0.18, 0.01), plastic(h.brim ?? shade(h.color, 0.8)), head, [0, top - 0.025, f * (HD / 2 + 0.1)], [f * -0.08, 0, 0]);
    if (h.logo) mesh(rgeo(0.1, 0.07, 0.01, 0.003), plastic(h.logo), head, [0, top + 0.04, f * (d / 2 + 0.002)]);
  }
  if (h.style === 'beanie') { mesh(rgeo(w, 0.2, d, 0.07), m, head, [0, top + 0.02, 0]); mesh(rgeo(w + 0.02, 0.07, d + 0.02, 0.025), plastic(shade(h.color, 0.8)), head, [0, top - 0.065, 0]); }
  if (h.style === 'flatCap') { mesh(rgeo(w, 0.08, d + 0.04, 0.035), m, head, [0, top + 0.015, 0.015]); mesh(rgeo(w * 0.86, 0.022, 0.12, 0.01), m, head, [0, top - 0.02, HD / 2 + 0.07], [-0.12, 0, 0]); }
  if (h.style === 'police') { mesh(rgeo(w, 0.1, d, 0.02), plastic(0x16161c), head, [0, top + 0.02, 0]); mesh(rgeo(w + 0.08, 0.06, d + 0.08, 0.025), m, head, [0, top + 0.1, -0.01]);
    mesh(rgeo(w * 0.85, 0.02, 0.13, 0.008), plastic(0x0c0c10), head, [0, top - 0.02, HD / 2 + 0.07], [-0.15, 0, 0]); mesh(rgeo(0.06, 0.06, 0.01, 0.004), plastic(0xd8c060), head, [0, top + 0.04, d / 2 + 0.002]); }
}
function buildExtras(head, P) {
  const x = P.extras ?? {};
  if (x.glasses) { const m = plastic(x.glasses); for (const s of [-1, 1]) { const fr = new THREE.Group(); fr.position.set(s * HW * 0.16, HH * 0.56, HD / 2 + 0.014); head.add(fr);
      mesh(rgeo(0.12, 0.012, 0.012, 0.004), m, fr, [0, 0.045, 0]); mesh(rgeo(0.12, 0.012, 0.012, 0.004), m, fr, [0, -0.045, 0]); mesh(rgeo(0.012, 0.1, 0.012, 0.004), m, fr, [-0.055, 0, 0]); mesh(rgeo(0.012, 0.1, 0.012, 0.004), m, fr, [0.055, 0, 0]);
      mesh(rgeo(0.012, 0.012, HD * 0.9, 0.004), m, head, [s * (HW / 2 + 0.006), HH * 0.6, 0]); }
    mesh(rgeo(0.05, 0.012, 0.012, 0.004), m, head, [0, HH * 0.58, HD / 2 + 0.014]); }
  if (x.beard) { const m = plastic(x.beard); mesh(rgeo(HW + 0.01, 0.12, 0.04, 0.02), m, head, [0, 0.06, HD / 2 + 0.005]); for (const s of [-1, 1]) mesh(rgeo(0.04, 0.18, HD * 0.6, 0.015), m, head, [s * (HW / 2 + 0.008), 0.1, 0.05]); }
  if (x.moustache) mesh(rgeo(0.16, 0.035, 0.03, 0.012), plastic(x.moustache), head, [0, HH * 0.36, HD / 2 + 0.012]);
  if (x.bow) { const m = plastic(x.bow); mesh(rgeo(0.1, 0.07, 0.04, 0.015), m, head, [0.12, HH + 0.03, 0.1], [0, 0, 0.4]); mesh(rgeo(0.1, 0.07, 0.04, 0.015), m, head, [0.24, HH + 0.04, 0.1], [0, 0, -0.4]); }
  if (x.hairnet) mesh(rgeo(HW + 0.07, 0.03, HD + 0.07, 0.012), plastic(x.hairnet), head, [0, HH + 0.055, 0]);
}

// ------------------------------------------------------------------------------------------- presets (the cast)
// Every preset: { name, role, skin, top{style,color,...}, bottom{style,color,...}, shoes{color,...}, hair{style,color}, hat?, extras?, faceStyle, eyeColor, scale }
const SKIN = { fair: 0xf0d0b4, light: 0xe8c09a, tan: 0xc8946a, brown: 0x8e5a3a, deep: 0x5a3622, pale: 0xe8dccf };
export const R6_SKIN = SKIN;
const P = (o) => ({ scale: 1, faceStyle: 'classic', shoes: { color: 0x2a2a2e }, ...o });
export const R6_PRESETS = {
  // the hero: a teen with a red cap, mustard hoodie, jeans (reads at night: warm hoodie, bright cap)
  hero: P({ name: 'Jonah', role: 'hero', skin: SKIN.light, top: { style: 'hoodie', color: 0xd8a02c, cuff: 0xb07c18 }, bottom: { style: 'jeans', color: 0x2c3e66 },
    shoes: { color: 0xeeeeea, sole: 0xc8c8c4, laces: true }, hair: { style: 'short', color: 0x4a2e1c }, hat: { style: 'cap', color: 0xb8222a, brim: 0x8a161c, logo: 0xf0f0f0 }, freckles: true }),
  // older sister (17): olive bomber, black jeans, purple beanie, long auburn hair
  sisterOlder: P({ name: 'Mara', role: 'older sister', skin: SKIN.light, top: { style: 'bomber', color: 0x4c5a32, accent: 0x262a1c, inner: 0x8a8890 }, bottom: { style: 'jeans', color: 0x1c1c22 },
    shoes: { color: 0x1a1614, sole: 0x2a2420, boot: true }, hair: { style: 'longDown', color: 0x7a3418, length: 0.55 }, hat: { style: 'beanie', color: 0x5a2e70 }, faceStyle: 'anime', eyeColor: 0x3a6040 }),
  // younger sister (8): yellow raincoat, blonde pigtails, red wellies
  sisterYoung: P({ name: 'Pip', role: 'younger sister', scale: 0.78, skin: SKIN.fair, top: { style: 'raincoat', color: 0xe07888 }, bottom: { style: 'dress', color: 0xe07888, legs: 0xe8e0e8 },
    shoes: { color: 0x3a7a4a, sole: 0x24502e, boot: true }, hair: { style: 'pigtails', color: 0xe0b860, tie: 0x40a0d0 }, faceStyle: 'anime', eyeColor: 0x3a78b0, blush: true }),
  // the crush: black sailor top, red collar and bow, red skirt, long brown hair, wide cartoon eyes (the user's reference)
  crush: P({ name: 'Ivy', role: 'crush', skin: SKIN.fair, top: { style: 'sailor', color: 0x16161a, accent: 0xb0182a, sleeve: 'long', cuff: 0xb0182a }, bottom: { style: 'skirt', color: 0xb0182a, trim: 0x16161a },
    socks: 0x16161a, socksH: 0.36, shoes: { color: 0x141012, sole: 0x2a2224 }, hair: { style: 'long', color: 0x5a3420, length: 0.62 }, faceStyle: 'anime', eyeColor: 0x6a3a20, blush: true }),
  // mum: soft blue cardigan, cream blouse, long navy skirt, brown bob
  mum: P({ name: 'Ruth', role: 'mum', skin: SKIN.light, top: { style: 'cardigan', color: 0x6a8ab0, inner: 0xeee4d2 }, bottom: { style: 'longSkirt', color: 0x2a3050, legs: 0xd8b49a },
    shoes: { color: 0x5a3a2a, sole: 0x3a2418 }, hair: { style: 'bob', color: 0x5a3a24 }, faceStyle: 'anime', eyeColor: 0x5a4030 }),
  // dad: green flannel, brown trousers, dark short hair, beard, glasses
  dad: P({ name: 'Tom', role: 'dad', skin: SKIN.tan, top: { style: 'flannel', color: 0x3e5a3c, pattern: 'plaid', patternColor: 0x1e2a1c, sleeve: 'rolled' }, bottom: { style: 'trousers', color: 0x5a4632 },
    shoes: { color: 0x3a2a1e, sole: 0x2a1e14, boot: true }, hair: { style: 'short', color: 0x2a1e16 }, extras: { beard: 0x2a1e16, glasses: 0x1a1a1a } }),
  // grandma: lilac cardigan over a floral dress, grey bun, glasses
  grandma: P({ name: 'Nell', role: 'grandma', scale: 0.93, skin: SKIN.pale, top: { style: 'cardigan', color: 0x9a80a8, inner: 0xd8c8b8 }, bottom: { style: 'longSkirt', color: 0x7a5a6a, pattern: 'floral', patternColor: 0xd8b8c0, legs: 0xc8b0a0 },
    shoes: { color: 0x2a2224, sole: 0x1a1414 }, hair: { style: 'bun', color: 0xb8b4b0 }, extras: { glasses: 0xa88a40 } }),
  // best friend: orange striped tee, cargo shorts, black beanie
  friend: P({ name: 'Dez', role: 'best friend', skin: SKIN.brown, top: { style: 'tee', color: 0xe0602a, pattern: 'stripesH', patternColor: 0xf0e0c8, sleeve: 'short' }, bottom: { style: 'cargo', color: 0x8a7a50 },
    socks: 0xf0f0f0, shoes: { color: 0x2a3a6a, sole: 0xeeeeee, laces: true }, hair: { style: 'buzz', color: 0x16100c }, hat: { style: 'beanie', color: 0x1a1a1e } }),
  // townsfolk
  mayor: P({ name: 'Mayor Hale', role: 'mayor', skin: SKIN.fair, top: { style: 'suit', color: 0x2a2a30, accent: 0x8a1a1e, chain: true }, bottom: { style: 'trousers', color: 0x2a2a30, belt: false },
    shoes: { color: 0x0e0e10, sole: 0x0e0e10 }, hair: { style: 'combover', color: 0xa8a4a0 }, extras: { moustache: 0xa8a4a0 } }),
  guard: P({ name: 'Officer Crane', role: 'guard', skin: SKIN.deep, top: { style: 'uniform', color: 0x1e2a44 }, bottom: { style: 'trousers', color: 0x161c2c, belt: false },
    shoes: { color: 0x0c0c0e, sole: 0x0c0c0e, boot: true }, hair: { style: 'buzz', color: 0x100c0a }, hat: { style: 'police', color: 0x1e2a44 } }),
  shopkeeper: P({ name: 'Mr. Abel', role: 'shopkeeper', skin: SKIN.tan, top: { style: 'apron', color: 0xe8e4da, accent: 0x2e5a40, sleeve: 'rolled' }, bottom: { style: 'trousers', color: 0x3a3a40 },
    shoes: { color: 0x2a1e18, sole: 0x1a120e }, hair: { style: 'bald' }, extras: { moustache: 0x3a2a20 } }),
  neighbour: P({ name: 'Old Mr. Finch', role: 'old neighbour', scale: 0.96, skin: SKIN.pale, top: { style: 'coat', color: 0x6a5238, inner: 0x8a8070 }, bottom: { style: 'trousers', color: 0x4a4038 },
    shoes: { color: 0x2a1e16, sole: 0x1a120c }, hair: { style: 'combover', color: 0xd8d4cc }, hat: { style: 'flatCap', color: 0x5a5040 }, extras: { glasses: 0x2a2a2a } }),
};
// night / pyjama variants of the family (3 AM scenes)
const N = (base, o) => ({ ...R6_PRESETS[base], hat: null, ...o, name: R6_PRESETS[base].name, role: R6_PRESETS[base].role + ' (night)' });
Object.assign(R6_PRESETS, {
  heroNight: N('hero', { top: { style: 'pyjama', color: 0x3a5a8a, pattern: 'stripesV', patternColor: 0x8aa8d0 }, bottom: { style: 'pyjama', color: 0x3a5a8a, pattern: 'stripesV', patternColor: 0x8aa8d0 }, shoes: { color: 0x7a7a80, sole: 0x5a5a60 }, socks: null, hair: { style: 'messy', color: 0x4a2e1c } }),
  sisterOlderNight: N('sisterOlder', { top: { style: 'tee', color: 0x5a5a62, sleeve: 'short', print: 0xa8a8b0, printText: '86' }, bottom: { style: 'shorts', color: 0x2a2a44, pattern: 'plaid', patternColor: 0x6a6a90 }, shoes: { bare: true }, hair: { style: 'ponytail', color: 0x7a3418, tie: 0x222222 } }),
  sisterYoungNight: N('sisterYoung', { top: { style: 'nightgown', color: 0xe8a8c0, pattern: 'dots', patternColor: 0xf8e8f0 }, bottom: { style: 'gown', color: 0xe8a8c0, pattern: 'dots', patternColor: 0xf8e8f0 }, shoes: { color: 0xf0e0e8, sole: 0xd8c8d0 } }),
  mumNight: N('mum', { top: { style: 'nightgown', color: 0xe8e2d6 }, bottom: { style: 'gown', color: 0xe8e2d6 }, shoes: { bare: true }, hair: { style: 'long', color: 0x5a3a24, length: 0.42 } }),
  dadNight: N('dad', { top: { style: 'tee', color: 0x7a7a80, sleeve: 'short' }, bottom: { style: 'pyjama', color: 0x2a3a5a, pattern: 'plaid', patternColor: 0x8a2a2a }, shoes: { bare: true }, extras: { beard: 0x2a1e16 } }),
  grandmaNight: N('grandma', { top: { style: 'nightgown', color: 0xc8d0e0, sleeve: 'long' }, bottom: { style: 'gown', color: 0xc8d0e0 }, shoes: { color: 0x9a7a8a, sole: 0x7a5a6a }, extras: { glasses: 0xa88a40, hairnet: 0x8a8aa0 } }),
});
for (const [k, v] of Object.entries(R6_PRESETS)) v.key = k;

// ------------------------------------------------------------------------------------------- the rig
export function makeR6(preset = R6_PRESETS.hero, opts = {}) {
  const Pz = { ...preset, ...(opts.override ?? {}) };
  const key = Pz.key ?? Pz.name ?? 'p';
  const root = new THREE.Group(); root.name = 'r6:' + key;
  const body = new THREE.Group(); body.scale.setScalar(Pz.scale ?? 1); root.add(body);          // root is free for the scene; body carries the size
  const hips = new THREE.Group(); hips.position.y = LH; body.add(hips);                          // whole body pivots on the hip line
  const upper = new THREE.Group(); hips.add(upper);                                             // torso + head + arms (lean)

  const skin = plastic(Pz.skin);
  const T = (n, w, h, f) => plastic(0, tex(`${key}:${n}`, w, h, f), `${key}:${n}`);
  const tFront = T('tf', 128, 128, (g, w, h) => drawTorso(g, w, h, 'front', Pz)), tBack = T('tb', 128, 128, (g, w, h) => drawTorso(g, w, h, 'back', Pz)), tSide = T('ts', 64, 128, (g, w, h) => drawTorso(g, w, h, 'side', Pz));
  const shirtTop = plastic(Pz.top.color), tBottom = plastic(Pz.bottom.belt === false || ['dress', 'gown'].includes(Pz.bottom.style) ? Pz.top.color : Pz.bottom.color);
  const torso = mesh(rgeo(TW, TH, TD), [tSide, tSide, shirtTop, tBottom, tFront, tBack], upper, [0, TH / 2, 0]);
  // arms: pivot at the top of the arm, level with the top of the torso
  const armTex = T('arm', 64, 128, (g, w, h) => drawArm(g, w, h, Pz));
  const sleeveTop = (Pz.top.sleeve ?? 'long') === 'none' ? skin : plastic(Pz.top.sleeveColor ?? Pz.top.color);
  const armMats = [armTex, armTex, sleeveTop, skin, armTex, armTex];
  const mkArm = (s) => { const pv = new THREE.Group(); pv.position.set(s * (TW / 2 + LW / 2 + 0.004), TH, 0); upper.add(pv); mesh(rgeo(LW, LH, LD), armMats, pv, [0, -LH / 2, 0]); return pv; };
  const armL = mkArm(1), armR = mkArm(-1);
  // legs: pivot at the hip line
  const legF = T('lf', 64, 128, (g, w, h) => drawLeg(g, w, h, Pz, 'front')), legS = T('ls', 64, 128, (g, w, h) => drawLeg(g, w, h, Pz, 'side')), legB = T('lb', 64, 128, (g, w, h) => drawLeg(g, w, h, Pz, 'back'));
  const sole = plastic(Pz.shoes.bare ? Pz.skin : (Pz.shoes.sole ?? 0x202020));
  const legMats = [legS, legS, tBottom, sole, legF, legB];
  const mkLeg = (s) => { const pv = new THREE.Group(); pv.position.set(s * LW / 2, 0, 0); hips.add(pv); mesh(rgeo(LW - 0.004, LH, LD), legMats, pv, [0, -LH / 2, 0]); return pv; };
  const legL = mkLeg(1), legR = mkLeg(-1);
  // garments that stand off the boxes
  if (['skirt', 'dress', 'longSkirt', 'gown'].includes(Pz.bottom.style)) {
    const len = { skirt: 0.24, dress: 0.4, longSkirt: 0.5, gown: 0.56 }[Pz.bottom.style];
    const sk = new THREE.Group(); sk.position.y = 0; hips.add(sk);
    const skMat = Pz.bottom.pattern ? T('skirt', 128, 64, (g, w, h) => { fabric(g, w, h, Pz.bottom.color, 5); pattern(g, w, h, Pz.bottom.pattern, Pz.bottom.patternColor ?? shade(Pz.bottom.color, 0.7)); }) : plastic(Pz.bottom.color);
    // a short flared box: front/back panels + sides, slightly wider at the hem
    const g = new THREE.CylinderGeometry(1, 1.18, 1, 4, 1, true); g.rotateY(PI / 4); g.scale(TW / Math.SQRT2 * 1.06, len, TD / Math.SQRT2 * 1.18);
    const skirt = new THREE.Mesh(g, skMat.clone ? Object.assign(skMat.clone(), { side: THREE.DoubleSide }) : skMat); skirt.position.y = -len / 2 + 0.02; skirt.castShadow = true; sk.add(skirt);
    if (Pz.bottom.trim) { const tg = new THREE.CylinderGeometry(1.18, 1.19, 1, 4, 1, true); tg.rotateY(PI / 4); tg.scale(TW / Math.SQRT2 * 1.06, 0.025, TD / Math.SQRT2 * 1.18); const tr = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ color: Pz.bottom.trim, roughness: 0.6, side: THREE.DoubleSide })); tr.position.y = -len + 0.045; sk.add(tr); }
  }
  // head: pivot at the neck (bottom centre of the head)
  const neck = new THREE.Group(); neck.position.y = TH; upper.add(neck);
  const headMesh = mesh(rgeo(HW, HH, HD, 0.05), skin, neck, [0, HH / 2, 0]);
  const faceMats = {};
  const faceMat = (name) => faceMats[name] ??= new THREE.MeshStandardMaterial({ map: tex(`face:${name}:${Pz.faceStyle}:${Pz.eyeColor}:${Pz.skin}:${!!Pz.blush}:${!!Pz.freckles}:${!!Pz.stubble}`, 256, 256, (g, w, h) => drawFace(g, w, h, name, Pz)), transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(HW * 0.9, HH * 0.86), faceMat(opts.face ?? 'neutral'));
  face.position.set(0, HH * 0.47, HD / 2 + 0.006); face.renderOrder = 2; neck.add(face);
  buildHair(neck, Pz); buildHat(neck, Pz); buildExtras(neck, Pz);

  const parts = { head: neck, headMesh, torso: upper, torsoMesh: torso, hips, armL, armR, legL, legR, face, body };
  const set = (o, v, mirror) => { v = v ?? [0, 0, 0]; o.rotation.set(-(v[0] ?? 0), (mirror ? -1 : 1) * (v[1] ?? 0), (mirror ? -1 : 1) * (v[2] ?? 0)); };
  let curFace = opts.face ?? 'neutral';
  const ch = {
    root, parts, preset: Pz, heightM: 1.95 * (Pz.scale ?? 1), anim: null,
    pose(p = {}) {
      const b = p.body ?? {};
      hips.position.set(b.x ?? 0, LH + (b.y ?? 0), b.z ?? 0); hips.rotation.set(b.rx ?? 0, b.ry ?? 0, b.rz ?? 0);
      const l = p.lean ?? [0, 0, 0]; upper.rotation.set(l[0] ?? 0, l[1] ?? 0, l[2] ?? 0);
      const hd = p.head ?? [0, 0, 0]; neck.rotation.set(hd[0] ?? 0, hd[1] ?? 0, hd[2] ?? 0);
      set(armL, p.armL); set(armR, p.armR, true); set(legL, p.legL); set(legR, p.legR, true);
      return ch;
    },
    setFace(name) { if (!R6_FACES.includes(name)) name = 'neutral'; curFace = name; face.material = faceMat(name); return ch; },
    get faceName() { return curFace; },
    play(a) { ch.anim = typeof a === 'string' ? R6_POSES[a] : a; return ch; },
    act(name, t = 0) { ch.pose(R6_POSES[name](t)); if (R6_POSE_FACE[name]) ch.setFace(R6_POSE_FACE[name]); return ch; },
    update(t) { if (ch.anim) ch.pose(ch.anim(t)); return ch; },
  };
  ch.pose({});
  return ch;
}

// ------------------------------------------------------------------------------------------- poses (closed-form in t)
const sin = Math.sin, cos = Math.cos;
const tremble = (t, k = 1) => 0.012 * k * sin(t * 37) * sin(t * 11.3);
export const R6_POSES = {
  idle: (t) => ({ lean: [0.01 * sin(t * 1.7), 0, 0], head: [0.02 * sin(t * 0.9), 0.08 * sin(t * 0.37), 0], armL: [0.03 * sin(t * 1.7), 0, 0.05], armR: [0.03 * sin(t * 1.7 + 0.4), 0, 0.05] }),
  walk: (t) => { const w = t * PI * 2 * 0.9, s = sin(w); return { body: { y: 0.025 * (1 - cos(2 * w)) / 2 - 0.02 }, lean: [0.04, 0.05 * s, 0], head: [0.03, -0.04 * s, 0], legL: [0.55 * s, 0, 0], legR: [-0.55 * s, 0, 0], armL: [-0.5 * s, 0, 0.06], armR: [0.5 * s, 0, 0.06] }; },
  run: (t) => { const w = t * PI * 2 * 1.5, s = sin(w); return { body: { y: 0.06 * Math.abs(s) - 0.04, rx: 0.18 }, lean: [0.08, 0.1 * s, 0], head: [-0.12, -0.06 * s, 0], legL: [0.95 * s, 0, 0], legR: [-0.95 * s, 0, 0], armL: [-1.05 * s, 0, 0.12], armR: [1.05 * s, 0, 0.12] }; },
  // sitting on the floor, back curled, arms wrapped over the head, shaking
  cower: (t) => ({ body: { y: -(LH - LD / 2), z: 0, rx: 0.05 }, lean: [0.42 + tremble(t, 1.5), 0, tremble(t)], head: [0.5, 0.1, 0.05], armL: [2.75, 0, -0.42], armR: [2.6, 0, -0.38], legL: [1.5, 0, 0.12], legR: [1.42, 0, 0.18] }),
  // stiff, arms a little off the body, not breathing
  frozen: (t) => ({ lean: [-0.03, 0, tremble(t, 0.4)], head: [0.06, 0, 0], armL: [0.12, 0, 0.16], armR: [0.12, 0, 0.16], legL: [0, 0, 0.03], legR: [0, 0, 0.03] }),
  // leaning out from behind a wall on its right (-X side), one hand on the edge
  peek: (t) => ({ body: { rz: -0.07 }, lean: [0.14, 0.12, -0.1], head: [0.05, -0.12 + 0.05 * sin(t * 0.6), -0.08], armR: [1.05, 0, 0.32], armL: [0.25, 0, 0.04], legL: [0, 0, 0.02], legR: [0, 0, 0.06] }),
  // ear to a door in front: head turned, both palms flat on the wood
  listenAtDoor: (t) => ({ body: { rx: 0.06 }, lean: [0.26, 0, 0], head: [0.06, 1.25, 0.12], armL: [1.32, 0, -0.08], armR: [1.12, 0, 0.1], legL: [-0.12, 0, 0], legR: [0.12, 0, 0] }),
  scream: (t) => ({ lean: [-0.14, 0, tremble(t)], head: [-0.4, 0, 0], armL: [2.2 + 0.05 * sin(t * 13), 0, 0.5], armR: [2.25 + 0.05 * sin(t * 13 + 1), 0, 0.5], legL: [0, 0, 0.12], legR: [0, 0, 0.12] }),
  // face down, pulled backwards by the ankles (towards -Z), clawing at the floor
  beingDragged: (t) => { const c = sin(t * 5.5); return { body: { y: -(LH - LD / 2), rx: PI / 2 - 0.06, z: 0 }, lean: [-0.04, 0.06 * c, 0], head: [-0.75, 0.15 * c, 0], armL: [2.75 + 0.3 * c, 0, 0.25], armR: [2.75 - 0.3 * c, 0, 0.25], legL: [-0.32, 0, 0.04], legR: [-0.36, 0, -0.02] }; },
  reach: (t) => ({ lean: [0.1, -0.1, 0], head: [0.08, -0.05, 0], armR: [1.45 + 0.04 * sin(t * 2), 0, 0.05], armL: [0.55, 0, 0.12], legL: [-0.18, 0, 0], legR: [0.25, 0, 0] }),
};
// the face that suits each pose (used by act())
export const R6_POSE_FACE = { idle: 'neutral', walk: 'neutral', run: 'scared', cower: 'terror', frozen: 'numb', peek: 'scared', listenAtDoor: 'scared', scream: 'scream', beingDragged: 'scream', reach: 'scared' };
