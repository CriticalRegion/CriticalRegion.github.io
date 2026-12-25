// What thirty years outdoors does to things. Used through the kit: kit.mat, kit.age, kit.wonk, kit.cables, kit.litter.
import * as THREE from 'three';
import { rng } from './maths.js';

const HEAD = /* glsl */`
varying vec3 vAgeP,vAgeN;uniform vec4 uAge;uniform vec4 uAge2;
float ah(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float an(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(mix(ah(i),ah(i+vec3(1,0,0)),f.x),mix(ah(i+vec3(0,1,0)),ah(i+vec3(1,1,0)),f.x),f.y),mix(mix(ah(i+vec3(0,0,1)),ah(i+vec3(1,0,1)),f.x),mix(ah(i+vec3(0,1,1)),ah(i+vec3(1,1,1)),f.x),f.y),f.z);}
float af(vec3 p){return an(p)*.55+an(p*2.3+3.)*.28+an(p*5.1+7.)*.17;}
`;
const BODY = /* glsl */`
{ vec3 p=vAgeP+uAge2.w; float up=vAgeN.y, wall=1.-abs(up);
  float big=af(p*.9), mid=af(p*3.7+11.), fine=af(p*19.);
  float run=af(vec3(p.x*7.,p.y*.42,p.z*7.)+5.)*wall;                       // streaks that run down
  // grime: everywhere a little, streaks on walls, thick on ledges
  float g=uAge.y*clamp(smoothstep(.34,.72,big*.55+run*.75)*.75+smoothstep(.2,.9,up)*mid*.55+.12,0.,1.);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.23,.205,.17),g*.86); roughnessFactor=mix(roughnessFactor,.93,g*.6);
  // rust: patches, eaten from inside, running down
  float r=uAge.x*1.28-.28; float rm=smoothstep(.70-r*.42,.78-r*.42,mid*.62+big*.38+fine*.10)*step(.001,uAge.x), rr=smoothstep(.60,.86,run)*uAge.x*.62, rust=clamp(max(rm,rr),0.,1.);
  vec3 rc=mix(vec3(.095,.032,.012),vec3(.40,.135,.035),fine*.75+mid*.35); diffuseColor.rgb=mix(diffuseColor.rgb,rc,rust*(rm>.5?.94:.7)); roughnessFactor=mix(roughnessFactor,.9,rust); metalnessFactor*=1.-rust*.92;
  float lip=smoothstep(.0,.5,rm)*(1.-smoothstep(.5,1.,rm)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.35,lip*.8);
  // damp: dark tide marks that still shine
  float d=uAge.z*smoothstep(.50,.66,big*.5+run*.62); diffuseColor.rgb*=1.-d*.45; roughnessFactor=mix(roughnessFactor,.22,d*.72);
  // moss sits on ledges and in the wet
  float m=uAge.w*smoothstep(.46,.60,mid*.6+big*.4+up*.18+d*.12); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.062,.020)*(.6+fine),m); roughnessFactor=mix(roughnessFactor,.98,m);
  // frost and soot
  float fr=uAge2.x*smoothstep(.42,.62,mid*.5+fine*.35+up*.22); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.70,.82,.88)*(.7+.5*fine),fr); metalnessFactor*=1.-fr; roughnessFactor=mix(roughnessFactor,.55,fr);
  float so=uAge2.y*smoothstep(.3,.7,big*.7+mid*.3); diffuseColor.rgb*=1.-so*.82; }
#include <normal_fragment_begin>`;

/** Ages a MeshStandardMaterial in place. */
export function ageMaterial(m, o = {}) {
  if (!m.isMeshStandardMaterial || m.userData.aged) return m; m.userData.aged = true;
  const u = { uAge: { value: new THREE.Vector4(o.rust || 0, o.grime || 0, o.damp || 0, o.moss || 0) }, uAge2: { value: new THREE.Vector4(o.frost || 0, o.soot || 0, 0, o.seed || 0) } }; m.userData.age = u; const before = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { before?.call(m, s, r); Object.assign(s.uniforms, u);
    s.vertexShader = 'varying vec3 vAgeP,vAgeN;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vAgeP=position;vAgeN=normalize(mat3(modelMatrix)*normal);
      #ifdef USE_INSTANCING
      vAgeP=(instanceMatrix*vec4(position,1.)).xyz;vAgeN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
      #endif`);
    s.fragmentShader = HEAD + s.fragmentShader.replace('#include <normal_fragment_begin>', BODY); };
  const key = m.customProgramCacheKey?.bind(m); m.customProgramCacheKey = () => 'aged' + (before && before !== THREE.Material.prototype.onBeforeCompile ? key?.() : ''); m.needsUpdate = true; return m;
}
export function ageObject(obj, o = {}) { const done = new Map(); obj.traverse(c => { if (!c.isMesh) return; const f = m => { if (!m.isMeshStandardMaterial || m.transparent || /GLOW|EYE|GLASS/.test(m.name)) return m; if (!done.has(m)) { const k = m.clone(); k.userData = { ...m.userData, aged: false }; if (m.userData.aged) { k.onBeforeCompile = THREE.Material.prototype.onBeforeCompile; } done.set(m, ageMaterial(k, { seed: done.size * 3.7, ...o })); } return done.get(m); }; c.material = Array.isArray(c.material) ? c.material.map(f) : f(c.material); }); return obj; }

/** Knock something out of true. k = 1 is a degree or two and a centimetre. */
export function wonk(obj, k = 1, seed = 1) { const r = rng(seed * 97 + 3), q = () => (r() - .5) * 2; const one = (c, a) => { c.rotation.x += q() * .012 * a; c.rotation.y += q() * .020 * a; c.rotation.z += q() * .022 * a; c.position.x += q() * .010 * a; c.position.z += q() * .010 * a; }; one(obj, k * .6); obj.children.forEach(c => one(c, k)); return obj; }

/** A sagging bundle of cables, no two alike, between two points. */
export function cables(kit, from, to, n = 5, o = {}) {
  const r = rng(o.seed || 7), A = new THREE.Vector3(...(from.isVector3 ? from.toArray() : from)), B = new THREE.Vector3(...(to.isVector3 ? to.toArray() : to)), L = A.distanceTo(B), g = new THREE.Group(), C = o.colors || ['#0d0e0f', '#14110e', '#1a1c1e', '#3a1410', '#10222a'];
  for (let i = 0; i < n; i++) { const sag = (o.sag ?? .12) * L * (.45 + r() * 1.1), s = o.spread ?? .12, a = A.clone().add(new THREE.Vector3((r() - .5) * s, (r() - .5) * s, (r() - .5) * s)), b = B.clone().add(new THREE.Vector3((r() - .5) * s, (r() - .5) * s, (r() - .5) * s)), P = []; for (let k = 0; k <= 10; k++) { const t = k / 10, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); p.x += Math.sin(t * 9 + i) * .012 * L * r(); P.push(p); } const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 28, (o.radius ?? .012) * (.6 + r() * 1.1), 6), kit.mat('rubber', { color: C[r() * C.length | 0] })); m.castShadow = o.shadow ?? false; g.add(m); }
  return g;
}

/** What has blown in: wet paper, crushed cans, bolts, leaves. Lies on y = 0, centred. */
export function litter(kit, w = 4, d = 4, n = 40, o = {}) {
  const r = rng(o.seed || 21), g = new THREE.Group(), M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), keep = o.keep || (() => true);
  const paper = new THREE.PlaneGeometry(.21, .29, 4, 5); { const p = paper.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 21) * .012 + Math.pow(Math.abs(p.getY(i)) * 5, 3) * .010); paper.rotateX(-Math.PI / 2); paper.computeVertexNormals(); }
  const kinds = [[paper, kit.mat('plaster', { color: '#8c8474', side: THREE.DoubleSide, grime: .9, damp: .8 }), .42, .006], [new THREE.CylinderGeometry(.033, .031, .115, 10).rotateZ(Math.PI / 2), kit.mat('metal', { color: '#7d5b52', rust: .7 }), .16, .032], [new THREE.CylinderGeometry(.011, .011, .035, 6).rotateZ(Math.PI / 2), kit.mat('rust'), .22, .011], [new THREE.TetrahedronGeometry(.035), kit.mat('concrete', { color: '#5c5a55' }), .20, .016]];
  for (const [geo, mat, share, y] of kinds) { const c = Math.max(1, Math.round(n * share)), m = new THREE.InstancedMesh(geo, mat, c); for (let i = 0; i < c; i++) { let x, z, t = 0; do { x = (r() - .5) * w; z = (r() - .5) * d; } while (!keep(x, z) && ++t < 12); E.set((r() - .5) * .2, r() * 6.28, (r() - .5) * .2); S.setScalar(.7 + r() * .7); M.compose(P.set(x, y, z), Q.setFromEuler(E), S); m.setMatrixAt(i, M); } m.receiveShadow = true; g.add(m); }
  return g;
}
