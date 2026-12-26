// The body for the last journey: one thick column of metal whose top melts from one clear thing into the next.
// Everything is a pure function of what you pass in. A form is limbs and slabs in Dot's own units, standing on y = 0, which is the top of the column.
import * as T from 'three';
import { clamp, ease, lerp, span } from '../../engine/maths.js';

const rod = (a, b, r, s = r) => [...a, r, ...b, s], disc = (x, y, z, a, b, c) => [x, y, z, a, b, c, 0, 1];
const both = f => [-1, 1].flatMap(f), TAU = Math.PI * 2, bump = x => Math.sin(Math.PI * clamp(x));

/** A splash standing up: thick tongues round a hollow, the way water leaves a pool that has been hit. open: 0 closed, 1 leaning out, 1.6 falling over. t keeps the tongues moving. */
export function crown(open = 1, t = 0, tall = 1) {
  const limbs = [];
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU + .35, h = tall * (.80 + .20 * Math.sin(i * 2.4 + 1) + .05 * Math.sin(t * 7 + i * 1.9)), o = open * (.92 + .12 * Math.sin(i * 4.1 + t * 3)), c = Math.cos(a), s = Math.sin(a) * .85, fall = Math.max(0, open - 1) * .80;
    const m = [c * .25 * (.55 + .45 * o), .48 * h, s * .25 * (.55 + .45 * o)], e = [c * (.15 + .31 * o), h * (.83 - fall), s * (.15 + .31 * o)];
    limbs.push(rod([c * .07, .0, s * .07], m, .18, .15), rod(m, e, .15, .052));
  }
  const sheet = ease(clamp((open - .8) / .8)), R = lerp(.20, .47, sheet);                       // as it opens, the tongues become the edge of one sheet, like the bell of a fountain
  return { melt: .23, neck: .24, core: [0, .10, 0, .19], limbs, slabs: [disc(0, tall * lerp(.30, .40, sheet), 0, R, lerp(.10, .115, sheet), R * .87)] };
}
/** core: the lump that ties the parts together while they are on their way. neck: how thick the column is just under it. */
export const FORMS = {
  coin: { melt: .05, neck: .12, core: [0, .56, 0, .03],
    limbs: Array.from({ length: 14 }, (_, i) => { const a = (i - 3.5) / 14 * TAU, b = (i - 2.5) / 14 * TAU, R = .43; return rod([Math.cos(a) * R, .56 + Math.sin(a) * R, 0], [Math.cos(b) * R, .56 + Math.sin(b) * R, 0], .066); }),
    slabs: [disc(0, .56, 0, .46, .46, .060), disc(0, .56, 0, .19, .19, .115)] },
  glove: { melt: .045, neck: .15, core: [-.02, .52, 0, .24],
    limbs: [rod([-.11, .66, 0], [.07, .76, .02], .29, .275), rod([-.03, .42, 0], [-.05, .54, 0], .245, .28), rod([.20, .40, .15], [.31, .58, .19], .125, .135), rod([.31, .58, .19], [.29, .70, .19], .135, .115), rod([0, .06, 0], [0, .135, 0], .225, .222)],
    slabs: [disc(0, .02, 0, .255, .05, .245), disc(0, .175, 0, .245, .045, .235)] },
  bottle: { melt: .045, neck: .115, core: [0, .36, 0, .15],
    limbs: [rod([0, .20, 0], [0, .52, 0], .225, .225), rod([0, .52, 0], [0, .76, 0], .205, .080), rod([0, .72, 0], [0, 1.04, 0], .076, .072)],
    slabs: [disc(0, 1.06, 0, .11, .046, .11)] },
  hand: { melt: .06, neck: .13, core: [0, .32, 0, .09],
    limbs: [rod([0, -.04, 0], [0, .16, 0], .125, .12), rod([-.09, .24, 0], [-.115, .45, 0], .105, .085), rod([.07, .24, 0], [.09, .43, 0], .105, .083), rod([0, .22, 0], [-.01, .46, 0], .105, .088),
      ...[[-.165, .50, .84, -.25], [-.058, .54, .97, -.085], [.052, .53, .93, .085], [.150, .48, .78, .25]].flatMap(([x, y, t, X]) => { const m = lerp(x, X, .5), h = lerp(y, t, .52); return [rod([x, y, .01], [m, h, .03], .061, .056), rod([m, h, .03], [X, t, .06], .056, .049)]; }),
      rod([-.12, .24, .03], [-.29, .40, .08], .080, .064), rod([-.29, .40, .08], [-.37, .55, .11], .064, .052)], slabs: [] },
  plane: { melt: .06, neck: .12, core: [0, .50, 0, .06],
    limbs: [rod([0, -.04, 0], [0, .46, 0], .085, .110), rod([0, .46, 0], [0, 1.04, 0], .110, .052),
      ...both(s => [rod([s * .05, .68, 0], [s * .70, .34, 0], .052, .030), rod([s * .05, .46, 0], [s * .68, .29, 0], .048, .026), rod([s * .05, .57, 0], [s * .44, .40, 0], .050, .032), rod([s * .03, .12, 0], [s * .28, .0, 0], .044, .026), rod([s * .31, .57, .08], [s * .31, .40, .08], .052, .046)]),
      rod([0, .16, .04], [0, .02, .24], .042, .026)], slabs: [] },
  house: { melt: .035, neck: .15, core: [0, .30, 0, .16],
    limbs: both(s => [-.23, -.077, .077, .23].map(z => rod([s * .47, .47, z], [s * .01, .93, z], .062, .066))),
    slabs: [[0, .27, 0, .35, .25, .24, .035, 0], [0, .60, 0, .26, .11, .215, .03, 0], [0, .75, 0, .12, .09, .215, .03, 0], [.25, .90, -.06, .066, .15, .066, .018, 0], [0, .20, .24, .09, .165, .032, .014, 0]] },
};
const over = x => { x = clamp(x); return x >= 1 ? 1 : ease(clamp(x * 1.12)) + .055 * bump((x - .62) / .38) * (x > .62); };        // there, a hair past, and back

/** Which part of one form turns into which part of the other: the nearest one, each used once; the rest slip out of (or into) their nearest neighbour. */
function pairs(P, Q, n) {
  const far = (a, b) => { let d = 0; for (let j = 0; j < (n ? 3 : 8); j++) if (n || j % 4 < 3) d += (a[j] - b[j]) ** 2; return d; }, turned = l => [l[4], l[5], l[6], l[7], l[0], l[1], l[2], l[3]], out = [];
  const big = P.length >= Q.length ? P : Q, few = big === P ? Q : P, all = [];
  if (!few.length) return big.map(b => big === P ? [b, null] : [null, b]);
  big.forEach((b, i) => few.forEach((f, j) => { const s = far(b, f), t = n ? 1e9 : far(b, turned(f)); all.push([Math.min(s, t), i, j, t < s ? turned(f) : f]); })); all.sort((a, b) => a[0] - b[0]);
  const I = new Set(), J = new Set(); const add = (i, f, own) => { I.add(i); const g = own ? f : n ? [f[0], f[1], f[2], f[3] * .7, f[4] * .7, f[5] * .7, f[6] * .7, f[7]] : f.map((v, k) => k % 4 === 3 ? v - .06 : v); out.push(big === P ? [big[i], g] : [g, big[i]]); };
  for (const [, i, j, f] of all) if (!I.has(i) && !J.has(j)) { J.add(j); add(i, f, true); }
  for (const [, i, , f] of all) if (!I.has(i)) add(i, f, false);
  return out;
}
const known = new WeakMap(), match = (A, B) => { let m = known.get(A); if (!m) known.set(A, m = new WeakMap()); let r = m.get(B); if (!r) m.set(B, r = { L: pairs(A.limbs, B.limbs, 0), S: pairs(A.slabs, B.slabs, 1) }); return r; };

/** The whole body. a, b: two forms; k: how far from one to the other. deep: how far down the column goes; lean: where its foot is, sideways, in Dot's units.
 *  swell: { at, k } a slug of metal on its way up the column: at = depth, k = how fat. */
export function column(a, b, k, { deep = 3.4, lean = [0, 0], swell = null } = {}) {
  const A = typeof a === 'string' ? FORMS[a] : a, B = typeof b === 'string' ? FORMS[b] : b, L = [], S = [], c = ease(clamp(k)), mid = bump(k), C = [0, 1, 2, 3].map(i => lerp(A.core[i], B.core[i], c));
  const neck = lerp(A.neck, B.neck, c) + .05 * mid, slope = .05, at = d => { const q = clamp(d / deep), s = q * Math.sqrt(q); return [lean[0] * s, -d, lean[1] * s]; }, thick = d => neck + d * slope + .04 * ease(clamp(d / .6));
  const cut = lean[0] || lean[1] ? [0, .45, 1.0, 1.9, deep] : [0, deep];                          // standing straight it is one piece: every joint is a ring that catches the light
  for (let i = 0; i < cut.length - 1; i++) L.push(rod(at(cut[i]), at(cut[i + 1]), thick(cut[i]), thick(cut[i + 1])));
  const fat = C[3] + .13 * mid; L.push([0, .02, 0, Math.min(neck, fat), C[0], C[1], C[2], fat]);
  if (swell && swell.k > .01 && swell.at < deep) { const p = at(Math.max(swell.at, 0)), r = thick(Math.max(swell.at, 0)) + .11 * swell.k; S.push(disc(p[0], -swell.at, p[2], r, .74, r)); }
  if (k <= 0 || a === b) { L.push(...A.limbs); S.push(...A.slabs); }
  else if (k >= 1) { L.push(...B.limbs); S.push(...B.slabs); }
  else {
    const m = match(A, B), when = y => { const d = clamp(y) * .30; return over(span(k, d, d + .70)); };                            // from the bottom up: the wave comes out of the column
    for (const [p, q] of m.L) { const w = when((p[1] + p[5]) / 2), o = []; for (let j = 0; j < 8; j++) o[j] = lerp(p[j], q[j], w); L.push(o); }
    for (const [p, q] of m.S) { const f = p || q, g = when(f[1]), w = p && q ? g : p ? 1 - g : g; if (p && q) { const o = []; for (let j = 0; j < 8; j++) o[j] = lerp(p[j], q[j], clamp(w)); S.push(o); } else if (w > .02) { const v = clamp(w), h = [3, 4, 5].map(j => f[j] * lerp(.25, 1, v) - .10 * (1 - v)).map(x => Math.max(x, .004)); S.push([lerp(C[0], f[0], v), lerp(C[1], f[1], v), lerp(C[2], f[2], v), ...h, Math.min(f[6] + .05 * (1 - v), Math.min(...h) * .95), f[7]]); } }
  }
  // two plain, thick things: on the way it opens like a splash and closes again, so that it is never just a rounded post
  if (mid > .02 && A.limbs.length + B.limbs.length < 12) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3, q = mid ** 1.3, x = Math.cos(a), z = Math.sin(a) * .85, y = C[1] + .10 + .06 * Math.sin(i * 2.6); L.push(rod([x * .10, C[1], z * .10], [x * (.10 + .30 * q), y + .30 * q, z * (.10 + .30 * q)], .16 * q - .05 * (1 - q), .055 * q - .05 * (1 - q))); }
  return { limbs: L.slice(0, 32), slabs: S.slice(0, 6), melt: lerp(A.melt, B.melt, c) + .10 * mid };
}

/** What the metal has to shine with: a soft dome of light that only Dot's reflections can see. It adds to the room, it does not hide it.
 *  A cool sky above, a warm floor below, a long white light on one side and an amber one on the other, their edges bending like the light on water. */
export function studio(size = 9) {
  const u = { k: { value: 1 }, t: { value: 0 }, face: { value: 0 } };
  const m = new T.Mesh(new T.SphereGeometry(size, 32, 20), new T.ShaderMaterial({ uniforms: u, side: T.BackSide, transparent: true, depthWrite: false, depthTest: false, fog: false, blending: T.AdditiveBlending,
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float k, t, face; varying vec3 vD;
      float strip(float a, float at, float w) { float x = mod(a - at + 3.14159, 6.28318) - 3.14159; return exp(-pow(abs(x / w), 3.)); }
      void main() { vec3 d = normalize(vD); float a = atan(d.x, d.z) - face + .07 * sin(d.y * 7. + t * 1.3) + .04 * sin(d.y * 15. - t * 1.9), h = 1. - smoothstep(.55, .97, abs(d.y));
        vec3 c = vec3(.50, .70, .82) * .55 * smoothstep(.30, .80, d.y + .08 * sin(a * 3. + t)) + vec3(.62, .33, .15) * .10 * smoothstep(-.15, -.8, d.y);
        c += vec3(.84, .95, 1.) * 3.4 * strip(a, -1.75, .20) * h + vec3(1., .66, .34) * 2.2 * strip(a, 1.95, .13) * h + vec3(.42, .58, .68) * .20 * strip(a, -.75, .30) * h + vec3(.70, .84, .92) * .5 * strip(a, .95, .10) * h;
        gl_FragColor = vec4(c * k, 1.); }` }));
  m.layers.set(1); m.frustumCulled = false; m.name = 'card'; m.renderOrder = 9; m.u = u; return m;
}
