// Room 4, the claw (Clawback). A claw machine as tall as a building, in the only street where it snows.
// Two identical phones inside: one priced for new customers, one that costs more for people who stayed.
// The claw takes the difference off the heap, a coin at a time, and hands it back through the hatch.
//
// This file also holds the set-building tools that signs.js, sleeper.js, hands.js, desk.js and plane.js share:
// Parts (merge everything of one material into one mesh), tower() (a building with rooms behind its windows), snowfall(), warm().
import * as THREE from 'three';
import { breathe } from '../engine/breathe.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, clamp, lerp, damp, ease, span } from '../engine/maths.js';
import { loadFace, face as typeface } from '../engine/signs.js';
import { clawGame } from '../demos/clawback.js';

/* ---------- set-building tools ---------- */

/** Collects pieces and merges them by material, so a whole set is a handful of draw calls. */
export class Parts {
  constructor() { this.bag = new Map(); this.base = new THREE.Matrix4(); this._e = new THREE.Euler(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(1, 1, 1); this._m = new THREE.Matrix4(); }
  /** Everything put inside fn sits in a frame moved to x, y, z and turned by ry. */
  within(x, y, z, ry, fn, rx = 0, rz = 0) { const old = this.base.clone(); this.base.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))); fn(this); this.base.copy(old); return this; }
  put(mat, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (!g.index) { const n = g.attributes.position.count, a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; g.setIndex(new THREE.BufferAttribute(a, 1)); }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.clearGroups(); g.morphAttributes = {};
    g.applyMatrix4(this._m.compose(this._p.set(x, y, z), this._q.setFromEuler(this._e.set(rx, ry, rz)), this._s).premultiply(this.base)); if (!this.bag.has(mat)) this.bag.set(mat, []); this.bag.get(mat).push(g); return this;
  }
  /** A box with a worn, rounded edge. o.r is the radius of the edge, 0 for a plain one. */
  box(mat, w, h, d, x, y, z, o = {}) {
    const r = o.r ?? Math.min(.02, Math.min(w, h, d) * .22), s = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; let g;
    if (r > 0) { g = new RoundedBoxGeometry(w, h, d, o.seg || 1, Math.min(r, Math.min(w, h, d) * .499)); const u = g.attributes.uv, n = u.count / 6; for (let i = 0; i < u.count; i++) { const f = s[i / n | 0]; u.setXY(i, u.getX(i) * f[0] / 2, u.getY(i) * f[1] / 2); } }
    else { g = new THREE.BoxGeometry(w, h, d); const u = g.attributes.uv; for (let i = 0; i < 24; i++) u.setXY(i, u.getX(i) * s[i >> 2][0] / 2, u.getY(i) * s[i >> 2][1] / 2); }
    return this.put(mat, g, x, y, z, o.rx || 0, o.ry || 0, o.rz || 0);
  }
  cyl(mat, r0, r1, h, x, y, z, o = {}) { const g = new THREE.CylinderGeometry(r0, r1, h, o.n || 20, 1, !!o.open), u = g.attributes.uv, c = Math.PI * (r0 + r1) / 2; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * c, u.getY(i) * h / 2); return this.put(mat, g, x, y, z, o.rx || 0, o.ry || 0, o.rz || 0); }
  ball(mat, r, x, y, z, sx = 1, sy = 1, sz = 1, n = 16) { const g = new THREE.SphereGeometry(r, n, n * .75 | 0); g.scale(sx, sy, sz); return this.put(mat, g, x, y, z); }
  tube(mat, pts, r, o = {}) { const c = pts.getPoint ? pts : new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : new THREE.Vector3(...p)), false, 'catmullrom', o.t ?? .5), g = new THREE.TubeGeometry(c, o.seg || 24, r, o.n || 8), u = g.attributes.uv, L = c.getLength(); for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * L / 2, u.getY(i) * r * 3); return this.put(mat, g); }
  /** A sagging cable between two points. */
  wire(mat, a, b, sag, r = .02, seg = 14) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2], c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3(...m), new THREE.Vector3(...b)); return this.tube(mat, c, r, { seg, n: 5 }); }
  /** A flat picture: u0, v0, u1, v1 pick the part of the texture. */
  quad(mat, w, h, x, y, z, uv = [0, 0, 1, 1], o = {}) { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, lerp(uv[0], uv[2], u.getX(i)), lerp(uv[1], uv[3], u.getY(i))); return this.put(mat, g, x, y, z, o.rx || 0, o.ry || 0, o.rz || 0); }
  done(parent, o = {}) { const out = []; for (const [mat, list] of this.bag) { const g = list.length > 1 ? mergeGeometries(list) : list[0]; if (list.length > 1) list.forEach(k => k.dispose()); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat), lit = !mat.isMeshBasicMaterial && !mat.transparent; m.castShadow = lit && o.cast !== false; m.receiveShadow = !mat.isMeshBasicMaterial; parent.add(m); out.push(m); } this.bag.clear(); return out; }
}

/** kit.sign() and kit.signFor() for sets: waits for the typeface, then merges the frame, bolts and icicles into one mesh per material. */
export async function hang(kit, key, o = {}) {
  const { SIGNS } = await import('../engine/signs.js'), S = typeof key === 'string' ? SIGNS[key] : key; await Promise.race([Promise.all([S.face, S.note && 'marker', S.ghost && 'council'].filter(Boolean).map(loadFace)), new Promise(r => setTimeout(r, 4000))]);
  const g = kit.signFor(key, o), fr = g.children.find(c => c !== g.face && c.isGroup); if (fr) { const P = new Parts(), ice = new Map(); fr.updateMatrixWorld(true); const inv = fr.matrixWorld.clone().invert(); fr.traverse(c => { if (!c.isMesh) return; const m = c.material.transparent ? (ice.get('i') || (ice.set('i', c.material), c.material)) : c.material; P.base.multiplyMatrices(inv, c.matrixWorld); P.put(m, c.geometry.clone()); }); P.base.identity(); fr.clear(); P.done(fr, { cast: o.shadow !== false }); } return g;
}

const HASH = Float32Array.from({ length: 65536 }, (_, i) => { const s = Math.sin((i & 255) * 12.9898 + (i >> 8) * 78.233) * 43758.5453; return s - Math.floor(s); }), hash2 = (a, b) => HASH[(b & 255) << 8 | a & 255];
/** Smooth noise, 0 to 1. */
export const vnoise = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), f = x - X, g = y - Y, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash2(X, Y), hash2(X + 1, Y), u), lerp(hash2(X, Y + 1), hash2(X + 1, Y + 1), u), v); };
/** Old paint: draw a picture and let the weather at it. off is how much has flaked away, sun how far it has bleached. */
export function flaked(w, h, draw, off = .4, sun = .5, seed = 0) { return paper(w, h, c => { draw(c, w, h); const im = c.getImageData(0, 0, w, h), d = im.data, k = 300 / w; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i + 3] < 6) continue; const X = x * k + seed, Y = y * k, a = vnoise(X * .045, Y * .045) * .5 + vnoise(X * .17, Y * .17) * .3 + vnoise(X * .7, Y * .7) * .2, e = Math.min(x, w - x, y, h - y) * k, n = a + .34 * Math.exp(-e * .09) + .10 * (y / h), t = .98 - off * .55, gone = clamp((n - t) * 26), lip = clamp((n - t + .035) * 26) * (1 - gone), b = sun * (.6 + .4 * vnoise(X * .02 + 9, Y * .02)), g = (d[i] + d[i + 1] + d[i + 2]) / 3, run = vnoise(X * .5, Y * .02 + 4); for (let j = 0; j < 3; j++) d[i + j] = lerp(d[i + j], g * .5 + 104, b * .7) * (1 - lip * .55) * (.62 + .45 * run); d[i + 3] *= 1 - gone; } c.putImageData(im, 0, 0); }); }

export const paper = (w, h, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

/** Rooms seen through windows: 16 lit ones and a pane of dark glass. Drawn once and shared. */
let ROOMS; export function rooms() {
  if (ROOMS) return ROOMS; const r = rng(41), W = 256;
  const tex = paper(1024, 1024, c => {
    for (let i = 0; i < 16; i++) {
      c.save(); c.translate((i % 4) * W, (i >> 2) * W); c.beginPath(); c.rect(0, 0, W, W); c.clip();
      const hue = [38, 34, 42, 190, 36, 28, 200, 44, 38, 14, 32, 186, 40, 35, 24, 46][i], sat = [46, 38, 42, 26, 40, 56, 22, 34, 44, 48, 48, 30, 30, 46, 50, 28][i], L = 40 + r() * 12; c.filter = 'blur(1.4px)';
      c.fillStyle = `hsl(${hue} ${sat}% ${L}%)`; c.fillRect(0, 0, W, W); c.fillStyle = `hsl(${hue} ${sat}% ${L * .72}%)`; c.fillRect(0, 0, W, 30); c.beginPath(); c.moveTo(0, 0); c.lineTo(44, 30); c.lineTo(44, 210); c.lineTo(0, W); c.fill(); c.fillStyle = `hsl(${hue} ${sat * .7}% ${L * .42}%)`; c.fillRect(0, 210, W, 50);
      const dark = (a = 1) => `hsl(${hue} ${sat * .6}% ${7 + r() * 9}% / ${a})`, k = i % 8;
      if (k === 0 || k === 5) { for (let s = 0; s < 3; s++) { c.fillStyle = dark(); c.fillRect(120, 70 + s * 46, 118, 6); for (let b = 0; b < 13; b++) { c.fillStyle = `hsl(${r() * 360} 34% ${16 + r() * 26}%)`; const h = 22 + r() * 14; c.fillRect(124 + b * 8.6, 70 + s * 46 - h, 7, h); } } }
      if (k === 1 || k === 4) { c.fillStyle = dark(); c.fillRect(66, 176, 140, 14); c.fillRect(74, 190, 8, 50); c.fillRect(190, 190, 8, 50); c.fillRect(96, 128, 52, 38); c.fillRect(116, 166, 12, 12); c.fillStyle = `hsl(${hue} 20% 88%)`; c.fillRect(186, 0, 3, 60); c.beginPath(); c.moveTo(166, 82); c.lineTo(209, 82); c.lineTo(196, 58); c.lineTo(179, 58); c.fill(); }
      if (k === 2 || k === 7) { c.fillStyle = dark(); c.beginPath(); c.ellipse(150, 128, 17, 21, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(104, 256); c.quadraticCurveTo(108, 160, 142, 150); c.lineTo(160, 150); c.quadraticCurveTo(196, 160, 200, 256); c.fill(); }
      if (k === 3) { c.fillStyle = dark(); c.fillRect(140, 150, 90, 60); c.fillStyle = `hsl(${hue + 20} 70% 80%)`; c.fillRect(146, 156, 78, 46); }
      if (k === 6) { for (let b = 0; b < 5; b++) { c.fillStyle = `hsl(${r() * 360} 28% ${22 + r() * 30}%)`; c.fillRect(56 + b * 38, 62, 30, 60 + r() * 34); } c.strokeStyle = dark(); c.lineWidth = 3; c.beginPath(); c.moveTo(44, 60); c.lineTo(256, 64); c.stroke(); }
      if (r() < .5) { const n = 5; c.fillStyle = `hsl(${hue} ${sat * .5}% ${L * .9}% / .93)`; for (const s of [0, 1]) for (let b = 0; b < n; b++) { c.fillStyle = `hsl(${hue} ${sat * .6}% ${L * (.5 + .4 * (b % 2))}%)`; c.fillRect(s ? W - (b + 1) * 11 : b * 11, 0, 11, W); } } else if (r() < .55) { const d = 60 + r() * 150; for (let y = 0; y < d; y += 9) { c.fillStyle = `hsl(${hue} ${sat * .5}% ${L * 1.18}%)`; c.fillRect(0, y, W, 6.5); c.fillStyle = dark(.7); c.fillRect(0, y + 6.5, W, 2.5); } }
      c.filter = 'none'; const lx = 60 + r() * 140, ly = 26 + r() * 60, g = c.createRadialGradient(lx, ly, 6, lx, ly + 40, 230); g.addColorStop(0, 'rgba(255,240,210,.50)'); g.addColorStop(.12, 'rgba(255,240,210,.12)'); g.addColorStop(.4, 'rgba(0,0,0,.22)'); g.addColorStop(1, 'rgba(0,4,8,.86)'); c.fillStyle = g; c.fillRect(0, 0, W, W);
      for (let q = 0; q < 900; q++) { c.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,240,220'},${r() * .07})`; c.fillRect(r() * W, r() * W, 2 + r() * 5, 1 + r() * 3); } c.restore();
    }
  }); return ROOMS = { tex, uv: i => { const x = (i % 4) / 4, y = 1 - ((i >> 2) + 1) / 4, e = .003; return [x + e, y + e, x + .25 - e, y + .25 - e]; } };
}

/** A block of flats or offices with real rooms behind the windows. P is a Parts. faces: 0 +z, 1 +x, 2 -z, 3 -x. */
export function tower(P, kit, o) {
  const { x, z, w, d, h, y = 0, ry = 0, floor = 3.2, bay = 2.5, lit = .4, seed = 1, faces = [0, 1, 3], k = 1.0, fine = true } = o, r = rng(seed * 97 + 5), R = rooms(), M = kit._cityMats ||= {};
  const wall = o.wall || kit.mat('concrete', { color: '#3f4447' }), steel = kit.mat('metal', { color: '#262b2e' }), dark = M.dark ||= new THREE.MeshStandardMaterial({ color: '#0b1216', roughness: .12, metalness: .2, envMapIntensity: 2 }), pane = M['p' + k] ||= new THREE.MeshBasicMaterial({ map: R.tex, color: new THREE.Color(k, k, k), toneMapped: false });
  P.within(x, y, z, ry, () => { P.box(wall, w, h, d, 0, h / 2, 0, { r: 0 }); P.box(wall, w + .5, .7, d + .5, 0, h + .3, 0, { r: 0 });
    if (fine) { P.box(steel, w * .25, 2, d * .2, w * .2 * (r() - .5), h + 1.5, 0, { r: 0 }); P.cyl(steel, .05, .07, 5, w * .3, h + 3, 0, { n: 6 }); }
    for (const f of faces) { const fw = f % 2 ? d : w, out = f % 2 ? w / 2 : d / 2, n = Math.max(1, Math.round(fw / bay)), b = fw / n, m = Math.floor(h / floor); P.within(f === 1 ? out : f === 3 ? -out : 0, 0, f === 0 ? out : f === 2 ? -out : 0, f * Math.PI / 2, () => {
      for (let i = 0; i <= n; i++) P.box(wall, .34, h, .3, -fw / 2 + i * b, h / 2, .1, { r: 0 });
      for (let j = 0; j < m; j++) { const Y = j * floor; P.box(wall, fw, .62, .24, 0, Y + .2, .1, { r: 0 }); P.box(steel, fw, .05, .4, 0, Y + .53, .12, { r: 0 });
        for (let i = 0; i < n; i++) { const X = -fw / 2 + (i + .5) * b, ww = b - .5, hh = floor - 1.0, cy = Y + .56 + hh / 2, on = r() < lit; if (on) P.quad(pane, ww, hh, X, cy, .03, R.uv(r() * 16 | 0)); else P.quad(dark, ww, hh, X, cy, .03);
          if (fine) { P.box(steel, .05, hh, .08, X + ww * (r() < .5 ? .1 : -.12), cy, .06, { r: 0 }); P.box(steel, ww, .05, .08, X, cy + hh * .28, .06, { r: 0 }); const q = r(); if (q < .10) { P.box(steel, .85, .6, .42, X, Y + .32, .42, { r: .03 }); P.cyl(dark, .2, .2, .03, X - .12, Y + .33, .64, { rx: Math.PI / 2, n: 14 }); } else if (q < .15) { P.box(steel, ww + .3, .08, 1, X, Y + .5, .6, { r: 0 }); for (let s = 0; s < 7; s++) P.box(steel, .03, .9, .03, X - ww / 2 + s * ww / 6, Y + .95, 1.06, { r: 0 }); P.box(steel, ww + .3, .05, .05, X, Y + 1.42, 1.06, { r: 0 }); } } } }
      if (fine) for (let i = 0; i < 2; i++) { const X = -fw / 2 + ((r() * n) | 0) * b; P.cyl(steel, .06, .06, h, X + .3, h / 2, .32, { n: 6 }); }
    }); }
  });
}

/** Snow that falls round the camera. Soft round flakes, big ones near the lens. */
export function snowfall(n = 2600, size = [18, 12, 22], o = {}) {
  const r = rng(77), p = new Float32Array(n * 3), k = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([r() * size[0], r() * size[1], r() * size[2]], i * 3); k[i] = r(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1)); const u = { uT: { value: 0 }, uB: { value: new THREE.Vector3(...size) }, uC: { value: new THREE.Color(o.color || '#cfeaff').multiplyScalar(o.k ?? .85) }, uH: { value: innerHeight }, uO: { value: o.opacity ?? .8 } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: `attribute float k;uniform float uT,uH;uniform vec3 uB;varying float vA;void main(){vec3 p=position;p.y-=uT*(.55+.6*k);p.x+=sin(uT*(.35+k*.5)+k*40.)*.45+uT*.16;p.z+=cos(uT*(.3+k*.4)+k*23.)*.35;vec3 c=cameraPosition-uB*.5;c.y=max(c.y,-.2);p=c+mod(p-c,uB);vec4 v=viewMatrix*vec4(p,1.);float z=-v.z;gl_Position=projectionMatrix*v;gl_PointSize=clamp((.011+.018*k*k)*uH*projectionMatrix[1][1]*.5/max(z,.05)*1.6,1.6,34.);vA=smoothstep(.25,1.1,z)*(1.-smoothstep(uB.z*.36,uB.z*.5,length(v.xyz)))*mix(1.,.35,smoothstep(12.,34.,gl_PointSize));}`, fragmentShader: 'uniform vec3 uC;uniform float uO;varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.12,d)*vA*uO;if(a<.004)discard;gl_FragColor=vec4(uC,a);}' })); m.frustumCulled = false; m.update = t => { u.uT.value = t; u.uH.value = innerHeight; }; m.u = u; return m;
}

/** Snow you can walk in: h(x, z) gives the height. The grid is finest near (cx, cz). */
export function snowGround(h, w, d, cx, cz, nx = 130, nz = 150, pow = 1.7, tint = null) {
  const P = new Float32Array((nx + 1) * (nz + 1) * 3), U = new Float32Array((nx + 1) * (nz + 1) * 2), I = [], q = (i, n, lo, hi, c) => { const a = i / n * 2 - 1, s = Math.sign(a) * Math.abs(a) ** pow; return s < 0 ? c + s * (c - lo) : c + s * (hi - c); }; let o = 0;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = q(i, nx, w[0], w[1], cx), z = q(j, nz, d[0], d[1], cz); P[o * 3] = x; P[o * 3 + 1] = h(x, z); P[o * 3 + 2] = z; U[o * 2] = x * .8; U[o * 2 + 1] = z * .8; if (i < nx && j < nz) I.push(o, o + nx + 1, o + 1, o + 1, o + nx + 1, o + nx + 2); o++; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (tint) { const C = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) C[i] = C[i + 1] = C[i + 2] = tint(P[i], P[i + 2]); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); } g.setIndex(I); g.computeVertexNormals(); return g;
}
export function snowMat(kit, color = '#dcecf6') { const m = kit.mat('plaster', { color, rough: .92, bump: .9, clean: true }).clone(); m.map = null; m.bumpScale = .9; m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSn;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvSn=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSn;float hs(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}').replace('#include <opaque_fragment>', 'vec3 sc=floor(vSn*150.);float sp=step(.9965,hs(sc))*step(length(fract(vSn*150.)-.5),.45);outgoingLight+=reflectedLight.directDiffuse*sp*3.2*smoothstep(9.,1.5,length(vViewPosition));\n#include <opaque_fragment>'); }; return m; }

/** kit.beam() without the negative pow at its foot, which turns the picture black. */
export function beam(kit, ...a) { const m = kit.beam(...a); m.material.fragmentShader = m.material.fragmentShader.replace('pow(1.-h,1.5)', 'pow(max(1.-h,0.),1.5)').replace('pow(abs(dot(normalize(n),normalize(v))),1.8)', 'pow(max(abs(dot(normalize(n),normalize(v))),1e-4),1.8)'); return m; }

/** Icicles along an edge from x0 to x1. */
export function icicles(P, mat, x0, x1, y, z, n, long, r = rng(9)) { for (let i = 0; i < n; i++) { const l = long * (.12 + r() * r() * .88), w = .012 + l * .035; P.put(mat, new THREE.ConeGeometry(w, l, 7).translate(0, -l / 2, 0), lerp(x0, x1, r()), y, z + (r() - .5) * .08, (r() - .5) * .06, r() * 6, (r() - .5) * .06); } }

/** Compile a set's shaders and send it to the graphics chip ahead of time, so that a journey does not stutter as it starts. */
export async function warm(ctx, scene, view) { try { const r = ctx.app.renderer, c = new THREE.PerspectiveCamera(60, 1.7, .05, 5000); c.position.copy(view?.pos || new THREE.Vector3(0, 2, 6)); c.lookAt(view?.look || new THREE.Vector3()); await r.compileAsync(scene, c); const rt = new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType }), old = r.getRenderTarget(), a = r.shadowMap.autoUpdate, hid = [...ctx.kit.mirrors].filter(m => m.visible); hid.forEach(m => m.visible = false); r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.render(scene, c); r.setRenderTarget(old); r.shadowMap.autoUpdate = a; hid.forEach(m => m.visible = true); rt.dispose(); } catch (e) { console.debug('warm', e); } }

export const euro = v => '€' + v.toFixed(2);

/* ---------- the room ---------- */

export const PRICE = { new: 14.9, old: 24.9, coin: 2, coins: 5 };          // made-up example prices, and the machine says so

export default async function (ctx, plan) {
  const { kit, dot, audio, quality, phone, calm } = ctx, V = (x, y, z) => new THREE.Vector3(x, y, z), r = rng(12);
  await breathe(); const scene = new THREE.Scene(); scene.background = new THREE.Color('#03090e'); scene.fog = new THREE.FogExp2('#05141d', .0125); scene.environment = kit.ambient('#1f4a60', '#0c2532', '#0a151b', .8); await Promise.all(['poster', 'scrawl', 'marker'].map(loadFace)); const sky = kit.sky(); sky.rotation.y = -.62; scene.add(sky);
  await breathe(); const ICE = plan.colour, P = new Parts();
  await breathe(); const body = kit.mat('paint', { color: '#2f5a70', wear: .8, rust: .36, grime: .7, frost: .3 }), pale = kit.mat('paint', { color: '#a9bcc2', wear: .7, rust: .32, grime: .8 }), steel = kit.mat('metal', { color: '#79868c', rust: .42, frost: .2 }), black = kit.mat('metal', { color: '#1d2428' }), ply = kit.mat('wood', { color: '#8d6f49', damp: .6, grime: .6 }), icy = kit.glass({ color: '#d8f2ff', opacity: .5, roughness: .1, side: THREE.FrontSide, envMapIntensity: 2.4 }), deadTube = kit.mat('plaster', { color: '#6f7d80', clean: true }), rubber = kit.mat('rubber'), brass = kit.mat('metal', { color: '#a9803a', rough: .46 }), rust = kit.mat('rust', { color: '#6d4630' }), wool = kit.mat('fabric', { color: '#7a3b34' }), tarp = kit.mat('fabric', { color: '#2f6a94', rough: .5, side: THREE.DoubleSide, grime: .8 }), rope = kit.mat('fabric', { color: '#a5854f' }), sack = kit.mat('fabric', { color: '#7d7257' }), red = kit.mat('paint', { color: '#9c2a20' }), board = kit.mat('wood', { color: '#8a6a48' }), snow = snowMat(kit), snowG = Object.assign(snowMat(kit), { vertexColors: true }), tube = kit.glow(ICE, 3.6), lampG = kit.glow('#e9f8ff', 9);
  await breathe(); const MX = 2.9, MZ = -13.5, TURN = .42, W = 13, D = 8, Y0 = 3.7, Y1 = 12.5;                                                               // the machine: centre, front, glass from Y0 to Y1

  await breathe(); const M = new THREE.Group(); M.position.set(MX, 0, MZ); M.rotation.set(0, TURN, -.014, 'YXZ'); scene.add(M); M.updateMatrixWorld(true);
  await breathe(); const at = (x, y, z) => M.localToWorld(V(x, y, z)), EYE = V(-.05, .31, 4.1);                                                    // a place on the machine, in the street; and where we stand                            // it leans: the ice has lifted one corner

  /* street: buildings both sides, the machine across the end of it */
  const S = new Parts(); const brick = kit.mat('concrete', { color: '#343d42' }), brick2 = kit.mat('concrete', { color: '#2d3438' });
  await breathe(); tower(S, kit, { x: -20, z: -12.5, w: 12, d: 24, h: 42, seed: 3, faces: [1], wall: brick, lit: .22 }); tower(S, kit, { x: 25, z: -17, w: 13, d: 30, h: 36, seed: 8, faces: [3], wall: brick2, lit: .20 }); tower(S, kit, { x: -14, z: -52, w: 17, d: 15, h: 66, seed: 5, faces: [0, 1], wall: brick2, lit: .4 }); tower(S, kit, { x: 19, z: -50, w: 17, d: 15, h: 74, seed: 6, faces: [0, 3], wall: brick, lit: .4 }); tower(S, kit, { x: 3, z: -78, w: 20, d: 12, h: 96, seed: 9, faces: [0], wall: brick, lit: .45, fine: false }); tower(S, kit, { x: 4, z: 26, w: 34, d: 8, h: 40, seed: 14, faces: [2], wall: brick, lit: .34, fine: false });
  await breathe(); for (let i = 0; i < 13; i++) S.wire(black, [-13.8, 21 + r() * 12, -21 - i * .5], [18.3, 23 + r() * 12, -19 - i * .8], .9 + r() * 2.6, .022 + r() * .03, 18);        // they cross behind and above the letters, never through them
  await breathe(); for (let i = 0; i < 6; i++) S.wire(black, [-13.8, 15 - i * .8, -20 - i * .3], at(-W / 2 + .3, Y1 + 1 - i * .3, -4 - i * .5).toArray(), .6 + r() * 1.4, .03, 16);
  await breathe(); S.box(brick2, 260, .3, 200, 0, -.42, -70, { r: 0 }); for (let i = 0; i < 9; i++) tower(S, kit, { x: -78 + i * 19, z: -96 - (i % 3) * 9, w: 17, d: 10, h: 34 + (i * 37 % 50), seed: 30 + i, faces: [0], wall: i % 2 ? brick : brick2, lit: .42, fine: false }); S.box(brick, 16, 5, .6, -13, 2.5, -40, { r: 0 }); S.box(brick2, 14, 4, .6, 18, 2, -38, { r: 0 });
  await breathe(); S.done(scene, { cast: false });
  await breathe(); const hoard = flaked(900, 230, (c, w, h) => { c.fillStyle = '#d9d2bf'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(70,60,44,.25)'; for (let i = 1; i < 7; i++) c.fillRect(i * w / 7, 0, 3, h); c.fillStyle = '#1b1c1c'; c.font = '500 104px "CMU Serif"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Sanjıv Karthikeyan', w / 2, h / 2); }, .34, .3, 77), far = new THREE.Group(); { const k = new Parts(); k.box(black, 8.4, 2.2, .2, 0, 0, -.35, { r: 0 }); for (let i = 0; i < 6; i++) k.box(black, .1, 3, .1, -3.8 + i * 1.5, -.4, -.5, { r: 0 }); k.done(far); } far.add(new THREE.Mesh(new THREE.PlaneGeometry(8.2, 2.1), new THREE.MeshBasicMaterial({ map: hoard, color: new THREE.Color(.42, .42, .42), transparent: true }))); far.position.set(-18.2, 21.5, -42.4); far.rotation.z = -.03; scene.add(far);
  await breathe(); const gig = await hang(kit, { text: 'HOT SOUP', face: 'booth', base: 'tin', back: '#1c2a2e', letters: 'tube', colour: '#ffb27a', dead: [2], dying: [6], rust: .7, frost: .5, grime: .6, tilt: -2.2 }, { h: 1.3, shadow: false }); gig.position.set(18.1, 7.4, -20.5); gig.rotation.y = -Math.PI / 2; scene.add(gig);
  await breathe(); scene.add(kit.card(3.4, 1.5, '#3aa6d6', .55, [-1.6, 2.0, 5.2], [.82, .2, 1.7]), kit.card(.25, 2.6, '#e9f8ff', 1.6, [2.7, 1.3, 3.6], [.82, .2, 1.7]));

  /* ground: black ice down the middle, snow piled at the edges */
  const foot = Array.from({ length: 26 }, (_, i) => [2.0 + i * .075 + Math.sin(i * .45) * .16 + (i % 2 ? .14 : -.14), 1.5 - i * .66, 0]), n3 = (x, z) => Math.sin(x * 9.1 + z * 3.7 + Math.sin(z * 5.3)) * Math.sin(z * 8.3 - x * 2.9 + Math.sin(x * 6.1)) + .5 * Math.sin(x * 21 + z * 13) * Math.sin(z * 19 - x * 8), n2 = (x, z) => Math.sin(x * 1.7 + z * .6) * .5 + Math.sin(x * .7 - z * 1.3 + 2) * .5 + Math.sin(x * 4.1 + z * 3.3) * .16;
  await breathe(); const lane = z => .9 + Math.sin(z * .16) * .5 + clamp((-z - 2) / 18) * 1.6, height = (x, z) => {
    const open = lerp(1.05, 3.6, span(-z, -2, 17)), away = Math.abs(x - lane(z)) + n2(x, z) * .26, m = ease(clamp((away - open) / 1.5)), bank = ease(clamp((Math.abs(x - 2.6) - 8.4) / 5)); let y = lerp(-.07, .17 + .045 * n2(x * 1.3, z * 1.1) + .009 * n3(x, z), m) + bank * (.9 + .3 * n2(x * .5, z * .4));
    for (const f of foot) { const a = x - f[0], b = z - f[1]; if (a * a + b * b < .1) { const e = Math.max(0, 1 - (a * a / .0042 + b * b / .019)); y -= .12 * Math.min(1, e * 2.6) * m; } } for (const c of [-.62, .62]) { const e = Math.abs(x - 3.9 - c - z * .05) - .1; if (e < .06) y -= .06 * clamp(1 - e / .06) * m; } return y; };
  await breathe(); const ground = new THREE.Mesh(snowGround(height, [-14.2, 18.7], [-22, 6], .4, 2.2, phone ? 90 : 150, phone ? 110 : 190, 1.9, (x, z) => lerp(.055, 1, ease(span(x + z * .22, -1.7, 3.2))) * (.78 + .22 * n2(x * 2.3, z * 2.1))), snowG); ground.receiveShadow = true; scene.add(ground);
  await breathe(); const ice = kit.wetFloor(26, 34, { wet: .84, strength: .62, mat: kit.mat('concrete', { color: '#152126', rough: .58 }) }); ice.position.set(2.5, 0, -8); scene.add(ice);

  /* the machine, built from its own left bottom front corner outwards */
  const cap = (w, d, x, y, z, h = .16) => { const g = new RoundedBoxGeometry(w, h * 2, d, 3, Math.min(h * .95, w * .4, d * .4)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getZ(i); p.setY(i, Math.max(p.getY(i), -.02) * (1 + .35 * n2((X + x) * 1.4, (Z + z) * 1.4))); p.setX(i, X + .05 * n2(Z * 3 + x, X)); } g.computeVertexNormals(); P.put(snow, g, x, y, z); };
  await breathe(); const bolts = []; const bolt = (x, y, z) => r() < .86 && bolts.push([x, y, z]);
  await breathe(); P.within(0, 0, 0, 0, () => {
    P.box(black, W + .5, .5, D + .5, 0, .2, -D / 2, { r: .05 }); P.box(body, W, Y0 - .9, D, 0, .45 + (Y0 - .9) / 2, -D / 2, { r: .07, seg: 2 }); P.box(pale, W + .3, .42, D + .3, 0, Y0 - .28, -D / 2, { r: .09, seg: 2 });
    for (let i = 0; i < 5; i++) { const x = -W / 2 + .05 + i * W / 4; P.box(steel, .1, Y0 - 1, .06, clamp(x, -W / 2 + .1, W / 2 - .1), .5 + (Y0 - 1) / 2, .03); for (let j = 0; j < 5; j++) bolt(clamp(x, -W / 2 + .1, W / 2 - .1), .8 + j * .58, .075); }
    // frame round the glass
    for (const sx of [-1, 1]) for (const z of [-.2, -D + .2]) { P.box(steel, .46, Y1 - Y0 + .3, .46, sx * (W / 2 - .22), (Y0 + Y1) / 2, z, { r: .05, seg: 2 }); P.box(body, .2, Y1 - Y0, .5, sx * (W / 2 - .02), (Y0 + Y1) / 2, z); if (z > -1) for (let j = 0; j < 9; j++) { bolt(sx * (W / 2 - .33), Y0 + .4 + j, .055); bolt(sx * (W / 2 - .12), Y0 + .4 + j, .055); } P.cyl(sx < 0 && z > -1 ? deadTube : tube, .035, .035, Y1 - Y0 - .5, sx * (W / 2 - .56), (Y0 + Y1) / 2, z + (z > -1 ? -.18 : .18), { n: 8 }); }
    for (const x of [-3.61,4.98]) P.box(steel,.07,Y1-Y0,.09,x,(Y0+Y1)/2,-.08);
    P.box(steel, W - .5, .16, .12, 0, Y0 + .1, -.08); P.box(steel, W - .5, .16, .12, 0, Y1 - .05, -.08);
    // top housing, vents, the lettering's scaffold
    P.box(body, W + .5, 1.05, D + .5, 0, Y1 + .5, -D / 2, { r: .1, seg: 2 }); P.box(pale, W + .62, .14, D + .62, 0, Y1 + .08, -D / 2); P.box(pale, W + .62, .12, D + .62, 0, Y1 + 1.0, -D / 2);
    for (let i = 0; i < 11; i++) P.box(black, .74, .05, .05, 3.2 + (i % 2) * .9, Y1 + .28 + (i >> 1) * .1, .27, { r: .01 }); for (const sx of [-5, -1.7, 1.7, 5]) { P.box(black, .12, 2.7, .12, sx, Y1 + 2.3, -.7); P.box(black, .1, 3.2, .1, sx, Y1 + 2.1, -1.7, { rx: .52 }); }
    cap(W + .4, 2.6, 0, Y1 + 1.06, -3.2, .26); cap(W + .3, .9, 0, Y1 + 1.05, -.05, .12); cap(W * .4, .34, -3, Y0 - .07, .17, .09); cap(W * .2, .3, 4.6, Y0 - .07, .19, .08);
    // back wall of the case, and its floor of snow
    P.box(body, W - .4, Y1 - Y0, .16, 0, (Y0 + Y1) / 2, -D + .12); for (let i = -2; i <= 2; i++) P.box(steel, .08, Y1 - Y0, .06, i * 2.5, (Y0 + Y1) / 2, -D + .24); P.box(steel, W - .6, .08, .06, 0, Y0 + 5.4, -D + .24);
    // what has gone wrong with it, and what people did about it
    P.box(ply, 2.95, 1.7, .05, -4.78, Y0 + .98, .06, { rz: .035, r: .01 }); P.box(ply, 1.9, .28, .05, -4.6, Y0 + 1.98, .10, { rz: -.07, r: .01 }); for (const [x, y] of [[-6, .4], [-3.5, .4], [-6, 1.6], [-3.5, 1.65], [-4.7, .3]]) P.cyl(black, .04, .04, .05, x, Y0 + y, .1, { rx: Math.PI / 2, n: 8 });
    icicles(P, icy, -W / 2 - .2, W / 2 + .2, Y1 + .02, .24, 70, 1.25, r); icicles(P, icy, -3.3, -.2, Y0 - 1.15, .8, 16, .6, r); icicles(P, icy, -5.5, -3.5, 1.95, .42, 12, .55, r); icicles(P, icy, -W / 2, W / 2, Y0 - .48, .14, 34, .5, r); icicles(P, icy, -5, 5, Y1 + .95, .3, 22, .4, r);
    P.box(black, 1.16, 1.2, .04, -1.75, 1.42, .02); P.box(steel, 1.3, .09, .1, -1.75, 2.05, .05, { rz: .02 }); P.box(steel, .09, 1.3, .1, -2.36, 1.42, .05); P.box(steel, .09, .8, .1, -1.13, 1.7, .05, { rz: .16 });
    { const g = new RoundedBoxGeometry(1.06, 1.1, .06, 5, .02), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const e = Math.exp(-((q.getX(i) - .12) ** 2 + (q.getY(i) + .1) ** 2) * 9); q.setZ(i, q.getZ(i) - e * .24 + .03 * n2(q.getX(i) * 6, q.getY(i) * 6)); } g.computeVertexNormals(); P.put(pale, g, -2.02, 1.12, .34, -.16, -.75, .24); }
    for (const [m, x, y] of [[red, -1.5, .75], [body, -1.7, .62], [black, -1.4, .55], [brass, -1.62, .86]]) P.tube(m, [[x + .1, 1.7, .04], [x, 1.45, .18], [x + .06, 1.1, .24], [x - .05, y, .2]], .016, { seg: 18, n: 6 }); P.box(steel, .5, .22, .34, -1.2, .1, 1.1, { ry: .6, rz: .1 });
    P.within(-4.9, Y1 + 1.12, .1, 0, () => { const g = new THREE.PlaneGeometry(3.4, 4.2, 40, 44), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const u = q.getX(i), v = q.getY(i) + .9, f = Math.sin(u * 5.2 + v * .8) * .06 + Math.sin(u * 11 + 1) * .025; if (v > 0) q.setXYZ(i, u + .04 * n2(v * 2, u), .06 + f * .7 + .05 * n2(u * 3, v * 2), -v + .3); else q.setXYZ(i, u + Math.sin(v * 3) * .05, v * (1 + .10 * Math.sin(u * 4)), .36 + f * (1 - v * .9) - v * .05); } g.computeVertexNormals(); P.put(tarp, g); }); P.tube(rope, [[-6.4, Y1 + .2, .5], [-6.6, Y1 - 1.4, .3], [-6.55, Y0 + 5, .3]], .02, { seg: 16, n: 5 }); P.tube(rope, [[-3.4, Y1 + .1, .5], [-3.2, Y1 - .6, .34], [-3.3, Y1 - 1.1, .3], [-3.0, Y1 - .5, .3]], .02, { seg: 20, n: 5 });
    P.cyl(steel, .07, .07, 9.6, W / 2 + 1.5, 4.5, .4, { rz: .27, rx: -.05, n: 10 }); P.box(ply, 1.1, .12, .8, W / 2 + 2.8, .1, .6, { ry: .3 }); for (let i = 0; i < 5; i++) P.ball(sack, .36, W / 2 + 2.3 + (i % 3) * .5, .22 + (i > 2 ? .34 : 0), .9 + (i % 2) * .3, 1.25, .55, .85, 12);
    for (let i = 0; i < 5; i++) { const x = -2.6 + i * 1.9 + r() * .4, z = 2.6 + r() * .5, a = (r() - .5) * .34; P.within(x, 0, z, 0, () => { P.cyl(black, .26, .3, .07, 0, .1, 0); P.cyl(steel, .032, .032, 1.2, 0, .7, 0, { n: 10 }); P.ball(brass, .065, 0, 1.32, 0); P.ball(snow, .10, 0, 1.36, 0, 1, .55, 1, 10); }, (r() - .5) * .2, a); if (i < 4 && i !== 2) P.wire(wool, [x, 1.2, z], [x + 1.9, 1.2, z], .42, .028, 16); }
    // control deck: a joystick as tall as a person, and the button
    P.box(pale, 3.2, .34, 1.3, -1.75, Y0 - .5, .62, { r: .08, seg: 2, rx: .16 }); P.box(black, 3.0, .5, .9, -1.75, Y0 - .92, .42, { r: .05 }); cap(.5, .6, -.5, Y0 - .36, .62, .06); P.cyl(black, .34, .44, .16, -2.4, Y0 - .28, .66, { rx: .16 }); P.cyl(steel, .32, .36, .1, -1.2, Y0 - .3, .68, { rx: .16 });
    // front: screen surround, hatch with its tray, door, ladder up the side
    P.box(black, 4.72, 2.74, .22, 2.4, 1.72, .06, { r: .06, seg: 2 }); for (const c of [[-1, 0], [1, 0]]) for (let j = 0; j < 4; j++) bolt(2.4 + c[0] * 2.27, .62 + j * .73, .18);
    P.box(steel, 2.2, .16, .5, -4.5, 2.02, .2, { r: .03 }); for (const s of [-1, 1]) P.box(steel, .16, 1.9, .5, -4.5 + s * 1.02, 1.15, .2, { r: .03 }); P.box(black, 1.9, 1.75, .06, -4.5, 1.12, .01); P.box(steel, 2.2, .1, 1.5, -4.5, .3, .85, { r: .03, rx: .10 }); for (const s of [-1, 1]) P.box(steel, .08, .42, 1.5, -4.5 + s * 1.06, .42, .85, { r: .02 }); P.box(steel, 2.2, .34, .08, -4.5, .36, 1.58, { r: .02 }); cap(2.1, .42, -4.5, 2.1, .2, .09);
    P.box(black, 1.05, 2.15, .1, 5.35, 1.55, .04, { r: .02 }); P.box(rust, .92, 2.02, .1, 5.35, 1.53, .08, { r: .02 }); P.box(steel, .05, .22, .1, 5.02, 1.5, .16); P.box(black, .5, .1, .3, 5.35, 2.86, .2); P.box(lampG, .34, .04, .16, 5.35, 2.8, .22, { r: 0 }); P.box(steel, 1.3, .1, .8, 5.35, .5, .45); P.box(steel, 1.3, .1, .5, 5.35, .3, .85);
    for (const s of [-.22, .22]) P.cyl(steel, .03, .03, Y1 + 1.6, W / 2 + .5, Y1 / 2 + .8, -1.2 + s, { n: 8 }); for (let j = 0; j < 40; j++) P.cyl(steel, .018, .018, .44, W / 2 + .5, .5 + j * .33, -1.2, { rx: Math.PI / 2, n: 6 }); for (let j = 0; j < 8; j++) { const g = new THREE.TorusGeometry(.42, .02, 6, 14, Math.PI); P.put(steel, g, W / 2 + .5, 3 + j * 1.3, -1.2, 0, 0, -Math.PI / 2); }
    // mains: a pipe up the left side, junction box, cable off to the buildings
    P.tube(black, [[-W / 2 - .2, .1, -1], [-W / 2 - .25, 2, -1], [-W / 2 - .2, 6, -1.2], [-W / 2 - .3, Y1 + .6, -1.1], [-W / 2 - 3, Y1 + 2, -2], [-W / 2 - 6.2, Y1 + 4.4, -3]], .07, { seg: 50 }); P.box(steel, .6, .9, .3, -W / 2 - .25, 2.3, -.9);
  });
  await breathe(); const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(.05, 8, 5, 0, 6.3, 0, 1.6).rotateX(Math.PI / 2), steel, bolts.length), T = new THREE.Matrix4(); bolts.forEach((b, i) => bm.setMatrixAt(i, T.makeTranslation(b[0], b[1], b[2]))); M.add(bm);

  /* what is in the case */
  const heap = (x, z) => Y0 + .1 + .55 + .35 * Math.sin(x * .8 + 1) + .22 * Math.sin(x * 2.1 - z) + .12 * Math.sin(z * 2.6 + x) + .45 * clamp((-z - 3.5) / 3) - 1.0 * ease(clamp((-3.2 - x) / 1.0)) * ease(clamp((z + 4.8) / 1));
  await breathe(); const H = new THREE.Mesh(snowGround(heap, [-W / 2 + .45, W / 2 - .45], [-D + .2, -.2], 0, -3, 60, 40, 1), snowMat(kit, '#93a9b5')); H.receiveShadow = true; M.add(H);
  await breathe(); const Q = P, parcel = kit.mat('plaster', { color: '#8b6a45' }), tape = kit.mat('paint', { color: '#c9b48a' }); for (let i = 0; i < 9; i++) { const x = [-5.4, -4.3, -.1, .8, 5.3, 4.9, -2.9, 5.6, .3][i], z = [-6.6, -7, -6.9, -7.2, -6.6, -3.6, -7.2, -5.2, -6.2][i], s = .7 + r() * .7; Q.within(x, heap(x, z) + s * .22, z, r() * 3, () => { Q.box(parcel, s * 1.3, s, s, 0, 0, 0, { r: .02 }); Q.box(tape, s * 1.31, s * 1.01, .12, 0, 0, 0, { r: .005 }); }, r() * .5 - .25, r() * .5 - .25); }
  // the chute: a square well in the front left corner
  await breathe(); for (const [w, d, x, z] of [[.06, 1.7, -3.5, -1.4], [2.3, .06, -4.6, -2.25]]) Q.box(steel, w, 1.5, d, x, Y0 + .85, z, { r: .02 }); Q.box(black, 2.2, .06, 1.8, -4.65, Y0 + .1, -1.3);

  // two identical phones. Only the price is different.
  await breathe(); const outline = (w, h, q) => { const s = new THREE.Shape(); s.moveTo(-w / 2 + q, -h / 2); s.lineTo(w / 2 - q, -h / 2); s.absarc(w / 2 - q, -h / 2 + q, q, -Math.PI / 2, 0); s.lineTo(w / 2, h / 2 - q); s.absarc(w / 2 - q, h / 2 - q, q, 0, Math.PI / 2); s.lineTo(-w / 2 + q, h / 2); s.absarc(-w / 2 + q, h / 2 - q, q, Math.PI / 2, Math.PI); s.lineTo(-w / 2, -h / 2 + q); s.absarc(-w / 2 + q, -h / 2 + q, q, Math.PI, Math.PI * 1.5); return s; };
  await breathe(); const PW = 2.9, PH = 5.9, shell = new THREE.ExtrudeGeometry(outline(PW, PH, .42), { depth: .24, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 4, curveSegments: 10 }), black2 = new THREE.MeshStandardMaterial({ color: '#0d1418', roughness: .32, metalness: .6 }), phones = [];
  await breathe(); const face = (c, w, h, who, price, ring) => {
    c.fillStyle = '#dff1f8'; c.fillRect(0, 0, w, h); c.fillStyle = '#0b2430'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = '600 32px "CMU Bright"'; c.textAlign = 'left'; c.fillText('03:07', 44, 62); c.textAlign = 'right'; c.fillText('5G', w - 44, 62); c.textAlign = 'center'; c.fillRect(w / 2 - 60, 30, 120, 34);
    if (ring) { c.fillStyle = '#0b2430'; c.fillRect(0, 0, w, h); c.fillStyle = '#dff1f8'; c.font = '600 58px "CMU Bright"'; c.fillText('Someone’s', w / 2, 360); c.fillText('calling', w / 2, 430); c.beginPath(); c.arc(w / 2, 760, 84, 0, 7); c.fillStyle = '#37d39a'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 15; c.lineCap = 'round'; c.beginPath(); c.arc(w / 2 + 34, 728, 62, Math.PI * .55, Math.PI * .98); c.stroke(); return; }
    c.fillStyle = who.old ? '#67200c' : '#010f13'; c.beginPath(); c.roundRect(16, 102, w - 32, 236, 26); c.fill(); c.fillStyle = '#fff7e9'; c.font = '700 88px "CMU Bright"'; c.fillText(who.a, w / 2, 204); c.fillText(who.b, w / 2, 298, w - 66);
    c.fillStyle = '#0b2430'; c.font = '700 176px "CMU Serif"'; const [e, p] = price.toFixed(2).split('.'); c.fillText('€' + e, w / 2, 560); c.font = '700 84px "CMU Serif"'; c.fillText('.' + p, w / 2, 656); c.font = '600 44px "CMU Bright"'; c.fillText('a month', w / 2, 730); c.fillRect(70, 790, w - 140, 4); c.font = '600 42px "CMU Bright"'; c.fillText('40 GB, 5G', w / 2, 862); c.fillText('same network', w / 2, 918); c.globalAlpha = .8; c.font = '600 34px "CMU Bright"'; c.fillText('example price', w / 2, 990); c.globalAlpha = 1; const q = rng(who.old ? 8 : 3); c.fillStyle = 'rgba(8,24,32,.85)'; for (let i = 0; i < 4; i++) c.fillRect(w * (who.old ? .84 : .06) + i * 9 * q(), 0, 2 + q() * 3, h); for (let k = 0; k < 6; k++) { let x = who.old ? w * .9 : w * .08, y = h * (who.old ? .93 : .9), a = q() * 6.3; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 9; j++) { a += (q() - .5) * .8; x += Math.cos(a) * 26; y += Math.sin(a) * 26; c.lineTo(x, y); } c.strokeStyle = 'rgba(10,30,40,.75)'; c.lineWidth = 2.4; c.stroke(); } const g = c.createLinearGradient(0, h * .8, 0, h); g.addColorStop(0, 'rgba(90,110,112,0)'); g.addColorStop(1, 'rgba(90,110,112,.55)'); c.fillStyle = g; c.fillRect(0, h * .8, w, h * .2);
  };
  [{ x: .70, ry: .10, rz: .035, who: { a: 'New', b: 'customers' } }, { x: 5.08, ry: -.10, rz: -.04, who: { a: 'Stayed', b: '6 years', old: true } }].forEach((o, i) => {
    const g = new THREE.Group(); g.position.set(o.x, Y0 + PH / 2 + 1.02 + i * .16, -5.7); g.scale.setScalar(.93); g.rotation.set(-.07, o.ry, o.rz); const b = new THREE.Mesh(shell, black2); b.position.z = -.14; b.castShadow = true; g.price = i ? PRICE.old : PRICE.new; g.ring = false;
    const s = kit.screen(PW - .16, PH - .16, (c, w, h) => { c.save(); c.scale(w / 512, w / 512); face(c, 512, h * 512 / w, o.who, g.price, g.ring); c.globalCompositeOperation = 'destination-in'; c.fillStyle = '#000'; c.beginPath(); c.roundRect(0, 0, 512, h * 512 / w, 66); c.fill(); c.restore(); }, { px: 486, k: .87 }); s.material.alphaTest = .5; s.position.z = .155; g.add(b, s); g.face = s; M.add(g); phones.push(g);
  });

  // the last tubes that still work, behind the two phones: the claw hangs against them
  await breathe(); const lit = paper(256, 768, (c, w, h) => { c.fillStyle = '#6fa3b8'; c.fillRect(0, 0, w, h); for (const [x, a] of [[.14, .55], [.38, .95], [.62, .85], [.86, .3]]) { const g = c.createLinearGradient((x - .15) * w, 0, (x + .15) * w, 0); g.addColorStop(0, 'rgba(150,222,250,0)'); g.addColorStop(.5, `rgba(226,247,255,${a})`); g.addColorStop(1, 'rgba(150,222,250,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); } for (let i = 0; i < 1500; i++) { const y = h * (1 - Math.pow(r(), 2.4)); c.fillStyle = `rgba(12,34,44,${r() * .16})`; c.beginPath(); c.arc(r() * w, y, 1 + r() * 9, 0, 7); c.fill(); } for (let i = 0; i < 7; i++) { c.fillStyle = 'rgba(8,24,32,.5)'; c.fillRect(0, h * (.06 + i * .15), w, 3); } }), boxM = new THREE.MeshBasicMaterial({ map: lit, color: new THREE.Color(1.5, 1.5, 1.5) }), tubes = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 7.6), boxM); M.add(tubes);

  // the coins are the difference between the two prices
  await breathe(); const coinTex = paper(256, 256, c => { c.fillStyle = '#b58a3c'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#6d4d18'; c.lineWidth = 9; c.beginPath(); c.arc(128, 128, 106, 0, 7); c.stroke(); c.fillStyle = '#5d4012'; c.font = '700 130px "CMU Serif"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('€2', 128, 136); }), coinFace = new THREE.MeshStandardMaterial({ map: coinTex, roughness: .5, metalness: .55 }), coinG = new THREE.CylinderGeometry(.46, .46, .11, 40), cu = coinG.attributes.uv; for (let i = 0; i < 82; i++) cu.setXY(i, .5 + .47 * Math.cos(i), .5 + .47 * Math.sin(i)); const coinI = new THREE.InstancedMesh(coinG, coinFace, 5); coinI.castShadow = true; coinI.frustumCulled = false; M.add(coinI);
  await breathe(); const coins = [-.05, 1.0, 2.2, 3.6, 4.7].map((x, i) => { const c = new THREE.Object3D(); c.home = V(x, heap(x, -2.6) + .22, -2.6); c.tilt = [.3, -.25, .12, -.3, .22][i]; return c; });

  /* the paint it was sold with: a sunburst, stars and a helping hand, bleached and flaking */
  const burst = (c, x, y, R0, a, b, n = 18) => { for (let i = 0; i < n * 2; i++) { c.fillStyle = i % 2 ? a : b; c.beginPath(); c.moveTo(x, y); c.arc(x, y, R0, i / n * Math.PI, (i + 1) / n * Math.PI + .004); c.fill(); } }, star = (c, x, y, q, f, turn = 0) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = turn - Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? q * .46 : q; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.closePath(); c.fillStyle = f; c.fill(); c.lineWidth = q * .10; c.strokeStyle = '#1c2f3a'; c.stroke(); };
  await breathe(); const mural = flaked(1024, 700, (c, w, h) => { burst(c, w * .5, h * .92, 1200, '#4b93ab', '#7fbccb'); c.fillStyle = '#d5e6e4'; c.beginPath(); c.moveTo(0, h * .7); for (const [x, y] of [[90, 330], [190, 430], [300, 230], [430, 420], [560, 300], [690, 440], [820, 250], [930, 410], [1024, 350]]) c.lineTo(x, y + 60); c.lineTo(w, h); c.lineTo(0, h); c.fill(); for (const [x, y, q] of [[120, 120, 46], [880, 110, 60], [520, 90, 30], [350, 160, 24], [980, 260, 26]]) star(c, x, y, q, '#d9a94e', x); }, .62, .75, 3), art = new THREE.Mesh(new THREE.PlaneGeometry(W - .5, Y1 - Y0 - .1), new THREE.MeshStandardMaterial({ map: mural, transparent: true, roughness: .8, color: '#6d7f86' })); art.position.set(0, (Y0 + Y1) / 2, -D + .29); art.receiveShadow = true; M.add(art);
  await breathe(); const low = flaked(1024, 420, (c, w, h) => { burst(c, w * .16, h * .55, 900, '#a8352b', '#d9b25a', 14); for (const [x, y, q] of [[190, 210, 120], [520, 90, 44], [700, 330, 56], [900, 120, 66]]) star(c, x, y, q, '#e9dfc2', x * .01); c.fillStyle = '#1c2f3a'; c.font = typeface('poster').replace('200px', '112px'); c.textAlign = 'center'; c.fillText('TAKE', 640, 200); c.fillText('YOUR PICK', 640, 322); }, .72, .7, 40), art2 = new THREE.Mesh(new THREE.PlaneGeometry(W - .3, Y0 - 1.0), new THREE.MeshStandardMaterial({ map: low, transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 })); art2.position.set(0, .45 + (Y0 - .9) / 2, .012); art2.receiveShadow = true; M.add(art2);
  await breathe(); const words = (t, h, f, px, col, x, y, z, rz, extra = {}) => { const tx = paper(1024, 256, (c, w, hh) => { c.clearRect(0, 0, w, hh); c.font = typeface(f).replace('200px', px + 'px'); c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; t.split('\n').forEach((l, i, a) => c.fillText(l, w / 2, hh / 2 + (i - (a.length - 1) / 2) * 116)); }), m = new THREE.Mesh(new THREE.PlaneGeometry(h * 4, h), new THREE.MeshStandardMaterial({ map: tx, transparent: true, roughness: .8, depthWrite: false, ...extra })); m.position.set(x, y, z); m.rotation.z = rz; M.add(m); return m; };
  await breathe(); words('glass went.\nclaw still works', .86, 'marker', 124, '#ece4cf', -4.78, Y0 + 1.0, .10, .035); words('six years. for THIS?', .72, 'scrawl', 92, '#cfe9f5', 3.0, 3.28 + 11.2, .32, .02);

  /* the works: rails, bridge, trolley, cable, claw */
  const tapeM = kit.mat('paint', { color: '#a9aeb0' }); const LANE = -2.6, YR = Y1 - .75, rail = P; for (const s of [-1, 1]) { rail.box(steel, .2, .06, D - .8, s * (W / 2 - .8), YR + .24, -D / 2); rail.box(steel, .05, .34, D - .8, s * (W / 2 - .8), YR + .05, -D / 2); rail.box(steel, .2, .06, D - .8, s * (W / 2 - .8), YR - .14, -D / 2); for (let i = 0; i < 4; i++) rail.box(black, .08, .5, .08, s * (W / 2 - .8), YR + .5, -1.2 - i * 1.9); } P.done(M);
  await breathe(); const bridge = new THREE.Group(); { const p = new Parts(); for (const z of [-.42, .42]) { p.box(steel, W - 1.8, .06, .2, 0, .2, z); p.box(steel, W - 1.8, .3, .05, 0, .02, z); p.box(steel, W - 1.8, .06, .2, 0, -.15, z); for (let i = 0; i < 14; i++) p.box(steel, .04, .26, .16, -W / 2 + 1.3 + i * .8, .02, z); } for (const s of [-1, 1]) { p.box(body, .4, .4, 1.5, s * (W / 2 - .8), .42, 0, { r: .05 }); for (const z of [-.55, .55]) p.cyl(black, .14, .14, .12, s * (W / 2 - .8), .36, z, { rz: Math.PI / 2 }); } p.done(bridge); } bridge.position.set(0, YR, LANE); M.add(bridge);
  await breathe(); const trolley = new THREE.Group(), drum = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .62, 20), steel); { const p = new Parts(); p.box(body, 1.25, .2, 1.05, 0, .36, 0, { r: .04 }); p.box(red, .5, .42, .46, .42, .64, -.2, { r: .05 }); p.box(black, .34, .3, .3, -.42, .6, .22, { r: .03 }); for (const x of [-.45, .45]) for (const z of [-.42, .42]) p.cyl(black, .1, .1, .1, x, .27, z, { rx: Math.PI / 2 }); p.box(steel, .06, .4, .06, -.36, .62, -.36); p.box(steel, .06, .4, .06, -.36, .62, .36); p.cyl(steel, .12, .12, .06, 0, .1, 0); for (let i = 0; i < 4; i++) p.box(black, .02, .12, .9, .22 + i * .07, .86, -.2, { r: 0 }); p.box(ply, 2.6, .16, .1, -.3, .1, .56, { rz: .03 }); p.box(tapeM, .12, .22, .14, -1.2, .1, .56); p.box(tapeM, .12, .22, .14, .6, .13, .56); p.box(tapeM, .53, .1, .49, .42, .7, -.2, { r: .01 }); p.done(trolley); drum.rotation.x = Math.PI / 2; drum.position.set(-.05, .56, 0); trolley.add(drum); } const fume = kit.mist(4, [.5, 1.5, .4], { color: '#a9bcc4', k: .5, opacity: .1, size: 1.1, rise: .5, seed: 3 }); fume.position.set(.4, .6, -.2); trolley.add(fume); bridge.add(trolley);
  await breathe(); const festI = new THREE.InstancedMesh(new THREE.TorusGeometry(.3, .022, 6, 14, Math.PI).rotateZ(Math.PI), rubber, 6); festI.frustumCulled = false; bridge.add(festI); const fest = Array.from({ length: 6 }, () => new THREE.Object3D());
  await breathe(); const cable = new THREE.Mesh(new THREE.CylinderGeometry(.032, .032, 1, 8).translate(0, -.5, 0), black), coil = new THREE.Mesh(new THREE.TubeGeometry(new (class extends THREE.Curve { getPoint(t, v = new THREE.Vector3()) { const a = t * Math.PI * 2 * 26; return v.set(Math.cos(a) * .10, -t, Math.sin(a) * .10); } })(), 380, .014, 5), rubber); M.add(cable, coil);
  await breathe(); const yel = kit.mat('paint', { color: '#c08a22', rust: .5, grime: .6 }), claws = kit.mat('metal', { color: '#59646a', rust: .5 }), head = new THREE.Group(), prongs = []; { const p = new Parts(); p.cyl(steel, .12, .16, .3, 0, .62, 0); p.cyl(yel, .34, .40, .42, 0, .30, 0, { n: 28 }); p.cyl(steel, .43, .43, .07, 0, .07, 0, { n: 28 }); p.cyl(steel, .37, .37, .05, 0, .53, 0, { n: 28 }); p.cyl(steel, .09, .09, .34, 0, -.12, 0); p.cyl(brass, .15, .1, .1, 0, -.3, 0); for (let i = 0; i < 3; i++) p.within(0, 0, 0, i * 2.0944, () => { p.box(steel, .2, .22, .12, 0, .0, .44, { r: .02 }); p.box(black, .1, .22, .05, 0, .32, .39, { r: .01 }); }); p.done(head);
    const side = new THREE.Shape(); side.moveTo(-.06, .08); side.lineTo(.08, .1); side.quadraticCurveTo(.74, -.16, .78, -.62); side.quadraticCurveTo(.80, -1.12, .30, -1.42); side.lineTo(.18, -1.40); side.quadraticCurveTo(.60, -1.04, .58, -.62); side.quadraticCurveTo(.50, -.26, -.04, -.08); side.closePath(); const pg = new THREE.ExtrudeGeometry(side, { depth: .15, bevelEnabled: true, bevelSize: .018, bevelThickness: .018, bevelSegments: 2, curveSegments: 14 }); pg.translate(0, 0, -.075); pg.rotateY(-Math.PI / 2);
    for (let i = 0; i < 3; i++) { const a = new THREE.Group(), h = new THREE.Group(), k = new Parts(); a.rotation.y = i * 2.0944; h.position.set(0, -.02, .46); k.put(claws, pg.clone()); k.cyl(claws, .05, .05, .26, 0, 0, 0, { rz: Math.PI / 2 }); k.box(claws, .2, .16, .05, 0, -1.32, .26, { rx: .8 }); k.done(h); a.add(h); head.add(a); prongs.push(h); } } M.add(head);
  await breathe(); const stick = new THREE.Group(); { const p = new Parts(); p.cyl(steel, .06, .09, 1.5, 0, .75, 0); p.ball(red, .3, 0, 1.6, 0, 1, 1, 1, 24); p.done(stick); } stick.position.set(-2.4, Y0 - .28, .66); stick.scale.setScalar(.7); M.add(stick);
  await breathe(); const button = new THREE.Mesh(new THREE.CylinderGeometry(.24, .26, .16, 28), new THREE.MeshStandardMaterial({ color: '#9c2a20', roughness: .4, emissive: '#ff3a22', emissiveIntensity: .25 })); button.position.set(-1.2, Y0 - .2, .68); button.rotation.x = .16; M.add(button);

  await breathe(); claws.color.set('#161a1c');
  await breathe(); head.scale.setScalar(1.18);
  await breathe(); const rivets=new Parts();
  await breathe(); for(let i=0;i<8;i++)rivets.ball(brass,.054,.375*Math.sin(i*.785),.43,.375*Math.cos(i*.785),1,1,1,8);
  await breathe(); rivets.done(head,{cast:false});
  await breathe(); const band = new THREE.Mesh(new THREE.CylinderGeometry(.398,.408,.105,32), kit.glow('#ff601b', 3.6));
  await breathe(); band.position.y = .17; head.add(band);
  /* words on the machine */
  const name = await hang(kit, 'claw', { h: 2.35, k: 1.25 }); name.position.set(.1, Y1 + 2.4, -.55); M.add(name);
  await breathe(); const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.075, 10, 8), kit.glow('#ffffff', 1), 60); { const w = name.w / 2 + .26, h = 1.36; let i = 0; for (let k = 0; k < 22; k++) for (const s of [-1, 1]) bulbs.setMatrixAt(i++, T.makeTranslation(-w + k * w * 2 / 21, Y1 + 2.45 + s * h, -.5)); for (let k = 0; k < 8; k++) for (const s of [-1, 1]) bulbs.setMatrixAt(i++, T.makeTranslation(s * w, Y1 + 2.45 - h + (k + .5) * h / 4, -.5)); const w0 = new THREE.Color(ICE).lerp(new THREE.Color('#fff'), .5); for (let k = 0; k < 60; k++) bulbs.setColorAt(k, w0.clone().multiplyScalar(r() < .45 ? .03 : 1.4 + r() * 1.8)); M.add(bulbs); }

  /* the glass, with frost creeping in from its edges */
  const frost = paper(1024, 512, (c, w, h) => { const im = c.createImageData(w, h), sm = vnoise; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const e = Math.min(x, w - x, (h - y) * .72, y * 1.6) / 90, f = sm(x / 60, y / 60) * .6 + sm(x / 14 + y / 30, y / 14 - x / 30) * .3 + sm(x / 3.2, y / 3.2) * .22, a = clamp((f - e * .72 - .02) * 1.9) * .46 + .012 * sm(x / 90 + y / 40, y / 200), i = (y * w + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = a * 255; } c.putImageData(im, 0, 0); const cr = rng(5); for (const [ox, oy, n, len] of [[966, 96, 13, 13], [196, 330, 9, 12]]) for (let k = 0; k < n; k++) { let x = ox, y = oy, a = k / n * 6.28 + cr() * .4; c.beginPath(); c.moveTo(x, y); for (let q = 0; q < len * (.3 + cr() * .9); q++) { a += (cr() - .5) * .8; x += Math.cos(a) * 13; y += Math.sin(a) * 13; c.lineTo(x, y); } c.strokeStyle = `rgba(225,246,255,${.25 + cr() * .3})`; c.lineWidth = .5 + cr() * .7; c.stroke(); } });
  await breathe(); const pane = new THREE.Mesh(new THREE.PlaneGeometry(W - .5, Y1 - Y0), kit.glass({ opacity: .07, color: '#9fd4e8', envMapIntensity: .7 })); pane.material.specularIntensity = .15; pane.position.set(0, (Y0 + Y1) / 2, -.03); const rime = new THREE.Mesh(new THREE.PlaneGeometry(W - .5, Y1 - Y0), new THREE.MeshStandardMaterial({ map: frost, transparent: true, depthWrite: false, color: '#bfe6f7', roughness: 1, emissive: '#6fb6d4', emissiveIntensity: .03 })); rime.position.copy(pane.position).setZ(-.01); M.add(pane, rime); { const k = new Parts(); for (const [x, y, a, l] of [[5.55, 11.0, .7, 1.3], [5.7, 10.9, -.8, 1.4], [5.4, 9.95, .15, .9]]) k.box(tapeM, l, .16, .012, x, y, .0, { rz: a, r: 0 }); k.done(M); }

  await breathe(); pane.material.opacity=.014;
  await breathe(); rime.material.opacity=.7;
  await breathe(); coinFace.color.set('#df9950'); coinFace.emissive.set('#4d2004');
  await breathe(); for (const coin of coins) coin.home.y+=.26;
  /* the screen on the front */
  const state = { back: 0, note: 'Press to drop', film: null };
  await breathe(); const front = kit.screen(4.4, 2.475, (c, w, h) => {
    c.fillStyle = '#04141c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8fdcff'; c.globalAlpha = .5; c.lineWidth = 3; c.strokeRect(22, 22, w - 44, h - 44); c.globalAlpha = 1; c.fillStyle = '#dff4ff'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; const gap = PRICE.old - PRICE.new, left = Math.max(0, gap - state.back);
    c.font = '600 46px "CMU Bright"'; c.fillText(left > .01 ? 'Charged extra for staying' : 'The two prices match', 62, 110); c.font = '700 214px "CMU Serif"'; c.fillText(euro(left), 52, 316); c.font = '600 40px "CMU Bright"'; c.fillStyle = '#8fdcff'; c.fillText(`a month. ${euro(state.back)} handed back so far.`, 62, 392); for (let i = 0; i < PRICE.coins; i++) { c.beginPath(); c.arc(88 + i * 70, 466, 25, 0, 7); c.fillStyle = i < state.back / PRICE.coin - .01 ? '#c99a44' : '#12303f'; c.fill(); } c.textAlign = 'right'; c.fillStyle = '#7fa6b6'; c.font = '600 30px "CMU Bright"'; c.fillText('example prices', w - 62, 478); c.fillStyle = 'rgba(0,4,8,.9)'; for (const [x, k] of [[704, 5], [716, 2], [721, 3], [902, 2]]) c.fillRect(x, 0, k, h); c.fillStyle = 'rgba(180,230,250,.10)'; c.fillRect(0, h * .62, w, 20); const g = c.createRadialGradient(w, 0, 10, w, 0, 330); g.addColorStop(0, 'rgba(96,60,22,.75)'); g.addColorStop(1, 'rgba(96,60,22,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  }, { px: 1024, k: 1.35 }); front.position.set(2.4, 1.72, .185); M.add(front);

  /* light */
  const key = kit.spot('#bfe9ff', 1050, at(1.6, Y1 - .6, .9).toArray(), [1.0, 0, 1.4], { shadow: true, angle: .40, soft: 1 }); key.light.shadow.camera.near = 1.5; key.light.shadow.camera.far = 60; scene.add(key);
  await breathe(); const inside = new THREE.PointLight(ICE, 30, 16, 1.6); inside.position.set(0, Y1 - 1.6, -2.2); M.add(inside); const inside2 = new THREE.PointLight('#dff4ff', 9, 14, 1.6); inside2.position.set(.6, Y0 + 5.2, -.9); M.add(inside2);
  await breathe(); const spill = new THREE.PointLight(ICE, 120, 34, 1.5); spill.position.copy(at(0, 8.5, 4)); scene.add(spill); const wash = kit.spot(ICE, 190, at(0, 7.4, 9).toArray(), at(0, 5, 0).toArray(), { angle: .95, soft: 1 }); scene.add(wash); const moon = kit.spot('#7fb8d8', 9, [-4.5, 6, 6], [.6, 0, .4], { angle: .7, soft: 1 }); scene.add(moon); const door = new THREE.PointLight('#e9f8ff', 6, 5, 2); door.position.copy(at(5.35, 2.6, .5)); scene.add(door);
  /* near the lens: what people left behind while they queued */
  const N = new Parts(), can = kit.mat('paint', { color: '#33515e' }), DX = .82, DZ = 1.7;
  await breathe(); N.within(3.35, .06, -.5, -.5, () => { for (const x of [-.62, .62]) { N.box(black, .07, .44, .42, x, .22, 0); N.box(black, .07, .52, .06, x, .66, -.2, { rx: -.18 }); } for (const i of [0, 1, 3]) N.box(board, 1.5, .035, .095, 0, .455, -.15 + i * .11, { r: .008, ry: (i - 1) * .006 }); N.box(pale, .8, .012, .2, .3, .478, .08, { r: .004, ry: .06 }); for (let i = 0; i < 3; i++) N.box(board, 1.5, .09, .03, 0, .62 + i * .12, -.215 - i * .02, { r: .008, rx: -.18 }); });
  await breathe(); N.within(3.35, .06, -.5, -.5, () => { const c = (w, d, x, y, z, h) => { const g = new RoundedBoxGeometry(w, h * 2, d, 3, h * .9), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.max(p.getY(i), 0) * (1 + .4 * n2(p.getX(i) * 5, p.getZ(i) * 5))); g.computeVertexNormals(); N.put(snow, g, x, y, z); }; c(.85, .40, .28, .47, 0, .07); c(1.5, .07, 0, .91, -.265, .045); N.cyl(can, .045, .045, .24, -.42, .59, .02); N.cyl(steel, .036, .036, .05, -.42, .735, .02); N.ball(wool, .055, -.25, .49, .06, 1.6, .5, 1); N.ball(wool, .02, -.17, .49, .12, 2.2, .7, 1); });
  /* The phone line has come apart. Our end is frozen into the ice; the machine's end has been tied to a ski pole so nobody trips on it. */
  const strap = kit.mat('fabric', { color: '#8c3f35' }), POLE = V(1.50, 0, 1.12), TIE = V(1.41, .80, 1.17), PLUG = V(1.235, 1.07, 1.27), ROOT = V(.66, -.02, 1.80);
  await breathe(); N.cyl(steel, .011, .014, 1.36, 1.44, .62, 1.15, { rz: .075, rx: -.02, n: 12 }); N.cyl(rubber, .019, .017, .15, 1.382, 1.235, 1.142, { rz: .075, n: 14 }); N.put(rubber, new THREE.TorusGeometry(.055, .007, 6, 20), 1.476, .16, 1.153, Math.PI / 2 - .2, 0, .1); for (let i = 0; i < 4; i++) N.box(rubber, .11, .006, .012, 1.476, .16, 1.153, { ry: i * .785, rz: .1 });
  await breathe(); N.tube(strap, [[1.372, 1.29, 1.14], [1.33, 1.2, 1.17], [1.35, 1.08, 1.19], [1.40, 1.17, 1.16], [1.38, 1.28, 1.14]], .008, { seg: 24, n: 6 }); for (let i = 0; i < 5; i++) N.put(strap, new THREE.TorusGeometry(.027, .009, 7, 18), 1.417 + (i % 2) * .004, .895 + i * .014, 1.152, Math.PI / 2 + (i - 2) * .16, .1 * i, 0); N.tube(strap, [[1.43, .93, 1.17], [1.47, .86, 1.20], [1.455, .76, 1.215], [1.49, .69, 1.21]], .007, { seg: 16, n: 5 });
  // ours: out of the ice and up to the pole. Dot is climbing it.
  await breathe(); const lead = new THREE.CatmullRomCurve3([V(.42, -.05, 2.02), ROOT, V(.78, .17, 1.68), V(.98, .44, 1.48), V(1.2, .68, 1.3), TIE]); N.tube(rubber, lead, .0125, { seg: 60, n: 9 });
  // theirs: over the pole, hanging, with its plug held out
  await breathe(); N.tube(rubber, [[PLUG.x + .062, PLUG.y + .075, PLUG.z - .03], [1.325, 1.20, 1.21], [1.385, 1.305, 1.15], [1.45, 1.22, 1.08], [1.53, .86, .92], [1.66, .30, .2], [1.60, .035, -.5], [.95, .03, -1.5], [-.15, .03, -2.5], [-.35, .035, -4.2], [.9, .04, -5.9], [1.3, .05, -8.4], at(-3.3, .06, 1.6).toArray(), at(-3.25, .5, .16).toArray()], .0135, { seg: 260, n: 9 });
  await breathe(); { const d = V(-.62, -.74, .27).normalize(), g = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d), put = (m, r0, r1, l, k) => { const c = new THREE.CylinderGeometry(r0, r1, l, 20).applyQuaternion(g); N.put(m, c, PLUG.x + d.x * k, PLUG.y + d.y * k, PLUG.z + d.z * k); }; put(rubber, .030, .022, .09, -.055); put(steel, .031, .031, .018, 0); put(rubber, .024, .028, .03, .02); put(brass, .012, .012, .07, .062); put(rubber, .0125, .0125, .008, .058); put(brass, .0095, .012, .02, .104); for (let i = 0; i < 4; i++) put(rubber, .019, .019, .007, -.108 - i * .013); }
  // what the frost did to the line: a skin of ice and a few drips
   for (let i = 0; i < 9; i++) { const k = .52 + i * .05, q = lead.getPointAt(k), l = .02 + r() * .055; N.put(icy, new THREE.ConeGeometry(.006, l, 6).translate(0, -l / 2, 0), q.x, q.y - .009, q.z); }
  await breathe(); N.done(scene, { cast: false });
  await breathe(); const line = [ROOT, ...[.3, .5, .7].map(k => lead.getPointAt(k)), PLUG.clone().add(V(-.07, -.08, .03)), PLUG, V(1.325, 1.20, 1.21), V(1.385, 1.305, 1.15), V(1.45, 1.22, 1.08), V(1.53, .86, .92), V(1.66, .30, .2), V(1.60, .035, -.5), V(.95, .03, -1.5), V(-.15, .03, -2.5), V(-.35, .035, -4.2), V(.9, .04, -5.9), V(1.3, .05, -8.4), at(-3.3, .06, 1.6)];
  await breathe(); const pulse = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line, false, 'catmullrom'), 248, .017, 6), kit.glow('#90eaff', 3));
  await breathe(); pulse.visible = false; scene.add(pulse); const spark = new THREE.PointLight('#a8ecff', .5, 1.6, 2); spark.position.copy(PLUG).add(V(-.10, -.08, .08)); scene.add(spark); const pip = new THREE.Mesh(new THREE.SphereGeometry(.007, 10, 8), kit.glow('#9fe9ff', 14)); pip.position.copy(PLUG).add(V(.03, .032, .012)); scene.add(pip);

  /* frost on the ice, except where the line was dragged */
  const FX = [-7, 11], FZ = [-13, 6.2], groove = [[.8, 1.6], [1.68, .4], [1.60, -.5], [.95, -1.5], [-.15, -2.5], [-.35, -4.2], [.9, -5.9], [1.3, -8.4], [.54, -10.7]];
  await breathe(); const rimeT = paper(1536, 1638, (c, w, h) => {
    const X = x => (x - FX[0]) / (FX[1] - FX[0]) * w, Z = z => (z - FZ[0]) / (FZ[1] - FZ[0]) * h, g = rng(8), S = w / (FX[1] - FX[0]);
    const tile = document.createElement('canvas'); tile.width = tile.height = 256; const tc = tile.getContext('2d'), im = tc.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const x = i % 256, y = i >> 8, v = vnoise(x / 32 % 8, y / 32 % 8) * .5 + vnoise(x / 8, y / 8) * .3 + vnoise(x / 2, y / 2) * .3; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = clamp((v - .28) * 1.5) * 255; } tc.putImageData(im, 0, 0);
    for (const [k, a] of [[3.1, .62], [.9, .55], [.31, .45]]) { c.save(); c.globalAlpha = a; c.scale(k, k); c.rotate(k); c.fillStyle = c.createPattern(tile, 'repeat'); c.fillRect(-w * 3 / k, -h * 3 / k, w * 7 / k, h * 7 / k); c.restore(); }
    c.lineCap = 'round'; for (let i = 0; i < 260; i++) { let x = g() * w, y = g() * h, a = g() * 6.28; for (let b = 0; b < 5; b++) { let p = x, q = y, t = a + (b - 2) * .5; c.beginPath(); c.moveTo(p, q); for (let j = 0; j < 7; j++) { t += (g() - .5) * .5; p += Math.cos(t) * 9; q += Math.sin(t) * 9; c.lineTo(p, q); } c.strokeStyle = `rgba(255,255,255,${.10 + g() * .22})`; c.lineWidth = .5 + g() * 1.1; c.stroke(); } }
    // blown bare in patches, and scraped to black glass along the line
    c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 26; i++) { const x = g() * w, y = g() * h, R = 30 + g() * 120, q = c.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(0,0,0,${.3 + g() * .5})`); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(x - R, y - R, R * 2, R * 2); }
    const run = (o, lw, al) => { c.beginPath(); groove.forEach(([x, z], i) => i ? c.quadraticCurveTo(X(groove[i - 1][0]) + o, Z(groove[i - 1][1]), (X(groove[i - 1][0]) + X(x)) / 2 + o, (Z(groove[i - 1][1]) + Z(z)) / 2) : c.moveTo(X(x) + o, Z(z))); c.lineTo(X(.54) + o, Z(-10.7)); c.strokeStyle = `rgba(4,16,22,${al})`; c.lineWidth = lw; c.stroke(); };
    for (let i = 0; i < 9; i++) run((g() - .5) * .5 * S, .05 * S + g() * .12 * S, .55); run(0, .62 * S, 1); { const x = X(.78), y = Z(1.68), q = c.createRadialGradient(x, y, .2 * S, x, y, .95 * S); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(.55, 'rgba(0,0,0,.9)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(0, y - S, w, S * 2); run(0, .3 * S, 1); c.globalCompositeOperation = 'source-over'; const b = c.createRadialGradient(x, y, .15 * S, x, y, .6 * S); b.addColorStop(0, 'rgba(4,16,22,.9)'); b.addColorStop(1, 'rgba(4,16,22,0)'); c.fillStyle = b; c.fillRect(x - S, y - S, S * 2, S * 2); for (const [q, a] of [[.56, .22], [.42, .4], [.28, .5]]) run(0, q * S, a); }
    // the ice cracked round Dot when it froze in and pulled
    c.globalCompositeOperation = 'source-over'; { const cx = X(.68), cz = Z(1.80); for (let i = 0; i < 15; i++) { let a = i / 15 * 6.28 + g() * .3, x = cx + Math.cos(a) * .27 * S, y = cz + Math.sin(a) * .2 * S; const n = 5 + g() * 10; for (let j = 0; j < n; j++) { const X2 = x + Math.cos(a) * .055 * S, Y2 = y + Math.sin(a) * .055 * S; c.beginPath(); c.moveTo(x, y); c.lineTo(X2, Y2); c.strokeStyle = `rgba(240,250,255,${.9 * (1 - j / n)})`; c.lineWidth = 2.2 * (1 - j / n) + .4; c.stroke(); if (g() < .3) { const b = a + (g() < .5 ? 1 : -1) * (.6 + g() * .5); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(b) * .09 * S, y + Math.sin(b) * .09 * S); c.lineWidth = .8; c.stroke(); } x = X2; y = Y2; a += (g() - .5) * .7; } } for (let i = 0; i < 90; i++) { const a = g() * 6.28, d = .24 + g() * .10; c.fillStyle = `rgba(255,255,255,${.3 + g() * .6})`; c.beginPath(); c.arc(cx + Math.cos(a) * d * 1.25 * S, cz + Math.sin(a) * d * S, .8 + g() * 2.4, 0, 7); c.fill(); } }
    for (const o of [-.33, .34]) for (let i = 0; i < 1500; i++) { const k = g() * (groove.length - 1), j = k | 0, f = k - j, x = lerp(groove[j][0], groove[j + 1][0], f) + o + (g() - .5) * .12, z = lerp(groove[j][1], groove[j + 1][1], f); c.fillStyle = `rgba(255,255,255,${.3 + g() * .5})`; c.beginPath(); c.arc(X(x), Z(z), .6 + g() * 2.2, 0, 7); c.fill(); }
  });
  await breathe(); const rimeM = new THREE.Mesh(new THREE.PlaneGeometry(FX[1] - FX[0], FZ[1] - FZ[0]).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: rimeT, transparent: true, depthWrite: false, color: '#8db1c2', roughness: .95, polygonOffset: true, polygonOffsetFactor: -1, opacity: .95 })); rimeM.position.set((FX[0] + FX[1]) / 2, .004, (FZ[0] + FZ[1]) / 2); rimeM.receiveShadow = true; scene.add(rimeM);
  await breathe(); const bits = kit.litter(9, 14, 34, { seed: 5, keep: (x, z) => z < 1.5 && height(x + 1.6, z - 5) < -.02 }); bits.position.set(1.6, .004, -5); scene.add(bits);
  await breathe(); const flakes = snowfall(phone ? 1200 : 3200, [20, 13, 24]); scene.add(flakes); const breath = kit.mist(9, [12, 3, 14], { color: '#8fc8e0', k: .6, opacity: .05, size: 5, seed: 4 }); breath.position.set(3, .2, -11); scene.add(breath);
  // traffic crossing behind the machine
  await breathe(); const lights=mergeGeometries([-1,1].map(s=>new THREE.SphereGeometry(.14,7,5).translate(s*.56,0,0)));
  await breathe(); const cars = new THREE.InstancedMesh(lights, kit.glow('#ffffff', 1), 14);
  await breathe(); for (let i = 0; i < 14; i++) cars.setColorAt(i, new THREE.Color(i % 2 ? '#ff5a3a' : '#cfeeff').multiplyScalar(i % 2 ? 1.6 : 2.4));
  await breathe(); cars.frustumCulled = false; scene.add(cars);

  /* the claw's own mind: a hanging weight on a moving trolley */
  const C = { x: -1, tx: -1, vx: 0, y: 2.0, ty: 2.0, sx: 0, svx: 0, sz: 0, svz: 0, open: 1, topen: 1, phase: 'roam', wait: 1, held: null, by: 'machine', age: 0, sick: 0 }; const HIGH = .86, LOW = 2.75, top = () => C.by === 'machine' ? LOW : HIGH, HOME = -4.55, _v = V(0, 0, 0), up = V(0, 1, 0), dir = V(0, 0, 0), _d = V(0, 0, 0), q = new THREE.Quaternion();
  await breathe(); const paint = () => { phones[1].price = PRICE.old - state.back; phones[1].face.paint(0); front.paint(0); }; const reset = () => { state.back = 0; coins.forEach(c => { c.gone = false; c.fall = null; c.position.copy(c.home); c.rotation.set(Math.PI / 2 - .25, c.tilt, 0, 'YXZ'); }); paint(); }; reset();
  await breathe(); const depth = x => YR - (heap(clamp(x, -5.6, 5.6), LANE) + 2.12);
  await breathe(); const drop = by => { if (C.phase !== 'roam') return false; C.by = by; C.phase = 'down'; audio.play('stretch', { k: .4 }); return true; };
  await breathe(); const works = dt => {
    if (C.pending && Math.abs(C.x - C.tx) < .12 && Math.abs(C.vx) < .42) { C.pending = false; drop('you'); }
    const pull = C.phase === 'lift' || C.phase === 'carry' || C.phase === 'down' ? 1 : .35, sick = C.sick = Math.max(0, Math.sin(C.age * 2.3) * .6 + Math.sin(C.age * 5.1 + 1) * .5) * pull; C.age += dt; const drag = 1 - .72 * Math.min(1, sick);
    const steer = C.phase === 'roam' || C.phase === 'carry'; const want = C.phase === 'carry' ? HOME : clamp(C.tx, -5.1, 5.1), a = clamp((want - C.x) * 9 - C.vx * 5.4, -9, 9) * (steer ? 1 : 0) - (steer ? 0 : C.vx * 6); C.vx = clamp(C.vx + a * dt, -3.4, 3.4); C.x += C.vx * dt * (C.by === 'you' && C.phase === 'roam' ? 1 : drag);
    const L = Math.max(C.y, .8), g = 9.8 / L; C.svx += (-g * C.sx - a / L * .55 - C.svx * .75) * dt; C.sx = clamp(C.sx + C.svx * dt, -.5, .5); C.svz += (-g * C.sz - C.svz * .8 + (calm ? 0 : Math.sin(C.x * 3) * .02)) * dt; C.sz += C.svz * dt; C.wait -= dt; const near = coins.find(c => !c.gone && c !== C.held && Math.abs(c.home.x - C.x) < .55);
    if (C.phase === 'roam') { C.ty = top(); C.topen = 1; if (C.by === 'machine' && C.wait < 0 && Math.abs(want - C.x) < .05 && Math.abs(C.sx) < .05) drop('machine'); }
    else if (C.phase === 'down') { C.ty = depth(C.x); if (C.ty - C.y < .06) { C.phase = 'shut'; C.wait = .75; C.topen = near ? .30 : .02; } }
    else if (C.phase === 'shut') { if (C.wait < 0) { if (near) { C.held = near; audio.play('clink'); } C.phase = 'lift'; } } else if (C.phase === 'lift') { C.ty = top(); if (C.y - top() < .06) C.phase = C.held ? 'carry' : 'roam', C.wait = .8, C.topen = C.held ? .30 : 1; }
    else if (C.phase === 'carry') { if (Math.abs(C.x - HOME) < .08 && Math.abs(C.vx) < .3) { C.phase = 'give'; C.wait = .5; } } else if (C.phase === 'give') { if (C.wait < 0 && C.held) { const c = C.held; C.held = null; C.topen = 1; c.gone = true; c.fall = { t: 0, y: c.position.y, x: c.position.x }; audio.play('coin'); C.wait = .9; } else if (C.wait < 0) { C.phase = 'roam'; C.wait = 1.2; } }
    C.y += clamp((C.ty - C.y) * 7, -2.7 * drag, 3.4) * dt; C.open = damp(C.open, C.topen, 7, dt);
    for (const c of coins) if (c.fall) { const f = c.fall; f.t += dt; const t = f.t; if (t < 1.0) { c.position.set(f.x, Math.max(f.y - 7 * t * t, Y0 - .3), -1.6); c.rotation.x += dt * 5; c.visible = c.position.y > Y0 + .1; } else { const k = clamp((t - 1.15) / .8), n = coins.filter(o => o.fall && o.fall.slot != null && o !== c).length; if (f.slot == null) { f.slot = n; state.back = Math.min(PRICE.old - PRICE.new, state.back + PRICE.coin); paint(); audio.note(4 - f.slot); C.paid = 1; dot.jiggle(.35); } c.visible = t > 1.15; c.position.set(-4.5 + (f.slot - 2) * .36, lerp(1.3, .52 + (f.slot % 2) * .10, k * k), lerp(.1, .95 + (f.slot % 3) * .14, ease(k))); c.rotation.set(lerp(1.2, .1 + f.slot * .05, k), f.slot, 0, 'YXZ'); } }
    if (state.back >= PRICE.old - PRICE.new - .01) { C.done = (C.done || 0) + dt; if (C.done > 9) { C.done = 0; reset(); } }
  };
  await breathe(); const pose = () => { const j = calm ? 0 : C.sick * .012; trolley.position.set(C.x, Math.sin(C.age * 97) * j, Math.sin(C.age * 71) * j); fume.children.forEach(f => f.material.opacity = .03 + C.sick * .13); drum.rotation.y = C.y * 5; fest.forEach((f, i) => { const a = -W / 2 + 1.4, b = C.x - .6, s = (b - a) / 6; f.position.set(a + s * (i + .5), -.18, .62); f.scale.set(Math.max(s / .6, .15), clamp(1.5 - s * .55, .4, 1.6), 1); f.updateMatrix(); festI.setMatrixAt(i, f.matrix); }); festI.instanceMatrix.needsUpdate = true;
    dir.set(Math.sin(C.sx), -Math.cos(C.sx) * Math.cos(C.sz), Math.sin(C.sz)); _v.set(C.x, YR + .1, LANE); cable.position.copy(_v); coil.position.copy(_v); q.setFromUnitVectors(up, _d.copy(dir).negate()); cable.quaternion.copy(q); coil.quaternion.copy(q); cable.scale.set(1, C.y, 1); coil.scale.set(1, C.y - .6, 1); head.position.copy(_v).addScaledVector(dir, C.y + .7); head.quaternion.copy(q); const o = lerp(.18, -.62, C.open); prongs.forEach(p => p.rotation.x = o);
    if (C.held) { C.held.position.copy(head.position).addScaledVector(dir, 1.02); C.held.rotation.set(Math.PI / 2 - .1, C.x * .25, C.sx, 'YXZ'); } coins.forEach((c, i) => { c.scale.setScalar(c.visible ? 1 : .0001); c.updateMatrix(); coinI.setMatrixAt(i, c.matrix); }); coinI.instanceMatrix.needsUpdate = true; stick.rotation.set(.16, 0, clamp(-C.vx * .13, -.4, .4)); button.position.y = Y0 - .2 - (C.phase === 'down' ? .07 : 0); };

  await breathe(); const box = new THREE.Mesh(new THREE.PlaneGeometry(W, Y1 - Y0), new THREE.MeshBasicMaterial({ visible: false })); box.position.set(0, (Y0 + Y1) / 2, 0); M.add(box);
  await breathe(); const target=new THREE.Mesh(new THREE.TorusGeometry(.53,.047,8,48),kit.glow('#ff9728',2));
  await breathe(); target.visible=false; M.add(target);
  await breathe(); const aim = () => {
    if (C.pending || C.phase !== 'roam') return false;
    const h = ctx.app.hit(box); if (!h) return false;
    M.worldToLocal(_v.copy(h.point)); M.worldToLocal(_d.copy(ctx.camera.position)); C.tx = clamp(_v.x + (_v.x - _d.x) * Math.abs(LANE) / Math.max(1, _d.z), -5.1, 5.1);
    C.by = 'you'; C.idle = 0; return true;
  };
  await breathe(); const api = { C, state, coins, drop: () => { if (C.phase === 'roam') C.pending = true; }, aim, front, phones, euro, PRICE, heap, line, pulse, plug: PLUG, tip: null, machine: M, LANE,
    reset() {
      Object.assign(C, { held: null, pending: false, done: 0, phase: 'roam', wait: 1, tx: -2.4, x: -2.4, vx: 0, y: HIGH, sx: 0, svx: 0, park:0 });
      coins.forEach(c => c.visible = true); reset();
    } };
  await breathe(); const focusGame = { pos: at(0, 7.7, 17.5), look: at(0, 7.7, 0), fov: 37, phoneFov: 68 }, demo = clawGame(ctx, api);
  // seen from the street, the claw hangs in the lit gap between the two prices
  await breathe(); const eye = M.worldToLocal(EYE.clone()), through = (x, z, to) => x + (x - eye.x) / (eye.z - z) * (z - to), GAP = through(3.12, -5.7, LANE); tubes.position.set(3.7, Y0 + 4.4, -D + .34);
  // Dot: frozen in at the bottom, climbing at the top. Built along the lead, in Dot's own units.
  await breathe(); const SZ = .42, W3 = (x, y, z) => [(x - ROOT.x) / SZ, y / SZ, (z - ROOT.z) / SZ], on = (k, y = 0) => { const q = lead.getPointAt(k); return W3(q.x, q.y + y, q.z); }, limb = (a, r0, b, r1) => [...a, r0, ...b, r1], tip = W3(PLUG.x - .102, PLUG.y - .132, PLUG.z + .046), sh = on(.60, .01), md = [lerp(sh[0], tip[0], .5) - .03, lerp(sh[1], tip[1], .5) + .02, lerp(sh[2], tip[2], .5)];
  await breathe(); api.tip = tip; const climb = { melt: .2, slabs: [[.0, -.02, .02, .70, .10, .50, 0, 1], [-.42, -.01, .18, .36, .05, .26, 0, 1]], limbs: [
    limb([-.10, .02, .04], .27, on(.15), .19), limb(on(.15), .18, on(.28), .10),                                     // the half that froze in
    limb(on(.28), .095, on(.36, -.02), .15), limb(on(.38, -.05), .22, on(.46, -.07), .255), limb(on(.46, -.06), .23, on(.56, -.01), .12),   // the half that is climbing, its belly slung under the line
    limb(on(.43, -.13), .12, on(.43, -.21), .035), limb(on(.43, -.21), .034, on(.43, -.27), .014), limb(on(.43, -.295), .034, on(.43, -.302), .038),  // a drip
    limb(sh, .105, md, .052), limb(md, .050, tip, .021), limb(tip, .024, tip, .024),                                  // one thin arm, nearly at the plug
    limb(on(.58), .08, on(.70), .045), limb(on(.70), .043, on(.80), .014),                                            // the rest of it, still on the line
    limb([.30, .01, -.18], .06, [.72, .0, -.34], .02), limb([-.55, .0, .30], .05, [-.86, .0, .42], .018)] };
  await breathe(); let beat = false; const view = { scene, api, camera: { pos: EYE, look: V(.10, 2.10, -2), fov: 57, phoneFov: 74, sway: .03 }, dot: { at: ROOT.clone().setY(0), size: SZ, shape: climb, turn: 0, look: null, floor: 0 }, bed: 'wind', exposure: 1.7, bloom: .30,
    demo: { object: [box, front], label: 'Work the claw', focus: focusGame, ...demo },
    enter() {
      api.reset(); pulse.visible=false; dot.glow = .04; C.by = 'machine';
      C.x = GAP; C.tx = GAP; C.y = LOW; C.open = C.topen = .12; C.wait = 5; C.park = 5; spark.intensity = .5;
      phones[1].ring = false; phones[1].face.paint(0);
      if (!calm) setTimeout(() => import('../ways/signs.js').then(m => m.prepare?.(ctx)).catch(() => { }), 2600);
    },
    leave() { C.by = 'machine'; }, click() { if (ctx.app.hit(box)) drop('you'); },
    update(t, dt) {
      dt = Math.min(dt, .04); key.light.shadow.autoUpdate = false; key.light.shadow.needsUpdate = (beat = !beat); flakes.update(t); breath.update(t); fume.update(t); name.update(t, calm); gig.update(t, calm);
      if (C.park > 0 && C.by === 'machine') { C.park -= dt; C.sx = calm ? 0 : Math.sin(t * 1.7) * .035; C.svx = 0; C.sick = calm ? 0 : Math.max(0, Math.sin(t * 2.3) * Math.sin(t * 5.1)) * .4; }
      else works(dt);
      pip.material.color.set('#9fe9ff').multiplyScalar(calm ? 9 : 9 + 5 * Math.sin(t * 2.4));
      pose(); C.idle = (C.idle || 0) + dt;
      target.visible=C.by==='you'&&C.phase==='roam'&&ctx.app.demoOpen;
      if(target.visible){
        target.position.set(C.tx,heap(C.tx,LANE)+.58,LANE+.3);
        const aligned=coins.some(c=>!c.gone&&Math.abs(c.home.x-C.tx)<.55);
        target.material.color.set(aligned?'#ff6410':'#174268').multiplyScalar(1.9);
      }
      if (C.idle > 5 && !ctx.app.demoOpen) C.by = 'machine'; if (C.by === 'machine' && C.phase === 'roam') { const c = coins.find(c => !c.gone); if (c && Math.abs(C.tx - c.home.x) > .01) { C.tx = c.home.x; C.wait = 1.6; } if (!c) { C.tx = 0; C.wait = 2; } }
      for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, X = ((i * 17.3 + t * (6 + i % 3)) % 120 - 60) * s; cars.setMatrixAt(i, T.makeTranslation(X, 24 + (i % 4) * 3.4 + (i % 2) * 9, -62 - (i % 3) * 3)); } cars.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      demo.stop(); name.dispose(); gig.dispose();key.light.shadow.dispose();scene.environment.dispose();
      for(const tex of [hoard,mural,low,lit,frost,rimeT,coinTex,front.material.map,...phones.map(g=>g.face.material.map)])tex.dispose();
    }
  };
  await breathe(); if(phone) {
    view.camera.pos.set(.35,.27,4.6);
    view.camera.look.set(.98,1.9,-2);
    view.camera.sway=.012;
    focusGame.phoneFov=84;
  }
  return view;
}
