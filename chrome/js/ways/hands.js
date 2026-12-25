// Out of the ward and down to the night desk. The slowest journey: Dot is lifted off the pillow and passed along the night shift,
// from old hands to a mended work glove to a child, who lets it run out on a counter.
//
// The first half of this file makes people: flesh() turns a list of soft rods into one smooth skin, hand() is a cupped hand,
// skin() is what it is made of. sleeper.js and desk.js use them too.
import * as THREE from 'three';
import { rng, clamp, lerp, ease, span } from '../engine/maths.js';
import { Parts, paper, vnoise } from '../places/claw.js';
import { part, clearSet, skyline, warmUp } from './signs.js';

const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const step=(u,a,b)=>ease(span(u,a,b)), ramp=step;

// Origin is the hollow between the palms. Keep the cuffs and the skin together
// when turning a hand over to make a fold in the following journey.
export function pair(kit,i) {
  const root=new THREE.Group(), glove=i===2, child=i===3;
  const palm=hand({age:i===1?.64:0,glove:+glove,child:+child,seed:i+4,cell:.0031,curl:child?.38:.54});
  const m=skin(['#965236','#b07b5f','#498d89','#cf8557'][i],glove?{sss:0,rough:.39}:{bump:.26});
  const cloth=kit.mat('fabric',{color:['#427568','#463833','#224456','#ac4922'][i],grime:.17});
  const seam=kit.mat('fabric',{color:child?'#f4ad49':'#97a591',grime:.23});
  for(const side of [-1,1]) {
    const g=new THREE.Group(), sleeve=new Parts();
    g.scale.x=side;g.position.set(-.004*side,-.016,0);g.rotation.y=.076*side;
    const mesh=new THREE.Mesh(palm,m); g.add(mesh);
    const coat=new THREE.CylinderGeometry(.107,.048,1.12,34,48);
    const q=coat.attributes.position;
    for(let j=0;j<q.count;j++){
      const h=q.getY(j)+.56, a=Math.atan2(q.getX(j),q.getZ(j));
      const f=1+.056*Math.sin(a*5+h*21)+.035*Math.sin(54*h+a*3)+.043*Math.cos(77*h+Math.cos(a*4));
      q.setXYZ(j,q.getX(j)*f+.12*h*h,q.getY(j),q.getZ(j)*f+.59*h*h);
    }
    coat.computeVertexNormals();
    sleeve.put(cloth,coat,.046,-.008,.675,1.59);
    sleeve.cyl(kit.mat('fabric',{color:'#241813'}),.041,.041,.009,.048,-.006,.089,{rx:1.63,n:28});
    for(let j=0;j<9;j++) {
      const radius=.048+.002*Math.cos(j*1.65);
      sleeve.cyl((j===2||child&&j===5)?seam:cloth,radius,radius,.006,.048,-.006,.092+j*.004,{rx:1.63,n:24});
    }
    sleeve.done(g,{cast:false});root.add(g);
  }
  if(child)root.scale.setScalar(.8);
  return root;
}

/* Three people, one after another: the old hands that lift Dot off the pillow, a mended work glove, a child.
   Dot is never a ball here. It lies in a palm, sags between the fingers, pours to the next pair, and a thread of it clings to the thumb that is leaving. */
const POOL=.072, TIP=[V(.077,.129,-.028),V(.079,.132,-.029),V(.068,.111,-.026)];
let fetched;
export function prepare({kit}) { return fetched ||= kit.model('hands'); }

async function people(kit) {
  const model=await prepare({kit}); fetched=null;
  const cuff=[[.071,.021,.056,.048],[.073,.021,.058,.050],[.062,.022,.045,.040]];
  return ['hands_old','hands_glove','hands_child'].map((name,i)=>{
    const root=new THREE.Group(), found=model?.getObjectByName(name);
    if(!found) { root.add(pair(kit,[1,2,3][i])); return root; }
    found.position.set(0,0,0); found.traverse(o=>{ if(o.isMesh){ o.castShadow=o.receiveShadow=true; o.frustumCulled=false; if(o.material.envMapIntensity!=null)o.material.envMapIntensity=1.1; } }); root.add(found);
    // The model's sleeves are cut off short, so the coat goes on to the shoulder.
    const [x,y,rx,ry]=cuff[i]; let src; found.traverse(o=>{ if(o.isMesh&&!src)src=o; }); const P=src.geometry.attributes.position, U=src.geometry.attributes.uv, NN=src.geometry.attributes.normal, K=src.geometry.attributes.color; let far=-1; for(let j=0;j<P.count;j++)far=Math.max(far,P.getZ(j)); const z=far-.026, top=[]; for(let j=0;j<P.count;j++) if(P.getZ(j)>far-.075&&P.getZ(j)<far-.02&&NN.getY(j)>.75&&P.getX(j)>0) top.push([U.getX(j),U.getY(j),Math.abs(P.getX(j)-x),K?.getX(j)??1,K?.getY(j)??1,K?.getZ(j)??1]); top.sort((a,b)=>a[2]-b[2]); const [tu,tv,,cr,cg,cb]=top[0]||[0,0,0,1,1,1];   // one thread of the same cloth, from the top of the sleeve
    for(const s of [-1,1]) { const g=new THREE.CylinderGeometry(1,1,1,36,46,true).rotateX(Math.PI/2).translate(0,0,.5), q=g.attributes.position, uv=g.attributes.uv; for(let j=0;j<q.count;j++) { const h=q.getZ(j), a=Math.atan2(q.getY(j),q.getX(j)), f=(1+h*.75)*(1+Math.min(1,h*9)*(.05*Math.sin(a*3+h*34)+.035*Math.sin(h*71+a*5))); uv.setXY(j,tu+.0015*Math.sin(j*1.7),tv+.0015*Math.sin(j*2.9)); q.setXYZ(j,s*(x+h*.16+Math.cos(a)*rx*f),y-h*.34-.02*Math.sin(h*3)+Math.sin(a)*ry*f,z+h*.95); } if(s<0) { const I=g.index.array; for(let j=0;j<I.length;j+=3)[I[j],I[j+1]]=[I[j+1],I[j]]; } if(K) { const col=new Float32Array(q.count*4); for(let j=0;j<q.count;j++) { const fade=1-.6*clamp(Math.hypot(q.getX(j),q.getZ(j))-.3); col.set([cr*fade,cg*fade,cb*fade,1],j*4); } g.setAttribute('color',new THREE.BufferAttribute(col,4)); } g.computeVertexNormals(); const arm=new THREE.Mesh(g,src.material); arm.receiveShadow=true; arm.frustumCulled=false; root.add(arm); }
    return root;
  });
}

export default async function hands(ctx,A,B) {
  const {kit,dot,phone,audio}=ctx, scene=new THREE.Scene(), p=new Parts(), H=await people(kit);
  scene.environment=kit.ambient('#4a7f80','#1c3c42','#54331f',.75);
  scene.background=new THREE.Color('#092022'); scene.fog=new THREE.FogExp2('#153a3c',.044);
  const far=skyline(kit,scene,.6,-15,0,38), rail=kit.mat('metal',{color:'#456666',rust:.5});
  for(let i=-2;i<4;i++) p.box(rail,.034,5,.05,i*.47-.28,.88,-1.3); p.box(rail,4.6,.032,.06,.3,1.46,-1.32); p.box(rail,4.6,.073,.22,.3,.36,-1.29);
  const wet=paper(1024,512,c=>{ const r=rng(76); for(let i=0;i<1500;i++){ const x=r()*1024,y=r()*512,w=.23+r()*1.7; c.fillStyle=`rgba(219,255,244,${.03+.10*r()})`; c.beginPath();c.ellipse(x,y,w,w*1.51,0,0,7);c.fill(); if(i%7===0)c.fillRect(x,y,.69,-r()*123); } });
  p.quad(new THREE.MeshBasicMaterial({map:wet,transparent:true,depthWrite:false}),4.2,2.1,.3,1.1,-1.28); p.done(scene,{cast:false});
  const key=kit.spot('#ffc08a',2.3,[.42,1.72,.42],[.08,.95,0],{angle:.62,soft:.9,shadow:true}); key.light.shadow.normalBias=.0012; key.light.shadow.bias=-.0002; key.light.shadow.camera.near=.2; key.light.shadow.camera.far=2; scene.add(key);
  const rim=kit.spot('#74efd8',2.6,[-.5,1.55,-.85],[.08,.95,0],{angle:.7,soft:1}); scene.add(rim); const low=new THREE.PointLight('#ff9c62',.05,1); low.position.set(.1,.72,.3); scene.add(low);
  const cards=new THREE.Group(); cards.add(kit.card(.10,.62,'#d5efff',2.4,[-.34,.26,.10],[0,0,0]),kit.card(.36,.42,'#ffb679',.62,[.40,.22,.16],[0,0,0]),kit.card(.50,.09,'#fff7db',2.8,[.02,.42,-.10],[0,0,0]),kit.card(.62,.40,'#5fc9b6',.42,[-.05,.20,-.50],[0,0,0]),kit.card(.34,.24,'#ffd9a8',.55,[-.10,.46,.34],[0,0,0]),kit.card(.55,.26,'#ff9d62',.5,[.10,-.30,.30],[0,0,0]),kit.card(.10,.40,'#7fe6d4',1.1,[-.32,-.14,.12],[0,0,0])); scene.add(cards);

  /* ---- where hands are: the pool in the palm is what we place ---- */
  const m4=new THREE.Matrix4(), off=V(), e3=new THREE.Euler(), warmth=[A.scene,scene,B.scene];
  const place=(i,at,yaw,dip=0,roll=0)=>{ const g=H[i]; e3.set(dip,yaw,roll,'YXZ'); g.quaternion.setFromEuler(e3); off.set(0,POOL,0).applyQuaternion(g.quaternion); g.position.copy(at).sub(off); g.updateMatrixWorld(true); };
  const show=(set,list)=>{ for(let i=0;i<3;i++) { const on=list.includes(i); if(on&&H[i].parent!==set)set.add(H[i]); H[i].visible=on; } };
  const inHand=(i,x,y,z)=>V(x,y,z).applyMatrix4(H[i].matrixWorld);

  /* ---- Dot, made of what is happening to it. Everything here is in metres; seal() turns it into a shape. ---- */
  let L=[],S=[]; const limb=(a,r0,b,r1)=>L.push([a,r0,b,r1]);
  const flow=(pts,rad)=>{ for(let i=0;i<pts.length-1;i++) limb(pts[i],rad(i/(pts.length-1)),pts[i+1],rad((i+1)/(pts.length-1))); };
  const NOTCH=[.058,.060,.047]; const body=(i,m,lean,drip,k=1,side=i===1?-1:1)=>{                                          // what is lying in palm i: m of it is there, leaning, with a drip through the fingers
    if(m<.02)return; const q=Math.cbrt(m)*k, c=inHand(i,0,POOL+.004-.012*(1-q),-.002);
    S.push([c,.066*q,.027*q,.060*q]); const top=c.clone().addScaledVector(lean,.026*q); top.y+=.020*q; limb(c,.040*q,top,.031*q);
    if(drip>0) { const n=NOTCH[i],w=Math.min(1,drip/.03),a=inHand(i,side*n*.80,.094,-.040),b=inHand(i,side*(n+.018*w),.093-.006*w,-.047),d=b.clone(); d.y-=drip*1.25; const g=d.clone(); g.y-=.011; limb(c,.032*q,a,.0165*w); limb(a,.0165*w,b,.0125*w); limb(b,.0115*w,d,.0048*w); limb(d,.0088*w,g,.0112*w); } const lip=inHand(i,.003,.087,-.070*Math.min(1,q)), over=inHand(i,.004,.080,-.097*Math.min(1,q)-.002); limb(c,.030*q,lip,.013*q); if(drip>0) { limb(lip,.0125*q,over,.0095*q); const end=over.clone(); end.y-=drip; limb(over,.0092*q,end,.0036); const bead=end.clone(); bead.y-=.007; limb(end,.0068,bead,.0082); }
  };
  const rope=(a,b,sag,r0,r1,bulge=0,at=.5)=>{ const P=[]; for(let i=0;i<=7;i++) { const k=i/7,v=a.clone().lerp(b,k); v.y-=sag*4*k*(1-k); P.push(v); } flow(P,k=>lerp(r0,r1,k)*(1-.55*Math.sin(Math.PI*k))+bulge*Math.exp(-(((k-at)/.16)**2))); };
  const cling=(i,side,from,gone)=>{                                          // the thread to the thumb that is leaving
    const t=TIP[i], thumb=inHand(i,t.x*side,t.y-.002,t.z), d=thumb.distanceTo(from), thin=clamp(1.25-d*2.4,.32,1), e=1-ramp(gone,0,.8), end=from.clone().lerp(thumb,e), P=[]; if(e>.02) { for(let j=0;j<=7;j++) { const k=j/7,v=from.clone().lerp(end,k); v.y-=.055*d*4*k*(1-k)*e; P.push(v); } flow(P,k=>(.010*(1-k)**4+.0011*thin+.0035*k**9+.0026*Math.exp(-(((k-.57)/.05)**2)))*(gone>0?1-.5*gone:1)); }
    limb(thumb,.0072*(1-.45*gone),inHand(i,t.x*side*.98,t.y-.012,t.z+.006),.0050*(1-.45*gone));
  };
  const seal=(at,size,extra)=>{ const u=v=>[(v.x-at.x)/size,(v.y-at.y)/size,(v.z-at.z)/size]; const s={melt:extra?.melt??.10, limbs:[...L.map(([a,r0,b,r1])=>[...u(a),r0/size,...u(b),r1/size]),...(extra?.limbs||[])].slice(0,32), slabs:[...S.map(([c,x,y,z])=>[...u(c),x/size,y/size,z/size,.08,1]),...(extra?.slabs||[])].slice(0,6)}; L=[];S=[]; dot.to(s,0); };

  const view={pos:V(),look:V(),fov:37,phoneFov:59}, shot={scene}, CAM=V(.015,phone?.26:.205,phone?.50:.345), AT=V(0,.012,-.012), T0=.16, T1=.86, v0=V(), v1=V(), up=V(0,0,0);
  const lull=A.dot.shape, stamp=B.dot.shape, lx=lull.limbs.map(l=>l[0]), l0=Math.min(...lx), l1=Math.max(...lull.limbs.map(l=>l[4]));
  const pillow=A.dot.at.clone().add(V(.045,.066,.075)), P0=V(0,.96,0), P1=V(.166,.935,0), P2=V(.012,.905,.004), counter=B.dot.at.clone().add(V(-.02,.125,.115));
  const sheen=(at)=>{ cards.position.copy(at); }; let note=0; const say=n=>{ if(note<n){note=n;audio.note(n*2-1);audio.play('palm');} };
  H.forEach(g=>scene.add(g)); await warmUp(ctx,scene);
  return {
    seconds:11.5, flood:0, black:0, bloom:.2, exposure:1.6,
    update(u,dt,t) {
      dot.visible=true; dot.rotation.set(0,0,0); dot.quaternion.identity();
      if(u<T0) {                                                          // the old hands slide in beside the pillow, and Dot runs into them
        const k=u/T0, d=A.dot; A.update?.(t,dt); shot.scene=A.scene; show(A.scene,k>.12?[0]:[]);
        const come=ramp(k,.12,.6), run=ramp(k,.5,.94), rise=ramp(k,.84,1); v0.copy(pillow).add(up.set(-.06*(1-come),-.10*(1-come)+.02*rise,.42*(1-come))); place(0,v0,-.35,.05*(1-come));
        if(run>0) { body(0,run,up.set(-.3*(1-run),0,-.4*(1-run)),0); if(run<.97) { v1.copy(d.at).add(up.set(.05,.05,0)); rope(v1.clone(),inHand(0,0,POOL+.02,-.03),-.03,.020*(1-run)+.002,.016*(1-run)+.004); } }
        const f=x=>{ const q=Math.abs(span(x,l0,l1)-.62)/.62; return 1-ramp(run*1.4,1-q,1.4-q); }, rest=part(lull,f), some=run<.98;
        dot.position.copy(d.at); dot.scale=d.size; dot.floor=run>0?-1:(d.floor||0); dot.position.y-=run>0?.0:0; dot.glow=d.glow??.045; if(d.look)dot.look(d.look);
        if(run>0) seal(d.at,d.size,some?{melt:lerp(lull.melt,.09,run),limbs:rest.limbs,slabs:rest.slabs}:{melt:.09}); else dot.to(lull,0);
        const e=ramp(k,0,.9); v1.copy(v0).lerp(d.at,1-ramp(k,.35,.9)); view.pos.lerpVectors(A.camera.pos,up.copy(v1).add(CAM),e); view.look.lerpVectors(A.camera.look,up.copy(v1).add(AT),e); view.fov=lerp(A.camera.fov,37,e); view.phoneFov=lerp(A.camera.phoneFov||64,59,e);
        this.exposure=A.exposure??1.6; this.bloom=A.bloom??.2;
      } else if(u<T1) {
        const f=span(u,T0,T1); shot.scene=scene; show(scene,[0,1,2].filter(i=>i===0?f<.66:i===1?f>.06:f>.50));
        const bob=(a,b)=>.003*Math.sin(t*a+b), in1=ramp(f,.07,.25), go0=ramp(f,.47,.66), in2=ramp(f,.51,.68), go1=ramp(f,.86,1), yaw0=lerp(-.35,-1.2,ramp(f,0,.19));
        const fl1=ramp(f,.25,.46), fl2=ramp(f,.68,.86), dip0=-.20*Math.sin(Math.PI*clamp(fl1*.9))*(1-go0), dip1=-.20*Math.sin(Math.PI*clamp(fl2*.9))*(1-go1);
        place(0,v0.copy(P0).add(up.set(-.62*go0,.02*fl1-.13*go0+bob(1.3,0),.16*go0)),yaw0,dip0);
        place(1,v0.copy(P1).add(up.set(.62*(1-in1)+.60*go1,-.09*(1-in1)+.03*fl2-.12*go1+bob(1.1,2),.15*(1-in1)+.14*go1)),1.2,dip1);
        place(2,v0.copy(P2).add(up.set(-.60*(1-in2),-.12*(1-in2)+.035*go1+bob(1.5,4),.16*(1-in2))),lerp(-1.2,-.35,ramp(f,.86,1)));
        // who has how much of it, and what runs between them
        const a=1-fl1, b=fl1*(1-fl2), c=fl2, sway=.12*Math.sin(t*1.6);
        body(0,a,up.set(ramp(f,.10,.25)*.95+sway*.3,.25,-.12).clone(),f<.5?.020+.030*ramp(f,.0,.24)*(1-fl1):0);
        body(1,b,up.set(-.5*(1-ramp(f,.44,.55))-.9*ramp(f,.55,.68)+sway*.3,.25,-.12).clone(),b>.4?.016+.034*ramp(f,.47,.68):0);
        body(2,c,up.set(.6*(1-ramp(f,.86,.97))+sway*.3,.2,-.1).clone(),c>.5?.016+.02*ramp(f,.88,1):0,.86);
        if(fl1>.0&&fl1<.985) rope(inHand(0,.003,.092,-.074),inHand(1,0,POOL+.022,-.030),lerp(-.004,.018,fl1),.0165*Math.sin(Math.PI*clamp(fl1*.94+.05))+.002,.0135*Math.sin(Math.PI*clamp(fl1*.9+.09))+.003,.013*Math.sin(Math.PI*fl1),fl1);
        if(fl2>.0&&fl2<.985) rope(inHand(1,.003,.092,-.074),inHand(2,0,POOL+.020,-.026),lerp(-.004,.018,fl2),.0165*Math.sin(Math.PI*clamp(fl2*.94+.05))+.002,.0135*Math.sin(Math.PI*clamp(fl2*.9+.09))+.003,.013*Math.sin(Math.PI*fl2),fl2);
        if(fl1>.55&&f<.655) cling(0,1,inHand(1,-.01,POOL+.024,-.02),ramp(f,.60,.655)); if(fl2>.55&&f<.985) cling(1,-1,inHand(2,.008,POOL+.020,-.018),ramp(f,.945,.985));
        const x=lerp(lerp(0,P1.x,ramp(f,.14,.48)),P2.x,ramp(f,.55,.88)), y=lerp(lerp(P0.y,P1.y,ramp(f,.2,.48)),P2.y+.035*go1,ramp(f,.58,.9)); v1.set(x,y,0);
        dot.position.set(x,y-.40,0); dot.scale=.1; dot.floor=-9; dot.glow=.03; seal(dot.position,.1); sheen(v1);
        const push=1+.13*Math.sin(Math.PI*span(f,.10,.52))+.12*Math.sin(Math.PI*span(f,.54,.94)); view.pos.copy(v1).add(up.copy(CAM).multiplyScalar(push)); view.pos.x+=.05*Math.sin(f*7.5)*Math.sin(Math.PI*f); view.look.copy(v1).add(AT); view.fov=37; view.phoneFov=59;
        this.exposure=lerp(A.exposure??1.6,1.66,ramp(f,0,.08)); this.bloom=.2; if(fl1>.1)say(1); if(fl2>.1)say(2);
      } else {                                                            // the child reaches up and lets it run out on the form
        const k=span(u,T1,1), d=B.dot; B.update?.(t,dt); shot.scene=B.scene; show(B.scene,k<.80?[2]:[]);
        const run=ramp(k,.05,.46), back=ramp(k,.40,.80), snap=ramp(k,.56,.68); place(2,v0.copy(counter).add(up.set(-.10*back,.035*(1-ramp(k,0,.2))-.10*back,.46*back)),-.35,-.30*Math.sin(Math.PI*clamp(run*.85)));
        body(2,1-run,up.set(0,.1,-.8*run).clone(),0,.86); const base=d.at.clone(); base.y+=.03; if(run>0&&run<.985) rope(inHand(2,.003,.092,-.070),base,.0,.0155*Math.sin(Math.PI*clamp(run*.93+.05))+.002,.018*Math.sin(Math.PI*clamp(run*.9+.09))+.003,.012*Math.sin(Math.PI*run),run); if(run>.55&&snap<1) cling(2,1,base,snap);
        const grow=part(stamp,(x,y)=>ramp(run*1.5,y*.9,y*.9+.5)); dot.position.copy(d.at); dot.rotation.set(0,d.turn||0,0); dot.quaternion.setFromEuler(dot.rotation); dot.scale=d.size??B.plan.size; const busy=run<.985||snap<1; dot.floor=d.floor||0; dot.glow=d.glow??.05; if(d.look)dot.look(d.look);
        if(busy) seal(d.at,dot.scale,{melt:lerp(.07,stamp.melt,ramp(k,.4,.68)),limbs:grow.limbs,slabs:grow.slabs}); else { L=[];S=[];dot.to(stamp,0); }
        const e=ramp(k,.12,1); v1.copy(v0).lerp(d.at,ramp(k,.05,.5)); view.pos.lerpVectors(up.copy(v1).add(CAM),B.camera.pos,e); view.look.lerpVectors(up.copy(v1).add(AT),B.camera.look,e); view.fov=lerp(37,B.camera.fov,e); view.phoneFov=lerp(59,B.camera.phoneFov||80,e);
        this.exposure=lerp(1.66,B.exposure??1.6,ramp(k,0,.2)); this.bloom=lerp(.2,B.bloom??.2,ramp(k,0,.2)); if(run>.2)say(3);
      }
      ctx.app.view(null,view); return shot;
    },
    dispose(){ dot.visible=true; H.forEach(g=>g.removeFromParent()); H.forEach(g=>scene.add(g)); wet.dispose(); key.light.shadow.dispose(); far(); clearSet(kit,scene); },
  };
}

/* ---------- making people ---------- */

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * h * k / 6; };
/**
 * One smooth surface over many rods. groups: [{ k, join, rods: [[ax, ay, az, ra, bx, by, bz, rb], ...] }]. Rods in a group melt together by k,
 * and the group melts into the groups before it by join, so that fingers stay fingers. cell is the size of the mesh.
 * dent(x, y, z) may push the surface in or out; tint(x, y, z, nx, ny, nz, out) may colour it.
 */
export function flesh(groups, { cell = .004, dent = null, tint = null } = {}) {
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const g of groups) for (const r of g.rods) for (const o of [0, 4]) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], r[o + a] - r[o + 3]); hi[a] = Math.max(hi[a], r[o + a] + r[o + 3]); }
  const pad = cell * 4; lo = lo.map(v => v - pad); hi = hi.map(v => v + pad); const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1, N = nx * ny * nz, D = new Float32Array(N).fill(9), T = new Float32Array(N), at = (i, j, k) => (k * ny + j) * nx + i;
  for (const g of groups) { T.fill(9); const K = Math.max(g.k, 1e-4), J = Math.max(g.join ?? g.k, 1e-4);
    for (const r of g.rods) { const m = Math.max(r[3], r[7]) + Math.max(K, J) + cell * 3, b = [0, 1, 2].map(a => [Math.max(0, Math.floor((Math.min(r[a], r[a + 4]) - m - lo[a]) / cell)), Math.min([nx, ny, nz][a] - 1, Math.ceil((Math.max(r[a], r[a + 4]) + m - lo[a]) / cell))]), dx = r[4] - r[0], dy = r[5] - r[1], dz = r[6] - r[2], L = Math.max(dx * dx + dy * dy + dz * dz, 1e-9);
      for (let k = b[2][0]; k <= b[2][1]; k++) for (let j = b[1][0]; j <= b[1][1]; j++) for (let i = b[0][0]; i <= b[0][1]; i++) { const x = lo[0] + i * cell - r[0], y = lo[1] + j * cell - r[1], z = lo[2] + k * cell - r[2], h = clamp((x * dx + y * dy + z * dz) / L), d = Math.hypot(x - dx * h, y - dy * h, z - dz * h) - lerp(r[3], r[7], h), q = at(i, j, k); T[q] = smin(T[q], d, K); } }
    for (let q = 0; q < N; q++) if (T[q] < 8) D[q] = smin(D[q], T[q], J); }
  if (dent) for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = at(i, j, k); if (Math.abs(D[q]) < cell * 4) D[q] -= dent(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell); }
  // surface nets: one point in every cell the skin passes through
  const id = new Int32Array(N).fill(-1), P = [], I = [], E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], c = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let n = 0; for (let v = 0; v < 8; v++) { c[v] = D[at(i + (v & 1), j + (v >> 1 & 1), k + (v >> 2))]; if (c[v] < 0) n++; } if (!n || n === 8) continue; let x = 0, y = 0, z = 0, m = 0; for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); x += lerp(a & 1, b & 1, t); y += lerp(a >> 1 & 1, b >> 1 & 1, t); z += lerp(a >> 2, b >> 2, t); m++; } id[at(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / m) * cell, lo[1] + (j + y / m) * cell, lo[2] + (k + z / m) * cell); }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = at(i, j, k), s = D[q] < 0; const quad = (a, b, c2, d, f) => { if (a < 0 || b < 0 || c2 < 0 || d < 0) return; f ? I.push(a, b, c2, a, c2, d) : I.push(a, c2, b, a, d, c2); };
    if (s !== D[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[q], id[at(i, j - 1, k)], s); if (s !== D[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[q], id[at(i, j, k - 1)], s); if (s !== D[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[q], id[at(i - 1, j, k)], s); }
  const n = P.length / 3, Q = new Float32Array(P), S = new Float32Array(n * 3), U = new Float32Array(n * 2), val = (x, y, z) => { const a = clamp((x - lo[0]) / cell, 0, nx - 1.001), b = clamp((y - lo[1]) / cell, 0, ny - 1.001), d = clamp((z - lo[2]) / cell, 0, nz - 1.001), i = a | 0, j = b | 0, k = d | 0, f = a - i, g = b - j, h = d - k, v = (I2, J2, K2) => Math.min(D[at(I2, J2, K2)], cell * 4); return lerp(lerp(lerp(v(i, j, k), v(i + 1, j, k), f), lerp(v(i, j + 1, k), v(i + 1, j + 1, k), f), g), lerp(lerp(v(i, j, k + 1), v(i + 1, j, k + 1), f), lerp(v(i, j + 1, k + 1), v(i + 1, j + 1, k + 1), f), g), h); }, e = cell * .9, C = tint && new Float32Array(n * 3), out = [1, 1, 1];
  for (let v = 0; v < n; v++) { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; let a = val(x + e, y, z) - val(x - e, y, z), b = val(x, y + e, z) - val(x, y - e, z), d = val(x, y, z + e) - val(x, y, z - e); const l = Math.hypot(a, b, d) || 1; a /= l; b /= l; d /= l; S.set([a, b, d], v * 3); U[v * 2] = (Math.abs(a) > .7 ? z : x) * 5; U[v * 2 + 1] = (Math.abs(b) > .7 ? z : y) * 5; if (tint) { out[0] = out[1] = out[2] = 1; tint(x, y, z, a, b, d, out); C.set(out, v * 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Q, 3)); g.setAttribute('normal', new THREE.BufferAttribute(S, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (C) g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(I); return g;
}

let PORES; const pores = () => PORES ||= paper(256, 256, (c, w, h) => { const im = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, wrap = (s, o) => { const a = vnoise(x * s + o, y * s), b = vnoise((x - w) * s + o, y * s), k = x / w; return lerp(a, b, k * k * (3 - 2 * k)); }, v = 128 + (wrap(.5, 3) - .5) * 90 + (wrap(.16, 40) - .5) * 70; im.data.set([v, v, v, 255], i); } c.putImageData(im, 0, 0); }, false);
/** Skin that lets a little light through: red where it is thin, soft where it turns away. */
export function skin(color, o = {}) { const t = pores(); t.wrapS = t.wrapT = THREE.RepeatWrapping; const m = new THREE.MeshPhysicalMaterial({ color, roughness: o.rough ?? .52, bumpMap: t, bumpScale: o.bump ?? .7, vertexColors: o.tinted ?? true, clearcoat: o.coat ?? 0, clearcoatRoughness: .3, specularIntensity: .7, envMapIntensity: o.env ?? .8 }); t.repeat.set(4, 4); const glow = new THREE.Color(o.under || '#c2361a').multiplyScalar(o.sss ?? .16); m.onBeforeCompile = s => { s.uniforms.uUnder = { value: glow }; s.fragmentShader = 'uniform vec3 uUnder;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'float rimS=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),2.2);outgoingLight+=uUnder*(.25+rimS)*(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*4.;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'skin'; return m; }

/**
 * A right hand held palm up, half of a cup. x runs from where the little fingers meet out to the thumb, y is up, -z is where the fingers point.
 * Mirror it (scale.x = -1) for the left. who: age 0..1 thins it and raises the knuckles, child shortens it, glove makes it smooth and thick, curl closes the fingers.
 */
export function hand({ age = 0, child = 0, glove = 0, curl = 1, seed = 1, cell = .0026 } = {}) {
  const fat = 1 + child * .16 + glove * .16 - age * .10, len = 1 - child * .16 + age * .03, r = rng(seed * 31), J = [], groups = [], palm = [];
  const K = [[.015, .005, -.006], [.036, .003, -.020], [.058, .007, -.024], [.080, .018, -.016]], B = [[.024, .006, .072], [.035, .002, .076], [.047, .003, .076], [.058, .009, .070]], L = [[.033, .020, .018], [.041, .026, .021], [.045, .029, .022], [.040, .025, .021]], R = [.0084, .0093, .0097, .0095];
  for (let f = 0; f < 4; f++) { const [x, y, z] = K[f], q = R[f] * fat; palm.push([...B[f], .0145 * fat, x, y, z + .004, q * 1.25]);
    let a = .20 + r() * .06, px = x, py = y, pz = z; const lean = [.10, .02, -.10, -.22][f] - (child ? .02 : 0), rods = []; for (let s = 0; s < 3; s++) { const l = L[f][s] * len, turn = [.10, .46, .36][s] * curl * (1 + (f - 1.5) * .05) + r() * .05; a += turn; const nx = px + Math.sin(lean) * l * Math.cos(a), ny = py + Math.sin(a) * l, nz = pz - Math.cos(a) * l, r0 = q * [1, .94, .84][s], r1 = q * [.94, .84, .70][s]; rods.push([px, py, pz, r0, nx, ny, nz, r1]); if (s) rods.push([px, py - .0006, pz, r0 * (1.03 + age * .13), px, py - .0006, pz, r0 * (1.03 + age * .13)]); J.push([px, py, pz, (nx - px) / l, (ny - py) / l, (nz - pz) / l, s, r0]); px = nx; py = ny; pz = nz; } J.push([px, py, pz, 0, 1, 0, 3, q * .7]); groups.push({ k: .004, join: f ? .0042 : .008, rods }); }
  palm.push([.024, .004, .066, .0165 * fat, .018, .003, .024, .0135 * fat], [.036, .001, .050, .014 * fat, .056, .003, .010, .013 * fat]); const wrist = [[.030, .002, .078, .0215 * fat, .034, -.006, .165, .0245 * fat], [.052, .004, .078, .0205 * fat, .057, -.004, .165, .0235 * fat]];
  const thumb = [[.054, .010, .062, .0185 * fat, .080, .022, .034, .0170 * fat], [.082, .024, .034, .0145 * fat, .0985, .040, .004, .0112 * fat], [.0985, .040, .004, .0112 * fat, .0965, .052, -.020 * len, .0088 * fat], [.0965, .052, -.020 * len, .0092 * fat, .0955, .0555, -.027 * len, .0078 * fat]]; J.push([.0985, .040, .004, -.07, .45, -.89, 1, .011], [.082, .024, .034, .4, .4, -.8, 0, .014]);
  const cup = { k: .010, rods: palm }, all = [cup, { k: .012, join: .014, rods: wrist }, { k: .008, join: .011, rods: thumb }, ...groups];
  const crease = (x, y, z) => { let c = 0; for (const j of J) { if (j[6] === 3) continue; const dx = x - j[0], dy = y - j[1], dz = z - j[2], d = dx * dx + dy * dy + dz * dz; if (d > j[7] * j[7] * 4) continue; const t = dx * j[3] + dy * j[4] + dz * j[5], up = clamp((dy * -j[5] + dz * j[4]) / j[7] * -1 + .2 + dy / j[7]); c = Math.max(c, Math.exp(-((t / .0011) ** 2)) * up * .9, Math.exp(-(((t + .0032) / .0009) ** 2)) * up * .4); } return c; };
  const lines = [[[.014, .006], [.036, -.002], [.060, -.004], [.078, .004]], [[.012, .022], [.034, .020], [.056, .012], [.082, .010]], [[.074, .012], [.058, .026], [.046, .046], [.044, .070]]], line = (x, z) => { let m = 9; for (const l of lines) for (let i = 0; i < l.length - 1; i++) { const [ax, az] = l[i], [bx, bz] = l[i + 1], t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)); m = Math.min(m, Math.hypot(x - lerp(ax, bx, t), z - lerp(az, bz, t))); } return Math.exp(-((m / .0011) ** 2)); };
  return flesh(all, { cell, dent: (x, y, z) => { const up = 1; let d = (vnoise(x * 190 + seed, z * 190 + y * 90) - .5) * (glove ? .0014 : .0007 + age * .0012); if (!glove) d -= crease(x, y, z) * .0012 * up + line(x, z) * .0009 * clamp(z * 40 + 1.2); else if (z > .10) d += Math.sin(z * 900 + Math.sin(x * 160) * 2) * .0011; if (age && z > .02) d += Math.max(0, vnoise(x * 140 + 9, z * 34 + 2) - .55) * .005 * age; return d; },
    tint: (x, y, z, a, b, c, o) => { if (glove) { const w = .86 + .22 * vnoise(x * 70, z * 70); o[0] = o[1] = o[2] = w; return; } const cr = Math.max(crease(x, y, z), line(x, z) * .8 * clamp(b * 2) * clamp(z * 40 + 1.2)), p = vnoise(x * 60 + seed * 7, z * 60 + y * 40), tip = J.reduce((m, j) => j[6] === 3 ? Math.max(m, 1 - Math.hypot(x - j[0], y - j[1], z - j[2]) / .017) : m, 0), spot = age * clamp((vnoise(x * 170 + 3, z * 170) - .74) * 9) * (b < 0 ? 1 : .3), palmside = clamp(b * .8 + .5); o[0] = (1.0 + .10 * palmside) * (.92 + p * .14) * (1 - cr * .34) * (1 - spot * .3); o[1] = (.95 + .12 * palmside) * (.90 + p * .16) * (1 - cr * .52) * (1 - tip * .16) * (1 - spot * .42); o[2] = (.95 + .12 * palmside) * (.90 + p * .16) * (1 - cr * .56) * (1 - tip * .20) * (1 - spot * .5); } });
}
