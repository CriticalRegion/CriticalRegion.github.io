// Heads or tails, a person or a machine. The stranger throws itself at the lens, turning over, and each turn there is less of a person
// and more of a coin. It hangs there spinning. Every time a face goes by it fills the picture, and every time the edge goes by the place
// behind it has changed. Then it falls to the marble of the coin hall, rolls round on its rim the way a dropped coin does, and stops dead.
//
//   0.00  gathers itself      0.40  off the floor, tumbling      1.55  first face: hall      2.02 booths   2.46 hall   2.88 booths   3.28 hall
//   4.00  rim on marble       4.0-6.1  rolling, then rattling flat, faster and lower      6.12  stops dead (the accent)      6.46  lets go, becomes the pool
import * as THREE from 'three';
import { bump, clamp, ease, easeOut, lerp, span } from '../engine/maths.js';
import { track, land, hand } from '../engine/motion.js';
import { breathe } from '../engine/breathe.js';
import { makeCoin, surroundings } from './lib/toss-coin.js';
import { loose } from '../places/booths.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), S = 7.5;
const R = .50, H = .040, FACES = [1.55, 2.02, 2.46, 2.88, 3.28], DOWN = 4.0, FLAT = 6.12, ALPHA = 1.44;

/** A coin settling: worked out once, step by step, then looked up. Where its middle is, how it leans, where it touches, how far it has turned. */
function settling(T, turn0) {
  const n = 600, a = new Float32Array(n + 1), ph = new Float32Array(n + 1), ps = new Float32Array(n + 1), ro = new Float32Array(n + 1); let f = turn0, p = 0;
  for (let i = 0; i <= n; i++) {
    const s = i / n; a[i] = ALPHA * Math.pow(1 - s, .56); ro[i] = .40 * (1 - ease(clamp(s / .62))); ph[i] = f; ps[i] = p;
    const w = 4.6 + 4 * s + 17 * s ** 4; f += w * T / n; p -= (ro[i] / R + Math.cos(a[i])) * w * T / n;
  }
  const at = (A, s) => { const x = clamp(s) * n, i = Math.min(n - 1, x | 0); return lerp(A[i], A[i + 1], x - i); };
  return { lean: s => at(a, s), round: s => at(ph, s), spin: s => at(ps, s), out: s => at(ro, s), last: ps[n] };
}

export default async function (ctx, A, B) {
  const { app, dot, audio, calm, phone } = ctx, tall = innerHeight > innerWidth || phone, coin = await makeCoin(ctx, R, H), cu = coin.u; await breathe();
  const spray = loose(ctx, 26), beads = Array.from({ length: 26 }, (_, i) => ({ a: i * 2.39996, d: .55 + (i * .618 % 1) * .9, y: .35 + (i * .414 % 1) * 1.1, s: .012 + (i * .732 % 1) ** 2 * .034, t: (i * .271 % 1) }));
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 }, c: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float k;uniform vec2 c;void main(){float d=length(u-c*.45),e=length(u-c);gl_FragColor=vec4(.012,.007,.004,k*max(.72*smoothstep(.95,.1,d),.95*exp(-e*e*60.))*smoothstep(1.,.8,length(u)));}' })); shadow.layers.set(2); shadow.renderOrder = 1;

  /* where everything is */
  const near = new THREE.Group(); for (const [w, h, c, k, at] of [[.5, 2.6, '#f2f8ff', 3.4, [-.9, 1.7, 3.4]], [.20, 2.4, '#ff4f90', 6, [2.6, 1.3, 3.6]], [2.6, .24, '#ffffff', 4, [.8, 2.75, 2.6]], [1.6, .30, '#ffb3cf', 2, [.7, .06, 3.2]]]) near.add(ctx.kit.card(w, h, c, k, at, [.9, 1.2, 2.2])); for (const [w, h, c, k, at] of [[2.6, .16, '#ffffff', 3.2, [0, 2.95, 4.1]], [2.2, .10, '#ff8db4', 3.2, [.1, 2.95, 4.9]], [.12, 1.9, '#ffffff', 3, [-1.2, 2.2, 5.0]], [.8, .5, '#ffd3e2', 1.8, [.9, 2.8, 5.6]]]) near.add(ctx.kit.card(w, h, c, k, at, [.05, 1.35, 4.7])); A.scene.add(near);      // for Dot alone, on its way to us
  const deck = B.deck, C = V(0, 0, B.dot.at.z), start = dot.position.clone(), size0 = dot.scale, turn0 = dot.rotation.y, first = dot._snap(); while (first.L.length < 32) first.L.push([0, .5, 0, -.2, 0, .5, 0, -.2]); while (first.S.length < 6) first.S.push([0, .5, 0, .02, .02, .02, -.3, 0]);
  const camP = track([[0, A.camera.pos], [.62, V(-.05, .86, 5.05)], [1.55, V(.02, 1.22, 5.45)], [2.5, V(.10, 1.40, 5.20)], [3.30, V(.02, 1.42, 4.7)], [DOWN, V(-.26, .58, 3.42)], [5.1, V(-.46, .44, 3.02)], [FLAT, V(-.10, .98, 2.86)], [6.35, V(-.07, 1.02, 2.90)], [S, B.camera.pos]]);
  const camL = track([[0, A.camera.look], [.62, V(.80, 1.42, 0)], [1.55, V(.06, 1.42, 0)], [2.5, V(.04, 1.80, 0)], [3.30, V(.02, 1.22, 0)], [DOWN, V(0, .50, 1.3)], [5.1, V(-.02, .27, 1.5)], [FLAT, V(0, .06, 1.52)], [6.35, V(0, .08, 1.52)], [S, B.camera.look]]);
  const wide = track([[0, A.camera.fov], [1.55, 42], [3.3, 42], [DOWN, 44], [6.35, 42], [S, B.camera.fov]]), pw = track([[0, A.camera.phoneFov || 60], [1.55, 64], [3.3, 64], [DOWN, 66], [6.35, 64], [S, B.camera.phoneFov || 66]]);
  const view = { pos: V(), look: V(), fov: 40, phoneFov: 60 };

  /* how it turns: half a turn from each face to the next, first face at 0 */
  const twist = track([[0, -2.5 * PI - .0], [.30, -2.5 * PI - .16, 0], [.52, -2.5 * PI + .55], [FACES[0], 0], [FACES[1], PI], [FACES[2], 2 * PI], [FACES[3], 3 * PI], [FACES[4], 4 * PI], [3.66, 5 * PI], [DOWN, 6 * PI, 7]], { free: true });
  const roll = settling(FLAT - DOWN, PI / 2 + .12);
  const lie = roll.last;                                                                                   // the way the head is up when it stops

  /* a drop of Dot in the shape of the coin before it was struck */
  const lens = { melt: .05, limbs: [], slabs: [[0, .5, 0, .5, .5 * H / R, .5, 0, 1]] }, body = { melt: .1, limbs: Array.from({ length: 32 }, () => new Array(8).fill(0)), slabs: Array.from({ length: 6 }, () => new Array(8).fill(0)) };
  const size = B.dot.size, flat = { melt: .05, limbs: [], slabs: [[0, H / size, 0, R / size, H / size, R / size, 0, 1]] };
  // which parts of the coat go first: the ends furthest from its middle
  const far = first.L.map(l => clamp(Math.hypot((l[0] + l[4]) / 2, (l[1] + l[5]) / 2 - .62) / .6));
  function gather(k, crouch, sip) {                                                                                     // 0: the stranger. 1: a flat round drop
    for (let i = 0; i < 32; i++) {
      const l = first.L[i], o = body.limbs[i], q = ease(clamp(k * 1.7 - (1 - far[i]) * .45)), a = i * 2.4, r = .20 * Math.sqrt((i + .5) / 32), y = .5;
      for (let j = 0; j < 8; j++) { const goal = j % 4 === 3 ? (l[3] < -.1 ? -.2 : lerp(.12, -.03, clamp(k * 1.6 - .6))) : j % 4 === 1 ? y : j % 4 === 0 ? Math.cos(a) * r : Math.sin(a) * r; o[j] = lerp(l[j], goal, q); }
    }
    for (let i = 0; i < 6; i++) { const s = first.S[i], o = body.slabs[i], q = s[1] < .1 ? sip : ease(clamp(k * 1.8 - .1)); for (let j = 0; j < 8; j++) o[j] = lerp(s[j], j === 1 ? (s[1] < .1 && k <= 0 ? .03 : lerp(.03, .5, s[1] < .1 ? ease(clamp(k * 2)) : 1)) : j < 3 ? 0 : j === 6 ? s[6] : j === 7 ? s[7] : .03, q); }
    const o = body.slabs[5], g = ease(span(k, .10, .55)), f = ease(span(k, .45, 1)); o[0] = o[2] = 0; o[1] = .5; o[3] = o[5] = lerp(.02, lerp(.27, .5, f), g); o[4] = lerp(.02, lerp(.27, .5 * H / R, f), g); o[6] = lerp(-.3, 0, clamp(k * 12)); o[7] = 1;
    if (crouch > 0) for (const o of body.limbs) for (const j of [0, 4]) { o[j + 1] *= 1 - .20 * crouch; o[j] *= 1 + .10 * crouch; o[j + 2] += .10 * crouch * Math.max(0, o[j + 1] - .3); } if (crouch > 0) for (const o of body.slabs) if (o[1] > .1) { o[1] *= 1 - .20 * crouch; o[2] += .05 * crouch; }
    body.melt = lerp(first.melt, .16, ease(span(k, 0, .35))) - .11 * ease(span(k, .6, 1)); return body;
  }

  const Q = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), QX = new THREE.Quaternion(), QT = new THREE.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), P = V(), W = V(), hover = V(), er = V(), et = V(), M = new THREE.Matrix4(), n = V(), up = V(), axis = V();
  const yaw = new THREE.Quaternion().setFromAxisAngle(Y, turn0);
  /** Just in front of the lens. Nearer when a face is towards us, further when it is edge on, a little high, then a little low, as a tossed coin would be. */
  function atLens(t, out) {
    const c = ctx.camera, k = c.quaternion, th = twist(t), e = Math.sin(th) ** 2, near = lerp(1.7, 1, ease(span(t, 1.12, 1.53))) * R / (1.03 * Math.tan(c.fov * PI / 360) * Math.hypot(1, c.aspect)), d = near * lerp(1, 1.62, e); out.set(e * .05 * Math.sin(t * 2.2), e * (.10 * Math.sin((t - 1.5) * 1.75) - .03), -d); return out.applyQuaternion(k).add(ctx.camera.position);
  }
  function facing(t, out) { const th = twist(t), lean = (calm ? 0 : .16) * Math.sin(t * 2.6 - 1.2) * ease(span(t, 1.0, 1.6)); QX.setFromAxisAngle(X, th + PI / 2); QT.setFromAxisAngle(Z, lean); return out.copy(ctx.camera.quaternion).multiply(QT).multiply(QX); }
  function onRim(s, pos, q) {                                                                              // on the marble. In the deck's own frame, because the whole hall leans
    const a = roll.lean(s), f = roll.round(s), o = roll.out(s), y = Math.sin(a) * R + Math.cos(a) * H; er.set(Math.cos(f), 0, Math.sin(f)); et.set(-Math.sin(f), 0, Math.cos(f));
    n.copy(er).multiplyScalar(Math.sin(a)).addScaledVector(Y, Math.cos(a)); up.copy(er).multiplyScalar(-Math.cos(a)).addScaledVector(Y, Math.sin(a));
    M.makeBasis(W.crossVectors(n, axis.copy(up).negate()).normalize(), n, axis); q.setFromRotationMatrix(M).multiply(QT.setFromAxisAngle(Y, -(roll.spin(s) - lie) + (f - roll.round(1)) * 0));
    pos.copy(C).addScaledVector(er, o); pos.y = y + .004; const b = s * (FLAT - DOWN); pos.y += b < .30 ? .55 * b * (1 - b / .30) * 1.0 : b < .44 ? .30 * (b - .30) * (1 - (b - .30) / .14) : 0;
    pos.applyQuaternion(deck.quaternion); q.premultiply(deck.quaternion);
  }

  /* what the coin sees at the lens, in each place, so that nothing jumps in it when the place changes */
  A.scene.updateMatrixWorld(true); B.scene.updateMatrixWorld(true); for (let i = 0; i < 40; i++) deck.rotation.z = deck.rotation.z || 0;
  const seat = V(.06, 1.36, 4.6), rig = (a, b) => [[.7, 3.2, '#eaf4ff', .85, -2.6, .7, 1.9], [.30, 3.2, a, 2.6, 2.4, .3, 1.5], [4.4, .30, '#ffffff', 1.4, 0, 2.5, .8], [3.2, .4, b, 1.4, .3, -1.7, 2.0], [.10, 2.2, '#ffffff', 2.2, 1.35, .6, 2.9]];
  const envA = surroundings(ctx, A.scene, seat, rig('#ff3f86', '#ff8fb6')), envB = surroundings(ctx, B.scene, seat, [...rig('#ffb347', '#ffcf8a'), [4.6, 1.5, '#ffbe72', .95, -.2, -2.0, 1.2], [3.4, 1.3, '#ffe0ae', .9, .5, 2.2, 1.6], [.5, 2.6, '#7fe0e6', 1.0, 2.2, -.5, 2.4]]);
  // and on the marble: only the coin can see these
  const over = new THREE.Group(); for (const [w, h, c, k, at] of [[1.3, .55, '#fff1d6', 2.2, [-.7, 2.7, .1]], [.28, 2.2, '#ffffff', 3.2, [1.7, 1.7, 2.6]], [2.6, .3, '#ffb653', 3, [0, 1.25, -1.6]], [.26, 1.8, '#a9ecff', 3.4, [-2.1, 1.0, 1.4]], [.7, .9, '#ffe2b0', 1.5, [.2, 1.7, 4.6]]]) over.add(ctx.kit.card(w, h, c, k, at, [0, .3, 1.53])); cu.uA.value = envA.texture; cu.uB.value = envB.texture; await breathe();
  // the small change on the floor makes room for the big coin, and comes back when it has gone
  const loosely = [], M2 = new THREE.Matrix4(), none = V(); deck.traverse(o => { if (o.isInstancedMesh && (o.count === 38 || o.name === 'loose' && o.count === 35)) loosely.push(o); });
  const thin = k => { for (const o of loosely) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M2); o.setMatrixAt(i, M2.scale(none.setScalar(ease(clamp(k * 1.8 - (i * .618 % 1) * .8))))); } o.instanceMatrix.needsUpdate = true; } }; let witness = null; deck.traverse(o => { if (o.geometry?.parameters?.radius === .052) witness = o; });
  const group = new THREE.Group(); group.add(coin, coin.ghost, spray, shadow); let scene = null, last = -1, was = false; coin.visible = false; const vel = V(), old = V();
  /** The crown it throws up when it lands. The drops run home to the rim. */
  const squash = [1, 1, 1];
  function drops(t) {
    spray.visible = t > DOWN && t < 5.5 && !calm; if (!spray.visible) return;
    for (let i = 0; i < beads.length; i++) {
      const b = beads[i]; let sz = b.s * 1.25;
      {
        const a = t - DOWN, f = roll.round(0), cx = C.x + Math.cos(f) * (.40 + R * Math.cos(ALPHA)), cz = C.z + Math.sin(f) * (.40 + R * Math.cos(ALPHA)), v = b.d * 1.5, up2 = 1.2 + 1.9 * b.y, T1 = up2 / 4.9, air = Math.min(a, T1), slide = Math.max(0, a - T1), d = v * air * .55 + v * .16 * (1 - Math.exp(-6 * slide)), home = ease(span(a, .55 + b.t * .35, 1.05 + b.t * .42));
        P.set(cx + Math.cos(b.a) * d, a < T1 ? up2 * a - 4.9 * a * a + .012 : .012 + .05 * Math.abs(Math.sin(slide * 16)) * Math.exp(-9 * slide), cz + Math.sin(b.a) * d); W.copy(C).addScaledVector(er.set(Math.cos(roll.round(span(t, DOWN, FLAT))), 0, Math.sin(roll.round(span(t, DOWN, FLAT)))), roll.out(span(t, DOWN, FLAT)) + R * Math.cos(roll.lean(span(t, DOWN, FLAT)))); W.y = .012; P.lerp(W, home); sz *= (1 - ease(span(home, .93, 1))) * ease(span(a, 0, .04)); const lay = P.y < .05 ? .55 : 1; squash[0] = squash[2] = sz * (lay < 1 ? 1.25 : .9); squash[1] = sz * (lay < 1 ? .6 : 1.25); P.applyQuaternion(deck.quaternion);
      }
      spray.put(i, P.x, P.y, P.z, squash);
    }
    spray.instanceMatrix.needsUpdate = true;
  }
  const cues = [[.36, 'stretch', .8], ...FACES.map((f, i) => [f - .06, 'whoosh', .32 + .06 * i]), [DOWN, 'ring', .9], [DOWN + .30, 'coin', .8], [DOWN + .44, 'coin', .5], [DOWN + .5, 'roll', .7], [FLAT, 'clunk', 1], [FLAT, 'coin', .4], [6.55, 'drip', .8]];
  for (let i = 0; i < 16; i++) cues.push([DOWN + .75 + 1.32 * (1 - (1 - i / 16) ** 1.7), 'clink', .16 + .03 * i]);

  return {
    seconds: S, flood: 0, sets: [], exposure: A.exposure, bloom: A.bloom,
    update(u, dt, time) {
      const t = u * S, inB = FACES.reduce((s, f) => t >= f ? !s : s, false), room = inB ? B : A; for (const [at, name, k] of cues) if (last < at && t >= at && last >= 0) audio.play(name, { k }); const before = last < 0 ? t : last; last = t;
      if (!inB || t < 1.6) A.update?.(time, dt); B.update?.(time, dt); if (room.scene !== scene) { scene = room.scene; scene.add(group); if (inB) scene.add(over); }
      this.exposure = room.exposure; this.bloom = lerp(room.bloom, .2, .5 * bump(span(t, .8, 4)));
      /* camera */
      if (u >= 1) { view.pos.copy(B.camera.pos); view.look.copy(B.camera.look); view.fov = B.camera.fov; view.phoneFov = B.camera.phoneFov; } else { camP(t, view.pos); camL(t, view.look); view.fov = wide(t); view.phoneFov = pw(t); }
      if (tall && t > 0 && t < S) { const k = bump(span(t, 3.4, S)); view.pos.z += 1.15 * Math.sqrt(k); view.look.y += .02 * k; }
      if (!calm) view.pos.addScaledVector(hand(t, 3, W), .012 * bump(u)); app.view(null, view); ctx.camera.updateMatrixWorld();
      /* Dot, or the coin it has become */
      const struck = t >= 1.12 && t < 6.67, s = span(t, DOWN, FLAT); coin.visible = struck; coin.ghost.visible = false; spray.visible = false; shadow.visible = false; dot.visible = true; dot.floor = -9; dot.ripple = struck ? 0 : .1; dot.glow = .035; dot.u.uRough.value = 0;
      if (B.caught) { const k = ease(span(t, 6.75, 7.4)); B.caught.position.y += t < 6.4 ? 40 : 3.2 * (1 - k); B.trail.visible = t > 7.42; } if (B.pour) B.pour.intensity = 30 * ease(span(t, 3.3, 3.8)) * (1 - ease(span(t, 6.3, 7.4)));
      if (t < S) { const k = span(t, 6.55, 7.45); thin(k); if (witness) witness.visible = k > .9; }
      dot.flow = t < 1.12 ? 1 - ease(span(t, .86, 1.08)) : struck ? 0 : ease(span(t, 6.67, 6.95)); dot.tail = struck ? 0 : dot.flow; if (struck !== was) { was = struck; dot.quiet(); } if (before < .34 && t >= .34) { dot.knock(Y, 1.1); dot.spill(9, W.set(-.4, 2.6, 1.2), .8); }
      if (t < 1.12) {
        const k = span(t, .30, 1.12); atLens(Math.max(t, .9), hover); const d0 = W.copy(start).sub(ctx.camera.position).length(), d1 = hover.distanceTo(ctx.camera.position), go = k <= 0 ? 0 : (d0 - d0 * Math.pow(d1 / d0, lerp(k, ease(k), .20))) / (d0 - d1); const g = gather(Math.pow(span(t, .44, 1.10), 1.35), calm ? 0 : ease(span(t, 0, .26)) * (1 - ease(span(t, .28, .44))), ease(span(t, .04, .36))); dot.to(g, 0);
        dot.scale = lerp(size0, 2 * R, ease(span(t, .55, 1.10))); 
        P.copy(start); P.y += .5 * size0; P.lerp(hover, go); P.y += .92 * Math.sin(PI * Math.min(1, k)) * (1 - k * .4);
        facing(t, Q); Q1.copy(yaw).slerp(Q, ease(span(t, .30, .75))); dot.quaternion.copy(Q1); W.set(0, .5 * dot.scale, 0).applyQuaternion(Q1); dot.position.copy(P).sub(W); if (t < .30) { dot.floor = 0; dot.position.y = start.y; }
        if (t < .30) dot.quaternion.copy(yaw);
      } else if (struck) {
        if (t < DOWN) {
          atLens(t, P); facing(t, Q); const fall = span(t, FACES[4] + .02, DOWN);
          if (fall > 0) { onRim(0, W, Q2); const g = fall * fall * (1.25 - .25 * fall), h = V.t1 ||= V(); h.copy(P).lerp(W, 1 - (1 - fall) ** 1.7); h.y = lerp(P.y, W.y, g) + .16 * Math.sin(PI * fall); P.copy(h); Q.slerp(Q2, ease(span(t, DOWN - .30, DOWN))); }
        } else onRim(s, P, Q);
        coin.position.copy(P); coin.quaternion.copy(Q); coin.updateMatrix(); coin.ghost.visible = inB && t > 3.6 && t < 6.67; if (coin.ghost.visible) { W.copy(Y).applyQuaternion(deck.quaternion); const { x, y, z } = W; coin.ghost.matrix.set(1 - 2 * x * x, -2 * x * y, -2 * x * z, 0, -2 * x * y, 1 - 2 * y * y, -2 * y * z, 0, -2 * x * z, -2 * y * z, 1 - 2 * z * z, 0, 0, 0, 0, 1).multiply(coin.matrix); coin.ghost.matrixWorldNeedsUpdate = true; coin.ghost.material.uniforms.uK.value = .26 * ease(span(t, 3.6, DOWN)); }
        const soft = Math.max(1 - ease(span(t, 1.14, 1.55)), ease(span(t, 6.42, 6.66)));
        cu.uP.value = lerp(14, 2, Math.pow(soft, .55)); cu.uRel.value = 1 - soft; cu.uT.value = t; cu.uWob.value = calm ? 0 : .45 * (1 - ease(span(t, 1.12, 1.5))) * Math.sin(PI * span(t, 1.1, 1.5)) + .22 * Math.exp(-7 * Math.max(0, t - DOWN)) * (t > DOWN ? 1 : 0) + .10 * ease(span(t, 6.46, 6.6)) * (1 - ease(span(t, 6.62, 6.67)));
        cu.uStill.value = ease(span(t, 1.15, 1.4)) * (1 - ease(span(t, 3.5, 3.95))); let ab = 0; FACES.forEach((f, i) => { const k = ease(span(t, f - .16, f + .16)); ab = i % 2 ? Math.min(ab, 1 - k) : Math.max(ab, k); }); cu.uAB.value = ab;
        dot.scale = H * .9; dot.to('marble', 0); dot.quaternion.copy(Q); W.set(0, -.5 * dot.scale, 0).applyQuaternion(Q); dot.position.copy(P).add(W);          // inside the metal, so that it sees what the coin sees
        if (t > DOWN - .3) { shadow.visible = true; W.copy(P); const y = Math.max(0, W.y - .03); { const a = roll.lean(s), f = roll.round(s), o = roll.out(s), big = R * 3.4; shadow.position.copy(C).addScaledVector(er.set(Math.cos(f), 0, Math.sin(f)), o); shadow.position.y = .010; shadow.position.applyQuaternion(deck.quaternion); shadow.quaternion.copy(deck.quaternion); shadow.scale.setScalar(big); shadow.material.uniforms.c.value.set(Math.cos(f), Math.sin(f)).multiplyScalar(Math.cos(a) * R / (big / 2) * 1); } shadow.material.uniforms.k.value = .85 * ease(span(t, DOWN - .3, DOWN)) * (1 - ease(span(t, 6.45, 6.67))); }
      } else {
        const k = span(t, 6.67, S); dot.floor = B.dot.floor ?? 0; dot.position.copy(B.dot.at); dot.scale = size; dot.rotation.set(0, lerp(0, B.dot.turn || 0, k), deck.rotation.z); dot.glow = .042; if (k >= 1) dot.to(B.dot.shape, 0); else dot.between(flat, B.dot.shape, land(k, .8) * .55 + .45 * ease(k));
      }
      drops(t); return room;
    },
    dispose() { near.removeFromParent(); near.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); group.removeFromParent(); coin.dispose(); spray.dispose?.(); spray.geometry.dispose(); shadow.geometry.dispose(); shadow.material.dispose(); envA.dispose(); envB.dispose(); over.removeFromParent(); over.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); if (witness) witness.visible = true; if (B.pour) B.pour.intensity = 0; if (B.trail) B.trail.visible = true; dot.u.uRough.value = 0; dot.flow = dot.tail = 1; },
  };
}
