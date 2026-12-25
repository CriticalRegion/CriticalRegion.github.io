// The sleeper to the night desk. Nobody put the brake on. Dot drops off the pillow into a steel dish on a passing trolley,
// slops about in it all the way down the corridor, and when the trolley meets the night desk, the trolley stops and Dot does not.
//   0.2 looks up, goes   0.62 plop   0.72 whips round into the corridor, lens bolted to the trolley   2.6 the wet floor sign   3.55 the big joint: out of the dish, and caught
//   5.1 the doors marked Pull, pushed   5.48 the desk (the accent)   6.26 rings the bell, gets up as the stamp
import * as T from 'three';
import { breathe } from '../engine/breathe.js';
import { track, arc, land, shudder, hand } from '../engine/motion.js';
import { ease, easeOut, lerp, span, bump, rng, clamp } from '../engine/maths.js';
import { Parts, paper } from '../places/claw.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), ramp = (x, a, b) => ease(span(x, a, b));
const HOP = .24, IN = .62, TA = .72, SW = 1.02, TB = 5.30, TC = 5.48, FLY = .78, END = 7.05, HZ = 240, TRAY = .93, WIDE = 1.3, LAMP = 4.5;
const JOINTS = [[1.30, .75], [1.85, .85], [2.32, .95], [2.72, .9], [3.10, 1.0], [3.50, 2.5], [4.30, 1.0], [4.62, 1.1], [4.90, 1.2]];     // when a wheel meets a joint in the floor, and how hard

/** How the trolley goes: metres down the corridor and across it. */
const speed = track([[0, 2.9], [IN, 2.8], [1.0, 3.5], [2.3, 5.6], [3.5, 7.4], [TB, 8.4], [9, 8.4]]);
const weave = t => { const k = ramp(t, TA, 1.7) * (1 - ramp(t, 4.6, 5.1)); return .40 * k * Math.sin((t - TA) * 2.1 + .10 * (t - TA) ** 2); };

/** What the liquid does in a dish that is thrown about: a damped pendulum each way for the lean of it, and a bounce for the lift. Worked out once, read by time. */
function slosh() {
  const n = Math.ceil((TC + .1) * HZ), S = new Float32Array(n), a = new Float32Array(n * 5), dt = 1 / HZ, w = 10.5, damp = .13; let s = 0, x = 0, vx = 0, z = 0, vz = 0, h = 0, vh = 0, j = 0;
  for (let i = 0; i < n; i++) {
    const t = i * dt, v = speed(t); s += v * dt; S[i] = s; const az = -(speed(t + .02) - speed(t - .02)) / .04, ax = (weave(t + .03) - 2 * weave(t) + weave(t - .03)) / .0009;
    if (t >= IN) { if (i === Math.ceil(IN * HZ)) { z = .10; vz = 5.5; vh = 0; } while (j < JOINTS.length && t >= JOINTS[j][0]) { vh = Math.max(vh, 0) + JOINTS[j][1]; vz += (j % 2 ? -1.6 : 2.2) * JOINTS[j][1]; vx += (j % 3 - 1) * 1.8; j++; }
      vx += (-w * w * (x + ax / 9.8 * 1.25) - 2 * damp * w * vx) * dt; x += vx * dt; vz += (-w * w * (z + az / 9.8 * 1.25) - 2 * damp * w * vz) * dt; z += vz * dt;
      vh -= 9.8 * dt; h += vh * dt; if (h < 0) { h = 0; vh = vh < -.5 ? -vh * .28 : 0; } }
    a.set([Math.tanh(x * 1.15), Math.tanh(z * 1.15), h, vx, vz], i * 5);
  }
  return { at(t, o) { const f = clamp(t * HZ, 0, n - 1.001), i = f | 0, k = f - i; for (let c = 0; c < 5; c++) o[c] = lerp(a[i * 5 + c], a[i * 5 + 5 + c], k); return o; }, gone(t) { const f = clamp(t * HZ, 0, n - 1.001), i = f | 0; return lerp(S[i], S[i + 1], f - i); } };
}

/** A dishful of Dot, base on y = 0, about a unit wide. The top of it arrives late. */
function dishful() {
  const L = Array.from({ length: 6 }, () => new Array(8).fill(0)), S = [[0, .10, 0, .47, .11, .38, 0, 1]], m = { melt: .2, limbs: L, slabs: S }, set = (l, ...v) => { for (let i = 0; i < 8; i++) l[i] = v[i]; };
  return (t, lx, lz, vx, vz) => { const a = Math.sin(t * 9), b = Math.sin(t * 13 + 1), hx = clamp(-vx * .035, -.3, .3), hz = clamp(-vz * .035, -.3, .3), up = .10 * (Math.abs(lx) + Math.abs(lz));
    set(L[0], -.14, .24, 0, .27, .14, .25, .02, .27); set(L[1], .02 + hx * .3, .36, hz * .3, .25, .04 + hx, .60 + up + .02 * a, hz, .19); set(L[2], .04 + hx, .60 + up + .02 * a, hz, .17, .06 + hx * 1.6, .76 + up + .03 * b, hz * 1.5 - .03, .125);
    set(L[3], .22, .16, .06, .16, .44 + .05 * lx, .17 + .16 * Math.max(0, lx) + .02 * b, .10, .10); set(L[4], -.22, .16, .04, .16, -.44 + .05 * lx, .17 + .16 * Math.max(0, -lx) + .02 * a, -.04, .10); set(L[5], 0, .15, .16, .15, .03, .15 + .14 * Math.max(0, lz), .34, .10); return m; };
}

const DISH = o => new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uEnv: { value: null }, uAt: { value: V() }, uOn: { value: 0 }, uK: { value: 1 } },
  vertexShader: 'varying vec3 vW,vN,vL;void main(){vL=position;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: `uniform samplerCube uEnv;uniform vec3 uAt;uniform float uOn,uK;varying vec3 vW,vN,vL;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){vec3 v=normalize(vW-cameraPosition),n=normalize(vN);if(dot(n,v)>0.)n=-n;float sc=n2(vL.xz*vec2(900.,40.)),st=n2(vL.xz*38.);vec3 c=vec3(0.);for(int i=0;i<5;i++){float a=float(i)*2.4;vec3 r=reflect(v,normalize(n+vec3(cos(a),0.,sin(a))*(.03+.09*st)+.05*(sc-.5)));c+=min(textureCube(uEnv,r).rgb,vec3(5.));}c*=.2;
  float F=.62+.38*pow(1.-abs(dot(n,v)),4.);vec3 d=vW-uAt;float near=uOn*exp(-dot(d,d)*70.);c=c*vec3(.88,.93,.95)*F*(1.-.55*near)+vec3(.030,.036,.038);c*=.82+.22*st;gl_FragColor=vec4(c*uK,1.);}` });

/** A kidney dish: rolled rim, sloping wall, bent round. */
function kidney() {
  const g = new T.LatheGeometry([[0, .006], [.06, .006], [.125, .009], [.146, .022], [.158, .052], [.165, .064], [.173, .068], [.179, .064], [.176, .057], [.168, .050], [.156, .018], [.140, .002], [.06, 0]].map(p => new T.Vector2(...p)), 72), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) * 1.42, z = p.getZ(i) * .98; p.setX(i, x); p.setZ(i, z + 1.15 * x * x - .035); } g.computeVertexNormals(); return g;
}

function trolley(kit, dish) {
  const g = new T.Group(), P = new Parts(), steel = kit.mat('metal', { color: '#aab4b4', rough: .28, rust: .18, wear: .3 }), rail = kit.mat('metal', { color: '#c6cfce', rough: .2, rust: .22, wear: .3 }), rubber = kit.mat('rubber'), cloth = kit.mat('fabric', { color: '#9fc0b4' }), white = kit.mat('fabric', { color: '#d9d5c6' }), brown = new T.MeshPhysicalMaterial({ color: '#6a2c0c', roughness: .08, transparent: true, opacity: .82, envMapIntensity: 2 }), card = kit.mat('paint', { color: '#e6dfc8', rust: 0 });
  P.box(steel, .68, .022, 1.04, 0, TRAY - .016, -.06, { r: .01 }); P.box(steel, .68, .02, 1.0, 0, .34, -.06, { r: .01 });
  for (const x of [-1, 1]) { P.cyl(rail, .011, .011, 1.02, x * .335, TRAY + .055, -.06, { rx: Math.PI / 2 }); P.box(steel, .012, .05, 1.04, x * .338, TRAY + .01, -.06); for (const z of [-.56, .44]) { P.cyl(rail, .016, .016, .92, x * .33, TRAY - .40, z); P.ball(rail, .02, x * .335, TRAY + .058, z); P.cyl(rubber, .065, .065, .035, x * .33, .065, z, { rz: Math.PI / 2, n: 24 }); P.box(steel, .05, .09, .05, x * .33, .15, z); } for (const z of [-.4, -.06, .28]) P.cyl(rail, .007, .007, .06, x * .335, TRAY + .026, z); }
  for (const z of [-.575, .455]) P.cyl(rail, .011, .011, .67, 0, TRAY + .055, z, { rz: Math.PI / 2 });
  P.box(cloth, .30, .012, .62, .0, TRAY + .001, -.02, { r: .005 }); for (let i = 0; i < 4; i++) P.box(i % 2 ? white : cloth, .20 - i * .004, .022, .15, -.20, TRAY + .016 + i * .023, -.42, { r: .010, ry: .04 * i - .05, seg: 2 });
  P.box(card, .17, .008, .23, .21, TRAY + .002, .24, { ry: -.2, r: .003 }); P.box(steel, .06, .012, .02, .19, TRAY + .012, .14, { ry: -.2 }); P.done(g);
  const L = new Parts(), loose = new T.Group(); loose.name = 'loose'; for (const [x, z, r] of [[.17, -.40, .034], [.245, -.44, .03], [.21, -.33, .028]]) L.cyl(white, r, r, .05, x, TRAY + .025, z, { n: 24 });
  for (const [x, z, h] of [[.03, -.45, .10], [-.04, -.40, .075]]) { L.cyl(brown, .026, .026, h, x, TRAY + h / 2, z); L.cyl(brown, .011, .022, .02, x, TRAY + h + .01, z); L.cyl(card, .015, .015, .02, x, TRAY + h + .028, z); L.cyl(card, .0268, .0268, h * .5, x, TRAY + h * .45, z, { open: true }); } L.done(loose); g.add(loose);
  const d = new T.Mesh(kidney(), dish); d.position.y = TRAY + .008; d.name = 'dish'; d.castShadow = true; g.add(d); const under = new T.Mesh(new T.CircleGeometry(.24, 32), new T.MeshBasicMaterial({ color: '#39423f' })); under.rotation.x = -Math.PI / 2; under.position.y = TRAY + .012; under.layers.set(1); g.add(under); return g;
}

export default async function trolleyWay(ctx, A, B) {
  const { kit, dot, audio, calm } = ctx, scene = new T.Scene(), r = rng(21), sim = slosh(), LEN = sim.gone(TB - .11) + .62 - sim.gone(TA); ctx.camera.layers.enable(1 + 1);
  scene.environment = kit.ambient('#8a9a86', '#4b5f55', '#2a231a', .85); scene.background = new T.Color('#0b1512'); scene.fog = new T.FogExp2('#1b2a24', .045);
  // ── the corridor: metre 0 is where the trolley is when we join it, and it runs towards -z ──
  await breathe(); const road = new T.Group(), P = new Parts(), far = LEN + .1, mid = -(far - 5) / 2, long = far + 5;
  const tile = kit.mat('tile', { color: '#3f7264', rust: 0, grime: .5, damp: .4 }), wall = kit.mat('plaster', { color: '#b7ad86', damp: .5, grime: .4 }), ceil = kit.mat('plaster', { color: '#8d8a74', damp: .6 }), wood = kit.mat('wood', { color: '#5a3a22' }), iron = kit.mat('metal', { color: '#6f7a78', rust: .5 }), cream = kit.mat('paint', { color: '#c9c09c', rust: .3 }), leaf = kit.mat('paint', { color: '#2f6f66', rust: .3 }), red = kit.mat('paint', { color: '#a3241a', rust: .3 }), dark = kit.mat('rubber'), lamp = kit.glow('#fff0c8', 5.5), pane = kit.glow('#ffc982', 1.5), dim = kit.glow('#6fa79a', .32);
  for (const x of [-1, 1]) { P.box(tile, .1, 1.18, long, x * (WIDE + .05), .59, mid, { r: 0 }); P.box(wall, .1, 1.6, long, x * (WIDE + .06), 1.98, mid, { r: 0 }); P.box(wood, .05, .10, long, x * (WIDE - .01), 1.20, mid, { r: .01 }); P.box(wood, .09, .06, long, x * (WIDE - .05), .92, mid, { r: .015 }); P.box(dark, .03, .14, long, x * (WIDE - .01), .07, mid, { r: 0 }); }
  P.box(ceil, WIDE * 2 + .2, .1, long, 0, 2.78, mid, { r: 0 }); for (const [x, y, q, m] of [[-1.12, 2.56, .055, iron], [-.98, 2.60, .035, red], [1.13, 2.58, .045, cream], [1.02, 2.62, .025, iron], [.93, 2.63, .02, iron]]) P.cyl(m, q, q, long, x, y, mid, { rx: Math.PI / 2, n: 12 });
  const lamps = []; for (let s = .9; s < far; s += LAMP) { P.box(iron, .34, .07, 1.5, 0, 2.69, -s, { r: .02 }); P.box(lamp, .07, .05, 1.36, -.08, 2.635, -s, { r: .02 }); P.box(lamp, .07, .05, 1.36, .08, 2.635, -s, { r: .02 }); lamps.push(s); }
  for (let s = 0; s < far; s += 2.25) for (const x of [-1, 1]) P.box(iron, .12, .03, .05, x * 1.05, 2.68, -s);
  const plate = (w, h, words, bg, fg, font = '600 {s}px "CMU Bright", sans-serif', k = .5) => new T.MeshStandardMaterial({ roughness: .5, map: paper(512, Math.round(512 * h / w), (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = fg; c.lineWidth = 7; c.strokeRect(14, 14, W - 28, H - 28); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; let s = H * k / words.length; c.font = font.replace('{s}', s | 0); const wide = Math.max(...words.map(q => c.measureText(q).width)); if (wide > W - 70) { s *= (W - 70) / wide; c.font = font.replace('{s}', s | 0); } words.forEach((q, i) => c.fillText(q, W / 2, H / 2 + (i - (words.length - 1) / 2) * s * 1.25)); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(60,44,24,${.02 + .07 * r()})`; const a = r() * W, b = r() * H; c.fillRect(a, b, 1 + r() * 3, 4 + r() * 34); } }) });
  // doors into the wards, notices, pipes, radiators
  await breathe(); for (let i = 0, s = 2.4; s < far - 2.4; i++, s += 2.15) { const x = i % 2 ? 1 : -1; if (i === 5) continue; P.within(x * (WIDE - .012), 0, -s, x > 0 ? -Math.PI / 2 : Math.PI / 2, q => {
    if (i % 3 < 2) { for (const e of [-1, 1]) q.box(cream, .09, 2.12, .08, e * .50, 1.06, .02); q.box(cream, 1.09, .10, .09, 0, 2.15, .02); q.box(leaf, .92, 2.06, .05, 0, 1.04, .02, { r: .01 }); q.box(iron, .86, .24, .02, 0, .16, .05); q.box(iron, .10, .30, .02, .36, 1.08, .055); q.cyl(iron, .17, .17, .03, 0, 1.58, .045, { rx: Math.PI / 2, n: 28 }); q.cyl(i % 2 ? pane : dim, .14, .14, .035, 0, 1.58, .047, { rx: Math.PI / 2, n: 28 }); }
    else { for (let k = 0; k < 9; k++) q.box(cream, .07, .62, .10, (k - 4) * .085, .48, .08, { r: .02 }); q.box(wood, .86, .62, .03, 0, 1.62, .02); for (let k = 0; k < 7; k++) q.box(k % 3 ? cream : (k % 2 ? red : leaf), .16 + .05 * r(), .2, .006, -.3 + (k % 4) * .2, 1.75 - (k > 3) * .26, .04, { rz: (r() - .5) * .16, r: 0 }); } }); }
  for (const s of [6.0, 15.5]) { P.cyl(red, .075, .075, .46, WIDE - .14, 1.02, -s); P.cyl(dark, .02, .03, .10, WIDE - .14, 1.30, -s); }
  // joints in the floor, where the trolley jumps
  const front = .50, J = JOINTS.map(([t]) => sim.gone(t) - sim.gone(TA) + front); for (const s of J) { P.box(iron, WIDE * 2, .022, .10, 0, .008, -s, { r: .006 }); for (let k = -4; k <= 4; k++) P.cyl(dark, .012, .012, .004, k * .28, .021, -s); }
  P.done(road, { cast: false }); road.add(kit.box(WIDE * 2, .1, long, kit.mat('tile', { color: '#4a5a50', rust: 0, damp: .6 }), 0, -.056, mid)); const floor = kit.wetFloor(WIDE * 2, long, { wet: .62, strength: .8, mat: kit.mat('tile', { color: '#4c5d52', rust: 0, damp: .6 }) }); floor.position.z = mid; road.add(floor); scene.add(road);
  for (const s of lamps) { const l = new T.PointLight('#ffe6b0', 7, 7.5, 1.5); l.position.set(0, 2.35, -s); road.add(l); } const key = new T.PointLight('#cfeee6', .9, 3, 1.6); key.position.set(-.6, 2.0, .5); scene.add(key);
  // signs across the corridor
  const S = new Parts(), hush = plate(1.5, .42, ['Quiet, please'], '#e9e2c6', '#234d45'), way = plate(1.5, .42, ['Night desk  ↑'], '#234d45', '#f3e7c0'), pull = plate(.34, .20, ['PULL'], '#efe6c8', '#8d1c12', '700 {s}px "DIN Condensed", "Arial Narrow", sans-serif', .7);
  for (const [m, s] of [[hush, 5.6], [way, 14.4]]) { S.quad(m, 1.5, .42, 0, 2.24, -s + .025); S.box(iron, 1.54, .46, .04, 0, 2.24, -s); for (const x of [-.6, .6]) S.cyl(iron, .008, .008, .3, x, 2.6, -s); }
  // the end of it: two doors marked Pull
  for (const x of [-1, 1]) S.box(cream, .12, 2.3, .16, x * (WIDE - .04), 1.15, -LEN); S.box(cream, WIDE * 2, .12, .16, 0, 2.28, -LEN); S.box(wall, WIDE * 2, .42, .1, 0, 2.54, -LEN); S.done(road, { cast: false });
  const doors = [-1, 1].map(x => { const g = new T.Group(), D = new Parts(), w = WIDE - .10; g.position.set(x * w, 0, -LEN); D.within(-x * w / 2, 0, 0, 0, q => { q.box(leaf, w - .012, 2.2, .05, 0, 1.11, 0, { r: .01 }); q.box(iron, w - .05, .34, .06, 0, .2, 0, { r: .006 }); q.box(iron, .07, .5, .065, -x * (w / 2 - .09), 1.12, 0); q.cyl(iron, .19, .19, .07, 0, 1.6, 0, { rx: Math.PI / 2, n: 32 }); q.cyl(pane, .155, .155, .075, 0, 1.6, 0, { rx: Math.PI / 2, n: 32 }); q.quad(pull, .40, .235, -x * .08, 1.24, .031); }); D.done(g, { cast: false }); road.add(g); return g; });
  const beyond = new T.Mesh(new T.PlaneGeometry(5, 3), kit.glow('#c49a58', .5)); beyond.position.set(0, 1.3, -LEN - 2.6); road.add(beyond);
  // the porter, asleep, and the sign that says the floor is wet
  await breathe(); const folk = await kit.model('seated'), man = folk && (folk.getObjectByName('seated_2') || folk.getObjectByName('seated_0')), porter = new T.Group(); if (man) { man.removeFromParent(); man.position.set(0, 0, 0); porter.add(man); const b = new T.Box3().setFromObject(man); man.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); }
  { const C = new Parts(); C.box(wood, .46, .04, .44, 0, .43, -.05); C.box(wood, .46, .5, .03, 0, .74, -.28); for (const a of [-.2, .2]) for (const b of [-.25, .14]) C.cyl(iron, .014, .014, .42, a, .21, b); C.done(porter, { cast: false }); } porter.position.set(-WIDE + .42, 0, -11.2); porter.rotation.y = Math.PI / 2 - .25; road.add(porter);
  const wetAt = sim.gone(2.62) - sim.gone(TA) + front + .06, wetX = weave(2.62) + .05, board = new T.Group(); { const D = new Parts(), yellow = kit.mat('paint', { color: '#e0a81c', rust: .1 }), say = plate(.34, .30, ['Wet', 'floor'], '#e9b01e', '#1a1712', '700 {s}px "DIN Condensed", "Arial Narrow", sans-serif', .74); for (const q of [-1, 1]) { D.box(yellow, .44, 1.0, .02, 0, .50, q * .13, { rx: -q * .22 }); D.quad(say, .38, .34, 0, .66, q * .125 + .014, [0, 0, 1, 1], { rx: -.22 }); } D.done(board, { cast: false }); } road.add(board);
  // ── the trolley: one in each of the three places, sharing everything ──
  await breathe(); const dish = DISH(), mine = trolley(kit, dish), inA = mine.clone(), inB = mine.clone(), carts = [mine, inA, inB], dishes = carts.map(c => c.getObjectByName('dish')), looses = carts.map(c => c.getObjectByName('loose')); scene.add(mine); A.scene.add(inA); B.scene.add(inB); inA.visible = inB.visible = false; for (const d of dishes) kit.mirrors.add(d);
  const cards = new T.Group(); for (const [w, h, c, k, x, y, z] of [[.5, .9, '#dff4ea', 2.4, -.9, .9, .7], [.08, .9, '#ffffff', 8, .75, .6, .7], [1.1, .16, '#ffd9a0', 3.6, 0, 1.15, .4], [.06, .6, '#ff9a4a', 5, -.55, .5, 1.0], [.9, .5, '#ffe6bc', 1.0, .25, .55, 1.05]]) cards.add(kit.card(w, h, c, k, [x, y, z], [0, .08, 0])); cards.position.set(0, TRAY, 0); scene.add(cards);

  // ── the plan ──
  const sA = A.dot, sB = B.dot, homeA = sA.at, homeB = sB.at, s0 = sim.gone(TA), body = dishful(), q5 = new Float32Array(5), pos = V(), tmp = V(), vel = V(), shake = V(), sway = V(), eye = { pos: V(), look: V(), fov: 50, phoneFov: 70 };
  const zA = .82, xA = t => homeA.x + .02 + (sim.gone(t) - sim.gone(IN)), rideP = V(0, 1.43, .74), rideL = V(0, 1.06, -.30), FOV = 52, PH = 70, crashZ = .98, xB = .03;
  const leap = arc(homeA.clone(), V(xA(IN), TRAY + .02, zA), .20), fly = arc(V(xB, TRAY + .05, crashZ - .06), homeB.clone(), .66);
  /** The lens lets go of the ward and bolts itself to the trolley. In the ward's terms; own = true turns it into the trolley's. */
  const swing = (t, own) => { const k = ramp(t, .20, SW), c = A.camera, x = xA(t); tmp.set(x - rideP.z, rideP.y, zA); eye.pos.copy(c.pos).lerp(tmp, k); tmp.set(x - rideL.z, rideL.y, zA); eye.look.copy(c.look).lerp(tmp, ramp(t, .14, SW - .05)); eye.fov = lerp(c.fov, FOV, k); eye.phoneFov = lerp(c.phoneFov ?? c.fov, PH, k); if (own) for (const v of [eye.pos, eye.look]) v.set(v.z - zA, v.y, x - v.x); };
  const shine = parent => { if (cards.parent !== parent) parent.add(cards); };
  /** Dot in the dish, in the trolley's own terms. */
  const slop = (t, v) => { sim.at(t, q5); v.set(q5[0] * .115, TRAY + .016 + q5[2] + .055 * (q5[0] * q5[0] + q5[1] * q5[1]), q5[1] * .075 + .01 + 1.15 * (q5[0] * .115) ** 2 * 2); return v; };
  const rattle = t => { let k = 0; for (const [j, f] of JOINTS) if (t > j && t < j + .3) k = Math.max(k, f * bump(span(t, j, j + .16))); return k; };
  const cues = [[.05, 'roll'], [HOP, 'stretch'], [IN, 'plip'], [IN + .03, 'clink'], [TA, 'whoosh'], ...JOINTS.map(([t]) => [t, 'clink']), [2.62, 'clunk'], [3.52, 'stretch'], [4.02, 'plip'], [TB - .11, 'punch'], [TC, 'clunk'], [TC + .01, 'punch'], [TC + .03, 'clink'], [TC + FLY, 'bell'], [TC + FLY + .02, 'plip']]; let last = -1;
  const out = { scene: null }, run = {
    seconds: END, flood: 0, exposure: A.exposure, bloom: A.bloom, blur: 0, sets: [scene],
    update(u, dt, clock) {
      const t = u * END, live = ctx.app.frozen == null, on = q => live && last < q && t >= q, jolt = calm ? 0 : 1; if (live) for (const [at, name] of cues) if (on(at)) audio.play(name);
      dish.uniforms.uEnv.value = ctx.app.rt.texture; dot.visible = true; dot.look(null); dot.glow = .045; dot.ripple = .1; dot.ground = null; const hop = rattle(t); for (const l of looses) l.position.y = hop * .02 * jolt;
      if (t < TA) {                                                                                // ── the ward ──
        A.update(clock, 0); inA.visible = t > .001; inA.position.set(xA(t), 0, zA); inA.rotation.y = -Math.PI / 2; dish.uniforms.uOn.value = ramp(t, .5, .65);
        if (t < HOP) { const g = ramp(t, .02, HOP); pos.copy(homeA); pos.y -= .012 * bump(g); dot.position.copy(pos); dot.rotation.set(0, sA.turn || 0, 0); dot.scale = sA.size ?? 1; dot.floor = sA.floor ?? 0; if (dot.shape !== sA.shape) dot.to(sA.shape, 0); if (sA.look) dot.look(sA.look); }
        else { const k = span(t, HOP, IN), m = body(t, 0, 0, 0, 0); if (k < 1) { leap(k, pos); dot.rotation.set(0, 0, 0); dot.between(sA.shape, m, ease(k)); } else { slop(t, tmp); pos.set(xA(t) - tmp.z, tmp.y, zA + tmp.x); dot.rotation.set(q5[0] * .55, 0, q5[1] * .55); body(t, q5[1], q5[0], q5[4], q5[3]); dot.between(m, m, 1); } dot.position.copy(pos); dot.scale = lerp(sA.size, .205, ease(k)); dot.floor = -3; }
        if (on(IN)) dot.knock?.(tmp.set(.4, -1, 0), .9);
        swing(t); dot.flow = t < IN ? .45 : .1; dot.tail = 0; if (t > HOP) { shine(A.scene); cards.position.set(pos.x, pos.y - .08, pos.z); cards.rotation.y = -Math.PI / 2 * ramp(t, .3, TA); cards.scale.setScalar(Math.max(.001, .45 * ramp(t, IN - .06, TA))); } run.exposure = A.exposure; run.bloom = A.bloom; run.blur = .5 * ramp(t, .45, .6); last = t; ctx.app.view(null, eye); out.scene = A.scene; return out;
      }
      inA.visible = false;
      if (t < TB) {                                                                                 // ── the corridor ──
        const s = sim.gone(t) - s0, x = weave(t), yaw = -Math.atan((weave(t + .01) - weave(t - .01)) / .02 / speed(t)) * 1.15; road.rotation.y = -yaw; tmp.set(-x, 0, s).applyAxisAngle(T.Object3D.DEFAULT_UP, -yaw); road.position.copy(tmp);
        cards.scale.setScalar(lerp(.45, 1, ramp(t, TA, 1.2))); const open = easeOut(span(t, TB - .11, TB + .03)) * 1.45; doors[0].rotation.y = open; doors[1].rotation.y = -open;
        const w = Math.max(0, t - 2.62); board.position.set(wetX + 1.7 * w, 2.6 * w * 1.5 - 4.9 * w * w * .7, -wetAt - 7.6 * w + 5.5 * w * w); board.rotation.set(-7 * w, 2.4 * w, 5 * w); if (w > 1.2) board.position.y = -9;
        porter.rotation.x = .02 * Math.sin(clock * 1.4); mine.position.y = hop * .006 * jolt; mine.rotation.z = .010 * Math.sin(t * 31) * jolt * (.4 + hop);
        slop(t, pos); body(t, q5[0], q5[1], q5[3], q5[4]); const m = body(t, q5[0], q5[1], q5[3], q5[4]); dot.between(m, m, 1); dot.position.copy(pos); dot.rotation.set(-q5[1] * .55, 0, q5[0] * .55); dot.scale = .205; dot.floor = -3; dish.uniforms.uOn.value = Math.exp(-q5[2] * 14);
        for (const [j, f] of JOINTS) if (on(j)) { dot.knock?.(tmp.set(0, 1, 0), .35 * f); if (f > 2) dot.spill?.(3, tmp.set(0, 1.4, 0), .5); }
        if (t < SW) swing(t, true); else { eye.pos.copy(rideP); eye.look.copy(rideL); eye.fov = FOV; eye.phoneFov = PH; } shine(scene); cards.position.set(0, TRAY, 0); cards.rotation.y = 0; dot.flow = lerp(.1, 1, ramp(t, TA, 1.2)); dot.tail = .6; eye.look.y += .30 * q5[2]; eye.look.x += .10 * Math.sin(yaw * 3); eye.fov += 4 * ramp(t, SW, 4.8); if (jolt) { for (const [j, f] of JOINTS) if (t > j && t < j + .5) { shudder(t - j, shake); eye.pos.addScaledVector(shake, .010 * f); } hand(t * 3, 4, sway); eye.pos.addScaledVector(sway, .012); }
        const e = ramp(t, TA, TA + .8), f = ramp(t, TB - .8, TB); run.exposure = lerp(lerp(A.exposure, 1.35, e), B.exposure, f); run.bloom = lerp(A.bloom, B.bloom, f); run.blur = .5 * (1 - ramp(t, .85, SW)); last = t; ctx.app.view(null, eye); out.scene = scene; return out;
      }
      // ── the night desk ──
      B.update(clock, dt); const q = t - TC, c = B.camera; inB.visible = q < 1.2; let z = crashZ - 8.4 * Math.min(q, 0), x = xB;
      if (q > 0) { z += .50 * easeOut(span(q, 0, .5)); x += 2.6 * span(q, .08, 1.2) ** 1.6; inB.rotation.set(-.16 * bump(span(q, 0, .26)), -.9 * ease(span(q, .02, 1)), 0); } else inB.rotation.set(0, 0, 0); inB.position.set(x, 0, z); dish.uniforms.uOn.value = q < 0 ? 1 : 0;
      if (q < 0) { slop(t, pos); const m = body(t, q5[0], q5[1], q5[3], q5[4]); dot.between(m, m, 1); pos.x += x; pos.z += z; dot.rotation.set(-q5[1] * .55, 0, q5[0] * .55); dot.scale = .205; dot.floor = -3; }
      else if (q < FLY) { const k = q / FLY, m = body(t, 0, 0, 0, 0); dot.between(m, m, 1); fly(k, pos); if (q < .08) { slop(TC, tmp); tmp.x += xB; tmp.z += crashZ; pos.lerp(tmp, (1 - q / .08) ** 2); } dot.rotation.set(-Math.PI * 2 * ease(k), 0, .5 * bump(k)); dot.scale = lerp(.205, sB.size, k) * (1 + .55 * bump(k)); dot.floor = -3; }
      else { const k = span(q, FLY + .14, FLY + .64); pos.copy(homeB); dot.rotation.set(0, sB.turn || 0, 0); dot.scale = sB.size; dot.floor = sB.floor ?? 0; dot.between(body(TC + FLY, 0, 0, 0, 0), sB.shape, k); if (k > .5 && sB.look) dot.look(sB.look); }
      dot.position.copy(pos); dot.flow = q < 0 ? .1 : q < FLY ? .6 : 1; dot.tail = q < 0 ? 0 : 1; shine(B.scene); cards.position.set(pos.x, pos.y - .08, pos.z); cards.rotation.y = 0; cards.scale.setScalar(Math.max(.001, (1 + .9 * ramp(q, 0, .2)) * (1 - ramp(q, 1.0, 1.5)))); if (on(TC)) { dot.knock?.(tmp.set(0, .5, -1), 1.3); dot.spill?.(4, tmp.set(0, 1.6, -1), .6); } if (on(TC + FLY)) dot.knock?.(tmp.set(0, -1, 0), 1);
      const j = ramp(q, .10, 1.25), zc = q < 0 ? z : crashZ - .20 * bump(span(q, 0, .5)); tmp.set(xB + rideP.x, rideP.y, zc + rideP.z); eye.pos.copy(tmp).lerp(c.pos, j); tmp.set(xB, rideL.y, zc + rideL.z); if (q > 0) tmp.lerp(pos, .55 * bump(span(q, 0, 1.1))); eye.look.copy(tmp).lerp(c.look, j); eye.fov = lerp(FOV + 4, c.fov, j); eye.phoneFov = lerp(PH, c.phoneFov ?? c.fov, j);
      if (jolt && q > 0) { shudder(q, shake); eye.pos.addScaledVector(shake, .045 * (1 - j)); } if (u >= 1) { eye.pos.copy(c.pos); eye.look.copy(c.look); dot.position.copy(homeB); }
      run.exposure = B.exposure * lerp(2.1, 1, ramp(q, -.05, .45)); run.bloom = B.bloom; run.blur = 0; last = t; ctx.app.view(null, eye); out.scene = B.scene; return out;
    },
    dispose() { for (const d of dishes) kit.mirrors.delete(d); inA.removeFromParent(); inB.removeFromParent(); cards.removeFromParent(); dot.flow = dot.tail = 1; floor.traverse(o => { if (kit.mirrors.has(o)) { kit.mirrors.delete(o); o.dispose?.(); } }); scene.traverse(o => { if (o === dot.mesh) return; if (!o.isSkinnedMesh) o.geometry?.dispose?.(); }); for (const m of [hush, way, pull]) { m.map.dispose(); m.dispose(); } dish.dispose(); scene.environment.dispose(); },
  };
  return run;
}
