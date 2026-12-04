// flicker(t, opts) -> multiplier around 1 for lamps/bulbs. Deterministic closed form (noise + rare dropouts).
//   rate: noise speed, depth: how far it dips (0..1), drop: chance per slot of a brief blackout, dropRate: slots/s, seed.
//   flickerLight(light, base, opts) -> fn(t) that sets light.intensity = base * flicker(t). Also emissive materials via flickerMat.
import { noise1, hash1 } from './_tex.js';
export function flicker(t, o = {}) {
  const { rate = 9, depth = 0.25, drop = 0.0, dropRate = 5, dropLen = 0.5, seed = 1, sag = 0.0 } = o;
  const n = noise1(t * rate + seed * 13.1, seed) * 0.6 + noise1(t * rate * 2.7 + seed * 5.3, seed + 3) * 0.4;
  let v = 1 - depth * n - sag * (0.5 + 0.5 * Math.sin(t * 0.7 + seed));
  if (drop > 0) { const slot = Math.floor(t * dropRate + seed * 7), f = t * dropRate + seed * 7 - slot; if (hash1(slot, seed + 9) < drop && f < dropLen) v *= 0.05 + 0.35 * noise1(t * 60, seed); }
  return Math.max(0, v);
}
// dying fluorescent / sodium: mostly steady, sometimes stutters hard for a moment
export function stutter(t, o = {}) { const { seed = 1, every = 7, len = 0.9 } = o; const u = (t + seed * 3.7) % every; if (u > len) return 1; const k = u / len; return 0.15 + 0.85 * Math.abs(Math.sin(k * 23 + seed)) * (k > 0.8 ? 1 : (noise1(t * 40, seed) > 0.4 ? 1 : 0.1)); }
export function flickerLight(light, base = 1, o = {}) { const f = (t) => { light.intensity = base * (o.fn ? o.fn(t) : flicker(t, o)); return light.intensity; }; f(0.6); return f; }
export function flickerMat(mat, base = 1, o = {}) { const f = (t) => { mat.emissiveIntensity = base * (o.fn ? o.fn(t) : flicker(t, o)); }; f(0.6); return f; }
