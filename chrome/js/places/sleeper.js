import * as THREE from 'three';
import { breathe } from '../engine/breathe.js';
import { rng, ease, span, lerp } from '../engine/maths.js';
import { Parts, hang, paper } from './claw.js';
import { skyline } from '../ways/signs.js';
import { eegDemo, wave, storm, WARN, NIGHT, LEAD, clock } from '../demos/eeg.js';

const V = (x,y,z) => new THREE.Vector3(x,y,z);
const {sin,cos,exp,PI} = Math;

// A continuous cloth, including the part that hangs over the mattress.
function quilt(mat) {
  const g = new THREE.PlaneGeometry(1,1,82,66), q = g.attributes.position;
  for(let i=0;i<q.count;i++) {
    const u=q.getX(i)+.5, v=q.getY(i)*2, a=Math.abs(v);
    const edge=ease(span(a,.49,1)), shoulder=exp(-((u-.91)**2)*60);
    const x=-1.28+1.82*u+.035*sin(v*6+u*5)+.04*shoulder*cos(v*5)-.205*ease(span(v,.02,.31))*u**4;
    const z=.562*Math.tanh(2.94*v)+.012*edge*sin(x*24+v*5);
    const folds=.022*sin(16*x+v*5+2*sin(x*5))+.013*sin(25*x+v*7)+.005*cos(52*x-12*v);
    const y=.79+.23*exp(-v*v*9)*(.72+.42*shoulder+.26*sin(u*11))+.065*shoulder+
      folds*(.5+a)+.014*cos(v*23+x*4)-edge*(.31+.06*sin(3*x))-.15*ease(span(.12-u,0,.12));
    q.setXYZ(i,x,y,z);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g,mat);
}

function sleeper(p, kit) {
  const hair=kit.mat('fabric',{color:'#261815',clean:true}), skin=kit.mat('paint',{color:'#af7353',rough:.75,clean:true,bump:.04});
  const cap=kit.mat('fabric',{color:'#384947',clean:true}), pin=kit.glow('#8fffe1',1.9);
  // Face turned away from the lens, just the line of the cheek above the fold.
  p.ball(skin,.142,.633,.936,-.018,1.13,.93,1,32);
  p.ball(hair,.154,.71,.955,-.008,1.05,1,1.04,36);
  p.ball(skin,.032,.653,.931,.124,.8,1.15,.6);
  for(let i=0;i<24;i++) {
    const a=i*.25;
    p.ball(hair,.04,.727+.104*cos(a),.994+.076*sin(a),.071+.035*cos(3*a),1.18,1,.86,12);
  }
  for(let i=-2;i<=2;i++) {
    const path=[];
    for(let j=0;j<=12;j++) {
      const a=j*PI/12;
      const rad=Math.sqrt(.169**2-(i*.051)**2);
      path.push([.713+i*.051,.955+rad*sin(a),rad*cos(a)]);
    }
    p.tube(cap,path,.009);
    for(const j of [2,5,8,11]) {
      p.ball(cap,.016,...path[j]);
      p.ball(pin,.0105,path[j][0],path[j][1]+.009,path[j][2]+.008);
    }
    p.tube(cap,[path[9],[.93,.98,-.15],[1.06,.83,-.22+i*.02],[1.27,.64,-.2],[1.46,1.21,-.18]],.003);
  }
}

// Several contours of one long, slowly travelling disturbance; no blinking lights.
function weather(scene) {
  const n=168, layers=13, positions=new Float32Array(layers*(n+1)*6), idx=[], colors=[];
  for(let i=0;i<layers;i++) for(let j=0;j<=n;j++) {
    const a=(i*(n+1)+j)*2;
    if(j<n) idx.push(a,a+1,a+2,a+2,a+1,a+3);
    const f=sin(PI*j/n)**.55;
    colors.push(.12*f,.9*f,.65*f,.05*f,.36*f,.39*f);
  }
  const g=new THREE.BufferGeometry(), attr=new THREE.BufferAttribute(positions,3);
  g.setAttribute('position',attr); g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3)); g.setIndex(idx);
  const lines=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,depthWrite:false,opacity:.31,blending:THREE.AdditiveBlending}));
  lines.frustumCulled=false; scene.add(lines);
  return (t, strength) => {
    for(let i=0;i<layers;i++) for(let j=0;j<=n;j++) {
      const x=9*(j/n-.5), a=(i*(n+1)+j)*2, w=x*.92-i*.036-t*.116;
      const y=2.01+.117*cos(w*2)+.09*sin(w*4+i*.043)+(.073+.075*strength)*sin(w*7)*sin(w*2)**4+.014*i;
      attr.setXYZ(a,x,y,-2.93+i*.134); attr.setXYZ(a+1,x,y+.012,-2.93+i*.134);
    }
    attr.needsUpdate=true;
  };
}

export default async function ward(ctx,plan) {
  const {kit,phone,calm}=ctx, scene=new THREE.Scene(), p=new Parts(), r=rng(221);
  await breathe(); scene.environment=kit.ambient('#4a7974','#1a3c3b','#211c19',.87);
  await breathe(); scene.fog=new THREE.FogExp2('#153833',.025); scene.add(kit.sky());
  await breathe(); const far=skyline(kit,scene,0,-17,2);
  await breathe(); const paint=(color,kind='paint',rough=.6)=>kit.mat(kind,{color,clean:true,rough,bump:.24});
  await breathe(); const rail=paint('#c0c9af'), trim=paint('#325953'), metal=paint('#9daca4','metal'), dark=paint('#15282a'), wall=paint('#cdc196','plaster');
  await breathe(); const white=paint('#f2e4cb','fabric'), blue=paint('#558a80','fabric'), oak=paint('#996240','wood'), warm=kit.glow('#ffcc89',1.5);
  await breathe(); p.box(wall,12,.16,10,0,3.22,0); p.box(dark,12,.12,10,0,-.07,0);
  await breathe(); p.box(wall,.18,3.35,8,-3.32,1.6,0);
  await breathe(); p.box(trim,.22,.94,8,-3.32,.47,0);
  await breathe(); for(const y of [.14,.93,1.01])p.box(oak,.27,.043,8,-3.32,y,0);
  await breathe(); const contact=paper(128,128,c=>{
    const a=c.createRadialGradient(64,64,0,64,64,64);
    a.addColorStop(0,'#000');a.addColorStop(.58,'#000b');a.addColorStop(1,'#0000');
    c.fillStyle=a;c.fillRect(0,0,128,128);
  });
  await breathe(); const shadow=new THREE.MeshBasicMaterial({map:contact,transparent:true,opacity:.87,depthWrite:false});
  await breathe(); for(const [x,z,w,d] of [[0,0,3.6,2],[1.55,-.14,1.67,1.29],[-1.74,-.71,1.43,1.22]])
    p.quad(shadow,w,d,x,.001,z,undefined,{rx:-PI/2});
  await breathe(); p.box(trim,12,.83,.28,0,.4,-2.72);
  await breathe(); for(const x of [-4.06,4.53]) p.box(wall,3.7,3.4,.32,x,1.62,-2.72);
  await breathe(); for(let i=0;i<7;i++) p.box(trim,.06,2.4,.12,-2.2+i*.82,1.98,-2.64);
  await breathe(); for(const y of [.82,2.47,3.06]) p.box(rail,5.1,.06,.14,.25,y,-2.59);
  await breathe(); for(let j=0;j<7;j++) p.box(rail,5,.035,.12,.25,2.96-j*.078,-2.49,{rx:.36,rz:.002*j});
  await breathe(); const drops=paper(1024,512,c=>{
    for(let i=0;i<1800;i++) {
      const x=r()*1024,y=r()*512,w=.25+r()*1.8;
      c.fillStyle=`rgba(177,229,214,${.035+r()*.16})`;c.beginPath();c.ellipse(x,y,w,w*1.5,0,0,7);c.fill();
      if(i%7===0)c.fillRect(x,y,.75,-r()*67);
    }
  });
  await breathe(); p.quad(new THREE.MeshBasicMaterial({map:drops,transparent:true,depthWrite:false}),5,2.34,.23,1.98,-2.55);
  await breathe(); const curtain=paint('#639388','fabric'); 
  await breathe(); for(const s of [-1,1]) for(let j=0;j<9;j++) {
    const x=(s<0?-2.35:2.87)-s*j*.082;
    p.cyl(curtain,.066,.095,2.71,x,1.61,-2.33+.07*sin(j*2),{n:14,rz:.01*cos(j)});
  }
  await breathe(); p.box(trim,1.29,2.5,.1,3.58,1.25,-2.49);p.box(dark,.59,1.34,.1,3.59,1.51,-2.42);
  await breathe(); for(const [x,y,w,h,m] of [[-2.67,1.25,1.04,2.48,trim],[-2.67,1.46,.51,1.1,dark],[-2.67,1.46,.43,1.01,blue],[-2.39,1.05,.17,.042,metal]])
    p.box(m,w,h,.089,x,y,-2.43+(m===trim?0:m===dark?.06:.13));
  await breathe(); const sign=await hang(kit,'sleeper',{h:phone?.236:.271,px:960,k:.4});
  await breathe(); sign.position.set(phone?.086:-.613,phone?1.91:1.57,-2.11);scene.add(sign);
  await breathe(); for(const s of [-1,1])p.cyl(metal,.009,.009,1.55,sign.position.x+.312*s,sign.position.y+.8,-2.17);
  await breathe(); p.box(oak,4.73,.052,.34,.19,.852,-2.48);
  await breathe(); for(let j=0;j<6;j++){
    const x=-1.38+.13*j+.05*sin(1.14*j);
    p.cyl(j===4?blue:rail,.046,.051,.118,x,.942,-2.4,{n:18});
    p.cyl(dark,.041,.041,.005,x,1.003,-2.4);
    for(let i=0;i<6;i++)p.ball(trim,.03,x+.03*cos(i),1.049+r()*.049,-2.4+.021*sin(i),.69,2,.72,10);
  }
  await breathe(); const [bed,patient,workers]=await Promise.all(['hospital-bed','sleeper','workers'].map(k=>kit.model(k)));
  await breathe(); const monitor=bed?.getObjectByName('monitor');
  await breathe(); let cover,quiltMap;
  await breathe(); if(bed&&patient){
    bed.rotation.y=patient.rotation.y=-PI/2;
    patient.position.set(-.829,.819,0);
    const body=patient.getObjectByName('sleeper');
    // The supplied blanket is flat under the sleeper. Set the feet down but keep the head on the raised pillow.
    const g=body.geometry=body.geometry.clone(),q=g.attributes.position;
    for(let i=0;i<q.count;i++)q.setY(i,q.getY(i)-.094*ease(span(q.getZ(i),-1.36,-.78)));
    g.computeVertexNormals();
    const steady=kit.glow('#baffeb',1.65);
    for(let i=0;i<9;i++)body.getObjectByName(`lamp_${i}`).material=steady;
    scene.add(bed,patient);
    p.quad(shadow,.29,.28,.677,.867,.003,undefined,{rx:-PI/2});
    for(let i=0;i<3;i++)p.tube(trim,[[.813,.931,-.058],[.913,.853,-.26],[.986,.68,-.64],[1.04+i*.012,1.13,-.87]],.003);
  }else{
    // Bed and mended foot rail.
    p.box(rail,2.5,.13,1.06,-.12,.518,0,{r:.056});
    p.box(white,2.42,.22,1.04,-.12,.677,0,{r:.109,seg:4});
    p.box(white,.72,.15,.85,.69,.845,0,{r:.074,seg:5,ry:-.08,rz:.07});
    p.quad(shadow,.56,.45,.687,.932,0,undefined,{rx:-PI/2});
    p.quad(shadow,.22,.14,.488,.918,.33,undefined,{rx:-PI/2});
    for(const x of [-1.24,1.01]) {
      for(const z of [-.46,.46]) {
        p.cyl(metal,.028,.028,.93,x,.55,z);
        p.cyl(dark,.075,.075,.06,x,.08,z,{rx:PI/2});
        p.box(rail,.052,.117,.022,x,.14,z+.039,{r:.01,seg:2});
        p.cyl(metal,.02,.02,.099,x,.089,z,{rx:PI/2});
        p.quad(shadow,.36,.22,x,.002,z,undefined,{rx:-PI/2});
      }
      p.tube(rail,[[x,.61,-.48],[x,1.06,-.48],[x,1.12,-.37],[x,1.12,.37],[x,1.06,.48],[x,.61,.48]],.024);
    }
    p.tube(rail,[[-1.14,.54,.51],[-1.15,.57,.61],[-.99,.85,.61],[-.7,.87,.61],[.01,.86,.61],[.18,.56,.61],[.21,.53,.5]],.019);
    p.box(trim,1.38,.042,.053,-.46,.546,.61);
    for(let j=0;j<6;j++)p.cyl(rail,.011,.011,.314,-.89+.17*j,.701,.61);
    for(let j=0;j<4;j++)p.cyl(white,.023,.023,.025,-.6+j*.024,.871,.61,{rz:PI/2});
    sleeper(p,kit);
    quiltMap=paper(512,512,c=>{
      c.fillStyle='#73a59a';c.fillRect(0,0,512,512);
      for(const i of [16,22,46,425,431,445,462]) {c.fillStyle='#c6c9a6';c.fillRect(i,0,i===445?12:3,512);}
      for(let i=0;i<512;i+=4){c.fillStyle='#152a2217';c.fillRect(0,i,512,1);c.fillRect(i,0,1,512);}
    });
    cover=quilt(new THREE.MeshStandardMaterial({map:quiltMap,side:THREE.DoubleSide,roughness:.96}));
    cover.receiveShadow=true; scene.add(cover);
  }
  // A chair pulled up close, blanket over the back.
  await breathe(); p.within(-1.82,0,-.93,.41,()=>{
    p.box(oak,.61,.068,.62,0,.46,0);p.box(oak,.61,.58,.06,0,.79,-.27,{rx:-.11});
    for(const x of [-.25,.25])for(const z of [-.25,.25])p.cyl(oak,.027,.02,.46,x,.226,z);
    for(let j=0;j<9;j++)p.tube(blue,[[j*.045-.26,.66,-.39],[j*.045-.26,1.08,-.32],[j*.045-.26,1.06,-.22],[j*.045-.26,.62+.035*cos(j),-.16]],.041,{seg:14});
  });
  await breathe(); const art=paper(300,360,c=>{
    c.fillStyle='#fbe7c9';c.fillRect(0,0,300,360);c.lineWidth=4;
    for(let j=0;j<5;j++) {
      c.strokeStyle=['#e06639','#fdac35','#6abc7d','#2496ba','#856176'][j];
      for(let k=0;k<3;k++){c.beginPath();c.arc(141,221,112-j*11-r()*6,PI,2*PI);c.stroke();}
    }
    c.fillStyle='#4b7746';for(let i=0;i<100;i++)c.fillRect(r()*300,270+r()*18,2,-r()*31);
    c.fillStyle='#bd6127';c.font='32px cursive';c.fillText('for you',91,322);
  });
  await breathe(); const artX=phone?.02:-.842;
  await breathe(); p.quad(new THREE.MeshBasicMaterial({map:art,color:'#a09871'}),.33,.393,artX,1.199,-2.12,undefined,{rz:-.09});
  await breathe(); for(const s of [-1,1])p.box(paint('#d2aa69'),.113,.05,.012,artX+s*.119,1.377,-2.11,{rz:.22});
  // Read the interval without having to open the interactive monitor.
  await breathe(); const mx=phone?.957:1.204,my=phone?1.324:1.366,mz=phone?-.739:-.317;
  await breathe(); const s={t:WARN-8,a:0,drift:0};
  await breathe(); const screen=kit.screen(.421,.292,(c,w,h)=>{
    c.fillStyle='#031813';c.fillRect(0,0,w,h);
    c.fillStyle='#ffcd84';c.font='bold 92px Georgia';c.fillText(`${LEAD} min early`,32,91);
    c.lineWidth=5;c.strokeStyle='#79cfad';c.beginPath();
    for(let i=0;i<710;i++){
      const v=wave(i*.036,0,s.a)*17+114*exp(-((i-562)**2)/128)-46*exp(-((i-586)**2)/146);
      c.lineTo(27+i,243-v);
    }
    c.stroke();c.fillStyle='#ffd18e';
    for(let i=0;i<LEAD;i++){c.beginPath();c.arc(170+392*i/LEAD,308,7,0,7);c.fill();}
    for(const x of [170,562])c.fillRect(x,127,3,205);
    c.textAlign='center';c.font='54px Georgia';c.fillText(clock(WARN),170,389);c.fillText(clock(NIGHT.onset),562,389);
    c.fillStyle='#bee1d1';c.font='32px Georgia';c.fillText('Warning',170,429);c.fillText('Seizure',562,429);
    c.font='27px Georgia';c.fillText('Illustration only. Not patient data or real model output.',384,493,735);c.textAlign='left';
  },{px:768,k:.83});
  await breathe(); if(monitor){
    scene.add(monitor);monitor.scale.setScalar(my/1.111);monitor.position.set(mx+.079,0,mz-.19);
    const display=monitor.getObjectByName('screen');
    display.visible=false;screen.rotation.copy(display.rotation);
    monitor.localToWorld(screen.position.copy(display.position));
  }else{
    screen.position.set(mx,my,mz);p.box(trim,.49,.365,.127,mx,my,mz-.07);p.cyl(metal,.03,.04,my,mx,my/2,mz-.08);
  }
  await breathe(); scene.add(screen);
  await breathe(); const api={screen},demo=eegDemo(ctx,api);
  await breathe(); const nurse=workers?.getObjectByName('nurse');
  await breathe(); if(nurse){nurse.rotation.y=.92;scene.add(nurse);}
  // The same thirteen minutes climb out of the stitched rainbow as a mobile of folded birds.
  await breathe(); const amber=kit.glow('#ffae62',1.1), wing=kit.glow('#ffdfac',.75), mobile=new THREE.Group();
  await breathe(); for(let i=0;i<LEAD;i++){
    const a=i/(LEAD-1),x=(phone?-.276:-.698)+(phone?1.666:1.718)*a,y=1.479+.2*sin(PI*a)+.08*a+.036*sin(i*1.4);
    const bird=new THREE.Group();bird.position.set(x,y,-1.55+.23*sin(5*a));
    for(const d of [-1,1]){
      const shape=new THREE.BufferGeometry();
      shape.setAttribute('position',new THREE.Float32BufferAttribute([
        -.056,.027,0, .043,.003,0, -.013,-.014,0,
        .005,0,0, .043,.003,0, .057,.046,0,
        .057,.046,0, .067,.032,0, .046,.039,0,
        -.03,.004,0, .021,.004,0, -.028,d>0?.058:.036,d*.079
      ],3));
      const m=d>0?amber:wing;m.side=THREE.DoubleSide;bird.add(new THREE.Mesh(shape,m));
    }
    bird.rotation.y=-.48+.54*sin(i);mobile.add(bird);
    p.cyl(trim,.0009,.0009,3.21-y,x,(3.21+y)/2,bird.position.z,{n:4});
  }
  await breathe(); scene.add(mobile);p.done(scene,{cast:false});
  await breathe(); const waves=weather(scene);
  await breathe(); const key=kit.spot('#6dfad6',7.7,[1.15,2.24,-.64],[.439,.752,0],{angle:.862,soft:.91,shadow:true});
  await breathe(); key.light.shadow.normalBias=.002;
  await breathe(); scene.add(key,kit.spot('#ffc380',1.18,[.96,1.32,.63],[.68,.92,0],{angle:.69,soft:1}));
  await breathe(); const fill=new THREE.PointLight('#64d3bc',2.18,4);fill.position.set(-1,.79,-1.62);scene.add(fill);
  await breathe(); const lullaby={melt:.082,limbs:[],slabs:[[.16,.106,0,.395,.113,.212,.08,1]]};
  await breathe(); for(let i=0;i<14;i++){
    const x=i/14, height=t=>.061+.381*exp(-((t-.64)**2)*79)+.156*exp(-((t-.27)**2)*147),rad=t=>.036+.066*sin(PI*t);
    lullaby.limbs.push([x*1.67-.91,height(x),0,rad(x),(x+1/14)*1.67-.91,height(x+1/14),0,rad(x+1/14)]);
  }
  await breathe(); const state={at:V(.675,.828,.296),size:.156,shape:lullaby,glow:.045,look:V(.83,1.25,.93)};
  await breathe(); for(const [x,y,w,h,c] of [[.32,1.04,.25,.53,'#abfff4'],[.98,1.13,.079,.6,'#ffd18c'],[.68,1.32,.74,.14,'#fffefa']])
    scene.add(kit.card(w,h,c,4,[x,y,.651],state.at.toArray()));
  await breathe(); const camera={pos:phone?V(.702,1.26,1.89):V(.298,1.227,1.388),look:phone?V(.672,.937,0):V(.49,1.119,0),fov:44,phoneFov:70,sway:0};
  await breathe(); let age=0,painted=-1;
  return {scene,camera,dot:state,bed:'ward',cards:false,bloom:.11,exposure:1.46,
    enter(){ctx.dot.glow=state.glow;},
    demo:{object:screen,label:'Read the monitor',focus:{pos:V(mx-.104,my,mz+.452),look:V(mx,my,mz),fov:42,phoneFov:87},...demo},
    update(t,dt) {
      if(!calm)age+=dt;
      const m=300-11*cos(age*.09);
      s.a=storm(m);sign.update(t,true);waves(age,s.a);
      if(!calm&&!api.held&&age-painted>=1/12){painted=age;screen.paint(t);}
      if(cover)cover.position.y=.004*sin(age*1.31);
      if(nurse)nurse.position.set(-1.702,0,-1.25);
      for(let i=0;i<LEAD;i++)mobile.children[i].rotation.z=.19*sin(age*.58-i*.74);
    },
    dispose(){demo.stop();key.light.shadow.dispose();sign.dispose();far();scene.environment.dispose();for(const tex of [contact,drops,quiltMap,art,screen.material.map])tex?.dispose();}
  };
}
