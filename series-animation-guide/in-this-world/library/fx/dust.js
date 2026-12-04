// Dust motes drifting in a box; they glow brighter inside an optional beam (cone: origin, dir, angle rad, length).
//   const d = dustMotes({ center:[x,y,z], box:[4,2.5,4], count:240, beam:{ origin:[..], dir:[..], angle:0.35, length:6 }, color:0xdfe8ff });  scene.add(d);  d.userData.update(t)
import * as THREE from 'three';
import { rng } from '/lib/util.js';
export function dustMotes(o = {}) {
  const { center = [0, 1.5, 0], box = [4, 2.5, 4], count = 240, size = 0.022, color = 0xdce6ff, base = 0.18, beamGain = 1.2, seed = 4, beam = null } = o;
  const r = rng(seed), geo = new THREE.BufferGeometry(), p = new Float32Array(count * 3), s = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { p[i * 3] = r(); p[i * 3 + 1] = r(); p[i * 3 + 2] = r(); s[i * 4] = r(); s[i * 4 + 1] = r(); s[i * 4 + 2] = r(); s[i * 4 + 3] = r(); }
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('aS', new THREE.BufferAttribute(s, 4));
  const bo = beam ? new THREE.Vector3(...beam.origin) : new THREE.Vector3(), bd = beam ? new THREE.Vector3(...beam.dir).normalize() : new THREE.Vector3(0, -1, 0);
  const U = { uT: { value: 0 }, uC: { value: new THREE.Vector3(...center) }, uB: { value: new THREE.Vector3(...box) }, uSize: { value: size }, uVH: { value: 1200 }, uCol: { value: new THREE.Color(color) }, uBase: { value: base }, uGain: { value: beamGain },
    uBO: { value: bo }, uBD: { value: bd }, uTan: { value: Math.tan(beam?.angle ?? 0.3) }, uBL: { value: beam?.length ?? 6 }, uHasBeam: { value: beam ? 1 : 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute vec4 aS; uniform float uT, uSize, uVH, uBase, uGain, uTan, uBL, uHasBeam; uniform vec3 uC, uB, uBO, uBD; varying float vA;
      void main(){ vec3 q = position + vec3(sin(uT * 0.21 * (0.5 + aS.x) + aS.w * 20.0) * 0.06, -uT * 0.012 * (0.4 + aS.y) + sin(uT * 0.33 + aS.z * 9.0) * 0.04, cos(uT * 0.17 * (0.5 + aS.z) + aS.x * 20.0) * 0.06);
        q = fract(q); vec3 w = uC + (q - 0.5) * uB; vec4 mv = viewMatrix * vec4(w, 1.0);
        float inside = 0.0; if (uHasBeam > 0.5) { vec3 d = w - uBO; float al = dot(d, uBD); float rad = length(d - uBD * al); float R = max(0.05, al * uTan); inside = step(0.0, al) * (1.0 - smoothstep(R * 0.55, R, rad)) * (1.0 - smoothstep(uBL * 0.6, uBL, al)); }
        float tw = 0.55 + 0.45 * sin(uT * (0.8 + aS.x * 2.0) + aS.y * 40.0); vA = (uBase * (0.4 + aS.z) + uGain * inside) * tw;
        gl_PointSize = uSize * (0.6 + aS.w) * uVH * 0.9 / max(0.3, -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uCol; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.0, 1.0, d)) * vA; gl_FragColor = vec4(uCol * a, a); }` });
  const pts = new THREE.Points(geo, m); pts.frustumCulled = false; pts.renderOrder = 7;
  const v2 = new THREE.Vector2(); pts.onBeforeRender = (rd) => { rd.getSize(v2); U.uVH.value = v2.y; };
  pts.userData.update = (t) => { U.uT.value = t; }; pts.userData.update(0.6); return pts;
}
