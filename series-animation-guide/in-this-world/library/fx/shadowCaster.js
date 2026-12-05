// shadowCaster: cast a monster silhouette shadow onto a wall (or floor / ceiling / fog). A shadow-casting spotlight shines through an INVISIBLE
// silhouette mesh (no colour, no depth write, but it casts), so the wall shows a pool of light with a dark looming shape in it. Real shadow: it falls
// correctly over furniture, door frames and corners; the silhouette is never visible itself. Violence is never shown, only its shadow.
//   const sc = shadowCaster({ light:[x,y,z], target:[x,y,z] (a point on the wall), kind:'looming', dist:1.6, scale:1, color:0xffc890, intensity:60, angle:0.5, decay:1.6 (lower, e.g. 0.6, evens out light between near objects and the wall) });
//   scene.add(sc.obj);  every frame: sc.update(t)    sc.set({ k: 0..1 approach (shadow grows), reach: 0..1, sway: 0..1, side: -1|1, look })    sc.setKind('reach')
//   kinds: stalk (very tall, thin, long arm reaching sideways toward another shadow; set side -1|1 for the direction), looming (tall, arms hanging, head tilted), reach (one long arm + clawed hand stretches toward the wall), crouch (hunched at a window sill), peer (head and shoulders rising), hand (one giant hand creeping), drag (leaning, pulling something)
//   sc.group = the silhouette (invisible) so you can parent it elsewhere; sc.spot = the SpotLight; sc.pose(t) returns the current params.
import * as THREE from 'three';
const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false });   // invisible to the camera, still casts into the shadow map
function limb(parent, len, w, d = w) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, d), ghost); m.castShadow = true; m.position.y = -len / 2; const piv = new THREE.Group(); piv.add(m); parent.add(piv); return piv; }
function box(parent, w, h, d, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ghost); m.castShadow = true; m.position.set(x, y, z); parent.add(m); return m; }
function figure() {
  // a tall, thin, wrong figure: long tapering body that rises from below the floor line, narrow shoulders, long neck, small tilted head, very long arms, long jointed fingers
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4.4, 8), ghost); col.castShadow = true; col.position.set(0, 0.0, 0); body.add(col);   // body column (runs far below the floor)
  box(body, 0.26, 0.8, 0.14, 0, 2.55, 0);              // chest
  box(body, 0.06, 0.62, 0.06, 0, 3.15, 0);              // neck
  const head = new THREE.Group(); head.position.set(0, 3.42, 0); body.add(head);
  const sk = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), ghost); sk.scale.set(0.78, 1.5, 0.9); sk.castShadow = true; sk.position.y = 0.16; head.add(sk);
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.2, 2.85, 0); body.add(sh);
    const up = limb(sh, 1.7, 0.11); const fore = new THREE.Group(); fore.position.y = -1.7; up.add(fore); const lo = limb(fore, 1.9, 0.08);
    const hand = new THREE.Group(); hand.position.y = -1.9; lo.add(hand); box(hand, 0.07, 0.14, 0.04, 0, -0.07, 0);
    for (let f = 0; f < 4; f++) { const fp = limb(hand, 0.62 + 0.1 * (f === 1 || f === 2 ? 1 : 0), 0.032, 0.032); fp.position.set((f - 1.5) * 0.04, -0.15, 0); fp.rotation.z = (f - 1.5) * 0.16; const tip = limb(fp, 0.5, 0.024, 0.024); tip.position.y = -(0.62 + 0.1 * (f === 1 || f === 2 ? 1 : 0)); tip.rotation.z = (f - 1.5) * 0.12 + 0.18 * s; }
    const th = limb(hand, 0.4, 0.034, 0.034); th.position.set(s * 0.06, -0.08, 0); th.rotation.z = s * 0.9;
    arms.push({ sh, up, fore, lo, hand, s });
  }
  return { root, body, head, arms };
}
export function shadowCaster(o = {}) {
  const L = new THREE.Vector3(...(o.light ?? [0, 1.3, 3])), T = new THREE.Vector3(...(o.target ?? [0, 1.3, -2]));
  const grp = new THREE.Group(), fig = figure(); const dir = T.clone().sub(L); const D = dir.length(); dir.normalize();
  const spot = new THREE.SpotLight(o.color ?? 0xffc890, o.intensity ?? 70, D * 2.4, o.angle ?? 0.5, o.penumbra ?? 0.45, o.decay ?? 1.6); spot.position.copy(L); spot.target.position.copy(T);
  spot.castShadow = true; spot.shadow.mapSize.set(o.shadowSize ?? 1024, o.shadowSize ?? 1024); spot.shadow.bias = -0.0006; spot.shadow.normalBias = 0.02; spot.shadow.radius = o.soft ?? 3; spot.shadow.camera.near = 0.2; spot.shadow.camera.far = D * 2.6;
  grp.add(spot, spot.target);
  const holder = new THREE.Group(); grp.add(holder); holder.add(fig.root);
  const st = { kind: o.kind ?? 'looming', k: o.k ?? 0.5, reach: o.reach ?? 0, sway: o.sway ?? 1, side: o.side ?? 1, look: o.look ?? 0 };
  const scaleBase = o.scale ?? 1, dist = o.dist ?? Math.min(1.6, D * 0.45);
  const up = new THREE.Vector3(0, 1, 0), tmp = new THREE.Matrix4();
  function apply(t) {
    const k = st.k, sw = st.sway;
    // figure stands between light and wall, facing the light, its feet near the floor line below the light axis; closer to the light => bigger shadow
    const dd = dist * (1.25 - 0.9 * k);
    const pos = L.clone().addScaledVector(dir, dd); pos.y = Math.min(pos.y, L.y); // stand on / near the light's height reference
    const floorY = o.floorY ?? (T.y - 1.4);
    holder.position.set(pos.x + st.side * Math.sin(t * 0.37) * 0.25 * sw, floorY + (o.rise ?? 0), pos.z);
    holder.rotation.y = Math.atan2(-dir.x, -dir.z);   // fig +Z faces the light
    holder.rotation.y = Math.atan2(dir.x, dir.z) + Math.PI;
    const s = scaleBase * (o.height ?? 3.0) / 3.7; fig.root.scale.setScalar(s);
    const br = Math.sin(t * 1.3) * 0.015 * sw;
    fig.body.rotation.set(0, 0, 0); fig.head.rotation.set(0, 0, 0); fig.body.position.set(0, 0, 0);
    const A = fig.arms;
    const hang = (a, f = 0, sd = 0.08) => { a.sh.rotation.set(f, 0, a.s * sd); a.fore.rotation.set(0.12, 0, 0); a.hand.rotation.set(0, 0, 0); };
    switch (st.kind) {
      case 'reach': { const r = 0.25 + 0.75 * st.reach; hang(A[0], 0.05 + br, 0.12); A[0].sh.rotation.set(0, 0, 0);
        A[1].sh.rotation.set(0, 0, -1.25 * r - 0.1 + Math.sin(t * 1.9) * 0.05); A[1].fore.rotation.set(0, 0, -0.2 * r - Math.sin(t * 2.4) * 0.06); A[1].hand.rotation.z = -0.1 + Math.sin(t * 3.1) * 0.12;
        fig.body.rotation.z = 0.12 * r; fig.head.rotation.z = -0.25; fig.body.rotation.x = 0.05; break; }
      case 'stalk': { const r = st.reach, sw2 = Math.sin(t * 0.9);
        fig.head.rotation.z = 0.5 + Math.sin(t * 0.45) * 0.06 * sw; fig.head.rotation.x = 0.18; fig.body.rotation.z = -0.07 * st.side; fig.body.rotation.x = 0.03 + br;
        const a1 = A[st.side > 0 ? 1 : 0], a0 = A[st.side > 0 ? 0 : 1], sg = st.side > 0 ? -1 : 1;   // a1 reaches sideways toward the other shadow, a0 hangs
        a1.sh.rotation.set(0.1, 0, sg * (0.85 + 0.2 * r + sw2 * 0.04)); a1.fore.rotation.set(0, 0, sg * (0.1 + 0.12 * Math.sin(t * 1.3))); a1.hand.rotation.z = sg * (0.2 + 0.15 * Math.sin(t * 2.1));
        a0.sh.rotation.set(0.04 * sw2, 0, -sg * 0.12); a0.fore.rotation.set(0.08, 0, 0); a0.hand.rotation.z = Math.sin(t * 1.7) * 0.1; break; }
      case 'crouch': { fig.body.position.y = -0.95; fig.body.rotation.x = 0.35; fig.head.rotation.x = 0.35 + Math.sin(t * 0.8) * 0.05; A.forEach((a) => { a.sh.rotation.set(-0.9, 0, a.s * 0.2); a.fore.rotation.set(-0.5, 0, 0); }); break; }
      case 'peer': { fig.body.position.y = -1.3 + 0.55 * Math.min(1, st.reach + 0.3) + Math.sin(t * 0.6) * 0.03; fig.head.rotation.z = Math.sin(t * 0.5 + st.look) * 0.35; fig.head.rotation.y = Math.sin(t * 0.4) * 0.5; A.forEach((a) => hang(a, -0.3, 0.9)); break; }
      case 'hand': { fig.body.position.y = -2.2; A.forEach((a) => { a.sh.rotation.set(0, 0, 0); }); A[1].sh.position.y = 1.82 + 2.2 - 0.0; A[1].sh.rotation.set(Math.PI * 0.5, 0, -0.2 + Math.sin(t * 1.4) * 0.04); A[1].fore.rotation.set(-0.2 + Math.sin(t * 2.0) * 0.1, 0, 0); A[1].hand.rotation.x = Math.sin(t * 3.0) * 0.2; break; }
      case 'drag': { fig.body.rotation.x = 0.35; fig.body.rotation.z = -0.1 * st.side; A.forEach((a) => { a.sh.rotation.set(0.3, 0, a.s * 0.1); a.fore.rotation.set(0.9 + Math.sin(t * 1.2) * 0.05, 0, 0); }); fig.head.rotation.y = 0.6; holder.position.x += Math.sin(t * 0.7) * 0.2; break; }
      default: { // looming
        fig.head.rotation.z = 0.28 + Math.sin(t * 0.45) * 0.1 * sw; fig.head.rotation.x = 0.1; fig.body.rotation.x = -0.04 + br;
        A.forEach((a, i) => { a.sh.rotation.set(Math.sin(t * 0.8 + i * 2) * 0.04 * sw, 0, a.s * (0.07 + st.reach * 0.35)); a.fore.rotation.set(0.1 + Math.sin(t * 1.1 + i) * 0.05 * sw, 0, 0); a.hand.rotation.z = Math.sin(t * 2.2 + i) * 0.08; }); }
    }
  }
  const api = { obj: grp, group: holder, spot, figure: fig,
    set(p) { Object.assign(st, p); return api; }, setKind(k) { st.kind = k; return api; },
    update(t) { apply(t); return api; }, pose() { return { ...st }; } };
  apply(0.6); return api;
}
