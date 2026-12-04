// Embers / sparks / floating ash: additive points rising from an area with sway, flicker and lifetime. Closed form in t.
//   const e = embers({ area:[1,0.2,1], center:[x,y,z], count:120, height:4, wind:[0.4,0,0], color:0xff7a28, size:0.035 }); scene.add(e); e.userData.update(t)
import * as THREE from 'three';
import { rng } from '/lib/util.js';
export function embers(o = {}) {
  const { area = [1, 0.1, 1], center = [0, 0, 0], count = 120, height = 4, wind = [0.3, 0, 0.1], color = 0xff7a28, color2 = 0xffd070, size = 0.035, speed = 0.8, seed = 8, fall = false } = o;
  const r = rng(seed), geo = new THREE.BufferGeometry(), a = new Float32Array(count * 4), pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { a[i * 4] = r(); a[i * 4 + 1] = r(); a[i * 4 + 2] = r(); a[i * 4 + 3] = r(); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aS', new THREE.BufferAttribute(a, 4));
  const U = { uT: { value: 0 }, uC: { value: new THREE.Vector3(...center) }, uA: { value: new THREE.Vector3(...area) }, uH: { value: height }, uW: { value: new THREE.Vector3(...wind) }, uSize: { value: size }, uVH: { value: 1200 }, uSp: { value: speed * (fall ? -1 : 1) },
    uC1: { value: new THREE.Color(color) }, uC2: { value: new THREE.Color(color2) } };
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute vec4 aS; uniform float uT, uH, uSize, uVH, uSp; uniform vec3 uC, uA, uW; varying float vA; varying float vH;
      void main(){ float life = 2.5 + aS.w * 3.0; float ph = fract(uT / life * (0.5 + aS.z) * 0.8 + aS.x * 7.0); float h = ph * uH * (uSp < 0.0 ? -1.0 : 1.0); float cy = uSp < 0.0 ? uH : 0.0;
        vec3 w = uC + (vec3(aS.x, 0.0, aS.y) - 0.5) * uA + vec3(0.0, cy + h, 0.0) + uW * ph * 2.0;
        w.x += sin(uT * (0.8 + aS.z) + aS.y * 30.0) * 0.18 * ph; w.z += cos(uT * (0.7 + aS.x) + aS.w * 30.0) * 0.18 * ph;
        vec4 mv = viewMatrix * vec4(w, 1.0); float fl = 0.6 + 0.4 * sin(uT * (9.0 + aS.x * 12.0) + aS.y * 50.0); vA = fl * smoothstep(0.0, 0.08, ph) * (1.0 - smoothstep(0.55, 1.0, ph)); vH = ph;
        gl_PointSize = uSize * (1.0 - ph * 0.6) * (0.6 + aS.w) * uVH * 0.9 / max(0.3, -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uC1, uC2; varying float vA; varying float vH; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.1, 1.0, d)) * vA; vec3 c = mix(uC2, uC1, vH); gl_FragColor = vec4(c * a * 2.2, a); }` });
  const pts = new THREE.Points(geo, m); pts.frustumCulled = false; pts.renderOrder = 7;
  const v2 = new THREE.Vector2(); pts.onBeforeRender = (rd) => { rd.getSize(v2); U.uVH.value = v2.y; };
  pts.userData.update = (t) => { U.uT.value = t; }; pts.userData.update(0.6); return pts;
}
