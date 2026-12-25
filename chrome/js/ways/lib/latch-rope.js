// The strand: how Dot is hauled along behind a flying car, and how that looks.
// haul() works the whole ride out once, before the film starts, with real forces: a heavy body on a springy tether, a chain of light
// beads between it and the car, gravity, and air. The film only reads the answer, so it can be hurried, frozen or run backwards.
import * as THREE from 'three';
import { clamp, lerp } from '../../engine/maths.js';

const RATE = 120, SUB = 6;
/** hook(t, v): where the strand is stuck on the car. rest(t): how long it wants to be. The body stays on `ground` until `pop`. */
export function haul({ hook, rest, ground, from, pop, to, links = 16, gravity = 15, drag = .010, stiff = 95, damp = 9 }) {
  const n = links + 1, F = Math.ceil((to - from) * RATE) + 2, data = new Float32Array(F * n * 3), vel = new Float32Array(F * 3), P = Array.from({ length: n }, () => new THREE.Vector3()), O = Array.from({ length: n }, () => new THREE.Vector3());
  const body = ground.clone(), v = new THREE.Vector3(), h = new THREE.Vector3(), h0 = new THREE.Vector3(), hv = new THREE.Vector3(), d = new THREE.Vector3(), a = new THREE.Vector3(), H = 1 / (RATE * SUB);
  hook(from, h); P.forEach((p, i) => { p.lerpVectors(body, h, i / links); O[i].copy(p); });
  for (let f = 0; f < F; f++) {
    P.forEach((p, i) => p.toArray(data, (f * n + i) * 3)); v.toArray(vel, f * 3);
    for (let s = 0; s < SUB; s++) {
      const t = from + f / RATE + s * H; h0.copy(h); hook(t + H, h); hv.subVectors(h, h0).divideScalar(H); d.subVectors(h, body); const len = d.length(), L = rest(t); d.divideScalar(len || 1);
      if (t >= pop) {
        const pull = Math.max(0, stiff * (len - L) + damp * (d.dot(hv) - d.dot(v))) * (len > L ? 1 : 0);
        a.set(0, -gravity, 0).addScaledVector(d, pull).addScaledVector(v, -drag * v.length()); v.addScaledVector(a, H); body.addScaledVector(v, H);
      }
      const seg = Math.max(L, len * 1.012) / links;                                  // a slack strand hangs, a tight one is only a little longer than straight
      for (let i = 1; i < links; i++) { const p = P[i], o = O[i], vx = (p.x - o.x), vy = (p.y - o.y), vz = (p.z - o.z), q = Math.hypot(vx, vy, vz) / H, k = Math.max(0, 1 - .16 * q * H - .8 * H); o.copy(p); p.x += vx * k; p.y += vy * k - gravity * H * H; p.z += vz * k; }
      P[0].copy(body); O[0].copy(body); P[links].copy(h); O[links].copy(h);
      for (let k = 0; k < 14; k++) for (let i = 0; i < links; i++) { const p = P[i], q = P[i + 1]; a.subVectors(q, p); const l = a.length() || 1e-6, w0 = i ? 1 : 0, w1 = i + 1 < links ? 1 : 0, w = w0 + w1; if (!w) continue; a.multiplyScalar((l - seg) / l / w); if (w0) p.add(a); if (w1) q.sub(a); }
    }
  }
  const at = (t) => clamp((t - from) * RATE, 0, F - 1.001);
  return { links, from, to,
    /** Fill `out` (an array of Vector3) with the strand, from the body to the car. */
    points(t, out) { const x = at(t), f = x | 0, k = x - f; for (let i = 0; i < n; i++) { const a = (f * n + i) * 3, b = a + n * 3; out[i].set(lerp(data[a], data[b], k), lerp(data[a + 1], data[b + 1], k), lerp(data[a + 2], data[b + 2], k)); } return out; },
    body(t, out) { const x = at(t), f = x | 0, k = x - f, a = f * n * 3, b = a + n * 3; return out.set(lerp(data[a], data[b], k), lerp(data[a + 1], data[b + 1], k), lerp(data[a + 2], data[b + 2], k)); },
    velocity(t, out) { const x = at(t), f = x | 0, k = x - f, a = f * 3; return out.set(lerp(vel[a], vel[a + 3], k), lerp(vel[a + 1], vel[a + 4], k), lerp(vel[a + 2], vel[a + 5], k)); } };
}

/** A rope of the same metal as Dot: it looks into the same reflection. Only the camera sees it, never the reflection itself. */
export class Strand {
  constructor(ctx, rings = 120, sides = 12) {
    this.rings = rings; this.sides = sides; const g = this.geometry = new THREE.BufferGeometry(), n = rings * sides, idx = [];
    this.p = new Float32Array(n * 3); this.n = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.n, 3).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < rings - 1; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides; idx.push(a, b, a + sides, b, b + sides, a + sides); } g.setIndex(idx);
    this.material = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uEnv: { value: ctx.app.rt.texture }, uRes: { value: ctx.quality.env } }, vertexShader: 'varying vec3 vN,vW;void main(){vN=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `uniform samplerCube uEnv;uniform float uRes;varying vec3 vN,vW;void main(){vec3 n=normalize(vN),v=normalize(vW-cameraPosition);if(dot(n,v)>0.)n=normalize(n-v*dot(n,v)*1.02);vec3 r=reflect(v,n);float f=pow(1.-clamp(dot(n,-v),0.,1.),5.);vec3 rx=dFdx(r),ry=dFdy(r);float g=max(dot(rx,rx),dot(ry,ry)),b=clamp(.5*log2(g*uRes*uRes*.25+1e-6),0.,4.);
        vec3 c=textureLod(uEnv,r,b).rgb*mix(vec3(.93,.945,.96),vec3(1.),f);c+=vec3(1.,.985,.96)*2.4*smoothstep(.965,.995,dot(r,normalize(vec3(-.25,.8,.55))));gl_FragColor=vec4(clamp(c,0.,30.),1.);}` });
    this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.layers.set(2); this.mesh.name = 'strand'; this.s = 0;
    this._c = Array.from({ length: rings }, () => new THREE.Vector3()); this._l = new Float32Array(rings); this._t = new THREE.Vector3(); this._n = new THREE.Vector3(); this._b = new THREE.Vector3();
  }
  /** pts: Vector3s along it. a..b: which stretch of it to draw, 0..1. radius(s, metres, k): how thick it is s metres from the start; k is 0..1 along. */
  draw(pts, radius, a = 0, b = 1) {
    const { rings: R, sides: S, _c: C, _l: L, _t: T, _n: N, _b: B, p, n } = this, m = pts.length - 1;
    for (let i = 0; i < R; i++) { const x = clamp(lerp(a, b, i / (R - 1))) * m, j = Math.min(m - 1, x | 0), k = x - j, p0 = pts[Math.max(0, j - 1)], p1 = pts[j], p2 = pts[j + 1], p3 = pts[Math.min(m, j + 2)], k2 = k * k, k3 = k2 * k, w0 = -.5 * k3 + k2 - .5 * k, w1 = 1.5 * k3 - 2.5 * k2 + 1, w2 = -1.5 * k3 + 2 * k2 + .5 * k, w3 = .5 * k3 - .5 * k2; C[i].set(p0.x * w0 + p1.x * w1 + p2.x * w2 + p3.x * w3, p0.y * w0 + p1.y * w1 + p2.y * w2 + p3.y * w3, p0.z * w0 + p1.z * w1 + p2.z * w2 + p3.z * w3); L[i] = i ? L[i - 1] + C[i].distanceTo(C[i - 1]) : 0; }
    const all = L[R - 1] || 1; N.set(1, 0, 0);
    for (let i = 0; i < R; i++) {
      T.subVectors(C[Math.min(R - 1, i + 1)], C[Math.max(0, i - 1)]).normalize(); if (!i && Math.abs(T.x) > .8) N.set(0, 0, 1); N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N);
      const r = radius(L[i], all, L[i] / all), e = all / R, dr = (radius(Math.min(all, L[i] + e), all, Math.min(1, (L[i] + e) / all)) - radius(Math.max(0, L[i] - e), all, Math.max(0, (L[i] - e) / all))) / (2 * e);
      for (let j = 0; j < S; j++) { const q = j / S * 6.28318, c = Math.cos(q), s = Math.sin(q), o = (i * S + j) * 3, x = N.x * c + B.x * s, y = N.y * c + B.y * s, z = N.z * c + B.z * s, k = 1 / Math.sqrt(1 + dr * dr); p[o] = C[i].x + x * r; p[o + 1] = C[i].y + y * r; p[o + 2] = C[i].z + z * r; n[o] = (x - T.x * dr) * k; n[o + 1] = (y - T.y * dr) * k; n[o + 2] = (z - T.z * dr) * k; }
    }
    this.length = all; this.geometry.attributes.position.needsUpdate = this.geometry.attributes.normal.needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); this.geometry.dispose(); this.material.dispose(); }
}
