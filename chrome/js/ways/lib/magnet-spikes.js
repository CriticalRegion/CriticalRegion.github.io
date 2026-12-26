// Ferrofluid: Dot pressed against the underside of a magnet, standing on end.
// A finely divided skin. Every spike sits on a hexagonal lattice, leans along the line of the field through its own foot, and the
// shader works the true slope out again for each pixel, so the points are sharp and the reflections stay clean at any distance.
import * as T from 'three';

export const STEP = .262;                                                     // distance between spikes, in radians of the body
const FN = /* glsl */`
uniform vec3 uRad; uniform float uH, uBend, uT, uHum, uWake, uSag, uTail; uniform vec3 uLean;
const float A = ${STEP};
vec2 cell(vec2 q) { vec2 k = vec2(q.x - q.y * .57735027, q.y * 1.15470054) / A, f = floor(k), r = k - f; vec2 b = f; float best = 9.; for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i & 1), float(i >> 1)), e = r - o; float d = e.x * e.x + e.y * e.y + e.x * e.y; if (d < best) { best = d; b = f + o; } } return b; }
vec2 place(vec2 c) { return vec2(c.x + c.y * .5, c.y * .8660254) * A; }
float rnd(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float tall(vec2 id, float th) {                                                // tallest under the middle, a second ridge under the outer pole, nothing behind
  float e = (.60 + .40 * cos(th * 1.05)) * (1. - smoothstep(1.35, 1.85, th)); e *= .93 + .14 * rnd(id);
  e *= smoothstep(0., .55, uWake * 2.9 - th * .95 - .25 * rnd(id + 7.)); return e * (1. + uHum * sin(uT * 7.5 - th * 3.1));
}
vec3 skin(vec2 q, out float lift) {
  float th = length(q); vec2 e = th > 1e-5 ? q / th : vec2(1., 0.); float s = sin(th), c = cos(th);
  vec3 P = vec3(e.x * s, -c, e.y * s) * uRad; P.y -= uSag * (1. - smoothstep(0., 1.2, th)); float tl = smoothstep(1.45, 3.1416, th); P.y += uTail * tl * tl * tl; P.xz *= 1. - min(.72, uTail * 1.1) * tl * (1. - tl * .3); lift = 0.; vec2 id0 = cell(q);
  for (int i = 0; i < 7; i++) {
    vec2 o = i == 0 ? vec2(0.) : i == 1 ? vec2(1., 0.) : i == 2 ? vec2(0., 1.) : i == 3 ? vec2(-1., 1.) : i == 4 ? vec2(-1., 0.) : i == 5 ? vec2(0., -1.) : vec2(1., -1.);
    vec2 id = id0 + o, k = place(id); float t = length(k); if (t > 1.9) continue; vec2 u = t > 1e-5 ? k / t : vec2(1., 0.);
    vec2 v = q - k; float d = sqrt(dot(v, v) / (A * A) + .0011) - .033, w = mix(exp(-4.9 * d), pow(max(0., 1. - 1.75 * d), 1.7), .5), h = tall(id, t) * w; lift += h;
    float st = sin(t), ct = cos(t); vec3 N = normalize(vec3(u.x * st, -ct, u.y * st) / uRad);
    float r = h * uH; P += N * r + (vec3(0., 1., 0.) * uBend * st * st + vec3(u.x, 0., u.y) * .10 * st + uLean) * r * r / max(uH, .02);
  }
  return P;
}`;

export function spikes(ctx, o = {}) {
  const k = o.fine || 13, a = STEP / k, top = 2.35, n = Math.ceil(top / a * 1.2), id = new Map(), pos = [], idx = [], S3 = Math.sqrt(3) / 2;
  const add = (i, j) => { const x = (i + j * .5) * a, y = j * S3 * a; if (x * x + y * y > top * top) return -1; const key = i * 4096 + j; let v = id.get(key); if (v != null) return v; // crowd the points of the mesh towards the tips
    const ci = Math.round(i / k), cj = Math.round(j / k); let bx = 0, by = 0, bd = 9; for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) { const X = (ci + p + (cj + q) * .5) * STEP, Y = (cj + q) * S3 * STEP, d = (x - X) ** 2 + (y - Y) ** 2; if (d < bd) { bd = d; bx = X; by = Y; } }
    const vx = x - bx, vy = y - by, hex = Math.max(Math.abs(vx), Math.abs(vx * .5 + vy * S3), Math.abs(vx * .5 - vy * S3)) / (STEP / 2), s = Math.pow(Math.min(hex, 1), .75); v = pos.length / 3; pos.push(bx + vx * s, by + vy * s, 0); id.set(key, v); return v; };
  for (let j = -n; j < n; j++) for (let i = -n - (j >> 1); i < n - (j >> 1); i++) { const p = add(i, j), q = add(i + 1, j), r = add(i, j + 1), s = add(i + 1, j + 1); if (p >= 0 && q >= 0 && r >= 0) idx.push(p, r, q); if (q >= 0 && s >= 0 && r >= 0) idx.push(q, r, s); }
  const base = pos.length / 3, R = 18, Q = 72; for (let j = 0; j <= R; j++) for (let i = 0; i <= Q; i++) { const t = 2.26 + (Math.PI - 2.2601) * j / R, w = i / Q * Math.PI * 2; pos.push(Math.cos(w) * t, Math.sin(w) * t, 0); if (j < R && i < Q) { const v = base + j * (Q + 1) + i; idx.push(v, v + 1, v + Q + 1, v + 1, v + Q + 2, v + Q + 1); } }   // the smooth far side
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const d = ctx.dot.u;
  const u = { uEnv: d.uEnv, uEye: { value: new T.Vector3(.3, .8, .5) }, uTint: d.uTint, uRes: d.uRes, uRad: { value: new T.Vector3(.86, .42, .86) }, uH: { value: 0 }, uBend: { value: .55 }, uT: { value: 0 }, uHum: { value: .1 }, uWake: { value: 1 }, uSag: { value: 0 }, uTail: { value: 0 }, uLean: { value: new T.Vector3() } };
  const m = new T.Mesh(g, new T.RawShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, uniforms: u,
    vertexShader: `precision highp float; precision highp int; in vec3 position; uniform mat4 projectionMatrix, viewMatrix, modelMatrix; out vec2 vQ; out vec3 vW; ${FN} void main() { float l; vQ = position.xy; vec4 w = modelMatrix * vec4(skin(vQ, l), 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float; precision highp int; uniform samplerCube uEnv; uniform vec3 uEye, uTint, cameraPosition; uniform float uRes; uniform mat4 modelMatrix; in vec2 vQ; in vec3 vW; out vec4 outC; ${FN}
    void main() { float l, b; vec2 fx = fwidth(vQ); float e = clamp(max(fx.x, fx.y) * .7, .0012, .03); vec3 p = skin(vQ, l), n = normalize(mat3(modelMatrix) * cross(skin(vQ + vec2(e, 0.), b) - p, skin(vQ + vec2(0., e), b) - p)), d = normalize(vW - cameraPosition);
      if (dot(n, d) > 0.) n = -n; vec3 r = reflect(d, n); float f = pow(1. - clamp(dot(n, -d), 0., 1.), 5.);
      vec3 rx = dFdx(r), ry = dFdy(r); float g = max(dot(rx, rx), dot(ry, ry)), blur = clamp(.5 * log2(g * uRes * uRes * .25 + 1e-6), 0., 3.6);
      vec3 col = textureLod(uEnv, r, blur).rgb; float th = length(vQ); vec2 q = th > 1e-5 ? vQ / th : vec2(1., 0.); vec3 out0 = normalize(mat3(modelMatrix) * vec3(q.x * sin(th), -cos(th), q.y * sin(th)));
      float deep = smoothstep(.0, .06, uH) * (1. - smoothstep(.02, .55, l)), face = smoothstep(-.35, .55, dot(r, out0));            // down between the spikes it sees mostly itself
      vec3 self = textureLod(uEnv, reflect(d, out0), 4.).rgb * .38; col = mix(col, self, deep * .72 * (1. - .55 * face)); col *= mix(1., mix(.30, 1., smoothstep(.0, .45, l)), smoothstep(.0, .12, uH));
      col *= mix(uTint, vec3(1.), f) * 1.18; float a = dot(r, uEye), s = max(.0010, (abs(dFdx(a)) + abs(dFdy(a))) * .6); col += vec3(1., .985, .96) * 22. * min(1., .003 / s) * smoothstep(.9962 - s, .9962 + s, a);
      outC = vec4(clamp(col, 0., 50.), 1.); }` }));
  m.frustumCulled = false; m.layers.set(2); m.u = u; ctx.camera.layers.enable(2); return m;
}

/** Threads: each is held at two points, fat where it is held and hair-thin between. ends: put(i, ax, ay, az, bx, by, bz, thin, flare) */
export function threads(ctx, n) {
  const g = new T.InstancedBufferGeometry(), c = new T.CylinderGeometry(1, 1, 1, 7, 34, true).translate(0, .5, 0); g.index = c.index; g.setAttribute('position', c.attributes.position); const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage), b = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('aA', a); g.setAttribute('aB', b); g.instanceCount = n; const d = ctx.dot.u;
  const u = { uEnv: d.uEnv, uEye: { value: new T.Vector3(.3, .8, .5) }, uTint: d.uTint, uT: { value: 0 }, uWave: { value: .02 }, uBeads: { value: 0 }, uLight: { value: new T.Color(0, 0, 0) } };
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u,
    vertexShader: `attribute vec4 aA, aB; uniform float uT, uWave, uBeads; varying vec3 vN, vW; varying float vS;
    void main() { float y = position.y, id = float(gl_InstanceID); vec3 D = aB.xyz - aA.xyz; float L = max(length(D), 1e-4); vec3 T = D / L, X = normalize(cross(T, vec3(.31, .17, .93))), Z = cross(X, T); float dA = y * L, dB = (1. - y) * L;
      float R = aA.w * (1. + uBeads * .9 * pow(.5 + .5 * sin(y * L * 9. + id * 2.4 - uT * 5.), 6.)) + aB.w * (exp(-dA * 9.) * .8 + exp(-dB * 7.)); vec3 c = mix(aA.xyz, aB.xyz, y) + (X * sin(y * 7. + uT * 11. + id) + Z * cos(y * 5. - uT * 9. + id * 1.7)) * uWave * 4. * y * (1. - y);
      vec3 n = X * position.x + Z * position.z; vS = y; vN = normalize(mat3(modelMatrix) * n); vec4 w = modelMatrix * vec4(c + n * R, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform samplerCube uEnv; uniform vec3 uEye, uTint, uLight; varying vec3 vN, vW; varying float vS; void main() { vec3 n = normalize(vN), d = normalize(vW - cameraPosition), r = reflect(d, n); float f = pow(1. - clamp(dot(n, -d), 0., 1.), 5.); vec3 c = textureLod(uEnv, r, 1.2).rgb * mix(uTint, vec3(1.), f); c += vec3(1., .985, .96) * 9. * smoothstep(.975, .995, dot(r, uEye)) + uLight * (.35 + .65 * dot(n, -d)); gl_FragColor = vec4(min(c, vec3(40.)), 1.); }` }));
  m.frustumCulled = false; m.layers.set(2); m.u = u; m.count = n; m.put = (i, ax, ay, az, bx, by, bz, thin, flare) => { a.setXYZW(i, ax, ay, az, thin); b.setXYZW(i, bx, by, bz, flare); }; m.done = () => { a.needsUpdate = b.needsUpdate = true; }; return m;
}
