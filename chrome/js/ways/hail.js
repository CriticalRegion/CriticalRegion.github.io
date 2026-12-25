import * as T from 'three';
import { Bake, bay, chrome, downtown, flaps, only, paint as texture, towers, traffic } from '../places/platform.js';
import { DUCT } from '../places/sealed.js';
import { bump, lerp, rng, span } from '../engine/maths.js';
import { V, ramp, release, take } from './rail.js';

const months = ['JUL','AUG','SEP','OCT','NOV','DEC','JAN','FEB','MAR','APR','MAY','JUN','JUL'];

function atmosphere(kit) {
  const sky = kit.sky(), m = sky.material;
  m.uniforms.sun = {value:0}; m.uniforms.snow = {value:0};
  m.fragmentShader = 'uniform float sun,snow;\n' + m.fragmentShader.replace('vec4(sky(normalize(d)),1.)', `vec4(climate(normalize(d)),1.)`)
    .replace('void main()',`vec3 climate(vec3 v){
      float n=fb(v.xz/(abs(v.y)+.27)*2.1+1.);
      float h=smoothstep(.0,.6,v.y), a=max(0.,dot(v,normalize(vec3(.005,.196,-1.))));
      vec3 c=mix(vec3(1.,.78,.49),vec3(.08,.43,.76),h);
      c=mix(c,vec3(1.,.92,.83),smoothstep(.53,.78,n));
      c+=vec3(1.,.42,.09)*(pow(a,72.)*3.+smoothstep(.998,.999,a)*18.);
      vec3 winter=vec3(.38,.52,.72)*(.42+n*.8);
      return mix(mix(sky(v),c,sun),winter,snow);
    } void main()`);
  return sky;
}

export default async function hail(ctx,A,B) {
  const { kit, dot, phone } = ctx, r=rng(128), seconds=6;
  const film=take(ctx,A,B,seconds,[[.08,'clink'],[.20,'clink'],[.24,'clink'],[.28,'clink'],[.32,'whoosh'],[.42,'hail'],[.85,'splash'],[.93,'plip']]);
  const scene=new T.Scene(), sky=atmosphere(kit), sea=bay(-84);
  scene.environment=A.scene.environment;
  const skyline=downtown(390,81,{near:52,base:-88,depth:960,width:1190});
  for (const s of [-1,1]) for(let i=0;i<9;i++){
    const x=s*(27+r()*27), z=-22-i*22, h=79+r()*76;
    skyline.push([x,-88,z,14,h,15],[x,-88+h,z,7,5,11],[x+3,-83+h,z,.22,7,.22,1]);
  }
  const city=towers(skyline,{haze:.0031}), cars=traffic([[[-130,12,-50],[150,18,-30],22,.12],[[90,2,-18],[-135,-5,-72],27,.095]]);
  scene.add(sky,sea,city,cars);
  const weather = new T.Group(), b=new Bake(), iron=kit.mat('metal',{rust:.87,grime:.86}), paint=kit.mat('paint',{color:'#285055',grime:.8});
  b.box(paint,7.4,1.76,.37,0,0,-.19,{r:.12,seg:2});
  for(const s of [-1,1]){
    b.box(iron,.22,54,.22,s*2.86,-26,-.4);
    b.rod(iron,[s*2.86,-6,-.4],[0,-.5,-.4],.074);
    b.sag(iron,[s*2.86,-1,-.36],[s*.16,-.8,-.3],.55+r(),.035);
    for(let i=0;i<7;i++) b.bolt(iron,s*3.52,-.6+i*.2,0,[Math.PI/2,0,0],.038);
    b.cyl(s>0?iron:kit.glow('#fe3215',8),.088,.105,.22,s*3.41,.97,-.1);
  }
  b.into(weather);
  const date=flaps(8,1,{w:.74,h:1.23,light:1.6});
  date.position.z=.05; weather.add(date); weather.rotation.set(.045,-.19,-.04); scene.add(weather);
  const rain=only(kit.rain(phone?1100:3600,[18,18,22],{opacity:.48,length:.61})); scene.add(rain);
  const frost=new T.IcosahedronGeometry(1,1);frost.computeVertexNormals();
  const ice=chrome(ctx,{rough:.14,side:T.DoubleSide,
    bump:`vec3 iceP=vO*23.;float streak=sin(iceP.x+iceP.z*1.4+sin(iceP.y*2.+iceP.x));
      n=normalize(mix(n,normalize(vW-cameraPosition),-.03)+.075*sin(iceP.yzx+streak));`,
    paint:`vec3 through=textureCube(uEnv,refract(d,n,.76)).rgb;
      c=mix(c,through*vec3(.44,.72,.88),.38*(1.-f));
      c=mix(c,vec3(.36,.72,.92),.2+.3*f+.09*streak);
      c+=.23*smoothstep(.93,1.,streak)+pow(max(0.,n.y),6.)*.65;`});
  const hail=only(new T.InstancedMesh(frost,ice,phone?112:260)), transform=new T.Object3D();
  const snowflake=texture(32,32,c=>{
    const g=c.createRadialGradient(16,16,0,16,16,16);
    g.addColorStop(0,'white');g.addColorStop(.48,'#ecfaffce');g.addColorStop(1,'#ffffff00');
    c.fillStyle=g;c.fillRect(0,0,32,32);
  });
  const flakes=only(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(
    Array.from({length:phone?9000:21000},()=>r()*21-10.5),3)),new T.PointsMaterial({size:.074,map:snowflake,color:0xe5f8ff,transparent:true,depthWrite:false})));
  const grains=Array.from({length:hail.count},()=>[r()*Math.PI*2,r(),r(),.015+r()**3*.105]);
  hail.frustumCulled=false;scene.add(hail,flakes);
  const sun=new T.DirectionalLight('#ffd495',1);sun.position.set(2,5,3);scene.add(sun);
  const vent=new T.Group(), duct=new Bake(), lamp=kit.glow('#89edff',.58);
  for(let i=0;i<15;i++) {
    const h=-.18+i*2.4;
    duct.add(i%4===1?iron:lamp,new T.TorusGeometry(.613,.016,6,48,5.7+r()*.5),[0,h,0],[Math.PI/2,0,r()*6]);
    // Inspection slot on the front of the flue. The bent guard is missing two bars.
    for(let j=-5;j<=5;j++){
      if(j===0||j===-1)continue;
      const x=j*.105;
      duct.rod(iron,[x,h,.614],[x+.015*Math.sin(j*i),h+2.4,.614],.009,{seg:6});
    }
    duct.box(iron,1.38,.048,.08,0,h+.02,.63);
    duct.box(paint,.142,2.4,.18,-.68,h+1.2,.58);
    duct.box(iron,.142,2.4,.18,.68,h+1.2,.58);
    for(const q of [-1,1]){
      duct.box(iron,.05,2.4,.06,q*.59,h+1.2,0);
      duct.box(paint,.079,.082,.21,q*.568,h+.04,0);
      duct.bolt(iron,q*.52,h+.04,.022,[0,0,Math.PI/2],.026);
    }
  }
  duct.into(vent,{cast:false});
  vent.position.copy(DUCT); const chill=new T.PointLight('#78ddff',3.2,3.4);vent.add(chill);A.scene.add(vent);
  chill.position.set(-.35,0,.96);
  const p=V(),l=V(),mouth=DUCT.clone(),start=A.dot.at.clone(),exit=V(4.72,1.47,.3);
  const shell=new T.IcosahedronGeometry(.548,2);shell.computeVertexNormals();
  const shards=only(new T.Mesh(shell,ice));
  scene.add(shards);
  const glaze=only(new T.Mesh(new T.IcosahedronGeometry(.542,1),ice));
  vent.add(glaze);
  const crack=new T.Group(), crust=only(new T.Mesh(shell,ice));
  const chips=only(new T.InstancedMesh(frost,ice,28));chips.frustumCulled=false;
  B.scene.add(crack);crack.add(crust,chips);
  const lens=V(0,0,1), glint = kit.card(3,32,'#ecfeff',4,[4,15,1],[0,15,0]);scene.add(glint);
  // Not a ball: a splash that froze on the way down. Everything that was trailing behind it is now an icicle.
  const frozen={melt:.085,limbs:[[0,.44,0,.27,.07,.27,.05,.17],...[[.31,1.04,.12,.10],[-.30,1.16,-.10,.115],[.06,1.45,.02,.13],[.58,.70,-.20,.09],
    [-.55,.62,.24,.095],[-.13,.93,.44,.085],[.24,.90,-.46,.09],[-.42,.30,-.34,.07],[.40,.26,.31,.07]].map(([a,b,c,w])=>[a*.22,.42+.1*b,c*.22,w,a,b,c,.008])]};
  shards.visible=glaze.visible=crust.visible=false;
  let previous=-1;
  return {seconds,flood:0,sets:[scene],
    update(u,dt) {
      const freeze=ramp(u,0,.10), enter=ramp(u,.08,.195), rise=span(u,.19,.326), burst=ramp(u,.30,.374);
      const summer=ramp(u,.391,.49)*(1-ramp(u,.54,.62)), snow=ramp(u,.55,.63)*(1-ramp(u,.699,.765));
      const wet=1-Math.min(1,summer+snow), land=ramp(u,.84,.945);
      this.white=.42*ramp(u,.30,.326)*(1-ramp(u,.326,.361));
      this.exposure=lerp(lerp(A.exposure??1.7,1.55,burst),B.exposure??1.7,land);
      this.bloom=lerp(.30,B.bloom??.28,land);
      vent.visible=u<.326 && u>.05;
      if(u<.326) {
        film.room(A,u,dt);
        dot.position.lerpVectors(start,exit,ramp(u,.066,.136)).lerp(mouth,ramp(u,.128,.194));
        dot.position.z+=1.9*bump(span(u,.065,.148));
        dot.position.y+=33*rise*rise;
        dot.position.x+=Math.sin(rise*24)*.32*bump(rise);
        dot.scale=lerp(A.dot.size,.39,freeze);dot.rotation.y=A.dot.turn+rise*18;
        dot.between(A.dot.shape,frozen,freeze);dot.u.uRough.value=lerp(.055,.24,freeze);
        if(!u)film.settle(A);
        dot.glow=lerp(.055,.12,freeze);
        chill.position.y=dot.position.y-DUCT.y+.51;
        glaze.position.copy(dot.position).sub(DUCT);glaze.position.y+=dot.scale*.5;
        glaze.rotation.set(rise*8,14*rise,0);glaze.scale.setScalar(dot.scale*freeze);
        p.copy(dot.position);p.x-=lerp(1.3,.66,enter);p.z+=lerp(3.25,1.74,enter);
        p.y+=.17*enter;
        l.copy(dot.position);l.y+=.32*enter;l.x-=.12*enter;
        return film.frame(u,A.scene,p,l,54,1-ramp(u,.01,.157));
      }
      dot.u.uRough.value=.19*(1-land);
      dot.glow=.12;
      if(u<.844) {
        const v=span(u,.326,.844), h=21+16*bump(v)-28*v, t=u*seconds;
        dot.position.set(0,h,0);dot.scale=.65+.39*burst;
        dot.rotation.set(.16*Math.sin(v*9),v*7,.13*Math.cos(v*7));dot.between(frozen,frozen,1);
        const j=Math.round((1-span(v,.04,.885))*12);
        if(j!==previous) { date.write(0,0,months[j]+' '+(j<6?'2025':'2026'),0,'#ffe3a6',0);previous=j; }
        date.update(t);
        p.set(-1.2*burst+.48*Math.sin(v*6),h+lerp(-1.22,1.13,burst),.3+3.6*burst);
        l.set(0,h+.64,-.1);
        const portrait=ctx.camera.aspect<.85;
        weather.position.set(portrait?-p.x*2.72:2.65,h+(portrait?3.19:2.25),portrait?-11:-5.7);
        weather.rotation.y=portrait?-.32:-.19;
        sky.material.uniforms.sun.value=summer; sky.material.uniforms.snow.value=snow;
        city.u.uSun.value.setRGB(1.39-1.08*snow,.68-.25*snow,.21+.33*snow);city.u.uSky.value.setRGB(.135,.24,.43);
        city.u.uDay.value=summer+.85*snow;city.u.uSnow.value=snow;
        city.u.uK.value=1-.62*snow;
        sun.intensity=1.3+summer*3+snow*1.4;
        sea.update(t);sea.material.uniforms.uDay.value=city.u.uDay.value;sea.material.uniforms.uSky.value.copy(city.u.uSky.value);
        cars.update(t);rain.position.set(0,h-9,-2);rain.u.uO.value=wet*.49;rain.update(t);
        flakes.position.set(0,h-v*7,-4);flakes.rotation.y=v*.44;flakes.material.opacity=snow;
        shards.position.set(0,h+.5,0);shards.rotation.set(v*9,v*5,v*4);
        for(let i=0;i<grains.length;i++) {
          const g=grains[i], dist=(1.05+g[1]*8.5)*burst;
          transform.position.set(Math.cos(g[0])*dist,h+.35+(g[2]-.5)*dist+Math.sin(i+v*7),Math.sin(g[0])*dist-1.2*burst);
          transform.scale.setScalar(g[3]*burst*ramp(p.z-transform.position.z,.6,3.75));transform.rotation.set(i,v*17+i,i*3);
          transform.updateMatrix();hail.setMatrixAt(i,transform.matrix);
        }
        hail.instanceMatrix.needsUpdate=true;
        return film.frame(u,scene,p,l,55);
      }
      film.room(B,u,dt);
      const hit=span(u,.844,.903), settle=ramp(u,.849,1);
      dot.position.copy(B.dot.at); dot.position.y+=3*(1-hit*hit);
      const splash=span(u,.901,.981);
      crack.position.copy(dot.position);crack.visible=splash<1;
      crust.position.y=.48*(1-splash); crust.scale.setScalar(.97*(1-ramp(u,.899,.918)));
      for(let i=0;i<chips.count;i++){
        const a=i*2.4, radius=(.6+grains[i][2])*Math.sqrt(splash);
        transform.position.set(Math.cos(a)*radius,.025+bump(splash)*(.13+.49*grains[i][1]),Math.sin(a)*radius);
        transform.scale.setScalar((.03+grains[i][3])*bump(splash));transform.rotation.set(i,17*splash,i*.38);
        transform.updateMatrix();chips.setMatrixAt(i,transform.matrix);
      }
      chips.instanceMatrix.needsUpdate=true;
      dot.scale=lerp(.92,B.dot.size,land);dot.between(frozen,B.dot.shape,ramp(u,.883,.969));
      dot.rotation.set(0,B.dot.turn||0,0);dot.ripple=.15+.52*bump(land);
      p.copy(dot.position).addScaledVector(lens,2.1); p.y+=1;l.copy(dot.position); l.y+=.24;
      if(u===1)film.settle(B);
      return film.frame(u,B.scene,p,l,45,0,settle);
    },
    dispose(){snowflake.dispose();flakes.material.dispose();release(crack);release(vent);release(scene);}
  };
}
