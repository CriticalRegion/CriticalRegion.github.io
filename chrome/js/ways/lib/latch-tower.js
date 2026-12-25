// The control tower from outside. Its window that faces -z is the window you stand behind in the room, so 0,0,0 is the floor of the room.
import * as THREE from 'three';
import { rng } from '../../engine/maths.js';
import { Parts, paper, hang } from '../../places/claw.js';
import { breathe } from '../../engine/breathe.js';

const { PI, sin, cos } = Math;
export async function controlTower(ctx) {
  const { kit } = ctx, g = new THREE.Group(), p = new Parts(), r = rng(1717);
  const concrete = kit.mat('concrete', { color: '#6a665e', grime: .8, damp: .6 }), dark = kit.mat('paint', { color: '#1d3038', rust: .6, grime: .7 }), steel = kit.mat('metal', { color: '#3d474c', rust: .6 }), yellow = kit.mat('paint', { color: '#c9931d', rust: .6, grime: .7 }), rubber = kit.mat('rubber');
  const warm = kit.glow('#ffc48a', 5), blue = kit.glow('#2f8fe8', 7), red = kit.glow('#ff2a18', 22), white = kit.glow('#e8f6ff', 16);
  // the room behind the glass, painted: ceiling lights, plan chests, screens, two people and a kettle
  const inside = paper(2048, 512, (c, w, h) => {
    const s = c.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#6a5132'); s.addColorStop(.35, '#38474a'); s.addColorStop(1, '#0a161d'); c.fillStyle = s; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) { const x = 60 + i * 230; c.fillStyle = '#fff1d2'; c.fillRect(x, 26, 150, 12); const l = c.createRadialGradient(x + 75, 40, 6, x + 75, 70, 190); l.addColorStop(0, 'rgba(255,214,150,.7)'); l.addColorStop(1, 'rgba(255,190,120,0)'); c.fillStyle = l; c.fillRect(x - 120, 0, 400, 300); }
    for (let i = 0; i < 46; i++) { const x = r() * w, q = 26 + r() * 70, y = 190 + r() * 60; c.fillStyle = `hsl(${190 + r() * 30} 30% ${7 + r() * 9}%)`; c.fillRect(x, y, q, h - y); }
    for (let i = 0; i < 17; i++) { const x = 30 + i * 122 + r() * 30, y = 268 + r() * 40; c.fillStyle = '#071019'; c.fillRect(x - 7, y - 7, 92, 66); c.fillStyle = ['#58b7ff', '#7fe6ff', '#ffb85a'][r() * 3 | 0]; c.fillRect(x, y, 78, 50); c.fillStyle = 'rgba(0,20,40,.55)'; for (let k = 0; k < 6; k++) c.fillRect(x + 6, y + 6 + k * 7, 20 + r() * 46, 3); }
    c.fillStyle = '#05090c'; for (const [x, k] of [[520, 1], [1190, .92], [1640, 1.05]]) { c.beginPath(); c.ellipse(x, 214 * k + 10, 22, 27, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - 56, 420); c.quadraticCurveTo(x - 54, 262, x - 14, 246); c.lineTo(x + 14, 246); c.quadraticCurveTo(x + 54, 262, x + 56, 420); c.fill(); }
    c.fillStyle = '#060d12'; c.fillRect(0, 380, w, 140); for (let i = 0; i < 240; i++) { c.fillStyle = ['#ffb84d', '#54d8ff', '#ff5a3c', '#a9ffd0'][r() * 4 | 0]; c.fillRect(r() * w, 390 + r() * 90, 4, 3); }
  });
  const room = new THREE.MeshBasicMaterial({ map: inside, color: new THREE.Color(1.5, 1.5, 1.5) }), glass = kit.glass({ opacity: .20, color: '#7fb6c6', roughness: .05 });
  const X = 4.7, Z0 = -1.78, Z1 = 6.6, cz = (Z0 + Z1) / 2, dz = (Z1 - Z0) / 2;
  // four faces, each leaning out at the top like every tower that has to look down
  const faces = [[0, cz - dz, PI, X], [X, cz, PI / 2, dz], [0, cz + dz, 0, X], [-X, cz, -PI / 2, dz]]; let u = 0;
  for (const [x, z, ry, half] of faces) { await breathe(); p.within(x, 0, z, ry, () => {
    p.box(dark, half * 2 + .5, 1.15, .34, 0, .38, .02, { r: .03 }); p.box(yellow, half * 2 + .56, .16, .40, 0, 1.0, .04, { r: .02 }); p.box(steel, half * 2 + .7, .07, .62, 0, 1.12, .10, { r: .01 });
    p.box(dark, half * 2 + 1.3, .55, .5, 0, 3.32, .42, { r: .03 }); p.box(yellow, half * 2 + 1.36, .10, .54, 0, 3.1, .43, { r: .02 });
    const n = Math.round(half * 2 / 1.55), w = half * 2 / n; for (let i = 0; i <= n; i++) { const q = -half + i * w; p.box(steel, .1, 2.12, .16, q * 1.035, 2.1, .2, { rx: .17, r: .01 }); for (let b = 0; b < 5; b++) p.cyl(steel, .018, .018, .03, q * 1.035, 1.35 + b * .38, .16 + b * .066, { rx: PI / 2, n: 6 }); }
    p.quad(glass, half * 2, 2.05, 0, 2.1, .16, [0, 0, 1, 1], { rx: .17 }); p.quad(room, half * 2, 2.0, 0, 2.1, -.62, [u, 0, u + half / 20, 1]); u += half / 20;
    p.box(warm, half * 2 - .3, .05, .1, 0, 3.04, -.1, { r: 0 });
    // the walk outside, its rail, its cables and its lamps
    p.box(steel, half * 2 + 2.4, .06, 1.1, 0, -.18, .72, { r: 0 }); for (let i = 0; i <= 12; i++) p.box(steel, .035, 1.0, .035, -half - 1.1 + i * (half * 2 + 2.2) / 12, .34, 1.22, { r: 0 }); for (const y of [.36, .84]) p.box(yellow, half * 2 + 2.3, .045, .045, 0, y, 1.22, { r: 0 });
    for (let i = 0; i < 4; i++) { p.box(steel, .16, .10, .16, -half + .6 + i * (half * 2 - 1.2) / 3, -.30, .9); p.ball(i % 2 ? blue : white, .06, -half + .6 + i * (half * 2 - 1.2) / 3, -.37, .9, 1, 1, 1, 10); }
    for (let i = 0; i < 5; i++) p.wire(rubber, [-half + r() * half, .9, .22], [half - r() * half, .82 + r() * .1, .24], .1 + r() * .3, .014 + r() * .012, 12);
  }); }
  await breathe();
  // under it: a collar, brackets, and a shaft of old concrete that goes down out of sight
  p.box(concrete, X * 2 + 1.2, .7, dz * 2 + 1.2, 0, -.62, cz, { r: .06 }); for (let i = 0; i < 3; i++) p.box(concrete, X * 2 - .6 - i * 1.6, .55, dz * 2 - .6 - i * 1.5, 0, -1.25 - i * .55, cz, { r: .05 });
  p.box(concrete, 4.4, 112, 4.2, 0, -58, cz, { r: 0 }); for (const s of [-1, 1]) for (const q of [-1, 1]) p.box(concrete, .5, 112, .5, s * 2.2, -58, cz + q * 2.1, { r: 0 });
  for (let j = 0; j < 16; j++) { p.box(steel, 4.9, .22, 4.7, 0, -5 - j * 5.2, cz, { r: 0 }); for (const s of [-1, 1]) p.box(j % 3 ? warm : blue, .05, 1.0, .5, s * 2.24, -7.4 - j * 5.2, cz + .7, { r: 0 }); p.box(warm, .5, 1.0, .05, .9, -7.4 - j * 5.2, cz - 2.13, { r: 0 }); }
  for (const s of [-1, 1]) { p.cyl(steel, .13, .13, 100, s * 2.62, -54, cz - .8, { n: 10 }); p.cyl(rubber, .07, .07, 100, s * 2.6, -54, cz - .4, { n: 8 }); for (let j = 0; j < 60; j++) p.box(steel, .04, .04, .5, s * 2.66, -4 - j * .5, cz + 1.4, { r: 0 }); }
  await breathe();
  // on top
  p.box(concrete, X * 2 + 1.7, .35, dz * 2 + 1.7, 0, 3.72, cz, { r: .05 }); p.box(steel, 2.6, 1.2, 2, -2.2, 4.4, cz + 1.4); for (let i = 0; i < 9; i++) p.box(dark, 2.62, .05, 2.02, -2.2, 3.98 + i * .11, cz + 1.4, { r: 0 }); p.cyl(steel, .5, .5, .7, -2.6, 5.2, cz + 1.4, { n: 20 }); p.box(steel, 1.2, .8, 1.2, 2.7, 4.2, cz + 2.6);
  for (const [x, z, h] of [[2.9, cz - 2.6, 5.5], [-3.5, cz - 2.4, 3.4], [3.7, cz + 1.2, 7.5], [-.9, cz + 3.2, 4.2]]) { p.cyl(steel, .025, .06, h, x, 3.9 + h / 2, z, { n: 8 }); p.ball(red, .10, x, 3.95 + h, z, 1, 1.2, 1, 12); for (let i = 1; i < 4; i++) p.box(steel, .8 - i * .15, .03, .03, x, 3.9 + h * (.4 + i * .15), z, { r: 0 }); }
  for (let i = 0; i < 6; i++) p.wire(rubber, [3.7, 9 - i * .6, cz + 1.2], [-3.5 + i * .5, 4 + r(), cz - 2.4 + i * .9], .5 + r(), .016, 14);
  p.done(g, { cast: false });
  // the set that goes round
  const dish = new THREE.Group(), q = new Parts(); q.cyl(steel, .22, .3, 1.2, 0, .6, 0, { n: 16 }); for (let i = -7; i <= 7; i++) { const a = i * .085; q.box(steel, .26, .9, .03, sin(a) * 2.7, 1.55, cos(a) * 2.7 - 2.45, { ry: a, r: 0 }); } for (const y of [1.15, 1.55, 1.95]) for (let i = -7; i <= 7; i++) { const a = i * .085; q.box(yellow, .26, .035, .06, sin(a) * 2.7, y, cos(a) * 2.7 - 2.42, { ry: a, r: 0 }); } q.box(steel, .1, .1, 1.3, 0, 1.3, .7); q.done(dish, { cast: false }); dish.position.set(.6, 3.85, cz); g.add(dish);
  const sign = await hang(kit, 'tower', { h: 1.0, px: 900, shadow: false }); sign.position.set(X + .72, .35, cz + 1.2); sign.rotation.y = PI / 2; g.add(sign);
  return { group: g, update(t) { dish.rotation.y = t * 1.9; sign.update?.(t, true); }, dispose() { inside.dispose(); sign.dispose?.(); room.dispose(); glass.dispose(); [warm, blue, red, white].forEach(m => m.dispose()); g.traverse(o => o.geometry?.dispose()); } };
}
