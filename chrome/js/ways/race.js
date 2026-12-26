// The crack outruns the roof and goes straight down the face of the building, and Dot goes after it: a tongue of metal
// running down wet glass, dividing round whatever is bolted there, always a stride behind the tearing edge.
//   0.00 the roof cracks under it   0.40 over the edge   0.95-4.05 the race: divides at 1.6, 2.4 and 3.1   4.10 the street   4.3-5.8 up among the blocks
import * as T from 'three';
import { bump, ease, lerp, span } from '../engine/maths.js';
import { track, shudder } from '../engine/motion.js';
import { facade, route } from './lib/race-wall.js';
import { deck, street } from './lib/race-street.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), s01 = (t, a, b) => ease(span(t, a, b));
const ZW = -2.50, TOP = 150, SECONDS = 5.9, CUT = 4.22, GROUND = 58;
// What it has to go round: where, how wide, how long it takes to part and to meet again, and into how many.
const STONES = [{ s: 9.6, w: .60, a: 3.0, b: 3.4, n: 2, len: 1.0 }, { s: 21.6, w: .36, a: 4.0, b: 4.4, n: 2, len: 4.0 }, { s: 41.4, w: 1.02, a: 5.2, b: 5.4, n: 3, len: 1.0 }];

export default async function (ctx, A, B) {
  const { kit, app, dot, calm, audio } = ctx, cam = ctx.camera, city = A.city;
  const path = route(41), lane = path.lane;
  // seconds to metres down the wall. A fall, all but: it starts at a run and gains nine metres a second every second.
  const run = track([[.20, -1.0, 0], [.42, -.80, 2.2], [.95, 1.0, 5.4], [1.7, 6.6, 9.6], [2.5, 17.6, 17.6], [3.3, 35.0, 25.8], [CUT, GROUND + .25, 25.6]], { free: true });
  const lead = t => lerp(.9, 3.3, s01(t, .5, 2.2)) - 2.2 * s01(t, 3.75, 4.1), tip = t => t < .5 ? lerp(-3.4, run(.5) + lead(.5), Math.pow(span(t, .05, .5), .8)) : run(t) + lead(t);
  const table = Float32Array.from({ length: 600 }, (_, i) => tip(i / 599 * CUT)), born = s => { let a = 0, b = 599; while (b - a > 1) { const m = a + b >> 1; if (table[m] < s) a = m; else b = m; } return (a + (s - table[a]) / Math.max(table[b] - table[a], 1e-5)) / 599 * CUT; };
  const X = s => lane(s), coolers = [[X(STONES[0].s), STONES[0].s + .1, .98], [X(STONES[2].s) - .56, STONES[2].s, .92], [X(STONES[2].s) + .56, STONES[2].s + .12, .92]];
  const wall = facade(ctx, city, { path, born, from: 0, to: GROUND, burst: 4.03, coolers, signs: [{ x: X(23.4), s: 21.4, text: 'OPEN', col: '#ff3f86', k: 2.2 }, { x: 5.6, s: 36, text: 'NOODLES', col: '#35d6ff', k: 1.6 }] });
  wall.group.position.set(0, TOP, ZW); wall.group.rotation.x = -Math.PI / 2;
  const shift = { value: TOP }, base = street(ctx, wall, { x: lane(GROUND), shift }); A.scene.add(wall.group);
  const start = deck(wall, path.at(0));
  const cards = new T.Group(); cards.add(kit.card(4.6, .62, '#cfeefc', 3.4, [0, 2.1, -3.1], [0, .1, 0]), kit.card(5, .16, '#ff7a2c', 8, [0, .62, -2.7], [0, .1, 0]), kit.card(.42, 4.6, '#e8f7ff', 7, [1.7, 1.0, .9], [0, 0, 0]), kit.card(.22, 4.6, '#54dcff', 6, [-1.8, .7, .6], [0, 0, 0]), kit.card(2.2, 1.2, '#eaf6fb', 2.2, [.5, 2.0, 2.6], [0, 0, 0])); cards.add(kit.card(2.6, 1.3, '#bfe6f6', 1.7, [.7, 2.6, -1.5], [0, 0, 0])); wall.group.add(cards);
  // The city's own tower stands a hand's breadth behind this wall, and one lit window of it filled half of Dot. This stands between them, seen only by Dot: the wall itself, a metre and a half back.
  const behind = new T.Mesh(new T.PlaneGeometry(80, 80), new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uS: { value: 0 }, uX: { value: 0 }, uHeat: wall.U.uHeat }, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'varying vec3 vW;uniform float uS,uX,uHeat;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}void main(){vec3 d=normalize(vW-cameraPosition);vec2 q=d.xy*1.5/max(d.z,.02);float far=smoothstep(2.,16.,length(q));vec2 g=vec2((q.x+uX)/3.6+.5,(uS-q.y)/3.4),i=floor(g),f=g-i;float rib=max(smoothstep(.40,.46,abs(f.x-.5)),smoothstep(.17,.11,f.y));vec3 glass=mix(vec3(.010,.022,.028),vec3(.05,.12,.15),smoothstep(.1,1.,f.y)*.7);glass+=vec3(1.,.52,.22)*.34*step(h(i),.16)*(.35+.65*smoothstep(1.,.2,f.y));vec3 c=mix(glass,vec3(.075,.085,.092),rib);c=mix(c,vec3(.045,.060,.066),far);c+=vec3(1.,.42,.13)*(.05+.16*uHeat)*exp(-abs(q.x)*2.6);gl_FragColor=vec4(c,1.);}' }));
  behind.layers.set(1); behind.frustumCulled = false; behind.visible = false; A.scene.add(behind);

  // ---- where a point s metres along, x across and h out from the surface really is. Before 0.8 it is still climbing over the parapet.
  const over = track([[-1.0, [0, 150.0, A.dot.at.z]], [-.62, [0, 150.03, -2.18]], [-.22, [0, 150.14, -2.42]], [.22, [0, 149.93, -2.62]], [.8, [0, TOP - .8, ZW], [0, -1, 0]]], { tight: true }), n0 = V();
  const lie = s => s01(s, -.75, .55), place = (s, x, h, v) => { const k = lie(s); n0.set(0, Math.cos(k * Math.PI / 2), -Math.sin(k * Math.PI / 2)); if (s < .8) over(Math.max(s, -1.0), v); else v.set(0, TOP - s, ZW); v.x = lerp(A.dot.at.x, x, s01(s, -1, 1.5)); return v.addScaledVector(n0, h); };
  const part = (s, j) => { let o = 0; for (const q of STONES) { const k = s01(s, q.s - q.a, q.s - .5) * (1 - s01(s, q.s + q.len + .4, q.s + q.len + q.b)); if (k <= 0) continue; o += q.n === 3 ? j * (q.w + .18) * k : (j === 0 ? -1 : j) * (q.w + .14) * k * (j === 0 ? .92 : 1); } return o; };
  const apart = s => { let m = 0; for (const q of STONES) m = Math.max(m, s01(s, q.s - q.a, q.s - .5) * (1 - s01(s, q.s + q.len + .4, q.s + q.len + q.b))); return m; };
  const meets = STONES.map(q => { let t = 0; while (run(t) < q.s + q.len + q.b * .62) t += .004; return t; });

  // ---- the body: three strands on one path. Where they run together they are one tongue; where they cannot, they are three.
  const off = track([[3.84, 0, 0], [4.08, .70], [CUT, .785, -.6]], { free: true }), gather = t => s01(t, 3.80, 4.14);      // at the foot of the wall it draws itself together and leaps for the hole
  const N = 7, body = { melt: .16, limbs: Array.from({ length: 32 }, () => [0, 0, 0, -.3, 0, 0, 0, -.3]), slabs: [] }, pts = Array.from({ length: 3 }, () => Array.from({ length: N }, () => ({ v: V(), r: 0 })));
  const inv = new T.Quaternion(), face = new T.Quaternion(), tmp = V(), right = V(1, 0, 0), ax = V(), ay = V(), az = V(), mx = new T.Matrix4();
  function pose(t) {
    const H = run(t), g = gather(t), air = off(t), long = lerp(lerp(.30, lerp(1.0, 1.9, s01(t, 1.4, 3)), s01(t, .3, 1.0)), .16, g), S = dot.scale, mid = H - long * .42, k = lie(mid);
    place(mid + .5 * S * s01(t, .8, 1.3), X(Math.max(mid, 0)), air + .12 * g, dot.position); ay.set(0, Math.cos(k * Math.PI / 2), -Math.sin(k * Math.PI / 2)); az.crossVectors(right, ay); face.setFromRotationMatrix(mx.makeBasis(right, ay, az)); dot.quaternion.copy(face); inv.copy(face).invert();
    const R = lerp(lerp(.115, .285, s01(t, .4, 1.25)), .185, g); let n = 0;
    for (let j = 0; j < 3; j++) for (let i = 0; i < N; i++) {
      const e = i / (N - 1), late = (j === 1 ? 0 : j === 0 ? .10 : .03) * long, s = H - long * e * (1 + .06 * j) - late * apart(H), a = apart(s), jj = j - 1, q = pts[j][i];
      const w = Math.sin(s * 2.6 - t * 7 + j * 2.1), fat = (i === 0 ? .96 : 1.06 - lerp(.80, .20, g) * Math.pow(e, 1.4)) * (1 + .05 * w * (.3 + e)); q.r = R * fat * lerp(1, .72, a);
      const ledge = Math.max(0, 1 - Math.abs(((s % 3.4) + 3.4) % 3.4 - 1.0) * 5) * .05 * s01(s, 1, 2);
      place(s, X(Math.max(s, 0)) + part(s, jj) + .05 * Math.sin(s * 2.3 + j * 2 + t * 3) * (1 - a) * (1 - g), air + q.r * .62 + ledge * (1 - g) + .03 * w * w + (i === 0 ? .05 + .02 * Math.sin(t * 21) : 0), q.v); q.v.sub(dot.position).applyQuaternion(inv).divideScalar(S);
    }
    for (let j = 0; j < 3; j++) for (let i = 0; i < N - 1; i++) { const a = pts[j][i], b = pts[j][i + 1], L = body.limbs[n++]; L[0] = a.v.x; L[1] = a.v.y; L[2] = a.v.z; L[3] = a.r / S; L[4] = b.v.x; L[5] = b.v.y; L[6] = b.v.z; L[7] = b.r / S; }
    // where the arms meet they throw up a crest, and what leaves it falls back in
    let m = -1; for (let i = 0; i < meets.length; i++) if (t >= meets[i] && t < meets[i] + .8) m = i;
    for (let i = 8; i < 9; i++) { const L = body.limbs[n++]; L[3] = L[7] = -.3; if (m < 0) continue; const f = t - meets[m]; let x, y, z, r;
      const c = span(f, 0, .40); if (c >= 1) continue; x = 0; z = -.30 * c; y = .10 + .34 * 4 * c * (1 - c); r = .13 * bump(c) + .02;
      const s = H - .22 - z; place(s, X(Math.max(s, 0)) + x, y, tmp); tmp.sub(dot.position).applyQuaternion(inv).divideScalar(S); L[0] = L[4] = tmp.x; L[1] = tmp.y; L[5] = Math.min(.05, tmp.y); L[2] = L[6] = tmp.z; L[3] = L[7] = r / S; }
    body.melt = lerp(.14, .10, apart(H)) / S * .55 + .03;
  }

  // ---- the lens: a metre off the wall, two and a half behind
  const pos = V(), look = V(), up = V(), p2 = V(), l2 = V(), frame = { pos, look, fov: 50, phoneFov: 70 }, a = A.camera, b = B.camera, end = B.dot.at, pf = c => c.phoneFov || Math.min(80, c.fov * 1.45), knock = V();
  const shoot = (fov, phoneFov) => { frame.fov = fov; frame.phoneFov = phoneFov; app.view(null, frame); cam.up.copy(up).normalize(); cam.lookAt(look); };
  const height = track([[.3, 1.35], [1.2, 1.05], [1.75, 1.15], [2.35, 1.35], [2.75, 2.35], [3.02, 2.3], [3.4, 1.05], [3.75, 1.02], [CUT, .80]], { free: true }), back = track([[.3, 1.9], [1.1, 2.15], [2.2, 2.6], [3.3, 2.45], [3.90, 2.15], [4.11, .72, 0], [CUT, .80, 2.2]], { free: true }), side = track([[.3, .06], [1.25, -.16], [1.75, .14], [2.5, -.18], [3.2, .10], [3.9, 0], [CUT, 0]], { free: true });
  const hole = lane(GROUND), from = { scene: A.scene }, to = { scene: B.scene }, sounds = [[.03, 'tear'], [.36, 'stretch'], [.62, 'whoosh'], [meets[0], 'plip'], [meets[1], 'plip'], [meets[2], 'plip'], [4.06, 'punch'], [4.10, 'splash'], [CUT + .05, 'splash']]; let last = -1, was = 0; const out = V(0, 0, -1), thrown = V();
  const U = wall.U, slide = track([[.4, 0, 0], [2.4, 34], [CUT, TOP - GROUND - .0, 38]], { free: true }), lite = city.group.position.y;

  // the same crack, seen from above in the next room, and closing
  const pit = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uHot: { value: 1 } }, vertexShader: 'varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 q;uniform float uHot;float h(float n){return fract(sin(n*91.7)*4375.5);}void main(){float a=atan(q.y,q.x)/6.2832*13.+13.,i=floor(a),f=fract(a),e=mix(h(mod(i,13.)),h(mod(i+1.,13.)),f);float R=.58+.26*e+.03*sin(a*7.),r=length(q)/R;if(r>1.35)discard;float in1=1.-smoothstep(.94,1.,r),lip=smoothstep(.96,1.,r)*(1.-smoothstep(1.05,1.35,r));vec3 c=mix(vec3(.12,.085,.065)*(.35+.6*e),vec3(1.,.30,.06)*(.006+.30*uHot*pow(1.-min(r,1.),2.))+vec3(1.,.4,.1)*uHot*.22*smoothstep(.86,.98,r),in1);gl_FragColor=vec4(c,max(in1,lip*.5));}' }));
  pit.position.copy(end); pit.position.y += .004; pit.scale.setScalar(1e-4); pit.renderOrder = -2; B.scene.add(pit);

  return {
    seconds: SECONDS, flood: 0, black: 0, blur: 0, sets: [B.scene, A.scene, { scene: A.scene, without: [A.ledge] }], exposure: A.exposure ?? 1.7, bloom: A.bloom ?? .15,
    update(u, dt) {
      const t = u * SECONDS; if (app.frozen == null) for (const [w, n] of sounds) if (last < w && t >= w) audio.play(n); last = t;
      dot.visible = true; dot.look(null);
      if (t < CUT) {
        const go = s01(t, .16, .42); dot.floor = -.8 * Math.max(s01(t, .22, .46) * (1 - s01(t, 1.0, 1.4)), s01(t, 3.84, 3.96));      // over the edge the body bends right round, and a flat floor would cut a slice off its end
         dot.scale = lerp(lerp(A.dot.size, .5, s01(t, .25, .9)), .46, gather(t)); dot.ripple = .15 * (1 - go * .5); dot.glow = 0;
        A.drops.scale.setScalar(1 - s01(t, .10, .35)); A.ledge.visible = t < 1.2; A.rain.position.y = TOP - 1 - Math.max(run(t), 0);
        city.group.position.y = lite + slide(t); shift.value = TOP - slide(t); A.update(app.t, dt);
        U.uNow.value = t; U.uTip.value = tip(t); const hot = Math.max(tip(t), .0); U.uHot.value.set(path.at(hot), .16, -hot); U.uHeat.value = (t < .3 ? 0 : 1) * (1.1 + (calm ? 0 : .35 * Math.sin(t * 37) * Math.sin(t * 23)));
        start.mesh.visible = t > .03 && t < 1.4; start.u.uGo.value = span(t, .03, .36) * 1.12; base.U.uBlow.value = 1 - Math.pow(1 - span(t, 3.93, 4.16), 3); base.U.uLamp.value = 5.0 - shift.value;
        const own = s01(t, .16, .42); dot.flow = lerp(1, .12, own); dot.tail = 1 - own; dot.ground = t < .2 ? null : -60; for (const m of meets) if (was < m && t >= m && t - was < .1 && t < CUT - .1) { dot.knock(out, .5); if (!calm) dot.spill(5, thrown.set(0, -(run(m + .01) - run(m)) * 96, -2.2), .22); } was = t;
        pose(t); if (t <= .16) { dot.position.copy(A.dot.at); dot.quaternion.identity(); dot.scale = A.dot.size; dot.between(A.dot.shape || 'drop', A.dot.shape || 'drop', 1); } else if (go < 1) dot.between(A.dot.shape || 'drop', body, go); else dot.between(body, body, 1);
        const H = run(t); for (let i = 0; i < 6; i++) { const s = H - .10 - (i >> 1) * .42, j = i & 1 ? 1 : -1; U.uDot.value[i].set(X(Math.max(s, 0)) + part(s, j), .05, -s); }
        cards.position.set(X(Math.max(H, 0)), .1, -H + .4);
        const near = dot.position.z; behind.visible = t > .3 && near < -2.37; behind.position.set(dot.position.x, dot.position.y, t < 3.8 ? Math.min(near + .056, -2.368) : ZW + .056); behind.material.uniforms.uS.value = H; behind.material.uniforms.uX.value = dot.position.x;
        // the camera
        const k = s01(t, .22, 1.02), s = H - back(t); let c = lerp(lane(Math.max(s, 0) + 1.0) * .8 + side(t), X(23.4), s01(t, 2.2, 2.6) * (1 - s01(t, 3.0, 3.4))); const mid = s01(t, 3.78, 4.14); c = lerp(c, dot.position.x, mid); p2.set(c, TOP - s, ZW - height(t)); l2.set(lerp(lerp(c, X(Math.max(H - .5, 0)), .92), dot.position.x, mid), TOP - H - lerp(.25, .50, s01(t, 1.2, 3)) - .9 * s01(t, 3.8, CUT), ZW - lerp(.05, .0, s01(t, 1, 2)) - .80 * s01(t, 3.74, 4.16));
        pos.lerpVectors(a.pos, p2, k); look.lerpVectors(a.look, l2, s01(t, .14, .95)); up.set(0, 1 - s01(t, .35, 1.0), -s01(t, .35, 1.0)); if (!calm) { up.x = .10 * Math.sin((t - 1) * 2.6) * s01(t, 1, 1.4) * (1 - s01(t, 3.6, 4)); pos.addScaledVector(shudder(t - .06, knock), .012); pos.addScaledVector(shudder(t - 4.04, knock), .03); }
        this.blur = calm ? 0 : .35 * bump(span(t, .5, 1.05)); this.exposure = A.exposure ?? 1.7; this.bloom = lerp(A.bloom ?? .15, .24, k);
        shoot(lerp(a.fov, 64, s01(t, .3, 1.2)), lerp(pf(a), 88, s01(t, .3, 1.2))); return from;
      }
      const q = t - CUT, k = s01(t, CUT + .12, SECONDS - .06); B.update?.(app.t, dt);
      dot.flow = lerp(.12, 1, s01(q, .1, .5)); dot.tail = s01(q, .3, .8); dot.ground = q < .8 ? end.y : null; dot.position.copy(end); dot.position.y += track2(q); dot.quaternion.identity(); dot.rotation.y = (B.dot.turn || 0) * s01(q, .3, .9); dot.scale = lerp(.46, B.dot.size ?? B.plan.size, s01(q, 0, .5)); dot.floor = q >= .30 ? B.dot.floor ?? 0 : Math.max(-3, dot.position.y < end.y ? (end.y - dot.position.y) / dot.scale : -3); dot.ripple = .15; dot.glow = .03; pit.scale.setScalar(Math.max(1e-4, .34 * (1 - s01(q, .16, .55)))); pit.material.uniforms.uHot.value = 1 - s01(q, 0, .6); dot.look(B.dot.look || null);
      dot.between('marble', B.dot.shape, s01(q, .28, .95));
      const el = lerp(1.50, Math.atan2(b.pos.y - end.y, Math.hypot(b.pos.x - end.x, b.pos.z - end.z)), k), d = lerp(1.95, b.pos.distanceTo(end), k), az0 = Math.atan2(b.pos.x - end.x, b.pos.z - end.z); pos.set(end.x + Math.sin(az0) * Math.cos(el) * d, end.y + Math.sin(el) * d, end.z + Math.cos(az0) * Math.cos(el) * d);
      look.copy(end); look.y += .1; look.lerp(b.look, k); up.set(0, s01(q, 0, .8), -(1 - s01(q, 0, .8))); if (k >= 1) { pos.copy(b.pos); up.set(0, 1, 0); }
      this.exposure = B.exposure ?? 1.7; this.bloom = B.bloom ?? .28; this.blur = 0; shoot(lerp(60, b.fov, k), lerp(84, pf(b), k)); return to;
    },
    dispose() { dot.flow = dot.tail = 1; dot.ground = null; behind.removeFromParent(); behind.geometry.dispose(); behind.material.dispose(); pit.removeFromParent(); pit.geometry.dispose(); pit.material.dispose(); city.group.position.y = lite; A.ledge.visible = true; A.drops.scale.setScalar(1); A.rain.position.y = 149; start.dispose(); base.dispose(); wall.dispose(); cam.up.set(0, 1, 0); }
  };
}
// through the street and out over the next room, still falling away from the lens: the splash is the engine's
const track2 = q => q >= .30 ? 0 : 1.05 - 3 * q - 1.667 * q * q;
