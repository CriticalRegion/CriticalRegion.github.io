import * as T from 'three';
import { breathe } from '../engine/breathe.js';
import { Bake, beam, contact, only, paint, towers, downtown } from './platform.js';
import { open, sample, weave } from '../demos/hnn.js';
import { rng } from '../engine/maths.js';

const V=(x,y,z)=>new T.Vector3(x,y,z), PI=Math.PI, axis=[0,0,PI/2], front=[PI/2,0,0];
export const pool={melt:.12,slabs:[[0,.04,0,.83,.094,.53,0,1],[.52,.043,-.17,.49,.072,.31,0,1],
  [-.61,.03,.13,.47,.064,.23,0,1],[.05,.015,.39,.42,.046,.26,0,1]],
limbs:[[-.93,.038,.2,.044,-1.13,.027,.43,.021],[.57,.037,.23,.043,.94,.03,.39,.021],
  [.99,.036,.41,.046,.99,.036,.41,.046],[-1.21,.038,.47,.057,-1.21,.038,.47,.057],
  // Four strands are being drawn up into the bottom roller. Dot is what gets woven next.
  [-0.47,.052,-.16,.098,-0.72,0.61,-2.03,0.007],[-0.13,.052,-.16,.098,-0.27,0.53,-2.03,0.01],[0.2,.052,-.16,.098,0.21,0.62,-2.03,0.006],[0.52,.052,-.16,.098,0.7,0.55,-2.03,0.009]]};

function wheel(m,x,y,z,r,phase) {
  const group=new T.Group(), b=new Bake(), n=46;
  group.position.set(x,y,z);
  for(const [d,w,mat] of [[.95,.057,m.iron],[.895,.014,m.gold],[.16,.053,m.gold],[.24,.013,m.iron]]) {
    b.add(mat,new T.TorusGeometry(d*r,w*r,10,80),[0,0,0]);
  }
  for(let i=0;i<n;i++) {
    const a=i*2*PI/n, c=Math.cos(a),s=Math.sin(a);
    b.box(i===7?m.gold:m.iron,.135*r,.08*r,.098*r,c*r,s*r,0,{r:.008,rot:[0,0,a]});
    if(i%2===0)b.bolt(m.gold,.95*c*r,.95*s*r,.052*r,front,.017*r);
  }
  for(let j=0;j<8;j++){
    const a=j*PI/4;
    const P=(d,t)=>[r*d*Math.cos(a+t),r*d*Math.sin(a+t),0];
    b.tube(m.iron,[P(.16,0),P(.42,.14),P(.78,.15),P(.94,0)],.045*r,{n:15});
    b.tube(m.gold,[P(.24,0),P(.5,.02),P(.74,-.11),P(.94,-.35)],.013*r,{n:12});
  }
  b.cyl(m.iron,.135*r,.135*r,.32,0,0,0,{rot:front,seg:32});
  b.bolt(m.gold,0,0,.19,front,.09*r);
  b.into(group,{cast:false});group.rotation.z=phase;
  return group;
}

// A continuous roll: the selvage curls over the knee bar before the floor.
function silk(map) {
  const g=new T.PlaneGeometry(3.5,3.5,72,88),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i), d=Math.max(0,-1.34-y);
    p.setXYZ(i,x,y+d-.26*Math.sin(d/.26)+.025*Math.cos(x*4),
      .26*(1-Math.cos(d/.26))+.068*Math.sin(x*8+y*.49)+.032*Math.sin(x*17-y*.82));
  }
  g.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffedff,emissiveIntensity:.42,roughness:.76,side:T.DoubleSide});
  const line={value:0}, fill={value:1};
  mat.onBeforeCompile=s=>{
    s.uniforms.line=line; s.uniforms.fill=fill;
    s.fragmentShader='uniform float line,fill;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      vec2 f=vMapUv;
      float edge=min(f.x,1.-f.x);
      float band=smoothstep(.003,.0,abs(f.y-line));
      float mask=smoothstep(fill-.005,fill+.005,1.-f.y);
      float rib=.7+.3*cos(f.x*1508.);
      float thread=.78+.22*cos(f.y*2350.)*cos(f.x*180.);
      float fold=.8+.2*sin(27.*f.x+f.y);
      diffuseColor.rgb=mix(diffuseColor.rgb*fold*thread,(vec3(.115,.045,.09)+diffuseColor.rgb*.23)*rib,mask);
      totalEmissiveRadiance*=fold;
      totalEmissiveRadiance*=1.-mask*.94;
      totalEmissiveRadiance+=vec3(.66,.33,.19)*band;
      if(edge<.023){
        float a=abs(fract(f.y*27.)-.5)+abs(edge-.011)*33.;
        vec3 trim=mix(vec3(.17,.055,.082),vec3(.88,.54,.14),float(abs(a-.31)<.11||edge<.003));
        diffuseColor.rgb=trim;totalEmissiveRadiance=trim*.33;
      }`);
  };
  const mesh=new T.Mesh(g,mat);mesh.position.set(1.1,3.35,-1.1);mesh.receiveShadow=true;
  return {mesh,line,fill};
}

export default async function loom(ctx) {
  const { kit,phone,calm,audio }=ctx, upright=innerHeight>innerWidth, scene=new T.Scene(),r=rng(138);
  await breathe(); ctx.camera.layers.enable(2);
  await breathe(); scene.environment=kit.ambient('#655184','#2c1f3b','#47241a',.65);
  await breathe(); scene.background=new T.Color('#100e1c');scene.fog=new T.FogExp2('#241733',.021);
  await breathe(); const m={
    iron:kit.mat('paint',{color:'#24454a',rust:.51,grime:.63}),
    gold:kit.mat('metal',{color:'#edaf53',rough:.39,metal:.58,rust:.23,grime:.38}),
    steel:kit.mat('metal',{color:'#818998',rust:.58}),
    dark:kit.mat('metal',{color:'#272330',rust:.41,grime:.71}),
    wood:kit.mat('wood',{color:'#924829',grime:.56}),
    leather:kit.mat('fabric',{color:'#642e21',grime:.71,rough:.55}),
    lint:kit.mat('fabric',{color:'#c8b6ab'}),
    wall:kit.mat('plaster',{color:'#7b6064',damp:.65,grime:.8}),
    yarn:kit.glow('#d5a1ff',1.65),amber:kit.glow('#ffb049',4), bulb:kit.glow('#ceb1ff',12),
  };
  await breathe(); const b=new Bake(), wires=new Bake(), h=new Bake(), room=new Bake();
  await breathe(); const floor=kit.wetFloor(25,28,{wet:.31,strength:.72,mat:kit.mat('wood',{color:'#562f25',damp:.6,grime:.64})});
  await breathe(); scene.add(floor);
  await breathe(); for(let i=-17;i<=17;i++) room.box(m.dark,.012,.002,26,i*.63,.004,0,{r:0});
  // Broken factory lights and a bank of leaded windows open to the bay.
  await breathe(); room.box(m.wall,13,15,.5,2,6,-7);room.box(m.wall,.5,14,24,7,5,-2);
  await breathe(); room.box(m.wall,12,1.5,.5,-10,.65,-7);
  await breathe(); for(let i=0;i<18;i++) {
    const x=-4.52-i*.52;
    room.box(m.iron,i%4?.04:.195,11,.15,x,6,-6.67,{r:0});
    for(let k=0;k<10;k++) if(r()<.36)room.box(m.steel,.48,.94,.02,x-.26,1.97+k,-6.73,{r:0,tint:.34});
  }
  await breathe(); for(let k=0;k<11;k++)room.box(m.iron,10,.06,.13,-9.2,1.47+k,-6.64);
  await breathe(); scene.add(kit.sky(),towers(downtown(125,5,{near:53})));
  await breathe(); const rain=only(kit.rain(1700,[14,15,7],{opacity:.42}));rain.position.set(-9,0,-10);scene.add(rain);
  await breathe(); for(const x of [-5.5,-4,4.46,6.4]) {
    room.box(m.iron,.29,12,.4,x,6,-5.95);
    for(let y=.32;y<11;y+=1.14)room.box(m.steel,.39,.09,.52,x,y,-5.93);
    room.rod(m.gold,[x+.29,0,-5.82],[x+.29,11,-5.82],.068);
  }
  await breathe(); for(let i=0;i<7;i++){
    room.box(m.wood,22,.33,.31,0,8,-6+i*2.2);
    room.sag(i%3?m.dark:m.gold,[-6,7.7,-6+i],[6,7.7,-5+i],.55+r()*1.52,.018);
  }
  await breathe(); room.into(scene,{cast:false});
  await breathe(); const name=kit.signFor('loom',{h:1.02,px:1024}); name.position.set(-5.23,4.94,-2.3); name.rotation.z-=.05;scene.add(name);
  await breathe(); const stain=contact(6.4,2.5,1.1,-1.2);scene.add(stain);
  await breathe(); for(const s of [-1,1]){
    const x=name.position.x+s*name.w*.42;
    b.rod(m.leather,[x,5.28,-2.34],[x+.1*s,7.98,-2.6],.022);
    for(let i=0;i<11;i++) wires.sag(i%4?m.leather:m.gold,[x+i*.014,4.52,-2.31],[x+.025+i*.014,4.44-r()*.33,-2.32],.026,.006);
  }
  // Cast uprights, tenons, transverse rollers, mended belts.
  await breathe(); const gears=[];
  await breathe(); for(const s of [-1,1]){
    const x=1.1+2.05*s;
    for(const z of [-1.1,-3.36]) {
      b.box(m.wood,.35,6.51,.44,x,3.25,z,{r:.045});
      b.box(m.iron,.46,.75,.56,x,.44,z,{r:.06});
      b.box(m.iron,.72,.17,.84,x,.09,z,{r:.035});
      b.rod(m.iron,[x,.2,z],[x,.2,z+1.17],.14);
      b.rod(m.iron,[x,1.9,z],[x,.16,z+1.13],.084);
      for(const y of [.73,1.54,2.13,4.97,5.4,6.11]){
        b.box(m.iron,.39,.22,.51,x,y,z);
        b.box(m.gold,.4,.037,.52,x,y-.062,z);
        for(const i of [-1,1])b.bolt(m.gold,x+i*.115,y+.034,z+.264,front,.033);
      }
    }
    const gx=x+s*.8;
    for(const y of [1.37,4.41]){
      b.cyl(m.gold,.32,.32,.44,gx,y,-1.48,{rot:front,seg:32});
      b.box(m.iron,1.3,.22,.35,x+s*.48,y,-1.98);
    }
    for(const t of [-1,1]){
      const bx=gx+t*.32;
      b.box(m.leather,.036,3.1,.28,bx,2.91,-1.51);
      for(let i=0;i<8;i++) b.box(m.gold,.061,.014,.31,bx,2.37+i*.044+s*.48,-1.5,{rot:[.12*r(),.03,.05],r:.002});
    }
    gears.push(wheel(m,gx,1.37,-.63,1.135,.1),wheel(m,gx,4.41,-1.05,.66,.3));
    gears.push(wheel(m,gx+s*.31,2.99,-.63,.48,.6));
    b.cyl(m.steel,.12,.12,1.5,gx,1.37,-1.28,{rot:front});
    b.tube(m.gold,[[x,5.58,-1],[x+s*.32,5.14,-1],[gx,5.05,-1],[gx+s*.27,4.96,-1],[gx+s*.19,4.83,-1]],.032);
  }
  await breathe(); gears.forEach(g=>{g.traverse(only);scene.add(g);});
  await breathe(); b.cyl(m.dark,.29,.29,3.78,1.1,.87,-1.47,{rot:axis,seg:36});
  await breathe(); for(let i=0;i<12;i++){
    const x=-.62+i*.307;
    b.cyl(i%2?m.leather:m.iron,.32,.32,.28,x,.87,-1.47,{rot:axis,seg:32});
    b.cyl(m.gold,.34,.34,.023,x+.133,.87,-1.47,{rot:axis,seg:32});
    b.rod(m.lint,[x,1.04,-1.21],[x+.06,1.56,-1.13],.005,{seg:5});
  }
  await breathe(); for(const y of [.42,5.45,6.15])b.box(m.wood,4.66,.28,.58,1.1,y,-1.5,{r:.034});
  await breathe(); for(const y of [1.51,5.18,6.4]){
    b.cyl(m.wood,.17,.17,4.6,1.1,y,-1.29,{rot:axis,seg:44});
    for(const s of [-1,1])b.cyl(m.gold,.207,.207,.21,1.1+s*1.81,y,-1.29,{rot:axis,seg:40});
  }
  await breathe(); for(let i=0;i<131;i++){
    const x=-.65+3.5*i/130;
    const color=i%12===4?m.amber:i%3?m.yarn:m.gold;
    wires.rod(color,[x,5.05,-1.13],[x,6.4,-1.08],.005,{seg:4,tint:.19+r()*.65});
    wires.rod(color,[x,6.4,-1.1],[1.1+(x-1.1)*1.4,8.6,-3.2],.007,{seg:4,tint:.27});
    h.box(m.gold,.01,.27,.04,x-1.1,.115,0,{r:0});
  }
  await breathe(); h.box(m.iron,4.1,.093,.11,0,-.04,0);h.box(m.gold,3.91,.018,.04,0,-.082,.06);
  await breathe(); const comb=new T.Group();comb.position.set(1.1,5.15,-.98);h.into(comb,{cast:false});scene.add(comb);
  await breathe(); const shuttle=new T.Group(), car=new Bake();
  await breathe(); car.lathe(m.gold,[[0,-.36],[.079,-.21],[.087,.2],[0,.36]],0,0,0,{rot:axis});
  await breathe(); car.cyl(m.yarn,.091,.091,.26,0,0,0,{rot:axis});car.into(shuttle);scene.add(shuttle);
  // Dust piles beneath the bobbins, frayed strands, small repairs in odd colours.
  await breathe(); const wool=new T.SphereGeometry(1,9,6);
  await breathe(); for(let i=0;i<162;i++){
    const x=(i%2?4.13:-1.92)+(r()-.5)*1.9,z=r()*2.48-1.48;
    b.add(m.lint,wool,[x,.013,z],[0,r()*3,0],[.065+r()*.19,.01+r()*.042,.078*r()],.36+r()*.32);
    for(let j=0;j<3;j++)wires.tube(m.lint,[[x-.17,.012,z],[x-.04,.07*r(),z-.06],[x+.03,.094*r(),z+.02],[x+.14,.014,z-.09]],.003,{seg:3,n:7});
  }
  await breathe(); for(let i=0;i<21;i++){
    const x=i<12?-3.9+r()*1.62:4.6+r()*1.35, z=-.7+r()*3.65, height=.23+r()*.67;
    b.cyl(m.wood,.068,.068,height+.2,x,height*.5,z);
    b.cyl([m.lint,m.leather,m.iron][i%3],.12,.17,height,x,height/2,z,{seg:24});
    for(let j=1;j<5;j++)b.cyl(m.gold,.165-j*.01,.165-j*.01,.009,x,height*j/5,z);
    b.sag(i%2?m.gold:m.leather,[x,.07,z],[x+r(),.02,z+.74],.024,.009);
  }
  await breathe(); const prices=sample(),tex=paint(768,768,c=>weave(c,prices)), fabric=silk(tex);
  await breathe(); scene.add(fabric.mesh);
  await breathe(); for(let i=0;i<5;i++){
    const t=paint(384,384,c=>{
      weave(c,Float64Array.from(prices,(v,j)=>v+.24*Math.sin(j/(i+1))));
      c.globalCompositeOperation='destination-out';
      for(let j=0;j<32;j++){c.beginPath();c.arc(r()*384,384-220*r()**3,2+r()*18,0,7);c.fill();}
    });
    const sample=new T.Mesh(new T.PlaneGeometry(.89,1.14),new T.MeshStandardMaterial({map:t,alphaTest:.4}));
    sample.position.set(-3.31+i*.9,3.88-.46*Math.sin(i*.7),-5.33); sample.rotation.z=(r()-.5)*.2;
    scene.add(sample);
    b.bolt(m.gold,sample.position.x,sample.position.y+.52,-5.295,front,.036);
    for(let j=0;j<6;j++)wires.rod(m.lint,[sample.position.x-.4+j*.15,sample.position.y-.53,-5.32],[sample.position.x-.41+j*.15,sample.position.y-.56-r()*.33,-5.31],.008,{seg:4});
  }
  await breathe(); b.sag(m.leather,[-4,4.55,-5.33],[1,3.92,-5.33],.24,.028);
  // A single descending price trace feeds the warp. Keep its buffers for edits.
  await breathe(); const points=Array.from(prices,()=>V()), attr=new T.BufferAttribute(new Float32Array(51*3),3);
  await breathe(); const path=new T.BufferGeometry();path.setAttribute('position',attr);
  await breathe(); const thread=new T.Line(path,kit.glow('#ffbd60',8));thread.frustumCulled=false;scene.add(thread);
  await breathe(); const ply=thread.clone();ply.position.x=.014;ply.material=kit.glow('#fd6829',3.8);scene.add(ply);
  await breathe(); const bead=new T.Mesh(new T.SphereGeometry(.071,18,10),kit.glow('#ffdfa1',14));scene.add(bead);
  function refresh(){
    weave(tex.image.getContext('2d'),prices);tex.needsUpdate=true;
    prices.forEach((v,i)=>{
      const p=points[i].set(upright?-2.75+v*1.34:-3.95+v*2,4.68-i*.069,upright?-.27:-3.36);
      attr.setXYZ(i,p.x,p.y,p.z);
    });
    attr.setXYZ(48,-1.83,1.24,-2);attr.setXYZ(49,-1.16,1.43,-1.35);attr.setXYZ(50,-.68,1.66,-1.07);attr.needsUpdate=true;
  }
  await breathe(); refresh();
  // Furnace lamps: one soot-black, one cracked, one surviving on a loose contact.
  await breathe(); let weak;
  await breathe(); for(const [i,x,y,z] of [[0,-3.53,5.99,-1],[1,4.82,5.31,.24],[2,-5.68,3.7,2.2]]) {
    b.rod(m.dark,[x,y+.51,z],[x,8,z],.024);
    b.lathe(m.gold,[[.51,0],[.52,.042],[.26,.28],[.13,.30],[.1,.53],[0,.55]],x,y,z);
    b.cyl(m.steel,.23,.27,.046,x,y-.55,z);
    for(let j=0;j<6;j++)b.rod(m.gold,[x+.26*Math.sin(j*PI/3),y-.55,z+.26*Math.cos(j*PI/3)],[x+.27*Math.sin(j*PI/3),y,z+.27*Math.cos(j*PI/3)],.013);
    const chimney=new T.Mesh(new T.CylinderGeometry(.211,.247,.53,28),kit.glass({opacity:.24}));
    chimney.position.set(x,y-.28,z);scene.add(chimney);
    b.tube(m.dark,[[x-.14,y-.05,z+.17],[x+.04,y-.22,z+.23],[x-.06,y-.25,z+.23],[x+.08,y-.52,z+.234]],.009);
    const bulb=new T.Mesh(new T.CylinderGeometry(.081,.08,.43,22),i===2?m.dark:kit.glow('#ffd095',9));
    bulb.position.set(x,y-.28,z);scene.add(bulb);if(i===1)weak=bulb;
    if(i!==2){const l=new T.PointLight('#ff9238',14,6);l.position.copy(bulb.position);scene.add(l);}
  }
  await breathe(); b.into(scene).forEach(only);wires.into(scene,{cast:false}).forEach(only);
  await breathe(); const key=kit.spot('#ba8bff',360,[1.3,7.7,2.77],[1,1.62,-1.2],{angle:.82,soft:.8,shadow:true});
  await breathe(); key.light.shadow.autoUpdate=false;key.light.shadow.needsUpdate=true;
  await breathe(); scene.add(key,kit.spot('#ffb04a',105,[-2.1,5,1.4],[-1.3,2,-1],{angle:.83}));
  await breathe(); const rim=new T.PointLight('#9140ff',144,10);rim.position.set(.92,4,-3.6);scene.add(rim);
  await breathe(); const violet=beam(kit,8,3.6,'#ad79ff',.12);violet.position.set(1.3,7.63,2.7);violet.rotation.x=.47;scene.add(only(violet));
  await breathe(); const dust=kit.mist(10,[8,2.7,3],{color:'#d7b2ff',opacity:.1,size:3,rise:.12});dust.traverse(only);scene.add(dust);
  await breathe(); scene.add(kit.card(6,1,'#dab7ff',4,[1,3,-1],[1,0,2]),kit.card(5,.58,'#ffe0a2',5,[1,1.4,4],[1,0,2]));
  await breathe(); const at=V(1,.005,2.23);
  await breathe(); let close=null,last=-1;
  await breathe(); const demo={label:'Draw a price',object:fabric.mesh,
    focus:upright?{pos:V(1.1,3.42,6.69),look:V(1.1,1.51,-1),fov:41,phoneFov:65}:
      {pos:V(.92,3.41,5.48),look:V(-.33,3.37,-1.1),fov:39},
    start(stage){close=open(stage,prices,refresh);},
    stop(){close?.();close=null;prices.set(sample());refresh();}
  };
  return {scene,demo,prices,bed:'loom',bloom:.27,exposure:1.63,
    camera:upright?{pos:V(.72,2.6,11.74),look:V(.89,1.09,-1),fov:44,phoneFov:63,sway:.012}:
      {pos:V(-1.38,2.17,10.02),look:V(-.22,2.51,-1.23),fov:42,sway:.018},
    dot:{at,shape:pool,size:1.5,turn:-.12,floor:0},
    update(t){
      const k=calm?0:t, cycle=(k*.094+.72)%1, pass=k*1.23;
      fabric.fill.value=close||calm?1:Math.min(1,.6+cycle*.54);
      fabric.line.value=close||calm?-.5:1-fabric.fill.value;
      comb.position.y=5.22-.124*Math.sin(pass*PI)**8;
      shuttle.position.set(1.1+1.83*Math.cos(pass*PI),5.05,-.83);
      for(let i=0;i<gears.length;i++)gears[i].rotation.z=k*[.41,.71,-.97][i%3]*(i<3?1:-1)+i*.44;
      const q=k*9%47;bead.position.lerpVectors(points[Math.floor(q)],points[Math.ceil(q)],q%1);
      if(Math.floor(pass)!==last){if(last>=0&&!calm)audio.play('clink',{k:.16});last=Math.floor(pass);}
      weak.material.color.setRGB(1,.54,.19).multiplyScalar(!calm&&Math.sin(t*11)+Math.sin(t*3)>1.82?1.5:8);
      dust.update(k);rain.update(k);name.update(t,calm);
    },
    dispose(){close?.();tex.dispose();fabric.mesh.material.dispose();name.dispose?.();stain.material.map.dispose();stain.material.dispose();}
  };
}
