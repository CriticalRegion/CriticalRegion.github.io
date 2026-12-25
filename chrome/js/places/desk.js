import * as THREE from 'three';
import { breathe } from '../engine/breathe.js';
import { rng, span, ease, lerp } from '../engine/maths.js';
import { Parts, hang, paper } from './claw.js';
import { frontline } from '../demos/frontline.js';
import { hand, skin } from '../ways/hands.js';

const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const {sin,cos,PI}=Math;

// Seen from behind, winter coats hide all but the hairline and the ears.
function queue(p,kit,r) {
  const coats=['#364840','#33363c','#835441','#18323b','#443b35','#766c52'].map(color=>kit.mat('fabric',{color}));
  const hair=['#1f1915','#543323','#8b7861'].map(color=>kit.mat('fabric',{color}));
  const skin=kit.mat('paint',{color:'#915e44',rough:.83});
  for(let j=0;j<18;j++) {
    const x=-1.54-Math.min(j,4)*.55-.19*sin(j*.8)+(j===1?.153:0), z=.54-Math.max(j-4,0)*.83;
    const c=coats[r()*6|0], h=hair[r()*3|0], H=1.55+r()*.36;
    p.within(x,0,z,j<4?-1.06:.13+r()*.26,()=>{
      const child=j===1, y=child?1.24:H;
      for(const s of [-1,1]){
        p.cyl(coats[1],.097,.069,.81,s*.108,.49,s*.066,{n:10});
        p.ball(hair[0],.1,s*.114,.078,s*.066-.061,.92,.73,1.56,9);
        p.tube(c,[[s*.195,y-.42,.01],[s*.252,y-.69,.042],[s*.223,y-.91,-.046]],.074,{n:8,seg:7});
      }
      p.ball(c,.253,0,y-.51,0,1,1.05,.68,13);
      p.cyl(c,.176,.219,child?.46:.68,0,y-(child?.64:.79),0,{n:12});
      p.cyl(skin,.076,.082,.195,0,y-.26,0,{n:11});
      p.ball(skin,.116,0,y-.141,-.033,.92,1.22,1.01,13);
      p.ball(h,.121,0,y-.105,0,.98,1.06,1,13);
      if(j%3===0)p.ball(h,.073,.013,y-.12,.104,1,1.12,.87,10);
      const scarf=coats[(j+2)%6];
      p.ball(scarf,.14,0,y-.307,.055,1.26,.57,.95,12);
      if(j%4===1) {
        p.cyl(scarf,.12,.124,.056,0,y-.079,-.014);
        p.ball(scarf,.121,0,y-.034,0,1,.8,.94);
      }
    });
  }
}

export default async function desk(ctx,plan) {
  const {kit,phone,calm}=ctx,scene=new THREE.Scene(),p=new Parts(),r=rng(602);
  await breathe(); scene.environment=kit.ambient('#77847a','#3e4642','#342416',.89);
  await breathe(); scene.fog=new THREE.FogExp2('#14282c',.064);scene.background=new THREE.Color('#0a171a');
  await breathe(); const mat=(kind,color,o)=>kit.mat(kind,{color,...o});
  await breathe(); const wood=mat('wood','#70472a',{rough:.38}), dark=mat('metal','#202c2d'), steel=mat('metal','#9c9381'), tile=mat('tile','#494d42'), yellow=mat('plaster','#b3986b',{soot:.38});
  await breathe(); const green=mat('paint','#355049'), brass=mat('metal','#b78945'), black=kit.mat('rubber'), paperM=mat('plaster','#dec79e'), tape=mat('paint','#b2a688'), red=mat('paint','#a03517'), string=mat('fabric','#87372a');
  await breathe(); const glow=kit.glow('#ffbc5c',1.28), strip=kit.glow('#caffec',.87), bad=kit.glow('#d5ffec',1.88);
  await breathe(); p.box(dark,15,.21,20,0,-.121,-3);p.box(dark,15,.15,20,0,3.74,-3);
  await breathe(); for(let i=-8;i<7;i++)for(let j=-12;j<5;j++){
    p.box(tile,.985,.047,.985,i,.001,j,{r:0});
    if(i!==-2||j!==-1)p.box(yellow,.98,.07,.98,i,3.41,j,{rx:r()*.018,r:0});
  }
  await breathe(); for(const x of [-5.33,4.2]){
    p.box(yellow,.24,3.5,17,x,1.74,-4);p.box(green,.32,1.11,17,x,.55,-4);
    for(let j=0;j<5;j++){
      p.box(dark,.36,1.88,1.57,x,2.04,-2*j);
      for(let k=0;k<11;k++)p.box(steel,.43,.042,1.53,x,1.31+k*.15,-2*j,{rz:.34,r:0});
    }
  }
  await breathe(); for(let j=0;j<6;j++)for(const x of [-3.32,.36]){
    const z=1-j*2.4;
    p.box(dark,1.99,.11,.42,x,3.27,z,{rz:j===1?-.032:0});
    for(const s of [-1,1])p.cyl(j===2&&x<0?dark:j===3&&s===1?bad:strip,.027,.027,1.82,x,3.19,z+s*.11,{rz:PI*.5,n:10});
  }
  await breathe(); p.box(yellow,11,4,.24,0,1.73,-11);p.box(green,1.52,2.38,.28,-3.48,1.2,-10.88);
  // The leak.
  await breathe(); p.wire(black,[-2.41,3.37,-1],[-1.51,3.37,-1.25],.79,.023);
  await breathe(); p.within(-.26,0,0,0,()=>{
    p.cyl(steel,.21,.16,.4,-2,.23,-1);p.cyl(dark,.2,.2,.023,-2,.43,-1);
    p.cyl(tape,.197,.193,.037,-2,.361,-1);
    p.tube(steel,[[-2.2,.39,-1],[-2.14,.53,-.93],[-2,.61,-.91],[-1.8,.39,-1]],.009);
  });
  await breathe(); const drip=new THREE.Mesh(new THREE.SphereGeometry(.012,8,6),kit.glass({opacity:.74}));
  await breathe(); drip.scale.y=2.4;scene.add(drip);
  await breathe(); const [windowOne,people,workers]=await Promise.all(['council-window','crowd','workers'].map(key=>kit.model(key)));
  await breathe(); if(people){
    for(let i=0;i<13;i++){
      const id=[7,1,3,8,9,6,5,0,2,1,3,7,8][i], guest=people.getObjectByName(`person_${id}`)?.clone();
      if(!guest)continue;
      guest.position.set(-2.64-.21*sin(i*1.75),.024,.27-.84*i);
      guest.rotation.y=i===0?1.76:r()*.83-.31;
      guest.castShadow=false;scene.add(guest);
    }
  }else queue(p,kit,r);
  await breathe(); for(const x of [-2.77,-4.75]) for(let j=0;j<6;j++){
    const z=1-j*1.77;
    p.cyl(steel,.028,.034,.89,x,.45,z);p.cyl(black,.13,.17,.067,x,.05,z);
    p.ball(brass,.06,x,.93,z,1,1,1,10);
    if(j<5)p.wire(string,[x,.89,z],[x,.89,z-1.77],.32,.028);
  }
  // Green partition with a cashier's aperture, shelving and tied case files behind it.
  await breathe(); p.box(green,5.04,3.45,.17,1.25,1.72,-3.11);
  await breathe(); for(let i=0;i<5;i++){
    p.box(wood,4,.055,.58,1.14,.59+i*.48,-2.67);
    for(let j=0;j<18;j++) {
      const h=.31+r()*.14,x=-.71+j*.215;
      p.box([paperM,green,wood,red][r()*4|0],.185,h,.39,x,.62+i*.48+h/2,-2.58,{rz:.10*(r()-.5),r:0});
      p.box(tape,.14,.07,.012,x,.8+i*.48,-2.38,{r:0});
    }
  }
  // The brass tray is the origin of the shot. Raise the slot to clear the clerk's wrist.
  await breathe(); const glass=kit.glass({opacity:.039,roughness:.61,envMapIntensity:.32,side:THREE.FrontSide});
  await breathe(); if(windowOne){
    windowOne.traverse(o=>{
      if(!o.isMesh||o.name==='queue')return;
      if(o.material.name==='GLASS'){o.material=glass;o.castShadow=false;}
      const g=o.geometry=o.geometry.clone(), v=g.attributes.position;
      for(let i=0;i<v.count;i++){
        const y=v.getY(i);
        if(Math.hypot(v.getX(i),y-1.582)<.208)v.setX(i,v.getX(i)-.307);
        if(Math.abs(v.getZ(i))<.09&&y>1.049&&y<1.36)v.setY(i,y+.094*(1-ease(span(y,1.15,1.36))));
      }
    });
    scene.add(windowOne);
  }else {
    p.box(green,2,.94,.77,0,.47,0);p.box(wood,2.1,.06,.84,0,.97,0);
    for(const s of [-1,1])p.box(brass,.11,1.4,.12,.96*s,1.7,0);
    p.quad(glass,1.9,.94,0,1.67,0);
  }
  await breathe(); const clerk=workers?.getObjectByName('clerk');
  await breathe(); const grip=new THREE.Mesh(hand({age:.42,curl:1.35,cell:.0033}),skin('#bc7652',{bump:.12}));
  await breathe(); grip.rotation.set(PI,-.36,0,'YXZ');grip.scale.setScalar(1.29);
  await breathe(); grip.position.set(.083,1.251,.297);grip.castShadow=true;scene.add(grip);
  await breathe(); if(clerk){
    // Replace the static paper and the offering hand, leaving the far arm holding its folder.
    const g=clerk.geometry=clerk.geometry.clone(),v=g.attributes.position,idx=g.index,keep=[];
    for(let i=0;i<idx.count;i+=3){
      const j=idx.getX(i);
      if(v.getZ(j)>.409&&v.getX(j)>-.02&&v.getY(j)<1.21)continue;
      keep.push(j,idx.getX(i+1),idx.getX(i+2));
    }
    g.setIndex(keep);
    // Seven hours into the shift: the head hangs over the form, and the lamp only finds the top of it.
    if(g.attributes.color)g.attributes.color=g.attributes.color.clone();
    const n=g.attributes.normal,c=g.attributes.color,px=0,py=1.425,pz=.0;
    for(let i=0;i<v.count;i++) {
      const x=v.getX(i)-px,y=v.getY(i)-py,z=v.getZ(i)-pz; if(y<-.03||Math.abs(x)>.17)continue;
      const k=ease(span(y,-.02,.11)),a=.36*k,co=Math.cos(a),si=Math.sin(a),lean=.05*k,cl=Math.cos(lean),sl=Math.sin(lean);
      const Y=y*co-z*si,Z=y*si+z*co; v.setXYZ(i,px+x*cl-Y*sl,py+x*sl+Y*cl-.012*k,pz+Z+.02*k);
      const nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i); n.setXYZ(i,nx,ny*co-nz*si,ny*si+nz*co);
      if(c) { const face=ease(span(z,.02,.09))*ease(span(y,.03,.08))*(1-ease(span(y,.19,.25))),d=(1-.40*k)*(1-.60*face); c.setXYZ(i,c.getX(i)*d,c.getY(i)*d,c.getZ(i)*d); }
    }
    clerk.position.set(.365,.06,-.405);clerk.rotation.y=-.57;scene.add(clerk);
  }
  await breathe(); const cuff=mat('fabric','#533831');
  await breathe(); p.tube(cuff,[[.396,1.211,-.24],[.28,1.139,-.02],[.191,1.159,.093],[.19,1.22,.156]],.068);
  await breathe(); for(let j=0;j<5;j++)p.cyl(j===2?brass:cuff,.062,.064,.009,.19,1.208+j*.004,.141+j*.006,{rx:1.12});
  await breathe(); p.box(green,2.08,.99,.21,0,2.901,-.054);
  await breathe(); p.box(wood,1.75,.087,.79,-1.93,.947,.015);
  await breathe(); p.box(green,1.78,.94,.46,-1.91,.47,-.044);
  await breathe(); p.box(wood,2.47,.087,.79,2.29,.947,.015);
  await breathe(); const name=await hang(kit,'desk',{h:.342,px:1024,missing:[4],stickers:0,grime:.55});
  await breathe(); name.face.material.roughness=.89;name.position.set(-.06,2.618,.116);scene.add(name);
  await breathe(); const face=kit.screen(.532,.161,(c,w,h)=>{
    c.fillStyle='#0e1516';c.fillRect(0,0,w,h);c.fillStyle='#ffa244';
    c.font='bold 176px monospace';c.fillText('076',164,184);
    c.fillStyle='#1c18146a';for(let j=0;j<h;j+=5)c.fillRect(0,j,w,2);
  },{px:640,k:1.4});
  await breathe(); if(windowOne){face.material.map.flipY=false;windowOne.getObjectByName('screen').material=face.material;}
  else {face.position.set(.33,2.174,.22);scene.add(face);}
  await breathe(); const number=kit.screen(.82,.24,(c,w,h)=>{
    c.fillStyle='#17312e';c.fillRect(0,0,w,h);c.fillStyle='#efd398';
    c.font='bold 92px Georgia';c.fillText('1',14,98);c.font='bold 62px Georgia';c.fillText('Frontline',106,86);
  },{px:512,k:.71});
  await breathe(); number.position.set(-.48,2.214,.316);scene.add(number);
  // The caseworker sees the screen. From here we see vents and a power lead.
  await breathe(); p.within(-.567,1.301,-.42,2.23,()=>{
    p.box(black,.512,.31,.058,0,0,0);p.box(dark,.31,.198,.048,0,0,-.032);
    for(let i=0;i<13;i++)p.box(black,.009,.043,.01,i*.018-.113,.049,-.054);
    p.box(steel,.04,.26,.042,0,-.178,0);
  });
  // Hand-wound clock: 03:00.
  await breathe(); const clock=paper(256,256,c=>{
    c.fillStyle='#efdbb0';c.beginPath();c.arc(128,128,124,0,7);c.fill();c.translate(128,128);
    c.fillStyle='#24221c';
    for(let j=0;j<60;j++){c.fillRect(-2,-114,j%5?2:6,j%5?7:16);c.rotate(PI/30);}
    c.fillRect(-5,-90,10,92);c.fillRect(0,-6,66,12);
  });
  await breathe(); p.box(green,.83,2.48,.142,1.453,2.05,-.12);
  await breathe(); p.cyl(dark,.199,.199,.092,1.219,2.192,.02,{rx:PI/2});p.quad(new THREE.MeshBasicMaterial({map:clock,alphaTest:.55,color:'#766847'}),.38,.38,1.219,2.192,.07);
  // Three gates with brass rollers; bundles stop on the clerk's blotter.
  await breathe(); p.within(-1.45,-.08,-.26,0,()=>{
  for(let i=0;i<3;i++) {
    const x=-.86+i*.51;
    for(const z of [.128,.548])p.box(brass,.049,.235,.046,x,1.182,z);
    p.box(green,.09,.068,.49,x,1.304,.34);p.cyl(steel,.029,.029,.39,x,1.237,.34,{rx:PI/2});
    p.ball(i===2?black:glow,.022,x,1.305,.59);
  }
  });
  await breathe(); const form=paper(640,460,(c,w,h)=>{
    c.fillStyle='#e8dbbd';c.fillRect(0,0,w,h);c.fillStyle='#133334';
    c.font='bold 50px Georgia';c.fillText('Emergency support',24,68);
    for(let j=0;j<6;j++){c.fillRect(24,100+j*38,290,3);c.strokeRect(348,96+j*38,240,31);}
    c.fillStyle='#a3291f';c.fillRect(20,344,600,96);c.fillStyle='#fce8c2';c.font='bold 68px monospace';c.fillText('076   REVIEW',66,414);
  });
  await breathe(); p.quad(new THREE.MeshStandardMaterial({map:form}),.442,.32,.04,1.022,.313,undefined,{rx:-PI/2,rz:-.08});
  // A thumb-sized neck holds the liquid seal just off the unsigned form.
  await breathe(); const stamp={melt:.12,slabs:[[0,.11,0,.54,.101,.282,.095],[-.075,.78,-.044,.247,.204,.22,.2,1]],
    limbs:[[0,.18,0,.235,-.085,.71,-.04,.124],[.32,.09,.22,.065,.29,.019,.235,.03],[-.47,.075,.04,.068,-.65,.045,.071,.035]]};
  await breathe(); const invitation=new THREE.Mesh(new THREE.BoxGeometry(.54,.32,.42),new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}));
  await breathe(); invitation.position.set(.055,1.16,.255);scene.add(invitation);
  await breathe(); const files=[];
  await breathe(); for(let j=0;j<4;j++){
    const file=new THREE.Group(), q=new Parts();
    for(let i=0;i<9;i++)q.box(i===8?yellow:paperM,.37,.005,.289,r()*.019,.006*i,0,{ry:r()*.041,r:0});
    q.box(red,.092,.006,.04,-.074,.049,.15);
    for(const d of [0,1])q.box(string,d?.39:.004,.006,d?.004:.301,0,.055+d*.002,0,{r:0});
    for(const s of [-1,1])q.tube(string,[[0,.056,0],[.031*s,.077,-.016],[.056*s,.065,0],[.027*s,.059,.011],[0,.059,0]],.002,{seg:11,n:5});
    q.done(file);scene.add(file);files.push(file);
  }
  let ticket;
  // A dying aspidastra, and a taped ticket dispenser.
  await breathe(); p.cyl(wood,.169,.116,.28,2.78,1.21,.05);
  await breathe(); for(let i=0;i<12;i++){
    const a=i*2.4;
    p.tube(i%3?green:wood,[[2.78,1.32,.05],[2.78+.1*sin(a),1.54+r()*.36,.05+.1*cos(a)],[2.78+.28*sin(a),1.49,.05+.21*cos(a)],[2.78+.33*sin(a),1.26,.05+.23*cos(a)]],.016,{seg:14,n:5});
    p.within(2.78+.29*sin(a),1.46,.05+.21*cos(a),a,()=>{
      const leaf=new THREE.PlaneGeometry(.14,.37,6,11), q=leaf.attributes.position;
      for(let j=0;j<q.count;j++){
        const k=.5+q.getY(j)/.37, w=q.getX(j);
        q.setXYZ(j,w*Math.max(0,sin(k*PI))**.65,q.getY(j),.056*sin(PI*k)-.07*k+.34*Math.abs(w));
      }
      leaf.computeVertexNormals();p.put(i%3===1?yellow:green,leaf);
    });
  }
  await breathe(); p.within(phone?.408:.31,-.11,-.31,0,()=>{
  p.cyl(dark,.046,.046,1.52,-1.13,.76,.76);
  ticket=paper(128,128,c=>{
    c.fillStyle='#e9d0a1';c.fillRect(0,0,128,128);c.fillStyle='#452117';
    c.font='bold 62px Georgia';c.fillText('076',8,86);
    for(let i=0;i<28;i++)c.fillRect(9+i*4,96,i%3?2:1,19);
  });
  p.within(.39,.26,-.31,.0,()=>{
    p.cyl(red,.193,.193,.23,-1.52,1.31,1.07,{rx:PI/2});
    p.box(black,.204,.036,.12,-1.52,1.265,1.16);
    p.box(paperM,.132,.146,.007,-1.52,1.219,1.26,{rx:-.55});
    p.quad(new THREE.MeshBasicMaterial({map:ticket,color:'#bdab8e'}),.127,.142,-1.52,1.223,1.267,undefined,{rx:-.55});
    for(const s of [-1,1])p.box(tape,.12,.042,.016,-1.52+.098*s,1.38,1.192,{rz:s*.72});
  });
  });
  await breathe(); const notice=paper(320,448,c=>{
    c.fillStyle='#d4c496';c.fillRect(0,0,320,448);
    c.fillStyle='#963f28';c.fillRect(15,23,290,61);
    c.fillStyle='#fff1cf';c.font='bold 39px Georgia';c.fillText('Please wait',47,67);
    c.fillStyle='#392415';c.font='28px Georgia';c.fillText('A person reviews',26,134);c.fillText('every case.',26,168);
    for(let j=0;j<18;j++)c.fillRect(26,208+j*12,115+r()*142,4);
  });
  await breathe(); p.within(phone?-.44:0,0,0,0,()=>{
  for(const s of [-1,1])p.wire(string,[-1.425+.12*s,2.17,-.06],[-1.425+.12*s,3.42,-.06],.03,.004);
  p.box(paperM,.33,.46,.008,-1.425,1.96,-.045,{rz:.095});
  p.quad(new THREE.MeshBasicMaterial({map:notice,color:'#ad926c'}),.33,.46,-1.425,1.96,-.038,undefined,{rz:.095});
  p.box(tape,.129,.042,.012,-1.425,2.19,-.029,{rz:.13});
  });
  // Brass reading lamp with chipped green enamel.
  await breathe(); p.within(-1.07,-.098,-.301,0,()=>{
  p.cyl(brass,.166,.185,.053,1.89,1.102,.521);
  p.tube(brass,[[1.89,1.105,.52],[1.976,1.56,.52],[1.96,1.79,.52],[1.79,1.81,.52]],.021);
  p.cyl(green,.083,.174,.148,1.83,1.761,.53,{rz:-.22,n:32});
  p.cyl(glow,.157,.158,.012,1.814,1.693,.53,{rz:-.22,n:32});
  p.ball(glow,.036,1.814,1.672,.53);
  p.wire(black,[1.92,1.106,.521],[2.54,1.109,-.308],.049,.012);
  });
  await breathe(); p.done(scene,{cast:false});
  await breathe(); const pool=kit.spot('#ffb45e',2.16,[.66,1.518,.23],[.054,1.05,.187],{angle:1.14,shadow:true,soft:.95});
  await breathe(); pool.light.shadow.normalBias=.002;scene.add(pool);
  await breathe(); const lamp=new THREE.PointLight('#ffad4f',.46,1.65);lamp.position.set(.6,1.46,.26);scene.add(lamp);
  await breathe(); for(const z of [1,-3,-7]) {
    const l=new THREE.PointLight('#69e6f5',z===1?3:16,6);l.position.set(z===1?-2.17:-3.4,2.98,z);scene.add(l);
  }
  await breathe(); scene.add(kit.spot('#ffcd9a',2.6,[.76,2.27,.007],[.22,1.51,-.29],{soft:.88,angle:.76}),
    kit.spot('#ff6142',6,[-.18,1.78,-1.42],[.74,1.66,-2.84],{soft:1,angle:1.18}));
  await breathe(); const demo=frontline(),at=V(.128,1.032,.333);
  await breathe(); const gateLamp=new THREE.PointLight('#ff9a46',.36,1.31);
  await breathe(); gateLamp.position.set(-1.925,1.47,.205);scene.add(gateLamp);
  await breathe(); for(const [x,y,w,h,col] of [[-.26,1.28,.087,.46,'#dbffff'],[.41,1.22,.052,.42,'#ffb358'],[.19,1.34,.46,.051,'#ffffff']])
    scene.add(kit.card(w,h,col,5,[x,y,.71],at.toArray()));
  return {scene,bed:'office',exposure:1.57,bloom:.17,cards:false,
    dot:{at,size:.216,shape:stamp,look:V(.39,1.6,.96)},
    camera:{pos:phone?V(.06,1.43,2.7):V(-.204,1.41,2.18),look:phone?V(-.116,1.28,0):V(-.469,1.60,0),fov:62,phoneFov:87,sway:.014},
    demo:{...demo,label:'Open window one',object:[invitation,number,clerk||face],focus:{pos:V(.14,1.21,.98),look:at,fov:39,phoneFov:71}},
    update(t){
      name.update(t,calm);
      // Each arriving file tugs at the seal. The hand catches it before the impression.
      const lift=calm?0:.028*sin(PI*((t*.49)%1))**4;
      grip.position.y=1.251+lift;
      if(ctx.app.mode==='stay'&&ctx.app.now?.scene===scene){
        const {uC,uA,uB}=ctx.dot.u, rise=lift/.216;
        uC.value[0].y=.11+rise;uC.value[1].y=.78+rise;
        uA.value[0].y=.18+rise;uB.value[0].y=.71+rise;
        uA.value[1].y=.09+rise;uA.value[2].y=.075+rise;
      }
      bad.color.setScalar(calm?1.1:1.28+.63*sin(t*5.2)*sin(t*2.1));
      drip.position.set(-2.24,3.31-2.85*((t*.68)%1)**2,-1.025);
      for(let i=0;i<files.length;i++) {
        const a=(t*.49+i)%4, k=Math.floor(a);
        files[i].position.set(-2.579+.51*(k+ease(span(a-k,.18,k===3?.59:.95))),1.011,.085);
        files[i].rotation.y=.024*sin(i*13);
        files[i].scale.set(1,Math.min(1,.01+a*6),1);
        files[i].position.z-=1.16*ease(span(a,3.75,4));
      }
    },
    dispose(){demo.stop();grip.material.dispose();number.material.map.dispose();form.dispose();glass.dispose();name.dispose();clock.dispose();ticket.dispose();notice.dispose();face.material.map.dispose();pool.light.shadow.dispose();scene.environment.dispose();}
  };
}
