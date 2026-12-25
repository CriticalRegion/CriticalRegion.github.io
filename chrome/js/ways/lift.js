import * as THREE from 'three';
import { ease, lerp, rng, span } from '../engine/maths.js';
import { breathe, skyline, cityPlan, motes, traffic } from '../places/blocks.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const ramp = (u, a, b) => ease(span(u, a, b));
export function shot(ctx) {
  const view = { pos: V(), look: V(), fov: 40, phoneFov: 62 };
  return (a, b, k) => {
    view.pos.lerpVectors(a.pos, b.pos, k);
    view.look.lerpVectors(a.look, b.look, k);
    view.fov = lerp(a.fov, b.fov, k);
    view.phoneFov = lerp(a.phoneFov || a.fov * 1.4, b.phoneFov || b.fov * 1.4, k);
    ctx.app.view(null, view);
  };
}

/** Send a place to the graphics chip one object at a time, before anybody needs to see it. Lamps stay as they are, and every step leaves the scene as it found it. */
export async function prime(ctx, scene, objects = scene.children) {
  const r = ctx.app.renderer, target = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType }), eye = ctx.camera.clone(false); eye.layers.mask = ctx.camera.layers.mask | 1;
  const lamp = o => { let l = false; o.traverse(c => { if (c.isLight) l = true; }); return l; }, list = [...objects].filter(o => !lamp(o) && o !== ctx.dot.mesh);
  for (const o of list) {
    const seen = scene.children.map(c => c.visible), was = o.visible, loose = [], hidden = [];
    for (const c of scene.children) if (!lamp(c) && c !== o) c.visible = false;
    for (let p = o; p && p !== scene; p = p.parent) { hidden.push([p, p.visible]); p.visible = true; }
    o.traverse(c => { if (c.name === 'mirror') { hidden.push([c, c.visible]); c.visible = false; } if (c.frustumCulled) { loose.push(c); c.frustumCulled = false; } });
    const old = r.getRenderTarget(), sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(target); r.render(scene, eye); r.setRenderTarget(old); r.shadowMap.autoUpdate = sh;
    for (const c of loose) c.frustumCulled = true; for (const [c, v] of hidden) c.visible = v; o.visible = was; scene.children.forEach((c, i) => { c.visible = seen[i]; });
    await breathe(5);
  }
  target.dispose();
}

// The ride shares the actual parked vehicle with the room. All marks are in its
// local coordinates: +Z nose, left shoe, sill, patch, then the broken gasket.
export default async function (ctx, A, B) {
  const { dot, kit, audio } = ctx, car = A.car, home = car.position.clone(), draw = shot(ctx);
  const street = new THREE.Group(), city = skyline(cityPlan(78, { near: 130, far: 460, y: -24, wide: 5.8, seed: 81 }));
  const lanes = await traffic(ctx, [[V(-50, 44, 84), V(90, 58, 84), 7, 36], [V(-25, 54, 200), V(-25, 54, -80), 9, 43],
    // The street under it: two busy levels, so that there is a long way to fall.
    [V(-17, 6, -90), V(-17, 6, 250), 17, 27], [V(-21, 11, 250), V(-21, 11, -90), 15, 31], [V(9, 3, -90), V(9, 3, 250), 12, 24]]);
  street.position.copy(home); street.rotation.copy(car.rotation);
  await breathe();
  // What is down there: wet roads, lamps, crossings, and the light from the shops lying in it.
  const map = document.createElement('canvas'); map.width = map.height = 1024; const x = map.getContext('2d'), rnd = rng(12);
  x.fillStyle = '#071018'; x.fillRect(0, 0, 1024, 1024); x.fillStyle = '#0d1a22'; x.fillRect(0, 380, 1024, 260); x.fillRect(400, 0, 230, 1024);
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${['255,170,86', '96,220,230', '255,96,150', '190,226,240'][i % 4]},${.04 + .13 * rnd()})`; const a = rnd() * 1024, b = rnd() * 1024; x.fillRect(a, b, 2 + rnd() * 6, 16 + rnd() * 90); }
  x.fillStyle = '#c9c3a4'; for (let i = 0; i < 26; i++) { if (i % 9 !== 4) x.fillRect(i * 40, 508, 22, 4); if (i % 7 !== 3) x.fillRect(513, i * 40, 4, 22); } for (let i = 0; i < 7; i++) { x.fillRect(360, 392 + i * 34, 30, 17); x.fillRect(412 + i * 30, 646, 15, 30); }
  for (const [a, b, c] of [[380, 366, '255,178,92'], [650, 366, '255,178,92'], [380, 656, '122,226,235'], [650, 656, '255,178,92'], [130, 366, '255,178,92'], [900, 656, '122,226,235'], [386, 120, '255,178,92'], [640, 900, '255,178,92']]) {
    const g = x.createRadialGradient(a, b, 3, a, b, 132); g.addColorStop(0, `rgba(${c},.95)`); g.addColorStop(.08, `rgba(${c},.45)`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(a - 140, b - 140, 280, 280); }
  const below = new THREE.CanvasTexture(map); below.colorSpace = THREE.SRGBColorSpace; below.wrapS = below.wrapT = THREE.RepeatWrapping; below.repeat.set(10, 10); below.anisotropy = 8;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(660, 660), new THREE.MeshBasicMaterial({ map: below, color: new THREE.Color(2.4, 2.4, 2.4) })); road.rotation.x = -Math.PI / 2; road.position.set(0, -1.6, 90);
  street.add(city, lanes, road); A.scene.add(street);
  const lower = [];
  for (let i = 3; i < 17; i++) for (const s of [-1, 1]) {
    if (s === 1 && i % 4 === 1) continue;
    lower.push([s * (34 + i % 3 * 7), i * 14 - 12, 12, 12, 42 + (i * 13 % 40), -14, .03 * i]);
  }
  await breathe(); const frontage = skyline(lower, { k: .86 }); await breathe();
  street.add(frontage); street.traverse(o => { o.castShadow = o.receiveShadow = false; });
  // The room keeps these lamps ready for us, turned right down.
  const { passing, under, wash, rim, back } = A.ride;
  under.position.set(-1.25, -.12, .1); wash.position.set(-.5, -.1, .2); wash.target.position.set(-1.6, -6, .4);
  rim.position.set(3, 6, 7).applyQuaternion(car.quaternion).add(home); rim.target.position.copy(home);
  back.position.set(-4, 2, -5).applyQuaternion(car.quaternion).add(home); back.target.position.copy(home);
  const spray = motes(420, [9, 1.5, 9], '#7fe9ea', 1.1, 2.6); spray.visible = false; A.scene.add(spray);
  const norm = V(.23663, .05916, -.96980).normalize();
  const face = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(norm, V(), V(0, 1, 0)));
  const mirror = V(-1.09082, 1.10530, .67015).addScaledVector(norm, .004);
  const insert = { melt: .012, slabs: [[0, .2667, -.034, .50, .2667, .075, .074]] };
  const parts = [];
  car.traverse(o => { if (o.isMesh) parts.push(o); });
  // Shop signs going past, as the chrome sees them.
  const signs = [[.34, 4.6, '#eefaff', 8, [-3.1, 1.9, -.4]], [.2, 4, '#ff8a3a', 8, [-2.7, -.7, 0]], [.5, 1.6, '#ff5fa8', 5, [-2.4, .9, 2.4]]].map(([w, h, c, k, at]) => {
    const m = kit.card(w, h, c, k, at, [-.9, .5, 0]); m.rotateZ(Math.PI / 2); car.add(m); return m; });
  // Holding on by its fingers at a hundred miles an hour, and most of it not managing. w is the wind: 0 leaves a bead.
  const cling = { melt: .075, limbs: Array.from({ length: 13 }, () => new Array(8).fill(0)) }, bead = { melt: .075, limbs: [[0, .31, 0, .31, 0, .31, 0, .31]] };
  function blow(w, f) {
    const L = cling.limbs, put = (i, ax, ay, az, ar, bx, by, bz, br) => { const l = L[i]; l[0] = ax; l[1] = ay; l[2] = az; l[3] = ar; l[4] = bx; l[5] = by; l[6] = bz; l[7] = br; }, m = (a, b) => lerp(a, b, w);
    put(0, 0, m(.31, .2), m(0, .1), m(.31, .17), -.07 * w, m(.31, .32), -.46 * w, m(.31, .27));
    put(1, 0, m(.31, .15), m(0, .1), m(.29, .1), .06 * w, m(.31, .06), m(0, .66), m(.29, .04)); put(2, .06 * w, m(.31, .06), m(0, .66), m(.29, .04), .07 * w, m(.31, .06), m(0, .84), m(.29, .078));
    put(3, 0, m(.31, .2), 0, m(.29, .1), .05 * w, m(.31, .5), m(0, .38), m(.29, .038)); put(4, .05 * w, m(.31, .5), m(0, .38), m(.29, .038), .07 * w, m(.31, .52), m(0, .54), m(.29, .07));
    let X = -.07 * w, Y = m(.31, .32), Z = -.46 * w, R = m(.31, .27);
    for (let i = 0; i < 6; i++) {
      const k = (i + 1) / 6, x = w * (-.05 - .16 * k + .15 * k * Math.sin(k * 5.4 - f)), y = m(.31, .34 + .26 * k * Math.sin(k * 7.1 - f * 1.3) + .06 * k), z = -w * (.46 + 2.7 * k), q = m(.31, .02 + .25 * (1 - k) ** 1.3);
      put(5 + i, X, Y, Z, R, x, y, z, q); X = x; Y = y; Z = z; R = q;
    }
    for (let i = 0; i < 2; i++) { const k = (f * .16 + i * .5) % 1, z = -w * (3.2 + 1.5 * k), q = m(.29, .075 * (1 - k)); put(11 + i, X, Y + .1 * k * w, z, q, X, Y + .1 * k * w, z - .05 * w, q * .7); }
    dot.to(cling, 0);
  }
  const shoe = V(-.779, .104, .871), anchor = shoe.clone().applyQuaternion(car.quaternion).add(home);
  const crawl = new THREE.CatmullRomCurve3([shoe, V(-.86, .27, .69), V(-.96, .56, .22),
    V(-.931, .85, .31), V(-.96, 1, .58), V(-1.086, 1.056, .61), mirror]);
  const P = V(), Q = new THREE.Quaternion(), mid = V(), origin = V(), up = V(0, 1, 0);
  const moving = { pos: V(), look: V(), fov: 41, phoneFov: 70 };
  const line = { melt: .06, limbs: Array.from({ length: 5 }, () => new Array(8).fill(0)) };
  const widths = [.46, .156, .08, .09, .21, .36], heights = [0, .065, .29, .71, .91, 1];
  const desk = { pos: B.dot.at.clone().add(V(.02, .27, .43)), look: B.dot.at.clone().add(V(0, .1, 0)), fov: 43 };
  ctx.app.renderer.initTexture(below); await breathe(); street.visible = false; await ctx.app.renderer.compileAsync?.(A.scene, ctx.camera); await prime(ctx, A.scene, [street, spray]); await prime(ctx, B.scene);
  const start = ctx.app.t;
  let last = 0;
  return {
    seconds: 6, flood: 0,
    update(u, dt, t) {
      const end = ramp(u, .829, .967);
      this.flood = ramp(u, .773, .827) - ramp(u, .833, .89);
      this.exposure = lerp(A.exposure, B.exposure, end);
      this.bloom = lerp(A.bloom, B.bloom, end);
      if (last < .18 && u >= .18) audio.play('stretch');
      if (last < .35 && u >= .35) audio.play('rip');
      if (last < .68 && u >= .68) audio.play('clink');
      last = u;
      if (u >= .83) {
        B.update(start + u * 6, dt);
        draw(desk, B.camera, end);
        dot.position.copy(B.dot.at); dot.rotation.set(0, B.dot.turn || 0, 0);
        dot.scale = B.dot.size; dot.floor = 0; dot.glow = .12; dot.ripple = .15;
        dot.between('marble', B.dot.shape, ramp(u, .83, .921));
        return B;
      }
      A.update(start + u * 6, dt);
      const grab = ramp(u, 0, .18), lift = span(u, .18, .59), snap = ramp(u, .33, .426);
      const crawlK = ramp(u, .425, .64), fill = ramp(u, .597, .691);
      const height = lift * lift * (3 - 2 * lift) * 14 + 34 * ramp(u, .37, .65);
      car.position.copy(home); car.position.y += height;
      car.translateZ(185 * span(u, .36, .85) ** 2);
      passing.position.set(-2.56, 1.57, -.52 + Math.sin(u * 46));
      passing.intensity = ramp(u, .16, .3) * (44 + Math.cos(91 * u) * 22);
      const lit = ramp(u, .1, .19), above = car.position.y - home.y; under.intensity = 26 * lit; wash.intensity = lit * (70 + 11 * Math.min(above, 16) ** 2);
      rim.intensity = 1.9 * ramp(u, .14, .24); back.intensity = 2.3 * ramp(u, .14, .24);
      spray.visible = u > .12 && u < .4; if (spray.visible) { spray.position.copy(home); spray.position.x -= .6; spray.scale.set(.4 + 2.2 * lift, 1, .4 + 2.2 * lift); spray.update(u * 60); }
      // The probe sits inside the gasket. Keep the housing in the shot, not
      // in the probe, once the liquid covers the cavity.
      for (const part of parts) part.layers.set(u > .647 ? 2 : 0);
      street.visible = u > .22; frontage.visible = u > .446; lanes.update(u * 6);
      origin.copy(shoe).applyQuaternion(car.quaternion).add(car.position);
      dot.scale = u < .426 ? lerp(A.dot.size, .2, ramp(u, .145, .207)) : .3;
      dot.rotation.set(0, lerp(A.dot.turn, 0, grab), 0);
      dot.glow = .03 + .36 * (ramp(u, .04, .14) - ramp(u, .394, .54));
      dot.ripple = .15 * (1 - fill); dot.floor = 0;
      if (u <= .18) {
        dot.position.lerpVectors(A.dot.at, anchor, grab);
        dot.position.y += .55 * Math.sin(grab * Math.PI);
        if (u === 0) dot.to(A.dot.shape, 0);
        else dot.between(A.dot.shape, 'marble', grab);
      } else if (u < .426) {
        dot.position.copy(anchor);
        dot.position.y *= 1 - ramp(u, .18, .23);
        dot.position.lerp(origin, snap);
        const len = dot.position.distanceTo(origin) / dot.scale, pinch = Math.min(1, len / 6);
        for (let i = 0; i < 5; i++) for (let j = 0; j <= 1; j++) {
          const k = i + j, h = heights[k], l = line.limbs[i];
          l[4 * j] = Math.sin(h * Math.PI) * len * .028;
          l[4 * j + 1] = len * h + .5 * (1 - pinch + h * pinch);
          l[4 * j + 3] = lerp(.47, widths[k], pinch);
        }
        dot.quaternion.setFromUnitVectors(up, P.subVectors(origin, dot.position).normalize());
        dot.to(line, 0);
      } else {
        crawl.getPointAt(crawlK, P);
        dot.position.copy(P).applyQuaternion(car.quaternion).add(car.position);
        dot.quaternion.copy(car.quaternion).slerp(Q.copy(car.quaternion).multiply(face), fill);
        dot.position.addScaledVector(P.set(0, -.08, 0).applyQuaternion(dot.quaternion), fill);
        if (fill === 0) blow(ramp(u, .426, .455) * (1 - ramp(u, .565, .597)), u * 150);
        else dot.between(bead, insert, fill);
      }
      const close = ramp(u, .354, .5), glass = ramp(u, .5, .695), rush = ramp(u, .707, .83);
      mid.copy(dot.position).lerp(origin, u < .426 ? grab * .5 : 0);
      mid.y += .075 + .41 * (ramp(u, .055, .148) - ramp(u, .186, .3));
      const stretch = ramp(u, .18, .26) - ramp(u, .355, .417);
      mid.y += .54 * stretch;
      const pull = (1.01 + dot.position.distanceTo(origin) * 1.14) * stretch;
      moving.pos.set(lerp(-3.3 - pull, -1.32, close) + 1.31 * glass + .015 * rush,
        lerp(.49, .32, close) - .28 * glass, -.54 - .46 * close + .46 * glass + .49 * rush);
      // Alongside, a little above, with the whole length of it in the frame and the street going by underneath.
      const side = ramp(u, .385, .45) - ramp(u, .545, .64);
      moving.pos.lerp(P.set(-1.95, .74, -.42), side);
      moving.pos.applyQuaternion(car.quaternion).add(mid);
      moving.look.copy(mid).add(P.set(0, -.16, -.3).applyQuaternion(car.quaternion).multiplyScalar(side)); moving.fov = 44 - 13 * glass; moving.phoneFov = 74 - 6 * glass;
      draw(A.camera, moving, ramp(u, 0, .185));
      return A;
    },
    dispose() {
      car.position.copy(home); car.remove(...signs); for (const l of [passing, under, wash, rim, back]) l.intensity = 0; below.dispose(); road.material.dispose(); for (const m of signs) { m.geometry.dispose(); m.material.dispose(); } A.scene.remove(street, spray); spray.geometry.dispose(); spray.material.dispose();
      for (const part of parts) part.layers.set(0);
      street.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); });
      city.material.dispose(); frontage.material.dispose();
    },
  };
}
