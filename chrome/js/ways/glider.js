// From the night desk to the barber.
// The idea: a heavy bead of metal is the pilot of a paper plane. Where it rolls, the plane goes.
//
// That is really how it is worked out. Only the bead's rolling is written down (ROLL and RUN). Bank, turn, climb, speed and the way
// through the city all come out of it, step by step, before the film starts.
import * as THREE from 'three';
import { clamp, ease, lerp, span, rng } from '../engine/maths.js';
import { track, hand } from '../engine/motion.js';
import { breathe } from '../engine/breathe.js';
import { buildCity } from '../world/city.js';
import { hang } from '../places/claw.js';
import { Batch, slab } from '../places/blocks.js';
import { prime } from './lift.js';
import { makePaper } from './lib/glider-paper.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), { PI, sin, cos, exp, max, min } = Math, ramp = (t, a, b) => ease(span(t, a, b));
const S = 7.4, CITY = 1.2, ROOM = 5.15, SKIM = 5.57, STOP = 6.28, OFF = 6.36, IN = 6.62;                // seconds: into the street, into the shop, touches the bottles, stands still, rolls off, lands in the gap
const SIZE = .235, WIDE = .70, LONG = .94, START = V(-23, 40, 52);

export default async function glider(ctx, A, B) {
  const { kit, dot, audio, app, camera, calm } = ctx;

  /* ---- the pilot: how far right and how far forward the bead is, in metres on the paper ---- */
  const ROLL = track([[0, 0], [CITY, 0], [1.62, -.13], [2.25, .15], [2.95, -.14], [3.5, .02], [4.1, .03], [4.5, -.09], [4.9, .05], [ROOM, .06], [5.4, .10], [5.75, -.03], [6.0, .01], [S, 0]]);
  const RUN = track([[0, 0], [.7, 0], [CITY, -.06], [1.7, .07], [2.5, .05], [3.1, .03], [3.55, -.20], [4.1, -.20], [4.42, .13], [4.8, .12], [ROOM, .03], [5.5, -.10], [5.9, .06], [6.12, .10], [OFF, .43, 1.6], [S, .5]]);
  /* ---- what the plane makes of it ---- */
  const HZ = 240, N = Math.ceil((ROOM - CITY) * HZ) + 2, F = new Float32Array(N * 7); // x y z yaw pitch bank lazy
  { let x = 0, y = 0, z = 0, yaw = 0, pitch = .10, bank = 0, dp = 0, db = 0, v = 8.5, lazy = 0; const h = 1 / HZ;
    for (let i = 0; i < N; i++) { F.set([x, y, z, yaw, pitch, bank, lazy], i * 7); const t = CITY + i * h, w = 10;
      db += ((-ROLL(t) * 5.4 - bank) * w * w - db * w * .95) * h; bank += db * h; dp += ((-RUN(t) * 3.5 - pitch) * 55 - dp * 7.5) * h; pitch += dp * h;
      v += (-9.8 * sin(pitch) * .95 - (v - 8) * .35) * h; v = max(v, 1.6); yaw += 9.8 * Math.tan(clamp(bank, -1.1, 1.1)) / max(v, 5) * .62 * h; lazy += (yaw - lazy) * 5.5 * h;
      const c = cos(pitch) * v; x -= sin(yaw) * c * h; z -= cos(yaw) * c * h; y += sin(pitch) * v * h - (v < 4 ? (4 - v) * .5 * h : 0); } }
  const fly = (t, o) => { const q = clamp((t - CITY) * HZ, 0, N - 1.001), i = q | 0, k = q - i; for (let j = 0; j < 7; j++) o[j] = lerp(F[i * 7 + j], F[i * 7 + 7 + j], k); return o; }, out = fly(ROOM, new Float32Array(7)), now7 = new Float32Array(7);

  /* ---- the street ---- */
  const night = new THREE.Scene(); night.environment = kit.ambient('#5d7f92', '#3a4d58', '#8a4a20', 1.5);
  const city = await buildCity(ctx, { detail: 'far', height: 0, haze: .9 }); night.add(city.group); await breathe();
  const sun = new THREE.DirectionalLight('#ff9a5e', 1.7), fill = new THREE.DirectionalLight('#9fe0ff', 1.3), under = new THREE.PointLight('#ffb25e', 6, 7); sun.position.set(-20, 24, -60); fill.position.set(20, 50, 40); night.add(sun, fill, under);
  const where3 = t => { fly(t, now7); return V(now7[0], now7[1], now7[2]).add(START); }, signs = [];
  { const b = new Batch(kit), r = rng(76), warm = kit.glow('#ffb45e', 5), red = kit.glow('#ff5a30', 4), p = V();
    for (let i = 0; i < 9; i++) { p.copy(where3(CITY + .45 + i * .42)); const y = p.y + (i % 2 ? 1.5 : -1.9) - (i > 5 ? 1.2 : 0), n = 17, A0 = p.x - 7.5, B0 = p.x + 7.5; let ox = A0, oy = y + 1.1;
      for (let j = 1; j <= n; j++) { const k = j / n, x = lerp(A0, B0, k), yy = y + 1.1 * (2 * k - 1) ** 2 * (1 + .2 * (i % 3)), l = Math.hypot(x - ox, yy - oy); b.add(slab(l, .014, .014), 'metal', '#0d1418', (x + ox) / 2, (yy + oy) / 2, p.z, 0, 0, Math.atan2(yy - oy, x - ox)); if (j < n && j % 2) b.add(new THREE.SphereGeometry(.085, 12, 9), (i + j) % 5 ? warm : red, null, x, yy - .15, p.z); ox = x; oy = yy; } }
    night.add(b.build({ cast: false })); }
  for (const [key, t, x, y, turn, h] of [['openlate', 2.35, -4.4, .2, .7, 1.5], ['region', 3.0, 4.6, .6, -.7, 1.3], ['barberneon', ROOM + .1, -2.6, .8, .45, 2.0]]) { const o = await hang(kit, key, { h, px: 1024 }); o.position.copy(where3(min(t, ROOM))).add(V(x, y, t > ROOM ? -7 : 0)); o.rotation.y = turn; night.add(o); signs.push(o); await breathe(); }
  const rain = kit.rain(1500, [14, 12, 14], { opacity: .14, length: .4 }); night.add(rain);

  /* ---- the paper and the lights only Dot can see ---- */
  const plane = makePaper(), G = plane.group, st = plane.state, cards = new THREE.Group();
  cards.add(kit.card(.55, 1.5, '#eaf6ff', 3, [-1.1, .75, .7], [0, 0, 0]), kit.card(.14, 1.7, '#ffb070', 7, [1.1, .4, .6], [0, 0, 0]), kit.card(1.7, .22, '#b9ecff', 3.4, [0, 1.3, .35], [0, 0, 0]), kit.card(1.3, .4, '#ff9a4e', 1.2, [0, -.5, -1.2], [0, 0, 0]));
  const grip = A.scene.children.find(o => o.isMesh && Math.abs(o.rotation.x - PI) < .01 && Math.abs(o.position.y - 1.251) < .05);
  await prime(ctx, A.scene, [G]); await prime(ctx, B.scene, [G]);

  /* ---- where it is in the two rooms ---- */
  const a0 = A.dot.at, home = B.dot.at, slide = track([[0, V(a0.x - .06, 1.0335, a0.z + .03)], [.42, V(a0.x - .06, 1.036, a0.z + .06)], [.80, V(.05, 1.10, .16), V(0, .5, -1.4)], [CITY, V(.02, 1.62, -1.6), V(0, .85, -8.4)]]);
  const come = track([[ROOM, V(-1.72, 2.02, 3.0), V(1.6, -2.2, -6.6)], [SKIM, V(-.84, 1.42, .86), V(2.9, -.35, -2.1)], [5.9, V(.0, 1.352, .655), V(1.75, 0, -.05)], [STOP, V(.335, 1.350, .646), V(0, 0, 0)], [6.6, V(.30, 1.40, .64), V(-.2, .5, .1)], [7.0, V(-.25, 2.0, 1.5), V(-2, 1.6, 4)], [S, V(-1.6, 2.9, 4.6), V(-4, 2, 9)]]);
  const nose = track([[ROOM, 0], [SKIM, -.85], [5.9, -PI / 2 + .06], [STOP, -PI / 2], [6.6, -PI / 2], [7.0, -.9], [S, .3]]);
  const drop = track([[OFF, V(0, 0, 0)], [IN, home]]);
  const cam = { pos: V(), look: V(), fov: 46, phoneFov: 66 }, view = { pos: V(), look: V(), fov: 46, phoneFov: 66 }, off = track([[0, V(0, .42, 1.05)], [CITY, V(0, .37, .98)], [2.4, V(0, .47, .90)], [3.4, V(.05, .50, .98)], [4.05, V(.16, .62, 1.10)], [4.6, V(0, .72, .86)], [ROOM, V(0, .50, .95)], [S, V(0, .5, 1.15)]]);
  const a = V(), b = V(), c = V(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Y = V(0, 1, 0), q = new THREE.Quaternion(), v = V(), fell = V(); let last = -1, roll = 0;
  const cue = (t, x, name, o) => { if (last < x && t >= x) audio.play(name, o); };
  const scenes = { A: A.scene, city: night, B: B.scene };
  const stamp = A.dot.shape, bottle = B.dot.shape;

  /** plane, bead and lens at second t, in the place that is showing */
  function pose(t, part) {
    const w = calm ? 0 : 1, left = t > OFF; st.fold = part === 'A' ? ramp(t, .22, .86) : 1; st.w = lerp(.442, WIDE, ramp(t, .25, CITY)); st.l = lerp(.32, LONG, ramp(t, .25, CITY)); st.keel = .10 * ramp(t, .7, 1.1) * (1 - ramp(t, SKIM - .2, SKIM));
    const on = 1 - ramp(t, OFF - .05, OFF + .12); st.dent = .034 * ramp(t, .1, .5) * on; st.sag = .055 * ramp(t, .4, .9) * on; st.flap = w * (.016 * sin(t * 23) + .012 * sin(t * 37 + 1)) * ramp(t, .8, 1.1) + .09 * (1 - on) * sin((t - OFF) * 11) * exp(-(t - OFF) * 2); st.curl = -.10 * ramp(t, 6.1, OFF) * on;
    let yaw = 0, pitch = 0, bank = 0, lazy = 0;
    if (part === 'A') { slide(t, G.position); yaw = -.08 * (1 - ramp(t, .4, .9)); pitch = .10 * ramp(t, .55, .9) + .06 * sin(PI * span(t, .62, 1.05)); bank = .10 * sin(PI * span(t, .5, 1.1)); }
    else if (part === 'city') { fly(t, now7); G.position.set(now7[0], now7[1], now7[2]).add(START); yaw = now7[3]; pitch = now7[4]; bank = now7[5]; lazy = now7[6]; }
    else { come(t, G.position); const k = 1 - ramp(t, ROOM, SKIM), y0 = nose(t); lazy = lerp(-.38, -PI / 2 * .86, ramp(t, ROOM, 6.0)); yaw = y0 - .24 * (1 - ramp(t, ROOM, ROOM + .2)); yaw = lerp(y0, lazy + out[3] - out[6], k ** 3); pitch = out[4] * k - .10 * ramp(t, 6.05, OFF) * on + .5 * ramp(t, OFF + .1, 7.1); bank = out[5] * k - .42 * sin(PI * span(t, ROOM + .08, 5.8)) - .7 * ramp(t, 6.6, 7.1); if (w) G.position.y += .012 * Math.abs(sin((t - SKIM) * 19)) * exp(-(t - SKIM) * 3.5) * (t > SKIM ? 1 : 0); }
    E.set(pitch, yaw, bank); G.quaternion.setFromEuler(E);
    st.x = ROLL(t); st.z = -RUN(t); plane.at(st.x, clamp(st.z, -.44, .44), a); if (left) { fell.copy(a); }
    b.copy(a).applyQuaternion(G.quaternion).add(G.position);                                         // where the bead rests, in the room
    // the lens, on a slack line behind
    off(t, c); c.applyAxisAngle(Y, lazy); cam.pos.copy(G.position).add(c); a.set(0, .10, -.30).applyAxisAngle(Y, lazy * .7 + yaw * .3); cam.look.copy(G.position).lerp(b, part === 'A' ? .4 : .75).add(a); roll = bank * .34;
  }

  return {
    seconds: S, flood: 0, sets: [night, { scene: A.scene, bring: [G, cards] }, { scene: night, bring: [G, cards] }, { scene: B.scene, bring: [G, cards] }], blur: 0,
    exposure: A.exposure, bloom: A.bloom,
    update(u, dt, now) {
      const t = u * S, part = t < CITY ? 'A' : t < ROOM ? 'city' : 'B', scene = scenes[part];
      if (part === 'A') { A.update(now, dt); if (grip) { const k = ramp(t, .02, .5); grip.position.y += .85 * k; grip.position.x = .083 + .35 * k; } } else if (part === 'B') { B.enter(); B.update(now, dt); } else city.update(now, dt);
      this.exposure = part === 'A' ? A.exposure : part === 'B' ? B.exposure : 1.5; this.bloom = part === 'B' ? B.bloom : A.bloom; plane.mat.color.setScalar(part === 'B' ? .42 : .9);
      if (G.parent !== scene) { scene.add(G); scene.add(cards); } cards.visible = t > .3 && t < 6.7;
      pose(t, part); plane.draw(); G.visible = t > .06 && t < 7.3; plane.mat.emissiveIntensity = part === 'city' ? .26 : part === 'B' ? .02 : .08;
      // the bead
      dot.floor = -3; dot.flow = part === 'city' ? .16 : part === 'A' ? .5 : t < OFF ? .2 : 1; dot.tail = t < OFF ? 0 : 1;
      if (t < CITY) { const k = ramp(t, .04, .5); dot.between(stamp, 'marble', k); dot.scale = lerp(A.dot.size, SIZE, k); dot.position.lerpVectors(a0, b, k); q.setFromEuler(E.set(0, 0, 0)); dot.quaternion.identity().slerp(G.quaternion, k); if (t < .06) dot.floor = 0; }
      else if (t < OFF) { dot.to('marble', 0); dot.scale = SIZE; dot.position.copy(b); dot.quaternion.copy(G.quaternion); }
      else { const k = span(t, OFF, IN), g = ramp(t, IN - .02, 7.2); if (k < 1) { pose(OFF - .001, 'B'); v.copy(b); pose(t, 'B'); plane.draw(); dot.position.set(lerp(v.x, home.x, k ** .8), lerp(v.y, home.y, k * k), lerp(v.z, home.z, k)); } else dot.position.copy(home); dot.quaternion.identity(); dot.floor = 0; dot.between('marble', bottle, g); dot.scale = lerp(SIZE, B.dot.size, g); }
      cards.position.copy(dot.position); cards.quaternion.setFromAxisAngle(Y, part === 'B' ? -.5 : now7[6]);
      under.position.copy(G.position); under.position.y -= 1.1; under.intensity = part === 'city' ? 5 + 2 * sin(t * 5) : 0;
      // the lens: the room's own, then on the line behind, then the next room's own
      const go = part === 'A' ? ramp(t, .10, CITY - .02) : 1, back = part === 'B' ? ramp(t, 5.95, 7.32) : 0, from = part === 'B' ? B.camera : A.camera, m = part === 'B' ? 1 - back : go;
      view.pos.lerpVectors(from.pos, cam.pos, m); view.look.lerpVectors(from.look, cam.look, m); view.fov = lerp(from.fov, cam.fov, m); view.phoneFov = lerp(from.phoneFov, cam.phoneFov, m);
      if (!calm) view.pos.addScaledVector(hand(t, 5, a), .012 * m);
      app.view(null, view); if (!calm && part !== 'A') camera.rotateZ(roll * m);
      if (part === 'city') { rain.position.copy(view.pos).add(a.set(0, -5, -4)); rain.update(now); for (const o of signs) o.update?.(now, true); }
      this.blur = calm ? 0 : .5 * (ramp(t, CITY - .16, CITY) - ramp(t, CITY, CITY + .16)) + .4 * (ramp(t, ROOM - .14, ROOM) - ramp(t, ROOM, ROOM + .16)) + .18 * ramp(t, 4.5, 4.8) * (part === 'city' ? 1 : 0);
      cue(t, .02, 'fold', { k: 1 }); cue(t, .45, 'fold', { k: 1.2 }); cue(t, .95, 'whoosh', { k: .5 }); cue(t, 1.5, 'roll', { k: .5 }); cue(t, 2.1, 'roll', { k: .6 }); cue(t, 2.8, 'roll', { k: .5 }); cue(t, 4.3, 'roll', { k: .8 }); cue(t, 4.55, 'whoosh', { k: 1 });
      for (let i = 0; i < 6; i++) cue(t, SKIM + .02 + i * .085 + i * i * .008, 'clink', { k: .7 - i * .07 }); cue(t, IN, 'plip', { k: 1.2 }); if (last < IN && t >= IN && last > OFF) dot.knock(a.set(0, -1, 0), .7); last = t;
      if (u >= 1) dot.flow = dot.tail = 1;
      return { scene };
    },
    dispose() { dot.flow = dot.tail = 1; G.removeFromParent(); cards.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); cards.removeFromParent(); plane.dispose(); signs.forEach(o => o.dispose?.()); city.dispose?.(); rain.geometry.dispose(); rain.material.dispose(); night.environment?.dispose(); },
  };
}
