import * as T from 'three';
import { Batch, bolt, cyl, hoop, slab, tube, windows, Strokes } from '../demos/kinetic.js';
import { clamp, ease, lerp, span, rng } from '../engine/maths.js';

const V = (x,y,z) => new T.Vector3(x,y,z);
const tau = 2 * Math.PI;
export const ramp = (x,a,b) => ease(span(x,a,b));

// Local coordinates follow the actors. Put the distant exchange on their horizon.
export async function skyline(ctx, scene, height = 140) {
  try {
    const { buildCity } = await import('../world/city.js');
    const city = await buildCity(ctx,{ height, detail:'far', traffic:false, haze:.86 });
    scene.add(city.group);
    return city;
  } catch {
    const B = new Batch(), w = windows(ctx.kit), r = rng(189);
    for (let i=0;i<72;i++) {
      const a=i*tau/72, d=60+r()*70, h=30+r()*84;
      B.at(d*Math.sin(a), -32, d*Math.cos(a), a+Math.PI);
      B.add(slab(12,h,9),ctx.kit.mat('concrete'),0,h/2,-5);
      for (let j=2;j<h;j+=3) for (let k=-4;k<=4;k+=2) {
        if (r()<.55) B.add(new T.PlaneGeometry(1.35,1.6),w,k,j,0);
      }
    }
    scene.add(ctx.kit.sky(), B.done({cast:false}));
    return null;
  }
}

export function lens(ctx) {
  const frame = {pos:V(),look:V(),fov:42,phoneFov:62};
  return (pos, look, fov, phoneFov, room, k=0) => {
    frame.pos.copy(pos); frame.look.copy(look);
    if (room) {
      const c = room.camera;
      frame.pos.lerp(c.pos,k); frame.look.lerp(c.look,k);
      fov = lerp(fov,c.fov,k); phoneFov = lerp(phoneFov,c.phoneFov || Math.min(c.fov*1.45,80),k);
    }
    frame.fov = fov; frame.phoneFov = phoneFov;
    ctx.app.view(null,frame);
  };
}

// Journey scenes are transient. Never dispose a kit surface, a model, or Dot.
export function release(scene, ctx, city) {
  city?.dispose();
  const shared = new Set(Object.values(ctx.kit._m));
  shared.add(ctx.kit._rooms);
  scene.traverse(o => {
    if (o === ctx.dot.mesh || o.userData.borrowed) return;
    if (o.name === 'mirror') { ctx.kit.mirrors.delete(o); o.dispose?.(); }
    o.geometry?.dispose();
    if (o.material && !shared.has(o.material)) o.material.dispose();
    if (o.isInstancedMesh) o.dispose();
  });
}

// A broken volumetric portrait. All the contour rows follow the same cheek,
// nose, orbital hollows and mouth, so the profile survives the camera orbit.
function portrait() {
  const p=[], c=[], r=rng(21);
  for (let j=0; j<154; j++) {
    const y=j/77-1, width=.76*Math.sqrt(1-y*y)*(1+Math.min(0,y)*.28);
    if (j===62 || j===102 || j===104 || r()<.035) continue;
    const shift = j===76 || j===40 ? .08 : 0;
    for (let i=0; i<=196; i++) {
      const a=(i/196-.5)*Math.PI, x=width*Math.sin(a), u=Math.abs(x);
      const bell=(cx,cy,w,h)=>Math.exp(-(((u-cx)/w)**2+((y-cy)/h)**2));
      const eye=bell(.286,.09,.175,.072), brow=bell(.29,.245-.28*(u-.25),.22,.032);
      const lip=bell(0,-.405+.34*u*u,.24,.056);
      const slit=bell(0,-.402+.36*u*u,.25,.013);
      const z=.80*Math.sqrt(1-y*y)*Math.cos(a) + .19*bell(0,.01,.079,.28)
        + .26*bell(0,-.16,.115,.085) + .11*bell(.37,-.095,.18,.15)
        + .12*lip + .11*bell(0,-.69,.27,.16) + .075*brow - .107*eye;
      const ring=Math.hypot(u-.29,y-.09);
      const light=(eye>.38 ? Math.abs(ring-.049)<.009 ? 7 : ring<.043 ? .02 : 2 : 0)
        + .11 + .38*Math.abs(Math.sin(a)) + .8*lip + .47*bell(0,-.18,.078,.1);
      const k=light*(1-.99*slit)*(1-brow)*(.84+r()*.48);
      p.push((x+shift)*2.3,y*2.3,(z-.7)*2.3);
      c.push(k*(.23+lip*2),k*.68,k*1.1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  return new T.Points(g,new T.PointsMaterial({size:.015,vertexColors:true,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending, fog:false}));
}

// Metal that has just been hit: a heavy head, a neck that thins and fattens, a tail it has not caught up with,
// and two drops that are never going to. The head points along +x. `w` runs the wobble, `s` is how far it is drawn out.
function thrown(w, s) {
  const a=Math.sin(w), b=Math.sin(w*1.7+1), c=Math.cos(w*.8), L=.34+.30*s, f=1-.25*s;
  return {melt:.105, limbs:[
    [L,.5+.03*b,0,.205*f+.022*a, L+.13+.05*a,.5-.02*b,.02,.15*f],
    [L,.5+.03*b,0,.15*f, .02,.5-.05*b,.03*a,.085+.035*a],
    [.02,.5-.05*b,.03*a,.12-.03*a, -.30*(1+s),.5+.07*c,-.05*b,.095+.02*b],
    [-.30*(1+s),.5+.07*c,-.05*b,.085, -.66*(1+s*.8),.5-.09*b,.06*c,.040],
    [-.66*(1+s*.8),.5-.09*b,.06*c,.040, -.92*(1+s*.7),.5+.05*a,.02,.012],
    [L-.02,.62,.06,.085, .02-.24*s,.80+.06*a,.17,.036], [.02-.24*s,.80+.06*a,.17,.036, -.26-.34*s,.84+.09*b,.20,.016],
    [L+.02,.38,-.07,.080, .10-.20*s,.22-.05*b,-.18,.034], [.10-.20*s,.22-.05*b,-.18,.034, -.14-.30*s,.18+.06*c,-.23,.014],
    [L+.05,.46,.12,.06, .16-.12*s,.36+.04*c,.31,.022],
    [-1.10-.55*s,.5+.06*c,.03,.046, -1.14-.55*s,.5+.06*c,.03,.040], [-1.36-.66*s,.52-.08*a,-.03,.024, -1.38-.66*s,.52-.08*a,-.03,.022]], slabs:[]};
}
// The same metal a moment after it meets something flat.
const FLAT={melt:.12, limbs:[[0,.05,0,.13,.05,.07,0,.12],[.1,.06,.05,.09,.56,.035,.12,.028],[-.1,.06,0,.09,-.62,.03,-.10,.024],[0,.06,.1,.09,-.22,.03,.55,.026],[.05,.06,-.1,.09,.30,.03,-.48,.022],[0,.08,0,.10,-.04,.36,.02,.030]], slabs:[[0,.03,0,.36,.045,.30,0,1]]};

export default async function uppercut(ctx,A,B) {
  const {kit, dot, audio}=ctx, scene=new T.Scene(), r=rng(37), view=lens(ctx);
  const [city, car, far] = await Promise.all([skyline(ctx,scene),kit.model('car'),kit.model('car-far')]);
  scene.environment=kit.ambient('#86abba','#42505b','#602714',1.6);
  const sun=new T.DirectionalLight('#ff9558',3.5); sun.position.set(-3,5,-6); scene.add(sun);
  const cold=new T.DirectionalLight('#84dcff',2.3); cold.position.set(4,1,2); scene.add(cold);
  const path=(p,s)=>p.set(-2.6*s, 2.2 + 23*s*(1-s)-s, -22*s);
  const face=portrait(); path(face.position,.435); face.position.y+=.31; face.rotation.y=Math.PI+.30;
  face.scale.setScalar(.69); face.material.size=.013; scene.add(face);
  // Light is thin, but it still snags: what Dot goes through is dragged after it, and does not close again.
  const drag={uAt:{value:V()}, uK:{value:0}};
  face.material.onBeforeCompile=s=>{ Object.assign(s.uniforms,drag); s.vertexShader='uniform vec3 uAt;uniform float uK;\n'+s.vertexShader.replace('#include <begin_vertex>',
    `#include <begin_vertex>
    { vec2 q=position.xy-uAt.xy; float l=length(q), near=exp(-l*l*3.4), ring=exp(-pow((l-.52)*3.6,2.));
      transformed.xy+=normalize(q+1e-4)*uK*.46*exp(-l*l*5.);
      transformed.z+=(uAt.z-position.z)*uK*near*.62;
      transformed+=vec3(sin(position.y*61.),sin(position.x*47.),cos(position.y*53.))*uK*ring*.10; }`); };
  const heading=V(), forward=V(1,0,0), half=V(), turn=new T.Quaternion(), roll=new T.Quaternion(), local=V();
  const fly=(w,s,size,dir,spin)=>{ // centred on `pos`, head first
    dot.quaternion.setFromUnitVectors(forward,heading.copy(dir).normalize()).multiply(roll.setFromAxisAngle(forward,spin));
    half.set(0,.5*size,0).applyQuaternion(dot.quaternion); dot.scale=size; dot.position.sub(half); dot.floor=-3;
    const m=thrown(w,s); dot.between(m,m,1);
  };
  const dim = kit.mat('metal',{rust:.29,color:'#787d81'}), copper=kit.mat('paint',{color:'#ba4c27'});
  const junk = new Batch(), rain = new T.InstancedMesh(new T.SphereGeometry(1,9,6),
    new T.ShaderMaterial({ transparent:true, depthWrite:false,
      vertexShader:`varying vec3 n,v;
        void main(){ vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
          n=normalMatrix*normal; v=-p.xyz; gl_Position=projectionMatrix*p; }`,
      fragmentShader:`varying vec3 n,v;
        void main(){ vec3 N=normalize(n); float e=1.-max(0.,dot(N,normalize(v)));
          float a=pow(max(0.,dot(N,normalize(vec3(-.45,.65,.58)))),54.);
          float b=pow(max(0.,dot(N,normalize(vec3(.5,-.8,.3)))),12.);
          gl_FragColor=vec4(vec3(.14,.37,.51)+a*5.+vec3(1.6,.59,.16)*b+e*e*.7,clamp(.12+a+b+e,0.,1.));}` }), 970);
  const m=new T.Matrix4(), pos=V(), aim=V(), eye=V();
  for (let i=0;i<rain.count;i++) {
    const t=r(), a=r()*tau, d=.55+r()*4.6, s=.006+r()**3*.022;
    path(pos,t); pos.x+=Math.cos(a)*d; pos.y+=Math.sin(a)*d;
    m.makeScale(s,s*(1+r()*1.8),s).setPosition(pos); rain.setMatrixAt(i,m);
    if (t<.32 && i%5===0) {
      junk.at(pos.x,pos.y,pos.z,r()*6);
      junk.base.scale(V(1,1,1).multiplyScalar(.58+r()*.62));
      if (i%3===0) junk.add(hoop(.066,.015,16,5),copper,0,0,0,r()*3);
      else {
        junk.add(bolt(.075),dim); junk.add(cyl(.031,.031,.21,10),dim,0,0,-.123,1.57);
        for(let k=1;k<6;k++) junk.add(cyl(.035,.035,.01,9),dim,0,0,-.22+k*.017,1.57);
      }
    }
  }
  // Pinpoint highlights too small for a probe texel shimmer on polished metal.
  ctx.camera.layers.enable(2); rain.layers.set(2); face.layers.set(2);
  scene.add(junk.done({cast:false}), rain);
  const lane = new Batch(), amber=kit.glow('#ff531a',6), white=kit.glow('#eaffff',6);
  for(let i=-5;i<=5;i++) {
    const hero=i===0 || i===-1, g=hero?car:far, x=i*5.9-1.45, z=-15.4+i*.6;
    if (g) {
      const vehicle=g.clone();
      vehicle.traverse(o=>o.userData.borrowed=true);
      vehicle.position.set(x,2.58,z); vehicle.rotation.set(.02,1.68,.04*Math.sin(i));
      scene.add(vehicle);
    } else {
      lane.at(x,3.45,z,-.10); lane.add(slab(4.5,.65,1.9),dim);
      lane.add(slab(2.3,.61,1.62),copper,0,.56,0);
      for (const q of [-1,1]) lane.add(slab(.07,.12,.6),white,2.26,.1,q*.58);
    }
  }
  for (const q of [-1,1]) {
    const z=-15.4+q*2.1;
    lane.at(-1.45,2.37,z,-.1);
    lane.add(slab(72,.12,.25),dim);
    for(let i=-35;i<36;i+=2) {
      lane.add(slab(.52,.044,.15),q>0?amber:white,i,.082,0);
      lane.add(slab(.12,.36,.34),copper,i-.32,-.07,0);
    }
  }
  scene.add(lane.done({cast:false}));
  const sparks=new Strokes(88);
  for(let i=0;i<88;i++) {
    const a=r()*tau,d=.38+r()*1.65,x=Math.cos(a),y=Math.sin(a),z=r()*1.4;
    sparks.put(i,d*x,2.3+d*y,z,(d+.10)*x,2.35+(d+.115)*y,z,.0032,7,1,.33,.03);
  }
  scene.add(sparks);
  const contact=new Strokes(38);
  for(let i=0;i<38;i++){
    const a=r()*tau, x=Math.cos(a), y=Math.sin(a), d=.34+r()*.38;
    contact.put(i,d*x,d*y,.2,(d+.10)*x,(d+.10)*y,.21,.0026,6,1,.47,.08);
  }
  contact.position.set(0,2.28,-.27); contact.visible=false; A.scene.add(contact);
  const flags=new T.Group();
  flags.add(kit.card(.42,3,'#f6fcff',4,[-2,1,1],[0,0,0]),kit.card(1.8,.14,'#ff3b1a',3,[1,1,-1],[0,0,0]));
  scene.add(flags);
  const clock=B.clock?.position.clone() || B.dot.at.clone().add(V(0,2,-1));
  clock.z+=.28;
  const punch=V(.015,2.25,-.29), ringEye=V(-.57,1.89,2.86), ringAim=V(0,2.3,-.3),
    dialEye=clock.clone().add(V(-.33,.04,3.5)), home=B.dot.at, results=[{scene:A.scene},{scene},{scene:B.scene}];
  let hit=false, landed=false;
  return {seconds:6, flood:0, exposure:1.65, bloom:.24, sets:[scene],
    update(u,dt) {
      this.flood=Math.max(1-ramp(Math.abs(u-.178),.004,.022),1-ramp(Math.abs(u-.815),.004,.022));
      if(u>=.118&&!hit) { hit=true; audio.play('punch'); }
      if(u>=.868&&!landed) { landed=true; audio.play('clink',{k:.23}); }
      dot.visible=true; dot.floor=0; dot.ripple=.15-.13*ramp(u,.12,.2)*(1-ramp(u,.8,1));
      if(u<.178) {
        A.update?.(u*6,0);
        contact.visible=u>=.118;
        contact.scale.setScalar(1+span(u,.118,.178)*2.2);
        const k=ramp(u,0,.118), f=span(u,.118,.178);
        if(u>0) A.fight?.swing(.4*span(u,.01,.118)+f*.13);
        dot.position.lerpVectors(A.dot.at,punch,k); dot.position.y+=f*2.3;
        dot.scale=lerp(A.dot.size,.86,k); dot.rotation.set(0,0,0);
        if(f<=0) dot.between(A.dot.shape,FLAT,k); else fly(f*5,f,.86-.2*f,half.set(-.12,1,-.10),f*.8);
        eye.copy(ringEye); eye.y+=f*2.12; aim.copy(ringAim); aim.y+=f*2.31;
        view(eye,aim,35,61,A,1-k);
        return results[0];
      }
      if(u<.815) {
        const t=span(u,.178,.815), a=tau*ease(t)-.92*Math.sin(Math.PI*t)**2, d=2.78+1.4*ramp(t,.56,.72)+.55*Math.sin(Math.PI*t);
        path(dot.position,t); dot.position.y+=.36; path(aim,Math.min(1,t+.02)); aim.y+=.36; aim.sub(dot.position);
        fly(1.2+t*17,.35+.65*Math.sin(Math.PI*clamp(t*1.15)),.92,aim,t*5.2);
        path(aim,t); aim.y+=.36;
        face.updateMatrixWorld(); drag.uAt.value.copy(face.worldToLocal(local.copy(aim))); drag.uK.value=ramp(t,.395,.47);
        eye.copy(aim); eye.x-=Math.sin(a)*d; eye.z+=Math.cos(a)*d;
        eye.y+=1.45*Math.sin(tau*t-2.6)+1.25*ramp(t,.52,.72)+.46*Math.sin(t*Math.PI);
        eye.x-=.48*Math.sin(Math.PI*t);
        view(eye,aim,43,62);
        flags.position.copy(aim); rain.position.y=-t*.18; face.material.opacity=1-ramp(t,.48,.625);
        city?.update(1+t*.1,0);
        return results[1];
      }
      const k=ramp(u,.878,1), fall=span(u,.878,1);
      B.update?.(u*6,0);
      dot.position.lerpVectors(clock,home,k);
      dot.position.y+=1.55*(1-ramp(u,.815,.868))+.34*Math.sin(fall*Math.PI);
      if(u<.866) fly(u*90,.55,.5,half.set(.05,-1,0),0);
      else { dot.scale=lerp(.5,B.dot.size,k); dot.rotation.set(0,k*(B.dot.turn||0),0); dot.between(FLAT,B.dot.shape,k); dot.floor=B.dot.floor??0; }
      view(dialEye,clock,44,82,B,k);
      this.exposure=lerp(1.65,B.exposure??1.7,k); this.bloom=lerp(.24,B.bloom??.28,k);
      return results[2];
    },
    dispose(){contact.removeFromParent();contact.geometry.dispose();contact.material.dispose();release(scene,ctx,city);}
  };
}
