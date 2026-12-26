// A breaking wave, for surf.js. One mesh whose cross-section is a smooth curve (trough, face, throwing lip, back),
// so it can really curl over, plus the spray it throws. It carries its own reflections: the walls on both sides are
// photographed once, square on, and every ray that leaves the water is traced to them. So a neon sign lies on the
// water where it really would, and shines through the lip where the water is thin.
import * as T from 'three';
import { clamp, lerp, rng } from '../../engine/maths.js';
import { breathe } from '../../engine/breathe.js';
import { compile } from '../../engine/rehearse.js';

const N = 16, SPANS = N - 3;
// [z forward, height], front to back. Heights are for a wave one unit tall and are multiplied up.
const SWELL  = [[16,0],[10,0],[6,.004],[3.9,.02],[2.5,.09],[1.55,.27],[.95,.50],[.50,.72],[.12,.91],[-.35,1.03],[-1.05,1.03],[-2.2,.88],[-4.2,.66],[-8,.44],[-15,.30],[-34,.26]];
const BARREL = [[16,0],[10,0],[5.8,.003],[3.3,.012],[1.7,.07],[.62,.28],[.02,.60],[.20,.90],[1.12,1.02],[2.30,.70],[2.02,1.06],[.72,1.17],[-.85,1.09],[-3.4,.76],[-8.6,.47],[-34,.26]];

const COMMON = /* glsl */`
uniform vec2 uP[${N}],uQ[${N}]; uniform float uH,uT,uFlow,uW,uOut,uZ; uniform vec4 uB;
float h1(float p){return fract(sin(p*127.1)*43758.5453);}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float brk(float x){return clamp(uB.x+uB.y*sin(x*uB.z+uB.w),0.,1.);}
vec2 curve(float s,float b){s=clamp(s,0.,${(SPANS - .0001).toFixed(4)});int i=int(s);float f=s-float(i),g=1.-f;vec4 w=vec4(g*g*g,3.*f*f*f-6.*f*f+4.,-3.*f*f*f+3.*f*f+3.*f+1.,f*f*f)/6.;
  vec2 a=uP[i]*w.x+uP[i+1]*w.y+uP[i+2]*w.z+uP[i+3]*w.w,c=uQ[i]*w.x+uQ[i+1]*w.y+uQ[i+2]*w.z+uQ[i+3]*w.w;return mix(a,c,b);}
float tall(float x){return uH*(1.+.085*sin(x*.93+uT*1.1)+.05*sin(x*2.3-uT*1.6));}
vec3 wave(float x,float s){vec2 c=curve(s,brk(x));float k=.42+.58*min(uH/3.2,1.25),front=smoothstep(1.,4.,s);
  return vec3(x,c.y*tall(x),c.x*mix(1.,k,front)+uZ+front*(.42*sin(x*.8+uT*.9)+.10*x*uOut));}`;

export const FOAMY = /* glsl */`
float web(vec2 p){vec2 i=floor(p),f=p-i;float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(h2(i+g),h2(i+g+17.3));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return 1.-smoothstep(.0,.30,b-a);}`;

const LIGHT = /* glsl */`
uniform sampler2D uML,uMR; uniform vec4 uMap; uniform float uScroll,uPxm; uniform vec3 uHaze,uTop,uAmb;
// uMap: where the photographs start (z), how long, how high, half the street's width
vec3 wall(float side,vec2 q,float lod){vec2 u=vec2((q.x-uScroll-uMap.x)/uMap.y,q.y/uMap.z);return side>0.?textureLod(uMR,vec2(u.x,u.y),lod).rgb:textureLod(uML,u,lod).rgb;}
vec3 world(vec3 p,vec3 d,float lod){float side=d.x>0.?1.:-1.,t=max((side*uMap.w-p.x)/(abs(d.x)<.002?.002*side:d.x),0.);vec3 h=p+d*t;float under=step(h.y,0.);h.y=abs(h.y);
  vec3 w=wall(side,h.zy,lod)*mix(1.,.45,under),s=uTop*(.30+.6*smoothstep(.1,.9,d.y));float top=smoothstep(uMap.z*.90,uMap.z,h.y),far=1.-exp(-t*.020);return mix(mix(w,uHaze,far),s,top);}
vec3 around(vec3 p){return uAmb+wall(-1.,vec2(p.z,2.6),6.4)*(.5-p.x/uMap.w*.42)+wall(1.,vec2(p.z,2.6),6.4)*(.5+p.x/uMap.w*.42);}`;

/** Photograph the two walls of a scene, straight on, into textures that keep their real brightness. Its materials and pictures are made ready first, so that this does not stop the page. */
export async function portrait(ctx, scene, { x = 0, half = 3.6, z0, z1, high = 12, px = 2048, py = 256, hide = [] }) {
  const renderer = ctx.app.renderer; await compile(ctx, scene, [], hide); for (const t of ctx.app.textures({ scene })) if (t.image && !t.isVideoTexture) { renderer.initTexture(t); await breathe(4); }
  const cam = new T.OrthographicCamera(-(z1 - z0) / 2, (z1 - z0) / 2, high, 0, .02, half + 2.4), out = [];
  cam.layers.mask = ctx.app.camera.layers.mask | 1 << 2 | 1 << 4 | 1 << 5;
  for (const side of [-1, 1]) {
    await breathe(0); const was = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, seen = hide.map(o => o.visible), fog = scene.fog, thick = fog?.density;
    hide.forEach(o => o.visible = false); if (fog?.isFogExp2) fog.density = 0; else scene.fog = null; renderer.shadowMap.autoUpdate = false;      // fog of no thickness: taking it away would mean a second version of every material
    const rt = new T.WebGLRenderTarget(px, py, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, anisotropy: 4 });
    cam.position.set(x, 0, (z0 + z1) / 2); cam.up.set(0, 1, 0); cam.lookAt(x + side, 0, (z0 + z1) / 2);
    if (side < 0) { cam.left = (z1 - z0) / 2; cam.right = -(z1 - z0) / 2; } else { cam.left = -(z1 - z0) / 2; cam.right = (z1 - z0) / 2; } // both read left to right along +z
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(); renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, cam); out.push(rt);
    renderer.setRenderTarget(was); renderer.shadowMap.autoUpdate = auto; scene.fog = fog; if (fog?.isFogExp2) fog.density = thick; hide.forEach((o, i) => o.visible = seen[i]);
  }
  return { left: out[0], right: out[1], z0, z1, high, half, dispose() { out.forEach(o => o.dispose()); } };
}

export class Wave {
  constructor({ drops = 4400, seed = 3 } = {}) {
    const v2 = a => a.map(p => new T.Vector2(p[0], p[1])), u = this.u = {
      uP: { value: v2(SWELL) }, uQ: { value: v2(BARREL) }, uH: { value: 3.4 }, uT: { value: 0 }, uFlow: { value: 0 }, uW: { value: 3.7 }, uOut: { value: 0 }, uZ: { value: 0 }, uB: { value: new T.Vector4(.5, .3, .6, 0) },
      uML: { value: null }, uMR: { value: null }, uMap: { value: new T.Vector4(-50, 100, 12, 3.6) }, uScroll: { value: 0 }, uPxm: { value: 20 }, uHaze: { value: new T.Color('#0d2a33') }, uTop: { value: new T.Color('#3a2620') }, uAmb: { value: new T.Color('#0a1a20') },
      uFront: { value: 1 }, uGone: { value: 0 }, uFoam: { value: 1 }, uDot: { value: new T.Vector4(0, -50, 0, 1) }, uBack: { value: new T.Color('#1c6a66') },
      uGo: { value: 1 }, uTrail: { value: Array.from({ length: 12 }, () => new T.Vector4(0, -50, 0, 0)) }, uSpray: { value: 1 }, uHit: { value: new T.Vector4(0, 0, 0, -1) },
    };
    const X = 150, S = SPANS * 20, pos = new Float32Array((X + 1) * (S + 1) * 3), arc = new Float32Array((X + 1) * (S + 1)), idx = [];
    // how far along the skin each row is, for textures that do not stretch
    const L = [0]; for (let j = 1; j <= S; j++) { const a = this._curve((j - 1) / 20, .5), ax = a[0], ay = a[1], b = this._curve(j / 20, .5); L.push(L[j - 1] + Math.hypot(b[0] - ax, (b[1] - ay) * 3.4)); }
    for (let j = 0, n = 0; j <= S; j++) for (let i = 0; i <= X; i++, n++) { const e = i / X * 2 - 1; pos.set([e, j / 20, 0], n * 3); arc[n] = L[j]; if (i < X && j < S) idx.push(n, n + X + 1, n + 1, n + 1, n + X + 1, n + X + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('arc', new T.BufferAttribute(arc, 1)); g.setIndex(idx);
    const VERT = `${COMMON}
      attribute float arc; varying vec3 vP,vN,vX,vS; varying vec2 vQ; varying float vSp,vB,vThin;
      float bumps(float x,float a,float s){float face=smoothstep(3.5,6.,s)*(1.-smoothstep(12.,13.,s)),lip=smoothstep(6.6,8.2,s)*(1.-smoothstep(9.6,11.5,s));vec2 q=vec2(x,a-uFlow);
        return (.030+.05*face)*(vn(q*vec2(1.1,.42))-.5)*2.+(.012+.05*face+.10*lip)*(vn(q*vec2(2.6,.9)+7.)-.5)*2.+(.05*lip)*(vn(q*vec2(6.,1.7)+3.)-.5)*2.+.05*(1.-face)*sin(x*2.2+a*1.3-uT*5.)*smoothstep(16.,8.,a+0.);}
      vec3 at(float x,float s,float a){return wave(x,s);}
      void main(){float x=position.x*uW,s=position.y;vec3 p=wave(x,s),px=wave(x+.05,s)-p,ps=wave(x,s+.06)-p;vec3 n=normalize(cross(px,ps));float al=length(ps)/.06;
        float d0=bumps(x,arc,s),dx=(bumps(x+.05,arc,s)-d0)/.05,da=(bumps(x,arc+.05,s)-d0)/.05;vec3 tx=normalize(px),ts=normalize(ps);p+=n*d0;n=normalize(n-tx*dx-ts*da);
        vP=(modelMatrix*vec4(p,1.)).xyz;vN=n;vX=tx;vS=ts;vQ=vec2(x,arc);vSp=s;vB=brk(x);
        // how much water is behind this skin: nothing at the tip of the lip, metres at the foot
        vThin=mix(1.6+2.4*(1.-smoothstep(4.,8.,s)),.10,smoothstep(6.4,8.8,s)*(1.-smoothstep(9.8,12.,s))*mix(.75,1.,vB));
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
    const FRAG = `${COMMON}${FOAMY}${LIGHT}
      uniform float uFront,uFoam,uGone; uniform vec4 uDot; uniform vec3 uBack; varying vec3 vP,vN,vX,vS; varying vec2 vQ; varying float vSp,vB,vThin;
      float skin(vec2 q){return .62*vn(q*vec2(1.9,.72))+.20*vn(q*vec2(5.3,1.9)+4.)+.045*vn(q*vec2(14.,6.)+9.)+.010*vn(q*vec2(37.,17.));}
      void main(){vec2 q=vec2(vQ.x,vQ.y-uFlow);vec3 V=normalize(cameraPosition-vP);float dist=length(cameraPosition-vP);
        float e=.012+dist*.0012,h0=skin(q);vec2 g=vec2(skin(q+vec2(e,0.))-h0,skin(q+vec2(0.,e))-h0)/e;float flat_=1.-smoothstep(3.,5.,vSp),rough=mix(.17,.13,flat_);
        vec3 n=normalize(vN);if(dot(n,V)<0.)n=-n;n=normalize(n-rough*(g.x*normalize(vX)+g.y*normalize(vS)));float nv=clamp(dot(n,V),0.,1.),F=.022+.978*pow(1.-nv,5.);
        // what it mirrors
        vec3 r=reflect(-V,n);vec3 fr=fwidth(r);float lod=clamp(log2(max(length(fr)*uMap.w*uPxm*1.3,1.)),.3,5.);vec3 mir=world(vP,r,lod);
        // what comes through it: light from behind, coloured by the water it crosses
        vec3 th=refract(-V,n,.752),seep=world(vP,normalize(mix(-V,th,.7)),3.6);vec3 absorb=exp(-vThin*vec3(1.35,.42,.50));seep=mix(seep,vec3(dot(seep,vec3(.3,.5,.2)))*vec3(.55,1.,1.02),.62);vec3 body=seep*absorb*(.62+.9*exp(-vThin*2.5))+uBack*.062*(1.-exp(-vThin*1.2));
        float crest=smoothstep(6.3,8.8,vSp)*(1.-smoothstep(9.9,12.2,vSp));vec3 lit=around(vP);
        // the glow of a wave with a street of lamps behind it: strongest where it is thinnest, broken up by what moves inside
        float glow=exp(-vThin*.62)*smoothstep(4.2,7.2,vSp)*(1.-smoothstep(7.9,10.6,vSp)*.86),veil=.30+.9*vn(q*vec2(1.3,.35)+21.)+.5*(vn(q*vec2(7.,1.1)+2.)-.5);body+=(uBack*.52+lit*.55)*glow*veil*(.65+.5*pow(1.-nv,1.4));
        // foam: threads drawn out along the way the water runs, thick where it tears
        vec2 w=q*vec2(2.5,.80);w+=.75*vec2(vn(w*.9+3.)-.5,vn(w*.9+11.)-.5)+.25*vec2(vn(w*2.7+1.)-.5,vn(w*2.7+7.)-.5);float fine=vn(q*vec2(19.,9.))*.6+vn(q*vec2(47.,23.))*.4,patchy=smoothstep(.30,.72,vn(q*vec2(.62,.20)+5.)*.62+vn(q*vec2(1.7,.6))*.38);
        float edge=smoothstep(uW*.86,uW,abs(vQ.x)),tip=smoothstep(8.2,9.2,vSp)*(1.-smoothstep(9.9,11.4,vSp)),foot=exp(-pow((vSp-3.6)/.55,2.))*vB,back=smoothstep(10.5,12.5,vSp);
        float much=clamp(.02+.46*patchy+.55*tip+.48*foot+.45*edge+.42*back,0.,1.)*uFoam;vec2 dd=(vP.xy-uDot.xy);float wake=exp(-dot(dd,dd)*.9/uDot.w)*step(abs(vP.z-uDot.z),2.4);much*=1.-.80*smoothstep(.05,.6,wake);
        float a1=web(w),a2=web(w*2.7+8.),lace=a1*.55+a2*.40+fine*.30,foam=smoothstep(.98-much*.95,1.22-much*.62,lace);foam=clamp(foam*(.55+.6*fine)+smoothstep(.72,1.05,much)*(.30+.75*fine),0.,1.)*smoothstep(26.,9.,dist);
        float rel=.55+.45*clamp(n.y*.6+.5,0.,1.)+.35*(fine-.5);vec3 white=(lit*1.15+dot(lit,vec3(.33))*vec3(.55,.7,.75)+uTop*.40+vec3(.050,.074,.082))*rel*(.80+.55*fine);
        vec3 c=body*(1.-F)+mir*F*1.35;c+=pow(max(dot(r,normalize(vec3(-.25,.80,-.55))),0.),260.)*uTop*9.;c=mix(c,white,foam*.93);
        float far=1.-exp(-max(dist-8.,0.)*.030);c=mix(c,uHaze,far*.7);
        float a=mix(smoothstep(0.,2.6,vSp-(1.-uFront)*2.2),1.,uFront);if(uGone>0.)a*=smoothstep(uGone*1.3-.30,uGone*1.3,lace*.75+.25*fine);if(a<.01)discard;gl_FragColor=vec4(c,a);}`;
    const m = new T.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, side: T.DoubleSide, transparent: true });
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.name = 'wave'; this.mesh.renderOrder = 0;
    // ── what it throws ──
    const r = rng(seed), q = new T.InstancedBufferGeometry(); q.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
    const a = new Float32Array(drops * 4), b = new Float32Array(drops * 4); for (let i = 0; i < drops; i++) { a.set([r() * 2 - 1, r(), r(), r()], i * 4); b.set([r(), r(), r(), i / drops], i * 4); }
    q.setAttribute('ra', new T.InstancedBufferAttribute(a, 4)); q.setAttribute('rb', new T.InstancedBufferAttribute(b, 4)); q.instanceCount = drops;
    const sm = new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: `${COMMON}
      attribute vec4 ra,rb; uniform vec4 uTrail[12],uHit; uniform float uSpray,uGo; varying vec2 vU; varying vec3 vP; varying float vA,vK,vL;
      void main(){float life=.45+.75*ra.z,time=uT/life+ra.y*17.,n=floor(time),k=fract(time),age=k*life,kind=rb.w;float r1=h1(n+ra.y*91.),r2=h1(n*1.7+ra.z*53.),r3=h1(n*2.3+ra.w*37.);vec3 p,v;float size=mix(.008,.050,pow(rb.x,5.)),on=uSpray;
        if(kind<.50){float x=(r1*2.-1.)*uW*.98,s=mix(8.1,10.6,r2);p=wave(x,s);float b=brk(x);v=vec3((r3-.5)*2.4,.6+3.2*r2*r3+1.2*b,.4+3.0*ra.w*b);on*=smoothstep(.8,2.2,uH);}
        else if(kind<.66){float x=(r1*2.-1.)*uW*.98,b=brk(x);p=wave(x,mix(3.0,4.2,r2));v=vec3((r3-.5)*3.,1.2+3.4*ra.w*b,1.2+2.2*r3);on*=smoothstep(.35,.8,b)*smoothstep(.8,2.2,uH);}
        else if(kind<.72){float side=r1<.5?-1.:1.;p=wave(side*uW*.985,mix(3.6,9.,r2));v=vec3(-side*(.6+2.4*r3),1.+3.*ra.w,.4);on*=smoothstep(.6,1.6,uH);}
        else if(kind<.82){float j=r1*10.99;int i=int(j);vec4 t0=uTrail[i],t1=uTrail[i+1];vec4 t=mix(t0,t1,j-float(i));age=j*.045;k=age/.5;p=t.xyz+(vec3(r2,r3,ra.w)-.5)*.16;v=(vec3(ra.x*1.4,.5+2.4*ra.w,(rb.y-.3)*1.8))*1.2;on*=t.w;}
        else{age=uHit.w*(.55+.9*ra.z);k=clamp(age/(.55+.4*rb.x),0.,1.);float an=ra.y*6.283;p=uHit.xyz+vec3(ra.x*3.2,(r1-.4)*1.5,-.3);v=vec3(ra.x*2.6+cos(an)*2.2*rb.y,1.6+5.4*ra.w,-1.2+4.4*rb.z*rb.z);size*=.85;on=step(0.,uHit.w)*(1.-smoothstep(.75,1.,k));}
        vec3 q=p+v*age+vec3(0.,-4.9,-1.2)*age*age;vec3 vel=v+vec3(0.,-9.8,-2.4)*age;vec4 c=viewMatrix*modelMatrix*vec4(q,1.);vec3 vv=mat3(viewMatrix)*vel;vec2 dir=normalize(vv.xy+1e-4);float len=1.+min(length(vv.xy)*.016/size,3.4);
        on*=smoothstep(0.,.10,k)*(1.-smoothstep(.62,1.,k));if(q.y<.0||-c.z<.35)on=0.;vK=on;vL=len;vP=(modelMatrix*vec4(q,1.)).xyz;vU=position.xy;float w=max(size,-c.z*.0010);vA=clamp(size/w,0.,1.);
        c.xy+=(dir*position.x*len+vec2(-dir.y,dir.x)*position.y)*w;gl_Position=on<.02?vec4(2.,2.,2.,1.):projectionMatrix*c;}`,
      fragmentShader: `${LIGHT} varying vec2 vU; varying vec3 vP; varying float vA,vK,vL; void main(){float d=length(vU);float e=fwidth(d);float a=1.-smoothstep(1.-e*1.5-.12,1.,d);if(a<.01)discard;vec2 n=vU/max(d,.001)*d*d;
        vec3 l=wall(-1.,vec2(vP.z-2.,2.6),5.)*1.7,r=wall(1.,vec2(vP.z-2.,2.6),5.)*1.7;vec3 c=uAmb*.6+mix(l,r,smoothstep(-.7,.7,vP.x*.3+vU.y*.8))*(.35+1.5*d*d)+uTop*(.6+1.6*smoothstep(.2,.9,vU.y));float s=smoothstep(.34,.0,length(vU-vec2(-.25,.35)));c+=s*(uTop*5.+(l+r)*2.2+.10);gl_FragColor=vec4(c,a*vA*vK*(.42+.5*d*d+s));}` });
    this.spray = new T.Mesh(q, sm); this.spray.frustumCulled = false; this.spray.renderOrder = 4; this.spray.name = 'spray';
    this.group = new T.Group(); this.group.add(this.mesh, this.spray);
  }
  /** Which walls it mirrors, and how far they have moved along since they were photographed. */
  mirrorOf(m) { const u = this.u; u.uML.value = m.left.texture; u.uMR.value = m.right.texture; u.uMap.value.set(m.z0, m.z1 - m.z0, m.high, m.half); u.uPxm.value = m.left.width / (m.z1 - m.z0); }
  _curve(s, b) { s = clamp(s, 0, SPANS - 1e-4); const i = s | 0, f = s - i, g = 1 - f, w = [g * g * g / 6, (3 * f * f * f - 6 * f * f + 4) / 6, (-3 * f * f * f + 3 * f * f + 3 * f + 1) / 6, f * f * f / 6]; let z = 0, y = 0; for (let k = 0; k < 4; k++) { z += w[k] * lerp(SWELL[i + k][0], BARREL[i + k][0], b); y += w[k] * lerp(SWELL[i + k][1], BARREL[i + k][1], b); } this._o ||= [0, 0]; this._o[0] = z; this._o[1] = y; return this._o; }
  /** The same surface, for whoever rides on it: writes the point x across, s along the skin (4 the foot, 6 the face, 9 the lip, 11 the crest). */
  at(x, s, v) { const u = this.u, B = u.uB.value, H = u.uH.value, t = u.uT.value, b = clamp(B.x + B.y * Math.sin(x * B.z + B.w)), c = this._curve(s, b), k = .42 + .58 * Math.min(H / 3.2, 1.25), f = clamp((s - 1) / 3), front = f * f * (3 - 2 * f), tall = H * (1 + .085 * Math.sin(x * .93 + t * 1.1) + .05 * Math.sin(x * 2.3 - t * 1.6)); return v.set(x, c[1] * tall, c[0] * lerp(1, k, front) + u.uZ.value + front * (.42 * Math.sin(x * .8 + t * .9) + .10 * x * u.uOut.value)); }
  /** Which way is out of the water there. */
  out(x, s, v) { const a = this._a ||= new T.Vector3(), b = this._b ||= new T.Vector3(), c = this._c ||= new T.Vector3(); this.at(x, s, a); this.at(x + .1, s, b).sub(a); this.at(x, s + .1, c).sub(a); return v.crossVectors(b, c).normalize(); }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.spray.geometry.dispose(); this.spray.material.dispose(); }
}
