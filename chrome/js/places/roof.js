import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildCity } from '../world/city.js';
import { rng, clamp, ease, lerp, span } from '../engine/maths.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const bases = [[-.744,-1.99,.12], [.86,-1.74,-.10], [-.56,-2.22,.08], [.56,-2.22,-.07]];
const portraitBases = [[-.498,-1.899,.09], [.245,-1.82,-.09], [-.46,-2.22,.07], [.31,-2.22,-.07]];

// The pool has its own tide line, independent of the tiling concrete underneath.
const DECK = /* glsl */`
uniform sampler2D tDiffuse, grain;
uniform float deckTime, uEcho;
uniform vec3 tips[4], drop, search;
varying vec4 vU; varying vec3 vW;
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  vec2 p=vW.xz, q=p+vec2(.07,1.95);
  vec4 a=texture2D(grain,p*.24), b=texture2D(grain,p*1.67), c=texture2D(grain,p*6.3);
  float stone=.24+.86*b.g+.54*c.r;
  vec2 j=abs(fract((p+vec2(.43,.39))/vec2(1.55,1.03)+.5)-.5)*vec2(1.55,1.03);
  float seam=min(j.x,j.y)+.011*(c.g-.5);
  float tar=1.-smoothstep(.006,.016,abs(q.x+.43*q.y-.80+.19*(a.g-.5)+.025*b.r));
  float split=abs(q.x-.38*q.y+.52+.29*(a.g-.5)+.065*(b.r-.5)+.014*(c.r-.5));
  vec3 col=mix(vec3(.018,.036,.046),vec3(.063,.037,.024),smoothstep(.36,.73,a.r))*stone;
  col=mix(col,vec3(.025,.045,.009)*stone,smoothstep(.42,.6,b.g)*(1.-smoothstep(.006,.053,seam)));
  col*=.16+.84*smoothstep(.004,.011,seam)*smoothstep(.001,.005,split);
  col=mix(col,vec3(.003,.005,.006)*stone,tar);
  float tide=.57-length(q*vec2(.63,1.36))+.74*(a.r-.5)+.22*(b.g-.5)+.09*(c.r-.5);
  float wet=smoothstep(-.052,.048,tide);
  col*=1.-.79*wet;
  col+=vec3(.058,.036,.013)*stone*(1.-smoothstep(.0,.045,abs(tide+.045)));
  vec2 ripple=vec2(0.);
  for(int i=0;i<2;i++){
    vec2 g=p*2.36+float(i)*vec2(3.7,1.9),id=floor(g);
    vec2 r=fract(g)-.5-(vec2(hash(id),hash(id+12.3))-.5)*.46;
    float t=fract(hash(id+8.2)+deckTime*1.16),d=length(r)-t*.46;
    ripple+=normalize(r+.0001)*sin(d*106.)*exp(-abs(d)*34.)*(1.-t)*step(.36,hash(id+5.));
  }
  float wake=length(p-drop.xz)-uEcho*.57;
  float crest=sin(wake*89.)*exp(-abs(wake)*13.)*smoothstep(0.,.22,uEcho);
  ripple+=normalize(q+.0001)*crest;
  col+=vec3(.025,.38,.49)*max(crest,0.)*wet;
  vec2 shift=mix(.065*(b.rg+c.rg-1.),.002*(b.rg-.5)+.023*ripple,wet);
  // The pool bows over the tar repair. Tip the reflected view towards
  // the horizon on this side of the water, not under Dot's feet.
  float bow=smoothstep(.32,.45,q.x)*(1.-smoothstep(.66,.85,q.x))*(1.-smoothstep(.28,.56,abs(q.y)));
  vec2 uv=vU.xy/vU.w+shift;
  vec3 mirror=min(texture2D(tDiffuse,uv).rgb,vec3(12.));
  vec2 cityUV=vec2(.5+(q.x-.52)*.76,.41+q.y*.62)+shift+.009*(b.rg-.5);
  mirror=mix(mirror,min(texture2D(tDiffuse,cityUV).rgb,vec3(1.8)),bow);
  float F=pow(1.-clamp(normalize(cameraPosition-vW).y,0.,1.),4.);
  col+=mirror*(.09+F+bow*.22)*mix(.026,1.05,wet);
  col+=vec3(.024,.092,.12)*stone*(1.-wet)*exp(-abs(q.x+.74*q.y-.49)*4.);
  col+=vec3(.028,.042,.049)*length(ripple)*wet;
  for(int i=0;i<4;i++){
    vec2 d=p-tips[i].xz;
    float r2=dot(d,d);
    col+=vec3(.16,.009,.001)*(.006/(.006+r2))*(.38+stone)*(.8+.2*wet);
    col*=.24+.76*smoothstep(.0005,.0025,r2);
  }
  vec2 foot=(p-drop.xz)*vec2(.72,1.);
  col*=1.-.94*exp(-dot(foot,foot)*68.-abs(drop.y-vW.y)*29.);
  vec2 beam=(p-search.xz)*vec2(5.,7.);
  col+=vec3(.48,.405,.28)*exp(-dot(beam,beam))*stone;
  gl_FragColor=vec4(col*(1.-.64*smoothstep(-1.92,-1.53,p.y)*(1.-smoothstep(-1.64,-1.19,p.y))),1.);
}`;

function deck({ kit, dot }, group, city, tips, search) {
  const floor = kit.wetFloor(18, 9.36);
  floor.position.set(0, -.002, 2.32); group.add(floor);
  const mirror = floor.getObjectByName('mirror');
  if (mirror) {
    const m = mirror.material, draw = mirror.onBeforeRender;
    m.fragmentShader = DECK; m.transparent = false; m.depthWrite = true; m.blending = T.NoBlending;
    Object.assign(m.uniforms, { grain: city.air.uNoise, tips: { value: tips }, drop: { value: dot.position }, search:{value:search}, deckTime: city.air.uT, uEcho:city.air.uEcho });
    delete m.uniforms.uT;
    mirror.onBeforeRender = (r, s, c) => {
      city.lite(true);
      try { draw.call(mirror, r, s, c); } finally { city.lite(false); }
    };
  }
  const slab = kit.mat('concrete', { color:'#64605b', moss:.72, damp:.8 });
  group.add(kit.box(18,.65,9.36,slab,0,-.425,2.32));
  const cap = kit.mat('metal', { color:'#826e5c', rust:.62, rough:.33 });
  group.add(kit.box(18,.045,.13,cap,0,.022,-2.335));
  const straps = new T.InstancedMesh(new T.BoxGeometry(.056,.018,.16), kit.mat('rust'), 11);
  for (let i=-5;i<=5;i++) straps.setMatrixAt(i+5,new T.Matrix4().makeTranslation(i*1.6,.048,-2.33));
  group.add(straps);
  const studs=new T.InstancedMesh(new T.CylinderGeometry(.007,.009,.008,6),cap,22);
  for(let i=0;i<22;i++) studs.setMatrixAt(i,new T.Matrix4().makeTranslation((Math.floor(i/2)-5)*1.6,.06,-2.33+(i%2?.049:-.049)));
  group.add(studs);
  const debris = kit.litter(3.7,.64,22,{ seed:39, keep:(x,z)=>Math.abs(x)>1.08 || x>.68 && z<-.16 });
  const cans=debris.children.find(o=>o.geometry?.type==='CylinderGeometry' && o.geometry.parameters.height>.1);
  if(cans){
    const rim=new T.MeshBasicMaterial({color:'#354146'});
    const lids=new T.InstancedMesh(new T.TorusGeometry(.031,.0018,5,24).rotateY(Math.PI/2),rim,cans.count*2);
    const transform=new T.Matrix4(), shift=new T.Matrix4();
    for(let i=0;i<cans.count;i++) for(let j=0;j<2;j++){
      cans.getMatrixAt(i,transform);
      lids.setMatrixAt(i*2+j,transform.multiply(shift.makeTranslation(j ? .057 : -.057,0,0)));
    }
    debris.add(lids);
  }
  debris.position.set(0,0,-1.93); group.add(debris);
}

// A short ballistic streak per ember, and a plume bending downwind from the same tip.
function flares({ kit, calm, phone }, group, tips) {
  const rand=rng(397), metal=kit.mat('metal',{color:'#342421',rust:.65}), red=kit.mat('paint',{color:'#bc281b',grime:.55});
  const by=new Map(), hot=kit.glow('#ff481b',8), lights=[];
  const foil=kit.mat('paint',{color:'#e2c894',rust:.4,damp:.55,metal:.38});
  function part(g,m,p,angle=0) {
    if (!by.has(m)) by.set(m,[]);
    by.get(m).push(g.rotateZ(angle).translate(p.x,p.y,p.z));
  }
  (phone ? portraitBases : bases).forEach(([x,z,lean],i)=>{
    const axis=V(lean,1,.03*Math.sin(i*4)).normalize(), base=V(x,0,z);
    const stem=(r,h,y,m)=>part(new T.CylinderGeometry(r,r,h,14),m,base.clone().addScaledVector(axis,y),-lean);
    stem(.027,.008,.004,metal); stem(.010,.115,.064,red); stem(.0106,.019,.041,metal);
    stem(.0107,.004,.049,foil); stem(.0102,.009,.091+i*.002,foil);
    stem(.009,.024,.131,metal); stem(.0093,.003,.122,hot);
    const tip=base.addScaledVector(axis,.15); tips.push(tip);
    part(new T.SphereGeometry(.011,14,8),hot,tip);
    const l=new T.PointLight('#ff220a',.054,.79,2); l.position.copy(tip); group.add(l); lights.push(l);
  });
  for (const [mat, gs] of by) group.add(new T.Mesh(mergeGeometries(gs),mat));
  const u={ time:{value:0}, tips:{value:tips} };
  const p=[], speed=[], phase=[];
  for (let i=0;i<192;i++) {
    const v=V(rand()-.5,rand()-.25,rand()-.5).normalize().multiplyScalar(.21+rand()*.64);
    for (const side of [0,1]) { p.push(i%4,side,i); speed.push(v.x,v.y,v.z); phase.push((i*.618)%1); }
  }
  const geo=new T.BufferGeometry();
  for(const [k,a,n] of [['position',p,3],['speed',speed,3],['phase',phase,1]]) geo.setAttribute(k,new T.Float32BufferAttribute(a,n));
  const sparks=new T.LineSegments(geo,new T.ShaderMaterial({ uniforms:u, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`uniform float time;uniform vec3 tips[4];attribute vec3 speed;attribute float phase;varying float light;
      void main(){float a=fract(time*(2.3+phase)+phase);float t=a*.24+.02+position.y*.017;
      vec3 p=tips[int(position.x)]+speed*t;p.y-=2.6*t*t;light=(1.-a)*(.24+.76*position.y)*smoothstep(.006,.068,p.y);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying float light;void main(){gl_FragColor=vec4(vec3(12.,3.,.52)*light,1.);}` }));
  sparks.frustumCulled=false; group.add(sparks);
  const plumes=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms:u, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`uniform vec3 tips[4];uniform float time;varying vec2 q;varying float age;
      void main(){int i=gl_InstanceID%4;float k=float(gl_InstanceID/4);
      age=k==0.?-1.:fract(time*.77+k/12.+.41*float(i));float a=max(age,0.);
      vec3 p=tips[i]+vec3(-.19*a*a+.034*a*sin(k*7.+time),.45*a,.028*a*cos(k));
      vec4 c=modelViewMatrix*vec4(p,1.);q=position.xy*2.;c.xy+=q*(k==0.?.095:.038+.125*a);gl_Position=projectionMatrix*c;}`,
    fragmentShader:`varying vec2 q;varying float age;
      void main(){float d=dot(q,q);if(d>=1.)discard;
      vec3 c=age<0.?vec3(1.,.032,.005)*(.006/(d+.002))*(1.-d):
        mix(vec3(.054,.006,.001),vec3(.019,.02,.023),smoothstep(0.,.4,age))*pow(1.-d,2.)*(1.-age);
      gl_FragColor=vec4(c,1.);}` }),52);
  plumes.frustumCulled=false; group.add(plumes);
  return t=>{
    u.time.value=calm ? 0 : t;
    if(!calm) for(let i=0;i<4;i++) lights[i].intensity=.062+.012*Math.sin(t*34.+i*4);
  };
}

function beads({ dot, phone }, group, at) {
  const points=[[.29,.105,.022],[.40,.02,.014],[-.32,-.037,.016],[.21,.24,.012],[.48,.13,.009],[-.42,.02,.011],[.34,.27,.007],[.05,.33,.017],[-.16,.29,.008]];
  const mesh=new T.InstancedMesh(new T.SphereGeometry(1,20,12), new T.ShaderMaterial({
    uniforms:{ env:dot.u.uEnv },
    vertexShader:`varying vec3 v,n;void main(){vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
      v=p.xyz-cameraPosition;n=normal/vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`uniform samplerCube env;varying vec3 v,n;void main(){gl_FragColor=vec4(textureCube(env,reflect(normalize(v),normalize(n))).rgb,1.);}`
  }),points.length);
  const mat=new T.Matrix4();
  mesh.frustumCulled=false;
  let last=-1;
  mesh.update=age=>{
    if(age===last) return;
    last=age;
    points.forEach(([x,z,r],i)=>{
      // Each bead springs from its own footprint, hangs in an arc for
      // a breath, then returns in reverse order.
      const k=ease(span(age,.12+i*.035,1+i*.035))*(1-ease(span(age,1.84-i*.033,2.72-i*.033)));
      const a=.21+i*.34, radius=r*(1+.32*k);
      const px=lerp(x,Math.cos(a)*(phone?.27:.337),k);
      const pz=lerp(z,.085*Math.sin(i+age*2.3),k);
      const py=r*.59+k*(.082+.25*Math.sin(a)+.019*Math.sin(i*3+age*4));
      mesh.setMatrixAt(i,mat.makeScale(radius,radius*(.76+k*.31),radius).setPosition(px,py,pz));
    });
    mesh.instanceMatrix.needsUpdate=true;
  };
  mesh.update(0);
  mesh.position.set(at.x,0,at.z); group.add(mesh); return mesh;
}

async function cleaner({kit,phone}, group, search) {
  const cart=new T.Group(), model=await kit.model('sweeper-cracked');
  if(model) cart.add(model);
  else {
    const tyre=kit.mat('rubber'), tin=kit.mat('metal',{color:'#997358',rust:.55});
    for(const [r,h,y,m] of [[.31,.06,.06,tyre],[.28,.14,.15,tin],[.21,.025,.23,tyre]]){
      const part=new T.Mesh(new T.CylinderGeometry(r,r,h,28),m); part.position.y=y; cart.add(part);
    }
    cart.add(kit.box(.04,.15,.04,tin,0,.24,.16),kit.box(.13,.105,.08,tyre,0,.32,.20));
    const lens=new T.Mesh(new T.CircleGeometry(.045,24),kit.glow('#fff2ce',6)); lens.position.set(0,.32,.242); cart.add(lens);
    for(const x of [-.21,.21]){const b=new T.Mesh(new T.CylinderGeometry(.054,.102,.05,18),tyre);b.position.set(x,.028,.23);cart.add(b);}
  }
  const lamp=kit.spot('#fff1cc',1.1,[0,.3,0],[0,0,0],{angle:.35,far:2});
  const neck=cart.getObjectByName('neck'), left=cart.getObjectByName('brush_left'), right=cart.getObjectByName('brush_right');
  group.add(cart,lamp); cart.rotation.y=-1.74;
  return t=>{
    const a=(t+32)%42-21, x=-a*.64+.16*Math.tanh(a*2);
    cart.visible=Math.abs(x)<2.55;
    cart.position.set(x,0,-1.425+.06*Math.sin(a*.66));
    cart.scale.setScalar(phone ? .66 : .83);
    lamp.light.intensity=1.35*clamp(2.5-Math.abs(x));
    lamp.light.position.copy(cart.position); lamp.light.position.y+=.32;
    search.set(x-.33,0,-2.04);
    lamp.light.target.position.copy(search);
    if(neck) neck.rotation.y=.42+.59*Math.exp(-a*a);
    if(left) left.rotation.y=t*12;
    if(right) right.rotation.y=-t*12;
  };
}

export default async function (ctx) {
  const {kit,phone,calm}=ctx, scene=new T.Scene(), ledge=new T.Group();
  scene.environment=kit.ambient('#345968','#462a20','#110e10',1.1);
  ledge.position.y=150; scene.add(ledge);
  const search=V();
  const [city, sweep]=await Promise.all([buildCity(ctx,{detail:new URLSearchParams(location.search).get('detail')||'full',ledge:true}),cleaner(ctx,ledge,search)]);
  scene.add(city.group);
  const at=V(phone?-.15:-.083,150,-1.98), target=at.toArray();
  const tips=[], burn=flares(ctx,ledge,tips), drops=beads(ctx,ledge,at);
  deck(ctx,ledge,city,tips,search);
  const rain=kit.rain(phone?1700:4200,[13,9,14],{opacity:.095,length:.13});
  rain.position.set(0,149,-5); scene.add(rain);
  const rim=new T.DirectionalLight('#96eaff',1.75); rim.position.set(-4,4,-2); scene.add(rim);
  const street=new T.DirectionalLight('#ffa975',.85); street.position.set(-4,-5,2); scene.add(street);
  const key=kit.card(1.25,5,'#dfffff',8,[-1.86,151.25,1.6],target);
  key.rotateZ(.27); scene.add(key);
  scene.add(kit.card(3.8,.11,'#41efff',6,[-3.3,152.79,3.85],target),
    kit.card(1.9,.09,'#48cffd',2.9,[-.12,150.35,2.5],target),
    kit.card(.08,1.7,'#fff4dd',3.2,[.91,150.7,.24],target),
    kit.card(.19,4,'#ff3d7c',5,[4.6,152.4,1.8],target),
    kit.card(.55,4,'#35dbff',4,[2.65,151,1.6],target),
    kit.card(6,.45,'#8aeaff',1.8,[1,154,-4],target));
  const pos=phone ? V(-.485,150.83,-.72) : V(.10,150.74,-.25);
  const yaw=phone ? .22 : .055, pitch=phone ? -.124 : -.125;
  const look=pos.clone().addScaledVector(V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)),2);
  let pulse=Infinity;
  return {scene, city, billboard:city.billboard, ledge, drops, rain, cards:false, bloom:.15,
    camera:{pos,look,fov:41.87,phoneFov:82,sway:calm?0:.012},
    dot:{at,size:.29}, card:'<p>Too small to climb. Better find some more.</p>',
    enter(){ pulse=ctx.app.t+3.55; },
    click(){ if(ctx.app.t<pulse || ctx.app.t-pulse>2.8) pulse=ctx.app.t; },
    leave(){ pulse=Infinity; },
    update(t,dt){
      const age=calm || t<pulse ? 0 : (t-pulse)%23;
      city.air.uEcho.value=age<2.8 ? age : 0;
      drops.update(city.air.uEcho.value);
      city.update(t,dt); burn(t); sweep(t); rain.update(t);
    },
    dispose(){
      city.dispose();
      scene.environment.dispose();
      scene.traverse(o=>{
        if(o.material?.isShaderMaterial && o.name!=='mirror' || o.material?.isMeshBasicMaterial) o.material.dispose();
        if(o.isInstancedMesh) o.dispose();
      });
    }
  };
}
