// Moths circling a lamp: soft pale points on erratic closed-form orbits with wing-flutter flicker. Add as a child of the lamp head.
//   const m = moths({ count:9, radius:0.45 }); lampHead.add(m);  m.userData.update(t)
import * as THREE from 'three';
import { rng } from '/lib/util.js';
export function moths(o = {}) {
  const { count = 9, radius = 0.45, size = 0.05, color = 0xfff0d0, seed = 12, speed = 1 } = o;
  const r = rng(seed), geo = new THREE.BufferGeometry(), s = new Float32Array(count * 4), pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { s[i * 4] = r(); s[i * 4 + 1] = r(); s[i * 4 + 2] = r(); s[i * 4 + 3] = r(); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aS', new THREE.BufferAttribute(s, 4));
  const U = { uT: { value: 0 }, uR: { value: radius }, uSize: { value: size }, uVH: { value: 1200 }, uCol: { value: new THREE.Color(color) }, uSp: { value: speed } };
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute vec4 aS; uniform float uT, uR, uSize, uVH, uSp; varying float vA;
      void main(){ float t = uT * uSp; float a = t * (1.2 + aS.x * 1.6) + aS.y * 6.28 + sin(t * 0.7 + aS.z * 9.0) * 1.5; float rr = uR * (0.35 + 0.65 * aS.z) * (0.7 + 0.3 * sin(t * 0.9 + aS.w * 20.0));
        vec3 p = vec3(cos(a) * rr, sin(t * (1.4 + aS.y) + aS.x * 20.0) * uR * 0.45 + sin(t * 3.1 + aS.w * 9.0) * 0.04, sin(a * 1.0) * rr * (0.6 + 0.4 * aS.w));
        vec4 mv = modelViewMatrix * vec4(p, 1.0); float fl = 0.35 + 0.65 * abs(sin(t * (18.0 + aS.x * 16.0) + aS.y * 30.0)); vA = fl;
        gl_PointSize = uSize * (0.7 + 0.6 * aS.w) * uVH * 0.9 / max(0.2, -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uCol; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float a = (1.0 - smoothstep(0.0, 0.5, length(d * vec2(1.0, 2.2)))) * vA; gl_FragColor = vec4(uCol * a * 1.4, a); }` });
  const pts = new THREE.Points(geo, m); pts.frustumCulled = false; pts.renderOrder = 7;
  const v2 = new THREE.Vector2(); pts.onBeforeRender = (rd) => { rd.getSize(v2); U.uVH.value = v2.y; };
  pts.userData.update = (t) => { U.uT.value = t; }; pts.userData.update(0.6); return pts;
}
