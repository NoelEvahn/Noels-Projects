// Post pass for the "in this world" look: bloom (glowing eyes, lamps), colour grade, vignette, film grain, chromatic aberration.
// Deterministic: grain is seeded from the time t. Usage: const post = makePost(renderer, W, H); post.render(scene, cam, opts, t)
// opts: { bloom: 0.9, bloomRadius: 0.55, threshold: 0.82, exposure: 1.0, contrast: 1.08, saturation: 0.92, tint: [r,g,b] multiplier,
//         lift: [r,g,b] added to shadows, vignette: 0.45, grain: 0.05, ca: 0.0025, off: false }
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const POST_DEFAULTS = { bloom: 0.85, bloomRadius: 0.55, threshold: 0.85, contrast: 1.08, saturation: 0.92, tint: [1, 1, 1], lift: [0.0, 0.004, 0.012], vignette: 0.45, grain: 0.045, ca: 0.0022 };

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uContrast: { value: 1 }, uSat: { value: 1 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uLift: { value: new THREE.Vector3() },
    uVig: { value: 0.4 }, uGrain: { value: 0.04 }, uCA: { value: 0.002 }, uSeed: { value: 0 }, uAspect: { value: 0.5625 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uContrast, uSat, uVig, uGrain, uCA, uSeed, uAspect; uniform vec3 uTint, uLift; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uSeed) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5; float r = length(d * vec2(uAspect, 1.0));
      vec2 off = d * uCA * (0.4 + r * 2.0);
      vec3 c = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      c = c * uTint;                                          // linear-space grade (before OutputPass tone maps)
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSat);
      c = (c - 0.18) * uContrast + 0.18; c = max(c, 0.0);
      c += uLift * (1.0 - smoothstep(0.0, 0.25, l));
      c *= 1.0 - uVig * smoothstep(0.25, 0.85, r);
      c += (h(vUv * 1013.0) - 0.5) * uGrain * (0.35 + l);
      gl_FragColor = vec4(c, 1.0);
    }`,
};


// Soft round bloom: bright-pass at 1/2 res, then separable 13-tap gaussian at 1/4, 1/8, 1/16 res, summed back.
// (UnrealBloomPass gave blocky rectangular halos under the software renderer.)
class SoftBloomPass extends Pass {
  constructor(W, H) {
    super(); this.strength = 0.8; this.radius = 0.5; this.threshold = 0.85;
    const mk = (w, h) => new THREE.WebGLRenderTarget(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.bright = mk(W / 2, H / 2);
    this.levels = [4, 8, 16].map((d) => ({ a: mk(W / d, H / d), b: mk(W / d, H / d) }));
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    this.brightM = new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, uTh: { value: 0.85 } }, vertexShader: vs,
      fragmentShader: 'uniform sampler2D tDiffuse; uniform float uTh; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(uTh, uTh + 0.35, l), 1.0); }' });
    this.blurM = new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2() } }, vertexShader: vs,
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uDir; varying vec2 vUv;
        void main(){ float w[7]; w[0]=0.1964825501511404; w[1]=0.2969069646728344; w[2]=0.09447039785044732; w[3]=0.010381362401148057; w[4]=0.0; w[5]=0.0; w[6]=0.0;
          vec3 c = texture2D(tDiffuse, vUv).rgb * w[0];
          vec2 o1 = uDir * 1.411764705882353, o2 = uDir * 3.2941176470588234, o3 = uDir * 5.176470588235294;
          c += (texture2D(tDiffuse, vUv + o1).rgb + texture2D(tDiffuse, vUv - o1).rgb) * w[1];
          c += (texture2D(tDiffuse, vUv + o2).rgb + texture2D(tDiffuse, vUv - o2).rgb) * w[2];
          c += (texture2D(tDiffuse, vUv + o3).rgb + texture2D(tDiffuse, vUv - o3).rgb) * w[3];
          gl_FragColor = vec4(c, 1.0); }` });
    this.addM = new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, t1: { value: null }, t2: { value: null }, t3: { value: null }, uK: { value: 1 }, uR: { value: 0.5 } }, vertexShader: vs,
      fragmentShader: 'uniform sampler2D tDiffuse, t1, t2, t3; uniform float uK, uR; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; vec3 b = texture2D(t1, vUv).rgb * (1.0 - uR * 0.5) + texture2D(t2, vUv).rgb * (0.6 + uR * 0.4) + texture2D(t3, vUv).rgb * (0.3 + uR * 0.9); gl_FragColor = vec4(c + b * uK * 0.6, 1.0); }' });
    this.copyM = new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null } }, vertexShader: vs, fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tDiffuse, vUv); }' });
    this.q = new FullScreenQuad(null);
  }
  draw(m, target, r) { this.q.material = m; r.setRenderTarget(target); this.q.render(r); }
  render(r, writeBuffer, readBuffer) {
    this.brightM.uniforms.tDiffuse.value = readBuffer.texture; this.brightM.uniforms.uTh.value = this.threshold; this.draw(this.brightM, this.bright, r);
    let src = this.bright;
    for (const L of this.levels) {
      this.copyM.uniforms.tDiffuse.value = src.texture; this.draw(this.copyM, L.a, r);
      for (let k = 0; k < 2; k++) {
        this.blurM.uniforms.tDiffuse.value = L.a.texture; this.blurM.uniforms.uDir.value.set(1 / L.a.width, 0); this.draw(this.blurM, L.b, r);
        this.blurM.uniforms.tDiffuse.value = L.b.texture; this.blurM.uniforms.uDir.value.set(0, 1 / L.a.height); this.draw(this.blurM, L.a, r);
      }
      src = L.a;
    }
    const u = this.addM.uniforms; u.tDiffuse.value = readBuffer.texture; u.t1.value = this.levels[0].a.texture; u.t2.value = this.levels[1].a.texture; u.t3.value = this.levels[2].a.texture; u.uK.value = this.strength; u.uR.value = this.radius;
    this.draw(this.addM, this.renderToScreen ? null : writeBuffer, r);
  }
}

export function makePost(renderer, W, H) {
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(1); composer.setSize(W, H);
  const rp = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
  const clampPass = new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: GradeShader.vertexShader,
    fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float m = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(m > 3.0 ? c * (3.0 / m) : c, 1.0); }' });   // HDR clamp: stops blocky bloom on very hot pixels
  const bloom = new SoftBloomPass(W, H);
  const grade = new ShaderPass(GradeShader);
  composer.addPass(rp); composer.addPass(clampPass); composer.addPass(bloom); composer.addPass(grade); composer.addPass(new OutputPass());
  return {
    composer,
    render(scene, cam, opts = {}, t = 0) {
      const o = { ...POST_DEFAULTS, ...opts };
      if (o.off) { renderer.setRenderTarget(null); renderer.render(scene, cam); return; }
      rp.scene = scene; rp.camera = cam;
      bloom.strength = o.bloom; bloom.radius = o.bloomRadius; bloom.threshold = o.threshold; bloom.enabled = o.bloom > 0;
      const u = grade.uniforms;
      u.uContrast.value = o.contrast; u.uSat.value = o.saturation; u.uTint.value.set(...o.tint); u.uLift.value.set(...o.lift);
      u.uVig.value = o.vignette; u.uGrain.value = o.grain; u.uCA.value = o.ca; u.uSeed.value = (Math.floor(t * 30) % 997) * 0.731; u.uAspect.value = W / H;
      composer.render();
    },
  };
}
