// Copilot to the loom. A crane's magnet pulls Dot out of the sealed room and it stands on end; when the current is cut, the spikes are the last to let go, and they are the warp.
import * as T from 'three';
import { bump, clamp, ease, lerp, span } from '../engine/maths.js';
import { land, shudder, track } from '../engine/motion.js';
import { V, body, free, morph, ramp, reel } from './lib/magnet-film.js';
import { STEP, spikes, threads } from './lib/magnet-spikes.js';
import { HOLE, PIT, magnet, yard } from './lib/magnet-yard.js';

const S = 7, UP = .40, GO = .80, HIT = 1.12, SPLICE = 1.82, CUT = 4.54, ROOF = 5.46, SPLASH = 6.12, G = 9.8;   // seconds
const RX = .66, RY = .36, LET = CUT + .10, SWAP = LET + .16;                                                       // how the metal sits under the plate; when it lets go

export default async function magnetWay(ctx, A, B) {
  const { kit, dot, calm, phone } = ctx, film = reel(ctx, A, B, S, [[.02, 'buzz'], [.05, 'clunk'], [GO / S, 'stretch'], [HIT / S, 'punch'], [HIT / S + .012, 'spark', { k: .6 }], [.28, 'whoosh'], [.45, 'whoosh', { k: 1.3 }], [CUT / S, 'clunk', { k: 1.6 }], [CUT / S + .015, 'stretch'], [ROOF / S, 'whoosh'], [SPLASH / S, 'splash'], [.945, 'stitch']]);
  const set = await yard(ctx), scene = set.scene, mag = magnet(kit), hair = spikes(ctx, { fine: phone ? 9 : 10 }), N = 121, warp = threads(ctx, N), mix = morph(); mag.add(hair); A.scene.add(mag); scene.add(warp);
  const start = A.dot.at.clone(), goal = B.dot.at.clone(), size = A.dot.size;
  // where the magnet's face is. In the shaft, then in the yard: the same speed on both sides of the splice
  const plate0 = V(start.x - .10, 2.52, start.z + 2.3), up = 15.5;
  const inShaft = track([[0, [plate0.x, 7.2, plate0.z], [0, -6, 0]], [.40, plate0.toArray(), [0, -13, 0], [0, 1.6, 0]], [.56, [plate0.x, plate0.y + .07, plate0.z], [0, 0, 0]], [HIT, [plate0.x, plate0.y - .02, plate0.z], [0, -.3, 0], [0, 2.6, 0]], [1.30, [plate0.x, plate0.y + .22, plate0.z], [0, .9, 0]], [SPLICE, [plate0.x, plate0.y + 4.6, plate0.z], [0, up, 0]]]);
  const inYard = track([[SPLICE, [PIT.x, -7.2, 0], [0, up, 0]], [2.26, [PIT.x + .35, -.5, .1], [2.4, 12.5, .4]], [2.70, [-10.4, 3.25, .5], [10.5, 2.6, 1.6]], [3.28, [-2.6, 2.55, 1.5], [15.8, -.6, .5]], [3.80, [5.6, 5.5, 1.0], [14.6, 9.6, -1.8]], [4.26, [11.6, 9.8, .2], [8.0, 4.4, -1.0]], [LET, [HOLE.x + .10, 10.5, 0], [0, 0, 0]], [5.2, [HOLE.x - .7, 10.5, 0], [0, 0, 0]], [6, [HOLE.x - .1, 10.6, 0]]]);
  // the camera, measured from the middle of the metal
  const off = track([[0, [-.3, .55, 5]], [.42, [-.55, .62, 3.5]], [GO, [-.62, .10, 2.75]], [HIT, [-.70, -.60, 2.62], [.2, -1.2, -.4]], [SPLICE, [-.30, -1.12, 2.30], [.5, -.1, .1]], [2.35, [.5, -1.02, 2.4]], [2.9, [1.45, -.30, 2.15]], [3.45, [1.75, -.62, 1.85]], [4.0, [.75, -.62, 2.2]], [CUT, [-.45, -.62, 2.75]], [4.95, [-.7, .15, 2.9]], [ROOF, [-.75, .70, 2.9]], [SPLASH, [-.9, 1.05, 3.6]], [S, [-1, 1.4, 5.2]]]);
  const fov = track([[0, 40], [HIT, 41], [SPLICE, 46], [2.7, 47], [3.4, 53], [4.2, 48], [CUT, 42], [5.1, 46], [S, 43]]);
  // threads and spikes share one order: a hexagon under the plate, a straight row in the loom
  const root = []; for (let j = -7; j <= 7; j++) for (let i = -9; i <= 9; i++) { const x = (i + j * .5) * STEP * .4, z = j * STEP * .3464; if (x * x + z * z < .4) root.push([x, z, Math.hypot(x, z)]); } root.sort((a, b) => a[2] - b[2]); root.length = Math.min(N, root.length); const row = root.map((p, i) => i).sort((a, b) => root[a][0] - root[b][0]), seat = []; row.forEach((id, i) => seat[id] = i / (root.length - 1));
  // Dot while it hangs on its threads: a heavy body drawn up into a crown of necks, one under each of the strongest threads
  const NECK = []; for (let j = -3; j <= 3; j++) for (let i = -4; i <= 4; i++) { const x = (i + j * .5) * .235, z = j * .2035, d = Math.hypot(x, z); if (d < .60) NECK.push([x, z, d]); } NECK.sort((a, b) => a[2] - b[2]); NECK.length = Math.min(30, NECK.length);
  const hung = (w, h, reach, close) => ({ melt: .075, slabs: [[0, h, 0, w, h * .98, w, 0, 1], [0, h * .72, 0, w * .82, h * .70, w * .82, 0, 1]], limbs: NECK.map(([x, z, d], i) => { const k = d / .62, s = w * .92 / .60, X = x * s, Z = z * s, y = h + h * .94 * Math.sqrt(Math.max(0, 1 - (X / w) ** 2 - (Z / w) ** 2)); return [X * .92, y - .06, Z * .92, .060, x * close, y + reach * (1.15 - .55 * k * k) * (.82 + .36 * ((i * 7) % 5) / 4), z * close, .004]; }) });
  const dome = { melt: .06, slabs: [[0, .46, 0, RX / .9, RY / .9, RX / .9, 0, 1]], limbs: [] }, loaf = { melt: .10, slabs: [[0, .30, 0, .53, .30, .53, 0, 1]], limbs: [] }, squat = hung(.66, .33, .36, 1), tall = hung(.42, .62, .66, .86), mean = { melt: .075, slabs: squat.slabs.map((l, i) => l.map((v, j) => lerp(v, tall.slabs[i][j], .5))), limbs: squat.limbs.map((l, i) => l.map((v, j) => lerp(v, tall.limbs[i][j], .5))) }, RING = 4.90, ring = t => lerp(.5 + .5 * Math.sin((t - RING) * 12.2) * Math.exp(-.85 * Math.max(0, t - RING)), 1, ramp(t, 5.86, SPLASH));   // caught by its threads it stretches, gathers and stretches again
  const splash = { melt: .12, slabs: [[0, .04, 0, .74, .075, .56, 0, 1], [0, .10, 0, .30, .14, .26, 0, 1]], limbs: Array.from({ length: 13 }, (_, i) => { const a = i / 13 * 6.283 + .2, c = Math.cos(a), s = Math.sin(a), q = 1 + .16 * Math.sin(i * 2.4); return [c * .54, .06, s * .40, .06, c * .74 * q, .24 + .12 * Math.sin(i * 1.9), s * .56 * q, .020]; }).concat([0, 1, 2, 3, 4].map(i => { const x = -.4 + i * .2; return [x, .08, -.1, .05, x * 1.1, .42 + .1 * (i % 2), -.32, .008]; })) };
  const P = V(), P1 = V(), P2 = V(), rope = V(), C = V(), pos = V(), look = V(), lean = V(), q = new T.Quaternion(), Y = V(0, 1, 0), tmp = V(), shake = V(), a = V(), b = V(), O = V(), D = V();
  const dropY = t => .5 * G * Math.max(0, t - LET) ** 2, face = (t, v) => t < SPLICE ? inShaft(t, v) : inYard(t, v);
  const hang = (t, v) => { const path = t < SPLICE ? inShaft : inYard, h = .11, t0 = t < SPLICE ? clamp(t, h, SPLICE - h) : clamp(t, SPLICE + h, 6 - h); path(t0 - h, P1); path(t0 + h, P2); path(t0, v); v.multiplyScalar(-2).add(P1).add(P2).multiplyScalar(.30 / (h * h)); if (t < SPLICE) v.set(0, 0, 0); v.y = G; return v.normalize(); };
  const at = (t, v) => { face(t, v); v.addScaledVector(hang(t, tmp), -.36); return v; }, C0 = at(CUT, V()), v0 = C0.clone().sub(at(CUT - .02, V())).multiplyScalar(50).clampLength(0, 2.4), seen = track([[UP, .236], [HIT, -.05], [HIT + .35, -.26], [CUT, -.26], [SWAP, .036]]);
  let was = 0; const life = () => { dot.tail = dot.flow = 1; };
  return {
    seconds: S, flood: 0, sets: [scene, { scene, bring: [mag] }, { scene: B.scene, bring: [mag] }], scene,
    update(u, dt) {
      const t = u * S, home = t < SPLICE, there = t >= ROOF, world = home ? A.scene : there ? B.scene : scene, on = t < CUT, U = hair.u;
      if (home) film.room(A, u, dt); if (there) film.room(B, u, dt); if (mag.parent !== world && !there) world.add(mag); mag.visible = !there; const thr = there ? B.scene : scene; if (warp.parent !== thr) thr.add(warp); const cg = t < UP ? scene : world; if (set.cards.parent !== cg) cg.add(set.cards); set.cards.visible = t < SPLASH;
      this.exposure = home ? lerp(A.exposure ?? 1.7, 1.66, ramp(t, .3, SPLICE)) : there ? lerp(1.66, B.exposure ?? 1.7, ramp(t, 5.5, S)) : 1.66; this.bloom = home ? A.bloom : there ? B.bloom : .24;
      // the magnet, hanging at the angle its own movement gives it
      face(t, P); hang(t, rope); mag.position.copy(P); mag.quaternion.setFromUnitVectors(Y, rope); mag.lamps.material.color.set('#ff7a22').multiplyScalar(on ? (t > UP ? 8 : 2.5) : .15); mag.under.material.color.set('#ff5a14').multiplyScalar(on ? .9 : .02);
      hang(t - .09, lean).sub(rope).applyQuaternion(q.copy(mag.quaternion).invert()).multiplyScalar(2.1); lean.y *= .3;
      if (on) at(t, C); else { C.copy(C0).addScaledVector(v0, (1 - Math.exp(-7 * (t - CUT))) / 7); C.y -= dropY(t); const k = ramp(t, CUT, ROOF); C.x = lerp(C.x, HOLE.x, k); C.z *= 1 - k; }
      dot.rotation.set(0, 0, 0); dot.glow = lerp(.055, .10, ramp(t, .2, 1)); dot.ripple = .06; dot.look(null); dot.u.uRough.value = .055 * (1 - ramp(t, .1, UP)); let own = true, upright = false;
      if (t < HIT) {                                                                            // in the sealed room: it goes smooth, stands on end, and jumps
        const j = span(t, GO, HIT), g = ease(span(t, UP, .78)), rise = .34 * j + .66 * j * j, crouch = bump(span(t, .70, GO + .06)); own = t < UP; upright = !own; dot.scale = lerp(size, 1.18, ramp(t, .08, UP));
        if (own) mix(dot, A.dot.shape, loaf, ramp(t, .10, UP - .02)); dot.rotation.y = lerp(A.dot.turn, 0, ramp(t, .1, UP));
        const ry = .30 * 1.18 * (1 - .20 * crouch) * (1 + 1.1 * bump(j) + .25 * j), rx = .53 * 1.18 * (1 + .10 * crouch) / Math.sqrt(1 + 1.1 * bump(j)); U.uRad.value.set(rx, ry, rx);
        at(HIT, D); C.copy(start); C.y += .30 * 1.18 - .07 * crouch; C.x = lerp(C.x, D.x, ease(clamp(j * 1.1))); C.z = lerp(C.z, D.z, ease(clamp(j * 1.25))); C.y = lerp(C.y, D.y, rise);
        U.uH.value = .52 * g * (1 + .10 * Math.sin(t * 31) * (1 - j)) * (1 - .45 * j); U.uWake.value = .12 + 1.0 * g; U.uHum.value = calm ? .05 : .16; U.uT.value = t; U.uBend.value = -.30; U.uTail.value = .75 * bump(span(t, GO - .04, HIT + .03)); U.uSag.value = 0; U.uLean.value.set((D.x - C.x) * .25, .45, -(D.z - C.z) * .22 * (1 - j)).multiplyScalar(g); U.uEye.value.copy(dot.eye);
      } else if (t < SWAP) {                                                                    // on the magnet: Dot is the skin of spikes
        own = false; const s = t - HIT, out = t < CUT ? 1 : Math.exp(-(t - CUT) * 11) * Math.cos((t - CUT) * 26); dot.scale = .9;
        const surge = 1 + .55 * Math.exp(-s * 5.5) * Math.sin(s * 21) + .40 * bump(span(t, 3.98, CUT + .05)); U.uH.value = .42 * ease(clamp(s / .16)) * surge * out; U.uWake.value = clamp(.12 + s / .34); U.uHum.value = (calm ? .05 : .13) + .10 * bump(span(t, 3.9, 4.7)); U.uT.value = t; U.uBend.value = .46; const fl = 1 + .30 * Math.exp(-s * 8) * Math.cos(s * 24); U.uRad.value.set(RX * Math.sqrt(fl), RY / fl, RX * Math.sqrt(fl)); U.uTail.value = 0; U.uSag.value = .06 * ramp(t, CUT, SWAP); U.uLean.value.copy(lean).clampLength(0, .75); U.uEye.value.copy(dot.eye);
      } else {                                                                                  // falling: a heavy drop on a hundred threads
        dot.scale = lerp(.9, B.dot.size, ramp(t, 4.9, SPLASH + .1)); const w = span(t, SPLASH, SPLASH + .16), hit = SPLASH - t; dot.floor = there ? 0 : -3;
        if (!there) { if (t < RING) mix(dot, dome, mean, span(t, SWAP, RING)); else mix(dot, squat, tall, ring(t)); }
        else { C.copy(goal); if (hit > 0) { C.y += G * (SPLASH - LET) * hit - .5 * G * hit * hit; mix(dot, squat, tall, ring(t)); } else if (w < 1) mix(dot, tall, splash, land(w, .6)); else mix(dot, splash, B.dot.shape, ramp(t, SPLASH + .14, S - .06)); C.y += .46 * dot.scale; dot.rotation.y = B.dot.turn * ramp(t, ROOF, S); }
      }
      // Dot's own place: always the middle of the metal, a little under the plate so that it mirrors the yard and not the magnet
      dot.position.copy(C); dot.position.y += t < SWAP ? seen(t) - .5 * dot.scale : -.46 * dot.scale; if (t < UP) { dot.position.copy(start); dot.floor = 0; } else if (t < SWAP) dot.floor = -3; if (t >= SPLASH) dot.position.copy(goal);
      if (t <= 0) { film.settle(A); dot.glow = .055; dot.u.uRough.value = .055; }
      dot.tail = t < UP || t > SPLASH + .05 ? 1 : 0; dot.flow = t < UP || t > SPLASH ? 1 : .45; if (!own) dot.quiet?.(); if (was < SPLASH && t >= SPLASH && t < S && ctx.app.frozen == null && !calm) dot.spill?.(4, tmp.set(0, 1.5, .4), .5); was = t; body(dot, own); hair.visible = !own && !there; const hp = upright ? A.scene : mag; if (hair.parent !== hp) hp.add(hair); if (upright) { hair.position.copy(C); hair.rotation.set(Math.PI, 0, 0); } else { hair.position.set(0, -.03, 0); hair.rotation.set(0, 0, 0); if (t > CUT) hair.position.add(tmp.copy(C).sub(P).applyQuaternion(q)).y += .36; } set.cards.position.copy(C);
      // threads: fast at the points where the spikes held on
      warp.visible = t > CUT + .02 && t < S - .03; if (warp.visible) {
        const cut = t - CUT, toRow = ramp(t, ROOF - .1, SPLASH + .12), snap = ease(span(t, SPLASH + .20, S - .05)), thin = lerp(.013, .0048, ramp(t, CUT, ROOF + .3)) * (1 - ramp(t, S - .22, S - .04)), w = .9; warp.u.uT.value = t; warp.u.uWave.value = (.012 + (calm ? 0 : .03) * Math.exp(-2.4 * Math.max(0, t - SWAP))) * (1 - snap); warp.u.uBeads.value = 1 - ramp(t, CUT + .1, CUT + 1.0); warp.u.uEye.value.copy(dot.eye); warp.u.uLight.value.set('#b98cff').multiplyScalar(.35 * ramp(t, ROOF - .5, SPLASH));
        for (let i = 0; i < root.length; i++) { const r = root[i], x = seat[i], late = clamp((cut - .02 - r[2] * .10) / .12), s = own ? lerp(.86, .52, ramp(t, SWAP, ROOF)) : .96, y = own ? .40 * (t < RING ? 1 : lerp(.8, 1.5, ring(t))) * dot.scale * Math.sqrt(Math.max(0, 1 - r[2] * r[2] * 2.2)) + lerp(0, .16, ramp(t, SWAP, 5.2)) : .10;
          if (!there) { a.set(r[0], 0, r[1]).applyQuaternion(mag.quaternion).add(mag.position); b.set(r[0] * s, y, r[1] * s).add(C); if (own && i < NECK.length) { const l = dot.u.uB.value[i]; b.set(l.x, l.y - .02, l.z).multiplyScalar(dot.scale).add(dot.position); } }
          else { const e = clamp(snap * 1.35 - .42 * Math.abs(x - .5)), wx = -.62 + x * 3.44; a.set(lerp(goal.x + r[0], wx, toRow), lerp(16, 6.34, toRow), lerp(goal.z + r[1], -1.02, toRow)); b.set(goal.x + r[0] * lerp(s, 1.0, toRow) * 1.15, t < SPLASH ? C.y + y : .05, goal.z + r[1] * lerp(s, .7, toRow)); b.y = Math.max(b.y, .05); if (t < SPLASH && i < NECK.length) { const l = dot.u.uB.value[i]; b.set(l.x, l.y - .02, l.z).multiplyScalar(dot.scale).add(dot.position); } if (e > 0) { tmp.set(wx, .95 + .5 * e, -1.0); b.lerp(tmp, e); } }
          warp.put(i, a.x, a.y, a.z, b.x, b.y, b.z, thin * late, .034 * late * (1 - snap)); }
        warp.done(); }
      // yard life, and only the yard's
      if (!home && !there) { set.cars.update(t + 40); set.rain.position.set(C.x, -4, C.z - 2); set.rain.update(t + 9); set.mist.update(t + 5); const tx = P.x + rope.x * (25 - P.y) / rope.y, tz = P.z + rope.z * (25 - P.y) / rope.y; set.boom.rotation.y = Math.atan2(tx - set.boom.position.x, tz - set.boom.position.z); }
      off(t, pos); if (ctx.camera.aspect < .85) pos.multiplyScalar(t < HIT ? 1.1 : 1.22); pos.add(C); look.copy(C); look.y += lerp(.02, .34, ramp(t, CUT, ROOF)) * (1 - ramp(t, SPLASH - .2, S)) - .12 * bump(span(t, HIT, CUT)); if (!home) look.x += .22 * bump(span(t, 2.4, 4.2)); if (t < HIT) { look.y += .34 * (1 - ramp(t, GO, HIT)); }
      if (!calm) { pos.addScaledVector(shudder(t - .40, shake), .025); pos.addScaledVector(shudder(t - HIT, shake), .045); pos.addScaledVector(shudder(t - CUT, shake), .05); pos.addScaledVector(shudder(t - SPLASH, shake), .05); }
      if (u >= 1) { film.settle(B); life(); } const shot = film.frame(u, world, pos, look, fov(t), home ? 1 - ramp(t, 0, .66) : 0, there ? ramp(t, 5.75, S) : 0); ctx.camera.updateMatrixWorld(); return shot;
    },
    dispose() { life(); body(dot, true); dot.u.uRough.value = 0; free(set.cards); free(hair); free(warp); free(mag); free(scene); }
  };
}
