import { span, ease, lerp, rng, bump } from '../engine/maths.js';
import { track, shudder } from '../engine/motion.js';
import { shot } from '../places/platform.js';

const pi=Math.PI, tau=2*pi;
const ramp=(u,a,b)=>ease(span(u,a,b));
const ball={melt:.12,limbs:[[0,.5,0,.5,0,.5,0,.5],[0,.5,0,.4,0,.6,0,.4]]};
/** Wrung through the bars (their plane is at .5): what is left above, four streams between the bars, and what has gathered below. k: how much has gone through. */
function wring(k) {
  const a=Math.pow(Math.max(0,1-k),.42), b=Math.pow(k,.40), rb=.012+.46*b, yb=lerp(.60,-.12,Math.pow(k,.75)), h=.27*a+.004, run=Math.sin(Math.PI*Math.min(1,k*1.02))**.6, limbs=[[0,yb,0,rb,0,yb,0,rb]];
  for(const [z,d] of [[-.27,.05],[-.09,0],[.09,.02],[.27,.07]]) {
    const q=(.018+.082*run)*(k>.9?Math.max(0,(1-k)*10):1), from=.53+h*.7*a, foot=Math.min(from-.02,yb+rb*.55+d*(1-k));
    limbs.push([z*.12,from,z*.8*Math.max(a,.3),q*1.3,0,.5,z,q],[0,.5,z,q,0,foot,z*lerp(1,.55,k),q*.8]);
  }
  return {melt:.13,limbs,slabs:[[0,.53+h,0,.56*a+.004,h,.50*a+.004,0,1]]};
}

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
  let tilt=0, glow=0, begun=false;                                             // read when it starts: this may be built long before
  const origin=A.dot.at, corner=A.drain?.isVector3?A.drain:origin.clone().add(V(1.52,.032,1.67));
  const axis=V(0,0,1), MOUTH=-4.4;                                             // how high the hall floor is in the pipe's own measure
  // Through the hole you look into the real pipe. It is drawn after the floor and pushed infinitely deep, so whatever goes down it stays in sight.
  const size=app.renderer.getDrawingBufferSize(new T.Vector2());
  const below=new T.WebGLRenderTarget(size.x*.7|0,size.y*.7|0,{type:T.HalfFloatType});
  const hole=new T.Mesh(new T.CircleGeometry(.72,64),new T.ShaderMaterial({depthFunc:T.AlwaysDepth,uniforms:{pipe:{value:below.texture},size:{value:size}},
    vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D pipe;uniform vec2 size;void main(){gl_FragColor=vec4(texture2D(pipe,gl_FragCoord.xy/size).rgb,1.);gl_FragDepth=1.;}'}));
  hole.rotation.x=-pi/2;hole.position.y=.004;hole.renderOrder=1;throat.add(hole);
  const lid=new T.Group();lid.position.z=-.665;throat.add(lid);                // the grating is hinged at the back: it drops open under the weight
  ring(throat,.74,.057,-.013,iron);
  ring(lid,.654,.028,.009,rust).position.z=.665;
  for(let i=-4;i<=4;i++)lid.add(kit.box(.044,.051,2*Math.sqrt(.44-(i*.146)**2),rust,i*.146,.022,.665));
  for(let i=0;i<12;i++) {
    const stud=new T.Mesh(new T.CylinderGeometry(.026,.029,.045,6),rust);
    stud.position.set(.74*Math.sin(i*tau/12),.038,.74*Math.cos(i*tau/12));
    throat.add(stud);
  }
  throat.traverse(o=>{if(o.isMesh&&o!==hole)o.renderOrder=2;});
  throat.visible=false;A.scene.add(throat);
  const shaft=new T.CylinderGeometry(1.61,1.61,MOUTH+15.9,80,1,true);
  const uv=shaft.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*4,uv.getY(i)*4.2);
  const tube=new T.Mesh(shaft,rust);tube.position.y=(MOUTH-15.9)/2;scene.add(tube);
  const part=new T.Object3D();
  const bolts=new T.InstancedMesh(new T.CylinderGeometry(.039,.045,.132,6),iron,90);
  scene.add(bolts);
  for(let i=0;i<5;i++) {
    const y=MOUTH-.95-i*2.2;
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
    part.position.set(rad*Math.cos(a),MOUTH-1.2-r()*8.4,rad*Math.sin(a));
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
  coins.frustumCulled=false;coins.renderOrder=2;
  // One coin too small to see in each scene, so that every scene has its coins ready before they arrive.
  const seeds=[A.scene,B.scene].map(s=>{const m=new T.InstancedMesh(coins.geometry,coins.material,1);m.setMatrixAt(0,new T.Matrix4().makeScale(0,0,0));m.frustumCulled=false;s.add(m);return m;});
  scene.add(coins);
  const paths=Array.from({length:coins.count},()=>[r()*tau,r(),r(),r()]);
  const source=new T.PointLight('#ffb258',13,6), bounce=new T.PointLight('#85d0c6',10,6);
  scene.add(source,bounce,kit.card(.82,34,'#dbf6ff',2.4,[1.3,-10,0],[0,-10,0]),
    kit.card(.17,34,'#ffc057',2,[1.21,-10,.82],[0,-10,0]),
    kit.card(.25,34,'#d4faff',4,[-1.33,-10,-.1],[0,-10,0]),
    kit.card(.46,34,'#93dcea',1.37,[.18,-10,-1.44],[0,-10,0]));
  const pos=V(),look=V(),view={pos,look},sky=V();
  // Below the grate is the real room, seen live from where its ceiling is broken. The pipe and the lab share one set of
  // coordinates (lab = pipe + shift), so the camera can fall from one into the other without a cut.
  const GRATE=-15.4, shift=V(B.dot.at.x,4.36-GRATE,B.dot.at.z), peek=new T.PerspectiveCamera(), pipeOf=new T.Matrix4(), rigOf=new T.Matrix4();
  const hatch=new T.Mesh(new T.CircleGeometry(1.7,64),new T.ShaderMaterial({depthWrite:false,uniforms:{lab:{value:below.texture},size:{value:size},k:{value:0}},
    vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D lab;uniform vec2 size;uniform float k;void main(){gl_FragColor=vec4(texture2D(lab,gl_FragCoord.xy/size).rgb*k,1.);}'}));
  hatch.rotation.x=-pi/2;hatch.position.y=-15.86;hatch.renderOrder=-5;scene.add(hatch);
  const up=new T.PointLight('#ffd9a4',0,7), sick=new T.PointLight('#b8d84a',0,5);up.position.set(-.8,-17.3,.3);sick.position.set(.9,-16.3,-.6);scene.add(up,sick);
  function through(set,own) {                                                  // draw another place as this lens would see it
    const c=ctx.camera,r=app.renderer,was=r.getRenderTarget(),mirrors=set===B.scene;
    r.getDrawingBufferSize(size);if((size.x*.7|0)!==below.width||(size.y*.7|0)!==below.height)below.setSize(size.x*.7|0,size.y*.7|0);
    peek.copy(c,false);peek.layers.mask=c.layers.mask;
    if(own){c.updateMatrixWorld(true);pipeOf.copy(own).invert().multiply(c.matrixWorld).decompose(peek.position,peek.quaternion,peek.scale);peek.near=.05;}
    else{peek.position.add(shift);peek.near=Math.max(.05,peek.position.y-3.7);}
    peek.updateProjectionMatrix();peek.updateMatrixWorld(true);
    if(mirrors)for(const m of kit.mirrors)m.visible=false;
    hatch.visible=false;r.setRenderTarget(below);r.clear();r.render(set,peek);r.setRenderTarget(was);
    if(mirrors)for(const m of kit.mirrors)m.visible=true;
  }
  // what the water throws back
  const wet=new T.MeshPhysicalMaterial({color:'#dfe9e4',roughness:.08,metalness:.6,envMapIntensity:3,emissive:'#8fa39c',emissiveIntensity:.55});
  const crown=new T.InstancedMesh(new T.SphereGeometry(.02,10,8),wet,70);crown.frustumCulled=false;crown.visible=false;B.scene.add(crown);
  const spray=Array.from({length:70},()=>[r()*tau,.5+r()*1.5,1.6+r()*2.6,.35+r()*1.1]);
  /* One idea: Dot goes down the plughole. The hall tips, and it runs round the rim with the money, down the pipe as one long tongue,
     is wrung through the bars at the bottom, and drops into the room that is not on the map.
     Everything from the floor of the hall to the bars is worked out in the pipe's own measure, so the lens and the metal pass through the floor without a cut. */
  const IN=.232, BARS=.522, GO=.585, OUT=.662, LAND=.712, at=B.dot.at;
  const dx=origin.x-corner.x, dz=origin.z-corner.z, th0=Math.atan2(dz,dx), rh0=Math.hypot(dx,dz);
  const turn=track([[-.05,0],[0,0,3],[.06,.45],[.12,1.75],[.17,3.7],[.21,5.7],[.26,7.8],[.36,12],[.46,16],[BARS,17.7],[.60,17.9]]);
  const wide=track([[-.05,rh0],[0,rh0],[.05,rh0*.86],[.11,.86],[.165,.50],[.215,.46],[.265,.80],[.32,.98],[.44,.98],[.495,.42],[BARS,.06],[.60,0]]);
  const deep=track([[-.05,MOUTH+.2],[0,MOUTH+.2],[.14,MOUTH+.2,-1],[.175,MOUTH-.75],[IN,-7.05],[.30,-8.9],[.40,-11.5],[.48,-13.7],[BARS-.006,GRATE+.32,-50],[.60,GRATE+.3]],{free:true});
  const long=track([[0,.35],[.07,.9],[.15,1.75],[.24,2.3],[.44,2.5],[.495,1.5],[BARS,.35],[.6,.3]]);
  const spot=(u,v)=>{const a=th0+turn(u),q=wide(u);return v.set(Math.cos(a)*q,deep(u),Math.sin(a)*q);};
  // Warm windows that only Dot sees, for the walk across a dark hall.
  const gleam=new T.Group();gleam.add(kit.card(1.1,2.4,'#fff0d2',3,[-2.1,1.9,1.5],[0,0,0]),kit.card(.26,3,'#ffb760',4.5,[2.1,1.2,.9],[0,0,0]),kit.card(2.6,.3,'#d9f0ff',3,[.2,2.5,-1.3],[0,0,0]));A.scene.add(gleam);
  // What it mirrors while it is already in the pipe but still drawn with the hall: the pipe.
  const skin=new T.CylinderGeometry(1.55,1.55,6,56,1,true), tint=[];for(let i=0;i<skin.attributes.position.count;i++){const j=i%57,w=.5+.5*Math.sin(j*.45+Math.sin(j*.9));tint.push(...(j%19===3?[2.6,1.5,.5]:j%19===12?[1.1,1.8,2.0]:[.006+.03*w*w,.02+.13*w*w,.025+.16*w*w]));}skin.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  const murk=new T.Mesh(skin,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false}));murk.layers.set(1);A.scene.add(murk);
  // The glow of the hall, high above it all the way down: what the metal mirrors when you look at it from over its shoulder.
  const glowing=new T.Group();glowing.add(kit.card(2.3,2.3,'#c78a45',.42,[0,2.7,0],[0,0,.01]),kit.card(.5,1.7,'#ffe2b0',2.2,[-.75,2.4,.2],[0,0,0]),kit.card(1.5,.22,'#9fe6ea',1.9,[.35,2.3,-.75],[0,0,0]));scene.add(glowing);
  const N=13, bead=Array.from({length:N},()=>V()), mean=V(), head=V(), a0=V(), b0=V();
  /** Lay the body back along the way it has just come: a fat head, a full belly, and a tail that runs out to nothing. */
  function stretch(u) {
    const L=long(u); let run=0,j=1,w=u; spot(u,head); bead[0].copy(head); a0.copy(head); mean.copy(head);
    while(j<N&&w>-.05){ w-=.0016; spot(w,b0); const d=a0.distanceTo(b0); while(j<N&&run+d>=L*j/(N-1)&&d>1e-6){ bead[j].lerpVectors(a0,b0,(L*j/(N-1)-run)/d); mean.add(bead[j]); j++; } run+=d; a0.copy(b0); }
    for(;j<N;j++){ bead[j].copy(bead[j-1]); mean.add(bead[j]); }
    mean.divideScalar(N);
  }
  function tongue(u,t,where,size) {
    const limbs=[], thick=f=>(f<.3?lerp(.25,.31,ease(f/.3)):lerp(.31,.035,((f-.3)/.7)**.9))*(1+.13*Math.sin(f*10-t*13)*bump(f))*lerp(1.34,1.05,ramp(u,.11,.175));
    for(let i=0;i<N-1;i++){ const p=bead[i],q=bead[i+1],f=i/(N-1),g=(i+1)/(N-1);
      limbs.push([(p.x-where.x)/size,(p.y-where.y)/size,(p.z-where.z)/size,thick(f)/size,(q.x-where.x)/size,(q.y-where.y)/size,(q.z-where.z)/size,thick(g)/size]); }
    return {melt:.12/size,limbs};
  }
  // the lens, in the pipe's measure down to the bars, and in the lab's below them
  const lens=track([[.0,[.55,MOUTH+2.5,1.6]],[.11,[.34,MOUTH+2.05,1.12]],[.17,[.34,MOUTH+1.75,.80]],[.20,[.38,MOUTH+1.0,.52]],[IN,[.33,MOUTH-.02,.34]],[.275,[.10,-5.65,.34]],[.34,[-.34,-7.0,.42]],[.44,[.10,-9.75,.62]],[.50,[.56,-12.0,.82]],[BARS+.018,[.72,GRATE+1.85,.95]],[.585,[.42,GRATE+1.75,.98]],[.63,[.05,GRATE+1.0,.52]],[OUT,[-.02,GRATE-.02,.36]]]);
  const under=track([[.63,[.05,5.36,.52]],[OUT,[-.02,4.34,.36]],[.70,[-.42,3.1,1.35]],[.755,[-1.0,1.55,3.1]],[.86,[-1.2,1.35,4.4]]]);
  const fallen=u=>3.06*Math.min(1,span(u,GO,LAND))**1.85;                       // from the bars to the water
  const rest=B.reachAt?.(0), from={}, to={}, M=new T.Matrix4(), low=V(), target=V(), q0=V(), kick=V();
  let previous=0;
  const once=(u,when)=>app.frozen==null&&previous<when&&u>=when;
  const chimes=[.071,.1,.132,.169,.212,.265,.328,.412,.50,.60];
  function place(i,u,y,v,world) {                                              // the money: rolls in, goes over the edge, whirls down with it
    const [angle,h,w,s]=paths[i], f=span(u,.012*h,.115+s*.10), m=ramp(u,.115+s*.09,.20+s*.09), slow=f*f*(1.6-.6*f);
    const ring0=lerp(1.25+w*2.3,.46,slow), ring1=.62+w*.78, rho=lerp(ring0,ring1,m), b=angle+2.3*slow+v*(15+s*12);
    const lag=i%4===0?1.19*Math.sin(b*.48)-.21:0, py=lerp(MOUTH+.075,y+(i%4===0?lag:h*6-4.85-span(u,.22,.555)**2*5),m);
    part.position.set(Math.cos(b)*rho,py<GRATE+.05?GRATE+.05+.03*(i%5):py,Math.sin(b)*rho);
    const flat=py<GRATE+.05?1:0;
    if(m<.5){part.rotation.set(0,-b,0);part.rotateX(pi/2*0);part.rotateZ(0);part.rotation.set(pi/2,0,b,'YXZ');part.rotateY(-slow*(9+w*16));}
    else part.rotation.set(flat?s*.2:angle+v*13*s,v*26,flat?h*.2:b,'XYZ');
    const close=q0.copy(part.position).distanceTo(eye);
    part.scale.setScalar(lerp(.62,.55+s*.55,m)*ramp(u,0,.035)*ramp(close,.35,.8));part.updateMatrix();
    if(world)part.matrix.premultiply(world);
    coins.setMatrixAt(i,part.matrix);
  }
  const eye=V();
  function aim(roll=0) {                                                       // like app.view, but the deck may be leaning
    app.view(null,view);const c=ctx.camera;c.up.copy(sky);c.lookAt(look);c.up.set(0,1,0);if(roll&&!calm)c.rotateZ(roll);c.updateMatrixWorld(true);
  }
  return {
    seconds:6.9, black:0, blur:0, exposure:A.exposure??1.6, bloom:A.bloom??.28, sets:[scene,B.scene],
    update(u,dt,t) {
      if(!begun){begun=true;tilt=deck?.rotation.z||0;glow=dot.glow;}
      if(app.frozen==null) {
        for(const c of chimes) if(once(u,c))audio.play('coin',{k:1-c,pan:Math.cos(c*39)*.8});
        if(once(u,.15))audio.play('clink',{k:.6});
        if(once(u,BARS))audio.play('clink',{k:.9});
        if(once(u,.548))audio.play('rip',{k:.35});
        if(once(u,.60))audio.bed('none');
        if(once(u,LAND))audio.play('splash',{k:.8});
      }
      this.exposure=lerp(A.exposure??1.7,B.exposure??1.7,ramp(u,.188,.64));
      this.bloom=lerp(A.bloom??.28,B.bloom??.28,ramp(u,.188,.64));
      this.blur=calm?0:.30*ramp(u,.24,.29)*(1-ramp(u,.45,.51))+.25*bump(span(u,.62,.72));
      dot.glow=lerp(glow,.022,ramp(u,.10,.24))-.014*ramp(u,.8,1);
      const next=u<IN?A.scene:u<OUT?scene:B.scene, v=1-(1-span(u,.19,.60))**1.4;
      if(coins.parent!==next)next.add(coins);
      coins.visible=u>0&&u<.92;
      shot(ctx,A,from);shot(ctx,B,to);

      if(u<OUT) {
        // where the deck leans to, and the pipe with it
        const lean=deck?lerp(tilt,-.31,ramp(u,0,.17)):0;
        if(u<IN){ A.update?.(t,dt); if(deck)deck.rotation.z=lean; low.copy(corner).applyAxisAngle(axis,lean); }
        const open=ramp(u,.135,.165), swingy=u>.165?Math.exp(-(u-.165)*46)*Math.sin((u-.165)*190)*.22:0;
        lid.rotation.x=2.25*open+swingy;
        if(u<IN){ if(throat.parent!==A.scene)A.scene.add(throat); throat.position.copy(low); throat.rotation.z=lean; throat.scale.setScalar(Math.max(.001,ramp(u,0,.05))); hole.visible=true; }
        else { if(throat.parent!==scene)scene.add(throat); throat.position.set(0,MOUTH,0); throat.rotation.z=0; throat.scale.setScalar(1); hole.visible=false; }
        throat.visible=u>0&&u<.30;
        M.makeRotationZ(lean).setPosition(low.x,low.y,low.z).multiply(rigOf.makeTranslation(0,-MOUTH,0));

        // the body
        stretch(u);
        const k=ramp(u,.012,.095), flat=ramp(u,BARS-.03,BARS+.006), squeeze=span(u,BARS+.012,GO)**1.25, free=ramp(u,GO,.612), size=lerp(lerp(A.dot.size??A.plan.size,1,k),.94,free), where=a0;
        const y=u<GO?GRATE-.5:GRATE-.62-.5*size-fallen(u);
        where.copy(head);where.y-=.5*size;
        if(k<1){q0.set(dx,origin.y-corner.y+MOUTH,dz);where.lerpVectors(q0,where,k);}
        if(flat>0){q0.set(-.02,y,0);where.lerp(q0,flat);}
        const body=u<BARS+.01?tongue(u,t,where,size):null;
        if(k<1)dot.between(A.dot.shape||'drop',body,k); else if(flat<1)dot.between(body,wring(0),flat); else if(u<GO)dot.to(wring(squeeze),0); else dot.between(wring(1),ball,free);
        dot.scale=size; dot.look(u===0?A.dot.look||null:null);
        dot.ripple=lerp(.15,.2,k); dot.tail=k<=0?1:u<GO+.02?0:1; dot.flow=k<=0?1:u<BARS-.01?.3:u<GO?.7:1;
        dot.floor=u<.14?lerp(A.dot.floor||0,(MOUTH-where.y)/size,k):-3;
        dot.position.copy(where); dot.rotation.set(0,(A.dot.turn||0)*(1-k),u<IN?lean:0,'XYZ');
        if(u<IN)dot.position.applyMatrix4(M);
        gleam.position.copy(dot.position);gleam.scale.setScalar(Math.max(.001,k));gleam.visible=u>0&&u<IN;murk.visible=u<IN&&deep(u)<MOUTH-.4;if(murk.visible)murk.position.set(0,MOUTH-3.05,0).applyMatrix4(M);
        if(once(u,BARS)){dot.knock(kick.set(0,-1,0),1.3);}
        if(once(u,GO+.012))dot.knock(kick.set(0,-1,0),.6);

        // the lens follows it down
        lens(u,pos);eye.copy(pos);
        const steady=ramp(u,.46,BARS+.01);
        const tall=innerHeight>innerWidth?ramp(u,.09,.16):0, side=lerp(lerp(.62,.97,tall),.9,steady);      // a phone is narrow: stay right over it, and further back
        look.copy(mean);look.x*=side;look.z*=side;
        if(tall)pos.y+=.75*tall*(ramp(u,.10,.16)*(1-ramp(u,.175,.225))+ramp(u,IN+.01,.30)*(1-ramp(u,.47,.53)));
        q0.set(0,MOUTH,-.05);look.lerp(q0,1-ramp(u,.12,.20));
        if(flat>0){q0.set(-.02,y+lerp(.62,.45,ramp(u,.545,GO+.01)),.04);look.lerp(q0,flat);}
        if(!calm){pos.addScaledVector(shudder((u-BARS)*this.seconds,kick),.05);}
        const over=ramp(u,.05,.165);sky.set(0,1-over,-over).normalize();                // looking straight down, 'up' is the back wall: it never spins
        const fov=lerp(lerp(56,70,ramp(u,.17,.26)),58,steady), pf=lerp(lerp(76,88,ramp(u,.17,.26)),76,steady)+13*tall*(1-steady);
        if(u<IN){
          const j=ramp(u,.0,.165);
          pos.applyMatrix4(M);look.applyMatrix4(M);sky.applyAxisAngle(axis,lean);sky.lerp(q0.set(0,1,0),1-j).normalize();
          pos.lerpVectors(from.pos,pos,j);look.lerpVectors(from.look,look,j);
          view.fov=lerp(from.fov,fov,j);view.phoneFov=lerp(from.phoneFov||Math.min(from.fov*1.45,80),pf,j);
        } else {view.fov=fov;view.phoneFov=pf;}
        aim(-.10*Math.sin((u-.1)*12)*bump(span(u,.1,.5)));

        const py=u<IN?Math.min(head.y,MOUTH-1.1):head.y;
        penny.visible=u>.25&&u<.50;
        penny.position.set(-Math.cos(th0+turn(u))*.62,mean.y+.55,-Math.sin(th0+turn(u))*.62);
        penny.rotation.set(pi*.5,.21*Math.cos(v*26),0,'YXZ');penny.rotateY(32*v);
        glowing.position.set(0,py,0);
        source.position.set(Math.cos(th0+turn(u)-.9)*.5,py+1.05,Math.sin(th0+turn(u)-.9)*.5);bounce.position.set(-.89*Math.cos(v*6),py-1.0,-.89*Math.sin(v*6));source.intensity=17;bounce.intensity=15;
        const shine=ramp(u,.36,.52);up.intensity=17*shine;sick.intensity=13*shine;hatch.material.uniforms.k.value=shine*1.25;
        for(let j=0;j<bent.length;j++) {
          const peel=ramp(u,.545+j*.005,.60+j*.006);
          bent[j].rotation.z=-peel*(1.18+.11*j)-.05*bump(span(u,BARS,BARS+.03));bent[j].rotation.y=(1.5-j)*.24*peel;
        }
        for(let i=0;i<paths.length;i++)place(i,u,deep(Math.min(u,BARS)),v,u<IN?M:null);
        coins.instanceMatrix.needsUpdate=true;
        if(u<IN){if(u>.004){scene.updateMatrixWorld(true);through(scene,M);}}
        else if(u>.36){B.arrival?.(.45,-1);B.update?.(t,dt);scene.updateMatrixWorld(true);ctx.camera.updateMatrixWorld(true);through(B.scene);hatch.visible=true;}
      } else {
        // out through the ceiling of the lab, with the last of the coins
        const hit=span(u,LAND,LAND+.13), land=ramp(u,LAND,LAND+.05), y=GRATE-.62-.47-fallen(u)+shift.y, reach=ramp(u,LAND+.055,.975);
        B.arrival?.(lerp(.45,1,ramp(u,LAND+.01,LAND+.10)),u<LAND?-1:span(u,LAND,LAND+.2));B.update?.(t,dt);
        dot.position.set(at.x-.02*(1-land),lerp(y,at.y,land),at.z);
        dot.scale=lerp(.94,B.dot.size,ramp(u,LAND-.004,LAND+.09));
        dot.rotation.set(0,(B.dot.turn||0)*land,0,'XYZ');
        if(u<LAND){dot.between(ball,ball,1);dot.floor=-3;}
        else {
          dot.floor=B.dot.floor||0;
          if(!B.reachAt)dot.between(ball,B.dot.shape||'puddle',ramp(u,LAND,.97));
          else if(land<1)dot.between(ball,rest,land);
          else dot.to(B.reachAt(reach),0);
        }
        dot.tail=u<LAND?.8:ramp(u,LAND+.07,LAND+.10);dot.flow=1;dot.ripple=lerp(.28,.15,ramp(u,LAND+.05,1));dot.look(B.dot.look);
        if(once(u,LAND))dot.knock(kick.set(0,-1,0),1.2);

        const home=ramp(u,.745,.985);
        under(u,pos);pos.x+=at.x;pos.z+=at.z;
        look.set(at.x-.02,y+.42,at.z+.06);look.lerp(target.set(at.x-.5,1.0,at.z-1.3),ramp(u,LAND-.015,LAND+.10));
        if(!calm)pos.addScaledVector(shudder((u-LAND)*this.seconds,kick),.03);
        pos.lerp(to.pos,home);look.lerp(to.look,home);
        view.fov=lerp(58,to.fov,ramp(u,OUT,.90));view.phoneFov=lerp(76,to.phoneFov||78,ramp(u,OUT,.90));
        const over=1-ramp(u,OUT,.745);sky.set(0,1-over,-over).normalize();aim();
        for(let i=0;i<paths.length;i++) {
          const [angle,h,w,s]=paths[i], d=.42+w*1.25, late=h*.10, f=span(u,GO+.01+late,LAND+.01+late);
          part.position.set(at.x+Math.cos(angle)*d*(.75+.35*f),lerp(4.3,.02,f*f),at.z+Math.sin(angle)*d*(.75+.35*f));
          part.rotation.set(angle+f*(9+s*13),angle*2,f*(7+w*9));
          part.scale.setScalar(f<=0||f>=1?0:(.62+s*.5)*ramp(part.position.distanceTo(pos),.6,1.3));part.updateMatrix();coins.setMatrixAt(i,part.matrix);
        }
        coins.instanceMatrix.needsUpdate=true;
        crown.visible=hit>0&&hit<1;
        if(crown.visible){const q=hit*.95;for(let i=0;i<spray.length;i++){const [a,v,rise,s]=spray[i];part.position.set(at.x+Math.cos(a)*(.34+v*q*1.1),at.y+rise*q*1.35-4.9*q*q,at.z+Math.sin(a)*(.34+v*q*1.1));part.rotation.set(0,0,0);part.scale.setScalar(part.position.y<at.y?0:(.35+s)*.62*(1.3-hit));part.updateMatrix();crown.setMatrixAt(i,part.matrix);}crown.instanceMatrix.needsUpdate=true;}
      }
      previous=u;
      return {scene:next};
    },
    dispose() {
      if(begun){if(deck)deck.rotation.z=tilt;dot.flow=dot.tail=1;}
      murk.removeFromParent();skin.dispose();murk.material.dispose();gleam.removeFromParent();gleam.children.forEach(c=>{c.geometry.dispose();c.material.dispose();});
      for(const m of seeds){m.removeFromParent();m.dispose();}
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
