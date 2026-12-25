import * as THREE from 'three';
import { ease, lerp, rng, span } from '../engine/maths.js';
import { Batch, TALL, beam, behind, breathe, bev, cityPlan, compactSlowly, cyl, lamps, lathe, limb, mainOnly, page, place,
  ring, skyline, slab, squareTo, traffic, tube } from './blocks.js';
import { start } from '../demos/voicevector.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
const steel = '#516273', dark = '#131b25', ivory = '#d5cbb5', beige = '#8d7a58';

// The same phosphor scope is re-used on the playable desk and on the way out.
export function scopeFace() {
  const paper = document.createElement('canvas'), scope = document.createElement('canvas');
  paper.width = paper.height = scope.width = scope.height = 512;
  const g = paper.getContext('2d'), x = scope.getContext('2d');
  const glass = g.createRadialGradient(245, 241, 25, 256, 256, 247);
  glass.addColorStop(0, '#123e61'); glass.addColorStop(.88, '#092a48'); glass.addColorStop(1, '#040f1d');
  g.fillStyle = glass; g.fillRect(0, 0, 512, 512);
  g.translate(256, 256); g.strokeStyle = '#3c789a'; g.fillStyle = '#89b9d8';
  g.textAlign = 'center'; g.font = '14px monospace';
  for (let r = 54; r <= 216; r += 54) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  for (let i = 0; i < 120; i++) {
    g.beginPath(); g.moveTo(0, i % 10 ? -217 : 0); g.lineTo(0, i % 5 ? -221 : -227); g.stroke();
    if (!(i % 10)) g.fillText(String(i * 3).padStart(3, '0'), 0, -232);
    g.rotate(PI / 60);
  }
  g.strokeStyle = '#5d9bc2'; g.setLineDash([5, 6]);
  for (const a of [-1, 1]) {
    g.beginPath(); g.moveTo(-190, a * 78); g.lineTo(-90, 40); g.lineTo(85, -9); g.lineTo(180, a * 96); g.stroke();
  }
  g.setLineDash([]); g.rotate(-.265); g.fillStyle = '#8db7cd'; g.fillRect(-29, 4, 62, 5); g.fillRect(-17, 14, 51, 3);
  const sweep = x.createConicGradient(0, 0, 0);
  sweep.addColorStop(0, '#1a99ff00'); sweep.addColorStop(.87, '#1a99ff00'); sweep.addColorStop(1, '#4fbaff9c');
  return { scope, draw(angle, time, travel, active) {
    x.drawImage(paper, 0, 0); x.save(); x.translate(256, 256); x.rotate(angle);
    x.fillStyle = sweep; x.beginPath(); x.arc(0, 0, 216, 0, PI * 2); x.fill();
    x.fillStyle = '#acffff'; x.fillRect(0, -1, 217, 2); x.restore();
    x.font = 'bold 17px monospace';
    // Bay 17 has crossed its own approach line and is drawing towards Kite 51.
    if (!travel) {
      x.strokeStyle = '#ffb347'; x.lineWidth = 3; x.setLineDash([7, 5]);
      x.beginPath(); x.moveTo(178, 306); x.lineTo(126, 262); x.stroke(); x.setLineDash([]);
      x.beginPath(); x.arc(122, 258, 25 + 3 * Math.sin(time * 4), 0, 7); x.stroke();
    }
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + .22, d = 74 + i * 15, X = 256 + Math.cos(a) * d + Math.sin(time * .26 + i) * 16, Y = 256 + Math.sin(a) * d;
      x.fillStyle = i === 1 && !travel ? '#ffc364' : '#a6edff';
      for (let j = 0; j < 4; j++) {
        x.globalAlpha = 1 - .23 * j; x.fillRect(X - 4 - 8 * j, Y - 3 + 3 * j, 7, 6);
      }
      x.globalAlpha = 1; x.fillText(i === 1 ? active : `K${15 + 9 * i}`, X + 10, Y - 5);
    }
  } };
}

function instruments(kit, at) {
  const face = scopeFace();
  let station, out, reply, angle = 0, time = 0, travel = false, wrong = 1;
  const screen = kit.screen(.56, .32, (x, w, h) => {
    x.fillStyle = '#04101d'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#6f97b5'; x.font = '30px monospace'; x.fillText('SIM / ARRIVALS', 48, 62);
    x.fillText('TOWER', 48, 132); x.fillText(station ? station.toUpperCase() + ' READS BACK' : 'BAY 17 READS BACK', 48, 296);
    x.fillStyle = '#d8efff'; x.font = '600 82px "CMU Bright"';
    x.fillText(out || (wrong ? 'Turn left 240' : 'Negative. Left 240'), 46, 214, 930);
    const bad = !reply && wrong;
    x.fillStyle = bad ? '#ffb24a' : '#aee6ff'; x.font = '700 152px "CMU Bright"';
    x.fillText(reply || (wrong ? 'Right 240' : 'Left 240'), 42, 432, 930);
    x.fillStyle = bad ? '#c9782c' : '#4c93bd';
    for (let i = 0; i < 118; i++) {
      const d = 2 + Math.abs(Math.sin(i * .13 + time * 4) * Math.cos(i * .91 + time)) * 27;
      x.fillRect(50 + i * 7.8, 522 - d, 3, 2 * d);
    }
    x.fillStyle = '#0003'; for (let i = 0; i < h; i += 4) x.fillRect(0, i, w, 1);
    // Two dead columns. Nobody has sent it back.
    x.fillStyle = '#000c'; x.fillRect(951, 0, 3, h); x.fillRect(956, 0, 1, h);
  }, { px: 1024, k: 1.32 });
  screen.applyMatrix4(at.screen_2); screen.translateZ(.003);
  const scope = new THREE.CanvasTexture(face.scope); scope.colorSpace = THREE.SRGBColorSpace; scope.anisotropy = 8;
  const radar = new THREE.Mesh(new THREE.CircleGeometry(.247, 72),
    new THREE.MeshBasicMaterial({ map: scope, color: new THREE.Color(1.5, 1.5, 1.5), toneMapped: false }));
  radar.applyMatrix4(at.screen_radar); radar.translateZ(.003);
  return { screen, radar, scope: face.scope,
    say(a, b, c) { station = a; out = b; reply = c; }, story(k) { wrong = k; },
    paint(t, a, travelling = false) {
      time = t; angle = a; travel = travelling;
      face.draw(angle, time, travel, station ? station[0] + station.slice(-2) : 'B17'); scope.needsUpdate = true; screen.paint(t);
    },
    dispose() { scope.dispose(); screen.material.map.dispose(); } };
}

// Something printed and handled. It stays lit by the room, unlike a screen.
function print(kit, w, h, px, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  draw(c.getContext('2d'), c.width, c.height);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const g = new THREE.PlaneGeometry(w, h, 12, 8), p = g.attributes.position;
  // One corner has been thumbed so often that it stands up on its own.
  if (o.ear) for (let i = 0; i < p.count; i++) {
    const d = p.getX(i) / w + p.getY(i) / h - (1 - o.ear);
    if (d > 0) p.setXYZ(i, p.getX(i) - d * w * .58, p.getY(i) - d * h * .58, d * w * .66);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: o.rough ?? .9, side: THREE.DoubleSide }));
}

/** The set nobody has switched on for years. It is a shelf now. Its glass is the quiet corner of the picture. */
async function deadSet(kit, scene, at) {
  const b = new Batch(kit), r = rng(84);
  b.from(at)
    .add(bev(.66, .53, .44, .046), 'paint', beige, 0, .265, -.2)
    .add(bev(.55, .41, .05, .03), 'rubber', '#19150f', -.018, .285, .022)
    .add(bev(.64, .035, .47, .012), 'rubber', '#15130f', 0, .004, -.19);
  for (let j = 0; j < 9; j++) b.add(slab(.036, .006, .01), 'rubber', dark, .296, .45 - .017 * j, .021);
  // Taped over in 1998 and again since.
  for (let j = 0; j < 3; j++) b.add(cyl(.013, .012, .02, 14), 'rubber', '#1b1814', .297, .1 + .045 * j, .026, PI / 2);
  b.add(slab(.052, .118, .002), 'fabric', '#3a342a', .296, .16, .038, 0, 0, .07);
  for (let j = 0; j < 14; j++) b.add(slab(.215, .0035, .3), 'plaster', ['#a99c7f', '#9c8f74', '#7b5136'][j % 6 ? j % 2 : 2],
    -.13 + r() * .02, .535 + j * .0042, -.17 + r() * .02, 0, .1 + r() * .16);
  b.add(bev(.29, .036, .2, .006), 'fabric', '#1f3b45', .1, .55, -.24, 0, -.2)
    .add(bev(.25, .028, .19, .006), 'fabric', '#5c2a20', .09, .582, -.24, 0, .12)
    .add(lathe([[.001, 0], [.036, 0], [.041, .09], [.038, .094], [.035, .088], [.033, .01], [.001, .01]], 24), 'paint:.24', '#6e7a78', .09, .598, -.22)
    .add(ring(.026, .006, 20, 6, 4.4), 'paint', '#6e7a78', .136, .645, -.22, 0, 0, -2.2);
  scene.add(await b.gather()); await breathe();
  // Bulged glass: it carries a dim ghost of the window and the scope, and four years of dust with a sleeve wiped across it.
  const g = new THREE.PlaneGeometry(.475, .345, 20, 14), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, .02 * (1 - (p.getX(i) / .2375) ** 2) * (1 - (p.getY(i) / .1725) ** 2));
  g.computeVertexNormals();
  const c = document.createElement('canvas'); c.width = 512; c.height = 372; const x = c.getContext('2d');
  x.fillStyle = '#05080a'; x.fillRect(0, 0, 512, 372);
  for (let i = 0; i < 5200; i++) { const X = r() * 512, Y = r() * 372; x.fillStyle = `rgba(150,140,118,${.05 + .1 * r()})`; x.fillRect(X, Y, 1, 1); }
  x.strokeStyle = '#05080acc'; x.lineWidth = 46; x.lineCap = 'round';
  x.beginPath(); x.arc(250, 460, 330, 4.12, 5.05); x.stroke();
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const glass = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: .23, metalness: 0, envMapIntensity: .5 }));
  glass.applyMatrix4(at.clone().multiply(place(-.018, .285, .046))); scene.add(glass);
  const slip = print(kit, .165, .072, 512, (q, w, h) => {
    q.fillStyle = '#b59a63'; q.fillRect(0, 0, w, h); q.fillStyle = '#5b2413'; q.font = 'bold 74px monospace'; q.fillText('NO SYNC', 34, 104);
    q.fillStyle = '#38291a'; q.font = '46px "CMU Bright"'; q.fillText('Parts on order', 36, 172); q.fillStyle = '#e8d6a655'; q.fillRect(400, 0, 62, h);
  }, { ear: .16 });
  slip.applyMatrix4(at.clone().multiply(place(.17, .468, .054, 0, 0, -.06))); scene.add(slip);
  // Top clearance: left. The paper was right all along.
  const strip = print(kit, .235, .088, 768, (q, w, h) => {
    q.fillStyle = '#cbbb94'; q.fillRect(0, 0, w, h); q.fillStyle = '#26221c'; q.font = '700 118px "CMU Bright"'; q.fillText('BAY 17', 34, 132);
    q.font = '600 92px "CMU Bright"'; q.fillText('LEFT 240', 34, 238); q.strokeStyle = '#8c2a16'; q.lineWidth = 9; q.beginPath(); q.ellipse(205, 206, 196, 56, -.04, 0, 6.1); q.stroke();
    q.strokeStyle = '#3a261a88'; q.lineWidth = 7; q.beginPath(); q.arc(640, 90, 92, .4, 5.4); q.stroke();
  }, { ear: .3 });
  strip.applyMatrix4(at.clone().multiply(place(-.11, .612, -.02, -.62, .2, .03))); scene.add(strip);
  return [slip.material.map, strip.material.map, map];
}

/** The transmit key, clamped on in another decade and leant on by every thumb since. */
function talkKey(kit, scene, at) {
  const b = new Batch(kit); b.from(at)
    .add(bev(.15, .088, .15, .012), 'paint', '#6b2c1e', 0, .044, 0)
    .add(bev(.17, .014, .17, .004), 'metal', steel, 0, .002, 0)
    .add(slab(.05, .11, .012), 'rust', '#7a5136', .02, -.045, .086)
    .add(cyl(.018, .018, .02, 6), 'metal', steel, .02, -.075, .095, PI / 2)
    .add(cyl(.03, .036, .03, 24), 'rubber', '#15110d', 0, .1, 0)
    .add(tube([[.075, .03, -.02], [.14, .0, -.05], [.19, -.05, -.02], [.27, -.04, .03]], .0065, 7, 40), 'rubber', '#0f0d0c');
  for (const s of [-1, 1]) for (const z of [-1, 1]) b.add(cyl(.006, .006, .006, 8), 'metal', '#8f8a7c', s * .061, .09, z * .061);
  scene.add(b.build());
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = rng(6);
  x.fillStyle = '#c9bb98'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#7a1d10'; x.font = '800 74px "CMU Bright"'; x.textAlign = 'center'; x.fillText('TALK', 128, 74);
  // Through the ivory, through the red under it, down to the brass.
  for (const [n, R, col] of [[80, 92, '#5a160c'], [90, 66, '#2e2110'], [70, 40, '#8f6a24']]) for (let i = 0; i < n; i++) {
    const a = r() * 6.3, d = R * (.45 + .55 * r()); x.fillStyle = col; x.beginPath(); x.ellipse(118 + Math.cos(a) * d * .8, 164 + Math.sin(a) * d * .62, 14, 10, a, 0, 7); x.fill();
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const cap = new THREE.Group(), body = new THREE.Mesh(bev(.088, .018, .088, .008), kit.mat('paint', { color: '#c0b18e' })), top = new THREE.PlaneGeometry(.078, .078, 10, 10), q = top.attributes.position;
  for (let i = 0; i < q.count; i++) q.setZ(i, -.004 * Math.exp(-((q.getX(i) / .02) ** 2 + ((q.getY(i) + .01) / .02) ** 2)));
  top.computeVertexNormals(); const skin = new THREE.Mesh(top, new THREE.MeshStandardMaterial({ map, roughness: .38, metalness: .25 }));
  skin.rotation.x = -PI / 2; skin.position.y = .0142; cap.add(body, skin);
  cap.applyMatrix4(at.clone().multiply(place(0, .126, .002, .34, 0, -.05))); scene.add(cap);
  return { cap, map };
}

// Taken off and hooked over the corner of the dead set for one minute, which was a mistake.
async function headset(kit, scene, at) {
  const b = new Batch(kit); b.from(at)
    .add(tube([[-.074, -.02, 0], [-.072, .07, -.004], [-.03, .125, -.01], [.03, .125, -.01], [.072, .07, -.004], [.074, -.02, 0]], .0085, 8, 40), 'metal', '#2b3138')
    .add(tube([[-.05, .1, -.008], [0, .124, -.011], [.05, .1, -.008]], .017, 10, 20), 'fabric', '#14100e');
  for (const s of [-1, 1]) {
    b.add(cyl(.041, .044, .03, 28), 'rubber', '#0e1012', s * .074, -.05, 0, 0, 0, PI / 2)
      .add(ring(.035, .015, 28, 10), 'fabric', '#241a14', s * .054, -.05, 0, 0, PI / 2)
      .add(cyl(.026, .026, .006, 24), 'metal', '#5b6167', s * .092, -.05, 0, 0, 0, PI / 2)
      .add(slab(.02, .07, .012), 'metal', '#39424a', s * .078, -.004, 0);
  }
  b.add(slab(.024, .02, .026), 'fabric', '#a39a80', .079, .03, .001, 0, 0, .1)
    .add(tube([[-.092, -.06, .01], [-.1, -.09, .05], [-.07, -.12, .085], [-.02, -.128, .098]], .0032, 6, 24), 'metal', '#22272c')
    .add(limb([-.02, -.128, .098], [.004, -.127, .1], .0105, .0095, 10), 'fabric', '#0b0b0c');
  const cord = []; for (let i = 0; i <= 150; i++) { const k = i / 150; cord.push([.08 + .05 * k + .009 * Math.sin(i * 1.05), -.09 - .2 * k - .05 * Math.sin(k * PI), .01 + .05 * k + .009 * Math.cos(i * 1.05)]); }
  b.add(tube(cord, .0022, 5, 300), 'rubber', '#0c0d0e'); scene.add(await b.gather());
}

// The window has been rained on for a week and wiped once. One crack, two repairs.
function wetGlass(kit) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 860; const x = c.getContext('2d'), r = rng(28), w = 2048, h = 860;
  const inside = (X, Y) => { const d = Math.hypot(X - 1180, Y - 1010); return d > 330 && d < 820 && Y < 830 && Math.abs(Math.atan2(X - 1180, 1010 - Y)) < .45; };
  for (let i = 0; i < 2600; i++) {
    const X = r() * w, Y = r() * h, s = 1.2 + 5.4 * r() ** 5; if (inside(X, Y) && r() > .1) continue;
    x.fillStyle = `rgba(4,9,16,${.34 + .2 * r()})`; x.beginPath(); x.ellipse(X, Y, s * .86, s, 0, 0, 7); x.fill();
    x.fillStyle = r() < .3 ? 'rgba(255,176,108,.66)' : 'rgba(158,214,240,.62)'; x.beginPath(); x.ellipse(X + s * .1, Y + s * .42, s * .5, s * .32, 0, 0, 7); x.fill();
  }
  for (let i = 0; i < 44; i++) {
    let X = r() * w, Y = r() * h * .5; const L = 60 + r() * 330; x.lineWidth = 1.5 + r() * 2.4; x.strokeStyle = `rgba(150,205,232,${.1 + r() * .13})`; x.beginPath(); x.moveTo(X, Y);
    for (let j = 0; j < 14; j++) { X += (r() - .5) * 7; Y += L / 14; if (inside(X, Y)) break; x.lineTo(X, Y); } x.stroke();
    x.fillStyle = 'rgba(178,222,240,.5)'; x.beginPath(); x.ellipse(X, Y, 3, 5, 0, 0, 7); x.fill();
  }
  // Where the blade stops it leaves its week of dirt.
  x.strokeStyle = 'rgba(120,104,80,.28)'; x.lineWidth = 7; x.beginPath(); x.arc(1180, 1010, 822, -PI / 2 - .45, -PI / 2 + .45); x.stroke();
  const fork = (X, Y, a, L, k) => {
    x.beginPath(); x.moveTo(X, Y);
    for (let d = 0; d < L; d += 26) {
      a += (r() - .5) * .3; X += Math.cos(a) * 26; Y += Math.sin(a) * 26; x.lineTo(X, Y);
      if (k < 3 && r() < .13) { x.lineWidth = 3.1 - k * .8; x.stroke(); fork(X, Y, a + (r() < .5 ? -1 : 1) * (.35 + r() * .5), L * .42, k + 1); x.beginPath(); x.moveTo(X, Y); }
    }
    x.lineWidth = 3.1 - k * .8; x.stroke();
  };
  x.strokeStyle = 'rgba(203,232,246,.78)';
  for (const [a, L] of [[2.5, 860], [2.05, 540], [2.95, 420], [1.62, 300], [3.5, 190]]) fork(1770, 60, a, L, 0);
  for (const [X, Y, a, L] of [[1440, 300, .5, 236], [1596, 196, -.24, 190]]) {
    x.save(); x.translate(X, Y); x.rotate(a); x.fillStyle = 'rgba(96,88,72,.94)'; x.fillRect(-L / 2, -21, L, 42); x.fillStyle = 'rgba(180,172,146,.24)';
    for (let i = 0; i < 9; i++) x.fillRect(-L / 2 + r() * L, -21, 2, 42); x.fillRect(-L / 2, -21, L, 5); x.restore();
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.35), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  m.position.set(.5, 2.02, -1.66); m.rotation.x = -.13; return m;
}

/** Dot, wound twice round the transmit key and drawn out thin across the desk until it lies under the wrong word. */
function wound(key, tips, size) {
  const at = V().setFromMatrixPosition(key).add(V(0, .088, 0)), L = [], to = p => [(p.x - at.x) / size, (p.y - at.y) / size, (p.z - at.z) / size];
  const rod = (a, b, ra, rb) => L.push([...to(a), ra / size, ...to(b), rb / size]);
  const turn = k => { const a = -3.6 + k * 11.6; return V(at.x + Math.cos(a) * .061, at.y + .014 + .036 * k, at.z - Math.sin(a) * .061); };
  for (let i = 0; i < 17; i++) rod(turn(i / 17), turn((i + 1) / 17), .0105 + .0035 * Math.sin(i * .9), .0105 + .0035 * Math.sin((i + 1) * .9));
  // The weight of it: a slack belly over the far edge of the cap, and a tail that has already let go of the box.
  const top = V(at.x + .012, at.y + .064, at.z - .02), belly = V(at.x + .052, at.y + .05, at.z - .03);
  rod(turn(1), top, .017, .023); rod(top, belly, .023, .029);
  const tail = [turn(0), V(at.x - .1, at.y - .004, at.z + .03), V(at.x - .128, at.y - .012, at.z + .034)];
  rod(tail[0], tail[1], .0125, .008); rod(tail[1], tail[2], .008, .0125);
  // One long pull. It sags, thins, and swells again where it takes hold.
  const [a, z, end] = tips, curve = new THREE.CatmullRomCurve3([belly, V(lerp(belly.x, a.x, .34), at.y + .034, lerp(belly.z, a.z, .3) + .035), V(lerp(belly.x, a.x, .7), lerp(at.y, a.y, .5), lerp(belly.z, a.z, .7) + .03), a]);
  const n = 9, thick = [.029, .017, .0108, .0088, .0078, .0073, .0072, .0076, .009, .0125], P = [];
  for (let i = 0; i <= n; i++) P.push(curve.getPoint(i / n)); for (let i = 0; i < n; i++) rod(P[i], P[i + 1], thick[i], thick[i + 1]);
  rod(a, z, .0125, .0062); rod(z, end, .0062, .0098);
  return { at, shape: { melt: .006 / size, limbs: L } };
}

export default async function (ctx, plan) {
  const { kit, calm } = ctx, scene = new THREE.Scene(), tall = TALL();
  scene.environment = kit.ambient('#3c5b80', '#1b3654', '#0b0f18', .8);
  const [desk, lead, near] = await Promise.all([kit.model('tower-console'), kit.model('car'), kit.model('car-far')]); await breathe(2);
  scene.add(kit.sky(), skyline([...cityPlan(204, { near: 150, far: 1600, y: -137, seed: 8 }),
    ...behind(31, -28), [-57, -119, 24, 26, 172, -132], [46, -128, 32, 23, 176, -132]], { haze: .00091, k: .82 })); await breathe(2);
  const hoarding = page(14); hoarding.position.set(97, 38, -100); hoarding.rotation.y = -.55; scene.add(hoarding); await breathe(2);
  const trafficGroup = await traffic(ctx, [
    [V(-87, 4, -46), V(95, 13, -62), 9, 13], [V(120, 18, -100), V(-112, 9, -91), 12, 16],
    [V(39, 1, -34), V(-38, -8, -260), 11, 24], [V(-8, 9, -220), V(-19, 5, -32), 9, 22],
  ]); scene.add(trafficGroup); await breathe(2);

  // The console, its three pieces of glass, and where they face.
  const at = {}, box = V(1, 1, 1);
  if (desk) {
    desk.updateMatrixWorld(true);
    for (const n of ['screen_radar', 'screen_1', 'screen_2']) { const o = desk.getObjectByName(n); at[n] = o.matrixWorld.clone(); o.visible = false; }
    const old = new THREE.Mesh(desk.getObjectByName('screen_1').geometry, new THREE.MeshStandardMaterial({ color: '#04070a', roughness: .2 }));
    old.applyMatrix4(at.screen_1); scene.add(lamps(desk, { teal: 2.2, amber: 2.4 }), old);
  } else {
    at.screen_radar = place(0, 1.18, -.27, -.243); at.screen_2 = place(.672, 1.2, -.11, -.18, -.82);
    scene.add(kit.box(2.9, .8, .9, kit.mat('paint', { color: '#2b5a55' }), 0, .39, -.55));
  }
  const radio = instruments(kit, at); scene.add(radio.screen, radio.radar); await breathe(2);
  const maps = await deadSet(kit, scene, place(-.53, .8, .04, -.05, .36)); await breathe(2);
  const key = place(.015, .832, -.045, 0, .16), talk = talkKey(kit, scene, key); await breathe(2);
  await headset(kit, scene, at.screen_2.clone().multiply(place(.3, .15, .05, .06, .1, -.16))); await breathe(2);

  // Outside. Bay 17 was told left. It is on the wrong side of the lane, belly to the rain, and there is somebody there.
  const build = async (model, o) => { const g = new THREE.Group(); if (model) g.add(lamps(await compactSlowly(model), o)); else g.add(kit.box(2, .7, 4.4, kit.mat('paint'), 0, .6)); return g; };
  const bay = await build(lead, { teal: 7, white: 26, red: 9 }); await breathe(2);
  const kite = await build(near, { teal: 8, white: 20 }); await breathe(2);
  for (const x of [-.62, .62]) { const l = beam(kit, 9, 1.1, '#cfe6ff', .05); l.position.set(x, .66, 2.2); l.rotation.x = -PI / 2; bay.add(l); }
  const glare = beam(kit, 9, 1.5, '#ffe2b8', .12); glare.position.set(0, .7, 2.2); glare.rotation.x = -PI / 2; kite.add(glare);
  scene.add(mainOnly(ctx, bay), mainOnly(ctx, kite));
  const wash = new THREE.PointLight('#bfe2ff', 60, 12), under = new THREE.PointLight('#38e0d2', 30, 7); under.position.set(0, -1, .4); bay.add(under); scene.add(wash);

  const b = new Batch(kit), blue = kit.glow('#2f8fe8', 5), tired = kit.glow('#ff813c', 3);
  b.add(bev(13, .32, .38), 'paint', dark, 0, .95, -1.55).add(bev(12, .3, .5), 'metal', '#2a3541', 0, 3.1, -1.6);
  for (const x of [-4, -1.78, 1.94, 4.2]) {
    b.add(bev(.115, 3.67, .19), 'paint', '#1b2937', x, 1.68, -1.59, -.13).add(slab(.024, 3.4, .03), 'metal', '#36434f', x + .03, 1.7, -1.49, -.13);
    for (let i = 0; i < 10; i++) b.add(cyl(.016, .016, .021, 6), 'rust', '#9c633b', x, 1 + .22 * i, -1.393 - .029 * i, PI / 2);
  }
  b.add(slab(14, .2, 7), 'rubber', '#0b0f14', 0, -.12, 1.4);
  // The wiper that did it, parked where it died.
  b.add(limb([.95, .98, -1.46], [1.61, 1.77, -1.56], .021, .013), 'metal', '#11161b').add(limb([1.35, 1.22, -1.55], [1.87, 2.3, -1.69], .015, .013), 'rubber', '#090b0d'); await breathe(2);
  // The lane it should be in: two rows of lights bending away to the left of anybody flying at us.
  await breathe(2);
  for (const s of [-1, 1]) for (let j = 0; j < 38; j++) {
    const k = j / 37, z = -12 - j * 5, x = 9 + s * 3.1 - 10 * k + 7 * k * k;
    b.add(slab(.12, .1, 4.98), 'metal', dark, x, 1.1 + 6 * k, z).add(slab(.26, .12, 1.3), j === 3 && s < 0 ? tired : blue, null, x, 1.24 + 6 * k, z);
  }
  await breathe(2); const sign = kit.signFor('tower', { h: .25, px: 660 }); sign.position.set(tall ? -.1 : -1.13, tall ? 2.4 : 2.02, -1.3); scene.add(sign); await breathe(2);
  sign.face.material.roughness = .83; sign.face.material.bumpScale = .22;
  for (const s of [-1, 1]) b.add(slab(.028, .8, .03), 'rust', steel, sign.position.x + s * .4, sign.position.y + .48, -1.4, -.15);
  scene.add(await b.gather(), kit.cables([-3, 2.86, -1.4], [2.2, 2.95, -1.4], 5, { sag: .07, spread: .1 })); await breathe(2);
  const pane = wetGlass(kit); scene.add(pane); await breathe(2);
  const rain = kit.rain(2100, [26, 12, 20], { opacity: .17 }); rain.position.set(0, -4, -12.4); scene.add(rain);

  const p = (x, y) => V((x / 1024 - .5) * .56, (.5 - y / 585) * .32, .007).applyMatrix4(radio.screen.matrixWorld);
  radio.screen.updateWorldMatrix(true, false);
  const size = .3, pose = wound(key, [p(66, 462), p(330, 460), p(392, 456)], size), D = pose.at;

  const back = new THREE.DirectionalLight('#ff9a5e', .9); back.position.set(-2, 3, -6);
  scene.add(back, kit.spot('#4fd0e6', 5, [.05, 1.5, .5], [.1, .9, -.2], { angle: .8 }),
    kit.spot('#ffd59a', 6, [-1.5, 2.8, -.7], sign.position.toArray(), { angle: .5 }),
    kit.spot('#ffc98f', 2.6, [-.2, 2.1, .3], [-.62, 1.4, -.1], { angle: .3 }),
    kit.spot('#ffbf77', 5, [1.15, 1.9, .5], [.62, .86, .12], { angle: .7 }));
  for (const [x, y, z, w, h, c, k] of [[.42, .24, .2, .06, .5, '#ffb65c', 7], [-.35, .5, -.1, .5, .07, '#7fe0ff', 6], [0, .62, .1, .7, .1, '#dff2ff', 6], [-.2, .1, .5, .05, .44, '#3fa6ff', 4], [.2, .5, -.6, .9, .06, '#ff8a4a', 5]])
    scene.add(kit.card(w, h, c, k, [D.x + x, D.y + y, D.z + z], D.toArray()));

  const cam = tall ? { pos: V(.17, 1.66, 1.72), look: V(.285, 1.17, -.3) } : { pos: V(-.16, 1.47, .98), look: V(.04, 1.29, -.4) };
  let ui, last = -1, epoch = 0; const A = V(), E = new THREE.Euler();
  const room = {
    scene, radio, exposure: 1.45, bloom: .24, bed: 'city',
    camera: { ...cam, fov: 58, phoneFov: 70, sway: .03 },
    dot: { at: D, size, shape: pose.shape, turn: 0, look: p(200, 420) },
    demo: { object: radio.screen, label: 'Take the radio', focus: squareTo(radio.screen, .56, .32, .79),
      start(stage) { ui = start(ctx, stage, radio.screen, radio); }, update() { ui?.update(); }, stop() { ui?.stop(); ui = null; } },
    enter() { epoch = ctx.app.t; },
    update(t) {
      sign.update(t, calm); trafficGroup.update(t); rain.update(t);
      // Eight seconds of the wrong turn, the correction, away, and round again.
      const s = calm ? 2 : Math.max(0, t - epoch) % 19, close = ease(span(s, 0, 8)), fix = ease(span(s, 8.4, 12.4)), gone = span(s, 9.4, 13.2) ** 2, back = ease(span(s, 13.4, 19));
      if (s < 13.4) { bay.position.set(lerp(1.75, 1.2, close) + 13 * gone, lerp(2.62, 2.5, close) + 6.4 * gone, lerp(-9.4, -8.5, close) + 2 * fix); bay.rotation.set(.1, lerp(-.62, .75, fix), lerp(.6, -.72, fix) + .05 * Math.sin(t * 1.7)); }
      else { bay.position.set(lerp(16, 1.75, back), lerp(9, 2.62, back), lerp(-96, -9.4, back)); bay.rotation.set(.1, lerp(-.12, -.62, back), .6 * span(back, .7, 1)); }
      const flinch = s < 13.4 ? ease(span(s, 1, 9)) : 1 - back;
      kite.position.set(lerp(-3.1, -4.6, flinch), lerp(3.05, 4.5, flinch), -12.4); kite.rotation.set(-.42 - .2 * flinch, 1.25 + .3 * flinch, .22 + .3 * flinch);
      wash.position.copy(bay.position).add(A.set(-.9, .2, 3.4)); wash.intensity = 60 * (1 - gone);
      talk.cap.position.y = key.elements[13] + .121 - .003 * Math.sin(t * .7) ** 8;
      tired.color.set('#ff813c').multiplyScalar(!calm && t % 8 > 7.4 && Math.sin(t * 38) > 0 ? .08 : 3);
      radio.story(s < 8.4 || s > 13.4 ? 1 : 0);
      if (Math.abs(t - last) > .066) { radio.paint(t, t * 1.68); last = t; }
    },
    dispose() { sign.dispose(); radio.dispose(); hoarding.material.map.dispose(); pane.material.map.dispose(); talk.map.dispose(); maps.forEach(m => m.dispose()); },
  };
  room.update(0); return room;
}
