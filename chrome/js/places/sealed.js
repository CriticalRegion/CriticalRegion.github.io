// Room 11, the sealed room (Air-gapped quant copilot). A bodged clean room hanging in a freight shaft on four chains that have each been replaced
// at a different time. No cable, no pipe, no bridge. Inside, a library folds in half, and in half again, until it fits on a kitchen scale, and still answers.
import * as THREE from 'three';
import { breathe } from '../engine/breathe.js';
import { open, trace } from '../demos/copilot.js';
import { Bake, beam, only, paint, sculpt, parts, C, E, twin } from './platform.js';
import { loadFace, face as font } from '../engine/signs.js';
import { rng, clamp, lerp, damp, ease, span } from '../engine/maths.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const SHAFT = { x: 8.4, z0: -11, z1: 9.4, top: 118, bottom: -90 };      // inside faces of the shaft
export const ROOM = { at: V(1.15, 0, -2.6), turn: .22, w: 6.2, h: 3.15, d: 5 };   // the hanging room
export const DUCT = V(5.4, 6.4, -4.6);                                       // mouth of the cooling pipe, not touching anything
export const inRoom = (x, y, z) => V(x, y, z).applyAxisAngle(V(0, 1, 0), ROOM.turn).add(ROOM.at);

// The library: 8 shelves of 8, folded six times. Every vertex works out its own fold.
const LIB = { w: 5.44, h: 2.72, d: .26 };
const FOLD = `uniform float uFold;uniform vec3 uDim;varying float vLvl;
attribute vec2 aCell;
void foldAll(inout vec3 p,inout vec3 n){
  vec2 size=uDim.xy,cell=aCell;
  p.xy+=size*.5;
  for(int k=0;k<6;k++){
    float f=smoothstep(0.,1.,uFold-float(k));
    if(f<=0.)break;
    int axis=k%2;
    float h=size[axis]*.5;
    // A single hinge decision per cubby, including vertices on the hinge.
    if(cell[axis]>h){
      float a=f*3.14159265,cs=cos(a),sn=sin(a);
      mat2 rot=mat2(cs,sn,-sn,cs);
      vec2 hinge=vec2(h,uDim.z);
      vec2 q=hinge+rot*(vec2(p[axis],p.z)-hinge);
      vec2 v=rot*vec2(n[axis],n.z);
      p[axis]=q.x;p.z=q.y;n[axis]=v.x;n.z=v.y;
      cell[axis]=2.*h-cell[axis];
    }
    p.z*=mix(1.,.5,f);
    size[axis]=mix(size[axis],h,f);
  }
  p-=vec3(size,uDim.z)*.5;
}`;
const folding = (m, u) => { m.onBeforeCompile = s => {
  Object.assign(s.uniforms, u);
  // Depth's normal chunks only run for displacement maps.
  if (m.isMeshDepthMaterial) {
    s.vertexShader = FOLD + '\n' + s.vertexShader.replace('#include <begin_vertex>',
      'vec3 transformed=position;vec3 fn=vec3(0.,0.,1.);foldAll(transformed,fn);');
    return;
  }
  s.vertexShader = FOLD + '\n' + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 fp=position;foldAll(fp,objectNormal);vLvl=uFold;').replace('#include <begin_vertex>', 'vec3 transformed=fp;');
  s.fragmentShader = 'varying float vLvl;varying vec2 vBk;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  {float b=vBk.y;diffuseColor.rgb*=.80+.20*smoothstep(.0,.12,vBk.x)*smoothstep(1.,.88,vBk.x);float band=step(.80,b)*step(b,.83)+step(.18,b)*step(b,.21)+step(.70,b)*step(b,.715);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.38,.14),band*step(0.,vBk.x)*.8);
   if(vBk.x < -1.5){
     vec2 p=abs(vec2(vBk.x+2.5,b-.5));
     float foil=step(abs(max(p.x,p.y)-.426),.013)+step(abs(p.x+p.y-.235),.016)
       +step(p.x,.09)*step(p.y,.105)*step(.52,fract(p.x*31.));
     diffuseColor.rgb=mix(vec3(.044,.027,.019),vec3(.48,.28,.061),foil);
   }
   float q=smoothstep(2.,6.,vLvl),L=mix(48.,5.,q);diffuseColor.rgb=mix(diffuseColor.rgb,floor(diffuseColor.rgb*L*1.6+.5)/L/1.6+.012,q);}`); if (s.vertexShader.includes('beginnormal_vertex')) s.vertexShader = 'attribute vec2 aBk;varying vec2 vBk;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vBk=aBk;\n#include <begin_vertex>').replace('vec3 transformed=fp;', 'vec3 transformed=fp;vBk=aBk;'); }; m.customProgramCacheKey = () => 'fold' + m.type; return m; };

// What the terminal says. Real formulas, but a drawing: there is no recording of the model yet, and the screen says so.
const TALK = [['half-life of a mean-reverting spread?', ['h = ln 2 / θ', 'θ is the speed of reversion,', 'fit it with an AR(1).']], ['do these two prices move together?', ['from statsmodels.tsa.stattools', '  import coint', 't, p, _ = coint(y, x)']], ['Sharpe ratio from daily returns?', ['mean(r) / std(r) * sqrt(252)', 'take the risk-free rate off', 'r before you start.']]];

export default async function (ctx, plan) {
  const { kit, audio, phone, calm } = ctx, scene = new THREE.Scene(), r = rng(11), upright = innerHeight > innerWidth; ctx.camera.layers.enable(2);
  await breathe(); scene.environment = kit.ambient('#0d1c22', '#070b0d', '#040404', .55); scene.fog = new THREE.FogExp2('#020708', .012); scene.background = new THREE.Color('#010304');
  await Promise.race([Promise.all(['marker', 'label', 'typed', 'file', 'scrawl', 'bunker'].map(loadFace)), new Promise(q => setTimeout(q, 1800))]); const F = (k, px) => font(k).replace('200px', px + 'px');
  await breathe(); const M = {
    wall: kit.mat('concrete', { color: '#75736c', damp: .8, grime: .75, moss: .2 }), ledge: kit.mat('concrete', { color: '#86837a', grime: .8 }), steel: kit.mat('metal', { color: '#5f6467', rust: .75, grime: .6 }), frame: kit.mat('paint', { color: '#8f9489', rust: .55, grime: .6 }), panel: kit.mat('paint', { color: '#d3cfbd', rust: .22, grime: .55, rough: .5 }), seal: kit.mat('rubber', { color: '#a9883c', rough: .6, grime: .6 }), tape: new THREE.MeshStandardMaterial({ color: '#b9bec0', metalness: .75, roughness: .34 }),
    vinyl: kit.mat('tile', { color: '#9c9a88', rough: .35, grime: .8, damp: .4 }), dark: kit.mat('metal', { color: '#22262a', rust: .3 }), rust: kit.mat('rust', {}), rubber: kit.mat('rubber', {}), wood: kit.mat('wood', { color: '#7b5a3a' }), beige: kit.mat('plaster', { color: '#b7a983', rough: .55, grime: .6, damp: 0, moss: 0 }), galv: kit.mat('metal', { color: '#a7adb0', rough: .38, rust: .05, grime: .3 }), rope: kit.mat('fabric', { color: '#8c7448' }), strap: kit.mat('fabric', { color: '#b3541c' }), brass: kit.mat('metal', { color: '#a88444', rough: .35, metal: 1, rust: .1 }), white: kit.mat('paint', { color: '#d8d6cc', rust: .3, grime: .4, rough: .4 }),
  };

  /* the shaft */
  const S = new Bake({ ground: null, seed: 3 }), { x: X, z0, z1 } = SHAFT, zc = (z0 + z1) / 2, zl = z1 - z0; for (let y = -88; y < 118; y += 8.4) { const t = .8 + r() * .3; S.box(M.wall, .6, 8.36, zl, -X - .3, y, zc, { r: .02, tint: t }); S.box(M.wall, .6, 8.36, zl, X + .3, y, zc, { r: .02, tint: t * .95 }); S.box(M.wall, X * 2, 8.36, .6, 0, y, z0 - .3, { r: .02, tint: t }); S.box(M.wall, X * 2, 8.36, .6, 0, y, z1 + .3, { r: .02, tint: t }); }
  await breathe(); const lit = new Bake({ ground: null }), doorGlow = kit.glow('#ff9a3a', 1.3), slit = kit.glow('#7fd0e0', .8); for (let n = -20; n < 28; n++) { const y = n * 4.2 - 1.35; if (n === 0 || n === 1) { /* the room is here */ } S.box(M.ledge, .34, .30, zl, -X + .17, y, zc, { r: .03, tint: .8 + r() * .3 }); S.box(M.ledge, .34, .30, zl, X - .17, y, zc, { r: .03, tint: .8 + r() * .3 }); S.box(M.ledge, X * 2, .30, .34, 0, y, z0 + .17, { r: .03, tint: .8 + r() * .3 }); const x = [-4.6, -5.6, 1.2][((n % 3) + 3) % 3], open = r(); S.box(M.dark, 2.3, 2.5, .12, x, y + 1.42, z0 + .05, { tint: 1.1 }); for (const s of [-1, 1]) S.box(M.steel, 1.05, 2.3, .08, x + s * (.54 + (open < .3 ? .12 : .005)), y + 1.32, z0 + .15, { r: .008, tint: .8 + r() * .4 }); S.box(M.frame, 2.6, .16, .2, x, y + 2.68, z0 + .1); for (const s of [-1, 1]) S.box(M.frame, .16, 2.6, .2, x + s * 1.24, y + 1.35, z0 + .1); if (open < .3 && (!upright || Math.abs(n)>3)) lit.box(r() < .7 ? doorGlow : slit, .24, 2.25, .02, x, y + 1.32, z0 + .13, { r: 0 }); if (r() < .4) S.box(M.white, .22, .3, .05, x + 1.7, y + 1.6, z0 + .04, { r: .01 }); }
  await breathe(); for (const [a, b] of [[-X + .5, -7.5], [-X + .5, 2], [X - .5, -7.5], [X - .5, 2]]) for (let y = -80; y < 110; y += 7) { if (r() < .16) continue; S.box(M.steel, .16, 6.96, .10, a, y, b, { r: .01, rot: [(r() - .5) * .006, 0, (r() - .5) * .008], tint: .7 + r() * .5 }); S.box(M.steel, .05, 6.96, .20, a, y, b, { r: .008 }); S.box(M.rust, .4, .16, .3, a + Math.sign(a) * .2, y + 3, b); } // old guide rails, some lengths gone
  await breathe(); for (let i = 0; i < 150; i++) S.rod(M.rust, [-X + .28, -30 + i * .42, 4.6], [-X + .28, -30 + i * .42, 5.1], .014, { seg: 6 }); for (const z of [4.6, 5.1]) S.rod(M.rust, [-X + .28, -30, z], [-X + .28, 33, z], .022, { seg: 6 });
  // cut pipes and cables, capped with tape: this is what unplugged looks like
  await breathe(); for (const [x, y, z, l, k] of [[-X, 2.9, -4.4, 1.3, .11], [-X, 2.45, -4.0, .8, .07], [X, 1.5, -3.0, 1.0, .13], [X, 3.6, -5.5, .7, .06], [-X, -1.6, -2, 1.5, .09]]) { const s = -Math.sign(x), e = x + s * l; S.rod(M.steel, [x, y, z], [e, y - .03, z], k, { seg: 18 }); S.cyl(M.steel, k * 1.5, k * 1.5, .06, x + s * .5, y - .01, z, { rot: [0, 0, Math.PI / 2], seg: 18 }); S.cyl(M.tape, k * 1.05, k * 1.02, .14, e - s * .05, y - .03, z, { rot: [0, 0, Math.PI / 2], seg: 18 }); }
  await breathe(); for (let i = 0; i < 9; i++) { const y = 3.6 - r() * .3, z = -6.6 + i * .10; S.tube(M.rubber, [[-X, y, z], [-X + .5, y - .1, z], [-X + .8 + r() * .3, y - .8 - r() * .6, z + r() * .3], [-X + .8 + r() * .4, y - 1.9 - r() * 1.2, z + r() * .4]], .012 + r() * .016, { seg: 6, n: 16 }); }
  // the beam everything hangs from
  await breathe(); for (const z of [-4.6, -.6]) { S.box(M.steel, X * 2, .10, .5, 0, 15.4, z); S.box(M.steel, X * 2, .10, .5, 0, 14.6, z); S.box(M.steel, X * 2, .75, .08, 0, 15, z); } S.into(scene, { cast: false }); lit.into(scene, { cast: false, receive: false });
  // the ledge we stand on, and what is left of the bridge
  await breathe(); const L = new Bake({ ground: null, seed: 6 }); L.box(M.ledge, 9, .4, 1.8, 0, -.86, 8.6, { r: .04 }); for (let i = 0; i < 24; i++) if (r() > .1) L.box(M.rust, .02, .05, 1.3 + r() * .5, 2.35 + i * .062, -.66, 7.2, { r: .003, rot: [r() * .02, 0, 0] }); for (let i = 0; i < 6; i++) L.box(M.rust, 1.5, .035, .03, 3.1, -.68, 6.7 + i * .24, { r: .003 }); for (const x of [2.3, 3.9]) { L.box(M.steel, .09, .2, 2.2, x, -.72, 7.0); L.tube(M.steel, [[x, -.6, 6.0], [x, -.62, 5.7], [x + .08, -.75, 5.5], [x + .1, -1.0, 5.42]], .035); L.rod(M.steel, [x, -.62, 7.6], [x + .02, .42, 7.62], .024); L.rod(M.steel, [x, -.62, 6.3], [x - .03, .36, 6.24], .024); } L.sag(M.rust, [2.28, .30, 6.24], [3.92, .33, 6.24], .22, .014);
  await breathe(); for (let i = 0; i < 7; i++) { const x = 4.55 + r() * .5, z = 5.9 + r() * .4, e = -.1 + r() * 1.0; L.tube(M.rubber, [[x - .2, 7, z], [x, 4.4, z + .05], [x + (r() - .5) * .2, 2.8, z], [x + (r() - .5) * .3, e, z + (r() - .5) * .3]], .012 + r() * .014, { seg: 7, n: 22 }); L.cyl(M.tape, .032, .03, .10, x + (r() - .5) * .02, e + .02, z, { seg: 10 }); } L.into(scene, { cast: false });

  /* the hanging room */
  const room = new THREE.Group(); room.position.copy(ROOM.at); room.rotation.y = ROOM.turn; scene.add(room); const b = new Bake({ ground: 0, seed: 8 }), o = new Bake({ ground: null, seed: 9 }), { w: W, h: H, d: D } = ROOM, T = .16, hw = W / 2, hd = D / 2;
  await breathe(); b.box(M.vinyl, W, .10, D, 0, -.05, 0, { r: .01 }); for (let i = 0; i < 10; i++) for (let j = 0; j < 8; j++) if (r() > .05) b.box(M.vinyl, .605, .012, .612, -hw + .31 + i * .62, .003, -hd + .32 + j * .625, { r: .004, tint: ((i + j) % 2 ? .62 : 1) * (.85 + r() * .3) });
  await breathe(); for (let i = 0; i < 5; i++) { const x = -hw + .62 + i * 1.24, t = [1, .92, 1.05, .8, 1][i]; b.box(M.panel, 1.225, H, .08, x, H / 2, -hd + .04, { tint: t }); o.box(i === 3 ? M.wood : M.panel, 1.225, .08, D * .5 - .02, x, H + .04, -D * .25, { tint: t }); o.box(M.panel, 1.225, .08, D * .5 - .02, x, H + .04, D * .25, { tint: 1.9 - t }); } for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z = -hd + .625 + i * 1.25; if (s < 0 && i === 2) { o.box(M.wood, .05, H - .2, 1.3, s * hw, H / 2, z, { rot: [.012, 0, 0], tint: 1.1 }); continue; } o.box(M.panel, .08, H, 1.235, s * hw, H / 2, z, { tint: .8 + r() * .3 }); }
  await breathe(); for (const x of [-hw, hw]) for (const z of [-hd, hd]) o.box(M.frame, T, H + .3, T, x, H / 2, z, { r: .015 }); for (const y of [-.12, H + .1]) { for (const z of [-hd, hd]) o.box(M.frame, W + .3, T + .04, T, 0, y, z, { r: .015 }); for (const x of [-hw, hw]) o.box(M.frame, T, T + .04, D, x, y, 0, { r: .015 }); } for (let i = 0; i < 5; i++) o.box(M.steel, .08, .22, D, -hw + .3 + i * 1.4, -.26, 0); for (const z of [-1.6, 1.6]) o.box(M.steel, W, .12, .14, 0, -.43, z);
  await breathe(); for (const [w, h, x, y] of [[W - .1, .045, 0, .02], [W - .1, .05, 0, H - .03]]) b.box(M.seal, w, h, .06, x, y, hd - .03, { r: .018 }); for (const x of [-hw + .1, hw - .1]) b.tube(M.seal, [[x, .02, hd - .02], [x + .012, .8, hd - .02], [x - .016, 1.7, hd - .01], [x, 2.4, hd - .02], [x, H, hd - .02]], .026);
  // silver tape on every joint, put on by several people
  await breathe(); for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) if (r() > .12) b.box(M.tape, .075, .75 + r() * .4, .004, -hw + 1.24 + i * 1.24 + (r() - .5) * .02, .5 + k * 1.02, -hd + .083, { r: .001, rot: [0, 0, (r() - .5) * .05], tint: .7 + r() * .4 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) if (r() > .15) { b.box(M.tape, .004, .8 + r() * .3, .075, s * (hw - .043), .5 + k * 1.02, -hd + 1.25 + i * 1.25, { r: .001, rot: [(r() - .5) * .05, 0, 0], tint: .7 + r() * .4 }); o.box(M.tape, .004, .7 + r() * .4, .085, s * (hw + .043), .5 + k * 1.02, -hd + 1.25 + i * 1.25, { r: .001, rot: [(r() - .5) * .06, 0, 0] }); } for (let i = 0; i < 9; i++) o.box(M.tape, .3 + r() * .4, .08, .004, (r() - .5) * W * .9, H + .1 + (r() - .5) * .08, hd + .083, { r: .001, rot: [0, 0, (r() - .5) * .3], tint: .6 + r() * .4 });
  // broken brackets where cables used to come in, each taped over
  await breathe(); for (const [y, z] of [[1.1, -.8], [1.5, -.7], [2.3, 1.7], [.6, 1.5]]) { o.cyl(M.steel, .10, .10, .08, -hw - .06, y, z, { rot: [0, 0, Math.PI / 2] }); for (const a of [.5, -.6]) o.box(M.tape, .005, .34, .075, -hw - .105, y, z, { r: .001, rot: [a, 0, 0] }); } o.box(M.rust, .5, .35, .04, -hw + .7, -.05, hd + .11, { rot: [0, 0, .05] });
  // yellowed strip curtain, pushed to the sides
  await breathe(); const pvc = new THREE.MeshPhysicalMaterial({ color: '#c79f4a', roughness: .22, transparent: true, opacity: .30, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.4 }), strips = []; for (const x of [-2.86, -2.70, -2.57, -2.30, 2.52, 2.70, 2.84]) { const h = 2.9 - (Math.abs(x) < 2.6 ? r() * .5 : 0), g = new THREE.PlaneGeometry(.22, h, 3, 10), p = g.attributes.position, a = r() * 6; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, Math.sin(y * 1.7 + a) * .03 + p.getX(i) * p.getX(i) * 2.2); p.setX(i, p.getX(i) + Math.sin(y * 1.1 + a) * .025); } g.translate(x, H - .06 - h / 2, hd - .10 - r() * .06); strips.push(g); } { const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js'); const m = new THREE.Mesh(mergeGeometries(strips), pvc); m.geometry.computeVertexNormals(); m.renderOrder = 3; room.add(only(m)); }

  // Salvage the pressure door. The stock shell would wall off the folding shelves.
  await breathe(); const pod=await kit.model('sealed-pod'), hatch=pod?.getObjectByName('hatch');
  await breathe(); if(hatch){
    hatch.scale.setScalar(1.55);
    hatch.position.set(-hw,.065,hd+.24);
    hatch.rotation.y=-1.372;
    room.add(hatch);
  }
  // the console: an old cabinet, a tube from something else, a lens somebody added so they could read it
  // kit.screen paints immediately, including while this room is preloading.
  await breathe(); const st = { fold: 0, goal: 0, held: -99, talk: 0, since: 0, last: -1, painted: -1 };
  await breathe(); const con = new Bake({ ground: 0, seed: 15 }), conAt = [1.92, 0, 1.18], conTurn = -.52; con.base = new THREE.Matrix4().makeRotationY(conTurn).setPosition(...conAt); con.box(M.beige, 1.18, .74, .72, 0, .39, -.05, { r: .03, seg: 2 }); con.box(M.dark, 1.24, .05, .86, 0, .785, .0, { r: .012 }); for (const x of [-.29, .29]) { con.box(M.beige, .53, .5, .02, x, .40, .32, { r: .012, tint: x > 0 ? .8 : 1.05, rot: [0, x > 0 ? -.12 : 0, 0] }); con.box(M.dark, .14, .02, .03, x, .52, .34); } for (let i = 0; i < 6; i++) con.box(M.dark, .4, .012, .012, -.29, .24 + i * .03, .333, { r: 0 });
  await breathe(); con.box(M.beige, 1.26, .98, .22, 0, 1.36, .02, { r: .06, seg: 3 }); con.box(M.beige, 1.02, .80, .5, 0, 1.38, -.26, { r: .09, seg: 3, tint: .85 }); con.box(M.dark, 1.10, .82, .04, 0, 1.38, .125, { r: .03, seg: 2 }); for (const [x, y, a] of [[-.5, 1.86, .1], [.52, .93, -.2], [.60, 1.6, 1.5]]) con.box(M.tape, .34, .07, .006, x, y, .136, { r: .001, rot: [0, 0, a] }); for (let i = 0; i < 4; i++) con.cyl(M.dark, .022, .024, .03, -.36 + i * .08, .925, .14, { rot: [Math.PI / 2, 0, 0], seg: 16 }); con.box(M.beige, .74, .035, .27, -.06, .835, .27, { r: .01, rot: [.10, .06, 0] }); for (let j = 0; j < 4; j++) for (let i = 0; i < 13; i++) if (r() > .04) con.box(i === 4 && j === 2 ? M.strap : j === 3 && i > 3 && i < 9 ? M.beige : M.white, .044, .022, .044, -.36 + i * .0515, .862 - j * .004, .175 + j * .052, { r: .006, rot: [.10, .06, 0], tint: .75 + r() * .4 });
  await breathe(); con.lathe(M.white, [[0, 0], [.036, 0], [.040, .09], [.036, .09], [.032, .01]], .46, .81, .26, { seg: 22 }); con.add(M.white, new THREE.TorusGeometry(.026, .006, 6, 14), [.505, .855, .26]); con.box(M.dark, .10, .012, .012, .3, .82, .3, { rot: [0, .7, 0] }); con.into(room);
  await breathe(); const face = kit.screen(1.04, .78, (x, w, h, t) => draw(x, w, h, t), { px: 768, k: 1.15 }); face.geometry = (() => { const g = new THREE.PlaneGeometry(1.04, .78, 18, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .055 * (1 - (p.getX(i) / .52) ** 2 * .5 - (p.getY(i) / .39) ** 2 * .5)); return g; })(); const conG = new THREE.Group(); conG.position.set(...conAt); conG.rotation.y = conTurn; room.add(conG); face.position.set(0, 1.38, .154); conG.add(face);
  await breathe(); const screenLight = new THREE.PointLight('#b9efe0', 1.4, 3.2, 2); screenLight.position.set(0, 1.35, .7); conG.add(screenLight);

  // the table, the kitchen scale, the shoebox
  await breathe(); const tab = new Bake({ ground: 0, seed: 17 }), ta = [.15, -.55]; tab.box(M.wood, 1.5, .05, .8, ta[0], .76, ta[1], { r: .012, rot: [0, .04, .008] }); for (const [x, z] of [[-.66, -.32], [.66, -.32], [-.66, .32], [.66, .32]]) tab.box(M.steel, .045, .74, .045, ta[0] + x, .37, ta[1] + z); tab.box(M.wood, .07, .05, .07, ta[0] + .66, .025, ta[1] + .32, { tint: 1.6 }); for (let i = 0; i < 5; i++) tab.box(M.white, .21, .012, .29, ta[0] - .5 + r() * .03, .79 + i * .012, ta[1] + .05, { r: .002, rot: [0, (r() - .5) * .5, 0] });
  await breathe(); const sx = ta[0] + .20, sz = ta[1] + .02; tab.lathe(M.white, [[0, 0], [.21, 0], [.22, .03], [.20, .06], [.13, .10], [.11, .16], [0, .16]], sx, .785, sz, { seg: 40 }); tab.box(M.white, .40, .44, .16, sx, 1.13, sz, { r: .07, seg: 3 }); tab.lathe(M.brass, [[.178, 0], [.196, 0], [.196, .022], [.178, .022]], sx, 1.13, sz + .078, { rot: [Math.PI / 2, 0, 0], seg: 48 }); tab.cyl(M.brass, .03, .04, .10, sx, 1.40, sz, { seg: 18 }); tab.lathe(M.brass, [[0, 0], [.20, .0], [.27, .035], [.275, .035], [.205, -.008], [0, -.008]], sx, 1.45, sz, { seg: 44 }); tab.into(room);
  await breathe(); const dial = new THREE.Mesh(new THREE.CircleGeometry(.178, 48), new THREE.MeshStandardMaterial({ roughness: .4, map: paint(512, 512, (x, w) => { x.fillStyle = '#d9d0b4'; x.fillRect(0, 0, w, w); x.translate(w / 2, w / 2); x.fillStyle = x.strokeStyle = '#1b1712'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let g = 0; g <= 16; g++) { const a = -2.3 + g / 16 * 4.6; x.save(); x.rotate(a); x.fillRect(-2, -240, g % 4 ? 3 : 7, g % 4 ? 22 : 40); x.restore(); if ([4, 8, 16].includes(g)) { x.font = F('typed', 74); x.fillText(g, Math.sin(a) * 160, -Math.cos(a) * 160); } } x.font = F('typed', 58); x.fillText('GB', 0, 120); x.font = '500 25px "CMU Bright"'; x.fillText('8 billion × bits ÷ 8', 0, 178); const g = x.createRadialGradient(0, 0, 120, 0, 0, 260); g.addColorStop(0, 'rgba(90,60,20,0)'); g.addColorStop(1, 'rgba(90,60,20,.55)'); x.fillStyle = g; x.fillRect(-w, -w, w * 2, w * 2); }) })); dial.position.set(sx, 1.13, sz + .083); room.add(dial); const needle = new THREE.Mesh(new THREE.BoxGeometry(.008, .15, .004).translate(0, .055, 0), kit.mat('paint', { color: '#7a1a10' })); needle.position.set(sx, 1.13, sz + .092); room.add(needle);

  // the lamp: one white bulb, a shade that has been too close to it for years
  await breathe(); const lampAt = V(-.10, 2.42, -.10), shade = new THREE.Mesh(new THREE.LatheGeometry([[.05, .20], [.07, .17], [.10, .16], [.27, .02], [.31, 0], [.305, -.006], [.26, .01], [.09, .14]].map(p => new THREE.Vector2(...p)), 48), twin(M.white, { soot: .85, rust: .35 })), hang = new THREE.Group(); shade.material.side = THREE.DoubleSide; const bulb = new THREE.Mesh(new THREE.SphereGeometry(.055, 18, 14), kit.glow('#f6fbff', 26)); bulb.position.y = .02; const wire = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .6, 6).translate(0, .48, 0), M.rubber); hang.add(shade, bulb, wire); hang.position.set(lampAt.x, H - .02, lampAt.z); for (const m of [shade, bulb, wire]) m.position.y += lampAt.y - H; room.add(hang); const cone = beam(kit, 2.4, 1.9, '#eef6ff', .10); cone.position.copy(lampAt).sub(V(0, .02, 0)); room.add(only(cone));
  await breathe(); const wl = inRoom(lampAt.x, lampAt.y - .02, lampAt.z), key = kit.spot('#f2f7ff', 78, wl.toArray(), inRoom(.1, 0, .1).toArray(), { shadow: true, angle: 1.32, soft: .5 }); key.light.shadow.camera.near = .12; key.light.shadow.camera.far = 14; scene.add(key); const fill = new THREE.PointLight('#dfeaf2', 9, 7.5, 2); fill.position.copy(inRoom(0, 1.95, .2)); scene.add(fill); const spill = new THREE.PointLight('#cfe2ee', 34, 26, 1.7); spill.position.copy(inRoom(-.3, 1.7, 3.0)); scene.add(spill); const well = new THREE.DirectionalLight('#2f7d92', .55); well.position.set(-3, 20, 6); scene.add(well); const warm = new THREE.PointLight('#ff8a2e', 26, 16, 2); warm.position.set(4.9, 8, z0 + 1.6); scene.add(warm);

  // what is written on the back wall, seen once the library has folded itself away
  await breathe(); const tally = new THREE.Mesh(new THREE.PlaneGeometry(4.9, 2.45), new THREE.MeshStandardMaterial({ transparent: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, map: paint(1024, 512, (x, w, h) => { const q = rng(5); x.strokeStyle = '#2a2723'; x.lineCap = 'round'; let n = 0; for (let j = 0; j < 7; j++) for (let i = 0; i < 17; i++) { if (j === 6 && i > 5) break; const X0 = 40 + i * 55 + q() * 6, Y = 96 + j * 52 + q() * 5; for (let k = 0; k < 4; k++) { x.lineWidth = 2 + q() * 2; x.beginPath(); x.moveTo(X0 + k * 9 + q() * 3, Y + q() * 5); x.lineTo(X0 + k * 9 + q() * 4 - 1, Y + 32 + q() * 5); x.stroke(); } x.beginPath(); x.moveTo(X0 - 6, Y + 26 + q() * 6); x.lineTo(X0 + 36, Y + 6 + q() * 6); x.stroke(); n++; } x.fillStyle = '#6d1d14'; x.font = F('marker', 54); x.fillText('days with nothing in and nothing out', 36, 62); x.globalAlpha = .7; x.fillStyle = '#2a2723'; x.font = F('scrawl', 26); x.fillText('stop drawing on the wall', 600, 486); }) })); tally.position.set(-.1, 1.62, -hd + .086); room.add(tally);
  await breathe(); const sign = kit.signFor('sealed', { h: .44,px:1024 }); if(upright)sign.scale.setScalar(1.24); sign.position.set(.12, H + .14, hd + .14); room.add(sign); sign.traverse(c => c.layers.set(2));
  await breathe(); sign.face.material.emissiveMap=sign.face.material.map;
  await breathe(); sign.face.material.emissive.setScalar(.15);
  await breathe(); const instructions=kit.screen(3.9,.24,(x,w,h)=>{
    x.fillStyle='#161816';x.fillRect(0,0,w,h);
    x.fillStyle='#e0cc9b';x.font=F('typed',43);
    x.fillText('Slide to fold   /   Tap the terminal',8,47,w-16);
    for(let i=0;i<340;i++){x.fillStyle=i%2?'#5e482760':'#161812b0';x.fillRect(r()*w,r()*h,r()*8,1);}
  },{px:1024,k:.69});if(upright)instructions.scale.setScalar(1.25);instructions.position.set(.47,-.115,hd+.09);room.add(instructions);

  // inside clutter: batteries, a fan, boxes, a coat
  await breathe(); b.box(M.dark, .42, .34, .3, -2.55, .18, -1.2, { r: .02 }); b.box(M.strap, .40, .3, .28, -2.52, .50, -1.24, { r: .02, rot: [0, .12, 0], tint: .8 }); for (const x of [-2.65, -2.45]) b.cyl(M.brass, .02, .02, .05, x, .67, -1.24, { seg: 10 }); b.tube(M.strap, [[-2.65, .69, -1.24], [-2.5, .9, -1.0], [-2.62, .5, -.86], [-2.7, .03, -.7], [-1.9, .02, -.2]], .011); b.tube(M.rubber, [[-2.45, .69, -1.24], [-2.3, .86, -1.0], [-2.42, .4, -.8], [-2.4, .02, -.6], [-1.7, .02, .1], [-.2, .02, .5], [1.2, .02, .6], [1.7, .06, .8]], .011, { n: 40 });
  await breathe(); { const c = V(-2.62, 1.6, .35); b.add(M.galv, new THREE.TorusGeometry(.2, .008, 6, 32), c.toArray(), [0, Math.PI / 2 - .3, 0]); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; b.rod(M.galv, c.toArray(), [c.x + Math.sin(a) * .06, c.y + Math.cos(a) * .2, c.z + Math.sin(a) * .19], .003, { seg: 4 }); } b.box(M.beige, .12, .1, .1, c.x - .1, c.y, c.z, { r: .02 }); b.box(M.steel, .3, .03, .2, -2.92, 1.35, .35); }
  await breathe(); for (const [x, z, s, y] of [[2.55, -1.9, .5, 0], [2.5, -1.35, .42, 0], [2.6, -1.85, .36, .5]]) { b.box(M.wood, s, s * .9, s, x, y + s * .45, z, { r: .01, tint: 1.5, rot: [0, r() * .4, 0] }); b.box(M.tape, s * 1.01, .003, .07, x, y + s * .9 + .002, z, { r: 0 }); b.box(M.tape, .07, s * .5, s * 1.012, x, y + s * .62, z, { r: 0, rot: [0, 0, 0] }); }
  await breathe(); const jacket = sculpt(parts([E(.1, 0, 0, 0, .19, .34, .10), C(.08, -.15, .24, 0, .06, .15, .24, 0, .06), C(.05, -.18, .22, .01, .055, -.24, -.22, .03, .045), C(.05, .18, .22, .01, .055, .23, -.24, .02, .045), C(.05, 0, .30, 0, .06, 0, .36, -.02, .05)], (x, y, z) => .008 * Math.sin(x * 46 + Math.sin(y * 9) * 2) * clamp(.4 - y)), [-.34, -.42, -.16], [.34, .46, .16], .013); b.add(M.panel, jacket, [-2.92, 1.72, -.35], [0, Math.PI / 2, 0], 1.15, 1.1); b.cyl(M.steel, .012, .012, .12, -2.98, 2.16, -.35, { rot: [0, 0, Math.PI / 2] });
  await breathe(); b.into(room); o.into(room);

  // the library
  await breathe(); const u = { uFold: { value: 0 }, uDim: { value: V(LIB.w, LIB.h, LIB.d) } }, P = [], N = [], K = [], UV = [], Bk = [], geo = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), gp = geo.attributes.position.array, gn = geo.attributes.normal.array, book = (x, y, z, w, h, d, c, spine, lean = 0) => { for (let i = 0; i < 36; i++) { const a = gp[i * 3], e = gp[i * 3 + 1], f = gp[i * 3 + 2], nx = gn[i * 3], ny = gn[i * 3 + 1], nz = gn[i * 3 + 2]; P.push(x + a * w + lean * (e + .5) * h, y + e * h, z + f * d); N.push(nx, ny, nz); const page = spine && (ny > .5 || nz < -.5); K.push(...(page ? [.50, .44, .33] : c)); UV.push(a + x, e + y); if (!spine && nz < -.5 && d === .016) Bk.push(a - 2.5, e + .5); else Bk.push(spine && nz > .5 ? a + .5 : -1, spine && nz > .5 ? e + .5 : .5); } };
  await breathe(); const INK = ['#5a2018', '#1f3a34', '#2b3450', '#6b5a2c', '#3a2a20', '#7c7360', '#27424e', '#4d2f3d', '#8a4a22', '#23261f'].map(c => { const q = new THREE.Color(c); return [q.r, q.g, q.b]; }), mw = LIB.w / 8, mh = LIB.h / 8, timber = [.17, .105, .055];
  await breathe(); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const x0 = -LIB.w / 2 + i * mw, y0 = -LIB.h / 2 + j * mh, tk = .8 + r() * .5, tb = timber.map(c => c * tk); book(x0 + mw / 2, y0 + .011, LIB.d / 2, mw - .004, .022, LIB.d, tb); book(x0 + mw / 2, y0 + mh / 2, .008, mw - .004, mh, .016, tb.map(c => c * .5)); book(x0 + .008, y0 + mh / 2, LIB.d / 2, .016, mh, LIB.d, tb); book(x0 + mw - .008, y0 + mh / 2, LIB.d / 2, .016, mh, LIB.d, tb); let x = x0 + .022; const end = x0 + mw - .03; while (x < end) { const w = Math.min(.026 + r() * r() * .05, end - x + .004), h = mh * (.60 + r() * .30), d = LIB.d * (.66 + r() * .24), c = INK[r() * INK.length | 0], k = .7 + r() * .6; if (r() > .05) book(x + w / 2, y0 + .022 + h / 2, .02 + d / 2, w * .95, h, d, c.map(v => v * k), true, r() < .08 ? .12 : 0); x += w; } }
  await breathe(); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); lg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); lg.setAttribute('aBk', new THREE.Float32BufferAttribute(Bk, 2));
  // Recover the hinge from each unindexed cuboid's centre, not its corners.
  await breathe(); const cells=new Float32Array(P.length/3*2);
  await breathe(); for(let i=0;i<P.length/3;i+=36){
    let x=0,y=0;
    for(let j=i;j<i+36;j++){x+=P[3*j];y+=P[3*j+1];}
    x=(Math.floor(x/36/mw+4)+.5)*mw;
    y=(Math.floor(y/36/mh+4)+.5)*mh;
    for(let j=i;j<i+36;j++){cells[j*2]=x;cells[j*2+1]=y;}
  }
  await breathe(); lg.setAttribute('aCell',new THREE.BufferAttribute(cells,2));
  await breathe(); const lib = new THREE.Mesh(lg, folding(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 }), u)); lib.customDepthMaterial = folding(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), u); lib.castShadow = lib.receiveShadow = true; lib.frustumCulled = false; room.add(lib);
  await breathe(); const LA = V(0, 1.52, -hd + .24), LB = V(sx, 1.553, sz);
  await breathe(); const pose = f => { u.uFold.value = f; const k = ease(clamp(f / 5.6)), g = 1 - .5 * ease(span(f, 2, 6)); lib.scale.setScalar(g); lib.position.lerpVectors(LA, LB, k); lib.position.z += Math.sin(k * Math.PI) * .75; lib.position.y += Math.sin(k * Math.PI) * .42; lib.rotation.set(-Math.PI / 2 * ease(span(f, 4.6, 6)), .5 * Math.sin(k * Math.PI), 0); const gb = 16 / Math.pow(2, f / 3); needle.rotation.z = 2.3 - gb / 16 * 4.6; };

  // A repaired shoebox on the pan. The last gather drops into it, then the lid closes.
  await breathe(); const shoe=new Bake(), cardStock=kit.mat('paint',{color:'#16554c',rough:.88,grime:.51});
  await breathe(); shoe.box(cardStock,.405,.012,.228,sx,1.496,sz,{r:.003});
  await breathe(); for(const s of [-1,1]){
    shoe.box(cardStock,.405,.118,.009,sx,1.55,sz+s*.115,{r:.002});
    shoe.box(cardStock,.009,.118,.226,sx+s*.2,1.55,sz,{r:.002});
    shoe.box(M.tape,.03,.109,.003,sx+s*.165,1.55,sz+.121,{r:0,rot:[0,0,.07*s]});
  }
  await breathe(); shoe.into(room);
  await breathe(); const lid=new THREE.Group();
  await breathe(); lid.position.set(sx,1.617,sz-.123);room.add(lid);
  await breathe(); lid.add(kit.box(.434,.03,.252,cardStock,0,0,.127));
  await breathe(); const stamp=kit.screen(.22,.062,(x,w,h)=>{
    x.fillStyle='#d1b488';x.fillRect(0,0,w,h);x.fillStyle='#13242b';x.font=F('typed',113);x.fillText('4 BIT',53,116);
  },{px:512,k:.32}); stamp.position.set(sx,1.55,sz+.121);room.add(stamp);
  // the screen
  function draw(x, w, h, t) {
    if(st.test)return trace(x,w,h,st.test);
    if (!st) return; const s = st.since, [q, a] = TALK[st.talk % TALK.length]; x.fillStyle = '#04110f'; x.fillRect(0, 0, w, h); const g = x.createRadialGradient(w / 2, h / 2, 30, w / 2, h / 2, w * .62); g.addColorStop(0, 'rgba(90,190,165,.20)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); const bits = 16 / Math.pow(2, st.fold / 3), row = (str, y, px, c = '#c9ffee', f = 'label') => { x.font = F(f, px); x.fillStyle = c; x.fillText(str, 40, y); }; x.textBaseline = 'alphabetic'; x.shadowColor = '#7dffd8'; x.shadowBlur = 9;
    row('8B MODEL   ' + (bits < 4.05 ? '4' : bits.toFixed(bits > 9.95 ? 0 : 1)) + ' BIT   NETWORK: NONE', 62, 39, '#ffe9b0'); x.fillRect(40, 80, w - 80, 2.5); const typed = q.slice(0, Math.floor(clamp(s * 17, 0, q.length))), cut = q.length > 24 ? q.lastIndexOf(' ', 24) : 99; row('> ' + typed.slice(0, cut), 140, 41); if (typed.length > cut) row('  ' + typed.slice(cut + 1), 188, 41); const n = Math.max(0, (s - q.length / 17 - .9) * 21); let left = n; a.forEach((l, i) => { if (left > 0) row(l.slice(0, Math.floor(left)), 266 + i * 56, 41, '#f1fff9'); left -= l.length; }); if (Math.sin(t * 7) > 0 || calm) x.fillRect(40, 440, 22, 34);
    x.shadowBlur = 0; row('Illustration, not a recording. Tap to pack weights.', h - 34, 27, '#7fb8a8'); x.fillStyle = 'rgba(0,0,0,.30)'; for (let y = 0; y < h; y += 5) x.fillRect(0, y, w, 1.8); x.fillStyle = 'rgba(190,255,235,.10)'; x.fillRect(0, (t * 60) % (h + 80) - 60, w, 46); x.fillStyle = '#04110f'; x.fillRect(0, h * .655, w, 4); x.fillStyle = 'rgba(200,255,240,.5)'; x.fillRect(w * .62, 0, 1.6, h);
  }
  await breathe(); const duct = new Bake({ ground: null }), pr = []; for (let i = 0; i <= 150; i++) pr.push([.62 + (i % 2) * .045, i * .24]); duct.add(twin(M.galv, { rust: .45, grime: .6, frost: .5 }), new THREE.LatheGeometry([[.60, .05], [.74, 0], [.74, .06], ...pr].map(v=>new THREE.Vector2(...v)),24,Math.PI/2,Math.PI),DUCT.toArray()); for (let i = 0; i < 9; i++) duct.box(M.rust, X - DUCT.x, .07, .1, (X + DUCT.x) / 2 + .3, DUCT.y + 1.6 + i * 4, DUCT.z); const pipe = duct.into(scene, { cast: false }); pipe.forEach(p => p.material.side = THREE.DoubleSide); const cold = kit.mist(7, [1.2, 4.2, 1.2], { color: '#cfe6ee', k: .5, opacity: .07, size: 1.5, rise: .5 }); cold.position.set(DUCT.x - .9, 3.0, DUCT.z + .8); cold.traverse(c => c.layers.set(2)); scene.add(cold); const dust = kit.mist(5, [7, 3, 5], { color: '#a9bcc4', k: .4, opacity: .035, size: 3.6, rise: .03 }); dust.position.set(1, 0, -1); dust.traverse(c => c.layers.set(2)); scene.add(dust);
  await breathe(); const drip = kit.rain(46, [14, 40, 16], { opacity: .32, length: .22, color: '#a8c8d2' }); drip.position.set(0, -14, 0); drip.layers.set(2); scene.add(drip);
  // someone is looking down from a long way up, with a crack in the lamp
  await breathe(); const eye = new THREE.Group(); eye.position.set(-6.4, 24.4, -8.6); eye.lookAt(1, 2, 2); const disc = new THREE.Mesh(new THREE.CircleGeometry(.16, 24), kit.glow('#eef8ff', 12)); const far = beam(kit, 26, 2.6, '#cfe6f2', .035); far.rotation.x = -Math.PI / 2; eye.add(disc, only(far)); scene.add(eye);
  await breathe(); { const at = inRoom(-.95, .5, 1.25).toArray(), Kd = (w, h, c, k, x, y, z) => scene.add(kit.card(w, h, c, k, [at[0] + x, at[1] + y, at[2] + z], at)); Kd(.7, 2.6, '#f4faff', 3.2, -2.6, 1.2, 1.6); Kd(2.4, .3, '#eaf4ff', 3.0, .4, 2.6, 1.8); Kd(.14, 2.6, '#9fe8d8', 2.4, 2.4, .8, 1.6); }
  await breathe(); const area = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshBasicMaterial({ visible: false })); area.position.set(0, 1.6, -.5); room.add(area); pose(0); let used = null;
  // Loose leaves in the shaft pleat into paper birds as the books close.
  await breathe(); const page=new THREE.BufferGeometry(), corners=new Float32Array(36);
  await breathe(); page.setAttribute('position',new THREE.BufferAttribute(corners,3));
  await breathe(); page.setAttribute('uv',new THREE.Float32BufferAttribute([0,0, .5,0, .5,1, 0,0, .5,1, 0,1, .5,0, 1,0, 1,1, .5,0, 1,1, .5,1],2));
  await breathe(); const paper=paint(256,384,(x,w,h)=>{
    x.fillStyle='#ecd3a9';x.fillRect(0,0,w,h);x.fillStyle='#664b38';
    for(let i=0;i<31;i++)x.fillRect(24,42+i*10,130+r()*72,3);
    x.fillStyle='#8d2f1b';x.fillRect(22,18,80,11);
  });
  await breathe(); const leaves=only(new THREE.InstancedMesh(page,new THREE.MeshStandardMaterial({
    map:paper,side:THREE.DoubleSide,roughness:1,emissiveMap:paper,emissive:'#644834'
  }),59));
  await breathe(); leaves.frustumCulled=false;scene.add(leaves);
  await breathe(); const leaf=new THREE.Object3D();
  function flock(t,f){
    const a=.13+.96*f+.16*Math.sin(t*4)*f,c=Math.cos(a),s=Math.sin(a);
    corners.set([-c,s,-.68,0,0,-.68,0,0,.68,-c,s,-.68,0,0,.68,-c,s,.68,
      0,0,-.68,c,s,-.68,c,s,.68,0,0,-.68,c,s,.68,0,0,.68]);
    page.attributes.position.needsUpdate=true;page.computeVertexNormals();
    for(let i=0;i<leaves.count;i++){
      const q=i*2.4+t*.19,y=(i*.693+t*.47)%13-5;
      leaf.position.set(1+6.15*Math.sin(q),y,-3.85+3.88*Math.cos(q));
      leaf.rotation.set(.42*Math.sin(q*4)+.5,q,.6*Math.cos(q*7));
      leaf.scale.setScalar((.06+.11*(i%5)/4)*(upright?clamp(y+3.7):1));leaf.updateMatrix();
      leaves.setMatrixAt(i,leaf.matrix);
    }
    leaves.instanceMatrix.needsUpdate=true;
  }
  await breathe(); const wide = upright ? V(2.05, 2.9, 9.05) : V(-.35, 2.68, 8.35);
  await breathe(); const centre = upright ? V(1.48, -.22, -2.4) : V(.12, 1.24, -2.6);
  await breathe(); const crt = inRoom(1.80, 1.38, 1.38), inspect = inRoom(1.04, 1.50, 3.45);
  await breathe(); const target = crt.clone().add(upright ? V(.035, -.375, 0) : V(-.36, 0, -.1));
  await breathe(); const camera = { pos: wide.clone(), look: centre.clone(), fov: 40, phoneFov: 81, sway: calm ? 0 : .023 };
  await breathe(); let zoom = 0, reading = false;
  await breathe(); spill.intensity = 11; fill.intensity = 4.8;
  await breathe(); warm.position.set(-3.5,4.3,3.3);warm.intensity=34;
  await breathe(); well.intensity=1.2;
  await breathe(); const rim=new THREE.PointLight('#37cbff',49,7.2,1.7);
  await breathe(); rim.position.set(.4,1.8,-8.3);scene.add(rim);
  await breathe(); dial.material.color.setScalar(.65);
  await breathe(); const rough = () => { ctx.dot.u.uRough.value = .055; ctx.dot.glow=.055; };
  await breathe(); const folded={melt:.125,slabs:[
    [-.2,.26,.055,.29,.27,.33,.115,.3],[.25,.22,.04,.22,.235,.31,.11,.25],
    [.04,.65,-.085,.285,.175,.28,.095,.22],[-.24,.84,-.02,.14,.135,.18,.074,.22],
    [0,.02,.06,.68,.106,.42,.02,1]],
    limbs:[[-.22,.74,.16,.078,-.29,.084,.39,.065],[-.29,.07,.36,.065,-.62,.035,.54,.042]]};
  await breathe(); for(let i=0;i<5;i++)scene.add(kit.card(3.8,.095,'#b3fffa',2.15,
    inRoom(-.9,.24+i*.41,3.48).toArray(),inRoom(-.84,.56,1.6).toArray()));
  await breathe(); const softbox=kit.card(upright?.58:1.18,2.6,'#c8edff',.63,inRoom(1.05,.32,3.26).toArray(),inRoom(-.95,.41,1.25).toArray());
  await breathe(); softbox.rotateZ(.76);scene.add(softbox);
  await breathe(); const canvas=ctx.app.renderer.domElement;
  await breathe(); const point=e=>ctx.pointer.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);
  await breathe(); const keydown=e=>{if(e.key==='Escape')reading=false;};
  await breathe(); let previousAction='';
  return {
    scene, room, lib, state: st, pose, key, cards: false, bed: 'none', exposure: 1.75, bloom: .30,
    camera,
    demo:{
      label:'Pack two weights',object:face,
      focus:{pos:inspect,look:target,fov:34,phoneFov:62},
      start(stage){this.close=open(ctx,stage,st,face);},
      stop(){this.close?.();this.close=null;st.painted=-1;}
    },
    dot: { at: inRoom(-.81, .012, 1.65), size: 1.31, shape: folded, turn: -.22, floor: 0 },
    enter() {
      st.held = -99; st.talk = 0; st.since = 0; rough();
      previousAction=canvas.style.touchAction;canvas.style.touchAction='pan-y';
      canvas.addEventListener('pointerdown',point);window.addEventListener('keydown',keydown);
    },
    leave() {
      ctx.dot.u.uRough.value = 0; reading = false;
      canvas.style.touchAction=previousAction;
      canvas.removeEventListener('pointerdown',point);window.removeEventListener('keydown',keydown);
    },
    click() {
      if (reading) { reading = false; return; }
      const h = ctx.app.hit([face, area]);
      if (h?.object === face) { reading = true; st.since = 0; audio.play('clink', { k: .3 }); }
      else if (h) { st.toggle = st.goal > 3 ? 0 : 6; st.held = ctx.app.t + 4; }
    },
    update(t, dt) {
      // move the pointer across the room and you do the folding; leave it alone and the library gets on with it
      zoom = calm ? +reading : damp(zoom, +reading, 5, dt);
      camera.pos.lerpVectors(wide, inspect, zoom); camera.look.lerpVectors(centre, target, zoom);
      camera.phoneFov=81-14*zoom;
      const p = ctx.pointer;
      if (used !== null && used !== p.x && !reading && !st.test && ctx.app.mode === 'stay') {
        const hit = ctx.app.hit(area);
        if (hit) { st.toggle = null; st.held = t; st.goal = clamp((hit.uv.x - .06) / .88) * 6; }
      }
      used = p.x;
      if (!st.test) {
        if (t < st.held + 3.5) { if (st.toggle != null) st.goal = st.toggle; } else { const k = t % 22; st.goal = k < 3 ? 0 : k < 12 ? (k - 3) / 9 * 6 : k < 18 ? 6 : 6 * (1 - ease(span(k, 18, 21))); }
      }
      st.fold = damp(st.fold, st.goal, 7, dt); pose(st.fold); const n = Math.floor(st.fold + .02); if (n !== st.last) { if (n > st.last) audio.play('clink', { k: .2 + n * .05 }); st.last = n; }
      const swing=Math.sin(Math.PI*st.fold/6);
      flock(calm?0:t,st.fold/6);
      lib.position.x-=1.03*swing;
      lib.position.y+=.25*swing;
      lid.rotation.x=-1.95*(1-ease(span(st.fold,5.91,6)));
      st.since += dt; if (st.since > 11.5) { st.since = 0; st.talk++; } const f = Math.floor(t * 15); if (!st.test && f !== st.painted) { st.painted = f; face.paint(t); }
      const s = calm ? 0 : Math.sin(t * .7) * .020 + Math.sin(t * 1.9) * .006; hang.rotation.z = s; cone.rotation.z = s; const w = calm ? 1 : Math.sin(t * 31) + Math.sin(t * 7.3) > 1.75 ? .82 : 1; bulb.material.color.setRGB(.93, .98, 1).multiplyScalar(18 * w); key.light.intensity = 23 * w; cold.update(t); dust.update(t); drip.update(t * .55); sign.update(t, calm);
    },
    dispose() {
      sign.dispose?.();lib.customDepthMaterial.dispose();paper.dispose();leaves.material.dispose();leaves.dispose();
      for(const m of [instructions,face,stamp,tally,dial]){m.material.map?.dispose();m.material.dispose();}
    }
  };
}
