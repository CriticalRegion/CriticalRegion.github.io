// The glove arrives in very slow motion and Dot folds round it. Through the roof, and up to where nothing weighs anything.
//   0.0 off the canvas   0.75 slow   1.25 the glove   1.65 launched   2.05 the sky   2.8-4.1 no weight, drops home one by one   4.7 the moon is a clock   5.35 the platform
import * as T from 'three';
import { bump, ease, lerp, rng, span } from '../engine/maths.js';
import { track, shudder } from '../engine/motion.js';
import { bolt, cyl, hoop } from '../demos/kinetic.js';
import { buildCity } from '../world/city.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), s01 = (t, a, b) => ease(span(t, a, b)), TAU = Math.PI * 2;
const HIT = 1.25, GO = 1.65, SKY = 2.05, CUT = 4.70, LAND = 5.34, SECONDS = 6.7, TILT = .14, DISC = .26, FOV = 36, PHONE = 62;

export default async function (ctx, A, B) {
  const { kit, app, dot, calm, audio } = ctx, scene = new T.Scene(), r = rng(91);
  const city = await buildCity(ctx, { height: 150, detail: 'far', traffic: false, haze: .86 }); scene.add(city.group);
  scene.environment = kit.ambient('#86abba', '#2b3a48', '#602714', 1.1);
  const back = new T.DirectionalLight('#dcefff', 4.5); back.position.set(.5, 1.2, -5); scene.add(back); const warm = new T.DirectionalLight('#ff8a4a', 1.4); warm.position.set(-3, -2, 3); scene.add(warm);

  // ---- the moon: always as far away as it can be, and exactly the size the clock is going to be
  const moon = new T.Mesh(new T.PlaneGeometry(6, 6), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uUp: { value: 1 } }, vertexShader: 'varying vec2 q;void main(){q=position.xy;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);p.z=p.w*.99995;gl_Position=p;}', fragmentShader: `varying vec2 q;uniform float uUp;
    vec3 h3(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yxz+33.33);return fract((a.xxy+a.yzz)*a.zyx);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h3(i).x,h3(i+vec2(1,0)).x,f.x),mix(h3(i+vec2(0,1)).x,h3(i+1.).x,f.x),f.y);}
    float fb(vec2 p){float a=0.,w=.5;for(int i=0;i<5;i++){a+=w*vn(p);p=p*2.03+17.1;w*=.5;}return a;}
    void main(){float R=length(q),aa=fwidth(R);float glow=.20*exp(-(max(R-1.,0.))*3.2)+.10*exp(-max(R-1.,0.)*1.1);glow*=smoothstep(3.,1.6,R);float in1=1.-smoothstep(1.-aa,1.+aa*.5,R);vec3 c=vec3(.55,.74,1.)*glow;
      if(R<1.02){float z=sqrt(max(1.-R*R,0.));vec2 p=q/(.55+.45*z);float sea=smoothstep(.47,.60,fb(p*1.7+vec2(4.2,1.3))+.10*(fb(p*7.)-.5)),g=fb(p*22.);float al=mix(.98,.46,sea)*(.80+.40*g);float sh=0.;
        for(int k=0;k<5;k++){float s=2.6*pow(1.95,float(k));vec2 u=p*s+float(k)*7.7,i=floor(u);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 j=i+vec2(x,y);vec3 h=h3(j);if(h.z<(k<2?.62:.38))continue;vec2 d=u-j-.5-(h.xy-.5)*.7;float w=.10+.30*h.x*h.y+.05,l=length(d)/w;if(l>2.6)continue;vec2 n=d/max(length(d),1e-4);float side=dot(n,normalize(vec2(-.6,.75)));sh+=(-side*smoothstep(.45,.95,l)*(1.-smoothstep(.95,1.05,l))+side*.7*smoothstep(.95,1.05,l)*(1.-smoothstep(1.05,1.55,l)))*(k<1?.34:.42);al*=1.-.10*(1.-smoothstep(.6,.95,l));al+=.10*step(.86,h.y)*exp(-l*1.5);}}
        vec3 m=mix(vec3(.80,.90,1.),vec3(1.,.96,.88),g)*al*(1.+sh)*(.62+.38*pow(z,.45));c=mix(c,m*1.18,in1);}
      gl_FragColor=vec4(c*uUp,max(in1,clamp(glow*1.2,0.,1.)));}` })); moon.frustumCulled = false; moon.renderOrder = -5; scene.add(moon);

  // ---- what came up with it, and is in no hurry either
  const drops = new T.InstancedMesh(new T.SphereGeometry(1, 14, 10), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);n=normalMatrix*mat3(instanceMatrix)*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying vec3 n,v;void main(){vec3 N=normalize(n);float e=1.-max(0.,dot(N,normalize(v))),a=pow(max(0.,dot(N,normalize(vec3(-.45,.65,.58)))),60.),b=pow(max(0.,dot(N,normalize(vec3(.3,-.8,.3)))),10.);gl_FragColor=vec4(vec3(.10,.20,.28)+a*6.+vec3(1.5,.55,.18)*b*.5+vec3(.75,.9,1.)*e*e*1.3,clamp(.10+a+b*.5+e*e,0.,1.));}' }), 520), M = new T.Matrix4(), P = V();
  for (let i = 0; i < drops.count; i++) { const a = r() * TAU, d = 1.0 + 4.5 * r(), s = .005 + r() ** 4 * .034; P.set(Math.cos(a) * d, (r() - .5) * 9 - 1.2, Math.sin(a) * d * .9 - .8); M.makeScale(s, s * (1 + .3 * r()), s).setPosition(P); drops.setMatrixAt(i, M); } drops.frustumCulled = false; scene.add(drops);
  const steel = kit.mat('metal', { rust: .25, color: '#8a9094' }), brass = kit.mat('metal', { color: '#a8763a' }), bits = [];
  for (let i = 0; i < 26; i++) { const g = new T.Group(); if (i % 3 === 0) g.add(new T.Mesh(hoop(.066, .015, 16, 5), brass)); else { g.add(new T.Mesh(bolt(.07), steel)); const s = new T.Mesh(cyl(.030, .030, .2, 12), steel); s.position.z = -.12; s.rotation.x = Math.PI / 2; g.add(s); } const a = r() * TAU, d = 1.25 + 2.6 * r(); g.position.set(Math.cos(a) * d, (r() - .5) * 5 - .4, Math.sin(a) * d * .8 - .6); g.scale.setScalar(.5 + .7 * r()); g.rotation.set(r() * 6, r() * 6, r() * 6); g.spin = V(r() - .5, r() - .5, r() - .5).multiplyScalar(1.4); g.base = g.rotation.clone(); scene.add(g); bits.push(g); }
  const cards = new T.Group(); cards.add(kit.card(5.0, 1.7, '#d6ebfa', 2.6, [-1.2, 2.4, 2.8], [0, 0, 0]), kit.card(2.0, .8, '#9fd0ee', 1.6, [1.6, -.2, 3.4], [0, 0, 0]), kit.card(.20, 3.4, '#f2faff', 9, [-2.4, .5, .9], [0, 0, 0]), kit.card(.14, 2.6, '#bfe4ff', 7, [2.5, .7, .3], [0, 0, 0]), kit.card(4.2, .5, '#ff7a34', 2.4, [.4, -2.2, 1.6], [0, 0, 0])); scene.add(cards); const lamps = new T.Group(); lamps.add(kit.card(2.4, 1.0, '#d9efff', 3, [-1.4, 1.5, 2.2], [0, .4, 0]), kit.card(.22, 2.6, '#ffffff', 9, [-1.7, .4, .8], [0, .4, 0]), kit.card(.2, 2.4, '#ff4a26', 7, [1.7, .4, .5], [0, .4, 0])); A.scene.add(lamps);

  // ---- three things to be: folded round a glove, a blob that breathes, and the drops that go round it
  const CUP = { melt: .15, limbs: [[0, .66, 0, .23, 0, .70, 0, .22], ...Array.from({ length: 7 }, (_, i) => { const a = i / 7 * TAU, c = Math.cos(a), s = Math.sin(a), k = .8 + .35 * ((i * 5) % 7) / 7; return [c * .20, .62, s * .20, .16, c * .42, .56 - .44 * k, s * .40, .085]; })] };
  const BALL = { melt: .15, limbs: [[0, .5, 0, .34, 0, .52, 0, .33]] };
  const orbit = Array.from({ length: 6 }, (_, i) => ({ a: i / 6 * TAU + r(), R: .64 + .20 * r(), w: 1.5 + .5 * r(), tilt: -.5 + r(), lean: r() * TAU, r: .045 + .045 * r(), home: 3.05 + i * .19 })), blob = { melt: .15, limbs: Array.from({ length: 12 }, () => [0, .5, 0, .1, 0, .5, 0, .1]), slabs: [] };
  const breathe = t => { const k = s01(t, SKY + .1, 2.9), swell = 1 + .035 * Math.sin(t * 3.1) * k; let n = 0;
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, e = .13 + .05 * Math.sin(t * 2.3 + i * 2.1), L = blob.limbs[n++], x = Math.cos(a) * e, y = .5 + Math.sin(a * 2 + t * .9) * e * .8, z = Math.sin(a) * e; L[0] = x; L[1] = y; L[2] = z; L[4] = -x * .6; L[5] = 1 - y + .02; L[6] = -z * .6; L[3] = L[7] = (.265 + .03 * Math.sin(t * 2.7 + i * 1.7)) * swell; }
    for (const o of orbit) { const L = blob.limbs[n++], out = s01(t, SKY + .05, 2.75) * (1 - Math.pow(span(t, o.home - .42, o.home), 2.2)), a = o.a + t * o.w, R = .10 + (o.R - .10) * out, y0 = Math.sin(a) * Math.sin(o.tilt) * R, x = Math.cos(a) * R, z = Math.sin(a) * Math.cos(o.tilt) * R; L[0] = L[4] = x * Math.cos(o.lean * .15) - y0 * Math.sin(o.lean * .15); L[1] = L[5] = .5 + y0 + x * Math.sin(o.lean * .15); L[2] = L[6] = z; L[3] = L[7] = o.r * (1 + .12 * Math.sin(t * 9 + o.a)); }
    blob.melt = .13; return blob; };

  // ---- the ring
  const fight = A.fight, bones = fight?.b?.bones, was = {}, hand = V(), aim = V(), eye = V(), look = V(), p0 = A.dot.at.clone(), near = V(.03, 2.62, -.24), q0 = new T.Quaternion(), e1 = V(), l1 = V(), kick = V(); let caught = false;
  const swing = track([[0, 0, .1], [.75, .27, .40], [HIT, .385, .10], [GO, .43, .5], [SKY, .72, .8]], { free: true }), hop = track([[.16, [p0.x, p0.y, p0.z], [-1.6, 4.4, -1.2]], [.80, [.16, 2.50, -.20], [-.35, .55, -.05]], [HIT, [.03, 2.60, -.26], [0, .05, 0]]], { tight: false });
  const high = track([[GO, 0, 5], [GO + .12, 1.6, 22], [SKY, 10.6, 26]], { free: true }), rise = track([[SKY, -11.5, 24], [2.62, -1.1, 6], [3.1, -.05, .5], [3.7, .10, .1], [4.15, .04, -.5], [CUT, -1.55, -5.0]], { free: true });
  // ---- the clock
  const dial = B.clock.position.clone(), out = V(Math.sin(B.clock.rotation.y), 0, Math.cos(B.clock.rotation.y)), home = B.dot.at, D = 1.14 / DISC, dir = V(), side = V(), up = V(0, 1, 0), frame = { pos: V(), look: V(), fov: 40, phoneFov: 60 }, pf = c => c.phoneFov || Math.min(80, c.fov * 1.45);
  const view = (room, k, fov, phone) => { const c = room?.camera; frame.pos.copy(eye); frame.look.copy(look); if (c) { frame.pos.lerp(c.pos, k); frame.look.lerp(c.look, k); fov = lerp(fov, c.fov, k); phone = lerp(phone, pf(c), k); } frame.fov = fov; frame.phoneFov = phone; app.view(null, frame); };
  const sounds = [[.16, 'stretch'], [HIT, 'punch'], [GO, 'whoosh'], [GO + .14, 'rip'], [LAND, 'splash'], [LAND + .1, 'clunk']], inA = { scene: A.scene }, inSky = { scene }, inB = { scene: B.scene }; let last = -1;

  return {
    seconds: SECONDS, flood: 0, black: 0, blur: 0, sets: [scene, B.scene], exposure: 1.65, bloom: .23,
    update(u, dt) {
      const t = u * SECONDS; if (app.frozen == null) { for (const [w, n] of sounds) if (last < w && t >= w) audio.play(n); orbit.forEach((o, i) => { if (last < o.home && t >= o.home && last > 0) { audio.note?.(i % 5); dot.knock(dir.set(-Math.cos(o.a + t * o.w), 0, -Math.sin(o.a + t * o.w)), .45); } }); if (last < HIT && t >= HIT && last > 0) dot.knock(up, .7); } last = t;
      dot.visible = true; dot.look(null); dot.glow = 0; dot.ripple = .15; this.blur = 0; dot.tail = dot.flow = 1; dot.ground = null;
      if (t < SKY) {
        A.update(app.t, 0); if (bones) { if (!caught) { caught = true; for (const b in bones) was[b] = bones[b].quaternion.clone(); was.p = bones.hips.position.clone(); } fight.swing(swing(t)); const k = s01(t, 0, .45); if (k < 1) { for (const b in bones) bones[b].quaternion.copy(q0.copy(was[b]).slerp(bones[b].quaternion, k)); bones.hips.position.lerpVectors(was.p, e1.copy(bones.hips.position), k); } fight.b.group.updateMatrixWorld(true); bones.hand_r.getWorldPosition(hand); }
        const fold = s01(t, HIT - .10, HIT + .22), S = lerp(A.dot.size, 1.0, s01(t, .16, .8)); dot.scale = S; dot.rotation.set(0, 0, 0); dot.floor = t < .16 ? A.dot.floor ?? 0 : -3;
        if (t < .16) dot.position.copy(p0); else hop(Math.min(t, HIT), dot.position); near.copy(dot.position);
        if (t >= HIT - .1 && bones) { e1.copy(hand); e1.y += .34 - .30 * S; dot.position.lerp(e1, s01(t, HIT - .1, HIT + .12)); } if (t > GO) dot.position.y += high(t);
        if (t < .8) dot.between(A.dot.shape, BALL, s01(t, .06, .55)); else if (t < GO) dot.between(BALL, CUP, fold); else dot.between(CUP, BALL, s01(t, GO, GO + .22));
        if (t > HIT - .1 && t < GO) { dot.flow = .4; dot.tail = .2; }
        lamps.position.copy(dot.position); const c = s01(t, .10, 1.15), f = span(t, GO, SKY), y = dot.position.y; eye.set(lerp(-1.05, -.45, s01(t, HIT, SKY)), lerp(2.30, 2.12, s01(t, .9, GO)) + (t > GO ? high(Math.max(GO, t - .06)) * .93 : 0), lerp(3.1, 2.15, s01(t, .7, GO))); look.copy(dot.position); look.y += .32 * S + .5 * f; if (!calm) { eye.addScaledVector(shudder(t - HIT, kick), .035); eye.addScaledVector(shudder(t - GO - .10, kick), .07); }
        this.blur = calm ? 0 : .30 * s01(t, GO + .05, SKY); this.exposure = A.exposure ?? 1.65; this.bloom = A.bloom ?? .23; view(A, 1 - c, lerp(38, FOV + 8, f), PHONE); return inA;
      }
      if (t < CUT) {
        dot.rotation.set(0, t * .25, 0); dot.scale = 1; dot.floor = -3; dot.position.set(0, rise(t) - .5, 0); const free = s01(t, SKY + .25, 2.9) * (1 - s01(t, 4.15, 4.5)); dot.flow = lerp(1, .5, free); dot.tail = 1 - free; breathe(t); if (t < SKY + .3) dot.between(BALL, blob, s01(t, SKY, SKY + .3)); else dot.between(blob, blob, 1);
        const pitch = lerp(.80, TILT, s01(t, SKY, 3.0)), az = lerp(-.30, .06, s01(t, SKY, 3.5)) * (1 - s01(t, 3.6, CUT)), far = lerp(2.7, 3.75, s01(t, SKY + .1, 3.0)); dir.set(Math.sin(az) * Math.cos(pitch), Math.sin(pitch), -Math.cos(az) * Math.cos(pitch));
        aim.copy(dot.position); aim.y += .5; eye.copy(aim).addScaledVector(dir, -far); look.copy(aim); { const f = s01(t, 2.6, 3.0) * (1 - s01(t, 4.2, CUT)); dot.position.x += .42 * Math.sin((t - 2.6) * 2.7) * f; dot.position.y += .24 * Math.sin((t - 2.6) * 3.6 + .6) * f; dot.position.z += .35 * Math.sin((t - 2.6) * 1.9) * f; } app.view(null, (frame.pos.copy(eye), frame.look.copy(look), frame.fov = lerp(FOV + 8, FOV, s01(t, SKY, 3)), frame.phoneFov = PHONE, frame));
        side.set(0, Math.sin(TILT), -Math.cos(TILT)); moon.position.copy(eye).addScaledVector(side, 400); moon.lookAt(eye); moon.scale.setScalar(400 * DISC);
        cards.position.copy(dot.position); for (const g of bits) { g.rotation.set(g.base.x + g.spin.x * t, g.base.y + g.spin.y * t, g.base.z + g.spin.z * t); } drops.position.y = .10 * Math.sin(t); city.update?.(1 + t, 0);
        this.blur = calm ? 0 : .30 * (1 - s01(t, SKY, SKY + .35)); this.exposure = 1.65; this.bloom = .24; return inSky;
      }
      const q = t - CUT, n = LAND - CUT, h = Math.min(q / n, 1); B.update?.(app.t, dt); dot.rotation.set(0, (B.dot.turn || 0) * s01(h, 0, 1), 0);
      e1.copy(dial).addScaledVector(out, D - 3.75); e1.y -= .5; const w = Math.pow(h, 1.5); dot.position.set(lerp(e1.x, home.x, w), 0, lerp(e1.z, home.z, w)); const drop = e1.y - home.y, v0 = 1.7, g = (drop - v0 * n) / (n * n); dot.position.y = h >= 1 ? home.y : e1.y - v0 * q - g * q * q;
      dot.scale = lerp(1, B.dot.size, h); dot.floor = h >= 1 ? B.dot.floor ?? 0 : -3; dot.ground = q < n + .5 ? home.y : null; dot.look(B.dot.look || null); dot.between(BALL, B.dot.shape, s01(t, LAND - .02, LAND + .62)); 
      eye.copy(dial).addScaledVector(out, D * Math.cos(TILT)); eye.y -= D * Math.sin(TILT); look.copy(dial); l1.copy(dot.position); l1.y += .5; { const c = B.camera; eye.lerp(c.pos, s01(q, .02, .72)); look.lerp(l1, .80 * s01(q, .06, .50)); look.lerp(c.look, s01(q, .50, 1.75)); } if (!calm) eye.addScaledVector(shudder(t - LAND, kick), .03);
      this.exposure = lerp(1.65, B.exposure ?? 1.7, s01(q, 0, 1)); this.bloom = B.bloom ?? .3; { const c = B.camera, k = s01(q, .02, .80); frame.pos.copy(eye); frame.look.copy(look); if (q > 1.8) { frame.pos.copy(c.pos); frame.look.copy(c.look); } frame.fov = lerp(FOV, c.fov, k); frame.phoneFov = lerp(PHONE, pf(c), k); app.view(null, frame); } return inB;
    },
    dispose() { dot.flow = dot.tail = 1; dot.ground = null; dot.floor = 0; if (caught) { for (const b in bones) bones[b].quaternion.copy(was[b]); bones.hips.position.copy(was.p); } lamps.removeFromParent(); lamps.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); city.dispose?.(); for (const m of [moon, drops]) { m.geometry.dispose(); m.material.dispose(); } drops.dispose(); for (const g of bits) g.traverse(o => o.geometry?.dispose()); cards.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); scene.clear(); }
  };
}
