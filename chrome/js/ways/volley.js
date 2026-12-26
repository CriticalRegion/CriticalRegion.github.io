// Dot is struck. It swallows the boot, very slowly, keeps the blow, and rings with it all the way across the city into a goal that is a pipe.
//
//   0.00  gathers itself on the rail, hops off      1.00  the boot arrives      1.0-2.45  one second and a half of almost nothing: it sinks in, Dot wraps round it
//   2.45  gone (the accent)      3.2 over the far stand      4.0 round the tower      4.86  in off the bar (second beat)      5.3-6.3 down the pipe      6.30 on to the ice
import * as THREE from 'three';
import { bump, clamp, ease, lerp, rng, span } from '../engine/maths.js';
import { arc, shudder, track } from '../engine/motion.js';
import { Batch, bev, breathe, cyl, motes, place, ring, sheet, skyline, slab, tube } from '../places/blocks.js';
import { Parts, tower } from '../places/claw.js';
import { loose } from '../places/booths.js';
import { city } from './lib/volley-city.js';
import { makeBoot } from './lib/volley-boot.js';
import { prime, ramp } from './lift.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, S = 7.2, HIT = 1.0, GO = 2.45, BAR = 4.86, IN = 5.275, CUT = 6.30, R = .24;

async function roofs(kit) {
  const street = new THREE.Group(), b = new Batch(kit), r = rng(155);
  const red = kit.glow('#ff2e14', 10), blue = kit.glow('#65daff', 5), towers = [];
  for (const s of [-1, 1]) for (let i = 0; i < 13; i++) {
    towers.push([s * (27 + r() * 18), -67 - i * 11, 14 + r() * 9, 10, 76 + r() * 52, -51, .11 * r()]);
  }
  for (const [x, y, z, w, d] of [[-2, 20, -68, 15, 21], [3, 18.45, -115, 12, 9], [-1, 18.22, -128, 10, 12]]) {
    towers.push([x, z, w, d, 60 + y - .24, -60]);
    await breathe(); b.from(place(x, y, z)).add(slab(w, .26, d), 'concrete:.31', '#41545a', 0, -.13, 0);
    for (let j = -3; j <= 3; j++) {
      b.add(slab(w, .009, .067), 'rubber', '#202125', 0, .002, j * d * .144, 0, .008);
      for (let k = 0; k < 4; k++) b.add(slab(.38 + r() * .36, .009, .14), 'fabric', '#292931',
        (r() - .5) * w * .88, .007, j * d * .144, 0, .16 * r());
    }
    for (const s of [-1, 1]) {
      b.add(slab(.24, .38, d), 'concrete', '#635b55', s * w / 2, .12, 0);
      for (let i = 0; i < 5; i++) {
        const a = s * w * .49, c = (i - 2) * d * .20, lean = .18 * (r() - .5);
        b.add(cyl(.065, .04, .72, 8), 'rust', '#643119', a, .52, c, lean)
          .add(cyl(.067, .067, .16, 8), i === 3 ? 'rubber' : red, null, a, .9, c + .36 * lean, lean)
          .add(slab(.13, .005, 1.48), 'paint', '#d4aa60', s * w * .32, .004, c, 0, .02);
      }
      for (let i = 0; i < 20; i++) {
        const a = s * (w * .5 - r() * 2), c = (r() - .5) * d;
        b.add(slab(.22, .014, .31), 'plaster', '#a28d69', a, .009, c, 0, r() * 3);
      }
    }
    for (const i of [-1, 1]) {
      b.add(slab(.064, 2.72, .07), 'rust', '#604331', -w * .464, 1.21, i * d * .32)
        .add(cyl(.04, .04, d, 8), 'metal', '#62686a', w * .486, .56 + i * .21, 0, PI / 2);
    }
    b.add(tube([[-w * .464, 2.5, d * .32], [-w * .454, 2.04, 0], [-w * .464, 2.5, -d * .32]], .011), 'rubber', '#161312');
    for (let j = -2; j <= 2; j++) {
      if (r() < .26) continue;
      b.add(sheet(.62 + r() * .4, .95 + r() * .72, j + 31, .16), 'fabric', ['#d2cebe', '#793623', '#3d6b75', '#56404c', '#a79971'][r() * 5 | 0],
        -w * .458, 1.41 + j * j * .061, j * d * .112, .05, PI / 2, -.05);
    }
    b.add(tube([[w * .34, .86, .3], [w * .34, .79, -1.32], [w * .41, .45, -1.97], [w * .41, .42, -d * .51]], .37, 18), 'metal', '#726658');
    for (let j = 0; j < 4; j++) b.add(ring(.379, .031), 'rust', '#945633', w * .41, .42, -2.48 - j * .57);
    b.add(bev(2, 1.61, 2.44), 'paint', '#617378', w * .35, .79, 1.21);
    for (const h of [-.54, .54]) {
      b.add(cyl(.442, .442, .067, 24), 'rubber', '#131c21', w * .35 - 1, .79, 1.21 + h, 0, 0, PI / 2);
      for (let j = 1; j <= 6; j++) b.add(ring(.071 * j, .009, 24, 4), 'metal', '#7e8684', w * .35 - 1.051, .79, 1.21 + h, 0, PI / 2);
    }
    for (let i = 0; i < 16; i++) b.add(slab(1.76, .04, .13), 'metal', '#2a353f', w * .35, .17 + .085 * i, 2.43, -.29);
    b.add(tube([[-w * .44, .04, -3], [-w * .42, .05, 3], [-w * .27, .025, 3.58], [0, .03, 3], [w * .33, .03, 1]], .025), 'rubber', '#171718');
  }
  b.from(place(-3, 0, -146));
  towers.push([-3, -146, 15, 14, 48, -60]);
  b.add(slab(15, .24, 14), 'concrete', '#55585c', 0, -12, 0);
  for (const side of [-1, 1]) {
    b.add(slab(.32, .44, 14), 'rust', '#693d26', side * 6.9, -11.72, 0)
      .add(slab(.16, 29, .16), 'rust', '#8e4622', side * 1.58, 2.55, 0)
      .add(slab(.14, 29, .14), 'metal', '#424744', side * 2.25, 2.55, 0)
      .add(slab(.52, .21, .33), red, null, side * 1.91, 17.15, 0);
    for (let j = 0; j < 42; j++) b.add(slab(.85, .051, .096), 'metal', '#8e8271', side * 1.9, -11.66 + j * .69, 0);
  }
  // the frame of an old roof sign, standing in front of the pipe the way a goal stands in front of its net
  for (const s of [-1, 1]) { b.add(cyl(.13, .13, 34.4, 18), 'rust', '#c9b9a0', s * 4, 5.0, 1.6).add(slab(.16, 34, .16), 'rust', '#7a4426', s * 4, 5.0, 4.6).add(bev(.5, .12, .5), 'metal', '#62686a', s * 4, 22.3, 1.6); for (let i = 0; i < 9; i++) b.add(tube([[s * 4, 21.4 - i * 1.5, 1.6], [s * 4, 19.9 - i * 1.5, 4.6]], .035), 'rust', '#8e4622'); }
  for (let i = 0; i <= 12; i++) b.add(tube([[-4 + i * .667, 21.6, 1.7], [-4 + i * .667, 21.0, 3.2], [-4 + i * .667, 18.0, 4.7]], .014, 10), 'rubber', '#b9b2a0'); for (let i = 0; i < 6; i++) b.add(tube([[-4, 21.3 - i * .6, 2.4 + i * .42], [0, 21.15 - i * .6, 2.5 + i * .42], [4, 21.3 - i * .6, 2.4 + i * .42]], .014, 16), 'rubber', '#b9b2a0');
  b.add(ring(1.47, .039, 64, 6, 5.56), blue, null, 0, 17.61, 0, PI / 2);
  const shaft = kit.mat('metal', { color: '#465b61', rust: .8, side: THREE.DoubleSide });
  b.add(cyl(1.11, 1.46, 26, 36, true), shaft, null, 0, 4.5, 0);
  for (let i = 0; i < 3; i++) {
    const a = .15 * i;
    b.add(tube([[1.32, 17.5, a], [1.21, 9, a + .03], [1.06, 4, a - .19], [.95, -8.5, a]], .039),
      'rubber', i === 1 ? '#a24a1e' : '#181b20');
  }
  for (let i = 0; i < 19; i++) {
    const radius = 1.43 - .018 * i;
    b.add(ring(radius, .09), 'rust', '#936451', 0, 17.53 - i * 1.38, 0, PI / 2);
    for (const a of [i, i + 4.68, i + 1.76]) b.add(bev(.14, .18, .105), 'metal', '#625647',
      (radius - .087) * Math.cos(a), 17.5 - i * 1.38, (radius - .087) * Math.sin(a), 0, -a);
  }
  // Its lamps run the whole way down. Lit rings would go past the lens twenty times a second, and flash.
  for (const [a, m] of [[.6, blue], [2.7, red], [4.75, blue]]) b.add(tube([0, 1, 2, 3].map(j => { const k = j / 3, q = 1.33 - .315 * k, w = a + .35 * k; return [q * Math.cos(w), 17.4 - 24.7 * k, q * Math.sin(w)]; }), .024, 40), m, null);
  const rain = kit.rain(540, [15, 8, 17], { length: .48, opacity: .15 });
  const snow = motes(840, [2.1, 18, 2.1], '#c5edff', 1.9, 3.2);
  snow.position.set(-3, -5, -146);
  await breathe(); street.add(skyline(towers, { haze: .002 }), await b.gather(), snow, rain);
  street.visible = false;
  return { street, snow, rain };
}

export default async function (ctx, A, B) {
  const { kit, dot, audio, app, calm } = ctx, renderer = app.renderer, { street, snow, rain } = await roofs(kit); await breathe();
  const boot = await makeBoot(kit), foot = 1.35; boot.scale.setScalar(foot); boot.visible = false; await breathe();
  const parts = new Parts(), wall = kit.mat('concrete', { color: '#6a4a3c' }); tower(parts, kit, { x: -2.2, z: -92, w: 11, d: 12, h: 74, y: -30, seed: 12, faces: [0, 1], lit: .55, wall }); const high = new THREE.Group(); parts.done(high); street.add(high); await breathe();
  const sign = await kit.signFor?.('openlate', { h: 2.3 }), board = sign?.isObject3D ? sign : sign?.group || sign?.mesh; if (board) { board.position.set(-3, 23.05, -144.4); street.add(board); }
  const junk = await kit.model('roof-junk'); for (const [name, x, y, z, a] of [['water_tank', -8.1, 20, -65.5, .8], ['plant', -5.4, 20, -72, .4], ['aerials', 6.5, 18.45, -117, .12], ['deck_chair', 2, 18.22, -127, -.3]]) { const o = junk?.getObjectByName(name); if (o) { o.position.set(x, y, z); o.rotation.y = a; street.add(o); } }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, 8.5, 22, 48).rotateZ(PI / 2), kit.mat('paint', { color: '#efe3c8', rust: .5, grime: .4 })), rest = Float32Array.from(beam.geometry.attributes.position.array); beam.position.set(-3, 21.62, -144.4); beam.frustumCulled = false; street.add(beam);
  const ringing = s => { const a = s < 0 || s > 1.2 ? 0 : (calm ? .1 : .42) * Math.exp(-4.4 * s) * Math.cos(36 * s), p = beam.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, rest[i * 3 + 1] + a * Math.cos(PI * rest[i * 3] / 8.5)); p.needsUpdate = true; if (board) { board.position.y = 23.05 + .8 * a; board.rotation.z = .10 * a; } };
  A.scene.add(street, boot); const chase = { pos: V(), look: V(), fov: 60, phoneFov: 76 }, landing = { pos: B.dot.at.clone().add(V(.16, 2.6, .8)), look: B.dot.at.clone(), fov: 67, phoneFov: 80 };
  let start = null;                                        // it may be built long before it is played
  const LIFT = 1.4, FLOOR = -8.4, P = V(), D = V(), N = V(), W = V(), O = V(), O1 = V(), Y = V(0, 1, 0), mouth = V(-2.28, 20.55, -143.35), spare = A.scene.children.filter(o => o !== street && !o.isLight && o !== A.roofSpot);
    // The far end of the shaft is a hole in the next place. What shows through it is that place, from exactly where we are about to be.
  const buffer = renderer.getDrawingBufferSize(new THREE.Vector2()), feed = new THREE.WebGLRenderTarget(buffer.x * .7 | 0, buffer.y * .7 | 0, { type: THREE.HalfFloatType });
  const eye = ctx.camera.clone(false); eye.layers.mask = ctx.camera.layers.mask; eye.layers.enable(2); eye.fov = innerHeight > innerWidth || app.phone ? landing.phoneFov : landing.fov; eye.aspect = innerWidth / innerHeight;
  eye.position.copy(landing.pos); eye.up.set(0, 1, 0); eye.lookAt(landing.look); eye.updateProjectionMatrix(); eye.updateMatrixWorld();
  const hole = new THREE.Mesh(new THREE.CircleGeometry(1.5, 64), new THREE.ShaderMaterial({ uniforms: { tB: { value: feed.texture }, uR: { value: buffer }, uK: { value: 1 } },
    vertexShader: 'varying vec2 m;void main(){m=position.xy/1.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tB;uniform vec2 uR;uniform float uK;varying vec2 m;
      void main(){vec2 n=normalize(m+1e-5);float d=length(m),e=smoothstep(.80,1.,d);vec3 c=texture2D(tB,gl_FragCoord.xy/uR-n*e*.05).rgb*uK;gl_FragColor=vec4(c+vec3(.5,1.1,1.5)*pow(e,3.)*.7,1.);}` }));
  hole.rotation.x = -PI / 2; hole.position.set(-3, FLOOR, -146); street.add(hole);
  // Where the ball will be in that picture, measured from the eye, so that it can already be there on this side.
  const seat = B.dot.at.clone().add(V(0, LIFT, 0)).sub(eye.position).applyQuaternion(eye.quaternion.clone().invert()), tilt = eye.quaternion.clone().invert();


  /* where it goes */
  const K = V(-21, 1.15, 24), over = V(-5, 19.6, -38), aim = over.clone().sub(K).normalize(), hop = arc(A.dot.at.clone().add(V(0, R * .6, 0)), K, .55);
  const K2 = K.clone().addScaledVector(aim, .42), fly = track([[GO, K2, aim.clone().multiplyScalar(74), aim.clone().multiplyScalar(74)], [3.2, over], [3.65, V(1.6, 22.3, -70)], [4.0, V(7.0, 22.8, -92)], [4.35, V(3.4, 22.2, -112)], [BAR, V(-3, 21.22, -144.4), V(-7, 5, -42), V(0, -1.5, -4.5)], [IN, V(-3, 17.65, -146), V(0, -25, -1), V(0, -25, 0)]], { free: true });
  const pipe = t => t < 5.70 ? lerp(17.65, 7, span(t, IN, 5.70)) : lerp(7, -7.7, span(t, 5.70, CUT));
  const where = (t, out) => { if (t < GO) return out.copy(K); if (t < IN) return fly(t, out); return out.set(-3, pipe(t), -146); };
  const town = await city(kit, fly); street.add(town); await breathe();
  /* the blow: a cup that closes round the boot. y is the way it is going */
  const N0 = 26, cup = { melt: .1, limbs: Array.from({ length: 31 }, () => new Array(8).fill(0)), slabs: [[0, .5, 0, .5, .5, .5, 0, 1]] };
  /** k: how deep the dent. q: how far the wall has run up over the boot. pull: the last thin threads. One even wall, one thick round rim. */
  function swallow(k, q, pull = 0, long = 0) {
    const o = cup.slabs[0], shut = ease(span(q, .40, 1)), ra = lerp(.20, .36, k), rc = lerp(.20, lerp(.43, .275, shut), k), ya = lerp(.5, .54, k), yc = lerp(.5, lerp(.34, -.10, q), k), w = lerp(.18, .125, k), lip = lerp(.18, .150, k); o[3] = o[5] = .5; o[4] = .5 - .23 * k; o[1] = .5 + .13 * k; cup.melt = lerp(.02, .12, clamp(k * 4));
    for (let i = 0; i < N0; i++) { const a = i / N0 * 2 * PI, c = Math.cos(a), z = Math.sin(a), m = cup.limbs[i]; m[0] = c * ra; m[1] = ya; m[2] = z * ra; m[3] = w; m[4] = c * rc; m[5] = yc; m[6] = z * rc; m[7] = lip; }
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + .5, c = Math.cos(a), z = Math.sin(a), m = cup.limbs[N0 + i], n = .75 + .25 * Math.sin(i * 2.4); if (pull <= .001) { m[0] = m[2] = m[4] = m[6] = 0; m[1] = m[5] = .55 + .1 * k; m[3] = m[7] = .08; continue; } m[0] = c * rc; m[1] = yc; m[2] = z * rc; m[3] = lerp(.12, .055, pull); m[4] = c * lerp(rc, .20, pull); m[5] = yc - long * n; m[6] = z * lerp(rc, .20, pull); m[7] = lerp(.12, .020, pull); }
    return cup;
  }
  // in the air it still rings: three lobes that swell and shrink in turn, and turn over and over with it
  const lobes = { melt: .17, limbs: Array.from({ length: 4 }, () => new Array(8).fill(0)), slabs: [[0, .5, 0, .47, .47, .47, 0, 1]] }, LD = [[1, .2, .1], [-.55, .75, .4], [-.3, -.75, .6], [.1, .1, -1]].map(d => V(...d).normalize());
  function wobbling(t, w) { const o = lobes.slabs[0]; for (let i = 0; i < 3; i++) o[3 + i] = .475 * (1 + .13 * w * Math.sin(27 * t + i * 2.09)); LD.forEach((d, i) => { const l = lobes.limbs[i], a = w * (.16 + .09 * Math.sin(27 * t + i * 1.7)), c = .24 + a; l[0] = l[2] = 0; l[1] = .5; l[3] = .2; l[4] = d.x * c; l[5] = .5 + d.y * c; l[6] = d.z * c; l[7] = .20; }); return lobes; }
  const turn = new THREE.Quaternion().setFromUnitVectors(Y, aim), side = V().crossVectors(aim, Y).normalize(), lift = V().crossVectors(side, aim), stand = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(aim, lift, side));
  boot.quaternion.copy(stand); const spray = loose(ctx, 46), r = rng(8), bead = Array.from({ length: 46 }, (_, i) => ({ a: i * 2.4, v: .35 + r() * .9, b: r() * 1.1 - .25, s: .006 + r() ** 3 * .026, d: r() * .25 })); A.scene.add(spray); spray.visible = false;
  const rig = new THREE.Group(); A.scene.add(rig); for (const [w, h, c, k, at] of [[.5, 2.6, '#f2fbff', 7, [-1.5, .9, .7]], [.22, 2.2, '#ff8b3d', 9, [1.45, .1, .9]], [1.9, .3, '#bfe9ff', 6, [.1, 1.9, -.5]], [.16, 1.7, '#5fd6ff', 7, [.7, -.6, -1.5]]]) rig.add(kit.card(w, h, c, k, at, [0, 0, 0]));
  // seen from above in the pipe it would only mirror the pipe, and vanish: these are over it there
  const crown = new THREE.Group(); rig.add(crown); for (const [w, h, c, k, at] of [[.7, .7, '#f4fbff', 9, [-.75, .75, .15]], [.3, 1.1, '#ff9a4c', 9, [.85, .6, .2]], [1.2, .22, '#8fe3ff', 9, [0, .7, -.9]], [1.0, .16, '#ffffff', 7, [.1, .55, .95]]]) crown.add(kit.card(w, h, c, k, at, [0, -.3, 0]));
  /* lamps the stadium keeps ready, dark: two for the boot, then all for the roofs */
  const lamps = A.roofLamps, was = lamps.map(l => [l.color.clone(), l.position.clone(), l.distance]), on = V();
  const light = (n, c, k, x, y, z, d) => { const l = lamps[n]; if (!l) return; l.color.set(c); l.intensity = k; l.position.set(x, y, z); l.distance = d; };
  // the lens at the strike goes slowly round it
  const eyeAt = (t, out) => { const k = ease(span(t, HIT - .3, GO)); return out.set(-.94 + .14 * k, .10 - .10 * k, .50 - .06 * k).multiplyScalar(lerp(1.22, 1.0, k)); };
  const home = A.camera.pos.clone().sub(A.dot.at).add(V(0, -.5 * A.dot.size, 0)), ahead = A.camera.look.clone().sub(A.camera.pos).normalize().multiplyScalar(2);
  const slow = t => t < HIT ? t : t < GO ? HIT + (t - HIT) * .10 : HIT + (GO - HIT) * .10 + t - GO;
  street.visible = boot.visible = true; await renderer.compileAsync?.(A.scene, ctx.camera); await prime(ctx, A.scene, [street, boot]); await prime(ctx, B.scene); street.visible = boot.visible = false;
  let last = -1; const cues = [[.22, 'stretch', .5], [HIT, 'palm', .6], [HIT + .35, 'stretch', 1], [GO, 'punch', 1.2], [GO + .02, 'whoosh', 1], [3.2, 'crowd', .7], [3.9, 'whoosh', .7], [BAR, 'ring', 1.2], [BAR, 'clunk', 1], [BAR + .02, 'bell', .8], [IN, 'whoosh', .6], ...[0, 1, 2, 3, 4, 5].map(i => [IN + .12 + i * .15, 'plip', .3 + .06 * i]), [CUT + .20, 'splash', 1]];

  return {
    seconds: S, flood: 0, sets: [{ scene: A.scene, also: [street], without: spare.filter(o => o !== rig) }], exposure: A.exposure, bloom: A.bloom, blur: 0,
    update(u, dt) { start ??= app.t;
      const t = u * S, hit = (at) => last >= 0 && last < at && t >= at; for (const [at, name, k] of cues) if (hit(at)) audio.play(name, { k });
      const kick = hit(GO), bar = hit(BAR); this.exposure = lerp(A.exposure, B.exposure, ramp(t, 5.3, CUT)); this.bloom = lerp(A.bloom, B.bloom, ramp(t, 5.3, CUT)); dot.visible = true; dot.ripple = .08; dot.glow = .10; dot.tail = 1; dot.flow = 1; this.blur = calm ? 0 : .55 * Math.exp(-Math.max(0, t - GO) * 4) * (t > GO ? 1 : 0) + (t > GO && t < 4.8 ? .14 : 0);
      if (t < CUT) {
        const inside = t > 5.42, c = slow(t); A.update(start + c, t > HIT && t < GO ? dt * .1 : dt); for (const o of spare) o.visible = !inside || o === dot.mesh || o === rig; street.visible = t > GO; snow.update(t * 9);
        where(t, P);
        /* who is lit */
        if (t < GO + .25) { const k = ramp(t, .4, .95); light(0, '#fff0dc', 15 * k, K.x - 1.5, K.y + 1.3, K.z + 1.3, 9); light(1, '#7fd4ff', 18 * k, K.x + 1.3, K.y + .8, K.z + .2, 9); light(2, '#ff8a4a', 8 * k, K.x - .6, K.y - .7, K.z + 1.5, 7); light(3, '#000000', 0, 0, 30, -90, 10); A.roofSpot.light.intensity = 0; }
        else { const k = ramp(t, GO + .25, 3.2), m = ramp(t, 3.45, 3.8), beat = t > BAR ? Math.exp(-5 * (t - BAR)) : 0; light(0, '#ffb873', 230 * k, P.x + 1.6, P.y + 2.4, P.z - 5, 26); light(1, '#ff8a3a', lerp(260, 620, m) * k, lerp(7, 11, m), 26, lerp(-62, -104, m), 44); light(2, '#ffc270', 420 * k, -7.5, 25, -119, 36); light(3, '#ff9ac4', (130 + (calm ? 60 : 330) * beat) * k, -4.6, 23.4, -141.2, 24); A.roofSpot.light.intensity = 420 * k; }
        ringing(t - BAR); town.update(t, calm); this.exposure += .34 * bump(span(t, 3.0, 5.3));
        boot.visible = t > .62 && t < 3.0; spray.visible = t > HIT && t < GO + .4 || t > BAR && t < BAR + .75; rain.visible = t > GO && t < 5.35;
        if (t < GO) {
          /* off the rail, and into the boot */
          const near = ramp(t, .16, .98), air = span(t, .26, HIT); eyeAt(t, O); const sink = t < HIT ? 0 : lerp(1 - (1 - span(t, HIT, GO)) ** 2.6, span(t, HIT, GO), .25), wrap = ease(span(t, HIT + .15, GO - .30)), free = calm ? 0 : span(t, GO - .30, GO), off = .32 * free ** 2.4;
          if (t < HIT) {
            hop(air, P); dot.scale = lerp(A.dot.size, 2 * R, ease(air)); if (air <= 0) { dot.position.copy(A.dot.at); dot.floor = 0; } else { dot.position.copy(P); dot.position.y -= lerp(R * .6, .5 * dot.scale, clamp(air * 5)); dot.floor = -3; }
            dot.rotation.set(0, A.dot.turn * (1 - ease(air)), 0); if (t <= 0) dot.to(A.dot.shape, 0); else dot.between(A.dot.shape, 'marble', ramp(t, .12, .62)); W.copy(dot.position); W.y += .5 * dot.scale; dot.flow = 1 - .6 * ramp(t, .6, .95); dot.tail = 1 - ramp(t, .6, .9);
          } else {
            W.copy(K).addScaledVector(aim, .10 * sink + off); dot.flow = .3; dot.tail = 0; dot.floor = -3; dot.scale = 2 * R; dot.quaternion.copy(turn); dot.to(swallow(sink, wrap * (1 - .55 * ease(free)), ease(clamp(free * 3)), off / (2 * R) + .10 * free), 0); dot.position.copy(W).addScaledVector(aim, -R); P.copy(W);
          }
          const pen = t < HIT ? -2.4 * (1 - span(t, .62, HIT)) : 2 * R * .42 * sink; boot.position.copy(K).addScaledVector(aim, -R + pen + .10 * sink).addScaledVector(lift, -.02);
          chase.pos.copy(home).lerp(O, near).add(t < HIT ? W : K); if (!calm) chase.pos.addScaledVector(shudder(t - HIT, N), .012);
          N.copy(ahead).add(chase.pos); chase.look.copy(W).addScaledVector(aim, -off * .6 - .17 * ramp(t, .8, 1.15)); chase.look.lerpVectors(N, chase.look, ramp(t, .10, .70)); chase.fov = t < HIT ? lerp(A.camera.fov, 48, near) : lerp(48, 42, ramp(t, HIT, GO)); chase.phoneFov = lerp(A.camera.phoneFov || 72, 58, near); if (t <= 0) app.view(null, A.camera); else app.view(null, chase); ctx.camera.updateMatrixWorld();
          if (spray.visible) drops(t);
        } else {
          const v = lerp(.8, .888, span(t, 5.2, CUT)), chute = ramp(t, 5.20, 5.50), lead = ramp(t, 4.99, 5.25);
          if (kick) { dot.quiet(); dot.knock(aim, 1.3); dot.spill(9, W.copy(aim).multiplyScalar(-2.4), .9); } if (bar) { dot.knock(W.set(0, -1, .3), 1.2); dot.spill(9, W.set(0, 1.5, 3), .9); }
          where(Math.min(t, 4.80) + .012, D).sub(where(Math.min(t, 4.80) - .008, W)).normalize();
          const e = span(t, GO, GO + .26), w = calm ? .1 : t < BAR ? ramp(t, GO + .26, GO + .45) * (.45 + .75 * Math.exp(-1.4 * (t - GO - .4))) : .8 * Math.exp(-3.2 * (t - BAR)) * (1 - ramp(t, IN - .12, IN));
          dot.scale = 2 * R; dot.floor = -3; dot.flow = 1; dot.tail = .9 * ramp(t, GO + .1, GO + .5); if (e < 1) dot.to(swallow(1 - ease(e), .45 * (1 - ease(e)), ease(1 - e), .7 * (1 - e)), 0); else dot.to(wobbling(t, w), 0);
          dot.quaternion.setFromAxisAngle(side, -11 * Math.max(0, t - GO - .12)).multiply(turn); W.set(0, .5 * dot.scale, 0).applyQuaternion(dot.quaternion); dot.position.copy(P).sub(W); for (const q of [3.35, 3.8, 4.25]) if (hit(q)) dot.knock(W.set(q === 3.8 ? -1 : 1, .4, 0), .7);
          /* yanked after it, always the length of a rope away */
          eyeAt(GO, O).normalize(); { const low = ramp(t, 4.35, 4.78); O1.copy(D).negate().addScaledVector(Y, lerp(.34, -.20, low)); O1.x += (calm ? .4 : .95) * Math.sin((t - GO - .35) * 2.3) * (1 - low) * ramp(t, GO + .35, GO + .7); O1.normalize(); } O.lerp(O1, ease(span(t, GO + .02, GO + .42))).normalize(); const rope = 1.02 + 1.0 * bump(span(t, GO, GO + .70)) + .26 * ramp(t, GO + .3, GO + .9);
          chase.pos.copy(P).addScaledVector(O, rope).addScaledVector(aim, -.42 * (1 - ease(span(t, GO, GO + .16)))); chase.look.copy(P).addScaledVector(D, (innerHeight > innerWidth ? .5 : 1.3) * ramp(t, GO + .05, GO + .5)); chase.look.y += .10; chase.fov = lerp(42, 68, ramp(t, GO, GO + .5)); chase.phoneFov = lerp(58, 82, ramp(t, GO, GO + .5));
          if (!calm) chase.pos.addScaledVector(shudder(t - GO, N), .06).addScaledVector(shudder(t - BAR, N), .11);
          chase.pos.lerp(mouth, lead); chase.look.lerp(W.copy(P).addScaledVector(Y, .1), ramp(t, 4.40, 4.78)); chase.look.lerp(W.set(-3, 9, -146.35), ramp(t, 5.20, 5.44));
          if (chute > 0) { const fall = span(t, 5.2, CUT - .06); chase.pos.lerp(W.set(-3, Math.max(FLOOR + .74, pipe(t) + lerp(1.75, 1.45, fall)), -145.92), chute); chase.look.lerp(W.copy(chase.pos).add(N.set(0, -1, -.04)), chute); chase.fov = lerp(68, landing.fov, chute); chase.phoneFov = lerp(82, landing.phoneFov, chute); }
          rain.position.copy(chase.pos); rain.position.z -= 6; rain.position.y -= 3; rain.update(t); app.view(null, chase); ctx.camera.updateMatrixWorld();
          ctx.camera.rotateZ((calm ? .3 : 1) * (fly.velocity ? clamp(-fly.velocity(Math.min(t, 4.78), N).x * .012, -.32, .32) * ramp(t, GO + .2, 3.2) * (1 - lead) : 0) + 2.2 * ramp(t, 5.3, CUT)); ctx.camera.updateMatrixWorld();
          boot.position.addScaledVector(aim, dt * 7); if (spray.visible) t > BAR ? shaken(t - BAR) : drops(t);
          if (t > 5.3) { B.update?.(start + t, dt); const old = renderer.getRenderTarget(); hole.visible = false; const m = [...kit.mirrors].filter(o => o.visible && t < CUT - .2); for (const o of m) o.visible = false; renderer.setRenderTarget(feed); renderer.clear(); renderer.render(B.scene, eye); renderer.setRenderTarget(old); for (const o of m) o.visible = true; }
          hole.visible = t > 5.3; const there = ramp(t, CUT - .50, CUT - .03);
          if (t > IN) { let g = 0; for (let i = 0; i < 6; i++) g = Math.max(g, bump(clamp((t - IN - .06 - i * .15) / .12))); if (hit(IN + .12) || hit(IN + .42) || hit(IN + .72)) dot.knock(W.set(1, 0, 0), .35); dot.scale = 2 * R * (1.65 - .38 * g); dot.tail = 0; dot.flow = 0; dot.quaternion.identity(); dot.position.copy(P); dot.position.y -= .5 * dot.scale; }
          if (there > 0) { const f = .27, q = ctx.camera.quaternion; W.copy(seat).multiplyScalar(f).applyQuaternion(q).add(ctx.camera.position); dot.position.lerp(W, there); dot.quaternion.slerp(N.q ||= new THREE.Quaternion(), 0).slerp((N.p ||= new THREE.Quaternion()).copy(q).multiply(tilt), there); dot.scale = lerp(dot.scale, B.dot.size * f, there); }
        }
        rig.position.copy(dot.position); rig.position.y += .3; crown.visible = t > 5.12; last = t; return A;
      }
      last = t; B.update?.(start + t, dt); const k = ramp(t, CUT, S), q = span(t, CUT, CUT + .20); dot.glow = .10; dot.position.copy(B.dot.at); dot.position.y += LIFT * (1 - q ** 1.25); dot.scale = B.dot.size; dot.floor = q < 1 ? -3 : B.dot.floor ?? 0; dot.rotation.set(0, (B.dot.turn || 0) * k, 0);
      if (u >= 1) dot.to(B.dot.shape, 0); else dot.between('marble', B.dot.shape, ramp(t, CUT + .24, S - .08)); if (hit(CUT + .20)) dot.knock(W.set(0, -1, 0), 1); chase.pos.lerpVectors(landing.pos, B.camera.pos, k); chase.look.lerpVectors(landing.look, B.camera.look, k ** 2.2); chase.look.y += .16 * (1 - k); chase.fov = lerp(landing.fov, B.camera.fov, k); chase.phoneFov = lerp(landing.phoneFov, B.camera.phoneFov || landing.phoneFov, k); app.view(null, u >= 1 ? B.camera : k > 0 ? chase : landing); return B;
    },
    dispose() {
      for (const o of spare) o.visible = true; feed.dispose(); town.free(); A.scene.remove(street, boot, rig, spray); lamps.forEach((l, i) => { l.intensity = 0; l.color.copy(was[i][0]); l.position.copy(was[i][1]); l.distance = was[i][2]; }); A.roofSpot.light.intensity = 0; boot.dispose(); spray.geometry.dispose(); dot.flow = dot.tail = 1;
      for (const g of [street, rig]) g.traverse(o => { o.geometry?.dispose(); if (o.material?.isShaderMaterial) o.material.dispose(); });
    },
  };
  /** Water knocked off the bar, all along it. */
  function shaken(s) { for (let i = 0; i < bead.length; i++) { const b = bead[i], x = i / (bead.length - 1) - .5; spray.put(i, -3 + x * 8 + x * s, 21.45 + (b.b * 2.2) * s - 4.9 * s * s, -144.25 + (b.v * 2.6) * s, b.s * 1.5 * ease(clamp(s * 14))); } spray.instanceMatrix.needsUpdate = true; }
  /** Water off the leather, hanging in the air while nothing else moves. */
  function drops(t) {
    const a = t < GO ? .30 * (1 - Math.exp(-2.6 * (t - HIT))) + .03 * (t - HIT) : .35 + (t - GO) * 2.2;
    for (let i = 0; i < bead.length; i++) { const b = bead[i], d = Math.max(0, a - b.d * .12) * b.v; W.copy(K).addScaledVector(aim, -R * .8 + b.b * d * .7).addScaledVector(side, Math.cos(b.a) * (R * .42 + d)).addScaledVector(lift, Math.sin(b.a) * (R * .42 + d)); W.y -= .5 * a * a; spray.put(i, W.x, W.y, W.z, b.s * ease(clamp(a * 9))); }
    spray.instanceMatrix.needsUpdate = true;
  }
}
