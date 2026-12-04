// The Eye: a god-sized eye (~300 m across incl. storm lids) filling the sky. Wet veined sclera with glowing lightning veins, a detailed fibrous iris,
// a pupil that dilates, eyelids of storm cloud that blink, lightning inside the clouds, and a downward light beam that lifts things.
// The rig faces +Z (the eye looks along +Z). Hang it in the sky with root.rotation.x = PI/2 (looks straight down) and tilt toward the town.
//
//   makeEye(opts) -> { root, parts, pose(p), update(t, cam), track(targetVec3World), heightM }
//     opts: { detail, seed, size (eyeball radius, default 100 m), dilate 0..1, blink 0..1, beam 0..1, beamLength (m), beamWidth (x, default 1 = radius 10.5% of the length at the far end) }
//     parts: ball (eyeball group: rotates to look), sclera, iris, pupil, upperLid, lowerLid, beam (group, aims along the gaze), beamLight, storm, bolts[]
//   pose(p): dilate (0 pin .. 1 huge), blink (0 open .. 1 shut), lid (-0.2 wide .. 0.6 heavy droop), beam (0..1), lookX, lookY (rad), flash (lightning rate, default 1)
//   track(v): v = world position the eye should look at (clamped to a believable range). Call after pose() (it overrides lookX/lookY).
//   EYE_POSES: idle(t) walk(t) loom(t) reach(t) grab(t) blink(t, t0) stare(t)
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, displace } from '../shaders.js';
import { rng, canvasTex, lerp, clamp, smooth } from '/lib/util.js';
import { TAU, hash1, puffTex, mk, taperTube } from './b_kit.js';

// ---------------------------------------------------------------- textures
function drawVeins(g, w, h, seed, rgb, A, widthK) {
  const r = rng(seed), cx = w * 0.25, cy = h * 0.5;
  const root = (n, x0, y0, ang, wd, depth) => {
    let x = x0, y = y0, a = ang, width = wd;
    for (let s = 0; s < n; s++) {
      const nx = x + Math.cos(a) * 9, ny = y + Math.sin(a) * 9; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.lineWidth = Math.max(0.6, width * widthK); g.strokeStyle = `rgba(${rgb},${A * (0.5 + width * 0.12)})`; g.stroke();
      x = nx; y = ny; width *= 0.985; a += (r() - 0.5) * 0.55 + Math.atan2(cy - y, cx - x) * 0.0;
      // curl toward the front (iris) slowly
      const ta = Math.atan2(cy - y, cx - x); let d = ta - a; d = Math.atan2(Math.sin(d), Math.cos(d)); a += d * 0.06;
      if (depth < 3 && r() < 0.045) root(Math.floor(n * 0.5), x, y, a + (r() - 0.5) * 1.6, width * 0.62, depth + 1);
      if (Math.hypot(x - cx, y - cy) < 98) break;
    }
  };
  for (let i = 0; i < 90; i++) { const ang = r() * TAU, rad = 260 + r() * 130; const x = cx + Math.cos(ang) * rad, y = cy + Math.sin(ang) * rad * 0.9; if (y < 6 || y > h - 6) continue; root(70, x, y, ang + Math.PI + (r() - 0.5) * 0.7, 3.2 + r() * 2.2, 0); }
  for (let i = 0; i < 30; i++) { const ang = r() * TAU, rad = 100 + r() * 60; root(40, cx + Math.cos(ang) * (rad + 110), cy + Math.sin(ang) * (rad + 110), ang + Math.PI, 2.2, 1); }   // dense ring near the iris
}
function scleraTextures() {
  const W = 2048, H = 1024;
  const map = canvasTex(W, H, (g) => {
    const r = rng(2);
    g.fillStyle = '#a8947f'; g.fillRect(0, 0, W, H);
    const grd = g.createRadialGradient(W * 0.25, H * 0.5, 100, W * 0.25, H * 0.5, 560); grd.addColorStop(0, 'rgba(190,176,156,0.95)'); grd.addColorStop(0.6, 'rgba(160,130,112,0.6)'); grd.addColorStop(1, 'rgba(110,60,58,0.8)'); g.fillStyle = grd; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { const x = r() * W, y = r() * H, rad = 10 + r() * 60, q = g.createRadialGradient(x, y, 0, x, y, rad), a = 0.03 + r() * 0.07; q.addColorStop(0, r() < 0.6 ? `rgba(150,80,70,${a})` : `rgba(230,214,150,${a})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - rad, y - rad, 2 * rad, 2 * rad); }
    g.lineCap = 'round'; drawVeins(g, W, H, 5, '130,14,20', 0.85, 1.25); drawVeins(g, W, H, 5, '200,60,60', 0.22, 3.0);
  });
  const glow = canvasTex(W, H, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.lineCap = 'round'; drawVeins(g, W, H, 5, '170,150,255', 0.8, 0.7); drawVeins(g, W, H, 5, '110,90,230', 0.25, 1.6); });
  return { map, glow };
}
function irisTexture() {
  const W = 1024, H = 256;
  return canvasTex(W, H, (g) => {
    const r = rng(9), grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#ffe39a'); grd.addColorStop(0.28, '#d8b04a'); grd.addColorStop(0.55, '#9a9a46'); grd.addColorStop(0.82, '#3d5a40'); grd.addColorStop(1, '#0a120e'); g.fillStyle = grd; g.fillRect(0, 0, W, H);
    g.lineCap = 'round';
    const strokeWrap = (x, y0, y1, wd, col) => { for (const dx of [-W, 0, W]) { g.beginPath(); g.moveTo(x + dx, y0); g.lineTo(x + dx + (r() - 0.5) * 6, y1); g.lineWidth = wd; g.strokeStyle = col; g.stroke(); } };
    for (let i = 0; i < 5200; i++) { const x = r() * W, y0 = r() * 90, y1 = y0 + 40 + r() * 170, k = r(); const col = k < 0.3 ? `rgba(255,246,190,${0.08 + r() * 0.3})` : k < 0.55 ? `rgba(40,26,8,${0.1 + r() * 0.35})` : k < 0.8 ? `rgba(150,190,130,${0.06 + r() * 0.2})` : `rgba(255,170,60,${0.08 + r() * 0.25})`; strokeWrap(x, y0, y1, 0.7 + r() * 2.2, col); }
    g.strokeStyle = 'rgba(255,248,214,0.55)'; g.lineWidth = 4; g.beginPath(); for (let x = 0; x <= W; x += 8) { const y = 72 + Math.sin(x * 0.07) * 6 + (r() - 0.5) * 5; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    for (let i = 0; i < 70; i++) { const x = r() * W, y = 56 + r() * 34; g.fillStyle = `rgba(30,16,6,${0.25 + r() * 0.4})`; g.beginPath(); g.ellipse(x, y, 3 + r() * 5, 8 + r() * 10, 0, 0, TAU); g.fill(); }
    for (let i = 0; i < 160; i++) { const x = r() * W; g.fillStyle = `rgba(20,10,4,${0.15 + r() * 0.3})`; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 5, 0); g.lineTo(x + 2, 22 + r() * 24); g.fill(); }
    const lim = g.createLinearGradient(0, H * 0.78, 0, H); lim.addColorStop(0, 'rgba(0,0,0,0)'); lim.addColorStop(1, 'rgba(0,0,0,0.85)'); g.fillStyle = lim; g.fillRect(0, H * 0.78, W, H * 0.22);
  });
}
function cloudTexture() {
  const n = 512;
  return canvasTex(n, n, (g) => {
    const img = g.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const f = fbm(x / 70, y / 70, 3, 6, 512 / 70), b = Math.abs(fbm(x / 40, y / 40, 8, 4, 512 / 40) - 0.5) * 2, v = clamp(0.25 + f * 0.9 - b * 0.35, 0, 1), i = (y * n + x) * 4;
      img.data[i] = 66 + v * 124; img.data[i + 1] = 68 + v * 122; img.data[i + 2] = 80 + v * 122; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }).clone();
}
const radialAlpha = (inner = 0.55) => canvasTex(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#fff'); q.addColorStop(inner, '#fff'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }, { srgb: false });

// ---------------------------------------------------------------- the rig
export function makeEye(opts = {}) {
  const o = { detail: 'high', seed: 5, size: 100, dilate: 0.5, blink: 0, beam: 0, beamLength: 340, ...opts }, low = o.detail === 'low', Rr = o.size, r = rng(o.seed);
  const root = new THREE.Group(); root.name = 'Eye'; root.userData.heightM = Rr * 3;
  const parts = { bolts: [] }, upd = [];
  const ball = new THREE.Group(); root.add(ball); parts.ball = ball;
  // sclera
  const sc = scleraTextures(), flesh = mk('flesh', { repeat: [3, 2], size: 256, seed: 4, normal: 0.8 });
  const scleraMat = new THREE.MeshPhysicalMaterial({ color: 0xa09484, map: sc.map, emissiveMap: sc.glow, emissive: 0x7a50a0, emissiveIntensity: 0.1, roughness: 0.5, clearcoat: 0.9, clearcoatRoughness: 0.12, normalMap: flesh.normalMap, normalScale: new THREE.Vector2(0.4, 0.4), sheen: 0.4, sheenColor: new THREE.Color(0xffd0c0) });
  const sclera = new THREE.Mesh(new THREE.SphereGeometry(Rr, low ? 64 : 128, low ? 40 : 80), scleraMat); sclera.castShadow = false; sclera.receiveShadow = true; ball.add(sclera); parts.sclera = sclera;
  // iris cap (dome with a slight bulge) + pupil
  const thI = 0.43, irisGeo = new THREE.SphereGeometry(Rr * 1.003, 128, 24, 0, TAU, 0, thI); irisGeo.rotateX(Math.PI / 2);
  { const p = irisGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rad = Math.hypot(x, y), f = Math.min(1, rad / (Rr * Math.sin(thI))), k = 1 + (0.045 * (1 - f * f)); p.setXYZ(i, x * 1, y * 1, z * k); } irisGeo.computeVertexNormals(); }
  const irisTex = irisTexture();
  const irisMat = new THREE.MeshPhysicalMaterial({ map: irisTex, emissiveMap: irisTex, emissive: 0xffb050, emissiveIntensity: 0.22, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.08 });
  const iris = new THREE.Mesh(irisGeo, irisMat); ball.add(iris); parts.iris = iris;
  const pupil = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: radialAlpha(0.8), transparent: true, depthWrite: false })); pupil.position.z = Rr * 1.003 * 1.045 + 0.4; ball.add(pupil); parts.pupil = pupil;
  const pupilRim = new THREE.Mesh(new THREE.RingGeometry(0.97, 1.28, 64), new THREE.MeshBasicMaterial({ color: 0x1a0d04, transparent: true, opacity: 0.55, depthWrite: false })); pupilRim.position.z = pupil.position.z - 0.2; ball.add(pupilRim);
  // wet cornea shell
  const cornea = new THREE.Mesh(new THREE.SphereGeometry(Rr * 1.06, 96, 64), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false })); ball.add(cornea); parts.cornea = cornea;

  // ---- storm-cloud eyelids
  const cloudTex = cloudTexture(); cloudTex.wrapS = cloudTex.wrapT = THREE.RepeatWrapping; cloudTex.repeat.set(3, 2); cloudTex.needsUpdate = true;
  const cloudMat = new THREE.MeshStandardMaterial({ map: cloudTex, bumpMap: cloudTex, bumpScale: 2.5, color: 0x8a8c9c, roughness: 1, metalness: 0, side: THREE.DoubleSide, emissive: 0x120a22, emissiveIntensity: 0.5 });
  const cloudMatLow = new THREE.MeshStandardMaterial({ map: cloudTex, color: 0x4c5270, roughness: 1, emissive: 0x120a22, emissiveIntensity: 0.6 });
  function lidGeo(sign, Rl, lonMax, latOpen, seed) {
    const nL = low ? 56 : 110, nT = low ? 18 : 34, pos = [], idx = [], uv = [];
    for (let i = 0; i <= nL; i++) {
      const u = i / nL, lon = lerp(-lonMax, lonMax, u), e = Math.pow(Math.max(0, 1 - Math.pow(lon / lonMax, 2)), 0.85) * latOpen;
      for (let j = 0; j <= nT; j++) {
        const v = j / nT, lat = sign * lerp(e, 1.5, v), puff = (fbm(lon * 3.2 + seed, lat * 3.0, seed, 4) - 0.5) * 2, lip = Math.exp(-Math.pow(v * 7, 2));
        const rr = Rl + 7 * puff + lip * (9 + 10 * fbm(lon * 7, v * 2, seed + 3, 3)) + v * 12 * (fbm(lon * 2, lat * 2, seed + 7, 3));
        pos.push(rr * Math.cos(lat) * Math.sin(lon), rr * Math.sin(lat), rr * Math.cos(lat) * Math.cos(lon)); uv.push(u * 1.6, v * 2.6);
      }
    }
    for (let i = 0; i < nL; i++) for (let j = 0; j < nT; j++) { const a = i * (nT + 1) + j, b = a + 1, c = a + nT + 1, d = c + 1; if (sign > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // indexed (welded) lumps so the displacement stays closed and the normals are smooth (a plain Icosahedron is non-indexed = flat facets + cracks)
  const lumpGeos = [0, 1, 2].map((i) => { const ico = new THREE.IcosahedronGeometry(1, low ? 3 : 4); ico.deleteAttribute('normal'); ico.deleteAttribute('uv');
    const g = displace(displace(mergeVertices(ico, 1e-4), 0.2, 1.5, 11 + i * 5), 0.05, 4.5, 31 + i), pp = g.attributes.position, nn = g.attributes.normal, col = new Float32Array(pp.count * 3);
    for (let k = 0; k < pp.count; k++) {          // triplanar vertex shading (no UV stretching): darker pockets, lit tops
      const x = pp.getX(k), y = pp.getY(k), z = pp.getZ(k), ax = Math.abs(nn.getX(k)), ay = Math.abs(nn.getY(k)), az = Math.abs(nn.getZ(k)), sm = ax + ay + az + 1e-6, sd = 7 + i;
      const f = (fbm(y * 3 + sd, z * 3, sd, 4) * ax + fbm(x * 3 + sd, z * 3, sd + 2, 4) * ay + fbm(x * 3 + sd, y * 3, sd + 4, 4) * az) / sm, v = clamp(0.6 + (f - 0.5) * 3.2 + 0.28 * y, 0.15, 1.1);
      col[k * 3] = v; col[k * 3 + 1] = v; col[k * 3 + 2] = v * 1.04;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; });
  const lumpMat = cloudMat.clone(); lumpMat.bumpScale = 0.7; lumpMat.map = cloudTex;
  const lumpMatV = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x686a80, roughness: 1, metalness: 0, emissive: 0x120a22, emissiveIntensity: 0.5 });
  const puffMat = new THREE.SpriteMaterial({ map: puffTex(), color: 0x3c4058, transparent: true, opacity: 0.5, depthWrite: false });
  function mkLid(sign, Rl, lonMax, latOpen, seed) {
    const pivot = new THREE.Group(); ball.parent.add(pivot);
    const shell = new THREE.Mesh(lidGeo(sign, Rl, lonMax, latOpen, seed), lumpMat); shell.castShadow = false; pivot.add(shell);
    // billowing lumps along the lip and above it
    const nL = low ? 22 : 44, rr = rng(seed * 3 + 1);
    for (let i = 0; i < nL; i++) {
      const u = (i + 0.5) / nL, lon = lerp(-lonMax, lonMax, u), e = Math.pow(Math.max(0, 1 - Math.pow(lon / lonMax, 2)), 0.85) * latOpen, row = i % 3 === 0 ? 1 : 0;
      const lat = sign * (e + 0.03 + row * 0.2 + rr() * 0.06), R2 = Rl + 12 + row * 16, m = new THREE.Mesh(lumpGeos[i % 3], lumpMatV);
      m.position.set(R2 * Math.cos(lat) * Math.sin(lon), R2 * Math.sin(lat), R2 * Math.cos(lat) * Math.cos(lon)); const s = (12 + rr() * 15) * (row ? 1.5 : 1); m.scale.set(s * (1 + rr() * 0.8), s * (0.7 + rr() * 0.5), s * (1 + rr() * 0.5)); m.rotation.set(rr() * 6, rr() * 6, rr() * 6); pivot.add(m);
    }
    // soft puffs to melt the seams and give the lid its wispy skirt
    const nP = low ? 14 : 34; for (let i = 0; i < nP; i++) { const lon = lerp(-lonMax * 1.05, lonMax * 1.05, rr()), e = Math.pow(Math.max(0, 1 - Math.pow(lon / lonMax, 2)), 0.85) * latOpen, lat = sign * (e + rr() * 0.5), R2 = Rl + 14 + rr() * 22;
      const sp = new THREE.Sprite(puffMat); sp.position.set(R2 * Math.cos(lat) * Math.sin(lon), R2 * Math.sin(lat), R2 * Math.cos(lat) * Math.cos(lon)); sp.scale.setScalar(50 + rr() * 80); pivot.add(sp); }
    return { pivot, latOpen };
  }
  const upper = mkLid(1, Rr * 1.1, 1.22, 0.78, 3), lower = mkLid(-1, Rr * 1.09, 1.22, 0.5, 8);
  parts.upperLid = upper.pivot; parts.lowerLid = lower.pivot;

  // ---- lightning veins in the clouds
  const boltMat = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const nB = low ? 8 : 16, bolts = [];
  for (let i = 0; i < nB; i++) {
    const lid = i % 2 ? lower : upper, sg = i % 2 ? -1 : 1, lon0 = (r() - 0.5) * 2.0, lat0 = sg * (lid.latOpen * 0.5 + 0.1 + r() * 0.5), pts = [];
    let lon = lon0, lat = lat0, a = r() * TAU;
    for (let k = 0; k < 14; k++) { lon += Math.cos(a) * 0.045; lat += Math.sin(a) * 0.045; a += (r() - 0.5) * 1.7; const Rb = Rr * 1.1 + 24 + r() * 12; pts.push([Rb * Math.cos(lat) * Math.sin(lon), Rb * Math.sin(lat), Rb * Math.cos(lat) * Math.cos(lon)]); }
    const m = new THREE.Mesh(taperTube(pts, 1.1 + r() * 1.2, 0.4, 28, 5), boltMat(i % 3 ? 0xcfd8ff : 0xe8c8ff)); lid.pivot.add(m);
    bolts.push({ m, f: 0.45 + r() * 1.3, ph: r() * 60, k: 0.5 + r() * 1.5 });
  }
  parts.bolts = bolts.map((b) => b.m);
  const flashes = [];
  for (let i = 0; i < 3; i++) { const L = new THREE.PointLight(i ? 0xb8a0ff : 0xcfe0ff, 0, 700, 2); L.position.set((i - 1) * 90, i === 1 ? -50 : 70, Rr * 1.4); root.add(L); flashes.push(L); }
  const frontLight = new THREE.PointLight(0xe4e4f0, 150000, 900, 2); frontLight.position.set(0, 30, Rr * 3.2); root.add(frontLight);

  // ---- surrounding storm bank (soft sprites far behind and around)
  const storm = new THREE.Group(); root.add(storm); parts.storm = storm;
  const nS = low ? 40 : 90, sr = rng(77);
  for (let i = 0; i < nS; i++) {
    const a = sr() * TAU, rad = Rr * (1.6 + sr() * 2.8), z = -Rr * (0.2 + sr() * 1.6), tone = sr();
    const m = new THREE.SpriteMaterial({ map: puffTex(), color: new THREE.Color().setRGB(0.12 + tone * 0.16, 0.12 + tone * 0.14, 0.2 + tone * 0.2), transparent: true, opacity: 0.5 + sr() * 0.3, depthWrite: false, fog: false });
    const s = new THREE.Sprite(m); s.position.set(Math.cos(a) * rad, Math.sin(a) * rad, z); s.scale.setScalar(Rr * (1.2 + sr() * 2.2)); storm.add(s);
  }
  upd.push((t) => { storm.rotation.z = t * 0.012; });

  // ---- the beam
  const beamG = new THREE.Group(); beamG.position.z = Rr * 1.05; ball.add(beamG); parts.beam = beamG;
  const L = o.beamLength, beamMats = [];
  const beamMat = (k) => { const m = new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(0xcfe6ff) }, uK: { value: k }, uT: { value: 0 }, uL: { value: L } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vU; varying vec3 vP; void main(){ vU = position.z; vP = position; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 uC; uniform float uK, uT, uL; varying vec3 vN; varying vec3 vV; varying float vU; varying vec3 vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
      float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x), mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x), f.y), mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x), mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x), f.y), f.z); }
      void main(){ float u = clamp(vU / uL, 0.0, 1.0); float edge = pow(abs(dot(vN, vV)), 1.6); float a = edge * (0.25 + 0.75 * smoothstep(0.0, 0.25, u)) * (1.0 - 0.35 * u);
        float streak = 0.65 + 0.7 * vn(vec3(atan(vP.y, vP.x) * 6.0, vU * 0.02 - uT * 0.35, 3.0)); a *= streak * uK * (1.0 - smoothstep(0.86, 1.0, u)); gl_FragColor = vec4(uC * a, a); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); beamMats.push(m); return m; };
  const mkCone = (r0, r1, k) => { const g = new THREE.CylinderGeometry(r1, r0, L, 48, 12, true); g.translate(0, L / 2, 0); g.rotateX(Math.PI / 2); const m = new THREE.Mesh(g, beamMat(k)); m.renderOrder = 4; m.frustumCulled = false; beamG.add(m); return m; };
  const rEnd = L * 0.105 * (o.beamWidth ?? 1); mkCone(2, rEnd, 1.0); mkCone(1, rEnd * 0.5, 1.4); mkCone(3, rEnd * 1.5, 0.35);
  // motes rising inside the beam (toward the eye)
  const nM = low ? 240 : 700, mg = new THREE.BufferGeometry(), seed = new Float32Array(nM * 3), mr = rng(31); for (let i = 0; i < nM * 3; i++) seed[i] = mr();
  mg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(nM * 3), 3)); mg.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 3)); mg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, L / 2), L);
  const moteMat = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uL: { value: L }, uR: { value: rEnd }, uK: { value: 0 }, uC: { value: new THREE.Color(0xdff0ff) } },
    vertexShader: `attribute vec3 seed; uniform float uT, uL, uR; varying float vA; void main(){ float u = 1.0 - fract(seed.x + uT * (0.012 + seed.y * 0.02)); float rad = (2.0 + (uR - 2.0) * u) * 0.9 * sqrt(seed.z); float an = seed.y * 6.2831 + uT * 0.25 * (seed.x - 0.5);
      vec3 p = vec3(cos(an) * rad, sin(an) * rad, u * uL); vec4 mv = modelViewMatrix * vec4(p, 1.0); vA = smoothstep(0.0, 0.1, u) * smoothstep(1.0, 0.85, u); gl_PointSize = clamp(900.0 / max(1.0, -mv.z) * (0.6 + seed.x), 1.5, 5.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'uniform vec3 uC; uniform float uK; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(d)) * vA * uK; gl_FragColor = vec4(uC * a, a); }',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const motes = new THREE.Points(mg, moteMat); motes.frustumCulled = false; beamG.add(motes);
  const beamLight = new THREE.SpotLight(0xcfe6ff, 0, L * 1.3, Math.atan(rEnd / L) * 1.1, 0.5, 2); beamLight.position.set(0, 0, 4); const bt = new THREE.Object3D(); bt.position.set(0, 0, L); beamG.add(bt, beamLight); beamLight.target = bt; parts.beamLight = beamLight;

  // ---- state / pose
  const S = { dilate: o.dilate, blink: o.blink, lid: 0, beam: o.beam, lookX: 0, lookY: 0, flash: 1 };
  function applyLook(x, y) { ball.rotation.set(-y, x, 0, 'YXZ'); }
  function pose(p = {}) {
    Object.assign(S, { dilate: o.dilate, blink: 0, lid: 0, beam: o.beam, lookX: 0, lookY: 0, flash: 1 }, p);
    applyLook(S.lookX, S.lookY); S.dirty = true;
  }
  const _v = new THREE.Vector3();
  function track(target, limit = 0.55) {
    root.updateMatrixWorld(true); _v.copy(target); root.worldToLocal(_v); _v.sub(ball.position).normalize();
    const yaw = clamp(Math.atan2(_v.x, _v.z), -limit, limit), pitch = clamp(-Math.asin(clamp(_v.y, -1, 1)), -limit * 0.8, limit * 0.8);
    S.lookX = yaw; S.lookY = -pitch; applyLook(yaw, -pitch);
  }
  function update(t, cam) {
    const pr = lerp(Rr * 0.05, Rr * 0.28, clamp(S.dilate, 0, 1)); pupil.scale.setScalar(pr); pupilRim.scale.setScalar(pr);
    // lids: blink closes both; lid>0 droops the upper lid, lid<0 retracts it
    const b = clamp(S.blink, 0, 1), up = (S.lid * 0.9 + b * (1 - S.lid * 0.9)) , cl = Math.max(b, S.lid * 0.35);
    upper.pivot.rotation.x = clamp(up, -0.4, 1) * (upper.latOpen + 0.08); lower.pivot.rotation.x = -clamp(cl, 0, 1) * (lower.latOpen + 0.08);
    // lightning
    let flashSum = 0;
    for (const bo of bolts) { const w = Math.max(0, Math.sin(t * bo.f * 2.2 + bo.ph)), e = Math.pow(w, 26) * bo.k * S.flash * 3 + 0.12; bo.m.material.opacity = Math.min(1, e); flashSum += e; }
    flashes.forEach((L, i) => { const w = Math.pow(Math.max(0, Math.sin(t * (0.9 + i * 0.37) * 2.2 + i * 17)), 30); L.intensity = S.flash * (w * 9e4 + 1.2e3); });
    scleraMat.emissiveIntensity = 0.06 + 0.05 * Math.min(4, flashSum * 0.2) * S.flash;
    irisMat.emissiveIntensity = 0.2 + 0.05 * Math.sin(t * 0.7);
    // beam
    const k = clamp(S.beam, 0, 1); beamG.visible = k > 0.004; beamMats.forEach((m, i) => { m.uniforms.uK.value = k * 2.2 * (1 + 0.04 * Math.sin(t * 9 + i)); m.uniforms.uT.value = t; });
    moteMat.uniforms.uT.value = t; moteMat.uniforms.uK.value = k; beamLight.intensity = k * 600000 * (0.96 + 0.04 * Math.sin(t * 11));
    for (const u of upd) u(t);
  }
  const rig = { root, parts, pose, update, track, heightM: Rr * 3, beamLength: L };
  pose(EYE_POSES.idle(0)); update(0);
  return rig;
}

const sin = Math.sin;
const blinkAt = (t, t0 = 3.2, period = 7.1, dur = 0.34) => { const u = (((t - t0) % period) + period) % period; return u < dur ? Math.sin(Math.PI * u / dur) : 0; };
export const EYE_POSES = {
  idle: (t = 0) => ({ dilate: 0.42 + 0.12 * sin(t * 0.7), blink: blinkAt(t), lookX: 0.12 * sin(t * 0.21), lookY: 0.05 * sin(t * 0.33 + 1), beam: 0, lid: 0.06 }),
  walk: (t = 0) => ({ dilate: 0.4, blink: blinkAt(t, 5), lookX: 0.45 * sin(t * 0.55), lookY: 0.1 * sin(t * 0.9), beam: 0, lid: 0.04 }),
  loom: (t = 0) => ({ dilate: 0.9 + 0.05 * sin(t * 3), blink: blinkAt(t, 9, 11), lookX: 0.03 * sin(t), lookY: 0.04, beam: 0.15, lid: -0.15, flash: 1.6 }),
  reach: (t = 0, k = 1) => ({ dilate: lerp(0.5, 0.18, k), blink: 0, lookX: 0.02, lookY: 0.0, beam: k * (0.7 + 0.1 * sin(t * 3)), lid: 0.1 * k, flash: 1.3 }),
  grab: (t = 0) => ({ dilate: 0.06 + 0.03 * sin(t * 5), blink: 0, lookX: 0, lookY: 0, beam: 1, lid: 0.25, flash: 2.2 }),
  blink: (t = 0, t0 = 0.3) => ({ dilate: 0.5, blink: clamp(sin(Math.PI * clamp((t - t0) / 0.45, 0, 1)), 0, 1), beam: 0 }),
  stare: (t = 0) => ({ dilate: 0.7, blink: 0, lookX: 0, lookY: 0, beam: 0, lid: -0.1, flash: 0.8 }),
};
