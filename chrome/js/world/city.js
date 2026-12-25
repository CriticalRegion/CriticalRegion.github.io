// The city, live. It is the same city as snapshot/critical-region-1.png, tower for tower: the same seed grows the same streets.
//
//   import { buildCity } from '../world/city.js';
//   const city = await buildCity(ctx, { detail: 'far', height: 60 });  scene.add(city.group);  // then city.update(t, dt) every frame
//
// opts
//   detail   'full'  what the roof uses: balconies, pipes, roof clutter, near cars, mirrored bay. Relief is only built on walls you can see from the roof.
//            'far'   a backdrop for other rooms: same towers, signs and lanes, no relief or roof plant, smaller bay reflection.
//   height   how many metres above the street your y = 0 is. Default 0, so y = 0 is the street and the roof is at y = 150. Looking towards -z shows the bay and the orange sky.
//   quality  ctx.quality unless you pass another.   sky: false leaves the sky out.   traffic: false leaves the flying cars out.   haze: 1 is the picture; 0 is clear.
// returns
//   group                                   everything. You may move it, or turn it about y; signs, haze and sky follow.
//   update(t, dt)                           cars, train, boats, blinking lamps, water.
//   billboard.dotPosition                   where the missing dot belongs, in world space. billboard.dotSize is its width in metres, billboard.normal the way the poster faces, billboard.centre its middle.
//   billboard.setWhole(true)                puts the dot back. billboard.group is the hoarding itself (js/world/billboard.js), billboard.light(k) turns its floodlights down or up.
//   lite(on)                                hides the small stuff while you draw a mirror of your own. The city already does this for Dot's reflection.
//   dispose()
import * as THREE from 'three';
import { breathe } from '../engine/breathe.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surfaces, CELL_W, FLOOR_H, LIT } from './facade.js';
import { face as typeface, loadFace } from '../engine/signs.js';
import { rng } from '../engine/maths.js';

const EYE = [.10, 150.74, -.25], f32 = Math.fround;                       // where the picture was taken from
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => mul(a, 1 / (len(a) || 1)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], UP = [0, 1, 0];
const step3 = (a, b, x) => { x = Math.min(Math.max((x - a) / (b - a), 0), 1); return x * x * (3 - 2 * x); };
// a frame turned about y: o is its origin, x and z its level axes
const yaw = (o, a) => ({ o, x: [Math.cos(a), 0, Math.sin(a)], y: UP, z: [-Math.sin(a), 0, Math.cos(a)] }), at = (b, x, y, z) => add(add(add(b.o, b.x, x), b.y, y), b.z, z);

const CONCRETE = [[.20, .205, .205], [.24, .20, .165], [.13, .145, .155], [.27, .255, .235], [.10, .115, .13], [.19, .135, .11], [.15, .18, .18]];
const NEON = [[.10, .85, 1], [1, .32, .06], [1, .12, .38], [1, .72, .25], [.9, .95, 1], [1, .05, .03]];
// what things are made of. e: 0 stone or cloth, .3 metal that rusts, .7 a neon strip with dead stretches, 1 a plain light
const STEEL = { c: [.075, .080, .084], e: .3 }, DARK = { c: [.034, .036, .038], e: .3 }, PIPE = { c: [.12, .092, .070], e: .3 }, CONC = { c: [.17, .165, .155] }, lit = (c, k = 1, e = 1) => ({ c: mul(c, k), e });
const PAINTS = [[.92, .92, .88], [.30, .34, .36], [.85, .30, .16], [.16, .36, .40], [.90, .62, .18], [.55, .56, .55], [.12, .13, .15], [.50, .10, .09]];

// ---- lettering. One sheet for every sign in the city, so they cost one draw. name: [width, height, how to draw it] ----
const RED = '#ff2e28', TEAL = '#28e1eb', YEL = '#ffce3c', PINK = '#ff3c8c', WHT = '#f0f8ff', ORG = '#ff781e', GRN = '#5affaa', USED = new Set();
const type = (k, s) => { USED.add(k); return typeface(k).replace('200px', s + 'px'); };
const fit = (x, t, k, x0, y0, x1, y1, col) => { let s = y1 - y0, m; for (; s > 6; s *= .95) { x.font = type(k, s); m = x.measureText(t); if (m.actualBoundingBoxLeft + m.actualBoundingBoxRight <= x1 - x0 && m.actualBoundingBoxAscent + m.actualBoundingBoxDescent <= y1 - y0) break; } x.fillStyle = col; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillText(t, (x0 + x1 + m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (y0 + y1 + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); };
// bent tube on a dark panel; a light box with ink on it; painted boards. o: border 0 none, 1 round, 2 square, 3 a bar under the words
const neon = (t, k, c, border) => (x, w, h) => { const p = h * .17, tube = () => { fit(x, t, k, p * 1.3, p, w - p * 1.3, h - p, c); x.strokeStyle = c; x.lineWidth = Math.max(2, h * .028); if (border === 1 || border === 2) { x.beginPath(); x.roundRect(h * .05, h * .05, w - h * .1, h * .9, border === 1 ? h * .3 : 2); x.stroke(); } if (border === 3) { x.beginPath(); x.moveTo(w * .12, h * .90); x.lineTo(w * .7, h * .90); x.stroke(); } }; x.fillStyle = '#070708'; x.fillRect(0, 0, w, h); x.shadowColor = c; x.shadowBlur = h * .16; tube(); x.shadowBlur = h * .06; tube(); x.shadowBlur = 0; tube(); x.globalAlpha = .5; fit(x, t, k, p * 1.3, p, w - p * 1.3, h - p, '#fff'); x.globalAlpha = 1; };
const boxed = (t, k, c, bg, sub) => (x, w, h) => { fade(x, w, h, bg, bg); const g = x.createLinearGradient(0, 0, w, 0); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(0,0,0,${i % 3 === 1 ? .42 : .12})`); x.fillStyle = g; x.fillRect(0, 0, w, h); fit(x, t, k, w * .07, h * (sub ? .10 : .16), w * .93, h * (sub ? .66 : .84), c); if (sub) fit(x, sub, 'marker', w * .2, h * .70, w * .8, h * .92, c); };
const tall = (t, k, c, bg, way = 0) => (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); if (way === 2) { x.save(); x.translate(w / 2, h / 2); x.rotate(Math.PI / 2); fit(x, t, k, -h * .46, -w * .34, h * .46, w * .34, c); x.restore(); return; } const cell = h / (t.length + .5);[...t].forEach((q, i) => { if (q === ' ') return; if (way === 1) { x.fillStyle = i % 2 ? c : bg; x.fillRect(w * .06, cell * (i + .27), w * .88, cell * .96); } fit(x, q, k, w * .16, cell * (i + .35), w * .84, cell * (i + 1.15), way === 1 && i % 2 ? bg : c); }); if (!way) { x.strokeStyle = c; x.lineWidth = w * .03; x.strokeRect(w * .045, w * .045, w * .91, h - w * .09); } };
const fade = (x, w, h, a, b) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, w, h); };
const poly = (x, p, c) => { x.fillStyle = c; x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.fill(); };
const boxer = (x, cx, cy, s, flip, c, dk, eye) => { const X = v => cx + (flip ? -v : v) * s, P = (p, k) => poly(x, p.map(([a, b]) => [X(a), cy + b * s]), k), ink = '#0e080a'; P([[-1, -.9], [.45, -1.05], [.95, -.55], [1, .05], [.62, .25], [.7, .62], [.1, .95], [-.75, .8], [-1.05, .2]], c); P([[-1, -.9], [-.35, -.98], [-.5, .86], [-.75, .8], [-1.05, .2]], dk); P([[.05, -.5], [.92, -.42], [.95, -.12], [.1, -.1]], ink); x.fillStyle = eye; x.beginPath(); x.arc(X(.62), cy - .28 * s, .13 * s, 0, 7); x.fill(); for (let i = 0; i < 5; i++) P([[.18 + i * .1, .42], [.23 + i * .1, .42], [.21 + i * .1, .72], [.16 + i * .1, .72]], ink); P([[-.2, -.8], [-.1, -.82], [.05, -.25], [-.05, -.3]], ink); P([[-.6, .1], [-.3, -.05], [-.42, .2], [-.2, .3], [-.62, .34]], ink); };
const SIGNS = {
  noodles: [1500, 360, neon('Hot noodles', 'marker', YEL)], pawn: [1300, 360, boxed('PAWN & LOAN', 'stone', '#5a1208', '#e8c45a')], fuse: [1000, 320, neon('Fuse wire', 'label', TEAL, 2)], dentist: [1400, 340, boxed('Dentist', 'station', '#123a3c', '#cfe8d8', 'second floor, ring twice')], booths: [1200, 320, neon('Booths 24h', 'booth', PINK, 1)], coin: [1100, 340, neon('Coin hall', 'banknote', YEL, 2)], loom: [1000, 320, neon('The Loom', 'woven', '#966eff', 3)], ward: [1000, 280, boxed('Night ward', 'ward', '#0f3a2a', '#bfe8cc')], plat: [1200, 300, boxed('Last platform', 'station', '#10203c', '#e6dcc0')], repairs: [1100, 420, neon('REPAIRS', 'score', RED, 1)], chess: [1300, 360, neon('Chess until dawn', 'eighties', WHT, 3)], rooms: [1400, 520, boxed('ROOMS', 'theatre', '#201008', '#f0a860', 'no heating')],
  v_noodles: [300, 2250, tall('NOODLES', 'poster', WHT, '#960e12')], v_hotel: [300, 1650, tall('HOTEL', 'council', '#0c1014', '#46e6eb', 1)], v_arcade: [300, 1950, tall('ARCADE', 'arcade', YEL, '#0c0c1a')], v_chess: [300, 1650, tall('CHESS', 'blackletter', '#100e0c', '#f8f0dc', 1)], v_barber: [300, 1950, tall('SHAVES', 'theatre', WHT, '#d6265c')], v_loom: [300, 1350, tall('Loom', 'windowneon', '#bea0ff', '#140a2c', 2)], v_coin: [300, 1650, tall('COINS', 'cast', '#140c04', '#ffbe28', 1)], v_ring: [300, 1350, tall('RING', 'fight', '#ffebe1', '#d21814')], v_late: [300, 1350, tall('LATE', 'score', TEAL, '#061218', 2)],
  p_ring: [1100, 1650, (x, w, h) => { const s = w / 1100; fade(x, w, h, '#46040a', '#e12812'); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.2832; poly(x, [[550 * s, 760 * s], [(550 + 2000 * Math.cos(a)) * s, (760 + 2000 * Math.sin(a)) * s], [(550 + 2000 * Math.cos(a + .1)) * s, (760 + 2000 * Math.sin(a + .1)) * s]], '#c81a12'); } boxer(x, 275 * s, 760 * s, 245 * s, false, '#ded6c8', '#4d4a46', '#78f0ff'); boxer(x, 825 * s, 760 * s, 245 * s, true, '#ec9628', '#52340e', '#ffffc8'); fit(x, 'THE RING', 'fight', 70 * s, 60 * s, 1030 * s, 330 * s, '#fff4e6'); fit(x, 'TONIGHT', 'poster', 200 * s, 1240 * s, 900 * s, 1440 * s, '#ffd646'); fit(x, 'TWO ENTER, BITS LEAVE', 'typed', 120 * s, 1480 * s, 980 * s, 1585 * s, '#fff4e6'); }],
  p_noodle: [1100, 1650, (x, w, h) => { const s = w / 1100; fade(x, w, h, '#083242', '#fa7828'); x.fillStyle = '#ffd678'; x.beginPath(); x.arc(550 * s, 690 * s, 360 * s, 0, 7); x.fill(); x.strokeStyle = '#fff6dc'; x.lineWidth = 26 * s; for (let i = 0; i < 9; i++) { x.beginPath(); x.ellipse((300 + i * 62) * s, 780 * s, 77 * s, 207 * s, 0, 3.3, 6.1); x.stroke(); } x.fillStyle = '#be181a'; x.beginPath(); x.arc(550 * s, 980 * s, 420 * s, 0, 3.1416); x.fill(); x.fillStyle = '#820e12'; x.fillRect(400 * s, 1385 * s, 300 * s, 45 * s); x.strokeStyle = '#3c180e'; x.beginPath(); x.moveTo(560 * s, 980 * s); x.lineTo(980 * s, 380 * s); x.moveTo(640 * s, 980 * s); x.lineTo(1040 * s, 450 * s); x.stroke(); x.fillStyle = '#eb3c2c'; x.fillRect(130 * s, 960 * s, 840 * s, 50 * s); fit(x, 'Sand Chef', 'brushneon', 120 * s, 60 * s, 980 * s, 300 * s, '#fff8e8'); fit(x, 'noodles until 5', 'marker', 180 * s, 1470 * s, 920 * s, 1590 * s, '#fff8e8'); }],
  p_chess: [1100, 1650, (x, w, h) => { const s = w / 1100; fade(x, w, h, '#101228', '#14788c'); x.fillStyle = '#22aab6'; for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) if (!((i + j) % 2)) x.fillRect(i * 137.5 * s, (1000 + j * 130) * s, 137.5 * s, 130 * s); fit(x, 'BULLET', 'theatre', 90 * s, 40 * s, 1010 * s, 250 * s, '#f8f4e8'); poly(x, [[300, 1130], [330, 960], [500, 780], [470, 700], [340, 790], [260, 760], [250, 690], [390, 500], [380, 390], [440, 440], [500, 350], [540, 440], [700, 520], [800, 700], [830, 900], [830, 1130]].map(p => [p[0] * s, p[1] * s]), '#f8f4e8'); fit(x, '1900', 'theatre', 300 * s, 1300 * s, 800 * s, 1560 * s, '#ffd646'); }],
  l_board: [1800, 760, (x, w, h) => { const s = w / 1800; x.fillStyle = '#08090a'; x.fillRect(0, 0, w, h); x.textAlign = 'left'; x.textBaseline = 'top'; x.fillStyle = '#ffb02e'; x.font = type('matrix', 120 * s);[['23:15', 'Harbour'], ['23:30', 'Stadium'], ['23:45', 'The Ring'], ['00:15', 'Last platform']].forEach(([a, b], i) => { const y = (74 + i * 165) * s; x.fillText(a, 60 * s, y); x.fillText(b, 440 * s, y); x.fillText('Delayed', 1270 * s, y); }); }],
  l_strip: [1800, 760, (x, w, h) => { const s = w / 1800; fade(x, w, h, '#ff463c', '#ffbe3c'); for (let i = 0; i < 14; i++) poly(x, [[i * 150 - 60, 760], [i * 150 + 20, 760], [i * 150 + 220, 0], [i * 150 + 140, 0]].map(p => [p[0] * s, p[1] * s]), i % 3 ? '#961028' : '#faece0'); }],
  l_crit: [1800, 760, (x, w, h) => { const s = w / 1800; fade(x, w, h, '#043c4c', '#10bebe'); x.strokeStyle = '#c8fffa'; x.lineWidth = 9 * s; for (let r = 1; r < 12; r++) { x.beginPath(); x.ellipse(900 * s, 470 * s, r * 95 * s, r * 52 * s, 0, 0, 7); x.stroke(); } x.fillStyle = '#faffff'; x.beginPath(); x.arc(900 * s, 460 * s, 65 * s, 0, 7); x.fill(); x.fillStyle = '#043c4c'; x.fillRect(330 * s, 60 * s, 1140 * s, 155 * s); fit(x, 'CRITICAL REGION', 'region', 360 * s, 75 * s, 1440 * s, 200 * s, '#f0fffc'); }],
};
function lettering(px) {                                                    // draw them all on one sheet
  const c = document.createElement('canvas'), k = px / 2048 * .39; c.width = c.height = px; const x = c.getContext('2d', { willReadFrequently: true }), pos = {}, pad = 6, sky = new Array(px >> 3).fill(pad); x.fillStyle = '#000'; x.fillRect(0, 0, px, px);
  for (const [n, [w, h, draw]] of Object.entries(SIGNS).sort((a, b) => b[1][1] - a[1][1])) { const W = Math.round(w * k), H = Math.round(h * k); const span = Math.ceil((W + pad) / 8); let X = 0, Y = 1e9; for (let i = 0; i + span <= sky.length; i++) { const y = Math.max(...sky.slice(i, i + span)); if (y < Y) { Y = y; X = i * 8; } } for (let i = 0; i < span; i++) sky[X / 8 + i] = Y + H + pad; if (Y + H > px) console.error('no room on the sheet for', n); x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.translate(X, Y); draw(x, W, H); x.restore(); const d = x.getImageData(X, Y, W, H).data, m = [0, 0, 0]; for (let i = 0; i < d.length; i += 28) for (let q = 0; q < 3; q++) m[q] += (d[i + q] / 255) ** 2.2; const cnt = Math.ceil(d.length / 28); pos[n] = { u0: (X + 1) / px, v0: 1 - (Y + 1) / px, u1: (X + W - 1) / px, v1: 1 - (Y + H - 1) / px, asp: w / h, c: m.map(v => v / cnt) }; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { map: t, pos, canvas: c };
}
const HOARDING = { w: 25.84, h: 11, c: [32, 158.6, -80] };
// the places with a name get a sign of their own from the kit. [shape, light it gives]
const NAMED = { region: [3.65, [.14, .24, .28]], sandchef: [2.6, [.42, .17, .04]], openlate: [2.4, [.30, .07, .14]], zetamac: [3.2, [.13, .30, .33]], bullet: [3.1, [.40, .26, .11]], ring: [2.3, [.34, .08, .05]], barberneon: [.092, [.55, .10, .25]], barber: [2.3, [.30, .22, .10]] };

// ---- the plan of the city: where everything stands. Pure numbers, no three.js, the same every time ----
function plan(full, signs, portrait) {
  let rs = 4242; const R = (a = 0, b = 1) => { rs = (Math.imul(rs, 747796405) + 2891336453) >>> 0; let w = Math.imul(((rs >>> ((rs >>> 28) + 4)) ^ rs) >>> 0, 277803737) >>> 0; w = ((w >>> 22) ^ w) >>> 0; return a + (b - a) * ((w >>> 8) / 16777216); };
  const out = { walls: [], caps: [], boxes: [], pipes: [], stacks: [], rails: [], discs: [], signs: [], named: [], ghosts: [], lamps: [], towers: [], ground: [], water: [], check: [] }; let mute = false; const r2 = rng(909), J = (a, b) => a + (b - a) * r2();   // J is for everything the picture did not have, so the towers stay where they are
 
  const seen = (p, mid, max) => { const v = sub(p, EYE), D = len(v); return full ? D < 170 || (mid / D > .0005 && max / D > .0012 && -v[2] / D > .55) : max > 5 && mid / D > .001 || p[1] < 74 && p[2] < -210 && mid > .26; };
  const box = (b, lo, hi, m, move = 0, tilt = 0) => { if (mute) return; const h = [(hi[0] - lo[0]) / 2, (hi[1] - lo[1]) / 2, (hi[2] - lo[2]) / 2].map(Math.abs), p = at(b, (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2), s = [...h].sort((a, c) => a - c); if (seen(p, s[1] * 2, s[2] * 2)) out.boxes.push(p, h, b.x, m, move, tilt); };
  const tube = (a, b, r, n, m, move = 0) => { if (mute) return; if (seen(mul(add(a, b), .5), r * 2.4, len(sub(b, a)))) (n > 10 ? out.stacks : out.pipes).push(a, b, r, m, move); };
  const ball = (p, r, c, blink = 0, move = 0) => { if (!mute && (full || r > .3)) out.discs.push(p, r, c, blink, move); };
  // what ends up on a roof
  const roofs = (b, w, d, y, lod) => {
    const cap = { c: [.12, .12, .12] }, t = lod ? .6 : .35, ph = 1.1; box(b, [-w / 2, y, -d / 2], [w / 2, y + ph, -d / 2 + t], cap); box(b, [-w / 2, y, d / 2 - t], [w / 2, y + ph, d / 2], cap); box(b, [-w / 2, y, -d / 2], [-w / 2 + t, y + ph, d / 2], cap); box(b, [w / 2 - t, y, -d / 2], [w / 2, y + ph, d / 2], cap);
    const n = lod === 0 ? (w * d / 42 | 0) + 3 : lod === 1 ? 3 : 1, hw = w / 2 - 2, hd = d / 2 - 2; if (hw < 1 || hd < 1) return;
    for (let i = 0; i < n; i++) { const x = R(-hw, hw), z = R(-hd, hd), a = R(.7, 2.6), c = R(.7, 2.2), h = R(.8, 2.6); box(b, [x - a / 2, y, z - c / 2], [x + a / 2, y + h, z + c / 2], R() < .5 ? STEEL : CONC); if (lod === 0) { for (let k = 0; k < 3; k++) box(b, [x - a / 2 - .02, y + h * (.25 + k * .2), z - c / 2 - .03], [x + a / 2 + .02, y + h * (.32 + k * .2), z + c / 2 + .03], DARK); if (R() < .5) tube(at(b, x, y + h, z), at(b, x, y + h + .35, z), Math.min(a, c) * .36, 14, STEEL); if (R() < .35) tube(at(b, x, y + .3, z), at(b, R(-hw, hw), y + .3, z), .11, 8, PIPE); } }
    if (lod < 2) { const x = R(-hw, hw) * .6, z = R(-hd, hd) * .6; box(b, [x - 2.2, y, z - 1.8], [x + 2.2, y + 3.4, z + 1.8], CONC); if (R() < .5) box(b, [x - .45, y + 2.5, z + 1.8], [x + .45, y + 2.7, z + 1.9], lit([1, .75, .4], 5)); if (R() < .55) { const X = R(-hw, hw) * .7, Z = R(-hd, hd) * .7, r = R(1.2, 1.9); for (let k = 0; k < 4; k++) tube(at(b, X + (k & 1 ? r : -r) * .65, y, Z + (k & 2 ? r : -r) * .65), at(b, X + (k & 1 ? r : -r) * .65, y + 2.6, Z + (k & 2 ? r : -r) * .65), .09, 6, DARK); tube(at(b, X, y + 2.6, Z), at(b, X, y + 5.6, Z), r, 18, { c: [.19, .13, .09] }); } }
    const an = lod === 0 ? 3 : 1; for (let i = 0; i < an; i++) if (R() < .7) { const x = R(-hw, hw), z = R(-hd, hd), h = R(4, lod ? 22 : 13); tube(at(b, x, y, z), at(b, x, y + h, z), lod === 2 ? .28 : .07, 6, DARK); if (lod === 0) for (let k = 1; k < 4; k++) tube(at(b, x - .7, y + h * (.4 + k * .13), z), at(b, x + .7, y + h * (.4 + k * .13), z), .03, 5, DARK); if (y > 90 || R() < .3) ball(at(b, x, y + h, z), lod === 2 ? .8 : .2, mul([1, .05, .03], lod === 2 ? 6 : 14), .01 + ((x * 7.7 + z * 3.3) % 1 + 1) % 1); }
  };
  const prism = (b, p, y0, y1, st, col, s, lod, ruin = 0) => p.forEach((q, i) => { const r = p[(i + 1) % p.length], a = at(b, q[0], y0, q[1]), d = at(b, r[0], y0, r[1]); out.walls.push({ a, d, h: y1 - y0, st, col, s: f32((s + i * .137) % 1), lod, ruin }); if (!i) out.caps.push({ p: p.map(k => at(b, k[0], y1, k[1])), s }); });
  const rect = (w, d) => [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]], cham = (w, d, c) => [[-w / 2 + c, d / 2], [w / 2 - c, d / 2], [w / 2, d / 2 - c], [w / 2, -d / 2 + c], [w / 2 - c, -d / 2], [-w / 2 + c, -d / 2], [-w / 2, -d / 2 + c], [-w / 2, d / 2 - c]];
  // relief on the walls the camera can see: ledges, fins, balconies, washing, air conditioners, pipes
  const skin = (b, w, d, y0, y1, st, col, lod) => {
    if (lod > 1) return; const c = { c: mul(col, .8) }, D0 = Math.hypot(b.o[0], b.o[2]);
    for (let f = 0; f < 4; f++) {
      const n = f === 0 ? b.z : f === 1 ? b.x : f === 2 ? mul(b.z, -1) : mul(b.x, -1), W = f & 1 ? d : w, D = f & 1 ? w : d, mid = add([b.o[0], (y0 + y1) / 2, b.o[2]], n, D / 2); if (dot(sub(EYE, mid), n) <= 0) continue;
      const r = cross(UP, n), q = { o: add(b.o, n, D / 2), x: r, y: UP, z: n }, H = f32(y1 - y0), fh = FLOOR_H[st], nf = Math.trunc(f32(H / f32(fh))); let step = st === 3 ? 4 : st === 1 ? 6 : st === 2 ? 9 : 1; if (lod === 1 && step === 1) step = 3;
      const was = mute; mute = !full || (lod === 1 && D0 > 480); for (let k = step; k <= nf; k += step) box(q, [-W / 2 - .1, y0 + k * fh - .12, 0], [W / 2 + .1, y0 + k * fh + .10, st === 1 ? .18 : .34], c);
      if (st === 2 || st === 3) { const m = Math.max(2, Math.trunc(f32(W / (st === 2 ? 5 : 6)))); for (let k = 0; k <= m; k++) { const x = -W / 2 + W * k / m; box(q, [x - .16, y0, 0], [x + .16, y1, .5], c); } }
      if (lod === 0) {
        const nc = Math.max(1, Math.trunc(f32(f32(W / f32(CELL_W[st])) + .5))), cw = W / nc, near = D0 < 135; if (st === 0 || st === 4) for (let i = 0; i < nc; i++) {
          const stack = R() < .42; for (let k = 1; k < nf; k++) {
            const x = -W / 2 + cw * i, y = y0 + k * fh; if (stack) {
              box(q, [x + .25, y - .08, 0], [x + cw - .25, y + .06, 1.2], c); const rh = .95; if (!mute) { const P = at(q, x + .25, y + .05, 1.15); if (near || seen(P, .5, 2)) out.rails.push(P, q.x, cw - .5, near); } const lean = J(0, 1) < .12 ? J(-.09, .09) : J(-.012, .012); box(q, [x + .25, y + rh, 1.11], [x + cw - .25, y + rh + .05, 1.19], DARK, 0, lean); const what = J(0, 1); if (what < .14) box(q, [x + .2, y + .05, 1.16], [x + cw - J(.2, 1.2), y + rh + J(-.1, .9), 1.22], J(0, 1) < .5 ? { c: [.16, .17, .17], e: .3 } : { c: [.05, .12, .19] }, 0, J(-.05, .05)); else if (what < .24) { for (let g = 0; g < 3; g++) box(q, [x + .35 + g * .55, y + .06, .3], [x + .35 + g * .55 + J(.25, .5), y + J(.3, 1.3), .95], { c: [[.13, .09, .05], [.20, .18, .14], [.05, .07, .05], [.16, .05, .04]][Math.trunc(J(0, 4))] }); } else if (what < .30) { const P = at(q, x + cw - .5, y + 1.3, 1.25), t = nrm(add(add(q.z, UP, .7), q.x, J(-.5, .5))); tube(P, add(P, t, .07), .42, 14, STEEL); tube(add(P, UP, -.4), P, .025, 5, DARK); }
              if (R() < .35) for (let g = 0; g < 4; g++) { const gx = x + .4 + g * .5, cl = add(mul(NEON[Math.trunc(R() * 5)], .35), [.15, .15, .15]); box(q, [gx, y + rh - J(.5, 1.0), 1.22], [gx + R(.25, .42), y + rh, 1.24], { c: mul(cl, J(.35, .9)) }, 0, J(-.10, .10)); }
            } else if (R() < .34) { const gx = x + cw * .5 + R(-.3, .3); const hang = J(0, 1) < .16 ? J(.25, .75) * (J(0, 1) < .5 ? -1 : 1) : J(-.03, .03); box(q, [gx - .42, y + .05 - Math.abs(hang) * .4, 0], [gx + .42, y + .62 - Math.abs(hang) * .4, .42], { c: mul([.34, .33, .29], J(.6, 1)), e: .3 }, 0, hang); if (near && Math.abs(hang) < .1) tube(add(at(q, gx, 0, .42), UP, y + .33), add(at(q, gx, 0, .45), UP, y + .33), .22, 12, DARK); }
          }
        }
        if (near || D0 < 260) for (let k = 0; k < W * H / (near ? 95 : 240); k++) { // boards over windows, tarpaulins, tin nailed over the worst of it, cables down the wall
          const i = Math.trunc(J(0, nc)), f = Math.trunc(J(2, nf - 1)), x = -W / 2 + cw * i, y = y0 + f * fh, t = J(0, 1); if (t < .40) { const n = 2 + Math.trunc(J(0, 3)); for (let g = 0; g < n; g++) box(q, [x + cw * .12, y + fh * (.28 + g * .15), .03], [x + cw * .88, y + fh * (.28 + g * .15) + .24, .08], { c: mul([.26, .18, .10], J(.45, 1)) }, 0, J(-.09, .09)); } else if (t < .55) box(q, [x - cw * J(0, .5), y - fh * J(0, .6), .06], [x + cw * J(.9, 1.8), y + fh * J(.7, 1.3), .10], J(0, 1) < .5 ? { c: [.035, .095, .16] } : { c: [.19, .18, .165], e: .3 }, 0, J(-.05, .05)); else if (t < .85) { let p = at(q, x + J(0, cw), y, .10); for (let g = 0; g < 5; g++) { const e = add(add(p, UP, -J(2, 6)), q.x, J(-.5, .5)); if (e[1] < y0) break; tube(p, e, .035, 5, DARK); p = e; } } else box(q, [x + .1, y - .5, 0], [x + cw - .1, y - .38, .9], { c: [.13, .13, .125], e: .3 }, 0, J(-.12, .12)); }
        const np = 1 + Math.trunc(R() * 3); for (let i = 0; i < np; i++) { const x = R(-W / 2 + .4, W / 2 - .4), rr = R(.08, .2), p = at(q, x, 0, .28); tube(add(p, UP, y0), add(p, UP, y1), rr, 8, R() < .5 ? PIPE : STEEL); }
      } mute = was;
    }
  };
  const tower = (x, z, w, d, h, a, lod, st = -1, kind = -1) => {
    h = f32(h); const ruin = h > 100 && J(0, 1) < (lod === 2 ? .10 : 0) ? J(9, 38) : 0, s = R(), col = mul(CONCRETE[Math.trunc(R() * 7)], R(.7, 1.15)); if (st < 0) { const r = R(); st = h > 110 ? (r < .38 ? 1 : r < .68 ? 2 : r < .84 ? 3 : r < .92 ? 0 : 4) : (r < .40 ? 0 : r < .70 ? 4 : r < .82 ? 3 : r < .92 ? 2 : 1); } const b = yaw([x, 0, z], a); if (kind < 0) { const r = R(); kind = h < 55 ? 0 : r < .34 ? 0 : r < .62 ? 1 : r < .80 ? 2 : 3; } if (kind === 3 && lod < 1) kind = 1;
    if (kind === 0) { prism(b, rect(w, d), 0, h, st, col, s, lod, ruin); skin(b, w, d, 0, h, st, col, lod); roofs(b, w, d, h, lod); }
    else if (kind === 1) { const n = 2 + Math.trunc(f32(R() * 2.6)); let y = 0, W = w, D = d; for (let i = 0; i < n; i++) { const t = i === n - 1 ? h : y + (h - y) * R(.42, .66); prism(b, rect(W, D), y, t, st, col, (s + i * .21) % 1, lod, i === n - 1 ? Math.min(ruin, (h - y) * .6) : 0); skin(b, W, D, y, t, st, col, lod); if (i === n - 1 || lod < 2) roofs(b, W, D, t, i === n - 1 ? lod : Math.max(lod, 1)); y = t; W *= R(.66, .86); D *= R(.66, .86); } }
    else if (kind === 2) { const c = w * .30; prism(b, rect(w * .62, d), 0, h, st, col, s, lod); skin(b, w * .62, d, 0, h, st, col, lod); roofs(b, w * .62, d, h, lod); const q = { ...b, o: at(b, w * .5, 0, 0) }, h2 = h * R(.72, .93); prism(q, rect(c, d * .7), 0, h2, 3, mul(col, .7), s * .7, lod); skin(q, c, d * .7, 0, h2, 3, mul(col, .7), lod); roofs(q, c, d * .7, h2, Math.max(1, lod)); }
    else { let y = 0, W = w, D = d; for (let i = 0; i < 3; i++) { const t = i === 2 ? h : y + (h - y) * .55; prism(b, cham(W, D, W * .22), y, t, st, col, s, lod); y = t; W *= .8; D *= .8; } tube(at(b, 0, h, 0), at(b, 0, h + h * .14, 0), .5, 6, DARK); ball(at(b, 0, h + h * .14, 0), 1, mul([1, .06, .03], 7), .37); }
    if (h > 70 && R() < (lod === 2 ? .16 : .10)) { const c = mul(NEON[Math.trunc(R() * 5)], R(1.5, 3.2)), ww = kind === 2 ? w * .62 : w, e = .16 + lod * .12, hh = kind === 1 ? h * .42 : h; for (let k = 0; k < 2; k++) { const X = k ? ww / 2 + .1 : -ww / 2 - .1, Z = d / 2 + .1; box(b, [X - e, hh * .12, Z - e], [X + e, hh, Z + e], lit(c, 1, .7)); } }
    if (h > 90 && lod === 2 && R() < .35) { const c = mul(NEON[Math.trunc(R() * 5)], 2.2); box(b, [-w * .3, h + 1, -d * .3], [w * .3, h + 2.5, d * .3], lit(c, .6, .7)); }
    out.towers.push({ b, w: kind === 2 ? w * .62 : w, d, h, lod, all: w });
  };
  const wet = (x, z) => { const a = Math.abs(x + 20); return z < -430 && z > -1130 && a < 190 + .42 * (-z - 430) && -z > 430 + .5 * Math.max(0, a - 90); };
  // streets, quays and the bay
  for (let j = -8; j < 62; j++) { const z = -j * 46; let run = null, wrun = null; for (let i = -60; i <= 61; i++) { const x = i * 46, off = i > 60 || Math.abs(x) > Math.abs(z) + 500, w = !off && wet(x, z); if (!off && !w) (run ||= [x - 23, z]).end = x + 23; else if (run) { out.ground.push([run[0], run.end, z]); run = null; } if (w) (wrun ||= [x - 23, z]).end = x + 23; else if (wrun) { out.water.push([wrun[0], wrun.end, z]); wrun = null; }
    if (w) for (let k = 0; k < 4; k++) { const ex = k === 0 ? 46 : k === 1 ? -46 : 0, ez = k === 2 ? 46 : k === 3 ? -46 : 0; if (!wet(x + ex, z + ez)) { const b = yaw([x + ex / 2, 0, z + ez / 2], ex ? 1.5708 : 0); box(b, [-23, -2, -.8], [23, 1, .8], CONC); for (let q = -2; q <= 2; q++) { tube(at(b, q * 10, 1, 0), at(b, q * 10, 6, 0), .09, 5, DARK); ball(at(b, q * 10, 6.1, 0), .32, mul([1, .66, .32], 14)); } } } } }
  const set = [[-56, -92, 34, 32, 238, -.50, 0, 0, 0], [-104, -160, 36, 36, 286, -.06, 0, 2, 1], [-70, -206, 30, 34, 178, .05, 0, 4, 2], [63, -106, 38, 30, 212, -.32, 0, 0, 0], [72, -60, 26, 26, 262, .55, 0, 4, 0], [112, -190, 40, 36, 298, -.10, 0, 1, 1], [66, -212, 30, 30, 166, .05, 0, 2, 1], [-118, -268, 38, 36, 214, 0, 0, 1, 1], [116, -276, 36, 36, 196, 0, 0, 0, 2]];
  for (const t of set) tower(...t); const busy = (x, z) => set.some(p => Math.abs(p[0] - x) < 37 && Math.abs(p[1] - z) < 37) || (Math.abs(x) < 30 && z > -34);
  for (let j = -5; j < 25; j++) for (let i = -26; i <= 26; i++) {
    const x = i * 46, z = -j * 46; if (z < -1130 || Math.abs(x) > .85 * Math.abs(z) + 230) continue; if (wet(x, z) || wet(x, z - 30) || busy(x, z)) continue; const D = Math.hypot(x, z), lod = D < 330 ? 0 : D < 700 ? 1 : 2, a = Math.abs(x + 20 - .03 * z), r = R(); let h = z < -330 ? 18 + 34 * r + 190 * step3(110, 420, a) * r * r + 40 * step3(60, 160, a) * r : 16 + 30 * r + (70 + 130 * r) * step3(38, 150, a) + 90 * step3(120, 300, a) * r; if (z > 30) h = 70 + 190 * r; h = f32(h);
    if (R() < .42 && h < 120) { for (let k = 0; k < 4; k++) { if (R() < .1) continue; const w = R(12.5, 15), d = R(12.5, 15); tower(x + (k & 1 ? 8 : -8), z + (k & 2 ? 8 : -8), w, d, h * R(.55, 1.2), 0, lod); } } else if (R() < .4) { const w = R(13, 15.2); tower(x - 8, z, w, R(26, 31), h * R(.8, 1.15), 0, lod); tower(x + 8, z, w, R(26, 31), h * R(.6, 1.1), 0, lod); } else tower(x, z, R(24, 31), R(24, 31), h * R(.9, 1.2), 0, lod);
  }
  // the far shore, under the glow
  for (let j = 0; j < 26; j++) for (let i = -34; i <= 34; i++) { const z = -1160 - j * 62 + R(-12, 12), x = i * 62 + R(-14, 14) + (j & 1) * 31; if (Math.abs(x) > Math.abs(z) + 120) continue; const c = (x + 90) / 330, g = Math.exp(-c * c), r = R(); let h = 34 + 75 * r + g * (70 + 290 * r ** 1.6) + 90 * R() ** 6 * 3 * Math.exp(-c * c * .25); if (j < 2) h *= .55; tower(x, z, R(26, 46), R(26, 46), Math.min(h, 455), R(-.12, .12), 2); }
  tower(-118, -1420, 58, 58, 452, .2, 2, 1, 3); tower(-30, -1510, 64, 50, 418, -.1, 2, 2, 1); tower(-215, -1500, 52, 52, 398, .1, 2, 1, 1); tower(92, -1460, 50, 50, 372, 0, 2, 2, 3);
  { // the bridge
    const a = [265, 30, -470], v = sub([-330, 30, -1140], a), L = len(v), d = nrm(v), s = nrm(cross(d, UP)), q = { o: a, x: d, y: UP, z: s }; box(q, [-60, -1.6, -9], [L + 60, 0, 9], CONC); for (let t = -60; t < L + 60; t += 14) for (let k = -1; k <= 1; k += 2) { tube(at(q, t, 0, k * 8.6), at(q, t, 7, k * 8.6), .10, 5, DARK); ball(at(q, t, 7.2, k * 8.4), .42, mul([1, .66, .30], 13)); }
    for (let t = -60; t < L + 60; t = f32(t + R(6, 17))) { const k = R() < .5 ? 1 : -1, z = k * R(2, 6.5), W = mul([1, .93, .8], 14), Q = mul([1, .04, .02], 8); box(q, [t, .3, z - 1], [t + 4.4, 1.6, z + 1], DARK); box(q, [t - .1, .7, z - .9], [t, 1.05, z + .9], lit(k > 0 ? Q : W)); box(q, [t + 4.4, .7, z - .9], [t + 4.5, 1.05, z + .9], lit(k > 0 ? W : Q)); }
    for (let k = 0; k < 2; k++) { const t = L * (k ? .72 : .28); for (let e = -1; e <= 1; e += 2) { tube(at(q, t, -32, e * 12), at(q, t, 104, e * 2.2), 2, 12, CONC); for (let c = 1; c <= 13; c++) for (let g = -1; g <= 1; g += 2) tube(at(q, t, 100 - c * 3.2, e * (2.6 + c * .3)), at(q, t + g * c * 11, 0, e * 8.8), .16, 5, { c: [.4, .4, .4] }); } ball(at(q, t, 106, 0), 1.3, mul([1, .05, .03], 10), .2 + k * .3); for (let c = 0; c < 9; c++) for (let e = -1; e <= 1; e += 2) ball(at(q, t + 2.2, 8 + c * 10.5, e * (9.6 - c * .8)), .34, mul([.35, .85, 1], 8)); }
  }
  { // the maglev
    const level = 82, a = [-330, level, -372], v = sub([330, level, -262], a), L = len(v), d = nrm(v), q = { o: a, x: d, y: UP, z: nrm(cross(d, UP)) };
    out.rail = { d, L };
    box(q, [0, -2, -2.4], [L, 0, 2.4], CONC);
    for (const z of [-2.7, 2.4]) box(q, [0, -.5, z], [L, -.3, z+.3], lit([.2, .85, 1], 2));
    for (let t = 12; t < L; t += 38) box(q, [t - 1.2, -level, -1.2], [t + 1.2, -2, 1.2], CONC);
    for (let c = 0; c < 6; c++) { const t = L * .40 + c * 19.4; box(q, [t, .5, -1.7], [t + 19, 3.9, 1.7], { c: [.45, .47, .48] }, 1); box(q, [t + .7, 1.9, -1.74], [t + 18.3, 3, 1.74], lit([1, .80, .52], 3.0), 1); for (let w = 0; w < 8; w++) box(q, [t + 2.6 + w * 2.1, 1.85, -1.77], [t + 2.95 + w * 2.1, 3.05, 1.77], DARK, 1); box(q, [t, 1.2, -1.75], [t + 19, 1.38, 1.75], lit([1, .12, .05], 2.2), 1); }
  }
  for (let i = 0; i < 16; i++) { const x = R(-240, 230), z = R(-520, -1060); if (!wet(x, z) || !wet(x + 40, z) || !wet(x - 40, z)) continue; const b = yaw([x, -1.6, z], R(-.5, .5)), L = R(14, 34), m = 2 + i; box(b, [-L / 2, 0, -3], [L / 2, 2.2, 3], { c: [.10, .10, .11] }, m); box(b, [-L * .35, 2.2, -2.3], [L * .25, 5, 2.3], { c: [.35, .35, .33] }, m); box(b, [-L * .33, 3.1, -2.34], [L * .23, 4.2, 2.34], lit([1, .78, .45], 3.4), m); ball(at(b, 0, 8, 0), .4, [18, 18, 16.2], 0, m); tube(at(b, 0, 5, 0), at(b, 0, 8, 0), .1, 5, DARK, m); }
  out.check.push(rs);

  // ---- signs ----
  const sign = (name, c, n, h, gain, two = false, frame = true) => {
    n = nrm(n); if (NAMED[name]) { const [asp, c1] = NAMED[name], w = h * asp; out.named.push({ key: name, c, n, h }); out.lamps.push({ c: add(c, n, .05), n, L: mul(c1, gain), A: w * h, two, w, h }); return; } const S = signs[name]; const r = nrm(cross(UP, n)), up = cross(n, r), w = h * S.asp; out.signs.push({ name, S, c, r, up, w, h, gain, two, n }); out.lamps.push({ c: add(c, n, .05), n, L: mul(S.c, gain), A: w * h, two, w, h });
    if (frame) { const b = { o: add(c, n, -.28), x: r, y: up, z: n }, m = { c: [.032, .035, .038] }, e = Math.min(w, h) * .03 + .08; box(b, [-w / 2 - e, -h / 2 - e, two ? .05 : -.25], [w / 2 + e, h / 2 + e, two ? .05 : .2], m); if (two) { box(b, [-w / 2 - e, -h / 2 - e, -.2], [w / 2 + e, -h / 2, .27], m); box(b, [-w / 2 - e, h / 2, -.2], [w / 2 + e, h / 2 + e, .27], m); box(b, [-w / 2 - e, -h / 2, -.2], [-w / 2, h / 2, .27], m); box(b, [w / 2, -h / 2, -.2], [w / 2 + e, h / 2, .27], m); } }
  };
  { // the billboard hangs off the front of the right-hand tower on six struts
    const c = HOARDING.c, v = add(sub(EYE, c), [-6, 0, 8]); v[1] = 0; const n = nrm(v), r = nrm(cross(UP, n)), q = { o: c, x: r, y: UP, z: n }; out.page = { c, n, r }; out.lamps.push({ c: add(c, n, .05), n, L: [.42, .33, .20], A: HOARDING.w * HOARDING.h, w: HOARDING.w, h: HOARDING.h, dim: true });
    for (let k = -3; k <= 3; k++) { if (k === 1) continue; tube(at(q, k * 4, -6.4, -1.4), at(q, k * 3.2, -2 + J(-1, 1), -13), .16, 6, STEEL); tube(at(q, k * 4, 6.2, -1.4), at(q, k * 3.2, 3, -13), .16, 6, STEEL); }
  }
  const on = (x, z, a, w, d, f, u, y, o) => { const b = yaw([x, 0, z], a), n = f === 0 ? b.z : f === 1 ? b.x : mul(b.x, -1), r = nrm(cross(UP, n)); return [add(add(add(b.o, n, (f ? w : d) / 2 + o), r, u), UP, y), n]; };
  const put = (s, x, z, a, w, d, f, u, y, h, g) => { const p = on(x, z, a, w, d, f, u, y, 1.75); sign(s, p[0], p[1], h, g); };
  const blade = (s, x, z, a, w, d, f, u, y, h, g) => { const ww = h * (NAMED[s]?.[0] ?? signs[s]?.asp), [p, m] = on(x, z, a, w, d, f, u, y, ww / 2 + .8); let n = nrm(cross(m, UP)); if (dot(sub(EYE, p), n) < 0) n = mul(n, -1); sign(s, p, n, h, g, true); for (const k of [h * .4, -h * .4]) tube(add(add(p, UP, k), m, -ww / 2), add(add(p, UP, k), m, -ww / 2 - 1.2), .1, 6, DARK); };
  const A = [-56, -92, -.50, 34, 32], B = [-70, -206, .05, 18.6, 34], C = [-104, -160, -.06, 36, 36], D = [63, -106, -.32, 38, 30], E = [116, -276, 0, 22, 36], F = [-118, -268, 0, 38, 36];
  if (portrait) {
    // From the narrow end of the roof we see projecting signs on the
    // return wall rather than the shop fronts along the next block.
    const pier=[-23,-78,0,24,23];
    prism(yaw([-23,0,-78],0),rect(24,23),0,193,4,CONCRETE[2],.68,0);
    blade('region', ...pier, 1, -6, 183.6, 4.2, 1.7);
    blade('sandchef', ...pier, 1, 1, 176, 5.1, 3);
    blade('openlate', ...pier, 1, -2, 169.5, 4.1, 2.6);
    blade('zetamac', ...pier, 1, 7, 133, 4.3, 3);
  } else {
    put('sandchef', ...A, 0, 7.6, 146, 4, 3);
    put('region', ...A, 0, 10.6, 157.3, 3.5, 1.7);
    put('openlate', ...A, 0, 8, 139.5, 2.9, 3);
    blade('zetamac', ...B, 1, 4, 146, 6.4, 3);
  }
  put('p_noodle', ...B, 0, 0, 128, 19, 1.7); put('p_ring', ...C, 1, 3, 168, 24, 1.9); blade('v_arcade', ...C, 0, 16, 150, 26, 2);
  put('bullet', 66, -212, .05, 30, 30, 0, portrait?-20:-9, portrait?120:124, portrait?11:7.4, 2.8);
  blade('ring', ...D, 2, 6.1, 143, portrait?7.8:5.9, 3);
  blade('barber', ...D, 2, 5, 132, portrait?7.2:5.1, 2.2);
  blade('barberneon', ...D, 2, 15, 136, portrait?26:20, 1.9);
  put('l_strip', ...F, 1, 0, 150, 15, 1.7); put('l_crit', ...E, 2, 0, 140, 13, 1.8); put('loom', ...E, 2, 0, 168, 6, 2.6); put('plat', ...F, 0, 0, 128, 6, 2.6); put('p_chess', 112, -190, -.1, 40, 36, 2, 0, 128, 24, 1.6);
  const hz = ['noodles', 'pawn', 'fuse', 'dentist', 'booths', 'coin', 'loom', 'ward', 'plat', 'repairs', 'chess', 'rooms'], vt = ['v_noodles', 'v_hotel', 'v_arcade', 'v_chess', 'v_barber', 'v_loom', 'v_coin', 'v_ring', 'v_late'], bg = ['l_strip', 'l_crit', 'l_board', 'p_ring', 'p_noodle', 'p_chess']; let a = 0, c = 0, e = 0;
  for (const q of out.towers) { if (q.lod > 1 || q.b.o[2] > -75 || q.h > 150 || q.h < 14) continue; if (R() > (len(q.b.o) < 330 ? .72 : .34)) continue; const n = q.b.z, r = R(), top = add(q.b.o, n, q.d / 2 + .6), g = R(1.7, 2.9); if (r < .42) { const s = hz[a++ % 12], u = R(-2, 2), v = q.h * R(.72, .92); sign(s, add(top, [u, v, 0]), n, Math.min(q.w * .22, 5.5), g); } else if (r < .80) { const s = vt[c++ % 9], h = Math.min(q.h * .55, R(11, 22)), w = h * signs[s].asp, x = mul(q.b.x, R() < .5 ? 1 : -1); sign(s, add(add(add(q.b.o, x, q.w / 2 + w / 2 + .6), n, q.d / 2 - 1), UP, q.h * .62), n, h, g * .8, true); } else { const s = bg[e++ % 6], h = Math.min(Math.min(q.h * .5, 14), q.w * .85 / signs[s].asp); sign(s, add(add(top, UP, q.h + h * .56), n, -2), n, h, g * .72); for (let m = -1; m <= 1; m++) { const p = add(add(top, q.b.x, m * h * signs[s].asp * .4), n, -2.6); tube(add(p, UP, q.h), add(p, UP, q.h + h), .14, 6, STEEL); } } }
  if (full) { // what thirty years of tenants have added
    const sling = (a, b, sag, n, thick = .05) => { for (let i = 0; i < n; i++) { const p = add(a, [J(-1, 1), J(-.8, .8), J(-1, 1)], i ? .8 : 0), q = add(b, [J(-1, 1), J(-.8, .8), J(-1, 1)], i ? .8 : 0), s = sag * J(.6, 1.5); let was = p; for (let k = 1; k <= 14; k++) { const t = k / 14, now = add(add(p, sub(q, p), t), UP, -4 * s * t * (1 - t)); tube(was, now, thick * (i ? .6 : 1), 5, DARK); was = now; if (!i && k < 14 && J(0, 1) < .34) { const f = yaw(now, J(0, 3)), w = J(.3, .8), h = J(.4, 1.3); if (J(0, 1) < .3) { ball(add(now, UP, -.35), .22, mul([1, .45, .14], J(1, 5)), 0); } else box(f, [-w, -h, -.02], [w, 0, .02], { c: mul([[.30, .07, .05], [.28, .26, .21], [.05, .10, .15], [.24, .16, .05]][Math.trunc(J(0, 4))], J(.4, .9)) }, 0, J(-.14, .14)); } } } };
    sling([-36, 158, -83], [47, 151, -97], 9, 4); sling([-37, 131, -83], [50, 137, -96], 13, 3); sling([-55, 176, -190], [50, 158, -198], 11, 3, .09); sling([-54, 118, -190], [52, 122, -198], 16, 4, .09); sling([-30, 96, -96], [46, 104, -100], 12, 4); sling([50, 96, -200], [92, 118, -180], 5, 3, .08); sling([-44, 144, -80], [-62, 150, -190], 6, 3, .07);
    const scaffold = (x, z, a, w, d, f, u0, u1, lo, hi) => { const at2 = (u, y, o) => on(x, z, a, w, d, f, u, y, o)[0], nn = on(x, z, a, w, d, f, 0, 0, 0)[1], q = { o: [0, 0, 0], x: nrm(cross(UP, nn)), y: UP, z: nn }, nu = Math.round((u1 - u0) / 2.4), nv = Math.round((hi - lo) / 2.1); for (const o of [.35, 1.7]) for (let i = 0; i <= nu; i++) tube(at2(u0 + (u1 - u0) * i / nu + J(-.1, .1), lo - J(0, 2), o), at2(u0 + (u1 - u0) * i / nu + J(-.1, .1), hi + J(-3, 1.6), o), .05, 5, STEEL); for (let j = 0; j <= nv; j++) { const y = lo + (hi - lo) * j / nv; tube(at2(u0 - .4, y + J(-.1, .1), 1.7), at2(u1 + .4, y + J(-.1, .1), 1.7), .045, 5, STEEL); if (J(0, 1) < .8) for (let i = 0; i < nu; i++) if (J(0, 1) < .72) { const p = at2(u0 + (u1 - u0) * (i + .5) / nu, y, 1.0); box({ ...q, o: p }, [-1.2, .02, -.55], [1.2, .10, .55], { c: mul([.24, .17, .10], J(.5, 1)) }, 0, J(-.03, .03)); } if (J(0, 1) < .3) { const p = at2(J(u0, u1 - 3), y, 1.85), h = J(1.5, 4.2), W = J(1.5, 3.4); box({ ...q, o: p }, [-W, -h * .3, 0], [W, h * .7, .04], { c: J(0, 1) < .6 ? [.045, .12, .10] : [.22, .20, .16] }, 0, J(-.12, .12)); } if (j < nv && j % 2) tube(at2(u0, y, 1.72), at2(u1, y + 2.1, 1.72), .04, 5, STEEL); } };
    scaffold(-70, -206, .05, 18.6, 34, 0, -8.6, -.5, 142, 177); scaffold(66, -212, .05, 30, 30, 0, 2, 14.5, 104, 128); scaffold(63, -106, -.32, 38, 30, 0, 9.5, 18.5, 116, 141); scaffold(-56, -92, -.50, 34, 32, 0, -16.5, -9, 150, 178);
    const ghost = (name, x, z, a, w, d, f, u, y, h, k) => { const [c, n] = on(x, z, a, w, d, f, u, y, .07); out.ghosts.push({ S: signs[name], c, n, r: nrm(cross(UP, n)), h, k }); };
    ghost('p_chess', ...D, 0, 6.5, 151, 16, 1); ghost('noodles', ...A, 0, -4, 152, 5, .9); ghost('p_ring', ...A, 0, -6, 122, 15, .8); ghost('coin', ...D, 0, 4, 128, 6, .9); ghost('rooms', 66, -212, .05, 30, 30, 0, 0, 152, 8, 1); ghost('pawn', ...B, 0, 0, 160, 4.4, 1); ghost('l_crit', -104, -160, -.06, 36, 36, 0, 5, 172, 12, .9);
  }
  out.check.push(rs); const far = ['l_crit', 'l_strip', 'p_ring', 'v_arcade', 'l_board', 'p_noodle', 'v_hotel', 'loom', 'v_ring', 'p_chess', 'v_coin', 'l_strip']; let k = 0;
  for (const b of out.towers) { const z = b.b.o[2]; if (z > -1100 || z < -1400 || b.h < 95 || k >= 12) continue; if (R() < .45) continue; const s = far[k++], as = signs[s].asp, h = Math.min(b.w * .84 / as, b.h * .42), y = b.h * R(.62, .76); sign(s, add(add(b.b.o, b.b.z, b.d / 2 + 1.2), UP, y), b.b.z, h, R(1.6, 2.6), false, false); }
  out.check.push(rs);

  // ---- flying cars ----
  out.cars = []; const car = (p, d, bank, extra) => out.cars.push({ p, d: nrm(d), bank, tint: PAINTS[Math.trunc(R() * 8)], ...extra });
  const lanes = [[[8, 128, -60], [-46, 150, -1100], 17], [[-22, 136, -1100], [1, 120, -70], 17], [[-420, 176, -420], [520, 168, -330], 21], [[520, 184, -345], [-420, 190, -436], 21], [[-300, 108, -262], [300, 112, -168], 19], [[38, 196, -300], [-160, 232, -1200], 24], [[230, 150, -900], [24, 142, -160], 21]];
  lanes.forEach(([p, q, gap], n) => { const v = sub(q, p), L = len(v), d = nrm(v), s = nrm(cross(d, UP)), sp = [17, 15, 21, 19, 16, 18, 20][n]; for (let t = R(0, 12); t < L; t = f32(t + gap * R(.6, 1.9))) { const u = R(-1.6, 1.6), y = R(-1.2, 1.2), b = R(-.06, .06); R(); car(add(add(add(p, d, t), s, u), UP, y), d, b, { off: t, L, v: sp }); } });
  for (let i = 0; i < 40; i++) { const D = R(90, 700), a = R(-.6, .65), y = R(95, 240), p = [D * Math.sin(a), y, -D * Math.cos(a)], x = R(-1, 1), v = R(-.1, .1), z = R(-1, 1), b = R(-.2, .2); R(); car(p, [x, v * .4, z], b, { off: 260, L: 520, v: 12 + (i * 7) % 11, loose: true }); }
  if (full) hide(out);
  else {
    // Keep the supports, rail, bridge and docks. The roof hardware and
    // hundreds of condensers shouldn't cost anything in a distant view.
    const supports=[];
    for(let i=0;i<out.stacks.length;i+=5) if(out.stacks[i][1]<0 && out.stacks[i+1][1]>100) supports.push(...out.stacks.slice(i,i+5));
    out.stacks=supports;
    const large=[];
    for(let i=0;i<out.boxes.length;i+=6) {
      const p=out.boxes[i], h=out.boxes[i+1], mat=out.boxes[i+3], move=out.boxes[i+4];
      if(move || mat.e>.5 || p[1]<72 && p[2]<-210 || h[1]>14) large.push(...out.boxes.slice(i,i+6));
    }
    out.boxes=large;
  }
  return out;
}
// Draw the walls into a small depth picture from the roof, then throw away every ledge and pipe that sits behind one.
function hide(out) {
  const W = 700, H = 460, X = 1.15, Y = .78, ya = .055, pi = -.125, F = [Math.sin(ya) * Math.cos(pi), Math.sin(pi), -Math.cos(ya) * Math.cos(pi)], RR = nrm(cross(F, UP)), U = cross(RR, F), Z = new Float32Array(W * H).fill(1e9), P = p => { const v = sub(p, EYE), z = dot(v, F); return [(dot(v, RR) / z / X * .5 + .5) * W, (.5 - dot(v, U) / z / Y * .5) * H, z]; };
  const tri = (a, b, c) => { const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]) - .5)), x1 = Math.min(W - 1, Math.floor(Math.max(a[0], b[0], c[0]) - .5)), y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) - .5)), y1 = Math.min(H - 1, Math.floor(Math.max(a[1], b[1], c[1]) - .5)), A = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(A) < 1e-6) return; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + .5, py = y + .5, u = ((b[0] - px) * (c[1] - py) - (c[0] - px) * (b[1] - py)) / A, v = ((c[0] - px) * (a[1] - py) - (a[0] - px) * (c[1] - py)) / A, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue; const z = 1 / (u / a[2] + v / b[2] + w / c[2]), i = y * W + x; if (z < Z[i]) Z[i] = z; } };
  for (const w of out.walls) { if (w.ruin) continue; const c = [w.a, w.d, add(w.d, UP, w.h), add(w.a, UP, w.h)].map(P); if (c.some(p => p[2] < 3)) continue; tri(c[0], c[1], c[2]); tri(c[0], c[2], c[3]); }
  const sees = (p, slack) => { const [x, y, z] = P(p); if (z < 1) return len(sub(p, EYE)) < 60; if (x < 0 || x >= W || y < 0 || y >= H) return z < 110; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = Math.min(W - 1, Math.max(0, (x | 0) + i)), b = Math.min(H - 1, Math.max(0, (y | 0) + j)); if (Z[b * W + a] > z - slack) return true; } return false; };
  const sift = (list, n, points) => { const keep = []; for (let i = 0; i < list.length; i += n) { const it = list.slice(i, i + n); if (it.move || points(it).some(p => sees(p, 1.6))) keep.push(...it); } return keep; };
  out.boxes = sift(out.boxes, 6, ([p, h, x, m, mv]) => mv ? [EYE.map((v, i) => v - UP[i])] : [p, add(p, x, h[0]), add(p, x, -h[0]), add(p, UP, h[1]), add(p, UP, -h[1])]); out.pipes = sift(out.pipes, 5, ([a, b]) => [a, b, mul(add(a, b), .5), add(mul(a, .75), b, .25), add(mul(a, .25), b, .75)]); out.stacks = sift(out.stacks, 5, ([a, b]) => [a, b]); out.rails = sift(out.rails, 4, ([p]) => [p, add(p, UP, .9)]);
}

// ---- from numbers to things you can see ----
const quadAt = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1];
const buffer = (attrs, index) => { const g = new THREE.BufferGeometry(); for (const k in attrs) g.setAttribute(k, new THREE.BufferAttribute(attrs[k][0] instanceof Float32Array ? attrs[k][0] : new Float32Array(attrs[k][0]), attrs[k][1])); if (index) g.setIndex(index); return g; };
const many = (base, attrs, count) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of ['position', 'normal']) if (base.attributes[k]) g.setAttribute(k, base.attributes[k]); for (const k in attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(attrs[k][0]), attrs[k][1])); g.instanceCount = count; return g; };
const put = (g, mat, name, order = 0) => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.name = name; m.renderOrder = order; m.matrixAutoUpdate = false; return m; };

// a car too far away to be a model: hull, cabin, four pods, and lamps that never get smaller than a pixel
function speck() {
  const P = [], N = [], C = [], M = []; const face = (a, b, c, d, col, mid) => { const n = nrm(cross(sub(b, a), sub(d, a)));[a, b, c, a, c, d].forEach(p => { P.push(...p); N.push(...n); C.push(...col); M.push(...(mid || p)); }); }, hull = (w, y0, y1, z0, z1, w2, z2, z3, col) => { const a = [[-w, y0, z0], [w, y0, z0], [w, y0, z1], [-w, y0, z1]], b = [[-w2, y1, z2], [w2, y1, z2], [w2, y1, z3], [-w2, y1, z3]]; face(b[3], b[2], b[1], b[0], col); face(a[0], a[1], a[2], a[3], col); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; face(a[j], a[i], b[i], b[j], col); } };
  const body = [1, 1, 1, 0], lamp = (x, y, z, w, h, col) => { const s = Math.sign(z), m = [x, y, z]; face([x - w * s, y - h, z], [x + w * s, y - h, z], [x + w * s, y + h, z], [x - w * s, y + h, z], col, m); };
  hull(.9, .42, .95, -2.3, 2.3, .86, -2.2, 1.9, body); hull(.8, .95, 1.5, -1.6, .9, .6, -.9, .2, [.05, .06, .07, 0]); for (const x of [-1.36, 1.36]) for (const z of [-1.5, 1.5]) { hull(.48, .4, .7, z - .48, z + .48, .4, z - .4, z + .4, [.35, .34, .32, 0]); face([x - .42, .36, z + .42], [x - .42, .36, z - .42], [x + .42, .36, z - .42], [x + .42, .36, z + .42], [.4, 3.6, 3.3, 1], [x, .36, z]); for (let i = P.length - 6 * 3 - 36 * 3; i < P.length - 6 * 3; i += 3) { P[i] += x; M[i] += x; } }
  for (const x of [-.55, .55]) { lamp(x, .62, 2.33, .16, .05, [24, 25, 26, 1]); lamp(x, .74, -2.33, .24, .05, [13, .5, .2, 1]); } return buffer({ position: [P, 3], normal: [N, 3], aCol: [C, 4], aMid: [M, 3] });
}

export async function buildCity(ctx, opts = {}) {
  const { kit, camera, calm } = ctx, full = opts.detail !== 'far', quality = opts.quality || ctx.quality, S = surfaces({ calm }), air = S.air, group = new THREE.Group(), small = [], trash = []; group.name = 'city'; group.position.y = -(opts.height || 0); air.uHaze.value = opts.haze ?? 1;
  await Promise.race([Promise.all(['500 20px "CMU Serif"', '500 20px "CMU Bright"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 1500))]).catch(() => { });
  await Promise.race([Promise.all(['brushneon', 'windowneon', 'matrix', 'theatre', 'score', 'arcade', 'ward', 'council', 'blackletter', 'eighties', 'cast', 'fight', 'station', 'label', 'woven', 'booth', 'banknote', 'typed', 'marker', 'stone', 'poster', 'region'].map(loadFace)), new Promise(r => setTimeout(r, 3500))]);
  await breathe(); const portrait=ctx.phone && opts.ledge;
  await breathe(); const letters = lettering(1024), G = plan(full, letters.pos, portrait), keep = m => { trash.push(m.geometry); group.add(m); return m; };
  await breathe(); if (opts.ledge) {
    G.walls.push({ a: [13,150,4], d: [-13,150,4], h: 46, st: 4, col: CONCRETE[2], s: .62, ruin: 0 });
    G.walls.push({ a: [15,0,-2.36], d: [-15,0,-2.36], h: 149.25, st: 4, col: CONCRETE[6], s: .33, ruin: 0, shaft:true });
  }

  // light from the signs, worked out once and stored in the walls
  await breathe(); const lamps = G.lamps.map(l => ({ ...l, I: mul(l.L, l.A * .62), reach: Math.sqrt(Math.max(...l.L) * l.A / .006) })), bake = (p, n, o) => { o[0] = o[1] = o[2] = 0; for (const l of lamps) { const x = l.c[0] - p[0], y = l.c[1] - p[1], z = l.c[2] - p[2], d2 = x * x + y * y + z * z; if (d2 > l.reach * l.reach) continue; const d = Math.sqrt(d2) || 1, nl = n ? (n[0] * x + n[1] * y + n[2] * z) / d : .5; if (nl <= 0) continue; const f = -(l.n[0] * x + l.n[1] * y + l.n[2] * z) / d, cl = l.two ? Math.abs(f) : Math.max(f, 0), k = nl * cl / (d2 + l.A * .3) * (1 - d2 / (l.reach * l.reach)); o[0] += l.I[0] * k; o[1] += l.I[1] * k; o[2] += l.I[2] * k; } return o; };

  // towers. Near walls and far walls use different shaders, and nearer ones are drawn first
  await breathe(); const hash = n => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); }, sets = [[], []]; for (const w of G.walls) { const m = mul(add(w.a, w.d), .5); w.D = Math.hypot(m[0] - EYE[0], m[2] - EYE[2]); sets[w.D < 620 ? 0 : 1].push(w); } const tmp = [0, 0, 0];
  // Reflected rooms use the same window grid but don't need the sign-light subdivisions.
  function walls(list, far, name) {
    const A = { position: [], aN: [], aUv: [], aDim: [], aCell: [], aCol: [], aLit: [] }, idx = []; list.sort((a, b) => a.D - b.D);
    for (const w of list) {
      const v = sub(w.d, w.a), W = len(v), n = nrm(cross(v, UP)), sd = w.s * 211.7, nc = Math.max(1, Math.round(W / (CELL_W[w.st] * (.88 + .3 * hash(sd)))));
      const cell = [W / nc, LIT[w.st] * (far && w.D > 620 ? 1.02 : 1.19) * (.55 + .9 * hash(sd + 4)), sd, w.st + Math.min(w.ruin, 45) / 100];
      if (w.shaft) { cell[0] = W / 13; cell[1] = .61; }
      const facing = dot(sub(EYE, w.a), n);
      if (far) {
        if (facing < -90 && (opts.ledge || name === 'echo')) continue;
        A.position.push(...w.a); A.aDim.push(W, w.h); A.aN.push(...n); A.aCell.push(...cell); A.aCol.push(...w.col);
        continue;
      }
      const pitch = !full || w.D > 310 ? 36 : w.D > 150 ? 17 : 7;
      const near = facing > 0, nu = near ? Math.ceil(W / pitch) : 1, nv = near ? Math.ceil(w.h / pitch) : 1, base = A.position.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = add(add(w.a, v, i / nu), UP, w.h * j / nv); A.position.push(...p); A.aN.push(...n); A.aUv.push(W * i / nu, w.h * j / nv); A.aDim.push(W, w.h); A.aCell.push(...cell); A.aCol.push(...w.col); A.aLit.push(...(near ? bake(p, n, tmp) : [0, 0, 0])); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b + 1, a, b + 1, b); }
    }
    const attrs = { aN: [A.aN, 3], aDim: [A.aDim, 2], aCell: [A.aCell, 4], aCol: [A.aCol, 3] };
    const g = far ? many(buffer({ position: [[0,0,0, 1,0,0, 1,1,0, 0,1,0], 3] }, [0,1,2,0,2,3]), { ...attrs, aBase: [A.position, 3] }, A.position.length / 3)
      : buffer({ ...attrs, position: [A.position, 3], aUv: [A.aUv, 2], aLit: [A.aLit, 3] }, idx);
    return keep(put(g, name === 'echo' ? S.echo : far ? S.far : S.near, name, far ? 2 : 0));
  }
  await breathe(); walls(sets[0], false, 'near towers');
  await breathe(); walls(sets[1], true, 'far towers');
  await breathe(); const echo = walls(G.walls.filter(w => w.D < 1800 && (w.D < 460 || w.a[2] < -1050 && Math.abs(w.a[0])<960)), true, 'echo');
  await breathe(); echo.visible = false;
  await breathe(); { const p = [], c = []; for (const k of G.caps) for (let i = 2; i < k.p.length; i++) { p.push(...k.p[0], ...k.p[i - 1], ...k.p[i]); for (let q = 0; q < 3; q++) c.push(k.s, 0, 0); } keep(put(buffer({ position: [p, 3], aCol: [c, 3] }), S.roof, 'roofs', 1)); }
  await breathe(); { const p = [], c = []; for (const [x0, x1, z] of G.ground) { p.push(x0, 0, z + 23, x1, 0, z + 23, x1, 0, z - 23, x0, 0, z + 23, x1, 0, z - 23, x0, 0, z - 23); for (let i = 0; i < 18; i++) c.push(0); } keep(put(buffer({ position: [p, 3], aCol: [c, 3] }), S.street, 'streets', 1)); }

  // ledges, balconies, tanks, the bridge...: boxes and pipes, one draw each
  await breathe(); const cube = buffer({ position: [[1, -1, 1, 1, -1, -1, 1, 1, -1, 1, 1, 1, -1, 1, 1, 1, 1, 1, 1, 1, -1, -1, 1, -1, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1], 3], normal: [[1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3] }, [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11]);   // three faces; the shader turns them to the eye
  await breathe(); const rod = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).translate(0, .5, 0), drum = new THREE.CylinderGeometry(1, 1, 1, 8, 1, false).translate(0, .5, 0); trash.push(cube, rod, drum);
  await breathe(); { const B = G.boxes, big = { iPos: [], iHalf: [], iDir: [], iCol: [], iLit: [], iTilt: [] }, tiny = { iPos: [], iHalf: [], iDir: [], iCol: [], iLit: [], iTilt: [] }; let nb = 0, nt = 0; for (let i = 0; i < B.length; i += 6) { const [p, h, x, m, mv, tl] = B.slice(i, i + 6), s = !mv && !(m.e > .5) && Math.min(Math.max(h[0], h[1]), Math.max(h[1], h[2]), Math.max(h[0], h[2])) < .5, t = s ? tiny : big; s ? nt++ : nb++; t.iTilt.push(tl); t.iPos.push(...p); t.iHalf.push(...h); t.iDir.push(x[0], x[2], m.e || 0, mv); t.iCol.push(...m.c); const v = nrm(sub(EYE, p)); t.iLit.push(...(m.e > .5 ? [0, 0, 0] : bake(p, [v[0], v[1] * .3, v[2]], tmp))); }
    const mesh = (t, n, name) => keep(put(many(cube, { iPos: [t.iPos, 3], iHalf: [t.iHalf, 3], iDir: [t.iDir, 4], iCol: [t.iCol, 3], iLit: [t.iLit, 3], iTilt: [t.iTilt, 1] }, n), S.box, name)); mesh(big, nb, 'blocks'); if (nt) small.push(mesh(tiny, nt, 'relief')); }
  await breathe(); for (const [list, shape, name] of [[G.pipes, rod, 'pipes'], [G.stacks, drum, 'tanks']]) { const t = { iA: [], iB: [], iR: [], iCol: [], iLit: [] }; let n = 0; for (let i = 0; i < list.length; i += 5, n++) { const [a, b, r, m, mv] = list.slice(i, i + 5); t.iA.push(...a); t.iB.push(...b); t.iR.push(r, m.e || 0, mv); t.iCol.push(...m.c); t.iLit.push(...bake(mul(add(a, b), .5), null, tmp)); } if (n) { const m = keep(put(many(shape, { iA: [t.iA, 3], iB: [t.iB, 3], iR: [t.iR, 3], iCol: [t.iCol, 3], iLit: [t.iLit, 3] }, n), S.pipe, name)); if (name === 'pipes') small.push(m); } }
  await breathe(); if (G.rails.length) { const p = [], d = []; for (let i = 0; i < G.rails.length; i += 4) { p.push(...G.rails[i]); d.push(G.rails[i + 1][0], G.rails[i + 1][2], G.rails[i + 2]); } const g = many(buffer({ position: [[0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3] }, [0, 1, 2, 0, 2, 3]), { iPos: [p, 3], iDir: [d, 3] }, p.length / 3); small.push(keep(put(g, S.rail, 'railings', 1))); }

  // lamps, signs, and the glow round the brightest of them
  await breathe(); const card = buffer({ position: [[-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3] }, [0, 1, 2, 0, 2, 3]); trash.push(card);
  await breathe(); { const p = [], c = [], b = []; for (let i = 0; i < G.discs.length; i += 5) { p.push(...G.discs[i], G.discs[i + 1]); c.push(...G.discs[i + 2]); b.push(G.discs[i + 3], G.discs[i + 4]); } keep(put(many(card, { iPos: [p, 4], iCol: [c, 3], iBlink: [b, 2] }, p.length / 4), S.disc, 'lamps', 3)); }
  await breathe(); const signMat = S.sign(letters.map); { const p = [], uv = [], k = [], idx = []; let n = 0; const one = (s, c, r, i) => { const w = s.w / 2, h = s.h / 2, o = quadAt(-w, -h, w, h); for (let q = 0; q < 8; q += 2) p.push(...add(add(c, r, o[q]), s.up, o[q + 1])); uv.push(...quadAt(s.S.u0, s.S.v1, s.S.u1, s.S.v0)); for (let q = 0; q < 4; q++) k.push(s.gain, .03 + (i * .618) % .96); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; }; G.signs.forEach((s, i) => { one(s, s.c, s.r, i); if (s.two) one(s, add(s.c, s.n, -.5), mul(s.r, -1), i); }); keep(put(buffer({ position: [p, 3], aUv: [uv, 2], aK: [k, 2] }, idx), signMat, 'signs')); }
  await breathe(); { const p = [], c = []; const by = lamps.filter(l => !l.dim).sort((a, b) => Math.max(...b.L) * Math.sqrt(b.A) / (30 + len(sub(b.c, EYE))) - Math.max(...a.L) * Math.sqrt(a.A) / (30 + len(sub(a.c, EYE)))).slice(0, 44); for (const l of by) { const k = Math.sqrt(l.A) * .006 * (l.A > 200 ? .45 : 1); p.push(...l.c, Math.min(14 + Math.max(l.w, l.h) * 1.1, 60)); c.push(...mul(l.L, k)); } const m = keep(put(many(card, { iPos: [p, 4], iCol: [c, 3] }, by.length), S.halo, 'glow in the air', 6)); small.push(m); }

  // the places with names, and the old hoarding
  await breathe(); const fuse = g => { g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), by = new Map(), M = new THREE.Matrix4(); g.traverse(o => { if (o.isMesh && !o.isInstancedMesh && /Box|Cylinder|Tube/.test(o.geometry.type) && !Array.isArray(o.material)) (by.get(o.material) || by.set(o.material, []).get(o.material)).push(o); }); for (const [mat, list] of by) { if (list.length < 2) continue; const one = new THREE.Mesh(mergeGeometries(list.map(o => { const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const k in q.attributes) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q.applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld)); })), mat); for (const o of list) { o.removeFromParent(); o.geometry.dispose(); } g.add(one); trash.push(one.geometry); } return g; };   // many small parts, one draw for each material
  await breathe(); const turn = (g, c, n) => { const s = new THREE.Group(); s.add(g); s.position.set(...c); s.rotation.y = Math.atan2(n[0], n[2]); group.add(s); return s; }, shops = [], env = kit._cityEnv ||= kit.ambient('#2a4a55', '#4a2c20', '#141c20', 1.1);
  await breathe(); const style = {
      region:{up:false,base:'tin',back:'#0a232d',dead:[],dying:[3,9],pad:64,droop:undefined},
      ring:{stickers:0,chip:.73},
      openlate:portrait ? {base:'enamel',back:'#251122'} : {},
      barberneon:{dead:[],dying:[4,8]},
      bullet:{letters:'lit',chip:.32,fade:.22,back:'#301518',colour:'#ffdc9a',pad:55},
      barber:{base:'enamel',back:'#151a20',letters:'lit',colour:'#f6b854',crack:.4}
  };
  await breathe(); const [brackets, hardware] = full && opts.ledge ?
    await Promise.all([kit.model('sign-brackets'),kit.model('roof-junk')]) : [];
  await breathe(); for (const s of G.named) {
    const up = s.key==='barberneon', g = kit.signFor(s.key, { ...style[s.key], h: up ? s.h * NAMED[s.key][0] : s.h, px: full ? 1024 : 600 });
    g.name = s.key;
    // At 200 m the kit's 2 mm panel clearance is smaller than a depth-buffer step.
    const mat = g.face.material;
    mat.polygonOffset = true; mat.polygonOffsetUnits = -4; mat.polygonOffsetFactor = -1;
    mat.envMap = env;
    mat.envMapIntensity = { ring: 12, region: 4, bullet: 4, barber: 6 }[s.key] || 3;
    g.power = { barberneon: 2, region: 1.6, sandchef: 1.4, bullet:1.9 }[s.key] || 1;
    g.scale.x = up ? 1.42 : s.h*NAMED[s.key][0]/g.w;
    fuse(g); turn(g, s.c, s.n).name = 'shop'; shops.push(g);
    if (s.key==='ring') {
      const truss=brackets?.getObjectByName('bracket_1');
      if (truss) {
        const mount=cross(s.n,UP), reach=s.h*NAMED.ring[0]*.5+.8;
        truss.scale.set(3,s.h*1.08,reach/.985);
        turn(truss,add(s.c,mount,-reach),mount).name='blade truss';
      }
    }
  }
  // A mast in silhouette on the tenement which carries the noodle poster.
  await breathe(); const aerials=hardware?.getObjectByName('aerials');
  await breathe(); if(aerials) turn(aerials,[-65,178,-195],[.2,0,1]).name='aerials';
  await breathe(); let board = null, frame;
  try { board = (await import('./billboard.js')).buildBillboard(ctx, { w: HOARDING.w, h: HOARDING.h }); await board.ready; } catch (e) { console.warn('No hoarding',e); }
  await breathe(); const Q = G.page;
  await breathe(); if (board) {
    const mount=turn(board.group,Q.c,Q.n);
    mount.name='hoarding';
    const original=board.group.children.find(o=>o.isGroup && o.children.some(c=>c.geometry?.type==='BoxGeometry'));
    frame=full && original && await kit.model('billboard-frame');
    if (frame) {
      // Keep the live paper and the lamp programme. The steel sits outside
      // board.group so that board.dispose never disposes cached GLB parts.
      const lenses=[];
      original.traverse(o=>{if(o.geometry?.type==='PlaneGeometry' && o.material.isMeshBasicMaterial) lenses.push(o.material.color);});
      original.visible=false;
      frame.traverse(o=>{
        if(!o.isMesh) return;
        const match=/^lamp_(\d)$/.exec(o.material.name);
        if(match && lenses[match[1]]) {
          o.material=o.material.clone();
          o.material.emissive=lenses[match[1]];
          o.material.emissiveIntensity=1;
          trash.push(o.material);
        }
      });
      mount.add(frame);
    } else fuse(board.group);
  }
  await breathe(); const billboard = { group: board?.group, dotPosition: new THREE.Vector3(), dotSize: (board?.dotRadius || .13) * 2, normal: new THREE.Vector3(...Q.n), centre: new THREE.Vector3(...Q.c), width: HOARDING.w, height: HOARDING.h, setWhole(b) { board?.setWhole(!!b); }, light(k) { if (board) board.power = k; } };
  await breathe(); if (G.ghosts.length) { const p = [], uv = [], k = [], idx = []; G.ghosts.forEach((s, i) => { const h = s.h / 2, w = h * s.S.asp, o = quadAt(-w, -h, w, h); for (let q = 0; q < 8; q += 2) { p.push(...add(add(s.c, s.r, o[q]), UP, o[q + 1])); k.push(s.k, i / 9 + .05); } uv.push(...quadAt(s.S.u0, s.S.v1, s.S.u1, s.S.v0)); idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }); keep(put(buffer({ position: [p, 3], aUv: [uv, 2], aK: [k, 2] }, idx), S.ghost(letters.map), 'old paint', 1)); }   // signs that were painted out years ago

  // the bay, a real mirror
  await breathe(); { const p = [], idx = []; let n = 0; for (const [x0, x1, z] of G.water) { p.push(x0, -z - 23, 0, x1, -z - 23, 0, x1, -z + 23, 0, x0, -z + 23, 0); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; } const g = buffer({ position: [p, 3] }, idx); g.computeBoundingSphere(); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(p.length).fill(0).map((_, i) => i % 3 === 2 ? 1 : 0), 3));
    const q = full && quality.level !== 'low' ? .45 : .24, bay = new Reflector(g, { textureWidth: innerWidth * q | 0, textureHeight: innerHeight * q | 0, multisample: 0, clipBias: 0, shader: { name: 'Bay', ...S.water, uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } } } }); Object.assign(bay.material.uniforms, air); bay.rotation.x = -Math.PI / 2; bay.position.y = -1.6; bay.name = 'bay'; bay.renderOrder = 1; const draw = bay.onBeforeRender, shown = new Set(['echo', 'signs', 'lamps', 'sky', 'bay']), hid = [];
    const lastView = new THREE.Matrix4(), lastWorld = new THREE.Matrix4(), composition = new THREE.Matrix4();
    let lastTime = -1;
    bay.onBeforeRender = (r, s, c) => {
      if (c !== camera) return;
      // The water moves at display rate. The reflected windows across
      // the bay change slowly, except during a camera or city move.
      composition.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
      if (lastView.equals(composition) && lastWorld.equals(bay.matrixWorld) && Math.abs(air.uT.value-lastTime)<.12) return;
      lastTime=air.uT.value; lastView.copy(composition); lastWorld.copy(bay.matrixWorld);
      hid.length = 0;
      for (const o of s.children) if (o.visible && o !== group) { let up = group.parent; while (up && up !== o) up = up.parent; if (up !== o) { o.visible = false; hid.push(o); } }
      for (const o of group.children) if (o.visible && !shown.has(o.name)) { o.visible = false; hid.push(o); }
      echo.visible = true;
      try { draw.call(bay, r, s, c); } finally { echo.visible = light; for (const o of hid) o.visible = true; }
    }; group.add(bay); trash.push(g, bay); }

  await breathe(); if (opts.sky !== false) { const sky = kit.sky(4000); sky.renderOrder = 4; group.add(sky); trash.push(sky.geometry, sky.material); }

  // traffic. Each car keeps to its lane; the nearest are models, the rest are specks with lamps
  await breathe(); const fleet = [], heroes = [], M = new THREE.Matrix4(), local = new THREE.Vector3(), meshes = { near: [], mid: [], far: [] };
  await breathe(); if (opts.traffic !== false) {
    const [near, mid] = await Promise.all([full ? kit.model('car') : null, kit.model('car-far')]), pack = (model, room, key) => { // one mesh for each material, whatever parts the model has
      const by = new Map(); model.updateMatrixWorld(true); model.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); (by.get(o.material) || by.set(o.material, []).get(o.material)).push(g); });
      for (const [mat, gs] of by) { const m = mat.clone(); m.side = THREE.FrontSide; m.envMap = env; m.envMapIntensity = 1; if (m.name === 'GLASS') { m.transparent = false; m.opacity = 1; m.color.set('#05080a'); m.roughness = .06; } const im = new THREE.InstancedMesh(undefined, S.hazed(m, /PAINT|FERRY|FITTINGS/.test(m.name)), room); im.geometry = mergeGeometries(gs); im.frustumCulled = false; im.count = 0; im.name = 'cars'; im.tinted = /PAINT|FERRY/.test(m.name); if (im.tinted) im.setColorAt(0, new THREE.Color(1, 1, 1)); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.renderOrder = -1; group.add(im); trash.push(im.geometry, m, im); meshes[key].push(im); } };
    if (near) pack(near, 1, 'near'); if (mid) pack(mid, 44, 'mid');
    for(const batch of [meshes.near, meshes.mid]) for(const car of batch) {
      const mat=car.material;
      if(mat.name==='GLOW_TEAL') mat.emissiveIntensity*=3.1;
      if(mat.name==='GLOW_WHITE') mat.emissiveIntensity*=1.9;
      if(mat.name==='GLOW_RED') mat.emissiveIntensity*=1.45;
    }
    const im = new THREE.InstancedMesh(speck(), S.speck, G.cars.length + 4); im.frustumCulled = false; im.name = 'specks'; im.setColorAt(0, new THREE.Color(1, 1, 1)); im.tinted = true; group.add(im); trash.push(im.geometry, im); meshes.far.push(im);
    const basis = (d, bank, k) => { const r = nrm(cross(UP, d)), u = cross(d, r), r2 = add(mul(r, Math.cos(bank)), u, Math.sin(bank)), u2 = cross(d, r2); return [...mul(r2, k), 0, ...mul(u2, k), 0, ...mul(d, k), 0, 0, 0, 0, 1]; };
    for (const c of G.cars) fleet.push({ ...c, m: new Float32Array(basis(c.d, -c.bank, 1.15)), col: new THREE.Color(...c.tint) });
    if (full && opts.heroes !== false) for (const h of [
      { p: [6.2, 148.6, -29], d: [-.84, .035, -.50], bank: .30, tint: [.95,.65,.44], every: 22, at: 1.6, slow: 2.4 },
      { p: [-15.5, 159.65, -52], d: [.86, -.05, .50], bank: -.24, tint: [.37,.80,.94], every: 27, at: 1.0, slow: 2.8 }
    ]) { const d = nrm(h.d); heroes.push({ ...h, d, hero: true, m: new Float32Array(basis(d, -h.bank, 1)), col: new THREE.Color(...h.tint) }); }
  }
  await breathe(); const all = [...heroes, ...fleet];
  function drive(t) {
    camera.getWorldPosition(local).applyMatrix4(air.uInv.value); for (const k in meshes) for (const m of meshes[k]) m.count = 0;
    for (const c of all) {
      let s, grow = 1;
      if (c.hero) {
        const x = ((t - c.at) % c.every + c.every * 1.5) % c.every - c.every / 2;
        s = x * c.slow + x * x * x * .035;
        if (Math.abs(x) > 14) continue;
      } else {
        s = ((c.off + c.v * t) % c.L + c.L) % c.L;
        const transition = c.loose ? 25 : 9;
        grow = Math.min(1, s / transition, (c.L - s) / transition);
        s -= c.off;
      }
      const m = c.m, x = c.p[0] + c.d[0] * s, y = c.p[1] + c.d[1] * s + Math.sin(t * .7 + c.p[0]) * .12, z = c.p[2] + c.d[2] * s, D = Math.hypot(x - local.x, y - local.y, z - local.z); if (grow < .02) continue;
      let set = D < (full ? 155 : 88) ? meshes.mid : meshes.far;
      if (D < 40 && meshes.near.length && !meshes.near[0].count) set = meshes.near;
      if (!set.length || set === meshes.mid && set[0].count >= 44) set = meshes.far;
      const n = set[0].count; M.fromArray(m); M.elements[12] = x; M.elements[13] = y; M.elements[14] = z; if (grow < 1) for (let i = 0; i < 11; i++) M.elements[i] *= grow;
      for (const q of set) { q.setMatrixAt(n, M); if (q.tinted) q.setColorAt(n, c.col); q.count = n + 1; }
    }
    for (const k in meshes) for (const m of meshes[k]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }

  // Dot's reflection is drawn one side a frame by the engine, which hides everything in kit.mirrors first. Hide the small stuff with them.
  await breathe(); const hidden = [], reflect = new Set(['echo', 'signs', 'sky', 'shop', 'hoarding']);
  await breathe(); let light = false;
  function lite(on) {
    if (on === light) return;
    light = echo.visible = on;
    if (on) {
      if(frame && frame.visible) { frame.visible=false; hidden.push(frame); }
      for (const m of group.children) if (m.visible && !reflect.has(m.name)) { m.visible = false; hidden.push(m); }
      for (const shop of shops) for (const o of shop.children) if (o !== shop.face && o.visible) { o.visible = false; hidden.push(o); }
    } else {
      for (const m of hidden) m.visible = true;
      hidden.length = 0;
    }
  }
  await breathe(); const stand = { get visible() { return !light; }, set visible(v) { lite(!v); }, material: { uniforms: {} } }; kit.mirrors.add(stand);
  await breathe(); const v2 = new THREE.Vector2(), city = {
    group, billboard, lite, air, plan: G, meshes,
    update(t, dt = 1 / 60) {
      group.updateWorldMatrix(true, !dt); air.uInv.value.copy(group.matrixWorld).invert(); air.uT.value = calm ? 0 : t; kit.renderer.getDrawingBufferSize(v2); air.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / v2.y;
      const L = G.rail.L, go = ((t - 2) * 34 + L * .40 + 120) % (L * 1.9 + 120) - 120 - L * .40; air.uTrain.value.set(G.rail.d[0] * go, 0, G.rail.d[2] * go);
      billboard.normal.set(...Q.n).transformDirection(group.matrixWorld); billboard.centre.set(...Q.c).applyMatrix4(group.matrixWorld);
      if (board) { board.update(calm ? 0 : t, dt); board.group.localToWorld(billboard.dotPosition.copy(board.dotPosition)); } else billboard.dotPosition.copy(billboard.centre);
      for (const s of shops) s.update(t, calm); if (all.length) drive(t);
    },
    dispose() {
      kit.mirrors.delete(stand);
      group.removeFromParent();
      group.getObjectByName('old paint')?.material.dispose();
      for (const o of trash) o.dispose?.();
      letters.map.dispose(); signMat.dispose(); board?.dispose();
      for (const g of shops) { g.traverse(o=>o.geometry?.dispose()); g.dispose(); }
      S.dispose();
    },
  };
  await breathe(); group.updateMatrixWorld(true); city.update(0, 0); return city;
}
