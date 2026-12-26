// Out of the twelve blocks and into the control tower.
// The idea: Dot sticks to a flying car that passes too low, and is hauled across the city like toffee until the strand lets go and it hits the tower window.
//
// Everything after the first second happens in one space, the control room's: 0,0,0 is its floor and the window faces -z. The blocks and
// the city are hung round that space, so the camera, the car, Dot and the strand run on without a break while the place behind them changes.
import * as THREE from 'three';
import { clamp, ease, lerp, span } from '../engine/maths.js';
import { track, shudder, hand } from '../engine/motion.js';
import { buildCity } from '../world/city.js';
import { Batch, bev, compactSlowly, lamps, slab } from '../places/blocks.js';
import { breathe } from '../engine/breathe.js';
import { haul, Strand } from './lib/latch-rope.js';
import { controlTower } from './lib/latch-tower.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), { PI, sin, cos, exp, max, min } = Math, ramp = (t, a, b) => ease(span(t, a, b));
const S = 7.4, POUR = 6.08;                                                                        // seconds
const STICK = .86, POP = 1.24, CITY = 1.64, ROOM = 4.42, GO = 4.62, HIT = 5.2;           // when it sticks, comes off the ground, the two changes of place, lets go, hits the glass
const FROM_BLOCKS = V(14.8, -11, 79), TOWER = V(-6, 112, -205);                       // where the blocks are in the room's space, and where the tower stands in the city

export default async function latch(ctx, A, B) {
  const { kit, dot, audio, app, camera, calm, phone } = ctx;

  /* ---- the stage ---- */
  const night = new THREE.Scene(); night.environment = kit.ambient('#5d7f92', '#3a4d58', '#7a4320', 1.5);
  const [city, tower, model] = await Promise.all([buildCity(ctx, { detail: 'far', height: 0, haze: .9 }), controlTower(ctx), kit.model('car')]);
  city.group.position.set(-TOWER.x, -TOWER.y, -TOWER.z); night.add(city.group, tower.group); await breathe();
  { // the lane it should be in, the same lamps the room sees
    const b = new Batch(kit), blue = kit.glow('#2f8fe8', 5); for (const s of [-1, 1]) for (let j = 0; j < 38; j++) { const k = j / 37, z = -12 - j * 5, x = 9 + s * 3.1 - 10 * k + 7 * k * k; b.add(slab(.12, .1, 4.98), 'metal', '#131b25', x, 1.1 + 6 * k, z).add(slab(.26, .12, 1.3), blue, null, x, 1.24 + 6 * k, z); } night.add(b.build({ cast: false })); }
  const sun = new THREE.DirectionalLight('#ff9a5e', 2.2), fill = new THREE.DirectionalLight('#9fe0ff', 1.5); sun.position.set(-20, 14, -60); fill.position.set(30, 40, 50); night.add(sun, fill);
  const rain = kit.rain(2600, [16, 14, 16], { opacity: .22, length: .6 }); night.add(rain);
  const car = new THREE.Group(); if (model) car.add(lamps(await compactSlowly(model), { teal: 7, white: 26, red: 9 })); else car.add(kit.box(2, .7, 4.4, kit.mat('paint'), 0, .8)); car.traverse(o => { o.castShadow = false; });
  const bay = B.scene.children.find(o => o.isGroup && o.children.some(c => c.isPointLight));

  /* ---- the car's road, then the forces ---- */
  const seat = A.dot.at.clone().add(FROM_BLOCKS), W = (x, y, z) => V(x, y, z).add(FROM_BLOCKS);
  const road = track([[0, W(.9, 3.6, 17), [0, -1.8, -20]], [.8, W(.35, 2.15, .6)], [1.2, W(.3, 3.1, -7.6)], [1.6, W(.2, 7.2, -17)], [2.4, V(17.5, 1.2, 40)], [3.0, V(14, 1.4, 22)], [3.5, V(16.5, 2.6, 6)], [3.85, V(15.4, 3.8, -3.8)], [4.2, V(11.4, 5.2, -9.6)], [4.6, V(7.4, 5.7, -9.8)], [5.2, V(5.0, 5.0, -10.4)], [7.4, V(1.75, 2.62, -9.4)]]);
  const a = V(), b = V(), c = V(), d = V(), UP = V(0, 1, 0), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), LAST = new THREE.Quaternion().setFromEuler(new THREE.Euler(.1, -.62, .6));
  const mean = (t, w, f, v) => { v.set(0, 0, 0); let n = 0; for (let i = -4; i <= 4; i++) { const k = (1 - (i / 5) ** 2) ** 2; f(clamp(t + w * i / 4, 0, S), b); v.addScaledVector(b, k); n += k; } return v.divideScalar(n); };
  const aim = (t, q) => { // nose along the road, banked into the turn
    mean(t, .16, road.velocity, a); mean(t + .12, .10, road.velocity, c); mean(t - .12, .10, road.velocity, d); c.sub(d).divideScalar(.24); const sp = max(Math.hypot(a.x, a.z), 1), left = (c.x * a.z - c.z * a.x) / sp;
    E.set(clamp(-a.y / sp * .6, -.5, .4), Math.atan2(a.x, a.z), clamp(-left / 38, -1.05, 1.05)); q.setFromEuler(E); return q.slerp(LAST, ramp(t, 4.4, 6.6)); };
  const HOOK = V(0, .40, -2.26), poses = 889, pose = Array.from({ length: poses }, (_, i) => ({ p: road(i / 120, V()), q: aim(i / 120, new THREE.Quaternion()) })); await breathe();
  const carAt = (t, p, q) => { const x = clamp(t * 120, 0, poses - 1.001), i = x | 0; p.lerpVectors(pose[i].p, pose[i + 1].p, x - i); q.slerpQuaternions(pose[i].q, pose[i + 1].q, x - i); };
  const h0 = V(), hook = (t, v) => { carAt(t, v, Q); return v.add(h0.copy(HOOK).applyQuaternion(Q)); };
  const heart = seat.clone().add(V(0, .12, 0)), want = track([[STICK, 1.6], [POP, 8.2], [1.6, 6.4], [2.0, 4.6], [2.3, 4.5], [2.7, 3.1], [3.4, 2.9], [4.1, 4.6], [4.7, 5.6]]);
  const ride = haul({ hook, rest: want, ground: heart, from: STICK, pop: POP, to: 4.9 }); await breathe();
  // let go: from however fast it was swung, through the air, into the glass
  const glass = V(.42, 1.93, -1.70), away = ride.body(GO, V()), fling = ride.velocity(GO, V()), flight = track([[GO, away, fling], [HIT, glass, V(-1.2, -1.2, 15)]]);
  const bodyAt = (t, v) => t < STICK ? v.copy(heart) : t < GO ? ride.body(t, v) : t < HIT ? flight(t, v) : v.copy(glass);

  /* ---- the metal ---- */
  const strand = new Strand(ctx), scrap = new Strand(ctx, 50, 10), P = Array.from({ length: ride.links + 1 }, () => V()), R = Array.from({ length: ride.links + 1 }, () => V()), tail = Array.from({ length: ride.links + 1 }, () => V()), stub = Array.from({ length: 6 }, () => V());
  const L = Array.from({ length: 32 }, () => new Array(8).fill(0)), SL = Array.from({ length: 5 }, () => new Array(8).fill(0)), flesh = { melt: .1, limbs: L, slabs: SL }, inv = new THREE.Quaternion(), rel = V(), c1 = V(), SIZE = .38, FAT = .54;
  const put = (i, ax, ay, az, ar, bx, by, bz, br) => { const l = L[i]; l[0] = ax; l[1] = ay; l[2] = az; l[3] = ar; l[4] = bx; l[5] = by; l[6] = bz; l[7] = br; }, hide = (from) => { for (let i = from; i < 32; i++) put(i, L[0][0], L[0][1], L[0][2], .001, L[0][0], L[0][1], L[0][2], .001); }, flat = i => { SL[i].fill(0); SL[i][1] = .2; SL[i][6] = -.4; };
  const thick = .021, beads = (s, all, t) => { let r = 0; for (let i = 0; i < 9; i++) { const x = ((i * .618 + t * .34) % 1) * all, w = .05 + .03 * (i % 3), q = (s - (all - x)) / w; if (q * q < 9) r = max(r, (.016 + .012 * (i % 4)) * exp(-q * q)); } return r; };
  const point = V(), curve = (pts, x, v) => { const m = pts.length - 1, q = clamp(x) * m, i = min(m - 1, q | 0); return v.lerpVectors(pts[i], pts[i + 1], q - i); };
  const up = V(0, 1, 0), acc = V(), v0 = V(), v1 = V();
  /** Dot on the end of its own arm: a heavy drop below, drawn out into the strand above. */
  function drop(t, pts, len, pull) {
    curve(pts, .22, a).sub(pts[0]).normalize(); up.copy(a); dot.quaternion.setFromUnitVectors(UP, up); dot.scale = SIZE; inv.copy(dot.quaternion).invert();
    dot.position.copy(pts[0]).addScaledVector(up, -FAT * SIZE);
    const loc = (x, v) => curve(pts, x / len, v).sub(dot.position).applyQuaternion(inv).divideScalar(SIZE), neck = [0, .09, .18, .29, .42, .58, .78], fat = [FAT, .42, .27, .155, .095, .070, .060];
    ride.velocity(min(t + .05, 4.88), v1); ride.velocity(max(t - .05, STICK), v0); acc.subVectors(v1, v0).multiplyScalar(10).applyQuaternion(inv).multiplyScalar(-.0042); acc.x = clamp(acc.x, -.2, .2); acc.z = clamp(acc.z, -.2, .2);
    put(0, acc.x, FAT * .86, acc.z, FAT * .9, 0, FAT, 0, FAT * .86); loc(0, a);
    for (let i = 0; i < 6; i++) { loc(neck[i] * pull, a); loc(neck[i + 1] * pull, c); put(1 + i, a.x, a.y, a.z, fat[i] * (i ? 1 : .8), c.x, c.y, c.z, fat[i + 1]); }
    hide(7); SL.forEach((_, i) => flat(i)); flesh.melt = .12; dot.to(flesh, 0);
  }

  // What it looks like from inside when a kilo of metal meets the window. Flat, star-shaped, with a fat edge, and it pulls itself together again.
  const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.13, 0, 0)), gy = V(0, 1, 0).applyQuaternion(lean), fingers = [[.10, .34, .030, 0], [.62, .15, .040, 0], [.98, .52, .022, 1], [1.55, .20, .034, 0], [1.98, .40, .026, 1], [2.55, .13, .044, 0], [2.92, .47, .024, 0], [3.42, .24, .032, 1], [4.00, .17, .042, 0], [4.36, .44, .028, 1], [4.86, .58, .024, 0], [5.28, .19, .036, 0]], slip = track([[HIT, 0], [HIT + .30, -.015], [HIT + .6, -.20], [POUR, -.62, -.9]]);
  const M = .3, BASE = .5;                                                         // the window's own frame: local y is up the glass, z comes into the room
  function splat(t) {
    const x = t - HIT, hit = 1 - exp(-x / .045), back = ramp(x, .10, .62), sink = ramp(x, .36, .90), y = slip(t); dot.quaternion.copy(lean); dot.scale = M; dot.position.copy(glass).addScaledVector(gy, y - BASE * M);
    const wob = exp(-x * 4.5) * sin(x * 30) * .12, big = lerp(.18, .60, hit) * lerp(1, .46, back), rx = big * (1 + wob) * lerp(1, .74, sink), ry = big * .94 * (1 - wob) * lerp(1, 1.14, sink), th = lerp(.17, .026, hit) + .075 * back, Y = BASE;
    const slabAt = (i, cx, cy, cz, hx, hy, hz) => { const l = SL[i]; l[0] = cx / M; l[1] = Y + cy / M; l[2] = cz / M; l[3] = hx / M; l[4] = hy / M; l[5] = hz / M; l[6] = 0; l[7] = 1; };
    slabAt(0, 0, 0, 0, rx * .90, ry * .86, th); slabAt(1, .02, -.10 * sink * big, .01, rx * .46, ry * .42, th + lerp(.10, .012, hit) + .06 * back); const lop = 1 - back * .8; slabAt(2, .20 * big * lop, .24 * big * lop, 0, rx * .74, ry * .66, th * .86); slabAt(3, -.26 * big * lop, -.12 * big * lop, 0, rx * .72, ry * .74, th * .9); slabAt(4, .10 * big * lop, -.34 * big * lop, 0, rx * .60, ry * .66, th * .92);
    // a ring of swell running out from where it was hit, and back
    const ripple = .16 + .74 * Math.abs(((x * 2.3 + 1) % 2) - 1), high = .030 * exp(-x * 7) * hit; for (let i = 0; i < 8; i++) { const p = i / 8 * 2 * PI, q = (i + 1) / 8 * 2 * PI; put(i, cos(p) * rx * ripple / M, Y + sin(p) * ry * ripple / M, th * .7 / M, high / M, cos(q) * rx * ripple / M, Y + sin(q) * ry * ripple / M, th * .7 / M, high / M); }
    for (let i = 0; i < 12; i++) { const [q, l, r, free] = fingers[i], out = hit * l * lerp(1, free ? .92 : 0, ramp(x, .08, free ? .8 : .36)) * (1 + .1 * sin(x * 26 + i)), run = free ? -.45 * ramp(x, .30, .95) * l : -.05 * l * hit, C = cos(q), D = sin(q), core = big * lerp(1, .55, back), e = core + out, tip = r * (free ? lerp(1, .85, sink) : lerp(1, .6, back)), root = lerp(.075, .02, clamp(out * 1.6)) * (free ? 1 - ramp(x, .12, .30) : 1), nx = cos(q + .10) * (core + out * .45), ny = sin(q + .10) * (core + out * .45);
      if (free && x > .22) { const top = max(0, 1 - (x - .22) * 5) * out * .5; put(8 + i * 2, C * e / M, Y + (D * e + run - y * .8) / M, 0, tip / M, C * (e - top) / M, Y + (D * (e - top) + run - y * .8) / M + tip * .5 / M, 0, tip * .55 / M); put(9 + i * 2, 0, Y, 0, .001, 0, Y, 0, .001); }
      else { put(8 + i * 2, C * rx * .72 / M, Y + D * ry * .72 / M, 0, max(root, .012) / M, nx / M, Y + ny / M, 0, r * .52 / M); put(9 + i * 2, nx / M, Y + ny / M, 0, r * .52 / M, C * e / M, Y + (D * e + run) / M, 0, tip / M); } }
    flesh.melt = lerp(.16, .13, back); dot.to(flesh, 0);
  }
  // Then it finds the gap under the frame. It goes through as a jet, over the scope, and winds itself round the key: every bit of it ends exactly where the room keeps it.
  const w0 = B.dot.at, wl = B.dot.shape.limbs, ws = B.dot.size, knots = [], fats = [], knot = (i, e) => { const l = wl[i], o = e * 4; knots.push(V(l[o] * ws, l[o + 1] * ws, l[o + 2] * ws).add(w0)); fats.push(l[o + 3] * ws); };
  knot(20, 1); knot(19, 1); for (let i = 0; i < 17; i++) { if (!i) knot(0, 0); knot(i, 1); } knot(17, 1); knot(18, 1); for (let i = 21; i < 32; i++) knot(i, 1);
  const SLOT = V(.385, 1.130, -1.50), lead = new THREE.CatmullRomCurve3([V(.42, 1.62, -1.70), V(.415, 1.36, -1.665), V(.40, 1.19, -1.60), SLOT, V(.36, 1.17, -1.34), V(.29, 1.47, -1.02), V(.19, 1.68, -.70), V(.05, 1.64, -.34), V(-.08, 1.36, -.08), V(-.135, 1.04, .02), knots[0]], false, 'centripetal'), way = [], miles = []; { const n = 90; for (let i = 0; i <= n; i++) way.push(lead.getPointAt(i / n)); for (let i = 1; i < knots.length; i++) way.push(knots[i]); let m = 0; way.forEach((p, i) => { if (i) m += p.distanceTo(way[i - 1]); miles.push(m); }); }
  const slotAt = (() => { let q = 0, best = 9; way.forEach((p, i) => { const e = p.distanceTo(SLOT); if (i < 90 && e < best) { best = e; q = miles[i]; } }); return q; })(), start = miles[90], end = miles[miles.length - 1], long = end - start, along = knots.map((_, i) => miles[90 + i] - start), onWay = (m, v) => { let i = 0; m = clamp(m, 0, end); while (i < miles.length - 2 && miles[i + 1] < m) i++; return v.lerpVectors(way[i], way[i + 1], (m - miles[i]) / (miles[i + 1] - miles[i] || 1)); };
  const headAt = track([[POUR, .44, .6], [POUR + .22, slotAt + .16], [POUR + .55, start - .35], [7.18, end]]), tailAt = track([[POUR, .20, .5], [POUR + .30, slotAt - .22], [POUR + .62, slotAt + .5], [7.26, start]]), N = knots.map(() => V()), NR = new Float32Array(33);
  function pour(t) {
    const H = headAt(t), T = tailAt(t), c = max(.02, (H - T) / long), done = ramp(t, 6.62, 7.24); let low = 9;
    for (let j = 0; j < 33; j++) { const m = H - (long - along[j]) * c, f = along[j] / long, blob = .115 * Math.sqrt(sin(PI * clamp(.06 + .88 * f))) * clamp(Math.pow(.17 / c, .5), .16, 1.0); onWay(m, N[j]); let r = lerp(blob, fats[j], done); if (m < start) r = min(r, .017 + .85 * Math.abs(m - slotAt)); NR[j] = max(r, .006); low = min(low, N[j].y - NR[j]); }
    const k = ramp(t, 6.6, 7.26); dot.quaternion.copy(lean).slerp(Q.identity(), ramp(t, POUR, POUR + .3)); dot.scale = lerp(M, ws, k); a.set(0, 0, 0); for (let j = 0; j < 33; j++) a.addScaledVector(N[j], 1 / 33); a.addScaledVector(gy, -BASE * M); dot.position.lerpVectors(a, w0, k); inv.copy(dot.quaternion).invert();
    for (let j = 0; j < 32; j++) { a.copy(N[j]).sub(dot.position).applyQuaternion(inv).divideScalar(dot.scale); c1.copy(N[j + 1]).sub(dot.position).applyQuaternion(inv).divideScalar(dot.scale); put(j, a.x, a.y, a.z, NR[j] / dot.scale, c1.x, c1.y, c1.z, NR[j + 1] / dot.scale); }
    SL.forEach((_, i) => flat(i)); flesh.melt = lerp(.10, B.dot.shape.melt, ramp(c, .08, .42)); dot.to(flesh, 0);
  }

  /* ---- the lens ---- */
  const off = track([[.75, V(-.10, .16, 1.15)], [1.24, V(-.22, .10, 1.10)], [1.7, V(-.40, .00, 1.12)], [2.4, V(.42, .18, 1.12)], [3.2, V(-.50, .05, 1.08)], [3.9, V(-.30, .0, 1.2)], [4.4, V(.1, .05, 1.2)], [4.9, V(.05, .0, 1.55)], [HIT, V(-.06, -.02, 1.30)]]);
  const view = { pos: V(), look: V(), fov: 50, phoneFov: 70 }, cam = { pos: V(), look: V(), fov: 50, phoneFov: 70 }, near = V(), at = V(), push = V(); let cards;
  const world = (t) => { // the camera in the room's space
    mean(t, .20, bodyAt, near); mean(t, .05, bodyAt, at); push.subVectors(near, at).clampLength(0, .42); off(t, a); cam.pos.copy(at).add(push).add(a); at.addScaledVector(push, .35); hook(min(t, 7), a).sub(at).clampLength(0, .30 * (1 - ramp(t, 4.5, HIT))); cam.look.copy(at).add(a); cards.position.copy(at); if (where === 'A') cards.position.sub(FROM_BLOCKS); cam.fov = 52; cam.phoneFov = 66;
  };

  // lights only Dot can see, carried along with it
  cards = new THREE.Group(); cards.add(kit.card(.55, 2.6, '#e6f6ff', 3.2, [-1.5, .5, 1.1], [0, 0, 0]), kit.card(.16, 2.4, '#ffb070', 6, [1.5, .3, .8], [0, 0, 0]), kit.card(2.2, .3, '#a8ecff', 3, [.2, 1.8, .5], [0, 0, 0]), kit.card(1.6, .5, '#2b6a86', 1.1, [0, -1.6, 1.0], [0, 0, 0]), kit.card(.9, .10, '#ffd9a8', 4, [-.5, .9, 1.9], [0, 0, 0]), kit.card(1.1, .7, '#7fb4c8', .5, [.7, -.2, 2.2], [0, 0, 0]));

  const scenes = { A: A.scene, city: night, B: B.scene }; let last = -1, where = 'A'; const dir = V(), old = V();
  const cue = (t, x, name, o) => { if (last < x && t >= x) audio.play(name, o); };
  const run = {
    seconds: S, flood: 0, sets: [{ scene: A.scene, bring: [car, strand.mesh, scrap.mesh] }, night, { scene: night, bring: [car, strand.mesh, scrap.mesh] }], blur: 0,
    update(u, dt, now) {
      const t = u * S; where = t < CITY ? 'A' : t < ROOM ? 'city' : 'B'; const scene = scenes[where], shift = where === 'A' ? FROM_BLOCKS : null;
      cue(t, .30, 'whoosh'); cue(t, STICK, 'plip'); cue(t, 1.0, 'stretch'); cue(t, POP, 'rip'); cue(t, 3.6, 'whoosh'); cue(t, GO, 'rip', { k: .6 }); cue(t, HIT, 'splash', { k: 1.4 }); if (last < HIT && t >= HIT && last > 4) { dot.knock(a.set(0, 0, 1), .8); dot.spill(4, a.set(0, 1.4, -1.2), .9); } last = t;
      this.exposure = where === 'A' ? A.exposure : where === 'city' ? 1.6 : B.exposure; this.bloom = where === 'A' ? A.bloom : where === 'city' ? .28 : B.bloom;
      if (where === 'A') A.update(now, dt); else if (where === 'B') { B.enter(); B.update(now, dt); } else { city.update(now, dt); tower.update(now); }
      // the car
      carAt(t, a, Q2); if (where === 'B') { if (bay) { const k = 1 - ramp(t, 5.8, 7.2); bay.position.lerp(a, k); bay.quaternion.slerp(Q2, k); } car.removeFromParent(); } else { if (car.parent !== scene) scene.add(car); car.position.copy(a); car.quaternion.copy(Q2); if (shift) car.position.sub(shift); }
      // the strand, in the room's space
      for (const s of [strand, scrap]) if (s.mesh.parent !== scene) scene.add(s.mesh); for (const s of [strand, scrap]) s.mesh.position.set(0, 0, 0); if (shift) { strand.mesh.position.sub(shift); scrap.mesh.position.sub(shift); }
      if (cards.parent !== scene) scene.add(cards); cards.visible = t > .3;
      strand.mesh.visible = t > .70 && t < GO + .3; scrap.mesh.visible = t >= GO && t < 6.6; dot.floor = -4; dot.glow = .02; dot.flow = t < .7 ? 1 : t < GO ? .12 : t < HIT ? .2 : lerp(.25, 1, ramp(t, 6.9, S)); dot.tail = t < .7 ? 1 : ramp(t, 6.9, S); dot.ripple = .12; dot.look(null);
      if (t < .70) { // it hears it coming
        const k = ramp(t, .1, .55); dot.position.copy(A.dot.at).add(FROM_BLOCKS); dot.rotation.set(0, lerp(A.dot.turn, 0, k), 0); dot.scale = lerp(A.dot.size, .28, k); dot.floor = 0; if (t <= 0) dot.to(A.dot.shape, 0); else dot.between(A.dot.shape, 'marble', k);
      } else if (t < GO) {
        if (t < STICK) { const k = span(t, .70, STICK), r = k * k; hook(t, a); for (let i = 0; i < P.length; i++) { const s = i / ride.links; P[i].copy(heart).lerp(a, s * r); P[i].y += .25 * sin(s * PI) * (1 - r); } } else ride.points(t, P);
        let len = 0; for (let i = 1; i < P.length; i++) len += P[i].distanceTo(P[i - 1]); const thin = clamp(6 / max(len, 2), .7, 1.35), fist = t < STICK + .1 ? .06 : .045;
        strand.draw(P, (s, all) => max(.004, thick * thin * (1 + .8 * exp(-s * 3)) + beads(s, all, t) * ramp(t, 1.2, 2) + fist * bell((all - s) / .09)));
        drop(t, P, max(len, .5), clamp(len / 1.2, .25, 1)); if (t < POP) dot.floor = -4;
      } else if (t < HIT) {
        const k = span(t, GO, GO + .3), q = 1 - easeOut(k) * .96; if (scrap.mesh.visible) { ride.points(GO, R); }
        flight(t, a); for (let i = 0; i < tail.length; i++) { tail[i].subVectors(R[i], R[0]).multiplyScalar(q * .8).add(a); }
        strand.draw(tail, (s, all) => max(.001, thick * (1 - s / all) + .03 * bell((all - s) / .06) * (1 - k)));
        drop(t, tail, 2.4 * q + .5, .5);
      } else if (t < POUR) splat(t); else pour(t);
      if (t >= GO && scrap.mesh.visible) { ride.points(GO, R); hook(t, c); const k = 1 - easeOut(span(t, GO, GO + .35)) * .9; for (let i = 0; i < stub.length; i++) { stub[i].subVectors(R[ride.links - i], R[ride.links]).multiplyScalar(k * .4).add(c); stub[i].y -= .02 * i; } scrap.draw(stub, (s, all) => max(.001, thick * (1 - .6 * s / all) + .035 * bell((all - s) / .05) + .04 * bell(s / .08))); }
      // the camera
      world(t); if (shift) { cam.pos.sub(shift); cam.look.sub(shift); dot.position.sub(shift); }
      const out = ramp(t, 0, .78), home = ramp(t, HIT + .55, S); view.pos.lerpVectors(A.camera.pos, cam.pos, out); view.look.lerpVectors(A.camera.look, cam.look, out); view.fov = lerp(A.camera.fov, cam.fov, out); view.phoneFov = lerp(A.camera.phoneFov, cam.phoneFov, out);
      if (home > 0) { view.pos.lerp(B.camera.pos, home); view.look.lerp(B.camera.look, home); view.fov = lerp(view.fov, B.camera.fov, home); view.phoneFov = lerp(view.phoneFov, B.camera.phoneFov, home); }
      if (!calm) { const live = ramp(t, .3, 1) * (1 - ramp(t, 6.2, 7.1)); view.pos.addScaledVector(hand(t, 3, a), .02 * live).addScaledVector(shudder(t - HIT, a), .05); }
      app.view(null, view);
      if (where === 'city') { world(t + .02); old.copy(cam.pos); world(t - .02); old.sub(cam.pos).divideScalar(.04); dir.set(1.2, -9.5, 0).sub(old).normalize(); rain.quaternion.setFromUnitVectors(a.set(0, -1, 0), dir); rain.position.copy(view.pos).addScaledVector(dir, -7); rain.update(now); }
      this.blur = calm ? 0 : .5 * (ramp(t, CITY - .16, CITY) - ramp(t, CITY, CITY + .2)) + .5 * (ramp(t, ROOM - .14, ROOM) - ramp(t, ROOM, ROOM + .16));
      if (u >= 1) { dot.flow = dot.tail = 1; dot.position.copy(B.dot.at); dot.rotation.set(0, B.dot.turn || 0, 0); dot.scale = B.dot.size; dot.floor = 0; dot.to(B.dot.shape, 0); }
      return { scene };
    },
    dispose() { dot.flow = dot.tail = 1; cards.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); cards.removeFromParent(); car.removeFromParent(); strand.dispose(); scrap.dispose(); tower.dispose(); city.dispose?.(); rain.geometry.dispose(); rain.material.dispose(); car.traverse(o => o.geometry?.dispose()); night.environment?.dispose(); },
  };
  return run;
}
const easeOut = x => 1 - (1 - x) ** 3, bell = x => Math.exp(-x * x);
