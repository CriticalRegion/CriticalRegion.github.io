import { span, ease, lerp, rng } from '../engine/maths.js';
import { rehearse } from './rise.js';

const pi=Math.PI, tau=2*pi;
const ramp=(u,a,b)=>ease(span(u,a,b));
const falling={melt:.15,limbs:[
  [0,.29,0,.29,.05,.59,0,.18],
  [.05,.58,0,.16,.31,1.05,-.14,.039],
  [.356,1.22,-.17,.043,.356,1.22,-.17,.043],
  [-.236,.39,.193,.048,-.304,.54,.24,.023],
]};

// Wrung through the bars: a belly still above, four strings already below.
const sieve={melt:.07,limbs:[
  [-.05,.92,0,.24,.10,1.06,.03,.17],[.10,1.06,.03,.15,.22,1.42,-.05,.03],
  ...[[-.31,.10],[-.105,.02],[.105,.0],[.31,.14]].flatMap(([z,y])=>[[0,.86,z*.7,.12,.02,.60,z,.062],[.02,.60,z,.055,.0,y+.16,z*1.06,.024],[0,y+.10,z*1.07,.052,0,y+.07,z*1.07,.058]]),
],slabs:[[0,.86,0,.40,.10,.42,0,1]]};

function minted(T) {
  const c=document.createElement('canvas');c.width=c.height=256;
  const x=c.getContext('2d'),r=rng(300);
  x.fillStyle='#85602e';x.fillRect(0,0,256,256);
  x.translate(128,128);
  x.strokeStyle='#ffda7c';x.fillStyle='#ffda7c';
  for(const radius of [121,99,94,67]) {
    x.beginPath();x.arc(0,0,radius,0,tau);x.lineWidth=radius===121?9:3;x.stroke();
  }
  for(let i=0;i<60;i++){
    x.rotate(tau/60);x.fillRect(-2,-113,4,8);
    if(i%5===0)x.fillRect(-3,-88,6,15);
  }
  x.beginPath();x.arc(0,0,57,0,tau);x.fill();
  x.fillStyle='#60401b';x.beginPath();x.arc(16,-9,46,0,tau);x.fill();
  x.stroke(new Path2D('M0 -48L0 0L30 13'));x.fillStyle='#ffce69';x.fillRect(-5,-5,10,10);
  for(let i=0;i<8600;i++){
    x.fillStyle=i%2?'#40260038':'#fff9c137';x.fillRect(r()*256-128,r()*256-128,2,2);
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.0026,metalness:.64,roughness:.38,
    emissive:'#9c5216',emissiveMap:map,emissiveIntensity:.44});
}

export default async function drain(ctx,A,B) {
  const {THREE:T,kit,dot,app,audio,calm}=ctx;
  const scene=new T.Scene(), V=(...v)=>new T.Vector3(...v), r=rng(72);
  const rust=kit.mat('metal',{color:'#20292b',rust:.122,damp:.96,rough:.34,side:T.DoubleSide});
  const iron=kit.mat('metal',{color:'#87847b',rust:.25,damp:.91,rough:.26});
  scene.background=new T.Color('#020404');
  scene.environment=kit.ambient('#8a744f','#293935','#050c09',1.1);
  scene.fog=new T.FogExp2('#030909',.151);
  function ring(parent,radius,tube,y,mat) {
    const m=new T.Mesh(new T.TorusGeometry(radius,tube,8,72),mat);
    m.rotation.x=pi/2; m.position.y=y;parent.add(m);return m;
  }
  const throat=new T.Group();
  // The hall's dealer and all its furniture sit on the same rocking deck.
  const deck=A.deck || (A.demo?.object?.parent?.isGroup?A.demo.object.parent:null);
  const tilt=deck?.rotation.z||0, glow=dot.glow;
  const origin=A.dot.at, corner=A.drain?.isVector3?A.drain:origin.clone().add(V(1.52,.032,1.67));
  const low=corner.clone(), axis=V(0,0,1);
  throat.position.copy(corner);
  const hole=new T.Mesh(new T.CircleGeometry(.72,64),new T.MeshBasicMaterial({color:'#010202'}));
  hole.rotation.x=-pi/2;throat.add(hole);
  ring(throat,.74,.057,-.013,iron);
  ring(throat,.654,.028,.009,rust);
  for(let i=-4;i<=4;i++)throat.add(kit.box(.044,.051,2*Math.sqrt(.52-(i*.146)**2),rust,i*.146,.022,0));
  for(let i=0;i<12;i++) {
    const stud=new T.Mesh(new T.CylinderGeometry(.026,.029,.045,6),rust);
    stud.position.set(.74*Math.sin(i*tau/12),.038,.74*Math.cos(i*tau/12));
    throat.add(stud);
  }
  (deck||A.scene).add(throat);
  const shaft=new T.CylinderGeometry(1.61,1.61,18.9,80,1,true);
  const uv=shaft.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*4,uv.getY(i)*7);
  const tube=new T.Mesh(shaft,rust);tube.position.y=-6.45;scene.add(tube);
  const part=new T.Object3D();
  const bolts=new T.InstancedMesh(new T.CylinderGeometry(.039,.045,.132,6),iron,126);
  scene.add(bolts);
  for(let i=0;i<7;i++) {
    const y=1-i*2.48;
    ring(scene,1.557,.075,y,iron);
    ring(scene,1.584,.046,y-.162,rust);
    for(let j=0;j<18;j++) {
      const a=j*tau/18+i*.17;
      part.position.set(1.51*Math.sin(a),y,1.51*Math.cos(a));part.updateMatrix();
      bolts.setMatrixAt(i*18+j,part.matrix);
    }
  }
  const runs=new T.InstancedMesh(new T.CylinderGeometry(.001,.009,1,6),
    new T.MeshStandardMaterial({color:'#485d59',roughness:.14,metalness:.62}),104);
  const drops=new T.InstancedMesh(new T.SphereGeometry(.015,7,5),runs.material,104);
  scene.add(runs,drops);
  for(let i=0;i<104;i++){
    const a=r()*tau,rad=i%4?1.601:1.455;
    part.position.set(rad*Math.cos(a),-r()*13,rad*Math.sin(a));
    part.scale.y=.23+r()*2.4;part.updateMatrix();runs.setMatrixAt(i,part.matrix);
    part.position.y-=part.scale.y*.5;part.scale.y=1.53;part.updateMatrix();drops.setMatrixAt(i,part.matrix);
  }
  const cage=new T.Group();scene.add(cage);
  cage.position.set(-1.42,-15.4,0);
  const rim=ring(cage,1.417,.071,0,iron);rim.position.x=1.42;
  const bent=[];
  for(let i=-7;i<=7;i++) {
    const z=i*.18,w=Math.sqrt(2-z*z);
    if(i>=-1 && i<=2) {
      const bar=kit.box(w*(1.34+r()*.43),.063,.04,iron,1.42-w,0,z);
      bar.geometry.translate(w*.76,0,0);bent.push(bar);cage.add(bar);
    } else cage.add(kit.box(w*2,.063,.04,iron,1.42,0,z));
  }
  for(const x of [-.63,.63])cage.add(kit.box(.097,.112,2.45,rust,1.42+x,-.05,0));
  const coinMat=minted(T), milled=kit.mat('metal',{color:'#e9ac49',rust:.09,rough:.3,metal:.63});
  const coins=new T.InstancedMesh(new T.CylinderGeometry(.129,.129,.022,48),[milled,coinMat,coinMat],44);
  // One coin stays in focus. The teeth and rolled lip must survive the edge-on shot.
  const penny=new T.Group();scene.add(penny);
  penny.add(new T.Mesh(new T.CylinderGeometry(.165,.165,.028,88),[milled,coinMat,coinMat]));
  for(const h of [-.014,.014])ring(penny,.161,.004,h,milled);
  const teeth=new T.InstancedMesh(new T.BoxGeometry(.004,.023,.004),milled,104);
  for(let j=0;j<teeth.count;j++){
    const a=j*tau/teeth.count;
    part.position.set(.165*Math.cos(a),0,.165*Math.sin(a));
    part.rotation.set(0,-a,0);part.updateMatrix();teeth.setMatrixAt(j,part.matrix);
  }
  penny.add(teeth);
  coins.frustumCulled=false;
  const paths=Array.from({length:coins.count},()=>[r()*tau,r(),r(),r()]);
  const source=new T.PointLight('#ffb258',13,6), bounce=new T.PointLight('#85d0c6',10,6);
  scene.add(source,bounce,kit.card(.82,34,'#dbf6ff',2.4,[1.3,-10,0],[0,-10,0]),
    kit.card(.17,34,'#ffc057',2,[1.21,-10,.82],[0,-10,0]),
    kit.card(.25,34,'#d4faff',4,[-1.33,-10,-.1],[0,-10,0]),
    kit.card(.46,34,'#93dcea',1.37,[.18,-10,-1.44],[0,-10,0]));
  const pos=V(),look=V(),view={pos,look};
  function frame(a,p,l,k,f,pf) {
    pos.lerpVectors(a.pos,p,k); look.lerpVectors(a.look,l,k);
    view.fov=lerp(a.fov,f,k);
    view.phoneFov=lerp(a.phoneFov||Math.min(a.fov*1.45,80),pf,k);
    app.view(null,view);
  }
  // Below the grate is the real room, seen live from where its ceiling is broken. The pipe and the lab share one set of
  // coordinates (lab = pipe + shift), so the camera can fall from one into the other without a cut.
  const GRATE=-15.4, shift=V(B.dot.at.x,4.36-GRATE,B.dot.at.z), peek=new T.PerspectiveCamera(), size=app.renderer.getDrawingBufferSize(new T.Vector2());
  const below=new T.WebGLRenderTarget(size.x*.7|0,size.y*.7|0,{type:T.HalfFloatType});
  const hatch=new T.Mesh(new T.CircleGeometry(1.7,64),new T.ShaderMaterial({depthWrite:false,uniforms:{lab:{value:below.texture},size:{value:size},k:{value:0}},
    vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D lab;uniform vec2 size;uniform float k;void main(){gl_FragColor=vec4(texture2D(lab,gl_FragCoord.xy/size).rgb*k,1.);}'}));
  hatch.rotation.x=-pi/2;hatch.position.y=-15.86;hatch.renderOrder=-5;scene.add(hatch);
  const up=new T.PointLight('#ffd9a4',0,7), sick=new T.PointLight('#b8d84a',0,5);up.position.set(-.8,-17.3,.3);sick.position.set(.9,-16.3,-.6);scene.add(up,sick);
  function window3d() {
    const c=ctx.camera,r=app.renderer,was=r.getRenderTarget();
    peek.copy(c,false);peek.position.add(shift);peek.near=Math.max(.05,peek.position.y-3.7);peek.layers.mask=c.layers.mask;peek.updateProjectionMatrix();peek.updateMatrixWorld(true);
    for(const m of kit.mirrors)m.visible=false;
    hatch.visible=false;r.setRenderTarget(below);r.clear();r.render(B.scene,peek);r.setRenderTarget(was);hatch.visible=true;
    for(const m of kit.mirrors)m.visible=true;
  }
  // what the water throws back
  const wet=new T.MeshPhysicalMaterial({color:'#dfe9e4',roughness:.08,metalness:.6,envMapIntensity:3,emissive:'#8fa39c',emissiveIntensity:.55});
  const crown=new T.InstancedMesh(new T.SphereGeometry(.02,10,8),wet,70);crown.frustumCulled=false;crown.visible=false;B.scene.add(crown);
  const spray=Array.from({length:70},()=>[r()*tau,.5+r()*1.5,1.6+r()*2.6,.35+r()*1.1]);
  const near=corner.clone().add(V(.04,1.42,.69));
  const end=B.dot.at.clone().add(V(-.95,.82,3.05)), target=V(), high=V();
  // free fall from the bars to the water, in the lab's own height
  const drop=u=>B.dot.at.y+3.68*(1-span(u,.605,.775)**1.7);
  const rest=B.reachAt?.(0);
  let previous=0;
  const chimes=[.071,.1,.132,.169,.212,.265,.328,.412,.525,.663];
  await rehearse(ctx,scene);await rehearse(ctx,B.scene,[]);await rehearse(ctx,A.scene);
  return {
    seconds:6.95, black:0, exposure:1.6,
    update(u,dt,t) {
      if(app.frozen==null) {
        for(const at of chimes) if(previous<at && u>=at)audio.play('coin',{k:1-at,pan:Math.cos(at*39)*.8});
        if(previous<.566 && u>=.566)audio.play('rip',{k:.35});
        if(previous<.60 && u>=.60)audio.bed('none');
        if(previous<.772 && u>=.772)audio.play('splash',{k:.8});
        if(previous<.86 && u>=.86)audio.play('clink',{k:.23});
      }
      previous=u;
      this.black=Math.max(ramp(u,.207,.22)-ramp(u,.22,.25),0);
      this.exposure=lerp(A.exposure??1.7,B.exposure??1.7,ramp(u,.188,.64));
      this.bloom=lerp(A.bloom??.28,B.bloom??.28,ramp(u,.188,.64));
      throat.visible=u>0 && u<.22;
      dot.glow=lerp(glow,.022,ramp(u,.18,.29))-.014*ramp(u,.8,1);
      if(deck)deck.rotation.z=tilt;
      if(u<.22) {
        A.update?.(t,dt);
        const k=ramp(u,0,.185), roll=ramp(u,.018,.177), angle=deck?lerp(tilt,-.31,k):0;
        if(deck)deck.rotation.z=angle;
        low.copy(corner).applyAxisAngle(axis,angle);
        near.copy(low);near.y+=1.89-1.42*ramp(u,.168,.222);near.z+=.71-.63*ramp(u,.158,.216);
        throat.scale.setScalar(ramp(u,0,.055));
        frame(A.camera,near,low,k,53,78);
        if(!calm)ctx.camera.rotateZ(-.24*k);
        dot.position.lerpVectors(origin,corner,roll);
        dot.position.y-=.68*ramp(u,.19,.222);
        dot.position.applyAxisAngle(axis,angle*roll);
        dot.rotation.set(0,(A.dot.turn||0)+roll*5,angle,'ZXY');
        dot.between(A.dot.shape||'drop',falling,ramp(u,.023,.161));
        dot.scale=lerp(A.dot.size??A.plan.size,.48,roll);
        dot.floor=lerp(A.dot.floor||0,0,roll);
        dot.look(roll?low:A.dot.look||null);
        for(let i=0;i<paths.length;i++){
          const [a,h,w,s]=paths[i], f=span(u,.025*h,.12+s*.11);
          const d=(1-f)*(1.44+w*2.1);
          part.position.set(corner.x-d,corner.y+.021+.058*Math.cos(d*3),corner.z+d*Math.sin(a)*.74).applyAxisAngle(axis,angle);
          part.rotation.set(a+f*26,.74,pi*.5+angle,'ZXY');
          part.scale.setScalar(.56*ramp(u,0,.043)*(1-ramp(f,.83,1)));
          part.updateMatrix();coins.setMatrixAt(i,part.matrix);
        }
        coins.instanceMatrix.needsUpdate=true;
      } else if(u<.655) {
        // down the pipe, a pause at the grate, and through it
        const k=span(u,.22,.555), v=1-(1-span(u,.22,.62))**1.53, squeeze=ramp(u,.535,.585);
        const y=u>.605?drop(u)-shift.y:lerp(-1.24,-14.72,1-(1-k)**1.18)-1.23*ramp(u,.55,.625);
        const a=v*13.4, radius=.745*(1-ramp(u,.40,.53));
        dot.between(falling,sieve,squeeze);if(u>.600)dot.between(sieve,falling,ramp(u,.600,.665));
        dot.floor=0;
        const ride=ramp(u,.285,.37)-ramp(u,.43,.51), dive=ramp(u,.46,.535);
        dot.position.set(lerp(Math.sin(a)*radius,-.45,ride),y,lerp(Math.cos(a)*radius,.245,ride));
        dot.rotation.set(0,(a+1.8)*(1-dive),.29*Math.sin(a)*(1-dive),'XYZ');
        dot.look(null);dot.scale=lerp(lerp(1.12,.881,ride),.86,dive);
        penny.visible=u<.5;
        penny.position.set(.248+.094*Math.sin(a*1.42),y+.125,-.45);
        penny.rotation.set(pi*.5,.21*Math.cos(a*2),0,'YXZ');penny.rotateY(32*v);
        pos.set(lerp(.17,1.26,ride),y+lerp(2.75,.44,ride),lerp(.63+.27*Math.sin(v*8),-.153,ride));
        look.copy(dot.position);look.y+=.22;
        look.x=lerp(look.x,-.23,ride);look.y+=.148*ride;look.z=lerp(look.z,-.126,ride);
        // over the top of it, straight down at the room that is not on the map
        high.set(-.12,lerp(-12.3,GRATE,span(u,.52,.655)**1.5),.62-.22*ramp(u,.56,.655));pos.lerp(high,dive);
        look.lerp(target.set(.02,-21,-.42),dive);
        view.fov=lerp(68+7*ride,62,dive);view.phoneFov=lerp(91+18*ride,84,dive);app.view(null,view);
        if(!calm)ctx.camera.rotateZ((-.2*Math.cos(a)*(1-ride)-.119*ride)*(1-dive));
        source.position.set(.87,y+1.39,-.49);bounce.position.set(-.89,y-.87,-.24);source.intensity=13*(1-.6*dive);bounce.intensity=10*(1-.5*dive);
        const glow=ramp(u,.36,.54);up.intensity=15*glow;sick.intensity=12*glow;hatch.material.uniforms.k.value=glow*1.25;
        for(let j=0;j<bent.length;j++) {
          const peel=ramp(u,.55+j*.006,.60+j*.005);
          bent[j].rotation.z=-peel*(.62+.21*j);bent[j].rotation.y=(1.5-j)*.24*peel;
        }
        for(let i=0;i<paths.length;i++) {
          const [angle,h,w,s]=paths[i], b=angle+v*(17+s*13), rad=.66+w*.76;
          const lag=i%4===0?1.19*Math.sin(b*.48)-.21:0, py=y+(i%4===0?lag:h*6-4.85-k*k*5);
          part.position.set(Math.cos(b)*rad,py<GRATE?Math.max(py,GRATE+.05):py,Math.sin(b)*rad);
          part.rotation.set(a*s+angle,a*2,b);
          const close=part.position.distanceTo(pos);
          part.scale.setScalar((.53+s*.58)*ramp(close,.35,.79));
          part.updateMatrix();coins.setMatrixAt(i,part.matrix);
        }
        coins.instanceMatrix.needsUpdate=true;
        if(u>.36){B.arrival?.(.45,-1);B.update?.(t,dt);scene.updateMatrixWorld(true);ctx.camera.updateMatrixWorld(true);window3d();}
      } else {
        // out through the ceiling of the lab, with the last of the coins
        const at=B.dot.at, y=drop(u), hit=span(u,.775,.90), land=ramp(u,.775,.845);
        B.arrival?.(lerp(.45,1,ramp(u,.83,.91)),u<.775?-1:span(u,.775,.97));B.update?.(t,dt);
        const swing=ramp(u,.66,.80), home=ramp(u,.835,1);
        high.set(at.x-.12,lerp(4.36,2.5,ramp(u,.655,.75)),at.z+.40);pos.lerpVectors(high,end,swing);
        look.set(at.x+.02,lerp(-1.2,y,ramp(u,.64,.70)),at.z-.42);look.lerp(target.set(at.x-.85,.98,at.z-1.7),ramp(u,.71,.83));
        pos.lerp(B.camera.pos,home);look.lerp(B.camera.look,home);
        view.fov=lerp(62,B.camera.fov,swing);view.phoneFov=lerp(84,B.camera.phoneFov||78,swing);app.view(null,view);
        dot.position.copy(at);dot.position.y=y;
        if(land<=0)dot.between(sieve,falling,ramp(u,.600,.665));
        else if(!B.reachAt)dot.between(u<.85?falling:'puddle',u<.85?'puddle':B.dot.shape||'puddle',u<.85?land:ramp(u,.85,.985));
        else if(land<1)dot.between(falling,rest,land);
        else dot.to(B.reachAt(ramp(u,.845,.985)),0);
        dot.scale=lerp(.86,B.dot.size,ramp(u,.775,.90));
        dot.rotation.set(0,B.dot.turn||0,0,'XYZ');
        dot.floor=B.dot.floor||0;dot.look(B.dot.look);
        for(let i=0;i<paths.length;i++) {
          const [angle,h,w,s]=paths[i], d=.32+w*1.25, late=.02+h*.12, f=span(u,.612+late,.765+late);
          part.position.set(at.x+Math.cos(angle)*d*(.75+.35*f),lerp(4.3,.02,f*f),at.z+Math.sin(angle)*d*(.75+.35*f));
          part.rotation.set(angle+f*(9+s*13),angle*2,f*(7+w*9));
          part.scale.setScalar(f<=0||f>=1?0:(.62+s*.5)*ramp(part.position.distanceTo(pos),.45,1.0));part.updateMatrix();coins.setMatrixAt(i,part.matrix);
        }
        coins.instanceMatrix.needsUpdate=true;
        crown.visible=hit>0&&hit<1;
        if(crown.visible){const q=hit*.95;for(let i=0;i<spray.length;i++){const [a,v,rise,s]=spray[i];part.position.set(at.x+Math.cos(a)*(.16+v*q*.8),at.y+rise*q*1.15-4.9*q*q,at.z+Math.sin(a)*(.16+v*q*.8));part.rotation.set(0,0,0);part.scale.setScalar(part.position.y<at.y?0:s*.42*(1.4-hit));part.updateMatrix();crown.setMatrixAt(i,part.matrix);}crown.instanceMatrix.needsUpdate=true;}
      }
      const next=u<.22?A.scene:u<.655?scene:B.scene;
      if(coins.parent!==next)next.add(coins);
      coins.visible=u>0&&u<.92;
      return {scene:next};
    },
    dispose() {
      if(deck)deck.rotation.z=tilt;
      coins.removeFromParent();coins.dispose();coins.geometry.dispose();
      coinMat.map.dispose();coinMat.dispose();teeth.dispose();bolts.dispose();drops.dispose();runs.dispose();runs.material.dispose();
      below.dispose();hatch.material.dispose();crown.removeFromParent();crown.geometry.dispose();crown.dispose();wet.dispose();
      throat.removeFromParent();hole.material.dispose();
      for(const g of [scene,throat])g.traverse(o=>{
        if(o!==dot.mesh)o.geometry?.dispose();
        if(o.name==='card')o.material.dispose();
      });
      scene.environment.dispose();
    },
  };
}
