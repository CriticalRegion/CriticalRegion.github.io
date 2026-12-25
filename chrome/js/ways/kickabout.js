import * as THREE from 'three';
import { ease, lerp, rng, span } from '../engine/maths.js';
import { Batch, bev, breathe, cyl, figure, motes, place, ring, sheet, skyline, slab, tube } from '../places/blocks.js';
import { prime, ramp, shot } from './lift.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
// Contacts are hard corners, not spline controls. The ball changes direction
// on impact. We run behind it, over the roofs, until the last kick.
const beats = [
  [.095, -25, 3.9, 33, 18], [.31, -2, 20.46, -63, 2.3],
  [.397, -8.4, 21.86, -77, .05], [.491, 1, 20.42, -94, 3.4],
  [.608, 4, 19.9, -113, 1.85], [.695, .1, 18.9, -127, 3.6],
  [.806, -3, 17.65, -146, 0], [.84, -3, 7, -146, 0], [.888, -3, -7.7, -146, 0],
];
function path(P, u) {
  let i = 0;
  while (i < beats.length - 2 && beats[i + 1][0] < u) i++;
  const a = beats[i], b = beats[i + 1], k = span(u, a[0], b[0]);
  return P.set(lerp(a[1], b[1], k), lerp(a[2], b[2], k) + 4 * a[4] * k * (1 - k), lerp(a[3], b[3], k));
}

async function roofs(kit) {
  const street = new THREE.Group(), b = new Batch(kit), r = rng(155);
  const red = kit.glow('#ff2e14', 10), blue = kit.glow('#65daff', 5), towers = [];
  for (const s of [-1, 1]) for (let i = 0; i < 13; i++) {
    towers.push([s * (27 + r() * 18), -67 - i * 11, 14 + r() * 9, 10, 76 + r() * 52, -51, .11 * r()]);
  }
  for (const [x, y, z, w, d] of [[-2, 20, -68, 15, 21], [0, 20, -90, 19, 14], [3, 18.45, -115, 12, 9], [-1, 18.22, -128, 10, 12]]) {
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
  b.from().add(slab(.56, 5.4, 8), 'concrete', '#836659', -8.85, 22.32, -77)
    .add(slab(.055, .23, 7), 'paint', '#b74725', -8.54, 21.49, -77)
    .add(cyl(.36, .36, 20, 24), 'rust', '#8f4d2a', 0, 22.1, -92, 0, 0, PI / 2);
  for (let j = -4; j <= 4; j++) b.add(cyl(.414, .414, .125, 22), 'metal', '#758082', 2 * j, 22.1, -92, 0, 0, PI / 2);
  for (const s of [-1, 1]) {
    b.add(slab(.27, 3, .24), 'metal', '#3c3734', s * 6, 21, -92);
    for (let i = 0; i < 4; i++) {
      const dead = i === 1 && s === -1, x = s * (.72 + 1.23 * i);
      b.add(bev(1.19, .084, .17), 'metal', '#485a61', x, 21.69, -92)
        .add(cyl(.035, .035, 1.08, 12), dead ? 'paint' : blue, dead ? '#877559' : null, x, 21.63, -92, 0, 0, PI / 2);
    }
  }
  const kids = [];
  for (const [i, y, c, turn] of [[1, 20, '#dd6823', .7], [3, 20, '#00a49d', -.54], [4, 18.45, '#be4624', .2], [5, 18.22, '#ba9422', -.23]]) {
    await breathe(); const kid = new Batch(kit);
    figure(kid, place(0, 0, 0), { coat: c, hood: true, size: .83, bend: i === 4 ? .37 : -.18,
      band: '#dfd3a0', left: [.02, .18], right: i === 4 ? [.23, .49] : [1.27,.37],
      armL: [.88, .09, .75], armR: [1.07, .5, .36] });
    kid.from(place(0, 0, 0, i === 4 ? .37 : -.18, 0, 0, .83));
    kid.add(ring(.119, .012), 'fabric', '#e5d3a3', 0, 1.628, .104, .13)
      .add(bev(.153, .036, .085), 'fabric', '#372e26', 0, 1.702, .158, .18);
    const g = kid.build(), [, x, , z] = beats[i];
    g.position.set(x - (i === 4 ? .12 : .46), y, z - (i === 4 ? .43 : .52)); g.rotation.y = turn;
    const light = new THREE.PointLight('#ff9a4c', i === 1 ? 132 : 68, 13);
    light.position.set(x + 2.1, y + 2.8, z + 1);
    b.from().add(cyl(.052, .036, 2.92), 'metal', '#6e6257', x + 2.13, y + 1.46, z + 1.16)
      .add(bev(.48, .34, .16), 'rust', '#965731', x + 2.11, y + 2.8, z + 1.16, .17, -.74)
      .add(slab(.4, .22, .05), red, null, x + 2.04, y + 2.8, z + 1.23, .17, -.74);
    street.add(light);
    street.add(g); kids.push({ g, at: beats[i][0], y, header: i === 4 });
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
    b.add(ring(radius, .09), 'rust', '#936451', 0, 17.53 - i * 1.38, 0, PI / 2)
      .add(ring(radius - .065, .026, 32, 5, 4.68), i % 3 ? blue : red, null, 0, 17.49 - i * 1.38, 0, PI / 2, 0, i);
    for (const a of [i, i + 4.68, i + 1.76]) b.add(bev(.14, .18, .105), 'metal', '#625647',
      (radius - .087) * Math.cos(a), 17.5 - i * 1.38, (radius - .087) * Math.sin(a), 0, -a);
  }
  const rain = kit.rain(540, [15, 8, 17], { length: .48, opacity: .15 });
  const snow = motes(840, [2.1, 18, 2.1], '#c5edff', 1.9, 3.2);
  snow.position.set(-3, -5, -146);
  await breathe(); street.add(skyline(towers, { haze: .002 }), await b.gather(), snow, rain);
  street.visible = false;
  return { street, kids, snow, rain };
}

export default async function (ctx, A, B) {
  const { kit, dot, audio, app } = ctx, renderer = app.renderer, { street, kids, snow, rain } = await roofs(kit);
  await breathe();
  const junk = await kit.model('roof-junk');
  for (const [name,x,y,z,angle] of [['water_tank',-8.1,20,-65.5,.8],['plant',-1.4,20,-64,.4],
    ['crates',-2.4,20,-90,-.35],['aerials',6.5,18.45,-117,.12],['deck_chair',2,18.22,-127,-.3]]) {
    const item = junk?.getObjectByName(name); if (!item) continue;
    item.position.set(x,y,z); item.rotation.y = angle; street.add(item);
  }
  // The stadium keeps the lamps for these roofs ready, dark. Take them from the places where the roofs were planned to have them.
  street.updateMatrixWorld(true); const plans = [], lit = [[A.roofSpot.light, 310]]; street.traverse(o => { if (o.isPointLight) plans.push(o); });
  plans.forEach((o, n) => { const l = A.roofLamps[n]; if (l) { o.getWorldPosition(l.position); lit.push([l, o.intensity]); } o.removeFromParent(); }); A.scene.add(street);
  const view = shot(ctx), chase = { pos: V(), look: V(), fov: 71, phoneFov: 88 };
  const landing = { pos: B.dot.at.clone().add(V(.16, 2.6, .8)), look: B.dot.at.clone(), fov: 67, phoneFov: 80 };
  const CUT = .888, LIFT = 1.4, FLOOR = -8.4, P = V(), D = V(), N = V(), W = V(), up = V(0, 1, 0), mouth = V(-2.28, 20.55, -143.35);
  const start = app.t, spare = A.scene.children.filter(o => o !== street && !o.isLight && o !== A.roofSpot);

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

  // A ball at rest is round. This one has just been kicked: it is a drop, with its own spray behind it.
  const R = .27, S = R / .36, comet = { melt: .1, limbs: Array.from({ length: 5 }, () => new Array(8).fill(0)) };
  function fly(k, dent) {
    const L = comet.limbs, put = (i, ay, ar, by, br, x = 0) => { const l = L[i]; l[0] = l[4] = x; l[1] = ay; l[3] = ar; l[5] = by; l[7] = br; };
    put(0, 1.5, .36 * (1 + .1 * dent), 1.5 - .1 * dent + .10 * k, .36 * (1 + .12 * dent) - .05 * k); put(1, 1.5, .33, 1.5 - .62 * k, lerp(.33, .13, k));
    put(2, 1.5 - .62 * k, lerp(.3, .12, k), 1.5 - 1.02 * k, lerp(.3, .022, k)); put(3, 1.5 - 1.16 * k, lerp(.2, .05, k), 1.5 - 1.2 * k, lerp(.2, .04, k), .03 * k); put(4, 1.5 - 1.38 * k, lerp(.2, .028, k), 1.5 - 1.39 * k, lerp(.2, .024, k), -.05 * k);
    dot.to(comet, 0);
  }
  // Polished metal between dark walls looks like glass. These travel with it, and only it can see them.
  const rig = new THREE.Group(); street.add(rig);
  for (const [w, h, c, k, at] of [[.5, 2.6, '#f2fbff', 9, [-1.5, .9, .7]], [.22, 2.2, '#ff8b3d', 9, [1.45, .1, .9]], [1.9, .3, '#bfe9ff', 6, [.1, 1.9, -.5]], [.16, 1.7, '#5fd6ff', 7, [.7, -.6, -1.5]]]) rig.add(kit.card(w, h, c, k, at, [0, 0, 0]));
  street.visible = false; await renderer.compileAsync?.(A.scene, ctx.camera); await prime(ctx, A.scene, [street]); await prime(ctx, B.scene);
  let last = 0;
  return {
    seconds: 6, flood: 0,
    update(u, dt, t) {
      this.exposure = lerp(A.exposure, B.exposure, ramp(u, .8, CUT));
      this.bloom = lerp(A.bloom, B.bloom, ramp(u, .8, CUT));
      for (const b of beats) if (last < b[0] && u >= b[0] && b[0] < .82) audio.play(b[0] > .8 ? 'whoosh' : 'punch', { k: .52 });
      last = u; dot.visible = true; dot.floor = 0; dot.ripple = .12;
      if (u < CUT) {
        A.update(start + 6 * u, dt);
        const inside = u > .822; for (const o of spare) o.visible = !inside || o === dot.mesh;
        street.visible = u > .08; const on = ramp(u, .06, .14); for (const [l, k] of lit) l.intensity = k * on;
        for (const k of kids) {
          const action = Math.sin(PI * span(u, k.at - .036, k.at + .036));
          k.g.rotation.x = action * (k.header ? .21 : -.28);
          k.g.position.y = k.y + (k.header ? action * .11 : 0);
        }
        snow.update(u * 19);
        // The ball, and which way it is really going.
        path(P, u); path(D, u + .02).sub(path(W, Math.max(0, u - .034))).normalize(); path(N, u + .004).sub(path(W, u - .001));
        const grab = ramp(u, 0, .095), chute = ramp(u, .797, .826), lead = ramp(u, .722, .786);
        let dent = 0; for (const b of beats) if (b[0] < .82) dent = Math.max(dent, 1 - Math.abs(u - b[0]) / .012);
        // Run behind it. For the last kick, get to the mouth of the shaft first and let it go past the lens.
        chase.pos.copy(P).addScaledVector(D, -2.7); chase.pos.y = Math.max(chase.pos.y + .62, P.y + .4);
        chase.look.copy(P).addScaledVector(D, 5); chase.look.y += .5 - .7 * Math.sin(PI * span(u, .569, .608));
        chase.pos.lerp(mouth, lead); chase.look.lerp(W.set(-3, 9, -146.35), ramp(u, .738, .79));
        if (chute > 0) { const fall = span(u, .8, .882); chase.pos.lerp(W.set(-3, lerp(19.6, FLOOR + .74, fall ** 1.35), -145.92), chute); chase.look.lerp(W.copy(chase.pos).add(N.set(0, -1, -.04)), chute); }
        rain.visible = u > .11 && u < .804; rain.position.copy(chase.pos); rain.position.z -= 6; rain.position.y -= 3; rain.update(u * 6);
        chase.fov = lerp(71 - 8 * Math.sin(PI * span(u, .12, .31)), landing.fov, chute); chase.phoneFov = lerp(88, landing.phoneFov, chute);
        view(A.camera, chase, grab);
        ctx.camera.rotateZ(Math.sin(17 * u) * .085 * grab * (1 - chute) + 2.2 * ramp(u, .8, CUT)); ctx.camera.updateMatrixWorld();
        if (u > .81) {
          B.update?.(start + u * 6, dt); const old = renderer.getRenderTarget(); hole.visible = false;
          const m = [...kit.mirrors].filter(o => o.visible && u < .872); for (const o of m) o.visible = false;
          renderer.setRenderTarget(feed); renderer.clear(); renderer.render(B.scene, eye); renderer.setRenderTarget(old); for (const o of m) o.visible = true;
          hole.material.uniforms.uK.value = 1;
        }
        hole.visible = u > .81; dot.glow = .16;
        if (u < .095) {
          dot.position.lerpVectors(A.dot.at, P, grab); dot.position.y += .17 * Math.sin(grab * PI) - R * grab; dot.rotation.set(0, A.dot.turn * (1 - grab), 0); dot.scale = lerp(A.dot.size, 2 * R, grab);
          if (!u) dot.to(A.dot.shape, 0); else dot.between(A.dot.shape, 'marble', grab);
        } else {
          path(N, u + .004).sub(path(W, Math.max(0, u - .004))).normalize(); dot.quaternion.setFromUnitVectors(up, N); dot.scale = S;
          fly(ramp(u, .097, .125) * (1 - .9 * Math.max(0, dent)) * (1 - ramp(u, .83, .872)), Math.max(0, dent)); dot.position.copy(P).addScaledVector(N, -1.5 * S);
          // Down the last of the shaft it slides to the exact spot it will have on the other side.
          const there = ramp(u, .826, .876);
          if (there > 0) {
            const f = .27, q = ctx.camera.quaternion; W.copy(seat).multiplyScalar(f).applyQuaternion(q).add(ctx.camera.position); dot.position.copy(P).lerp(W, there);
            dot.quaternion.copy(q).multiply(tilt); dot.scale = lerp(2 * R, B.dot.size * f, there); dot.between('marble', 'marble', 1); N.set(0, 1, 0).applyQuaternion(dot.quaternion); dot.position.addScaledVector(N, -R * (1 - there));
          }
        }
        rig.position.copy(dot.position); rig.position.y += .3 * (u < .82 ? 1 : .4);
        return A;
      }
      B.update?.(start + u * 6, dt); const k = ramp(u, CUT, 1); dot.glow = .12;
      dot.position.copy(B.dot.at); dot.position.y += (1 - ease(span(u, CUT, .955))) * LIFT;
      dot.scale = B.dot.size; dot.between('marble', B.dot.shape, ramp(u, .925, 1)); dot.rotation.set(0, (B.dot.turn || 0) * k, 0);
      view(landing, B.camera, k); return B;
    },
    dispose() {
      for (const o of spare) o.visible = true; feed.dispose(); A.scene.remove(street); for (const [l] of lit) l.intensity = 0;
      street.traverse(o => { o.geometry?.dispose(); if (o.material?.isShaderMaterial) o.material.dispose(); });
    },
  };
}
