import * as T from 'three';
import { breathe } from '../engine/breathe.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { Batch, slab, rbox, hoop, tube, cyl, lathe, bolt, tinted, windows } from '../demos/kinetic.js';
import salon, { SHELF } from '../demos/iris.js';
import { rng, ease, clamp, damp, lerp } from '../engine/maths.js';
import { loadFace } from '../engine/signs.js';

const V=(x,y,z)=>new T.Vector3(x,y,z), half=Math.PI/2;
const bottle = {melt:.088,limbs:[[0,.6,0,.097,0,.92,0,.079],[0,.92,0,.117,0,.96,0,.112],
  [0,.18,0,.222,.01,.56,0,.207],[0,.06,.08,.15,-.32,.035,.21,.068],
  [-.32,.035,.21,.068,-.56,.027,.297,.042],[-.56,.027,.297,.042,-.796,.033,.234,.048],
  [-.796,.033,.234,.048,-.93,.028,.093,.024],[.02,.041,-.07,.121,.41,.035,.07,.05]],
  slabs:[[0,.046,0,.331,.083,.265,0,1]]};

function canvas(w,h,paint) {
  const c=document.createElement('canvas'); c.width=w; c.height=h; paint(c.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(c); tex.colorSpace=T.SRGBColorSpace; tex.anisotropy=4;
  return tex;
}

function silver(r) {
  return canvas(1024,640,(x,w,h)=>{
    x.fillStyle='#cfc2ac13'; x.fillRect(0,0,w,h);
    for(let i=0;i<9500;i++) {
      const a=r()*w,b=r()*h, d=Math.min(a,w-a,b,h-b);
      if (d>r()**4*128+3 && r()<.92) continue;
      x.fillStyle=d>30 ? '#e9ebe52b' : r()<.65?'#392419cc':'#decbaa99';
      x.beginPath(); x.ellipse(a,b,.5+r()*4,.6+r()**3*11,-.3,0,7); x.fill();
    }
    for(let i=0;i<128;i++) {
      x.strokeStyle='#f9f3cb14'; x.lineWidth=r()*1.4;
      x.beginPath(); x.arc(254+r()*206,634+r()*144,r()*570+170,3.4+r(),5+r()); x.stroke();
    }
    for(let i=0;i<5;i++) {
      x.strokeStyle='#fff2d9a1'; x.beginPath(); x.moveTo(984,443);
      for(let j=1;j<=11;j++) x.lineTo(984+j*Math.sin(i*1.36)*14+r()*7,443+Math.cos(i*1.36)*17*j+r()*5);
      x.stroke();
    }
  });
}

function labels(r) {
  const tex=canvas(1024,512,(x)=>{
    const titles=['Quince','BAY RUM','Mallow','JUNIPER','Rose','TAR','Bitter orange','CLOVE'];
    titles.forEach((name,i)=>{
      x.save(); x.translate(i%4*256,i<4?0:256);
      x.fillStyle=['#ecc48e','#142d27','#c96b3c','#d6c9a2'][i%4]; x.fillRect(5,0,246,256);
      x.strokeStyle=x.fillStyle=i%4===1?'#dcba73':'#342418';
      x.lineWidth=4; x.strokeRect(13,10,230,236);
      x.textAlign='center'; x.font='bold 16px Georgia'; x.fillText('N I G H T    B A T H',128,40);
      x.beginPath(); x.ellipse(128,90,27,34,.16,0,7); x.stroke();
      x.font='italic 37px Georgia'; x.fillText('B',128,103);
      x.font=i%2?'bold 30px Futura':'italic 37px Georgia'; x.fillText(name,128,172,206);
      x.fillRect(66,191,124,2); x.font='17px Georgia'; x.fillText('Hand blended',128,220);
      for(let k=0;k<75;k++) x.clearRect(r()*255,r()**7*220,r()*18,r()*21);
      x.beginPath(); x.moveTo(255,255); x.lineTo(222,255); x.lineTo(255,188); x.closePath();
      x.globalCompositeOperation='destination-out'; x.fill(); x.restore();
    });
  });
  return new T.MeshStandardMaterial({map:tex, alphaTest:.35, roughness:.68});
}

function chairFallback(kit,M) {
  const b=new Batch(), leather=kit.mat('paint',{color:'#50201c',rough:.41,grime:.85});
  b.add(lathe([[0,0],[.37,0],[.39,.025],[.26,.1],[.105,.17],[.095,.47]]),M.iron);
  b.add(rbox(.65,.18,.59,.09,3),leather,0,.52,0);
  b.add(rbox(.62,.56,.15,.07,3),leather,0,.84,-.27,-.16);
  b.add(rbox(.31,.17,.16,.065,3),leather,0,1.24,-.35);
  for (const q of [-1,1]) {
    b.add(slab(.033,.26,.035),M.brass,.076*q,1.12,-.34);
    b.add(tube([[.32*q,.5,-.18],[.36*q,.72,-.18],[.36*q,.72,.18],[.29*q,.5,.24],[.24*q,.18,.43]],.027),M.iron);
    b.add(rbox(.095,.083,.48,.037,3),leather,.36*q,.77,0);
    for(let i=0;i<3;i++) b.add(rbox(.099,.086,.036,.019),M.tape,.36*q,.77,.09+i*.036,0,.04,i*.05);
    for(let i=0;i<5;i++) b.add(bolt(.009),M.brass,.261*q,.68+i*.081,-.182-i*.013);
  }
  b.add(rbox(.52,.04,.23),M.iron,0,.18,.49,.32);
  return b.done();
}

export default async function barber(ctx,plan) {
  const {kit,phone,calm,dot,app}=ctx, scene=new T.Scene(), r=rng(307);
  await breathe(); const models=Promise.all([kit.model('barber-chair'), kit.model('sweeper-cracked')]);
  await breathe(); scene.environment=kit.ambient('#a99f89','#6a3930','#23171a',.84);
  await breathe(); scene.background=new T.Color('#071722'); scene.fog=new T.FogExp2('#09202b',.044);
  await breathe(); const M={oak:kit.mat('wood',{color:'#603321',damp:.86}), dark:kit.mat('rubber'),
    iron:kit.mat('metal',{color:'#58625f',rust:.41}), brass:kit.mat('metal',{color:'#c89a57',rust:.23}),
    tile:tinted(kit,'tile',{grime:.68,damp:.6}),cream:kit.mat('paint',{color:'#dfc59e',grime:.65}),
    tape:kit.mat('fabric',{color:'#877a68'}), tube:kit.glow('#ffb280',1.62), glass:kit.glass(),
    amber:tinted(kit,'paint',{rough:.19,grime:.27,metal:.18}),label:labels(r)};
  await breathe(); const b=new Batch(), add=(mesh,x,y,z)=>{scene.add(mesh);mesh.position.set(x,y,z);return mesh;};
  await loadFace('blackletter');
  await breathe(); const sign=add(kit.signFor('barber',{h:.46,chip:.6,colour:'#ffc257',taped:0}),.05,2.167,.177);
  await breathe(); const neon=add(kit.signFor('barberneon',{text:'ALL NIGHT',h:.139,up:false,k:.56,dead:[],dying:[4]}),-.27,1.682,.187);
  await breathe(); const mirror=add(new Reflector(new T.PlaneGeometry(1.72,1.11),{
    textureWidth:phone?512:1024,textureHeight:phone?896:576,color:0xc1aba3, multisample:0, clipBias:.001
  }),.05,1.83,.14);
  await breathe(); mirror.name='mirror'; kit.mirrors.add(mirror);
  await breathe(); const damage=new T.Mesh(new T.PlaneGeometry(1.715,1.1),new T.MeshBasicMaterial({
    map:silver(r),transparent:true,depthWrite:false}));
  await breathe(); damage.position.z=.009; mirror.add(damage);
  await breathe(); const slip=kit.screen(.234,.152,(x,w,h)=>{
    x.fillStyle='#cbaf78'; x.fillRect(0,0,w,h);
    x.fillStyle='#48251c'; x.font='italic 61px Georgia';
    x.fillText('Friday',35,93); x.fillText('11:00',108,234);
    x.fillRect(24,122,w-48,4); x.fillRect(24,265,w-48,4);
  },{px:512,k:.66});
  await breathe(); slip.position.set(.696,-.348,.016); slip.rotation.z=.14; mirror.add(slip);
  await breathe(); b.add(slab(.087,.033,.006),M.tape,.726,1.56,.161,0,0,-.21);
  await breathe(); b.add(slab(5.6,4,.12),kit.mat('plaster',{grime:.83,damp:.85}),1.78,2,-.106);
  await breathe(); for (let y=0;y<15;y++) for(let i=0;i<23;i++) { if(!i) await breathe();
    const z=r()*.007;
    b.add(rbox(.235,.233,.028,.006),M.tile,-.98+i*.24,.12+y*.24,z,0,0,r()*.008,1,
      y===5?'#d7a05c':y<5?'#184248':r()<.06?'#837757':'#81765c');
  }
  await breathe(); for (const x of [-3.38,-1.16,3.38]) {
    b.add(slab(.16,3.7,.23),M.oak,x,1.85,-.12);
    b.add(slab(.025,3.7,.25),M.brass,x+.061,1.85,-.114);
  }
  // The room opposite, seen in the silver, and the street through the doorway.
  await breathe(); const lit=windows(kit);
  await breathe(); for(const z of [-10,5.8]) {
    b.at(-1,0,z,z>0?Math.PI:0);
    b.add(slab(20,10,.16),kit.mat('concrete',{color:'#18292c'}),0,3,-.34);
    for(let i=-7;i<=7;i++) for(let j=0;j<5;j++) {
      b.add(new T.PlaneGeometry(1.03,1.58),lit,i*1.36,1+j*2,-.12,0,0,0,1,
        r()<.35?'#6f918c':r()<.45?'#182734':'#eeaa84');
      b.add(slab(.05,1.7,.06),M.iron,i*1.36,1+j*2,-.07);
      for(let k=0;k<4;k++) b.add(slab(1.18,.041,.11),M.iron,i*1.36,1.75+j*2-k*.09,-.02);
    }
  }
  await breathe(); b.at();
  await breathe(); for (let i=0;i<12;i++) b.add(slab(.4,3.45,.055),M.oak,-3.57+i*.39,1.7,5.47);
  await breathe(); for (let i=0;i<18;i++) b.add(slab(.024,1.76,.1),M.brass,1.4+i*.09,1.87,5.32);
  await breathe(); b.add(slab(1.89,.035,.16),M.tube,1.32,2.59,5.14);
  await breathe(); b.add(slab(14,.12,14),kit.mat('tile',{color:'#222222',rough:.21,damp:.84}),0,-.06,0);
  await breathe(); b.add(slab(10,.14,7),M.oak,0,3.53,2.5);
  await breathe(); b.add(slab(4.6,.93,.73),M.oak,1.06,.47,.3);
  await breathe(); b.add(slab(4.68,.105,.84),M.dark,1.06,.054,.316);
  await breathe(); b.add(slab(4.68,.025,.857),M.brass,1.06,.093,.316);
  await breathe(); const grit=kit.litter(4.61,.28,28,{seed:47}); add(grit,1.06,0,.858);
  await breathe(); for(let j=0;j<3;j++) for(let i=0;i<5;i++) {
    const x=-.75+i*.91, z=.7+(j===0&&i===1?.19:0);
    b.add(rbox(.896,.277,.09),M.oak,x,.17+j*.3,z);
    b.add(slab(.804,.006,.01),M.brass,x,.284+j*.3,z+.045);
    if(i===2&&j===2) {
      b.add(bolt(.012),M.iron,x,.17+j*.3,z+.046);
      b.add(hoop(.049,.008,19,6),M.tape,x,.132+j*.3,z+.061);
    } else {
      b.add(cyl(.032,.043,.065),j===1&&i===3?M.iron:M.brass,x,.17+j*.3,z+.07,half);
      b.add(hoop(.028,.004,16,5),M.dark,x,.17+j*.3,z+.102);
    }
  }
  await breathe(); b.add(rbox(4.65,.085,.89,.027),kit.mat('tile',{color:'#deba96',grime:.75}),1.06,.958,.405);
  await breathe(); b.add(slab(4.61,.019,.02),M.brass,1.06,.947,.853);
  await breathe(); for(const q of [-1,1]) {
    const x=.05+q*.92;
    b.add(rbox(.126,1.34,.18),M.oak,x,1.83,.093);
    b.add(rbox(.026,1.28,.046),M.brass,x-q*.059,1.83,.174);
    b.add(rbox(1.94,.099,.13),M.oak,.05,1.83+q*.61,.08);
    b.add(slab(1.77,.017,.07),M.brass,.05,1.83+q*.558,.142);
    for(let i=0;i<6;i++) {
      b.add(cyl(.055,.058,.066),M.brass,x,1.35+i*.19,.208,half);
      const dead=i===3&&q<0;
      b.add(new T.SphereGeometry(.053,16,10),dead?M.iron:M.tube,x,1.35+i*.19,.257);
    }
  }
  await breathe(); const jar=(x,y,z,k,which)=>{
    const rot=(r()-.5)*.48;
    b.at(x,y,z,rot);
    const col=['#713520','#974321','#193f37','#b49b68','#2b575c','#462827','#bf8057','#715739'][which];
    b.add(lathe([[0,0],[.056,0],[.062,.014],[.062,.155],[.058,.176],[.04,.19],[.025,.195],[.023,.229],[0,.23]],20),M.amber,0,0,0,0,0,0,k,col);
    if(which!==2) b.add(cyl(.031,.032,.039),which%2?M.brass:M.dark,0,.226*k,0,0,0,0,k);
    if(which%3===1) {
      b.add(cyl(.01,.01,.038),M.brass,0,.262*k,0,0,0,0,k);
      b.add(rbox(.081,.015,.02,.005),M.dark,.019*k,.281*k,0,.01,rot,0,k);
    }
    const label=new T.CylinderGeometry(.0626,.0626,.094,14,1,true,-1.28,2.56),uv=label.attributes.uv;
    for(let i=0;i<uv.count;i++) uv.setXY(i,(which%4+uv.getX(i))/4,(1-(which>>2)+uv.getY(i))/2);
    b.add(label,M.label,0,(.077+r()*.022)*k,0,0,0,rot*.17,k);
    b.at();
  };
  await breathe(); for(let j=0;j<5;j++) {
    const y=1.02+j*.414;
    b.add(rbox(2.27,.044,.38,.011),M.oak,2.18,y,.211,0,0,.003);
    b.add(slab(2.29,.019,.03),M.brass,2.18,y,.41);
    b.add(slab(2.14,.018,.08),M.tube,2.18,y-.025,.26);
    for(let i=0;i<13;i++) if (r()>.13)
      jar(1.21+i*.165,y+.025,.22+r()*.066,.69+r()*.47,r()*8|0);
  }
  await breathe(); const spacing=.247, start=-.92, count=11, odd=7, home=V(start+odd*spacing,1.005,.652);
  // A squeeze bulb stolen from a perfume atomiser. Its nozzle just fits
  // over the neck of the extra bottle.
  await breathe(); b.add(cyl(.047,.046,.045,22),M.brass,home.x,1.376,.652);
  await breathe(); b.add(cyl(.019,.023,.122,14),M.brass,home.x,1.392,.719,half);
  await breathe(); b.add(hoop(.02,.005,20,6),M.dark,home.x,1.392,.782);
  await breathe(); b.add(tube([[home.x,1.385,.64],[.69,1.41,.608],[.538,1.34,.545],[.439,1.31,.487]],.011),M.dark);
  await breathe(); const bulb=add(new T.Mesh(new T.SphereGeometry(.072,24,16),kit.mat('rubber',{color:'#6f3029'})),.392,1.295,.486);
  await breathe(); bulb.scale.set(1,.81,.72);
  await breathe(); for (let i=0;i<count;i++) if(i!==odd)
    jar(start+i*spacing,1.006,.646,1.18+r()*.34,[0,1,2,3,5][SHELF[i]]);
  // Hair collects against the upstand and the feet of the jars.
  await breathe(); const hair=[];
  await breathe(); for(let i=0;i<1600;i++) {
    const x=r()<.48?r()*4.4-1.1:r()<.5?-.95+r()*.34:1.65+r()*.44;
    const z=.14+r()**2*.69, a=r()*6.28, l=.016+r()*.054;
    for(let j=0;j<4;j++) for (const t of [j,j+1]) hair.push(x+l*Math.sin(a+t*.48),1.0023,z+l*Math.cos(a+t*.48));
  }
  await breathe(); const strands=new T.BufferGeometry(); strands.setAttribute('position',new T.Float32BufferAttribute(hair,3));
  await breathe(); scene.add(new T.LineSegments(strands,new T.LineBasicMaterial({color:'#271815',transparent:true,opacity:.72})));
  await breathe(); const rail=new Batch();
  await breathe(); for (let i=0;i<2;i++) rail.add(cyl(.013,.013,3.1,12),M.iron,.41,1.88+i*.073,.445,0,0,half);
  await breathe(); for (const x of [-1.03,1.91]) rail.add(slab(.047,.133,.45),M.brass,x,1.919,.23);
  await breathe(); const carriage=rail.done(); scene.add(carriage);
  await breathe(); const eyeB=new Batch();
  await breathe(); eyeB.add(rbox(.31,.154,.15,.03),M.iron,0,.188,-.106);
  await breathe(); eyeB.add(cyl(.145,.147,.21,40),M.brass,0,0,-.042,half);
  await breathe(); eyeB.add(hoop(.123,.022,40),M.dark,0,0,.068);
  await breathe(); eyeB.add(hoop(.114,.009,40),kit.glow('#78e3ea',1.5),0,0,.087);
  await breathe(); eyeB.add(new T.SphereGeometry(.109,36,20),kit.glass({opacity:.38,color:'#9ff6ff'}),0,0,.069);
  await breathe(); for(let i=0;i<24;i++) eyeB.add(bolt(.009),M.iron,.137*Math.cos(i*.2618),.137*Math.sin(i*.2618),.069);
  await breathe(); const eye=add(eyeB.done(),start,1.72,.595);
  await breathe(); const lens=new T.Mesh(new T.SphereGeometry(.078,32,20),kit.mat('paint',{color:'#071c24',rough:.09}));
  await breathe(); lens.position.z=.084; eye.add(lens);
  await breathe(); const iris=new T.Mesh(hoop(.043,.01,32),kit.glow('#6affff',2.2)); iris.position.set(0,-.015,.181); eye.add(iris);
  await breathe(); const scanner=kit.spot('#76f6ff',.55,[0,1.68,.79],[0,1.05,.63],{angle:.22,soft:.5});
  await breathe(); const fan=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{pulse:{value:0}},
    vertexShader:`varying vec2 p;void main(){p=uv; vec3 v=vec3(position.x*(.26-.25*uv.y),-.68+.62*uv.y,.21);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);}`,
    fragmentShader:`varying vec2 p; uniform float pulse;void main(){
      float edge=pow(abs(p.x*2.-1.),12.);
      gl_FragColor=vec4(mix(vec3(.12,.85,1.),vec3(1.,.29,.08),pulse),(.23+.67*edge+.26*p.y));}`
  }));
  await breathe(); eye.add(fan);
  await breathe(); scene.add(scanner);
  await breathe(); const display=kit.screen(.75,.228,(x,w,h,n)=>{
    x.fillStyle='#071518'; x.fillRect(0,0,w,h);
    x.textAlign='center'; x.font='600 43px "CMU Bright"'; x.fillStyle=n===count?'#ff9b5d':'#8cd9d9';
    x.fillText(n===count?'One too many':'Shelf count',w/2,56);
    x.font='bold 67px "DIN Condensed", monospace'; x.fillText(`${String(n).padStart(2,'0')} / 10`,w/2,126);
    x.fillStyle='#111619bb'; for(let i=4;i<h;i+=5) x.fillRect(0,i,w,1);
    x.fillRect(111,0,3,h);
  },{k:1.29});
  await breathe(); if(phone)display.scale.setScalar(1.29);
  await breathe(); const dx=phone?.14:1.643, dy=phone?2.69:1.744;
  await breathe(); add(display,dx,dy,.526); b.add(rbox(phone?1.08:.84,phone?.39:.32,.104),M.iron,dx,dy,.464,0,0,-.02);
  await breathe(); if (phone) for(const q of [-1,1]) b.add(slab(.052,.069,.47),M.iron,dx+.31*q,dy,.204);
  await breathe(); scene.add(kit.card(.175,.79,'#baf4ff',7,[.985,1.22,.98],home.toArray()),
    kit.card(.115,.69,'#fff3c7',6,[.602,1.243,.88],home.toArray()),
    kit.card(.88,.079,'#fdfdfd',8,[.696,1.64,.94],home.toArray()));
  // A jammed spiral drum, inside the stationary cracked cover.
  await breathe(); const poleX=-1.224;
  await breathe(); const stripes=canvas(512,512,(x,w,h)=>{
    x.fillStyle='#f8e8ca'; x.fillRect(0,0,w,h);
    for(let i=-6;i<6;i++) {
      x.strokeStyle=i%2?'#b21225':'#143c58'; x.lineWidth=50;
      x.beginPath(); x.moveTo(0,i*128); x.lineTo(w,i*128+256); x.stroke();
    }
    for(let i=0;i<850;i++){x.fillStyle='#51230f44';x.fillRect(r()*w,r()*h,r()*2,r()*14);}
  });
  await breathe(); const pole=add(new T.Mesh(new T.CylinderGeometry(.128,.128,1.19,40,1,true),
    new T.MeshBasicMaterial({map:stripes})),poleX,1.94,.41);
  await breathe(); b.add(cyl(.142,.142,1.22,40,true),M.glass,poleX,1.94,.41);
  await breathe(); for(const q of [-1,1]) {
    const y=1.94+.62*q;
    b.add(cyl(.16,.16,.111,32),M.brass,poleX,y,.41);
    b.add(hoop(.148,.019),M.iron,poleX,y+q*.052,.41,half);
    b.add(slab(.095,.061,.5),M.iron,poleX,y,.14);
  }
  await breathe(); b.add(new T.SphereGeometry(.144,28,18),M.tube,poleX,2.666,.41);
  await breathe(); b.add(tube([[-1.32,1.48,.52],[-1.26,1.62,.55],[-1.29,1.64,.54],[-1.2,1.72,.55]],.002),M.dark);
  await breathe(); const [chair,sweeper]=await models;
  await breathe(); if(chair) chair.getObjectByName('barber-pole')?.removeFromParent();
  await breathe(); const seat=add(chair||chairFallback(kit,M),1.69,.006,1.37); seat.rotation.y=-.6;
  await breathe(); if(chair) {
    const wear=new Batch();
    wear.add(tube([[-.16,.801,-.106],[-.19,.789,-.105],[-.203,.81,-.106],[-.25,.78,-.113]],.008,14),M.dark);
    for(let i=0;i<3;i++) wear.add(slab(.015,.063,.007),M.tape,-.187-i*.023,.80,-.099,.15,0,i*.18-.27);
    seat.add(wear.done({cast:false}));
  }
  await breathe(); const lamp=add(sweeper||new T.Mesh(cyl(.26,.32,.23,26),M.cream),-1.64,sweeper?0:.12,-.76);
  await breathe(); const street=kit.rain(1150,[6,6,5],{length:.19}); add(street,-2,0,-3.5);
  await breathe(); const steam=kit.mist(9,[3.5,1.2,.3],{k:.68,opacity:.09,size:1.18,rise:.16,color:'#ffcdab'});
  await breathe(); add(steam,.53,1.02,.69);
  await breathe(); scene.add(b.done({cast:false}),kit.cables([-1.11,3.24,.09],[3.12,3.19,.3],5,{sag:.12,seed:33}));
  await breathe(); scene.add(kit.spot('#ffb382',43,[.82,3.25,1.56],[.58,1.17,.33],{angle:.84}),
    kit.spot('#ff8755',17,[2.37,2.95,1.68],[2.02,1.4,.21],{angle:1.05}),
    kit.spot('#6de1fa',phone?24:61,[-2.31,2.88,-2.33],[-1.87,0,1],{angle:.84}));
  await breathe(); add(new T.PointLight('#ff955d',3.3,3),-.79,1.97,.69);
  await breathe(); add(new T.PointLight('#ff696c',2.1,3),2.4,1.81,2.33);
  await breathe(); add(new T.PointLight('#86d8fa',2.1,2.4),-2.12,.56,-.36);
  await breathe(); const camera=phone?{pos:V(-.33,2.19,4.81),look:V(.09,.96,.25),fov:44,phoneFov:71,sway:.012}:
    {pos:V(-1.34,2.34,3.77),look:V(-.029,1.468,.34),fov:39,phoneFov:76,sway:.012};
  await breathe(); const demo=salon(ctx,{scene,mirror,eye,carriage,fan,start,spacing,odd,bottle,home,count:n=>display.paint(n)});
  await breathe(); let elapsed=0, last=-1, revealed=false;
  return {scene,camera,cards:false,bed:'rain',exposure:1.36,bloom:.19,demo,mirror,eye,bulb,
    dot:{at:home,shape:bottle,size:.367,look:eye.position},
    enter(){ elapsed=0; last=-1; revealed=false; },
    update(t,dt) {
      elapsed+=dt;
      const showing=app.mode==='stay' && app.demoOpen;
      if(!showing) { carriage.position.y=damp(carriage.position.y,0,4,dt); eye.position.y=carriage.position.y+1.72; }
      scanner.visible=!showing;
      // First pass finds the ten labels. Then the lens runs back to the gap.
      const tick=(elapsed+4.19)%9.1, a=Math.min(10,tick/.425), j=Math.floor(a);
      const x=start+spacing*(j+ease(clamp((a-j)*1.56)));
      const found=tick>=4.94&&tick<7.83;
      if(!showing) eye.position.x=lerp(lerp(x,home.x,ease(clamp((tick-4.43)/.51))),start,ease(clamp((tick-7.83)/1.27)));
      sign.visible=neon.visible=slip.visible=!showing; if(!showing) fan.visible=true;
      if(!showing) fan.material.uniforms.pulse.value=found?.8+.2*Math.sin(8*t):0;
      eye.rotation.set(.11+.05*Math.sin(t*2),-.27+.065*Math.sin(t*1.7),-.023);
      scanner.position.x=eye.position.x; iris.scale.setScalar(found?.58:1);
      const n=tick>=7.83?0:found?count:j+(j<odd?1:0);
      if(n!==last&&!showing) {
        last=n; display.paint(n);
        if(n===count && app.mode==='stay' && !app.demoOpen && !calm) {
          dot.jiggle(.52); ctx.audio.note(3); revealed=true;
        }
        if (revealed && !n && app.mode==='stay') { dot.to('puddle',.53); revealed=false; }
        if (n===1 && dot.shape==='puddle' && app.mode==='stay') dot.to(bottle,.72);
      }
      const cycle=t%4.9;
      pole.rotation.y=t*.83-(calm?0:clamp((cycle-3.4)/.84)*.7*(1-ease(clamp((cycle-4.24)/.23))));
      lamp.position.z=-.65+.3*Math.sin(elapsed*.52);
      street.update(t); steam.update(t); sign.update(t,calm); neon.update(t,calm);
    },
    dispose() {
      demo.stop(); demo.dispose(); sign.dispose?.(); neon.dispose?.();
      stripes.dispose(); slip.material.map.dispose(); damage.material.map.dispose(); M.label.map.dispose(); display.material.map.dispose();
    }};
}
