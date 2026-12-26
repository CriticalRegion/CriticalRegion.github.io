import * as T from 'three';
import { breathe } from '../engine/breathe.js';
import { PLAN } from '../plan.js';
import { SIGNS } from '../engine/signs.js';
import { bump, clamp, ease, lerp, rng, span } from '../engine/maths.js';
import { track } from '../engine/motion.js';
import { column, crown, studio } from './lib/rise-metal.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const step = (x, a, b) => ease(span(x, a, b));
const rad = Math.PI / 180;


export function substitute(kit) {
  const g = new T.Group(), shell = kit.mat('paint', { color: '#b08848', rust: .6 }), steel = kit.mat('metal');
  function part(parent, name, geo, mat, x, y, z) {
    const m = geo ? new T.Mesh(geo, mat) : new T.Group();
    parent.add(m); m.name = name; m.position.set(x, y, z);
    return m;
  }
  part(g, 'body', new T.CylinderGeometry(.22, .245, .11, 40), shell, 0, .086, 0);
  part(g, 'skirt', new T.CylinderGeometry(.24, .248, .03, 40), kit.mat('rubber'), 0, .046, 0);
  const neck = part(g, 'neck', new T.CylinderGeometry(.022, .031, .14).translate(0, .06, 0), steel, 0, .158, .103);
  const lamp = part(neck, 'lamp', new T.CylinderGeometry(.064, .066, .11, 32).rotateX(1.57), shell, 0, .134, .072);
  part(lamp, 'lamp_centre', new T.CircleGeometry(.054, 32), kit.glow('#ffffe2', 2), 0, 0, .056);
  part(lamp, 'crack', new T.BoxGeometry(.006, .096, .002), steel, 0, 0, .058).rotation.z = .42;
  const tank = part(g, 'tank', new T.BoxGeometry(.36, .11, .15).translate(-.215, -.01, 0), steel, .214, .196, -.087);
  part(tank, 'tank_lid', new T.BoxGeometry(.38, .012, .16).translate(0, 0, .08), shell, -.214, .052, -.084);
  part(tank, 'tank_mouth', new T.BoxGeometry(.08, .01, .06).translate(-.04, 0, 0), shell, .04, .04, 0);
  return g;
}

// What is still standing in each room, straight out of the room itself. [model, x, y, z, turn, scale]
// x is towards the side Dot is not on; things with z above 0 lean out over the drop, a hand's width from the lens.
const KEEP = {
  coins:    [['coin-table', 1.75, 0, -.75, -.5, 1.05], ['chandelier', 1.25, 1.55, .85, .4, .92]],
  booths:   [['booth', 1.55, 0, -.35, -.42, 1.12], ['booth', 3.35, 0, -1.3, -.75, 1.12], ['booth', -2.3, 0, -2.5, .35, 1.1]],
  ring:     [['robot-left', 2.05, 0, -.35, -1.15, 1.18], ['robot-right', -3.05, 0, -1.75, 1.05, 1.0]],
  barber:   [['barber-chair', 1.55, 0, .35, -.75, 1.65]],
  desk:     [['council-window', 1.65, 0, -.55, -.38, 1.3], ['crowd', -2.6, 0, -1.7, .6, 1.12]],
  sleeper:  [['hospital-bed', 1.75, 0, -.1, -.95, 1.45]],
  tower:    [['tower-console', 1.75, 0, -.25, -.55, 1.4]],
  blocks:   [['rescue-tent', 1.55, 0, -3.1, -.32, .74], ['crowd', 1.9, 0, .2, -.8, .96]],
};
// The rooms on the way up. [room, which side its own things are on, what the metal becomes there (none: it is only passed)]
const ROUTE = [['coins', 1, 'coin'], ['booths', 1], ['ring', -1, 'glove'], ['barber', 1, 'bottle'], ['desk', -1, 'hand'], ['sleeper', -1], ['tower', 1, 'plane'], ['blocks', -1, 'house']];
/** The cut-away: a scene of its own. The engine compiles and warms it, so all that happens here is the building, in small steps. */
async function floors(ctx) {
  const { kit } = ctx, scene = new T.Scene();
  scene.background = new T.Color('#04090c'); scene.fog = new T.FogExp2('#0a171c', .034);
  scene.environment = kit.ambient('#5c737b', '#22303a', '#1a100b', 1);
  const slabs = kit.mat('concrete', { color: '#5d584e', damp: .9, grime: .8, soot: .35 }), rust = kit.mat('metal', { rust: .7 }), rubber = kit.mat('rubber');
  const route = ROUTE.map(([file]) => PLAN.find(p => p.file === file)), FLOOR = -1.42;
  const tint = new T.Color(), white = new T.Color('#ffeedd'), hung = [], r = rng(77);
  const floor = (plan, i) => {
    const g = new T.Group(), side = ROUTE[i][1];                       // side: where the room's own things are
    g.position.y = i * 4.8; scene.add(g);
    const sig = SIGNS[plan.file], sign = kit.signFor(plan.file, { h: .74, px: 640, letters: 'cut', colour: plan.colour, missing: [], dying: [], k: .9 });
    sign.position.set(-side * (ctx.camera.aspect < 1 ? 1.05 : 2.3), 1.98, -2.3);
    // a floor with its middle fallen in, and a ledge that still sticks out on one side
    g.add(sign, kit.box(12, .46, 4.2, slabs, 0, FLOOR - .23, -2.6), kit.box(4.6, .40, 2.3, slabs, side * 3.42, FLOOR - .20, .62), kit.box(12, 4.4, .3, slabs, 0, .75, -4.6));
    const bars = new T.InstancedMesh(new T.CylinderGeometry(.013, .013, .5, 6).rotateX(Math.PI / 2), rust, 26), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = V(), K = V(1, 1, 1);
    for (let j = 0; j < 26; j++) { E.set((r() - .3) * .9, (r() - .5) * .7, 0); K.z = .5 + r(); bars.setMatrixAt(j, M.compose(P.set((j - 12.5) * .31, FLOOR - .1 - r() * .24, j % 2 ? -.42 : -.38), Q.setFromEuler(E), K)); }
    g.add(bars);
    for (const d of [-1, 1]) g.add(kit.box(.24, 4.8, .4, rust, d * 4.4, .2, -4.2));
    g.add(kit.cables([-4.6, 2.75, -3.6], [4.6, 2.65, -3.4], 4, { sag: .05, seed: i }), kit.cables([side * 1.4, FLOOR - .3, -.3], [side * 2.9, FLOOR - 1.6, .2], 3, { sag: .5, seed: i + 40, spread: .5 }));
    g.visible = false;
    hung.push(...(KEEP[plan.file] || []).map(async ([name, x, y, z, turn, k]) => {
      const m = await kit.model(name); if (!m || g.userData.closed || g.visible) return;                 // too late for a room that is already in the picture: nothing pops in
      m.position.set(side * x, FLOOR + y, z); m.rotation.y = side * turn; m.traverse(o => { o.userData.kept = true; }); m.scale.setScalar(k); g.add(m);
    }));
    return { plan, g, sign, n: sig.text.length, side };
  };
  const levels = [];                                                     // one at a time, so the room below never stops
  for (const [i, plan] of route.entries()) { levels.push(floor(plan, i)); await breathe(); }
  // Three sets of lamps climb with us, so the number of lights never changes and nothing stops to recompile.
  const sets = [0, 1, 2].map(() => {
    const back = new T.PointLight('#fff', 0, 9), face = new T.PointLight('#fff', 0, 8);
    scene.add(back, face); return { back, face };
  });
  scene.add(new T.HemisphereLight('#a9c4d2', '#3a2417', .5));
  // Wait for what stands in the rooms. We are early, so there is time; only somebody who has already pressed Next should not wait long for it.
  let all = false, late = 0; Promise.all(hung).then(() => { all = true; }); const from = performance.now();
  while (!all) { const now = performance.now(); if (ctx.app.busy) late ||= now + 4000; if (late && now > late || now - from > 40000) break; await new Promise(done => setTimeout(done, 40)); }
  const hatch = new T.Group();
  hatch.position.y = route.length * 4.8;
  scene.add(hatch);
  const slats = new T.InstancedMesh(new T.BoxGeometry(.19,6,.24),rust,23);
  const transform = new T.Matrix4();
  for (let j=0;j<23;j++) slats.setMatrixAt(j,transform.makeTranslation((j-11)*.41,.43,-3.2));
  const warning = new T.PointLight('#ff3712',25,8);
  warning.position.set(0,.76,-2.7);
  const lamps = kit.glow('#ff8050',8), roofLight = kit.glow('#7a4837',.85);
  warning.position.y += hatch.position.y; scene.add(warning);
  hatch.add(slats,kit.box(9.6,5.9,.35,roofLight,0,.41,-4.3));
  for (const x of [-1.5,1.5]) hatch.add(kit.box(.43,.1,.18,lamps,x,-1.1,-2.88));
  for (const side of [-1,1]) for(let j=0;j<4;j++) {
    const r = .09 + j*.036, pipe = new T.Mesh(new T.CylinderGeometry(r,r,84,16),j%2 ? rust : kit.mat('rubber'));
    pipe.position.set(side*(3.57+j*.34),31,1.1+j*.09);scene.add(pipe);
  }
  const shine = studio(); scene.add(shine);
  scene.traverse(o => { if (o.isMesh) o.castShadow = false; });
  return {
    scene, shine,
    /** f: how many floors up we are */
    update(t, f) {
      hatch.visible = f > levels.length - 2.2; warning.intensity = hatch.visible ? 25 : 0;
      for (let i = 0; i < levels.length; i++) {
        const { sign, n, g, plan, side } = levels[i], d = f - i;
        g.visible = Math.abs(d) < 1.5;
        if (!g.visible) continue;
        const on = step(d, -1.3, -.62);
        sign.power = on; sign.update(t, ctx.calm); sign.scale.x = Math.min(1, 3.1 / sign.w);
        for (let j = 0; j < n; j++) sign.letter(j, step(d, -.95 + .36 * j / n, -.7 + .36 * j / n));
        const { back, face } = sets[i % 3]; tint.set(plan.colour);
        back.color.copy(tint); back.position.set(side * .5, i * 4.8 + 1.35, -3.35); back.intensity = 4 + 40 * on;
        face.color.copy(tint).lerp(white, .42); face.position.set(-side * .9, i * 4.8 + 1.7, 2.3); face.intensity = (4 + 58 * on) * (plan.file === 'gate' ? 3 : 1);
      }
    },
    dispose() {
      for (const { sign, g } of levels) { sign.dispose(); g.userData.closed = true; }
      scene.traverse(o => { if (o !== ctx.dot.mesh && !o.userData.kept) o.geometry?.dispose(); if(o.isInstancedMesh) o.dispose(); });
      scene.environment.dispose();
      lamps.dispose(); roofLight.dispose(); shine.material.dispose();
    },
  };
}

// The film, in seconds. Out of the water, up through the rooms, out on to the roof.
const LONG = 9.8, OUT = 1.6, ROOF = 7.35, FLOOR_H = 4.8, HEAD = .52, SIZE = 1.9;
const STOPS = [[0, 2.22], [2, 3.20], [3, 4.12], [4, 5.02], [6, 6.0], [7, 6.86]];                       // [which floor, when we are level with it]
const LAST = crown(1, 0), FIRST = crown(1, OUT), forms = [FIRST, ...ROUTE.flatMap(r => r[2] ? [r[2]] : []), LAST], times = [OUT - .1, ...STOPS.map(s => s[1]), ROOF + .1];
const floorAt = track([[OUT, -.84, 1.5], ...STOPS.map(([f, t]) => [t, f, .78]), [ROOF, 7.86, 1.45]]);
const speedAt = t => (floorAt(Math.min(ROOF, t + .01)) - floorAt(Math.max(OUT, t - .01))) / (Math.min(ROOF, t + .01) - Math.max(OUT, t - .01));
const across = track([[-2, 0], [-1, -.12], ...STOPS.map(([f]) => [f, -.72 * ROUTE[f][1]]), [8, 0], [9, 0]], { tight: true });
const beside = track([[0, 0], [OUT, .1], ...STOPS.map(([f, t]) => [t, .62 * ROUTE[f][1]]), [ROOF, .1], [LONG, 0]], { tight: true });
const swung = track([[OUT, 0], ...STOPS.flatMap(([, t], i) => [[t - .30, i % 2 ? .42 : -.42], [t + .30, i % 2 ? -.42 : .42]]), [ROOF, 0]], { tight: true });
const lift = track([[.50, 0, 0], [.80, .15, 1.4], [OUT, 2.5, 1.45 * FLOOR_H]], { free: true });
const G = 12, V0 = 1.45 * FLOOR_H, H0 = .22, UP = V0 / G, TOP = H0 + V0 * V0 / (2 * G), DOWN = ROOF + UP + Math.sqrt(2 * TOP / G);

export default async function rise(ctx, A, B) {
  const { dot, app, audio } = ctx, shaft = await floors(ctx), dusk = studio(7), dawn = studio(7);
  A.scene.add(dusk); B.scene.add(dawn);                                                                                    // hidden by the engine until we start; it has faded to nothing by the end
  const pos = V(), look = V(), head = V(), eye = V(), focus = V(), view = { pos, look, fov: 42, phoneFov: 65 }, state = { scene: A.scene };
  const style = document.createElement('style');
  style.textContent = 'body.rising :is(header,#lift-wrap,#back){visibility:hidden}body.rising #next{opacity:.58;padding:6px 10px}';
  const phone = c => c.phoneFov ?? Math.min(80, c.fov * 1.45), tall = ctx.camera.aspect < 1, pool = A.dot.at, home = B.dot.at;
  const reach0 = A.reachAt ? A.reachAt(0) : null, smooth = x => x * x * (3 - 2 * x);
  let last = -1, flow = null;
  const past = (t, at) => last < at && t >= at;

  /** Which two things it is between at this moment, and how far. */
  const metal = (t, o, end) => {
    if (end) return column(end, end, 0, o);
    let i = 0; while (i < forms.length - 2 && t > times[i + 1]) i++;
    const m = (times[i] + times[i + 1]) / 2, w = Math.min(.31, (times[i + 1] - times[i]) * .42), k = span(t, m - w, m + w);
    return column(forms[i], forms[i + 1], k, { ...o, swell: { at: lerp(2.7, -.1, span(t, m - .60, m)), k: bump(span(t, m - .60, m + .05)) } });
  };
  /** Where the lens is, measured from the metal: the same on both sides of every cut. */
  const frame = (t, x, speed) => { const s = beside(t), late = .30 * Math.tanh((speed - 5) / 6); eye.set(s - x, 1.15 - late, tall ? 7.2 : 4.4); focus.set(.10 * s - x * .9, .50 - late * 1.1, -.9); };      // the metal runs ahead when it surges, and the lens catches up

  return {
    seconds: ctx.calm ? 16 : LONG, flood: 0, sets: [shaft.scene, B.scene],
    update(u, dt) {
      const t = u * LONG;
      if (!flow) { flow = [dot.flow, dot.tail, dot.ground]; document.head.append(style); }
      document.body.classList.toggle('rising', t > .1 && t < LONG - .1);
      dot.visible = true;
      if (t < OUT) {
        // Lets go of the drum, runs back into the pool, and the pool stands up.
        state.scene = A.scene; A.update?.(app.t, dt); A.dim?.(1 - .9 * ease(span(t, .7, OUT - .1)));
        const h = lift(t), c = A.camera, S = A.dot.size, size = lerp(S, SIZE, ease(span(t, .5, OUT))), w = smooth(span(t, 0, 1.3));
        const back = smooth(span(t, 0, .46)), gone = ease(span(t, .30, .72)), stand = ease(span(t, .12, .95)), D = h / size;
        head.copy(pool); head.y += h; dusk.position.copy(head).y += .9; dusk.u.t.value = t; dusk.u.k.value = ease(span(t, .35, 1.45)); dusk.visible = t > .3;
        const src = A.reachAt ? back < 1 ? A.reachAt(1 - back) : reach0 : null, r = S / size, q = .12 * stand;
        const draw = l => { const o = l.slice(), n = j => { o[j] = lerp(o[j] * r, 0, gone); o[j + 1] = lerp(o[j + 1] * r, .1, gone) - D; o[j + 2] = lerp(o[j + 2] * r, 0, gone); o[j + 3] = lerp(o[j + 3] * r, -.12, gone); }; n(0); n(4); return o; };
        const extra = { limbs: gone < 1 && src ? src.limbs.map(draw) : [], slabs: [[0, .012 - D, .01, lerp(.47, .40, stand), .05, lerp(.27, .36, stand), 0, 1], [.18 * r, .01 - D, .1 * r, .34 * lerp(1, .8, stand), .04, .22, 0, 1]] };
        // up to 32 parts at once: while the arm is still coming home there is only a dome under it; the tongues come out of the dome when it has gone in
        const rear = ease(span(t, .66, 1.42)), splash = crown(rear, t, lerp(.22, 1, rear)), deepest = Math.max(D, .04), foot = [0, -D, 0, lerp(.02, .36, stand), 0, -D + .16 * stand, 0, lerp(.01, .24, stand)];
        const dome = [0, -D, 0, .24 * stand - .12 * (1 - stand), 0, .10 * stand, 0, .25 * stand - .12 * (1 - stand)];
        const limbs = gone < 1 && src ? [...extra.limbs, foot, dome] : [...column(splash, splash, 0, { deep: deepest }).limbs.map(l => { const o = l.slice(); for (const j of [0, 4]) o[j + 1] = Math.max(o[j + 1], -D); return o; }), foot];
        dot.to({ limbs, slabs: gone < 1 && src ? extra.slabs : [...extra.slabs, ...splash.slabs], melt: src ? lerp(src.melt, .15, ease(span(t, .02, .5))) : lerp(.15, .22, rear) }, 0);
        dot.scale = size; dot.floor = (A.dot.floor || 0) - D; dot.position.copy(head); dot.rotation.set(0, lerp(A.dot.turn || 0, 0, gone), 0);
        dot.glow = .008; dot.ripple = lerp(.15, .5, stand); dot.flow = lerp(1, .3, span(t, .3, .9)); dot.tail = 1 - span(t, 0, .3); dot.look(A.dot.look);
        frame(t, across(floorAt(OUT)), lift.velocity(t)); pos.lerpVectors(c.pos, eye.add(head), w); look.lerpVectors(c.look, focus.add(head), w);
        view.fov = lerp(c.fov, 52, w); view.phoneFov = lerp(phone(c), 74, w);
        this.exposure = lerp(A.exposure ?? 1.7, 1.55, w); this.bloom = lerp(A.bloom ?? .28, .21, w);
      } else if (t < ROOF) {
        // One column, every room, and never the same thing twice.
        const f = floorAt(t), x = across(f), deep = 3.4; shaft.update(app.t, f); state.scene = shaft.scene;
        head.set(x, f * FLOOR_H - HEAD, .35); frame(t, x, speedAt(t) * FLOOR_H);
        const yaw = Math.atan2(eye.x, eye.z) * .85 + swung(t), foot = (across(f - deep * SIZE / FLOOR_H) - x) / SIZE;
        dot.to(metal(t, { deep, lean: [foot * Math.cos(yaw), foot * Math.sin(yaw)] }), 0);
        dot.position.copy(head); dot.rotation.set(0, yaw, 0); dot.scale = SIZE; dot.floor = -6; dot.ground = head.y - 9; dot.flow = .3; dot.tail = 0; dot.ripple = .22; dot.glow = .02;
        shaft.shine.position.copy(head).y += .9; shaft.shine.u.t.value = t; pos.copy(eye).add(head); look.copy(focus).add(head); dot.look(pos);
        view.fov = 52; view.phoneFov = 74; this.exposure = 1.55; this.bloom = .21;
      } else {
        // Out of the roof, hangs, falls back into itself, spreads, and sits up.
        state.scene = B.scene; B.update?.(app.t, dt);
        dawn.position.copy(home).y += 1.2; dawn.u.t.value = t; dawn.u.face.value = .5 * ease(span(t, ROOF, LONG)); dawn.u.k.value = .85 * (1 - smooth(span(t, DOWN + .1, LONG - .15)));
        const s = t - ROOF, c = B.camera, h = t < DOWN ? Math.max(0, H0 + V0 * s - .5 * G * s * s) : 0, w = smooth(span(t, ROOF + .15, LONG - .35));
        const size = lerp(SIZE, B.dot.size, ease(span(t, ROOF + .3, DOWN))), D = h / size, flat = ease(span(t, DOWN - .20, DOWN + .24)), wide = 1 - Math.exp(-7 * span(t, DOWN - .3, LONG)) * Math.cos(9 * span(t, DOWN - .3, LONG)), sit = span(t, DOWN + .26, LONG - .12);
        head.copy(home); head.y += h;
        const pan = [[0, .012 - D, 0, lerp(.34, .55, wide), lerp(.09, .05, wide), lerp(.30, .42, wide), 0, 1], [.20 * wide, .01 - D, .06 * wide, .3 + .08 * wide, .045, .26 + .05 * wide, 0, 1]];
        if (sit <= 0) {
          const body = metal(t, { deep: Math.max(D, .04) }, crown(1 + .75 * ease(span(t, ROOF + .2, DOWN)), t - ROOF));
          const low = l => { const o = l.slice(); for (const j of [0, 4]) { o[j + 1] = Math.max(o[j + 1], -D) * (o[j + 1] > 0 ? 1 - flat : 1); o[j + 3] = lerp(o[j + 3], -.12, flat); } return o; };
          const bell = body.slabs.map(o => [o[0], o[1] * (1 - flat), o[2], o[3], lerp(o[4], .03, flat), o[5], o[6], o[7]]);
          dot.to({ limbs: [...body.limbs.map(low), [0, -D, 0, .36 * (1 - flat), 0, -D + .16 * (1 - flat), 0, .22 * (1 - flat)]], slabs: [...pan, ...(flat < 1 ? bell : [])], melt: lerp(.23, .15, flat) }, 0);
        } else if (sit < 1) dot.between({ limbs: [[0, .01, 0, .03, 0, .01, 0, .03]], slabs: pan, melt: .16 }, B.dot.shape, sit, 'pour');
        else if (dot.shape !== B.dot.shape) dot.to(B.dot.shape, 0);
        dot.position.copy(head); dot.scale = size; dot.floor = (B.dot.floor || 0) - D; dot.rotation.set(0, B.dot.turn || 0, 0); dot.look(B.dot.look);
        dot.flow = lerp(.3, 1, span(t, DOWN - .1, DOWN)); dot.tail = 0; dot.glow = .12; dot.ripple = lerp(.3, .15, wide);
        frame(ROOF, across(floorAt(ROOF)), lerp(V0, 5, ease(span(s, 0, .6)))); pos.lerpVectors(eye.add(head), c.pos, w); look.lerpVectors(focus.add(head), c.look, w);
        view.fov = lerp(52, c.fov, w); view.phoneFov = lerp(74, phone(c), w);
        this.exposure = lerp(1.55, B.exposure, w); this.bloom = lerp(.21, B.bloom, w);
        dot.ground = home.y + (B.dot.floor || 0);
        if (past(t, DOWN)) { audio.play('splash'); dot.knock({ x: 0, y: -1, z: 0 }, .8); dot.spill(4, { x: 0, y: 2.6, z: 0 }, .8); }
      }
      app.view(null, view);
      if (t < OUT) { dot.ground = pool.y; if (past(t, .92)) dot.spill(5, { x: 0, y: 3.6, z: .4 }, .55); }
      if (past(t, .5)) audio.play('plip');
      STOPS.forEach(([, at], j) => { if (past(t, at - .2)) audio.note(j % 5); });
      last = t;
      return state;
    },
    dispose() {
      shaft.dispose(); for (const m of [dusk, dawn]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } if (!flow) return;                                  // made ahead of time and never shown: nothing else was touched
      document.body.classList.remove('rising'); style.remove(); A.dim?.(1); [dot.flow, dot.tail, dot.ground] = flow;
    },
  };
}
