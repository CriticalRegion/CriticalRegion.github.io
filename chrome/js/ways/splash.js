// The tower to the stadium. The radar glass is a pool: Dot falls in, and the rings of its splash become the tiers of a stadium
// while we go down through the middle after it.
//
// Everything is written in one space: metres in the stadium, with the glass lying flat, high over the centre spot. While we are still
// in the tower that whole space is shrunk on to the little round screen, so the cut between the two has nothing to give it away.
import * as THREE from 'three';
import { clamp, ease, easeOut, easeIn, lerp, span, rng } from '../engine/maths.js';
import { track, arc, land } from '../engine/motion.js';
import { V, seen, rig, cues, aim } from './lib/splash-tools.js';

const smooth = k => k * k * (3 - 2 * k), S = 6.3, HIT = 1.5, FALL = 2.54, SPOT = 3.94, RAIL = 5.38;       // seconds: on the glass, let go of it, on the grass, on the rail
const DISC = .247, F = 43.4, K = F / DISC, P = 34;                       // the scope, the ground it stands for (its first ring is the centre circle), how high it hangs
const IN = 20, OUT = 46, ROWS = 18, SPOKES = 10, TAU = Math.PI * 2;

// Where the real terraces are: a rounded box round the pitch, one row a metre further out and .55 m higher each time.
function terrace(a, d) {
  const c = Math.cos(a), s = Math.sin(a), hx = 52 + d, hz = 35 + d, r = Math.max(.5, 7 + d), t0 = Math.min(hx / Math.max(Math.abs(c), 1e-6), hz / Math.max(Math.abs(s), 1e-6));
  let x = c * t0, z = s * t0; const kx = hx - r, kz = hz - r;
  if (Math.abs(x) > kx && Math.abs(z) > kz) { const cx = Math.sign(c) * kx, cz = Math.sign(s) * kz, b = c * cx + s * cz, q = b * b - (cx * cx + cz * cz - r * r); const t = b + Math.sqrt(Math.max(q, 0)); x = c * t; z = s * t; }
  return [x, z];
}

const WATER = /* glsl */`
uniform float uT, uLevel, uHole, uWake, uLift, uBig;
float hum(float r, float a) {                                             // the surface of the pool: a leading ring, and the smaller ones chasing it
  float s = uT * 17. + 3., x = r - s, e = smoothstep(2.2, -2.4, x) * exp(x * .042) * exp(-uT * .26);
  float h = 1.7 * e * cos(x * 1.05) / (1. + r * .012);
  h += 5.4 * exp(-uT * 2.1) * exp(-pow((r - 6.4 - 5.6 * uT) / 1.5, 2.)) * (.72 + .28 * cos(a * 10. + .4)) * smoothstep(0., .12, uT);   // the wall of the crown
  h -= 5.0 * exp(-uT * 1.5) * exp(-r * r / 26.) * smoothstep(0., .1, uT);
  return h * uBig;
}
float raised(float r) { float k = clamp((uLift - (r - 20.) * .014) / .60, 0., 1.); return k <= 0. ? 0. : 1. - exp(-6.2 * k) * cos(8.5 * k) * (1. - k); }`;

function pool(kit, map, players) {
  const N = 288, rings = [];
  for (let i = 0; i <= 64; i++) rings.push([IN * i / 64, null, 0, -1, 0]);
  const step = (OUT - IN) / ROWS;
  for (let i = 0; i < ROWS; i++) { const y = .58 + .55 * i, r = IN + i * step; rings.push([r, i - .6, i ? y - .55 : 0, i, -1], [r + .001, i - .6, y, i, 0], [r + step * .14, i - .46, y, i, .14], [r + step * .999, i + .4, y, i, 1]); }
  rings.push([OUT, ROWS - .55, 10.1, 18, 1.2], [OUT + 6, ROWS - .3, 13.6, 18, 1.4], [OUT + 30, ROWS + 4, 13.4, 19, 1.5], [OUT + 120, ROWS + 40, 6, 20, 1.6]);
  const n = rings.length, goal = new Float32Array(n * (N + 1) * 3), flat = new Float32Array(n * (N + 1) * 4), info = new Float32Array(n * (N + 1) * 2), idx = [];
  for (let j = 0; j < n; j++) for (let i = 0; i <= N; i++) {
    const [r, d, y, row, v] = rings[j], a = i / N * TAU, k = j * (N + 1) + i, g = terrace(a, d ?? -.6), f = d == null ? r / IN : 1;
    goal.set([g[0] * f, y, g[1] * f], k * 3); flat.set([Math.cos(a) * r, Math.sin(a) * r, r, a], k * 4); info.set([row, v], k * 2);
    if (j < n - 1 && i < N) idx.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(goal, 3)); g.setAttribute('flat4', new THREE.BufferAttribute(flat, 4)); g.setAttribute('info', new THREE.BufferAttribute(info, 2)); g.setIndex(idx);
  const u = { uT: { value: 0 }, uLevel: { value: P }, uHole: { value: 0 }, uWake: { value: 0 }, uLift: { value: 0 }, uBig: { value: 1 }, uMap: { value: map }, uDraw: { value: 1 }, uMen: { value: players.map(() => new THREE.Vector3()) }, uMenOn: { value: 0 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, extensions: { derivatives: true },
    vertexShader: `${WATER}
      attribute vec4 flat4; attribute vec2 info; varying vec3 vW; varying vec4 vF; varying vec2 vI; varying float vM;
      void main() {
        float r = flat4.z, m = raised(max(r, 20.)); vF = flat4; vI = info; vM = clamp(m, 0., 1.);
        vec3 p = vec3(mix(flat4.x, position.x, m), 0., mix(flat4.y, position.z, m));
        float lip = 1.5 * exp(-pow((r - uHole) / 1.1, 2.)) * smoothstep(0., 2., uHole);
        p.y = uLevel + (hum(r, flat4.w) + lip) * (1. - vM) + position.y * m;
        vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `${WATER}
      uniform sampler2D uMap; uniform float uDraw, uMenOn; uniform vec3 uMen[22]; varying vec3 vW; varying vec4 vF; varying vec2 vI; varying float vM;
      float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float line(float x, float w) { float f = fwidth(x); return smoothstep(w + f, w - f * .2, abs(x)); }
      vec3 night(vec3 d, float steep) { float e = max(d.y, 0.), a = atan(d.x, -d.z) + .05, g = exp(-a * a / .12); vec3 c = mix(vec3(.012, .085, .115), vec3(.004, .024, .04), smoothstep(0., .7, e)); c += vec3(1., .26, .03) * 1.1 * g * exp(-e * 3.4);
        // a ring of lamps low over the water, so that only a slope can catch it: every ripple gets one hard bright edge
        c += mix(vec3(1.5, 2.6, 3.2), vec3(3.4, 1.7, .6), smoothstep(-.2, .7, cos(a * 1.))) * (smoothstep(.40, .44, e) - smoothstep(.47, .51, e)) * step(.35, fract(atan(d.x, d.z) * 1.91)) * steep;
        return c; }
      void main() {
        float r = vF.z, a = vF.w, edge = uHole + .35 * sin(a * 7. + uT * 5.) * smoothstep(1., 6., uHole) + .22 * sin(a * 13. - uT * 7.);
        if (r < edge) discard;
        vec2 cell = vec2(floor(a * 6.2831853 * 11.), vI.x); float born = h2(cell), far = length(vW.xz);
        if (vI.x >= 0. && far < uWake - 5. * born) discard;
        if (vI.x > 18.5) { if (vM > .35 + .5 * h2(floor(vW.xz * .4))) discard; }
        vec3 V = normalize(cameraPosition - vW), Ng = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(Ng, V) < 0.) Ng = -Ng;
        vec2 e = vec2(.22, 0.), p = vF.xy; float h0 = hum(r, a); vec2 px = p + e.xy, pz = p + e.yx;
        vec2 sl = vec2(hum(length(px), atan(px.y, px.x)) - h0, hum(length(pz), atan(pz.y, pz.x)) - h0) / e.x;
        sl += .035 * vec2(sin(p.x * 2.1 + p.y * 1.3 + uT * 3.), cos(p.y * 2.4 - p.x * 1.1 - uT * 2.6)) * (1. - vM);
        vec3 Nw = normalize(vec3(-sl.x, 1., -sl.y)); if (dot(Nw, V) < 0.) Nw = -Nw; vec3 N = normalize(mix(Nw, Ng, smoothstep(.05, .5, vM)));
        // the picture on the glass, bent by the water over it
        vec2 q = p + sl * 1.25 * (1. - vM); float R = length(q), A = atan(q.y, q.x);
        vec3 tex = texture2D(uMap, vec2(q.x, -q.y) / ${(2 * F).toFixed(2)} + .5).rgb * 1.5 * smoothstep(${F.toFixed(1)}, ${(F - .6).toFixed(1)}, R);
        float grid = line(mod(R + 4.577, 9.154) - 4.577, .055) + .40 * line((mod(A + .2618, .5236) - .2618) * R, .03) * step(4., R) + .5 * line(R - 43., .06) + .5 * step(abs(R - 42.4), .6) * line((mod(A + .02618, .05236) - .02618) * R, .05);
        vec3 deep = vec3(.002, .016, .050) + vec3(.004, .040, .100) * exp(-R * .05);
        vec3 col = mix(deep + vec3(.10, .42, .62) * grid, tex, uDraw * (1. - vM));
        // light carried in the rings
        float s = uT * 17. + 3., x = r - s, crest = smoothstep(.15, 1.5, h0), wake = smoothstep(2.2, -2.4, x) * exp(x * .042) * exp(-uT * .20);
        col *= 1. + 1.5 * crest * (1. - vM); col += vec3(.05, .30, .48) * crest * (1. - vM) + vec3(.55, 1.9, 2.7) * wake * pow(max(cos(x * 1.05), 0.), 90.) * (1. - vM) * smoothstep(0., .1, uT);
        float men = 0.; vec3 who = vec3(0.); for (int i = 0; i < 22; i++) { float d = length(p - uMen[i].xy); float k = smoothstep(.95, .75, d) + .8 * line(d - 1.7, .09); who += k * (uMen[i].z > 0. ? vec3(.45, 1.7, 2.2) : vec3(2.6, .95, .22)); } col += who * uMenOn * smoothstep(1., -2., x) * (1. - vM);
        vec3 refl = night(reflect(-V, N), mix(smoothstep(.10, .34, length(sl)), 0., vM)); float f = .035 + .965 * pow(1. - clamp(dot(N, V), 0., 1.), 5.);
        col = mix(col, refl, f * .8 + .05) + refl * .03;
        // terraces of glass: a lit edge on every step, brighter every third, and faces of light on the risers
        if (vI.x >= 0. && vI.x < 18.5) {
          float third = step(mod(vI.x, 3.), .5), nose = vI.y < 0. ? smoothstep(-.5, 0., vI.y) : smoothstep(.16, .05, vI.y);
          vec3 lampc = mix(vec3(.30, 1.25, 1.75), vec3(2.1, 1.75, 1.15), smoothstep(.5, 1., vM) * third);
          float gang = smoothstep(.035, .05, abs(fract(a * 3.5014) - .5)), run = .55 + .45 * h2(vec2(floor(a * 21.), vI.x));     // stairs between the blocks, and lamps that are not all as good as each other
          col = mix(col, col * .35 + vec3(.004, .012, .018), vM * .7);
          col += lampc * nose * (.07 + 1.35 * third * run) * mix(.25, 1., gang) * smoothstep(.02, .3, vM);
          col += vec3(.004, .030, .052) * step(vI.y, -.001) * vM * gang * (.5 + run);
          vec2 seat = fract(vec2(a * 69.115, vI.y)); float man = smoothstep(.5, .3, length((seat - vec2(.5, .45)) * vec2(1., 1.2))) * step(.25, h2(cell + 3.));
          col += man * step(0., vI.y) * smoothstep(.5, 1., vM) * mix(vec3(.02, .10, .14), vec3(1.5, .9, .35), step(.9, born)) ;
          col += vec3(2.4, 2., 1.2) * exp(-max(far - uWake + 5. * born, 0.) * .8) * step(.5, uWake);
        }
        col += vec3(.7, 1.9, 2.4) * exp(-(r - edge) * 1.7) * smoothstep(.2, 2., uHole) * (1. - vM);
        gl_FragColor = vec4(min(col, vec3(9.)), 1.);
      }` }));
  m.frustumCulled = false; m.u = u; return m;
}

// The small stuff that a splash throws up: every drop on its own true arc.
function spray(n) {
  const g = new THREE.InstancedBufferGeometry(), s = new THREE.IcosahedronGeometry(1, 3), r = rng(12), a = new Float32Array(n * 4), b = new Float32Array(n * 2); g.setAttribute('position', s.attributes.position);
  for (let i = 0; i < n; i++) { a.set([r() * TAU, 4 + 15 * r() * r(), 10 + 17 * r(), .10 + .42 * r() ** 3], i * 4); b.set([.02 + .16 * r(), 5 + 2 * r()], i * 2); }
  g.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(b, 2)); g.instanceCount = n;
  const u = { uT: { value: 0 }, uP: { value: P } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u,
    vertexShader: `attribute vec4 a; attribute vec2 b; uniform float uT, uP; varying vec3 vN, vW; void main() { float t = max(uT - b.x, 0.), y = a.z * t - 13. * t * t, on = step(.001, t) * step(-.6, y), k = 1. + .28 * sin(t * 34. + a.x * 9.) * exp(-t * 3.);
      vec3 c = vec3(cos(a.x) * (b.y + a.y * t), uP + y, sin(a.x) * (b.y + a.y * t)); vN = position; vec3 p = c + position * vec3(1. / sqrt(k), k, 1. / sqrt(k)) * a.w * on * smoothstep(0., .07, t); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `varying vec3 vN, vW; void main() { vec3 V = normalize(cameraPosition - vW), R = reflect(-V, normalize(vN)); float s = smoothstep(.55, .62, R.y) * smoothstep(.86, .8, R.y); vec3 c = mix(vec3(.01, .06, .12), vec3(.10, .55, .85), smoothstep(-.2, -1., R.y)) + vec3(2.6, 3.4, 3.8) * s * step(abs(R.x + .3), .35) + vec3(3.4, 1.3, .25) * smoothstep(.30, .05, abs(R.y - .08)) * step(.4, -R.z); gl_FragColor = vec4(c, 1.); }` }));
  m.frustumCulled = false; m.u = u; return m;
}

export default async function (ctx, A, B) {
  const { dot, kit, audio, camera, app, calm } = ctx, radar = A.radio.radar, tall = innerHeight > innerWidth; radar.updateWorldMatrix(true, false);
  // The stadium, shrunk on to the glass.
  const small = new THREE.Matrix4().makeTranslation(0, -P, 0).premultiply(new THREE.Matrix4().makeScale(1 / K, 1 / K, 1 / K)).premultiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).premultiply(radar.matrixWorld), big = small.clone().invert();
  const turnA = new THREE.Quaternion(), junk = V(); small.decompose(junk, turnA, junk.clone()); const backA = turnA.clone().invert();
  const from = (v) => V().copy(v).applyMatrix4(big), start = from(A.dot.at), home = B.dot.at, eyeA = from(A.camera.pos), lookA = from(A.camera.look), eyeB = B.camera.pos, lookB = B.camera.look;
  const upA = V(0, 1, 0).applyQuaternion(backA), f0 = tall ? 60 : 44, tan = Math.tan(f0 * Math.PI / 360), aspect = camera.aspect, near = F * .97 / Math.hypot(1, aspect) / tan;

  const water = pool(kit, radar.material.map, B.players), drops = spray(130), stage = new THREE.Group(); stage.add(water, drops); stage.traverse(o => o.layers.enable(1));
  // The same splash once more, small and quiet, on the wet grass: it runs out to the stands and wakes them up.
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(130, 92), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uR: { value: 0 }, uK: { value: 0 } },
    vertexShader: 'varying vec2 q; void main() { q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 q; uniform float uR, uK; void main() { float d = length(q) - uR, w = .07 + uR * .0025; float k = exp(-d * d / (w * w)) + .4 * exp(-pow((d + 1.6) / w, 2.)) + .16 * exp(-pow((d + 3.) / w, 2.)) + .035 * step(d, 0.) * exp(d * .3); gl_FragColor = vec4(vec3(.55, 1.5, 1.7) * k * uK * smoothstep(2., 5., uR + 2.), 1.); }' })); wake.rotation.x = -Math.PI / 2; wake.position.y = .07; wake.layers.set(2); stage.add(wake);
  const marks = new THREE.InstancedMesh(new THREE.RingGeometry(1.0, 1.16, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }), 22); marks.frustumCulled = false; marks.layers.set(2);
  for (let i = 0; i < 22; i++) marks.setColorAt(i, new THREE.Color(B.players[i].team > 0 ? '#7edfff' : '#ff9344').multiplyScalar(1.8)); stage.add(marks);
  stage.visible = false; B.scene.add(stage);
  const terraces = B.scene.children.filter(o => o.layers.mask === 4 && (o.isInstancedMesh && o.count > 300 || o.isGroup && o.children.length > 8));   // the real stands: dark until the ring has reached them

  const lights = [[-1.5, 1.7, .3, .5, 2.6, '#dff4ff', 6], [1.5, 1.5, -.2, .34, 2.4, '#ff9a48', 6], [0, 2.4, -.7, 2.6, .34, '#eefaff', 5], [.2, 2.3, .9, 1.5, .14, '#9fe6ff', 5], [0, .5, -2.4, 3.4, .5, '#2f9bff', 2.6]];
  const rigA = rig(kit, lights), rigB = rig(kit, lights), shell = new THREE.Group(); shell.matrixAutoUpdate = false; shell.matrix.copy(small); shell.add(rigA); A.scene.add(shell); stage.add(rigB);

  // ---- how Dot goes ----
  const jump = V(start.x + 1, P + 44, 17), path = track([[0, start], [.26, V(start.x + .4, start.y - 3.5, start.z + 4)], [.48, V(start.x + .5, start.y + 7, start.z - 5), V(0, 58, -48)], [1.0, jump], [HIT, V(0, P + .2, 0), V(0, -124, -12), V(0, -3, 0)],
    [FALL, V(0, P - .6, 0), V(0, -5, 0)], [SPOT, V(0, .02, 0), V(0, -43, 0)]]);
  const hop = arc(V(0, .02, 0), home, 2.6), size = track([[0, A.dot.size * K], [.30, A.dot.size * K * .74], [.72, 17], [HIT, 13], [HIT + .32, 14.5], [FALL, 10.5], [3.18, 6.2], [SPOT, 2.6], [SPOT + .6, 2.8], [RAIL - .32, 1.75], [RAIL, .34], [S, B.dot.size]]);
  // ---- how the camera goes ----
  const eye = track([[0, eyeA], [.28, eyeA.clone().add(V(4, 5, 0))], [1.0, V(1, P + near * 1.86, 9)], [HIT, V(0, P + near, .5), V(0, -46, 3)], [HIT + .55, V(0, P + near * .66, 21)], [FALL, V(1.5, P + 25, 24), V(0, -16, -6)], [3.28, V(1, 35, 13.5)], [SPOT, V(-3.6, 5.6, 10.6), V(-10, -13, 9)], [SPOT + .62, V(-14, 4.4, 21.6)], [RAIL - .2, eyeB.clone().add(V(.9, .1, -1.2)), V(-5, 0, 7)], [S, eyeB]]);
  const mark = track([[0, lookA], [.32, lookA.clone().lerp(start, .3)], [1.0, V(.6, P + 8, 4)], [HIT, V(0, P, 0)], [FALL, V(0, P - 1, 0), V(0, -8, 0)], [3.28, V(0, 19, -2)], [SPOT, V(0, 1.6, -1), V(0, -10, 0)], [SPOT + .2, V(-2, 1.9, 1)]]);
  const lean = track([[0, upA], [.9, V(0, .3, -1)], [HIT, V(0, .3, -1)], [FALL, V(0, .8, -.6)], [3.38, V(0, 1, -.1)], [SPOT, V(0, 1, 0)], [S, V(0, 1, 0)]]);
  const wide = track([[0, seen(ctx, A.camera)], [1.0, f0 + 3], [HIT, f0], [FALL, f0 + 4], [3.28, tall ? 82 : 70], [SPOT, tall ? 82 : 66], [S, seen(ctx, B.camera)]]);

  const ball = V(), chase = (t, v) => hop(span(t, SPOT, RAIL), v);
  // ---- the crown: ten fingers of metal, a wall between them, and a bead on every tip ----
  const crown = { melt: .13, limbs: Array.from({ length: SPOKES * 3 + 1 }, () => new Array(8).fill(0)) }, r = rng(5), reach = Array.from({ length: SPOKES }, () => .78 + .42 * r()), slant = Array.from({ length: SPOKES }, () => (r() - .5) * .24);
  function splash(open, high, melt) {
    const L = crown.limbs; crown.melt = melt;
    for (let i = 0; i < SPOKES; i++) {
      const a = i / SPOKES * TAU + slant[i], b = (i + 1) / SPOKES * TAU + slant[(i + 1) % SPOKES], q = reach[i], R = .40 * open, h = high * q, c = Math.cos(a), s = Math.sin(a), y = lerp(.42, .06, open), o = R + .16 * h, t = R + (.30 + .10 * q) * h;
      const l = L[i], m = L[SPOKES + i], w = L[2 * SPOKES + i], thick = lerp(.14, .085, open);
      l[0] = c * R; l[1] = y; l[2] = s * R; l[3] = thick; l[4] = c * o; l[5] = y + .42 * h; l[6] = s * o; l[7] = lerp(thick, .042, high);
      m[0] = l[4]; m[1] = l[5]; m[2] = l[6]; m[3] = l[7]; m[4] = c * t; m[5] = y + .80 * h; m[6] = s * t; m[7] = lerp(thick, .070, high);
      const o2 = 1 + .16 * h / Math.max(R, .05) * .5; w[0] = l[0] * o2; w[1] = y + .20 * h; w[2] = l[2] * o2; w[3] = thick; w[4] = Math.cos(b) * R * o2; w[5] = y + .20 * h; w[6] = Math.sin(b) * R * o2; w[7] = thick;
    }
    const k = L[3 * SPOKES], R = lerp(.47, .17, open); k[0] = k[2] = k[4] = k[6] = 0; k[1] = k[5] = lerp(.47, .09, open); k[3] = k[7] = R; return crown;
  }

  const X = new THREE.Quaternion(), turn0 = backA.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, A.dot.turn || 0, 0))), turn1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, B.dot.turn || 0, 0)), still = new THREE.Quaternion();
  const pos = V(), e = V(), l = V(), up = V(), M = new THREE.Matrix4(), men = water.u.uMen.value, clock = { from: null };
  const sound = cues([[.3, () => audio.play('stretch')], [HIT, () => { audio.play('splash', { k: 1.3 }); audio.note(1, { long: true }); }], [FALL + .1, () => audio.play('whoosh')], [SPOT, () => { audio.play('plip'); audio.play('crowd'); }], [RAIL, () => { audio.play('clink'); audio.note(3); }]]);

  return {
    seconds: S, flood: 0, blur: 0, sets: [B.scene], exposure: A.exposure, bloom: A.bloom,
    update(u, dt) {
      clock.from ??= app.t; const t = u * S, begin = clock.from, sweep = begin * 1.68, now = begin + t, inside = t >= HIT, k = ease(span(t, 1.2, 3)); this.exposure = lerp(A.exposure, B.exposure, k); this.bloom = lerp(A.bloom, B.bloom, k); sound(t);
      // It stands on the key, on the glass, on the grass and on the rail; everywhere else it is in the air, and the engine shapes it by its speed.
      const flying = t > .34 && t < HIT || t > FALL && t < SPOT || t > SPOT + .05 && t < RAIL; dot.floor = flying ? -3 : 0; dot.flow = t >= HIT && t < FALL + .3 ? .25 : 1; dot.tail = t >= HIT && t < FALL + .3 ? 0 : 1;
      this.blur = calm ? 0 : .32 * ease(span(t, FALL + .25, SPOT - .35)) * (1 - ease(span(t, SPOT - .2, SPOT + .1))); dot.ripple = .1; dot.glow = lerp(.12, .05, span(t, .5, 1)); dot.visible = true;
      // ---- Dot ----
      if (t < SPOT) path(t, pos); else hop(span(t, SPOT, RAIL), pos);
      if (t >= RAIL) pos.copy(home);
      const s = size(t);
      if (t < .85) { X.slerpQuaternions(turn0, still, ease(span(t, .24, .8))); if (t < .02) dot.between(A.dot.shape, A.dot.shape, 1); else dot.between(A.dot.shape, 'marble', ease(span(t, .02, .5))); }
      else if (t < SPOT) {
        X.copy(still); const q = t - HIT, open = q <= 0 ? 0 : easeOut(span(q, 0, .42)) * (1 - ease(span(t, FALL - .30, FALL + .42))), high = q <= 0 ? 0 : easeOut(span(q, .02, .62)) * (1 - ease(span(t, FALL - .42, FALL + .24)));
        dot.between(splash(open, high * .86, lerp(.16, .11, high)), crown, 1);
      } else { X.slerpQuaternions(still, turn1, ease(span(t, SPOT + .3, RAIL))); const w = span(t, RAIL - .22, S - .12); if (w <= 0) dot.between('marble', 'marble', 1); else if (w >= 1) dot.between(B.dot.shape, B.dot.shape, 1); else dot.between('marble', B.dot.shape, w); }
      // ---- the eye ----
      eye(t, e); mark(t, l); if (t > SPOT) { chase(t, ball); ball.y += s * .4; ball.lerp(lookB, ease(span(t, SPOT + .55, S - .12))); l.lerp(ball, ease(span(t, SPOT, SPOT + .3))); if (t > SPOT + .3) l.copy(ball); } lean(t, up).normalize();
      if (!calm && t > HIT && t < HIT + 1) { const q = t - HIT, z = .5 * Math.exp(-6 * q); e.x += z * Math.sin(q * 61); e.z += z * Math.sin(q * 47 + 1); }
      const fov = wide(t);
      rigA.position.copy(pos); rigA.scale.setScalar(s); rigB.position.copy(pos); rigB.scale.setScalar(s); const dim = ease(span(t, .1, .7)) * (1 - ease(span(t, RAIL - .7, RAIL))); rigA.dim(dim); rigB.dim(dim);
      if (!inside) {
        stage.visible = false; A.update(now, dt); A.radio.paint(now, sweep + t * 1.68, t > .8);
        dot.position.copy(pos).applyMatrix4(small); dot.quaternion.copy(turnA).multiply(X); dot.scale = s / K; if (t === 0) { dot.position.copy(A.dot.at); dot.rotation.set(0, A.dot.turn || 0, 0); dot.scale = A.dot.size; }
        e.applyMatrix4(small); l.applyMatrix4(small); up.applyQuaternion(turnA); aim(camera, e, l, up, fov); if (t === 0) app.view(null, A.camera); return A;
      }
      // ---- the pool that turns out to be a stadium ----
      const q = t - HIT, w = water.u, ringed = (t - SPOT) * 46;
      stage.visible = t < S - .02; B.update(now, dt); if (t < FALL + .5) A.radio.paint(now, sweep + t * 1.68, true);
      w.uT.value = q; w.uBig.value = 1 - .35 * ease(span(t, FALL, FALL + .8)); w.uDraw.value = 1 - ease(span(q, .7, 1.5)); w.uMenOn.value = ease(span(q, .15, .5));
      w.uHole.value = t < FALL - .12 ? 0 : 19.95 * ease(span(t, FALL - .12, 3.43)); w.uLift.value = span(t, 3.0, 3.9);
      w.uLevel.value = P * (1 - smooth(span(t, FALL - .02, 3.38))); w.uWake.value = t < SPOT ? 0 : ringed; drops.u.uT.value = q; drops.visible = q < 2.2;
      wake.material.uniforms.uR.value = Math.max(0, ringed); wake.material.uniforms.uK.value = t < SPOT ? 0 : 1.2 * (1 - span(ringed, 20, 62));
      for (let i = 0; i < 22; i++) { const o = B.players[i]; men[i].set(o.X, o.Z, o.team); marks.setMatrixAt(i, M.makeTranslation(o.X, .06, o.Z)); } marks.instanceMatrix.needsUpdate = true; marks.material.opacity = .9 * (1 - ease(span(t, SPOT + .4, RAIL)));
      const shown = t >= SPOT; for (const o of terraces) o.visible = shown; water.visible = ringed < 95;
      dot.position.copy(pos); dot.quaternion.copy(X); dot.scale = s; if (t >= S - 1e-6) { dot.position.copy(home); dot.rotation.set(0, B.dot.turn || 0, 0); dot.scale = B.dot.size; }
      if (u >= 1) app.view(null, B.camera); else aim(camera, e, l, up, fov);
      return B;
    },
    dispose() {
      dot.flow = 1; dot.tail = 1; dot.floor = B.dot.floor ?? 0;
      for (const o of terraces) o.visible = true; rigA.free(); rigB.free(); shell.removeFromParent(); stage.removeFromParent();
      stage.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); });
    },
  };
}
