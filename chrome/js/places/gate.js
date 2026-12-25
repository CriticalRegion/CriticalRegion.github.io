import * as T from 'three';
import { breathe } from '../engine/breathe.js';
import { Batch, slab, rbox, cyl, tube, hoop, bolt, lathe, tinted, windows, person, sculpt } from '../demos/kinetic.js';
import { Detector, controls, levels } from '../demos/regime.js';
import { clamp, damp, lerp, rng } from '../engine/maths.js';
import { skyline } from '../ways/uppercut.js';

const V=(x,y,z)=>new T.Vector3(x,y,z), half=Math.PI/2;

function barge(M,i) {
  const b=new Batch(), hull=lathe([[0,-.29],[.48,-.227],[.63,.32],[.626,.37],[.56,.38],[.5,.23],[0,.23]],32);
  b.add(hull,i%2?M.red:M.blue,0,0,0,0,0,0,[1,1,2.9]);
  b.add(hoop(.62,.039),M.dark,0,.32,0,half,0,0,[1,2.88,1]);
  b.add(rbox(1.05,.72,1.52,.062),M.blue,0,.615,.24);
  b.add(rbox(1.18,.066,1.67),M.cream,0,1,.24,0,0,-.023);
  b.add(slab(.96,.288,.023),i?M.light:M.dark,0,.774,.999);
  if(!i) {
    b.add(slab(.54,.34,.028),M.tide,-.14,.77,1.024,0,0,-.037);
    for(const x of [-.37,.08]) for(const y of [.65,.9]) b.add(bolt(.016),M.iron,x,y,1.045);
    for(let j=0;j<8;j++) {
      const x=(j%3-1)*.32, y=.44+.305*Math.floor(j/3);
      b.add(rbox(.31,.3,.46),M.sand,x,y,-1.08,0,j*.024);
      for(const s of [-1,1]) b.add(slab(.024,.31,.475),M.dark,x+s*.101,y,-1.08);
    }
    for(const q of [-1,1]) {
      b.add(tube([[.5*q,.32,-1.25],[.46*q,1.26,-1.26],[.16*q,1.32,-1.29],[0,1.24,-1.37]],.014),M.trim);
      b.add(hoop(.195,.058),M.dark,.37*q,.27,-1.43,0,-.56*q);
    }
  }
  for(const q of [-1,1]) {
    b.add(slab(.026,.311,.034),M.iron,q*.161,.779,1.014);
    for(let j=0;j<3;j++) {
      b.add(slab(.02,.275,.38),!i||j===1&&i%2?M.dark:M.light,q*.522,.78,.68-j*.45);
      b.add(hoop(.142,.049,22,8),M.dark,q*.62,.225,.68-j*.74,0,half,.03);
    }
    b.add(slab(.24,.073,.034),q>0?M.light:M.redLight,q*.338,.49,1.017);
  }
  b.add(cyl(.071,.084,.56),M.rust,.29,1.243,.26);
  b.add(cyl(.02,.026,.83),M.iron,-.3,1.42,-.38,0,0,.066);
  b.add(cyl(.047,.053,.09),M.light,-.32,1.84,-.38);
  b.add(tube([[-.32,1.79,-.38],[-.38,1.22,.35],[-.46,1.01,.87]],.009),M.dark);
  b.add(hoop(.148,.046),M.red,-.12,.46,1.062);
  for(let j=0;j<3;j++) {
    b.add(slab(.99,.036,.027),M.iron,0,.672+.09*j,1.022);
    b.add(slab(.025,.277,.042),M.trim,-.55,.78,.49-j*.45);
  }
  if(i%3===0) {
    for(let k=0;k<4;k++) b.add(hoop(.192-k*.015,.026,22,6),M.trim,.12,1.07+k*.043,.67,half);
    b.add(rbox(.85,.18,.45,.064),M.red,0,1.117,-.06);
  } else {
    for(let k=0;k<3;k++) {
      b.add(cyl(.093,.091,.78,12),k===1?M.red:M.trim,.211*k-.346,1.112,.5,half);
      b.add(hoop(.099,.016,14,6),M.iron,.211*k-.346,1.113,.765);
    }
    b.add(slab(.81,.075,.54),M.iron,0,1.06,-.164);
  }
  for(let j=0;j<5;j++) b.add(slab(.32,.046,.037),M.trim,0,.4+j*.108,-.578);
  return b.done({cast:false});
}

// A moving sheet over the planar reflection: the same harmonics drive the
// displaced mesh, reflected highlights and little lines of broken foam.
function canal(kit,scene) {
  const floor=kit.wetFloor(36,54,{rain:.18,wet:.9,strength:.9,
    mat:new T.MeshBasicMaterial({color:'#0a2c35'})});
  floor.position.z=-6; scene.add(floor);
  const u={sea:{value:.32},clock:{value:0}};
  const waves=`uniform float sea,clock;
    float surf(vec2 p){
      float wave=p.y+.17*p.x*p.x;
      float breaker=sin(wave*6.+clock*3.8+sin(p.x*4.)*.31);
      return (.29+sea)*(.16*pow(.5+.5*breaker,4.)*exp(-abs(p.y-2.)*.55)
        +.061*sin(p.y*3.6+clock*2.8+sin(p.x*1.37))+.026*sin(p.y*8.-p.x*3.+clock*3.8)
        +.036*sin(p.x*2.1+p.y*2.7+clock*2.)+.009*cos(p.x*8.+p.y*16.+clock*4.9));
    }`;
  const mirror=floor.children[1];
  if(mirror) {
    const m=mirror.material; Object.assign(m.uniforms,u);
    m.fragmentShader=waves+m.fragmentShader.replace('vec4 u=vU;',`
      float h=surf(vW.xz); vec2 tilt=vec2(surf(vW.xz+vec2(.05,0.)),surf(vW.xz+vec2(0.,.05)))-h;
      b+=vec2(.46,1.8)*tilt+vec2(.009,.052)*sea*(m-.5);
      vec4 u=vU;`).replace('c/=5.;','c=min(c/5.,vec3(1.32,1.7,2.));');
  }
  const foam=new T.Mesh(new T.PlaneGeometry(16,26,80,105).rotateX(-half),
    new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
      vertexShader:`${waves}
      varying vec3 wp;void main(){vec3 p=position;p.y=surf(p.xz);
        wp=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader:`${waves} varying vec3 wp;void main(){
        float h=surf(wp.xz); vec3 n=normalize(vec3(h-surf(wp.xz+vec2(.016,0.)),.016,h-surf(wp.xz+vec2(0.,.016))));
        vec3 v=normalize(cameraPosition-wp);
        float shine=pow(max(0.,dot(reflect(-v,n),normalize(vec3(-.36,.72,-.8)))),54.);
        float curl=sin(wp.x*14.+sin(wp.z*8.+clock)*5.)*sin(wp.z*31.+clock*7.);
        float foam=smoothstep(.055,.19,h+.049*curl*(.4+sea));
        gl_FragColor=vec4(vec3(.32,.62,.68)*(1.+shine*2.6),clamp(foam*.76+shine*.58,0.,.88)*(1.-smoothstep(6.,12.,wp.z)));}`}));
  foam.position.y=.016; foam.renderOrder=2; foam.layers.set(2); scene.add(foam);
  return u;
}

// When the lock admits traffic the first things through are not the boats.
function runOfFish(scene) {
  const b=new Batch(), m=new T.MeshStandardMaterial({vertexColors:true,roughness:.31,envMapIntensity:2.4});
  const oval=(x,y,z,w,h,d,a,c)=>b.add(new T.SphereGeometry(1,14,8),m,x,y,z,0,0,a,[w,h,d],c);
  oval(0,0,0,.34,.109,.079,0,'#dc5818');
  oval(.035,-.032,0,.28,.084,.083,.05,'#ffad45');
  oval(-.04,.074,0,.135,.067,.016,-.18,'#a4300a');
  for(const q of [-1,1]) {
    oval(-.371,.055*q,0,.132,.037,.02,-.58*q,'#ff9031');
    oval(.041,-.046,q*.078,.081,.029,.013,.38,'#a32b06');
    oval(.223,.013,q*.063,.021,.021,.012,0,'#160b08');
    oval(-.094,.015,q*.077,.047,.054,.013,.27,'#c84710');
  }
  const fish=new T.InstancedMesh(b.done().children[0].geometry,m,7);
  fish.frustumCulled=false; scene.add(fish);
  const o=new T.Object3D();
  return (t,open)=>{
    for(let i=0;i<fish.count;i++){
      const k=((t+5.8-i*.38)%5.8)/1.46, height=open*(1.61+.74*Math.cos(i*4));
      o.position.set(-2.18+4.18*k+.17*Math.sin(i*6),4*k*(1-k)*height-.14,1.08+k*3.42+i*.21);
      o.rotation.set(0,-.69+.23*Math.sin(17*t-i),Math.atan((1-2*k)*height),'YXZ');
      o.scale.setScalar(k>1||height<.32?0:.78+.19*Math.cos(i));
      o.updateMatrix();fish.setMatrixAt(i,o.matrix);
    }
    fish.instanceMatrix.needsUpdate=true;
  };
}

// The thing in the gap. `e` is how high the bottom edge of the gate has gone: Dot has hold of it and will not let go,
// so it is a bulging gasket when the gate is shut and a row of thinning strands when it is not.
// where it leaves the water, where it holds the gate, how thick, how much of that it loses when it is drawn out
const GRIP=[[-.35,-1.72,.27,1.5],[.62,1.95,.25,1.7],[-2.5,-2.95,.13,2.6],[.12,.30,.15,4.2],[2.5,2.98,.11,2.2],[-1.0,-.55,.12,3.6]];
function seam(e,t=0) {
  const k=Math.min(e,2.4), fat=1-.14*k, up=.24*k, L=[[-3.72,.02,-.12,.10,-1.9,.08,.04,.17*fat],[-1.9,.08,.04,.17*fat,-.5,.17+up*.7,.14,.33*fat],
    [-.5,.17+up*.7,.14,.33*fat,.75,.20+up,.20,.42*fat],[.75,.20+up,.20,.42*fat,2.1,.09,.06,.19*fat],[2.1,.09,.06,.19*fat,3.72,.02,-.12,.10],
    [.2,.16+up*.6,.34,.27*fat,.5,.03,1.02,.080],[.5,.03,1.02,.080,.44,.01,1.52,.028],[-1.1,.08,.3,.13,-1.42,.02,.94,.036]];
  GRIP.forEach(([a,b,q,thinning],i)=>{
    const sway=.07*Math.min(1,k)*Math.sin(t*1.1+i*2.1), m=.50+.13*Math.sin(i*2.3), sag=.10*k*(i%2?1:-1), x=lerp(a,b,m)+sway+sag, thin=q/(1+k*thinning), y0=i<2||i===3?.16+up:.10;
    L.push([a,y0,.10,q*1.1,x,y0+(e-y0)*m,-.12,thin],[x,y0+(e-y0)*m,-.12,thin,b,e-.02,-.42,q*.55],
      [b,e-.02,-.42,q*.55,b+(b>0?.16:-.16)*(i%2?1:.4),e+.13+.07*(i%3),-.37,q*.30]);
  });
  return {melt:.13,limbs:L};
}

function sluice(M) {
  const b=new Batch();
  b.add(slab(6.24,4.24,.26),M.blue,0,1.26);
  for(let j=0;j<13;j++) {
    const y=-.66+j*.32;
    b.add(slab(6.23,.3,.04),j<4?M.moss:M.blue,0,y,.145);
    if(j===3||j===5) b.add(slab(6.23,.023,.008),M.tide,0,y,.169,0,0,-.008);
  }
  for(let i=-3;i<=3;i++) {
    b.add(slab(.156,4.36,.18),M.iron,i,1.27,.188);
    b.add(slab(.078,4.33,.24),M.blue,i,1.27,.22);
    for(let j=0;j<10;j++) {
      const y=3.21-j*.398;
      b.add(slab(.029,.18+.12*Math.sin(j+i),.008),M.rust,i,y-.089,.343);
      b.add(bolt(.043),M.trim,i,y,.354);
    }
  }
  for (const s of [-1,1]) {
    b.add(slab(4.28,.17,.102),M.iron,1.49*s,1.57,.37,0,0,.77*s);
    for(let j=0;j<15;j++) b.add(bolt(.035),M.trim,s*(.097+j*.196),.21+j*.19,.447);
  }
  for(const y of [-.21,3.19,3.48]) {
    b.add(slab(6.38,.162,.59),M.iron,0,y,.19);
    b.add(slab(6.37,.032,.64),M.trim,0,y+.077,.19);
  }
  return b.done({cast:false});
}

export default async function gate(ctx,plan) {
  const {kit,phone,calm,dot,audio}=ctx, scene=new T.Scene(),r=rng(303);
  await breathe(); scene.environment=kit.ambient('#8196a4','#354953','#152731',1.13);
  await breathe(); scene.fog=new T.FogExp2('#122b35',.027);
  await breathe(); const [city,asset]=await Promise.all([skyline(ctx,scene,108),kit.model('flood-gate')]);
  await breathe(); ctx.camera.layers.enable(2);
  // The canal sees the lock and the flotilla, not another full city.
  city?.group.traverse(o=>{ if(o.isMesh && o.name!=='sky')o.layers.set(2); });
  await breathe(); const M={blue:kit.mat('paint',{color:'#405862',rust:.42,damp:.79,grime:.63}),
    iron:kit.mat('metal',{color:'#22313a',rust:.08,grime:.51}),
    red:kit.mat('paint',{color:'#a44428',rust:.52}),trim:kit.mat('metal',{color:'#997c52',rust:.24}),
    rust:kit.mat('rust'),dark:kit.mat('rubber'),cream:kit.mat('paint',{color:'#beb59c',grime:.72}),
    moss:kit.mat('concrete',{color:'#253a35',moss:.95,damp:.95}),
    wall:kit.mat('concrete',{color:'#686460',grime:.76,damp:.91,moss:.21}),tide:kit.mat('plaster',{color:'#ad9d74'}),
    light:kit.glow('#ffab58',1.1),cold:kit.glow('#b5f4ff',2),redLight:kit.glow('#ff4a18',3),
    cloth:tinted(kit),sand:kit.mat('fabric',{color:'#897e63',damp:.88,grime:.75})};
  await breathe(); const b=new Batch(), sea=canal(kit,scene);
  await breathe(); const at=(o,x,y,z)=>{o.position.set(x,y,z);scene.add(o);return o;};
  await breathe(); const useAsset=asset?.getObjectByName('gate');
  await breathe(); let door, baseY;
  await breathe(); if(useAsset) {
    at(asset,0,-1.55,0); door=useAsset; baseY=door.position.y;
    for(let j=0;j<3;j++){
      const arm=asset.getObjectByName('lever_'+j);
      if(arm) arm.visible=false;
    }
  } else { door=at(sluice(M),0,0,0); baseY=0; }
  await breathe(); const sign=at(kit.signFor('gate',{h:1.02}),0,4.81,.69);
  await breathe(); for(const y of [4.64,4.96]) b.add(bolt(.037),M.dark,1.05,y,.74);
  // Cast iron ribs reach right across the canal, lost in glass and vapour above.
  await breathe(); const lit=windows(kit);
  await breathe(); b.add(slab(14,3.65,1.2),M.moss,0,.8,-17);
  await breathe(); for(let i=-5;i<=5;i++) {
    b.add(slab(.22,3.34,.37),M.iron,i,1.06,-16.33);
    if(i%2) b.add(slab(.19,.09,.16),M.light,i,1.98,-16.11);
  }
  await breathe(); for(const q of [-1,1]) {
    const x=q*3.66;
    b.add(rbox(1.1,7.96,1.39,.07),M.wall,x,2.85,-.27);
    b.add(slab(1.17,1.61,1.45),M.moss,x,.02,-.27);
    b.add(slab(.32,7.1,.58),M.blue,q*3.21,3.14,.18);
    for(const s of [-1,1]) b.add(cyl(.031,.035,7.1,10),M.rust,x+.16*s,3.49,.871);
    for(let i=0;i<11;i++) {
      const y=i*.61+.23;
      b.add(slab(.4,.073,.62),M.iron,q*3.21,y,.201);
      b.add(bolt(.056),M.trim,q*3.21,y,.536);
      b.add(slab(.34,.033,.49),M.iron,x,y+.08,.624);
    }
    b.add(cyl(.114,.122,8),M.rust,q*4.07,3.45,.49);
    for(let j=useAsset?13:0;j<50;j++) {
      b.add(hoop(.083,.022,13,6),j===22&&q>0?M.cream:M.iron,q*2.76,.34+j*.12,.684,0,j%2?1.43:0,.02,[1,1.34,1]);
    }
    b.add(hoop(.42,.08),M.rust,q*2.75,6.16,.61);
    for(let i=0;i<4;i++) b.add(slab(.82,.076,.09),M.trim,q*2.75,6.16,.6,0,0,i*.785);
    b.add(cyl(.13,.13,.28),M.iron,q*2.75,6.16,.67,half);
    b.add(slab(4,2.68,37),M.wall,q*7.1,.05,-1);
    b.add(slab(4.08,.99,37),M.moss,q*7.1,.13,-1);
    b.add(slab(.25,.019,37),M.tide,q*5.09,.67,-1);
    for(let j=-6;j<=5;j++) {
      const z=3*j+.66;
      b.add(slab(1.2,18,1.23),M.wall,6.97*q,8.3,z);
      b.add(cyl(.32,.4,8),M.iron,q*5.57,4.76,z);
      b.add(cyl(.5,.46,.31),M.trim,q*5.57,1.52,z);
      b.add(slab(.1,13.12,2.36),M.dark,q*7.45,7.92,z-1.38);
      for(let k=0;k<4;k++) {
        const y=k*3.26+3.09;
        b.add(new T.PlaneGeometry(1.87,2.43),lit,q*7.14,y,z-1.48,0,-q*half,0,1,r()<.36?'#e0be92':'#485760');
        b.add(slab(.12,2.63,.062),M.iron,q*7.02,y,z-1.48);
        b.add(slab(.26,.12,2.67),M.trim,q*7.04,y-1.26,z-1.48);
      }
      if(j%2===0){
        b.add(slab(.2,1.15,.21),M.light,q*5.16,3.25,z);
        b.add(cyl(.21,.29,.31),M.iron,q*5.16,3.88,z);
      }
    }
  }
  await breathe(); for(let j=0;j<4;j++) {
    const z=.24-j*5.95;
    for(let i=0;i<20;i++) {
      const a=(i+.5)*Math.PI/20;
      b.add(slab(.94,.29,.33),M.iron,5.66*Math.cos(a),4.04+5.66*Math.sin(a),z,0,0,a-half);
      b.add(slab(.95,.11,.28),M.trim,5.26*Math.cos(a),4.04+5.26*Math.sin(a),z,0,0,a-half);
      b.add(slab(.52,.073,.1),M.blue,5.46*Math.cos(a),4.04+5.46*Math.sin(a),z,0,0,a+.4);
      b.add(bolt(.05),M.trim,5.6*Math.cos(a),4.04+5.6*Math.sin(a),z+.166);
    }
  }
  await breathe(); b.add(slab(8.65,.46,.73),M.iron,0,5.09,.022);
  await breathe(); b.add(slab(8.76,.104,.79),M.rust,0,5.29,.024);
  await breathe(); b.add(slab(7.52,.11,.83),M.blue,0,4.32,.045);
  await breathe(); for(let i=-7;i<=7;i++) {
    b.add(cyl(.022,.026,1.1,8),M.iron,i*.57,5.76,.12);
    b.add(slab(.55,.1,.24),M.trim,i*.57,4.64,.21,0,0,i%2?.81:-.81);
  }
  await breathe(); b.add(cyl(.041,.041,8.22),M.rust,0,6.29,.12,0,0,half);
  await breathe(); const lamp=kit.glow('#ff5a13',5);
  await breathe(); for(const q of [-1,1]) {
    b.add(rbox(.52,.2,.58),M.iron,q*3.63,4.05,.81);
    b.add(cyl(.135,.167,.34,22),q<0?M.dark:lamp,q*3.63,4.31,.81);
    b.add(cyl(.184,.189,.062),M.rust,q*3.63,4.51,.81);
    for(let j=-2;j<=2;j++) b.add(slab(.012,.357,.019),M.iron,q*3.63+j*.067,4.31,.974);
  }
  await breathe(); const beacon=at(new T.PointLight('#ff5a18',8,4),3.61,4.46,1.22);
  await breathe(); const lock=new T.Group();
  await breathe(); lock.add(b.done({cast:false}),asset||door,sign,beacon,
    kit.cables([-4.1,6.6,.81],[4.1,6.65,.9],4,{sag:.115}),
    kit.cables([4.1,6.6,.81],[5.61,6.49,10],4,{sag:.2}));
  await breathe(); lock.scale.set(1.24,1.62,1); scene.add(lock);
  await breathe(); const swim=runOfFish(scene);
  await breathe(); const boats=[], queue=[[-4.56,9.25,3.46,1.72],[-4.18,3.89,-.26,1.37],[2.91,2.97,.13,1.08],[-.9,-4.4,1.35,1.0]];
  await breathe(); for(let i=0;i<queue.length;i++) {
    const [x,z,a,s]=queue[i];
    const boat=at(barge(M,i),x,0,z); boat.rotation.y=a+(i?Math.PI:0);
    boat.scale.set(s,i===2?.78:s,s);
    for(const o of boat.children) if(o.material!==M.light && o.material!==M.blue && o.material!==M.red) o.layers.set(2);
    boats.push(boat);
  }
  // Open ironwork beneath the keeper, with a flight down from the chain drive.
  await breathe(); const pier=new T.Group(); pier.position.set(phone?.35:1.19,-.09,phone?-4.81:-4.04); scene.add(pier);
  await breathe(); b.add(slab(3.42,.17,3.11),M.iron,3.4,1.02,7.75);
  await breathe(); for(const x of [1.79,4.96]) {
    for(const z of [6.37,9.18]) {
      if(x<2&&z>9)continue;
      b.add(cyl(.122,.16,2.61),M.iron,x,.79,z);
      b.add(cyl(.169,.174,.23),M.moss,x,.385,z);
    }
    if(x>2)b.add(slab(.078,.048,3.1),M.trim,x,2.08,7.75);
    b.add(slab(.062,.085,2.9),M.rust,x,.31,7.72,-.44);
  }
  await breathe(); for(let j=0;j<12;j++) {
    const z=6.1-j*.18,y=1.18+j*.207;
    b.add(slab(1.33,.068,.32),M.iron,3.65,y,z);
    if(j%3===0) b.add(cyl(.027,.029,1),M.iron,3.1,y+.48,z);
  }
  await breathe(); b.add(slab(.056,.056,3.12),M.trim,3.1,3.28,5.11,.855);
  await breathe(); b.add(slab(1.37,.12,1.12),M.iron,3.65,3.48,3.64);
  await breathe(); for(let i=0;i<14;i++){
    b.add(rbox(.528,.172,.34,.081,2),M.sand,4.19+.5*(i%3),1.206+Math.floor(i/6)*.148,7.07+.349*(i%2),r()*.11,r()*.26,r()*.06);
  }
  await breathe(); b.add(rbox(2.36,.5,.56,.052),M.iron,2.72,1.36,8.12);
  await breathe(); b.add(rbox(2.44,.078,.61),M.trim,2.72,1.64,8.12);
  await breathe(); b.add(rbox(.98,.72,.58),M.iron,3.39,1.97,8.13);
  await breathe(); const levers=[];
  await breathe(); for(let i=0;i<3;i++) {
    const x=3.109+i*.28;
    b.add(slab(.076,.45,.028),M.dark,x,2.005,8.44);
    for(let k=0;k<=i;k++) b.add(slab(.031,.058,.012),M.light,x+(k-i*.5)*.048,1.749,8.43);
    b.add(cyl(.095,.095,.169),M.trim,x,1.94,8.491,half);
    const L=new Batch(); L.add(cyl(.024,.026,.398,12),M.trim,0,.198,0);
    L.add(cyl(.063,.063,.195),i===2?M.red:i===1?M.cream:M.dark,0,.39,0,0,0,half);
    for(let k=0;k<6;k++) L.add(hoop(.064,.005,14,5),M.iron,-.075+k*.03,.39,0,0,half);
    levers.push(at(L.done({cast:false}),x,1.94,8.596));
  }
  await breathe(); for(let i=0;i<12;i++) b.add(bolt(.026),M.trim,1.69+i*.185,1.51,8.41);
  await breathe(); const sim=new Detector(), panel=kit.screen(1.08,.282,(x,w,h)=>{
    x.fillStyle='#060f12';x.fillRect(0,0,w,h);
    x.font='bold 27px "CMU Bright"'; x.textAlign='center';x.fillStyle='#9ec3ce';x.fillText('SIMULATED   /   5 MIN',w/2,39);
    x.font='600 57px "DIN Condensed",monospace';x.fillStyle=sim.closed?'#ff7330':'#f2db9a';
    x.fillText(levels[sim.state]+'  '+(sim.closed?'STOP':'PASS'),w/2,104);
    x.fillStyle='#091018aa';for(let j=0;j<h;j+=5)x.fillRect(0,j,w,1);x.fillRect(w*.82,0,4,h);
  },{k:1.24});
  await breathe(); at(panel,2.25,1.32,8.41);
  await breathe(); pier.add(b.done({cast:false}),panel,...levers);
  await breathe(); const keeper=new Batch();
  await breathe(); keeper.add(sculpt(person({arms:'work',hat:'hood',long:true,coat:'#cd923b',lean:.11}),{cell:.026}),M.cloth);
  await breathe(); keeper.add(new T.SphereGeometry(.087,18,12),M.dark,0,1.65,.201,0,0,0,[.93,1.21,.68]);
  await breathe(); keeper.add(rbox(.178,.061,.073),M.iron,0,1.675,.248);
  await breathe(); keeper.add(slab(.123,.016,.01),M.cold,0,1.675,.287);
  await breathe(); keeper.add(hoop(.115,.029,24),M.dark,0,1.522,.155,half);
  await breathe(); for(const s of [-1,1]) {
    keeper.add(slab(.032,.406,.041),M.iron,s*.103,1.267,.208,-.34,0,s*.07);
    keeper.add(slab(.034,.052,.044),M.cream,s*.103,1.295,.222,-.34);
  }
  await breathe(); keeper.add(cyl(.117,.146,.194,22),M.red,0,1.464,.117,.46);
  await breathe(); const guard=at(keeper.done({cast:false}),3.21,1.11,7.52);guard.rotation.y=.21;
  await breathe(); pier.add(guard);
  await breathe(); pier.traverse(o=>o.layers.set(2));
  await breathe(); for(const obj of [...levers,panel]) obj.traverse(o=>o.layers.enable(0));
  await breathe(); const limited=[pier,...boats, ...lock.children.filter(g=>g.isGroup &&
    g.children[0]?.geometry?.type==='TubeGeometry')];
  await breathe(); const probe={material:{uniforms:{}},set visible(v){for(const o of limited)o.visible=v;}};
  await breathe(); kit.mirrors.add(probe);
  await breathe(); scene.add(kit.card(12,1.37,'#ccfcff',2.6,[0,3,4],[0,0,1]),
    kit.card(.49,6,'#ff8a34',5,[-2.4,1,2],[0,0,1]),
    kit.card(12,.54,'#ffffff',4,[0,.65,4],[0,.2,1]));
  await breathe(); const rain=kit.rain(1700,[16,13,19],{length:.28,opacity:.17});
  await breathe(); const mist=kit.mist(12,[10,1.36,6],{color:'#839eb3',size:4.3,k:.7,opacity:.075});
  await breathe(); scene.add(rain,mist);
  await breathe(); const key=kit.spot('#abeaff',1250,[-4.4,10.8,5],[.2,4.01,0],{angle:.79,soft:.83});
  await breathe(); scene.add(key,kit.spot('#ffc578',143,[6,6.1,8.93],[4.8,1.8,5.3],{angle:.68}),
    kit.spot('#ff994a',134,[-1.6,4.2,10.64],[-4,1.35,11],{angle:.63}),
    kit.spot('#78bdde',392,[1,6,-8],[0,1,-.36],{angle:1.21}));
  await breathe(); at(new T.PointLight('#ff923d',27,6),-4.17,3.6,1.98);
  await breathe(); const camera={pos:V(phone?.6:-.64,phone?.91:.54,phone?18:14.92),look:V(phone?.28:-1.32,phone?.38:2.42,1),fov:46,phoneFov:71,sway:.012};
  await breathe(); const focus={pos:V(2.09,2.34,phone?14.47:12.75).add(pier.position),look:V(2.87,1.84,8.09).add(pier.position),fov:47,phoneFov:66};
  // Daylight-white working lamps on the far side. They only get through where the gate lets them.
  await breathe(); const beyond=new T.Mesh(new T.PlaneGeometry(15,7),new T.ShaderMaterial({fog:false,
    vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 q;void main(){ float y=q.y*7., a=exp(-y*.50), bars=.35+.65*smoothstep(.05,.09,abs(fract(q.x*9.+.03*sin(y))-.5));
      float lamps=0.; for(int i=0;i<4;i++){ vec2 d=vec2((q.x-.30-float(i)*.135)*15.,y-1.75-.35*sin(float(i)*2.)); lamps+=.085/(dot(d,d)+.03); }
      gl_FragColor=vec4((vec3(.10,.30,.37)*a*1.5+vec3(.80,1.,.95)*lamps)*bars,1.); }`}));
  await breathe(); at(beyond,0,3.3,-9);
  await breathe(); const spill=new T.Mesh(new T.PlaneGeometry(9.4,11).rotateX(-half),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{k:{value:0},clock:sea.clock},
    vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float k,clock;varying vec2 q;void main(){ float z=1.-q.y, x=abs(q.x-.5)*2.;
      float w=.5+.5*sin(z*74.+sin(q.x*31.+clock)*1.6+sin(q.x*9.-clock*.7)*2.4-clock*2.4), g=smoothstep(.66,.98,w)*(.35+.65*sin(q.x*57.+z*23.+clock));
      float a=exp(-z*3.1)*smoothstep(1.,.35,x-z*.25);
      gl_FragColor=vec4(vec3(.42,.80,.88)*k*a*(.17+.95*max(0.,g)),1.); }`}));
  await breathe(); spill.renderOrder=3; spill.layers.set(2); at(spill,0,.12,6.1);
  await breathe(); const under=new T.PointLight('#c8f4ff',0,9); at(under,.4,.9,2.3); under.layers.enable(2);
  await breathe(); lock.updateMatrixWorld(true);
  await breathe(); const bounds=new T.Box3().setFromObject(door), sill=(bounds.min.y-baseWorld());
  function baseWorld(){ return door.getWorldPosition(V()).y; }
  await breathe(); let S=seam(.3);
  await breathe(); let playing=null, elapsed=0, acc=0, lift=0, water=.24;
  await breathe(); const choose=i=>{if(sim.source!==i) audio.play('clink');sim.set(i);};
  await breathe(); const demo={object:[...levers,panel],label:'Work the levers',focus,
    start(stage){playing=controls(ctx,stage,sim,choose,levers);},
    stop(){playing?.close();playing=null;},
    update(){playing?.draw();}};
  await breathe(); let me; return me={scene,camera,cards:false,bed:'water',demo,exposure:1.78,bloom:.24,
    dot:{at:V(0,.017,.79),shape:S,size:1,look:V(3,3,2)},
    enter(){elapsed=0;},
    update(t,dt) {
      if (ctx.app.mode==='way') dt=0;
      elapsed+=dt; acc+=dt;
      if(!playing) sim.set([0,1,2,1][Math.floor(elapsed/5)%4]);
      if(acc>.49) {
        acc-=.49; const closed=sim.closed; sim.tick(); panel.paint(0);
        if(closed!==sim.closed&&ctx.app.mode==='stay') audio.play(sim.closed?'bell':'clink');
      }
      lift=damp(lift,sim.closed?0:sim.state===1?.70:1,sim.closed?3.2:1.28,dt);
      door.position.y=baseY+lift*2.95;
      const edge=clamp(baseWorld()+sill,.16,3.4); spill.material.uniforms.k.value=.30+.62*Math.min(edge,2); under.intensity=5+13*Math.min(edge,2);
      if(ctx.app.now===me && ctx.app.mode==='stay') { S=me.dot.shape=seam(edge,calm?0:t); dot.between(S,S,1); }
      swim(calm?0:t,lift);
      const wheel=asset?.getObjectByName('wheel'); if(wheel)wheel.rotation.z=lift*5;
      for(let i=0;i<3;i++) levers[i].rotation.x=damp(levers[i].rotation.x,i===sim.source?1.48:.34,9,dt);
      water=damp(water,[.12,.54,1.43][sim.source],2.86,dt);
      sea.sea.value=water; sea.clock.value=t;
      for(let i=0;i<boats.length;i++) {
        const o=boats[i]; o.position.y=.022+water*.095*Math.sin(3.44*t+4*i);
        o.rotation.z=.04+water*.127*Math.sin(t*2.56+i*5); o.rotation.x=.063*water*Math.sin(t*2.1+i);
      }
      const on=calm||Math.sin(t*8)+Math.cos(t*2.2)>.01;
      lamp.color.set('#ff5a13').multiplyScalar(on?5:.12); beacon.intensity=on?14:.28;
      city?.update(t,dt); sign.update(t,calm); rain.update(t); mist.update(t);
    },
    dispose(){demo.stop();kit.mirrors.delete(probe);city?.dispose();sign.dispose?.();panel.material.map.dispose();}};
}
