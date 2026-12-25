// The face of the building, for js/ways/race.js. It is built lying down: x across, y out of the wall, -z towards the street,
// and the group is stood up afterwards, so that the wall can be the ground under the camera.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SKY } from '../../engine/kit.js';
import { clamp, ease, lerp, rng, span } from '../../engine/maths.js';

export const BAY = 3.6, FLOOR = 3.4, GLASS = -.085, LONG = 163;
const HEAD = .44;                                              // how much of every floor is concrete, at the top of it

// ---------------------------------------------------------------- what every surface here shares
export const COMMON = /* glsl */`${SKY}
uniform sampler2D uNoise, uPath; uniform float uNow, uTip, uHeat; uniform vec3 uHot, uDot[6]; uniform vec4 uNeon[3]; uniform vec3 uNeonC[3];
varying vec3 vP, vW; uniform mat4 uUp;
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 toWorld(vec3 d){return vec3(d.x,d.z,-d.y);}
vec3 toWall(vec3 d){return vec3(d.x,-d.z,d.y);}
vec3 haze(vec3 c,vec3 d,float L){float T=exp(-L*.0021);return c*T+(hazeCol(d)*.92+vec3(.030,.030,.030))*(1.-T);}
// the street across the way, for things that shine: lit floors against the sky
vec3 across(vec3 w){float e=w.y;vec3 c=e>-.02?sky(w):mix(vec3(.030,.040,.044),vec3(.10,.062,.035),clamp(-e*1.4,0.,1.));
  float az=atan(w.x,-w.z),t=h2(vec2(floor(az*9.),4.)),top=.10+.42*t;
  if(e<top&&w.z<.4){vec2 q=vec2(az*62.,e*74.),id=floor(q),f=abs(fract(q)-.5);float on=step(.72,h2(id));vec3 l=mix(vec3(1.,.55,.22),vec3(.35,.75,1.),step(.62,h2(id+7.)));
    vec3 b=mix(vec3(.012,.026,.034),vec3(.05,.03,.02),smoothstep(.2,-.6,e));c=mix(b,b+l*1.5,on*step(f.x,.34)*step(f.y,.27));}
  return c;}
vec3 soft(vec3 w){float e=w.y,az=atan(w.x,-w.z),g=exp(-az*az*3.);vec3 c=mix(vec3(.055,.045,.036),vec3(.020,.075,.098),smoothstep(-.35,.25,e));return c+vec3(1.,.27,.05)*g*.42*exp(-abs(e-.10)*4.)+vec3(.11,.14,.15)*exp(-pow((e+.05)*3.,2.));}
vec4 way(float z){return texture2D(uPath,vec2(clamp(-z/${LONG.toFixed(1)},0.,1.),.5));}      // x: where the crack is, y: how wide, z,w: spare
float torn(vec3 p,out float d){vec4 w=way(p.z);d=abs(p.x-w.x);float back=uTip+p.z;return smoothstep(0.,1.1,back);}           // how open the crack is here
bool lit(vec2 id){return id.x==0.?mod(id.y,6.)==1.:h2(id*1.7+3.)<.13;}
vec3 lamp(vec2 id){float k=h2(id+31.);vec3 c=k<.86?mix(vec3(1.,.52,.20),vec3(1.,.70,.40),h2(id+5.)):vec3(.46,.76,1.);return c*(.75+.75*h2(id+77.));}
vec3 lights(vec3 p,vec3 n){vec3 L=vec3(0.),d=uHot-p;float q=dot(d,d);L+=vec3(1.,.50,.17)*uHeat*max(dot(n,d)/sqrt(q+.01)*.7+.3,0.)/(.22+q);
  for(int i=0;i<3;i++){vec3 e=uNeon[i].xyz-p;e.z=sign(e.z)*max(abs(e.z)-uNeon[i].w,0.);float r=dot(e,e);L+=uNeonC[i]*max(dot(n,e)/sqrt(r+.02)*.65+.35,0.)/(.7+r);}return L;}
float shade(vec3 p){float s=1.;for(int i=0;i<6;i++){vec3 d=p-uDot[i];float r=dot(d,d);s*=1.-.80*exp(-r*17.);}return s;}
`;
const VERT = (extra = '', move = '') => `attribute vec3 aCol;attribute float aKind;varying vec3 vN,vC;varying float vK;flat varying vec2 vS;${extra}${'varying vec3 vP,vW;'}
void main(){vec4 p=vec4(position,1.);vec3 n=normal;vS=vec2(0.);
#ifdef USE_INSTANCING
  p=instanceMatrix*p;vS=vec2(instanceMatrix[3].z,1.);
#endif
  ${move}vP=p.xyz;vN=n;vC=aCol;vK=aKind;vW=(modelMatrix*p).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
// kinds: 0 concrete, 1 painted or bare metal, 2 light, 3 rubber and cable
const SOLID = /* glsl */`uniform float uLamp;varying vec3 vN,vC;varying float vK;flat varying vec2 vS;
void main(){vec3 n=normalize(vN),v=toWall(cameraPosition-vW);float D=length(v);v/=D;vec3 p=vP;
  if(vK>1.5&&vK<2.5){gl_FragColor=vec4(vC,1.);return;}
  vec3 a=abs(n);vec2 q=a.y>.6?p.xz:a.x>a.z?p.yz:p.xy;float far=smoothstep(26.,70.,D);
  vec4 A=texture2D(uNoise,q*.055),B=texture2D(uNoise,q*.31+.3),C=texture2D(uNoise,q*1.9),F=texture2D(uNoise,q*7.3);float run=texture2D(uNoise,vec2(p.x*.92,p.z*.11)).g,run2=mix(texture2D(uNoise,vec2(p.x*3.1,p.z*.10)).b,.5,.55);
  float grain=mix(C.r*.55+F.g*.45,.5,far),metal=step(.5,vK)*step(vK,1.5),rub=step(2.5,vK);
  vec3 c=vC*(.70+.34*A.r)*(.86+.28*grain);
  float wet=.0;
  if(metal<.5&&rub<.5){float dark=smoothstep(.40,.66,run*.75+A.b*.25);c*=1.-.48*dark;wet=.45+.55*dark;
    n=normalize(n+(vec3(C.g-.5,0.,C.r-.5)*.12+vec3(F.r-.5,0.,F.b-.5)*.07)*(1.-smoothstep(3.,16.,D)));
  }else if(metal>.5){c*=1.-.25*smoothstep(.52,.70,run);wet=.8;n=normalize(n+vec3(C.g-.5,0.,C.r-.5)*.07*(1.-smoothstep(3.,16.,D)));}
  else{c*=.8;wet=.35;}
  float d=9.,op=0.;
#ifndef GROUND
  op=torn(p,d);
#endif
  float near=exp(-d*3.2)*op;
  c*=1.-.45*exp(-d*d*9.)*op*(1.-metal);                                       // soot where it tore
  vec3 wn=toWorld(n),wv=toWorld(v),amb=vec3(.070,.135,.160)*(.50+.50*(wn.y*.5+.5))+vec3(.36,.180,.110)*max(-wn.z*.8+.2,0.)*.14;
  amb*=smoothstep(-.16,.06,p.y)*.55+.45;
  vec2 cell=vec2(floor(p.x/${BAY.toFixed(2)}+.5),floor(-p.z/${FLOOR.toFixed(2)}));vec3 spill=vec3(0.);
#ifdef GROUND
  amb=vec3(.050,.085,.10)+vec3(.20,.075,.03)*smoothstep(0.,9.,p.y);for(int i=0;i<2;i++){vec3 e=vec3(i==0?-4.6:5.4,5.2,uLamp)-p;float rr=dot(e,e);spill+=vec3(1.,.56,.22)*9.*max(dot(n,e)/sqrt(rr),0.)/(1.+rr);}
#else
  if(lit(cell)){float zz=-p.z/${FLOOR.toFixed(2)}-cell.y;vec2 e=vec2(max(abs(p.x-cell.x*${BAY.toFixed(2)})-1.5,0.),max(${HEAD.toFixed(2)}-zz*${FLOOR.toFixed(2)},0.));spill=lamp(cell)*.62*exp(-dot(e,e)*7.)*(.35+.65*smoothstep(.14,-.06,p.y));}
#endif
  vec3 L=amb+lights(p,n)+spill;
  float s=shade(p);vec3 col=c*L*s;
  vec3 r=reflect(-v,n);float f=.03+.97*pow(1.-clamp(dot(n,v),0.,1.),5.);
  col+=soft(toWorld(r))*f*(.25+wet)*mix(1.25,1.6,metal)*s*(.85+.25*C.r);
  vec3 hd=uHot-p,hv=normalize(normalize(hd)+v);col+=vec3(1.,.55,.22)*uHeat*pow(max(dot(n,hv),0.),mix(38.,90.,metal))*(.25+wet)*.55/(.3+dot(hd,hd));
  for(int i=0;i<3;i++){vec3 e=uNeon[i].xyz-p;e.z=sign(e.z)*max(abs(e.z)-uNeon[i].w,0.);col+=uNeonC[i]*pow(max(dot(n,normalize(normalize(e)+v)),0.),44.)*(.2+wet)*.9/(.6+dot(e,e));}
  col+=vec3(1.,.36,.09)*near*.16*(1.-metal)*grain;
  gl_FragColor=vec4(haze(col,-wv,D),1.);}`;
// The glass, all of it at once: a room behind every pane, the city in front of it, and tonight's rain running down it.
const PANE = /* glsl */`uniform sampler2D tDiffuse;varying vec4 vU;
vec3 room(vec3 P,vec3 d,vec3 dim,vec2 id,vec3 L){vec3 t=vec3(d.x>0.?(dim.x-P.x)/d.x:-P.x/min(d.x,-1e-4),d.y>0.?(dim.y-P.y)/d.y:-P.y/min(d.y,-1e-4),dim.z/max(d.z,1e-4));float m=min(t.x,min(t.y,t.z));vec3 q=P+d*m,r=q/dim;
  float s=h2(id+5.),dl=distance(q,vec3(.5,.95,.42)*dim),lev=2.3/(1.+dl*dl*.42);vec3 wall=mix(vec3(.52,.34,.20),vec3(.30,.34,.32),step(.7,h2(id+13.)));
  float n=texture2D(uNoise,q.xy*.4+q.zz*.3+s).g;
  if(m==t.y){if(d.y>0.){vec2 k=abs(r.xz-vec2(.5,.42));return k.x<.30&&k.y<.035?L*9.:L*wall*(.42+.3*n)*lev*.7;}
    float bd=abs(fract(q.x*6.)-.5);vec3 fl=vec3(.24,.15,.085)*(.6+.8*n)*(.7+.3*smoothstep(.02,.08,bd));vec2 rug=abs(r.xz-vec2(.52,.52));if(rug.x<.28&&rug.y<.22)fl=mix(vec3(.30,.05,.04),vec3(.05,.12,.16),step(.5,s))*(.6+.6*n);return L*fl*lev;}
  float u=m==t.z?r.x:r.z,v=r.y;vec3 c=L*wall*lev*(.75+.35*n);
  if(m==t.z){float door=step(abs(u-.80),.085)*step(v,.66);if(door>0.)c=L*vec3(.17,.10,.06)*lev*(.8+.2*step(.02,abs(fract(v*5.)-.5)));
    vec2 k=(vec2(u,v)-vec2(.30,.60))/vec2(.13,.13);if(max(abs(k.x),abs(k.y))<1.)c=h2(id+19.)<.34?vec3(.25,.75,1.)*2.2*(.5+.6*n):mix(vec3(.45,.14,.06),vec3(.08,.20,.22),n*1.4)*L*lev;
    float col=floor(u*9.),hh=.16+.17*h2(vec2(col,id.y));if(v<hh&&u<.66)c*=.18+.4*h2(vec2(col,7.));
    if(h2(id+41.)<.55){vec2 w=vec2((u-.56)*dim.x,v*dim.y);float body=min(length((w-vec2(0.,1.62))*vec2(1.,.86))-.125,max(abs(w.x)-.20-.05*smoothstep(1.5,1.2,w.y),abs(w.y-.72)-.74)-.04);c=mix(c*.08,c,smoothstep(-.01,.02,body));}}
  else{float sh=step(.10,abs(fract(v*4.6)-.5));if(u>.30&&u<.86&&v<.78){float bk=floor(u*70.);c*=mix(.20,.35+.9*h2(vec2(bk,floor(v*4.6))),sh);}}
  return c;}
void main(){vec3 v=toWall(cameraPosition-vW);float D=length(v);v/=D;vec3 p=vP;vec2 g=vec2(p.x/${BAY.toFixed(2)}+.5,-p.z/${FLOOR.toFixed(2)}),id=floor(g),f=g-id;float px=max(fwidth(p.x),fwidth(p.z)),far=smoothstep(.004,.022,px);
  vec3 n=vec3(0.,1.,0.);float spec=0.,film=0.;
  // rain: fat drops that hang, and runs that have joined up and go down in jerks
  float R=texture2D(uNoise,vec2(p.x*2.7+.05*texture2D(uNoise,p.xz*vec2(1.,.5)).g,p.z*.17+uNow*.21)).b,Q=texture2D(uNoise,vec2(p.x*1.1,p.z*.05+uNow*.045)).g;film=smoothstep(.56,.66,R*.7+Q*.35);
  float R2=texture2D(uNoise,vec2((p.x+.012)*2.7+.05*texture2D(uNoise,p.xz*vec2(1.,.5)).g,p.z*.17+uNow*.21)).b;n.x+=(R-R2)*1.5*film;n.z+=(texture2D(uNoise,p.xz*2.1).r-.5)*.10*film;
  if(far<1.)for(int k=0;k<2;k++){float S=k==0?15.:31.;vec2 q=p.xz*S+vec2(0.,k==0?0.:uNow*.7),i=floor(q),o=fract(q)-.5;vec2 c=(vec2(h2(i),h2(i+9.))-.5)*.55;float r=.10+.24*h2(i+3.);vec2 e=(o-c)*vec2(1.,.80);float l=length(e);if(h2(i+21.)<.17&&l<r){float w=smoothstep(r,r*.55,l)*(1.-far);n.xz+=e/r*1.15*w*smoothstep(0.,r*.4,l);spec+=w*smoothstep(.45,.0,length(e/r-vec2(-.28,.34)))*.8;}}
  n=normalize(n);
  // look in
  vec3 c=vec3(0.),dr=normalize(vec3(-v.x+n.x*.20,-v.z+n.z*.20,v.y));vec2 fr=vec2(f.x*${BAY.toFixed(2)},(1.-f.y)*${FLOOR.toFixed(2)});float k=h2(id+61.);
  if(lit(id)){vec3 L=lamp(id);c=room(vec3(fr,0.),dr,vec3(${BAY.toFixed(2)},${FLOOR.toFixed(2)},4.6),id,L);
    vec2 cu=fr+dr.xy*.16/max(dr.z,.12);float cl=abs(cu.x/${BAY.toFixed(2)}-.5);                                                              // curtains, or blinds, a hand behind the glass
    if(k<.60){float edge=.27+.10*h2(id+3.);if(cl>edge){float w=.5+.5*sin(cu.x*26.+sin(cu.y*2.)*1.2);c=L*vec3(.46,.24,.10)*mix(.16+.34*w,.32,far);}}
    
  }else{c=vec3(.0022,.0040,.0052);if(k<.12){vec3 rr=room(vec3(fr,0.),dr,vec3(${BAY.toFixed(2)},${FLOOR.toFixed(2)},4.6),id,vec3(.05,.09,.11));c+=rr*.55;}}
  vec4 dirt=texture2D(uNoise,p.xz*.35+id*.17);float ed=max(smoothstep(1.02,1.5,abs(f.x-.5)*${BAY.toFixed(2)}),smoothstep(.42,.0,(f.y*${FLOOR.toFixed(2)}-${HEAD.toFixed(2)})));float dd=clamp(.05+.14*smoothstep(.45,.7,dirt.g)+.30*ed*dirt.r,0.,1.);c*=1.-.50*dd;c*=1.-.15*film;
  // look back out
  float F=.035+.965*pow(1.-clamp(dot(n,v),0.,1.),5.);vec4 u=vU;u.xy+=vec2(n.x,-n.z)*.10*u.w*(1.-.6*far);vec3 re=vec3(0.);for(int i=0;i<4;i++){float a=float(i)*1.6+h2(gl_FragCoord.xy)*.5;re+=min(texture2DProj(tDiffuse,vec4(u.xy+vec2(cos(a),sin(a))*.0016*u.w,u.zw)).rgb,vec3(14.));}re*=.25;
  c+=re*(F*1.35+.012)*(1.-.35*dd);c+=across(toWorld(reflect(-v,n)))*F*(1.-far)*.30*step(.02,abs(n.x)+abs(n.z));
  vec3 li=lights(p,n);c+=li*(vec3(.010,.014,.016)*(1.+dd*3.)+spec*.05)+spec*vec3(.10,.17,.20)*.8;
  vec3 hd=uHot-p;c+=vec3(1.,.55,.22)*uHeat*pow(max(dot(n,normalize(normalize(hd)+v)),0.),220.)*1.6/(.25+dot(hd,hd));
  for(int i=0;i<3;i++){vec3 e=uNeon[i].xyz-p;e.z=sign(e.z)*max(abs(e.z)-uNeon[i].w,0.);c+=uNeonC[i]*(pow(max(dot(n,normalize(normalize(e)+v)),0.),160.)*1.5/(.5+dot(e,e)));}
  // two long tubes on the tower opposite, sliding by in the glass
  {vec3 q=reflect(-v,n);float k=9./max(q.y,.05);vec2 w=p.xz+q.xz*k;for(int i=0;i<2;i++){float x=i==0?-6.4:7.6,seg=smoothstep(.05,.10,abs(fract(w.y/34.+float(i)*.4)-.5)-.12),d=abs(w.x-x);c+=(i==0?vec3(1.,.16,.42):vec3(.12,.75,1.))*(exp(-d*d*9.)*1.7+exp(-d*1.6)*.12)*seg*F*3.2*smoothstep(.05,.16,q.y);}}
  // the pane goes white with cracks as the edge passes, and nearest to it there is no pane left
  float d,op=torn(p,d);if(op>0.&&d<2.4){vec2 q=vec2(d*sign(p.x-way(p.z).x),p.z);float wide=(.75+.45*h2(id+8.))*op;vec2 cg=q*vec2(5.6,3.4),ci=floor(cg);float d1=9.,d2=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(float(x),float(y));vec2 e=o+vec2(h2(ci+o),h2(ci+o+17.))-(cg-ci);float l=dot(e,e);if(l<d1){d2=d1;d1=l;}else if(l<d2)d2=l;}
    float w=sqrt(d2)-sqrt(d1),line=1.-smoothstep(.0,.055+px*3.,w);float reach=smoothstep(wide,wide*.35,d);line*=reach;
    float gone=step(d,(.20+.26*h2(floor(cg*.7)))*op);c=mix(c,c*.35+vec3(.40,.62,.70)*(.10+.75*F)+li*.05,line*.60);c+=vec3(1.,.42,.13)*line*exp(-d*2.6)*.22;c*=1.-.90*gone;c+=vec3(1.,.38,.10)*gone*.05;}
  c*=mix(1.,shade(p),.75);
  gl_FragColor=vec4(haze(c,-toWorld(v),D),1.);}`;

// ---------------------------------------------------------------- solids
/** Collects parts into one mesh with a colour and a kind for every part. */
export class Mason {
  constructor() { this.P = []; this.N = []; this.C = []; this.K = []; this.c = new T.Color(); this.m = new T.Matrix4(); this.e = new T.Euler(); this.q = new T.Quaternion(); this.v = new T.Vector3(); this.s = new T.Vector3(1, 1, 1); this.nm = new T.Matrix3(); this.t = new T.Vector3(); this.base = new T.Matrix4(); }
  add(g, x, y, z, col, kind = 0, rx = 0, ry = 0, rz = 0) {
    const h = g.index ? g.toNonIndexed() : g, p = h.attributes.position, n = h.attributes.normal; this.m.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), this.s).premultiply(this.base); this.nm.getNormalMatrix(this.m); const c = Array.isArray(col) ? { r: col[0], g: col[1], b: col[2] } : this.c.set(col);
    for (let i = 0; i < p.count; i++) { this.t.fromBufferAttribute(p, i).applyMatrix4(this.m); this.P.push(this.t.x, this.t.y, this.t.z); this.t.fromBufferAttribute(n, i).applyMatrix3(this.nm).normalize(); this.N.push(this.t.x, this.t.y, this.t.z); this.C.push(c.r, c.g, c.b); this.K.push(kind); }
    if (h !== g) h.dispose(); g.dispose(); return this;
  }
  /** a box with its edges taken off */
  box(w, h, d, x, y, z, col, kind = 0, b = .012, rx = 0, ry = 0, rz = 0) { return this.add(b > .009 ? chamfer(w, h, d, b) : new T.BoxGeometry(w, h, d), x, y, z, col, kind, rx, ry, rz); }
  rod(r, l, x, y, z, col, kind = 1, axis = 'z', seg = 12) { const g = new T.CylinderGeometry(r, r, l, seg); return this.add(g, x, y, z, col, kind, axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0); }
  line(pts, r, col, kind = 3, seg = 30) { return this.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), seg, r, 6), 0, 0, 0, col, kind); }
  done() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.N, 3)); g.setAttribute('aCol', new T.Float32BufferAttribute(this.C, 3)); g.setAttribute('aKind', new T.Float32BufferAttribute(this.K, 1)); return g; }
}
function chamfer(w, h, d, b) {
  const H = [w / 2, h / 2, d / 2]; b = Math.min(b, H[0] * .8, H[1] * .8, H[2] * .8); const I = H.map(v => v - b), P = [], N = [];
  const quad = (a, c, e, f) => { const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [e[0] - a[0], e[1] - a[1], e[2] - a[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const L = Math.hypot(...n) || 1, m = [0, 1, 2].map(i => (a[i] + c[i] + e[i] + f[i]) / 4), s = n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0 ? -1 : 1; n = n.map(k => k / L * s); const o = s > 0 ? [a, c, e, a, e, f] : [a, e, c, a, f, e]; for (const p of o) { P.push(...p); N.push(...n); } };
  for (let a = 0; a < 3; a++) { const o = (a + 1) % 3, c = (a + 2) % 3; for (const s of [-1, 1]) { const q = (i, j) => { const v = []; v[a] = s * H[a]; v[o] = i * I[o]; v[c] = j * I[c]; return v; }; quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1));
    for (const t of [-1, 1]) { const e = (j, x) => { const v = []; v[a] = x ? s * H[a] : s * I[a]; v[o] = x ? t * I[o] : t * H[o]; v[c] = j * I[c]; return v; }; quad(e(-1, 1), e(1, 1), e(1, 0), e(-1, 0)); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return g;
}
const STONE = ['#69717a', '#646c74', '#6e767c'], ALU = '#2b3236';

/** One storey, eleven windows wide. Three of these, drawn over and over, are the building. */
function storey(seed) {
  const r = rng(seed), M = new Mason();
  for (let i = -5; i <= 5; i++) {
    const x = i * BAY, px = x + BAY / 2, stone = STONE[r() * 3 | 0];
    M.box(BAY - .34, .10, HEAD - .07, x, -.055, -HEAD / 2, '#3b444a', 0, .012);                    // the edge of the floor
    M.box(BAY - .34, .085, .045, x, -.045, -HEAD - .005, ALU, 1, .008); M.box(BAY - .34, .085, .045, x, -.045, -.020, ALU, 1, .008);
    M.box(.36, .30, FLOOR - .016, px, .030, -FLOOR / 2, stone, 0, .035);                           // the rib between two panes
    for (const q of [-1, 1]) M.box(.035, .10, FLOOR - HEAD, px + q * .195, -.040, -(HEAD + FLOOR) / 2, ALU, 1, .008);
  }
  return M.done();
}

/** What thirty years of tenants have bolted on: air conditioners, pipes, dishes, cables. at: [[x, s, w]] are the ones in the way. */
function bolted(seed, at, upto) {
  const r = rng(seed), M = new Mason();
  const cooler = (x, s, w = .92, tint = '#a9a79c') => {
    const z = -s, d = w * .72, h = .36, y = .06 + h / 2; for (const q of [-1, 1]) { M.box(.045, .05, d + .22, x + q * w * .36, .03, z, '#4d4a45', 1, .006); M.box(.04, .22, .04, x + q * w * .36, .12, z - d / 2 - .06, '#4d4a45', 1, .006); }
    M.box(w, h, d, x, y, z, tint, 1, .035); const top = y + h / 2; M.box(w * .94, .012, d * .92, x, top + .004, z, '#8f8d84', 1, .005);
    const R = d * .36, fx = x - w * .13; M.add(new T.CylinderGeometry(R, R, .014, 30), fx, top + .010, z, '#0b0c0d', 3); for (let i = 1; i <= 5; i++) M.add(new T.TorusGeometry(R * i / 5, .0065, 4, 24), fx, top + .040, z, '#c2c0b6', 1, Math.PI / 2); for (let i = 0; i < 8; i++) M.box(R * 2, .007, .007, fx, top + .036, z, '#c2c0b6', 1, .002, 0, i * Math.PI / 8);
    for (let i = 0; i < 5; i++) M.box(R * .86, .010, R * .32, fx + Math.cos(i * 1.2566) * R * .46, top + .020, z + Math.sin(i * 1.2566) * R * .46, '#2b2d2e', 1, .003, .3, -i * 1.2566); M.add(new T.CylinderGeometry(R * .2, R * .2, .03, 16), fx, top + .028, z, '#3a3c3d', 1);
    for (let i = 0; i < 9; i++) M.box(w * .17, .010, .010, x + w * .34, top + .012, z - d * .34 + i * d * .085, '#33383a', 1, .003); M.box(w * .16, .010, d * .13, x + w * .34, top + .013, z + d * .39, '#b8452a', 1, .003);
    M.line([[x + w * .5, .16, z - d * .2], [x + w * .5 + .16, .10, z - d * .35], [x + w * .5 + .10, .035, z - d], [x + w * .5 + .13, .03, z - d - .9]], .014, '#15171a'); M.line([[x + w * .5, .24, z], [x + w * .5 + .10, .20, z + .12], [x + w * .5 + .22, .05, z + .5], [x + w * .5 + .2, -.02, z + .8]], .019, '#cfc9bb');
  };
  for (const [x, s, w] of at) cooler(x, s, w, ['#a9a79c', '#8f988f', '#b3a78f'][r() * 3 | 0]);
  for (let f = 2; f < upto; f++) for (const i of [-3, -2, 2, 3]) if (r() < .06) cooler(i * BAY + (r() - .5) * 1.2, f * FLOOR + .3, .86, '#7c8688');
  M.rod(.045, upto * FLOOR, -1.80 + .02, .235, -upto * FLOOR / 2, '#39424a', 1, 'z', 10); for (let f = 0; f < upto; f += 2) M.box(.16, .03, .06, -1.78, .19, -f * FLOOR - 1.9, '#2f373c', 1, .005);
  return M.done();
}
/** A neon blade standing out from the wall, read on the way down. */
function blade(M, x, s, text, col, r) {
  const n = text.length, h = 1.02, L = n * .92 + .5, zc = -(s + L / 2); M.box(.20, h, L, x, .62 + h / 2 - .1, zc, '#1b2226', 1, .03); M.box(.24, .06, L + .06, x, .62 + h - .08, zc, '#59463a', 1, .012); M.box(.24, .06, L + .06, x, .50, zc, '#59463a', 1, .012);
  for (const q of [-.4, 0, .4]) M.rod(.028, .56, x, .26, zc + q * L, '#4a4f52', 1, 'y'); for (const q of [-.055, .055]) M.rod(.017, L - .1, x + q, .62 + h - .03, zc, col.toArray().map(v => v * 1.6 + .05), 2, 'z', 8); return { x, y: 1.05, z: zc, half: L / 2, w: L, h };
}

// ---------------------------------------------------------------- the crack
/** Where it goes, and how far it has got: one table that the picture and the film both read. */
export function route(seed = 41) {
  const n = 1024, a = new Float32Array(n * 4), r = rng(seed), lane = s => .42 * Math.sin(s * .105 + .4) + .22 * Math.sin(s * .243) * span(s, 0, 6); let j = 0, k = 0;
  for (let i = 0; i < n; i++) { const s = i / (n - 1) * LONG; if (i % 2 === 0) { j = k; k = (r() - .5) * .34; } a[i * 4] = lane(s) + (i % 2 ? k : (j + k) / 2); a[i * 4 + 1] = .055 + r() * .075; a[i * 4 + 2] = r(); a[i * 4 + 3] = 1; }
  const tex = new T.DataTexture(a, n, 1, T.RGBAFormat, T.FloatType); tex.magFilter = tex.minFilter = T.LinearFilter; tex.needsUpdate = true;
  return { tex, lane, at: s => { const q = clamp(s / LONG) * (n - 1), i = Math.min(q | 0, n - 2); return lerp(a[i * 4], a[i * 4 + 4], q - i); }, wide: s => a[(clamp(s / LONG) * (n - 1) | 0) * 4 + 1] };
}

/** Everything the tearing edge throws, all worked out on the graphics card from one clock. born(s) says when the edge passed s. */
function thrown(U, path, born, from, to, burst) {
  const r = rng(77), parts = [];
  const cloud = (n, geo, frag, set, o = {}) => {
    const g = new T.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); const A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const s = lerp(from, to, Math.pow(r(), .9)), q = set(s); A.set(q.at ? [q.at[0], q.at[1], q.at[2], q.t] : [path.at(s) + q.x, q.y, -s, born(s) + (q.late || 0)], i * 4); B.set([...q.v, q.life], i * 4); C.set([r() * 6.28, (r() - .5) * 2 * (q.spin || 10), q.size, r()], i * 4); }
    for (const [k, a] of [['iA', A], ['iB', B], ['iC', C]]) g.setAttribute(k, new T.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: U, vertexShader: `attribute vec4 iA,iB,iC;varying vec3 vP,vW,vN;varying vec2 vQ;varying float vL;flat varying float vR;uniform float uNow,uG;
      mat3 rot(vec3 a,float t){float c=cos(t),s=sin(t);vec3 k=normalize(a);return mat3(c+k.x*k.x*(1.-c),k.x*k.y*(1.-c)+k.z*s,k.x*k.z*(1.-c)-k.y*s,k.y*k.x*(1.-c)-k.z*s,c+k.y*k.y*(1.-c),k.y*k.z*(1.-c)+k.x*s,k.z*k.x*(1.-c)+k.y*s,k.z*k.y*(1.-c)-k.x*s,c+k.z*k.z*(1.-c));}
      void main(){float t=uNow-iA.w,life=iB.w;vR=iC.w;vL=clamp(t/life,0.,1.);vQ=uv;if(t<0.||t>life){gl_Position=vec4(2.,2.,2.,1.);return;}
        float dr=${(o.drag ?? .6).toFixed(2)};vec3 c=iA.xyz+iB.xyz*(1.-exp(-dr*t))/dr;c.z-=${(o.fall ?? 4.9).toFixed(2)}*t*t;vec4 w;
        ${o.sprite ? `w=modelMatrix*vec4(c,1.);vec4 e=viewMatrix*w;float a=iC.x+iC.y*t*.12;vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy);e.xy+=q*iC.z*(${o.grow || '1.'});vP=c;vW=w.xyz;vN=vec3(0.,1.,0.);gl_Position=projectionMatrix*e;` : `mat3 M=rot(vec3(sin(iC.x),cos(iC.x),sin(iC.x*3.)),iC.x*4.+iC.y*t);vec3 q=M*(${o.skew ? 'vec3(position.x+position.z*(fract(iC.w*7.3)-.5)*1.8,0.,position.z)' : 'position'}*iC.z*vec3(1.,1.,.5+iC.w*${o.skew ? '1.6' : '1.'}));vN=M*normal;vP=c+q;w=modelMatrix*vec4(vP,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;`}}`, fragmentShader: frag, transparent: !!o.glow || !!o.sprite, depthWrite: !o.glow && !o.sprite, side: T.DoubleSide, blending: o.glow ? T.AdditiveBlending : T.NormalBlending })); m.frustumCulled = false; m.renderOrder = o.order || 3; parts.push(m); return m;
  };
  // splinters of window: mostly you see what they catch
  const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, -.3, .55, 0, -.42, .12, 0, .62], 3)); tri.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); tri.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, .5, 1], 2));
  cloud(1500, tri, `${COMMON}varying vec3 vN;varying vec2 vQ;varying float vL;flat varying float vR;void main(){vec3 n=normalize(vN),v=normalize(toWall(cameraPosition-vW));if(dot(n,v)<0.)n=-n;n=normalize(n+vec3(vQ.x-.5,0.,vQ.y-.4)*.25);vec3 r=reflect(-v,n);float F=.06+.94*pow(1.-abs(dot(n,v)),4.);vec3 k=vec3(vQ.y,(1.-vQ.y)*.5+vQ.x-.5,(1.-vQ.y)*.5-vQ.x+.5);float e=min(k.x,min(k.y,k.z)),edge=1.-smoothstep(.0,.045+.25*fwidth(e),e);vec3 c=soft(toWorld(r))*F*1.3+across(toWorld(r))*F*.5+vec3(1.,.60,.26)*uHeat*1.6*pow(max(dot(r,normalize(uHot-vP)),0.),24.)/(.5+dot(uHot-vP,uHot-vP));c+=(vec3(.05,.11,.13)+lights(vP,n)*.16)*edge*(.4+.6*vR)+lights(vP,n)*.012;c*=smoothstep(.25,.9,length(cameraPosition-vW));gl_FragColor=vec4(c,1.);}`,
    s => { const a = r() * 6.28, k = r(); return { x: Math.cos(a) * .3, y: .02, v: [Math.cos(a) * (.5 + 2.6 * k), 1.0 + 4.2 * r() * r() + k, 1.5 - 5 * r()], life: 1.5, size: .014 + .085 * r() ** 3, spin: 16 }; }, { fall: 3.2, drag: .5, glow: true, skew: true });
  // concrete
  const rock = new T.IcosahedronGeometry(.5, 1), p = rock.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = .74 + .22 * Math.sin(a * 9 + b * 5 + c * 11) + .12 * Math.sin(a * 23 - b * 31 + c * 17); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .8, p.getZ(i) * k); } rock.computeVertexNormals();
  const early = (s, q) => { const k = r(); return k < .10 ? { ...q, size: q.size * .55, at: [lerp(.55, path.at(0), r()) + (r() - .5) * .2, -2.6 * r() ** 1.4, .06], t: .10 + .28 * r(), v: [(r() - .5) * 1.6, (r() - .3) * 1.4, 1.2 + 2.4 * r()] } : k < .34 ? (a => ({ ...q, at: [path.at(to) + Math.cos(a) * .6, .86 + Math.sin(a) * .5, -to + .05], t: burst + r() * .07, v: [Math.cos(a) * (1 + 4 * r()), Math.sin(a) * (1 + 4 * r()), 2.5 + 7 * r()] }))(r() * 6.28) : q; };
  cloud(360, rock, `${COMMON}varying vec3 vN;varying vec2 vQ;varying float vL;flat varying float vR;void main(){vec3 n=normalize(vN);vec4 A=texture2D(uNoise,vQ*2.+vR),B=texture2D(uNoise,vQ*7.+vR);n=normalize(n+(vec3(A.r,A.g,A.b)-.5)*1.1);vec3 c=mix(vec3(.20,.19,.175),vec3(.33,.30,.26),vR)*(.4+A.r*.7+B.g*.5);vec3 w=toWorld(n);vec3 L=vec3(.07,.135,.16)*(.6+.4*w.y)+vec3(.36,.165,.09)*max(-w.z*.7+.3,0.)*.45+lights(vP,n);gl_FragColor=vec4(c*L,1.);}`,
    s => { const a = r() * 6.28, k = r(); return early(s, { x: Math.cos(a) * .16, y: .03, v: [Math.cos(a) * (.3 + 2.0 * k), .9 + 3.6 * r() * r(), 1.0 - 4 * r()], life: 1.7, size: .014 + .095 * r() ** 4, spin: 9 }); }, { fall: 3.6, drag: .35 });
  // dust, lit from inside the wall
  const quad = new T.PlaneGeometry(1, 1);
  cloud(260, quad, `${COMMON}varying vec2 vQ;varying float vL;flat varying float vR;void main(){vec2 q=vQ-.5;float r=length(q)*2.;if(r>1.)discard;float n=texture2D(uNoise,vQ*.55+vR*3.+vL*.10).r*.65+texture2D(uNoise,vQ*1.7-vR).g*.45;float a=smoothstep(1.,.25,r)*smoothstep(.34,.72,n)*smoothstep(0.,.05,vL)*pow(1.-vL,1.6);vec3 L=vec3(.050,.062,.066)+vec3(1.,.44,.15)*uHeat*.55/(.35+dot(uHot-vP,uHot-vP));L+=lights(vP,vec3(0.,1.,0.))*.10;a*=smoothstep(1.2,3.2,length(cameraPosition-vW));gl_FragColor=vec4(L*(.5+.9*n),a*.34);}`,
    s => early(s, { x: (r() - .5) * .3, y: .06, v: [(r() - .5) * 2.2, .7 + 1.7 * r(), .5 - 2.2 * r()], life: .9 + .7 * r(), size: .55 + .7 * r(), spin: 3 }), { sprite: true, fall: 1.5, drag: 2.2, grow: '.35+1.6*sqrt(vL)', order: 6 });
  // sparks from the wiring
  const streak = new T.PlaneGeometry(.10, 1);
  cloud(420, streak, `${COMMON}varying vec2 vQ;varying float vL;flat varying float vR;void main(){float a=(1.-abs(vQ.x-.5)*2.)*smoothstep(0.,.5,vQ.y)*smoothstep(1.,.8,vQ.y);gl_FragColor=vec4(mix(vec3(9.,3.6,.9),vec3(5.,8.,10.),step(.8,vR))*a*pow(1.-vL,2.)*.8*smoothstep(.9,2.2,length(cameraPosition-vW)),1.);}`,
    s => ({ x: (r() - .5) * .1, y: .02, v: [(r() - .5) * 5, .8 + 4.5 * r(), 1 - 5 * r()], life: .25 + .45 * r(), size: .05 + .10 * r(), spin: 0 }), { sprite: true, glow: true, fall: 4.9, drag: .8, order: 7 });
  return parts;
}

/** The wall, its crack, and what comes out of it. */
export function facade(ctx, city, o) {
  const { kit } = ctx, group = new T.Group(), trash = [], path = o.path, mat = m => (trash.push(m), m), geo = g => (trash.push(g), g);
  const U = { uNoise: city.air.uNoise, uPath: { value: path.tex }, uNow: { value: 0 }, uTip: { value: -9 }, uHeat: { value: 0 }, uHot: { value: new T.Vector3() }, uDot: { value: Array.from({ length: 6 }, () => new T.Vector3(0, 99, 0)) }, uNeon: { value: Array.from({ length: 3 }, () => new T.Vector4(0, -99, 0, 1)) }, uNeonC: { value: Array.from({ length: 3 }, () => new T.Color(0, 0, 0)) } };
  const solid = mat(new T.ShaderMaterial({ uniforms: U, vertexShader: VERT(), fragmentShader: COMMON + SOLID }));
  // the glass
  const pane = kit.wetFloor(BAY * 11 - .1, LONG), mirror = pane.getObjectByName('mirror'); group.add(pane); pane.children[0].visible = false; pane.position.set(0, GLASS, -LONG / 2);
  const flat = []; if (mirror) { const m = mirror.material, was = mirror.onBeforeRender; Object.assign(m.uniforms, U); m.vertexShader = `uniform mat4 textureMatrix;varying vec4 vU;varying vec3 vP,vW;void main(){vU=textureMatrix*vec4(position,1.);vP=vec3(position.x,${GLASS.toFixed(3)},-position.y-${(LONG / 2).toFixed(2)});vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`; m.fragmentShader = COMMON + PANE; m.transparent = false; m.depthWrite = true; m.blending = T.NoBlending; m.needsUpdate = true; mirror.renderOrder = 0;
    mirror.onBeforeRender = (r, s, c) => { city.lite(true); const v = air.map(a => a.visible); air.forEach(a => { a.visible = false; }); try { was.call(mirror, r, s, c); } finally { city.lite(false); air.forEach((a, i) => { a.visible = v[i]; }); } }; }
  else { const g = geo(new T.PlaneGeometry(BAY * 11, LONG).rotateX(-Math.PI / 2)); }
  // the storeys
  const n = Math.ceil(LONG / FLOOR), kinds = [storey(3), storey(8), storey(21)].map(geo), M = new T.Matrix4(); for (let c = 0; c < n; c += 9) kinds.forEach((g, k) => { const at = []; for (let f = c; f < Math.min(n, c + 9); f++) if (f % 3 === k) at.push(f); if (!at.length) return; const I = new T.InstancedMesh(g, solid, at.length); at.forEach((f, i) => I.setMatrixAt(i, M.makeTranslation(0, 0, -f * FLOOR))); I.computeBoundingSphere(); group.add(I); flat.push(I); trash.push(I); });
  const extras = new Mason(); const words = []; (o.signs || []).forEach((s, i) => { const b = blade(extras, s.x, s.s, s.text, new T.Color(s.col)); U.uNeon.value[i].set(s.x, 1.05, b.z, b.half * .8); U.uNeonC.value[i].set(s.col).multiplyScalar(s.k ?? 1.6);
    const c = document.createElement('canvas'); c.width = 1536; c.height = Math.round(1536 * b.h / b.w); const x = c.getContext('2d'); x.fillStyle = '#04060a'; x.fillRect(0, 0, c.width, c.height); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `600 ${c.height * .70}px Futura, "Trebuchet MS", sans-serif`; x.lineJoin = 'round'; [...s.text].forEach((ch, k) => { const X = (k + .5) * c.width * (b.w - .5) / b.w / s.text.length + c.width * .25 / b.w, Y = c.height * .53; x.save(); x.translate(X, Y); x.rotate(-Math.PI / 2 * 0); x.strokeStyle = '#1a1210'; x.lineWidth = c.height * .15; x.strokeText(ch, 0, 0); x.shadowColor = s.col; x.shadowBlur = 34; x.strokeStyle = s.col; x.lineWidth = c.height * .055; x.strokeText(ch, 0, 0); x.shadowBlur = 0; x.strokeStyle = '#fff'; x.globalAlpha = .8; x.lineWidth = c.height * .018; x.strokeText(ch, 0, 0); x.restore(); });
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; trash.push(t); const m = mat(new T.MeshBasicMaterial({ map: t, color: new T.Color(1, 1, 1).multiplyScalar(3.4), toneMapped: false, fog: false })); for (const side of [-1, 1]) { const q = new T.Mesh(geo(new T.PlaneGeometry(b.w - .1, b.h - .12)), m); q.position.set(s.x + side * .108, 1.03, b.z); q.rotation.y = side * Math.PI / 2; group.add(q); words.push(q); } });
  const more = new T.Mesh(geo(extras.done()), solid); if (o.signs?.length) group.add(more); more.frustumCulled = false;
  const bits = new T.Mesh(geo(bolted(5, o.coolers, 26)), solid); bits.frustumCulled = false; group.add(bits);
  // the crack itself: lips that have been forced up, and a dark place with the building's insides in it
  { const r = rng(15), P = [], Q = [], idx = [], N = Math.round(LONG / .13); for (let i = 0; i <= N; i++) { const s = i / N * LONG, w = path.wide(s) * (.8 + r() * .9), a = i * 6; for (const [side, k] of [[-1, 1.55], [-1, 1], [-1, .84], [1, .84], [1, 1], [1, 1.55]]) { const j = side * w * (k > 2 ? k * (.7 + .6 * r()) : k * (.8 + .4 * r())); P.push(path.at(s) + j, 0, -s); Q.push(side * (k > 2 ? 0 : k === 1 ? 1 : 2), r(), s); } if (i < N) for (let k = 0; k < 5; k++) idx.push(a + k, a + k + 1, a + k + 6, a + k + 6, a + k + 1, a + k + 7); }
    const g = geo(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aQ', new T.Float32BufferAttribute(Q, 3)); g.setIndex(idx);
    const m = mat(new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: `attribute vec3 aQ;uniform float uTip;varying vec3 vP,vW,vQ;void main(){vec3 p=position;float back=uTip-aQ.z,o=smoothstep(0.,2.2,back)*(1.+.25*sin(aQ.z*1.7));vec4 dummy;float side=sign(aQ.x),k=abs(aQ.x);p.x+=(o-1.)*0.;float c=aQ.y;p.y=k<.5?-.03:k<1.5?(.02+.13*c*c)*o:(-.05)*o;if(back<0.)p.y=-.4;vQ=vec3(k,c,o);vP=p;vW=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
      fragmentShader: `${COMMON}varying vec3 vQ;void main(){if(vQ.z<.004||vQ.x<.62)discard;vec3 v=toWall(cameraPosition-vW);float D=length(v);v/=D;vec4 A=texture2D(uNoise,vP.xz*.9),B=texture2D(uNoise,vP.xz*4.3);vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));n=toWall(n);if(dot(n,v)<0.)n=-n;n=normalize(n+vec3(B.r-.5,0.,B.g-.5)*.9);vec3 c;
        if(vQ.x>1.55){vec3 q=vP-v*(.55/max(v.y,.25))*.5;float deep=texture2D(uNoise,q.xz*1.3).r;float bar=smoothstep(.05,.0,abs(fract(q.z*2.1)-.5)-.02);c=vec3(.004,.004,.004)+vec3(1.,.30,.06)*(.015+.60*smoothstep(.50,.74,deep))*(.10+uHeat*1.6/(.5+dot(uHot-vP,uHot-vP)));c*=1.-.8*bar;}
        else{c=vec3(.15,.165,.18)*(.5+A.r*.5+B.b*.4);vec3 w=toWorld(n);vec3 L=vec3(.07,.135,.16)*(.6+.4*w.y)+vec3(.36,.165,.09)*max(-w.z*.7+.3,0.)*.42+lights(vP,n);c*=L*shade(vP);c+=vec3(1.,.34,.08)*smoothstep(1.1,1.6,vQ.x)*(.03+uHeat*.5/(.5+dot(uHot-vP,uHot-vP)));}
        gl_FragColor=vec4(haze(c,-toWorld(v),D),1.);}` })), crack = new T.Mesh(g, m); crack.frustumCulled = false; crack.renderOrder = 1; group.add(crack); }
  const air = [...thrown(U, path, o.born, o.from, o.to, o.burst ?? 99), ...flat]; air.forEach(a => { if (a.parent !== group) { group.add(a); trash.push(a.geometry, a.material); } });
  return { group, U, solid, mirror, dispose() { group.removeFromParent(); if (mirror) { kit.mirrors.delete(mirror); mirror.dispose?.(); } pane.children[0]?.geometry.dispose(); mirror?.geometry.dispose(); trash.forEach(t => t.dispose()); path.tex.dispose(); } };
}
