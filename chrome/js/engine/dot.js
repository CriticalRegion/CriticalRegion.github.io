// Dot: liquid chrome, drawn as one smooth surface. Set where it is and what it is; it does the rest.
import * as THREE from 'three';
import { SHAPES, LIMBS, SLABS, SLOTS, PLATES } from './shapes.js';
import { clamp, ease, lerp } from './maths.js';
import { Liquid, pour, alike, heart, BEADS, DROPS } from './liquid.js';

const FRAG = /* glsl */`
precision highp float;
#define NL ${SLOTS}
#define NS ${PLATES}
#define NB ${BEADS}
#define ND ${DROPS}
uniform vec4 uA[NL], uB[NL], uC[NS], uH[NS], uTail[NB], uD[ND], uE[ND], uWave; uniform int uNL, uNS, uNT, uND; uniform float uK, uFloor, uScale, uT, uRip, uGlow, uFade, uRough, uKT, uLip, uPlant, uFoot, uAmp; uniform vec2 uRing; uniform vec3 uTint, uGlowC, uEye, uLo, uHi, uBLo, uBHi, uTLo, uTHi, uPiv, uHeart, uAxis; uniform mat3 uMi; uniform samplerCube uEnv; uniform float uPx, uRes;
uniform mat4 projectionMatrix, viewMatrix, modelMatrix; uniform vec3 cameraPosition; uniform mat4 uInv; in vec3 vP; out vec4 outC;
bool gB = false, gT = false; int gN = 0, gI[ND];          // which parts this ray can touch at all. The rest cost nothing
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * h * k * (1. / 6.); }
float body(vec3 p) {
  float d = 1e3; vec3 q = uPiv + uMi * (p - uPiv);          // undo the stretch, then measure the shape at rest
  if (uRing.x != 0. || uRing.y != 0.) { vec3 o = q - uHeart; float r2 = dot(o, o) + 1e-5, c = dot(o, uAxis) * inversesqrt(r2), c2 = c * c; q = uHeart + o / (1. + (uRing.x * c * (2.5 * c2 - 1.5) + uRing.y * (4.375 * c2 * c2 - 3.75 * c2 + .375)) * mix(1., smoothstep(0., .22, p.y - uFloor), uPlant) * r2 / (r2 + .004)); }
  for (int i = 0; i < NL; i++) { if (i >= uNL) break; vec3 a = uA[i].xyz, ba = uB[i].xyz - a, pa = q - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.); d = smin(d, length(pa - ba * h) - mix(uA[i].w, uB[i].w, h), uK); }
  for (int i = 0; i < NS; i++) { if (i >= uNS) break; vec3 o = q - uC[i].xyz, w = abs(o) - uH[i].xyz + uC[i].w; float s = length(max(w, 0.)) + min(max(w.x, max(w.y, w.z)), 0.) - uC[i].w; if (uH[i].w > .001) { vec3 r = max(uH[i].xyz, .001); float k0 = length(o / r), k1 = length(o / (r * r)); s = mix(s, k0 * (k0 - 1.) / max(k1, 1e-4), uH[i].w); } d = smin(d, s, uK); }
  // the skin is never quite still: three slow swells of different lengths, each running its own way
  d += uRip * .016 * (sin(dot(q, vec3(5.1, 2.2, 3.4)) - uT * 1.9) + .55 * sin(dot(q, vec3(-5.6, 6.1, 5.0)) - uT * 2.9) + .24 * sin(dot(q, vec3(3.0, -9.5, 8.6)) - uT * 4.3)) * smoothstep(-.02, .12, p.y - uFloor);
  if (uAmp > 0.) { float r = length(q - uWave.xyz), f = r - uWave.w * 2.6; d -= uAmp * cos(f * 23.) * exp(-f * f * 14.) * smoothstep(0., .1, p.y - uFloor); }        // a ring running out from the last knock
  return d * uLip;
}
// The late mass: one smooth curve through the beads, with a thickness that changes smoothly along it, so there is never a joint to see.
float tail(vec3 p) {
  float t = 1e3, s = 0.; for (int i = 0; i < NB - 1; i++) { vec4 A = uTail[i], B = uTail[i + 1] - A; vec3 q = p - A.xyz; float h = clamp(dot(q, B.xyz) / max(dot(B.xyz, B.xyz), 1e-7), 0., 1.), e = length(q - B.xyz * h) - A.w - B.w * h; if (e < t) { t = e; s = float(i) + h; } }
  vec4 C; for (int k = 0; k < 3; k++) {
    int j = min(int(s + .5), NB - 1); vec4 M = uTail[j], A = j > 0 ? uTail[j - 1] : 2. * M - uTail[1], B = j < NB - 1 ? uTail[j + 1] : 2. * M - uTail[NB - 2], c2 = A - 2. * M + B, c1 = M - A; float u = s - float(j) + .5; C = .5 * (c2 * u * u + 2. * c1 * u + A + M); if (k == 2) break;
    vec4 V = c2 * u + c1; vec3 D = p - C.xyz; float l = max(length(D), 1e-4), g = dot(D, V.xyz) / l; s = clamp(s + clamp((g + V.w) / max((dot(V.xyz, V.xyz) - dot(D, c2.xyz) - g * g) / l - c2.w, .02), -.4, .4), 0., float(NB - 1));
  }
  return length(p - C.xyz) - C.w;
}
float map(vec3 p) {
  float d = gB ? body(p) : 1e3;
  if (gT) d = smin(d, tail(p), uKT);
  float f = uFloor - p.y; if (uFoot != 0.) d -= uFoot * exp(-f * f * 70.); d = -smin(-d, -f, .042);          // mercury does not wet what it stands on: its edge is fat and round
  for (int j = 0; j < ND; j++) { if (j >= gN) break; int i = gI[j]; vec4 D = uD[i], E = uE[i]; vec3 q = p - D.xyz; q.y /= E.w; float h = clamp(dot(q, E.xyz) / max(dot(E.xyz, E.xyz), 1e-7), -1., 1.); d = smin(d, (length(q - E.xyz * h) - D.w) * min(E.w, 1.), max(abs(D.w) * 1.1, .03)); }
  return d;
}
bool hit(vec3 ro, vec3 inv, vec3 lo, vec3 hi, inout float a, inout float b) { vec3 t0 = (lo - ro) * inv, t1 = (hi - ro) * inv, mn = min(t0, t1), mx = max(t0, t1); float n = max(max(mn.x, max(mn.y, mn.z)), 0.), f = min(mx.x, min(mx.y, mx.z)); if (n >= f) return false; a = min(a, n); b = max(b, f); return true; }
void main() {
  vec3 ro = (uInv * vec4(cameraPosition, 1.)).xyz, rd = normalize(vP - ro), inv = 1. / rd; float t = 1e9, far = 0.;
  gB = hit(ro, inv, uBLo, uBHi, t, far); if (uNT > 0) gT = hit(ro, inv, uTLo, uTHi, t, far);
  for (int i = 0; i < ND; i++) { if (i >= uND) break; vec3 o = uD[i].xyz - ro; float R = max(uD[i].w, 0.) * 1.4 + length(uE[i].xyz) + .02, b = dot(o, rd), q = dot(o, o) - b * b; if (q < R * R && b > -R) { float w = sqrt(R * R - q); t = min(t, max(b - w, 0.)); far = max(far, b + w); gI[gN++] = i; } }
  if (t >= far) discard;
  // The silhouette is softened by how near a ray came to the surface, in pixels, so the edge is as smooth as everything else in the picture.
  float d = 0., best = 1e9, tb = t; for (int i = 0; i < 90; i++) { d = map(ro + rd * t); float q = d / max(t * uPx, 2e-4); if (q < best) { best = q; tb = t; } if (q < .25) break; t += d * .86; if (t > far) break; } t = tb; float cover = clamp(1.25 - best, 0., 1.); if (cover < .01) discard;
  vec3 p = ro + rd * t; vec2 e = vec2(1, -1) * max(.0016, t * uPx * .75); vec3 n = normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
  float ao = clamp(map(p + n * .10) / .10, 0., 1.);
  vec3 wn = normalize(mat3(modelMatrix) * n), wd = normalize(mat3(modelMatrix) * rd); if (dot(wn, wd) > 0.) wn = normalize(wn - wd * dot(wn, wd) * 1.02); vec3 r = reflect(wd, wn);
  float f = pow(1. - clamp(dot(wn, -wd), 0., 1.), 5.);
  vec3 rx = dFdx(r), ry = dFdy(r); float g = max(dot(rx, rx), dot(ry, ry)), blur = clamp(.5 * log2(g * uRes * uRes * .25 + 1e-6), 0., 3.2);
  vec3 col = textureLod(uEnv, r, max(uRough * 6., blur)).rgb * mix(uTint, vec3(1.), f); col = mix(col * .35, col, mix(1., ao, .75));
  float a = dot(r, uEye), s = max(.0008, (abs(dFdx(a)) + abs(dFdy(a))) * .6); col += vec3(1., .985, .96) * 26. * min(1., .0022 / s) * smoothstep(.9976 - s, .9976 + s, a) + vec3(.9, .95, 1.) * .35 * smoothstep(.93, 1., dot(r, uEye));   // the bright spot that is its eye
  col += uGlowC * uGlow * pow(clamp(dot(wn, -wd), 0., 1.), 3.);
  vec4 q = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.); gl_FragDepth = clamp((q.z / q.w) * .5 + .5, 0., 1.); outC = vec4(clamp(col, vec3(0.), vec3(mix(1.6, 60., smoothstep(.55, 1., cover)))), uFade * cover);
}`;
const VERT = /* glsl */`precision highp float; in vec3 position; uniform mat4 projectionMatrix, viewMatrix, modelMatrix; uniform vec3 uLo, uHi; out vec3 vP;
void main() { vP = mix(uLo, uHi, position * .5 + .5); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(vP, 1.); }`;

const seen = new WeakMap(), ours = new Set(Object.values(SHAPES));   // only the fixed shapes are remembered: a room may be moving its own
const flat = (shape) => {                                  // pad a shape so that any two can be blended limb by limb. Spare limbs hide inside real ones, too deep to swell them
  if (seen.has(shape)) return seen.get(shape);
  const L = [], S = [], src = shape.limbs || []; const mid = src.length ? src : [[0, .3, 0, .001, 0, .3, 0, .001]];
  for (let i = 0; i < LIMBS; i++) L.push(i < src.length ? src[i] : (l => [l[0], l[1], l[2], src.length ? l[3] - (shape.melt || .1) * 1.05 : -.3, l[4], l[5], l[6], src.length ? l[7] - (shape.melt || .1) * 1.05 : -.3])(mid[i % mid.length]));
  for (let i = 0; i < SLABS; i++) S.push(shape.slabs?.[i] ? [...shape.slabs[i], 0].slice(0, 8) : [0, .2, 0, 0, 0, 0, -.4, 0]);
  const f = { L, S, melt: shape.melt, nl: src.length, ns: shape.slabs?.length || 0, key: shape, own: !ours.has(shape), change: shape.change }; f.heart = heart(L, S, f.nl, f.ns); if (ours.has(shape)) seen.set(shape, f); return f;
};

const NEW = { uTail: BEADS, uD: DROPS, uE: DROPS };
export class Dot {
  constructor() {
    const v4 = n => Array.from({ length: n }, () => new THREE.Vector4()), v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) }), n = value => ({ value });
    this.u = { uA: n(v4(SLOTS)), uB: n(v4(SLOTS)), uC: n(v4(PLATES)), uH: n(v4(PLATES)), uNL: n(1), uNS: n(0), uK: n(.2), uFloor: n(0), uScale: n(1), uT: n(0), uRip: n(0), uGlow: n(0), uFade: n(1), uRough: n(0), uTint: n(new THREE.Color(.93, .945, .96)), uGlowC: n(new THREE.Color(1, .55, .2)), uEye: v3(0, 1, 0), uBox: v3(1, 1, 1), uEnv: n(null), uPx: n(.001), uRes: n(256), uInv: n(new THREE.Matrix4()),
      uLo: v3(-1, 0, -1), uHi: v3(1, 1, 1), uBLo: v3(-1, 0, -1), uBHi: v3(1, 1, 1), uTLo: v3(), uTHi: v3(), uPiv: v3(), uHeart: v3(), uAxis: v3(0, 1, 0), uMi: n(new THREE.Matrix3()), uRing: n(new THREE.Vector2()), uWave: n(new THREE.Vector4()), uAmp: n(0), uLip: n(1), uKT: n(.1), uPlant: n(1), uFoot: n(0), uNT: n(0), uND: n(0) };
    for (const k in NEW) this.u[k] = n(v4(NEW[k]));
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.RawShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, transparent: true, depthWrite: true, glslVersion: THREE.GLSL3 })); this.mesh.renderOrder = -1;
    Object.assign(this.mesh.material, { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });     // leaves a hole in the picture's alpha where Dot is, so that post.js can keep Dot sharp when the camera blurs
    this.mesh.name = 'dot'; this.mesh.frustumCulled = false; this.mesh.onBeforeRender = (r, s, cam) => { this.u.uInv.value.copy(this.mesh.matrixWorld).invert(); const t = r.getRenderTarget(), h = t ? t.height : r.domElement.height; this.u.uPx.value = 2 / (cam.projectionMatrix.elements[5] * h); };
    this.position = this.mesh.position; this.rotation = this.mesh.rotation; this.quaternion = this.mesh.quaternion;
    this.scale = .22; this.floor = 0; this.ripple = .15; this.glow = 0; this.squash = { x: 1, v: 0 }; this.lookAt = null; this.eye = new THREE.Vector3(.3, .8, .5).normalize(); this.visible = true;
    this.flow = 1; this.tail = 1; this.ground = null; this.calm = false; this.liquid = new Liquid();
    this.cur = flat(SHAPES.drop); this.from = this.cur; this.next = this.cur; this.m = 1; this.dur = 1; this.shape = 'drop'; this._pose(1);
  }
  /** Become something else. name is in shapes.js, or pass a shape object. The new thing grows out of the old one; how = 'sink' goes down into a puddle and comes up again. */
  to(name, seconds = 1.1, how) { const s = typeof name === 'string' ? SHAPES[name] : name; if (!s) throw new Error('Dot has no shape called ' + name); this.shape = typeof name === 'string' ? name : 'custom'; this.next = flat(s); this.how = how; this.m = seconds > 0 ? 0 : 1; this.dur = seconds || 1; if (seconds) { this.from = this._snap(); this._pose(0); } else { this.from = this.next; this._pose(1); } return this; }
  /** Drive a morph by hand, 0 to 1. Good inside a journey, where time can be scrubbed. how: 'pour' (what it does by itself), 'match' (limb by limb), 'sink' (through a puddle). */
  between(a, b, k, how) { this.from = flat(typeof a === 'string' ? SHAPES[a] : a); this.next = flat(typeof b === 'string' ? SHAPES[b] : b); this.shape = k > .5 ? b : a; this.how = how; this.m = 1; this._pose(clamp(k)); return this; }
  /** A small happy bounce, up and down. */
  jiggle(k = 1) { this.squash.v += 5 * k; return this; }
  /** Hit it. direction is the way the blow goes, in the world; strength 1 is a good one. It squeezes, rings, and a wave runs out from where it was struck. */
  knock(direction, strength = 1) { this.liquid.kicks.push({ x: direction.x, y: direction.y, z: direction.z, k: strength }); return this; }
  /** Throw off drops: count of them, at about velocityWorld (metres a second), scattered by spread (0 a jet, 1 a burst). They fly, land, roll, come back and snap in by themselves. */
  spill(count = 3, velocityWorld = null, spread = .35) { this.liquid.at ||= this.position.clone(); this.liquid.core ||= .2; this.liquid.scale = this.scale; this.liquid.spill(this, count, velocityWorld, spread); return this; }
  /** Still, whole and round, at once: no tail, no drops, no ringing. */
  quiet() { this.squash.v = 0; this.liquid.quiet(); return this; }
  look(v) { this.lookAt = v; return this; }
  _snap() { const u = this.u, nl = u.uNL.value, ns = u.uNS.value, f = { L: u.uA.value.slice(0, nl).map((a, i) => { const b = u.uB.value[i]; return [a.x, a.y, a.z, a.w, b.x, b.y, b.z, b.w]; }), S: u.uC.value.slice(0, ns).map((c, i) => { const h = u.uH.value[i]; return [c.x, c.y, c.z, h.x, h.y, h.z, c.w, h.w]; }), melt: u.uK.value, nl, ns, own: true, change: this._k >= 1 ? this.next?.change : null }; f.heart = heart(f.L, f.S, nl, ns); return f; }
  _pose(k) {
    const { from: A, next: B } = this; this._k = k; const HA = A.heart, HB = B.heart, h = this.heart ||= { x: 0, y: 0, z: 0, r: .2, V: .1 }, w = ease(clamp((k - .1) / .62)); for (const c in h) h[c] = lerp(HA[c], HB[c], w);
    if (k <= 0) return this._full(A); if (k >= 1) return this._full(B);
    const how = this.how || A.change || B.change || (alike(A, B) ? 'match' : 'pour'); if (how === 'sink') return this._sink(k); const p = pour(A, B, k, how); this._write(p.L, p.S, p.melt, k, p.nl, p.ns);
  }
  _full(f) { this._write(f.L, f.S, f.melt, 1, f.nl, f.ns); }
  _pad(f) { if (f.L.length >= LIMBS && f.S.length >= SLABS) return f; const shape = { limbs: f.L.slice(0, LIMBS), slabs: f.S.slice(0, SLABS), melt: f.melt }; return f.pad ||= flat(shape); }
  _sink(k) {
    const A = this._pad(this.from), B = this._pad(this.next), down = ease(clamp(k / .48)), up = ease(clamp((k - .36) / .64)), sag = down * (1 - up), sharp = ease(clamp((k - .7) / .3));
    const mix = (a, b, y) => a.map((v, i) => { let w = lerp(v, b[i], up); return y.includes(i) ? w * (1 - .80 * sag) + .03 * sag : w; });
    const L = A.L.map((a, i) => { const m = mix(a, B.L[i], [1, 5]); m[3] = Math.max(m[3], -.3) + .02 * sag; m[7] += .02 * sag; return m; }), S = A.S.map((a, i) => mix(a, B.S[i], [1, 4]));
    this._write(L, S, lerp(A.melt, B.melt, sharp) + .16 * Math.max(sag, down * (1 - sharp) * .8), k);
  }
  _write(L, S, melt, k, NL, NS) {
    const u = this.u; let x = .2, y = .2, z = .2, low = 0, nl = 0, ns = 0; const cl = Math.min(NL ?? L?.length ?? 0, SLOTS), cs = Math.min(NS ?? S?.length ?? 0, PLATES);
    for (let i = 0; i < cl; i++) { const l = L[i]; u.uA.value[i].set(l[0], l[1], l[2], l[3]); u.uB.value[i].set(l[4], l[5], l[6], l[7]); if (Math.max(l[3], l[7]) > -.2) nl = i + 1; for (let o = 0; o < 8; o += 4) { const r = Math.max(l[o + 3], 0); x = Math.max(x, Math.abs(l[o]) + r); y = Math.max(y, l[o + 1] + r); low = Math.min(low, l[o + 1] - r); z = Math.max(z, Math.abs(l[o + 2]) + r); } }
    for (let i = 0; i < cs; i++) { const s = S[i]; u.uC.value[i].set(s[0], s[1], s[2], s[6]); u.uH.value[i].set(s[3], s[4], s[5], s[7] || 0); if (s[6] > -.3) ns = i + 1; x = Math.max(x, Math.abs(s[0]) + s[3]); y = Math.max(y, s[1] + s[4]); low = Math.min(low, s[1] - s[4]); z = Math.max(z, Math.abs(s[2]) + s[5]); }
    if (NL == null && k >= 1) { nl = this.next?.nl ?? nl; ns = this.next?.ns ?? ns; } u.uNL.value = nl; u.uNS.value = ns; u.uK.value = Math.max(melt, .004); const g = melt * .35 + .06; u.uBox.value.set(x + g, y + g, z + g); this._low = low - melt * .35 - .02;
  }
  update(dt, t, camera, scene) {
    const u = this.u, k0 = this._k; if (this.m < 1) { this.m = Math.min(1, this.m + dt / this.dur); this._pose(this.m); }
    if (this._kw < 1 && k0 >= 1 || k0 < 1 && this._k >= 1) this.liquid.kicks.push({ x: 0, y: 1, z: 0, k: .22 * this.flow }); this._kw = this._k;                        // the last of it arrives, and the whole thing rings a little
    this.mesh.scale.setScalar(this.scale); this.mesh.visible = this.visible && this.scale > 1e-4; u.uT.value = t; u.uRip.value = this.ripple * (this.calm ? .5 : 1); u.uGlow.value = this.glow; this.liquid.update(this, dt, camera, scene);
    if (camera) { const e = this._e ||= new THREE.Vector3(), c = this._c ||= new THREE.Vector3(); c.copy(camera.position).sub(this.position).normalize(); e.set(.25, .75, 0); if (this.lookAt) { e.copy(this.lookAt).sub(this.position).normalize().multiplyScalar(.75); e.y += .45; } e.add(c.multiplyScalar(.9)).normalize(); this.eye.lerp(e, 1 - Math.exp(-6 * dt)).normalize(); u.uEye.value.copy(this.eye); }
  }
}
