// Every sign in the city. No two share a typeface, a way of being made, or a way of falling apart.
//
//   kit.signFor('ring', { h: 1.4 })                      a sign from the table below
//   kit.signFor({ text, face, base, letters, ... })      your own, same options
//
//   text      what it says. '\n' starts a new line. up: true stacks the letters.
//   face      a name from FACES
//   base      what it is made on: tin, enamel, acrylic, ply, corrugated, iron, brass, cloth, glass, card, concrete, led, flap, none
//   letters   how the words are made: tube, bulbs, cut, paint, stencil, gilt, cast, engrave, led, flap, woven, tape, lit, chalk
//   colour, back        the letters, and what is behind them
//   dead, dying         which letters no longer light, and which flicker (indexes into text)
//   rust chip fade grime moss frost soot crack tear water     how bad each one is, 0..1
//   stickers            how many things people have stuck on it.   ghost   an older name still showing through
//   droop               index of a letter that has come loose.      tilt    degrees the whole thing hangs off true
//   steady: true        it never flickers
import * as THREE from 'three';
import { rng } from './maths.js'
import { noise, weather } from './sign-weather.js';
import { breathe } from './breathe.js';

export const FACES = {
  region: ['big-shoulders-stencil-display', 800], brushneon: ['yellowtail', 400], windowneon: ['tilt-neon', 400], matrix: ['b612-mono', 700], vertical: ['bungee', 400], theatre: ['limelight', 400], rescue: ['stardos-stencil', 700],
  cockpit: ['b612', 700], score: ['saira-extra-condensed', 700], arcade: ['bungee-inline', 400], ward: ['atkinson-hyperlegible', 700], council: ['overpass', 700], blackletter: ['unifrakturcook', 700], eighties: ['mr-dafoe', 400],
  cast: ['holtwood-one-sc', 400], fight: ['alfa-slab-one', 400], station: ['hammersmith-one', 400], label: ['share-tech-mono', 400], woven: ['jacquard-24', 400], booth: ['righteous', 400], banknote: ['diplomata-sc', 400],
  typed: ['special-elite', 400], bunker: ['allerta-stencil', 400], marker: ['covered-by-your-grace', 400], stone: ['im-fell-english-sc', 400], file: ['cutive-mono', 400], scrawl: ['rock-salt', 400], poster: ['gravitas-one', 400],
  // for the advertisements on the hoarding (js/world/adverts.js)
  adscript: ['lobster', 400], adbadge: ['mr-dafoe', 400], adslab: ['alfa-slab-one', 400], adthin: ['league-gothic', 400], admodern: ['archivo-black', 400], addeco: ['limelight', 400], adlurid: ['lilita-one', 400], adbrush: ['knewave', 400], adsans: ['jost', 600], adround: ['josefin-sans', 700],
};
const loading = {};
export const face = k => { const f = FACES[k] || FACES.council; return `${f[1]} 200px "sign-${k in FACES ? k : 'council'}", "CMU Bright", sans-serif`; };
/** Load typefaces once. Resolves even if the network does not. */
export function loadFace(k) { const f = FACES[k]; if (!f) return Promise.resolve(); return loading[k] ||= new FontFace('sign-' + k, `url(https://cdn.jsdelivr.net/npm/@fontsource/${f[0]}@5/files/${f[0]}-latin-${f[1]}-normal.woff2) format("woff2")`, { weight: String(f[1]) }).load().then(x => (document.fonts.add(x), true), () => false); }

export const SIGNS = {
  region: { text: 'CRITICAL REGION', up: true, face: 'region', base: 'none', letters: 'cut', colour: '#bfe9f4', dead: [3, 12], dying: [9], droop: 5, rust: .85, grime: .6, tilt: .3 },
  sandchef: { text: 'Sand Chef', face: 'brushneon', base: 'tin', back: '#241510', letters: 'tube', colour: '#ff8a2e', dying: [8], brown: [5], rust: .5, grime: 1, soot: .7, tilt: -1.4, ghost: 'NOODLES' },
  openlate: { text: 'Open late', face: 'windowneon', base: 'glass', letters: 'tube', colour: '#ff6fae', grime: .5, water: .9, stickers: 2, tilt: 2.2 },
  zetamac: { text: 'Zetamac 80', face: 'matrix', base: 'led', letters: 'led', colour: '#8ff3ff', grime: .5, rust: .3, tilt: .4 },
  bullet: { text: 'BULLET 1900', face: 'theatre', base: 'tin', back: '#3a1512', letters: 'bulbs', colour: '#ffd38a', rust: .75, chip: .7, fade: .5, grime: .6, tilt: -.6 },
  blocks: { text: 'AFTERSHOCK', face: 'rescue', base: 'ply', back: '#8a6a44', letters: 'stencil', colour: '#d8481a', grime: .8, water: .3, tilt: 2.6, note: 'all residents check in here' },
  tower: { text: 'VoiceVector', face: 'cockpit', base: 'enamel', back: '#d8a51c', letters: 'paint', colour: '#15140f', chip: .7, rust: .8, fade: .6, grime: .5, droppings: 1, tilt: -.7 },
  stadium: { text: 'STILL GOING', face: 'score', base: 'flap', letters: 'flap', colour: '#f3efdf', grime: .6, chip: .5, odd: [3, 8], stuck: [7], tilt: .5 },
  claw: { text: 'Clawback', face: 'arcade', base: 'acrylic', back: '#bfe3ee', letters: 'lit', colour: '#c2204e', crack: 1, hole: [.74, .34, .13], frost: .9, fade: .6, dying: [0], tilt: 1.6 },
  sleeper: { text: 'Quiet, please', face: 'ward', base: 'acrylic', back: '#d9efe2', letters: 'lit', colour: '#1d5a4c', fade: .45, grime: .12, taped: 1, steady: true, k: .8 },
  desk: { text: 'NIGHT DESK', face: 'council', base: 'acrylic', back: '#e6cf9a', letters: 'lit', colour: '#1c1a16', missing: [3], fade: .6, grime: .8, soot: .35, tubeout: .7, stickers: 3, tilt: -.8, note: 'take a ticket' },
  barber: { text: 'Barber', face: 'blackletter', base: 'glass', letters: 'gilt', colour: '#d9a441', crack: .8, chip: .75, grime: .4, taped: 1 },
  barberneon: { text: 'ALL NIGHT BARBER', up: true, face: 'vertical', base: 'tin', back: '#2a0d18', letters: 'tube', colour: '#ff5b9d', dying: [4, 5, 6, 7, 8], dead: [12], rust: .7, water: .8, grime: .5, tilt: 1.1, cap: false },
  gate: { text: 'FLOOD GATE', face: 'cast', base: 'iron', back: '#39423f', letters: 'cast', colour: '#a9ab9c', missing: [7], rust: .9, moss: .75, water: .9 },
  ring: { text: 'The Ring', face: 'fight', base: 'corrugated', back: '#8e1a10', letters: 'paint', colour: '#f1d9b8', chip: .95, rust: .8, dents: 1, border: '#ff2a18', borderdead: .3, stickers: 4, tilt: -2.4 },
  platform: { text: 'LAST PLATFORM', face: 'station', base: 'enamel', back: '#e9e2cf', letters: 'paint', colour: '#17233f', chip: .85, rust: .75, soot: .8, stickers: 5, tilt: .5 },
  sealed: { text: 'DO NOT CONNECT', face: 'label', base: 'none', letters: 'tape', colour: '#f4f1e6', back: '#8d1212', grime: .3, tilt: 1.8 },
  loom: { text: 'The Loom', face: 'woven', base: 'cloth', back: '#2b1b4a', letters: 'woven', colour: '#d9c08a', fade: .55, tear: .8, holes: 1, grime: .4 },
  booths: { text: 'Person   Machine', face: 'booth', base: 'acrylic', back: '#f3d8e2', letters: 'lit', colour: '#7c1540', fade: .4, grime: .5, crack: .4, stickers: 1, dying: [9, 10, 11, 12, 13, 14, 15], scribble: 1 },
  coins: { text: 'The Coin Hall', face: 'banknote', base: 'brass', back: '#c8923e', letters: 'engrave', colour: '#1a0f06', grime: .55, polished: 1 },
  bunker: { text: 'LEVEL ██\n██ ███████', face: 'bunker', base: 'concrete', back: '#83877f', letters: 'stencil', colour: '#e0bd1c', chip: .6, soot: .6, water: .9, moss: .4, scraped: 1 },
};

const hex = c => new THREE.Color(c), css = (c, a = 1) => { const k = hex(c); return `rgba(${k.r ** (1 / 2.2) * 255 | 0},${k.g ** (1 / 2.2) * 255 | 0},${k.b ** (1 / 2.2) * 255 | 0},${a})`; }, lerp = (a, b, k) => a + (b - a) * k, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// ---- the worker that ages the signs, and the list of signs it still has in hand
let hands = null, count = 0; const orders = new Map(), waiting = new Set();
function age(job) {
  if (hands === null) { try { hands = new Worker(new URL('./sign-weather.js', import.meta.url), { type: 'module' }); hands.onmessage = ({ data }) => { orders.get(data.id)?.done(data); orders.delete(data.id); }; hands.onerror = () => { hands = false; for (const o of orders.values()) o.done(null); orders.clear(); }; } catch { hands = false; } }
  if (!hands) return Promise.resolve(null);
  return new Promise(done => { const id = ++count, { faces, ...S } = job.S; orders.set(id, { done }); hands.postMessage({ id, job: { ...job, S: JSON.parse(JSON.stringify(S)) } }); });
}
/** Wait until every sign made so far is finished. A room is only shown when its signs are. */
export async function dried() { while (waiting.size) await Promise.all(waiting); }

/** Paint one sign onto four canvases: colour, light, height and which letter each pixel belongs to. */
function paint(S, W, H, box) {
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d', { willReadFrequently: true }); }, col = mk(), lit = mk(), bump = mk(), id = mk(), r = rng(S.seed), F = face(S.face).replace('200px', box.px + 'px');
  for (const c of [col, lit, bump, id]) { c.font = F; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = c.lineCap = 'round'; }
  lit.fillStyle = '#000'; lit.fillRect(0, 0, W, H); bump.fillStyle = '#808080'; bump.fillRect(0, 0, W, H); id.fillStyle = '#000'; id.fillRect(0, 0, W, H);
  const B = S.base, u = S.up ? W / 330 : H / 380; if (B !== 'none' && B !== 'glass') { col.fillStyle = S.back || '#1a1c1f'; col.fillRect(0, 0, W, H); }
  // ---- what it is made on
  if (B === 'corrugated') for (let x = 0; x < W; x++) { const k = Math.sin(x / (15 * u)); bump.fillStyle = `rgb(${128 + k * 100 | 0},${128 + k * 100 | 0},${128 + k * 100 | 0})`; bump.fillRect(x, 0, 1, H); col.fillStyle = `rgba(0,0,0,${.18 - k * .18})`; col.fillRect(x, 0, 1, H); }
  if (B === 'ply') { for (let i = 0; i < 260; i++) { col.strokeStyle = `rgba(${r() > .5 ? '40,24,10' : '190,150,96'},${r() * .16})`; col.lineWidth = r() * 3 * u; const y = r() * H; col.beginPath(); col.moveTo(0, y); for (let x = 0; x <= W; x += W / 9) col.lineTo(x, y + Math.sin(x * .004 + i) * 9 * u + noise(x, y) * 18 * u); col.stroke(); } for (let i = 0; i < 4; i++) { col.fillStyle = 'rgba(50,28,12,.5)'; col.beginPath(); col.ellipse(r() * W, r() * H, 10 * u, 16 * u, 1.4, 0, 7); col.fill(); } }
  if (B === 'iron') { for (let x = 40 * u; x < W; x += 92 * u) for (const y of [26 * u, H - 26 * u]) { const g = bump.createRadialGradient(x, y, 1, x, y, 13 * u); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(128,128,128,0)'); bump.fillStyle = g; bump.fillRect(x - 14 * u, y - 14 * u, 28 * u, 28 * u); col.fillStyle = 'rgba(0,0,0,.35)'; col.beginPath(); col.arc(x + 3 * u, y + 4 * u, 12 * u, 0, 7); col.fill(); } }
  if (B === 'cloth') for (let y = 0; y < H; y += 3) { col.fillStyle = `rgba(255,255,255,${.03 + (y % 6 ? 0 : .05)})`; col.fillRect(0, y, W, 1); }
  if (B === 'brass') for (let i = 0; i < 5; i++) { col.strokeStyle = 'rgba(28,16,4,.7)'; col.lineWidth = (i % 2 ? 1.5 : 4) * u; const p = (14 + i * 8) * u; col.strokeRect(p, p, W - p * 2, H - p * 2); }
  if (B === 'brass') for (let k = 0; k < 2; k++) { col.strokeStyle = 'rgba(28,16,4,.35)'; col.lineWidth = 1.1 * u; for (let a = 0; a < 26; a++) { col.beginPath(); for (let x = 60 * u; x < W - 60 * u; x += 6) col.lineTo(x, (k ? H - 74 * u : 74 * u) + Math.sin(x * .03 / u + a * .24) * 16 * u * Math.cos(x * .007 / u + a * .1)); col.stroke(); } }
  if (B === 'enamel') { col.strokeStyle = S.colour; col.lineWidth = 9 * u; col.beginPath(); col.roundRect(20 * u, 20 * u, W - 40 * u, H - 40 * u, 20 * u); col.stroke(); }
  if (B === 'led') { col.fillStyle = '#0b0d0e'; col.fillRect(0, 0, W, H); } if (B === 'flap') { col.fillStyle = '#121314'; col.fillRect(0, 0, W, H); }
  if (S.ghost) { col.save(); col.globalAlpha = .16; col.fillStyle = '#e8c89a'; col.font = face('council').replace('200px', box.px * .9 + 'px'); col.fillText(S.ghost, W / 2 + 14 * u, H * .56); col.restore(); }
  // ---- the words, one letter at a time
  const L = box.letters, C = S.colour, has = (k, i) => (S[k] || []).includes(i), put = (c, l, dx = 0, dy = 0, stroke) => { c.save(); c.translate(l.x + dx, l.y + dy); if (l.rot) c.rotate(l.rot); c.font = F; stroke ? c.strokeText(l.ch, 0, 0) : c.fillText(l.ch, 0, 0); c.restore(); };
  for (const l of L) {
    if (l.ch === ' ') continue; const i = l.i; if (l.ch === '█') { col.save(); col.translate(l.x, l.y); col.rotate((r() - .5) * .08); col.fillStyle = '#090a0a'; for (let k = 0; k < 9; k++) { const w = l.w * (1.02 + r() * .22); col.fillRect(-w / 2 + (r() - .5) * 8 * u, (-.42 + k * .094) * box.px, w, box.px * .11); } for (let k = 0; k < 2; k++) if (r() > .4) col.fillRect((r() - .5) * l.w, box.px * .4, 5 * u, (20 + r() * 80) * u); col.restore(); continue; } if (S.droop === i) { l.rot = .5; l.y += 34 * u; l.x += 20 * u; } else l.rot = (l.rot || 0) + (r() - .5) * (S.steady ? .004 : .028);
    id.fillStyle = `rgb(${i + 1},0,0)`; id.strokeStyle = id.fillStyle; id.lineWidth = 26 * u; id.shadowColor = 'transparent'; put(id, l, 0, 0, true); put(id, l);
    const gone = has('missing', i);
    if (gone) { col.save(); col.globalAlpha = .4; col.fillStyle = B === 'iron' ? '#8b8f86' : '#fff4d8'; put(col, l); col.restore(); continue; }
    if (S.letters === 'tube') {                                                             // a bent glass tube, standing off its panel
      const w = Math.max(4, box.px * .035); col.save(); col.strokeStyle = 'rgba(0,0,0,.55)'; col.lineWidth = w * 1.7; put(col, l, 7 * u, 10 * u, true); col.strokeStyle = 'rgba(120,120,118,.9)'; col.lineWidth = w * 1.1; put(col, l, 0, 0, true); col.strokeStyle = 'rgba(215,220,218,.8)'; col.lineWidth = w * .3; put(col, l, -w * .2, -w * .2, true); col.restore();
      const c = has('brown', i) ? '#7a2c08' : C; lit.save(); lit.strokeStyle = css(c, .20); lit.lineWidth = w * 6; lit.filter = `blur(${w * 2.2}px)`; put(lit, l, 0, 0, true); lit.filter = 'none'; lit.strokeStyle = css(c); lit.lineWidth = w; put(lit, l, 0, 0, true); if (!has('brown', i)) { lit.strokeStyle = 'rgba(255,240,230,.75)'; lit.lineWidth = w * .34; put(lit, l, 0, 0, true); } lit.restore(); bump.strokeStyle = '#e8e8e8'; bump.lineWidth = w; put(bump, l, 0, 0, true);
    } else if (S.letters === 'cut') {                                                       // folded steel letters, lit from inside through a yellowed face
      col.save(); col.fillStyle = '#0c0d0e'; for (let k = 9; k > 0; k--) put(col, l, k * 1.5 * u, k * 1.5 * u); col.fillStyle = '#7f8a8c'; put(col, l); col.strokeStyle = '#2b2f31'; col.lineWidth = 7 * u; put(col, l, 0, 0, true); col.restore(); lit.save(); lit.fillStyle = css(C, .86); put(lit, l); lit.strokeStyle = '#000'; lit.lineWidth = 11 * u; put(lit, l, 0, 0, true); lit.restore(); bump.fillStyle = '#f4f4f4'; put(bump, l);
    } else if (S.letters === 'bulbs') { col.fillStyle = '#140806'; put(col, l, 5 * u, 6 * u); col.fillStyle = '#b98d4a'; put(col, l);
    } else if (S.letters === 'stencil') { col.save(); col.globalAlpha = .9; col.fillStyle = C; col.shadowColor = css(C, .8); col.shadowBlur = 16 * u; put(col, l); col.restore(); for (let k = 0; k < 2; k++) if (r() > .4) { const x = l.x + (r() - .5) * box.px * .4, y = l.y + box.px * .22; col.fillStyle = css(C, .75); col.fillRect(x, y, 4 * u, (30 + r() * 70) * u); }
    } else if (S.letters === 'gilt') { col.save(); col.strokeStyle = 'rgba(16,8,2,.9)'; col.lineWidth = 12 * u; put(col, l, 3 * u, 4 * u, true); const g = col.createLinearGradient(0, -box.px / 2, 0, box.px / 2); g.addColorStop(0, '#fbe3a0'); g.addColorStop(.45, '#c98c2c'); g.addColorStop(.55, '#f6d27a'); g.addColorStop(1, '#8a5a16'); col.fillStyle = g; put(col, l); col.restore();
    } else if (S.letters === 'cast') { col.save(); col.fillStyle = 'rgba(0,0,0,.7)'; for (let k = 8; k > 0; k--) put(col, l, k * 1.6 * u, k * 1.8 * u); col.fillStyle = C; put(col, l); col.strokeStyle = 'rgba(210,216,206,.35)'; col.lineWidth = 3 * u; put(col, l, -2 * u, -3 * u, true); col.restore(); bump.fillStyle = '#fff'; put(bump, l);
    } else if (S.letters === 'engrave') { col.save(); col.fillStyle = 'rgba(240,200,120,.5)'; put(col, l, 2.5 * u, 3 * u); col.fillStyle = C; put(col, l); col.restore(); bump.fillStyle = '#000'; put(bump, l);
    } else if (S.letters === 'woven') { col.fillStyle = 'rgba(0,0,0,.4)'; put(col, l, 3 * u, 4 * u); col.fillStyle = C; put(col, l); bump.fillStyle = '#c4c4c4'; put(bump, l);
    } else if (S.letters === 'lit') { col.fillStyle = C; put(col, l);
    } else if (S.letters === 'flap') { const w = l.w, h = box.px * 1.16, x = l.x - w / 2, y = l.y - h / 2, odd = has('odd', i); col.fillStyle = odd ? '#7d7455' : '#1d1f21'; col.beginPath(); col.roundRect(x, y, w, h, 8 * u); col.fill(); col.save(); col.beginPath(); col.rect(x, y, w, h / 2); col.clip(); col.fillStyle = odd ? '#16130c' : C; put(col, l); col.restore(); col.save(); col.beginPath(); col.rect(x, y + h / 2, w, h / 2); col.clip(); if (has('stuck', i)) { col.save(); col.translate(l.x, l.y); col.scale(1, .55); col.fillText('E', 0, 0); col.restore(); } else { col.fillStyle = odd ? '#16130c' : C; put(col, l); } col.restore(); col.fillStyle = '#000'; col.fillRect(x, l.y - 2.5 * u, w, 5 * u); const g = col.createLinearGradient(0, y, 0, y + h / 2); g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(0,0,0,.45)'); col.fillStyle = g; col.fillRect(x, y, w, h / 2);
    } else if (S.letters === 'tape') { const w = l.w, h = box.px * 1.25; col.fillStyle = S.back; col.fillRect(l.x - w / 2 - 1, l.y - h / 2, w + 2, h); col.save(); col.shadowColor = 'rgba(255,255,255,.7)'; col.shadowBlur = 7 * u; col.fillStyle = C; put(col, l); col.restore(); bump.fillStyle = '#fff'; put(bump, l);
    } else if (S.letters === 'chalk') { col.save(); col.globalAlpha = .82; col.fillStyle = C; put(col, l); col.restore();
    } else if (S.letters !== 'led') { col.fillStyle = C; put(col, l); }
  }
  // letters made of lamps
  if (S.letters === 'bulbs' || S.letters === 'led') {
    const m = document.createElement('canvas'); m.width = W; m.height = H; const x = m.getContext('2d', { willReadFrequently: true }); x.font = F; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; for (const l of L) if (l.ch !== ' ') x.fillText(l.ch, l.x, l.y); const D = x.getImageData(0, 0, W, H).data, led = S.letters === 'led', step = (led ? 10 : 21) * u, R = (led ? 3.9 : 7) * u;
    for (let j = 0, y = step; y < H - step / 2; y += step, j++) for (let i = 0, X = step; X < W - step / 2; X += step, i++) { const on = D[((y | 0) * W + (X | 0)) * 4] > 128; if (!led && !on) continue; const q = r(), dead = led ? (i % 71 === 25 || i % 97 === 60 || q < .02) : q < .30, stuck = led && j === 4 && i > 14; col.fillStyle = led ? '#1c2224' : dead ? (q < .12 ? '#0a0504' : '#5a4632') : '#f5dfb0'; col.beginPath(); col.arc(X, y, R, 0, 7); col.fill(); if ((on || stuck) && !dead) { const g = lit.createRadialGradient(X, y, 0, X, y, R * 2.4); const k = led ? .75 + .25 * r() : .55 + .45 * r(); g.addColorStop(0, `rgba(255,250,235,${k})`); g.addColorStop(.32, css(C, k)); g.addColorStop(1, css(C, 0)); lit.fillStyle = g; lit.fillRect(X - R * 2.4, y - R * 2.4, R * 4.8, R * 4.8); } }
  }
  // a light box: the whole face glows, unevenly, and the letters block it
  if (S.letters === 'lit') { const g = lit.createLinearGradient(0, 0, W, 0), n = 7; for (let i = 0; i <= n; i++) { const k = i / n, t = S.tubeout && Math.abs(k - S.tubeout) < .16 ? .16 : .62 + .2 * Math.sin(k * 40); g.addColorStop(k, css(S.back, t)); } lit.fillStyle = g; lit.fillRect(0, 0, W, H); lit.fillStyle = css(C, 1); lit.globalAlpha = .94; for (const l of L) if (!has('missing', l.i) && l.ch !== ' ') { lit.fillStyle = `rgba(${hex(C).r * 90 | 0},${hex(C).g * 90 | 0},${hex(C).b * 90 | 0},1)`; put(lit, l); } lit.globalAlpha = 1; const v = lit.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(0,0,0,.6)'); v.addColorStop(.25, 'rgba(0,0,0,0)'); v.addColorStop(.75, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)'); lit.fillStyle = v; lit.fillRect(0, 0, W, H); }
  if (S.border) { const p = 15 * u, seg = 46; for (const [c, w, st] of [[col, 9 * u, '#8f8a86'], [lit, 6 * u, S.border]]) { c.lineWidth = w; let k = 0; const P = 2 * (W + H - 4 * p); for (let i = 0; i < seg; i++) { const a = i / seg * P, b = (i + .94) / seg * P, at = d => { const w1 = W - 2 * p, h1 = H - 2 * p; return d < w1 ? [p + d, p] : d < w1 + h1 ? [W - p, p + d - w1] : d < 2 * w1 + h1 ? [W - p - (d - w1 - h1), H - p] : [p, H - p - (d - 2 * w1 - h1)]; }; k = i / seg; if (c === lit && k > .52 && k < .52 + S.borderdead) continue; c.strokeStyle = st; c.beginPath(); c.moveTo(...at(a)); c.lineTo(...at((a + b) / 2)); c.lineTo(...at(b)); c.stroke(); } } }
  if (S.note) { col.save(); col.translate(W * .80, H * .82); col.rotate(-.05); col.fillStyle = '#e7dfc6'; col.fillRect(-150 * u, -30 * u, 300 * u, 60 * u); col.fillStyle = '#1b2a55'; col.font = face('marker').replace('200px', 40 * u + 'px'); col.fillText(S.note, 0, 2 * u); col.restore(); }
  for (let i = 0; i < (S.stickers || 0); i++) { const x = r() * W, y = H * (.15 + r() * .75), w = (30 + r() * 60) * u, h = (24 + r() * 44) * u; col.save(); col.translate(x, y); col.rotate((r() - .5) * .9); col.fillStyle = ['#d8d2bf', '#1d1d1f', '#c9b13a', '#8c2f28', '#7fa3a0'][r() * 5 | 0]; col.beginPath(); col.moveTo(-w, -h); col.lineTo(w * (.4 + r() * .6), -h); col.lineTo(w, h * (r() * 1.6 - .6)); col.lineTo(w * .8, h); col.lineTo(-w * (.3 + r() * .7), h); col.closePath(); col.fill(); lit.fillStyle = '#000'; lit.setTransform(col.getTransform()); lit.globalAlpha = .8; lit.fillRect(-w, -h, w * 1.8, h * 1.9); lit.globalAlpha = 1; lit.setTransform(1, 0, 0, 1, 0, 0); col.fillStyle = 'rgba(0,0,0,.6)'; for (let k = 0; k < 3; k++) col.fillRect(-w * .7, -h * .6 + k * h * .5, w * (.5 + r() * .7), 5 * u); col.restore(); }
  if (S.scribble) { col.save(); col.strokeStyle = '#16181c'; col.lineWidth = 5 * u; col.translate(W / 2, H * .5); col.beginPath(); col.moveTo(-70 * u, -40 * u); col.quadraticCurveTo(0, -120 * u, 70 * u, -40 * u); col.lineTo(44 * u, -52 * u); col.moveTo(70 * u, -40 * u); col.lineTo(72 * u, -74 * u); col.moveTo(70 * u, 40 * u); col.quadraticCurveTo(0, 120 * u, -70 * u, 40 * u); col.lineTo(-44 * u, 52 * u); col.stroke(); col.restore(); }
  if (S.scraped) for (let i = 0; i < 70; i++) { col.strokeStyle = `rgba(150,152,142,${.25 + r() * .5})`; col.lineWidth = (1 + r() * 5) * u; const x = W * (.12 + r() * .76), y = H * (.5 + r() * .42); col.beginPath(); col.moveTo(x, y); col.lineTo(x + (60 + r() * 190) * u, y - (20 + r() * 60) * u); col.stroke(); }
  // ---- what the place has done to it
  const bolts = []; for (const x of [.03, .5, .97]) for (const y of [.08, .92]) bolts.push([x * W, y * H]); const drips = Array.from({ length: Math.round(26 * (S.rust || 0)) }, () => { const k = bolts[r() * bolts.length | 0]; return [k[0] + (r() - .5) * 60 * u, k[1] + r() * 30 * u, (4 + r() * 13) * u, (80 + r() * 330) * u, .3 + r() * .6]; });
  // Reading a canvas back makes the browser finish drawing it, so take one at a time and let the page have a frame in between.
  const work = async () => {
    await breathe(); const cd = col.getImageData(0, 0, W, H); await breathe(); const ld = lit.getImageData(0, 0, W, H); await breathe(); const bd = bump.getImageData(0, 0, W, H);
    const job = { S, W, H, u, d: cd.data, e: ld.data, b: bd.data, bolts, drips }, done = await age(job); await breathe();
  if (done) { cd.data.set(done.d); ld.data.set(done.e); bd.data.set(done.b); } else weather(job);
  col.putImageData(cd, 0, 0); lit.putImageData(ld, 0, 0); bump.putImageData(bd, 0, 0);
  if (S.crack) { const o = S.hole ? [S.hole[0] * W, S.hole[1] * H] : [W * .68, H * .30]; for (let k = 0; k < 9 * S.crack; k++) { let x = o[0], y = o[1], a = k * .72 + r() * .5; const P = [[x, y]]; for (let j = 0; j < 9 + r() * 12; j++) { a += (r() - .5) * .75; x += Math.cos(a) * 34 * u; y += Math.sin(a) * 34 * u; P.push([x, y]); } for (const [c, w, st] of [[col, 4.5, 'rgba(12,14,16,.75)'], [col, 1.6, 'rgba(255,255,255,.7)'], [lit, 3.2, S.letters === 'gilt' ? 'rgba(0,0,0,0)' : 'rgba(255,255,255,.55)']]) { c.strokeStyle = st; c.lineWidth = w * u; c.beginPath(); P.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); } } }
  if (S.hole) { const [hx, hy, hr] = S.hole, P = []; for (let k = 0; k < 11; k++) { const a = k / 11 * 6.283, q = hr * H * (1.1 + r() * 1.1); P.push([hx * W + Math.cos(a) * q, hy * H + Math.sin(a) * q]); } for (const [c, st] of [[col, '#0a0c0e'], [lit, '#000']]) { c.fillStyle = st; c.beginPath(); P.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fill(); c.save(); c.clip(); for (const q of [-.05, .06]) { c.fillStyle = c === lit ? '#e8f8ff' : '#dfe9ec'; c.fillRect(0, (hy + q) * H, W, 15 * u); } c.restore(); } }
  if (S.taped) { col.save(); col.translate(S.letters === 'gilt' ? W * .66 : W * .93, S.letters === 'gilt' ? H * .33 : H * .14); col.rotate(.72); col.fillStyle = S.letters === 'gilt' ? 'rgba(226,178,140,.96)' : 'rgba(236,226,190,.8)'; col.fillRect(-70 * u, -17 * u, 140 * u, 34 * u); col.fillStyle = 'rgba(120,80,50,.4)'; if (S.letters === 'gilt') for (let i = 0; i < 12; i++) col.fillRect((-20 + i % 4 * 12) * u, (-10 + (i / 4 | 0) * 9) * u, 3 * u, 3 * u); col.restore(); }
  if (S.droppings) for (let i = 0; i < 9; i++) { const x = W * (.05 + r() * .9), l = (20 + r() * 100) * u; col.fillStyle = 'rgba(226,226,214,.8)'; col.beginPath(); col.ellipse(x, 6 * u, 9 * u, 8 * u, 0, 0, 7); col.fill(); col.fillRect(x - 3 * u, 4 * u, 6 * u, l); }
  };
  return { col, lit, bump, id, dry: work() };
}

/** Where every letter goes. */
function layout(S, P) {
  const c = document.createElement('canvas').getContext('2d'), px = 200; c.font = face(S.face); const flap = S.letters === 'flap', tape = S.letters === 'tape', letters = [];
  if (S.up) { const step = px * .98, W = 330; [...S.text].forEach((ch, i) => letters.push({ ch, i, x: W / 2, y: 130 + i * step, w: c.measureText(ch).width })); return { px, W, H: 90 + S.text.length * step + 60, letters }; }
  const lines = S.text.split('\n'), lh = px * 1.12; let W = 0, i = 0; const rows = lines.map(l => { let x = 0; const row = [...l].map((ch, k) => { const w = flap ? px * .62 : tape ? px * .60 : c.measureText(l.slice(0, k + 1)).width - c.measureText(l.slice(0, k)).width, o = { ch, i: i++, x: x + w / 2, w: flap ? w - 8 : w }; x += w; return o; }); W = Math.max(W, x); return { row, w: x }; });
  const pad = S.base === 'none' ? 30 : P?.pad ?? 110; W += pad * 2; const H = Math.max(tape ? 280 : 380, lines.length * lh + 170); rows.forEach((q, j) => { const dy = H / 2 + (j - (rows.length - 1) / 2) * lh + (S.note ? -28 : 6); for (const l of q.row) { l.x += (W - q.w) / 2; l.y = dy; letters.push(l); } }); return { px, W, H, letters };
}

export function makeSign(kit, key, o = {}) {
  const base = typeof key === 'string' ? SIGNS[key] : key; if (!base) return kit.sign(String(key), o);
  let seed = o.seed; if (seed == null) { seed = 7; for (const ch of base.text) seed = (seed * 31 + ch.charCodeAt(0)) % 9973; }
  const S = { face: 'council', base: 'tin', letters: 'paint', colour: '#f2e8d0', ...base, ...o, seed }, g = new THREE.Group(), H = o.h || 1, u = { uS: { value: new Float32Array(32).fill(1) }, uId: { value: null } }, glow = ['tube', 'cut', 'bulbs', 'led', 'lit'].includes(S.letters) || !!S.border;
  const cloth = S.base === 'cloth', clear = ['none', 'glass'].includes(S.base) || S.tear || S.holes, metal = { tin: .55, enamel: .1, corrugated: .5, iron: .7, brass: .55 }[S.base] || 0, rough = { tin: .5, enamel: .28, acrylic: .25, brass: .34, glass: .12, iron: .7, corrugated: .55 }[S.base] ?? .82;
  const m = new THREE.MeshStandardMaterial({ roughness: rough, metalness: metal, bumpScale: cloth ? 1 : 3, transparent: !!clear, alphaTest: clear && S.base !== 'glass' ? .4 : 0, side: cloth ? THREE.DoubleSide : THREE.FrontSide, emissive: glow ? '#ffffff' : '#000000', emissiveIntensity: (S.k ?? 1) * ({ tube: 5, cut: 2.2, bulbs: 6, led: 4, lit: 1.5 }[S.letters] ?? 4), envMapIntensity: 1.2 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.fragmentShader = 'uniform float uS[32];uniform sampler2D uId;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_EMISSIVEMAP\n{int k=int(texture2D(uId,vEmissiveMapUv).r*255.+.5);if(k>0&&k<33)totalEmissiveRadiance*=uS[k-1];}\n#endif'); }; m.customProgramCacheKey = () => 'sign';
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, cloth ? 36 : 1, cloth ? 14 : 1), m); panel.receiveShadow = true; panel.name = 'sign'; g.add(panel); g.face = panel; let frame; const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c.canvas); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const build = () => {
    const L = layout(S, o), k = Math.min(1, (o.px || 1500) / Math.max(L.W, L.H)), W = Math.round(L.W * k), HH = Math.round(L.H * k); L.letters.forEach(l => { l.x *= k; l.y *= k; l.w *= k; }); L.px *= k; S.unit = k; const C = paint(S, W, HH, L), dry = C.dry.then(() => { for (const t of [m.map, m.emissiveMap, m.bumpMap]) if (t && [C.col.canvas, C.lit.canvas, C.bump.canvas].includes(t.image)) t.needsUpdate = true; }).finally(() => waiting.delete(dry)); waiting.add(dry); for (const t of ['map', 'emissiveMap', 'bumpMap']) m[t]?.dispose(); u.uId.value?.dispose(); m.map = tex(C.col, true); if (glow) m.emissiveMap = tex(C.lit, true); m.bumpMap = tex(C.bump); const it = tex(C.id); it.magFilter = it.minFilter = THREE.NearestFilter; it.generateMipmaps = false; u.uId.value = it; m.needsUpdate = true;
    const h = S.up ? H * L.H / 330 : H, w = h * L.W / L.H; g.w = w; g.h = h; panel.scale.set(w, h, 1); if (frame) { g.remove(frame); frame.traverse(c => c.geometry?.dispose()); }
    frame = new THREE.Group(); g.add(frame); const r = rng(seed + 5), T = Math.min(h, w) * .045, add = (W1, H1, D1, x, y, z, mat, rz = 0) => { const b = kit.box(W1, H1, D1, mat, x, y, z); b.rotation.z = rz; frame.add(b); return b; }, rusty = kit.mat('metal', { color: '#3a3d3f', rust: S.steady ? .1 : .75, grime: .6 });
    if (!['none', 'cloth', 'glass'].includes(S.base)) { const D = { acrylic: .16, led: .14, flap: .18, tin: .06, iron: .07 }[S.base] || .035, d = D * Math.min(1.4, h); add(w * .995, h * .99, d, 0, 0, -d / 2 - .002, rusty); if (['acrylic', 'led', 'flap', 'tin', 'brass'].includes(S.base)) { const j = () => (r() - .5) * (S.steady ? .002 : .012); add(w + T, T, d + T * .8, 0, h / 2, -d / 2 + T * .3, rusty, j()); add(w + T, T, d + T * .8, 0, -h / 2, -d / 2 + T * .3, rusty, j()); add(T, h + T, d + T * .8, -w / 2, 0, -d / 2 + T * .3, rusty, j()); add(T, h + T, d + T * .8, w / 2, 0, -d / 2 + T * .3, rusty, j()); } for (const x of [-.47, .47]) for (const y of [-.42, .42]) { if (r() < .2 && !S.steady) continue; const b = new THREE.Mesh(new THREE.CylinderGeometry(T * .32, T * .36, T * .4, 6).rotateX(Math.PI / 2), rusty); b.position.set(x * w, y * h, T * .2); frame.add(b); } }
    if (S.up || S.base === 'none') { if (S.letters === 'cut') { for (const x of [-.16, .16]) add(.05 * H, h * 1.02, .06 * H, x * w, 0, -.10 * H, rusty, (r() - .5) * .004); for (let i = 0; i < S.text.length; i += 2) add(w * .5, .03 * H, .05 * H, 0, h / 2 - (i + .7) / S.text.length * h, -.06 * H, rusty, (r() - .5) * .06); } }
    if (S.frost) for (let i = 0; i < 26; i++) { const l = h * (.05 + r() * r() * .42), c = new THREE.Mesh(new THREE.ConeGeometry(h * .013 * (1 + r()), l, 6).translate(0, -l / 2, 0), kit.glass({ color: '#dff4ff', opacity: .55, roughness: .08, side: THREE.FrontSide })); c.position.set((r() - .5) * w, -h / 2, T * r()); c.rotation.x = Math.PI * 0; frame.add(c); }
    if (cloth) { const p = panel.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 17) * .035 * h * (.6 - p.getY(i)) + Math.sin(p.getX(i) * 41 + 1) * .008 * h); panel.geometry.computeVertexNormals(); add(w * 1.06, T * .8, T * .8, 0, h / 2 + T * .2, -T * .2, kit.mat('wood')); }
  };
  g.w = H; g.h = H; build(); const faces = [S.face, S.note && 'marker', S.ghost && 'council'].filter(Boolean); if (faces.some(f => !document.fonts.check(face(f).split(',')[0]))) Promise.all(faces.map(loadFace)).then(ok => ok.some(Boolean) && build());
  g.rotation.z = (S.tilt || 0) * Math.PI / 180; const r = rng(seed + 9), fl = new Map(); for (const i of S.dying || []) fl.set(i, { t: r() * 2, v: 1, p: r() * 9 }); for (const i of S.dead || []) u.uS.value[i] = .012; g.power = 1; let was = 1;
  g.letter = (i, v) => { u.uS.value[i] = v; };                                              // light or kill one letter yourself
  /** Failing letters stutter: long steady stretches, a burst of trouble, sometimes a few seconds of nothing. */
  g.update = (t, calm = false) => { if (S.steady) return; if (g.power !== was) { for (let i = 0; i < S.text.length; i++) if (!fl.has(i)) u.uS.value[i] = (S.dead || []).includes(i) ? .012 : g.power; was = g.power; } for (const [i, f] of fl) { const c = (t + f.p) % 9.5, bad = c > 6.2 && c < 8.1, off = c >= 8.1 && c < 9.1; const v = calm ? .8 : off ? .02 : bad ? (Math.sin(t * 61 + f.p) + Math.sin(t * 23.7) > .2 ? .95 : .12) : .93 + .07 * Math.sin(t * 50); f.v += (v - f.v) * .55; u.uS.value[i] = f.v * g.power; } };
  g.dispose = () => { for (const k of ['map', 'emissiveMap', 'bumpMap']) m[k]?.dispose(); u.uId.value?.dispose(); m.dispose(); panel.geometry.dispose(); }; return g;
}
