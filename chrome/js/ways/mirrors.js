// The barber to the flood gate. Two mirrors face each other, so there are barber shops for ever. Dot goes through glass after glass, each one
// clinging like the skin of a drop, and every shop is darker, older and deeper under water. The last mirror is black and lies flat.
import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { clamp, ease, easeOut, lerp, span } from '../engine/maths.js';
import { track } from '../engine/motion.js';
import { breathe } from '../engine/breathe.js';
import { V, seen, rig, cues, aim } from './lib/splash-tools.js';
import { buildRow, shared, shopGlsl, boxed, LONG, FRONT, SHOPS, HOLE, BOX, WATER, LAMP } from './lib/mirrors-shop.js';

const S = 7.2, HOLD = [1.0, 1.98, 2.68, 3.24, 3.66, 4.02], FREE = [1.40, 2.26, 2.88, 3.39, 3.77, 4.10], N = HOLD.length, DOWN = 4.44, CUT = 4.80, TEAR = 5.52, GATE = 6.42;   // seconds
const SIZE = .367, R = SIZE / 2, Q = 3.4, plane = k => FRONT - k * LONG, LAST = WATER[N - 1];
const IN = V(.10, LAST, plane(N - 1) - 2.35), OUT = V(-.3, .03, 8.5);              // where it goes into the black water, and where it comes out

// A skin pulled over a ball: it lies on the ball at the tip and falls away from it in a long curve. p is how far the tip has been pushed.
const CLING = /* glsl */`
float cling(float r, float R, float p) { float a = abs(p); if (a < 1e-4) return 0.; float b = 1.2 * R, d = a * exp(-(sqrt(r * r + b * b) - b) / (.6 * R + .5 * a)); if (r < R * .85) d = max(d, a - (R - sqrt(R * R - r * r))); return sign(p) * d; }
float rings(float r, float R, float s) { if (s <= 0.) return 0.; float c = r / R - s * 11., e = (1. - smoothstep(-.5, 1.2, c)) * exp(c * .16) * exp(-s * 1.9); return R * .34 * e * cos(c * 2.1) * smoothstep(0., .05, s); }`;

function skin(k, base) {
  const u = { ...base, uC: { value: new T.Vector2() }, uR: { value: R }, uP: { value: 0 }, uS: { value: -1 }, uK: { value: k }, uOld: { value: null }, uOldM: { value: new T.Matrix4() }, uWipe: { value: k ? 99 : 0 } };
  const m = new T.Mesh(new T.PlaneGeometry(HOLE.w, HOLE.h, 86, 56), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: `${CLING} uniform vec2 uC; uniform float uR, uP, uS; varying vec2 p; varying vec3 w; void main() { p = position.xy; float r = length(p - uC), e = smoothstep(0., .22, .86 - abs(p.x)) * smoothstep(0., .18, .555 - abs(p.y)); vec4 q = modelMatrix * vec4(p, -(cling(r, uR, uP) + rings(r, uR, uS)) * e, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }`,
    fragmentShader: `${CLING}${shopGlsl}${boxed} uniform vec2 uC; uniform float uR, uP, uS, uK, uWipe; uniform sampler2D uOld; uniform mat4 uOldM; varying vec2 p; varying vec3 w;
      float H(vec2 q) { float r = length(q - uC), e = smoothstep(0., .22, .86 - abs(q.x)) * smoothstep(0., .18, .555 - abs(q.y)); return (cling(r, uR, uP) + rings(r, uR, uS)) * e; }
      void main() { vec2 e = vec2(.004, 0.); float h = H(p); vec2 g = vec2(H(p + e.xy) - h, H(p + e.yx) - h) / e.x; vec3 n = normalize(vec3(g, 1.)), v = normalize(cameraPosition - w); if (dot(n, v) < 0.) n = -n;
        float side = max(uK - 1., 0.); vec3 q = shopIn(w, side); q.z = clamp(q.z, -${LONG.toFixed(2)}, -.01); vec3 d = reflect(-v, n), lamp = uLamp[int(side)];
        vec3 c = room(uK < .5 ? vec3(q.x, q.y, -3.9) : vec3(q.x, q.y, -${LONG.toFixed(2)} + .05), uK < .5 ? d : d, 0.) * lamp / vec3(1.12, .74, .46) * 1.15; float f = pow(1. - clamp(dot(n, v), 0., 1.), 4.), slope = length(g);
        c += (lamp + .12) * vec3(1.6, 1.7, 1.8) * smoothstep(.93, .985, dot(d, normalize(vec3(-.45, .62, .64)))) + (lamp + .08) * vec3(2.2, 1.2, .5) * smoothstep(.955, .99, dot(d, normalize(vec3(.72, .18, .66))));
        float a = .10 + .75 * f + .72 * smoothstep(.12, .95, slope); float edge = min(.86 - abs(p.x), .555 - abs(p.y)), rot = sh(vec3(floor(p * 210.), uK)), eaten = step(rot, (1. - smoothstep(0., .05 + .035 * uK, edge)) * .8); c = mix(c, vec3(.05, .035, .02) * (lamp + .1), eaten); a = mix(a, .85, eaten);
        if (uWipe < 90.) { float r = length(p - uC), front = uWipe + .03 * sin(atan(p.y - uC.y, p.x - uC.x) * 7.); vec4 o = uOldM * vec4(w.xy, ${FRONT.toFixed(3)}, 1.); vec3 old = texture2D(uOld, o.xy / o.w * .5 + .5 + g * .035).rgb; float k = smoothstep(front - .015, front + .015, r); c = mix(c, old, k); a = mix(a, 1., k); c += vec3(.8, .62, .45) * exp(-abs(r - front) * 110.) * step(.01, uWipe) * (1. - smoothstep(.8, 1.4, uWipe)); }
        gl_FragColor = vec4(min(c, vec3(6.)), clamp(a, 0., 1.)); }` }));
  m.position.set(HOLE.x, HOLE.y, plane(k)); m.renderOrder = 3; m.frustumCulled = false; m.u = u; return m;
}

// Water in one shop: the room it stands in, seen in it, rocked by small waves.
function pond(k, base) {
  const m = new T.Mesh(new T.PlaneGeometry(BOX[1] - BOX[0], LONG).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { ...base, uK: { value: k } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 w; void main() { vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `${shopGlsl}${boxed} varying vec3 w; uniform float uK; void main() { float t = uClock; vec2 p = w.xz; vec2 g = .030 * vec2(sin(p.x * 5. + p.y * 3. + t * 2.1) + .6 * sin(p.y * 11. - p.x * 4. - t * 3.), cos(p.y * 6. - p.x * 2. - t * 1.7) + .6 * sin(p.x * 13. + p.y * 3. + t * 2.6)); vec3 n = normalize(vec3(g.x, 1., g.y)), v = normalize(cameraPosition - w), d = reflect(-v, n); float f = .05 + .95 * pow(1. - clamp(dot(n, v), 0., 1.), 4.);
      vec3 c = room(shopIn(w, uK), d, .0) * uLamp[int(uK)] / vec3(1.12, .74, .46) * vec3(.86, 1., 1.02); gl_FragColor = vec4(c, clamp(f + .10, 0., .96)); }` }));
  m.position.set((BOX[0] + BOX[1]) / 2, WATER[k], plane(k) - LONG / 2); m.renderOrder = 2; return m;
}

const SWELL = CLING.replace('cos(c * 2.1)', '(.5 + .5 * cos(c * 2.1))');
// The last mirror: still black water with a skin on it. The same thing in both places, so one can turn into the other.
function black(wide, box) {
  const n = 90, m = 128, pos = new Float32Array((n + 1) * (m + 1) * 3), idx = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const r = wide * (j / n) ** 2.1, a = i / m * Math.PI * 2; pos.set([Math.cos(a) * r, 0, Math.sin(a) * r], (j * (m + 1) + i) * 3); if (j < n && i < m) { const k = j * (m + 1) + i; idx.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(idx);
  const u = { uR: { value: 1 }, uP: { value: 0 }, uS: { value: -1 }, uHole: { value: 0 }, uTex: { value: null }, uTexM: { value: new T.Matrix4() }, uLit: { value: 0 }, uMir: { value: 1 }, uWide: { value: wide }, uBox: { value: new T.Vector4(...box) }, uFade: { value: 1 } };
  const o = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, transparent: true, side: T.DoubleSide,
    vertexShader: `${SWELL} uniform float uR, uP, uS; varying vec3 w; varying vec2 p; void main() { p = position.xz; float r = length(p); vec4 q = modelMatrix * vec4(p.x, cling(r, uR, uP) + rings(r, uR, uS), p.y, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }`,
    fragmentShader: `${SWELL} uniform float uR, uP, uS, uHole, uMir, uLit, uWide, uFade; uniform vec4 uBox; uniform sampler2D uTex; uniform mat4 uTexM; varying vec3 w; varying vec2 p;
      float H(float r) { return cling(r, uR, uP) + rings(r, uR, uS); }
      void main() { if (w.x < uBox.x || w.x > uBox.y || w.z < uBox.z || w.z > uBox.w) discard; float r = length(p), an = atan(p.y, p.x); if (r < uHole * (1. + .08 * sin(an * 5.) + .05 * sin(an * 11. + 2.))) discard; float e = uR * .02, s = (H(r + e) - H(max(r - e, 0.))) / (e + min(e, r)); vec2 dir = p / max(r, 1e-4); vec3 n = normalize(vec3(-dir.x * s, 1., -dir.y * s)), v = normalize(cameraPosition - w); if (dot(n, v) < 0.) n = -n;
        vec4 q = uTexM * vec4(w.x, w.y - H(r), w.z, 1.); vec2 uv = q.xy / q.w; uv += vec2(n.x, n.z * -.6) * .22 * (1. - n.y * .0); vec3 mir = min(texture2D(uTex, abs(mod(uv + 1., 2.) - 1.)).rgb, vec3(5.)) * uMir; vec3 d = reflect(-v, n); float f = .06 + .94 * pow(1. - clamp(dot(n, v), 0., 1.), 4.), bent = smoothstep(.03, .5, abs(s));
        vec3 c = mix(vec3(.0015, .005, .007), vec3(.006, .028, .034), uLit) + mir * (f * mix(.75, 1., uLit) + .10 * bent);
        c += vec3(1.9, 2.4, 2.7) * smoothstep(.955, .982, dot(d, normalize(vec3(-.5, .62, .60)))) * bent + vec3(2.6, 1.25, .45) * smoothstep(.965, .988, dot(d, normalize(vec3(.78, .35, .5)))) * bent + vec3(.35, .8, .95) * pow(1. - clamp(dot(n, v), 0., 1.), 3.) * bent * .5;
        c += vec3(1.2, 1.6, 1.8) * exp(-(r - uHole) / uR * 14.) * step(.001, uHole) * .6;
        gl_FragColor = vec4(c, uFade * (1. - smoothstep(uWide * .55, uWide * .98, r) * uLit)); }` }));
  o.frustumCulled = false; o.renderOrder = 4; o.u = u; return o;
}

export default async function (ctx, A, B) {
  const { dot, kit, audio, camera, app, calm } = ctx, r = app.renderer, tall = innerHeight > innerWidth, base = shared(), stage = new T.Scene(), aspect = camera.aspect;
  stage.background = new T.Color('#000102'); stage.environment = kit.ambient('#a99f89', '#6a4a3a', '#23171a', .9);
  const row = await buildRow(ctx, base); stage.add(row);
  // Meet every surface before the film, one at a time, so that nothing stalls.
  { const tiny = new T.WebGLRenderTarget(16, 16, { type: T.HalfFloatType }), eye = new T.PerspectiveCamera(60, 1, .05, 60); eye.position.set(.1, 1.9, FRONT - .3); eye.updateMatrixWorld(); await r.compileAsync(stage, eye); for (const c of row.children) c.visible = false;
    for (const c of row.children) { c.visible = true; const was = r.getRenderTarget(); r.setRenderTarget(tiny); r.render(stage, eye); r.setRenderTarget(was); c.visible = false; await breathe(5); } for (const c of row.children) c.visible = true; tiny.dispose(); }
  // What a mirror sees: the whole shop from its middle, taken once.
  const rt = new T.WebGLCubeRenderTarget(384, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), cube = new T.CubeCamera(.05, 30, rt); cube.position.set(.3, 1.9, FRONT - LONG / 2); cube.updateMatrixWorld(); const old = r.getRenderTarget(); cube.update(r, stage); r.setRenderTarget(old); base.uRoom.value = rt.texture;
  const skins = Array.from({ length: SHOPS - 1 }, (_, k) => skin(k, base)), ponds = Array.from({ length: N - 1 }, (_, k) => pond(k, base)), px = Math.min(devicePixelRatio, 1.5), W = Math.round(innerWidth * px), Hh = Math.round(innerHeight * px);
  const grab = new T.WebGLRenderTarget(W, Hh, { type: T.HalfFloatType, samples: 4 }); skins[0].u.uOld.value = grab.texture;
  const under = new Reflector(new T.PlaneGeometry(BOX[1] - BOX[0], LONG), { textureWidth: W >> 1, textureHeight: Hh >> 1, multisample: 0, clipBias: .001, shader: { name: 'Black', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } }, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'void main() { gl_FragColor = vec4(.001, .004, .006, 1.); }' } });
  under.rotation.x = -Math.PI / 2; under.position.set((BOX[0] + BOX[1]) / 2, LAST - .30, plane(N - 1) - LONG / 2); under.name = 'mirror'; under.material.colorWrite = under.material.depthWrite = false; under.position.y = LAST - .012; kit.mirrors.add(under);
  const still = black(4.4, [BOX[0], BOX[1], plane(N), plane(N - 1)]); still.position.copy(IN); still.u.uWide.value = 14; still.u.uR.value = R; still.u.uTex.value = under.getRenderTarget().texture; stage.add(...skins, ...ponds, under, still);
  let canal = null; B.scene.traverse(o => { if (o.name === 'mirror' && o.getRenderTarget) canal ||= o; });
  const wake = black(15, [-60, 60, -60, 60]); wake.position.copy(OUT); wake.u.uR.value = R * Q; wake.u.uTex.value = canal?.getRenderTarget().texture || under.getRenderTarget().texture; wake.layers.set(2); wake.visible = false; B.scene.add(wake);

  const lights = [[-1.5, 1.7, 1.0, .5, 2.6, '#fff0dc', 6], [1.6, 1.3, .6, .3, 2.2, '#ff9a48', 6], [0, 2.4, .3, 2.6, .3, '#eefaff', 5], [-1.9, .5, -.6, .3, 1.8, '#7fd6ff', 4], [.2, 1.1, 2.6, 2.2, .16, '#ffd9b0', 4]];
  const rigs = [A.scene, stage, B.scene].map(s => { const g = rig(kit, lights); s.add(g); g.dim(0); return g; });

  // ---- how Dot goes: held back at every glass, flung off after it ----
  const dx = tall ? .09 : .21, home = A.dot.at.clone(); home.y += SIZE / 2; const keys = [[0, home], [.34, V(home.x + .04, home.y - .05, home.z + .10)], [.68, V(.50, 1.62, .74)]];
  for (let k = 0; k < N; k++) { const z = plane(k), x = HOLE.x + dx * [.75, .9, .6, .95, .7, .7][k], y = [1.74, 1.76, 1.78, 1.80, 1.84, 1.88][k]; keys.push([HOLD[k], V(x, y, z + R), V(k ? .02 : -.5, k ? .1 : .1, -2.4 - k * .7)], [FREE[k], V(x, y + .02, z - .34), V(0, .25, -4.2 - k * .8)]); }
  keys.push([DOWN, V(IN.x, LAST + R * .5, IN.z + .30), V(0, -2.5, -1.7)], [CUT, V(IN.x, LAST - R * .74, IN.z), V(0, 0, -.45)]);
  const go = track(keys), turnUp = (v, o) => V((v.x - IN.x) * Q + OUT.x, (v.y - IN.y) * Q + OUT.y, (v.z - IN.z) * Q + OUT.z);
  const rise = track([[CUT, turnUp(V(IN.x, LAST - R * .74, IN.z)), V(0, 0, -.45 * Q)], [TEAR, V(-.32, .98, 7.5), V(0, 2.6, -2)], [TEAR + .36, V(-.24, 1.75, 5.7)], [GATE, V(0, .52, .85), V(0, -5.5, -7)]]);
  const at = (t, v) => t < CUT ? go(t, v) : rise(Math.min(t, GATE), v), tmp = V(), mean = t => { let z = 0; for (let i = -4; i <= 4; i++) z += go(clamp(t + i * .052, 0, CUT), tmp).z; return z / 9; };
  // ---- how the camera goes ----
  const f1 = tall ? 62 : 50, tan = Math.tan(f1 * Math.PI / 360), near = Math.min(.72 / (aspect * tan), .46 / tan), ex = HOLE.x - (tall ? .02 : .12), gap0 = FRONT + near - mean(HOLD[0]), gap = track([[HOLD[0], gap0], [1.9, 1.12], [3.2, 1.26], [4.2, 1.12]]), ride = t => mean(t) + gap(t), T1 = 4.06;
  const vel = (f, t) => (f(t + .01) - f(t - .01)) / .02, eA = track([[0, A.camera.pos], [.34, A.camera.pos.clone().add(V(-.05, .03, .12))], [HOLD[0], V(ex, 1.91, FRONT + near), V(0, 0, vel(ride, HOLD[0] + .01))]]), lA = track([[0, A.camera.look], [HOLD[0], V(ex, 1.91, FRONT - 3)]]);
  const eyeS = V(IN.x - .10, LAST + .70, IN.z + .86), eD = track([[T1, V(ex, 1.95, ride(T1)), V(0, .3, vel(ride, T1))], [CUT, eyeS, V(0, -.03, -.05)]]), lD = track([[T1, V(ex + .02, 1.93, ride(T1) - 2.2), V(0, -.4, vel(ride, T1))], [CUT, V(IN.x - .02, LAST - .02, IN.z), V(0, 0, 0)]]);
  const cB = B.camera, eB = track([[CUT, turnUp(eyeS), V(0, -.10, -.17)], [TEAR, V(-.72, 1.25, 12.5)], [GATE + .1, V(-.65, .60, 14.6)], [S, cB.pos]]), lB = track([[CUT, turnUp(V(IN.x - .02, LAST - .02, IN.z))], [TEAR, V(-.45, .95, 7.0)], [GATE, V(-1.0, 1.75, 1.5)], [S, cB.look]]);
  const wide = track([[0, seen(ctx, A.camera)], [HOLD[0], f1], [2.6, f1 + 5], [3.9, f1 + 13], [CUT, f1], [S, seen(ctx, cB)]]);

  const pos = V(), e = V(), l = V(), up = V(0, 1, 0), vp = new T.Matrix4(); let taken = false, begin = null;
  function picture() { // the last sight of the real glass, kept so that the ripple can wipe it away
    taken = true; at(HOLD[0], pos); eA(HOLD[0], e); lA(HOLD[0], l); aim(camera, e, l, up, f1); const was = r.getRenderTarget(), d = dot.mesh.visible; dot.mesh.visible = false; r.setRenderTarget(grab); r.clear(); r.render(A.scene, camera); r.setRenderTarget(was); dot.mesh.visible = d; skins[0].u.uOldM.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  }
  const sound = cues([[.3, () => audio.play('stretch')], ...HOLD.map((h, k) => [FREE[k], () => { audio.note(k % 5); audio.play('plip', { k: .7 + k * .08 }); }]), [DOWN, () => audio.play('whoosh')], [TEAR, () => { audio.play('splash', { k: .8 }); audio.note(0, { long: true }); }]]);

  return {
    seconds: S, flood: 0, blur: 0, sets: [stage, B.scene], exposure: A.exposure, bloom: A.bloom,
    update(u, dt) {
      begin ??= app.t; const t = u * S, now = begin + t; sound(t); base.uClock.value = now; this.exposure = lerp(A.exposure, B.exposure, ease(span(t, 3, 5.6))); this.bloom = lerp(A.bloom, B.bloom, ease(span(t, 3, 5.6)));
      this.blur = calm ? 0 : .25 * ease(span(t, 2.8, 3.6)) * (1 - ease(span(t, 4, 4.4))); at(t, pos); dot.visible = true; dot.glow = .1; dot.ripple = .1; dot.flow = 1; dot.tail = 1;
      const s = t < CUT ? SIZE : SIZE * Q * lerp(1, 1.12, ease(span(t, TEAR, TEAR + .5))) * lerp(1, B.dot.size / (SIZE * Q * 1.12), ease(span(t, GATE - .1, GATE + .3))); dot.scale = s; dot.rotation.set(0, 0, 0); dot.floor = t < .36 ? 0 : -3;
      if (t < .5) dot.between(A.dot.shape, 'marble', ease(span(t, .02, .46))); else if (t < GATE - .1) dot.between('marble', 'marble', 1); else { dot.floor = B.dot.floor ?? 0; dot.between('marble', B.dot.shape, easeOut(span(t, GATE - .1, S - .1))); }
      dot.position.set(pos.x, pos.y - s / 2, pos.z); if (t > GATE - .12) dot.position.lerp(B.dot.at, ease(span(t, GATE - .12, GATE + .3)));
      const lamps = ease(span(t, .1, .6)) * (1 - ease(span(t, GATE, GATE + .35))); for (const g of rigs) { g.position.copy(dot.position); g.scale.setScalar(s); g.dim(lamps * (t < CUT ? 1 : 1)); }
      under.layers.set(t > 3.7 && t < CUT ? 0 : 31); wake.visible = t >= CUT && t < S - .03;
      const fov = wide(t);
      if (t < HOLD[0]) { A.update(now, dt); eA(t, e); lA(t, l); aim(camera, e, l, up, fov); if (u === 0) { app.view(null, A.camera); dot.position.copy(A.dot.at); dot.rotation.y = A.dot.turn || 0; } return A; }
      if (t < CUT) {
        if (!taken) picture();
        for (let k = 0; k < skins.length; k++) { const m = skins[k], q = m.u; if (k >= N) { q.uP.value = 0; continue; }
          const p = plane(k) - (pos.z - R), a = HOLD[k], b = FREE[k], held = p <= 0 ? 0 : p < .22 ? p : .22 + (p - .22) * .42; q.uC.value.set(pos.x - HOLE.x, pos.y - HOLE.y); q.uP.value = t < b ? held : held * 0; q.uR.value = R * lerp(1, .55, span(p, 2.0 * R, 2.9 * R)); q.uS.value = t - b; if (t > b) { at(b, tmp); q.uC.value.set(tmp.x - HOLE.x, tmp.y - HOLE.y); q.uP.value = .33 * Math.exp(-(t - b) * 16) * Math.cos((t - b) * 34); } if (!k) q.uWipe.value = Math.max(0, t - a) * 2.6; }
        const z = still.u; z.uLit.value = .55; z.uP.value = t < DOWN - .1 ? 0 : t < CUT - .16 ? -Math.max(0, Math.min(LAST - (pos.y - R), R * .9)) * (1 - ease(span(t, DOWN + .06, CUT - .16))) : Math.max(0, pos.y + R - LAST) + .012 * ease(span(t, CUT - .16, CUT)); z.uS.value = t - DOWN; z.uTexM.value.copy(worldTex(under)); still.position.x = pos.x; still.position.z = pos.z;
        if (t < T1) { e.set(ex + .02 * Math.sin(t * 2.2), 1.91 + .04 * span(t, 1, T1), ride(t)); l.set(e.x + .02 * ease(span(t, 1.1, 2)), e.y - .02 * ease(span(t, 1.1, 2)), e.z - 2.2); if (!calm) up.set(.05 * Math.sin((t - 1) * 2.4) * ease(span(t, 1, 1.8)) * (1 - span(t, 3.6, T1)), 1, 0); } else { eD(t, e); lD(t, l); up.set(0, 1, 0); }
        aim(camera, e, l, up, fov); return { scene: stage };
      }
      B.update(now, dt); const q = wake.u, wakeUp = lerp(.55, 1, ease(span(t, CUT + .05, TEAR + .4))); if (canal?.material.uniforms.sea) canal.material.uniforms.sea.value *= ease(span(t, TEAR + .1, S - .3));
      const out = t - TEAR, tip = pos.y + R * Q - OUT.y; q.uP.value = t < TEAR ? Math.max(.0, tip) + .012 * Q : (tip0) * Math.exp(-out * 7) * Math.cos(out * 9); q.uHole.value = t < TEAR ? 0 : R * Q * (.25 + 5.5 * out) * (out < .5 ? 1 : 0) * (1 - span(out, .22, .42)); q.uS.value = t < TEAR ? t - DOWN : out; q.uLit.value = wakeUp; q.uMir.value = lerp(.12, 1, ease(span(t, CUT, CUT + .5))); q.uFade.value = 1 - ease(span(t, TEAR + .12, GATE - .1)); if (canal) q.uTexM.value.copy(worldTex(canal));
      if (t < TEAR) { wake.position.x = pos.x; wake.position.z = pos.z; } else { rise(TEAR, tmp); wake.position.x = tmp.x; wake.position.z = tmp.z; }
      eB(t, e); lB(t, l); up.set(0, 1, 0); aim(camera, e, l, up, fov); if (u >= 1) { app.view(null, cB); dot.position.copy(B.dot.at); dot.rotation.y = B.dot.turn || 0; dot.scale = B.dot.size; } return B;
    },
    dispose() { dot.flow = 1; dot.tail = 1; dot.floor = B.dot.floor ?? 0; kit.mirrors.delete(under); under.dispose(); for (const g of rigs) g.free(); wake.removeFromParent(); for (const m of [...skins, ...ponds, still, wake]) { m.geometry.dispose(); m.material.dispose(); } under.geometry.dispose(); row.free(); grab.dispose(); rt.dispose(); },
  };
}
const tip0 = .98 + R * Q - .03, inv = new T.Matrix4();
/** A reflector keeps its picture's matrix in its own space; this is the same thing for a point in the world. */
function worldTex(m) { inv.copy(m.matrixWorld).invert(); return inv.premultiply(m.material.uniforms.textureMatrix.value); }
