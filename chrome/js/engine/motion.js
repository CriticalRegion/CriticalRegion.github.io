// How things move. Everything here is a pure function of time, so a journey can be hurried, frozen or played backwards.
// Times may be in seconds or 0..1, as long as you use the same for the keys and the question.
import { Vector3 } from 'three';
import { clamp, ease, lerp, span } from './maths.js';

const list = v => typeof v === 'number' ? [v] : Array.isArray(v) ? v : [v.x, v.y, v.z];

/** A smooth path through timed points that does NOT stop at each one. Works for vectors and for plain numbers.
 *  A key is [time, value], or [time, value, velocity] to say how fast it goes through, or [time, value, speedIn, speedOut] for a bounce.
 *  It starts and ends at rest unless you give those keys a velocity. Vectors run on a curve with no kinks in speed; numbers never overshoot their keys
 *  (pass { free: true } to let them, { tight: true } to stop vectors doing it).
 *    const p = track([[0, home], [.8, [1, 2, 0]], [1.4, [4, .5, 0], [6, -9, 0], [6, 7, 0]], [2.6, away]]);
 *    p(t, dot.position);                 // writes into the vector you give, and returns it
 *    const size = track([[0, .3], [1, .9], [2, .5]]); dot.scale = size(t);
 *    p.velocity(t, v)                    // units a second, for spill(), knock(), or pointing something along the path */
export function track(keys, o = {}) {
  const n = keys.length, T = keys.map(k => k[0]), P = keys.map(k => list(k[1])), D = P[0].length, num = typeof keys[0][1] === 'number', tight = o.tight ?? (num && !o.free);
  const inn = keys.map(k => k[2] == null ? null : list(k[2])), out = keys.map((k, i) => k[3] == null ? inn[i] : list(k[3])), zero = Array(D).fill(0); out[0] ||= inn[0] ||= zero; inn[n - 1] ||= out[n - 1] ||= zero;
  if (n > 1) for (let d = 0; d < D; d++) {                  // the speeds we were not told: the ones that keep the acceleration continuous
    let a = 0; const mi = [], mo = []; while (a < n - 1) { let b = a + 1; while (b < n - 1 && !inn[b]) b++;
      const m = b - a, v = Array(m + 1); v[0] = out[a][d]; v[m] = inn[b][d];
      if (m > 1) { const lo = [], di = [], up = [], rh = []; for (let i = 1; i < m; i++) { const h0 = T[a + i] - T[a + i - 1], h1 = T[a + i + 1] - T[a + i], s0 = (P[a + i][d] - P[a + i - 1][d]) / h0, s1 = (P[a + i + 1][d] - P[a + i][d]) / h1; lo[i] = h1; di[i] = 2 * (h0 + h1); up[i] = h0; rh[i] = 3 * (h1 * s0 + h0 * s1); }
        rh[1] -= lo[1] * v[0]; rh[m - 1] -= up[m - 1] * v[m]; for (let i = 2; i < m; i++) { const w = lo[i] / di[i - 1]; di[i] -= w * up[i - 1]; rh[i] -= w * rh[i - 1]; } for (let i = m - 1; i > 0; i--) v[i] = (rh[i] - (i < m - 1 ? up[i] * v[i + 1] : 0)) / di[i];
        if (tight) for (let i = 1; i < m; i++) { const s0 = (P[a + i][d] - P[a + i - 1][d]) / (T[a + i] - T[a + i - 1]), s1 = (P[a + i + 1][d] - P[a + i][d]) / (T[a + i + 1] - T[a + i]); v[i] = s0 * s1 <= 0 ? 0 : Math.sign(s0) * Math.min(Math.abs(v[i]), 3 * Math.min(Math.abs(s0), Math.abs(s1))) * (v[i] * s0 > 0 ? 1 : 0); } }
      for (let i = 0; i < m; i++) { mo[a + i] = v[i]; mi[a + i + 1] = v[i + 1]; } a = b; }
    (o._o ||= [])[d] = mo; (o._i ||= [])[d] = mi;
  }
  const O = o._o, I = o._i, own = new Vector3(), res = Array(D); delete o._o; delete o._i;
  const at = (t, slope) => { let i = 0; while (i < n - 2 && t >= T[i + 1]) i++; const off = n < 2 || t < T[0] || t > T[n - 1], h = n > 1 ? T[i + 1] - T[i] : 1, x = clamp((t - T[i]) / h);
    for (let d = 0; d < D; d++) { const a = P[i][d], b = n > 1 ? P[i + 1][d] : a, m0 = n > 1 ? O[d][i] * h : 0, m1 = n > 1 ? I[d][i + 1] * h : 0;
      res[d] = slope ? off ? 0 : ((6 * x * x - 6 * x) * (a - b) + (3 * x * x - 4 * x + 1) * m0 + (3 * x * x - 2 * x) * m1) / h : x <= 0 ? a : x >= 1 ? b : (2 * x * x * x - 3 * x * x + 1) * a + (x * x * x - 2 * x * x + x) * m0 + (3 * x * x - 2 * x * x * x) * b + (x * x * x - x * x) * m1; } };
  const give = (v) => num ? res[0] : D === 3 ? (v || own).set(res[0], res[1], res[2]) : res.slice();
  const f = (t, v) => { at(t, false); return give(v); }; f.velocity = (t, v) => { at(t, true); return give(v || new Vector3()); }; f.start = T[0]; f.end = T[n - 1]; return f;
}

/** A true throw from a to b under gravity. height is how far the top of the arc is above the higher end. k runs 0..1 at a steady rate: do not ease it.
 *    const hop = arc(roof, street, 1.2); hop(k, dot.position); hop.velocity(k, seconds, v);
 *    hop.seconds()                       // how long this throw really takes, in metres and earth gravity. Go shorter for a snap, never much longer: it floats. */
export function arc(a, b, height = .5) {
  a = new Vector3(...list(a)); b = new Vector3(...list(b)); const top = Math.max(a.y, b.y) + Math.max(height, 1e-4), up = Math.sqrt(2 * (top - a.y)), down = Math.sqrt(2 * (top - b.y)), G = (up + down) ** 2, vy = up * Math.sqrt(G), own = new Vector3();
  const f = (k, v = own) => { k = clamp(k); return k >= 1 ? v.copy(b) : v.set(lerp(a.x, b.x, k), a.y + vy * k - .5 * G * k * k, lerp(a.z, b.z, k)); };
  f.velocity = (k, seconds = 1, v = new Vector3()) => v.set(b.x - a.x, vy - G * clamp(k), b.z - a.z).divideScalar(seconds); f.seconds = (g = 9.8) => Math.sqrt(G / g); f.top = up / (up + down); return f;
}

/** Arriving: quick in, a little too far, a long soft settle. 0 at 0, 1 at 1. It starts at full speed, so join it to something already moving.
 *    dot.position.lerpVectors(air, seat, land(span(u, .7, 1))); */
export const land = (t, over = 1) => { t = clamp(t); const w = 4 + 1.8 * over, f = x => 1 - Math.exp(-7 * x) * Math.cos(w * x); return t >= 1 ? 1 : f(t) / f(1); };
/** Getting ready: a small move back, then away. 0 at 0, 1 at 1, and it is going fast when it gets there, so follow it with something moving.
 *    dot.position.x = lerp(x0, x1, wind(span(u, 0, .3))); */
export const wind = (t, back = .12) => { t = clamp(t); let c = 0; for (let i = 0; i < 12; i++) c = Math.cbrt(back * 27 / 4 * (c + 1) ** 2); return t * t * ((c + 1) * t - c); };
/** wind and land in one: back a little, over, a little too far, still. For a move that starts and ends at rest.
 *    dot.position.lerpVectors(a, b, swing(span(u, .1, .5))); */
export const swing = (() => { const made = {}; return (t, back = .08, over = .05) => (made[back + '/' + over] ||= track([[0, 0], [.24, -back, 0], [.72, 1 + over, 0], [1, 1]], { free: true }))(clamp(t)); })();

/** A little life for a hand-held camera: three slow, unrelated drifts, each about -1..1. Multiply by a few millimetres or centimetres.
 *    pos.addScaledVector(hand(t), .012);   look.addScaledVector(hand(t, 7), .02);   leave it out when ctx.calm */
export const hand = (() => { const own = new Vector3(); return (t, seed = 1, v = new Vector3()) => { const f = (a, b) => .56 * Math.sin(t * a + b * seed * 1.7) + .30 * Math.sin(t * a * 2.17 + b * seed * 2.9 + 1) + .14 * Math.sin(t * a * 4.43 + b * seed * 4.1 + 2); return v.set(f(1.07, 1.3), f(1.31, 2.1), f(.83, 3.7)); }; })();
/** The camera taking a hit: a short shudder that dies away. since is seconds after the blow; nothing before it. Never use it when ctx.calm.
 *    pos.addScaledVector(shudder(t - hitTime), .05); */
export const shudder = (since, v = new Vector3()) => { if (since <= 0 || since > 1.2) return v.set(0, 0, 0); const k = Math.exp(-6.5 * since) * Math.min(1, since * 60); return v.set(.6 * Math.sin(since * 61 + 1), Math.sin(since * 73), .4 * Math.sin(since * 47 + 2)).multiplyScalar(k); };

const phone = c => c.phoneFov || Math.min(c.fov * 1.45, 80);
/** A camera with weight. It looks a little ahead of whatever runs along `path`, its body trails behind, and it joins the rooms' own cameras exactly.
 *    const cam = follow({ path: p, seconds: 6, offset: u => tmp.set(0, .5, 3), fov: 46, from: A.camera, to: B.camera, leave: [0, .14], join: [.72, 1] });
 *    ctx.app.view(null, cam(u));         // u is 0..1; path is asked for times in seconds (0..seconds)
 *  lead: seconds it looks ahead (.10). lag: seconds its body trails (.28). offset: a vector, or a function of u, from the thing to the camera. aim: added to where it looks.
 *  from / to may be left out in the middle of a film. At u = 0 and u = 1 the answer is the room's camera to the last digit. */
export function follow({ path, seconds = 1, offset, aim, lead = .10, lag = .28, fov = 45, phoneFov, from, to, leave = [0, .16], join = [.7, 1] }) {
  const s = { pos: new Vector3(), look: new Vector3(), fov: 45, phoneFov: 65 }, a = new Vector3(), read = (v, u) => typeof v === 'function' ? v(u) : v;
  const mean = (t, wide, v) => { v.set(0, 0, 0); let W = 0; for (let i = -5; i <= 5; i++) { const w = (1 - (i / 6) ** 2) ** 2; path(clamp(t + wide * i / 5, 0, seconds), a); v.addScaledVector(a, w); W += w; } return v.divideScalar(W); };  // an average over a stretch of time: smooth, and never a step behind itself
  const mix = (c, k) => { if (!c || k <= 0) return; if (k >= 1) { s.pos.copy(c.pos); s.look.copy(c.look); s.fov = c.fov; s.phoneFov = phone(c); return; } s.pos.lerp(c.pos, k); s.look.lerp(c.look, k); s.fov = lerp(s.fov, c.fov, k); s.phoneFov = lerp(s.phoneFov, phone(c), k); };
  return u => { const t = u * seconds; mean(t - lag * .5, lag, s.pos); mean(t + lead, lead + .06, s.look); const off = read(offset, u), up = read(aim, u); if (off) s.pos.add(off); if (up) s.look.add(up); s.fov = read(fov, u); s.phoneFov = read(phoneFov, u) ?? Math.min(s.fov * 1.45, 80); mix(from, 1 - ease(span(u, leave[0], leave[1]))); mix(to, ease(span(u, join[0], join[1]))); return s; };
}
