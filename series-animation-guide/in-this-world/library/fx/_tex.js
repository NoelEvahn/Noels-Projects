// fx helpers: tiny cached procedural textures (soft dot, soft puff) + deterministic 1D noise.
import * as THREE from 'three';
let _dot = null, _puff = null;
export function dotTex() {
  if (_dot) return _dot;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.5)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); _dot = new THREE.CanvasTexture(c); return _dot;
}
// soft cloudy puff (breath, steam, smoke): radial falloff times blobby value noise
export function puffTex() {
  if (_puff) return _puff;
  const n = 96, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), img = g.createImageData(n, n);
  const h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vn = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return h(ix, iy) * (1 - u) * (1 - v) + h(ix + 1, iy) * u * (1 - v) + h(ix, iy + 1) * (1 - u) * v + h(ix + 1, iy + 1) * u * v; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = x / n - 0.5, dy = y / n - 0.5, r = Math.hypot(dx, dy) * 2, f = 0.55 * vn(x / 9, y / 9) + 0.3 * vn(x / 4.5, y / 4.5) + 0.15 * vn(x / 2.2, y / 2.2);
    const a = Math.max(0, 1 - r) ** 1.4 * Math.min(1, f * 1.7); const i = (y * n + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = a * 255;
  }
  g.putImageData(img, 0, 0); _puff = new THREE.CanvasTexture(c); return _puff;
}
const hash1 = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453123; return x - Math.floor(x); };
export function noise1(x, s = 0) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash1(i, s) * (1 - u) + hash1(i + 1, s) * u; }
export { hash1 };
