// What rain, rust, moss, soot and time do to a sign, pixel by pixel. Slow, so it runs in a worker of its own and the page never stops for it.
import { rng } from './maths.js';
const lerp = (a, b, k) => a + (b - a) * k, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
let N; const field = () => N ||= (() => { const n = 256, v = []; for (let o = 0; o < 4; o++) { const g = 4 << o, r = rng(40 + o * 31), t = Float32Array.from({ length: g * g }, r), f = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n * g, Y = y / n * g, a = X | 0, b = Y | 0, s = sm(0, 1, X - a), u = sm(0, 1, Y - b), q = (i, j) => t[(j % g) * g + i % g]; f[y * n + x] = lerp(lerp(q(a, b), q(a + 1, b), s), lerp(q(a, b + 1), q(a + 1, b + 1), s), u); } v.push(f); } return v; })();
export const noise = (x, y, s = 1) => { const f = field(), i = (((y * s) & 255) << 8) | ((x * s) & 255), j = (((y * s * .31 + 91) & 255) << 8) | ((x * s * .31 + 37) & 255); return f[0][j] * .34 + f[1][i] * .26 + f[2][i] * .22 + f[3][i] * .18; };

/** S: the sign's description. d, e, b: the pixels of its colour, light and height, changed in place. */
export function weather({ S, W, H, u, d, e, b, bolts, drips }) {
  const B = S.base, solid = !['none', 'glass'].includes(B), wire = H * .64, s0 = S.seed * 13;
  const metal = ['tin', 'enamel', 'corrugated', 'iron'].includes(B) || S.letters === 'cut', under = { ply: [120, 92, 58], concrete: [118, 120, 114], acrylic: [230, 226, 210], brass: [120, 80, 28] }[B] || [104, 48, 24];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4; if (!solid && d[i + 3] < 8) continue; const n = noise(x + s0, y, .9 / u), f = noise(x * 2.6 + s0, y * 2.6 + 50, 1 / u), edge = Math.min(x, W - x, y, H - y) / H, run = noise(x * 1.7 + s0, y * .10, 1 / u); let R = d[i], G = d[i + 1], Bl = d[i + 2], a = 1, h = b[i];
    if (S.fade) { const k = S.fade * (.45 + .55 * sm(.35, .7, n)) * (.6 + .4 * x / W), g = (R + G + Bl) / 3; R = lerp(R, g * .55 + 118, k * .62); G = lerp(G, g * .55 + 110, k * .62); Bl = lerp(Bl, g * .55 + 92, k * .62); }
    let near = 9; for (const k of bolts) near = Math.min(near, Math.hypot(x - k[0], y - k[1]) / H);
    if (S.chip) { const c = n * .62 + f * .38 + .26 * Math.exp(-edge * 15) + .30 * Math.exp(-near * 15) + (S.polished ? 0 : 0), t = .92 - S.chip * .30, k = sm(t, t + .025, c), rim = sm(t - .035, t, c) * (1 - k); if (k > 0) { const v = .55 + f * .8; R = lerp(R, under[0] * v, k); G = lerp(G, under[1] * v, k); Bl = lerp(Bl, under[2] * v, k); h = lerp(h, 70, k); if (B === 'glass') a = 1 - k; } R *= 1 - rim * .5; G *= 1 - rim * .6; Bl *= 1 - rim * .65; }
    if (S.rust) { let k = metal ? sm(.80 - S.rust * .22, .90 - S.rust * .22, n * .7 + f * .3 + .20 * Math.exp(-edge * 13) + .25 * Math.exp(-near * 18)) : 0; for (const q of drips) { const dx = Math.abs(x - q[0] - Math.sin(y * .02) * 3), dy = y - q[1]; if (dy > 0 && dy < q[3] && dx < q[2]) k = Math.max(k, (1 - dx / q[2]) * (1 - dy / q[3]) * q[4]); } const v = .5 + f * .9; R = lerp(R, 122 * v, k * .9); G = lerp(G, 56 * v, k * .9); Bl = lerp(Bl, 22 * v, k * .9); e[i] *= 1 - k * .75; e[i + 1] *= 1 - k * .85; e[i + 2] *= 1 - k * .9; }
    if (S.grime) { const k = S.grime * Math.min(1, .16 + .55 * Math.exp(-edge * 9) + .62 * sm(.44, .72, run)), m = 1 - k * .74; R *= m; G *= m * .985; Bl *= m * .95; const q = 1 - k * .5; e[i] *= q; e[i + 1] *= q * .97; e[i + 2] *= q * .88; }
    if (S.soot) { const k = S.soot * sm(.25, .8, n * .5 + (1 - y / H) * .55), m = 1 - k * .82; R *= m; G *= m; Bl *= m; e[i] *= 1 - k * .5; e[i + 1] *= 1 - k * .5; e[i + 2] *= 1 - k * .5; }
    if (S.water) { const l1 = wire + (noise(x, 9, .5 / u) - .5) * 60 * u, t1 = Math.exp(-(((y - l1) / (5 * u)) ** 2)) * .8 + Math.exp(-(((y - l1 - 54 * u) / (4 * u)) ** 2)) * .5, k = S.water * Math.min(1, t1 + (y > l1 ? .26 : 0)); R = lerp(R, 62, k * .6); G = lerp(G, 58, k * .6); Bl = lerp(Bl, 42, k * .6); }
    if (S.moss) { const k = S.moss * sm(.50, .66, n * .55 + f * .15 + (y / H) * .42), v = .5 + f; R = lerp(R, 34 * v, k); G = lerp(G, 58 * v, k); Bl = lerp(Bl, 26 * v, k); h = lerp(h, 190 * f + 40, k * .6); }
    if (S.polished) { const k = Math.exp(-(((x / W - .5) / .27) ** 2) - (((y / H - .5) / .33) ** 2)); R = lerp(R * .42, R * 1.2, k); G = lerp(G * .42, G * 1.2, k); Bl = lerp(Bl * .4, Bl * 1.12, k); }
    if (S.frost) { const k = S.frost * sm(.50, .74, n * .5 + f * .22 + .5 * Math.exp(-edge * 7)); R = lerp(R, 214 + f * 40, k * .85); G = lerp(G, 228 + f * 27, k * .85); Bl = lerp(Bl, 238 + f * 17, k * .85); e[i] *= 1 - k * .45; e[i + 1] *= 1 - k * .3; e[i + 2] *= 1 - k * .2; h = lerp(h, 120 + f * 130, k); }
    if (S.dents) { const k = noise(x * .5 + 77, y * .5, 1 / u); h = h * .75 + k * 90; }
    if (S.tear || S.holes) { const c = n * .6 + f * .4 + .42 * Math.exp(-edge * 11) * (y > H * .5 ? 1.25 : .7); if (c > 1.03 - (S.tear || 0) * .22) a = 0; if (S.holes && f * .65 + noise(x * .8 + 300, y * .8, 1 / u) * .35 > .80) a = 0; }
    d[i] = R; d[i + 1] = G; d[i + 2] = Bl; d[i + 3] = solid ? a * 255 : d[i + 3] * a; b[i] = b[i + 1] = b[i + 2] = h * .8 + f * 50;
  }
  return { d, e, b };
}

if (typeof document === 'undefined') self.onmessage = ({ data: { id, job } }) => { const { d, e, b } = weather(job); postMessage({ id, d, e, b }, [d.buffer, e.buffer, b.buffer]); };
