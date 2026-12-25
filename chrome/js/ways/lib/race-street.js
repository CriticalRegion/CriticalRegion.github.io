// The pavement at the foot of the wall, for js/ways/race.js, and the hole that Dot follows the crack into.
// Laid out like the wall: x across, y out from the wall, z up. uShift says how far down it still is.
import * as T from 'three';
import { COMMON, Mason } from './race-wall.js';
import { lerp, rng } from '../../engine/maths.js';

export const HOLE = { x: 0, y: .86 };
const SW = .92, SD = .62;

export function street(ctx, wall, o) {
  const r = rng(12), M = new Mason(), hole = o.x, group = new T.Group(), trash = [];
  const tones = ['#6f6c66', '#7b776d', '#66645f', '#827a6c'];
  for (let i = -12; i <= 12; i++) for (let j = 0; j < 7; j++) M.box(SW - .014, SD - .014, .13, (i + .5) * SW, .06 + (j + .5) * SD, -.065 + (r() - .5) * .014, tones[r() * 4 | 0], 0, .012, (r() - .5) * .012, (r() - .5) * .012);
  for (let i = -8; i < 8; i++) M.box(1.38, .17, .26, (i + .5) * 1.4, .06 + 7 * SD + .10, -.10, '#8b867b', 0, .03);
  M.box(24, .30, .05, 0, 4.72, -.20, '#3a3b3b', 0, .01);
  for (let i = -5; i < 6; i++) M.box(2.2, 6.4, .06, i * 2.21, 8.05, -.245 + (r() - .5) * .008, r() < .3 ? '#343638' : '#262a2d', 0, .004);
  for (const y of [5.12, 5.30]) M.box(24, .10, .012, 0, y, -.205, '#b98a24', 0, .003);
  for (let i = -5; i < 6; i++) M.box(1.5, .11, .012, i * 2.6, 10.6, -.205, '#aaa89e', 0, .003);
  { const x = 1.9, y = 4.88; M.box(.52, .34, .04, x, y, -.185, '#2f3233', 1, .01); for (let i = 0; i < 6; i++) M.box(.05, .28, .02, x - .20 + i * .08, y, -.165, '#0b0c0d', 3, .004); }
  M.add(new T.CylinderGeometry(.31, .31, .03, 32), -2.7, 2.6, .0, '#41423f', 1, Math.PI / 2); for (let i = 0; i < 5; i++) M.box(.5, .028, .012, -2.7, 2.6 - .2 + i * .1, .018, '#2a2b29', 1, .003);
  // a lamp post each side, a bin, crates, a fallen bicycle rack
  for (const x of [-4.6, 5.4]) { M.rod(.055, 5.2, x, 4.2, 2.6, '#39423f', 1, 'y'); const g = new T.CylinderGeometry(.045, .07, 5.2, 14); M.add(g, x, 4.2, 2.6, '#39423f', 1, Math.PI / 2); M.box(.16, 1.1, .09, x, 4.75, 5.22, '#39423f', 1, .02); M.box(.13, .5, .03, x, 5.05, 5.165, [9, 5.2, 2.2], 2, .01); }
  M.add(new T.CylinderGeometry(.24, .21, .82, 20), 2.6, .5, .41, '#2e4a3f', 1, Math.PI / 2); M.add(new T.CylinderGeometry(.27, .27, .06, 20), 2.6, .5, .84, '#22312c', 1, Math.PI / 2);
  for (const [x, y, a, h] of [[-2.2, .45, .2, .34], [-2.05, .48, .5, 1.02], [-2.85, .5, -.1, .34]]) { for (const q of [-1, 1]) { M.box(.52, .022, .30, x, y + q * .19, h - .16, '#7a5a38', 0, .005, 0, 0, a); M.box(.022, .38, .30, x + q * .25, y, h - .16, '#6d5032', 0, .005, 0, 0, a); } }
  const g = M.done(); trash.push(g);
  const U = { ...wall.U, uShift: o.shift, uLamp: { value: 0 }, uBlow: { value: 0 }, uHole: { value: new T.Vector2(hole, HOLE.y) } };
  // slabs near the hole lift, tip outwards, and the ones over it drop in
  const m = new T.ShaderMaterial({ uniforms: U, defines: { GROUND: 1 }, vertexShader: `attribute vec3 aCol;attribute float aKind;uniform float uShift,uBlow;uniform vec2 uHole;varying vec3 vN,vC,vP,vW;varying float vK;flat varying vec2 vS;
    void main(){vec3 p=position,n=normal;if(p.y<4.4&&p.z<.02&&p.z>-.16){vec2 S=vec2(${SW},${SD}),c=(floor((p.xy-vec2(0.,.06))/S)+.5)*S+vec2(0.,.06),e=c-uHole;float L=length(e*vec2(1.,1.15)),h=fract(sin(dot(c,vec2(12.9,78.2)))*43758.5);vec2 dir=e/max(L,.05);
        float up=uBlow*(.20+.24*h)*exp(-pow((L-1.15)*1.25,2.)),tip=uBlow*(.55+.35*h)*exp(-pow((L-1.05)*1.5,2.)),drop=uBlow*smoothstep(.78,.60,L);vec2 q=p.xy-c;float along=dot(q,dir);p.xy+=dir*(uBlow*.22*exp(-L*.9));p.z+=up-along*tip*-1.*-1.-drop*(1.8+h);p.xy-=dir*along*(1.-cos(tip));n=normalize(n+vec3(dir*tip*.9,0.)*n.z);}
      p.z-=uShift;vS=vec2(0.);vP=p;vN=n;vC=aCol;vK=aKind;vW=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`, fragmentShader: COMMON + wall.solid.fragmentShader.slice(COMMON.length) }); trash.push(m);
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; group.add(mesh);
  // the hole: torn earth and pipes, with something burning a long way down
  const N = 40, R = 9, P = [], idx = [], q = rng(31), jag = Array.from({ length: N }, () => .78 + q() * .44); for (let j = 0; j <= R; j++) for (let i = 0; i < N; i++) { const a = i / N * 6.2832, k = j === 0 ? 2.1 : lerp(1, .55, j / R) * (1 + (q() - .5) * .20) * jag[i]; P.push(hole + Math.cos(a) * .74 * k, HOLE.y + Math.sin(a) * .50 * k, j === 0 ? -.135 : -.14 - Math.pow((j - 1) / (R - 1), 1.3) * 3.4); if (j < R) { const n = (i + 1) % N, b = j * N; idx.push(b + i, b + n, b + N + i, b + n, b + N + n, b + N + i); } }
  const pit = new T.BufferGeometry(); pit.setAttribute('position', new T.Float32BufferAttribute(P, 3)); pit.setIndex(idx); trash.push(pit);
  const pm = new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide, vertexShader: `uniform float uShift;varying vec3 vP,vW,vL;void main(){vec3 p=position;vL=p;p.z-=uShift;vP=p;vW=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `${COMMON}varying vec3 vL;void main(){vec3 n=toWall(normalize(cross(dFdx(vW),dFdy(vW)))),v=normalize(toWall(cameraPosition-vW));if(dot(n,v)<0.)n=-n;vec4 A=texture2D(uNoise,vL.xz*.8+vL.y*.6),B=texture2D(uNoise,vL.yz*2.9+vL.x*2.);n=normalize(n+(vec3(A.r,B.g,A.b)-.5)*1.4);float dep=clamp(-vL.z/3.4,0.,1.);vec3 c=mix(vec3(.16,.13,.10),vec3(.10,.065,.045),smoothstep(.1,.3,dep))*(.3+A.g+.6*B.r);vec3 L=vec3(.03,.05,.06)*(1.-dep)+vec3(1.,.36,.09)*(.05+1.5*dep*dep)*(.4+.6*max(-n.z+.4,0.))+lights(vP,n);c*=L*shade(vP);c+=vec3(1.,.30,.05)*smoothstep(.86,1.,dep)*1.2*B.b;gl_FragColor=vec4(c,1.);}` }); trash.push(pm);
  const pitMesh = new T.Mesh(pit, pm); pitMesh.frustumCulled = false; group.add(pitMesh); wall.group.add(group);
  return { group, U, dispose() { group.removeFromParent(); trash.forEach(t => t.dispose()); } };
}

/** Where it starts: a black line that tears across the roof, under Dot, and through the parapet. */
export function deck(wall, x0) {
  const r = rng(8), n = 90, P = [], Q = [], idx = [], at = [[.62, -3.3], [.34, -2.35], [.42, -1.75], [.10, -1.05], [.16, -.62], [x0 + .04, -.24], [x0 - .02, -.02], [x0, .10]];
  for (let i = 0; i <= n; i++) { const k = i / n * (at.length - 1), a = Math.min(k | 0, at.length - 2), f = k - a, w = (.010 + .030 * i / n) * (.6 + r() * .9), x = lerp(at[a][0], at[a + 1][0], f) + (r() - .5) * .055, y = lerp(at[a][1], at[a + 1][1], f), lip = y > -.24 ? .052 : .009; for (const q of [-3.4, -1, 1, 3.4]) { P.push(x + q * w, y, lip + (Math.abs(q) < 2 ? .003 : 0)); Q.push(q, i / n, r()); } if (i < n) for (let j = 0; j < 3; j++) { const b = i * 4 + j; idx.push(b, b + 1, b + 4, b + 4, b + 1, b + 5); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aQ', new T.Float32BufferAttribute(Q, 3)); g.setIndex(idx);
  const u = { uGo: { value: 0 }, uFade: { value: 1 } }, m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'attribute vec3 aQ;varying vec3 q;void main(){q=aQ;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 q;uniform float uGo,uFade;void main(){float b=uGo-q.y;if(b<0.)discard;float open=smoothstep(0.,.10,b),x=abs(q.x)/max(open,.05);float core=1.-smoothstep(.75,1.05,x),lip=smoothstep(.8,1.2,x)*(1.-smoothstep(1.3,3.2,x)),hot=exp(-b*9.);vec3 c=vec3(1.,.36,.08)*(.02+6.*hot)*core+vec3(.34,.33,.31)*lip*(.25+.75*q.z)*.35+vec3(1.,.4,.1)*lip*hot*2.;gl_FragColor=vec4(c,max(core,lip*.8)*uFade);}' }));
  m.frustumCulled = false; m.renderOrder = 4; m.visible = false; wall.group.add(m); return { mesh: m, u, dispose() { g.dispose(); m.material.dispose(); } };
}
