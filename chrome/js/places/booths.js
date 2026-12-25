// Room 13, the booths. AI vs HI. Half pink, half white: two frosted booths, two shadows typing, and the shadows are the same drawing shown twice.
import * as T from 'three';
import { breathe } from '../engine/breathe.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { clamp, damp, ease, lerp, span, bump, rng } from '../engine/maths.js';
import { game, film } from '../demos/aivshi.js';

/* ------------------------------------------------------------------ shared tools, also used by the coin hall and the way between them */

/** Collects small parts and hands back one mesh for each material, so that a bolt costs nothing. */
export class Build {
  constructor(kit) { this.kit = kit; this.bag = new Map(); this.m = new T.Matrix4(); this.base = null; }
  /** Everything added inside fn is moved by this matrix first. */
  at(pos, rot, fn) { const old = this.base, m = new T.Matrix4().compose(new T.Vector3(...pos), new T.Quaternion().setFromEuler(new T.Euler(...(rot || [0, 0, 0]))), new T.Vector3(1, 1, 1)); this.base = old ? old.clone().multiply(m) : m; fn(this); this.base = old; return this; }
  geo(mat, g, x = 0, y = 0, z = 0, rot, s) {
    if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.morphAttributes = {};
    this.m.compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(...(rot || [0, 0, 0]))), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3().setScalar(s ?? 1)); g.applyMatrix4(this.m); if (this.base) g.applyMatrix4(this.base);
    if (!this.bag.has(mat)) this.bag.set(mat, []); this.bag.get(mat).push(g); return this;
  }
  /** A box with a real edge on it. o.r is the bevel, o.rot turns it. */
  box(mat, w, h, d, x = 0, y = 0, z = 0, o = {}) {
    const r = Math.min(o.r ?? .008, w * .49, h * .49, d * .49), g0 = r > .0015 ? new RoundedBoxGeometry(w, h, d, o.seg ?? 1, r) : new T.BoxGeometry(w, h, d), g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, k = 1 / (o.tile || 2);
    if (!o.fit) for (let i = 0; i < p.count; i += 3) { const a = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), b = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), c = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2)); for (let j = i; j < i + 3; j++) { const X = p.getX(j) + (o.wx || 0), Y = p.getY(j) + (o.wy || 0), Z = p.getZ(j) + (o.wz || 0); u.setXY(j, ...(a >= b && a >= c ? [Z * k, Y * k] : b >= c ? [X * k, Z * k] : [X * k, Y * k])); } }
    return this.geo(mat, g, x, y, z, o.rot);
  }
  cyl(mat, r0, r1, h, x = 0, y = 0, z = 0, o = {}) { const g = new T.CylinderGeometry(r0, r1, h, o.seg || 20, 1, !!o.open), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.max(r0, r1) * 3.14, u.getY(i) * h / 2); return this.geo(mat, g, x, y, z, o.rot); }
  tube(mat, pts, r, o = {}) { const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), !!o.closed, 'catmullrom', o.tension ?? .5), g = new T.TubeGeometry(c, o.n || pts.length * 8, r, o.seg || 8, !!o.closed), u = g.attributes.uv, L = c.getLength(); for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * L / 2, u.getY(i) * r * 3); return this.geo(mat, g); }
  lathe(mat, prof, x = 0, y = 0, z = 0, o = {}) { return this.geo(mat, new T.LatheGeometry(prof.map(p => new T.Vector2(...p)), o.seg || 28), x, y, z, o.rot, o.s); }
  bolt(mat, x, y, z, r = .012, rot) { return this.geo(mat, new T.CylinderGeometry(r, r * 1.15, r * .9, 6), x, y, z, rot || [Math.PI / 2, 0, 0]); }
  done(parent, o = {}) { const out = []; for (const [mat, list] of this.bag) { let g = mergeGeometries(list, false); if (o.index !== false) g = mergeVertices(g, 1e-4); const m = new T.Mesh(g, mat); m.castShadow = o.cast ?? !mat.transparent; m.receiveShadow = true; list.forEach(x => x.dispose()); parent.add(m); out.push(m); } this.bag.clear(); return out; }
}

export const paper = (w, h, draw, o = {}) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new T.CanvasTexture(c); t.colorSpace = o.data ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = 8; if (o.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...o.repeat); } t.ctx = x; return t; };

/** Loose chrome: small mirrors that belong to Dot. They see the same surroundings it does. Kept off the layer Dot's own mirror camera looks at. */
export const LOOSE = 2;
export function loose(ctx, n, geometry) {
  const m = new T.InstancedMesh(geometry || new T.SphereGeometry(.5, 20, 14), new T.ShaderMaterial({ uniforms: { uEnv: ctx.dot.u.uEnv, uEye: ctx.dot.u.uEye, uTint: ctx.dot.u.uTint, uK: { value: 1 } },
    vertexShader: 'varying vec3 vN,vW;void main(){mat4 M=modelMatrix*instanceMatrix;vN=normalize(transpose(inverse(mat3(M)))*normal);vec4 w=M*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform samplerCube uEnv;uniform vec3 uEye,uTint;uniform float uK;varying vec3 vN,vW;void main(){vec3 n=normalize(vN),v=normalize(vW-cameraPosition),r=reflect(v,n);float f=pow(1.-clamp(dot(n,-v),0.,1.),5.);vec3 c=textureCubeLodEXT(uEnv,r,.8).rgb*mix(uTint,vec3(1.),f);c+=vec3(1.,.985,.96)*14.*smoothstep(.985,.996,dot(r,uEye));gl_FragColor=vec4(min(c,vec3(40.))*uK,1.);}'.replace('textureCubeLodEXT', 'textureLod') }), n);
  m.layers.set(LOOSE); m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); ctx.camera.layers.enable(LOOSE); m.name = 'loose'; const M = new T.Matrix4(), P = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3(), E = new T.Euler();
  m.put = (i, x, y, z, s, rx = 0, ry = 0, rz = 0) => { m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), typeof s === 'number' ? S.setScalar(s) : S.set(s[0], s[1], s[2]))); };
  for (let i = 0; i < n; i++) m.put(i, 0, -99, 0, 0); return m;
}

/** The street cleaner with the cracked lamp. Astra's model when it exists, this one until then. */
export async function sweeper(ctx, k = 1) {
  const { kit } = ctx, g = new T.Group(), got = await kit.model('sweeper-cracked'); if (got) { g.add(got); g.real = true; }
  else {
    const b = new Build(kit), body = kit.mat('paint', { color: '#8c8f88', wear: 1 }), dark = kit.mat('rubber'), metal = kit.mat('metal', { color: '#50565a' }), bristle = kit.mat('fabric', { color: '#2a2018' });
    b.lathe(body, [[0, .34], [.12, .345], [.24, .32], [.33, .25], [.37, .16], [.375, .09], [.36, .07]]).lathe(dark, [[.36, .075], [.395, .08], [.395, .045], [.34, .035]]).cyl(metal, .11, .13, .05, 0, .355, -.06).box(dark, .30, .045, .05, 0, .20, .335, { r: .02 }).box(metal, .05, .10, .05, .20, .37, -.10);
    for (const s of [-1, 1]) { b.cyl(metal, .02, .02, .12, s * .26, .10, .28).cyl(bristle, .05, .14, .07, s * .26, .035, .28, { seg: 26 }).tube(dark, [[s * .1, .34, -.1], [s * .24, .38, -.05], [s * .30, .26, .12], [s * .27, .14, .26]], .012); }
    b.done(g);
  }
  const lamp = new T.Mesh(new T.CircleGeometry(.075, 28), new T.ShaderMaterial({ uniforms: { k: { value: 7 } }, vertexShader: 'varying vec2 u;void main(){u=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float k;float s(vec2 a,vec2 b){vec2 p=u-a,d=b-a;return length(p-d*clamp(dot(p,d)/dot(d,d),0.,1.));}void main(){float c=min(min(s(vec2(-.5,.2),vec2(-.06,.07)),s(vec2(-.06,.07),vec2(.14,-.12))),min(s(vec2(.14,-.12),vec2(.40,-.34)),s(vec2(-.06,.07),vec2(.05,.5))));float r=length(u);gl_FragColor=vec4(vec3(.92,.97,1.)*k*(.35+.65*smoothstep(.5,.1,r))*smoothstep(.006,.02,c),1.);}' }));
  lamp.position.set(0, .26, .372); lamp.rotation.x = -.12; if (!g.real) g.add(lamp); const s = kit.spot('#dfeeff', 26, [0, .27, .40], [0, .02, 2.2], { angle: .42, soft: .8, far: 6 }); g.add(s); g.lamp = s.light; g.scale.setScalar(k); return g;
}

/* ------------------------------------------------------------------ the jacket, and the way it comes off its hook */

const rod = (a, b, r, s = r) => [...a, r, ...b, s];
const HEM = .638, STRANDS = [[-.128, .9, .0], [-.062, 1.5, .4], [.006, .75, .15], [.074, 1.8, .55], [.136, 1.1, .25]];   // x along the hem, when it lets go, how far it hangs already
const mixL = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
/** The coat, and whoever gets into it. t is seconds since you arrived: it hangs and drips, the drips thicken into legs, somebody stands up inside it and the hook lets go. */
function coat(t, k = 0, tap = 0) {
  const pool = ease(span(t, .1, 3.4)), up = ease(span(t, 3.1, 4.8)), off = ease(span(t, 4.7, 5.35)), head = ease(span(t, 4.75, 5.9)), d = -.2 * off + .012 * Math.sin(clamp((t - 5.35) / .5) * Math.PI), sw = Math.sin(t * 1.3) * .006 * (1 - off), L = [];
  const Y = (x, y, z) => [x + sw * (1.05 - y) * 4, y + d, z], add = (a, b, r, q = r) => L.push(rod(Y(...a), Y(...b), r, q)), h = HEM + d;
  for (const s of [-1, 1]) add([s * .045, 1.030, -.004], [s * .158, .972, 0], .030, .034);                              // shoulders, padded
  for (const s of [-1, 1]) add([s * .172, .960, 0], [s * .222, .815, .006], .042, .036);                               // sleeves
  for (const s of [-1, 1]) add([s * .222, .815, .006], [s * .226, .668, .026], .036, .032);
  for (const s of [-1, 1]) add([s * .226, .672, .026], [s * .226, .650, .028], .038, .038);                              // cuffs
  for (const s of [-1, 1]) add([s * .050, 1.050, -.022], [s * .038, 1.030, .036], .017, .013);                            // collar, standing
  for (const s of [-1, 1]) add([s * .054, 1.020, .050], [s * .020, .865, .066], .021, .006);                              // lapels
  L.push(rod(Y(0, 1.052, -.028), Y(0, 1.078 - .02 * off, -.014), .010 * (1 - off) + .004, .006 * (1 - off) + .002));                                // the loop on the hook
  for (const s of [-1, 1]) add([s * .070, .930, .052], [s * .082, .655, .058], .008, .013);                               // creases down the front
  for (const s of [-1, 1]) add([s * .122, .900, .046], [s * .134, .660, .050], .006, .012);
  STRANDS.forEach(([x, at, hang], i) => {                                                                              // the hem runs
    const f = Math.max(hang * .3, ease(span(t, at, at + 1.3))), thin = 1 - .9 * up, y = lerp(h - .012, .012, f), z = .03 + .012 * Math.sin(i * 2.1), bob = .5 + .5 * Math.sin(t * 2.2 + i * 1.9);
    L.push(rod([x, h + .004, z], [x * lerp(1, 1.12, f), y, z + .02 * f], (.017 - .009 * f) * thin, (.013 + .006 * bob * (1 - f)) * thin));
  });
  for (const s of [-1, 1]) L.push(rod([s * .062, .040, -.012], [s * .054, lerp(.03, .30, clamp(up * 2)), .010], .026 * up, lerp(0, .034, up)));   // legs come up out of the pool
  for (const s of [-1, 1]) L.push(rod([s * .054, lerp(.03, .30, clamp(up * 2)), .010], [s * .046, lerp(.03, .56, clamp(up * 2 - 1)), .004], lerp(-.02, .034, up), lerp(-.02, .056, up)));
  for (const s of [-1, 1]) L.push(rod([s * .066, .024, -.014], [s * .080, .018, .080], lerp(-.02, .025, up), lerp(-.02, .018, up)));
  L.push(rod([0, .800, -.006], [0, .800 + .065 * head, -.002], lerp(-.02, .036, head), lerp(-.02, .032, head)), rod([0, .800 + .080 * head, .018], [0, .800 + .084 * head, .026], lerp(-.03, .025, head), lerp(-.03, .025, head)));
  for (const s of [-1, 1]) L.push(rod([s * .222, .478, .034], [s * .216, .478 - .05 * head, .046], lerp(-.03, .019, head), lerp(-.03, .013, head)));
  if (k > 0) for (const s of [0, 1]) {                                                                                 // hands up on a keyboard that is not there: it is copying the shadows
    const g = s ? 1 : -1, hit = k * Math.max(0, Math.sin(t * 9 + tap + s * 2.2)) * .016; L[2 + s] = mixL(L[2 + s], rod([g * .168, .760, 0], [g * .200, .632, .024], .042, .036), k);
    L[4 + s] = mixL(L[4 + s], rod([g * .200, .632, .024], [g * .112, .640, .160], .036, .031), k); L[6 + s] = mixL(L[6 + s], rod([g * .115, .640, .156], [g * .104, .641, .172], .036, .036), k); L[30 + s] = mixL(L[30 + s], rod([g * .092, .646 + hit, .188], [g * .070, .634 + hit, .232], .019, .013), k);
  }
  const b = (x, y, z, hx, hy, hz, r) => [x + sw * (1.05 - y) * 4, y + d, z, hx, hy, hz, r, 0];
  return { limbs: L, melt: .026, slabs: [b(-.082, .806, .026, .070, .170, .027, .025), b(.082, .806, .026, .070, .170, .027, .025), b(0, .808, -.030, .152, .172, .026, .025),
    [0, .800 + .126 * head, .004, .054 * head, .074 * head, .064 * head, lerp(-.3, 0, clamp(head * 9)), 1], [0, .008, .03, .05 + .43 * pool, .012 + .018 * pool, .03 + .27 * pool, 0, 1], [.24 * pool, .008, .11 * pool, .02 + .25 * pool, .01 + .015 * pool, .02 + .16 * pool, 0, 1]] };
}
export const JACKET = coat(0);

/* ------------------------------------------------------------------ the shadow. Drawn once a frame, shown on both booths */

const PW = 1.06, PH = 1.98, PY = .17;                                 // the frosted pane: width, height, and how far off the floor it starts
const HEAD = [[.030, -.150], [.052, -.122], [.090, -.112], [.100, -.094], [.088, -.074], [.099, -.060], [.090, -.049], [.101, -.038], [.093, -.024], [.127, -.010], [.112, .012], [.094, .040], [.101, .060], [.090, .100], [.066, .135], [.030, .155], [.004, .150], [-.022, .166], [-.050, .152], [-.080, .150], [-.108, .108], [-.126, .070], [-.118, .020], [-.108, -.020], [-.086, -.062], [-.078, -.110], [-.082, -.160]];
const BACK = [[-.165, 1.085], [-.215, 1.03], [-.262, .92], [-.285, .78], [-.290, .62], [-.312, .50], [-.330, .36], [-.250, .345], [-.120, .40], [.000, .46], [.012, .56], [-.012, .68], [.012, .82], [.030, .94], [.012, 1.03], [-.020, 1.075], [-.055, 1.055], [-.110, 1.095]];
const wob = (t, a, b = 0) => Math.sin(t * a + b) * .6 + Math.sin(t * a * 1.71 + b * 2.3 + 1.7) * .4;
function drawShadow(x, W, H, t) {
  const s = W / PW * 1.10, X = v => W / 2 + (v - .02) * s, Y = v => H - (v - PY * .8) * s; x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round'; x.lineJoin = 'round';
  const type = clamp(.55 + wob(t, .42) * 1.3), think = clamp((wob(t, .19, 2.) - .52) * 5), lean = .018 * wob(t, .31, 1.) + .050 * think, breathe = Math.sin(t * 1.5) * .004, nod = .05 * wob(t, .5) + .10 * type * .5 + .10 * think + .012 * type * Math.sin(t * 7.);
  const curve = (p, f) => { x.beginPath(); const q = p.map(f), n = q.length; x.moveTo((q[n - 1][0] + q[0][0]) / 2, (q[n - 1][1] + q[0][1]) / 2); for (let i = 0; i < n; i++) { const a = q[i], b = q[(i + 1) % n]; x.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } x.closePath(); x.fill(); };
  const limb = (ax, ay, bx, by, r0, r1) => { const a = Math.atan2(by - ay, bx - ax), c = Math.sin(a), d = Math.cos(a); x.beginPath(); x.moveTo(X(ax - c * r0), Y(ay + d * r0)); x.lineTo(X(bx - c * r1), Y(by + d * r1)); x.arc(X(bx), Y(by), r1 * s, -a - Math.PI / 2, -a + Math.PI / 2); x.lineTo(X(ax + c * r0), Y(ay - d * r0)); x.arc(X(ax), Y(ay), r0 * s, -a + Math.PI / 2, -a - Math.PI / 2 + Math.PI * 2); x.closePath(); x.fill(); };
  const swing = (px, py) => { const k = clamp((py - .45) / .6); return [px + lean * k * 1.6 + (px + .12) * breathe * 3 * k, py + breathe * k]; };
  x.fillStyle = '#f00';                                                                       // far from the glass, so soft
  curve(BACK, p => { const q = swing(p[0], p[1]); return [X(q[0]), Y(q[1])]; }); const nk = swing(-.045, 1.20), cs = Math.cos(nod), sn = Math.sin(nod); curve(HEAD, p => { const a = p[0] * 1.06, b = p[1] * 1.06; return [X(nk[0] + a * cs + b * sn), Y(nk[1] + b * cs - a * sn)]; });
  const sh = swing(-.085, .985), up = think * .38, wx = lerp(.205, .150, up) + .006 * wob(t, 3.) * type, wy = lerp(.728, .925, up), el = [lerp(-.015, .085, up) + lean * (1 - up), lerp(.735, .705, up)];
  limb(sh[0], sh[1], el[0], el[1], .066, .040); limb(-.16, .515, .175, .555, .092, .070); limb(.175, .555, .135, .20, .066, .046); limb(.03, .50, -.05, .16, .075, .045); limb(.115, .19, .25, .175, .038, .030); limb(-.32, .425, -.02, .425, .022, .022); limb(-.165, .42, -.165, .16, .020, .020); limb(-.27, .25, -.06, .25, .009, .009);
  x.fillStyle = '#0f0';                                                                       // near the glass, so sharp
  limb(el[0], el[1], wx, wy, .038, .024); const tap = i => type * Math.max(0, Math.sin(t * (9.1 + i * 1.37) + i * 2.1)) * .020, hx = wx + lerp(.035, -.004, up), hy = wy + lerp(.004, .040, up); limb(wx, wy, hx, hy, .024, .025); for (let i = 0; i < 4; i++) { const fx = hx + lerp(.038 + i * .010, .006 + i * .004, up), fy = hy + lerp(-.012 + tap(i), .040 - i * .012, up), ex = fx + lerp(.024, .020, up), ey = lerp(.688 + tap(i) * 1.6, fy + .022, up); limb(hx + .004 * i, hy + .012 - i * .003, fx, fy + .010, .011, .0095); limb(fx, fy + .010, ex, ey, .0095, .007); }
  const h2 = [.245 + .008 * wob(t, 2.6, 4.), .728]; limb(.05 + lean, .742, h2[0], h2[1], .032, .022); for (let i = 0; i < 4; i++) { const k = tap(i + 5); limb(h2[0], h2[1] + .006, h2[0] + .055 + i * .012, .712 + k, .012, .009); limb(h2[0] + .055 + i * .012, .712 + k, h2[0] + .078 + i * .012, .690 + k * 1.4, .009, .007); }
  x.fillRect(X(.10), Y(.660), .45 * s, .030 * s); x.fillRect(X(.185), Y(.684), .205 * s, .015 * s); for (let i = 0; i < 11; i++) x.fillRect(X(.192 + i * .0178), Y(.691), .013 * s, .010 * s); x.save(); x.translate(X(.462), Y(.90)); x.rotate(.09); x.beginPath(); x.roundRect(-.016 * s, -.155 * s, .032 * s, .310 * s, 5); x.fill(); x.restore(); limb(.478, .80, .470, .665, .012, .012); limb(.43, .667, .51, .667, .010, .010); x.lineWidth = .010 * s; x.strokeStyle = '#0f0'; x.beginPath(); x.moveTo(X(.49), Y(.84)); x.bezierCurveTo(X(.56), Y(.76), X(.50), Y(.50), X(.44), Y(.40)); x.bezierCurveTo(X(.40), Y(.30), X(.50), Y(.24), X(.54), Y(.20)); x.stroke(); limb(.44, .65, .44, .16, .014, .014);
}
const paneMat = (tex, c) => new T.ShaderMaterial({ uniforms: { uS: { value: tex }, uC: { value: new T.Color(c) }, uK: { value: 1 }, uW: { value: 0 }, uSeed: { value: 0 } }, vertexShader: 'varying vec2 u;varying vec3 w,n;void main(){u=uv;w=(modelMatrix*vec4(position,1.)).xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D uS;uniform vec3 uC;uniform float uK,uW,uSeed;varying vec2 u;varying vec3 w,n;
  float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){vec2 a=vec2(1.,${(PW / PH).toFixed(4)});vec2 P=u*vec2(${PW},${PH});vec2 g=(vec2(vn(P*210.),vn(P*210.+31.))-.5)*.006*a;float far=0.,near=0.;for(int i=0;i<16;i++){float r=sqrt((float(i)+.5)/16.),t=float(i)*2.39996;vec2 o=vec2(cos(t),sin(t))*r*a;vec2 U=u+vec2(0.,uW);far+=texture2D(uS,U+o*.021+g).r;near+=texture2D(uS,U+o*.0075+g*.35).g;}far/=16.;near/=16.;
  float s=max(smoothstep(.02,.98,far)*.94,smoothstep(.05,.95,near)*.985);vec2 q=(u-vec2(.40,.80))*vec2(1.,1.55);float lamp=exp(-dot(q,q)*3.2),edge=smoothstep(0.,.05,u.x)*smoothstep(1.,.95,u.x)*smoothstep(0.,.03,u.y)*smoothstep(1.,.98,u.y);
  float dirt=vn(P*3.+uSeed)*.5+vn(P*vec2(26.,2.2)+uSeed)*.5;float grime=mix(1.,.62+.38*dirt,smoothstep(.55,0.,u.y)*.9);float etch=smoothstep(.0035,.0015,abs(abs(u.y-.545)-.030)*${PH})*.0;float grain=.94+.10*h(floor(P*900.)+uSeed);
  vec2 k=P-vec2(.80,1.18);float wipe=smoothstep(.16,.05,length(k*vec2(1.,1.4)+(vn(P*9.+uSeed)-.5)*.09))*.10;
  vec3 c=uC*(.30+1.55*lamp)*(.55+.45*edge)*grime*grain*(1.+wipe-etch);c=mix(c,vec3(dot(c,vec3(.33)))*1.35,lamp*lamp*.32);c*=mix(1.,.030,s);float f=pow(1.-abs(dot(normalize(cameraPosition-w),n)),3.);gl_FragColor=vec4(c*uK+vec3(.05,.07,.08)*f,1.);}` });

/* ------------------------------------------------------------------ the room */

export const SLOT = new T.Vector3(-.205, 1.245, .335);                   // where loose change goes in
const PINK = '#ff2f7d', WHITE = '#e6efff', BX = [-1.17, .76, 2.62];

/** Ceramic wall tile, 1.2 m a repeat, with cracks and years of splashes. One drawing, tinted twice. */
function tileMaps(cw = 12, ch = 12, bond = true, seed = 4) {
  const r = rng(seed), N = 1024, w = N / cw * 2, h = N / ch, cells = []; for (let j = 0; j < ch; j++) for (let i = -1; i < cw / 2 + 1; i++) cells.push([i * w + (bond && j % 2 ? w / 2 : 0), j * h, .80 + r() * .2, r()]);
  const same = {}; cells.forEach(c => { const k = ((c[0] + N) % N | 0) + ',' + c[1]; if (same[k]) { c[2] = same[k][2]; c[3] = same[k][3]; } same[k] = c; });
  const map = paper(N, N, x => { x.fillStyle = '#55504c'; x.fillRect(0, 0, N, N); for (const c of cells) { const v = c[3] > .988 ? 78 : 255 * c[2] | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.roundRect(c[0] + 3, c[1] + 3, w - 6, h - 6, 5); x.fill(); if (c[3] < .07) { x.strokeStyle = 'rgba(40,30,28,.75)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(c[0] + w * .2, c[1] + 4); x.lineTo(c[0] + w * (.3 + c[3] * 3), c[1] + h * .5); x.lineTo(c[0] + w * .55, c[1] + h - 4); x.stroke(); } } for (let i = 0; i < 260; i++) { const X = r() * N, Y = r() * N, L = 20 + r() * 220, g = x.createLinearGradient(0, Y, 0, Y + L); g.addColorStop(0, `rgba(60,44,34,${.05 + r() * .16})`); g.addColorStop(1, 'rgba(60,44,34,0)'); x.fillStyle = g; x.fillRect(X, Y, 1 + r() * 5, L); } }, { repeat: [1, 1] });
  const bump = paper(N, N, x => { x.fillStyle = '#000'; x.fillRect(0, 0, N, N); for (const c of cells) { for (let k = 0; k < 5; k++) { const v = [120, 180, 220, 240, 250][k] * (c[3] > .988 ? .3 : 1) * (.94 + c[2] * .06); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.roundRect(c[0] + 2 + k, c[1] + 2 + k, w - 4 - 2 * k, h - 4 - 2 * k, 5); x.fill(); } } }, { data: true, repeat: [1, 1] });
  const rough = paper(512, 512, x => { x.drawImage(bump.image, 0, 0, 512, 512); x.globalCompositeOperation = 'difference'; x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 512); x.globalCompositeOperation = 'lighter'; x.fillStyle = 'rgb(46,46,46)'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(255,255,255,${r() * .10})`; x.beginPath(); x.ellipse(r() * 512, r() * 512, 3 + r() * 26, 3 + r() * 40, r() * 3, 0, 7); x.fill(); } }, { data: true, repeat: [1, 1] });
  return { map, bumpMap: bump, roughnessMap: rough };
}

export default async function (ctx, plan) {
  RectAreaLightUniformsLib.init();
  await breathe(); const { kit, dot, audio, calm, phone } = ctx, scene = new T.Scene(), V = (x, y, z) => new T.Vector3(x, y, z), quit = [];
  await breathe(); const [third, sw] = await Promise.all([kit.model('booth'), sweeper(ctx)]);
  await breathe(); scene.background = new T.Color('#03070a'); scene.environment = kit.ambient('#3a2430', '#1c1a20', '#170f12', .8); scene.fog = new T.FogExp2('#120a12', .022);

  // surfaces
  await breathe(); const tm = tileMaps(), tileM = (c, o = {}) => new T.MeshStandardMaterial({ ...tm, color: c, roughness: .75, bumpScale: 2.2, envMapIntensity: 1, ...o }), pinkT = tileM('#e8688f'), whiteT = tileM('#d9dcd8'), fm = tileMaps(20, 20, false, 11), pinkF = new T.MeshStandardMaterial({ ...fm, color: '#8e3d59', roughness: .9, bumpScale: 1.4 }), whiteF = new T.MeshStandardMaterial({ ...fm, color: '#84868a', roughness: .9, bumpScale: 1.4 });
  await breathe(); const pinkP = kit.mat('paint', { color: '#d94f80', wear: .9 }), whiteP = kit.mat('paint', { color: '#cfd2ce', wear: .9 }), darkP = kit.mat('paint', { color: '#23272a', wear: 1, rough: .55 }), steel = kit.mat('metal', { color: '#8b9195' }), dim = kit.mat('metal', { color: '#3d4347' }), brass = kit.mat('metal', { color: '#c39a4e', rough: .42, metal: .72, env: 2.4 }), rubber = kit.mat('rubber'), conc = kit.mat('concrete', { color: '#4e4d4b' }), rust = kit.mat('rust');
  await breathe(); const b = new Build(kit);

  // floor: pink on the left, white on the right, one hard line between them, and water on both
  await breathe(); const line = -.205; b.box(pinkF, 10, .1, 24, line - 5, -.05, -4, { r: 0, tile: 1, wx: -5 }).box(whiteF, 10, .1, 24, line + 5, -.05, -4, { r: 0, tile: 1, wx: 5 }).box(brass, .018, .012, 7.4, line, -.0015, 3.7, { r: .002 });
  await breathe(); const wet = kit.wetFloor(20, 18, { wet: .52, strength: phone ? .53 : 1.05, mat: conc }); wet.children[0].visible = false; wet.position.z = -1.5; scene.add(wet); wet.children[1]?.camera?.layers.enable(LOOSE);

  // walls and ceiling
  await breathe(); const wall = (m, w, h, x, y, z, ry = 0) => b.at([x, y, z], [0, ry, 0], q => q.box(m, w, h, .16, 0, 0, 0, { r: 0, tile: 1.2, wx: x }));
  await breathe(); wall(whiteT, 6.2, 3.4, line + 3.1, 1.7, -1.86); wall(pinkT, 2.2, 3.4, line - 1.1, 1.7, -1.86); b.box(steel, .03, 3.4, .03, line - 2.2, 1.7, -1.77);                                        // the back wall
  await breathe(); b.at([line - 2.12, 1.7, -8.6], [0, 0, 0], q => q.box(pinkT, .16, 3.4, 13.4, 0, 0, 0, { r: 0, tile: 1.2 })); b.at([-5.6, 1.7, -4.5], [0, 0, 0], q => q.box(pinkT, .16, 3.4, 22, 0, 0, 0, { r: 0, tile: 1.2 })); b.at([5.6, 1.7, 1], [0, 0, 0], q => q.box(whiteT, .16, 3.4, 8, 0, 0, 0, { r: 0, tile: 1.2 }));
  await breathe(); b.box(conc, 12, .3, 24, 0, 3.55, -4, { r: 0 }); for (let i = 0; i < 6; i++) b.box(conc, 12, .22, .34, 0, 3.32, 3.2 - i * 3.0, { r: .02 });
  await breathe(); for (const [m, x0, x1] of [[pinkP, -5.5, line - 2.22], [pinkP, line - 2.02, line], [whiteP, line, 5.5]]) b.box(m, x1 - x0, .10, .05, (x0 + x1) / 2, .05, x0 < -5 ? -15 : -1.755, { r: .01 }).box(m, x1 - x0, .05, .06, (x0 + x1) / 2, 2.62, x0 < -5 ? -15 : -1.75, { r: .01 });
  // pipes, tray and cables under the ceiling: everything the booths run on
  await breathe(); for (const [y, z, r, m] of [[3.02, -1.25, .055, rust], [3.16, -1.42, .035, dim], [2.93, -1.52, .024, brass], [3.12, .9, .075, dim]]) { b.cyl(m, r, r, 11, 0, y, z, { rot: [0, 0, Math.PI / 2], seg: 16 }); for (let x = -4.8; x < 5; x += 1.6) b.cyl(m, r * 1.35, r * 1.35, .06, x + z * .2, y, z, { rot: [0, 0, Math.PI / 2], seg: 16 }).box(dim, .02, 3.42 - y, .03, x + .5, (3.42 + y) / 2, z, { r: 0 }); }
  await breathe(); b.box(dim, 10.6, .012, .30, 0, 2.98, .28, { r: 0 }).box(dim, 10.6, .06, .012, 0, 3.0, .43, { r: 0 }).box(dim, 10.6, .06, .012, 0, 3.0, .13, { r: 0 }); for (let i = 0; i < 7; i++) b.tube([rubber, darkP, pinkP, rubber, whiteP, rubber, darkP][i], Array.from({ length: 12 }, (_, k) => [-5.2 + k * .95, 3.005 + .012 * ((k * 7 + i * 3) % 5) / 5, .17 + i * .036 + .012 * Math.sin(k * 2.1 + i)]), .012 + .004 * (i % 3), { seg: 6, n: 40 });

  // the booths: 0 and 1 are shut and lit, 2 is open and dark and waiting for a third
  await breathe(); const W = 1.34, H = 2.32, D = 1.42, shadowC = paper(352, Math.round(352 * PH / PW), () => { }, { data: true }), panes = [], P = [pinkP, whiteP, whiteP]; shadowC.minFilter = T.LinearFilter; shadowC.generateMipmaps = false;
  await breathe(); for (let i = 0; i < 3; i++) b.at([BX[i], 0, -D / 2], null, q => {
    if (third && i === 2) {
      // The gutted third box still has its door. Hang it off the other jamb
      // so it opens away from the coat, not across our sight line.
      third.scale.x = -1; third.position.set(BX[i], .002, -.75); third.rotation.y = -.086;
      const door = third.getObjectByName('door'); if (door) door.rotation.y = -1.38;
      third.traverse(m => {
        if (m.material?.name === 'GLASS') m.material = kit.glass({ opacity: .23, roughness: .31, color: '#77979c' });
        if (m.isMesh) { m.layers.set(LOOSE); m.castShadow = false; }
      });
      scene.add(third);
      q.box(dim, .056, .07, .48, -.4, 2.19, .82);
      return;
    }
    const m = P[i], dark = i === 2; q.box(darkP, W, .13, D, 0, .065, 0, { r: .012 }).box(steel, W - .1, .085, .012, 0, .07, D / 2 + .004, { r: .003 }).box(m, W + .06, .20, D + .08, 0, H - .02, .01, { r: .035, seg: 3 }).box(m, W - .06, .06, D - .1, 0, H + .10, 0, { r: .02 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) q.box(m, .075, H - .2, .075, sx * (W / 2 - .038), H / 2 + .03, sz * (D / 2 - .038), { r: .014, seg: 2 }); q.box(m, W - .1, .05, .05, 0, 2.20, D / 2 - .03).box(dim, W - .12, H - .3, .03, 0, H / 2, -D / 2 + .02);
    for (const s of [-1, 1]) { q.box(m, .05, .05, D - .1, s * (W / 2 - .03), .155, 0).box(m, .05, .05, D - .1, s * (W / 2 - .03), 1.05, 0); if (dark) continue; }
    q.box(dim, .34, .05, .34, 0, H + .15, -.2, { r: .01 }); for (let k = 0; k < 6; k++) q.box(rubber, .30, .006, .02, 0, H + .177, -.32 + k * .048, { r: 0 }); q.tube(rubber, [[.35, H + .1, -.3], [.36, H + .28, -.34], [.30, H + .46, -.1], [.32, H + .68, D / 2 - .30]], .018).tube(dim, [[-.42, H + .1, -.4], [-.42, H + .5, -.42], [-.42, H + .98, -.42]], .022);
    for (const sx of [-1, 1]) for (const y of [.20, 1.06, 2.16]) q.bolt(steel, sx * (W / 2 - .036), y, D / 2 + .002, .010);
    if (!dark) { // the door: rails, gasket, hinges, handle, and a lock that says someone is in
      const z = D / 2 - .018; q.box(m, PW + .10, .07, .045, 0, PY - .035, z).box(m, PW + .10, .07, .045, 0, PY + PH + .035, z); for (const s of [-1, 1]) q.box(m, .05, PH + .14, .045, s * (PW / 2 + .025), PY + PH / 2, z).box(rubber, .010, PH, .050, s * (PW / 2 - .003), PY + PH / 2, z, { r: .002 }); q.box(rubber, PW, .010, .050, 0, PY + .004, z, { r: .002 }).box(rubber, PW, .010, .050, 0, PY + PH - .004, z, { r: .002 });
      for (const y of [.42, 1.22, 1.98]) q.cyl(steel, .017, .017, .11, -(PW / 2 + .062), y, z + .026).box(steel, .05, .09, .008, -(PW / 2 + .032), y, z + .025, { r: .002 }); q.tube(steel, [[PW / 2 + .022, .92, z + .02], [PW / 2 + .022, .93, z + .065], [PW / 2 + .022, 1.08, z + .075], [PW / 2 + .022, 1.23, z + .065], [PW / 2 + .022, 1.24, z + .02]], .011, { n: 30 }); q.cyl(steel, .028, .030, .012, PW / 2 + .024, .82, z + .026, { rot: [Math.PI / 2, 0, 0] });
      const mt = paneMat(shadowC, i ? WHITE : PINK), g = new T.Mesh(new T.PlaneGeometry(PW, PH), mt); mt.uniforms.uSeed.value = i * 0; g.position.set(BX[i], PY + PH / 2, z - D / 2 + .004); scene.add(g); panes.push(g); g.index = i;
      for (const s of [-1, 1]) for (const [y, h] of [[.60, .84], [1.63, 1.10]]) { const e = new T.Mesh(new T.PlaneGeometry(D - .16, h), new T.MeshBasicMaterial({ color: new T.Color(i ? WHITE : PINK).multiplyScalar(i ? .42 : .5), toneMapped: false })); e.position.set(BX[i] + s * (W / 2 - .02), y, -D / 2); e.rotation.y = s * Math.PI / 2; e.booth = i; scene.add(e); panes['s' + i] = [...(panes['s' + i] || []), e]; }
    } else { // the third: empty chair, dead terminal, a hook on a bracket over the way in
      q.cyl(rubber, .17, .165, .055, .02, .50, -.10, { seg: 28 }).cyl(steel, .172, .172, .012, .02, .468, -.10, { seg: 28 }).cyl(steel, .022, .022, .34, .02, .30, -.10).cyl(steel, .15, .17, .02, .02, .14, -.10).box(m, W - .16, .035, .42, 0, .74, -.44, { r: .008 }).box(darkP, .42, .33, .30, .05, .96, -.50, { r: .03, seg: 2 }).box(rubber, .40, .025, .15, .03, .772, -.28, { r: .006 }); for (let r = 0; r < 4; r++) for (let k = 0; k < 13; k++) q.box(dim, .024, .012, .024, -.145 + k * .029, .790, -.33 + r * .030, { r: .003 });
      q.tube(rubber, [[.2, .9, -.6], [.42, .8, -.58], [.46, .4, -.6], [.5, .14, -.55]], .010).box(m, .05, .05, .34, -.42, 2.19, D / 2 + .16).box(m, .60, .05, .05, -.16, 2.19, D / 2 + .32); // bracket
    }
  });
  await breathe(); scene.add(...panes.map(p => { const l = new T.RectAreaLight(p.index ? WHITE : PINK, p.index ? 5.2 : 9.5, PW, PH); l.position.copy(p.position); l.position.z += .03; l.lookAt(l.position.x, l.position.y, 9); p.light = l; l.home = l.intensity; return l; }));

  // two battens over the booths wash the tiles, one tube of each colour
  await breathe(); for (const [x, c, k, i] of [[-1.15, '#ff5c93', 15, 0], [1.75, '#eef3ff', 17, 1]]) { const s = new T.Mesh(new T.BoxGeometry(1.5, .035, .045), kit.glow(c, 3.4)); s.position.set(x, 3.10, -1.02); scene.add(s); b.box(dim, 1.6, .045, .10, x, 3.145, -1.02, { r: .01 }); const l = new T.PointLight(c, k, 7, 1.7); l.position.set(x, 2.95, -.98); scene.add(l); }
  await breathe(); { const l = new T.PointLight('#ffe2b0', .95, 1.7, 2); l.position.set(line, 1.76, .52); scene.add(l); const bulb = new T.Mesh(new T.SphereGeometry(.018, 14, 10), kit.glow('#ffd9a0', 9)); bulb.position.set(line, 1.70, .33); scene.add(bulb); b.cyl(brass, .012, .055, .06, line, 1.735, .33, { open: true }).tube(brass, [[line, 1.66, .24], [line, 1.76, .25], [line, 1.79, .30], [line, 1.76, .33]], .008); }
  // what the booths take: a coin box between them, brass where hands have been
  await breathe(); b.at([line, 0, .02], null, q => {
    q.box(darkP, .40, 1.62, .52, 0, .87, 0, { r: .025, seg: 3 }).box(dim, .44, .07, .56, 0, .035, 0, { r: .01 }).box(steel, .33, .56, .014, 0, 1.33, .262, { r: .006 }).box(brass, .17, .21, .016, 0, 1.235, .272, { r: .006 });
    q.box(rubber, .013, .078, .012, 0, 1.245, .2765, { r: .001 }).box(brass, .010, .105, .024, -.014, 1.245, .284, { r: .004 }).box(brass, .010, .105, .024, .014, 1.245, .284, { r: .004 }); for (const sx of [-1, 1]) for (const sy of [-1, 1]) q.bolt(brass, sx * .068, 1.235 + sy * .088, .282, .008); for (const sx of [-1, 1]) for (const sy of [-1, 1]) q.bolt(steel, sx * .148, 1.33 + sy * .262, .271, .009);
    q.box(rubber, .135, .10, .012, 0, .80, .262, { r: .012 }).box(brass, .165, .018, .05, 0, .742, .28, { r: .006 }).box(brass, .165, .13, .012, 0, .80, .259, { r: .014 }).cyl(brass, .020, .022, .018, .105, .98, .268, { rot: [Math.PI / 2, 0, 0] }).box(steel, .30, .36, .010, 0, .42, .262, { r: .005 }); for (let k = 0; k < 9; k++) q.box(rubber, .20, .008, .004, 0, .30 + k * .030, .268, { r: 0 });
    q.tube(rubber, [[-.12, 1.68, -.1], [-.14, 2.0, -.16], [-.26, 2.5, -.26], [-.30, 2.92, -.22], [-.30, 2.985, .16]], .020).tube(steel, [[.10, 1.68, -.1], [.10, 2.98, -.1]], .016);
  });
  await breathe(); const plate = new T.Mesh(new T.PlaneGeometry(.29, .15), new T.MeshStandardMaterial({ map: paper(580, 300, (x, w, h) => { x.fillStyle = '#e9e4d4'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b1a1c'; x.textAlign = 'center'; x.font = '700 92px "DIN Condensed","Arial Narrow",sans-serif'; x.fillText('ONE COIN', w / 2, 96); x.fillText('THREE MINUTES', w / 2, 186); x.font = '700 58px "DIN Condensed","Arial Narrow",sans-serif'; x.fillText('THEN SAY WHO IT WAS', w / 2, 256); x.strokeStyle = '#1b1a1c'; x.lineWidth = 5; x.strokeRect(12, 12, w - 24, h - 24); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(60,45,30,${Math.random() * .10})`; x.fillRect(Math.random() * w, Math.random() * h, 60 * Math.random(), 3); } }), roughness: .5 })); plate.position.set(line, 1.50, .292); scene.add(plate);

  // the board over both booths: where the question goes, and then the answer
  await breathe(); const boardW = 3.30, boardH = .36, say = (l, r) => { const x = board.ctx, w = board.image.width, h = board.image.height, m = Math.round(w * .5); x.fillStyle = '#ff6fa4'; x.fillRect(0, 0, m, h); x.fillStyle = '#f2f4f2'; x.fillRect(m, 0, w - m, h); x.fillStyle = 'rgba(0,0,0,.16)'; for (let i = 1; i < 3; i++) x.fillRect(0, h * i / 3 - 1, w, 2); x.fillStyle = '#161214'; x.font = `700 ${h * .80 | 0}px "DIN Condensed","Arial Narrow",sans-serif`; x.textBaseline = 'middle'; const fit = (s, a, W, al) => { x.textAlign = al; x.fillText(s, a, h * .56, W); }; fit(l, m - 26, m - 52, 'right'); fit(r, m + 26, m - 52, 'left'); board.needsUpdate = true; };
  await breathe(); const board = paper(1024, 112, () => { }), face = new T.Mesh(new T.PlaneGeometry(boardW, .18), new T.MeshBasicMaterial({ map: board, color: new T.Color().setScalar(.68) }));
  await breathe(); face.position.set(line, 2.303, .063); scene.add(face);
  await breathe(); b.box(darkP, boardW + .04, .21, .08, line, 2.303, .02);
  await breathe(); const sign = kit.signFor('booths', { h: .42, px: 1024 });
  await breathe(); sign.position.set(line, 2.70, .12); sign.rotation.z = -.035; scene.add(sign);
  await breathe(); const swapMark = paper(512, 128, x => {
    x.lineWidth = 6; x.lineCap = 'round'; x.strokeStyle = '#85241ee6';
    x.beginPath(); x.moveTo(84, 42); x.quadraticCurveTo(235, -24, 417, 31);
    x.lineTo(380, 35); x.moveTo(417, 31); x.lineTo(396, 9);
    x.moveTo(422, 83); x.quadraticCurveTo(230, 152, 94, 94);
    x.lineTo(135, 91); x.moveTo(94, 94); x.lineTo(112, 119); x.stroke();
  });
  await breathe(); const swap = new T.Mesh(new T.PlaneGeometry(1.75, .41), new T.MeshBasicMaterial({ map: swapMark, transparent: true, depthWrite: false }));
  await breathe(); swap.position.z = .004; sign.add(swap);
  await breathe(); for (const x of [-.79, .81]) b.cyl(dim, .012, .012, .61, line + x, 3.10, .08);
  // one line right across both halves, for the game
  await breathe(); const ask = text => { if (!text) return say('ONE IS A PERSON.', 'TAP A DOOR.'); const x = board.ctx, w = board.image.width, h = board.image.height; x.fillStyle = '#ff6fa4'; x.fillRect(0, 0, w / 2, h); x.fillStyle = '#f2f4f2'; x.fillRect(w / 2, 0, w / 2, h); x.fillStyle = '#161214'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${h * .74 | 0}px "DIN Condensed","Arial Narrow",sans-serif`; x.fillText(text, w / 2, h * .57, w - 48); board.needsUpdate = true; };
  await breathe(); const gum = kit.mat('paint', { color: '#b79387', grime: .75 });
  await breathe(); for (let i = 0; i < 2; i++) {
    const map = paper(512, 960, x => film(x, i, rng(76 + i)));
    const peel = new T.Mesh(panes[i].geometry, new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    peel.position.copy(panes[i].position); peel.position.z += .003; scene.add(peel);
    b.geo(gum, new T.DodecahedronGeometry(.018, 1), BX[i] + .55, .89 - .13 * i, .008, null, [1, 1.4, .55]);
  }
  await breathe(); b.geo(steel, new T.TorusGeometry(.016, .005, 8, 40), line, 1.219, .321, [.08, 1.21, .04]);
  await breathe(); for (let j = 0; j < 5; j++) {
    const a = .041 * j;
    b.tube([rubber, pinkP, dim, rubber, brass][j], [[1.25, 2.44, -.1], [1.46 + a, 2.47, .074], [1.53 + a, 2.12, .09], [1.69 + a, 1.81 - a, .042], [1.96, 2.33, .01]], .009, { seg: 5, n: 25 });
  }
  // A bakelite receiver left on the last cradle, cord pulled out of its sleeve.
  await breathe(); b.at([3.18, 1.38, .056], [0, 0, -.18], q => {
    q.box(dim, .16, .25, .11).tube(rubber, [[0, -.19, .04], [0, -.14, .11], [0, .13, .11], [0, .19, .04]], .029);
    for (const y of [-.172, .172]) q.cyl(rubber, .066, .043, .092, 0, y, .067, { rot: [-Math.PI / 2, 0, 0] });
    q.tube(rubber, [[0, -.17, .12], [.04, -.62, .16], [.28, -.97, .04], [.41, -.49, -.11], [.38, .14, -.3]], .009);
  });

  // things people left
  await breathe(); b.box(conc, .5, .012, .34, -3.1, .006, .9, { rot: [0, .4, 0], r: .004 }); for (const [x, z, c] of [[-.62, .33, '#e9e2d2'], [1.30, .34, '#e9e2d2']]) { const cup = kit.mat('paint', { color: c }); b.cyl(cup, .040, .029, .095, x, .048, z, { seg: 20 }).cyl(darkP, .043, .043, .010, x, .099, z, { seg: 20 }); }       // the same cup outside each door
  await breathe(); for (const i of [0, 1]) b.tube(rubber, [[BX[i] + .50, .16, .02], [BX[i] + .53, .03, .12], [BX[i] + .42, .012, .34], [BX[i] + .62, .012, .44], [line + (i ? .16 : -.16), .03, .30]], .011);                                                                                     // and the same cable
  await breathe(); b.at([-4.55, 0, -1.3], [0, .5, 0], q => { for (let i = 0; i < 3; i++) q.box(kit.mat('paint', { color: '#7d2f4b', wear: 1 }), .44, .035, .42, i * .52, .44, 0, { r: .015 }).box(kit.mat('paint', { color: '#7d2f4b', wear: 1 }), .44, .40, .035, i * .52, .70, -.22, { r: .015, rot: [-.14, 0, 0] }); q.box(dim, 1.6, .05, .06, .52, .38, 0).box(dim, .05, .38, .05, 0, .19, 0).box(dim, .05, .38, .05, 1.04, .19, 0); });
  await breathe(); const scraps = kit.litter(7.6, 1.2, 24, { seed: 17, keep: x => x < 1.1 || x > 2.68 });
  await breathe(); scraps.position.z = .68; scene.add(scraps);
  await breathe(); b.done(scene, { cast: false, index: false });

  // the passage on the left: shutters, a machine still lit, and the street at the far end with the rain on it
  await breathe(); const far = new Build(kit), shut = kit.mat('metal', { color: '#6a5560', rough: .6 }); for (let k = 0; k < 4; k++) { const z = -3.4 - k * 2.9; far.at([-5.49, 0, z], [0, Math.PI / 2, 0], q => { q.box(darkP, 2.1, .30, .22, 0, 2.55, .08); for (let i = 0; i < 24; i++) q.box(shut, 2.0, .086, .03, 0, .06 + i * .098, .05, { r: .012 }); for (const s of [-1, 1]) q.box(dim, .07, 2.5, .10, s * 1.03, 1.25, .06); }); }
  await breathe(); far.at([-4.98, 0, -4.9], [0, .72, 0], q => q.box(darkP, .95, 1.9, .7, 0, .95, .35, { r: .03, seg: 2 }).box(steel, .8, .16, .05, 0, .34, .71)).box(dim, 3.4, .10, .10, -3.95, 2.7, -14.6).box(conc, 3.4, .9, .3, -3.95, 3.1, -14.6);
  await breathe(); for (let k = 0; k < 6; k++) far.box(conc, 3.3, .17, .32, -3.95, .085 + k * .17, -15 - k * .32, { r: .01 }); far.done(scene);
  await breathe(); const vend = kit.screen(.72, 1.14, (x, w, h) => { x.fillStyle = '#ffe9f1'; x.fillRect(0, 0, w, h); x.fillStyle = '#c42a5e'; x.fillRect(0, 0, w, h * .20); x.fillStyle = '#fff'; x.font = '700 78px "DIN Condensed","Arial Narrow",sans-serif'; x.textAlign = 'center'; x.fillText('TEA  COFFEE', w / 2, h * .135); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const X = w * (.09 + i * .165), Y = h * (.26 + j * .185); x.fillStyle = ['#8a2140', '#e2b64a', '#2f5b63', '#d9d2c4', '#5d3a2a', '#cf5a34'][(i * 5 + j * 3) % 6]; x.fillRect(X - 20, Y, 40, 62); x.fillStyle = 'rgba(255,255,255,.45)'; x.fillRect(X - 16, Y + 4, 6, 54); x.fillStyle = '#6b5a5f'; x.fillRect(X - 26, Y + 66, 52, 5); } }, { px: 512, k: 1.5 }); vend.position.set(-4.98 + Math.sin(.72) * .706, 1.16, -4.9 + Math.cos(.72) * .706); vend.rotation.y = .72; scene.add(vend); const vl = new T.PointLight('#ffb7cf', 7, 5, 2); vl.position.set(-4.1, 1.3, -3.8); scene.add(vl);
  await breathe(); const strips = []; for (let k = 0; k < 4; k++) { const s = new T.Mesh(new T.BoxGeometry(1.3, .035, .07), kit.glow(k === 1 ? '#ffd9e6' : '#ffc6da', 3.2)); s.position.set(-4, 3.16, -4.2 - k * 3); scene.add(s); strips.push(s); } const pl = new T.PointLight('#ff9dbd', 16, 12, 2); pl.position.set(-4, 2.7, -7); scene.add(pl);
  await breathe(); const street = new T.Mesh(new T.PlaneGeometry(9, 9), new T.MeshBasicMaterial({ toneMapped: false, color: new T.Color(1, 1, 1).multiplyScalar(1.1), map: paper(1024, 1024, (x, w, h) => { const r = rng(8), g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8a3a16'); g.addColorStop(.3, '#3a2a28'); g.addColorStop(.7, '#0c2029'); g.addColorStop(1, '#06141a'); x.fillStyle = g; x.fillRect(0, 0, w, h); for (const [bx, bw, by, c] of [[0, 330, 90, '#0a171d'], [300, 210, 260, '#0d1d24'], [500, 250, 40, '#08141a'], [730, 300, 180, '#0b1a20']]) { x.fillStyle = c; x.fillRect(bx, by, bw, h); for (let j = by + 20; j < h - 40; j += 26) for (let i = bx + 14; i < bx + bw - 18; i += 24) { const v = r(); if (v > .56) continue; x.fillStyle = v < .14 ? '#ffd27a' : v < .2 ? '#fff0c8' : v < .24 ? '#ff79b0' : v < .29 ? '#8fd6e0' : '#13262d'; x.fillRect(i, j, 14, 17); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(i, j + 9, 14, 1.5); } } }) })); street.position.set(-4, 4.6, -24); scene.add(street);
  await breathe(); const neon = kit.signFor('zetamac', { h: .85, px: 512 }); neon.position.set(-4.35, 2.35, -20); scene.add(neon); const rain = kit.rain(500, [7, 7, 5], { opacity: .22 }); rain.position.set(-4, 0, -18.2); scene.add(rain); const mist = kit.mist(4, [5, 1.2, 7], { color: '#ff8ab2', k: .30, opacity: .10, rise: .03, size: 2.2 }); mist.position.set(-3.6, .1, -6); scene.add(mist);
  strips[1].material.color.setScalar(.015);

  // the third booth's terminal still has a cursor
  await breathe(); const term = kit.screen(.31, .22, (x, w, h, t) => { x.fillStyle = '#0b0508'; x.fillRect(0, 0, w, h); if (t % 1.1 < .6 || calm) { x.fillStyle = '#ff7fb0'; x.fillRect(w * .10, h * .18, w * .055, h * .13); } }, { px: 128, k: 1.4 }); term.position.set(BX[2] + .05, .975, -D / 2 - .345); scene.add(term);

  // the key light: one lamp over the third place, so that chrome has an edge
  await breathe(); const key = kit.spot('#cfedff', 46, [3.1, 3.25, 3.3], [2.25, .6, .4], { angle: .62, soft: .8, far: 9 }); scene.add(key); const rim = kit.spot('#ff6fa0', 34, [-2.6, 3.0, 2.6], [1.6, .9, .2], { angle: .6, soft: 1, far: 9 }); scene.add(rim);

  // the other side of the passage. Only Dot can see it, and it needs something to look at
  await breathe(); const back = new Build(kit); back.box(pinkT, 5.4, 3.4, .16, line - 2.7, 1.7, 9.2, { r: 0, tile: 1.2 }).box(whiteT, 5.8, 3.4, .16, line + 2.9, 1.7, 9.2, { r: 0, tile: 1.2 }); for (const [x, m] of [[-3.2, pinkP], [1.6, whiteP], [3.9, whiteP]]) back.box(m, 1.5, 2.3, .1, x, 1.15, 9.05, { r: .03 }); const seen = back.done(scene); for (const [x, y, w, h, c, k] of [[-3.2, 1.35, 1.1, 1.5, '#ff4f90', 1.5], [1.6, 1.35, 1.1, 1.5, '#f2f6ff', 1.3], [0, 3.1, 7, .12, '#ffdfe9', 3], [-.8, 1.4, .10, 2.6, '#bfe6f2', 1.4]]) { const m = new T.Mesh(new T.PlaneGeometry(w, h), kit.glow(c, k, { side: T.DoubleSide })); m.position.set(x, y, 8.95); m.rotation.y = Math.PI; scene.add(m); seen.push(m); } for (const m of seen) { m.castShadow = false; m.layers.set(1); } const bl = new T.PointLight('#ffd0de', 26, 9, 1.8); bl.position.set(0, 2.7, 7.4); scene.add(bl);

  // the hook, by itself, because it is the only thing Dot leaves behind
  await breathe(); const at = phone ? V(1.58, 0, .91) : V(2.14, 0, .72), hook = new Build(kit);
  await breathe(); if (phone) hook.tube(dim, [[2.24, 2.19, .32], [1.62, 2.19, .33], [1.58, 2.19, .51]], .021);
  await breathe(); hook.at([at.x, 0, at.z], null, q => q.tube(brass, [[0, 2.19, -.40], [0, 2.17, -.05], [0, 2.06, 0], [0, 1.88, .01], [0, 1.835, .025], [0, 1.85, .055], [0, 1.885, .06]], .009, { n: 40 }).geo(brass, new T.SphereGeometry(.015, 12, 8), 0, 1.89, .06).cyl(brass, .035, .035, .012, 0, 2.19, -.392, { rot: [Math.PI / 2, 0, 0] })); hook.done(scene);

  // the sweeper with the cracked lamp, a few steps behind as always
  await breathe(); term.visible = !third;
  await breathe(); scene.add(sw); const drops = loose(ctx, 10); scene.add(drops);
  await breathe(); sw.lamp.intensity = 7;
  await breathe(); for (const detail of [scraps, sw, neon]) detail.traverse(m => { if (m.isMesh) m.layers.set(LOOSE); });

  /* ---- what happens */
  let clock = 0, stage = 0, over = -1; const cols = [new T.Color(PINK), new T.Color(WHITE)], seat = [];
  // One set of limbs from hook to standing, so nothing is ever swapped: the coat is a coat all the way through.
  await breathe(); const live = coat(calm ? 99 : 0), write = (t, k) => { const c = coat(t, k); dot._write(c.limbs, c.slabs, c.melt, 1); };
  await breathe(); const standing = () => { dot.to(live, 0); write(99, 0); clock = 99; stage = 4; };
  // the game: played on the glass, lit by the booths
  await breathe(); const doors = new T.Group(), meter = new T.Object3D(), glassK = [1, 1]; scene.add(doors); for (const p of panes) doors.add(p); meter.position.set(line, 1.345, .312); scene.add(meter); meter.updateMatrixWorld(true);
  await breathe(); const play = game(ctx, { panes, meter, ask, light: (l, r) => { glassK[0] = l; glassK[1] = r; } }); let sink = 0;
  await breathe(); const dripScale = [.026, .022, .026];
  await breathe(); let shown = 0;
  await breathe(); const place = {
    scene, slot: SLOT, standing, live,
    camera: phone ? { pos: V(.07, 1.62, 7.7), look: V(.21, .49, 0), fov: 42, phoneFov: 67, sway: .016 } : { pos: V(-1.55, 1.48, 6.75), look: V(-.42, 1.22, -.4), fov: 40, phoneFov: 60, sway: .05 },
    dot: { at, size: 1.7, shape: JACKET, turn: -.42, look: null, floor: 0 },
    bed: 'station', exposure: 1.47, bloom: .17,
    enter() {
      dot.glow = .035; dot.u.uRough.value = .12; clock = 0; stage = 0; ask();
      if (calm) standing(); else { dot.to(live, 0); write(0, 0); }
    },
    leave() { dot.u.uRough.value = 0; document.querySelector('#city').style.cursor = ''; },
    demo: { object: doors, label: phone ? 'Find the person' : 'Which one is the person?', focus: phone ? { pos: V(line, 1.02, 8.6), look: V(line, -.62, 0), fov: 42, phoneFov: 50 } : { pos: V(line, 1.33, 3.66), look: V(line, 1.35, 0), fov: 40 }, start: s => play.start(s), stop: () => play.stop(), update: (t, dt) => play.update(t, dt) },
    update(t, dt) {
      clock += dt;
      if ((shown += dt) > 1 / 30) {
        shown = 0; drawShadow(shadowC.ctx, shadowC.image.width, shadowC.image.height, t); shadowC.needsUpdate = true;
        if (!third) term.paint(t);
      }
      rain.update(t); mist.update(t);
      // off the hook: it drips, pools, and gets up
      sign.update(t, calm); neon.update(t, calm);
      if (ctx.app.mode === 'stay' && ctx.app.now === place) {
        if (dot.shape === 'custom' && !calm) write(clock, clock > 7 ? ease(clamp(Math.sin((clock - 7) * .37) * 1.7 - .35)) : 0);
        const cue = [[.9, () => audio.play('drip', { pan: .4 })], [3.1, () => audio.play('stretch', { pan: .4 })], [4.7, () => { audio.play('clink', { pan: .4, k: .4 }); audio.note(1, { long: true }); }], [5.35, () => { dot.jiggle(.25); audio.note(3); }]][stage];
        if (cue && clock >= cue[0]) { stage++; cue[1](); }
      }
      drops.visible = !calm && ctx.app.mode === 'stay' && clock < 3.4;
      if (drops.visible) {
        for (let i = 0; i < 10; i++) {                                // off the hem and off both cuffs
          const p = (clock * 1.05 + i * .37) % 1, side = i % 5, x = [-.226, -.128, .006, .136, .226][side], from = side % 4 ? HEM : .62, y = 1.7 * from - 3.1 * p * p, c = Math.cos(-.42), n = Math.sin(-.42);
          dripScale[1] = .03 + p * .07; drops.put(i, at.x + 1.7 * (x * c + .03 * n), y > .03 ? y : -9, at.z + 1.7 * (-x * n + .03 * c), dripScale);
        }
        drops.instanceMatrix.needsUpdate = true;
      }
      // the lamps answer to the game, and to a hand near the door
      if (t % .2 < dt && !phone) { over = ctx.app.mode === 'stay' && ctx.app.now === place && !play.on ? ctx.app.hit(panes)?.object.index ?? -1 : -1; document.querySelector('#city').style.cursor = over >= 0 ? 'pointer' : ''; }
      sink = damp(sink, play.on ? 1 : 0, 5, dt);
      for (let i = 0; i < 2; i++) {
        const q = panes[i], k = seat[i] = damp(seat[i] ?? 1, glassK[i] * (over === i ? 1.28 : 1), 12, dt), flick = calm ? 1 : 1 - .04 * (Math.sin(t * 47) > .96), u = q.material.uniforms;
        u.uW.value = sink * (phone ? 0 : .255); u.uK.value = k * flick * (i ? .74 : 1.51); q.light.intensity = k * q.light.home; for (const e of panes['s' + i]) e.material.color.copy(cols[i]).multiplyScalar(.46 * k);
      }
      // the cleaner comes down the passage, does the same two metres again, and waits
      const w = (t * .10) % 2, z = -5.2 + (w < 1 ? ease(w) : 1 - ease(w - 1)) * 3.4;
      sw.position.set(-3.18 + Math.sin(z * 1.3) * .09, 0, z); sw.rotation.y = (w < 1 ? .35 : .62) + Math.sin(t * .6) * .35;
    },
    dispose() {
      sign.dispose(); neon.dispose(); scene.environment.dispose();
      for (const tex of [...Object.values(tm), ...Object.values(fm), board, shadowC]) tex.dispose();
    }, quit,
  };
  await breathe(); drawShadow(shadowC.ctx, shadowC.image.width, shadowC.image.height, 1); ask(); return place;
}
