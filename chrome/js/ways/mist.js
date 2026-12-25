import * as T from 'three';
import { Batch, cyl, hoop, rbox, slab, tube, person, sculpt, tinted, lathe, facade } from '../demos/kinetic.js';
import { lens, ramp, release } from './uppercut.js';
import { clamp, lerp, rng, span } from '../engine/maths.js';

const V=(x,y,z)=>new T.Vector3(x,y,z), tau=2*Math.PI;
function bicycle(M) {
  const b=new Batch();
  for (const x of [-.67,.67]) {
    b.add(hoop(.344,.035,48),M.dark,x,.38);
    b.add(hoop(.312,.014,48),M.frame,x,.38);
    b.add(cyl(.038,.038,.16),M.trim,x,.38,0,1.57);
    for(let j=0;j<27;j++) {
      const a=j*tau/28;
      b.add(cyl(.0025,.0025,.306,5),M.frame,x+.155*Math.cos(a),.38+.155*Math.sin(a),0,0,0,a-1.57);
    }
  }
  for(const z of [-.049,.049]) {
    b.add(tube([[-.67,.38,z],[-.22,.88,z],[-.105,.36,z],[-.67,.38,z]],.018),M.rust);
    b.add(tube([[.67,.38,z],[.56,.47,z],[.42,.9,z]],.019),M.trim);
  }
  for(const [a,c] of [[[-.22,.88,0],[.42,.86,0]],[[-.105,.36,0],[.44,.76,0]]])
    b.add(tube([a,c],.034),M.red);
  b.add(tube([[-.23,.87,0],[-.26,1.063,0]],.022),M.frame);
  b.add(rbox(.293,.068,.18,.034,2),M.dark,-.26,1.06,0,0,0,-.08);
  b.add(tube([[.44,.82,0],[.38,1.12,0],[.43,1.18,0]],.023),M.trim);
  b.add(tube([[.26,1.18,-.31],[.42,1.18,-.19],[.43,1.18,0],[.42,1.18,.22],[.24,1.12,.33]],.016),M.frame);
  b.add(cyl(.066,.09,.139),M.trim,.49,1.01,0,0,0,-1.57);
  b.add(cyl(.06,.06,.02),M.bulb,.566,1.01,0,0,0,-1.57);
  b.add(hoop(.102,.01),M.trim,-.105,.36,.082);
  b.add(slab(.54,.014,.011),M.dark,-.38,.439,.08,0,0,.092);
  b.add(slab(.54,.014,.011),M.dark,-.38,.281,.08,0,0,-.092);
  b.add(slab(.026,.32,.018),M.trim,-.11,.36,.1,0,0,-.22);
  b.add(slab(.088,.018,.13),M.dark,-.143,.207,.16);
  b.add(slab(.44,.035,.35),M.trim,-.71,.78,0);
  for (const z of [-.146,.146]) {
    b.add(tube([[-.8,.78,z],[-.67,.38,z*.5],[-.52,.78,z]],.009),M.frame);
    for(let i=0;i<3;i++) b.add(slab(.48,.052,.028),M.red,-.715,.825+i*.075,z);
    for(const x of [-.91,-.52]) b.add(slab(.027,.28,.31),M.rust,x,.917,0);
  }
  const bike=b.done({cast:false}); bike.rotation.set(-.13,-.29,0); return bike;
}

function stray(M) {
  const fur='#613925', paw='#c6ad87', dark='#281d18';
  const parts=[
    [-.19,.29,0,.145,.32,0,.122,.105,fur],
    [.1,.32,0,.21,.445,0,.104,.082,fur],
    [.203,.48,0,.25,.475,.01,.089,.085,fur],
    [.27,.45,.01,.337,.435,.02,.064,.036,paw],
    [-.23,.325,0,-.39,.47,0,.038,.03,fur],
    [-.39,.47,0,-.431,.68,0,.03,.027,fur],
    [-.431,.68,0,-.389,.78,.012,.027,.025,dark],
    [-.389,.78,.012,-.315,.77,.012,.026,.019,dark],
  ];
  for(const s of [-1,1]) {
    parts.push([.196,.51,s*.048,.189,.623,s*.079,.045,.006,dark],
      [.147,.289,.055*s,.143+s*.044,.05,.05*s,.039,.021,fur],
      [-.191,.31,.05*s,-.133,.195,.062*s,.079,.04,fur],
      [-.133,.195,.062*s,-.22+.04*s,.068,.06*s,.039,.023,fur]);
    for(const x of [-.224,.144]) parts.push([x+.043*s,.061,.057*s,x+.043*s,.032,.058*s,.024,.022,paw],
      [x+.043*s,.027,.057*s,x+.043*s+.052,.024,.057*s,.024,.021,paw]);
  }
  const b=new Batch(); b.add(sculpt(parts,{cell:.011,melt:.022,fold:.002}),M.cloth);
  for(const s of [-1,1]) {
    b.add(new T.SphereGeometry(.012,12,7),M.eye,.297,.497,.009+s*.054);
    for(let j=0;j<4;j++) b.add(tube([[.32,.44,.025*s],[.33,.437,.09*s],[.32+.017*j,.402+.015*j,.13*s]],.0012,8,4),M.cream);
  }
  const cat=b.done({cast:false}); cat.rotation.y=-.55; return cat;
}

function lovers(M) {
  const b=new Batch();
  for(const s of [-1,1]) {
    b.at(.248*s,0,0,-s*.86);
    const coat=s<0?'#76342c':'#304c58';
    b.add(sculpt(person({coat,skin:'#a7745a',long:true,hat:s<0?'long':'cap',
      arms:s<0?'pocket':'hold',stride:.048,lean:.115}),{cell:.022,fold:.005}),M.cloth,0,0,0,0,0,s*.04,s<0?.955:1);
    b.add(hoop(.11,.035),M.red,0,1.445*(s<0?.955:1),.117,1.5);
    for(let i=0;i<5;i++) b.add(new T.SphereGeometry(.014,8,6),M.trim,0,.92+.087*i,.165+i*.027);
  }
  b.at(); b.add(cyl(.012,.012,1.07),M.frame,.026,1.74,.27);
  b.add(tube([[.026,1.24,.27],[.014,1.177,.27],[-.063,1.18,.27],[-.08,1.23,.27]],.017),M.dark);
  const skin=new T.SphereGeometry(1,72,16,0,tau,0,1.244), p=skin.attributes.position;
  for(let i=0;i<p.count;i++) {
    const a=Math.atan2(p.getZ(i),p.getX(i));
    p.setY(i,p.getY(i)-.054*(1-Math.cos(10*a))*(1-p.getY(i)));
  }
  skin.computeVertexNormals();
  b.add(skin,M.canopy,.026,1.716,.257,0,0,-.035,[.974,.49,.974]);
  for(let j=0;j<10;j++){
    const a=j*tau/10, x=Math.cos(a), z=Math.sin(a);
    b.add(tube([[.026,2.198,.257],[.59*x,2.108,.257+.59*z],[.934*x,1.86,.257+.93*z]],.008),M.frame);
    b.add(tube([[.026,1.9,.257],[.56*x,2.09,.257+.56*z]],.005),M.frame);
  }
  return b.done({cast:false});
}

// Reflect from Dot's probe only on the main camera. Sampling a probe while
// filling it would be a feedback loop, even if the coat has flowed away.
function coat(ctx,group,centre) {
  const amount={value:0}, edge={value:centre}, copies=new Map();
  group.traverse(o=>{
    if (!o.isMesh) return;
    o.layers.set(2);
    const original=o.material;
    if(!copies.has(original)){
      const m=original.clone(), base=original.onBeforeCompile;
      m.customProgramCacheKey=()=>`skin-${original.customProgramCacheKey()}`;
      m.onBeforeCompile=(s,r)=>{
        base.call(m,s,r);
        Object.assign(s.uniforms,{wetFront:amount,origin:edge,reflection:ctx.dot.u.uEnv});
        s.vertexShader='varying vec3 streetP,streetN;\n'+s.vertexShader.replace('#include <begin_vertex>',
          `#include <begin_vertex>
          streetP=(modelMatrix*vec4(position,1.)).xyz;
          streetN=mat3(modelMatrix)*normal;`);
        s.fragmentShader=`varying vec3 streetP,streetN; uniform samplerCube reflection; uniform float wetFront,origin;\n`+
          s.fragmentShader.replace('#include <opaque_fragment>',`
            float dist=streetP.x-wetFront+.055*sin(streetP.y*26.+streetP.z*15.);
            float front=mix(1.04,.43+.23*smoothstep(.05,.34,streetP.y),1.-step(.1,abs(origin)));
            float wet=(1.-smoothstep(front,front+.09,dist))*smoothstep(-1.33,-1.04,dist);
            vec3 ray=reflect(normalize(streetP-cameraPosition),normalize(streetN));
            vec3 mirror=textureCube(reflection,ray).rgb;
            mirror+=vec3(.52,.74,1.)*smoothstep(.96,.99,sin(ray.y*8.-.26*ray.x));
            outgoingLight=mix(outgoingLight,mirror+.045,wet);
            #include <opaque_fragment>`);
      };
      copies.set(original,m);
    }
    o.material=copies.get(original);
  });
  return amount;
}

// Condensation running down cold steel: a fat foot, and the track it left.
const RUN={melt:.13,limbs:[[0,.20,.02,.19,.03,.36,0,.13],[.03,.36,0,.13,-.05,.90,-.03,.034],[-.05,.90,-.03,.034,.06,1.55,-.03,.012],[-.10,.18,.05,.10,-.25,.05,.07,.045],[.10,.16,.05,.10,.19,-.06,.07,.026],[.14,.78,-.02,.035,.15,.70,-.02,.045]]};

export default async function mist(ctx,A,B) {
  const {kit,dot,audio}=ctx,scene=new T.Scene(),view=lens(ctx),r=rng(411);
  ctx.camera.layers.enable(2);
  scene.environment=kit.ambient('#527c87','#8a4738','#1c0d0e');
  scene.background=new T.Color('#153c4b'); scene.fog=new T.FogExp2('#0b303d',.073);
  const M={dark:kit.mat('rubber'),frame:kit.mat('metal',{rust:.23}),trim:kit.mat('metal',{rust:.65}),
    rust:kit.mat('rust'),red:kit.mat('paint',{color:'#b63820'}),cream:kit.mat('paint'),
    canopy:kit.mat('fabric',{side:T.DoubleSide,color:'#ad3824',rough:.33,damp:.89}),
    wall:kit.mat('concrete',{color:'#445051',grime:.8,damp:.7}),cloth:tinted(kit),
    eye:kit.glow('#ffc757',3),bulb:kit.glow('#ffb077',2)};
  const street=new Batch(),floor=kit.wetFloor(36,14,{rain:.65,wet:.83,strength:1.35});
  floor.children[1]?.camera?.layers.enable(2);
  scene.add(floor);
  for(let j=-1;j<2;j++){
    street.at(j*8,-.16,-4-Math.abs(j)*1.5);
    facade(kit,street,{w:8,h:9,mats:M,seed:j+7,floor:3,bay:2,lit:.75});
    for(let i=-3;i<=3;i++) street.add(slab(.71,.045,.69),M.trim,i,2.93,.42);
    street.add(slab(7.1,.066,.052),j===0?M.eye:M.bulb,0,2.835,.67);
  }
  street.at();
  for (let i=-10;i<10;i++) street.add(rbox(.966,.146,.28),M.wall,i,.005,-1.1,0,0,.01*r());
  for (const x of [-6.45,-2.4,2.34,6.75]) {
    street.add(cyl(.063,.101,3.7),M.trim,x,1.85,-1.4);
    street.add(lathe([[.09,0],[.24,-.222],[.245,-.25]]),M.red,x,3.56,-1.4);
    street.add(new T.SphereGeometry(.106,12,8),M.bulb,x,3.29,-1.4);
    const l=new T.PointLight(x<0?'#ff9146':'#ffd1ac',19,5.6);
    l.position.set(x,3.08,-1.4);scene.add(l);
  }
  const neon=kit.signFor('barberneon',{h:.37}); neon.position.set(-5.84,2.11,-3.71);
  const wet=kit.rain(1860,[20,7,7],{length:.12,opacity:.28});
  const steam=kit.mist(14,[14,.7,.6],{color:'#8ab6ce',size:2.6,k:.9,opacity:.16});
  steam.position.z=-.91;
  scene.add(street.done({cast:false}),kit.cables([-6.45,3.61,-1.4],[6.75,3.6,-1.4],5,{sag:.07}),
    kit.litter(17,3.4,40),neon,wet,steam);
  const things=[bicycle(M),stray(M),lovers(M)];
  const smudge=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;void main(){gl_FragColor=vec4(.01,.012,.018,.86*(1.-smoothstep(.02,.49,length(v))));}`});
  for (const [x,z,w,d] of [[-4.84,-.19,.78,.36],[-3.56,.19,.78,.36],[0,0,1.04,.36],
    [-.16,0,.4,.28],[.15,0,.37,.26],[3.93,.03,.83,.54],[4.47,.03,.83,.54]]) {
    const mark=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2),smudge);
    mark.position.set(x,.009,z); mark.renderOrder=3; scene.add(mark);
  }
  const coats=things.map((o,i)=>{
    o.position.x=(i-1)*4.2;
    scene.add(o);
    return coat(ctx,o,o.position.x);
  });
  const flags=new T.Group();
  flags.add(kit.card(.47,3,'#ffc789',3,[1,1.2,1]),kit.card(.23,2,'#75dafa',4,[-1,1.5,1]));
  scene.add(flags);
  const n=1050, cloud=new T.InstancedMesh(new T.SphereGeometry(1,7,5),new T.ShaderMaterial({
    uniforms:{reflection:dot.u.uEnv},vertexShader:`varying vec3 ray;
      void main(){vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
        ray=reflect(normalize(p.xyz-cameraPosition),normal);gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`varying vec3 ray; uniform samplerCube reflection;
      void main(){gl_FragColor=vec4(textureCube(reflection,ray).rgb*1.36+vec3(.055,.089,.119),1.);}`
  }),n);
  cloud.layers.set(2); cloud.frustumCulled=false; scene.add(cloud);
  const motes=Array.from({length:n},()=>[r()*tau,r(),r(),r()**4]), m=new T.Matrix4();
  const rim=new T.DirectionalLight(0x9adfee,1.36); rim.position.set(1,3,2); scene.add(rim);
  const light=new T.PointLight('#91f8ff',4.8,3.6); scene.add(light);
  const aim=V(),pos=V(), nozzle=A.dot.at.clone().add(V(0,.414,.19)), at=B.dot.at;
  const shots=[{scene:A.scene},{scene},{scene:B.scene}];
  let hiss=false;
  return { seconds:6, bloom:.26, flood:0, sets:[scene],
    update(u,dt) {
      this.flood=0;
      this.white=.38*(1-ramp(Math.min(Math.abs(u-.14),Math.abs(u-.848)),0,.032));
      dot.rotation.set(0,0,0); dot.floor=0; dot.visible=true;
      if(u<.14) {
        const k=ramp(u,0,.14); A.update?.(u*6,0);
        const squeeze=ramp(u,.063,.132);
        if(A.bulb) A.bulb.scale.x=1-.53*squeeze;
        dot.position.lerpVectors(A.dot.at,nozzle,squeeze); dot.scale=A.dot.size*(1-.72*squeeze);
        dot.between(A.dot.shape,'bead',squeeze);
        pos.copy(nozzle); pos.z+=.75; view(pos,nozzle,38,65,A,1-k);
        return shots[0];
      }
      if(u<.848) {
        if(!hiss){audio.play('splash');hiss=true;}
        const t=span(u,.14,.848), x=lerp(-6.94,7.06,t);
        const near=Math.exp(-.55*x*x), y=.76-.36*near+.66*ramp(x,1.24,3.74), radius=.63-.26*near+.62*ramp(x,1.28,3.58);
        dot.position.set(x,y,.23); dot.scale=.017;
        if(dot.shape!=='bead') dot.to('bead',0);
        flags.position.set(x,y,0); light.position.set(x,y+.39,.87);
        cloud.count=Math.round(n*(.76-.48*near));
        for(let i=0;i<cloud.count;i++){
          const p=motes[i], a=p[0]+5*t+p[1]*3, R=p[2]*radius, k=(.003+.017*p[3])*(1-.32*near);
          m.makeScale(k*(1+p[1]**2*1.65),k,k).setPosition(x+.48-1.98*p[1],
            y+Math.sin(a)*R+.15*Math.sin(4*p[1]+t*9),Math.cos(a)*R+.21);
          cloud.setMatrixAt(i,m);
        }
        cloud.instanceMatrix.needsUpdate=true;
        for(const w of coats) w.value=x-.43;
        wet.update(6*u); steam.update(6*u); neon.update(6*u,ctx.calm);
        const follow=clamp(x,-4.62,4.66);
        aim.set(follow+.06,y*.84+.046,.04);
        pos.set(follow-1.23+.68*near+1.48*ramp(x,1,4),y+.48,3.1-1.41*near+.73*ramp(x,1.25,3.7));
        view(pos,aim,43,68);
        return shots[1];
      }
      const k=ramp(u,.848,1); B.update?.(u*6,dt);
      dot.position.copy(at); const glide=1-ramp(u,.848,.921); dot.position.x-=.68*glide; dot.position.y+=glide;
      dot.scale=lerp(.34,B.dot.size,k); dot.between(RUN,B.dot.shape,ramp(u,.897,.995));
      dot.rotation.y=(B.dot.turn||0)*k;
      pos.copy(at); pos.z+=2.88; pos.y+=.92;
      view(pos,at,44,69,B,k);
      this.bloom=lerp(.26,B.bloom??.28,k);
      return shots[2];
    },
    dispose(){if(A.bulb) A.bulb.scale.x=1;neon.dispose?.();release(scene,ctx);}
  };
}
