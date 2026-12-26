// The street the wave comes down: a hundred metres of flooded alley between the canal and the car park, seven metres wide.
// Built around z = 0 (the arch it comes through) to z = LONG (the ring). The lens runs towards +z and looks back.
import * as T from 'three';
import { breathe } from '../../engine/breathe.js';
import { Batch, slab, rbox, cyl, tube, sag, hoop, bolt, facade, tinted, windows, uvBox } from '../../demos/kinetic.js';
import { hang } from '../../places/claw.js';
import { rng, lerp } from '../../engine/maths.js';

const HALF = 3.6, BAY = 9.6;
export async function buildStreet(ctx, LONG) {
  const { kit } = ctx, G = new T.Group(), r = rng(77), signs = [], glows = [], dispose = [];
  const M = { wall: kit.mat('concrete', { color: '#5a5650', grime: .85, damp: .85, moss: .12 }), brick: kit.mat('plaster', { color: '#6a4436', grime: .9, damp: .8, moss: .1 }), trim: kit.mat('metal', { color: '#5a5f60', rust: .75, grime: .7 }), frame: kit.mat('metal', { color: '#2a3033', rust: .4 }), dark: kit.mat('rubber', { color: '#15181a' }), rust: kit.mat('rust'), cloth: tinted(kit, 'fabric', { side: T.DoubleSide, grime: .7, damp: .7 }), paint: tinted(kit, 'paint', { rust: .6, grime: .7, damp: .5 }), warm: kit.glow('#ffb25c', 1.5), cold: kit.glow('#a9efff', 1.6), red: kit.glow('#ff3a20', 4) }, rooms = windows(kit);

  // ── four house fronts, each used three times, mirrored and swapped ──
  const kinds = []; for (let k = 0; k < 4; k++) { await breathe(); const B = new Batch(), high = [13.4, 16.6, 13.4, 16.6][k];
    facade(kit, B, { w: BAY, h: high, from: 4.1, floor: 3.05, bay: 2.4, lit: .55, seed: 31 + k * 7, mats: { ...M, wall: k % 2 ? M.brick : M.wall } });
    await breathe(); // the shop at water level: a lit window, a shutter that is down, an awning, a door
    const open = k !== 2; B.add(rbox(BAY - .1, .34, .5, .03), M.trim, 0, 3.86, .06); B.add(rbox(BAY - .1, .10, .62, .02), M.paint, 0, 4.06, .08, 0, 0, 0, 1, ['#7d2a1f', '#2c5a5c', '#8b7a4e', '#5a2b46'][k]);
    for (let i = 0; i < 4; i++) { const x = -3.6 + i * 2.4, shut = (i + k) % 4 === 0 || (!open && i % 2); B.add(rbox(.34, 4, .24, .03), M.wall, x - 1.2, 2, -.02);
      if (shut) { for (let j = 0; j < 17; j++) B.add(cyl(.085, .085, 2.02, 7), M.trim, x, .2 + j * .2, -.16, 0, 0, Math.PI / 2, [1, 1, .6]); B.add(rbox(2.06, .3, .34, .03), M.paint, x, 3.5, -.02, 0, 0, 0, 1, '#3b4a4c'); }
      else { const g = new T.PlaneGeometry(2.02, 2.7), u = g.attributes.uv, q = (i * 5 + k * 3) % 16; for (let n = 0; n < 4; n++) u.setXY(n, (q % 4 + .02 + u.getX(n) * .96) / 4, (3 - (q >> 2) + .02 + u.getY(n) * .96) / 4); const w = .62 + r() * .42; B.add(g, rooms, x, 2.05, .035, 0, 0, 0, 1, new T.Color(w, w * .92, w * .85)); for (const s of [-1, 0, 1]) B.add(rbox(.06, 2.8, .08, .01), M.frame, x + s * .99, 2.05, .05); for (const y of [.66, 2.62, 3.42]) B.add(rbox(2.06, .06, .08, .01), M.frame, x, y, .05); B.add(rbox(2.2, .6, .22, .03), M.paint, x, .36, -.08, 0, 0, 0, 1, '#4a2a20'); } }
    if (k !== 1) { const col = ['#8e2a1e', '', '#23555a', '#9a7a34'][k]; for (let j = 0; j < 7; j++) B.add(uvBox(new T.PlaneGeometry(.66, 1.5)), M.cloth, -1.2 + (j - 3) * .66, 3.32, .72, -1.0, 0, 0, 1, j % 2 ? '#c9bfa6' : col); B.add(rbox(4.7, .05, .05, .01), M.frame, -1.2, 2.93, 1.34); for (const s of [-1, 1]) B.add(tube([[-1.2 + s * 2.3, 3.7, .1], [-1.2 + s * 2.3, 2.94, 1.33]], .02, 4, 5), M.frame); for (let j = 0; j < 15; j++) B.add(uvBox(new T.PlaneGeometry(.3, .22)), M.cloth, -3.35 + j * .307, 2.84, 1.35, 0, 0, (r() - .5) * .1, 1, j % 2 ? '#b9ae94' : col); }
    B.add(rbox(BAY, .5, .7, .05), M.wall, 0, high + .1, -.1); for (let j = 0; j < 8; j++) B.add(rbox(.3, .5, .3, .03), M.wall, -4.2 + j * 1.2, high - .3, .2);
    const g = B.done({ cast: false }); kinds.push(g); }
  const n = Math.ceil((LONG + 26) / BAY), places = kinds.map(() => []), at = new T.Object3D();
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { at.position.set(s * (HALF + .25), 0, -16 + (i + .5) * BAY); at.rotation.set(0, -s * Math.PI / 2, 0); at.scale.setScalar(1); at.updateMatrix(); places[(i * 3 + (s > 0 ? 2 : 0) + (i >> 1)) % 4].push(at.matrix.clone()); }
  kinds.forEach((g, k) => { for (const m of g.children) { const I = new T.InstancedMesh(m.geometry, m.material, places[k].length); places[k].forEach((q, i) => I.setMatrixAt(i, q)); I.frustumCulled = false; G.add(I); } });

  // ── the arch out of the lock ──
  await breathe(); const B = new Batch(), ring = 26, R0 = 3.45, spring = 2.9; for (let j = 0; j < 2; j++) for (let i = 0; i < ring; i++) { const a = (i + .5) / ring * Math.PI, R = R0 + .28 + j * .5; B.add(rbox(.50, .47, 1.3 + .2 * j, .04), i % 2 ? M.wall : M.brick, Math.cos(a) * R, spring + Math.sin(a) * R, -.7, 0, 0, a - Math.PI / 2 + (r() - .5) * .03); }
  for (const s of [-1, 1]) { for (let j = 0; j < 7; j++) B.add(rbox(1.1, .46, 1.4, .05), j % 2 ? M.brick : M.wall, s * (R0 + .55), .2 + j * .46, -.7); B.add(slab(3, 18, 1.2), M.wall, s * (R0 + 2.4), 8, -.8); }
  { const S = new T.Shape([[-R0 - 1, spring], [-R0 - 1, 17], [R0 + 1, 17], [R0 + 1, spring], [R0 + .6, spring]].map(p => new T.Vector2(...p))); S.absarc(0, spring, R0 + .6, 0, Math.PI, false); B.add(uvBox(new T.ExtrudeGeometry(S, { depth: 1, bevelEnabled: false, curveSegments: 24 })), M.brick, 0, 0, -1.2); }

  // ── over the street: cables, washing, walkways, hanging lamps ──
  for (let i = 0; i < 13; i++) { const z = 5 + i * (LONG - 12) / 12, y = 5.2 + r() * 5; B.add(tube(sag([-HALF, y, z], [HALF, y + r() - .5, z + (r() - .5) * 3], .3 + r() * .5), .012 + r() * .012, 18, 5), M.dark); B.add(tube(sag([-HALF, y + .12, z + .1], [HALF, y + r() - .5, z + (r() - .5) * 3], .5 + r() * .5), .010, 18, 5), M.dark);
    if (i % 3 === 1) for (let j = 0; j < 7; j++) B.add(uvBox(new T.PlaneGeometry(.42 + r() * .3, .6 + r() * .4)), M.cloth, -2.4 + j * .8, y - .72, z, 0, (r() - .5) * .3, (r() - .5) * .12, 1, ['#b8ad98', '#6d2a24', '#33505a', '#8c7a4a', '#c5c0b2'][r() * 5 | 0]); }
  for (const z of [19, 41]) { const y = 6.6; B.add(rbox(HALF * 2 + .3, .16, 1.3, .03), M.trim, 0, y, z); for (const q of [-1, 1]) { B.add(rbox(HALF * 2, .06, .06, .01), M.frame, 0, y + 1.05, z + q * .6); for (let i = 0; i < 16; i++) B.add(slab(.025, 1, .025), M.frame, -3.4 + i * .453, y + .55, z + q * .6); } for (let i = 0; i < 6; i++) B.add(rbox(.1, .5, .1, .02), M.rust, -3 + i * 1.2, y - .28, z, 0, 0, i % 2 ? .7 : -.7); }
  for (let i = 0; i < 9; i++) { const z = 2 + i * 7.6, s = i % 2 ? 1 : -1; B.add(tube([[s * HALF, 4.9, z], [s * 2.7, 5.15, z], [s * 2.35, 4.95, z]], .03, 10, 6), M.frame); B.add(cyl(.05, .26, .16, 18), M.paint, s * 2.35, 4.86, z, 0, 0, 0, 1, '#29423f'); B.add(new T.SphereGeometry(.10, 12, 8), i % 3 ? M.warm : M.cold, s * 2.35, 4.76, z, 0, 0, 0, 2 - 1); }
  const ac = await kit.model('ac-units'); if (ac) for (let i = 0; i < 14; i++) { const o = ac.getObjectByName('ac_' + i % 6)?.clone(); if (!o) continue; const s = i % 2 ? 1 : -1; o.position.set(s * HALF, 4.7 + (i * 1.7) % 4.6, 1 + i * 4.3); o.rotation.y = -s * Math.PI / 2; o.traverse(q => { q.castShadow = false; }); o.userData.model = true; G.add(o); }
  await breathe(); G.add(B.done({ cast: false }));

  // ── neon. Most of it sticks out over the water, so it faces whoever runs down the street ──
  const list = [ // key, height, across, up, along, how it hangs
    ['openlate', .78, -2.55, 3.05, 6.5], ['barberneon', .60, 2.62, 5.2, 10.5], ['sandchef', 1.02, -2.3, 4.55, 16], ['region', .58, 2.75, 6.1, 23], ['zetamac', .66, -2.55, 3.7, 26.5], ['bullet', .86, 2.35, 3.6, 31.5], ['sandchef', .95, -2.35, 5.6, 37], ['barberneon', .58, -2.75, 5.0, 45], ['openlate', .82, 2.55, 3.35, 43], ['zetamac', .7, 2.5, 4.9, 53], ['bullet', .8, -2.45, 3.9, 56]];
  const braces = await kit.model('sign-brackets'), hue = { openlate: ['#ff8fb4', 2.4], barberneon: ['#ff6f9c', 3], sandchef: ['#ff8a2e', 6], region: ['#bfe9f4', 6], zetamac: ['#7ff0ff', 5], bullet: ['#ffd08a', 5] };
  for (let i = 0; i < list.length; i++) { const [key, h, x, y, z] = list[i]; if (z > LONG - 4) continue; await breathe(); const o = await hang(kit, key, { h, px: 1100, seed: 40 + i, steady: true, dying: [], k: 1.25 }); o.position.set(x, y, z); o.rotation.y = (r() - .5) * .05; G.add(o); signs.push(o);
    const s = Math.sign(x), b = braces?.getObjectByName('bracket_' + i % 8)?.clone(); if (b) { b.position.set(s * HALF, y + (o.h || h) / 2 + .1, z - .1); b.rotation.y = -s * Math.PI / 2; b.scale.set(1, .7, .62); b.traverse(q => q.castShadow = false); G.add(b); }
    // a flat stand-in on the wall, only for the photograph the water uses: a sign seen edge-on is invisible in it
    const [c, k] = hue[key], w = Math.min(o.w || 1, 3), f = new T.Mesh(new T.PlaneGeometry(w, (o.h || h) * .9), kit.glow(c, k * 1.9)); f.position.set(s * (HALF - .12), y, z); f.rotation.y = -s * Math.PI / 2; f.layers.set(5); G.add(f); glows.push({ c: { openlate: '#ff9ab8', barberneon: '#ff86a8' }[key] || c, k: { openlate: .55, barberneon: .55 }[key] || 1, x, y, z }); }
  // lights go with the signs, evenly down the street; their number never changes
  for (let i = 0; i < 8; i++) { const z = 3 + i * (LONG - 4) / 7, near = glows.reduce((a, b) => Math.abs(b.z - z) < Math.abs(a.z - z) ? b : a), l = new T.PointLight(['#ffb878', '#86dcf4', '#ff9c50', '#8fe2f6', '#ffb066', '#ff86a4', '#8fe6ff', '#ff2a18'][i], [42, 44, 44, 40, 46, 30, 40, 60][i], 13, 1.7); l.position.set(near.x * .35, i === 7 ? 4.4 : near.y * .5 + 2, z); G.add(l); }
  return { group: G, signs, HALF, update(t) { for (const s of signs) s.update?.(t, true); } };
}
