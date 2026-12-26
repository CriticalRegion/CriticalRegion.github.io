// What the ball flies past: strings of bulbs and poles close to the lens, two big warm signs, and a bright wet street a long way down.
import * as THREE from 'three';
import { rng } from '../../engine/maths.js';
import { Parts } from '../../places/claw.js';
import { sheet } from '../../places/blocks.js';
import { breathe } from '../../engine/breathe.js';

const C = c => new THREE.Color(c), glowMap = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 2, 64, 64, 63); g.addColorStop(0, '#fff'); g.addColorStop(.35, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };
function streets() {
  const c = document.createElement('canvas'), r = rng(77); c.width = 512; c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#0b1014'; x.fillRect(0, 0, 512, 1024); x.globalCompositeOperation = 'lighter';
  const spot = (X, Y, R, sy, col, a) => { x.save(); x.translate(X, Y); x.scale(1, sy); const g = x.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = a; x.fillStyle = g; x.fillRect(-R, -R, R * 2, R * 2); x.restore(); };
  for (const X of [150, 256, 362]) for (let i = 0; i < 26; i++) spot(X + (r() - .5) * 26, i * 40 + r() * 20, 34 + r() * 26, 1.5, ['#ff9a3c', '#ffb868', '#ff6f2e', '#ffd9a0'][r() * 4 | 0], .75);
  for (let i = 0; i < 60; i++) spot(r() * 512, r() * 1024, 12 + r() * 40, .7 + r() * 2, ['#ff3f7c', '#38d6e6', '#ffb347', '#ff7a2e'][r() * 4 | 0], .5);
  for (let i = 0; i < 150; i++) { const s = r() > .5; spot((s ? 236 : 276) + (r() - .5) * 26 + (r() > .6 ? (r() > .5 ? 106 : -106) : 0), r() * 1024, 4, 1.6, s ? '#ff3a22' : '#fff2d6', 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export async function city(kit, fly) {
  const g = new THREE.Group(), P = new Parts(), r = rng(41), soft = glowMap(), road = streets(), own = [soft, road], v = new THREE.Vector3(), rust = kit.mat('rust', { color: '#7d4a2a' }), wire = kit.mat('rubber', { color: '#15171a' }), bulb = kit.glow('#ffb45e', 7), socket = kit.mat('metal', { color: '#4a4f52' }), bulbs = [];
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 190).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: road, color: C('#ffffff').multiplyScalar(1.5) })); ground.position.set(0, -13.6, -122); g.add(ground);
  const halo = (w, h, x, y, z, c, k, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: soft, color: C(c).multiplyScalar(k), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
  halo(190, 110, 0, -4, -186, '#ff8a42', .50); halo(110, 60, 6, -8, -140, '#ff7a3a', .26);                                      // the city's own light, coming up from below
  // strings of bulbs across the way, just over the lens; and poles, just beside it
  for (const [i, t] of [3.36, 3.52, 3.70, 3.90, 4.10, 4.28, 4.46, 4.62].entries()) {
    fly(t, v); const s = i % 2 ? 1 : -1, y = v.y + 1.75, a = [v.x - 6.5, y + .3, v.z + .4], b = [v.x + 6.5, y + .1, v.z - 1.2]; P.wire(wire, a, b, .62, .012);
    for (let k = 1; k < 16; k++) { const q = k / 16, X = a[0] + 13 * q, Y = a[1] + (b[1] - a[1]) * q - .62 * 2 * q * (1 - q), Z = a[2] + (b[2] - a[2]) * q; bulbs.push([X, Y - .13, Z]); P.cyl(socket, .022, .026, .07, X, Y - .04, Z, { n: 8 }); }
    if (i !== 3) { const X = v.x + s * 2.25; P.cyl(rust, .055, .075, 9, X, v.y - 1.9, v.z - .5, { n: 12 }); P.cyl(socket, .10, .10, .10, X, v.y + 2.62, v.z - .5, { n: 12 }); P.box(kit.glow('#ff3a1c', 9), .13, .16, .13, X, v.y + 2.76, v.z - .5); for (let k = 0; k < 9; k++) P.box(socket, .30, .022, .022, X, v.y - 3.6 + k * .42, v.z - .44); }
    if (i === 1 || i === 4 || i === 6) for (let k = 0; k < 5; k++) { if (k === 2) continue; P.put(kit.mat('fabric', { color: ['#d8cfb8', '#a5402a', '#3f7f88', '#e0a548'][(k + i) % 4], side: THREE.DoubleSide }), sheet(.95, 1.35, k + i * 7, .16), v.x + (k - 2) * 1.75, y - 1.05, v.z - .4, 0, (r() - .5) * .5, 0); }
  }
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(.052, 10, 8), bulb, bulbs.length), m4 = new THREE.Matrix4(); bulbs.forEach((b, i) => lamps.setMatrixAt(i, m4.makeTranslation(...b))); lamps.frustumCulled = false; g.add(lamps); await breathe();
  // the signs. Words the site already has, on proper frames with their feet on something
  const signs = []; for (const [key, h, x, y, z, ry, c] of [['sandchef', 5.0, 15.5, 27.5, -112, -.42, '#ff8a2e'], ['bullet', 3.4, -11.5, 26.6, -126, .40, '#ffc46a']]) {
    const o = kit.signFor(key, { h }), node = o?.isObject3D ? o : o?.group || o?.mesh; await breathe(); if (!node) continue; node.position.set(x, y, z); node.rotation.y = ry; g.add(node); signs.push(o); halo(h * 7, h * 4.4, x, y, z - .8, c, .55, ry);
    P.within(x, y, z, ry, () => { for (let k = -2; k <= 2; k++) { P.box(rust, .16, 14, .16, k * h * .62, -h * .5 - 6.4, -.5); P.box(rust, .12, h * 1.5, .12, k * h * .62, 0, -.55); } for (const Y of [-h * .62, h * .62]) P.box(rust, h * 2.7, .12, .14, 0, Y, -.45); });
  }
  P.done(g); g.update = (t, calm) => { for (const s of signs) s.update?.(t, calm); }; g.free = () => { own.forEach(t => t.dispose()); g.traverse(o => { o.geometry?.dispose(); if (o.material?.isMeshBasicMaterial) o.material.dispose(); }); }; return g;
}
