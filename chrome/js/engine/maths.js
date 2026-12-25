export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const span = (t, a, b) => clamp((t - a) / (b - a));              // 0..1 between two moments
export const ease = t => t * t * t * (t * (t * 6 - 15) + 10);           // soft at both ends
export const easeOut = t => 1 - Math.pow(1 - t, 3);
export const easeIn = t => t * t * t;
export const bump = t => Math.sin(Math.PI * clamp(t));                  // 0, 1, 0
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)); // follow b, the same at any frame rate
export const spring = (s, target, k, c, dt) => { s.v += ((target - s.x) * k - s.v * c) * dt; s.x += s.v * dt; return s.x; };
export function rng(seed = 1) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
