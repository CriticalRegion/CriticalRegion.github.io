import * as THREE from 'three';
import { clamp, ease, lerp, span } from '../engine/maths.js';
import { Batch, breathe, figure, place } from '../places/blocks.js';
import { prime, ramp, shot } from './lift.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const DISC = .247, FIELD = 50, REACH = innerHeight > innerWidth ? 15 : 19, BEAD = .12;      // the scope in metres, the ground its rim stands for, and how far out the hand reaches
// How far round the hand has gone. It idles, hurries while it redraws the picture, and settles once it is lying on grass.
const wind = (u, a, b) => u < a ? 0 : u < b ? (u - a) ** 2 / (2 * (b - a)) : (b - a) / 2 + u - b;
const turned = u => 2.324 + 13.8 * (u - .185) + 14.7 * wind(u, .34, .38) - 25 * wind(u, .81, .95);
const fixes = [[0, .22], [1.02, .32], [2.06, .46], [2.79, .4], [3.59, .24]];

// The same hand is drawn on the glass and on the grass, so the cut between them has nothing to give it away.
const HAND = /* glsl */`uniform float uAng, uLen, uOn; varying vec2 m;
  float behind() { return mod(uAng - atan(-m.y, m.x), 6.2831853); }
  float hand(float b) { float d = length(m); return smoothstep(uLen, uLen - .9, d) * (.30 * exp(-b * 2.1) + .16 * exp(-b * 9.)) * smoothstep(.6, 3., d); }`;
const VERT = k => `varying vec2 m; void main(){ m = position.xy * ${k.toFixed(5)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

export default async function (ctx, A, B) {
  const { dot, kit, audio, app } = ctx, radar = A.radio.radar, view = shot(ctx), renderer = app.renderer;
  radar.updateWorldMatrix(true, false);
  const rq = radar.getWorldQuaternion(new THREE.Quaternion()), normal = V(0, 0, 1).applyQuaternion(rq);
  const surface = (x, y, z) => V(x, y, z).applyMatrix4(radar.matrixWorld);
  // Close enough for the scope to fill the frame, whatever shape the frame is. The height over the pitch follows from that.
  const aspect = ctx.camera.aspect, fov = aspect < 1 ? 60 : 40, tan = Math.tan(fov * Math.PI / 360), fill = .97 / Math.hypot(1, aspect);
  const near = DISC * fill / tan, high = FIELD * fill / tan;
  const whole = { pos: surface(.04, .012, DISC / Math.min(1, aspect) / .8 / tan), look: surface(0, 0, 0), fov, phoneFov: fov };
  const close = { pos: surface(0, 0, near), look: surface(0, 0, 0), fov, phoneFov: fov };

  const traces = fixes.map(([a, d]) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(.0125, .0136, 32), kit.glow('#ffd68b', .95, { transparent: true, depthWrite: false }));
    m.position.set(.208 * d * Math.cos(2.324 + a), -.208 * d * Math.sin(2.324 + a), .004); radar.add(m); return m;
  });

  // The tactical view, still in phosphor: the real players, where they really are at this moment.
  const lines = document.createElement('canvas'); lines.width = lines.height = 768; const x = lines.getContext('2d'), S = 768 / (2 * FIELD);
  const phosphor = new THREE.CanvasTexture(lines); phosphor.colorSpace = THREE.SRGBColorSpace;
  function plot() {
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#052033'; x.fillRect(0, 0, 768, 768); x.setTransform(S, 0, 0, S, 384, 384);
    x.strokeStyle = '#5fc4d4'; x.lineWidth = .34; x.strokeRect(-47, -30, 94, 60); x.beginPath(); x.moveTo(0, -30); x.lineTo(0, 30); x.stroke();
    x.beginPath(); x.arc(0, 0, 9.15, 0, 7); x.stroke();
    for (const s of [-1, 1]) { x.strokeRect(s < 0 ? -47 : 30.5, -20, 16.5, 40); x.strokeRect(s < 0 ? -47 : 41.5, -9.1, 5.5, 18.2); }
    for (const p of B.players) { x.fillStyle = p.team > 0 ? '#9ff4ff' : '#ffa554'; x.beginPath(); x.arc(p.X, p.Z, .95, 0, 7); x.fill(); }
    phosphor.needsUpdate = true;
  }
  const px = Math.min(1024, Math.round(innerHeight * 1.1)), feed = new THREE.WebGLRenderTarget(px, px, { type: THREE.HalfFloatType });
  const eye = new THREE.PerspectiveCamera(2 * Math.atan(FIELD / high) * 180 / Math.PI, 1, 1, 3000); eye.layers.enable(2);
  eye.position.set(0, high, .002 * high); eye.lookAt(0, 0, 0);
  const u1 = { uAng: { value: 0 }, uLen: { value: 47 }, uOn: { value: 1 }, uA: { value: 0 }, uB: { value: 0 }, tA: { value: phosphor }, tB: { value: feed.texture } };
  const glass = new THREE.Mesh(new THREE.CircleGeometry(DISC, 72), new THREE.ShaderMaterial({ uniforms: u1, vertexShader: VERT(FIELD / DISC), fragmentShader: `${HAND}
    uniform sampler2D tA, tB; uniform float uA, uB;
    void main() { float b = behind(); if (b > uA) discard; vec2 tip = (uLen + 2.) * vec2(cos(uAng), -sin(uAng)); float o = length(m - tip); vec2 q = m / ${(2 * FIELD).toFixed(1)} + .5;
      vec3 c = texture2D(tA, q).rgb * 1.35 * (.85 + .15 * sin(m.y * 30.));
      if (b < uB) c = texture2D(tB, q).rgb;
      c += vec3(.35, 1.1, 1.35) * hand(b) * uOn + vec3(3., 1.1, .2) * step(.01, uB) * (smoothstep(.16, .06, abs(o - 1.6)) + .7 * smoothstep(.8, .5, o)); gl_FragColor = vec4(c, 1.); }` }));
  glass.position.z = .0025; glass.visible = false; radar.add(glass);

  await breathe();
  // On the grass: the light of the same hand, and the one amber player it brought along on its tip.
  const u2 = { uAng: u1.uAng, uLen: { value: REACH }, uOn: { value: 1 } };
  const light = new THREE.Mesh(new THREE.CircleGeometry(REACH + 1, 72), new THREE.ShaderMaterial({ uniforms: u2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: VERT(1), fragmentShader: `${HAND} void main() { gl_FragColor = vec4(vec3(.35, 1.1, 1.35) * hand(behind()) * uOn, 1.); }` }));
  light.rotation.x = -Math.PI / 2; light.position.y = .07;
  const body = new Batch(kit); figure(body, place(0, 0, 0), { coat: '#ff8a2c', bend: .22, left: [.9, .5], right: [-.5, .9], armL: [-.7, .2, .9], armR: [.8, .2, .9] });
  const amber = new THREE.Group(); amber.add(body.build({ cast: false }));
  const shirt = new THREE.MeshStandardMaterial({ color: '#ff9344', emissive: '#b35c20', roughness: .8 }); amber.traverse(o => { if (o.isMesh) o.material = shirt; });
  const pool = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.32, 40), kit.glow('#ff9a3c', 3, { transparent: true, depthWrite: false })); pool.rotation.x = -Math.PI / 2; pool.position.y = .09; amber.add(pool);
  const field = new THREE.Group(); field.add(light, amber); field.visible = false; field.traverse(o => o.layers.set(2)); B.scene.add(field);
  // Two long lamps only the chrome can see, so that a hand lying on dark glass still has an edge.
  const strips = [[-.5, .3, .5, '#cfefff', 7], [.6, .1, .42, '#ffab58', 5]].map(([a, b, d, col, k]) => { const m = kit.card(.12, .9, col, k, surface(a, b, d).toArray(), surface(0, 0, 0).toArray()); A.scene.add(m); return m; });
  const flood = [[-26, 30, 10, '#d6f3ff', 6], [30, 24, -14, '#ff9a4a', 5], [0, 40, -34, '#a8e6ff', 5]].map(([a, b, d, col, k]) => { const m = kit.card(9, 46, col, k, [a, b, d], [0, 0, 0]); field.add(m); return m; });
  const spare = A.scene.children.filter(o => o !== radar && !strips.includes(o) && o !== dot.mesh && !o.isLight);

  // Dot as the hand itself. k draws it out from a bead, from leaves the near end behind until only the tip is left.
  const chrome = { melt: .012, limbs: Array.from({ length: 5 }, () => new Array(8).fill(0)) }, thin = [.05, .020, .015, .014, .018, .034];
  function hand(k, from) {
    const h = lerp(BEAD, .036, k);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
      const q = (i + j) / 5, l = chrome.limbs[i]; l[4 * j] = lerp(from, 1, q) * k; l[4 * j + 1] = h; l[4 * j + 2] = 0; l[4 * j + 3] = lerp(BEAD, thin[i + j] * (1 + from * .8), k);
    }
    dot.to(chrome, 0);
  }
  const X = V(), Y = V(), Z = V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V(), O = V(), R = V(), tip = V();
  const top = { pos: V(0, high, .002 * high), look: V(0, 0, 0) }, out = V().copy(B.camera.look).sub(B.camera.pos).normalize();
  const far = B.camera.pos.clone().addScaledVector(out, 46), dive = { pos: V(), look: V(), fov, phoneFov: fov };
  const swoop = new THREE.CatmullRomCurve3([top.pos, V(-7, high * .52, 27), V(-20, high * .2, 43), B.camera.pos.clone()], false, 'centripetal');
  field.visible = false; await renderer.compileAsync?.(A.scene, ctx.camera); await prime(ctx, A.scene, [radar]); await renderer.compileAsync?.(B.scene, ctx.camera); await prime(ctx, B.scene);
  const start = app.t; let previous = -1;

  return {
    seconds: 5.7, flood: 0,
    update(u, dt) {
      const t = start + u * 5.7, begin = start * 1.68 % TAU, first = turned(.185), angle = u < .185 ? lerp(begin, first + (begin > first ? TAU : 0), u / .185) : turned(u), c = Math.cos(angle), s = Math.sin(angle);
      const settle = ramp(u, .66, .8); this.bloom = lerp(A.bloom, B.bloom, settle); this.exposure = lerp(A.exposure, B.exposure, settle);
      // No flood of chrome here. The hand wipes one place into the other, and carries its passenger across the join.
      u1.uAng.value = angle; dot.ripple = .1; dot.floor = 0;
      if (u >= .8) {
        const k = ramp(u, .8, 1), gone = ramp(u, .87, .955), land = ramp(u, .885, 1);
        B.update(t, dt); field.visible = u < .97; u2.uOn.value = 1 - gone; tip.set(c * (REACH + 2), 0, s * (REACH + 2));
        amber.position.copy(tip); amber.rotation.y = -angle + Math.PI; pool.material.opacity = 1 - gone; amber.scale.setScalar(1.35);
        swoop.getPointAt(k, dive.pos); dive.look.lerpVectors(top.look, far, ramp(u, .8, .97));
        dive.fov = lerp(fov, B.camera.fov, k); dive.phoneFov = lerp(fov, B.camera.phoneFov, k); view(dive, dive, 0);
        if (land <= 0) {
          X.set(c, 0, s); Y.set(0, 1, 0); Z.crossVectors(X, Y); dot.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
          dot.position.set(0, .05, 0); dot.scale = REACH; dot.glow = .1; hand(1, ease(span(u, .82, .885)) * .93);
        } else {
          dot.scale = lerp(2.1, B.dot.size, ease(span(land, 0, .8))); P.copy(tip).multiplyScalar(.95); P.y = .3; dot.position.lerpVectors(P, B.dot.at, land); dot.position.y += Math.sin(land * Math.PI) * 5;
          dot.rotation.set(0, B.dot.turn || 0, 0); dot.glow = .12; dot.between('marble', B.dot.shape, ramp(u, .93, 1));
        }
        return B;
      }
      A.update(t, dt); A.radio.paint(t, angle, u > .13); field.visible = false;
      const a1 = u < .36 ? 0 : clamp(angle - turned(.36), 0, 7), b1 = u < .578 ? 0 : clamp(angle - turned(.578), 0, 7);
      glass.visible = a1 > 0; u1.uA.value = a1; u1.uB.value = b1; u1.uLen.value = lerp(47, REACH, ramp(u, .4, .56));
      if (glass.visible) {
        B.update(t, dt); if (b1 < 6.28) plot();
        if (b1 > 0) { const old = renderer.getRenderTarget(); field.visible = false; renderer.setRenderTarget(feed); renderer.clear(); renderer.render(B.scene, eye); renderer.setRenderTarget(old); }
      }
      const inside = u > .74; for (const o of spare) o.visible = !inside;
      const approach = ramp(u, 0, .185), hop = ramp(u, .43, .5), draw = ramp(u, .47, .6);
      let i = 0; while (u >= .185 && i + 1 < fixes.length && angle - first >= fixes[i + 1][0]) i++;
      for (let j = 0; j < traces.length; j++) {
        const age = angle - first - fixes[j][0]; traces[j].visible = u >= .185 && u < .5 && age > 0 && age < 2.8;
        traces[j].material.opacity = 1 - span(age, 0, 2.8); traces[j].scale.setScalar(1 + .53 * age);
      }
      if (previous !== i && u > .18) { previous = i; audio.note(i % 5); }
      const [fa, fd] = fixes[i], unit = DISC / FIELD * REACH;
      O.set(.208 * fd * Math.cos(first + fa), -.208 * fd * Math.sin(first + fa), .004).applyMatrix4(radar.matrixWorld);
      R.set(0, 0, .004).applyMatrix4(radar.matrixWorld); O.lerp(R, hop).addScaledVector(normal, Math.sin(hop * Math.PI) * .05);
      dot.glow = .12 + 1.1 * ramp(u, .135, .184) * (1 - ramp(u, .43, .55));
      if (u < .16) {
        const k = ramp(u, 0, .16); dot.rotation.set(0, (A.dot.turn || 0) * (1 - k), 0); dot.scale = lerp(A.dot.size, 2 * BEAD * DISC / FIELD * REACH, k);
        dot.position.lerpVectors(A.dot.at, O, k); dot.position.y += .07 * Math.sin(k * Math.PI) - .5 * dot.scale * k; dot.position.addScaledVector(normal, .02 * k);
        if (u === 0) dot.to(A.dot.shape, 0); else dot.between(A.dot.shape, 'marble', k);
      } else {
        X.set(c, -s, 0).applyQuaternion(rq); Y.copy(normal); Z.crossVectors(X, Y); dot.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
        dot.position.copy(O); dot.scale = unit; hand(draw, 0);
      }
      if (u < .25) view(A.camera, whole, ramp(u, 0, .25)); else view(whole, close, ramp(u, .4, .74));
      return A;
    },
    dispose() {
      for (const o of spare) o.visible = true; feed.dispose(); phosphor.dispose();
      for (const m of [...traces, glass]) { radar.remove(m); m.geometry.dispose(); m.material.dispose(); }
      for (const m of strips) { A.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } for (const m of flood) m.material.dispose();
      B.scene.remove(field); field.traverse(o => { o.geometry?.dispose(); }); light.material.dispose(); shirt.dispose(); pool.material.dispose();
    },
  };
}
