// Rain: instanced camera-facing streaks in a volume that follows the camera (world-locked, wraps), plus puddle ripples and splashes on the ground.
//   const r = rain({ area:[26,26], height:14, count:2600, speed:15, wind:[1.6,0.3], ripples:{ rect:[x0,z0,x1,z1], y:0, count:260 } });  scene.add(r);  every frame: r.userData.update(t, camera)
// Pure function of t (no state). `intensity` 0..1 scales how many streaks are visible (drizzle -> downpour) via r.userData.setIntensity(k).
import * as THREE from 'three';
import { rng } from '/lib/util.js';
export function rain(o = {}) {
  const { area = [26, 26], height = 14, count = 2600, speed = 15, wind = [1.6, 0.3], length = 0.7, width = 0.014, color = 0xb4c8ee, opacity = 0.4, seed = 3, intensity = 1, ripples = null } = o;
  const g = new THREE.Group(), r = rng(seed);
  // ---- streaks
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const sd = new Float32Array(count * 4); for (let i = 0; i < count; i++) { sd[i * 4] = r(); sd[i * 4 + 1] = r(); sd[i * 4 + 2] = r(); sd[i * 4 + 3] = r(); }
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(sd, 4)); geo.instanceCount = count;
  const U = { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uArea: { value: new THREE.Vector2(...area) }, uH: { value: height }, uSpeed: { value: speed }, uWind: { value: new THREE.Vector2(...wind) }, uLen: { value: length }, uW: { value: width }, uColor: { value: new THREE.Color(color) }, uOp: { value: opacity }, uInt: { value: intensity }, uBase: { value: o.ground ?? 0 },
    uLP: { value: (o.lamps ?? []).slice(0, 2).map((l) => new THREE.Vector3(...l.pos)).concat([new THREE.Vector3(0, -99, 0), new THREE.Vector3(0, -99, 0)]).slice(0, 2) }, uLC: { value: new THREE.Color(o.lamps?.[0]?.color ?? 0xffc890) }, uLR: { value: o.lamps?.[0]?.radius ?? 3.2 } };
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aSeed; uniform float uT, uH, uSpeed, uLen, uW, uInt, uBase, uLR; uniform vec3 uCam, uLP[2]; uniform vec2 uArea, uWind; varying float vA; varying float vY; varying float vN;
      void main(){ float sp = uSpeed * (0.85 + 0.3 * aSeed.w); float y = mod(aSeed.y * uH - uT * sp, uH);
        vec2 q = fract(aSeed.xz - uCam.xz / uArea + uWind * uT / uArea * (0.9 + 0.2 * aSeed.w)); vec2 xz = uCam.xz + (q - 0.5) * uArea;
        vec3 c = vec3(xz.x, uBase + y, xz.y); vec3 d = normalize(vec3(uWind.x, -sp, uWind.y));
        vec3 v = normalize(cameraPosition - c); vec3 rt = normalize(cross(d, v)); float L = uLen * (0.7 + 0.6 * aSeed.w);
        vec3 p = c + d * (position.y * L) + rt * (position.x * uW * (0.7 + 0.6 * aSeed.z));
        float dist = length(cameraPosition - c); float show = step(aSeed.x * 0.999, uInt);
        vN = clamp(smoothstep(uLR, 0.0, length(c - uLP[0])) + smoothstep(uLR, 0.0, length(c - uLP[1])), 0.0, 1.0); vA = (1.0 - smoothstep(10.0, uArea.x * 0.5, dist)) * smoothstep(0.6, 2.0, dist) * show * smoothstep(0.0, 0.1, y / uH) * (0.5 + 0.5 * aSeed.z); vY = uv.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform vec3 uColor, uLC; uniform float uOp; varying float vA; varying float vY; varying float vN; void main(){ float a = vA * uOp * smoothstep(0.0, 0.5, vY) * (1.0 - 0.2 * vY) * (1.0 + 2.2 * vN); gl_FragColor = vec4(mix(uColor, uLC, vN) * a, a); }` });
  const streaks = new THREE.Mesh(geo, m); streaks.frustumCulled = false; streaks.renderOrder = 6; g.add(streaks);
  // ---- ripples + splashes on the ground
  let rip = null, RU = null;
  if (ripples) {
    const [x0, z0, x1, z1] = ripples.rect ?? [-10, -10, 10, 10], n = ripples.count ?? 220, y = ripples.y ?? 0.012, rr = rng(seed + 41);
    const gg = new THREE.InstancedBufferGeometry(); const pl = new THREE.PlaneGeometry(1, 1); pl.rotateX(-Math.PI / 2);
    gg.index = pl.index; gg.setAttribute('position', pl.attributes.position); gg.setAttribute('uv', pl.attributes.uv);
    const d = new Float32Array(n * 4); for (let i = 0; i < n; i++) { d[i * 4] = x0 + (x1 - x0) * rr(); d[i * 4 + 1] = z0 + (z1 - z0) * rr(); d[i * 4 + 2] = rr(); d[i * 4 + 3] = 0.6 + rr() * 0.8; }
    gg.setAttribute('aP', new THREE.InstancedBufferAttribute(d, 4)); gg.instanceCount = n;
    RU = { uT: { value: 0 }, uY: { value: y }, uInt: { value: intensity }, uCol: { value: new THREE.Color(ripples.color ?? 0xa8bcd8) }, uRate: { value: ripples.rate ?? 1.3 }, uMax: { value: ripples.size ?? 0.42 }, uOp: { value: ripples.opacity ?? 0.55 } };
    rip = new THREE.Mesh(gg, new THREE.ShaderMaterial({ uniforms: RU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: `attribute vec4 aP; uniform float uT, uY, uRate, uMax, uInt; varying vec2 vUv; varying float vK; varying float vS;
        void main(){ float ph = fract(uT * uRate * aP.w + aP.z * 7.0); float seed = floor(uT * uRate * aP.w + aP.z * 7.0); vec2 jit = vec2(fract(sin(seed * 12.9 + aP.z * 78.2) * 4375.5), fract(sin(seed * 39.3 + aP.z * 11.7) * 2375.1)) - 0.5;
          float s = (0.04 + ph * uMax) * 2.0; vec3 p = vec3(aP.x + jit.x * 1.2 + position.x * s, uY, aP.y + jit.y * 1.2 + position.z * s); vUv = uv; vK = (1.0 - ph) * (1.0 - ph); vS = step(aP.z, uInt);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform vec3 uCol; uniform float uOp; varying vec2 vUv; varying float vK; varying float vS; void main(){ float r = length(vUv - 0.5) * 2.0; float ring = smoothstep(0.62, 0.8, r) * (1.0 - smoothstep(0.8, 1.0, r)); float a = ring * vK * vK * vS * uOp; gl_FragColor = vec4(uCol * a, a); }` }));
    rip.frustumCulled = false; rip.renderOrder = 5; g.add(rip);
  }
  g.userData.update = (t, cam) => { U.uT.value = t; if (RU) RU.uT.value = t; if (cam) U.uCam.value.copy(cam.position); };
  g.userData.setIntensity = (k) => { U.uInt.value = k; if (RU) RU.uInt.value = k; };
  g.userData.update(0.6, null);
  return g;
}
