import * as T from 'three';
import { Batch, slab, hoop, bolt, cyl, tube, sag, Strokes, tinted, person, sculpt } from '../demos/kinetic.js';
import { rng, span, lerp } from '../engine/maths.js';
import { lens, ramp, release, skyline } from './uppercut.js';

const V=(x,y,z)=>new T.Vector3(x,y,z), tau=2*Math.PI;

export default async function still(ctx,A,B) {
  const {dot,kit,audio}=ctx,view=lens(ctx), scene=new T.Scene(), r=rng(99);
  const city=await skyline(ctx,scene,129);
  scene.environment=A.scene.environment;
  const pivot=A.dot.at, world=new T.Group();
  scene.add(world); world.position.copy(pivot);
  const red=kit.mat('paint',{color:'#942119',rust:.5}), metal=kit.mat('metal',{rust:.11}),
    black=kit.mat('rubber'), rust=kit.mat('rust'), cord=kit.mat('fabric',{color:'#a83525'}),
    cold=kit.glow('#bfe9ff',4), hot=kit.glow('#ff2e1b',6);
  const sun=new T.DirectionalLight('#ffd7a4',2); scene.add(sun);
  const fill=new T.DirectionalLight(0x9edcff,1.48); fill.position.set(-3,3,4); scene.add(fill);
  const rim=new T.PointLight('#ff3419',38,9); rim.position.copy(pivot); rim.position.y+=2.7; rim.position.z-=2.1;
  scene.add(rim);
  const works=[], fixtures=[];
  function hoist(b,start,length,x,y,z,travel,roll=0) {
    const object=b.done({cast:false});
    world.add(object); works.push({object,start,length,x,y,z,travel,roll});
  }
  const pier=new Batch();
  pier.add(slab(7.62,.21,1.42),metal);
  for(const x of [-2.87,2.87]) {
    pier.add(slab(.149,7,.31),metal,x,-3.44,0);
    pier.add(slab(.22,.16,.4),rust,x,-.24,0);
    pier.add(slab(.068,1.4,.07),black,x*.51,-.72,0,0,0,-Math.sign(x)*.48);
    pier.add(tube(sag([x,-.36,.12],[x*2,-1.46,-.23],.64),.016),black);
  }
  for(let i=-2;i<=2;i++) pier.add(bolt(i===-1?.033:.042),i===1?metal:rust,i*.32,0,.48);
  const island=pier.done({cast:false}); island.position.y=-.106; world.add(island);
  for(let i=0;i<11;i++){
    const j=i-7,b=new Batch();
    b.add(slab(7.26,.178,.688),i%2?metal:rust,0,0,0);
    b.add(slab(7.24,.052,.704),kit.mat('fabric',{color:'#514340',damp:.13}),0,.099,0);
    for(const x of [-3.2,3.2,-1.22,1.22]) {
      b.add(slab(.062,.012,.701),Math.abs(x)>3?red:black,x,.126,0);
      for(const s of [-1,1]) b.add(bolt(.016),metal,x,.138,.28*s,-1.57);
    }
    if(i===6||i===8) b.add(slab(3.08,.009,.089),red,0,.128,0,0,.045);
    for(const q of [-1,1]) b.add(slab(.18,.33,.65),metal,3.16*q,-.12,0);
    hoist(b,.323+.018*i,.14,0,-.131,j*.698,-8,(r()-.5)*.32);
  }
  for(let j=0;j<4;j++){
    const x=j%2?3.44:-3.44, z=j<2?-4.98:1.85, b=new Batch();
    for(const d of [-1,1]) b.add(slab(.28,5.38,.049),metal,0,2.67,d*.12);
    b.add(slab(.039,5.38,.26),rust,0,2.67,0);
    for(let k=0;k<9;k++) b.add(bolt(.036),rust,.08,.29+k*.59,.153);
    for(let k=0;k<6;k++) b.add(hoop(.201,.089,24,8),black,0,.13+k*.195,0,1.57);
    b.add(cyl(.304,.304,.14,24,true),red,0,.93,0);
    hoist(b,.416+j*.035,.137,x,0,z,9,j%2?.23:-.21);
    const beam=new Batch();
    beam.at(0,0,0,j*1.57);
    for(const y of [-.19,.19]) beam.add(slab(6.87,.038,.17),metal,0,y,0);
    for(let k=0;k<22;k++) beam.add(slab(.043,.49,.06),k%4?metal:red,-3.27+k*.31,0,0,0,0,k%2?.686:-.686);
    hoist(beam,.512+j*.028,.138,3.44*Math.sin(j*1.57),4.21,-1.56+3.44*Math.cos(j*1.57),7,.26);
  }
  for(let i=0;i<3;i++){
    const b=new Batch();
    for(const q of [-1,1]){
      b.add(tube(sag([q*3.4,0,-4.94],[q*3.4,0,1.84],.065),.022),i===0?metal:cord);
      b.add(cyl(.026,.026,.18),black,q*3.4,-.066,-1.5,1.57);
    }
    b.add(tube(sag([-3.4,0,-4.94],[3.4,0,-4.94],.073),.023),i===0?metal:cord);
    hoist(b,.602+i*.04,.09,0,.48+i*.445,0,-2.4);
  }
  const cable=new Batch();
  cable.add(cyl(.037,.037,6.87),metal,0,.245,0,0,0,1.57);
  cable.add(tube(sag([-3.44,.31,0],[3.44,.34,0],.18),.017),black);
  for(const x of [-3.39,3.39]) cable.add(slab(.079,.073,.55),metal,x,.26,-.27);
  hoist(cable,.677,.065,0,4.09,-4.47,5);
  for(let j=0;j<6;j++){
    const b=new Batch();
    b.add(slab(.062,.184,.08),rust,0,.181,0);
    b.add(cyl(.1,.17,.34),metal,0,0,0,-.53);
    b.add(cyl(.156,.156,.033),j===4?black:hot,0,-.155,.092,-.53);
    hoist(b,.718+j*.011,.066,-2.75+j*1.1,4.09,-4.47,3);
    if(j!==4) {
      const l=new T.PointLight('#ff260c',0,7); l.position.set(-2.75+j*1.1,3.91,-4.18);
      world.add(l);fixtures.push(l);
    }
  }
  // Long exposures: the road is moving. Even the light held in the drop
  // changes direction while the drop itself remains on the same bolt.
  const traffic=new Strokes(138,{min:.0006}), paths=[];
  world.add(traffic);
  for(let i=0;i<46;i++) paths.push({x:r()*42,y:.47+9*r(),z:-6-r()*21,v:(i%2?1:-1)*(85+r()*105),length:2+r()*9});
  const walkers=new T.InstancedMesh(sculpt(person({hat:'hood',stride:.14,long:true}),{cell:.075}),
    tinted(kit),36);
  walkers.material.transparent=true; walkers.material.opacity=.37; walkers.material.depthWrite=false;
  walkers.frustumCulled=false; world.add(walkers);
  world.add(kit.card(12,.9,'#acefff',5,[0,3,4]),kit.card(10,.48,'#fff6ca',5,[0,.65,4]),
    kit.card(8,.26,'#ff3011',3,[0,1.72,3]));
  const m=new T.Matrix4(), smoke=kit.mist(11,[14,1.6,2],{size:3,k:.9,opacity:.13});
  smoke.position.z=-2.2; world.add(smoke);
  const station=new T.PointLight('#ffbe82',76,7);
  station.position.set(-1,1,-5.7); world.add(station);
  const deck=new Batch(); deck.add(slab(39,.22,5),metal);
  for(let i=-18;i<19;i++) deck.add(slab(.7,.044,.11),i%2?cold:red,i,.11,2.43);
  const ledge=deck.done({cast:false}); world.add(ledge);
  const scuff=new T.Mesh(new T.PlaneGeometry(2.1,.93).rotateX(-Math.PI/2),new T.ShaderMaterial({
    transparent:true, depthWrite:false,
    vertexShader:`varying vec2 v; void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v; void main(){gl_FragColor=vec4(.006,.003,.001,.84*(1.-smoothstep(0.,.49,length(v))));}`}));
  scuff.position.y=.009; world.add(scuff);
  const close=V(0,1.18,ctx.phone?9.7:6.83).add(pivot), focus=V(0,.71,0).add(pivot);
  const delta=pivot.clone().sub(B.dot.at), target=B.camera.pos.clone().add(delta), right=B.camera.look.clone().add(delta);
  const eye=V(),aim=V(),base=new T.Group(); base.position.copy(delta);
  // Change basis, not Dot's world position. Restore the room before arrival.
  const original=B.scene.children.filter(o=>o!==dot.mesh);
  base.add(...original); B.scene.add(base);
  function restore() {
    if(!base.parent)return;
    B.scene.add(...original); base.removeFromParent();
  }
  const shots=[{scene:A.scene},{scene},{scene:B.scene}];
  let last=0;
  return {seconds:5.8, flood:0, sets:[scene],
    update(u,dt) {
      if(u===1) {
        restore(); B.update?.(u*5.8,0); ctx.app.view(B,B.camera);
        dot.position.copy(B.dot.at); dot.scale=B.dot.size; dot.rotation.set(0,B.dot.turn||0,0);
        dot.to(B.dot.shape,0); dot.floor=B.dot.floor??0; this.flood=0;
        return shots[2];
      }
      dot.position.copy(pivot); dot.floor=0; dot.visible=true;
      dot.ripple=.15-.11*ramp(u,0,.17)*(1-ramp(u,.79,1));
      const change=ramp(u,.768,.963);
      dot.scale=lerp(A.dot.size,B.dot.size,change);
      if(change===0) {
        if(last===0||last>.768)dot.to(A.dot.shape,0);
      } else dot.between(A.dot.shape,B.dot.shape,change);
      dot.rotation.set(0,lerp(A.dot.turn||0,B.dot.turn||0,change),0);
      this.white=.47*(1-ramp(Math.abs(u-.856),0,.021));
      this.bloom=lerp(A.bloom??.28,B.bloom??.28,u);
      this.exposure=lerp(A.exposure??1.7,B.exposure??1.7,u);
      if (u<.148) {
        const k=ramp(u,0,.147);
        A.update?.(5.8*u,dt); view(close,focus,41,66,A,1-k);
        return shots[0];
      }
      const k=ramp(u,.36,.998);
      eye.lerpVectors(close,target,k); aim.lerpVectors(focus,right,k);
      eye.y+=2.35*Math.sin(k*Math.PI);
      eye.x+=1.65*Math.sin(k*Math.PI);
      view(eye,aim,lerp(41,B.camera.fov,k),lerp(66,B.camera.phoneFov||68,k));
      if(u>=.856) {
        B.update?.(u*5.8,0); return shots[2];
      }
      const flow=ramp(u,.147,.74), day=.5+.5*Math.sin(61*u), fade=1-ramp(u,.45,.73);
      sun.position.set(Math.sin(61*u)*6,2+day*4,Math.cos(61*u)*5); sun.intensity=.7+day*5*fade;
      this.white+=day**3*.22*fade;
      if(city) {
        city.group.position.x=11*Math.sin(flow*tau);
        city.group.position.y=-125+18*Math.cos(flow*tau);
        city.group.rotation.y=.85*Math.sin(flow*5);
        city.update(1236*flow,0);
      }
      for(let i=0;i<paths.length;i++){
        const p=paths[i], x=(p.x+p.v*flow+420)%42-21, d=Math.sign(p.v);
        for(let j=0;j<3;j++) traffic.put(i*3+j,x,p.y+j*.06,p.z,x+d*p.length,
          p.y+j*.06-.31,p.z-.27,.022,fade*(j===2?.22:.84),d>0?1:.39,d>0?.16:.74,d>0?.04:1);
      }
      traffic.sent(); smoke.update(flow*480); ledge.position.set(0,-.42-12*ramp(u,.36,.54),-3.8);
      walkers.visible=u<.55; station.intensity=76*fade;
      for(let i=0;i<36;i++){
        const d=i%2?1:-1,x=(i*11.6+79*flow*d+140)%14-7;
        walkers.setMatrixAt(i,m.makeScale(1.8+.74*Math.cos(i),.91+.21*Math.sin(i*9),1).setPosition(x,ledge.position.y+.11,-2.28-.84*(i%4)));
      }
      walkers.instanceMatrix.needsUpdate=true;
      island.position.y=-.106-ramp(u,.51,.595); island.visible=u<.595;
      for (const o of works) {
        const f=span(u,o.start,o.start+o.length), s=1-ramp(f,0,1);
        o.object.visible=f>0; o.object.position.set(o.x,o.y+s*o.travel,o.z);
        o.object.rotation.z=o.roll*s;
      }
      for(let i=0;i<fixtures.length;i++) fixtures[i].intensity=26*ramp(u,.785+i*.011,.8+i*.011);
      if(last<.59&&u>=.59) audio.play('clink');
      if(last<.812&&u>=.812) audio.play('bell');
      last=u;
      return shots[1];
    },
    dispose(){restore();release(scene,ctx,city);}
  };
}
