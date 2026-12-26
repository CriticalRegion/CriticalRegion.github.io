// Neon: letters drawn as one unbroken stroke, bent out of real glass, with the gas that lights behind Dot.
import * as T from 'three';
import { clamp, lerp } from '../../engine/maths.js';

export const R = .14, BORE = .124, FULL = .158;                                   // the outside of the glass, its bore, and Dot: a shade fatter than the glass, so that it is never lost inside it

/* Letters as single strokes. x-height 1, capitals 2. Each starts and ends low, so that one runs into the next. [points], width, extra strokes */
const L = {
  S: [[[0, .06], [.62, .62], [1.10, 1.45], [1.06, 1.92], [.74, 2.06], [.42, 1.84], [.46, 1.42], [.84, 1.02], [1.06, .58], [.84, .10], [.42, .0], [.10, .20], [.22, .42], [.70, .30], [1.36, .06]], 1.42],
  C: [[[1.12, 1.52], [1.10, 1.88], [.76, 2.06], [.34, 1.78], [.12, 1.08], [.26, .32], [.68, .0], [1.12, .10], [1.44, .34]], 1.44],
  Z: [[[.06, 1.82], [.34, 2.0], [.80, 1.92], [1.20, 1.98], [1.02, 1.52], [.40, .56], [.12, .08], [.46, .06], [.86, .02], [1.36, .10]], 1.40],
  O: [[[0, .0], [.60, -.02], [1.16, .20], [1.48, .86], [1.34, 1.66], [.82, 2.06], [.28, 1.72], [.10, .98], [.30, .24], [.86, -.04], [1.5, .0], [1.86, .06]], 1.86],
  a: [[[0, .06], [.42, .66], [.84, .92], [.62, 1.02], [.26, .84], [.12, .42], [.34, .02], [.70, .18], [.92, .80], [.98, .84], [.98, .34], [1.12, .02], [1.36, .10]], 1.36],
  n: [[[0, .06], [.20, .62], [.36, .98], [.46, .84], [.44, .30], [.46, .02], [.54, .32], [.78, .92], [1.02, .92], [1.08, .46], [1.16, .06], [1.44, .10]], 1.44],
  m: [[[0, .06], [.20, .62], [.36, .98], [.46, .84], [.44, .30], [.46, .02], [.54, .32], [.76, .94], [.96, .90], [.98, .40], [.99, .02], [1.07, .32], [1.29, .94], [1.50, .90], [1.54, .44], [1.62, .06], [1.90, .10]], 1.90],
  d: [[[0, .06], [.42, .66], [.84, .92], [.62, 1.02], [.26, .84], [.12, .42], [.34, .02], [.72, .22], [.96, 1.0], [1.10, 1.84], [1.22, 2.0], [1.22, 1.6], [1.06, .8], [1.10, .16], [1.28, .0], [1.54, .10]], 1.54],
  h: [[[0, .06], [.36, .82], [.60, 1.72], [.52, 2.04], [.36, 1.80], [.32, .90], [.32, .03], [.42, .42], [.70, .94], [.94, .90], [1.0, .44], [1.08, .06], [1.36, .10]], 1.36],
  e: [[[0, .06], [.46, .32], [.78, .70], [.62, 1.0], [.30, .86], [.18, .42], [.42, .02], [.78, .02], [1.10, .16]], 1.10],
  f: [[[0, .06], [.36, .82], [.62, 1.70], [.52, 2.04], [.36, 1.76], [.34, .60], [.34, -.56], [.46, -.94], [.62, -.62], [.52, -.04], [.76, .06], [1.10, .20]], 1.10],
  t: [[[0, .06], [.30, .80], [.46, 1.56], [.50, 1.60], [.46, 1.0], [.46, .30], [.62, .0], [.94, .10]], .94, [[[.10, 1.12], [.46, 1.10], [.86, 1.18]]]],
  c: [[[0, .06], [.42, .62], [.76, .80], [.64, 1.02], [.30, .90], [.12, .44], [.36, .02], [.72, .04], [1.04, .16]], 1.04],
  p: [[[0, .06], [.22, .64], [.36, .92], [.38, .30], [.34, -.60], [.42, -.92], [.52, -.60], [.50, .20], [.62, .82], [.94, .98], [1.16, .60], [1.0, .12], [.72, .02], [.86, -.06], [1.20, -.04], [1.50, .08]], 1.50],
  l: [[[0, .06], [.36, .82], [.60, 1.72], [.52, 2.04], [.36, 1.80], [.32, .60], [.44, .04], [.78, .10]], .78],
  8: [[[0, .0], [.56, -.04], [1.04, .18], [1.10, .62], [.76, 1.0], [.34, 1.32], [.32, 1.80], [.68, 2.06], [1.06, 1.80], [1.02, 1.34], [.60, 1.0], [.20, .62], [.26, .16], [.72, -.06], [1.24, .0], [1.62, .02]], 1.62],
  0: [[[0, .0], [.50, -.04], [1.0, .22], [1.22, 1.0], [1.06, 1.78], [.66, 2.06], [.26, 1.78], [.10, 1.0], [.28, .22], [.72, -.06], [1.30, .0], [1.60, .02]], 1.60],
};
/** A word as control points in the plane of the wall. */
export function word(text, x, y, k, z = 0) { const main = [], extra = []; let X = x; [...text].forEach((c, i) => { const g = L[c]; g[0].forEach((p, j) => { if (i && !j) return; main.push([X + p[0] * k, y + p[1] * k, z]); }); (g[2] || []).forEach(e => extra.push(e.map(p => [X + p[0] * k, y + p[1] * k, z + R * 2.3]))); X += g[1] * k; }); return { main, extra, end: X, x, y, k }; }

const STEP = .05;
/** A smooth path through points, measured in metres. Where the glass would run through itself, one arm goes over the other. */
export function bend(points, o = {}) {
  const c = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)), false, 'centripetal'), rough = c.getPoints(points.length * 24), at = [0]; for (let i = 1; i < rough.length; i++) at.push(at[i - 1] + rough[i].distanceTo(rough[i - 1]));
  const len = at[at.length - 1], n = Math.ceil(len / STEP) + 1, P = new Float32Array(n * 3); for (let i = 0, j = 1; i < n; i++) { const s = i / (n - 1) * len; while (j < at.length - 1 && at[j] < s) j++; const k = (s - at[j - 1]) / Math.max(1e-6, at[j] - at[j - 1]), a = rough[j - 1], b = rough[j]; P[i * 3] = lerp(a.x, b.x, k); P[i * 3 + 1] = lerp(a.y, b.y, k); P[i * 3 + 2] = lerp(a.z, b.z, k); }
  for (let r = 0; r < (o.soft ?? 16); r++) for (let a = 0; a < 3; a++) { let was = P[a]; for (let i = 1; i < n - 1; i++) { const v = P[i * 3 + a]; P[i * 3 + a] = (was + 2 * v + P[i * 3 + 3 + a]) / 4; was = v; } }
  if (o.weave !== false) { const need = R * 2.25, far = Math.ceil(R * 5 / STEP), Z = new Float32Array(n); for (let it = 0; it < 26; it++) { for (let i = 0; i < n; i++) for (let j = i + far, e = Math.min(n, i + 190); j < e; j++) { const dx = P[i * 3] - P[j * 3]; if (dx > need || dx < -need) continue; const dy = P[i * 3 + 1] - P[j * 3 + 1], d = dx * dx + dy * dy; if (d > need * need) continue; const want = Math.sqrt(need * need - d) + .01, dz = P[j * 3 + 2] + Z[j] - P[i * 3 + 2] - Z[i], miss = want - Math.abs(dz); if (miss > 0) { const q = (dz >= 0 ? 1 : -1) * miss * .3; Z[j] += q; Z[i] -= q; } } for (let r = 0; r < 3; r++) { let a = Z[0]; for (let i = 1; i < n - 1; i++) { const v = (a + 2 * Z[i] + Z[i + 1]) / 4; a = Z[i]; Z[i] = v; } } } for (let i = 0; i < n; i++) P[i * 3 + 2] += Z[i]; }
  // frames that never twist
  const S = new Float32Array(n), Tn = new Float32Array(n * 3), N = new Float32Array(n * 3), B = new Float32Array(n * 3), K = new Float32Array(n), t = new T.Vector3(), nn = new T.Vector3(0, 0, 1), b = new T.Vector3(), was = new T.Vector3();
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), z = Math.min(n - 1, i + 1); t.set(P[z * 3] - P[a * 3], P[z * 3 + 1] - P[a * 3 + 1], P[z * 3 + 2] - P[a * 3 + 2]).normalize(); if (i) { S[i] = S[i - 1] + Math.hypot(P[i * 3] - P[i * 3 - 3], P[i * 3 + 1] - P[i * 3 - 2], P[i * 3 + 2] - P[i * 3 - 1]); K[i] = was.angleTo(t) / STEP; } was.copy(t); nn.addScaledVector(t, -nn.dot(t)).normalize(); b.crossVectors(t, nn); t.toArray(Tn, i * 3); nn.toArray(N, i * 3); b.toArray(B, i * 3); }
  for (let r = 0; r < 6; r++) for (let i = 1; i < n - 1; i++) K[i] = (K[i - 1] + 2 * K[i] + K[i + 1]) / 4;
  const index = s => clamp(s / S[n - 1], 0, 1) * (n - 1);
  return { n, P, T: Tn, N, B, S, K, length: S[n - 1],
    at(s, v) { const f = index(s), i = Math.min(n - 2, f | 0), k = f - i, over = s < 0 ? s : s > S[n - 1] ? s - S[n - 1] : 0; v.set(lerp(P[i * 3], P[i * 3 + 3], k), lerp(P[i * 3 + 1], P[i * 3 + 4], k), lerp(P[i * 3 + 2], P[i * 3 + 5], k)); if (over) { v.x += Tn[i * 3] * over; v.y += Tn[i * 3 + 1] * over; v.z += Tn[i * 3 + 2] * over; } return v; },
    tangent(s, v) { const i = Math.round(index(s)); return v.set(Tn[i * 3], Tn[i * 3 + 1], Tn[i * 3 + 2]); },
    curve(s) { return K[Math.round(index(s))]; },
    find(x, from = 0) { for (let i = Math.floor(index(from)); i < n; i++) if (P[i * 3] >= x) return S[i]; return S[n - 1]; } };
}

/** Glass or gas round a path, from s0 to s1. jag: a broken end, 0 none. */
export function pipe(path, r, o = {}) {
  const a = Math.round((o.s0 ?? 0) / path.length * (path.n - 1)), z = Math.round((o.s1 ?? path.length) / path.length * (path.n - 1)), stride = o.stride || 1, rows = Math.max(2, Math.ceil((z - a) / stride) + 1), m = o.n || 14, pos = new Float32Array(rows * (m + 1) * 3), nor = new Float32Array(pos.length), s = new Float32Array(rows * (m + 1)), idx = [], P = path.P, N = path.N, B = path.B, Q = path.T;
  for (let i = 0; i < rows; i++) { const q = Math.min(z, a + i * stride); for (let j = 0; j <= m; j++) { const w = j / m * Math.PI * 2, c = Math.cos(w), d = Math.sin(w), k = (i * (m + 1) + j) * 3, x = N[q * 3] * c + B[q * 3] * d, y = N[q * 3 + 1] * c + B[q * 3 + 1] * d, v = N[q * 3 + 2] * c + B[q * 3 + 2] * d, near0 = o.jag0 ? Math.max(0, 1 - i / 3) : 0, near1 = o.jag1 ? Math.max(0, 1 - (rows - 1 - i) / 3) : 0, jag = .5 + .5 * Math.sin(w * 3 + 1) * Math.cos(w * 5), off = -near0 * (o.jag0 || 0) * jag + near1 * (o.jag1 || 0) * (1 - jag); pos[k] = P[q * 3] + x * r + Q[q * 3] * off; pos[k + 1] = P[q * 3 + 1] + y * r + Q[q * 3 + 1] * off; pos[k + 2] = P[q * 3 + 2] + v * r + Q[q * 3 + 2] * off; nor[k] = x; nor[k + 1] = y; nor[k + 2] = v; s[i * (m + 1) + j] = path.S[q]; if (i && j) { const e = i * (m + 1) + j; idx.push(e - m - 2, e - m - 1, e - 1, e - 1, e - m - 1, e); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('s', new T.BufferAttribute(s, 1)); g.setIndex(idx); return g;
}

// Dot must not see the glass it is in: from inside, the wall of the tube is all there is, and the chrome goes brown. Only its cube camera has a square field of 90 degrees.
const CLEAR = s => s.replace(/}$/, 'if(abs(abs(projectionMatrix[0][0])-1.)<1e-3&&abs(abs(projectionMatrix[1][1])-1.)<1e-3)gl_Position=vec4(2.,2.,2.,1.);}');
const VERT = 'attribute float s;varying float vS;varying vec3 vN,vW;void main(){vS=s;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
/** The gas. Lit as far as uH metres along, white hot close behind Dot, and it stays lit. */
export const gas = (stops, o = {}) => new T.ShaderMaterial({ vertexShader: VERT, side: T.DoubleSide, uniforms: { uH: { value: -1 }, uK: { value: o.k ?? 1 }, uC: { value: stops.map(q => new T.Color(q[1])) }, uS: { value: stops.map(q => q[0]) }, uHot: { value: 1 }, uG: { value: stops.map(() => 1) }, uGap: { value: new T.Vector2(1e4, 1e4) } },
  fragmentShader: `varying float vS;varying vec3 vN,vW;uniform float uH,uK,uHot;uniform vec2 uGap;uniform vec3 uC[${stops.length}];uniform float uS[${stops.length}],uG[${stops.length}];void main(){float b=uH-vS,g=uG[0];if(b<0.||vS>uGap.x&&vS<uGap.y)discard;vec3 c=uC[0];for(int i=1;i<${stops.length};i++){float e=step(uS[i],vS);c=mix(c,uC[i],e);g=mix(g,uG[i],e);}float f=abs(dot(normalize(vN),normalize(cameraPosition-vW))),near=exp(-b*2.6)*uHot;vec3 q=c*(.55+1.15*f*f)+(vec3(.55)+c*.45)*(.02+.42*pow(f,5.))*dot(c,vec3(.4));q=q*(mix(.62,.80,exp(-b*.7))+.40*near)+vec3(1.,.96,.9)*near*.34*f;gl_FragColor=vec4(q*uK*g*smoothstep(0.,.10,b),1.);}` });
/** Clear glass with a thick wall: two edges, a long highlight, and soot where an electrode has burnt. */
export const glass = (stops, soot = [-99, -99, -99]) => new T.ShaderMaterial({ vertexShader: CLEAR(VERT), transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uH: { value: -1 }, uC: { value: stops.map(q => new T.Color(q[1])) }, uS: { value: stops.map(q => q[0]) }, uSoot: { value: soot }, uDot: { value: new T.Vector3() }, uHere: { value: new T.Vector2(-99, 1) } },
  fragmentShader: `varying float vS;varying vec3 vN,vW;uniform float uH;uniform vec2 uHere;uniform vec3 uC[${stops.length}],uDot;uniform float uS[${stops.length}],uSoot[3];
  float h1(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
  void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vW);float d=dot(n,v);bool back=d<0.;if(back)n=-n;d=abs(d);vec3 c=uC[0];for(int i=1;i<${stops.length};i++)c=mix(c,uC[i],step(uS[i],vS));
  vec3 r=reflect(-v,n);float rim=pow(1.-d,2.4),wall=smoothstep(.10,.0,abs(d-.60)),lit=smoothstep(-.05,.5,uH-vS),w=vn(vec2(vS*3.,n.y*2.+n.z*3.))*.6+.4*vn(vec2(vS*17.,n.y*9.));
  float box=smoothstep(.80,.86,r.y)*smoothstep(1.,.94,abs(r.x)),strip=smoothstep(.93,.975,dot(r,normalize(vec3(.10,.42,.9)))),spark=smoothstep(.985,.998,dot(r,normalize(vec3(-.5,.62,.6))));
  vec3 q=vec3(.30,.44,.50)*rim*.8+vec3(.5,.68,.74)*wall*.22+vec3(.72,.92,1.)*box*.48+vec3(1.,.86,.66)*strip*.62+vec3(1.)*spark*1.6;q+=c*lit*(rim*1.5+wall*.35);q+=vec3(1.,.95,.88)*exp(-dot(vW-uDot,vW-uDot)*2.2)*(rim*.8+wall*.3);
  float by=smoothstep(uHere.x-uHere.y-.5,uHere.x-uHere.y+.1,vS)*(1.-smoothstep(uHere.x-.1,uHere.x+.7,vS));      // the glass goes quiet round Dot
  q*=1.-.55*by;float a=clamp(rim*.62+wall*.20+box*.6+strip*.8+spark,.035,.94)*(1.-.62*by);if(back){q*=.45;a*=.5;}
  float k=0.;for(int i=0;i<3;i++){float e=vS-uSoot[i];k=max(k,smoothstep(1.15,.05,abs(e)+w*.55));}q=mix(q,vec3(.010,.008,.007)+vec3(.5,.6,.65)*(box+spark)*.5,k*.94);a=mix(a,.96,k*.94);
  gl_FragColor=vec4(q,a);}` });
