// One sheet of liquid silk: a grid of 56 by 24 points set by hand each frame, drawn through a smooth spline on a fine mesh. The folds that run along it are
// worked out for every pixel, not for every corner of the mesh, and what it reflects is broad and soft, so light runs along the folds and nothing breaks into rings.
import * as T from 'three';
export const NX = 56, NY = 24;
const FOLDS = `uniform float uT, uFold, uPleat;
    // how far the cloth stands out at a point of the sheet (0..1 along, 0..1 across), in metres. uFold: how deep the folds are. uPleat: 0 they stream along it with the wind, 1 they have swung round to hang upright, as in a coat
    float folds(vec2 p) {
      float x = p.x - .5, lazy = .9 * sin(p.x * 3.1 - uT * 1.5) + .45 * sin(p.x * 6.3 - uT * 2.7 + 1.), hang = .9 * sin(p.y * 3.4 + 1.) + .7 * sin(x * 17.), a = mix(p.y * 23. + lazy + p.x * 3.4, x * 62. + hang, uPleat), b = mix(p.y * 37. - lazy * 1.1 - p.x * 3.6 + 1.7, x * 97. - hang * 1.4, uPleat), open = .5 + .5 * sin(p.x * 4.4 - uT * 2.1 + p.y * 2.), s = .5 + .5 * sin(a), q = .5 + .5 * sin(b);
      return (s * s * (3. - 2. * s) * mix(.085 * (.45 + .85 * open), .036, uPleat) + q * q * mix(.026 * (1.25 - open), .012, uPleat)) * uFold; }`;
export function sheet(ctx) {
  const data = new Float32Array(NX * NY * 4), tex = new T.DataTexture(data, NX, NY, T.RGBAFormat, T.FloatType); tex.needsUpdate = true;
  // the outline: a long soft-cornered shape, one clean curve all the way round
  const pos = [], edge = [], idx = [], small = ctx.phone, U = small ? 120 : 200, W = small ? 60 : 100, round = (x, y) => { const m = Math.max(Math.abs(x), Math.abs(y)); if (m < 1e-6) return [0, 0]; const k = m / Math.pow(Math.abs(x) ** 3.4 + Math.abs(y) ** 3.4, 1 / 3.4), q = 1 + (k - 1) * m * m; return [x * q, y * q]; };
  for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) { const [x, y] = round(i / U * 2 - 1, j / W * 2 - 1); pos.push(x * .5 + .5, y * .5 + .5, 0); edge.push(0, 0, 0, 0); if (i < U && j < W) { const a = j * (U + 1) + i; idx.push(a, a + 1, a + U + 1, a + 1, a + U + 2, a + U + 1); } }
  const rim = [], q = (n, f) => { for (let i = 0; i < n; i++) rim.push(f(i / n * 2 - 1)); }; q(U, x => [x, -1]); q(W, y => [1, y]); q(U, x => [-x, 1]); q(W, y => [-1, -y]); const base = pos.length / 3, R = 9;
  rim.forEach(([x, y], i) => { const p = round(x, y), a = round(...rim[(i + rim.length - 1) % rim.length]), b = round(...rim[(i + 1) % rim.length]), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ox = (b[1] - a[1]) / l, oy = -(b[0] - a[0]) / l; for (let k = 0; k <= R; k++) { const w = k / R * Math.PI * 2; pos.push(p[0] * .5 + .5, p[1] * .5 + .5, 0); edge.push(ox, oy, Math.cos(w), Math.sin(w)); if (k < R) { const c = base + i * (R + 1) + k, d = base + (i + 1) % rim.length * (R + 1) + k; idx.push(c, d, c + 1, d, d + 1, c + 1); } } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aE', new T.Float32BufferAttribute(edge, 4)); g.setIndex(idx); const d = ctx.dot.u, u = { uEnv: d.uEnv, uTint: d.uTint, uRes: d.uRes, uP: { value: tex }, uRim: { value: .01 }, uT: { value: 0 }, uFold: { value: 1 }, uPleat: { value: 0 }, uMid: { value: new T.Vector3() }, uGo: { value: 0 }, uCity: { value: 1 }, uK: { value: 1 } };
  const m = new T.Mesh(g, new T.RawShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, uniforms: u, vertexShader: `precision highp float; precision highp int; precision highp sampler2D; in vec3 position; in vec4 aE; uniform mat4 projectionMatrix, viewMatrix, modelMatrix; uniform sampler2D uP; uniform float uRim; out vec3 vN, vW, vA, vB; out vec2 vU; out float vR; ${FOLDS}
    void main() { vR = 0.; vec2 g = position.xy * vec2(${NX - 1}., ${NY - 1}.), b = floor(g), f = g - b; vec3 P = vec3(0.), A = vec3(0.), B = vec3(0.); vec4 wx, wy, dx, dy; vec2 f2 = f * f, f3 = f2 * f;
      wx = vec4(1. - 3. * f.x + 3. * f2.x - f3.x, 4. - 6. * f2.x + 3. * f3.x, 1. + 3. * f.x + 3. * f2.x - 3. * f3.x, f3.x) / 6.; wy = vec4(1. - 3. * f.y + 3. * f2.y - f3.y, 4. - 6. * f2.y + 3. * f3.y, 1. + 3. * f.y + 3. * f2.y - 3. * f3.y, f3.y) / 6.;
      dx = vec4(-1. + 2. * f.x - f2.x, -4. * f.x + 3. * f2.x, 1. + 2. * f.x - 3. * f2.x, f2.x) * .5; dy = vec4(-1. + 2. * f.y - f2.y, -4. * f.y + 3. * f2.y, 1. + 2. * f.y - 3. * f2.y, f2.y) * .5;
      for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) { vec3 p = texelFetch(uP, clamp(ivec2(b) + ivec2(i - 1, j - 1), ivec2(0), ivec2(${NX - 1}, ${NY - 1})), 0).xyz; P += p * wx[i] * wy[j]; A += p * dx[i] * wy[j]; B += p * wx[i] * dy[j]; }
      A *= ${NX - 1}.; B *= ${NY - 1}.; vec3 n = normalize(cross(A, B) + 1e-7); P += n * folds(position.xy); if (aE.z != 0. || aE.w != 0.) { vec3 o = normalize(A * aE.x + B * aE.y + 1e-7), r = o * aE.z + n * aE.w; P += r * uRim; n = r; vR = 1.; }
      vA = mat3(modelMatrix) * A; vB = mat3(modelMatrix) * B; vN = normalize(mat3(modelMatrix) * n); vU = position.xy; vec4 w = modelMatrix * vec4(P, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float; uniform samplerCube uEnv; uniform vec3 uTint, uMid, cameraPosition; uniform float uRes, uGo, uCity, uK; in vec3 vN, vW, vA, vB; in vec2 vU; in float vR; out vec4 outC; ${FOLDS}
    float hill(float x, float w) { x /= w; return exp(-x * x); }
    // The street as polished metal sees it, with every light as wide and soft as a window behind rain: dark road, a glowing line of shops, tall soft lamps that slide by, night sky with one long bright cloud of light in it.
    vec3 street(vec3 p, vec3 r) {
      vec3 q = (p - uMid) * .16 + r; float s = q.z * 1.5 + q.x * .55 * sign(r.x) + uGo * .42, y = r.y, side = smoothstep(.15, .75, length(r.xz));
      vec3 warm = mix(vec3(1., .66, .40), vec3(1., .74, .50), uCity), cool = mix(vec3(.52, .36, 1.), vec3(.66, .86, 1.), uCity), hot = mix(vec3(.80, .42, 1.), vec3(1., .46, .62), uCity);
      vec3 c = mix(vec3(.012, .014, .020), mix(vec3(.05, .035, .10), vec3(.035, .055, .08), uCity), smoothstep(-.7, .9, y));                                      // road to sky
      c += cool * 1.5 * hill(y - .52 - .12 * sin(s * 1.7), .11) * (.55 + .45 * sin(s * 1.3 + .6));                                                              // the long light overhead
      float a = .5 + .5 * sin(s * 2.6), b = .5 + .5 * sin(s * 2.6 + 2.5), e = .5 + .5 * sin(s * 1.9 + 4.4); c += (cool * 2.6 * pow(a, 26.) + warm * 1.05 * pow(b, 16.) + hot * .34 * pow(e, 14.)) * side * smoothstep(-.42, .10, y) * smoothstep(.95, .25, y);   // lamps and windows
      return c + warm * .22 * hill(y + .10, .09) * side; }
    vec3 real(vec3 r, float l) { vec3 t = normalize(abs(r.y) < .9 ? cross(r, vec3(0., 1., 0.)) : vec3(1., 0., 0.)), b = cross(r, t); float w = .010 * exp2(l); vec3 c = vec3(0.); for (int i = 0; i < 5; i++) { float a = float(i) * 1.2566 + .4; c += min(textureLod(uEnv, r + (t * cos(a) + b * sin(a)) * w, l).rgb, vec3(6.)); } return c * .2; }
    void main() { vec3 n, d = normalize(vW - cameraPosition); float h = folds(vU), hi = .5;
      if (vR > .5) n = normalize(vN); else { vec2 e = vec2(.0012, .0016); vec3 k = normalize(cross(vA, vB)); float hu = (folds(vU + vec2(e.x, 0.)) - folds(vU - vec2(e.x, 0.))) / (2. * e.x), hv = (folds(vU + vec2(0., e.y)) - folds(vU - vec2(0., e.y))) / (2. * e.y); n = normalize(cross(vA + k * hu, vB + k * hv)); hi = clamp(h / (mix(.10, .042, uPleat) * uFold + .004), 0., 1.); }
      if (dot(n, d) > 0.) { n = -n; hi = 1. - hi; } n = normalize(n - d * max(0., .06 + dot(n, d)));
      vec3 r = reflect(d, n), rx = dFdx(r), ry = dFdy(r); float f = pow(1. - clamp(dot(n, -d), 0., 1.), 5.), g = max(dot(rx, rx), dot(ry, ry)), blur = clamp(.5 * log2(g * uRes * uRes * .25 + 1e-6), 0., 5.);
      vec3 c = (real(r, max(blur, mix(.3, 2.2, uK))) * mix(1., .46, uK) + mix(street(vW, r), mix(vec3(.30, .25, .42), vec3(.34, .36, .38), uCity) * mix(1., .12 + 1.1 * smoothstep(-.3, .9, n.y), vR), smoothstep(.10, .9, sqrt(g))) * uK) * mix(uTint, vec3(1.), f) * 1.12;
      c *= mix(1., mix(.30, 1.10, smoothstep(0., .8, hi)), clamp(uK * 1.6, 0., 1.) * (1. - vR));                                                                                  // it is darker down in a fold
      c /= 1. + .16 * max(c.r, max(c.g, c.b)); outC = vec4(clamp(c, 0., 50.), 1.); }` }));
  m.frustumCulled = false; m.layers.set(2); ctx.camera.layers.enable(2); m.u = u; m.data = data; m.done = () => { tex.needsUpdate = true; }; m.drop = () => tex.dispose(); return m;
}
