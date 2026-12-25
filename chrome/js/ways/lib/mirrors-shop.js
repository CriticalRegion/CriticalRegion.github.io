// One barber shop, built properly once and repeated. Where a wall, a chair or a bottle stands along the row decides how it is lit,
// how old it is and how deep it is under water, so eight shops cost one shop's work.
import * as T from 'three';
import { breathe } from '../../engine/breathe.js';
import { rng } from '../../engine/maths.js';
import { Batch, slab, rbox, tube, cyl, lathe } from '../../demos/kinetic.js';

export const LONG = 4.4, FRONT = .14, SHOPS = 8, HOLE = { x: .05, y: 1.83, w: 1.72, h: 1.11 }, BOX = [-2.3, 2.9, 3.32];
//             now, and then older and older                                                          long gone
export const WATER = [.035, .20, .50, .93, 1.20, 1.42, 1.42, 1.42];
export const LAMP = [[1.12, .74, .46], [1.0, .62, .33], [.76, .50, .27], [.56, .56, .42], [.36, .53, .50], [.20, .38, .43], [.03, .07, .08], [0, 0, 0]];
const ALIVE = [.97, .86, .68, .52, .42, .34, .1, 0], f = (x, n = 3) => x.toFixed(n);

export const shopGlsl = /* glsl */`
#define SHOPS ${SHOPS}
uniform vec3 uLamp[SHOPS]; uniform float uFlood[SHOPS], uAlive[SHOPS], uClock;
float shopAt(float z) { return clamp(floor((${f(FRONT)} - z) / ${f(LONG)}), 0., float(SHOPS - 1)); }
vec3 shopIn(vec3 p, float i) { return vec3(p.x, p.y, p.z - ${f(FRONT)} + i * ${f(LONG)}); }        // z runs 0 .. -LONG
float sh(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }`;
export const boxed = /* glsl */`
uniform samplerCube uRoom;
vec3 room(vec3 q, vec3 d, float lod) { vec3 lo = vec3(${f(BOX[0])}, 0., -${f(LONG)}), hi = vec3(${f(BOX[1])}, ${f(BOX[2])}, 0.); d += 1e-5; vec3 m = max((hi - q) / d, (lo - q) / d); float k = min(min(m.x, m.y), m.z); return textureLod(uRoom, q + d * max(k, 0.) - vec3(.3, 1.9, -${f(LONG / 2)}), lod).rgb; }`;
export const shared = () => ({ uLamp: { value: LAMP.map(l => new T.Vector3(...l)) }, uFlood: { value: [...WATER] }, uAlive: { value: [...ALIVE] }, uClock: { value: 0 }, uRoom: { value: null } });

/** Light a worn surface by the lamps of whichever shop it is standing in. */
function lit(m, u) {
  const before = m.onBeforeCompile, aged = m.userData.aged;
  m.onBeforeCompile = (s, r) => {
    before?.call(m, s, r); Object.assign(s.uniforms, u);
    s.vertexShader = 'varying vec3 vShopW, vShopN;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w = vec4(transformed, 1.); vec3 n = objectNormal;
      #ifdef USE_INSTANCING
      w = instanceMatrix * w; n = mat3(instanceMatrix) * n;
      #endif
      vShopW = (modelMatrix * w).xyz; vShopN = normalize(mat3(modelMatrix) * n); }`);
    s.fragmentShader = `varying vec3 vShopW, vShopN;${shopGlsl}
      float shopN(vec3 p) { vec3 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(mix(sh(i), sh(i + vec3(1,0,0)), f.x), mix(sh(i + vec3(0,1,0)), sh(i + vec3(1,1,0)), f.x), f.y), mix(mix(sh(i + vec3(0,0,1)), sh(i + vec3(1,0,1)), f.x), mix(sh(i + vec3(0,1,1)), sh(i + vec3(1,1,1)), f.x), f.y), f.z); }
      ` + s.fragmentShader
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float si = shopAt(vShopW.z + vShopN.z * .10); vec3 sq = shopIn(vShopW, si); float level = uFlood[int(si)], old = si / 5.;
      { float a = shopN(vShopW * 2.1 + si * 7.), b = shopN(vShopW * 9. + 3.), run = shopN(vec3(vShopW.x * 9., vShopW.y * .7, vShopW.z * 9.) + si * 5.);
        float dirt = smoothstep(1.05 - old * .8, 1.25 - old * .55, a * .6 + run * .55 + b * .15); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.20, .19, .14), dirt * .9);
        float tide = 1. - smoothstep(0., .02, abs(vShopW.y - level - .16 - .03 * a)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .36, .24), tide * .55 * step(1., si));
        float weed = smoothstep(.55, .75, b * .6 + a * .5) * (1. - smoothstep(level - .1, level + .22, vShopW.y)) * smoothstep(1.5, 3., si); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.030, .075, .035), weed);
        float wet = 1. - smoothstep(level + .02, level + .24 + .2 * a, vShopW.y); diffuseColor.rgb *= 1. - .55 * wet; roughnessFactor = mix(roughnessFactor, .12, wet * .85); }`)
      .replace('#include <lights_fragment_end>', `
      { vec3 lampK = uLamp[int(si)];
        for (int i = 0; i < 6; i++) {
          vec3 at = i == 0 ? vec3(-.80, 1.83, -4.02) : i == 1 ? vec3(.93, 1.83, -4.02) : i == 2 ? vec3(-.80, 1.83, -.38) : i == 3 ? vec3(.93, 1.83, -.38) : i == 4 ? vec3(.25, 2.66, -2.2) : vec3(2.3, 2.5, -2.2);
          float pw = i < 4 ? .62 : i == 4 ? 1.9 : .75; vec3 tint = i == 4 ? vec3(1., .93, .84) : i == 5 ? vec3(1., .55, .32) : vec3(1.);
          vec3 d = at - sq; IncidentLight sl; sl.visible = true; sl.direction = normalize((viewMatrix * vec4(d, 0.)).xyz);
          sl.color = lampK * tint * pw * 3.1 / (dot(d, d) + .10) * exp(-max(0., level - sq.y) * vec3(2.2, .9, .7));
          RE_Direct(sl, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
        }
        float am = dot(lampK, vec3(.4)) * (smoothstep(0., .5, sq.y) * .5 + .5); reflectedLight.indirectDiffuse *= am; reflectedLight.indirectSpecular *= am; iblIrradiance *= am; radiance *= am; }
      #include <lights_fragment_end>`)
      .replace('#include <opaque_fragment>', `{ float deep = max(0., level - vShopW.y); outgoingLight = mix(outgoingLight * exp(-deep * vec3(1.6, .5, .45)), vec3(.004, .030, .034) * (dot(uLamp[int(si)], vec3(.33)) + .05), 1. - exp(-deep * 1.1)); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'shop1' + !!aged; m.needsUpdate = true; return m;
}

/** Lamps: each one alive or dead by its place in the row, and drowned if the water is over it. */
const bulbs = u => new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 w, n; void main() { vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.); w = p.xyz; n = normalize(mat3(viewMatrix) * mat3(modelMatrix) * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `varying vec3 w, n; ${shopGlsl}
    void main() { float i = shopAt(w.z); vec3 q = shopIn(w, i); float id = floor((q.y - 1.255) / .19) + 11. * step(0., q.x) + 31. * step(-2.2, q.z), a = sh(vec3(id, i * 3.7, 5.)), on = step(a, uAlive[int(i)]);
      float drown = 1. - smoothstep(uFlood[int(i)] - .03, uFlood[int(i)] + .02, w.y), rim = pow(1. - clamp(n.z, 0., 1.), 2.); vec3 k = uLamp[int(i)];
      gl_FragColor = vec4(mix(vec3(.05, .045, .04) * (k + .1) * (1. + 3. * rim), mix(vec3(1.9, 1.35, .86), vec3(1.5, .85, .4), rim) * (.35 + .9 * k.x), on) * mix(vec3(1.), vec3(.18, .55, .5), drown), 1.); }` });

export async function buildRow(ctx, u) {
  const { kit } = ctx, g = new T.Group(), r = rng(411), keep = [];
  const worn = (kind, o) => { const base = kit.mat(kind, { color: o.color, rough: o.rough, metal: o.metal, clean: true }).clone(); base.vertexColors = !!o.tint; base.userData = {}; const m = kit.age(new T.Mesh(new T.BufferGeometry(), base), { grime: .55, damp: .3, rust: o.rust, ...o }).material; keep.push(m); return lit(m, u); };
  const M = { oak: worn('wood', { color: '#603321', damp: .6 }), iron: worn('metal', { color: '#58625f', rust: .41 }), brass: worn('metal', { color: '#c89a57', rust: .2 }), tile: worn('tile', { color: '#ffffff', tint: true, grime: .6, damp: .5 }), top: worn('tile', { color: '#deba96', grime: .6 }), glassy: worn('paint', { color: '#ffffff', tint: true, rough: .16, metal: .15, grime: .2 }), hide: worn('paint', { color: '#7a1f1a', rough: .38, grime: .4 }), cloth: worn('fabric', { color: '#ffffff', tint: true, grime: .4 }), dark: worn('rubber', { color: '#1c1d1e' }), wall: worn('plaster', { color: '#7b6750', grime: .8, damp: .7 }), bulb: bulbs(u) }; keep.push(M.bulb);
  const b = new Batch();
  const jar = (B, x, y, z, k, w) => {
    const c = ['#713520', '#974321', '#193f37', '#b49b68', '#2b575c', '#462827', '#bf8057'][w % 7];
    B.add(lathe([[0, 0], [.056, 0], [.062, .014], [.062, .155], [.058, .176], [.04, .19], [.025, .195], [.023, .229], [0, .23]], 14), M.glassy, x, y, z, 0, 0, 0, k, c); B.add(cyl(.031, .032, .039, 12), w % 2 ? M.brass : M.dark, x, y + .226 * k, z, 0, 0, 0, k);
    B.add(new T.CylinderGeometry(.0632, .0632, .088, 12, 1, true, -1.2, 2.4), M.cloth, x, y + .088 * k, z, 0, (r() - .5) * .7, 0, k, ['#ecc48e', '#c96b3c', '#d6c9a2', '#8fa08a'][w % 4]);
  };
  // One end of the shop: a tiled wall with the glass in it, a frame of bulbs, the counter, the shelf. It faces +z, its glass at z = 0.
  async function end() {
    const B = b, { x, y, w, h } = HOLE;
    for (let j = 0; j < 14; j++) { await breathe(); for (let i = 0; i < 22; i++) { const X = -2.28 + i * .24, Y = .12 + j * .24; if (Math.abs(X - x) < w / 2 + .06 && Math.abs(Y - y) < h / 2 + .06) continue; B.add(slab(.234, .232, .028), M.tile, X, Y, .015 + r() * .006, 0, 0, r() * .008, 1, j === 5 ? '#d7a05c' : j < 5 ? '#184248' : r() < .08 ? '#6b6046' : '#81765c'); } }
    for (const q of [-1, 1]) {
      B.add(rbox(.13, 1.34, .16), M.oak, x + q * .925, y, .05); B.add(rbox(.026, 1.22, .046), M.brass, x + q * .863, y, .12); B.add(rbox(1.98, .12, .15), M.oak, x, y + q * .615, .045); B.add(slab(1.74, .017, .07), M.brass, x, y + q * .556, .10);
      for (let i = 0; i < 6; i++) { B.add(cyl(.055, .058, .066), M.brass, x + q * .925, 1.35 + i * .19, .155, Math.PI / 2); B.add(new T.SphereGeometry(.053, 14, 9), M.bulb, x + q * .925, 1.35 + i * .19, .205); }
    }
    B.add(slab(4.6, .9, .56), M.oak, .7, .46, .30); B.add(rbox(4.7, .075, .68, .024), M.top, .7, .945, .345); B.add(slab(4.66, .019, .02), M.brass, .7, .93, .69);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) { const X = -1.12 + i * .91; B.add(rbox(.88, .27, .05), M.oak, X, .17 + j * .29, .60); B.add(cyl(.028, .038, .055, 12), M.brass, X, .17 + j * .29, .64, Math.PI / 2); }
    for (let i = 0; i < 10; i++) if (r() > .12) jar(B, -1.25 + i * .245 + (r() - .5) * .04, .983, .50 + r() * .06, 1.0 + r() * .25, r() * 9 | 0);
    for (let j = 0; j < 4; j++) { const Y = 1.12 + j * .44; B.add(rbox(1.72, .04, .28, .01), M.oak, 1.98, Y, .16); B.add(slab(1.74, .016, .02), M.brass, 1.98, Y, .305); for (let i = 0; i < 9; i++) if (r() > .16) jar(B, 1.24 + i * .185, Y + .02, .17 + r() * .05, .72 + r() * .4, r() * 9 | 0); }
    B.add(cyl(.11, .11, 1.05, 24), M.cloth, -1.42, 1.9, .22, 0, 0, 0, 1, '#e9dcc0'); for (let k = 0; k < 6; k++) B.add(tube(Array.from({ length: 9 }, (_, i) => { const a = i / 8 * 3.5 - 1.75; return [Math.sin(a) * .108 - 1.42, 1.42 + k * .165 + i * .018, .22 + Math.cos(a) * .108]; }), .021, 16, 6), k % 2 ? M.hide : M.dark);
    for (const q of [-1, 1]) B.add(cyl(.135, .135, .1, 24), M.brass, -1.42, 1.9 + q * .56, .22); B.add(slab(.34, .5, .02), M.cloth, -1.95, 1.6, .06, .05, 0, .02, 1, '#b9ab92'); B.add(cyl(.012, .012, .42, 8), M.brass, -1.95, 1.86, .08, 0, 0, Math.PI / 2);
  }
  b.at(0, 0, -LONG); await end(); b.at(2 * HOLE.x, 0, 0, Math.PI); await end(); b.at();
  for (let i = 0; i < 13; i++) for (let j = 0; j < 11; j++) b.add(slab(.396, .02, .396), M.tile, -2.1 + i * .4, -.01, -.2 - j * .4, 0, 0, 0, 1, (i + j) % 2 ? '#2a2f2e' : '#a99c80'); await breathe();
  b.add(slab(5.3, .08, LONG), M.wall, .3, BOX[2] + .04, -LONG / 2); for (let j = 0; j < 5; j++) b.add(rbox(5.2, .16, .13), M.oak, .3, BOX[2] - .08, -.44 - j * .88);
  for (const [X, s] of [[BOX[0], 1], [BOX[1], -1]]) {
    b.add(slab(.08, 3.4, LONG), M.wall, X - s * .04, 1.66, -LONG / 2); b.add(slab(.05, .07, LONG), M.oak, X + s * .02, 1.12, -LONG / 2); for (let j = 0; j < 11; j++) b.add(rbox(.035, 1.06, .37, .01), M.oak, X + s * .012, .56, -.2 - j * .4);
    for (let j = 0; j < 4; j++) { const z = -.75 - j * .98; if (s > 0) { b.add(rbox(.03, .52, .40, .01), M.brass, X + .02, 1.95, z); b.add(slab(.012, .44, .32), M.cloth, X + .04, 1.95, z, 0, 0, 0, 1, ['#c9b48a', '#6f8278', '#b98f6a', '#8c8f86'][j]); b.add(slab(.006, .20, .13), M.dark, X + .048, 1.97, z); }
      else for (const Y of [1.55, 2.02]) { b.add(rbox(.26, .035, .92, .01), M.oak, X - .13, Y, z); for (let i = 0; i < 5; i++) if (r() > .2) jar(b, X - .13, Y + .02, z - .34 + i * .17, .8 + r() * .3, r() * 9 | 0); } }
  }
  b.add(cyl(.008, .008, .42, 6), M.dark, .25, 3.05, -LONG / 2); b.add(lathe([[.02, .13], [.05, .12], [.20, .0], [.205, -.01], [.0, .06]], 28), M.iron, .25, 2.74, -LONG / 2); b.add(new T.SphereGeometry(.075, 18, 12), M.bulb, .25, 2.72, -LONG / 2);
  for (const X of [-1.9, -1.78, 2.55]) b.add(cyl(.028, .028, LONG, 10), M.iron, X, 3.02, -LONG / 2, Math.PI / 2);
  const place = Array.from({ length: SHOPS }, (_, i) => new T.Matrix4().makeTranslation(0, 0, FRONT - i * LONG)); for (const m of b.done({ cast: false }).children) g.add(many(m.geometry, m.material, place));
  // Two chairs in every shop, the real one, never turned the same way twice.
  const chair = await kit.model('barber-chair');
  if (chair) {
    chair.getObjectByName('barber-pole')?.removeFromParent(); chair.updateMatrixWorld(true); const spots = [], made = new Map();
    for (let i = 0; i < SHOPS - 1; i++) for (const [X, Z, a] of [[-1.15, -1.75, 2.5], [1.55, -2.75, -.55]]) spots.push(new T.Matrix4().compose(new T.Vector3(X + (r() - .5) * .16, .006, FRONT - i * LONG + Z), new T.Quaternion().setFromEuler(new T.Euler(0, a + (r() - .5) * 1.1, i > 2 ? (r() - .5) * .16 : 0)), new T.Vector3(1, 1, 1)));
    chair.traverse(o => { if (!o.isMesh) return; let m = o.material; if (m.isMeshStandardMaterial && !m.transparent) { if (!made.has(m)) { const c = m.clone(); c.userData = {}; keep.push(c); made.set(m, lit(c, u)); } m = made.get(m); } g.add(many(o.geometry.clone().applyMatrix4(o.matrixWorld), m, spots)); });
  }
  // What has floated up: bottles, lying down.
  const F = new Batch(), drift = []; jar(F, 0, -.115, 0, 1.1, 1); for (let i = 3; i < 6; i++) for (let k = 0; k < 9; k++) { const X = -1.9 + r() * 4.2; if (Math.abs(X - .1) < .75) continue; drift.push(new T.Matrix4().compose(new T.Vector3(X, WATER[i] + .012, FRONT - i * LONG - .9 - r() * 2.6), new T.Quaternion().setFromEuler(new T.Euler(1.45, r() * 6.3, (r() - .5) * .3, 'YXZ')), new T.Vector3(1, 1, 1))); }
  for (const m of F.done({ cast: false }).children) g.add(many(m.geometry, m.material, drift));
  g.traverse(o => { o.frustumCulled = false; o.receiveShadow = o.castShadow = false; });
  g.free = () => { g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.dispose?.(); } }); for (const m of keep) m.dispose(); };
  return g;
}
const many = (geo, mat, list) => { const m = new T.InstancedMesh(geo, mat, list.length); list.forEach((x, i) => m.setMatrixAt(i, x)); return m; };
