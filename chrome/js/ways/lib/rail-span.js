// The span: Dot's own metal, drawn out across the gap in the railway. A thick bar of the same liquid, looking into the same reflection.
import * as T from 'three';
import { clamp, lerp } from '../../engine/maths.js';

export class Span {
  constructor(ctx, rings = 300, sides = 22) {
    this.R = rings; this.S = sides;
    const n = rings * sides, g = this.geometry = new T.BufferGeometry(), index = [];
    this.p = new Float32Array(n * 3); this.n = new Float32Array(n * 3); this.o = { x: 0, y: 0, r: .4, flat: 0 };
    this.cx = new Float32Array(rings); this.cy = new Float32Array(rings); this.cz = new Float32Array(rings); this.cr = new Float32Array(rings); this.cf = new Float32Array(rings);
    for (const [k, a] of [['position', this.p], ['normal', this.n]]) g.setAttribute(k, new T.BufferAttribute(a, 3).setUsage(T.DynamicDrawUsage));
    for (let i = 0; i < rings - 1; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides; index.push(a, b, a + sides, b, b + sides, a + sides); }
    g.setIndex(index);
    const d = ctx.dot.u;
    this.material = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uEnv: d.uEnv, uRes: d.uRes, uEye: d.uEye, uT: { value: 0 }, uLive: { value: 1 } },
      vertexShader: 'varying vec3 vN,vW;void main(){vN=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      // The skin moves a little all the time, in long slow swells, so what it mirrors slides about like oil on water.
      fragmentShader: `uniform samplerCube uEnv;uniform float uRes,uT,uLive;uniform vec3 uEye;varying vec3 vN,vW;
        void main(){vec3 n=normalize(vN),v=normalize(vW-cameraPosition),q=vW*vec3(3.1,3.7,1.9);
        n=normalize(n+uLive*vec3(.13*sin(q.z+q.y*1.3-uT*5.)+.05*sin(q.z*2.7+q.x*2.-uT*8.),.10*sin(q.z*1.4+q.x*1.7-uT*6.)+.05*sin(q.z*3.3-q.y*2.-uT*9.),.12*sin(q.z*.8+q.y*2.1-uT*4.)));
        if(dot(n,v)>0.)n=normalize(n-v*dot(n,v)*1.02);
        vec3 r=reflect(v,n);float f=pow(1.-clamp(dot(n,-v),0.,1.),5.);vec3 rx=dFdx(r),ry=dFdy(r);float g=max(dot(rx,rx),dot(ry,ry)),b=clamp(.5*log2(g*uRes*uRes*.25+1e-6),0.,4.);
        vec3 c=textureLod(uEnv,r,b).rgb*mix(vec3(.93,.945,.96),vec3(1.),f);c+=vec3(1.,.985,.96)*9.*smoothstep(.985,.997,dot(r,uEye));
        gl_FragColor=vec4(clamp(c,0.,30.),1.);}` });
    this.mesh = new T.Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.layers.set(2); this.mesh.name = 'span';
  }
  /** From z0 to z1. at(s, k, o) fills o with the middle (x, y), half thickness r and how flat its top is (0 round, 1 a bar), s metres from z0, k = 0..1. Finest towards z1. */
  draw(z0, z1, at, fine = 2) {
    const { R, S, p, n, o, cx, cy, cz, cr, cf } = this, L = z1 - z0, len = Math.abs(L);
    for (let i = 0; i < R; i++) { const k = 1 - Math.pow(1 - i / (R - 1), fine); at(k * len, k, o); cx[i] = o.x; cy[i] = o.y; cz[i] = z0 + L * k; cr[i] = Math.max(o.r, .001); cf[i] = clamp(o.flat); }
    for (let i = 0; i < R; i++) {
      const a = Math.max(0, i - 1), b = Math.min(R - 1, i + 1), dz = (cz[b] - cz[a]) || 1e-5, dx = (cx[b] - cx[a]) / dz, dy = (cy[b] - cy[a]) / dz, dr = (cr[b] - cr[a]) / dz, e = lerp(2, 3.4, cf[i]), r = cr[i];
      for (let j = 0; j < S; j++) {
        const q = j / S * 6.283185, c = Math.cos(q), s = Math.sin(q), ac = Math.abs(c), as = Math.abs(s), w = Math.pow(Math.pow(ac, e) + Math.pow(as, e), -1 / e), m = (i * S + j) * 3;
        const X = c * w, Y = s * w; let nx = Math.sign(c) * Math.pow(Math.abs(X), e - 1), ny = Math.sign(s) * Math.pow(Math.abs(Y), e - 1); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
        const nz = -(dx * nx + dy * ny + dr), h = 1 / Math.sqrt(1 + nz * nz);
        p[m] = cx[i] + X * r; p[m + 1] = cy[i] + Y * r; p[m + 2] = cz[i]; n[m] = nx * h; n[m + 1] = ny * h; n[m + 2] = nz * h;
      }
    }
    this.geometry.attributes.position.needsUpdate = this.geometry.attributes.normal.needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); this.geometry.dispose(); this.material.dispose(); }
}
