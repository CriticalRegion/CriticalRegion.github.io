// Two halves.
//   1. The workshop: merging, people, windows, sparks. The ring, the barber and the gate are all built with it.
//   2. The fight: two wrecked robots driven by poses, a quarter of a second behind the people driving them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, lerp, ease, easeOut, rng } from '../engine/maths.js';

// ───────────────────────────── 1. The workshop ─────────────────────────────

/** True-size texture on any boxy shape: 1 unit of uv is 2 metres, like kit.box(). */
export const uvBox = (g, k = .5) => { const p = g.attributes.position, n = g.attributes.normal, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i)); u[i * 2] = (x > y && x > z ? p.getZ(i) : p.getX(i)) * k; u[i * 2 + 1] = (y > x && y > z ? p.getZ(i) : p.getY(i)) * k; } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g; };
export const uvBy = (g, a, b) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * a, u.getY(i) * b); return g; };
export const rbox = (w, h, d, r = .02, seg = 1) => uvBox(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w * .49, h * .49, d * .49)));
export const slab = (w, h, d) => uvBox(new THREE.BoxGeometry(w, h, d));
export const cyl = (a, b, h, seg = 18, open = false) => uvBy(new THREE.CylinderGeometry(a, b, h, seg, 1, open), Math.max(a, b) * 3.1, h * .5);
export const hoop = (R, r, seg = 28, tube = 10) => uvBy(new THREE.TorusGeometry(R, r, tube, seg), R * 3, r * 3);
export const lathe = (pts, seg = 24) => uvBy(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), 1, .5);
export const tube = (pts, r = .02, seg = 24, rad = 7) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); return uvBy(new THREE.TubeGeometry(c, seg, r, rad), c.getLength() * .5, r * 3); };
export const sag = (a, b, drop, n = 7) => Array.from({ length: n }, (_, i) => { const k = i / (n - 1); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k) - drop * 4 * k * (1 - k), lerp(a[2], b[2], k)]; });
/** A hex bolt head lying on z. */
export const bolt = (r = .03) => { const g = new THREE.CylinderGeometry(r, r, r * .9, 6); g.rotateX(Math.PI / 2); return g; };

/** Collects many small parts and draws them as one mesh for each material. */
export class Batch {
  constructor() { this.parts = new Map(); this.base = new THREE.Matrix4(); this.o = new THREE.Object3D(); this.m = new THREE.Matrix4(); }
  at(x = 0, y = 0, z = 0, ry = 0) { this.o.position.set(x, y, z); this.o.rotation.set(0, ry, 0); this.o.scale.setScalar(1); this.o.updateMatrix(); this.base.copy(this.o.matrix); return this; }
  add(g, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, tint = null) {
    const o = this.o; o.position.set(x, y, z); o.rotation.set(rx, ry, rz); Array.isArray(s) ? o.scale.set(...s) : o.scale.setScalar(s); o.updateMatrix(); this.m.multiplyMatrices(this.base, o.matrix);
    const c = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) c.setAttribute(k, g.attributes[k].clone()); c.setIndex(g.index ? [...g.index.array] : [...Array(g.attributes.position.count).keys()]);
    if (mat.vertexColors) { const n = g.attributes.position.count, a = new Float32Array(n * 3), t = new THREE.Color(tint ?? '#fff'), e = g.attributes.color; for (let i = 0; i < n; i++) { a[i * 3] = t.r * (e ? e.getX(i) : 1); a[i * 3 + 1] = t.g * (e ? e.getY(i) : 1); a[i * 3 + 2] = t.b * (e ? e.getZ(i) : 1); } c.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    c.applyMatrix4(this.m); if (!this.parts.has(mat)) this.parts.set(mat, []); this.parts.get(mat).push(c); return this;
  }
  done(o = {}) { const G = new THREE.Group(); for (const [mat, list] of this.parts) { const g = mergeGeometries(list); list.forEach(l => l.dispose()); const m = new THREE.Mesh(g, mat), lit = !mat.isMeshBasicMaterial && !mat.transparent; m.castShadow = lit && o.cast !== false; m.receiveShadow = lit; G.add(m); } this.parts.clear(); return G; }
}

/** A kit surface whose parts can each have their own colour, still aged like everything else. Use the tint argument of Batch.add. */
export function tinted(kit, kind = 'fabric', o = {}) { const m = kit.mat(kind, { color: '#ffffff', ...o, clean: true }).clone(); m.vertexColors = true; m.userData = {}; return kit.age(new THREE.Mesh(new THREE.BufferGeometry(), m), { grime: .55, damp: .3, ...o }).material; }

/** Lines and dots of light with real width: sparks, holograms, trails. Set each one with put(). One draw call. */
export class Strokes extends THREE.Mesh {
  constructor(n, o = {}) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const f = k => new THREE.InstancedBufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute('a', f(4)); g.setAttribute('b', f(4)); g.setAttribute('c', f(3)); g.instanceCount = n;
    super(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uMin: { value: o.min ?? .0016 }, uSoft: { value: o.soft ?? 1 } },
      vertexShader: 'attribute vec4 a,b;attribute vec3 c;uniform float uMin;varying vec2 q;varying float L;varying vec3 vC;void main(){vec4 A=projectionMatrix*modelViewMatrix*vec4(a.xyz,1.),B=projectionMatrix*modelViewMatrix*vec4(b.xyz,1.);if(b.w<=0.||A.w<.03||B.w<.03){gl_Position=vec4(2.,2.,2.,1.);return;}float asp=projectionMatrix[1][1]/projectionMatrix[0][0];vec2 p=A.xy/A.w*vec2(asp,1.),r=B.xy/B.w*vec2(asp,1.);vec2 d=r-p;float l=length(d);d=l>1e-5?d/l:vec2(1.,0.);vec4 C=mix(A,B,position.x);float w=max(a.w*projectionMatrix[1][1]/C.w,uMin),k=min(1.,a.w*projectionMatrix[1][1]/C.w/uMin);w*=2.2;vec2 s=mix(p,r,position.x)+d*(position.x*2.-1.)*w+vec2(-d.y,d.x)*position.y*w;q=vec2(mix(-w,l+w,position.x),position.y*w)/w;L=l/w;vC=c*b.w*(.35+.65*k);gl_Position=vec4(s/vec2(asp,1.)*C.w,C.zw);}',
      fragmentShader: 'varying vec2 q;varying float L;varying vec3 vC;uniform float uSoft;void main(){float d=length(vec2(q.x-clamp(q.x,0.,L),q.y));float f=smoothstep(.5,.34,d)+.16*uSoft*pow(max(0.,1.-d),2.);if(f<=0.)discard;gl_FragColor=vec4(vC*f,1.);}' }));
    this.n = n; this.frustumCulled = false; this.renderOrder = 5; this.A = g.attributes.a; this.B = g.attributes.b; this.C = g.attributes.c;
  }
  put(i, ax, ay, az, bx, by, bz, w, k, r, g, b) { const A = this.A.array, B = this.B.array, C = this.C.array, j = i * 4, h = i * 3; A[j] = ax; A[j + 1] = ay; A[j + 2] = az; A[j + 3] = w; B[j] = bx; B[j + 1] = by; B[j + 2] = bz; B[j + 3] = k; C[h] = r; C[h + 1] = g; C[h + 2] = b; }
  off(i) { this.B.array[i * 4 + 3] = 0; }
  sent() { this.A.needsUpdate = this.B.needsUpdate = this.C.needsUpdate = true; }
}

/** Smooth bodies out of round-ended rods: people, coats, cats. parts: [[ax,ay,az, bx,by,bz, ra, rb, colour, melt]]. */
export function sculpt(parts, o = {}) {
  const c = o.cell || .035, K = o.melt ?? .05, fold = o.fold ?? .008, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of parts) for (let a = 0; a < 3; a++) { const R = Math.max(p[6], p[7]) + K * .5 + c * 1.5; lo[a] = Math.min(lo[a], p[a] - R, p[a + 3] - R); hi[a] = Math.max(hi[a], p[a] + R, p[a + 3] + R); }
  const n = lo.map((l, a) => Math.ceil((hi[a] - l) / c) + 1), [X, Y, Z] = n, F = new Float32Array(X * Y * Z), cols = parts.map(p => new THREE.Color(p[8] || '#444')); let who = 0;
  const f = (x, y, z) => { let d = 9, near = 9; for (let i = 0; i < parts.length; i++) { const p = parts[i], ax = x - p[0], ay = y - p[1], az = z - p[2], bx = p[3] - p[0], by = p[4] - p[1], bz = p[5] - p[2], h = clamp((ax * bx + ay * by + az * bz) / Math.max(bx * bx + by * by + bz * bz, 1e-6)), e = Math.hypot(ax - bx * h, ay - by * h, az - bz * h) - lerp(p[6], p[7], h), k = p[9] ?? K, m = Math.max(k - Math.abs(d - e), 0) / k; if (e < near) { near = e; who = i; } d = Math.min(d, e) - m * m * k * .25; } return d + fold * (Math.sin(x * 31 + y * 9 + z * 17) * .6 + Math.sin(y * 43 - x * 13 + Math.sin(z * 21) * 2) * .5) * clamp((1.45 - y) * 4); };
  for (let k = 0, i = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let a = 0; a < X; a++) F[i++] = f(lo[0] + a * c, lo[1] + j * c, lo[2] + k * c);
  const pos = [], nor = [], col = [], uv = [], idx = [], at = new Int32Array(X * Y * Z).fill(-1), id = (a, j, k) => a + X * (j + Y * k), E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], v = new Float32Array(8);
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let a = 0; a < X - 1; a++) {
    let s = 0; for (let q = 0; q < 8; q++) { v[q] = F[id(a + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (v[q] < 0) s++; } if (!s || s === 8) continue; let x = 0, y = 0, z = 0, m = 0; for (const [p, q] of E) if (v[p] < 0 !== v[q] < 0) { const t = v[p] / (v[p] - v[q]); x += lerp(p & 1, q & 1, t); y += lerp(p >> 1 & 1, q >> 1 & 1, t); z += lerp(p >> 2, q >> 2, t); m++; }
    x = lo[0] + (a + x / m) * c; y = lo[1] + (j + y / m) * c; z = lo[2] + (k + z / m) * c; const e = c * .5, gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1; f(x, y, z); const C = cols[who]; at[id(a, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(gx / l, gy / l, gz / l); col.push(C.r, C.g, C.b); uv.push((x + z) * 1.5, y * 1.5);
  }
  const quad = (a, b, d, e, flip) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; flip ? idx.push(a, d, b, a, e, d) : idx.push(a, b, d, a, d, e); };
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let a = 1; a < X - 1; a++) { const s = F[id(a, j, k)] < 0; if (s !== F[id(a + 1, j, k)] < 0) quad(at[id(a, j - 1, k - 1)], at[id(a, j, k - 1)], at[id(a, j, k)], at[id(a, j - 1, k)], !s); if (s !== F[id(a, j + 1, k)] < 0) quad(at[id(a - 1, j, k - 1)], at[id(a - 1, j, k)], at[id(a, j, k)], at[id(a, j, k - 1)], !s); if (s !== F[id(a, j, k + 1)] < 0) quad(at[id(a - 1, j - 1, k)], at[id(a, j - 1, k)], at[id(a, j, k)], at[id(a - 1, j, k)], !s); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

/** The rods that make a clothed person, 1.75 m tall, facing +z. arms: down, fold, up, fist, phone, wire, pocket, sit, hold, work. Pass the result to sculpt(). */
export function person(o = {}) {
  const c = o.coat || '#23262b', t = o.trousers || '#16181c', s = o.skin || '#8a5a40', h = o.hair || '#120d0b', S = o.shoes || '#0c0c0d', b = o.build ?? 1, P = [], add = (...a) => P.push(a), pose = o.arms || 'down', L = o.lean ?? .02, sit = o.sit, hy = sit ? .52 : .93;
  for (const q of [-1, 1]) { const st = q * (o.stride || 0); if (sit) { add(.09 * q, hy, 0, .13 * q, hy + .02, .42, .088 * b, .068, t); add(.13 * q, hy, .42, .12 * q, .10, .40, .062, .045, t); add(.12 * q, .045, .38, .13 * q, .04, .56, .048, .036, S); } else { add(.09 * q, .90, 0, .10 * q, .48, .02 + st, .090 * b, .064, t); add(.10 * q, .48, .02 + st, .11 * q, .10, -.03 + st * 1.4, .062, .046, t); add(.11 * q, .05, -.04 + st * 1.4, .13 * q, .04, .13 + st * 1.4, .048, .036, S); } }
  const Y = hy - .93; add(-.05, .97 + Y, 0, .05, .97 + Y, 0, .125 * b, .125 * b, o.long ? c : t); if (o.long) { add(-.05, .90 + Y, 0, -.08, .58 + Y, .0, .12 * b, .15 * b, c); add(.05, .90 + Y, 0, .08, .58 + Y, .0, .12 * b, .15 * b, c); }
  add(0, 1.02 + Y, 0, 0, 1.30 + Y, L, .135 * b, .150 * b, c); add(-.12 * b, 1.39 + Y, L, .12 * b, 1.39 + Y, L, .085 * b, .085 * b, c); add(0, 1.44 + Y, L, 0, 1.55 + Y, L + .02, .052, .048, s, .03);
  const y = 1.655 + Y, z = L + .04; add(0, y + .02, z - .012, 0, y + .035, z - .012, .088, .086, s, .02); add(0, y - .055, z + .028, 0, y - .06, z + .03, .058, .055, s, .03); add(0, y - .005, z + .085, 0, y - .025, z + .097, .012, .015, s, .02);
  if (o.hat === 'cap') { add(0, y + .05, z - .015, 0, y + .06, z - .015, .097, .092, h, .01); add(-.03, y + .045, z + .11, .03, y + .045, z + .11, .028, .028, h, .02); } else if (o.hat === 'hood') { add(0, y + .01, z - .035, 0, y + .045, z - .03, .118, .108, c, .03); add(0, 1.50 + Y, L - .02, 0, 1.52 + Y, L - .02, .10, .10, c, .05); } else if (o.hat === 'beanie') { add(0, y + .055, z - .016, 0, y + .085, z - .02, .096, .078, h, .01); } else if (o.hat === 'long') { add(0, y + .035, z - .03, 0, y + .05, z - .025, .098, .096, h, .02); add(-.05, y, z - .06, -.06, 1.40 + Y, z - .10, .06, .05, h, .03); add(.05, y, z - .06, .06, 1.40 + Y, z - .10, .06, .05, h, .03); } else if (o.hat !== 'none') add(0, y + .045, z - .028, 0, y + .055, z - .02, .092, .090, h, .015);
  const sh = 1.385 + Y, arm = (q, e, w) => { const a = [.205 * b * q, sh, L]; add(...a, ...e, .064 * b, .050 * b, c); add(...e, ...w, .050 * b, .038, c); const d = w.map((v, i) => (v - e[i])), l = Math.hypot(...d); add(...w.map((v, i) => v + d[i] / l * .03), ...w.map((v, i) => v + d[i] / l * .085), .038, .034, s, .02); };
  const A = { down: q => arm(q, [.27 * q, 1.12 + Y, -.02], [.25 * q, .87 + Y, .07]), pocket: q => arm(q, [.30 * q, 1.13 + Y, -.07], [.19 * q, .97 + Y, .09]), fold: q => arm(q, [.27 * q, 1.12 + Y, .08], [-.10 * q, 1.17 + Y + q * .03, .20 + q * .02]), up: q => arm(q, [.36 * q, 1.60 + Y, .05], [.30 * q, 1.88 + Y, .12]), fist: q => q > 0 ? arm(q, [.38, 1.52 + Y, .10], [.33, 1.80 + Y, .20]) : A.down(q), phone: q => q > 0 ? arm(q, [.25, 1.36 + Y, .28], [.12, 1.66 + Y, .38]) : arm(q, [-.25, 1.14 + Y, .12], [-.10, 1.30 + Y, .26]), wire: q => arm(q, [.30 * q, 1.30 + Y, .26], [.24 * q, 1.52 + Y, .44]), sit: q => arm(q, [.27 * q, 1.12 + Y, .06], [.14 * q, .98 + Y, .28]), hold: q => q > 0 ? arm(q, [.27, 1.14 + Y, .10], [.10, 1.36 + Y, .24]) : A.pocket(q), work: q => arm(q, [.28 * q, 1.16 + Y, .16], [.12 * q, 1.22 + Y, .42]) }; A[pose](-1); A[pose](1); if (o.bag) add(0, 1.12 + Y, -.17, 0, 1.32 + Y, -.18, .10, .11, o.bag, .02); return P;
}

/** Sixteen lit rooms seen through their windows, in one picture. */
export function windows(kit) {
  if (kit._rooms) return kit._rooms; const r = rng(21), c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), S = 256, light = ['#ffc56e', '#ffd792', '#ffb052', '#f7e3b8', '#ffcf7e', '#8fd0dc', '#ffbf63', '#ffd9a0', '#f2a24c', '#ffe2ae', '#ffb866', '#7fc3d6', '#ffcb80', '#ffd08a', '#ff9d5a', '#ffe0a8'];
  for (let i = 0; i < 16; i++) {
    const X = (i % 4) * S, Y = (i >> 2) * S; x.save(); x.beginPath(); x.rect(X, Y, S, S); x.clip(); x.translate(X, Y); x.fillStyle = '#000'; x.fillRect(0, 0, S, S); const lx = 60 + r() * 140, g = x.createRadialGradient(lx, 46, 8, lx, 60, 260); g.addColorStop(0, light[i]); g.addColorStop(.45, light[i] + 'c8'); g.addColorStop(1, light[i] + '4a'); x.fillStyle = g; x.fillRect(0, 0, S, S);
    x.fillStyle = 'rgba(20,10,4,.55)'; const k = i % 8; if (k === 0 || k === 4) { x.fillRect(20, 120, 90, 136); for (let s = 0; s < 4; s++) for (let b = 0; b < 9; b++) { x.fillStyle = `rgba(${20 + r() * 60 | 0},${12 + r() * 26 | 0},8,.8)`; const h = 16 + r() * 12; x.fillRect(24 + b * 9, 120 + s * 34 + 30 - h, 7, h); } } if (k === 1) { x.beginPath(); x.ellipse(160, 118, 19, 24, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(160, 206, 48, 68, 0, 0, 7); x.fill(); } if (k === 2) { x.fillRect(0, 190, S, 66); x.fillRect(30, 150, 60, 50); x.fillRect(180, 96, 5, 100); x.beginPath(); x.moveTo(160, 100); x.lineTo(206, 100); x.lineTo(194, 70); x.lineTo(172, 70); x.fill(); } if (k === 6) { x.fillRect(120, 96, 100, 62); x.fillStyle = '#bfe8ff'; x.fillRect(125, 101, 90, 52); }
    if (k === 3 || k === 7 || k === 5) { for (let s = 0; s < 256; s += k === 5 ? 11 : 15) { if (k === 5) { x.fillStyle = 'rgba(30,18,8,.42)'; x.fillRect(0, s, 256, 5); } else { const q = x.createLinearGradient(s, 0, s + 15, 0); q.addColorStop(0, 'rgba(70,34,14,.62)'); q.addColorStop(.5, 'rgba(255,220,170,.16)'); q.addColorStop(1, 'rgba(70,34,14,.62)'); x.fillStyle = q; x.fillRect(s, 0, 15, 256); } } } else { for (const e of [0, 1]) for (let s = 0; s < 3; s++) { x.fillStyle = s % 2 ? 'rgba(60,30,14,.75)' : 'rgba(110,62,30,.7)'; x.fillRect(e ? 256 - (s + 1) * 13 : s * 13, 0, 13, 256); } } if (r() < .5) { x.fillStyle = 'rgba(8,10,8,.9)'; x.fillRect(150, 224, 34, 32); for (let l = 0; l < 7; l++) { x.beginPath(); x.ellipse(167 + (r() - .5) * 40, 206 + (r() - .5) * 30, 5, 16, r() * 3, 0, 7); x.fill(); } } x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return kit._rooms = new THREE.MeshBasicMaterial({ map: t, vertexColors: true, toneMapped: false });
}
/** A worn tenement wall, facing +z from its own place: recessed windows, sills, balconies, pipes, fans, washing. */
export function facade(kit, B, o) {
  const { w, h, seed = 1, bay = 2.4, floor = 3, lit = .5, from = 0 } = o, r = rng(seed), M = o.mats, W = windows(kit), cols = Math.max(1, Math.floor(w / bay)), rows = Math.max(0, Math.floor((h - from) / floor)), x0 = -cols * bay / 2 + bay / 2, spare = (w - cols * bay) / 2, top = from + rows * floor;
  B.add(slab(w, h, .2), M.wall, 0, h / 2, -.40); if (spare > .03) for (const s of [-1, 1]) B.add(slab(spare, h, .3), M.wall, s * (cols * bay + spare) / 2, h / 2, -.15); if (from > 0) B.add(slab(cols * bay, from, .3), M.wall, 0, from / 2, -.15); if (h - top > .03) B.add(slab(cols * bay, h - top, .3), M.wall, 0, (h + top) / 2, -.15);
  const ww = bay * .52, wh = floor * .52, pw = bay - ww, pier = slab(pw, floor, .3), half = slab(pw / 2, floor, .3), under = slab(ww, .85, .3), over = slab(ww, floor - .85 - wh, .3), sill = rbox(ww + .16, .07, .2, .015), bar = rbox(.05, wh, .06, .01), rail = rbox(ww, .05, .06, .01);
  for (let j = 0; j < rows; j++) { for (const s of [-1, 1]) B.add(half, M.wall, s * (cols * bay / 2 - pw / 4), from + (j + .5) * floor, -.15); for (let i = 0; i < cols; i++) {
    const x = x0 + i * bay, y = from + j * floor, cy = y + .85 + wh / 2; if (i) B.add(pier, M.wall, x - bay / 2, y + floor / 2, -.15); B.add(under, M.wall, x, y + .425, -.15); B.add(over, M.wall, x, y + (floor + .85 + wh) / 2, -.15); B.add(sill, M.trim, x, y + .83, .05);
    for (const s of [-.5, 0, .5]) B.add(bar, M.frame, x + s * (ww - .05), cy, -.2); for (const s of [-.5, .5]) B.add(rail, M.frame, x, cy + s * (wh - .05), -.2); const on = r() < lit, q = r() * 16 | 0, k = on ? .35 + r() * .8 : .012 + r() * .02, g = new THREE.PlaneGeometry(ww, wh), u = g.attributes.uv; for (let n = 0; n < 4; n++) u.setXY(n, (q % 4 + .02 + u.getX(n) * .96) / 4, (3 - (q >> 2) + .02 + u.getY(n) * .96) / 4); B.add(g, W, x, cy, -.235, 0, 0, 0, 1, new THREE.Color(k, k, k));
    const e = r(); if (e < .16) { B.add(rbox(.72, .5, .34, .03), M.trim, x + .1, y + .5, .2); B.add(cyl(.19, .19, .03, 20), M.dark, x + .02, y + .5, .375, Math.PI / 2); B.add(hoop(.18, .012, 20, 5), M.trim, x + .02, y + .5, .395); B.add(tube([[x - .3, y + .3, .1], [x - .34, y - .4, .06], [x - .3, y - 1.6, .06]], .018, 8, 5), M.dark); }
    else if (e < .34 && o.balcony !== false) { B.add(rbox(ww + .7, .1, .75, .02), M.trim, x, y + .1, .36); for (const s of [-.5, .5]) B.add(rbox(.03, .95, .7, .008), M.frame, x + s * (ww + .64), y + .62, .36); for (let n = 0; n < 9; n++) B.add(new THREE.BoxGeometry(.018, .9, .018), M.frame, x + (n / 8 - .5) * (ww + .62), y + .6, .71); B.add(rbox(ww + .7, .04, .05, .01), M.frame, x, y + 1.07, .71); if (r() < .6) { const cl = ['#6d2a24', '#c8c2b2', '#2f4650', '#a98a4a', '#46505a'][r() * 5 | 0]; B.add(uvBox(new THREE.PlaneGeometry(.55, .7)), M.cloth, x + .25, y + .75, .75, .05, 0, 0, 1, cl); B.add(uvBox(new THREE.PlaneGeometry(.4, .5)), M.cloth, x - .35, y + .85, .75, .05, 0, 0, 1, '#b8b0a0'); } }
  } }
  for (let i = 0; i < Math.max(1, w / 7); i++) { const x = (r() - .5) * w * .94, R = .05 + r() * .04; B.add(cyl(R, R, h, 9), M.dark, x, h / 2, .1); for (let y = 1; y < h; y += 2.7) B.add(rbox(R * 3, .06, .16, .01), M.trim, x, y, .05); }
}
/** Diamond wire mesh, w by h metres. bend(x, y) returns where each point has been pushed to. */
export function wire(kit, w, h, o = {}) {
  const t = kit._wire ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.lineCap = 'round'; for (const [lw, col] of [[13, 'rgba(20,20,20,.95)'], [7, '#8b8f90'], [2.5, '#dfe3e2']]) { x.strokeStyle = col; x.lineWidth = lw; for (const d of [-128, 0, 128]) { x.beginPath(); x.moveTo(d, 0); x.lineTo(d + 128, 128); x.moveTo(d + 128, 0); x.lineTo(d, 128); x.stroke(); } } const T = new THREE.CanvasTexture(c); T.wrapS = T.wrapT = THREE.RepeatWrapping; T.anisotropy = 16; T.colorSpace = THREE.SRGBColorSpace; return T; })();
  const g = new THREE.PlaneGeometry(w, h, o.segs || 1, o.segs || 1); if (o.bend) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...o.bend(p.getX(i), p.getY(i))); g.computeVertexNormals(); } uvBy(g, w / (o.cell || .085), h / (o.cell || .085)); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .06, side: THREE.DoubleSide, roughness: .5, metalness: .6, color: o.color || '#a9adad', depthWrite: false }));
}

// ───────────────────────────── 2. The fight ─────────────────────────────

const PARENT = { hips: 'root', spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', jaw: 'head', shoulder_l: 'chest', upperarm_l: 'shoulder_l', forearm_l: 'upperarm_l', hand_l: 'forearm_l', shoulder_r: 'chest', upperarm_r: 'shoulder_r', forearm_r: 'upperarm_r', hand_r: 'forearm_r', thigh_l: 'hips', shin_l: 'thigh_l', foot_l: 'shin_l', thigh_r: 'hips', shin_r: 'thigh_r', foot_r: 'shin_r' }, BONES = ['root', ...Object.keys(PARENT)];
// A pose is a short list of numbers. All zero is the guard the robots were modelled in. l and r are the fighter's own hands, +z is towards the other one.
//   h* hips, s* spine, n* head: metres and radians.  lx ly lz: how far the left hand has moved, in arm lengths.  laim: how much it goes for the target.  lel: elbow out.  f*: feet.
const KEYS = ['hx', 'hy', 'hz', 'hyaw', 'hpitch', 'hroll', 'syaw', 'spitch', 'sroll', 'nyaw', 'npitch', 'nroll', 'jaw', 'lx', 'ly', 'lz', 'laim', 'lel', 'rx', 'ry', 'rz', 'raim', 'rel', 'flx', 'fly', 'flz', 'frx', 'fry', 'frz'], K = Object.fromEntries(KEYS.map((k, i) => [k, i])), N = KEYS.length;
const pose = o => { const a = new Float32Array(N); for (const k in o) a[K[k]] = o[k]; return a; };
const EASE = { soft: ease, out: easeOut, in: t => t * t * t * .6 + t * .4 * t, lin: t => t };
const move = (hit, target, keys) => ({ hit, target, keys: keys.map(([t, p, e]) => ({ t, p: pose(p), e: EASE[e || 'soft'] })), end: keys[keys.length - 1][0] });
// Timings match astra/out/robot-clips.json, so a Blender clip with the same name can take over from the numbers here.
export const MOVES = {
  jab: move(.16, 'head', [[0, {}], [.08, { lz: -.32, ly: -.08, lx: .06, syaw: .26, hz: -.06, hy: -.03, sroll: .04 }, 'out'], [.16, { laim: 1, lel: .5, syaw: -.52, hyaw: -.16, hz: .20, hy: -.06, spitch: .10, rz: -.08, ry: .08, nroll: .06, flz: .10 }, 'in'], [.24, { laim: 1, lel: .5, syaw: -.56, hyaw: -.18, hz: .22, hy: -.06, spitch: .12, rz: -.08, ry: .08, flz: .10 }, 'out'], [.55, {}, 'soft']]),
  cross: move(.24, 'head', [[0, {}], [.13, { rz: -.32, rx: -.12, ry: -.06, rel: .4, syaw: -.42, hyaw: -.10, hz: -.10, hy: -.07, spitch: -.04, lz: -.04 }, 'out'], [.24, { raim: 1, rel: .6, syaw: .78, hyaw: .42, hz: .30, hy: -.12, spitch: .20, lz: -.42, ly: .10, nroll: -.08, flz: .16, fry: .02 }, 'in'], [.34, { raim: 1, rel: .6, syaw: .84, hyaw: .46, hz: .33, hy: -.13, spitch: .22, lz: -.42, ly: .10, flz: .16 }, 'out'], [.75, {}, 'soft']]),
  hook: move(.30, 'side', [[0, {}], [.17, { lx: .40, lz: -.55, ly: -.10, lel: 1.1, syaw: .74, hyaw: .24, hy: -.13, hz: -.05, sroll: -.10, rz: -.04 }, 'out'], [.24, { lx: .62, lz: -.10, ly: .02, lel: 1.5, laim: .15, syaw: .10, hyaw: 0, hy: -.10, hz: .10 }, 'in'], [.30, { laim: 1, lel: 1.55, syaw: -.72, hyaw: -.34, hz: .24, hy: -.06, spitch: .10, sroll: .12, flz: .12 }, 'lin'], [.41, { laim: .5, lx: -.40, lz: -.12, lel: 1.4, syaw: -.98, hyaw: -.42, hz: .22, hy: -.06, flz: .12 }, 'out'], [.85, {}, 'soft']]),
  uppercut: move(.40, 'jaw', [[0, {}], [.26, { ry: -.62, rz: -.30, rx: -.05, rel: .05, hy: -.30, hz: -.04, spitch: .42, syaw: -.52, sroll: -.16, npitch: .10, lz: -.10 }, 'out'], [.40, { raim: 1, rel: .1, hy: .06, hz: .32, spitch: -.20, syaw: .66, hyaw: .38, lz: -.5, ly: -.1, npitch: -.12, flz: .18 }, 'in'], [.55, { raim: .1, ry: .85, rz: -.10, rx: .1, hy: .10, hz: .30, spitch: -.34, syaw: .78, hyaw: .42, lz: -.5, ly: -.15, flz: .18 }, 'out'], [1.05, {}, 'soft']]),
  haymaker: move(.78, 'head', [[0, {}], [.55, { rz: -.70, rx: -.35, ry: .30, rel: 1.2, syaw: -.95, hyaw: -.30, hz: -.18, hy: -.10, spitch: -.16, sroll: .14, lz: -.05, ly: .05 }, 'soft'], [.62, { rz: -.74, rx: -.38, ry: .34, rel: 1.2, syaw: -1.02, hyaw: -.34, hz: -.20, hy: -.10, spitch: -.18, sroll: .14 }, 'lin'], [.78, { raim: 1, rel: .9, syaw: .92, hyaw: .50, hz: .40, hy: -.16, spitch: .30, lz: -.5, flz: .22 }, 'in'], [.92, { raim: .5, rx: .45, rz: .05, rel: .9, syaw: 1.15, hyaw: .56, hz: .42, hy: -.20, spitch: .36, lz: -.5, flz: .22 }, 'out'], [1.6, {}, 'soft']]),
  block: move(9, 'none', [[0, {}], [.12, { lx: -.14, ly: .22, lz: -.34, lel: -.1, rx: .13, ry: .14, rz: -.12, rel: -.1, spitch: .18, hy: -.12, npitch: .16 }, 'out'], [.55, { lx: -.14, ly: .22, lz: -.34, lel: -.1, rx: .13, ry: .14, rz: -.12, rel: -.1, spitch: .18, hy: -.12, npitch: .16 }], [.8, {}, 'soft']]),
  taunt: move(9, 'none', [[0, {}], [.3, { ry: .5, rz: -.35, rx: -.4, rel: .8, spitch: -.2, npitch: -.2 }, 'out'], [.45, { ry: .2, rz: -.25, rx: -.35, rel: .8, spitch: -.1 }], [.6, { ry: .55, rz: -.35, rx: -.4, rel: .8, spitch: -.22, npitch: -.25 }], [1.1, {}, 'soft']]),
};
const OWN = {   // what a robot does by itself, whatever its driver wants
  stagger: move(9, 'none', [[0, {}], [.18, { hz: -.22, hy: -.10, spitch: -.38, npitch: -.45, lx: .40, ly: -.10, lz: -.30, rx: -.50, ry: .20, rz: -.20, lel: 1, rel: 1.2, sroll: .14 }, 'out'], [.58, { hz: -.10, hy: -.24, spitch: .34, npitch: .40, nroll: .25, lx: .20, ly: -.45, lz: -.30, rx: -.20, ry: -.50, rz: -.10, sroll: -.18, hroll: .06 }, 'soft'], [1.0, { hz: .04, hy: -.16, spitch: .14, npitch: .15, nroll: -.22, lx: .16, ly: -.36, lz: -.22, rx: -.12, ry: -.38, sroll: .12 }, 'soft'], [1.6, {}, 'soft']]),
  slip: move(9, 'none', [[0, {}], [.16, { frz: .55, hy: -.20, hz: -.10, spitch: -.34, npitch: -.30, lx: .5, ly: .35, lz: -.3, rx: -.55, ry: .45, rz: -.2, lel: 1.4, rel: 1.4, sroll: .20 }, 'out'], [.36, { frz: .75, hy: -.40, hz: -.16, spitch: .10, npitch: .1, lx: .6, ly: .1, lz: -.4, rx: -.5, ry: -.1, lel: 1.4, rel: 1.4, sroll: -.22, hroll: -.10 }, 'soft'], [.62, { frz: .50, hy: -.34, hz: -.05, spitch: .34, npitch: .30, lx: .4, ly: .35, lz: -.2, rx: -.4, ry: .30, lel: 1.4, rel: 1.4, sroll: .14 }, 'soft'], [1.15, {}, 'soft']]),
  down: move(9, 'none', [[0, {}], [.16, { hz: -.26, hy: -.10, spitch: -.46, npitch: -.6, lx: .5, ly: .2, lz: -.3, rx: -.6, ry: .4, lel: 1.2, rel: 1.3 }, 'out'], [.62, { hy: -.62, hz: -.16, spitch: .62, npitch: .55, nroll: .3, lx: .12, ly: -.95, lz: -.38, rx: -.14, ry: -.95, rz: -.10, frz: -.25, sroll: -.12 }, 'in'], [.78, { hy: -.56, hz: -.16, spitch: .50, npitch: .62, nroll: .22, lx: .12, ly: -.92, lz: -.38, rx: -.14, ry: -.92, rz: -.10, frz: -.25, sroll: -.08 }, 'out'], [.92, { hy: -.62, hz: -.16, spitch: .60, npitch: .66, nroll: .26, lx: .12, ly: -.95, lz: -.38, rx: -.14, ry: -.95, rz: -.10, frz: -.25, sroll: -.12 }], [2.5, { hy: -.60, hz: -.14, spitch: .58, npitch: .60, nroll: .20, lx: .12, ly: -.95, lz: -.36, rx: -.14, ry: -.95, rz: -.10, frz: -.25, sroll: -.10 }], [3.1, { hy: -.36, hz: .02, spitch: .56, npitch: .1, lx: .1, ly: -.6, lz: -.3, rx: -.05, ry: -.7, frz: -.2 }], [3.7, {}, 'soft']]),
  hit_head: move(9, 'none', [[0, {}], [.6, {}]]), hit_body: move(9, 'none', [[0, {}], [.7, {}]]),   // the springs do these unless a clip exists
};
const sample = (m, t, out) => { const k = m.keys; if (t <= 0) { out.set(k[0].p); return; } let i = 1; while (i < k.length - 1 && t > k[i].t) i++; const a = k[i - 1], b = k[i], q = b.e(clamp((t - a.t) / (b.t - a.t))); for (let n = 0; n < N; n++) out[n] = a.p[n] + (b.p[n] - a.p[n]) * q; };
/** Blender clips as plain functions of time: { jab: { end, bones: { chest: { q, p } } } }, or {} when the file has none. */
const readClips = list => Object.fromEntries((list || []).map(c => { const bones = {}; for (const t of c.tracks) { const [b, what] = t.name.split('.'); if (!(b in PARENT)) continue; const f = t.createInterpolant(); if (what === 'quaternion') (bones[b] ||= {}).q = f; else if (what === 'position' && b === 'hips') (bones[b] ||= {}).p = f; } return [c.name.replace(/^.*\|/, ''), { end: c.duration, bones }]; }));

const V = () => new THREE.Vector3(), QN = () => new THREE.Quaternion(), va = V(), vb = V(), vc = V(), vd = V(), ve = V(), vf = V(), vg = V(), qa = QN(), qb = QN(), qc = QN(), mx = new THREE.Matrix4(), eu = new THREE.Euler();
const basis = (m, u, n) => { ve.crossVectors(u, n); return m.makeBasis(u, n, ve); };

/** A skeleton you can pose: planted feet, and elbows and knees worked out from where the hands and feet need to be. */
export class Rig {
  constructor(rest) {
    this.rest = rest; this.p = {}; this.q = {}; this.loc = {}; for (const b of BONES) { this.p[b] = rest[b].clone(); this.q[b] = QN(); this.loc[b] = QN(); } this.off = {}; for (const b in PARENT) this.off[b] = rest[b].clone().sub(rest[PARENT[b]]); this.limb = {};
    for (const [a, b, c] of [['upperarm_l', 'forearm_l', 'hand_l'], ['upperarm_r', 'forearm_r', 'hand_r'], ['thigh_l', 'shin_l', 'foot_l'], ['thigh_r', 'shin_r', 'foot_r']]) { const u = rest[b].clone().sub(rest[a]), w = rest[c].clone().sub(rest[b]), d = u.clone().add(w), n = d.clone().cross(u).normalize(); this.limb[a] = { a, b, c, la: u.length(), lb: w.length(), rest: d.clone(), Ba: basis(new THREE.Matrix4(), u.clone().normalize(), n).clone().invert(), Bb: basis(new THREE.Matrix4(), w.clone().normalize(), n).clone().invert() }; }
    this.arm = this.limb.upperarm_l.la + this.limb.upperarm_l.lb; this.leg = this.limb.thigh_l.la + this.limb.thigh_l.lb; this.feet = [rest.foot_l.clone(), rest.foot_r.clone()]; this.toe = [0, 0]; this.aim = [V(), V()]; this.stray = [V(), V()];
  }
  fk(b, parent, x, y, z) { this.p[b].copy(this.off[b]).applyQuaternion(this.q[parent]).add(this.p[parent]); this.q[b].copy(this.q[parent]); if (x || y || z) this.q[b].multiply(qa.setFromEuler(eu.set(x, y, z, 'YXZ'))); }
  bend(L, target, px, py, pz) {   // two bones reaching for target, middle joint pushed towards (px, py, pz)
    const S = this.p[L.a], d = va.copy(target).sub(S), max = (L.la + L.lb) * .992, l = clamp(d.length(), Math.abs(L.la - L.lb) + .08, max); d.normalize(); const pole = vb.set(px, py, pz); pole.addScaledVector(d, -pole.dot(d)).normalize(); const x = (l * l + L.la * L.la - L.lb * L.lb) / (2 * l), y = Math.sqrt(Math.max(0, L.la * L.la - x * x));
    this.p[L.b].copy(S).addScaledVector(d, x).addScaledVector(pole, y); this.p[L.c].copy(S).addScaledVector(d, l); const n = vc.crossVectors(d, pole).normalize(); this.q[L.a].setFromRotationMatrix(basis(mx, vd.copy(this.p[L.b]).sub(S).normalize(), n).multiply(L.Ba)); this.q[L.b].setFromRotationMatrix(basis(mx, vd.copy(this.p[L.c]).sub(this.p[L.b]).normalize(), n).multiply(L.Bb)); this.q[L.c].copy(this.q[L.b]);
  }
  legs() { for (let i = 0; i < 2; i++) { const h = i ? 'r' : 'l'; this.fk('thigh_' + h, 'hips', 0, 0, 0); this.bend(this.limb['thigh_' + h], vg.copy(this.feet[i]), i ? -.22 : .22, .1, 1); this.q['foot_' + h].setFromEuler(eu.set(this.toe[i], 0, 0)); } }
  solve(P, reach = 1) {
    const s = this.leg / 1.05, p = this.p, q = this.q; p.hips.copy(this.rest.hips); p.hips.x += P[0] * s; p.hips.y += P[1] * s; p.hips.z += P[2] * s; q.hips.setFromEuler(eu.set(P[4], P[3], P[5], 'YXZ'));
    this.fk('spine', 'hips', P[7] * .45, P[6] * .4, P[8] * .5); this.fk('chest', 'spine', P[7] * .55, P[6] * .6, P[8] * .5); qb.setFromEuler(eu.set(P[10], P[9], P[11], 'YXZ')); this.fk('neck', 'chest', 0, 0, 0); q.neck.slerp(qb, .55); this.fk('head', 'neck', 0, 0, 0); q.head.slerp(qb, .8); this.fk('jaw', 'head', P[12], 0, P[12] * .7);
    for (let i = 0; i < 2; i++) { const h = i ? 'r' : 'l', o = i ? 18 : 13, sg = i ? -1 : 1, L = this.limb['upperarm_' + h], w = clamp(P[o + 3]); this.fk('shoulder_' + h, 'chest', 0, -sg * w * .22, 0); this.fk('upperarm_' + h, 'shoulder_' + h, 0, 0, 0); const T = vf.copy(L.rest).applyQuaternion(q.chest); T.x += P[o] * this.arm; T.y += P[o + 1] * this.arm; T.z += P[o + 2] * this.arm; T.add(p['upperarm_' + h]); if (reach) T.lerp(this.aim[i], w); else if (w > 0) { T.z += w * this.arm * .42; T.x -= sg * w * .12; T.y += .06 * w; } const e = P[o + 4]; this.bend(L, T, sg * (.28 + Math.sin(clamp(e, 0, 1.57)) * .95), -Math.cos(clamp(e, -.4, 1.5)) * .9, -.25); }
    this.legs();
  }
  loose(clip, b, t, out) { const f = clip.bones[b]?.q; return f ? out.fromArray(f.evaluate(t)) : out.identity(); }
  link(clip, b, t, x = 0, y = 0, z = 0) { const a = PARENT[b]; this.p[b].copy(this.off[b]).applyQuaternion(this.q[a]).add(this.p[a]); this.q[b].copy(this.q[a]).multiply(this.loose(clip, b, t, qc)); if (x || y || z) this.q[b].multiply(qa.setFromEuler(eu.set(x, y, z, 'YXZ'))); }
  /** Same thing, but the pose comes from a clip at time t. P only adds knocks and the pull towards the target. */
  play(clip, t, P) {
    const p = this.p, q = this.q, s = this.leg / 1.05, f = clip.bones.hips?.p; if (f) p.hips.fromArray(f.evaluate(t)); else p.hips.copy(this.rest.hips); p.hips.x += P[0] * s; p.hips.y += P[1] * s; p.hips.z += P[2] * s; this.loose(clip, 'hips', t, q.hips).multiply(qa.setFromEuler(eu.set(P[4], P[3], P[5], 'YXZ')));
    this.link(clip, 'spine', t, P[7] * .45, P[6] * .4, P[8] * .5); this.link(clip, 'chest', t, P[7] * .55, P[6] * .6, P[8] * .5); this.link(clip, 'neck', t, P[10] * .5, P[9] * .5, P[11] * .5); this.link(clip, 'head', t, P[10] * .5, P[9] * .5, P[11] * .5); this.link(clip, 'jaw', t, P[12], 0, P[12] * .7);
    for (let i = 0; i < 2; i++) { const h = i ? 'r' : 'l', L = this.limb['upperarm_' + h], w = clamp(P[i ? 21 : 16]); this.link(clip, 'shoulder_' + h, t); this.link(clip, L.a, t); this.link(clip, L.b, t); this.link(clip, L.c, t); if (w > .01) { const d = vf.copy(p[L.b]).sub(p[L.a]), x = d.x, y = d.y, z = d.z; this.bend(L, vg.copy(p[L.c]).lerp(this.aim[i], w), x, y, z - .02); q[L.c].multiply(this.loose(clip, L.c, t, qc)); } }
    for (let i = 0; i < 2; i++) { const L = this.limb[i ? 'thigh_r' : 'thigh_l']; this.link(clip, L.a, t); this.link(clip, L.b, t); this.link(clip, L.c, t); this.stray[i].copy(p[L.c]).sub(this.rest[L.c]); } this.legs();
  }
}
const PEOPLE_REST = { root: [0, 0, 0], hips: [0, .94, 0], spine: [0, 1.04, 0], chest: [0, 1.24, .02], neck: [0, 1.46, .03], head: [0, 1.60, .06], jaw: [0, 1.55, .12], shoulder_l: [.05, 1.42, .03], upperarm_l: [.18, 1.41, .04], forearm_l: [.27, 1.17, .16], hand_l: [.15, 1.40, .30], shoulder_r: [-.05, 1.42, -.01], upperarm_r: [-.18, 1.41, -.04], forearm_r: [-.27, 1.16, .05], hand_r: [-.13, 1.40, .17], thigh_l: [.10, .92, .02], shin_l: [.14, .50, .17], foot_l: [.16, .08, .10], thigh_r: [-.10, .92, -.02], shin_r: [-.15, .50, -.02], foot_r: [-.18, .08, -.24] };
const TAPE = 72;

/** One robot and its driver. The driver moves first. The robot plays the same moves back a quarter of a second later. */
class Fighter {
  constructor(side, model) {
    this.side = side; this.face = side ? -1 : 1; this.group = new THREE.Group(); this.x = -this.face * 1.20; this.vx = 0; this.hp = 100; this.lost = 0; this.act = null; this.name = ''; this.actT = -9; this.free = 0; this.own = null; this.ownName = ''; this.ownT = 0; this.ownW = 0; this.lag = .25; this.open = 0;
    const F = () => new Float32Array(N); this.drive = F(); this.want = F(); this.now = F(); this.mine = F(); this.K = F(); this.V = F(); this.out = F(); this.tape = Array.from({ length: TAPE }, () => ({ t: -99, p: F(), name: '', at: 0 })); this.head = 0; this.clips = readClips(model.clips);
    const rest = {}; this.bones = {}; this.model = model; model.updateMatrixWorld(true); for (const b of BONES) { this.bones[b] = model.getObjectByName(b); rest[b] = this.bones[b].getWorldPosition(V()); } this.knee = model.getObjectByName('knee_spark'); this.leak = model.getObjectByName('oil_drip');
    this.rig = new Rig(rest); this.driver = new Rig(Object.fromEntries(BONES.map(b => [b, new THREE.Vector3(...PEOPLE_REST[b])]))); this.group.add(model); this.group.rotation.y = this.face * Math.PI / 2; this.foot = [0, 1].map(i => ({ x: 0, z: 0, fx: 0, fz: 0, k: 1, i })); for (const f of this.foot) { const r = rest[f.i ? 'foot_r' : 'foot_l']; f.x = this.x + r.z * this.face; f.z = -r.x * this.face; }
    this.last = Object.fromEntries(BONES.map(b => [b, QN()])); this.lastHips = rest.hips.clone(); this.fade = 1; this.src = '';
    if (model.userData.reserve) {
      this.front = { head: new THREE.Vector3(0, .02, .19), chest: new THREE.Vector3(0, .16, .25) };
      this.u = { uHot: { value: new Float32Array(12) } };
      this.dent = this.mend = () => {};
    } else this.skin(model);
  }
  skin(model) {   // dents, bare metal and heat, kept in the space the model was built in so they stay put as it moves
    const rows = n => Array.from({ length: n }, () => new THREE.Vector4(0, -9, 0, .01)); this.u = { uD: { value: rows(12) }, uP: { value: rows(12).map(v => v.set(0, 0, 0, 0)) }, uHot: { value: new Float32Array(12) } }; this.dents = 0; const face = this.faceAt = { head: [], chest: [] };
    model.traverse(o => {
      if (!o.isMesh) return; o.frustumCulled = false; if (/EYE/.test(o.material.name)) { this.eye = o.material = o.material.clone(); return; }
      const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, s = g.attributes.skinIndex, names = o.skeleton.bones.map(b => b.name); for (let i = 0; i < p.count; i += 5) if (n.getZ(i) > .35) face[names[s.getX(i)]]?.push([p.getX(i), p.getY(i), p.getZ(i)]);
      const m = o.material = o.material.clone(), d = '\nuniform vec4 uD[12];uniform vec4 uP[12];varying vec3 vRest;\n'; m.envMapIntensity = 1.2; m.onBeforeCompile = s => {
        Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + d).replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;for(int i=0;i<12;i++){float f=smoothstep(uD[i].w,0.,distance(position,uD[i].xyz));transformed+=uP[i].xyz*uP[i].w*f*f;}');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + d + 'uniform float uHot[12];').replace('#include <color_fragment>', '#include <color_fragment>\nfloat bare=0.;vec3 heat=vec3(0.);for(int i=0;i<12;i++){float D=distance(vRest,uD[i].xyz)/uD[i].w,g=.16*sin(vRest.x*97.+float(i))*sin(vRest.y*83.)+.12*sin(vRest.y*210.+vRest.x*160.);bare=max(bare,smoothstep(.60,.38,D+g));heat+=vec3(1.,.24,.05)*uHot[i]*exp(-D*D*9.);}float scr=.5+.5*sin(vRest.y*900.+sin(vRest.x*60.)*9.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.064,.058)+.16*scr*scr*scr,bare*.8);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.36,bare);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=heat*7.;');
      }; m.customProgramCacheKey = () => 'robot';
    });
    this.front = {}; for (const b of ['head', 'chest']) { let z = -9; const r = this.rig.rest[b]; for (const v of face[b]) if (Math.abs(v[0]) < .2) z = Math.max(z, v[2]); this.front[b] = new THREE.Vector3(0, b === 'head' ? .02 : .16, z - r.z); }
  }
  dent(where, power, r) { const L = this.faceAt[where], v = L[r() * L.length | 0], i = this.dents++ % 12; this.u.uD.value[i].set(v[0], v[1], v[2], .13 + power * .012); this.u.uP.value[i].set((r() - .5) * .5, (r() - .5) * .4, -1, .02 + Math.min(power, 16) * .0042); this.u.uHot.value[i] = this.calm ? 0 : Math.min(1, power / 9); }
  mend() { this.u.uP.value.forEach((v, i) => { if (i % 3) v.w *= .4; }); }
  kick(k, v) { this.V[K[k]] += v; }
  /** The front of this robot's head, jaw or chest right now, in ring space. */
  spot(where, out) { const b = where === 'chest' ? 'chest' : 'head'; out.copy(this.front[b]); if (where === 'jaw') out.y -= .16; return this.toRing(out.applyQuaternion(this.rig.q[b]).add(this.rig.p[b])); }
  toRing(v) { const s = this.face, x = v.x; v.x = this.x + v.z * s; v.z = -x * s; return v; }
  toMe(v) { const s = this.face, x = v.x - this.x; v.x = -v.z * s; v.z = x * s; return v; }
  start(name, clock) { if (this.ownName.startsWith('hit')) this.own = null; this.act = MOVES[name]; this.name = name; this.actT = clock; this.free = clock + this.act.end * (name === 'jab' ? .66 : .8); }
  force(name) { this.own = OWN[name]; this.ownName = name; this.ownT = 0; this.ownEnd = this.clips[name]?.end || this.own.end; if (!name.startsWith('hit')) this.act = null; }
  get out_cold() { return !!this.own && !this.ownName.startsWith('hit'); }
  /** clock is fight time, dt how much of it has just passed. */
  update(clock, dt, other, fight) {
    const D = this.drive, T = this.want, me = this.side ? 1.7 : 0, st = Math.min(dt, .033); if (this.act && clock - this.actT > this.act.end) { this.act = null; } if (this.act) sample(this.act, clock - this.actT, D); else D.fill(0);
    // breathing and weight, all the time
    D[K.hy] += -.018 + .022 * Math.sin(clock * 2.7 + me); D[K.hx] += .035 * Math.sin(clock * 1.35 + me); D[K.syaw] += .05 * Math.sin(clock * 1.35 + me + .6); D[K.sroll] += .03 * Math.sin(clock * 1.35 + me); D[K.ly] += .018 * Math.sin(clock * 2.7 + me + 1); D[K.ry] += .018 * Math.sin(clock * 2.7 + me + 2); D[K.lz] += .03 * Math.sin(clock * 1.9 + me); D[K.nroll] += .04 * Math.sin(clock * 1.1 + me); D[K.npitch] += .03 * Math.sin(clock * 2.7 + me + .4);
    const R = this.driver; R.feet[0].copy(R.rest.foot_l); R.feet[1].copy(R.rest.foot_r); R.feet[0].z += D[K.flz] * .6; R.solve(D, 0);
    if (dt > 0) { this.head = (this.head + 1) % TAPE; const e = this.tape[this.head]; e.t = clock; e.p.set(D); e.name = this.act ? this.name : ''; e.at = clock - this.actT; }
    // what the driver was doing a quarter of a second ago
    let i = this.head, a = this.tape[i], b = a; const when = clock - this.lag; for (let n = 1; n < TAPE; n++) { if (a.t <= when) break; b = a; i = (i + TAPE - 1) % TAPE; a = this.tape[i]; } const k = a.t < -50 ? 1 : clamp((when - a.t) / Math.max(b.t - a.t, 1e-4)); for (let n = 0; n < N; n++) T[n] = lerp(a.p[n], b.p[n], k); let src = a.name, at = a.at + Math.max(0, when - a.t);
    if (this.own) { this.ownT += dt * (this.hurry || 1); if (this.ownT > this.ownEnd) { if (this.ownName === 'down') { this.hp = Math.max(this.hp, 55); this.mend(); fight.on('up', this); } this.own = null; this.hurry = 1; } else { sample(this.own, this.ownT, this.mine); if (this.clips[this.ownName]) { src = this.ownName; at = this.ownT; } else if (this.out_cold) src = '-'; } } this.ownW = clamp(this.ownW + (this.out_cold ? dt * 14 : -dt * 5)); if (this.ownW > 0) for (let n = 0; n < N; n++) T[n] = lerp(T[n], this.mine[n], this.ownW);
    const e = 1 - Math.exp(-dt * 46), O = this.out; for (let n = 0; n < N; n++) { this.now[n] += (T[n] - this.now[n]) * e; this.V[n] += (-this.K[n] * (n >= 9 && n <= 11 ? 95 : 70) - this.V[n] * 7.5) * st; this.K[n] += this.V[n] * st; }
    const clip = this.clips[src || 'idle']; if (!clip) src = 'code'; for (let n = 0; n < N; n++) O[n] = (clip ? (n === 16 || n === 21 ? this.now[n] : 0) : this.now[n]) + clamp(this.K[n], -1.1, 1.1); if (this.side) { const j = this.jw ||= { x: .1, v: 0 }; j.v += ((.10 - j.x) * 60 - j.v * 3 + this.V[K.npitch] * 3 - this.V[K.nyaw] * 2) * st; j.x = clamp(j.x + j.v * st, -.1, .9); O[K.jaw] = j.x + .03 * Math.sin(clock * 5); } else O[K.jaw] = .05 * Math.sin(clock * 2.2) * (this.hp < 40 ? 2 : 1);
    if (src !== this.src) { this.src = src; this.fade = 0; for (const n in PARENT) this.last[n].copy(this.rig.loc[n]); this.lastHips.copy(this.rig.p.hips); }
    // feet: they stay where they are until the body has gone too far, then they step
    this.x += this.vx * dt; this.vx *= Math.exp(-dt * 5.5); for (const f of this.foot) { const g = f.i ? 'r' : 'l', rest = this.rig.rest['foot_' + g], s = this.rig.stray[f.i], hx = this.x + (rest.z + (clip ? s.z : O[K['f' + g + 'z']])) * this.face, hz = -(rest.x + (clip ? s.x : O[K['f' + g + 'x']])) * this.face, other = this.foot[1 - f.i], off = Math.hypot(hx - f.x, hz - f.z), slide = f.i && this.own && this.ownName === 'slip'; if (slide) { f.x = hx; f.z = hz; f.k = 1; } else if (f.k >= 1 && off > .13 && other.k >= 1) { f.fx = f.x; f.fz = f.z; f.k = 0; } if (f.k < 1) { f.k = Math.min(1, f.k + dt / (off > .4 ? .16 : .22)); const e = ease(f.k); f.x = lerp(f.fx, hx, e); f.z = lerp(f.fz, hz, e); if (f.k >= 1) fight.step(this, f); } const up = f.k < 1 ? Math.sin(Math.PI * f.k) : 0; this.toMe(this.rig.feet[f.i].set(f.x, 0, f.z)); this.rig.feet[f.i].y = rest.y + up * .10; this.rig.toe[f.i] = up * .22; }
    // where a punch is going: the other one, wherever that is now
    const tg = MOVES[this.name]?.target || 'head', A = this.rig.aim; for (let h = 0; h < 2; h++) { other.spot(tg === 'jaw' ? 'jaw' : 'head', A[h]); this.toMe(A[h]); if (tg === 'side') { A[h].x += h ? -.20 : .20; A[h].z -= .10; } else if (tg === 'jaw') { A[h].y -= .20; A[h].z -= .26; } else A[h].z -= .27; }
    if (clip) {
      this.rig.play(clip, src ? Math.min(at, clip.end) : clock % clip.end, O);
      // Both hands come away from the face for a hit that is going to land clean. Otherwise the glove stops it.
      const bare = clock < (this.bareTill || 0) || !src && !this.own && fight.due.some(d => d.f === other && d.at - clock < .30 && (!fight.guarding(this) || d.name === 'hook' && !other.side)); this.part = clamp((this.part || 0) + (bare ? dt * 9 : -dt * 4));
      if (this.part > .01) for (const [n, w] of [['upperarm_l', 1], ['upperarm_r', -1]]) {
        const L = this.rig.limb[n], p = this.rig.p, e = ease(this.part), px = p[L.b].x - (p[L.a].x + p[L.c].x) / 2, py = p[L.b].y - (p[L.a].y + p[L.c].y) / 2, pz = p[L.b].z - (p[L.a].z + p[L.c].z) / 2;
        this.rig.bend(L, vg.copy(p[L.c]).add(vf.set(.20 * w * e, -.62 * e, -.10 * e)), px, py, pz);
      }
    } else this.rig.solve(O, 1);
    const q = this.rig.q, B = this.bones, L = this.rig.loc; this.fade = Math.min(1, this.fade + dt * 11); const h = this.rig.p.hips; if (this.fade < 1) h.lerpVectors(this.lastHips, h, this.fade); this.group.position.x = this.x; for (const n in PARENT) { L[n].copy(q[PARENT[n]]).invert().multiply(q[n]); if (this.fade < 1) { qa.copy(this.last[n]).slerp(L[n], ease(this.fade)); L[n].copy(qa); } B[n].quaternion.copy(L[n]); } B.hips.position.copy(h);
    if (this.side && B.jaw) { const j = this.jy ||= { x: 0, v: 0, at: B.jaw.position.clone() }; j.v += (-j.x * 85 - j.v * 3.4) * st; j.x = clamp(j.x + j.v * st, -.95, .95); B.jaw.quaternion.multiply(qa.setFromEuler(eu.set(Math.abs(j.x) * .35, j.x, -j.x * .45, 'YXZ'))); B.jaw.position.copy(j.at); B.jaw.position.x += j.x * .085; }   // hung on one good hinge
    const H = this.u.uHot.value; for (let n = 0; n < 12; n++) H[n] *= Math.exp(-dt * 2.2); if (this.eye) { const dead = this.ownName === 'down' && this.own && this.ownT < 2.6, tell = this.act && this.name === 'haymaker' && clock - this.actT < .85, f = dead ? .04 : this.side ? (tell ? 3 : 1) : .85 + .4 * (Math.sin(clock * 31) > (this.hp < 40 ? -.2 : -.97) ? 0 : -1.6); this.shine = lerp(this.shine ?? 1, f, .3); this.eye.emissiveIntensity = fight.ctx.calm ? 6 : 7 * Math.max(this.shine, .02); }
  }
}

const SPARK = [1, .52, .18], ARC = [.55, .75, 1], tintC = new THREE.Color(), LINKS = [[0, 1], [1, 2], [2, 3], [3, 7], [0, 4], [4, 5], [5, 6], [6, 8], [9, 10], [11, 12], [11, 13, 1], [13, 15, 1], [15, 17, 1], [15, 19, 1], [15, 21, 1], [17, 19, 1], [12, 14, 2], [14, 16, 2], [16, 18, 2], [16, 20, 2], [16, 22, 2], [18, 20, 2], [11, 23], [12, 24], [23, 24], [23, 25, 1], [25, 27, 1], [27, 29, 1], [29, 31, 1], [27, 31, 1], [24, 26, 2], [26, 28, 2], [28, 30, 2], [30, 32, 2], [28, 32, 2]];
/** The fight. Add fight.root to a scene and call update every frame. on(event, data) hears about everything worth a sound. mode: show, play or still. */
export class Fight {
  static async make(ctx, o) {
    const [l, r] = await Promise.all([ctx.kit.model('robot-left'), ctx.kit.model('robot-right')]);
    return new Fight(ctx, l || reserve(ctx.kit, 0), r || reserve(ctx.kit, 1), o);
  }
  // A frozen film sample, independent of the queue, physics and previous u.
  swing(t) {
    const f = this.b, rig = f.rig, clip = f.clips.uppercut, P = f.out;
    P.fill(0);
    if (clip) rig.play(clip, t, P);
    else {
      sample(MOVES.uppercut, t, P);
      rig.aim[1].set(0, 2.12, 1.13);
      rig.solve(P);
    }
    for (const b in PARENT) f.bones[b].quaternion.copy(rig.q[PARENT[b]]).invert().multiply(rig.q[b]);
    f.bones.hips.position.copy(rig.p.hips);
    sample(MOVES.uppercut, t + .25, f.drive); f.driver.solve(f.drive, 0); this.people();
  }
  constructor(ctx, left, right, o = {}) {
    this.ctx = ctx; this.r = rng(77); this.root = new THREE.Group(); this.clock = 0; this.stop = 0; this.slow = 1; this.slowT = 0; this.on = o.on || (() => { }); this.mode = 'show'; this.a = new Fighter(0, left); this.b = new Fighter(1, right); this.a.calm = this.b.calm = ctx.calm; this.root.add(this.a.group, this.b.group); this.due = []; this.nextA = .48; this.nextB = 1.25; this.half = o.half || 3.1; this.shake = 0; this.o = new THREE.Object3D(); this.pt = V();
    const n = this.nS = 420; this.sp = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, l: 0, L: 1, w: .006, c: SPARK })); this.sparks = new Strokes(n); this.iS = 0; this.root.add(this.sparks);
    // what comes off: bolts, plates, cable, teeth
    const kit = ctx.kit, M = kit.mat('paint', { color: '#ffffff', wear: 1, clean: true }).clone(); M.metalness = .35; const steel = kit.mat('metal', { color: '#8b8f92', clean: true }), strip = g => { g = g.index ? g.toNonIndexed() : g; return g; }, head = strip(bolt(.034)), shaft = strip(cyl(.016, .016, .09, 8)); shaft.rotateX(Math.PI / 2); shaft.translate(0, 0, -.05); const plate = new RoundedBoxGeometry(.24, .17, .018, 2, .008), pp = plate.attributes.position; for (let i = 0; i < pp.count; i++) pp.setZ(i, pp.getZ(i) + .9 * pp.getX(i) ** 2 - .4 * pp.getY(i) * pp.getX(i)); plate.computeVertexNormals(); uvBox(plate);
    this.bits = [[mergeGeometries([head, shaft]), steel, 48], [plate, M, 30], [tube([[-.13, 0, 0], [-.05, .05, .02], [.04, -.03, .03], [.13, .03, -.02]], .014, 14, 6), kit.mat('rubber', { color: '#1a1410', clean: true }), 16], [rbox(.035, .06, .03, .008), kit.mat('paint', { color: '#c9b98c', clean: true }), 14]].map(([g, m, c]) => { const I = new THREE.InstancedMesh(g, m, c); I.castShadow = true; I.frustumCulled = false; I.i = 0; I.s = Array.from({ length: c }, () => ({ p: V().set(0, -50, 0), v: V(), q: QN(), w: V(), s: 1, live: 0 })); for (let i = 0; i < c; i++) I.setColorAt(i, tintC.set('#fff')); this.root.add(I); return I; });
    const oil = new THREE.MeshStandardMaterial({ color: '#151216', roughness: .14, metalness: .36, envMapIntensity: 3 }); this.oil = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), oil, 90); this.oil.s = Array.from({ length: 90 }, () => ({ p: V().set(0, -50, 0), v: V(), r: .02, live: 0 })); this.oil.i = 0; this.oil.frustumCulled = false; const pm = oil.clone(); pm.transparent = true; pm.opacity = .72; pm.depthWrite = false; pm.polygonOffset = true; pm.polygonOffsetFactor = -2; const pg = new THREE.CircleGeometry(1, 40), p = pg.attributes.position; for (let i = 1; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), k = 1 + .16 * Math.sin(a * 3 + 1) + .10 * Math.sin(a * 5 + 2) + .06 * Math.sin(a * 9); p.setXY(i, p.getX(i) * k, p.getY(i) * k); } pg.rotateX(-Math.PI / 2);
    this.pool = new THREE.InstancedMesh(pg, pm, 34); this.pool.s = Array.from({ length: 34 }, () => ({ x: 0, z: 0, r: 0, R: 0, a: 0 })); this.pool.i = 0; this.pool.frustumCulled = false; this.pool.renderOrder = 2; this.root.add(this.oil, this.pool); for (const q of [[1.5, .55, .34], [1.05, -.5, .22], [1.9, .1, .18]]) this.puddle(...q); for (const s of this.pool.s) s.r = s.R;
    // the people driving them, the way a webcam sees a body: 33 points and the lines between them
    this.holo = new Strokes(2 * (33 + LINKS.length), { min: .0022, soft: 1.6 }); this.root.add(this.holo); this.pts = [0, 1].map(() => Array.from({ length: 33 }, V)); this.holoAt = o.holo || { x: 1, y: 2.92, z: -.2, s: 1 };
  }
  puddle(x, z, R) { const s = this.pool.s[this.pool.i++ % 34]; s.x = x; s.z = z; s.r = .02; s.R = R; s.a = this.r() * 6; }
  spark(p, n, power, dir = 0, hue = SPARK) { const r = this.r; for (let i = 0; i < n; i++) { const s = this.sp[this.iS++ % this.nS], a = r() * 6.283, u = r() * 2 - 1, q = Math.sqrt(1 - u * u), v = power * (.25 + r() * r() * 1.2); s.x = p.x; s.y = p.y; s.z = p.z; s.vx = Math.cos(a) * q * v + dir * power * .5; s.vy = u * v + power * .28; s.vz = Math.sin(a) * q * v; s.l = s.L = .22 + r() * .75; s.w = .004 + r() * .006; s.c = hue; } }
  bit(kind, p, dir, power, tint) { const I = this.bits[kind], i = I.i++ % I.s.length, s = I.s[i], r = this.r; s.p.copy(p); s.v.set(dir * (1 + r() * power * .5) + (r() - .5) * 2, 2 + r() * power * .45, (r() - .5) * 3.2 + .7); s.q.set(r() - .5, r() - .5, r() - .5, r() + .01).normalize(); s.w.set((r() - .5) * 26, (r() - .5) * 26, (r() - .5) * 26); s.s = kind === 1 ? .6 + r() * .6 : .8 + r() * .6; s.live = 1; if (tint) { I.setColorAt(i, tintC.set(tint)); I.instanceColor.needsUpdate = true; } }
  splash(p, n, power, dir) { const r = this.r; for (let i = 0; i < n; i++) { const s = this.oil.s[this.oil.i++ % 90]; s.p.copy(p); s.v.set(dir * r() * power + (r() - .5) * power * .7, r() * power * .8, (r() - .5) * power * .8); s.r = .008 + r() * r() * .03; s.live = 1; } }
  /** A place on a robot's body, in ring space. */
  body(f, node, bone) { const p = this.pt; if (node) return this.root.worldToLocal(node.getWorldPosition(p)); return f.toRing(p.copy(f.rig.p[bone])); }
  step(f, foot) { if (!f.side) this.spark(this.body(f, f.knee, 'shin_r'), 14, 2.3, 0, ARC); if (f.side && this.r() < .5) this.puddle(foot.x, foot.z, .08 + this.r() * .12); this.on('step', { f, foot }); }
  /** Someone wants to throw a punch. If they are still busy, the player's is remembered and thrown next. */
  punch(f, name) { if (f.out_cold) return false; if (this.clock < f.free) { if (!f.side && this.mode === 'play') { f.next = name; if ((f.extra = (f.extra || 0) + 1) > 1 && (f.arms = Math.max(0, (f.arms ?? 1) - .08)) < .1) f.spent = true; } return false; } f.extra = 0; f.start(name, this.clock);   // one punch may wait its turn; hammering the keys only tires the arms
    const hit = f.clips[name] ? ({ jab: 5/30, cross: 7/30 }[name] ?? MOVES[name].hit) : MOVES[name].hit;
    // Punching is tiring. Swing without stopping and the arms go heavy: hits stop hurting, and stop interrupting the other robot.
    const arms = f.side || this.mode !== 'play' ? 1 : f.spent ? .1 : Math.max(.45, f.arms ?? 1); if (!f.side && hit < 5) { f.arms = Math.max(0, (f.arms ?? 1) - ({ jab: .13, cross: .20, hook: .23, uppercut: .30 }[name] || 0)); if (f.arms < .1) f.spent = true; }
    if (hit < 5) this.due.push({ f, name, arms, at: this.clock + hit + f.lag }); this.on('throw', { f, name, arms }); return true; }
  /** The first thing anyone sees when they arrive: a clean left hook, slowly. */
  opening() { this.due.length = 0; this.slow = 1; this.slowT = this.stop = 0; for (const f of [this.a, this.b]) { f.act = f.next = f.own = null; f.ownName = f.name = ''; f.free = 0; for (const e of f.tape) { e.t = -99; e.name = ''; e.p.fill(0); } } this.script = 'hook'; this.first = true; this.nextA = this.clock + .5; this.nextB = this.clock + 2.6; }
  guarding(f) { return !f.out_cold && (f.name === 'block' ? !!f.act : !f.act && this.clock - f.free > .16); }
  land({ f, name, arms = 1 }) {
    const fresh = arms > .42, o = f.side ? this.a : this.b, r = this.r, p = { jab: 5, cross: 9, hook: 11, uppercut: 16, haymaker: 17 }[name] * (fresh ? lerp(.7, 1, clamp((arms - .42) / .4)) : .3), dir = f.face, at = o.spot(name === 'uppercut' ? 'jaw' : 'head', V()), open = o.out_cold, wind = fresh && o.act && MOVES[o.name].hit < 5 && this.clock - o.actT < MOVES[o.name].hit + o.lag, soft = this.mode === 'show' ? .4 : f.side ? lerp(1, 1.45, this.heat || 0) : 1; at.x -= dir * .02;
    const up = this.guarding(o) && !open && !(name === 'hook' && !f.side) && !(name === 'uppercut' && !f.side && o.name !== 'block'); if (up) { if (!o.act && o.clips.hit_body) o.force('hit_body'); this.stop = .045; at.x -= dir * .30; this.spark(at, 14 + p, 3.4, -dir); o.kick('spitch', -1.6 - p * .06); o.kick('hz', -.9); o.vx += dir * (.35 + p * .03); f.kick('syaw', name === 'cross' || name === 'haymaker' ? -2 : 2); o.hp = Math.max(1, o.hp - p * .1 * soft); if (f.side) f.open = this.clock + .9; if (r() < .35) this.bit(0, at, -dir, 4); this.shake = Math.max(this.shake, .25); this.on('hit', { f, o, name, kind: 'block', at, power: p * .3 }); return; }
    const late = !open && this.clock < o.open, kind = open ? 'open' : wind ? 'counter' : late ? 'late' : 'clean', dmg = p * (open ? 1.7 : wind ? 1.6 : late ? 1.4 : 1) * soft, big = dmg > 13, e = Math.sqrt(p) * .9, S = f.side ? -1 : 1, turn = { jab: [1.5, .6, 1], cross: [-5, 2.5, -3.2], hook: [-9, 7, -5], uppercut: [1, 2, 1], haymaker: [-8, 5, -5] }[name]; this.stop = this.ctx.calm ? .05 : .055 + Math.min(dmg, 24) * .0052; if (wind && !(this.mode === 'play' && f.side && name !== 'haymaker')) { o.act = null; o.free = this.clock + .3; this.due = this.due.filter(d => d.f !== o); } o.hp -= dmg;
    o.kick('npitch', name === 'uppercut' ? -11 : -1.75 * e); o.kick('nyaw', turn[0] * S); o.kick('nroll', turn[1] * (r() < .5 ? 1 : .6)); o.kick('spitch', name === 'uppercut' ? -5 : -1.5 * e); o.kick('syaw', turn[2]); o.kick('hz', -.8 * e); o.kick('hy', name === 'uppercut' ? 1.6 : -.6 * e); o.kick('ly', -1.2); o.kick('ry', -1.4); if (o.jy) o.jy.v += { jab: 2.5, cross: -8, hook: 13, uppercut: 5, haymaker: -11 }[name] * (wind ? 1.25 : 1);
    o.bareTill = this.clock + .5; o.vx += dir * (.55 + dmg * .10);
    const tint = (f.side ? ['#cfc4a6', '#a5271c', '#c9921f'] : ['#2f6d74', '#b4521f', '#3d4a4c'])[r() * 3 | 0]; this.spark(at, 26 + dmg * 5 | 0, 3.2 + dmg * .30, dir * .7); o.dent(r() < .72 ? 'head' : 'chest', dmg, r); for (let i = 0; i < 1 + (dmg / 6 | 0); i++) this.bit(0, at, dir, dmg * .7); if (dmg > 6 || r() < .4) { this.bit(1, at, dir, dmg * .5, tint); o.lost++; } if (big) { this.bit(1, at, dir, dmg * .7, tint); this.bit(2, at, dir, dmg * .5); this.bit(3, at, dir, dmg * .5); o.lost++; } if (o.side) this.splash(at, 8 + dmg * 1.6 | 0, 2.2 + dmg * .12, dir); else if (big) this.splash(at, 6, 2, dir); this.shake = Math.max(this.shake, .4 + dmg * .045);
    if (this.first && f === this.a) { this.first = false; this.spark(at, 90, 6.5, dir); for (let i = 0; i < 6; i++) this.bit([3, 0, 3, 1, 0, 3][i], at, dir, 7, tint); if (!this.ctx.calm) { this.stop = .34; this.slow = .12; this.slowT = 1.9; } }
    if (o.hp <= 0 && this.mode === 'play') { o.hp = 0; o.force('down'); this.due = this.due.filter(d => d.f !== o); o.vx += dir * 1.6; this.stop = .16; this.slow = this.ctx.calm ? .6 : .22; this.slowT = .75; this.spark(at, 90, 7, dir); for (let i = 0; i < 5; i++) this.bit(i % 4, at, dir, 11, tint); this.on('down', { f, o }); } else { if (this.mode === 'play' && f.side) this.nextB = Math.max(this.nextB, this.clock + (big ? 1.8 : .7)); if (o.hp <= 0) o.hp = 60; if (big || (fresh && name === 'hook' && r() < .5)) { o.force('stagger'); this.due = this.due.filter(d => d.f !== o); } else if (fresh && !o.own && o.clips.hit_head) o.force('hit_head'); } this.on('hit', { f, o, name, kind, at, power: dmg });
  }
  think(f) {   // the right robot in a real fight, and both of them when nobody is playing
    const o = f.side ? this.a : this.b, r = this.r, c = this.clock, due = f.side ? 'nextB' : 'nextA'; if (f.out_cold || c < f.free || c < this[due]) return; const busy = o.act && MOVES[o.name].hit < 5;
    if (this.mode === 'show') { if (this.script && !f.side) { this.punch(f, this.script); this.script = null; this[due] = c + 1.9; return; } const q = r(); if (busy && q < .5) this.punch(f, 'block'); else this.punch(f, q < .38 ? 'jab' : q < .62 ? 'cross' : q < .78 ? 'hook' : q < .86 ? 'uppercut' : f.side ? 'haymaker' : 'jab'); this[due] = c + .9 + r() * 1.7; if (f.side && r() < .10) { this.due = this.due.filter(d => d.f !== f); f.force('slip'); this.on('slip', f); this[due] = c + 2.4; } return; }
    const h = this.heat = Math.min(1, (this.heat || 0) + .03); if (o.out_cold) { this[due] = c + .7; this.punch(f, o.ownName === 'down' ? 'taunt' : 'cross'); return; } if (this.a.spent) { this.punch(f, r() < .4 ? 'hook' : r() < .75 ? 'cross' : 'haymaker'); this[due] = c + .62 + r() * .4; return; } if (busy && r() < .46 + h * .2) { this.punch(f, 'block'); this[due] = c + .55; return; } if (r() < .12 && c - (this.slipT || 0) > 7) { this.slipT = c; this.due = this.due.filter(d => d.f !== f); f.force('slip'); this.on('slip', f); this[due] = c + 1.5; return; } const q = r(); this.punch(f, q < .36 ? 'jab' : q < .56 ? 'cross' : q < .72 ? 'hook' : 'haymaker'); this[due] = c + lerp(.95, .55, h) + r() * lerp(1, .5, h) + (f.name === 'haymaker' ? .7 : 0);
  }
  update(dt) {
    dt = Math.min(dt, .05); if (this.slowT > 0) { this.slowT -= dt; if (this.slowT <= 0) this.slow = 1; } let d = dt * this.slow, fx = d; if (this.stop > 0) { this.stop -= dt; d = 0; fx = dt * .06; } this.clock += d; const { a, b } = this; a.arms = Math.min(1, (a.arms ?? 1) + d * (a.act ? .04 : b.out_cold ? .2 : .70)); if (a.arms > .5) a.spent = false; this.shake *= Math.exp(-dt * 7);
    if (d > 0 && this.mode !== 'still') { if (this.mode === 'show') this.think(a); this.think(b); if (a.next && !a.out_cold && this.clock >= a.free) { const n = a.next; a.next = null; this.punch(a, n); } for (let i = 0; i < this.due.length; i++) { const e = this.due[i]; if (this.clock >= e.at) { this.due.splice(i--, 1); if (e.f.out_cold || (e.f.side ? a : b).ownName === 'down' && (e.f.side ? a : b).own) continue; this.land(e); if (this.stop > 0) break; } } }
    if (d > 0) { const next = this.due[0];
      if (next && next.f.clips[next.name]) {
        const up = this.guarding(a), target = next.f.side ? up ? { jab: 2.365, cross: 2.72, hook: 2.41, uppercut: 2.71 } : { jab: 2.324, cross: 2.306, hook: 2.28, uppercut: 2.08 } : { jab: 2.551, cross: 2.459, hook: 2.32, uppercut: 2.19 };   // metres root to root at contact, from models/robot-clips.json
        const drift = b.x - a.x - (target[next.name] || 2.46);
        next.f.x += next.f.face * clamp(drift, -d*1.5, d*1.5) * clamp(1 - (next.at - this.clock) * 2);
      }
      const gap = b.x - a.x, mid = (a.x + b.x) / 2, e = clamp((gap - 2.40) * 2.4, -1.6, 1.6); if (!a.out_cold) a.vx += (e - mid * .5) * d * 5; if (!b.out_cold) b.vx += (-e - mid * .5) * d * 5; if (gap < 2.1) { a.x -= (2.1 - gap) / 2; b.x += (2.1 - gap) / 2; } a.x = clamp(a.x, -this.half + .7, 1.2); b.x = clamp(b.x, -1.2, this.half - .7); }
    a.update(this.clock, d, b, this); b.update(this.clock, d, a, this); this.effects(fx); this.people();
  }
  effects(d) {
    const S = this.sp, W = this.sparks, o = this.o; for (let i = 0; i < this.nS; i++) { const s = S[i]; if (s.l <= 0) { W.off(i); continue; } s.l -= d; s.vy -= 9.8 * d; const g = Math.exp(-d * .9); s.vx *= g; s.vz *= g; s.x += s.vx * d; s.y += s.vy * d; s.z += s.vz * d; if (s.y < .012) { s.y = .012; s.vy = Math.abs(s.vy) * .42; s.vx *= .7; s.vz *= .7; } const k = clamp(s.l / s.L), tr = .033; W.put(i, s.x, s.y, s.z, s.x - s.vx * tr, s.y - s.vy * tr, s.z - s.vz * tr, s.w, (this.ctx.calm ? .38 : 9) * k * k + .5, s.c[0], s.c[1] * (.35 + .65 * k), s.c[2] * k); } W.sent();
    for (const I of this.bits) { let any = false; for (let i = 0; i < I.s.length; i++) { const s = I.s[i]; if (!s.live && s.set) continue; any = true; if (s.live) { s.v.y -= 9.8 * d; s.p.addScaledVector(s.v, d); if (s.p.y < .02) { s.p.y = .02; if (s.v.y < -.6) { s.v.y *= -.38; s.v.x *= .66; s.v.z *= .66; s.w.multiplyScalar(.6); if (s.v.y > 1) this.on('clink', s.p); } else { s.live = 0; s.w.set(0, 0, 0); va.set(0, 0, 1).applyQuaternion(s.q); qa.setFromUnitVectors(va, vb.set(0, va.y < 0 ? -1 : 1, 0)); s.q.premultiply(qa); } } const w = s.w.length() * d; if (w > 1e-5) s.q.premultiply(qa.setFromAxisAngle(va.copy(s.w).normalize(), w)); } s.set = !s.live; o.position.copy(s.p); o.quaternion.copy(s.q); o.scale.setScalar(s.s); o.updateMatrix(); I.setMatrixAt(i, o.matrix); } if (any) I.instanceMatrix.needsUpdate = true; }
    this.drip = (this.drip || 0) - d; if (this.drip < 0) { this.drip = .10 + this.r() * .35; this.splash(this.body(this.b, this.b.leak, 'foot_l'), 1, .25, 0); } for (let i = 0; i < 90; i++) { const s = this.oil.s[i]; if (!s.live && s.set) continue; if (s.live) { s.v.y -= 9.8 * d; s.p.addScaledVector(s.v, d); if (s.p.y < 0) { if (this.r() < .3 || s.r > .026) this.puddle(s.p.x, s.p.z, s.r * (3 + this.r() * 3)); s.live = 0; s.p.y = -50; } } s.set = !s.live; o.position.copy(s.p); const v = s.v.length(); o.quaternion.setFromUnitVectors(va.set(0, 1, 0), v > .01 ? vb.copy(s.v).divideScalar(v) : va); o.scale.set(s.r, s.r * (1 + v * .28), s.r); o.updateMatrix(); this.oil.setMatrixAt(i, o.matrix); } this.oil.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 34; i++) { const s = this.pool.s[i]; s.r += (s.R - s.r) * (1 - Math.exp(-d * 3)); o.position.set(s.x, .004 + i * .00012, s.z); o.rotation.set(0, s.a, 0); o.scale.set(Math.max(s.r, 1e-4), 1, Math.max(s.r, 1e-4) * .8); o.updateMatrix(); this.pool.setMatrixAt(i, o.matrix); } this.pool.instanceMatrix.needsUpdate = true;
  }
  people() {
    const H = this.holo, t = this.clock, A = this.holoAt, k = this.holoK ?? 1; let n = 0; for (const f of [this.a, this.b]) {
      const p = f.driver.p, q = f.driver.q, P = this.pts[f.side], put = (i, b, x, y, z) => P[i].set(x, y, z).applyQuaternion(q[b]).add(p[b]), arm = (w, s, g, h) => { va.copy(p[h]).sub(p[g]).normalize(); for (let j = 0; j < 3; j++) P[w + 2 + j * 2].copy(p[h]).addScaledVector(va, FINGERS[j][0]).add(vb.set(FINGERS[j][1] * s, .01, 0)); };
      put(0, 'head', 0, .02, .11); for (let i = 1; i < 4; i++) { put(i, 'head', .005 + i * .015, .055, .09); put(i + 3, 'head', -.005 - i * .015, .055, .09); } put(7, 'head', .075, .03, .01); put(8, 'head', -.075, .03, .01); put(9, 'head', .025, -.03, .095); put(10, 'head', -.025, -.03, .095); for (let i = 0; i < 6; i++) { P[11 + i].copy(p[ARMS[i]]); P[23 + i].copy(p[LEGS[i]]); } arm(15, 1, 'forearm_l', 'hand_l'); arm(16, -1, 'forearm_r', 'hand_r'); for (let s = 0; s < 2; s++) { P[29 + s].copy(P[27 + s]).add(va.set(0, -.05, -.05)); P[31 + s].copy(P[27 + s]).add(va.set(s ? -.02 : .02, -.06, .15)); }
      for (let i = 0; i < 33; i++) { const v = P[i], s = f.face, w = i * 7.3 + f.side * 40, x = v.x + .004 * Math.sin(t * 17 + w), z = v.z + .004 * Math.sin(t * 13 + w * 2), y = v.y + .004 * Math.sin(t * 19 + w); v.set(-s * A.x + (.81 * z * s + .59 * x) * A.s, A.y + y * A.s, A.z + (.59 * z - .81 * x * s) * A.s); }
      const g = (this.ctx.calm ? .84 : .82 + .18 * Math.sin(t * 40 + f.side) * Math.sin(t * 7)) * k; for (const l of LINKS) { const e = HUES[l[2] || 0], a = P[l[0]], b = P[l[1]]; H.put(n++, a.x, a.y, a.z, b.x, b.y, b.z, .0065, 1.5 * g, e[0], e[1], e[2]); } for (let i = 0; i < 33; i++) { const e = HUES[i < 11 ? 0 : i % 2 ? 1 : 2], a = P[i], big = i > 10 && i < 17 || i > 22 && i < 29; H.put(n++, a.x, a.y, a.z, a.x, a.y, a.z, big ? .022 : .011, 3.2 * g, e[0], e[1], e[2]); }
    } H.sent();
  }
}
const FINGERS = [[.10, -.025], [.11, .02], [.06, .045]], ARMS = ['upperarm_l', 'upperarm_r', 'forearm_l', 'forearm_r', 'hand_l', 'hand_r'], LEGS = ['thigh_l', 'thigh_r', 'shin_l', 'shin_r', 'foot_l', 'foot_r'], HUES = [[.85, .92, 1], [1, .50, .12], [.12, .80, .95]];
// Salvaged training dummies, only if a rig fails to load.
function reserve(kit, side) {
  const root = new THREE.Group(), chain = {}, rest = {}, iron = kit.mat('metal'),
    enamel = kit.mat('paint', { color: side ? '#377883' : '#decda2' }),
    tyre = kit.mat('rubber'), ochre = kit.mat('paint', {color:'#ce7320'});
  root.userData.reserve = true;
  for (const name of BONES) {
    const joint = chain[name] = new THREE.Group(), parent = PARENT[name];
    joint.name = name;
    rest[name] = new THREE.Vector3(...PEOPLE_REST[name]).multiplyScalar(1.45);
    if (name.startsWith('hand')) rest[name].z += .38;
    joint.position.copy(rest[name]);
    if (parent) joint.position.sub(rest[parent]);
    (chain[parent] || root).add(joint);
    const b = new Batch();
    if (/thigh|shin|upperarm|forearm/.test(name)) {
      const child = BONES.find(k => PARENT[k] === name);
      const end = new THREE.Vector3(...PEOPLE_REST[child]).multiplyScalar(1.45).sub(rest[name]);
      if (child.startsWith('hand')) end.z += .38;
      b.add(tube([[0,0,0],end.toArray()], .115, 4, 14), name.endsWith('l') ? ochre : enamel);
      b.add(cyl(.14,.14,.29), iron, 0,0,0,0,0,1.57);
      b.add(hoop(.108,.022), tyre, .147,0,0,0,1.57);
    } else if (name === 'head') {
      b.add(rbox(.38,.37,.39,.08), enamel);
      b.add(rbox(.31,.12,.04), tyre,0,.02,.2);
      b.add(cyl(.044,.044,.07), kit.glow('#ff5912', 6),.07,.02,.22,1.57);
    } else if (/hand|foot/.test(name)) {
      const hand = name.startsWith('hand');
      b.add(rbox(.34,hand ? .42 : .2,.48,.08), tyre,0,0,.08);
      b.add(rbox(.36,.08,.49), iron,0,.05,.08);
    } else if (name === 'chest' || name === 'hips') {
      b.add(rbox(side ? .93 : .78,.61,.54,.1), enamel);
      for (let i = -2; i <= 2; i++) b.add(slab(.39,.025,.03), tyre,0,i*.065,.27);
    }
    joint.add(b.done());
  }
  return root;
}

const buttons = { j: 'jab', k: 'cross', h: 'hook', u: 'uppercut' };
export function corner(ctx, stage, fight, board) {
  const panel = document.createElement('section'), { a, b } = fight;
  panel.id = 'ringside';
  panel.innerHTML = `<style>
    #ringside{--coal:#0f1114;--paper:#ffedcd;position:absolute;bottom:max(2.6vh,env(safe-area-inset-bottom));width:min(96vw,570px);text-align:center;color:var(--paper);text-shadow:0 1px 5px black}
    #ringside .tale{display:grid;grid-template-columns:1fr 56px 1fr;gap:9px;align-items:center;background:#100f10ed;padding:7px 12px;font:600 16px "CMU Bright";text-align:left}
    #ringside strong{font:700 30px "DIN Condensed","CMU Bright";text-align:center}
    #ringside .tale div:last-child{text-align:right}
    #ringside i{display:block;height:5px;background:#ff6846;transform-origin:left;margin:4px 0}
    #ringside div:last-child>i{background:#81deda;transform-origin:right}
    #ringside output{display:block;background:#111619dd;font-size:clamp(13px,3.6vw,16px);padding:4px 2px}
    #ringside .punches{display:flex;gap:3px;margin-top:3px}
    #ringside button{flex:1;background:#211e1cee;border:1px solid #97877a;border-bottom-width:4px;padding:7px 1px;font-size:clamp(14px,3.4vw,18px);touch-action:manipulation}
    #ringside kbd{color:#ff9268;font:bold 20px "DIN Condensed","CMU Bright";margin-right:5px}
    #ringside button:hover,#ringside button[data-on]{border-color:#ff915d;background:#50211c}
    #ringside button[hidden]{display:none}
    @media(max-width:550px){#ringside kbd{display:block;margin:0}}
    @media(max-height:520px){#ringside{bottom:2px}#ringside button,#ringside .tale{padding:1px 5px}}
  </style><div class="tale"><div>You &nbsp; <span></span><i></i></div><strong></strong><div>Bot &nbsp; <span></span><i></i></div></div>
    <output aria-live="polite"></output><div class="punches">${Object.entries(buttons).map(([k, name]) =>
      `<button data-key="${k}" aria-keyshortcuts="${k}"><kbd>${k.toUpperCase()}</kbd>${name[0].toUpperCase() + name.slice(1)}</button>`).join('')}<button hidden>Fight again</button></div>`;
  stage.append(panel);
  const scores = panel.querySelectorAll('span'), bars = panel.querySelectorAll('i'),
    keys = panel.querySelectorAll('button'), replay = keys[4], time = panel.querySelector('strong'),
    call = panel.querySelector('output'), pts = [0, 0], hear = fight.on;
  let left, notice, previous, repeat, hint, round, lastTick;
  function say(text, duration = 1.1) { call.textContent = text; notice = duration; }
  function clear() {
    fight.first = false; fight.script = null; fight.due.length = 0; fight.slow = 1; fight.slowT = fight.stop = fight.heat = 0;
    for (const f of [a, b]) {
      f.hp = 100; f.next = f.act = f.own = null; f.free = f.open = 0;
      f.name = ''; f.ownW = 0; f.lost = 0; f.K.fill(0); f.V.fill(0);
      for (const e of f.tape) { e.t = -99; e.name = ''; e.p.fill(0); }
    }
    fight.nextA = fight.clock + .65; fight.nextB = fight.clock + 1.4;
  }
  function start() {
    clear(); a.arms = 1; a.spent = false; fight.heat = 0; left = 60; pts.fill(0); hint = repeat = lastTick = 0; previous = ''; round = true;
    fight.mode = 'play'; ctx.audio.play('bell');
    keys.forEach(k => k.hidden = k === replay);
    say('Fight left. Score hits. Wait to block.', 3);
  }
  fight.on = (event, data) => {
    hear(event, data);
    if (!round) return;
    if (event === 'throw') {
      if (data.f === a) { repeat = data.name === previous ? repeat + 1 : 0; previous = data.name; if (data.arms < .42) say('Your arms are heavy. Stop for a second.', 1.1); }
      else if (data.name === 'haymaker') say('Big swing coming. Jab now!', .92);
    }
    if (event === 'hit') {
      const { f, kind, power, name } = data;
      if (kind === 'block') say(f === a ? 'Blocked. Hook around the guard.' : 'Good block. Counter with a cross.');
      else {
        const score = Math.max(1, Math.round(power * (f === a && repeat > 1 ? .45 : 1)));
        pts[f.side] += score;
        say(`${f === a ? 'You' : 'Bot'} +${score}  /  ${kind === 'counter' ? 'Counter ' : ''}${name}${data.o.hp === 0 ? '  /  Knockdown' : ''}`);
      }
    }
  };
  const tips = ['One punch at a time. Hammering tires your arms.', 'Hook around the guard.', 'A jab can interrupt a big swing.', 'Change punches. Repeats score less.', 'Wait to block, then counter.', 'Uppercut when the bot slips.'];
  function press(k) {
    if (!round || !buttons[k]) return;
    if (a.out_cold) return say('Getting back up...', .5);
    if (b.own && b.ownName === 'down') return say('Wait for the count.', .5);
    fight.punch(a, buttons[k]);
  }
  function key(e) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    press(e.key.toLowerCase());
  }
  panel.onclick = e => {
    const btn = e.target.closest('button');
    if (btn === replay) start(); else if (btn) press(btn.dataset.key);
  };
  addEventListener('keydown', key); start();
  return {
    update(t, dt) {
      if (!round) return;
      left = Math.max(0, left - dt);
      board.v.a = b.lost; board.v.b = a.lost; board.v.s = left;
      if ((notice -= dt) < 0) say(tips[hint++ % tips.length], 2.8);
      if (lastTick === fight.clock && left) return;
      lastTick = fight.clock;
      time.textContent = Math.ceil(left);
      scores[0].textContent = pts[0]; scores[1].textContent = pts[1];
      bars[0].style.transform = `scaleX(${clamp(a.hp / 100)})`;
      bars[1].style.transform = `scaleX(${clamp(b.hp / 100)})`;
      for (const k of keys) k.toggleAttribute('data-on', !!a.act && buttons[k.dataset.key] === a.name);
      if (!left) {
        round = false; fight.mode = 'still'; fight.due.length = 0; a.next = null;
        ctx.audio.play('bell'); keys.forEach(k => k.hidden = k !== replay);
        say(pts[0] === pts[1] ? 'Draw at the bell.' : pts[0] > pts[1] ? 'You win on points.' : 'Bot wins on points.');
        replay.focus({ preventScroll: true });
      }
    },
    close() { removeEventListener('keydown', key); fight.on = hear; clear(); fight.mode = 'show'; panel.remove(); },
  };
}
