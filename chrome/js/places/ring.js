// Room 9. A fight nobody is allowed to be at: a flooded car park, a ring strung between four of its pillars,
// and rain coming in through the hole where two floors came down.
import * as THREE from 'three';
import { breathe } from '../engine/breathe.js';
import { Batch, rbox, slab, cyl, hoop, tube, sag, bolt, sculpt, person, tinted, wire, uvBox, Fight } from '../demos/kinetic.js';
import { clamp, damp, ease, easeOut, lerp, rng, span } from '../engine/maths.js';
import { loadFace } from '../engine/signs.js';

const E = 3.7, H = 4.9;                                    // half the ring, and the ceiling
const SPLAT = { melt: .20, limbs: [[0, .55, 0, .17, 0, .55, 0, .17], [-.10, .56, 0, .13, -.62, .60, .03, .035], [.10, .55, 0, .13, .74, .50, .03, .030], [-.05, .62, 0, .12, -.30, .98, .03, .028], [.08, .62, 0, .12, .34, .92, .03, .022], [-.10, .48, 0, .11, -.42, .16, .03, .020], [.05, .45, 0, .13, .10, -.10, .03, .040], [.16, .5, 0, .09, .44, .06, .03, .018], [-.62, .60, .03, .045, -.80, .58, .03, .012], [.10, -.14, .03, .055, .10, -.30, .03, .020]], slabs: [[0, .55, .02, .34, .27, .07, 0, 1]] };

// Knocked out of the ring, and hauling itself back in: slung over the bottom rope with its belly on the canvas,
// one arm hooked round the rope, the other stretched out to a bolt that came off somebody.
const HOOK = { melt: .075, limbs: [
  [.98, .02, .50, .022, .70, .045, .40, .06], [.70, .045, .40, .06, .42, .17, .25, .105], [.42, .17, .25, .105, .17, .53, .02, .115],
  [.17, .53, .02, .115, -.10, .37, -.10, .155], [-.10, .37, -.10, .155, -.34, .17, -.20, .205], [-.30, .13, -.12, .20, -.46, .13, -.24, .17],
  [-.04, .45, .02, .075, .24, .70, .13, .046], [.24, .70, .13, .046, .47, .60, .13, .040], [.47, .60, .13, .040, .53, .39, .05, .038], [.53, .39, .05, .038, .42, .31, -.05, .034], [.42, .31, -.05, .034, .33, .36, -.04, .020],
  [-.50, .13, -.25, .115, -.84, .065, -.38, .046], [-.84, .065, -.38, .046, -1.20, .045, -.50, .034],
  ...Array.from({ length: 6 }, (_, i) => { const a = i * 1.047 + .5, c = Math.cos(a), q = Math.sin(a), h = [.15, .11, .17, .13, .09, .16][i]; return [-1.37 + c * .115, .025, -.56 + q * .115, .040, -1.37 + c * .088, h, -.56 + q * .088, .020]; }),
  [.60, .035, .55, .035, .52, .012, .72, .016], [.30, .22, .33, .05, .33, .02, .47, .018]], slabs: [[-.34, .035, -.17, .27, .045, .21, 0, 1]] };

/** The floor of the ring: tarpaulins sewn together, taped, bled on, driven over. dent(x, z, k) leaves a mark for good. */
function canvasFloor() {
  const S = 1024, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; }, C = mk(), D = mk(), x = C.getContext('2d'), y = D.getContext('2d'), r = rng(44), blot = (g, X, Y, R, col, n = 26) => { g.fillStyle = col; for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * R; g.beginPath(); g.ellipse(X + Math.cos(a) * d, Y + Math.sin(a) * d, R * (.12 + r() * .4), R * (.08 + r() * .3), r() * 3, 0, 7); g.fill(); } };
  x.fillStyle = '#524e49'; x.fillRect(0, 0, S, S); y.fillStyle = '#808080'; y.fillRect(0, 0, S, S);
  for (const [X, Y, w, h, c] of [[0, 0, 420, 560, '#7d705f'], [420, 0, 604, 330, '#6a6257'], [420, 330, 604, 420, '#786a58'], [0, 560, 420, 464, '#665d50'], [420, 750, 604, 274, '#726858'], [610, 420, 250, 210, '#4d5a55']]) { x.fillStyle = c; x.fillRect(X, Y, w, h); x.strokeStyle = 'rgba(20,14,10,.75)'; x.lineWidth = 3; x.strokeRect(X, Y, w, h); x.strokeStyle = 'rgba(210,190,150,.45)'; x.lineWidth = 2; x.setLineDash([7, 6]); x.strokeRect(X + 9, Y + 9, w - 18, h - 18); x.setLineDash([]); y.strokeStyle = '#4a4a4a'; y.lineWidth = 5; y.strokeRect(X, Y, w, h); }
  x.strokeStyle = 'rgba(150,26,16,.75)'; x.lineWidth = 34; x.beginPath(); x.arc(512, 512, 250, .2, 5.9); x.stroke(); x.strokeStyle = 'rgba(214,196,160,.5)'; x.lineWidth = 7; x.beginPath(); x.arc(512, 512, 282, 0, 6.3); x.stroke();
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${r() < .5 ? '30,24,18' : '125,112,94'},${r() * .35})`; x.fillRect(r() * S, r() * S, 1 + r() * 9, 1 + r() * 3); } for (let i = 0; i < 20; i++) blot(x, r() * S, r() * S, 40 + r() * 100, 'rgba(24,17,12,.10)'); for (let i = 0; i < 9; i++) blot(x, 200 + r() * 640, 200 + r() * 640, 14 + r() * 46, 'rgba(84,20,10,.30)', 18); for (let i = 0; i < 8; i++) blot(x, 300 + r() * 560, 260 + r() * 500, 20 + r() * 46, 'rgba(8,6,5,.34)', 16);
  for (const [X, Y, a, L] of [[330, 560, .2, 190], [330, 560, 1.75, 150], [880, 610, -.7, 180], [600, 160, .05, 260], [170, 860, .5, 200], [760, 900, -.2, 230]]) { x.save(); x.translate(X, Y); x.rotate(a); x.fillStyle = '#3b3e40'; x.fillRect(-L / 2, -17, L, 34); x.fillStyle = 'rgba(255,255,255,.10)'; x.fillRect(-L / 2, -17, L, 4); x.fillStyle = 'rgba(0,0,0,.3)'; for (let i = 0; i < 6; i++) x.fillRect(-L / 2 + r() * L, -17, 2, 34); x.restore(); y.save(); y.translate(X, Y); y.rotate(a); y.fillStyle = '#9a9a9a'; y.fillRect(-L / 2, -17, L, 34); y.restore(); }
  for (const o of [0, 58]) for (let i = 0; i < 60; i++) { x.fillStyle = 'rgba(12,10,9,.30)'; x.save(); x.translate(90 + i * 15, 960 - i * 5 + o - i * i * .06); x.rotate(.6); x.fillRect(-14, -4, 28, 6); x.restore(); } for (let i = 0; i < 500; i++) { y.fillStyle = `rgba(${r() < .5 ? 0 : 255},${r() < .5 ? 0 : 255},0,.05)`; y.fillStyle = r() < .5 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.08)'; y.beginPath(); y.ellipse(r() * S, r() * S, 6 + r() * 60, 3 + r() * 14, r() * 3, 0, 7); y.fill(); }
  const shade = x.createLinearGradient(40, 400, 790, 190);
  shade.addColorStop(0, 'rgba(10,15,18,.94)'); shade.addColorStop(.6, 'rgba(13,17,18,.79)'); shade.addColorStop(1, 'rgba(18,13,12,.44)');
  x.fillStyle = shade; x.fillRect(0, 0, S, S);
  const map = new THREE.CanvasTexture(C), bump = new THREE.CanvasTexture(D); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = bump.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(E * 2 - .3, E * 2 - .3, 84, 84), new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 9, roughness: .48 })); m.rotation.x = -Math.PI / 2; m.position.y = .0015; m.receiveShadow = true;
  m.dent = (X, Z, k = 1) => { const u = (X / (E * 2 - .3) + .5) * S, v = (Z / (E * 2 - .3) + .5) * S, R = 14 + 26 * k, g = y.createRadialGradient(u, v, 1, u, v, R); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(.7, 'rgba(0,0,0,.35)'); g.addColorStop(.82, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); y.fillStyle = g; y.beginPath(); y.ellipse(u, v, R, R * .8, r() * 3, 0, 7); y.fill(); x.fillStyle = 'rgba(14,9,7,.34)'; x.beginPath(); x.ellipse(u, v, R * .75, R * .55, r() * 3, 0, 7); x.fill(); x.strokeStyle = 'rgba(12,8,6,.8)'; y.strokeStyle = '#222'; x.lineWidth = y.lineWidth = 2.5; for (let i = 0; i < 2 + k * 4; i++) { let a = r() * 6.28, p = u, q = v; x.beginPath(); y.beginPath(); x.moveTo(p, q); y.moveTo(p, q); for (let s = 0; s < 4; s++) { a += (r() - .5) * 1.1; p += Math.cos(a) * R * .5; q += Math.sin(a) * R * .5; x.lineTo(p, q); y.lineTo(p, q); } x.stroke(); y.stroke(); } map.needsUpdate = bump.needsUpdate = true;
    const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const d = Math.hypot(p.getX(i) - X, p.getY(i) + Z) / (.15 + .22 * k);
      if (d < 1) p.setZ(i, Math.max(-.045, p.getZ(i) + k * (.026 * Math.sin(d * Math.PI * 2 - 2) * (1 - d))));
    }
    p.needsUpdate = true; m.geometry.computeVertexNormals(); };
  return m;
}

const SEG = [0b1110111, 0b0010010, 0b1011101, 0b1011011, 0b0111010, 0b1101011, 0b1101111, 0b1010010, 0b1111111, 0b1111011];
/** A scoreboard out of a school gym. Some segments have not lit since. */
function board(kit) {
  const v = { a: 0, b: 0, s: 60, on: '' }, dead = new Set(['1:5', '4:0', '2:3']), dig = (x, n, X, Y, s, id) => { const b = SEG[n % 10], q = [[.12, 0, .76, .12], [0, .06, .13, .42], [.87, .06, .13, .42], [.12, .46, .76, .11], [0, .52, .13, .42], [.87, .52, .13, .42], [.12, .90, .76, .12]]; q.forEach((k, i) => { const lit = b >> (6 - i) & 1 && !dead.has(id + ':' + i); x.fillStyle = lit ? '#ff3a1c' : '#2a0b08'; x.shadowColor = '#ff2a10'; x.shadowBlur = lit ? 14 : 0; x.beginPath(); x.roundRect(X + k[0] * s * .6, Y + k[1] * s, k[2] * s * .6, k[3] * s, 5); x.fill(); }); x.shadowBlur = 0; };
  const S = kit.screen(2.3, .92, (x, w, h, t) => { x.fillStyle = '#0c0908'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b1411'; for (let i = 0; i < 5; i++) x.fillRect(i * w / 5 + 2, 0, w / 5 - 4, h); x.font = '600 25px "Arial Narrow", sans-serif'; x.fillStyle = '#c9b08a'; x.textAlign = 'center'; x.fillText('LEFT', w * .15, 34); x.fillText('RIGHT', w * .85, 34); x.fillText('ROUND 9', w * .5, 34); dig(x, v.a / 10 | 0, w * .045, 56, 118, 0); dig(x, v.a, w * .165, 56, 118, 1); dig(x, v.b / 10 | 0, w * .745, 56, 118, 2); dig(x, v.b, w * .865, 56, 118, 3); const s = Math.max(0, Math.ceil(v.s)); dig(x, s / 60 | 0, w * .34, 62, 88, 4); dig(x, s % 60 / 10 | 0, w * .47, 62, 88, 5); dig(x, s % 60, w * .57, 62, 88, 6); x.fillStyle = '#ff3a1c'; x.fillRect(w * .445, 84, 9, 9); x.fillRect(w * .445, 118, 9, 9); x.fillStyle = '#8d7a5c'; x.font = '20px "Arial Narrow", sans-serif'; x.fillText('parts knocked off', w * .5, h - 12); }, { px: 640, k: 2.1 }); S.v = v; return S;
}

export default async function (ctx, plan) {
  const { kit, dot, audio, calm, quality } = ctx, V3 = (x, y, z) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), r = rng(9); scene.background = new THREE.Color('#050304'); scene.fog = new THREE.FogExp2('#140c10', .044); scene.environment = kit.ambient('#2a3a40', '#2c100c', '#1c0805', 1.15);
  await breathe(); const M = {
    conc: kit.mat('concrete', { color: '#6a6862', damp: .8, grime: .75, moss: .18, seed: 2 }), pale: kit.mat('concrete', { color: '#8c877c', damp: .6, grime: .6, seed: 5 }), steel: kit.mat('metal', { color: '#5d6468', rust: .6 }), rust: kit.mat('rust'), rubber: kit.mat('rubber', { color: '#17181a' }), tyre: kit.mat('rubber', { color: '#0f1011', grime: .7 }), red: kit.mat('paint', { color: '#8f1d14', rust: .6 }), yellow: kit.mat('paint', { color: '#b98a1e', rust: .6, grime: .7 }), tape: kit.mat('fabric', { color: '#5a5d5f', rough: .5, grime: .5 }), wood: kit.mat('wood', { damp: .6 }), lead: kit.mat('rubber', { color: '#c2521a', grime: .4 }), rope: kit.mat('fabric', { color: '#a01e14', grime: .8 }), rope2: kit.mat('fabric', { color: '#b7ad99', grime: .9 }), glass: new THREE.MeshPhysicalMaterial({ color: '#4a6b3a', roughness: .1, transparent: true, opacity: .55 }), card: kit.mat('wood', { color: '#8a6c48', damp: .8 }), paint: tinted(kit, 'paint', { rust: .55, grime: .6 }), cloth: tinted(kit, 'fabric', { side: THREE.DoubleSide, grime: .7 }), tube: kit.glow('#cfeee6', 3.4), tubeDead: kit.mat('plaster', { color: '#4b4f4c' }), bulb: kit.glow('#ff2a16', 13),
  };
  await breathe(); const B = new Batch(), low = new Batch();
  await breathe(); const corners = await kit.model('ring-corner');
  await breathe(); const salvaged = new THREE.Group(); scene.add(salvaged);
  await breathe(); const pad = corners?.getObjectByName('corner');
  await breathe(); if (pad) for (const x of [-1,1]) for (const z of [-1,1]) {
    const o = pad.clone(); o.position.set(x*3.39,0,z*3.39);
    o.rotation.y = x < 0 ? (z < 0 ? 0 : -Math.PI/2) : (z < 0 ? Math.PI/2 : Math.PI);
    salvaged.add(o);
  }
  await breathe(); const bell = corners?.getObjectByName('bell_board');
  await breathe(); if (bell) { bell.position.set(2.41,0,-2.91); salvaged.add(bell); }
  await breathe(); ctx.camera.layers.enable(2);
  await breathe(); salvaged.traverse(o=>o.layers.set(2));                // low is what the wet floor also shows

  // ── the car park ──
  await breathe(); const floor = kit.wetFloor(30, 28, { wet: .66, rain: .30, strength: ctx.phone ? 1.34 : 2.05, mat: kit.mat('concrete', { color: '#43423f', damp: .9, grime: .7 }) }); floor.position.z = -5; floor.children[0].position.y -= .052; scene.add(floor); const mat = canvasFloor(); scene.add(mat);
  await breathe(); for (const y of [H, H + 3.7]) { const h = 3.4 + (y > H ? .5 : 0); B.add(slab(13 - h, .34, 28), M.conc, -(13 + h) / 2, y + .17, -5); B.add(slab(13 - h, .34, 28), M.conc, (13 + h) / 2, y + .17, -5); B.add(slab(h * 2, .34, 19 - h), M.conc, 0, y + .17, -(19 + h) / 2); B.add(slab(h * 2, .34, 9 - h), M.conc, 0, y + .17, (9 + h) / 2);
    for (let s = 0; s < 4; s++) { const a = s * Math.PI / 2; for (let i = 0; i < 10; i++) { const u = (i / 9 - .5) * h * 2, d = .15 + r() * r() * .8; B.at(Math.sin(a) * h, y + .17, Math.cos(a) * h, a); B.add(rbox(.5 + r() * .55, .22 + r() * .14, d * 2, .05, 1), M.pale, u, (r() - .5) * .05, -d * .5, r() * .16, (r() - .5) * .3, (r() - .5) * .08); if (r() < .85) { const L = .4 + r() * 1.1, x = u + (r() - .5) * .3; B.add(tube([[x, .04, .1], [x + .02, .04, -d], [x + (r() - .5) * .3, -.10 - r() * .3, -d - L * .4], [x + (r() - .5) * .5, -.3 - r() * L, -d - L * .5]], .011, 10, 5), M.rust); } } } B.at(); }
  await breathe(); for (const z of [-3.7, -11.1]) B.add(slab(26, .55, .5), M.conc, 0, H - .27, z); for (const x of [-E - .12, E + .12]) B.add(slab(.44, .45, 28), M.conc, x, H - .22, -5); B.add(slab(26, H, .4), M.conc, 0, H / 2, -18.6); for (const s of [-1, 1]) B.add(slab(.4, H, 28), M.conc, s * 13, H / 2, -5);
  await breathe(); const post = (x, z, bay, pad) => {   // a pillar: chipped corners, a painted band, and tyres where somebody would hit it
    const q = pad ? low : B; q.add(rbox(.56, H, .56, .035, 1), M.conc, x, H / 2, z); q.add(rbox(.575, 1.15, .575, .035, 1), M.paint, x, pad ? 2.35 : .9, z, 0, 0, 0, 1, bay % 2 ? '#b02a1a' : '#c79a24'); for (const s of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { q.add(rbox(.07, 1.5, .07, .01), M.steel, x + s[0] * .27, .75, z + s[1] * .27, 0, 0, (r() - .5) * .02); for (const y of [.2, .8, 1.35]) q.add(bolt(.014), M.rust, x + s[0] * .27, y, z + s[1] * .30, 0, s[1] > 0 ? 0 : Math.PI, 0); }
    if (pad && !corners) { const cx = x - Math.sign(x) * .42, cz = z - Math.sign(z) * .42; for (let i = 0; i < 6; i++) { low.add(hoop(.235, .105, 26, 10), M.tyre, cx + (r() - .5) * .05, .12 + i * .215, cz + (r() - .5) * .05, Math.PI / 2 + (r() - .5) * .06, 0, 0); } for (const [y, a] of [[.5, .3], [.95, -.4], [1.2, .1]]) low.add(cyl(.348, .352, .10, 26, true), M.tape, cx, y, cz, a * .10, 0, a * .16); low.add(tube([[cx - .1, 1.35, cz], [cx, 1.62, cz + .06], [x, 1.7, z - Math.sign(z) * .3]], .013, 10, 6), M.lead); }
  }; for (const [x, z, p] of [[-E, -E, 1], [E, -E, 1], [-E, E, 1], [E, E, 1], [-11.1, -E], [11.1, -E], [-11.1, -11.1], [-E, -11.1], [E, -11.1], [11.1, -11.1], [-11.1, E], [11.1, E]]) post(x, z, r() * 9 | 0, p);
  // strip lights: most of them have given up
  await breathe(); const strips = []; for (const [x, z, s] of [[-8, -6.5, 1], [-1.6, -8.6, 2], [4.6, -8.2, 0], [9, -6, 1], [-6, -13.5, 1], [1.2, -14, 1], [7.4, -14.6, 0], [-9.5, -1.5, 0], [9.6, .6, 1]]) { const y = H - .14, dead = s === 0, a = dead ? .22 : (r() - .5) * .02; B.add(rbox(1.5, .07, .19, .02), M.paint, x, y - (dead ? .16 : 0), z, 0, 0, a, 1, '#8f928c'); for (const k of [-.05, .05]) { const m = dead || k > 0 && r() < .5 ? M.tubeDead : M.tube; if (s === 2) { if (k < 0) { const f = new THREE.Mesh(cyl(.014, .014, 1.36, 8), kit.glow('#cfeee6', 3.4)); f.rotation.z = Math.PI / 2; f.position.set(x, y - .06, z + k); scene.add(f); strips.push(f); } } else B.add(cyl(.014, .014, 1.36, 8), m, x, y - .06 - (dead ? .16 : 0), z + k, 0, 0, Math.PI / 2 + a); } }
  await breathe(); for (const [z, R, y] of [[-6.4, .10, H - .5], [-6.75, .06, H - .42], [-9.4, .13, H - .62]]) { B.add(cyl(R, R, 26, 14), M.paint, 0, y, z, 0, 0, Math.PI / 2, 1, R > .12 ? '#7d2a1c' : '#5e6a66'); for (let x = -12; x < 13; x += 2.6) { B.add(cyl(R + .02, R + .02, .09, 14), M.steel, x, y, z, 0, 0, Math.PI / 2); B.add(rbox(.02, .5, .03, .004), M.rust, x + .2, y + .25, z); } } for (const a of [[[-13, H - .3, -4.6], [-E, H - .6, -E - .3], 6], [[-E, H - .5, -E - .3], [E, H - .45, -E - .32], 7], [[E, H - .4, -E - .3], [12, H - .35, -8], 5], [[E - .2, H - .4, -E + .2], [E - .1, H - .3, E], 4]]) { const c = kit.cables(...a, { sag: .05, spread: .16, seed: a[2] }); scene.add(c); }
  // the ramp out: the only daylight this place gets is somebody else's neon
  await breathe(); const glow = kit.screen(6.4, 3.4, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0b2a33'); g.addColorStop(.55, '#1d6a78'); g.addColorStop(1, '#c0581e'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#04090b'; const q = rng(3); for (let i = 0; i < 16; i++) { const b = q() * h * .6 + h * .2; x.fillRect(i * w / 15 - 10, h - b, w / 17, b); } x.fillStyle = '#ffd28a'; for (let i = 0; i < 90; i++) x.fillRect(q() * w, h * .45 + q() * h * .5, 3, 4); }, { k: .55, px: 512 }); glow.position.set(7.2, 2.35, -18.3); scene.add(glow); for (const x of [3.8, 10.6]) B.add(rbox(.3, 3.7, .5, .03), M.yellow, x, 1.85, -18.1); B.add(rbox(7.1, .34, .5, .03), M.yellow, 7.2, 3.95, -18.1, 0, 0, .02); B.add(slab(6.6, .3, 5), M.conc, 7.2, .3, -16.2, .12);
  await breathe(); const out = kit.signFor({ text: 'WAY OUT', face: 'council', base: 'acrylic', back: '#1b5a3c', letters: 'lit', colour: '#e9f4e4', missing: [2], fade: .6, grime: .8, tubeout: .5, h: .5, tilt: -3 }); out.position.set(1.4, 4.0, -13.2); scene.add(out);

  // ── the ropes: what is left of them, and what they were mended with ──
  await breathe(); const ropes = new THREE.Group(); scene.add(ropes); { const R = new Batch(), c = E - .30; const run = (a, b, y, drop, m, k) => { const A = [a[0], y, a[1]], C = [b[0], y - .02, b[1]], p = sag(A, C, drop, 9); R.add(tube(p, .021, 40, 8), m); for (let i = 0; i < k; i++) { const u = 1 + (r() * 6 | 0), q = p[u], n = p[u + 1], ry = Math.atan2(-(n[2] - q[2]), n[0] - q[0]); R.add(cyl(.030, .029, .10 + r() * .16, 10), r() < .6 ? M.tape : M.lead, q[0], q[1], q[2], 0, ry, Math.PI / 2 + Math.atan2(n[1] - q[1], Math.hypot(n[0] - q[0], n[2] - q[2]))); } if (r() < .7) { const q = p[4]; R.add(tube([[q[0], q[1], q[2]], [q[0] + .03, q[1] - .12, q[2] + .02], [q[0] - .02, q[1] - .3 - r() * .2, q[2]]], .006, 8, 5), M.lead); } };
    for (const [a, b] of [[[-c, -c], [c, -c]], [[-c, -c], [-c, c]], [[c, -c], [c, c]]]) { run(a, b, .52, .05, M.rope2, 3); run(a, b, .98, .07, a[0] > 0 ? M.lead : M.rope, 4); run(a, b, 1.44, .04, a[0] < 0 && b[0] > 0 ? M.rope : M.rope2, 3); for (const t of [.33, .66]) R.add(rbox(.025, .96, .01, .003), M.tape, lerp(a[0], b[0], t), .96, lerp(a[1], b[1], t), 0, a[0] === b[0] ? Math.PI / 2 : 0, (r() - .5) * .1); }
    R.add(tube([[-c, 1.44, c], [-c + .5, .9, c + .05], [-c + .62, .25, c + .1], [-c + .9, .03, c + .2], [-c + 1.6, .02, c + .05]], .021, 30, 8), M.rope); R.add(tube([[c, 1.40, c], [c - .3, .8, c + .06], [c - .34, .1, c + .1], [c - .7, .02, c + .3]], .021, 26, 8), M.rope);
    for (const x of [-c, c]) for (const z of [-c, c]) for (const y of [.52, .98, 1.44]) { R.add(rbox(.05, .05, .22, .01), M.steel, x + Math.sign(x) * .09, y, z + Math.sign(z) * .09, 0, Math.atan2(x, z)); R.add(hoop(.045, .011, 14, 6), M.rust, x + Math.sign(x) * .02, y, z + Math.sign(z) * .02, 0, Math.atan2(x, z) + 1.57); } const g = R.done(); g.traverse(o => o.layers.enable(4)); ropes.add(g); }

  // ── the wire, and the people behind it ──
  await breathe(); const fence = (w, h, x, z, ry, bend) => { const f = wire(kit, w, h, { segs: 26, bend, color: '#8d8a84' }); f.position.set(x, h / 2 + .05, z); f.rotation.y = ry; scene.add(f); const n = Math.round(w / 2.4); B.at(x, 0, z, ry); for (let i = 0; i <= n; i++) B.add(cyl(.032, .034, h + .35, 10), M.steel, (i / n - .5) * w, h / 2 + .1, -.03, (r() - .5) * .05, 0, (r() - .5) * .05); B.add(tube(sag([-w / 2, h + .04, 0], [w / 2, h + .04, 0], .06), .024, 24, 8), M.steel); for (let i = 0; i < n; i++) { if (r() < .4) B.add(tube(Array.from({ length: 30 }, (_, k) => [(i / n - .5) * w + k * .07, h + .22 + Math.sin(k * 1.7) * .08, Math.cos(k * 1.7) * .08]), .006, 90, 4), M.rust); } B.at(); return f; };
  await breathe(); fence(6.9, 2.9, -4.1, -5.3, 0, (x, y) => { const k = clamp(1 - Math.hypot(x - 3.3, y + .2) / 1.7); return [x - k * .7, y + k * .1, k * k * .9]; }); fence(6.6, 2.9, 4.4, -5.35, 0, (x, y) => { const k = clamp(1 - Math.hypot(x + 3.2, y + .3) / 1.6); return [x + k * .6, y, -k * k * .5 + .05 * Math.sin(x * 2 + y)]; }); fence(7.6, 2.9, -7.3, -1.6, Math.PI / 2, (x, y) => [x, y, .12 * Math.sin(x * 1.3) * Math.cos(y)]); fence(7.6, 2.9, 7.2, -1.6, -Math.PI / 2, (x, y) => [x, y, .12 * Math.sin(x * 1.7 + 1) * Math.cos(y)]);
  await breathe(); for (const [x, y, w, h, t, a, z] of [[-6.2, 1.3, .9, .6, '#c79a24', .07, -5.2], [-2.4, 2.1, .7, .7, '#8c2a1c', -.12, -5.2], [6.1, 1.0, 1.1, .75, '#48615c', .05, -5.25], [3.2, 2.2, .8, .5, '#b7ad99', -.06, -5.25]]) { B.add(rbox(w, h, .012, .004), M.paint, x, y, z, 0, 0, a, 1, t); for (const s of [-1, 1]) B.add(hoop(.03, .006, 8, 5), M.lead, x + s * w * .44, y + h * .44, z); }
  await breathe(); const C = ['#2b2f36', '#3a2420', '#1d2a2c', '#4a3a26', '#23262b', '#5a2018', '#2c3a34', '#6b5a3c', '#16181c'], S = ['#6b4230', '#9a6a4c', '#3f281d', '#c08a68', '#553322', '#a87552'], kinds = [['wire', 'cap'], ['fist', 'beanie'], ['up', 'hood'], ['phone', 'long'], ['fold', 'none'], ['wire', 'hood'], ['up', 'cap'], ['pocket', 'beanie'], ['fist', 'x']].map(([arms, hat], i) => ({ arms, g: sculpt(person({ arms, hat, coat: C[i], trousers: C[(i + 4) % 9], skin: S[i % 6], hair: ['#120d0b', '#5a2018', '#2a1c12', '#1c1c1e'][i % 4], build: .94 + (i * 37 % 10) * .02, long: i % 4 === 1, lean: i % 3 === 0 ? .07 : .02, bag: i === 4 ? '#6b2a1c' : 0 }), { cell: .075, melt: .055 }), at: [] }));
  await breathe(); const stand = (x, y, z, ry, k) => kinds[k ?? r() * 9 | 0].at.push([x, y, z, ry, .93 + r() * .14]); for (let i = 0; i < 12; i++) { const x = -7 + i * 1.22 + (r() - .5) * .4; if (Math.abs(x - 4.9) > 1.5) stand(x, 0, -5.78 - r() * .15, (r() - .5) * .3 - x * .03, i % 3 ? undefined : 0); } for (let i = 0; i < 13; i++) { const x = -7.2 + i * 1.18 + (r() - .5) * .3; if (Math.abs(x - 4.9) > 2) stand(x, .32, -6.55, (r() - .5) * .4 - x * .03); } for (let i = 0; i < 9; i++) stand(-6.8 + i * 1.1 + (r() - .5) * .3, .72, -7.35, (r() - .5) * .4); for (let i = 0; i < 6; i++) { stand(-7.8 - r() * .2, 0, -4.4 + i * 1.05, Math.PI / 2 + (r() - .5) * .4); stand(7.8 + r() * .2, 0, -4.4 + i * 1.05, -Math.PI / 2 + (r() - .5) * .4); }
  await breathe(); stand(4.25, 1.24, -7.35, .1, 1); stand(5.6, 1.17, -7.5, -.25, 2); const uC = { uT: { value: 0 }, uE: { value: .3 } }, skin = tinted(kit, 'fabric', { grime: .35, damp: .25, env: 1.2 }), base = skin.onBeforeCompile; skin.onBeforeCompile = (s, q) => { base.call(skin, s, q); Object.assign(s.uniforms, uC); s.vertexShader = 'uniform float uT,uE;\n' + s.vertexShader.replace('#include <project_vertex>', '#ifdef USE_INSTANCING\n{float ph=instanceMatrix[3].x*2.7+instanceMatrix[3].z*4.1,h=clamp(position.y,0.,1.9),up=smoothstep(1.45,1.8,position.y);float j=pow(max(0.,sin(uT*(5.+fract(ph)*2.)+ph)),2.);transformed.y+=h*(.02+.09*uE*fract(ph*1.7))*j;transformed.x+=h*h*.022*sin(uT*1.3+ph);transformed.z+=h*h*(.02*sin(uT*.9+ph*2.)+.05*uE)+up*.10*uE*sin(uT*9.+ph);}\n#endif\n#include <project_vertex>'); }; skin.customProgramCacheKey = () => 'crowd';
  await breathe(); const o3 = new THREE.Object3D(), tint = new THREE.Color(); for (const k of kinds) { const I = new THREE.InstancedMesh(k.g, skin, Math.max(k.at.length, 1)); I.frustumCulled = false; k.at.forEach((p, i) => { o3.position.set(p[0], p[1], p[2]); o3.rotation.set(0, p[3], 0); o3.scale.setScalar(p[4]); o3.updateMatrix(); I.setMatrixAt(i, o3.matrix); I.setColorAt(i, tint.setHSL(r(), .22, .62 + r() * .3)); }); scene.add(I); if (k.arms === 'phone') { const ph = new THREE.InstancedMesh(new THREE.PlaneGeometry(.075, .15), kit.glow('#bcd8ff', 2.2), I.count), sh = new THREE.InstancedMesh(rbox(.085, .165, .012, .01), M.rubber, I.count), off = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-.12, Math.PI, 0)).setPosition(.10, 1.80, .42), m4 = new THREE.Matrix4(); k.at.forEach((p, i) => { I.getMatrixAt(i, m4); m4.multiply(off); ph.setMatrixAt(i, m4); m4.multiply(new THREE.Matrix4().makeTranslation(0, 0, -.01)); sh.setMatrixAt(i, m4); }); scene.add(ph, sh); } }
  await breathe(); for (const [y, z] of [[.16, -6.6], [.36, -7.4]]) for (let x = -7.4; x < 7; x += 1.25) if (Math.abs(x - 4.9) > 1.6) for (let k = 0; k < 5; k++) B.add(rbox(1.18, .035, .12, .008), M.wood, x, y * 2 - .02, z - .3 + k * .16, 0, (r() - .5) * .03, 0);

  // ── the dead car they sit on ──
  await breathe(); const taxi = corners?.getObjectByName('ring-car');
  await breathe(); const car = taxi || await kit.model('car-far'); if (taxi) { taxi.position.set(4.88,.01,-7.24); scene.add(taxi); } else if (car) { car.traverse(o => { if (/GLOW/.test(o.material?.name)) o.material = M.tubeDead; if (o.isMesh) o.castShadow = false; }); kit.age(car, { rust: .75, grime: .95, damp: .4, moss: .25 }); car.position.set(4.9, -.16, -7.3); car.rotation.set(.02, -1.25, -.045); scene.add(car); }

  // ── over the ring ──
  await Promise.race([loadFace('eighties'), new Promise(q => setTimeout(q, 2500))]); const sign = kit.signFor('ring', { h: 1.16, face: 'eighties', back: '#201b19', colour: '#ffeccb', border: null, chip: .5, rust: .55, stickers: 2 }); sign.position.set(ctx.phone ? -3.99 : -3.57, 3.56, -2.95); sign.rotation.y = .10; scene.add(sign); for (const x of [-1.4, 1.2]) for (let i = 0; i < 14; i++) B.add(hoop(.026, .007, 10, 5), M.rust, -3.57 + x, 4.17 + i * .043, -2.98, 0, i % 2 ? 1.57 : 0, 0); const sb = board(kit); sb.position.set(3.65, 3.4, -2.91); sb.rotation.set(0, -.10, .022); scene.add(sb); B.at(3.65, 3.4, -2.99, -.10); B.add(rbox(2.5, 1.12, .12, .03), M.steel, 0, 0, 0, 0, 0, .022); for (const x of [-1, 1]) B.add(tube([[x, .5, 0], [x * 1.04, .9, .02], [x * .96, 1.35, 0]], .014, 10, 6), M.lead); B.at();
  await breathe(); const lamps = []; B.add(tube([[-3.2, 4.52, -3.12], [0, 4.44, -3.10], [3.2, 4.55, -3.12]], .035, 20, 10), M.steel); for (let i = 0; i < 6; i++) { const x = -2.75 + i * 1.1, dead = i === 4; B.at(x, 4.28, -3.08); B.add(cyl(.10, .13, .26, 20), M.steel, 0, 0, 0, .95 + (r() - .5) * .16, 0, (r() - .5) * .14); B.add(rbox(.02, .22, .03, .005), M.rust, .12, .1, 0); const f = new THREE.Mesh(new THREE.CircleGeometry(.108, 24), dead ? M.tubeDead : kit.glow(i === 1 ? '#ff5a2a' : '#ff2412', 6)); f.position.set(x, 4.205, -2.97); f.rotation.x = .62; scene.add(f); if (!dead) { f.k = i === 2 ? 1 : 0; lamps.push(f); const b = kit.beam(5.4, 1.25, '#ff2414', .095); b.position.copy(f.position); b.rotation.set(-.62, 0, (i - 2.5) * .05); scene.add(b); f.beam = b; } } B.at();

  // ── ringside: a corner that has been lived in ──
  await breathe(); low.at(-2.95, 0, -2.75, .5); low.add(cyl(.17, .17, .035, 20), M.wood, 0, .52, 0, .02, 0, .05); for (let i = 0; i < 3; i++) low.add(cyl(.014, .016, .54, 8), M.steel, Math.cos(i * 2.1) * .13, .26, Math.sin(i * 2.1) * .13, Math.sin(i * 2.1) * .12, 0, -Math.cos(i * 2.1) * .12); low.add(uvBox(new THREE.PlaneGeometry(.3, .46, 1, 1)), M.cloth, .05, .36, .185, .06, 0, .04, 1, '#b9ac96'); low.at(-2.3, 0, -3.0); low.add(cyl(.15, .115, .27, 22, true), M.paint, 0, .135, 0, 0, 0, 0, 1, '#2f5f6a'); low.add(tube([[-.15, .25, 0], [-.09, .40, .06], [.09, .40, .06], [.15, .25, 0]], .005, 14, 5), M.steel); low.at(2.75, 0, -3.0, -.4); low.add(rbox(.56, .20, .24, .02), M.red, 0, .1, 0); low.add(rbox(.56, .035, .24, .012), M.red, 0, .27, -.13, -1.15); for (let i = 0; i < 5; i++) low.add(cyl(.012, .012, .28 + r() * .1, 7), M.steel, -.18 + i * .08, .24, r() * .06, .5 + r(), r(), 1.2 + r() * .4); low.at();
  await breathe(); const bot = (x, z, up, c) => { const g = lat([[.0, 0], [.036, .004], [.038, .15], [.030, .19], [.013, .225], [.013, .29], [.017, .292], [.016, .305]]); low.add(g, c ? M.glass : M.paint, x, up ? .004 : .038, z, up ? 0 : Math.PI / 2, r() * 6, 0, 1, '#5b2a14'); }; for (const b of [[-3.0, 3.1, 0, 1], [-2.6, 3.5, 1, 1], [3.1, 2.3, 0, 0], [2.9, -2.2, 1, 1], [3.05, -2.1, 1, 0], [-3.1, .8, 0, 1], [1.2, 3.55, 0, 1]]) bot(...b);
  await breathe(); const li = kit.litter(13, 5, 90, { seed: 5 }); li.position.set(0, .004, -4.9); scene.add(li); const l2 = kit.litter(7, 7, 60, { seed: 8, keep: (x, z) => Math.max(Math.abs(x), Math.abs(z)) > 2.7 }); l2.position.y = .006; scene.add(l2);

  await breathe(); const G = B.done({ cast: false }), L = low.done(); L.traverse(o => o.layers.enable(4)); scene.add(G, L);

  // ── water ──
  await breathe(); const rain = kit.rain(980, [6.4, 9, 6.4], { opacity: .15, color: '#ffb0a0', length: .16 }), streams = [[-2.2, -3.3], [1.9, -3.25], [3.3, -1.2]].map(([x, z], i) => { const s = kit.rain(120, [.22 + i * .1, 4.9, .08], { opacity: .10, color: '#d8ecec', length: .5 }); s.position.set(x, 0, z); scene.add(s); return s; }); scene.add(rain); const mist = kit.mist(12, [12, 1.6, 7], { color: '#a03020', k: .5, opacity: .10, size: 3.4, rise: .05 }); mist.position.z = -3; scene.add(mist);
  // ── light: one red idea, one cold one behind it ──
  await breathe(); const key = kit.spot('#ffd9b0', 150, [-1.4, 6.4, 4.8], [.5, .9, -.4], { angle: .62, soft: .7 }), back = kit.spot('#ff160a', 640, [3.6, 4.2, -4.2], [1.1, 1.4, -.2], { angle: .52, soft: .8 }), side = kit.spot('#ff2a14', 90, [-5.4, 2.0, -1.2], [0, 1.2, -.3], { angle: .5, soft: .9 }), work = kit.spot('#a0dfff', 60, [3.4, 2.4, 4.6], [.6, 1.3, 0], { angle: .6, soft: .9 }), crowd = kit.spot('#ff3926', 185, [0, 4.3, -2.6], [0, .9, -7.2], { angle: 1.2, soft: .6 });
  // Two floors up it is still raining and there is a street lamp. It comes down the hole onto one of them and nobody else.
  await breathe(); const cold = kit.spot('#a9e6ff', 5200, [-2.3, 10.4, 2.2], [-1.2, 1.3, -.35], { angle: .15, soft: .55 }), shaft = kit.beam(10.2, 1.5, '#9fdcf5', .085); shaft.position.set(-2.3, 10.4, 2.2); shaft.quaternion.setFromUnitVectors(V3(0, -1, 0), V3(1.1, -9.1, -2.55).normalize());
  await breathe(); const rake = kit.spot('#ffe3b8', 95, [-1.75, 4.62, -2.62], [-3.95, 3.38, -2.95], { angle: .72, soft: .8 }); scene.add(key, back, side, cold, shaft, work, crowd, rake);

  // ── the fight ──
  await breathe(); const flare = new THREE.PointLight('#ff822c', 0, 3); scene.add(flare);
  await breathe(); const home = ctx.phone ? V3(.98, 0, .92) : V3(1.86, 0, .92), knot = V3(home.x + .17 * .8, .315, home.z + .02 * .8);
  await breathe(); scene.add(kit.card(3.2, .9, '#b9ecff', 1.9, [home.x - .6, 2.3, home.z + .5], [home.x - .2, .2, home.z]), kit.card(.9, .05, '#ffffff', 7, [home.x - .9, 1.0, home.z + 1.5], [home.x - .3, .2, home.z]), kit.card(.10, 1.1, '#ff3613', 4, [home.x + 1.3, .6, home.z - .5], [home.x, .3, home.z]));
  await breathe(); { const R = new Batch(), eye = [home.x - 1.28, .03, home.z - .02]; R.add(tube([[3.42, .60, 3.35], [home.x + .92, .43, home.z + .62], [knot.x, knot.y, knot.z], [home.x - .5, .15, home.z + .03], eye], .023, 60, 9), M.rope); R.add(tube([eye, [eye[0] - .10, .02, eye[2] + .16], [eye[0] - .02, .016, eye[2] + .34], [eye[0] - .24, .016, eye[2] + .42]], .019, 18, 7), M.rope); R.add(hoop(.05, .012, 18, 8), M.rust, eye[0], .045, eye[2], 0, .4); for (const [u, w] of [[.32, .20], [.68, .12]]) R.add(cyl(.032, .031, w, 10), u < .5 ? M.tape : M.lead, lerp(knot.x, home.x + .92, u + .1), lerp(knot.y, .43, u + .1) + .004, lerp(knot.z, home.z + .62, u + .1), 0, Math.atan2(-.60, .78), Math.PI / 2 + .12); R.add(bolt(.045), M.steel, home.x - 1.37 * .8, .055, home.z - .56 * .8, 1.2, .3, 0); const g = R.done({ cast: false }); g.traverse(o => o.layers.enable(4)); scene.add(g); }
  await breathe(); let hype = .3, me; const fight = await Fight.make(ctx, { half: E, holo: { x: ctx.phone ? 1.02 : 1.15, y: 2.81, z: -.38, s: .8 }, on(e, d) { if (e === 'hit') { if (!calm) { flare.position.copy(d.at); flare.intensity = Math.min(11,d.power); } hype = Math.min(1, hype + .12 + d.power * .03); if (live()) { audio.play('punch', { k: .4 + d.power * .04, pan: d.o.side ? .3 : -.3 }); if (d.kind !== 'block') audio.play('spark'); if (hype > .8) audio.play('crowd'); } if (d.power > 4) mat.dent(d.o.x, -.3 + r() * .5, .5); } else if (e === 'down') { hype = 1; mat.dent(d.o.x, -.35, 1); mat.dent(d.o.x + d.f.face * .3, .1, .6); if (live()) audio.play('crowd', { k: 1 }); } else if (e === 'slip') mat.dent(d.x, .1, .4); else if (e === 'step' && r() < .06) mat.dent(d.foot.x, d.foot.z - .35, .12); else if (e === 'clink' && live()) audio.play('clink', { k: .3 }); me?.hear?.(e, d); } });
  await breathe(); fight.root.position.z = -.35; scene.add(fight.root); fight.root.traverse(o => o.layers.enable(4)); dot.mesh.layers.enable(4); floor.traverse(o => { if (o.camera) { o.camera.layers.enable(4); o.camera.layers.disable(0); } }); for (const l of [key, back, side, cold, work]) l.light.layers.enable(4); for (const o of [mat, sign, sb, glow, rain, ...lamps, ...lamps.map(l => l.beam)]) o.traverse(c => c.layers.enable(4));
  await breathe(); const live = () => ctx.app.now === me && ctx.app.mode === 'stay';
  // Keep the silhouette and hot practicals in Dot, not the off-camera crowd,
  // cable runs or the high-density skin. The floor gets the actual fighters.
  await breathe(); const spare = scene.children.filter(o => o.isInstancedMesh || o === G || o === L ||
    o === car || o === mist || o === fight.root || o === ropes || o === li || o === l2 ||
    o.material?.transparent && !o.beam || o.isGroup && o.children[0]?.geometry?.type === 'TubeGeometry');
  await breathe(); const lite = { material: { uniforms: {} }, set visible(v) { for (const o of spare) o.visible = v; } };
  await breathe(); kit.mirrors.add(lite);
  await breathe(); const footShade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
      vertexShader: `varying vec2 v; void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v; void main(){gl_FragColor=vec4(.003,.001,.002,.94*pow(1.-smoothstep(.0,.5,length(v)),1.5));}` }), 7);
  await breathe(); footShade.frustumCulled = false; footShade.renderOrder = 3; scene.add(footShade);
  await breathe(); const feet = [fight.a, fight.b], shade = new THREE.Matrix4();
  function ground() {
    let i = 0;
    for (const f of feet) {
      footShade.setMatrixAt(i++, shade.makeScale(2.9, 1, 2.3).setPosition(f.x, .012, -.42));
      for (const p of f.foot) footShade.setMatrixAt(i++, shade.makeScale(1.34, 1, .79).setPosition(p.x + .1 * f.face, .014, p.z - .35));
    }
    footShade.setMatrixAt(i, shade.makeScale(dot.scale * 1.65, 1, dot.scale * 1.35).setPosition(dot.position.x, .015, dot.position.z));
    footShade.instanceMatrix.needsUpdate = true;
  }
  await breathe(); const rim = kit.spot('#68dcff', 145, [-3, 3.6, -10], [-1.5, 1.6, -5.5], { angle: 1.1 });
  await breathe(); scene.add(rim);
  await breathe(); const gallery = new Batch(), sodium = kit.glow('#ff502f', 2.8);
  await breathe(); for (let i = -8; i <= 8; i++) {
    const x = i * 1.25;
    gallery.add(slab(1.16, 2, .22), M.steel, x, 1.45, -9.1);
    for (let j = 0; j < 6; j++) if (r() > .28)
      gallery.add(slab(.99, .024, .02), i < -2 ? M.tube : sodium, x, 1.04 + j * .24, -8.97);
  }
  await breathe(); for (let j = 0; j < 5; j++) {
    const y = 10 + j * 2.76;
    gallery.add(slab(13, 2.75, .26), M.conc, 0, y, -4.8);
    for (let i = -4; i <= 4; i++) {
      gallery.add(slab(1.15, 1.6, .2), M.steel, i * 1.34, y, -4.56);
      for (const side of [-1, 1]) if (r() < .45)
        gallery.add(slab(.46, 1.28, .04), j > 2 ? sodium : M.tube, i * 1.34 + side * .26, y, -4.44);
    }
  }
  await breathe(); scene.add(gallery.done({cast:false}));

  // ── Dot: gets hit, splashes over the ropes, pulls itself together, and has learned something ──
  await breathe(); const rope = V3(3.36, .42, -1.35), foot = V3(3.0, 0, -1.2), S0 = .8; let T = -1, beat = -1, was = '';
  await breathe(); const turn = (name, s, sec) => { if (was !== name) { was = name; dot.to(s, sec); } };
  await breathe(); const act = (t, dt) => {
    if (!live()) return; const s = S0, D = dot; if (ctx.app.demoOpen) { T = 0; beat = -1; turn('hook', HOOK, .8); D.floor = 0; D.position.x = damp(D.position.x, home.x, 3, dt); D.position.z = damp(D.position.z, home.z, 3, dt); D.position.y = damp(D.position.y, 0, 8, dt); D.scale = damp(D.scale, s, 3, dt); D.rotation.y = damp(D.rotation.y, 0, 4, dt); return; }
    T += dt; if (beat < 0) { turn('hook', HOOK, 1); D.rotation.y = damp(D.rotation.y, 0, 4, dt); D.scale = damp(D.scale, s, 3, dt); D.position.x = damp(D.position.x, home.x, 2.5, dt); D.position.z = damp(D.position.z, home.z, 2.5, dt); D.position.y = 0; if (T > 11 && !calm) { fight.due = fight.due.filter(e => e.f !== fight.b); fight.b.force('slip'); fight.on('slip', fight.b); beat = 0; } return; }
    const b = beat += dt, h = .24; if (b < h) return; if (b < h + .42) { const k = (b - h) / .42; if (was === 'hook') { was = 'fly'; D.to({ melt: .24, limbs: [[0, .45, 0, .26, .2, .5, 0, .2], [-.2, .4, 0, .14, -.7, .3, 0, .03]] }, .16); D.jiggle(-1.4); audio.play('splash'); } D.floor = -3; D.position.lerpVectors(home, rope, k); D.position.y += Math.sin(k * Math.PI) * .8; D.rotation.y = .7 * k; }
    else if (b < h + 1.35) { turn('splat', SPLAT, .13); D.position.copy(rope); D.position.y -= .10 * span(b, h + .9, h + 1.35); D.rotation.y = -Math.PI / 2; if (b - dt < h + .42) { D.jiggle(2.2); audio.play('splash', { k: 1 }); fight.shake = Math.max(fight.shake, .5); } }
    else if (b < h + 2.1) { const k = easeOut(span(b, h + 1.35, h + 2.0)); turn('puddle', 'puddle', .5); D.position.lerpVectors(rope, foot, k); D.floor = lerp(-1, 0, k); }
    else if (b < h + 4.0) { const k = ease(span(b, h + 2.1, h + 3.9)); D.position.lerpVectors(foot, home, k); D.position.z += Math.sin(k * Math.PI) * .9; D.position.y = 0; D.floor = 0; D.rotation.y = lerp(-Math.PI / 2, 0, k); }
    else if (b < h + 10) { turn('fist', 'fist', 1.3); D.scale = damp(D.scale, s * .9, 3, dt); D.rotation.y = damp(D.rotation.y, -.35 + .2 * Math.sin(t * 1.3), 3, dt); if ((b * 1.0 | 0) !== ((b - dt) * 1.0 | 0) && b > h + 6) { D.jiggle(.9); audio.note(b & 3); } }
    else { beat = -1; T = -5; }
  };

  // ── the picture ──
  await breathe(); const cam = { pos: V3(-1.62, 1.71, 6.77), look: V3(ctx.phone ? 0 : -.80, ctx.phone ? .44 : 1.64, -.3), fov: 43, phoneFov: 74, sway: .019 }, foc = { pos: V3(-1.45, 1.48, ctx.phone ? 6.9 : 5.9), look: V3(.02, 1.66, -.4), fov: 48, phoneFov: 73 }, c0 = cam.pos.clone(), f0 = foc.pos.clone(), l0 = foc.look.clone(); let flick = 0, play = null;
  return me = {
    scene, camera: cam, dot: { at: home, size: S0, shape: HOOK, turn: 0, look: null, floor: 0 }, bed: 'crowd', exposure: 1.65, bloom: .23, fight, sign, floor, rain, hole: E, ceiling: H, lamps, ropes, pillars: L, crowd: uC,
    demo: { object: fight.root, label: 'Drive the left robot', focus: foc, async start(stage) { const { corner } = await import('../demos/kinetic.js'); play = corner(ctx, stage, fight, sb); }, stop() { play?.close(); play = null; }, update(t, dt) { play?.update(t, dt); } },
    dispose() { kit.mirrors.delete(lite); sign.dispose?.(); out.dispose?.(); mat.material.map.dispose(); mat.material.bumpMap.dispose(); sb.material.map.dispose(); },
    enter() { T = 0; beat = -1; was = 'hook'; fight.opening(); }, leave() { beat = -1; T = -99; dot.position.copy(home); dot.rotation.y = 0; dot.scale = S0; dot.floor = 0; if (was !== 'hook') dot.to(HOOK, .5); was = 'hook'; },
    update(t, dt) {
      flare.intensity *= Math.exp(-dt*16); fight.update(dt); ground(); act(t, dt);
      if (bell?.children[0] && !calm) bell.children[0].rotation.x = fight.shake * .29 * Math.sin(t * 33);
      rain.update(t); for (const s of streams) s.update(t); mist.update(t); sign.update(t, calm); out.update(t, calm); hype = damp(hype, play ? .35 : .22, .5, dt); uC.uT.value = t; uC.uE.value = hype; if (!play) { sb.v.a = fight.b.lost % 100; sb.v.b = fight.a.lost % 100; sb.v.s = 60 - t % 60; } if ((flick += dt) > .12) { flick = 0; sb.paint(t); const on = calm ? 1 : r() < .72 ? 1 : .12; for (const s of strips) s.material.color.set('#cfeee6').multiplyScalar(3.4 * on); for (const l of lamps) if (l.k) { const q = calm ? 1 : r() < .86 ? 1 : .15; l.material.color.set('#ff2412').multiplyScalar(6 * q); l.beam.material.uniforms.k.value = .095 * q; } }
      const s = calm ? 0 : fight.shake * .045, X = Math.sin(t * 71) * s, Y = Math.sin(t * 83 + 1) * s; cam.pos.set(c0.x + X, c0.y + Y, c0.z); const mid = clamp((fight.a.x + fight.b.x) / 2, -.6, .6) * .7; foc.pos.set(f0.x + X + mid, f0.y + Y, f0.z); foc.look.set(l0.x + mid, l0.y, l0.z); ropes.position.set(X * .8, Y * .5, 0);
    },
  };
}
const lat = pts => uvBox(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 14));
