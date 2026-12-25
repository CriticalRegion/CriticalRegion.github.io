import * as THREE from 'three';
import { rng, ease, span, lerp, bump } from '../engine/maths.js';
import { Parts, paper, tower, hang } from '../places/claw.js';
import { pair } from './hands.js';
import { lens, skyline, clearSet, warmUp } from './signs.js';

const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const step=(x,a,b)=>ease(span(x,a,b));
const {sin,cos,PI}=Math;
const foil={melt:.034,slabs:[[0,.011,0,.05,.012,.63,.011]],
  limbs:[[0,.013,-.59,.022,.009,.02,.31,.035],[.009,.02,.31,.035,-.018,.016,.58,.026]]};

function fold(root) {
  const form=paper(704,1024,(c,w,h)=>{
    c.fillStyle='#ecdcb8';c.fillRect(0,0,w,h);c.fillStyle='#234840';
    c.fillRect(25,34,w-50,84);c.fillStyle='#ffecc7';c.font='bold 42px Georgia';c.fillText('Emergency support',52,91);
    c.strokeStyle='#45574a';c.lineWidth=2;
    for(let j=0;j<5;j++) {
      const y=148+j*156;
      c.fillStyle='#4c695c';c.fillRect(26,y,650,33);c.fillStyle='#f3e1b7';c.font='20px Georgia';
      c.fillText(['Your name','Your address','Council tax','Household','Signature'][j],42,y+24);
      for(let i=0;i<3;i++)c.strokeRect(26,y+33+i*34,650,34);
    }
    c.translate(514,807);c.rotate(-.31);c.strokeStyle='#ad3823';c.lineWidth=6;c.strokeRect(-128,-42,256,80);
    c.fillStyle='#ad3823';c.font='bold 62px monospace';c.fillText('076',-55,16);
  });
  const mat=new THREE.MeshStandardMaterial({map:form,side:THREE.DoubleSide,roughness:.81,emissive:'#bc8353',emissiveIntensity:.12});
  const panels=[];
  for(const s of [-1,1]) {
    const g=new THREE.BufferGeometry();
    const p=new THREE.Float32BufferAttribute(new Float32Array(36),3);
    g.setAttribute('position',p);
    g.setAttribute('uv',new THREE.Float32BufferAttribute([
      .5,1,.5,0,.5+s*.135,0,
      .5,1,.5+s*.135,0,.5+s*.5,0,
      .5,1,.5+s*.5,0,.5+s*.5,.46,
      .5,1,.5+s*.5,.46,.5+s*.5,1,
    ],2));
    const mesh=new THREE.Mesh(g,mat);mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
    panels.push({s,g,p});
  }
  return { form, update(k){
    // The corners turn back first. Then pinch the spine and lift the wings.
    const corner=step(k,0,.61), pinch=step(k,.31,1);
    for(const {s,g,p} of panels) {
      const z=.298, ridge=.089*pinch, tip=[0,ridge,-z], spine=[0,.003,z];
      const crease=[s*lerp(.056,.016,pinch),ridge,z], outside=[s*.214,ridge+.038*pinch,z];
      const elbow=[s*lerp(.214,.119,pinch),ridge+.021*pinch,.024];
      const flap=[s*lerp(.214,.039,corner),ridge+.198*sin(PI*corner)+.007*corner,lerp(-z,.103,corner)];
      const corners=[tip,spine,crease,tip,crease,outside,tip,outside,elbow,tip,elbow,flap];
      for(let i=0;i<corners.length;i++)p.setXYZ(i,...corners[i]);
      p.needsUpdate=true;g.computeVertexNormals();
    }
  }};
}

export default async function plane(ctx,A,B) {
  const {kit,phone,dot}=ctx,scene=new THREE.Scene(), p=new Parts(), r=rng(816);
  scene.environment=kit.ambient('#528395','#284554','#764528',1.4);
  scene.fog=new THREE.FogExp2('#163039',.021);scene.add(kit.sky());
  const far=skyline(kit,scene,0,-62,-2);
  const taxi=await kit.model('car');
  if(taxi){
    taxi.traverse(o=>{if(o.isMesh)o.castShadow=false;});
    scene.add(taxi);
  }
  const tail=new THREE.PointLight('#ff5428',3,4);scene.add(tail);
  const steel=kit.mat('metal',{color:'#243537'}), wood=kit.mat('wood',{color:'#80553e'}), rubber=kit.mat('rubber');
  const paperPlane=new THREE.Group(), sheet=fold(paperPlane), hands=pair(kit,3);
  scene.add(hands,paperPlane);
  // Long thin reflections, as if of the window strips above the flight path.
  const cards=new THREE.Group();
  cards.add(kit.card(.24,2.7,'#dfffff',2.7,[-.18,.46,-.61],[0,0,0]),
    kit.card(.14,1.8,'#fe8962',2.8,[.3,.33,-.61],[0,0,0]),
    kit.card(.69,.1,'#ffccc1',1.5,[0,.04,-.82],[0,0,0]));
  scene.add(cards);
  for(let j=0;j<7;j++)for(const s of [-1,1]) {
    const z=-4-j*8,x=s*(7.8+2*r());
    tower(p,kit,{x,y:-27,z,h:34+r()*14,w:7.2,d:7.2,seed:j+33+s*17,faces:[0,s===1?3:1],fine:j%3===0,lit:.46});
    for(let i=0;i<3;i++)p.wire(rubber,[-6,1+r()*4,z],[6,2.6+r()*3,z+1.4],2.4+r(),.016);
    for(let i=0;i<4;i++)p.box(steel,1.13,.1,4,x-s*3.76,-3*i,z);
  }
  const sign=await hang(kit,'barberneon',{h:1.82,px:1024});
  sign.position.set(-4.16,-2.15,-37.5);sign.rotation.y=.88;scene.add(sign);
  const name=await hang(kit,'region',{h:1.2,px:1024});
  name.position.set(4.1,-.2,-23);name.rotation.y=-.92;scene.add(name);
  // Inside and outside sills; the last one is buried in hair.
  const warm=kit.glow('#ffb677',2.1), hair=kit.mat('fabric',{color:'#211512'});
  tower(p,kit,{x:1.27,y:-33,z:-46.46,w:7.81,d:7.9,h:38,faces:[0],seed:73});
  p.box(steel,7.7,28,2.75,1.27,-18.055,-41.17,{r:0});
  const stripe=kit.glow('#fe4225',1.45);
  const asphalt=kit.mat('concrete',{color:'#1a242b',damp:.9,rough:.28});
  p.box(asphalt,100,1,160,0,-24.4,-42,{r:0});
  const mirror=kit.glow('#983b29',.44);
  for(let j=0;j<35;j++){
    const x=(j%2?1:-1)*(1+r()*.58), z=-j*1.8;
    p.box(steel,.89,.42,1.38,x,-23.68,z,{r:.09});
    for(const d of [-.32,.32]){
      p.box(j%2?stripe:warm,.19,.088,.18,x+d,-23.57,z+.687,{r:0});
      p.box(mirror,.096,.022,.61,x+d,-23.88,z+1.035,{r:0});
    }
    p.box(steel,.089,.024,.57,0,-23.88,z,{r:0});
  }
  p.box(steel,7.81,.35,3.13,1.27,-2.09,-41.24);
  p.box(warm,7.54,.048,2.96,1.27,-2.29,-41.23);
  p.box(wood,1.98,1.52,.11,1.23,-3.27,-42.28);
  p.box(kit.mat('metal',{color:'#938b70',rust:.47,rough:.29}),1.88,1.42,.06,1.23,-3.27,-42.19);
  p.box(warm,1.87,.04,.06,1.23,-2.54,-42.14);
  for(const side of [-1,1]) {
    p.box(wood,2.66,2,.36,1.23+side*2.54,-3.19,-40.06);
    p.box(steel,.117,2,.37,1.23+side*1.18,-3.21,-39.95);
    for(let i=0;i<10;i++) p.cyl(i%2?stripe:warm,.088,.088,.122,1.23+side*1.18,-3.78+i*.124,-39.72,{rz:.16});
    for(const y of [-3.88,-2.58])p.cyl(steel,.107,.12,.094,1.23+side*1.18,y,-39.72);
    for(let i=0;i<10;i++) p.box(steel,.076,28,.05,1.23+side*(.12+.38*i),-18.065,-39.79,{r:0});
  }
  for(const [x,y,z] of [[0,1,0],[1.2,-4,-41]]){
    p.box(wood,4,.093,2.47,x,y-.049,z,{r:.027});
    for(const s of [-1,1]){
      p.box(steel,.14,2.7,.16,x+s*.91,y+1.14,z-1);
      p.box(warm,.022,2.52,.028,x+s*.844,y+1.14,z-.9);
    }
    p.box(steel,3,.08,.15,x,y+1.92,z-1);
    p.box(steel,3,.044,.12,x,y+.021,z-1);
  }
  for(let i=0;i<540;i++){
    const tuft=i%5;
    const x=tuft?.48+tuft*.326+(r()+r()-1)*.19:.4+r()*1.6;
    const z=tuft?-40.76-.48*sin(tuft*2)+(r()+r()-1)*.23:-40-r()*1.81;
    const a=r()*6.28,l=.013+r()*.077;
    p.tube(hair,[[x,-3.996,z],[x+l*sin(a)*.62,-3.994,z+l*cos(a)*.38],[x+l*sin(a+.31),-3.996,z+l*cos(a+.31)]],.00036+r()*.00074,{seg:5,n:3});
  }
  for(let i=0;i<7;i++){
    const x=.51+i*.225;
    p.cyl(steel,.049,.048,.217,x,-3.89,-41.76);
    p.cyl(i%2?rubber:wood,.022,.043,.061,x,-3.76,-41.76);
  }
  for(let j=0;j<12;j++){
    p.box(kit.mat('plaster',{color:'#ac9977'}),.36,.002,.43,.52,1.003+j*.002,-.52,{ry:.22+r()*.1,r:0});
    p.box(steel,.094,.024,.032,-.56,1.012,-.68+j*.045,{ry:.32*j});
  }
  p.done(scene,{cast:false});
  hands.traverse(o=>{if(o.isMesh)o.castShadow=true;});
  const lamp=kit.spot('#ffc676',1.9,[.42,1.87,.17],[0,1,0],{angle:1.02,shadow:true});
  lamp.light.shadow.camera.near=.15;lamp.light.shadow.camera.far=2;
  lamp.light.shadow.normalBias=.002;
  const last=new THREE.PointLight('#ff824e',2.2,5);last.position.set(.79,-3.19,-40.98);
  const spill=new THREE.PointLight('#ffb474',27,6);spill.position.set(1.14,-2.45,-38.51);scene.add(spill);
  const contact=paper(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#000e');g.addColorStop(.65,'#0007');g.addColorStop(1,'#0000');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const shade=new THREE.Mesh(new THREE.PlaneGeometry(.55,.81),new THREE.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false}));
  shade.rotation.x=-PI/2;scene.add(shade);
  const sky=new THREE.DirectionalLight('#fff0cf',1.21);sky.position.set(-4,6,-7);scene.add(lamp,last,sky);
  const rain=kit.rain(2400,[21,19,23],{opacity:.12});scene.add(rain);
  const point=V();
  ctx.audio.bed('none'); await warmUp(ctx,scene); if(ctx.app.frozen==null)ctx.audio.play('fold');
  return lens(ctx,A,B,7.65,scene,
    {u:.12,fade:.043,offset:V(.22,.32,.17),move:V(-.095,.007,0),size:.26,shape:'puddle'},
    {u:.892,fade:.039,offset:V(.05,.24,.46),move:V(-.27,.02,0),size:.23,shape:'puddle'},
    (u,t,v,pose)=>{
      const k=span(u,.13,.32), f=span(u,.305,.838), glide=f*f*(2.85-1.85*f);
      const lift=step(u,.274,.382), land=step(u,.71,.85), air=lift*(1-land);
      const x=1.2*glide+1.64*sin(f*PI*3)*bump(f);
      const y=1.005+.57*lift-5.57*glide+.51*sin(PI*f*4)*bump(f)+.25*step(u,.73,.787)*(1-step(u,.808,.855));
      const z=-40.66*glide-.6*step(u,.816,.905);
      if(taxi){
        taxi.visible=u>.38&&u<.61;
        taxi.position.set(47*(u-.476),-4.56,-18.4);
        taxi.rotation.set(.04,1.39,-.07);
        tail.position.copy(taxi.position);tail.position.y+=1.13;
      }
      tail.intensity=taxi?.visible?3:0;                // dimmed, never hidden: hiding a light makes every material compile again
      sheet.update(k);
      paperPlane.position.set(x,y,z);
      paperPlane.rotation.set(.073*sin(t*4)*air,air*(-.21*cos(f*PI*3)+.086*sin(t*5)),air*(.39*cos(PI*f*3)+.13*sin(t*7)));
      hands.visible=u<.389;
      hands.position.set(0,1.06+.054*sin(PI*k),.056+.54*lift);
      for(let i=0;i<2;i++){
        const h=hands.children[i],s=i?1:-1;
        h.position.x=s*(.23-.133*bump(k)+.24*lift);h.rotation.set(.15,s*1.28,PI+s*.14);
      }
      pose(foil);dot.scale=.36;
      dot.position.set(0,.008+.08*step(k,.31,1),.048).applyQuaternion(paperPlane.quaternion).add(paperPlane.position);
      dot.quaternion.copy(paperPlane.quaternion);
      cards.position.copy(dot.position);cards.quaternion.copy(dot.quaternion);
      cards.rotateY(.65-.48*air+.24*sin(t*3));
      shade.position.set(x,-3.997,z+.079);
      shade.material.opacity=step(u,.79,.846)*.95;
      lamp.light.intensity=u<.42?1.9:0;
      rain.position.set(x,y-9,z-6);rain.update(t);rain.visible=f>.06&&f<.978;
      sign.update(t,true);name.update(t,true);
      point.set(x+.17+.49*air*cos(t*1.27),y+.62-.13*air,z+(phone?.78:.58)+.46*air);
      v.pos.copy(point);
      v.look.set(x,y+.071+air*.065,z-.053-(phone?.04:.24)*air);
      v.fov=43;v.phoneFov=78;
    },()=>{taxi?.removeFromParent();far();contact.dispose();lamp.light.shadow.dispose();sheet.form.dispose();sign.dispose();name.dispose();clearSet(kit,scene);});
}
