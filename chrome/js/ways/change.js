// Loose change. One shared track for the camera, both rails, the gate trips
// and the coins. Times are in runs of one coin, not in elapsed frames.
// Dot is never a ball in here: it is one wet strand slung from coin to coin,
// sagging in the gaps and dripping between the rails.
import * as T from 'three';
import { Build, paper } from '../places/booths.js';
import { ease, span, clamp, lerp, rng } from '../engine/maths.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const PI = Math.PI, N = 9, gap = .22 / 7, tail = gap * (N - 1);
const trips = [.138, .488, .838], radius = .156, END = .775, PACE = (1 + tail) / (END - .17);
const smooth = (x, a, b) => ease(span(x, a, b));
const axial = [PI / 2, 0, 0];

function track(t, out) {
  const row = clamp(Math.floor(t / .35), 0, 2);
  const s = row === 1 ? -1 : 1, f = t - .35 * row, y = 3.4 - 2.24 * row;
  if (f <= .24) return out.set(s * (f * 4 / .24 - 2), y - f / .24, 0);
  if (row === 2) {
    const q = (f - .24) / .06;
    return out.set(2 + .48 * (1 - Math.exp(-q * 2)), y - 1 - .24 * q - 1.4 * q * q, 0);
  }
  const a = PI * (f - .24) / .11;
  return out.set(s * (2 + .62 * Math.sin(a)), y - 1.62 + .62 * Math.cos(a), 0);
}

export default async function (ctx, A, B) {
  const { app, kit, phone, dot, audio, calm } = ctx, scene = new T.Scene(), b = new Build(kit);
  const night = kit.mat('paint', { color: '#1b3a42', grime: .62, rust: .13 });
  const dark = kit.mat('metal', { color: '#363636', grime: .9 });
  const iron = kit.mat('metal', { color: '#869498', rust: .55, rough: .38 });
  const brass = kit.mat('metal', { color: '#e3953f', rough: .31, metal: .7, grime: .7 });
  const red = kit.mat('paint', { color: '#93271c', rust: .68 });
  const cable = kit.mat('rubber'), hot = kit.glow('#ff7522', 5), cold = kit.glow('#91ecff', 3);
  scene.background = new T.Color('#03090d'); scene.fog = new T.FogExp2('#091418', .046);
  scene.environment = kit.ambient('#365a64', '#32241e', '#13171a', 1.2);
  const r = rng(814), pos = V(), p = V(), look = V(), q = V(), slot = A.slot;
  const gates = [], wheels = [], lamps = [];
  function pivot(x, y, z) {
    const g = new T.Group(); scene.add(g); g.position.set(x, y, z); return g;
  }
  function spindle(q, x, y, z, size) {
    for (const [mat, k, d] of [[dark, 1.28, 0], [brass, 1, .04], [iron, .64, .087]]) {
      q.cyl(mat, size * k, size * k, .082, x, y, z + d, { rot: axial, seg: 28 });
    }
    q.bolt(dark, x, y, z + .14, size * .39);
  }
  // Riveted back plates, leaking supply lines and punched vent slots.
  b.box(dark, 17, 15, .14, 0, 0, -1.52);
  for (let i = -3; i <= 3; i++) {
    const x = i * 1.87;
    b.box(night, 1.84, 12, .08, x, 0, -1.38, { r: .024, wx: x });
    for (let j = -5; j < 6; j++) b.bolt(iron, x - .8, j, -1.327, .05);
    for (let j = 0; j < 5; j++) b.cyl([iron, dark, brass][j % 3], .025, .025, 12, x - .69 + .085 * j, 0, -1.25, { seg: 9 });
    for (let j = -3; j <= 3; j++) {
      b.box(dark, .53, .09, .21, x - .5, j * 1.7, -1.24);
      const broken = r() < .31;
      for (let k = 0; k < 7; k++) {
        if (broken && r() < .5) continue;
        b.box(r() < .053 ? hot : cable, .6, .047, .04, x + .34, j * 1.7 + .13 * k, -1.32, { r: 0, rot: [0, 0, broken ? r() * .19 : 0] });
      }
      if (broken) b.box(iron, .74, .175, .027, x + .33, j * 1.7 + .28, -1.288, { rot: [0, 0, -.14], r: .01 });
    }
  }
  for (let row = 0; row < 3; row++) {
    const s = row === 1 ? -1 : 1, start = .35 * row;
    const pts = [], end = .24;
    for (let k = 0; k <= 48; k++) pts.push(track(start + end * k / 48, p).toArray());
    for (const z of [-.096, .096]) {
      const rail = pts.map(([x, y], i) => {
        const first = pts[Math.max(0, i - 1)], last = pts[Math.min(48, i + 1)];
        const a = Math.atan2(last[1] - first[1], last[0] - first[0]);
        return [x + s * .158 * Math.sin(a), y - s * .158 * Math.cos(a), z];
      });
      b.tube(z < 0 ? iron : brass, rail, .046, { n: 72, seg: 12 });
    }
    for (let i = 0; i <= 8; i++) {
      track(start + i * .03, p);
      b.box(iron, .083, .064, .42, p.x, p.y - .212, 0, { rot: [0, 0, -s * .245] })
        .cyl(dark, .078, .078, 1.21, p.x, p.y - .29, -.60, { rot: axial })
        .bolt(brass, p.x, p.y - .272, .039, .052);
    }
    // Trip fingers: the marble pushes the shoe, lifting the weighted tail.
    track(trips[row], p);
    const gate = pivot(p.x, p.y + .61, 0), a = new Build(kit);
    gates.push(gate);
    a.box(red, .082, .68, .11, 0, -.21, 0, { r: .024 })
      .cyl(iron, .085, .085, .26, 0, -.514, 0, { rot: axial })
      .box(iron, .86, .072, .08, s * .37, .02, -.15)
      .cyl(brass, .19, .21, .26, s * .78, .02, -.15, { rot: axial, seg: 28 });
    spindle(a, 0, 0, .034, .136); a.done(gate, { index: false });
    b.cyl(dark, .096, .096, 1.32, p.x, p.y + .61, -.65, { rot: axial });
    const lamp = new T.Mesh(new T.SphereGeometry(.046, 16, 10), kit.glow('#ff4c19', 3));
    lamp.position.set(s * .78, .02, -.008); gate.add(lamp); lamps.push(lamp);
    // Seven pockets, one bead per pitch. The outside guide supplies the
    // centripetal force; without it the balls would fly off the bend.
    const cx = row === 2 ? 1.68 : s * 2, cy = 1.78 - 2.24 * row;
    const wheel = pivot(cx, cy, -.42), w = new Build(kit);
    wheels.push(wheel);
    if (row < 2) {
      for (const z of [-.096, .096]) {
        const loop = [];
        for (let k = 0; k <= 32; k++) loop.push([cx + s * .778 * Math.sin(PI * k / 32), cy + .778 * Math.cos(PI * k / 32), z]);
        b.tube(iron, loop, .046, { n: 56, seg: 10 });
      }
      for (let k = 0; k <= 4; k++) b.at([cx, cy, 0], [0, 0, -s * k * PI / 4], a => {
        a.box(dark, .094, .093, .36, 0, .834, 0).bolt(brass, 0, .838, .193, .054);
        a.cyl(dark, .053, .068, 1.31, 0, .876, -.65, { rot: axial });
      });
      for (let j = 0; j < 7; j++) w.at([0, 0, 0], [0, 0, (j * 2 + 1) * PI / 7], a => {
        a.cyl(dark, .082, .066, .54, 0, .613, .262, { rot: axial });
        a.cyl(brass, .078, .078, .205, 0, .613, .418, { rot: axial });
        a.bolt(iron, 0, .613, .55, .05);
      });
    }
    w.geo(brass, new T.TorusGeometry(.56, .065, 8, 56));
    for (let j = 0; j < 24; j++) w.at([0, 0, 0], [0, 0, j * PI / 12], z => {
      z.box(j === 0 ? red : iron, .082, .142, .147, 0, .624, 0, { r: .009 });
      if (!(j % 4)) z.box(brass, .086, .51, .078, 0, .31, 0);
    });
    spindle(w, 0, 0, .04, .175); w.done(wheel, { index: false });
    b.cyl(dark, .13, .13, 1, cx, cy, -.93, { rot: axial });
    b.tube(cable, [[-4, cy, -.8], [-1.7, cy - r(), -.9], [.8, cy - .65, -1.06], [4, cy + .4, -.83]], .041);
    b.at([-.63, cy, -.86], [0, 0, row === 1 ? -.07 : .012], a => {
      a.box(dark, 2.74, .16, .33, 0, 0, -.19);
      a.box(row % 2 ? cold : hot, 2.5, .045, .05);
      for (const x of [-1.25, 1.25]) a.box(iron, .12, .137, .12, x, 0, 0).bolt(brass, x, 0, .065, .031);
      for (let j = -5; j <= 5; j++) a.box(dark, .023, .143, .027, j * .213, 0, .043, { rot: [0, 0, j === 4 ? -.38 : 0] });
    });
  }
  const die = paper(512, 128, x => {
    x.fillStyle = '#a97a39'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#2c1509';
    x.font = 'bold 86px "DIN Condensed", sans-serif'; x.fillText('COIN RETURN', 50, 96, 412);
    x.strokeStyle = x.fillStyle; x.lineWidth = 4; x.strokeRect(9, 9, 494, 110);
    for (let i = 0; i < 450; i++) x.fillRect(r() * 512, r() ** 4 * 128, r() * 7, r() * 2);
  });
  b.box(red, 1.64, .58, .18, 1.07, -3.42, .34, { r: .052 });
  b.geo(new T.MeshStandardMaterial({ map: die }), new T.PlaneGeometry(1.32, .33), 1.07, -3.42, .437);
  for (const x of [.35, 1.79]) {
    b.bolt(brass, x, -3.42, .43, .044);
    b.cyl(dark, .048, .06, 1.69, x, -3.42, -.58, { rot: axial });
  }
  b.cyl(dark, .288, .284, 2.46, 2.42, -4.91, 0, { open: true, seg: 36 });
  b.box(night, 12, .45, 4, 0, -4.99, .14, { r: .045 });
  for (const y of [-3.37, -3.71, -4.61]) {
    b.cyl(iron, .36, .36, .11, 2.42, y, 0, { open: true, seg: 36 });
    b.box(dark, .4, .083, 1.1, 2.42, y, -.8);
    b.bolt(dark, 2.42, y, .36, .05);
  }
  b.lathe(brass, [[.29, -3.7], [.29, -3.15], [.65, -2.76], [.68, -2.7], [.68, -2.66], [.63, -2.66], [.24, -3.14], [.24, -3.7]], 2.42);
  b.done(scene, { cast: false, index: false });
  const amber = new T.PointLight('#ff903d', 40, 7), blue = new T.PointLight('#60dfff', 34, 8);
  scene.add(amber, blue, kit.card(.8, 12, '#fff0ca', 6, [-2, 1, 2]), kit.card(1, 10, '#98edff', 4, [3, 2, 1]));
  const front = new T.PointLight('#fff1dc', 13, 7); scene.add(front);
  // The change itself: worn, no country, no king. Copper, brass and nickel.
  const facing = paper(256, 256, (x, w) => {
    const c = w / 2; x.fillStyle = '#b9b2a4'; x.fillRect(0, 0, w, w); x.translate(c, c); x.lineWidth = 11; x.strokeStyle = '#f6efdf'; x.beginPath(); x.arc(0, 0, 116, 0, 7); x.stroke(); x.lineWidth = 5; x.strokeStyle = '#4d463a'; x.beginPath(); x.arc(0, 0, 105, 0, 7); x.stroke();
    x.fillStyle = '#efe6d2'; for (let i = 0; i < 40; i++) { x.beginPath(); x.arc(94 * Math.cos(i * PI / 20), 94 * Math.sin(i * PI / 20), 4, 0, 7); x.fill(); }
    x.font = '700 150px "Bodoni 72",Didot,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#433b2e'; x.fillText('1', 4, 9); x.fillStyle = '#fff6e2'; x.fillText('1', 0, 4);
    x.globalAlpha = .22; for (let i = 0; i < 70; i++) { x.strokeStyle = r() < .5 ? '#2e261b' : '#fffaf0'; x.lineWidth = 1 + r(); x.beginPath(); const a = r() * 7, d = r() * 110; x.moveTo(d * Math.cos(a), d * Math.sin(a)); x.lineTo(d * Math.cos(a) + r() * 50 - 25, d * Math.sin(a) + r() * 24 - 12); x.stroke(); }
    for (let i = 0; i < 30; i++) { x.fillStyle = '#35422f'; const a = r() * 7; x.beginPath(); x.ellipse(104 * Math.cos(a), 104 * Math.sin(a), 3 + r() * 14, 2 + r() * 5, a + 1.57, 0, 7); x.fill(); }
  }), edging = paper(256, 16, (x, w, h) => { for (let i = 0; i < 128; i++) { x.fillStyle = i % 2 ? '#fff' : '#574b3a'; x.fillRect(i * 2, 0, 2, h); } });
  const rim = new T.MeshStandardMaterial({ map: edging, metalness: .85, roughness: .4 }), flat = new T.MeshStandardMaterial({ map: facing, metalness: .72, roughness: .34, bumpMap: facing, bumpScale: 1.4 });
  const minted = new T.CylinderGeometry(.151, .151, .046, 48);
  const metals = ['#f0b04a', '#dd7a45', '#f3bd5e', '#d8dcda', '#eaa63f', '#c96a3c'].map(c => new T.Color(c)), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), Z = new T.Vector3();
  const coins = (n, into) => {
    const m = new T.InstancedMesh(minted, [rim, flat, flat], n); m.frustumCulled = false; for (let i = 0; i < n; i++) m.setColorAt(i, metals[(i * 5 + (i >> 2)) % 6]);
    m.put = (i, x, y, z, k, a, b, c) => m.setMatrixAt(i, M.compose(Z.set(x, y, z), Q.setFromEuler(E.set(a, b, c, 'YXZ')), Z.clone().setScalar(k))); into.add(m); for (let i = 0; i < n; i++) m.put(i, 0, -99, 0, 0, 0, 0, 0); return m;
  };
  const purse = coins(N, scene), incoming = coins(7, A.scene), outgoing = coins(54, B.scene);
  const start = dot.position.clone(), turn = dot.rotation.y, size = dot.scale, floor = dot.floor, first = dot._snap();
  const dest = B.dot.at, mouth = slot.clone();
  const entryEye = slot.clone().add(V(.018, .004, .055));
  const frame = { pos, look, fov: 40, phoneFov: 56 }, showA = { scene: A.scene }, showB = { scene: B.scene }, inside = { scene };
  // Dot, written straight in world units and handed over in the frame it is standing in.
  const gone = [0, -.4, 0, -.4, 0, -.4, 0, -.4], noSlab = [0, .2, 0, 0, 0, 0, -.4, 0], L = Array.from({ length: 32 }, () => [...gone]), SL = Array.from({ length: 6 }, () => [...noSlab]);
  const limb = (i, a, ra, c, rc) => { const l = L[i]; l[0] = a.x; l[1] = a.y; l[2] = a.z; l[3] = ra; l[4] = c.x; l[5] = c.y; l[6] = c.z; l[7] = rc; };
  const local = (l, o, k, ang) => { const c = Math.cos(ang), n = Math.sin(ang); for (const j of [0, 4]) { const x = (l[j] - o.x) / k, y = (l[j + 1] - o.y) / k, z = (l[j + 2] - o.z) / k; l[j] = x * c - z * n; l[j + 1] = y; l[j + 2] = x * n + z * c; l[j + 3] /= k; } return l; };
  const target = { L: [], S: [], melt: B.dot.shape.melt ?? .08 }; { const l = B.dot.shape.limbs || [], q = B.dot.shape.slabs || []; for (let i = 0; i < 32; i++) target.L.push(l[i] ? [...l[i]] : [...(l[i % l.length] || gone)].map((v, j) => j % 4 === 3 ? -.16 : v)); for (let i = 0; i < 6; i++) target.S.push(q[i] ? [...q[i], 0].slice(0, 8) : [0, .02, 0, .01, .01, .01, -.4, 0]); }
  const pts = Array.from({ length: 33 }, () => V()), norm = V(), wob = (i, t) => calm ? 0 : Math.sin(t * 5.1 + i * 2.3) * .6 + Math.sin(t * 8.3 + i * 1.1) * .4;
  const angleAt = t => { let a = 0; for (let j = 0; j < 3; j++) a -= (j === 1 ? -1 : 1) * clamp(t - .35 * j, j ? 0 : -1, .35) * 16.67 / .151; return a; };
  const events = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) events.push({ at: trips[j] + i * gap, pan: j === 1 ? -.3 : .3, name: i ? 'clink' : 'clunk' });
  let rolled = false;
  let previous = -1;
  return { sets: [scene],
    seconds: 6, flood: 0, bloom: .2, black: 0,
    update(u, dt, t) {
      const run = (u - .17) * PACE;
      incoming.visible = u < .17; outgoing.visible = u >= END; if (B.pour) B.pour.intensity = 0;
      this.black = Math.max(1 - smooth(Math.abs(u - .17), 0, .014), 1 - smooth(Math.abs(u - END), 0, .008));
      if (u < .17) {
        A.update?.(t, dt);
        const k = u / .17, zoom = smooth(k, .08, 1), melt = smooth(k, 0, .30), lead = smooth(k, .10, .30) * .12 + span(k, .24, .84) * 1.52;
        this.bloom = A.bloom; this.exposure = A.exposure;
        // Everything it was wearing runs into one strand standing on the floor; that rears up, arcs over and goes in at the slot.
        const along = (s, o) => { const f = clamp(s), rise = Math.sin(f * PI); o.lerpVectors(start, mouth, f); o.y += .34 * rise + .74 * (1 - f) ** 3; if (s < 0) { o.y = start.y + Math.max(.03, .74 + s * 1.5); o.x += .09 * Math.sin(s * 9 + 1); } o.z += .55 * rise; o.x += .05 * Math.sin(s * 19 + t * 3) * rise; o.y += .05 * Math.sin(s * 13 - t * 4) * rise; if (s > 1) o.z -= (s - 1) * 1.6; return o; };
        for (let i = 0; i <= 32; i++) along(lead - i * .0193, pts[i]);
        dot.position.copy(start); dot.scale = size; dot.rotation.set(0, turn, 0); dot.floor = floor; dot.m = 1; dot.shape = 'custom';
        for (let i = 0; i < 32; i++) {
          const f = clamp(lead - i * .0193), w = (j => .012 + .085 * (1 - f) + .020 * Math.sin(j * 1.9) * (1 - f))(i) * (1 - .55 * smooth(f, .7, 1)), k1 = smooth(k, 0, .27);
          limb(i, pts[i], w, pts[i + 1], w * .94); local(L[i], start, size, turn); for (let j = 0; j < 8; j++) L[i][j] = lerp(first.L[i][j], L[i][j], k1);
        }
        for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) SL[i][j] = lerp(first.S[i][j], j < 3 ? first.S[i][j] * .6 : j === 6 ? -.3 : j === 7 ? first.S[i][7] : 0, smooth(k, .02 + .03 * i, .34 + .03 * i));
        dot._write(L, SL, lerp(first.melt, .035, melt) + .13 * Math.sin(PI * smooth(k, 0, .30)), 0);
        for (let i = 0; i < 7; i++) { const s = lead + .04 - i * .087; along(s, p); incoming.put(i, p.x + .05 * Math.sin(i * 4), p.y + .03 * Math.cos(i * 3), p.z + .035, s < .02 ? 0 : .235 * smooth(s, .02, .2), PI / 2 + (1 - smooth(s, .75, 1)) * Math.sin(i + t * 5), 0, s * 9 + i); }
        incoming.instanceMatrix.needsUpdate = true;
        pos.lerpVectors(A.camera.pos, entryEye, zoom); look.lerpVectors(A.camera.look, slot, zoom);
        frame.fov = lerp(A.camera.fov, 44, zoom); frame.phoneFov = lerp(A.camera.phoneFov, 63, zoom);
        app.view(null, frame); rolled = false; return showA;
      }
      if (u >= END) {
        B.update?.(t, dt); const f = span(u, END, 1); if (B.caught) { B.caught.position.y += 2.4 * (1 - smooth(f, .10, .42)); B.caught.rotation.x += 9 * (1 - smooth(f, .10, .55)); B.trail.visible = f > .92; }
        const k = smooth(f, .22, 1), tilt = B.deck ? B.deck.rotation.z : 0;
        this.exposure = B.exposure; this.bloom = B.bloom;
        // Low and close: a rope of chrome and small change comes down out of the dark, hits the marble and spreads.
        pos.set(dest.x - .62, .58, dest.z + (phone ? 3.6 : 2.55)).lerp(B.camera.pos, k); look.set(dest.x + .02, .74, dest.z).lerp(B.camera.look, k);
        frame.fov = lerp(44, B.camera.fov, k); frame.phoneFov = lerp(60, B.camera.phoneFov, k); app.view(null, frame);
        if (B.pour) B.pour.intensity = 46 * (1 - smooth(f, .55, 1));
        dot.position.copy(dest); dot.scale = B.dot.size; dot.rotation.set(0, B.dot.turn || 0, tilt); dot.floor = B.dot.floor ?? 0; dot.m = 1; dot.shape = 'custom';
        if (f >= .999) { if (B.trail) B.trail.visible = true; dot.to(B.dot.shape, 0); return showB; }
        const tip = 2.35 - 2.35 * Math.min(1, (f + .045) / .20) ** 1.7, tail0 = 2.6 - 2.62 * smooth(f, .22, .50), g = smooth(f, .46, .93), spread = smooth(f, .13, .46);
        for (let i = 0; i <= 26; i++) { const s = i / 26, y = Math.max(.03, lerp(tip, tail0, s)), a = 1 - s; pts[i].set(dest.x + .075 * Math.sin(y * 4.6 + t * 4) * a, y, dest.z + .06 * Math.cos(y * 3.9 + t * 3)); }
        for (let i = 0; i < 26; i++) { const s = i / 26, w = lerp(.082, .026, s) * (1 + .42 * Math.sin(i * 1.13 + t * 2.4)) * (tail0 < .1 ? 1 - smooth(f, .46, .6) * .5 : 1); limb(i, pts[i], w, pts[i + 1], w * .72); }
        for (let i = 26; i < 32; i++) { const a = i * 1.05 + .3, d = .50 * spread; p.set(dest.x + d * Math.cos(a), .02 + .34 * Math.sin(spread * PI) * (i % 2 ? 1 : .5), dest.z + d * .7 * Math.sin(a)); q.set(dest.x, .02, dest.z); limb(i, q, .05 * spread, p, .026 * spread); }   // the crown of the splash
        for (let i = 0; i < 32; i++) { local(L[i], dest, B.dot.size, B.dot.turn || 0); for (let j = 0; j < 8; j++) L[i][j] = lerp(L[i][j], target.L[i][j], smooth(f, .44 + .005 * i, .78 + .005 * i)); }
        for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) SL[i][j] = i < 3 ? (j === 7 || j < 3 ? target.S[i][j] : target.S[i][j] * lerp(.02, 1, i ? smooth(f, .3 + .1 * i, .9) : Math.max(spread * .8, g))) : target.S[i][j];
        dot._write(L, SL, lerp(.075, target.melt, g), 0);
        for (let i = 0; i < 54; i++) {
          const a = i * 2.4, late = (i % 27) * .011, fall = span(f, late - .06, late + .13), out = span(f, late + .13, late + .42), d = (.16 + i % 9 * .115) * (1 - (1 - out) ** 2.4), hop = Math.abs(Math.sin(out * PI * 2.5)) * .30 * (1 - out) ** 1.6;
          const low = out > .97 ? 1 : 0, away = 1 - smooth(f, .74 + (i % 7) * .03, .97);
          outgoing.put(i, dest.x + .10 * Math.sin(i * 7) * (1 - out) + Math.cos(a) * d, .012 + 2.55 * (1 - fall * fall) + hop, dest.z + .08 * Math.cos(i * 5) * (1 - out) + Math.sin(a) * d * .72, (.32 + i % 4 * .05) * away, (1 - low) * (i + f * 34) * (1 - out) + (i % 3) * .02, a, 0);
        }
        outgoing.instanceMatrix.needsUpdate = true;
        if (previous < 1 + tail && f > .16) { audio.play('splash'); audio.play('coin', { k: .8 }); previous = 2; }
        return showB;
      }
      this.bloom = .22; this.exposure = 1.72;
      if (previous >= 0) for (const e of events) if (previous < e.at && run >= e.at) audio.play(e.name, { pan: e.pan, k: .47 });
      if (!rolled) { rolled = true; audio.play('roll', { k: .8 }); }
      previous = run;
      for (let i = 0; i < N; i++) { const s = run - i * gap; track(s, p); purse.put(i, p.x, p.y, 0, s > 1.12 ? 0 : 1, PI / 2, 0, 0); M.compose(Z.copy(p), Q.setFromEuler(E.set(PI / 2, angleAt(s) + i, 0, 'XYZ')), V(1, 1, 1).multiplyScalar(s > 1.12 ? 0 : 1)); purse.setMatrixAt(i, M); }
      purse.instanceMatrix.needsUpdate = true;
      // The strand: over the shoulder of a coin, down into the gap, up over the next.
      const crest = (s, o, r) => { track(s + .003, q); track(s - .003, o); norm.set(-(q.y - o.y), q.x - o.x, 0).normalize(); if (norm.y < 0 && Math.abs(norm.x) < .8) norm.multiplyScalar(-1); track(s, o); return o.addScaledVector(norm, r); };
      let y0 = 9, x0 = 9, x1 = -9;
      for (let i = 0; i < N - 1; i++) {
        const s = run - i * gap, fat = [.62, .86, 1.12, 1.42, 1.62, 1.30, 1.02, .76][i], a = pts[0], c = pts[1], m = pts[2], d = pts[3], live = s < 1.03;
        crest(s, a, .098); crest(s - gap, c, .098); a.z = c.z = .040; const sag = .060 + .036 * fat + .018 * wob(i + 3, t), e = pts[4]; track(s - gap * .34, m); track(s - gap * .68, e); m.y -= sag; e.y -= sag * .92; m.z = .07 + .03 * wob(i, t * .7); e.z = .06 - .02 * wob(i, t * .6);
        d.copy(m).lerp(e, .5); const run1 = (t * .55 + i * .37) % 1, hang = calm ? .16 : .07 + .33 * run1 * fat; d.y -= hang; d.x += .02 * wob(i, t);
        const r0 = live ? 1 : 0; limb(i * 4, a, .018 * r0, m, .050 * fat * r0); limb(i * 4 + 1, m, .050 * fat * r0, e, .056 * fat * r0); limb(i * 4 + 2, e, .046 * fat * r0, c, .018 * r0); q.copy(m).lerp(e, .5); limb(i * 4 + 3, q, .012 * r0, d, (.012 + .020 * run1) * r0);
        if (!live) for (let j = 0; j < 4; j++) { const l = L[i * 4 + j]; l[3] = l[7] = -.3; }
        else for (const o of [a, c, m, d]) { y0 = Math.min(y0, o.y - .12); x0 = Math.min(x0, o.x); x1 = Math.max(x1, o.x); }
      }
      if (y0 > 8) { y0 = -4; x0 = x1 = 2.4; }
      p.set((x0 + x1) / 2, y0, 0); for (const l of L) { local(l, p, 1, 0); if (l[3] < -.2) { l[0] = l[4] = l[2] = l[6] = 0; l[1] = l[5] = .1; } } for (const q of SL) q.splice(0, 8, ...noSlab);
      dot.position.copy(p); dot.scale = 1; dot.rotation.set(0, 0, 0); dot.floor = -1; dot.m = 1; dot.shape = 'custom'; dot._write(L, SL, .085, 0);
      for (let j = 0; j < 3; j++) {
        let lift = 0, teeth = 0, light = 0;
        for (let i = 0; i < N; i++) {
          const d = run - i * gap - trips[j];
          lift = Math.max(lift, smooth(d, -.014, .01) * (1 - smooth(d, .013, .043)));
          teeth += smooth(d, .094, .125);
          light = Math.max(light, 1 - smooth(Math.abs(d), 0, gap * .65));
        }
        const s = j === 1 ? -1 : 1;
        gates[j].rotation.z = s * lift * .98;
        wheels[j].rotation.z = j === 2 ? -teeth * PI / 12 : -s * PI * clamp(run - .24 - .35 * j, 0, .11 + tail) / .11;
        lamps[j].material.color.set('#ff681c').multiplyScalar(1 + (calm ? 0 : light * 3));
      }
      const follow = clamp(run - tail * .5, 0, .983);
      track(follow, look);
      look.multiplyScalar(.5).addScaledVector(track(follow - .066, p), .25).addScaledVector(track(follow + .066, q), .25);
      look.x *= .85;
      pos.set(look.x * .64 + Math.sin(run * 6) * .68, look.y + 1.05, (phone ? 5.2 : 3.93) + .48 * Math.sin(run * 7));
      look.y -= phone ? .19 : .052;
      frame.fov = 41; frame.phoneFov = 74; app.view(null, frame);
      amber.position.set(look.x - 1.27, look.y + 1.26, 1.54); blue.position.set(look.x + 1.48, look.y + .3, .85); front.position.set(look.x + .3, look.y + 1.1, 2.5);
      return inside;
    },
    dispose() {
      for (const m of [incoming, outgoing, purse]) { m.removeFromParent(); m.dispose(); } minted.dispose(); rim.dispose(); flat.dispose(); facing.dispose(); edging.dispose(); if (B.pour) B.pour.intensity = 0;
      scene.traverse(o => { if (o !== dot.mesh) o.geometry?.dispose(); });
      scene.environment.dispose(); die.dispose();
    }
  };
}
