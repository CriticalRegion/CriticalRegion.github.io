import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { breathe } from '../engine/breathe.js';
import { rng, clamp, ease, lerp, span } from '../engine/maths.js';
import transmission, { portrait } from '../demos/transmission.js';
import { loadFace } from '../engine/signs.js';

const pi=Math.PI, tau=pi*2;
// Dot has seen the drum try to turn. Most of it is still lying in the water; one arm has gone up to help.
const ARM=10;
function reachFor(pool,grip,size,out=1) {            // out: how far the arm has come, 0 to 1
  const L=(x,y,z,r)=>[x/size,y/size,z/size,r/size], limbs=[], g=grip.clone().sub(pool);
  const rod=(a,b)=>limbs.push([...a,...b]);
  // rears up out of the pool, sags under its own weight, then climbs
  const P=[[-.16,.46,-.24],[-.42,1.02,-.62],[g.x+.52,g.y-1.12,g.z+.62],[g.x+.02,g.y+.03,g.z]];
  const p=k=>{const q=1-k,w=[q*q*q,3*q*q*k,3*q*k*k,k*k*k],v=[0,1,2].map(i=>w.reduce((n,c,j)=>n+c*P[j][i],0));
    return L(...v,.026+.074*(1-k)**4+.022*k**5+.012*Math.exp(-(((k-.62)/.1)**2)));};
  for(let i=0;i<ARM;i++) rod(p(i/ARM*out),p((i+1)/ARM*out));
  const last=limbs[ARM-1].slice(4,7).map(v=>v*size), hold=ease(span(out,.86,1));g.set(...last);
  // fingers over the top of the drum and down the far side
  for(const [x,y] of [[-.27,.05],[-.11,.10],[.07,.11],[.22,.06]]) {
    const X=x*hold,Y=y*hold,h=.3+.7*hold;rod(L(g.x,g.y+.02*hold,g.z,.044*h),L(g.x+X*.7,g.y+Y,g.z-.05*hold,.027*h));rod(L(g.x+X*.7,g.y+Y,g.z-.05*hold,.027*h),L(g.x+X,g.y+Y-.03*hold,g.z-.17*hold,.013*h));
  }
  rod(L(.12,.08,.06,.18),L(-.04,.27,-.08,.155));
  rod(L(-.04,.27,-.08,.152),L(-.16,.47,-.25,.099));
  rod(L(.24,.05,.10,.12),L(.66,.028,.24,.036));
  rod(L(-.12,.05,.16,.10),L(-.56,.026,.36,.026));
  for(const [i,d,r] of [[4,.17,.030],[6,.29,.036]]) {
    const a=limbs[i], x=a[0]*size,y=a[1]*size,z=a[2]*size;
    const D=d*out;rod(L(x,y,z,.026),L(x,y-D,z,.004));rod(L(x,y-(D+.02)*out,z,r*.7*(.4+.6*out)),L(x,y-(D+.045)*out,z,r*(.4+.6*out)));
  }
  for(const [x,z,r] of [[.86,.23,.040],[-.74,.42,.032]]) rod(L(x,.02,z,r),L(x+.02,.02,z,r));
  return {melt:.034,limbs,slabs:[[.02,.012,.02,.47,.050,.27,0,1],[.18,.010,.10,.34,.040,.22,0,1]]};
}
const at=(g,o,x,y,z,name='')=>{
  if(name) o.name=name;
  o.position.set(x,y,z);g.add(o);return o;
};

// Light thrown up by moving water. It lands on the walls, the ceiling and every prop that stands in it.
const swell={value:0};
function lap(m,k=1) {
  if(!m.isMeshStandardMaterial||m.userData.lap)return m;
  m.userData.lap=true;
  const before=m.onBeforeCompile,key=m.customProgramCacheKey.bind(m);
  m.onBeforeCompile=(s,r)=>{
    before?.call(m,s,r);s.uniforms.uSwell=swell;
    s.vertexShader='varying vec3 vLap,vLapN;\n'+s.vertexShader.replace('#include <fog_vertex>',`#include <fog_vertex>
      vLap=(modelMatrix*vec4(transformed,1.)).xyz;vLapN=normalize(mat3(modelMatrix)*objectNormal);`);
    s.fragmentShader=`varying vec3 vLap,vLapN;uniform float uSwell;
      float net(vec2 p){float t=uSwell;vec2 q=p+.55*vec2(sin(p.y*1.7+t*.9),cos(p.x*1.5-t*.7))+.28*vec2(sin(p.y*3.9-t*1.3),cos(p.x*3.3+t*1.1));float a=1.-abs(sin(q.x*1.9+t*.31)),b=1.-abs(sin(q.y*2.1-t*.27+q.x*.6));return pow(a,5.)+pow(b,5.)+1.6*pow(a*b,3.);}
      `+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      {vec3 q=vLap,n=normalize(vLapN);float up=max(q.y-.2,0.);vec2 g=abs(n.y)>.7?q.xz:vec2(q.x+q.z*.8,q.y*.62+q.z*.3);
        float w=net(g*1.15)*.8+.3*net(g*2.3+2.);
        float where=exp(-up*.34)*smoothstep(-6.4,-1.,q.x)*(1.-.55*smoothstep(-.7,.6,n.y))*(1.-smoothstep(1.,6.,q.z));
        totalEmissiveRadiance+=diffuseColor.rgb*min(w,2.2)*where*vec3(1.,.83,.56)*${(k*.42).toFixed(3)};}`);
  };
  m.customProgramCacheKey=()=>key()+'lap'+k;m.needsUpdate=true;return m;
}

// Bake the soldered parts together, leaving every named joint free.
function weld(T,root) {
  const batches=new Map();
  root.updateMatrixWorld(true);
  const inv=root.matrixWorld.clone().invert();
  function walk(o) {
    if(o.name && o!==root) return;
    if(o.isMesh) {
      if(!batches.has(o.material)) batches.set(o.material,[]);
      batches.get(o.material).push(o);
    }
    for(const child of o.children) walk(child);
  }
  walk(root);
  for(const [mat,list] of batches) {
    if(list.length<2) continue;
    const parts=list.map(o=>{
      const part=o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld));
      o.removeFromParent();o.geometry.dispose();
      return part;
    });
    const m=new T.Mesh(mergeGeometries(parts),mat);
    m.receiveShadow=true;root.add(m);
    for(const p of parts)p.dispose();
  }
  return root;
}

function workshop(T,kit) {
  const r=rng(902), group=()=>new T.Group();
  const steel=kit.mat('metal',{color:'#8c8c7b',rust:.39}), black=kit.mat('rubber');
  const green=kit.mat('paint',{color:'#536966',rust:.52}), ivory=kit.mat('paint',{color:'#c7bd91',rust:.21});
  const brass=kit.mat('metal',{color:'#cb9651',rust:.29}), red=kit.mat('paint',{color:'#9c3c20'});
  const lamp=kit.glow('#ff902a',6), enamel=kit.mat('paint',{color:'#283535',grime:.65});
  const box=(g,m,x,y,z,w,h,d,name)=>at(g,kit.box(w,h,d,m),x,y,z,name);
  const tube=(g,m,x,y,z,a,h,front=false,n=20,name)=>{
    const geo=new T.CylinderGeometry(a,a,h,n);
    if(front)geo.rotateX(pi/2);
    return at(g,new T.Mesh(geo,m),x,y,z,name);
  };
  const hoop=(g,m,x,y,z,a,b)=>at(g,new T.Mesh(new T.TorusGeometry(a,b,7,48),m),x,y,z);
  function machine() {
    const g=group();
    const body=at(g,group(),0,.21,0);
    body.rotation.z=-.047;
    for(const x of [-1.26,1.28]) {
      for(let i=0;i<5;i++)box(g,i%2?red:ivory,x,.04+i*.058,.1,.44,.055,.63).rotation.y=r()*.24;
    }
    for(const s of [-1,1]) {
      const jack=box(g,steel,1.67,.13,.26,.32,.045,.14);
      jack.rotation.z=s*.61;
      box(body,steel,1.56*s,1.08,-.12,.095,2.16,.4);
      for(let j=0;j<6;j++) {
        const x=s*(.66+j*.19),h=1.53-j*.195+r()*.22;
        tube(body,j%2?steel:brass,x,1.45+h/2,-.23,.078,h);
        for(const y of [1.76,1.33+h])tube(body,black,x,y,-.23,.092,.044);
        box(body,black,x,1.24+h,-.153,.086,.135,.015);
      }
    }
    box(body,enamel,0,.68,0,3.63,1.37,.85);
    box(body,steel,0,.12,0,3.79,.16,1);
    box(body,green,0,1.49,-.05,3.12,.83,.89);
    for(let x=-1.6;x<=1.65;x+=.4) {
      for(let j=0;j<4;j++) {
        const z=r()<.18?.46+r()*.14:.441, y=.3+j*.2;
        if(r()<.07) {box(body,black,x,y,.446,.37,.169,.06);continue;}
        box(body,r()<.24?enamel:green,x,y,z,.38,.18,.079);
        if(r()<.85) {
          box(body,brass,x,y+.02,z+.046,.214,.082,.012);
          box(body,ivory,x,y+.02,z+.056,.182,.063,.009).rotation.z=r()*.108-.054;
          box(body,black,x-.021,y+.022,z+.063,.083+r()*.062,.015,.004).rotation.z=r()*.07;
        }
        if(r()<.88)box(body,steel,x,y-.038,z+.08,.193,.026,.055);
      }
    }
    for(let i=0;i<8;i++){
      const card=box(body,ivory,-.96+i*.265,1.02,.53,.238,.224,.009,'card_'+i);
      card.rotation.z=(r()-.5)*.21;
      for(let j=0;j<4;j++)box(body,black,card.position.x-.017,1.09-j*.038,.538,.08+r()*.083,.014,.003).rotation.z=card.rotation.z;
    }
    for(let i=0;i<12;i++) {
      const x=(i-5.5)*.242;
      tube(body,black,x,1.73,.418,.078,.075,true);
      tube(body,lamp,x,1.73,.466,.042,.05,true,12,'lamp_'+i);
      for(let j=0;j<3;j++) tube(body,brass,x,1.27+j*.141,.419,.042,.07,true,10);
    }
    for(let i=0;i<6;i++) {
      const x=(i-2.7)*.48;
      tube(body,black,x,1.41,.52,.039,.17,true,12,'plug_'+i);
      body.add(kit.cables([x,1.41,.6],[x+.18,1.25,.56],2,{sag:1+r(),radius:.015,seed:i+55,spread:.034}));
    }
    tube(body,brass,1.66,1.08,.49,.129,.64,false,24,'drum');
    box(body,red,1.15,1.06,.65,.66,.091,.105,'arm_judge').rotation.z=.31;
    const clock=at(body,group(),-.21,2.51,.16);
    tube(clock,enamel,0,0,0,.688,.49,true,64);
    hoop(clock,brass,0,0,.24,.626,.05);
    const face=kit.screen(1.19,1.19,(c)=>{
      const stain=c.createRadialGradient(202,184,32,242,240,269);
      stain.addColorStop(0,'#f1e6ae');stain.addColorStop(.76,'#c1b785');stain.addColorStop(1,'#654121');
      c.fillStyle=stain;c.fillRect(0,0,512,512);
      c.translate(256,256);
      c.fillStyle='#231c0c';c.textAlign='center';c.textBaseline='middle';
      for(let i=1;i<=60;i++){
        const a=i*tau/60;c.rotate(tau/60);
        c.fillRect(i%5?-1:-5,-233,i%5?2:10,i%5?14:28);
        if(i%5===0) {
          c.save();c.translate(0,-164);c.rotate(-a);
          c.font='bold 60px "CMU Serif",serif';c.fillText(i/5,0,0);c.restore();
        }
      }
      for(let i=0;i<21000;i++) {
        const a=r()*tau,l=247-r()**3*230;
        c.fillStyle=i%2?'#64370c39':'#1a140927';
        c.fillRect(l*Math.sin(a),l*Math.cos(a),r()*4,r()*4);
      }
      for(let i=0;i<19;i++){
        const x=r()*248-176;
        c.fillStyle='#5f2a0b25';c.fillRect(x,-Math.sqrt(61100-x*x),r()*19,r()*188);
      }
      c.lineWidth=3;c.strokeStyle='#231c0c';
      c.stroke(new Path2D('M-226 97L-128 65 -113 68 -69 32 -87 84 -29 127 -14 249 M-87 84L-133 158 -154 201 M-69 32L-4 3 192 -179'));
      c.setTransform(1,0,0,1,0,0);
    },{px:512,k:.63});
    face.geometry.dispose();face.geometry=new T.CircleGeometry(.59,72);
    at(clock,face,0,0,.256,'dial_face');
    box(clock,black,-.122,.102,.28,.057,.36,.02).rotation.z=.87;
    const hand=at(clock,group(),0,0,.308,'clock_hand');
    box(hand,red,0,.19,0,.032,.64,.02);
    tube(clock,brass,0,0,.331,.06,.052,true);
    body.add(kit.cables([-1.68,2.11,.14],[-.3,2.29,.34],7,{sag:.33}));
    return weld(T,g);
  }
  function screens() {
    const g=group();g.userData.built=true;
    for(const x of [-1.48,1.48]) box(g,steel,x,1,0,.07,2.08,.67);
    for(const y of [.02,.647,1.453,2.07]) box(g,green,0,y,0,3,.04,.74);
    const units=[[0,1.05,1.03,.755],[-.987,1.046,.86,.72],[.984,1.043,.85,.736],
      [-.97,.335,.883,.54],[0,.336,.97,.571],[.974,.33,.84,.54],
      [-1.09,1.76,.657,.52],[-.37,1.76,.7,.53],[.36,1.76,.699,.538],[1.08,1.76,.66,.526],[-1.5,.181,.49,.31]];
    units.forEach(([x,y,w,h],i)=>{
      const b=at(g,group(),x,i===10?-.493:y,i===10?1:.31+r()*.04);
      b.rotation.z=i===10?-.34:(r()-.5)*.049;
      box(b,[green,enamel,ivory,steel][i%4],0,0,-.25,w,h,.525);
      box(b,black,-.044,0,.027,w*.847,h*.887,.05);
      const geo=new T.PlaneGeometry(w*.78,h*.78,20,12),p=geo.attributes.position;
      for(let k=0;k<p.count;k++) {
        const u=p.getX(k)/(.39*w),v=p.getY(k)/(.39*h);
        p.setXYZ(k,p.getX(k)*(1-.062*v**8),p.getY(k)*(1-.077*u**8),.035*(1-u*u)*(1-v*v));
      }
      at(b,new T.Mesh(geo,black),-.044,0,.056,'screen_'+i);
      for(const a of [-.048,.048])tube(b,black,w*.412,a,.027,.032,.05,true);
      for(let j=0;j<7;j++)box(b,black,w*.41,h*.31-j*.014,.018,.068,.007,.014);
    });
    return weld(T,g);
  }
  function desk() {
    const g=group();
    for(const x of [-.92,.92])for(const z of [-.34,.34])box(g,green,x,.43,z,.061,.89,.061);
    box(g,green,0,.78,0,2,.18,.82);
    box(g,kit.mat('wood'),0,.886,0,2.05,.06,.87);
    const tape=at(g,group(),-.55,1.18,.16); tape.rotation.x=-.19;
    box(tape,enamel,0,0,0,.72,.5,.3);
    for(let s of [-1,1]) {
      const reel=at(tape,group(),s*.168,.05,.19,s===1?'reel_r':'reel_l');
      tube(reel,steel,0,0,0,.144,.039,true,36);
      for(let k=0;k<3;k++)tube(reel,black,Math.sin(k*tau/3)*.078,Math.cos(k*tau/3)*.078,.021,.041,.006,true);
      tube(reel,brass,0,0,.023,.027,.04,true);
      weld(T,reel);
    }
    for(let i=0;i<6;i++)box(tape,i===3?red:ivory,-.23+i*.072,-.158,.162,.06,.055,.061);
    box(g,green,.206,1.09,.117,.58,.341,.38);
    const dial=at(g,group(),.337,1.086,.35,'dial');
    tube(dial,black,0,0,0,.11,.103,true,40);
    box(dial,ivory,0,.073,.054,.012,.061,.005);
    box(g,lamp,.054,1.129,.311,.17,.08,.011);
    tube(g,ivory,.821,.992,.285,.072,.151);
    tube(g,black,.821,1.068,.285,.061,.004);
    hoop(g,ivory,.896,.996,.287,.044,.01);
    const trouble=at(g,group(),-.46,1.004,.421,'lamp_desk');
    trouble.rotation.z=1.49;
    tube(trouble,lamp,0,0,0,.031,.265);
    for(const y of [-.135,.135])tube(trouble,black,0,y,0,.072,.051);
    tube(trouble,red,0,.222,0,.049,.13);
    for(let i=0;i<9;i++)tube(trouble,steel,.06*Math.sin(i*tau/9),0,.06*Math.cos(i*tau/9),.005,.247,false,6);
    weld(T,trouble);
    g.add(kit.cables([-.74,1.028,.41],[-.925,.21,.52],1,{sag:.11,spread:.012}));
    tube(g,steel,.612,.31,.79,.045,.622);
    tube(g,enamel,.612,.57,.79,.303,.08);
    box(g,enamel,.61,.885,1.028,.542,.701,.087).rotation.y=.45;
    const cloth=kit.mat('fabric',{color:'#d4d3b9',grime:.38,side:T.DoubleSide});
    const coat=new T.PlaneGeometry(1,1,46,32),p=coat.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)*2,v=.5-p.getY(i), drop=Math.max(0,v-.18);
      const fold=Math.sin(14*u+v*3+Math.cos(v*8+u*3))*.03+Math.cos(28*u-v*2)*.011;
      p.setXYZ(i,.62+u*(.27+.105*drop)+.071*drop,
        1.28-.06*u*u-drop*(1+.083*Math.sin(u*8)+.16*u)-Math.max(.12-v,0)*.86,
        1.06+.106*Math.sin(Math.min(1,v/.18)*pi/2)-.126*u+fold*(1+drop)+.08*drop);
    }
    coat.computeVertexNormals();g.add(new T.Mesh(coat,cloth));
    for(const s of [-1,1]) {
      const path=new T.CatmullRomCurve3([new T.Vector3(.61+s*.179,1.22,1.03),new T.Vector3(.61+s*.29,1.16,1.12-s*.11),
        new T.Vector3(.63+s*.318,.84,1.12-s*.085),new T.Vector3(.636+s*.315,.58+s*.13,1.19-s*.1)]);
      g.add(new T.Mesh(new T.TubeGeometry(path,18,.064,12),cloth));
      box(g,cloth,.615+s*.064,1.234,1.193-s*.03,.113,.171,.028).rotation.z=s*-.67;
    }
    return weld(T,g);
  }
  function files() {
    const g=group();
    for(let k=0;k<3;k++) {
      const b=at(g,group(),(k-1)*.708,k===2?.39:.91,k===2?1:0);
      b.rotation.z=k===2?-1.51:k*.033;
      box(b,enamel,0,0,0,.677,1.756,.716);
      for(let j=0;j<4;j++) {
        const d=at(b,group(),0,-.632+j*.42,.356+r()*.064+(j===2?.28:0),k===1?'drawer_'+j:'');
        box(d,green,0,0,0,.631,.4,.079);
        box(d,steel,0,0,-.374,.609,.322,.68);
        box(d,ivory,0,.071,.05,.242,.082,.029);
        box(d,brass,0,-.047,.097,.313,.057,.122);
        for(let n=0;n<5;n++) box(d,n===3?red:ivory,0,.142,-.09-n*.031,.52,.159+r()*.07,.022).rotation.z=r()*.16;
        if(d.name) weld(T,d);
      }
    }
    return weld(T,g);
  }
  function door() {
    const g=group(), d=at(g,group(),-.936,1.3,.14,'door');
    box(g,black,0,1.34,0,2.15,2.74,.25);
    box(d,green,.91,0,0,1.84,2.58,.24); d.rotation.y=-.125;
    for(const s of [-1,1]) {
      box(d,steel,.91+s*.811,0,.146,.098,2.48,.07);
      for(let j=0;j<8;j++)tube(d,brass,.91+s*.81,-1.1+j*.31,.193,.037,.04,true,6);
    }
    hoop(d,red,.91,-.34,.318,.346,.031);
    for(let j=0;j<3;j++)box(d,red,.91,-.34,.318,.687,.034,.049).rotation.z=j*pi/3;
    weld(T,d);
    return g;
  }
  function sweeper() {
    const g=group();
    tube(g,green,0,.115,0,.253,.178);
    tube(g,black,0,.075,0,.268,.058);
    box(g,steel,0,.233,-.083,.36,.04,.18,'tank_lid');
    const n=at(g,group(),0,.205,.118,'neck');
    tube(n,brass,0,.063,0,.02,.126);
    const l=at(n,group(),0,.12,0,'lamp');
    tube(l,steel,0,0,0,.069,.09,true);
    tube(l,kit.glow('#fff7e8',3),0,0,.05,.055,.012,true);
    box(l,black,.013,0,.058,.004,.103,.004).rotation.z=.33;
    return g;
  }
  return {machine,screens,desk,files,door,sweeper,box,tube,black,green,steel,brass,ivory,red};
}

// The carbon copies make good boats. Each fold retains the stripes on its page.
function paperFleet(T,scene,stock,owned,phone,calm) {
  const stations=phone?[
    [.35,3.17],[-.64,1.06],[1.18,3.41],[.51,.4],[-.51,3.24],[1.73,2.54],
  ]:[
    [.2,3.49],[-1.03,1.33],[.96,2.89],[.28,.36],[-.49,3.16],[1.6,.14],
  ];
  const boats=[],group=new T.Group(),opened=new Set();
  scene.add(group);
  const mat=new T.MeshBasicMaterial({map:stock.map,vertexColors:true,side:T.DoubleSide});
  owned.add(mat);
  const crease=new T.BufferGeometry();
  const verts=[],uv=[],tint=[];
  const tri=(a,b,c,k,ink=false)=>{
    verts.push(...a,...b,...c);
    uv.push(0,.018,.99,.018,.5,ink?.39:.116);
    for(const w of [k,k*.72,k*1.14])tint.push(w,w*1.15,w*1.26);
  };
  for(const s of [-1,1]){
    const a=[-.33,.144,0],b=[.33,.144,0],l=[-.197,0,s*.078],r=[.197,0,s*.078],m=[0,.084,s*.115];
    tri(a,l,m,.76,true);tri(m,r,b,.48,true);tri(l,r,m,.95);
    tri(a,m,[0,.041,0],.33);tri(m,b,[0,.041,0],.27);
    tri([-.14,.045,0],[0,.045,s*.045],[0,.241,0],1.33);
    tri([0,.045,s*.045],[.14,.045,0],[0,.241,0],.6);
  }
  crease.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  crease.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  crease.setAttribute('uv',new T.Float32BufferAttribute(uv,2));crease.computeVertexNormals();
  const geo=new T.PlaneGeometry(.48,.39).rotateX(-pi/2);
  for(let i=0;i<6;i++){
    const boat=new T.Mesh(crease,mat),page=new T.Mesh(geo,stock);
    const root=new T.Group();root.add(boat,page);group.add(root);
    root.userData.folio=i;boats.push({root,boat,page,fold:i?0:1});
  }
  return {
    group,
    mark(i){opened.add(i);boats[i].fold=0;},
    update(t,dt,reading){
      for(let i=0;i<boats.length;i++){
        const b=boats[i], [x,z]=stations[i],s=calm?0:t*.57+i*4.35;
        if(!reading && opened.has(i)) b.fold=calm?1:Math.min(1,b.fold+dt*.86);
        const k=ease(b.fold);
        b.root.position.set(x+.091*Math.sin(s),.214+.004*Math.sin(2.2*s),z+.086*Math.cos(.61*s));
        b.root.rotation.y=(i%2?-.23:.25)+Math.sin(s*.72)*.23;
        b.boat.visible=k>.003;b.page.visible=k<.995;
        b.boat.scale.set(1,k,k);b.boat.rotation.z=.046*Math.sin(s*2);
        b.page.scale.z=1-k;b.page.rotation.x=k*.53;
      }
    },
  };
}

// Black marker, laid on by hand: several strokes, ragged ends, thin enough at the edges to see there was something under it.
function strike(c,r,x,y,w,h) {
  c.save();c.lineCap='butt';
  for(let i=0;i<5;i++) {
    c.globalAlpha=i<1?.5:.93;c.strokeStyle=i%2?'#0d0c0a':'#14120f';c.lineWidth=h*(.34+r()*.16);
    const yy=y-h*.36+i*h*.18,a=x-4+r()*9,b=x+w-5+r()*13;
    c.beginPath();c.moveTo(a,yy+r()*3);c.bezierCurveTo(a+w*.3,yy-2+r()*4,a+w*.7,yy-2+r()*4,b,yy+r()*4);c.stroke();
  }
  c.restore();
}
function aged(c,w,h,r,base,edge) {
  c.fillStyle=base;c.fillRect(0,0,w,h);
  for(let i=0;i<w*h/22;i++){c.fillStyle=i%2?'#2c1a0a16':'#fff6d61c';c.fillRect(r()*w,r()*h,1+r()*3,1+r()*1.5);}
  const g=c.createLinearGradient(0,h*.62,0,h);g.addColorStop(0,'#5a3c1a00');g.addColorStop(.04,'#4a2d1088');g.addColorStop(.1,'#5a3c1a3a');g.addColorStop(1,'#3a260f66');c.fillStyle=g;c.fillRect(0,0,w,h);
  c.strokeStyle=edge;c.lineWidth=10;c.globalAlpha=.4;c.strokeRect(0,0,w,h);c.globalAlpha=1;
}
/** The file on the machines: a cover with its stamp, and the pages that have slid out of it. */
function dossier(T,kit,owned) {
  const g=new T.Group(), r=rng(451), type='sign-file,"Courier New",monospace';
  const page=(w,h,W,H,draw)=>{
    const el=document.createElement('canvas');el.width=W;el.height=H;const c=el.getContext('2d'), map=new T.CanvasTexture(el);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    const geo=new T.PlaneGeometry(w,h,10,12),p=geo.attributes.position;
    for(let i=0;i<p.count;i++){const u=p.getX(i)/w*2,v=p.getY(i)/h*2;p.setZ(i,.012*Math.max(0,u*v)**2+.006*Math.sin(u*3+v*2)+.016*Math.max(0,-v-.55)*Math.max(0,u));}
    geo.computeVertexNormals();
    const mat=new T.MeshStandardMaterial({map,roughness:.74,side:T.DoubleSide,envMapIntensity:.8});owned.add(map);owned.add(mat);
    const m=new T.Mesh(geo,mat);m.castShadow=m.receiveShadow=true;
    m.redraw=()=>{const q=rng(W+H);c.setTransform(1,0,0,1,0,0);draw(c,W,H,q);map.needsUpdate=true;};m.redraw();return m;
  };
  const lines=(rows,size,top,lead)=>(c,W,H,q)=>{
    aged(c,W,H,q,'#d8cca8','#6a5330');c.fillStyle='#211b13';c.textBaseline='middle';
    rows.forEach((row,j)=>{
      const y=top+j*lead;let x=W*.09;c.font=`${j||rows.head===false?'':'bold '}${size}px ${type}`;
      for(const word of row.split(' ')) {
        const bar=/^█+$/.test(word),w=bar?word.length*size*.52:c.measureText(word).width;
        if(bar){c.globalAlpha=.6;c.fillText('nothing at all here'.slice(0,word.length),x,y,w);c.globalAlpha=1;strike(c,q,x-6,y,w+12,size*1.06);}
        else for(const o of [0,.7]){c.fillText(word,x+o,y+q()*1.4);}
        x+=w+size*.55;
      }
    });
  };
  const cover=page(.30,.40,720,960,(c,W,H,q)=>{
    aged(c,W,H,q,'#a8824e','#3d2810');
    c.fillStyle='#d9cda8';c.save();c.translate(360,250);c.rotate(-.012);c.fillRect(-250,-120,500,240);c.fillStyle='#231c12';c.textAlign='center';c.textBaseline='middle';
    c.font=`bold 50px ${type}`;c.fillText('NIGHT MACHINES',0,-62);c.font=`38px ${type}`;c.textAlign='left';c.fillText('file',-222,4);strike(c,q,-110,4,300,40);c.fillText('kept by',-222,66);strike(c,q,-40,66,230,40);c.restore();
    c.save();c.translate(384,585);c.rotate(-.17);c.globalCompositeOperation='multiply';c.strokeStyle=c.fillStyle='#a3150f';c.lineWidth=13;c.strokeRect(-292,-88,584,176);c.lineWidth=4;c.strokeRect(-272,-69,544,138);
    c.font=`bold 104px "sign-bunker",Impact,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillText('WITHHELD',0,6,510);c.restore();
    for(let i=0;i<1500;i++){c.fillStyle='#a8824ed0';const x=90+q()*590,y=470+q()*230;c.fillRect(x,y,1+q()*4,1+q()*3);}
    c.save();c.translate(560,850);c.lineWidth=9;c.strokeStyle='#3b210b70';c.beginPath();c.arc(0,0,78,.3,5.7);c.stroke();c.restore();
  });
  const first=page(.29,.39,760,1020,lines(['THE MACHINES','work all night','and ask nobody.','██████ ████','A clock counts','down ████ for all.','███████','One only judges','the others.','██ █████ ███████','One remembers.','██████ ████'],62,88,79));
  const second=page(.29,.39,760,1020,lines(['██████ ████████','They read each','other’s ██████','notes. █████ ██','','█████████ ██████','They leave each','other the light on.','','███████ ████ ██','██████████ ████'],56,100,82));
  const third=page(.29,.39,760,1020,lines(['████ ███████','██████ ████████ ██','███ ████████','','Not at the wall.','','███████ █████ ███','█████ ██████████'],56,110,96));
  const lay=(m,x,z,a,y,tip=0)=>{m.rotation.set(-pi/2+tip,0,a,'YXZ');m.position.set(x,y,z);g.add(m);return m;};
  lay(third,.31,.045,-.36,.004);lay(second,.21,.012,-.21,.012);lay(first,.085,-.006,-.065,.021);lay(cover,-.215,.015,.10,.028,.02);
  // a print, and the paperclip that holds it
  const print=page(.115,.088,460,352,(c,W,H,q)=>{
    c.fillStyle='#e4dcc4';c.fillRect(0,0,W,H);c.save();c.translate(18,18);c.beginPath();c.rect(0,0,W-36,H-36);c.clip();c.scale(.83,.94);portrait(c,29.6,.2);c.restore();
    c.globalCompositeOperation='saturation';c.fillStyle='#808080';c.fillRect(0,0,W,H);c.globalCompositeOperation='source-over';strike(c,q,138,142,192,58);
    for(let i=0;i<900;i++){c.fillStyle='#d8ceb030';c.fillRect(q()*W,q()*H,1+q()*2,q()**4*40);}
  });
  lay(print,.205,-.150,-.20,.036);
  const wire=new T.MeshStandardMaterial({color:'#b9bcb6',metalness:.85,roughness:.32});owned.add(wire);
  const P=(x,y,z)=>new T.Vector3(x,y,z),clip=new T.CatmullRomCurve3([P(-.007,0,.030),P(-.007,0,-.012),P(0,0,-.020),P(.007,0,-.012),P(.007,0,.026),P(.001,0,.033),P(-.004,0,.026),P(-.004,.001,-.004),P(0,.001,-.010),P(.004,.001,-.004),P(.004,.001,.018)],false,'catmullrom',.35);
  const pin=new T.Mesh(new T.TubeGeometry(clip,70,.0013,7),wire);pin.scale.setScalar(1.7);pin.position.set(.205,.045,-.196);pin.rotation.y=-.35;g.add(pin);
  const tape=new T.Mesh(new T.PlaneGeometry(.012,.44),new T.MeshStandardMaterial({color:'#7c1a12',roughness:.8,side:T.DoubleSide}));owned.add(tape.material);lay(tape,-.33,.02,.10,.0335);
  g.redraw=()=>{for(const m of [cover,first,second,third])m.redraw();};
  Promise.all(['file','bunker'].map(loadFace)).then(()=>g.redraw());
  return g;
}

let warmed=false;
export default async function bunker(ctx) {
  const {THREE:T,kit,phone,calm}=ctx, V=(...v)=>new T.Vector3(...v), r=rng(888);
  await breathe(); const scene=new T.Scene(), tools=workshop(T,kit);
  await breathe(); const {box,tube,steel,black,green,red}=tools;
  await breathe(); const names=['lab-machine','lab-screens','lab-desk','lab-files','blast-door','sweeper-cracked'];
  await breathe(); const builds=['machine','screens','desk','files','door','sweeper'];
  await breathe(); const owned=new Set();
  await breathe(); const [machine,rack,desk,files,door,bot]=await Promise.all(names.map(async(n,i)=>{
    return (await kit.model(n))||tools[builds[i]]();
  }));
  await breathe(); scene.environment=kit.ambient('#48636b','#1b2c32','#15120e',.8);
  await breathe(); scene.background=new T.Color('#020506');scene.fog=new T.FogExp2('#0a171a',.040);
  await breathe(); const shell=new T.Group();
  await breathe(); const wall=lap(kit.mat('concrete',{color:'#8b8272',damp:.95,soot:.30,grime:.66}),11);
  // the back wall, with a way out through it that nobody has used for years
  await breathe(); box(shell,wall,1.36,2.24,-3.82,9.02,4.58,.26);box(shell,wall,-5.72,2.24,-3.82,.98,4.58,.26);box(shell,wall,-4.2,3.62,-3.82,2.2,1.86,.26);
  await breathe(); const hall=at(shell,new T.Group(),-4.2,0,-3.9);
  await breathe(); for(const s of [-1,1])box(hall,wall,s*1.13,1.4,-3.4,.2,2.9,6.8);
  await breathe(); box(hall,wall,0,2.78,-3.4,2.4,.2,6.8);box(hall,wall,0,1.4,-6.8,2.4,2.9,.2);
  await breathe(); for(let i=0;i<5;i++)for(const s of [-1,1])box(hall,green,s*.99,1.4,-.7-i*1.4,.12,2.8,.16);
  await breathe(); for(let i=0;i<3;i++)tube(hall,i===1?red:steel,-.55+i*.21,2.55,-3.4,.06+i*.012,6.8,true);
  await breathe(); box(shell,wall,0,4.55,0,12,.23,14);
  await breathe(); for(const s of [-1,1]) box(shell,wall,5.63*s,2.26,0,.34,4.53,14);
  await breathe(); for(let i=0;i<5;i++) {
    const z=-2.49+i*.253;
    tube(shell,i===2?red:steel,-5.267,2.171,z,.086,4.44);
    for(const y of [.54,1.87,3.43])tube(shell,black,-5.267,y,z,.105,.064);
  }
  await breathe(); shell.add(kit.cables([-5.164,3.37,-1.98],[-3.54,1.15,-.94],4,{sag:.18,seed:453}));
  await breathe(); for(let i=0;i<9;i++) {
    const x=-5+i*1.27;
    box(shell,black,x,2.25,-3.68,.02,4.5,.017);
    for(let j=0;j<4;j++)tube(shell,steel,x+.076,.55+j,-3.681,.031,.041,true,6);
  }
  await breathe(); for(let j=0;j<6;j++) {
    const p=tube(shell,j%3?steel:red,0,3.38+j*.162,-3.39+j*.21,.051+r()*.102,11);
    p.rotation.z=pi/2;
    for(let x=-5;x<6;x+=2)tube(shell,black,x,p.position.y,p.position.z,.164,.081).rotation.z=pi/2;
  }
  await breathe(); for(let i=0;i<6;i++) {
    shell.add(kit.cables([-5.1,4.3,-2+i*.68],[4.8,4.4,-2.6+i*.59],5,{sag:.055,seed:37+i,spread:.29}));
  }
  await breathe(); const char=kit.mat('paint',{color:'#211911',soot:1,grime:.8,rust:.32});
  await breathe(); const fuse=at(shell,new T.Group(),-.48,3.872,-1.134);
  await breathe(); fuse.rotation.z=-.103;
  await breathe(); box(fuse,char,0,0,0,1.41,.607,.37);
  await breathe(); box(fuse,black,0,0,.21,1.31,.541,.08);
  await breathe(); box(fuse,steel,-.7,.27,-.05,.069,.88,.072);
  await breathe(); box(fuse,steel,.615,.27,-.05,.069,.81,.072);
  await breathe(); for(let j=0;j<13;j++){
    const x=(j-6)*.097;
    box(fuse,j<5?tools.ivory:char,x,.026,.259,.079,.33,.08).rotation.z=j<5?.02:r()*.37;
    box(fuse,j<5?black:red,x,-.027,.323,.058,.056,.067).rotation.x=r()*.53;
    if(j>=5)fuse.add(kit.cables([x,.071,.31],[x+.29,-.13-r()*.17,.35],1,{sag:r()*.76,radius:.009,seed:j+172}));
  }
  await breathe(); const ember=kit.glow('#fa6120',2.2);
  await breathe(); for(let i=0;i<9;i++)box(fuse,ember,.14+r()*.27,-.06+r()*.12,.323,.012+r()*.019,.007,.008);
  await breathe(); box(fuse,green,-1.044,-.145,.47,.81,.596,.039).rotation.set(.19,.61,.13);
  await breathe(); shell.add(kit.cables([-.89,3.7,-1.28],[2.21,4.41,1.72],6,{sag:.24,spread:.19,radius:.023}));
  await breathe(); const pipes=at(shell,new T.Group(),0,4.025,3.14);
  await breathe(); for(let j=0;j<3;j++) {
    tube(pipes,j===1?red:steel,0,0,j*.393,.161,11).rotation.z=pi/2;
    for(const x of [-1.67,.29,1.35,3.26])tube(pipes,black,x,0,j*.393,.193,.072).rotation.z=pi/2;
  }
  await breathe(); at(scene,new T.PointLight('#ff7526',.71,1.65),-.25,3.77,-.49);
  await breathe(); const riser=at(shell,new T.Group(),-4.52,0,2.147);
  await breathe(); for(let i=0;i<3;i++) {
    const x=i*.148, rad=i===0?.163:.043;
    tube(riser,i===0?green:steel,x,2.2,-x*.9,rad,4.4);
    for(const y of [.48,1.9,2.07,3.1]) {
      tube(riser,i===0?steel:black,x,y,-x*.9,rad*1.26,.086);
      if(!i)for(let j=0;j<8;j++)tube(riser,black,.18*Math.sin(j*pi/4),y,.18*Math.cos(j*pi/4),.017,.111,false,6);
    }
  }
  await breathe(); tube(riser,steel,.101,1.294,.166,.117,.36,true);
  await breathe(); at(riser,new T.Mesh(new T.TorusGeometry(.259,.026,8,40),red),.101,1.294,.36);
  await breathe(); for(let j=0;j<3;j++)box(riser,red,.101,1.294,.356,.5,.033,.036).rotation.z=j*pi/3;
  await breathe(); shell.add(kit.cables([-4.45,3.21,1.83],[-3.38,.14,1.58],4,{sag:.18,radius:.02}));
  await breathe(); shell.add(kit.cables([-.51,3.86,-1.12],[3.84,3.84,.51],6,{sag:.18,seed:767}));
  await breathe(); shell.add(kit.cables([-.4,3.93,-3.31],[2.31,2.62,-2.14],11,{sag:.23,spread:.52}));
  await breathe(); shell.add(kit.cables([-2.24,2.59,-2.48],[-4.83,4,-2.33],9,{sag:.21,spread:.33}));
  await breathe(); const plinth=at(shell,new T.Group(),3.12,.398,-.72);
  await breathe(); plinth.rotation.y=-.43;
  await breathe(); box(plinth,black,0,0,0,3.09,.8,1.08);
  await breathe(); for(const x of [-1.014,0,1.014]){
    box(plinth,steel,x,.096,.55,.942,.5,.067);
    for(let i=0;i<6;i++)box(plinth,black,x,.252-i*.064,.595,.81,.041,.032).rotation.x=.29;
    for(const dx of [-.438,.438])box(plinth,green,x+dx,.084,.592,.034,.49,.032);
  }
  await breathe(); scene.add(weld(T,shell));
  await breathe(); const wet=kit.wetFloor(11,12,{wet:1,strength:phone?.86:1.2,rain:calm?0:.32,mat:kit.mat('tile',{color:'#101c1c',rough:.35,damp:1})});
  await breathe(); wet.position.y=.2;scene.add(wet);
  await breathe(); wet.children[0].position.y-=.2;
  await breathe(); const murk=new T.MeshBasicMaterial({color:'#061317',transparent:true,opacity:.95,depthWrite:false});
  await breathe(); owned.add(murk);
  await breathe(); at(wet,new T.Mesh(new T.PlaneGeometry(11,12),murk),0,0,0).rotation.x=-pi/2;
  await breathe(); const mirror=wet.getObjectByName('mirror');
  await breathe(); if(mirror) {
    const reflect=mirror.onBeforeRender, prevEye=V(0,0,0);
    let previous=-1;
    // Hold only the offscreen image, not the moving surface, between samples.
    mirror.onBeforeRender=function(renderer,world,camera,...args) {
      if(ctx.app.mode==='stay' && ctx.app.t-previous<.078 && prevEye.distanceToSquared(camera.position)<.00024)return;
      previous=ctx.app.t;prevEye.copy(camera.position);
      reflect.call(this,renderer,world,camera,...args);
    };
    // Capillary waves where the two bodies touch the surface.
    mirror.material.uniforms.impact={value:-1};
    mirror.material.fragmentShader='uniform float impact;\n'+mirror.material.fragmentShader.split('void main()')[0]+`
    void main(){
      vec2 p=vW.xz; float t=uT*.24;
      float crossSea=vn(p*vec2(1.82,9.)+vec2(t,-t));
      vec2 current=p*vec2(3.6,28.)+vec2(t*.35,-t*2.)+crossSea*1.7;
      float n=vn(current),m=vn(current*2.2+t);
      vec2 b=vec2((crossSea-.5)*.033,(n+m*.5-.75)*.117);
      vec2 delta=vW.xz-vec2(-.29,2.05);
      vec2 rim=(vW.xz-vec2(1.21,1.39))*vec2(.78,1.);
      float d=length(delta),l=length(rim);
      b+=normalize(delta+.0001)*.011*sin(d*63.-uT*2.6)*exp(-abs(d-.35)*5.);
      b+=normalize(rim+.0001)*.009*sin(l*57.-uT*2.)*exp(-abs(l-.83)*7.);
      if(impact>=0.){
        float dist=length(vW.xz-vec2(1.125,1.39))-impact*2.4;
        b+=normalize(rim+.0001)*.046*sin(dist*42.)*exp(-abs(dist)*8.)*(1.-impact);
      }
      vec2 uv=vU.xy/vU.w+b;
      vec3 reflected=vec3(0.);
      for(int i=0;i<4;i++){
        float f=float(i)-1.5;
        reflected+=min(vec3(2.4),texture2D(tDiffuse,uv+vec2(.002,.014)*f).rgb);
      }
      float foam=smoothstep(.77,.985,n*.55+m*.45);
      float gleam=.45+.85*crossSea*crossSea+foam;
      float dark=1.-smoothstep(2.7,5.3,p.y)*.74;
      gl_FragColor=vec4(reflected*(.19*uK*gleam*dark)+vec3(.012,.024,.026)*foam*dark,1.);
    }`;
  }
  await breathe(); const tide=kit.screen(10.94,.92,(c,w,h)=>{
    c.clearRect(0,0,w,h);
    for(let x=0;x<w;x++) {
      const y=.48*h+Math.sin(x*.031)*2+r()*4;
      c.fillStyle='#140d09bc';c.fillRect(x,y,1,h-y);
      c.fillStyle='#a6885678';c.fillRect(x,y-r()*3,1,r()*5);
      c.fillStyle='#58321992';c.fillRect(x,y-9+r()*3,1,r()*4);
    }
  },{px:1024,k:.32});
  await breathe(); tide.material.transparent=true;tide.material.depthWrite=false;
  await breathe(); at(scene,tide,0,.46,-3.654);
  // The hero. It has settled into the water on its bad side, up to the axles.
  await breathe(); at(scene,machine,-.62,-.47,-1.28).rotation.set(0,.05,-.034);machine.scale.setScalar(1.13);
  await breathe(); at(scene,rack,3.12,.814,-.72).rotation.y=-.43;
  await breathe(); const realDesk=!!desk.getObjectByName('body');
  await breathe(); at(scene,desk,realDesk?3.42:3.1,0,realDesk?1.22:.3).rotation.y=realDesk?-.615:-.22;
  await breathe(); if(!rack.userData.built) {
    const shelf=kit.box(3.02,.067,1.43,green);
    at(rack,shelf,0,-.033,.24);
  }
  await breathe(); const realFiles=!!files.getObjectByName('body');
  await breathe(); at(scene,files,-4.35,realFiles?-.036:-.16,-.62).rotation.y=.62;
  await breathe(); at(scene,door,-4.16,0,-2.61).rotation.y=.27;
  await breathe(); const sign=kit.signFor('bunker',{h:.49,px:1024,colour:'#fff7c4',back:'#222827',scraped:.36,soot:.19,water:.4,grime:.27});
  await breathe(); const realDoor=!!door.getObjectByName('body');
  await breathe(); if(phone){
    const hanging=at(scene,new T.Group(),.36,3.48,1.06);
    hanging.rotation.z=-.045;
    box(hanging,steel,0,0,0,1.39,.59,.052);
    for(const x of [-.53,.53])tube(hanging,black,x,.49,0,.015,.46);
    tube(hanging,green,0,.69,0,.083,6).rotation.z=pi/2;
    at(hanging,sign,0,0,.034);
    scene.add(kit.spot('#ffe5a2',6.5,[.41,3.84,2.14],[.36,3.45,1.05],{angle:.71}));
  }else if(realDoor) {
    const leaf=door.getObjectByName('door');
    leaf.rotation.y=-.92;
    at(leaf,sign,.859,.562,-.042);
  } else at(door,sign,0,1.862,.414).rotation.y=-.123;
  await breathe(); const sweeper=V(-.29,.104,2.05), pool=V(1.09,.209,1.52), SIZE=1.46;
  await breathe(); for(const prop of [machine,rack,desk,files,door])prop.traverse(o=>{if(o.isMesh)lap(o.material,prop===machine?2.6:1.7);});
  await breathe(); bot.position.copy(sweeper);bot.rotation.y=Math.atan2(sweeper.z-pool.z,pool.x-sweeper.x);scene.add(bot);
  await breathe(); bot.traverse(o=>{
    if(o.material?.name==='GLOW_WHITE') {
      o.material=o.material.clone();
      owned.add(o.material);
      o.material.emissiveIntensity=.84;
    }
  });
  await breathe(); const pose=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x*pi/180,y*pi/180,z*pi/180,'YZX'));
  await breathe(); const joints=[[bot.getObjectByName('neck'),pose(34,-9,-7),pose(-16,25,29)],[bot.getObjectByName('lamp'),pose(22,0,0),pose(-8,0,0)]];
  await breathe(); const eye=new T.PointLight('#ffffe3',.124,1.26);
  await breathe(); at(joints[1][0]||bot,eye,0,0,.105);
  await breathe(); const lamps=Array.from({length:12},(_,i)=>{
    const bulb=machine.getObjectByName('lamp_'+i), mat=kit.glow('#ff911f',3);
    bulb?.traverse(o=>{if(o.isMesh && (o.material.isMeshBasicMaterial || /GLOW/.test(o.material.name)))o.material=mat;});
    return mat;
  });
  await breathe(); const hand=machine.getObjectByName('clock_hand'), reels=['reel_l','reel_r'].map(n=>desk.getObjectByName(n));
  await breathe(); const drum=machine.getObjectByName('drum'), arm=machine.getObjectByName('arm_judge');
  await breathe(); const slips=[], ink=new T.MeshBasicMaterial({color:'#191910'});
  await breathe(); if(machine.getObjectByName('body'))for(let i=0;i<8;i++){
    const card=machine.getObjectByName('card_'+i);
    if(!card)continue;
    const marks=new T.Group();
    for(let j=0;j<6;j++){
      if((i+j*2)%9===3)continue;
      const w=.068+r()*.13;
      box(marks,ink,w*.5-.097,.1-j*.037,.011,w,.008+r()*.013,.002).rotation.z=.075*(r()-.46);
    }
    marks.rotation.z=i===7?-.19:.005;
    card.add(weld(T,marks));slips.push({card,x:card.position.x});
  }
  // One work light, hung off the pipes on the lead it came with. Everything else is what the machines give off.
  await breathe(); const rig=at(scene,new T.Group(),-2.30,2.86,1.35), hot=kit.glow('#ffe0ae',26), ink0=new T.MeshBasicMaterial({color:'#0b0a08'}), aim=V(.35,.95,-1.35);owned.add(hot);owned.add(ink0);
  await breathe(); const head=at(rig,new T.Group(),0,0,0);head.lookAt(aim);
  await breathe(); { const shade=new T.LatheGeometry([[.035,-.17],[.062,-.16],[.066,-.05],[.17,-.015],[.265,.07],[.305,.165],[.292,.165],[.25,.075],[.06,-.03]].map(q=>new T.Vector2(...q)),40).rotateX(pi/2);
    at(head,new T.Mesh(shade,kit.mat('paint',{color:'#a8741e',rust:.55,grime:.6,side:T.DoubleSide})),0,0,0);
    at(head,new T.Mesh(new T.SphereGeometry(.062,20,14),hot),0,0,.06);
    for(let i=0;i<4;i++){const a=i*pi/2+.4;tube(head,ink0,.13*Math.cos(a),.13*Math.sin(a),.24,.006,.24,true,6);}
    for(const [z,a] of [[.21,.20],[.35,.13]])at(head,new T.Mesh(new T.TorusGeometry(a,.006,6,36),ink0),0,0,z);
    at(rig,new T.PointLight('#ffb060',1.1,1.5),.1,.42,.3);
    box(rig,black,0,.10,-.04,.05,.05,.05); }
  await breathe(); scene.add(kit.cables([-2.42,2.98,1.30],[-2.62,4.42,1.05],2,{sag:.10,seed:12,spread:.03,radius:.013}),kit.cables([-2.42,3.0,1.30],[-4.9,2.1,-.1],1,{sag:.30,seed:13,radius:.013}));
  await breathe(); const work=kit.spot('#ffdcaa',240,[-2.38,2.83,1.35],aim.toArray(),{angle:.72,soft:.75,shadow:true}), hard=work.light;scene.add(work);
  await breathe(); if(hard.shadow){hard.shadow.autoUpdate=false;hard.shadow.needsUpdate=true;hard.shadow.camera.near=.5;hard.shadow.bias=-.0009;hard.shadow.radius=3;}
  // what the damp air does with it
  await breathe(); const cone=new T.Mesh(new T.CylinderGeometry(.16,2.6,5.4,48,1,true).translate(0,-2.7,0).rotateX(-pi/2),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{k:{value:.05},uT:swell},
    vertexShader:'varying vec3 n,v,o;void main(){o=position;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader:'uniform float k,uT;varying vec3 n,v,o;void main(){float h=clamp(o.z/5.4,0.,1.),f=pow(abs(dot(normalize(n),normalize(v))),2.2);float s=.72+.28*sin(o.x*7.+o.z*2.+uT*.21)*sin(o.y*6.-uT*.17);gl_FragColor=vec4(vec3(1.,.82,.56)*k*f*s*pow(1.-h,1.6)*smoothstep(0.,.05,h),1.);}'}));
  await breathe(); owned.add(cone.material);cone.position.copy(rig.position);cone.lookAt(aim);cone.renderOrder=3;scene.add(cone);
  // far down the passage a red lamp is still going round for somebody
  await breathe(); const beacon=at(scene,new T.PointLight('#ff2a14',26,7.5),-3.75,1.75,-4.7), dome=kit.glow('#ff2410',9);owned.add(dome);
  await breathe(); at(scene,new T.Mesh(new T.SphereGeometry(.10,20,14),dome),-4.42,1.86,-7.2);
  await breathe(); const spill=kit.spot('#ff3018',90,[-3.75,1.95,-6.0],[-2.9,.2,.5],{angle:.36,soft:.8});scene.add(spill);
  await breathe(); const key=at(scene,new T.PointLight('#b8d84a',9,4.6),2.42,2.03,.35);
  await breathe(); const bulb=desk.getObjectByName('lamp_desk');
  await breathe(); let filament=bulb?.children.find(o=>o.material?.isMeshBasicMaterial);
  await breathe(); if(realDesk && bulb){
    bulb.position.x-=.052;
    bulb.position.z+=.046;
    filament=at(bulb,new T.Mesh(new T.SphereGeometry(.031,16,12),kit.glow('#ff9327',5)),-.18,.06,.242);
  }
  await breathe(); const amber=at(scene,new T.PointLight('#ff882b',2.4,3.6),1.73,1.12,.338);
  await breathe(); if(realDesk && bulb)amber.position.copy(bulb.localToWorld(V(-.21,.14,.44)));
  await breathe(); scene.add(kit.spot('#7fb6cc',46,[4.6,4.1,-2.9],[-.3,1.6,-.9],{angle:.62,soft:.9}));     // cold edge along the pipes
  await breathe(); scene.add(kit.spot('#ffe0b4',phone?26:30,[phone?-.9:-1.5,3.5,5.9],phone?[.55,.6,4.35]:[.16,.66,4.98],{angle:phone?.32:.24,soft:1}));      // its spill, on the file
  await breathe(); scene.add(kit.card(3.79,.191,'#e1f7ff',4,[1.37,1.42,-.03],pool.toArray()),
    kit.card(.26,3.6,'#ffcd86',3,[2.88,1.8,1.33],pool.toArray()),
    kit.card(.84,2.2,'#9cdbff',2.6,[-.25,1.9,1.45],pool.toArray()),
    kit.card(3.56,.85,'#c0e6ff',2.12,[1.3,2.83,2.67],pool.toArray()),
    kit.card(3.5,1.24,'#bce4ff',.86,[1.93,1.12,3.6],pool.toArray()),
    kit.card(3.5,.28,'#ffffff',3.1,[1.95,1.42,3.48],pool.toArray()));
  // Feather the strip lights in the cube, not the chrome silhouette.
  await breathe(); const softbox=document.createElement('canvas');
  await breathe(); softbox.width=8;softbox.height=128;
  await breathe(); const c=softbox.getContext('2d'),g=c.createLinearGradient(0,0,0,128);
  await breathe(); for(const [k,col] of [[0,'#111'],[.21,'#666'],[.32,'#fff'],[.48,'#ddd'],[.84,'#555'],[1,'#111']])g.addColorStop(k,col);
  await breathe(); c.fillStyle=g;c.fillRect(0,0,8,128);
  await breathe(); const strip=new T.CanvasTexture(softbox);owned.add(strip);
  await breathe(); for(const o of scene.children)if(o.name==='card')o.material.map=strip;
  await breathe(); scene.add(kit.spot('#cfe0d8',46,[-5.0,3.2,.5],[-4.45,1.7,-1.9],{angle:.44,soft:.9}));
  await breathe(); const haze=at(scene,kit.mist(6,[4,1,2],{color:'#7f9a86',size:2.8,opacity:.05}),.97,.32,-1.22);
  await breathe(); const enamelBox=kit.mat('paint',{color:'#2f4448',rust:.62,grime:.7,damp:.6});
  await breathe(); const papers=new T.Group(), hits=[files], drawers=[];
  function censor(parent,x,y,z,angle,width) {
    const label=at(parent,new T.Group(),x,y,z);
    label.rotation.y=angle;
    for(let i=0;i<3;i++){
      const len=width*(.49+.39*r());
      box(label,ink,(len-width*.8)*.5,.022-i*.021,0,len,.007+r()*.006,.003).rotation.z=(r()-.5)*.08;
    }
    weld(T,label);
  }
  await breathe(); if(realFiles){
    censor(files,.261,.752,-.189,-.174,.195);
    censor(files,.94,.752,-.169,.099,.195);
  }
  await breathe(); for(let i=0;i<4;i++) {
    const drawer=files.getObjectByName('drawer_'+i);
    if(drawer) {
      drawers.push({drawer,z:drawer.position.z});
      if(realFiles)censor(drawer,0,.056,.051,0,.17);
    }
  }
  await breathe(); const leaf=kit.screen(.228,.314,(c,w,h)=>{
    c.fillStyle='#baa171';c.fillRect(0,0,w,h);c.fillStyle='#120f09';
    for(let j=0;j<15;j++) {
      if(j===4 || j===11) continue;
      c.fillRect(21,40+j*17,100+r()*97,10+r()*3);
    }
    for(let j=0;j<950;j++){
      c.fillStyle=j%2?'#1a12092e':'#e7ce9b42';c.fillRect(r()*w,r()*h,1+r()*2,1+r()*2);
    }
  },{px:256,k:.42});
  await breathe(); const stock=leaf.material;
  await breathe(); leaf.material=new T.MeshStandardMaterial({color:'#ded0aa',map:stock.map,roughness:.52,emissive:'#796547',emissiveIntensity:.38,emissiveMap:stock.map});
  await breathe(); stock.dispose();
  await breathe(); const fleet=paperFleet(T,scene,leaf.material,owned,phone,calm);
  await breathe(); hits.push(fleet.group);
  await breathe(); for(let i=0;i<32;i++) {
    const o=leaf.clone(), x=-3.35+r()*2.27, z=.33+r()*2.21;
    at(papers,o,x,.204+i*.00016,z);o.rotation.set(-pi/2,0,r()*pi);
    o.geometry=o.geometry.clone();
  }
  await breathe(); scene.add(weld(T,papers));hits.push(papers);
  await breathe(); const stand=at(scene,new T.Group(),phone?.42:-.02,phone?0:-.045,phone?4.35:4.98);stand.rotation.y=.12;
  await breathe(); { const lid=.62;for(const [y,h,m] of [[.18,.40,enamelBox],[.50,.22,enamelBox]])box(stand,m,0,y,0,1.02,h,.62);
    box(stand,steel,0,lid,0,1.08,.03,.68);for(const x of [-.50,.50])box(stand,steel,x,.32,.31,.035,.62,.035);box(stand,steel,0,.50,.335,.30,.035,.03);
    for(let i=0;i<9;i++)tube(stand,steel,-.48+i*.12,lid+.018,.31,.008,.01); weld(T,stand); }
  await breathe(); const folder=dossier(T,kit,owned);at(stand,folder,.02,.70,.02);folder.rotation.set(phone?.62:.44,-.10,-.02);folder.scale.setScalar(phone?1.35:1.34);folder.userData.folio=0;
  await breathe(); box(stand,tools.ivory,0,.665,-.16,.86,.05,.16);box(stand,red,.05,.715,-.19,.74,.05,.13).rotation.y=.05;hits.push(folder);
  await breathe(); scene.traverse(o=>{if(o.isPointLight)o.castShadow=false;});
  await breathe(); if(hard.shadow)hard.shadow.needsUpdate=true;
  // Dot takes hold of the drum at its near end
  await breathe(); scene.updateMatrixWorld(true);
  await breathe(); const barrel=new T.Box3().setFromObject(drum||machine),grip=V(lerp(barrel.min.x,barrel.max.x,drum?.70:.5),lerp(barrel.min.y,barrel.max.y,.80),barrel.max.z-.05);
  await breathe(); const reach=reachFor(pool,grip,SIZE), reachAt=k=>reachFor(pool,grip,SIZE,k);
  await breathe(); const camera={pos:V(phone?-.27:-.72,phone?1.85:1.42,7.49),look:V(phone?.76:.22,phone?.72:1.38,-1.15),fov:38,phoneFov:73,sway:calm?0:.014};
  await breathe(); rack.updateMatrixWorld(true);
  await breathe(); const screen=rack.getObjectByName('screen_0')||rack;
  await breathe(); const look=new T.Box3().setFromObject(screen).getCenter(V());
  await breathe(); const focus={pos:V(-.49,.002,1.32).add(look),look:look.clone().add(V(0,phone?-.056:-.053,0)),fov:35,phoneFov:78};
  await breathe(); const demo=transmission(ctx,rack,desk,focus,camera,scene);
  await breathe(); demo.onFile=fleet.mark;
  // App checks the demo before place.click; don't let a CRT behind a file steal the tap.
  await breathe(); const controls=demo.object;
  await breathe(); const trigger=new T.Object3D();
  await breathe(); trigger.raycast=(ray,out)=>{
    const hit=ray.intersectObjects(controls,true)[0];
    if(hit && !(ray.intersectObjects(hits,true)[0]?.distance<hit.distance))out.push(hit);
  };
  await breathe(); demo.object=trigger;
  // Do not redraw sub-pixel fittings in the half-size water or Dot's cube.
  await breathe(); const fine=[], cubeOnly=[];
  await breathe(); scene.traverse(o=>{
    if(/^(card_|lamp_\d|drawer_|plug_|brush_|roller|arm_judge|dial$)/.test(o.name))fine.push(o);
  });
  await breathe(); cubeOnly.push(files,door,haze,papers,desk,bot,shell,fleet.group);
  await breathe(); const skipped=[];
  // Hide shapes, never lamps: if a pass has a different number of lights, every shader in the room is built a second time.
  await breathe(); const shapes=list=>list.flatMap(g=>{
    const lit=o=>{let l=false;o.traverse(x=>{l||=x.isLight;});return l;}, out=[];
    if(!lit(g))return [g];
    g.traverse(o=>{if((o.isMesh||o.isPoints||o.isLine)&&!lit(o))out.push(o);});return out;
  });
  await breathe(); const inChrome=shapes(cubeOnly), inWater=shapes([files,door,shell,haze]), small=shapes(fine);
  await breathe(); scene.onBeforeRender=(_r,_s,c)=>{
    if(c===ctx.camera||c.layers.isEnabled(5))return;
    for(const o of small)if(o.visible){skipped.push(o);o.visible=false;}
    // Distorted water only needs the big shapes; save the real props for the shot.
    const omit=c.layers.isEnabled(1)?inChrome:inWater;
    for(const o of omit)if(o.visible){skipped.push(o);o.visible=false;}
  };
  await breathe(); scene.onAfterRender=()=>{while(skipped.length)skipped.pop().visible=true;};
  await breathe(); const strain=f=>ease(span(f,.4,2.6))*(1-ease(span(f,2.75,3.25)));
  await breathe(); let age=0, reel=0, open=-1, next=0, light=1;
  await breathe(); const canvas=ctx.app.renderer.domElement;
  function point(e) {
    ctx.pointer.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);
  }
  function hover(e) {
    if(ctx.app.demoOpen||e.pointerType==='touch')return;
    point(e);
    canvas.style.cursor=ctx.app.hit(hits)||ctx.app.hit(controls)?'pointer':'';
  }
  function leave(){
    ctx.dot.visible=true;
    canvas.removeEventListener('pointerdown',point);
    canvas.removeEventListener('pointermove',hover);
    canvas.style.cursor='';
  }
  return {
    scene,camera,demo,sweeper,bot,reachAt,bed:'bunker',exposure:1.48,bloom:.21,cards:false,
    dot:{at:pool,shape:reach,size:SIZE,look:grip,floor:0},
    /** For the journeys: how much of the work light is on, and how far the rings from the splash have run (-1 for none). */
    arrival(k,rings=-1){
      light=k;age=0;
      if(mirror)mirror.material.uniforms.impact.value=rings;
    },
    /** Only the work light, for a shot that wants the room dark around it. */
    dim(k){light=k;},
    enter(){
      age=0;light=1;if(mirror)mirror.material.uniforms.impact.value=-1;
      canvas.addEventListener('pointerdown',point);
      canvas.addEventListener('pointermove',hover);
      // the way out passes every room again: fetch what is standing in them while the files are being read
      if(!ctx.calm&&!warmed){warmed=true;setTimeout(()=>import('../ways/rise.js').then(async m=>{await m.rehearse?.(ctx,scene);await m.prepare?.(ctx,this);}).catch(()=>{}),2500);}
    },
    leave,
    click(){
      const hit=ctx.app.hit(hits);
      if(!hit)return;
      open=next%4;
      for(let o=hit.object;o;o=o.parent){
        if(o.name.startsWith('drawer_'))open=Number(o.name.slice(-1));
        if(o.userData.folio!=null)next=o.userData.folio;
      }
      demo.read(next);next=(next+1)%6;
    },
    update(t,dt){
      if(ctx.app.mode==='way')demo.update(t,dt);
      age+=dt;reel+=dt*demo.speed;
      fleet.update(t,dt,ctx.app.demoOpen);
      if(ctx.app.mode==='stay'){
        ctx.dot.visible=!(ctx.app.demoOpen&&demo.focus===focus&&ctx.app.zoom>.93);
        ctx.dot.glow=.008;
        // the arm takes the strain each time the drum tries
        const pull=calm?0:strain(t%5.6)*.06, U=ctx.dot.u;
        if(ctx.dot.shape==='custom'&&ctx.dot.m>=1)for(let i=0;i<ARM;i++) {
          const a=reach.limbs[i],k=q=>Math.sin(pi*q/ARM)*((calm?0:.016*Math.sin(t*1.3-q*.7))+pull);
          U.uA.value[i].y=a[1]+k(i);U.uB.value[i].y=a[5]+k(i+1);
        }
      }
      if(!calm){
        papers.position.x=Math.sin(t*.35)*.055;
        papers.rotation.y=.018*Math.sin(t*.27);
        papers.position.y=.003*Math.cos(t*1.37);
      }
      const notice=ease(span(age,.69,2.18));
      for(const [joint,a,b] of joints) joint?.quaternion.slerpQuaternions(a,b,notice);
      for(let i=0;i<drawers.length;i++){
        const d=drawers[i];
        d.drawer.position.z+=(d.z+(ctx.app.demoOpen&&open===i?.217:0)-d.drawer.position.z)*Math.min(1,dt*7);
      }
      if(!ctx.app.demoOpen)open=-1;
      const beat=t%4.8;
      for(let i=0;i<lamps.length;i++){
        const offset=i<6?.31*i:2.05+(11-i)*.33;
        const f=(beat-offset+4.8)%4.8;
        const k=calm?.38:Math.sin(pi*span(f,0,1.08))**2;
        const pilot=i===2||i===9?1.74:.125;
        lamps[i].color.setRGB(1,.264,.017).multiplyScalar((i===8?0:pilot+12*k)*demo.power);
      }
      if(!calm && slips.length) {
        // it strains, nearly goes, and slips back. Every third try it makes it.
        if(drum){const go=t%16.8>11.2,f=t%5.6,m=Math.floor(t/16.8);drum.rotation.x=-pi/8*(m+(go?ease(span(f,.4,3.1)):strain(f)*.62))+(strain(f)>.3&&!go?.004*Math.sin(t*37):0);}
        if(arm)arm.rotation.z=.107*Math.sin(pi*span(beat,2,2.53))**2;
        for(let i=0;i<slips.length;i++)slips[i].card.position.x=slips[i].x+.029*Math.sin(pi*span(beat,.154*i,.154*i+1.17))**2;
      }
      if(hand)hand.rotation.z=-.10472*(calm?t:Math.floor(t)+ease(span(t%1,.81,.99)));
      if(reels[0])reels[0].rotation.z=-reel*1.53;
      if(reels[1])reels[1].rotation.z=-reel*1.82;
      swell.value=calm?t*.10:t*.55;
      const turn=calm?.55:.16+.84*Math.pow(.5+.5*Math.cos(t*1.35),3);
      beacon.intensity=52*turn;spill.light.intensity=120*turn;dome.color.setRGB(9,.5,.12).multiplyScalar(.25+turn);
      const lit=calm?light:light*(.965+.035*Math.sin(t*2.1));
      hard.intensity=240*lit;hot.color.setRGB(26,17.6,9.2).multiplyScalar(.03+.97*lit);cone.material.uniforms.k.value=.05*lit;
      rig.rotation.z=calm?0:.018*Math.sin(t*.9);
      key.intensity=9*demo.power;amber.intensity=(realDesk?1.64:2.4)*light*demo.power;
      if(filament)filament.material.color.setRGB(5,1.36,.11).multiplyScalar(light*demo.power);
      sign.scale.x=1.17/sign.w;
      sign.update(t,calm);haze.update(t);
    },
    dispose(){
      leave();sign.dispose();demo.dispose();ink.dispose();
      for(const resource of owned)resource.dispose();
      for(const o of scene.children)if(o.name==='card')o.material.dispose();
      filament?.material.dispose();
      for(const o of [leaf,tide,machine.getObjectByName('dial_face')]) {
        o?.material.map.dispose();o?.material.dispose();
      }
      scene.environment.dispose();for(const m of lamps)m.dispose();
    },
  };
}
