// The flood gate to the ring. The gate gives way, a wall of black water comes down a narrow street of worn neon with Dot on
// the front of it, and at the end of the street it breaks on the ropes of a boxing ring, which throw Dot on to the canvas.
//   0.0 the gate groans and bows   0.45 it goes   1.5 through the arch into the street   1.5-4.6 the ride: gathered, carve, off the lip, tumbled, gathered
//   4.75 the ropes (the accent)   5.0 thrown   5.7 lands, gets up
import * as T from 'three';
import { breathe } from '../engine/breathe.js';
import { track, arc, land, shudder, hand } from '../engine/motion.js';
import { Batch, rbox, cyl, hoop, slab, bolt, tinted } from '../demos/kinetic.js';
import { clamp, ease, lerp, span, bump, rng, easeOut } from '../engine/maths.js';
import { Wave, portrait } from './lib/surf-water.js';
import { buildStreet } from './lib/surf-street.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), ramp = (t, a, b) => ease(span(t, a, b));
const TA = 1.5, TB = 4.75, END = 6.6, ARCH = 17.5, LONG = 57;                 // seconds of the two joins; where the arch stands in the lock; how long the street is
const ROPE = 3.4;                                                             // the front ropes of the ring, in the ring's own room

/** Dot under way: a fat drop with its head along +x and its belly on y = 0. air 0 pushed along by the water, 1 rounded up in the air; w runs the wobble. The engine adds the stretch, the tail and the drops. Written in place. */
function rider() {
  const L = Array.from({ length: 7 }, () => new Array(8).fill(0)), S = [new Array(8).fill(0)], m = { melt: .2, limbs: L, slabs: S }, set = (l, a, b, c, d, e, f, g, h) => { l[0] = a; l[1] = b; l[2] = c; l[3] = d; l[4] = e; l[5] = f; l[6] = g; l[7] = h; };
  return (w, air) => {
    const a = Math.sin(w), b = Math.sin(w * 1.63 + 1), c = Math.cos(w * .81), lo = 1 - air, X = .10, H = .33 + .12 * air;
    set(L[0], X, H + .02 * b, .02 * c, .33, X - .20, H - .03 + .02 * a, .02 * a, .31);                                                      // nearly all of it
    set(L[1], X + .10, H + .16 - .08 * air, 0, .23, X + .24 + .02 * a, H + .36 - .24 * air + .02 * c, .02 * b, .165);                         // the head, craning the way it is going
    set(L[2], X + .24 + .02 * a, H + .36 - .24 * air + .02 * c, .02 * b, .150, X + .36 + .02 * a - .05 * air, H + .42 - .32 * air + .02 * c, .03 * b, .115);
    set(L[3], X - .05, .13 + .26 * air, .20, .15, -.24, .08 * lo + .42 * air, .40 - .12 * air + .04 * b, .085);                               // two folds drawn out along the water
    set(L[4], X - .05, .13 + .26 * air, -.20, .15, -.20, .08 * lo + .36 * air, -.39 + .12 * air + .04 * a, .080);
    set(L[5], X + .16, .12 + .26 * air, .10, .14, X + .33 - .06 * air + .03 * b, .08 * lo + .38 * air, .15, .100);                            // the edge that runs ahead
    set(L[6], X + .12, .12 + .26 * air, -.12, .14, X + .28 - .06 * air + .03 * a, .08 * lo + .36 * air, -.18, .095);
    set(S[0], -.02, .07 + .34 * air, 0, .48 - .08 * air, .085 + .16 * air, .38 - .08 * air, 0, 1); return m; };
}
/** Pressed into the ropes from behind: it swells through the gaps between them, and wraps an arm round each side. k is how hard. Its middle is at y = 0, facing +z. */
const pressed = k => ({ melt: .20, limbs: [[-.20, .02, -.04, .29, .20, .00, -.04, .30], [-.16, .30, -.02 + .10 * k, .22, .18, .32, -.02 + .10 * k, .21], [-.18, -.27, -.02 + .10 * k, .20, .16, -.28, -.02 + .10 * k, .20], [-.10, .19, .10 + .14 * k, .15, .16, .20, .10 + .16 * k, .15], [-.12, -.18, .10 + .12 * k, .14, .12, -.18, .10 + .14 * k, .14],
  [.26, .08, -.04, .20, .62 + .16 * k, .10, -.02, .105], [.62 + .16 * k, .10, -.02, .105, .86 + .20 * k, .03, .10, .060], [-.26, .06, -.04, .20, -.62 - .16 * k, .04, -.02, .105], [-.62 - .16 * k, .04, -.02, .105, -.86 - .20 * k, .10, .10, .058], [.04, .42, -.06, .17, .10, .60 + .10 * k, -.14, .10], [-.04, -.40, -.06, .15, -.08, -.56 - .06 * k, -.12, .08]], slabs: [[0, 0, -.12, .52 + .08 * k, .40, .22, 0, 1]] });

/** Three ropes between two posts, drawn by the graphics chip: uBow pushes them out round a point, uSnap lets them go in the middle. */
function ropes(kit) {
  const u = { uBow: { value: V(0, 1, 0) }, uAmt: { value: 0 }, uSnap: { value: 0 }, uHum: { value: 0 } }, g = new T.Group(), c = ROPE, geo = new T.CylinderGeometry(.034, .034, 1, 12, 140, true).rotateZ(Math.PI / 2);
  [[.52, '#b7ad99'], [.98, '#b01f14'], [1.44, '#b7ad99']].forEach(([y, color], i) => { const m = kit.mat('fabric', { color, grime: .75, rough: .7 }).clone(); m.userData = {}; const uY = { value: y };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u, { uY }); s.vertexShader = 'uniform vec3 uBow;uniform float uAmt,uSnap,uHum,uY;\n' + s.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed=position;float X=position.x*${(c * 2).toFixed(2)};float side=X<0.?-1.:1.;float gone=uSnap*1.12;X=side*(${c.toFixed(2)}-(${c.toFixed(2)}-abs(X))*(1.-min(gone,.94)));
      float q=(X-uBow.x),reach=${c.toFixed(2)}-abs(uBow.x)*0.,wide=q/(q<0.?(uBow.x+${c.toFixed(2)}):(${c.toFixed(2)}-uBow.x)),tri=max(0.,1.-abs(wide)),soft=mix(tri,exp(-q*q*1.1),.35);
      float dy=(uY-uBow.y);transformed.x=X;transformed.z+=uAmt*soft+.05*uHum*sin(X*7.+uHum*60.)*tri;transformed.y+=uY-.05*(1.-wide*wide)+dy*.55*soft*min(abs(uAmt),1.)+.04*uHum*sin(X*5.+uHum*47.+uY*9.)*tri;
      float f=smoothstep(0.,1.,uSnap)*(1.-smoothstep(0.,1.2,${c.toFixed(2)}-abs(X))*0.);transformed.y-=f*(${c.toFixed(2)}-abs(X))*uY*1.4;transformed.z+=f*(${c.toFixed(2)}-abs(X))*.6;`); }; m.customProgramCacheKey = () => 'surf-rope';
    const o = new T.Mesh(geo, m); o.frustumCulled = false; o.castShadow = false; g.add(o); }); g.u = u; return g;
}

export default async function surf(ctx, A, B) {
  const { kit, dot, audio, calm, phone } = ctx, scene = new T.Scene(), r = rng(12); ctx.camera.layers.enable(2);
  scene.environment = kit.ambient('#35525c', '#1f3036', '#1a1210', 1.05); scene.fog = new T.FogExp2('#0b1e26', .019); scene.add(kit.sky());
  await breathe(); const street = await buildStreet(ctx, LONG), wave = new Wave(), line = ropes(kit), U = wave.u; scene.add(street.group);
  const moon = new T.DirectionalLight('#7fb6c8', .55); moon.position.set(1.5, 6, 4); scene.add(moon);
  // ── the ring at the end: its posts, the ropes, a red lamp ──
  await breathe(); const ring = new T.Group(), RB = new Batch(), red = kit.mat('paint', { color: '#8f1d14', rust: .6 }), steel = kit.mat('metal', { color: '#5d6468', rust: .6 }), corner = (await kit.model('ring-corner'))?.getObjectByName('corner');
  for (const s of [-1, 1]) { if (corner) { const o = corner.clone(); o.position.set(s * 3.39, 0, 3.39); o.rotation.y = s < 0 ? -Math.PI / 2 : Math.PI; o.traverse(q => { q.castShadow = false; }); ring.add(o); } else RB.add(cyl(.12, .14, 2, 18), red, s * 3.4, 1, 3.4); }
  RB.add(rbox(8.4, .5, .4, .06), steel, 0, -.3, 3.7); ring.add(RB.done({ cast: false }), line); street.group.add(ring);
  // ── what goes over the falls with it ──
  await breathe(); const wreck = [], paintM = tinted(kit, 'paint', { rust: .7, grime: .7, damp: .5 }), wood = kit.mat('wood', { damp: .7 }), lit = kit.glow('#ffb347', 3.2), taxi = (await kit.model('ring-corner'))?.getObjectByName('ring-car');
  const float = (o, x, s, sink, spin, seed) => { o.traverse(q => { q.castShadow = false; }); scene.add(o); wreck.push({ o, x, s, sink, spin, seed, p: V(), n: V() }); };
  if (taxi) { const g = new T.Group(), o = taxi.clone(); o.position.set(0, -.75, 0); g.add(o); const b = new Batch(); b.add(rbox(.62, .20, .24, .04), paintM, 0, .82, 0, 0, 0, 0, 1, '#d9a52a'); b.add(rbox(.5, .12, .25, .02), lit, 0, .82, .002); g.add(b.done({ cast: false })); float(g, 1.9, 9.9, .25, .16, 1); }
  const crate = (w, h, d) => { const b = new Batch(); b.add(rbox(w * .94, h * .94, d * .94, .01), wood); for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(rbox(.07, h, .07, .01), wood, x * w * .47, 0, z * d * .47); for (const y of [-1, 0, 1]) for (const z of [-1, 1]) { b.add(rbox(w, .08, .03, .008), wood, 0, y * h * .42, z * d * .49); b.add(rbox(.03, .08, d, .008), wood, z * w * .49, y * h * .42, 0); } return b.done({ cast: false }); };
  float(crate(.62, .5, .5), -2.3, 8.6, .12, 1.3, 2); float(crate(.5, .5, .62), 2.6, 5.2, .1, -.9, 3); float(crate(.44, .36, .44), -1.2, 10.4, .1, 1.1, 5);
  { const b = new Batch(); b.add(cyl(.26, .26, .74, 22), paintM, 0, 0, 0, 0, 0, 0, 1, '#2d6a72'); for (const y of [-.36, -.12, .12, .36]) b.add(hoop(.262, .016, 24, 6), steel, 0, y, 0, Math.PI / 2); b.add(cyl(.24, .24, .02, 20), steel, 0, .37, 0); float(b.done({ cast: false }), -2.7, 5.6, .1, .8, 4); }
  // ── lights only the metal sees: they keep pace with it ──
  const cards = new T.Group(); scene.add(cards); for (const [w, h, c, k, x, y, z] of [[2.0, 3.4, '#d6f4ff', 2.3, -2.9, 2.6, 2.6], [.30, 3.6, '#ff6f9f', 5, 3.0, 1.9, 1.9], [4.6, .9, '#ffe2b8', 3.2, .2, 4.2, 1.2], [.12, 2.8, '#ffffff', 10, -1.2, 2.0, 3.4], [1.3, 1.0, '#7fd9ea', 1.1, 1.4, 2.4, 3.8], [4.2, .22, '#ff8a2e', 3.4, .3, -.2, 3.6]]) cards.add(kit.card(w, h, c, k, [x, y, z], [0, .6, 0]));

  // ── the photographs the water mirrors ──
  await breathe(); const R = ctx.app.renderer; street.group.updateMatrixWorld(true); scene.updateMatrixWorld(true);
  const lay = o => o.layers.enable(5); street.group.traverse(o => { if (o.isLight) lay(o); });
  const mirS = await portrait(ctx, scene, { half: 3.6, z0: -16, z1: LONG + 9, high: 11, px: 4096, py: 512, hide: [cards, ring, ...wreck.map(w => w.o)] });
  await breathe(); const mirA = await portrait(ctx, A.scene, { half: 5.1, z0: -17, z1: 18, high: 9, px: 1024, py: 256, hide: [dot.mesh] });
  await breathe(); const mirB = await portrait(ctx, B.scene, { half: 7, z0: -9, z1: 9, high: 4.8, px: 512, py: 128, hide: [dot.mesh] });

  // what lies under Dot in its own mirror: dark water with the shop lights drawn out along it (seen by the reflection only)
  const under = new T.Mesh(new T.PlaneGeometry(9, 70), new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uAt: { value: 0 } }, vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float uAt;varying vec2 vP;void main(){float z=vP.y+uAt,x=vP.x+.22*sin(z*2.3)+.10*sin(z*6.1+vP.x*4.),e=smoothstep(.5,3.6,abs(vP.x)),l=pow(.5+.5*sin(z*1.15+sign(x)*1.3),5.)*e;vec3 c=mix(vec3(.004,.020,.024),vec3(.010,.050,.054),.5+.5*sin(x*5.+z*.7));c+=(x>0.?vec3(1.5,.62,.20):vec3(.22,.85,.95))*l+vec3(.30,.36,.36)*smoothstep(.93,1.,sin(x*7.+sin(z*1.7)*1.6))*.6;gl_FragColor=vec4(c,1.);}' }));
  under.rotation.x = -Math.PI / 2; under.position.set(0, .03, 12); under.layers.set(1); under.frustumCulled = false; scene.add(under);
  // Dot mirrors the street and the lamps, not the foam it lies in: otherwise it cannot be told from the water
  let shown = true; const probe = { material: { uniforms: {} }, set visible(v) { wave.mesh.visible = v && shown; wave.spray.visible = v; } }; kit.mirrors.add(probe);
  // ── the plan of movement, in seconds ──
  const Zw = track([[.34, -4.6, 2], [.8, .4], [TA, 10.4, 15], [TA + .9, 15.6, 0], [TB - .45, 15.6, 0], [TB, 16.7, 4.5], [TB + .6, 17.6, 0]], { tight: true }), O = V(0, 0, 0);
  const Hi = track([[.30, 0], [.62, 1.0], [TA, 3.35, .6], [2.2, 3.7], [2.9, 3.9], [3.7, 3.75], [4.35, 4.0], [TB, 4.1, 0], [TB + .56, .0, -5]], { tight: true }), Curl = track([[.3, 0], [TA, .30], [2.1, .45], [2.75, .80], [3.3, .55], [4.0, .85], [TB, 1]]);
  const Run = track([[TA, 0, 5], [2.6, 12.6], [TB - .45, LONG - 12.3, 19], [TB, LONG - 6.6, 1.5]], { free: true });   // how much of the street has gone by
  const ringAt = ARCH + LONG - 9.4 - Run(TB); ring.position.z = LONG - 9.4 - 0;                                                     // where the ring ends up when it is reached
  O.set(0, 0, ringAt);                                                                                                               // street frame = ring's own room + O at the join
  // the lens
  const camP = track([[0, A.camera.pos.clone()], [.28, V(-.62, .66, 13.5)], [.62, V(-.46, .92, 9.6)], [.95, V(-.36, 1.12, 10.0)], [TA, V(-.25, 1.45, 17.4), V(.2, .5, 13)], [2.15, V(.35, 1.35, 21.9)], [2.8, V(-.55, 1.35, 21.0)], [3.45, V(.25, 1.80, 21.3)], [4.05, V(.60, 1.25, 20.9)], [TB - .32, V(.30, 2.20, 21.4)], [TB, V(.08, 1.66, ROPE + 3.7).add(O), V(0, -.5, 1.2)]]);
  const camL = track([[0, A.camera.look.clone()], [.28, V(-1.0, 1.9, 1)], [.62, V(-.15, 1.2, 1.2)], [.95, V(-.05, 1.35, 3)], [TA, V(.0, 1.75, 11.5)], [2.15, V(.05, 1.80, 16.4)], [2.8, V(.05, 1.90, 16.4)], [3.45, V(.1, 2.25, 16.4)], [4.05, V(-.05, 1.8, 16.4)], [TB - .32, V(.2, 1.5, 16.8)], [TB, V(.38, 1.12, ROPE - .2).add(O)]]);
  const fov = track([[0, A.camera.fov], [.5, A.camera.fov], [TA, 54], [2.8, 55], [4.2, 56], [TB, 50]]), pfov = track([[0, A.camera.phoneFov], [.5, A.camera.phoneFov], [TA, 74], [4.2, 76], [TB, 76]]);
  // Dot on the water: [across, along the skin, off it]
  const seat = track([[.62, [.0, 5.6, .10]], [1.0, [.05, 5.2, .0]], [TA, [.1, 4.7, 0], [.4, -.5, 0]], [1.95, [1.15, 4.1, 0]], [2.45, [-.35, 4.7, 0]], [2.85, [-1.45, 5.6, .05]], [3.12, [-1.05, 6.0, .75]], [3.42, [.05, 5.5, 1.35]], [3.72, [1.0, 4.6, .32]], [4.05, [1.2, 3.9, 0]], [4.4, [.55, 4.5, 0]], [TB - .16, [.42, 4.7, .5]]], { free: true });
  const airy = track([[0, 0], [2.8, 0], [3.1, .8], [3.42, 1], [3.75, .45], [4.0, 0], [4.45, .1], [TB - .1, .8]]), big = track([[0, 1], [.7, 1.6], [1.1, 1.8], [TA, 1.8], [3.4, 1.6], [4.05, 1.8], [TB, 1.25]]);
  // in the ring's room
  const home = B.dot.at, press = V(.42, .98, ROPE), throwFrom = V(.42, 1.10, ROPE + .95), hop = arc([.42, .78, ROPE - .2], [home.x - .12, .0, home.z + .04], 1.05);
  const hookShape = B.dot.shape;
  const body = rider(), pos = V(), nor = V(), next = V(), X = V(), Y = V(), Z = V(), M4 = new T.Matrix4(), Q = new T.Quaternion(), up = V(0, 1, 0), vel = V(), eye = { pos: V(), look: V(), fov: 45, phoneFov: 70 }, shake = V(), sway = V(), tmp = V(), before = V(), away = [V(), V(), V()];
  const door = A.scene.getObjectByName('gate'), doorRest = door && { p: door.position.clone(), q: door.quaternion.clone() }, boats = A.scene.children.filter(o => o.isGroup && Math.abs(o.position.y) < .3 && o.rotation.y && o.children.length > 4 && Math.abs(o.position.x) > .5 && Math.abs(o.position.x) < 5), boatRest = boats.map(o => o.position.y);
  const doorTop = V(); if (door) { A.scene.updateMatrixWorld(true); const box = new T.Box3().setFromObject(door); doorTop.set(0, box.max.y, (box.min.z + box.max.z) / 2); door.parent.worldToLocal(doorTop); }
  const doorHome = () => { if (door) { door.position.copy(doorRest.p); door.quaternion.copy(doorRest.q); door.visible = true; } };

  /** Where Dot is on the water at time t, without moving the water. */
  const ride = (t, v) => { seat(t, tmp); const x = tmp.x, s = tmp.y, off = tmp.z; wave.at(x, s, v); wave.out(x, s, nor); v.addScaledVector(nor, off + .02); return v; };
  const water = t => { U.uT.value = t; U.uZ.value = Zw(t); U.uH.value = Math.max(Hi(t), .001); U.uFlow.value = t * 11; const c = Curl(t); U.uB.value.set(c, .34 * Math.min(1, c * 1.6) * (1 - ramp(t, 4.3, TB)), .62, 1.2 + t * .85); };
  const place = (parent) => { if (wave.group.parent !== parent) parent.add(wave.group); };
  const cues = [[.08, 'stretch'], [.36, 'punch'], [.42, 'splash'], [.9, 'whoosh'], [1.5, 'whoosh'], [2.0, 'splash'], [2.75, 'whoosh'], [3.62, 'splash'], [4.2, 'whoosh'], [TB - .06, 'punch'], [TB, 'splash'], [TB + .02, 'stretch'], [TB + .28, 'whoosh'], [TB + 1.0, 'splash'], [TB + 1.05, 'crowd']]; let last = -1;
  const run = {
    seconds: END, flood: 0, exposure: A.exposure, bloom: A.bloom, sets: [scene, { scene: A.scene, bring: [wave.group, cards] }, { scene, bring: [wave.group, cards] }, { scene: B.scene, bring: [wave.group, line, cards] }],
    update(u, dt, clock) {
      const t = u * END; for (const [at, name] of cues) if (last < at && t >= at && ctx.app.frozen == null) audio.play(name);
      if (ctx.app.frozen == null) { const on = q => last < q && t >= q; if (on(.36)) dot.knock?.(tmp.set(0, .5, 1), .8); if (on(TB - .07)) { dot.knock?.(tmp.set(0, 0, -1), 1.3); dot.spill?.(5, tmp.set(0, 3, 1.5), .8); } if (on(TB + .27)) dot.knock?.(tmp.set(.3, .4, -1), .8); }
      last = t;
      dot.visible = true; dot.look(null); dot.glow = .06; dot.ripple = .12; dot.ground = null; water(t); 
      camP(t, eye.pos); camL(t, eye.look); eye.fov = fov(t); eye.phoneFov = pfov(t); const jolt = calm ? 0 : 1;
      if (t < TA) {                                                                                 // ── the lock ──
        A.update(clock, 0); place(A.scene); shown = true; if (t > .36) { if (cards.parent !== A.scene) A.scene.add(cards); cards.position.set(pos.x * .6, pos.y - .5, pos.z); } U.uW.value = 5.15; U.uFront.value = 0; U.uGone.value = 0; wave.mirrorOf(mirA); U.uScroll.value = 0; U.uHaze.value.set('#16343f'); U.uTop.value.set('#20414c'); U.uAmb.value.set('#0c2229'); U.uBack.value.set('#1f7f86'); U.uSpray.value = ramp(t, .34, .6); wave.group.visible = t > .3;
        if (door) { swing(t, jolt); } if (false) { const g = ramp(t, .0, .36), q = Math.sin(t * 46) * bump(span(t, .04, .36)), k = span(t, .36, 1.15); door.position.y += .05 * g + .035 * q * jolt; door.rotation.x = doorRest ? -.05 * g : 0; door.position.z = doorRest.p.z + .22 * g + 9.5 * k * (1.6 - .6 * k); door.position.y += 5.4 * k * (1 - .62 * k); door.rotation.x += 2.7 * k; door.rotation.z = -.5 * k; }
        for (let i = 0; i < boats.length; i++) { const o = boats[i], d = o.position.z - (U.uZ.value + .6), k = ramp(-d, -2.4, 1.2); o.position.y = boatRest[i] + U.uH.value * .8 * k; o.rotation.x += .5 * k * (d > -1.2 ? 1 : .3); }
        const gather = ramp(t, .34, .66), d0 = A.dot;
        if (t < .36) { const g = ramp(t, 0, .34); dot.position.copy(d0.at); dot.position.z += .25 * g; dot.rotation.set(0, d0.turn || 0, 0); dot.scale = d0.size ?? 1; dot.floor = d0.floor ?? 0; if (d0.look) dot.look(d0.look); dot.ripple = .15 + .3 * g; const S = d0.shape; if (dot.shape !== S) dot.to(S, 0); }
        else { ride(Math.max(t, .66), pos); before.copy(d0.at); before.z += .25; const k = span(t, .36, .72); pos.lerp(before, 1 - ease(k)); pos.y += .5 * bump(k); steer(t, .5); dot.scale = lerp(1, big(t), gather); dot.floor = -3; const m = body(t * 9, .35 * (1 - ramp(t, .7, 1.1)) + .1); if (k < 1) dot.between(d0.shape, m, ease(k)); else dot.between(m, m, 1); }
        if (jolt) { shudder(t - .36, shake); eye.pos.addScaledVector(shake, .10); }
        run.exposure = A.exposure; run.bloom = A.bloom; trail(t); ctx.app.view(null, eye); out.scene = A.scene; return out; }
      doorHome();
      if (t < TB) {                                                                                 // ── the street ──
        place(scene); under.material.uniforms.uAt.value = Run(t); shown = wave.mesh.visible = true; wave.group.position.set(0, 0, 0); wave.group.visible = true; U.uW.value = 3.72; U.uFront.value = 1; wave.mirrorOf(mirS); const at = ARCH - Run(t); street.group.position.z = at; U.uScroll.value = at; const warm = ramp(t, TB - 1.1, TB); U.uHaze.value.set('#0d2a33').lerp(tint.set('#3a0d0a'), warm * .7); U.uTop.value.set('#3f2a24').lerp(tint.set('#5a130c'), warm); U.uAmb.value.set('#0b1c23').lerp(tint.set('#2a0a08'), warm * .8); U.uBack.value.set('#1f7a72').lerp(tint.set('#8a2a1a'), warm * .7); U.uSpray.value = 1; street.update(clock);
        ride(t, pos); steer(t, 1); const hit = span(t, TB - .16, TB); if (hit > 0) { tmp.copy(press).add(O); tmp.z += .10; pos.lerp(tmp, hit * hit * (3 - 2 * hit)); }
        dot.scale = big(t); dot.floor = -3; const m = body(t * 9, airy(t)); if (hit > 0) dot.between(m, pressed(.3), hit); else dot.between(m, m, 1); if (hit > 0) flat(1 - hit); dot.position.copy(pos);
        if (cards.parent !== scene) scene.add(cards); cards.scale.setScalar(1); U.uFoam.value = 1; U.uGone.value = 0; cards.position.set(pos.x * .6, pos.y - .5, pos.z); bow(t); U.uHit.value.w = -1; if (t > TB - .10) splash(t, O);
        for (const w of wreck) { wave.at(w.x + .25 * Math.sin(t * .9 + w.seed), w.s + .5 * Math.sin(t * .7 + w.seed * 2), w.p); wave.out(w.x, w.s, w.n); w.o.position.copy(w.p).addScaledVector(w.n, -w.sink + .12 * Math.sin(t * 3 + w.seed)); w.o.quaternion.setFromUnitVectors(up, w.n); w.o.rotateY(w.seed * 1.7 + t * w.spin); w.o.rotateZ(.22 * Math.sin(t * 2.3 + w.seed)); }
        if (jolt) { hand(t * 2.4, 3, sway); eye.pos.addScaledVector(sway, .05); shudder(t - TB + .12, shake); eye.pos.addScaledVector(shake, .05); }
        eye.look.x = lerp(eye.look.x, pos.x, phone ? .86 : .34); eye.look.y = lerp(eye.look.y, pos.y + .3, .30); trail(t); run.exposure = lerp(1.72, B.exposure, warm); run.bloom = .24; ctx.app.view(null, eye); out.scene = scene; return out; }
      // ── the ring ──
      const s = t - TB, k = span(t, TB, END); B.update(clock, dt); if (line.parent !== B.scene) B.scene.add(line); place(B.scene); wave.group.position.set(-O.x, 0, -O.z); U.uW.value = 3.72 + 3 * ramp(s, 0, .4); wave.mirrorOf(mirB); U.uScroll.value = O.z; U.uHaze.value.set('#1c0807'); U.uTop.value.set('#8d9a9c'); U.uAmb.value.set('#4a2c2a'); U.uBack.value.set('#5a4a44'); U.uSpray.value = 1 - ramp(s, .1, .5); U.uFoam.value = 1 + .45 * ramp(s, -.05, .15); U.uGone.value = span(s, .20, .60); if (cards.parent !== B.scene) B.scene.add(cards); cards.position.set(pos.x * .8, pos.y - .5, pos.z); cards.scale.setScalar(Math.max(.001, 1 - ramp(s, .95, 1.5))); wave.group.visible = s < 1.35; shown = s < .62; wave.mesh.visible = shown; bow(t); splash(t, O); line.visible = s < .62;
      const go = .26, air = .52; dot.floor = -3; dot.scale = lerp(big(TB), B.dot.size, ramp(s, .1, .9));
      if (s < go) { pos.copy(press); pos.z += .10 + 1.10 * easeOut(s / go); flat(0); const m = pressed(.3 + .9 * easeOut(s / go)); dot.between(m, m, 1); dot.position.copy(pos); dot.position.y -= .0; }
      else if (s < go + air) { const q = (s - go) / air, w = span(q, 0, .16); hop(q, pos); if (w < 1) { tmp.copy(press); tmp.z += 1.2; pos.lerp(tmp, (1 - w) ** 2); } hop.velocity(q, air, vel); aim(vel, .9); const m = body(t * 11, 1 - .3 * q); if (w < 1) dot.between(pressed(1.2), m, w); else dot.between(m, m, 1); dot.position.copy(pos); if (q > .6) dot.quaternion.slerp(Q.identity(), ramp(q, .6, 1)); }
      else { const q = s - go - air, g = span(q, .10, .84); dot.quaternion.identity(); dot.floor = 0; pos.set(home.x - .12, 0, home.z + .04).lerp(home, land(span(q, 0, .7))); dot.position.copy(pos); dot.between(body(t * 11, .7), hookShape, g); if (g >= 1) { dot.scale = B.dot.size; } }
      const c = B.camera, j = ramp(s, .18, 1.35); camP(TB, tmp).sub(O); tmp.z += .35 * land(span(s, 0, .5)); eye.pos.copy(tmp).lerp(c.pos, j); camL(TB, tmp).sub(O); tmp.lerp(pos, .35 * bump(span(s, .1, 1.3))); eye.look.copy(tmp).lerp(c.look, j); eye.fov = lerp(fov(TB), c.fov, j); eye.phoneFov = lerp(pfov(TB), c.phoneFov, j); if (jolt) { shudder(s + .12, shake); eye.pos.addScaledVector(shake, .05 * (1 - j)); shudder(s - go - air, shake); eye.pos.addScaledVector(shake, .03 * (1 - ramp(s, 1.2, 1.7))); }
      if (u >= 1) { eye.pos.copy(c.pos); eye.look.copy(c.look); eye.fov = c.fov; eye.phoneFov = c.phoneFov; dot.position.copy(home); dot.rotation.set(0, B.dot.turn || 0, 0); }
      run.exposure = B.exposure; run.bloom = B.bloom; ctx.app.view(null, eye); out.scene = B.scene; return out;
    },
    dispose() { kit.mirrors.delete(probe); doorHome(); boats.forEach((o, i) => o.position.y = boatRest[i]); wave.group.removeFromParent(); line.removeFromParent(); cards.removeFromParent(); wave.dispose(); mirS.dispose(); mirA.dispose(); mirB.dispose(); const kept = new Set(Object.values(kit._m)); kept.add(kit._rooms); scene.traverse(o => { if (o === dot.mesh) return; o.geometry?.dispose?.(); if (o.isInstancedMesh) o.dispose(); }); line.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); for (const s of street.signs) s.dispose?.(); },
  }, out = { scene: null }, tint = new T.Color();
  /** The gate bulges, bangs twice, then is lifted off the bottom like a cat flap and beaten flat against its own lintel. */
  function swing(t, j) { doorHome(); const g = ramp(t, 0, .34), k = span(t, .36, 1.5), a = -(.035 * g + .012 * j * Math.sin(t * 52) * bump(span(t, .05, .36)) + 1.62 * (1 - Math.exp(-5.2 * k) * Math.cos(9 * k)) * (k > 0 ? 1 : 0)); Q.setFromAxisAngle(X.set(1, 0, 0), a); tmp.copy(doorRest.p).sub(doorTop).applyQuaternion(Q); door.position.copy(doorTop).add(tmp); door.quaternion.copy(doorRest.q).premultiply(Q); }
  function aim(v, k) { X.copy(v); if (X.lengthSq() < 1e-6) X.set(0, 0, 1); X.normalize(); Y.copy(up).addScaledVector(X, -up.dot(X)); if (Y.lengthSq() < 1e-4) Y.set(1, 0, 0); Y.normalize(); Z.crossVectors(X, Y); M4.makeBasis(X, Y, Z); dot.quaternion.setFromRotationMatrix(M4); }
  /** Head along the way it is carving, belly on the water. */
  function steer(t) { seat.velocity(t, vel); next.copy(pos); seat(t, tmp); wave.out(tmp.x, tmp.y, Y); wave.at(tmp.x, tmp.y - .3, X).sub(wave.at(tmp.x, tmp.y, Z)).normalize(); const a = airy(t); X.multiplyScalar(1.6 - vel.y * .35); X.x += vel.x * .62; X.y += a * .25; Y.lerp(up, .25 + .5 * a).normalize(); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); M4.makeBasis(X, Y, Z); dot.quaternion.setFromRotationMatrix(M4); if (a > .05) { Q.setFromAxisAngle(Z.set(0, 0, 1), -(ramp(t, 2.95, 3.8)) * Math.PI * 2 * .0); dot.quaternion.multiply(Q); } dot.position.copy(pos); }
  function flat(k) { Q.identity(); if (k > 0) dot.quaternion.slerp(Q, 1 - k); else dot.quaternion.identity(); }
  function bow(t) { const s = t - TB, pull = s < -.10 ? 0 : s < .26 ? 1.30 * easeOut(span(s, -.10, .26)) : 1.30 * Math.cos(span(s, .26, .36) * Math.PI * .62) * Math.exp(-6 * Math.max(0, s - .30)); line.u.uBow.value.set(press.x, press.y, 0); line.u.uAmt.value = pull; line.children.forEach(o => o.position.z = ROPE); line.u.uHum.value = calm ? 0 : bump(span(s, .28, .62)) * .6; line.u.uSnap.value = ramp(s, .36, .60); }
  function splash(t, o) { U.uHit.value.set(press.x + O.x, press.y + .1, ROPE + .2 + O.z, Math.max(0, t - TB + .10)); }
  function trail(t) { const a = U.uTrail.value; for (let i = 0; i < 12; i++) { const q = t - i * .045, v = a[i]; if (q < .7 || q > TB - .1) { v.set(0, -50, 0, 0); continue; } seat(q, tmp); const off = tmp.z; wave.at(tmp.x, tmp.y, next); v.set(next.x, next.y + .05, next.z - i * .045 * 1.5, off < .25 ? 1 : 0); } U.uDot.value.set(pos.x, pos.y, pos.z, .55); }
  return run;
}
