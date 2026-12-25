// The hoarding with the name on it: an old advertisement (js/world/adverts.js) that has been up there for years.
//   const b = buildBillboard(ctx, { w: 26, h: 11 });   centred on its own origin, facing +z.   await b.ready before reading where the dot is
//   b.group  b.update(t, dt)  b.dotPosition (Vector3, in the group's space)  b.dotRadius  b.setWhole(0..1, how much of the dot and its outline is there, from the middle outwards)  b.power (0..1, the floodlights)
//   b.strike (null, or five numbers 0..1, one for each floodlight)  b.dispose()
//   usePoster('soda') reprints every hoarding there is. ?poster=soda does the same from the address bar
// Six by two sheets of paper, pasted up by hand and never quite lined up. Rain has got behind them. Under the torn parts there is the advertisement
// before this one, and under that the tin. Once the dot has gone the i is simply bare: nothing
// round is left where it was.
import * as THREE from 'three';
import { rng } from '../engine/maths.js';
import { ADVERTS, loadAdvert, printAdvert } from './adverts.js';

export const POSTER_NAMES = Object.keys(ADVERTS);
const UNDER = { polish: 'bout', soda: 'matinee', bout: 'soda', modern: 'travel', travel: 'polish', matinee: 'soda' }, live = new Set();
const known = k => POSTER_NAMES.includes(k) && k; let current = known(new URLSearchParams(location.search).get('poster')); try { current ||= known(localStorage.getItem('poster')); } catch { } current ||= 'polish';
export const posterNow = () => current;
export async function usePoster(k) { if (!known(k)) return current; current = k; try { localStorage.setItem('poster', k); } catch { } await Promise.all([...live].map(b => b.reprint())); return current; }

const COLS = 6, ROWS = 2;
const FRAG = /* glsl */`
uniform sampler2D tAd,tOld,tDot;uniform vec2 uSize;uniform vec3 uDot;uniform float uReach,uT,uWhole,uLamp[5];varying vec2 vBU;
float bh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float bn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(bh(i),bh(i+vec2(1,0)),f.x),mix(bh(i+vec2(0,1)),bh(i+vec2(1,1)),f.x),f.y);}
float bf(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*bn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.1;a*=.5;}return s;}
vec4 bill(vec2 u,out float H,out float wet){
  vec2 p=u*uSize,g=u*vec2(${COLS}.,${ROWS}.),id=floor(g),f=fract(g);float k=bh(id+3.),k2=bh(id+17.);
  vec2 off=vec2(k-.5,k2-.5)*vec2(.0026,.0095);                                              // nobody lined the sheets up
  float seam=min(min(f.x,1.-f.x)*uSize.x/${COLS}.,min(f.y,1.-f.y)*uSize.y/${ROWS}.),edge=min(min(u.x,1.-u.x)*uSize.x,min(u.y,1.-u.y)*uSize.y);
  float big=bf(p*.34+k*2.),mid=bf(p*1.25+9.),fine=bf(p*6.),grain=bn(p*90.),run=bf(vec2(p.x*2.3,p.y*.16)+4.);
  float keep=smoothstep(.10,.21,u.y)*smoothstep(.92,.80,u.y)*smoothstep(.02,.09,u.x)*smoothstep(.985,.92,u.x);  // people still mend the part with the name on
  float T=big*.52+mid*.34+fine*.10+.22*exp(-edge*1.5)+.13*exp(-seam*5.)*step(.35,k2)-keep*.20+.15*exp(-length((u-vec2(.985,.03))*vec2(3.2,2.)*2.2))+.17*exp(-length((u-vec2(.02,.98))*vec2(5.,2.4)*1.6));
  float t1=smoothstep(.585,.597,T),rim=smoothstep(.548,.585,T)*(1.-t1),t2=smoothstep(.665,.676,T),rim2=smoothstep(.645,.665,T)*(1.-t2);
  // the paper on top
  vec3 c=mix(vec3(.60,.525,.385),vec3(.735,.675,.545),bf(p*.8+k*9.))*(.84+.24*k);c*=.92+.12*grain;
  c=mix(c,vec3(.33,.20,.095),smoothstep(.56,.80,bf(p*2.6+21.))*.42);                          // damp has turned it brown
  float tide=bf(p*.6+40.);c*=1.-.30*exp(-pow((tide-.50)*60.,2.))-.18*exp(-pow((tide-.54)*90.,2.));
  float crease=pow(1.-abs(bn(vec2(p.x*.8+bn(p*.7)*2.,p.y*1.7))*2.-1.),26.)+pow(1.-abs(bn(p*vec2(2.1,.5)+bn(p)*1.5+8.)*2.-1.),30.);c*=1.-.13*crease;
  // what is printed on it. The sun has taken the reds first, damp shows through, and it has rubbed off along the creases
  vec2 at=u+off+vec2(0.,.0006*sin(p.x*3.));vec3 ad=texture2D(tAd,at).rgb;vec2 dq=(at-uDot.xy)*uSize/(uReach*2.);float dl=log2(max(1.,length(fwidth(dq))*float(textureSize(tDot,0).x)*.7));ad=mix(ad,textureLod(tDot,dq+.5,dl).rgb,1.-smoothstep(uWhole*.47-.03,uWhole*.47,length(dq)));
  float sun=clamp(.30+.55*bf(p*.21+70.)-.22*keep+.16*(k-.5),0.,1.),lum=dot(ad,vec3(.30,.59,.11));ad=mix(ad,lum*vec3(1.04,1.,.86),sun*.42);ad=mix(ad,vec3(.70,.64,.50),sun*.20);
  vec3 paper=c;c=ad*clamp(paper/vec3(.66,.60,.46),0.,1.35);
  float bare=smoothstep(.60,.72,bf(p*3.1+60.))*.62+smoothstep(.58,.82,fine)*.16+crease*.38*smoothstep(.40,.62,mid);c=mix(c,paper*1.06,clamp(bare*(1.-.45*keep),0.,.9));
  c=mix(c,vec3(.80,.77,.70),rim*.9*(.7+.5*grain));
  // the one before it
  vec3 o=texture2D(tOld,u*vec2(1.,1.)+vec2(.01,-.02)).rgb*(.55+.5*mid);o=mix(o,vec3(.24,.17,.10),.35+.3*fine);o=mix(o,vec3(.62,.58,.50),rim2*.8);
  // the tin behind everything
  float rib=sin(p.x*7.);vec3 m=mix(vec3(.17,.185,.19),vec3(.29,.105,.032),smoothstep(.35,.62,mid*.6+run*.5))*(.55+.35*rib+.3*fine);
  c=mix(c,o,t1);c=mix(c,m,t2);
  float drip=smoothstep(.50,.74,run)*smoothstep(1.,.35,u.y);c*=1.-.50*drip*(1.-.5*t2)*(1.-.45*keep);c=mix(c,vec3(.26,.10,.035)*(.6+fine),smoothstep(.60,.80,bf(vec2(p.x*3.4+3.,p.y*.10)))*smoothstep(.55,1.,u.y)*.7);
  H=(1.-t1)*.5+(1.-t2)*.4+rim*.35+crease*.22+fine*.10+t2*rib*.25;wet=smoothstep(.45,.7,run)*.8;return vec4(c,1.);}`;

export function buildBillboard(ctx, o = {}) {
  const { kit } = ctx, w = o.w || 26, h = o.h || 11, group = new THREE.Group(), dotPosition = new THREE.Vector3(), r = rng(77);
  const W = ctx.phone ? 2048 : 4096, H = Math.round(W * h / w), sheetOf = (a, b) => { const c = document.createElement('canvas'); c.width = a; c.height = b; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const tAd = sheetOf(W, H), tOld = sheetOf(2048, Math.round(2048 * h / w)), tDot = sheetOf(ctx.phone ? 512 : 1024, ctx.phone ? 512 : 1024), S = tDot.image.width; tAd.anisotropy = 16; tDot.wrapS = tDot.wrapT = THREE.ClampToEdgeWrapping;
  const u = { tAd: { value: tAd }, tOld: { value: tOld }, tDot: { value: tDot }, uReach: { value: 1 }, uSize: { value: new THREE.Vector2(w, h) }, uDot: { value: new THREE.Vector3(.2, .6, .1) }, uT: { value: 0 }, uWhole: { value: 0 }, uLamp: { value: [1, .9, 0, .8, .02] } };
  // Print it once with the dot, keep that square, then print only that square again without it. Putting the dot back is then free
  const print = key => {
    const cv = tAd.image, d = printAdvert(cv, key, true), R = d.reach / .86, q = tDot.image.getContext('2d'), x = cv.getContext('2d'); q.clearRect(0, 0, S, S); q.drawImage(cv, d.x - R, d.y - R, R * 2, R * 2, 0, 0, S, S);
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.beginPath(); x.rect(Math.floor(d.x - R), Math.floor(d.y - R), Math.ceil(R * 2) + 1, Math.ceil(R * 2) + 1); x.clip(); printAdvert(cv, key, false); x.restore();
    u.uDot.value.set(d.x / W, 1 - d.y / H, d.r / W * w); u.uReach.value = R / W * w; dotPosition.set((d.x / W - .5) * w, (.5 - d.y / H) * h, .02); api.dotRadius = d.r / W * w; tAd.needsUpdate = tDot.needsUpdate = true;
  };
  const api = { group, dotPosition, dotRadius: .3, power: 1, strike: null, setWhole(v) { u.uWhole.value = +v; }, async reprint() { const key = current, old = UNDER[key]; await Promise.all([loadAdvert(key), loadAdvert(old)]); if (gone) return; print(key); printAdvert(tOld.image, old, false); tOld.needsUpdate = true; } }; let gone = false;
  const patch = m => { m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = 'varying vec2 vBU;attribute vec2 billUv;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBU=billUv;'); s.fragmentShader = FRAG + '\n' + s.fragmentShader.replace('#include <map_fragment>', `float bH,bW;vec4 bC=bill(vBU,bH,bW);if(!gl_FrontFacing)bC.rgb=vec3(.42,.39,.32)*(.7+.4*bf(vBU*uSize*2.));diffuseColor=bC;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.86,.30,bW);').replace('#include <normal_fragment_maps>', `{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),R1=cross(sy,normal),R2=cross(normal,sx);float dt=dot(sx,R1);vec2 dh=vec2(dFdx(bH),dFdy(bH))*.05;normal=normalize(abs(dt)*normal-sign(dt)*(dh.x*R1+dh.y*R2));}`).replace('#include <emissivemap_fragment>', `{vec3 L=vec3(0.);for(int i=0;i<5;i++){vec2 q=(vBU-vec2(.1+.2*float(i),-.10))*uSize;float d=length(q);vec2 n=q/d;float cone=pow(max(n.y,0.),5.);L+=vec3(1.,.86,.62)*uLamp[i]*cone*uSize.y*uSize.y*.95/(d*d+uSize.y*1.4);}totalEmissiveRadiance+=diffuseColor.rgb*(L*.52+vec3(.020,.034,.042));}`); }; m.customProgramCacheKey = () => 'billboard'; return m; };
  const mat = patch(new THREE.MeshStandardMaterial({ roughness: .85, metalness: 0 })), flapMat = patch(new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide }));
  const sheet = new THREE.PlaneGeometry(w, h, 60, 24), P = sheet.attributes.position; for (let i = 0; i < P.count; i++) { const X = P.getX(i), Y = P.getY(i); P.setZ(i, Math.sin(X * .9) * .03 + Math.sin(X * 2.3 + Y * 1.7) * .018 - Math.max(0, X / w - .3) ** 2 * h * .5); } sheet.setAttribute('billUv', sheet.attributes.uv.clone()); sheet.computeVertexNormals(); const main = new THREE.Mesh(sheet, mat); main.receiveShadow = true; main.name = 'poster'; group.add(main);
  // loose paper: corners and strips that have let go and move in the wind. Each keeps the piece of the picture it was torn from
  const flaps = []; for (const [cx, cy, fw, fh, bend, ang] of [[.955, .985, 2.6, 3.1, 2.3, .34], [.052, .80, 1.5, 2.4, 1.7, -.22], [.63, .985, 1.9, 2.0, 1.9, .12], [.335, .985, 1.1, 1.7, 1.4, -.10], [.80, .22, 1.5, 1.6, 1.8, .16], [.235, .125, 1.5, 1.2, 1.6, -.14], [.455, .13, .8, 1.3, 1.2, .05]]) {
    const g = new THREE.PlaneGeometry(1, 1, 5, 14).translate(0, .5, 0), s = Math.min(w / 26, h / 11), p = g.attributes.position, uv = new Float32Array(p.count * 2), rest = new Float32Array(p.count * 3), ca = Math.cos(ang), sa = Math.sin(ang); for (let i = 0; i < p.count; i++) { const v = p.getY(i), a = p.getX(i) * (1 - v * .55) * fw * s + Math.sin(v * 9) * .05 * s, b = -v * fh * s; rest.set([a, b, v], i * 3); const X = a * ca - b * sa, Y = a * sa + b * ca; uv[i * 2] = cx + X / w; uv[i * 2 + 1] = Math.min(.99, Math.max(.01, cy + Y / h)); } g.setAttribute('billUv', new THREE.BufferAttribute(uv, 2)); const m = new THREE.Mesh(g, flapMat); m.position.set((cx - .5) * w, (cy - .5) * h, .05); m.rotation.z = ang; group.add(m); flaps.push({ m, rest, bend, fh: fh * s, k: r() * 9 }); }
  // the frame: heavy, rusted, buckled at one end, mended with whatever there was
  const steel = kit.mat('metal', { color: '#2c3032', rust: .85, grime: .7, seed: 4 }), fr = new THREE.Group(); group.add(fr); const bar = (W1, H1, D1, X, Y, Z, rz = 0, rx = 0) => { const b = kit.box(W1, H1, D1, steel, X, Y, Z); b.rotation.set(rx, 0, rz); fr.add(b); return b; }, t = h * .022;
  bar(w * .72, t * 1.5, t * 2, -w * .14, h / 2 + t * .5, -t * .6); bar(w * .30, t * 1.5, t * 2, w * .36, h / 2 - h * .010, -t * 1.6, -.030); bar(w + t * 2, t * 1.7, t * 2.4, 0, -h / 2 - t * .6, -t * .6, .002); bar(t * 1.5, h + t * 2, t * 2, -w / 2 - t * .5, 0, -t * .6, .003); bar(t * 1.5, h + t * 2, t * 2, w / 2 + t * .4, 0, -t * 1.9, -.012, -.05);
  for (let i = 0; i < 9; i++) { bar(t, h * 1.02, t, (i / 8 - .5) * w * .97, 0, -h * .10, (r() - .5) * .02); if (i < 8) bar(t * .7, h * 1.06, t * .7, ((i + .5) / 8 - .5) * w * .97, 0, -h * .11, (i % 2 ? 1 : -1) * .30); } for (let i = 0; i < 4; i++) bar(w, t * .9, t, 0, (i / 3 - .5) * h * .94, -h * .085, (r() - .5) * .004);
  const deck = bar(w * 1.02, t * .5, h * .11, 0, -h * .605, h * .055, .004); for (let i = 0; i < 14; i++) if (![5, 6].includes(i)) bar(t * .35, h * .085, t * .35, (i / 13 - .5) * w, -h * .565, h * .105, i === 7 ? .5 : (r() - .5) * .06); bar(w * .36, t * .35, t * .35, -w * .32, -h * .525, h * .105, .004); bar(w * .44, t * .35, t * .35, w * .29, -h * .528, h * .105, -.012);
  const patchP = kit.box(w * .085, h * .19, .03, kit.mat('wood', { color: '#8a6c48', damp: .5 }), w * .43, -h * .33, .06); patchP.rotation.z = .05; fr.add(patchP); for (const X of [-.035, .035]) for (const Y of [-.08, .08]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .03, 6).rotateX(Math.PI / 2), kit.mat('rust')); s.position.set(w * (.43 + X), h * (-.33 + Y), .085); fr.add(s); }
  // five floodlights: two good, one tired, one stuttering, one dead with its glass gone
  const lamps = []; for (let i = 0; i < 5; i++) { const X = (.1 + .2 * i - .5) * w, g = new THREE.Group(); g.position.set(X, -h * .60, h * .10); g.add(kit.box(t * .5, t * .5, h * .10, steel, 0, 0, h * .03)); const head = new THREE.Group(); head.position.set(0, 0, h * .085); head.rotation.set(-.62, 0, i === 4 ? .7 : (r() - .5) * .14); if (i === 4) head.rotation.x = .7; head.add(kit.box(h * .075, h * .032, h * .050, steel)); const gl = new THREE.Mesh(new THREE.PlaneGeometry(h * .066, h * .040), kit.glow('#ffdfa6', 1)); gl.rotation.x = -Math.PI / 2; gl.position.y = h * .0165; head.add(gl); g.add(head); fr.add(g); lamps.push(gl.material); }
  fr.add(kit.cables([-w * .5, -h * .62, h * .06], [w * .5, -h * .62, h * .04], 4, { sag: .035, radius: t * .16, spread: t * 2 })); fr.add(kit.cables([w * .30, -h * .60, 0], [w * .37, h * .5, -t * 2], 2, { sag: .06, radius: t * .14 }));
  const L = u.uLamp.value; api.update = time => { u.uT.value = time; const c = time % 11, bad = c > 6 && c < 8.2; const K = [1, .92, .50 + .05 * Math.sin(time * 31), ctx.calm ? .7 : bad ? (Math.sin(time * 14) + Math.sin(time * 5.7) > 0 ? .9 : .06) : c > 8.2 && c < 9.6 ? .03 : .82, 0]; for (let i = 0; i < 5; i++) { L[i] = K[i] * api.power * (api.strike?.[i] ?? 1); lamps[i].color.set('#ffdfa6').multiplyScalar(.02 + L[i] * 9); }
    for (const f of flaps) { const p = f.m.geometry.attributes.position, gust = .55 + .45 * Math.sin(time * .7 + f.k) * Math.sin(time * .31 + f.k * 2); for (let i = 0; i < p.count; i++) { const v = f.rest[i * 3 + 2], a = f.bend * v * (.75 + .35 * gust) + (ctx.calm ? 0 : Math.sin(time * 5.2 + f.k + v * 4) * .10 * v * gust), l = f.fh * v; p.setXYZ(i, f.rest[i * 3], -l * Math.cos(a * .55), l * Math.sin(a * .55) + .01); } p.needsUpdate = true; f.m.geometry.computeVertexNormals(); } };
  api.dispose = () => { gone = true; live.delete(api); tAd.dispose(); tDot.dispose(); tOld.dispose(); mat.dispose(); flapMat.dispose(); group.traverse(c => c.geometry?.dispose()); };
  live.add(api); api.ready = api.reprint(); api.update(0); return api;
}
