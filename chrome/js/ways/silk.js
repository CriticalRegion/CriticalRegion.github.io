// The loom to the booths. Dot is one sheet of liquid silk: the wind takes it down the avenue, round a lamp post, and on to a tailor's dummy, which turns its head.
import * as T from 'three';
import { bump, clamp, ease, lerp, span } from '../engine/maths.js';
import { hand, shudder, track } from '../engine/motion.js';
import { V, body, free, morph, ramp, reel } from './lib/magnet-film.js';
import { NX, NY, sheet } from './lib/silk-sheet.js';
import { DUMMY, FORM, POST, avenue } from './lib/silk-avenue.js';

const S = 7, OUT = 1.62, TIGHT = 5.16, IN = 6.0, LONG = 3.5;
export default async function silk(ctx, A, B) {
  const { kit, dot, calm } = ctx, film = reel(ctx, A, B, S, [[.03, 'stretch'], [.12, 'whoosh'], [.24, 'wind'], [.43, 'rip'], [.52, 'whoosh', { k: 1.3 }], [TIGHT / S, 'punch'], [.79, 'stretch'], [IN / S, 'clink'], [.95, 'drip']]);
  const set = await avenue(ctx), scene = set.scene, cloth = sheet(ctx), mix = morph(); scene.add(cloth);
  // the way it goes. The sheet runs along this line like a ribbon, so whatever the line winds round, the silk winds round. [x, y, z, height, how loose]
  const K = [], at = {}, add = (...p) => K.push(p), [px, pz] = POST, [dx, dz] = DUMMY; add(-.9, .72, 2.5, 1.5, .5); add(.8, 1.0, 2.3, 1.7, .6); add(2.4, 1.5, 2.6, 1.9, .9); add(3.05, 2.0, 4.0, 2.0, 1); add(2.0, 2.3, 5.9, 2.0, 1); add(.4, 2.4, 7.9, 2.0, 1); add(-.9, 2.55, 11, 2.1, 1.1); add(-1.1, 2.8, 15, 2.1, 1.2); add(.1, 3.0, 19.5, 2.1, 1.2); add(.9, 2.8, 23.6, 2.0, 1); add(1.35, 2.65, 26.2, 1.9, .5);
  at.post = K.length; for (let i = 0; i <= 13; i++) { const a = Math.PI - i * .5236, q = .17 + .012 * i; add(px + Math.cos(a) * q, 2.62 - i * .012, pz + Math.sin(a) * -q * -1, 1.75, .06); } at.off = K.length; add(px - .6, 2.45, pz + 1.5, 1.8, .6); add(.7, 2.2, 31.5, 1.95, 1.1); add(-.6, 1.9, 35.4, 1.9, 1.1); add(-1.5, 1.72, 39, 1.6, .8); at.near = K.length;
  for (let i = 0; i <= 30; i++) { const a = Math.PI + i * .5236, k = Math.min(1, i / 14), q = lerp(1.05, .245, 1 - (1 - k) ** 2); add(dx + Math.cos(a) * q * 1.16, lerp(1.68, 1.52, k), dz - Math.sin(a) * q * lerp(1, .74, k), lerp(1.5, .92, k), .5 * (1 - k)); }
  const M = 12, n = (K.length - 1) * M, tab = new Float32Array((n + 1) * 6), mark = []; for (let i = 0; i <= n; i++) { const s = Math.min(K.length - 2, i / M | 0), f = i / M - s, a = K[Math.max(0, s - 1)], b = K[s], c = K[s + 1], d = K[Math.min(K.length - 1, s + 2)]; for (let j = 0; j < 5; j++) tab[i * 6 + 1 + j] = .5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f ** 3); if (i) tab[i * 6] = tab[i * 6 - 6] + Math.hypot(tab[i * 6 + 1] - tab[i * 6 - 5], tab[i * 6 + 2] - tab[i * 6 - 4], tab[i * 6 + 3] - tab[i * 6 - 3]); if (i % M === 0) mark.push(tab[i * 6]); }
  const total = tab[n * 6], o = new Float32Array(5), read = d => { d = clamp(d, 0, total - .001); let a = 0, b = n; while (b - a > 1) { const m = a + b >> 1; if (tab[m * 6] <= d) a = m; else b = m; } const f = (d - tab[a * 6]) / (tab[b * 6] - tab[a * 6] || 1); for (let j = 0; j < 5; j++) o[j] = lerp(tab[a * 6 + 1 + j], tab[b * 6 + 1 + j], f); return o; };
  const head = track([[0, LONG], [.35, LONG + .1], [1.0, mark[3] + 1.2, 7], [OUT, mark[6] + .4, 9.5], [2.5, mark[9], 12], [2.86, mark[at.post] + 1.0, 7], [3.38, mark[at.off] - .1, 3.4], [3.75, mark[at.off + 1] + 1.7, 11], [4.3, mark[at.near] + .4, 13.5], [TIGHT, total - .02, 0]]);
  // the stranger: the coat of the next room, with somebody's head in it
  const J = B.dot.shape, person = (yaw, up) => { const L = J.limbs.map(l => [...l]), Q = J.slabs.map(s => [...s]), c = Math.cos(yaw), s = Math.sin(yaw), y = 1.126 - .15 * (1 - up), h = Math.max(up, .02); L[28] = [0, .99, -.006, .038, 0, 1.0 + .07 * up, -.002, .034]; L[29] = [s * .046, y + .012, c * .046 + .004, .020 * h, s * .068, y - .020, c * .068 + .004, .015 * h]; Q[3] = [0, y, .004, .056 * h, .078 * h, .064 * h, 0, 1]; Q[4] = [0, .80, -.004, .098, .20, .062, 0, 1]; Q[5] = [0, .955, -.004, .125, .085, .062, 0, 1]; return { melt: J.melt, limbs: L, slabs: Q }; }, away = person(2.1, 1), facing = person(-.12, 1), half = person(1.0, 1);
  const torso = { melt: .05, slabs: [[0, .84, 0, .150, .20, .10, 0, 1], [0, .95, 0, .165, .09, .09, 0, 1], J.slabs[2], [0, 1.02, -.004, .045, .07, .045, 0, 1], away.slabs[4], away.slabs[5]], limbs: J.limbs.map((l, i) => i === 28 ? away.limbs[28] : [l[0] * .5, clamp(l[1], .72, .98), l[2] * .3, .01, l[4] * .5, clamp(l[5], .72, .98), l[6] * .3, .01]) }, thin = { melt: .1, slabs: [[0, .012, 0, .80, .018, .5, 0, 1]], limbs: [] };
  const wide = y => { if (y <= FORM[1][1]) return FORM[1][0]; for (let i = 2; i < FORM.length; i++) if (y < FORM[i][1]) return lerp(FORM[i - 1][0], FORM[i][0], (y - FORM[i - 1][1]) / (FORM[i][1] - FORM[i - 1][1])); return .06; };
  const foot = V(dx, 0, dz), goal = B.dot.at.clone(), C = V(), C2 = V(), pos = V(), look = V(), tmp = V(), shake = V(), prev = V();
  const off = track([[0, [-1.2, 1.2, 6]], [.8, [-1.3, .35, 4.7]], [OUT, [-1.0, -.35, 3.9]], [2.1, [1.5, -.75, 3.9]], [2.7, [-1.7, -.35, 4.0]], [3.2, [-2.4, -.1, 2.8]], [3.7, [-1.9, .15, 3.9]], [4.3, [.9, .05, 3.7]], [4.8, [1.2, .15, 2.9]], [TIGHT, [.45, .20, 2.5]], [IN, [-.12, .34, 2.15]], [S, [-.5, .3, 3.2]]]), fov = track([[0, 42], [OUT, 48], [2.6, 54], [3.2, 44], [4.2, 52], [TIGHT, 40], [S, 40]]);
  const pool = A.dot.at, c0 = Math.cos(A.dot.turn || 0), s0 = Math.sin(A.dot.turn || 0), D = cloth.data;
  const place = t => { // every point of the sheet, from the time alone
    const h = head(t), tight = ramp(t, TIGHT - .34, TIGHT + .02), shut = lerp(1.13, .7, ramp(t, TIGHT + .02, TIGHT + .22)); let X = 0, Y = 0, Z = 0;
    for (let i = 0; i < NX; i++) { const a = i / (NX - 1), d = h - (1 - a) * LONG, p = read(d + .05), qx = p[0], qy = p[1], qz = p[2]; read(d - .05); let tx = qx - o[0], tz = qz - o[2]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; read(d); const w = o[4], x0 = o[0], y0 = o[1], z0 = o[2], H = o[3], g = t * 1.0;
      const fold = w * (.30 * Math.sin(d * 1.55 - g * 4.2) + .13 * Math.sin(d * 3.7 - g * 9 + 1) + .05 * Math.sin(d * 8.3 - g * 15)), roll = w * (.72 * Math.sin(d * .62 - g * 2.6 + .5) + .28 * Math.sin(d * 1.9 - g * 6)), flap = (1 - a) ** 2 * w * .25 * Math.sin(g * 17), cr = Math.cos(roll), sr = Math.sin(roll), up = ease(clamp((t - .10 - .30 * (1 - a)) / .62)), ax = (a - .5) * 2;
      for (let j = 0; j < NY; j++) { const b = j / (NY - 1) - .5, belly = w * (.16 * Math.cos(b * 5 + d * .8 - g * 5) + .07 * Math.sin(b * 11 - d * 2 + g * 8)), k = fold * (1 + .5 * b) + belly + flap * (.6 + b) + sr * b * H, y1 = y0 + cr * b * H + .10 * w * Math.sin(d * 2.4 - g * 5 + b * 3); let x = x0 - tz * k, y = Math.max(y1, .04), z = z0 + tx * k;
        if (up < 1) { const r = .5 * b * 2, fx = ax * 1.22 * Math.sqrt(1 - .42 * r * r * 4 * .5), fz = -b * 1.5 * Math.sqrt(1 - .42 * ax * ax), X0 = pool.x + fx * c0 + fz * s0, Z0 = pool.z - fx * s0 + fz * c0; x = lerp(X0, x, up); z = lerp(Z0, z, up); y = lerp(.03 + .10 * up * (1 - up), y, up * up); }
        if (tight > 0) { const ex = x - dx, ez = z - dz, w1 = wide(y) * shut, R = Math.hypot(ex / w1, ez / (w1 * .68)) || 1, e = lerp(1, Math.min(1, (1 + .06 * (1 - a)) / R), tight); x = dx + ex * e; z = dz + ez * e; }
        const q = (j * NX + i) * 4; D[q] = x; D[q + 1] = y; D[q + 2] = z; X += x; Y += y; Z += z; } }
    C.set(X, Y, Z).multiplyScalar(1 / (NX * NY)); cloth.done(); };
  // where the lens believes the sheet is: an average over a third of a second, so that it has weight
  const mid = (t, v) => { v.set(0, 0, 0); let W = 0; for (let i = -4; i <= 4; i++) { const d = head(clamp(t + i * .05, 0, S)) - LONG * .5, k = 5 - Math.abs(i); read(d); v.x += o[0] * k; v.y += o[1] * k; v.z += o[2] * k; W += k; } return v.divideScalar(W); };
  let was = 0; const life = () => { dot.tail = dot.flow = 1; body(dot, true); };
  return {
    seconds: S, flood: 0, sets: [scene],
    update(u, dt) {
      const t = u * S, home = t < OUT, there = t >= IN, world = home ? A.scene : there ? B.scene : scene; if (home) film.room(A, u, dt); if (there) film.room(B, u, dt); if (cloth.parent !== world && !there) world.add(cloth); const cw = there ? scene : world; if (set.cards.parent !== cw) cw.add(set.cards); set.cards.visible = t > .15;
      this.exposure = there ? lerp(1.6, B.exposure ?? 1.7, ramp(t, IN, S)) : home ? A.exposure ?? 1.7 : 1.6; this.bloom = there ? B.bloom : home ? A.bloom : .24; dot.ripple = .1; dot.look(null); let own = false; cloth.visible = t > .08 && t < TIGHT + .22 && !there;
      if (cloth.visible) { place(t); cloth.u.uT.value = t; cloth.u.uRim.value = .021 * ramp(t, .1, .5) * (1 - .6 * ramp(t, TIGHT - .4, TIGHT)); cloth.u.uRip.value = .05; cloth.u.uEye.value.copy(dot.eye); }
      if (t < .52) { own = true; dot.position.copy(pool); dot.scale = A.dot.size; dot.rotation.set(0, A.dot.turn || 0, 0); dot.floor = 0; mix(dot, A.dot.shape, thin, ramp(t, .02, .46)); if (t <= 0) film.settle(A); }
      else if (t < TIGHT) { const a = ramp(t, .52, 1.3), b = ramp(t, 4.45, TIGHT); dot.scale = lerp(lerp(A.dot.size, 1, a), B.dot.size, b); dot.rotation.set(0, 0, 0); tmp.copy(pool); tmp.y += A.dot.size * .5; dot.position.copy(tmp).lerp(C, a); tmp.copy(foot); tmp.y += B.dot.size * .5; dot.position.lerp(tmp, b); dot.position.y -= dot.scale * .5; dot.floor = -3; }
      else { own = true; dot.scale = B.dot.size; dot.position.copy(there ? goal : foot); dot.rotation.set(0, B.dot.turn || 0, 0); dot.floor = there ? 0 : -3; dot.glow = .035; dot.u.uRough.value = .12 * ramp(t, TIGHT, IN);
        if (t < TIGHT + .40) mix(dot, torso, away, ease(span(t, TIGHT + .06, TIGHT + .42))); else if (t < 5.72) mix(dot, away, half, ease(span(t, 5.48, 5.72)) ** 1.0); else if (t < 6.42) mix(dot, half, facing, ramp(t, 5.72, 5.94)); else mix(dot, facing, J, ramp(t, 6.42, 6.86)); }
      dot.tail = own ? .4 : 0; dot.flow = own ? .7 : 1; if (!own) dot.quiet?.(); if (was < TIGHT && t >= TIGHT && t < TIGHT + .3 && ctx.app.frozen == null && !calm) { dot.knock?.(tmp.set(.5, .1, -1), .8); } was = t; set.doll.visible = t < TIGHT + .02; body(dot, own); set.cards.position.copy(there ? goal : t > TIGHT ? foot : C); if (t > TIGHT) set.cards.position.y += 1.5;
      if (!home && !there) { for (const s of set.signs) s.update?.(t, calm); set.rain.position.set(C.x, 0, C.z + 1); set.rain.update(t + 5); set.steam.update(t + 5); set.cars.update(t + 12); }
      // the lens
      off(t, pos); mid(t, C2); const f = ramp(t, 4.45, TIGHT); tmp.copy(there ? goal : foot); tmp.y += lerp(1.42, 1.50, ramp(t, TIGHT, IN - .1)); C2.lerp(tmp, f); if (there) C2.copy(tmp); if (ctx.camera.aspect < .85) pos.multiplyScalar(1.12); pos.add(C2); pos.y = Math.max(pos.y, .35); look.copy(C2); if (!calm) { pos.addScaledVector(hand(t, 1, shake), .02); pos.addScaledVector(shudder(t - TIGHT, shake), .05); }
      if (u >= 1) { film.settle(B); dot.glow = .035; dot.u.uRough.value = .12; life(); own = true; } return film.frame(u, world, pos, look, fov(t), home ? 1 - ramp(t, .05, 1.0) : 0, there ? ramp(t, IN + .12, S) : 0);
    },
    dispose() { life(); cloth.drop(); for (const s of set.signs) s.dispose?.(); free(set.cards); free(cloth); free(scene); }
  };
}
