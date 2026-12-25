import * as THREE from 'three';
import { rng, ease, lerp, span } from '../engine/maths.js';
import { SIGNS, face } from '../engine/signs.js';
import { Parts, hang, rooms, tower, paper, flaked } from '../places/claw.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ramp = (u, a, b) => ease(span(u, a, b));

// Distant inhabited facades. One atlas, with lit rooms recessed behind their sills.
export function skyline(kit, scene, cx = 0, z = -24, y = 0, seed = 52) {
  const p = new Parts(), r = rng(seed), R = rooms();
  const windows = new THREE.MeshBasicMaterial({ map: R.tex, color: '#e9d8bc' });
  const steel = kit.mat('metal', { color: '#27363a' }), light = kit.glow('#ff4424', 3);
  const ink = ['#0a1920','#122633','#142229'].map(c => kit.glow(c, 1));
  for (let i = 0; i < 32; i++) {
    const far = i >= 12, x = cx + (i - (far ? 21.5 : 5.5)) * 10, w = 5 + r() * 5;
    const Z = z - (far ? 26 : 0) - r() * 12, h = 25 + r() * (far ? 54 : 26);
    const top = y - 33 + h, wall = ink[i % 3];
    p.box(wall,w,h,7,x,top-h/2,Z-3.5,{r:0});
    p.box(wall,w*.5,1,3,x,top+.5,Z-2,{r:0});
    p.box(steel,.075,4,.075,x,top+2,Z-2,{r:0});
    p.box(light,.15,.19,.15,x,top+4,Z-2,{r:0});
    for (let j = 1; j * 2.7 < h; j++) {
      const Y = top - j * 2.7;
      p.box(steel,w,.13,.24,x,Y-.8,Z,{r:0});
      for (let k = .9; k < w-.7; k += 1.57) if (r() < .47)
        p.quad(windows,1.11,1.45,x-w/2+k,Y,Z+.025,R.uv(r()*16|0));
    }
  }
  p.done(scene,{cast:false});
  return () => { windows.dispose(); light.dispose(); ink.forEach(m => m.dispose()); };
}

// Shared lens at the two seams. The room remains live all the way to the cut.
export function lens(ctx, A, B, seconds, scene, start, end, travel, dispose) {
  const { dot, app } = ctx;
  const pos = V(), look = V(), dest = V(), view = { pos, look, fov: 42, phoneFov: 73 };
  const shot = { scene }, initial = A.dot.shape || dot.shape, glow = dot.glow;
  let last = null, posed;
  function pose(shape) {
    if (posed !== shape || dot.m < 1) dot.to(shape, 0);
    posed=shape;
  }
  return {
    seconds, flood: 0, dispose,
    update(u, dt, t) {
      const from = u <= start.u, to = u >= end.u, edge = from ? start : end;
      const sec = seconds * u;
      if (from || to) {
        const room = from ? A : B, a = room.camera, d = room.dot;
        const k = ramp(u, from ? 0 : 1, edge.u);
        room.update?.(t, dt);
        shot.scene = room.scene;
        dest.copy(d.at).add(edge.offset);
        pos.lerpVectors(a.pos, dest, k);
        dest.copy(d.at).add(edge.move);
        dot.position.lerpVectors(d.at,dest,k);
        look.lerpVectors(a.look,dot.position,k);
        look.y += k * edge.size * .5;
        view.fov = lerp(a.fov,42,k); view.phoneFov = lerp(a.phoneFov || a.fov*1.45,70,k);
        dot.rotation.set(0,(d.turn || 0)*(1-k),0);
        dot.scale = lerp(d.size ?? room.plan.size,edge.size,k);
        dot.floor = lerp(d.floor || 0,-.1,k);
        dot.glow = lerp(from ? glow : (d.glow ?? .12),.1,k);
        const rest = from ? initial : d.shape || 'drop';
        if (k === 0) pose(rest);
        else if (last !== u) { dot.between(rest,edge.shape,k); posed=null; }
        this.exposure = room.exposure ?? 1.7; this.bloom = room.bloom ?? .28;
        if(to && d.look)dot.look(d.look);
        edge.act?.(u, k);
      } else {
        shot.scene = scene;
        this.exposure = 1.62; this.bloom = .26;
        dot.floor = -.12; dot.rotation.set(0,0,0); dot.glow = .1;
        travel(u, sec, view, pose);
      }
      this.black = Math.max(ramp(Math.abs(u-start.u), start.fade, 0),ramp(Math.abs(u-end.u), end.fade, 0));
      app.view(null,view); last = u;
      return shot;
    },
  };
}

/** Compile a journey's set and send its pictures to the graphics chip a few at a time, so the first cut to it does not stutter. Waits at most half a second. */
export async function warmUp(ctx, scene) {
  const R = ctx.app.renderer, tick = () => Promise.race([new Promise(requestAnimationFrame),new Promise(r=>setTimeout(r,60))]);
  const job = (async()=>{ try { await R.compileAsync(scene,ctx.camera||ctx.app.camera); const seen=new Set(); scene.traverse(o=>[].concat(o.material||[]).forEach(m=>{ for(const k in m) if(m[k]?.isTexture&&m[k].image&&!m[k].isRenderTargetTexture) seen.add(m[k]); })); for(const t of seen) { R.initTexture(t); await tick(); } } catch(e) { console.debug('warm',e); } })();
  await Promise.race([job,new Promise(r=>setTimeout(r,500))]);
}

// Never dispose the engine's Dot, cached kit mats, or the shared window atlas.
export function clearSet(kit, scene) {
  const shared = new Set([...Object.values(kit._m), ...Object.values(kit._cityMats || {})]);
  scene.traverse(o => {
    if (o.name === 'dot') return;
    o.geometry?.dispose();
    if (o.material && !shared.has(o.material)) o.material.dispose();
    if (o.isInstancedMesh) o.dispose();
  });
  scene.environment?.dispose();
}

// In the lamp-matrix typeface 80 reads as BO, so here, where it has to be read, the arcade wears a clearer one.
const specs = [SIGNS.sandchef,{...SIGNS.zetamac,face:'cockpit'},SIGNS.bullet];
let ready;
/** Hang the three signs and fetch the street's furniture ahead of time, so that the journey starts at once. */
export function prepare({kit}) {
  return ready ||= Promise.all([...specs.map(s => hang(kit,s,{ h:2.3, px:1400, shadow:false })), kit.model('street-junk'), kit.model('ac-units')]);
}

/** Part of a shape: f(x,y,z) says how much of Dot is there, 0 to 1. It lets Dot drain away or pour in without ever becoming a ball. */
export function part(shape, f, shift) {
  const m = shape.melt || .1, at = (x,y,z,r) => { const k = f(x,y,z), s = shift?.(x,y,z); return [x+(s?.[0]||0), y+(s?.[1]||0), z+(s?.[2]||0), lerp(-m*1.1,r,k)]; };
  return { melt:m,
    limbs:(shape.limbs||[]).map(l => [...at(l[0],l[1],l[2],l[3]), ...at(l[4],l[5],l[6],l[7])]),
    slabs:(shape.slabs||[]).map(s => { const k = f(s[0],s[1],s[2]); return k < .03 ? [0,.2,0,0,0,0,-.4,0] : [s[0],s[1]-(1-k)*.08,s[2],s[3]*k,s[4]*Math.sqrt(k),s[5]*k,s[6],s[7]||0]; }) };
}

// Dot as light in a wire: a drawn-out streak, thick at the front.
const streak = { melt:.3, limbs:[[.42,.5,0,.03, 0,.5,0,.17],[0,.5,0,.17, -.8,.5,0,.13],[-.8,.5,0,.13, -1.7,.5,0,.05],[-1.7,.5,0,.05, -2.5,.5,0,.012]] };

const SHOP = 15, SY = 4.75, SZ = .72;                                          // how far apart the shops are, and where their signs hang
const WAKE = [[.075,.17],[.36,.455],[.645,.735]], HOLD = [.30,.585,.855];     // when Dot runs through each sign, and when it leaves it

export default async function signs(ctx,A,B) {
  const { kit, dot, audio, phone } = ctx, scene = new THREE.Scene(), p = new Parts(), r = rng(72);
  const loaded = await prepare(ctx), signs = loaded.slice(0,3), [junk,acs] = loaded.slice(3); ready = null;
  scene.environment = kit.ambient('#5d93a2','#33505a','#5a3323',1.7);
  scene.fog = new THREE.FogExp2('#0d2a35',.013);
  scene.add(kit.sky());
  const far = skyline(kit,scene,18,-34,14);
  const steel = kit.mat('metal',{color:'#4b4744',rust:.7}), rubber = kit.mat('rubber'), concrete = kit.mat('concrete',{color:'#4d5557',grime:.8,damp:.7}), tile = kit.mat('concrete',{color:'#6b5340',grime:.9,damp:.5}), teal = kit.mat('paint',{color:'#2f5558',rust:.5,grime:.8}), red = kit.mat('paint',{color:'#6e2019',rust:.4,grime:.8}), wood = kit.mat('wood',{color:'#7a5233',damp:.5,grime:.7}), brass = kit.mat('metal',{color:'#a9803a'}), silk = kit.mat('fabric',{color:'#963122',soot:.7}), cloth = kit.mat('fabric',{color:'#8a3a25',soot:.6,side:THREE.DoubleSide}), bag = kit.mat('rubber',{color:'#15191b'});
  const texs = [], own = [], warmed = [];                                           // warmed[i]: things that brighten when shop i wakes
  const picture = (w,h,draw,k=1) => { const t = paper(w,h,draw); texs.push(t); const m = new THREE.MeshBasicMaterial({map:t}); m.userData.k = k; own.push(m); return m; };
  const flatGlow = (c,k) => { const m = new THREE.MeshBasicMaterial({color:c}); m.userData.k = k; m.userData.c = new THREE.Color(c); own.push(m); return m; };
  const X = i => i*SHOP;

  /* the row of buildings, and what hangs between them */
  for (const [i,h,seed] of [[-1,30,58],[0,34,55],[1,28,56],[2,36,57],[3,33,59]]) tower(p,kit,{x:X(i),z:-4.6,w:13.6,d:8,h,seed,lit:.42,faces:[0],wall:concrete});
  for (let i=0;i<19;i++) { const x=-14+i*2.6+r()*2,y=7.4+r()*5; p.wire(rubber,[x,y,-.4],[x+3+r()*9,y+(r()-.5)*2,.3+r()],.5+r()*1.1,.014+r()*.022,16); }
  for (let i=0;i<7;i++) { const x=-10+i*7.2+r()*3; p.wire(rubber,[x,9+r()*4,-.3],[x+(r()-.5)*7,12+r()*3,15],1.6+r()*1.4,.018+r()*.018,18); }
  for (let i=-1;i<4;i++) { const x=X(i); for (const s of [-1,1]) p.cyl(steel,.07,.07,26,x+s*6.55,13,-.3,{n:8}); }
  p.box(concrete,86,.16,3.5,X(1),.05,1.35,{r:.02}); p.box(steel,86,.05,.09,X(1),.13,3.08,{r:0});
  const road = kit.wetFloor(86,17,{wet:.86,strength:1.15,rain:1.1,mat:kit.mat('concrete',{color:'#1b2022',rough:.6})}); road.position.set(X(1),0,8.2); scene.add(road);

  /* 1. a noodle counter */
  { const x=0, W=warmed[0]=[];
    for (const s of [-1,1]) p.box(tile,2.3,3.5,.5,x+s*5.35,1.75,-.1); p.box(wood,8.5,1.02,.62,x,.6,.1,{r:.02}); p.box(wood,8.9,.09,1.1,x,1.14,.34,{r:.02}); p.box(tile,13,.5,.6,x,3.45,-.1);
    const kitchen = picture(1024,300,(c,w,h)=>{ const g=c.createLinearGradient(0,0,0,h); g.addColorStop(0,'#ffcf86'); g.addColorStop(.55,'#d77a31'); g.addColorStop(1,'#5a2310'); c.fillStyle=g; c.fillRect(0,0,w,h);
      for (let y=0;y<h;y+=26) for (let q=0;q<w;q+=26) { c.fillStyle=`rgba(70,24,6,${.05+r()*.16})`; c.fillRect(q,y,24,24); }
      c.fillStyle='#3a1508'; for (const y of [92,168]) { c.fillRect(0,y,w,7); for (let q=8;q<w;q+=16+r()*22) { const a=9+r()*12,b=16+r()*36; c.fillStyle=`hsl(${14+r()*26} ${40+r()*40}% ${12+r()*26}%)`; c.beginPath(); c.roundRect(q,y-b,a,b,3); c.fill(); } c.fillStyle='#3a1508'; }
      c.fillStyle='#1c0a05'; for (const [q,a] of [[140,58],[300,44],[660,62],[820,40]]) { c.beginPath(); c.roundRect(q,h-74,a*2,80,8); c.fill(); c.fillRect(q-12,h-80,a*2+24,8); }
      const L=c.createRadialGradient(w*.5,10,10,w*.5,40,360); L.addColorStop(0,'rgba(255,246,214,.95)'); L.addColorStop(1,'rgba(255,220,150,0)'); c.fillStyle=L; c.fillRect(0,0,w,h); });
    W.push(kitchen); p.quad(kitchen,8.5,2.1,x,2.14,-.42); p.box(steel,8.4,.05,.05,x,2.86,-.1);
    for (let j=0;j<11;j++) { const q=x-3.8+j*.74+r()*.2; p.cyl(steel,.012,.012,.42,q,2.62,-.1,{n:5}); p.cyl(steel,.09+r()*.07,.06,.1,q,2.4,-.1,{n:12}); }
    for (let j=0;j<5;j++) { const q=x-3.2+j*1.55+r()*.3; p.cyl(steel,.05,.05,.62,q,.45,1.25,{n:8}); p.cyl(red,.2,.18,.08,q,.79,1.25,{n:18,rz:(r()-.5)*.1}); p.cyl(steel,.2,.22,.04,q,.15,1.25,{n:18}); }
    for (let j=0;j<7;j++) if (j!==4) { const q=x-3.9+j*1.3; p.quad(cloth,1.16,.62,q,2.98,.42,[0,0,1,1],{rx:-.08,rz:(r()-.5)*.05}); } p.cyl(wood,.03,.03,9.2,x,3.29,.42,{rz:Math.PI/2,n:8});
    const lantern=flatGlow('#ff5a22',1.5); W.push(lantern);
    for (let j=0;j<8;j++) { const q=x-4.55+j*1.3,y=2.72-.1*Math.cos(j*1.7),z=1.12; p.cyl(rubber,.012,.012,.62,q,y+.62,z,{n:5}); p.ball(j===5?silk:lantern,.27,q,y,z,1,1.34,1,18); for (let h=-4;h<=4;h++) { const a=.275*Math.sqrt(1-(h*.22)**2); p.cyl(Math.abs(h)===4?rubber:silk,a,a,Math.abs(h)===4?.07:.012,q,y+h*.08,z,{n:16}); } }
    p.box(steel,9.6,.06,1.5,x,3.42,.62,{rx:.06}); for (let j=0;j<3;j++) p.ball(bag,.34,x+4.9+j*.42,.36,1.1+j*.2,1,.85,.9,12); }

  /* 2. an arcade that shut years ago; somebody still does sums on the shutter */
  { const x=X(1), W=warmed[1]=[];
    for (const s of [-1,1]) p.box(teal,2.0,3.6,.6,x+s*5.6,1.8,-.05); p.box(teal,13,.62,.7,x,3.46,-.05); p.box(steel,9.3,.32,.5,x,3.0,.1);
    const sums = flaked(1400,430,(c,w,h)=>{ c.fillStyle='#46686b'; c.fillRect(0,0,w,h); c.fillStyle='#a84a2c'; c.fillRect(0,h*.62,w,h*.12); c.fillStyle='#d9e6dd'; c.textBaseline='middle'; const say=(t,px,q,y,a)=>{ c.save(); c.translate(q,y); c.rotate(a); c.font=face('marker').replace('200px',px+'px'); c.fillText(t,0,0); c.restore(); }; say('7 × 8 = 56',104,70,110,-.05); say('96 ÷ 4 = 24',82,740,84,.03); say('13 × 6 = 78',92,520,226,-.02); say('45 + 38 = 83',66,86,250,.04); say('121 − 57 = 64',62,980,206,-.06); say('faster!',88,1090,330,-.10); say('11 × 12 = 132',58,120,356,-.02); },.34,.2,12); texs.push(sums);
    const shut = new THREE.MeshStandardMaterial({map:sums,roughness:.55,metalness:.35}); own.push(shut);
    { const g=new THREE.PlaneGeometry(9.0,2.34,60,92), q=g.attributes.position; for (let i=0;i<q.count;i++) { const y=q.getY(i),X0=q.getX(i); q.setZ(i,.035*Math.sin(y*46)+.10*Math.exp(-((X0-2.6)**2+(y+.5)**2)*2.2)); } g.computeVertexNormals(); p.put(shut,g,x,1.78,.06,0,0,.012); }
    const under=flatGlow('#8ff3ff',1.6); W.push(under); p.box(under,8.8,.05,.05,x,.44,-.12,{r:0}); p.box(steel,9.1,.1,.12,x,.62,.1,{rz:.012});
    p.box(steel,.5,.8,.3,x-5.9,2.2,.4); p.tube(rubber,[[x-5.9,2.6,.45],[x-5.8,3.6,.6],[x-4.6,3.72,.66]],.03,{seg:20}); }

  /* 3. a picture house */
  { const x=X(2), W=warmed[2]=[];
    for (const s of [-1,1]) p.box(red,1.4,3.5,.7,x+s*5.9,1.75,-.05); p.box(red,13,.5,.7,x,3.5,-.05); p.box(tile,10.4,3.3,.2,x,1.65,-.44);
    for (let i=0;i<20;i++) for (let j=0;j<5;j++) p.box((i+j)%2?bag:tile,.52,.03,.52,x-4.94+i*.52,.145,.28+j*.52,{r:0});
    const glass=picture(256,512,(c,w,h)=>{ const g=c.createRadialGradient(w/2,h*.3,10,w/2,h*.4,h*.6); g.addColorStop(0,'#ffe2a6'); g.addColorStop(.5,'#c9772c'); g.addColorStop(1,'#3b140a'); c.fillStyle=g; c.fillRect(0,0,w,h); c.fillStyle='rgba(40,10,4,.75)'; c.fillRect(0,h*.72,w,h*.28); for (let i=0;i<6;i++) { c.fillStyle='rgba(60,16,6,.35)'; c.fillRect(i*w/6,0,w/12,h); } }); W.push(glass);
    for (let j=0;j<4;j++) { const q=x-2.3+j*1.53; p.box(wood,1.44,2.72,.12,q,1.5,-.26,{r:.02}); p.quad(glass,1.06,1.5,q,1.95,-.19); p.box(brass,.05,.8,.09,q+(j%2?-.52:.52),1.15,-.12); p.box(brass,1.2,.18,.03,q,.36,-.18); }
    const knight=picture(300,420,(c,w,h)=>{ c.fillStyle='#d8c08a'; c.fillRect(0,0,w,h); c.fillStyle='#7d2a1c'; c.beginPath(); c.arc(w/2,h*.44,118,0,7); c.fill(); c.fillStyle='#1c1512'; c.beginPath(); c.moveTo(88,330); c.lineTo(214,330); c.quadraticCurveTo(206,250,214,196); c.quadraticCurveTo(212,100,140,82); c.lineTo(130,58); c.lineTo(116,88); c.quadraticCurveTo(84,120,62,186); c.quadraticCurveTo(66,216,92,208); c.quadraticCurveTo(124,196,146,180); c.quadraticCurveTo(136,240,88,330); c.fill(); c.fillRect(74,330,154,22); c.fillStyle='rgba(60,40,20,.3)'; for (let i=0;i<240;i++) c.fillRect(r()*w,r()*h,r()*9,r()*3); },.9); W.push(knight);
    for (const s of [-1,1]) { p.box(brass,1.34,1.84,.08,x+s*4.25,1.9,-.30,{rz:s*.012}); p.quad(knight,1.18,1.66,x+s*4.25,1.9,-.25,[0,0,1,1],{rz:s*.012}); }
    p.box(red,11.4,.46,2.7,x,3.56,1.1,{r:.04}); p.box(brass,11.5,.07,2.8,x,3.80,1.1,{r:.02}); p.box(brass,11.5,.06,2.8,x,3.34,1.1,{r:.02});
    const bulb=flatGlow('#ffcf82',5); W.push(bulb); const n=[]; for (let i=0;i<27;i++) { if (i%7!==3) n.push([x-5.5+i*.423,3.56,2.5]); for (let j=0;j<4;j++) if ((i*5+j*3)%11) n.push([x-5.5+i*.423,3.31,.1+j*.62]); } const I=new THREE.InstancedMesh(new THREE.SphereGeometry(.048,8,6),bulb,n.length), T=new THREE.Matrix4(); n.forEach((q,i)=>I.setMatrixAt(i,T.makeTranslation(...q))); scene.add(I);
    for (let j=0;j<3;j++) { const q=x+3.0+j*1.25; p.cyl(brass,.03,.03,1,q,.62,2.6,{n:10}); p.cyl(brass,.17,.19,.05,q,.16,2.6,{n:18}); p.ball(brass,.055,q,1.14,2.6); if (j<2) p.wire(silk,[q,1.02,2.6],[q+1.25,1.02,2.6],.36,.03,16); } }

  /* the ward, two floors up in the last building */
  const WX=45.2, WY=7.4, window = picture(1024,836,(c,w,h)=>{
    const g=c.createRadialGradient(w*.74,h*.30,20,w*.66,h*.42,w*.8); g.addColorStop(0,'#d9fff0'); g.addColorStop(.22,'#7fd6bd'); g.addColorStop(.6,'#2f8674'); g.addColorStop(1,'#0c3a34'); c.fillStyle=g; c.fillRect(0,0,w,h);
    for (let i=0;i<34;i++) { const x=i/34*w*.36+Math.sin(i*2.1)*7, a=c.createLinearGradient(x,0,x+24,0); a.addColorStop(0,'rgba(4,34,30,.55)'); a.addColorStop(.5,'rgba(190,255,232,.10)'); a.addColorStop(1,'rgba(4,34,30,.4)'); c.fillStyle=a; c.fillRect(x,0,24,h); }
    c.filter='blur(5px)'; c.fillStyle='#062420'; c.strokeStyle='#062420'; c.lineCap='round';
    c.beginPath(); c.moveTo(250,690); c.bezierCurveTo(300,590,360,560,430,574); c.bezierCurveTo(520,520,640,566,716,596); c.lineTo(728,690); c.fill();                                   // someone asleep under a blanket
    c.beginPath(); c.ellipse(772,602,46,35,-.12,0,7); c.fill(); c.beginPath(); c.moveTo(716,640); c.quadraticCurveTo(790,614,866,640); c.lineTo(866,690); c.lineTo(716,690); c.fill(); c.fillRect(210,684,690,34);
    c.lineWidth=13; for (const [x,y] of [[226,560],[892,500]]) { c.beginPath(); c.moveTo(x,h); c.lineTo(x,y); c.stroke(); } c.beginPath(); c.moveTo(892,506); c.lineTo(954,506); c.lineTo(954,h); c.stroke(); c.lineWidth=7; for (const x of [908,924,940]) { c.beginPath(); c.moveTo(x,510); c.lineTo(x,690); c.stroke(); }
    c.lineWidth=6; c.beginPath(); c.moveTo(560,h); c.lineTo(560,250); c.lineTo(596,250); c.stroke(); c.beginPath(); c.roundRect(580,262,36,62,9); c.fill(); c.lineWidth=2.5; c.beginPath(); c.moveTo(598,326); c.bezierCurveTo(600,440,650,470,690,580); c.stroke();
    c.beginPath(); c.roundRect(742,356,150,108,10); c.fill(); c.fillRect(806,464,20,130); c.filter='blur(1.5px)'; c.strokeStyle='#bffbe4'; c.lineWidth=4; c.beginPath(); c.moveTo(756,410); for (let q=0;q<=122;q+=4) c.lineTo(756+q,410-(Math.exp(-((q-70)**2)/40)*30)+3*Math.sin(q*.2)); c.stroke(); c.filter='none';
    for(let i=0;i<900;i++) { c.fillStyle=`rgba(3,30,27,${r()*.13})`;c.fillRect(r()*w,r()*h,1+r()*2,2+r()**5*150); } });
  p.within(WX-30,WY+1,.75,0,()=>{
    p.box(steel,4.3,3.6,.35,30,-1,-1.02); p.quad(window,3.8,3.1,30,-1,-.82); p.box(steel,4.2,.12,.42,30,-2.56,-.6); p.box(steel,.05,3.11,.14,29.01,-1,-.73); p.box(steel,3.8,.05,.12,30,.02,-.74);
    for (let i=0;i<7;i++) p.box(steel,3.8,.035,.15,30,.46-i*.075,-.76,{rx:.7,rz:.012*Math.sin(i*4)}); p.box(steel,.3,.4,.3,27.72,-2.3,-.72); });
  const rainGlass=paper(512,384,c=>{ for(let i=0;i<1300;i++) { c.fillStyle=`rgba(22,47,46,${r()*.18})`;c.fillRect(r()*512,r()*384,.6+r()*1.3,1+r()**5*89); } }); texs.push(rainGlass);
  p.quad(new THREE.MeshBasicMaterial({map:rainGlass,transparent:true,depthWrite:false}),3.8,3.1,WX,WY,.05);

  /* the signs themselves, their brackets, and the wire that runs through all three */
  const centres=[], power=[], lamps=[], fills=[], wire=[V(-13,7.6,1.5),V(-9.4,6.2,1.7)];
  for (let i=0;i<3;i++) {
    const g=signs[i], S=specs[i], x=X(i), k=Math.min(1.25,9.4/g.w), w=g.w*k; g.scale.setScalar(k); g.position.set(x,SY,i===2?2.62:SZ); if(i===2) g.position.y=4.98; scene.add(g);
    power.push(g.face.material.emissiveIntensity*[1,.55,.5][i]);
    if (i===2) { const m=g.face.material; m.metalness=.11; m.roughness=.86; m.color.setScalar(1.55); }
    const c=document.createElement('canvas').getContext('2d'); c.font=face(S.face); const width=c.measureText(S.text).width+220;
    centres.push([...S.text].map((ch,j)=>x+w*((110+c.measureText(S.text.slice(0,j+1)).width-c.measureText(ch).width/2)/width-.5)));
    const z=g.position.z, y=g.position.y, hh=2.3*k/2; for (const s of [-1,1]) { p.box(steel,.12,.12,z+.5,x+s*w*.36,y+.5,z/2-.35); p.box(steel,.1,hh*2+.5,.1,x+s*w*.36,y,z-.22); p.wire(rubber,[x+s*w*.5,y+.3,z-.1],[x+s*(w*.5+.9),y+2.2,-.3],.3,.02,12); }
    wire.push(V(x-w/2-.25,y-hh-.02,z+.16),V(x-w/4,y-hh-.10,z+.2),V(x+w/4,y-hh-.09,z+.2),V(x+w/2+.25,y-hh+.05,z+.16));
    if(i<2) wire.push(V(x+SHOP*.5,y-.2,z+.7));
    const a=new THREE.PointLight(S.colour,0,19,1.5); a.position.set(x-.8,y-.1,z+2.6); const b=new THREE.PointLight(['#ff9a48','#8fe9ff','#ffc474'][i],0,12,1.6); b.position.set(x+.6,2.1,i===2?1.4:1.7); scene.add(a,b); lamps.push(a); fills.push(b);
  }
  wire.push(V(39.2,5.2,1.9),V(41.6,5.5,1.1),V(WX-2.5,WY-1.35,.42),V(WX-1.9,WY-1.44,.3),V(WX-.6,WY-1.46,.28),V(WX+.75,WY-1.42,.26),V(WX+1.0,WY-1.0,.1));
  const path=new THREE.CatmullRomCurve3(wire,false,'catmullrom',.4), SEG=640; p.tube(rubber,path,.03,{seg:500});
  p.done(scene,{cast:false});
  const put=(root,name,x,y,z,ry=0,s=1)=>{ const o=root?.getObjectByName(name); if(!o) return; const c=o.clone(); c.position.set(x,y,z); c.rotation.set(0,ry,0); c.scale.setScalar(s); c.traverse(m=>{m.castShadow=false;}); scene.add(c); };
  put(junk,'vending_machine',X(1)-6.3,.13,1.0,.12,1.12); put(junk,'bicycle',X(1)+5.0,.13,1.0,.1,1.1); put(junk,'fallen_bin',X(0)+6.6,.13,1.9,.8); put(junk,'trolley',X(0)-5.6,.13,1.3,-.5); put(junk,'standpipe',X(2)-6.9,.13,1.2,.3);
  [[0,-4.6,7.2],[1,3.1,7.6],[2,5.0,7.8],[3,-1.9,4.4],[4,17.6,7.9],[5,-9.4,5.6]].forEach(([n,x,y])=>put(acs,'ac_'+n,x,y,-.42,0,1.15));
  const rain=kit.rain(phone?900:2000,[26,14,15],{opacity:.2}); scene.add(rain);
  const steam=kit.mist(10,[7,1.6,1.4],{color:'#ffb27a',k:.8,opacity:.07,size:1.6,seed:6}); steam.position.set(0,2.2,1.2); scene.add(steam);
  const pulse=new THREE.PointLight('#ffe2b0',14,7,1.8), glowWard=new THREE.PointLight('#76cabb',10,12,1.6); glowWard.position.set(WX,WY,2.4); scene.add(pulse,glowWard);
  const tailM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{h:{value:0}},vertexShader:'varying float s;void main(){s=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying float s;uniform float h;void main(){if(s>h)discard;float k=exp(-(h-s)*34.),j=exp(-(h-s)*5.);gl_FragColor=vec4((vec3(1.,.72,.38)*k*7.+vec3(1.,.42,.12)*j*.34)+vec3(1.)*k*k*5.,1.);}'});
  const tail=new THREE.Mesh(new THREE.TubeGeometry(path,SEG,.042,6),tailM); tail.frustumCulled=false; scene.add(tail);
  const pts=path.getSpacedPoints(1200);
  const uOf=x=>{ let b=0; for (let i=0;i<pts.length;i++) if (pts[i].x<=x) b=i; return b/1200; };

  /* where the light is at each moment, and where we stand. It slows inside a sign while the last letters catch. */
  const f=[[0,.0]]; for (let i=0;i<3;i++) { const L=centres[i], a=uOf(L[0]-.7), b=uOf(L[L.length-1]+.7); f.push([WAKE[i][0],a],[WAKE[i][1],b],[HOLD[i],b+.012]); } f.push([1,1]);
  const along=k=>{ let i=1; while (i<f.length-1&&k>f[i][0]) i++; const [a,A0]=f[i-1],[b,B0]=f[i],q=span(k,a,b); return lerp(A0,B0,(i-1)%3===0&&i>1?ease(q):q); };
  const C=(k,px,py,pz,lx,ly,lz=0)=>({k,p:V(px,py,pz),l:V(lx,ly,lz)});
  const cams=phone?[C(0,-9.5,6.3,6.4,-5,5.5,1),C(.15,-.9,1.5,13.6,.1,4.4),C(.30,.4,1.45,12.9,.1,4.3),C(.40,X(1)-1,1.3,13.9,X(1),4.4),C(.585,X(1)+.5,1.3,13.1,X(1),4.3),C(.70,X(2)-.6,1.3,15.6,X(2),4.6),C(.855,X(2)+.5,1.3,14.8,X(2),4.5),C(1,WX,WY,3.4,WX,WY,0)]
    :[C(0,-11.6,6.5,4.6,-6,5.7,1),C(.15,-3.3,1.0,10.3,.6,3.0),C(.30,-2.4,.92,9.8,.65,2.95),C(.40,X(1)+1.9,.86,10.7,X(1)-.2,2.95),C(.585,X(1)+.9,.8,10.1,X(1)-.1,2.9),C(.70,X(2)+3.9,.9,12.0,X(2)-.6,3.35),C(.855,X(2)+3.0,.84,11.3,X(2)-.5,3.3),C(1,WX-.35,WY-.1,3.0,WX,WY-.05,0)];
  const stand=(k,v)=>{ let i=1; while (i<cams.length-1&&k>cams[i].k) i++; const a=cams[i-1],b=cams[i],q=span(k,a.k,b.k),held=i===2||i===4||i===6,e=held?q:ease(q); v.pos.lerpVectors(a.p,b.p,e); v.look.lerpVectors(a.l,b.l,e); if (!held&&i>1&&i<7) { const s=Math.sin(e*Math.PI); v.pos.z-=s*2.6; v.pos.y+=s*1.1; } };

  const view={pos:V(),look:V(),fov:42,phoneFov:76}, shot={scene}, T0=.14, T1=.875, climb=A.dot.shape, lull=B.dot.shape, tan=V(), q0=new THREE.Quaternion(), ax=V(1,0,0), off=V();
  const plug=A.api.plug, wireA=A.api.pulse.geometry.parameters.path, S0=A.dot.size, eye=V(), tgt=V(), woke=[0,0,0]; let rung=false;
  const top=Math.max(...climb.limbs.map(l=>Math.max(l[1],l[5]))), reach=[(plug.x-.062-A.dot.at.x)/S0-A.api.tip[0],(plug.y-.078)/S0-A.api.tip[1],(plug.z+.027-A.dot.at.z)/S0-A.api.tip[2]];
  const xs=lull.limbs?.flatMap(l=>[l[0],l[4]])||[0], x0=Math.min(...xs)-.1, x1=Math.max(...xs)+.1;
  await warmUp(ctx,scene);
  return {
    seconds:8.8, flood:0, bloom:.28, exposure:1.7, black:0,
    update(u,dt,t) {
      if (u<T0) {                                                        // the arm touches the plug, and Dot goes up it and away down the line
        const k=u/T0, room=A, g=A.api.phones[1]; room.update?.(t,dt); shot.scene=room.scene;
        const touch=ramp(k,.02,.22), drain=ramp(k,.2,.6), run=ramp(k,.42,1)**1.25, n=Math.floor(243*run);
        dot.to(part(climb,(x,y)=>1-ramp(drain*1.35,y/top,y/top+.35),(x,y)=>{ const s=ramp(y,A.api.tip[1]-.75,A.api.tip[1])*touch; return reach.map(v=>v*s); }),0);
        dot.position.copy(A.dot.at); dot.rotation.set(0,A.dot.turn||0,0); dot.quaternion.setFromEuler(dot.rotation); dot.scale=S0; dot.floor=0; dot.glow=lerp(.04,2.4,drain); dot.visible=drain<.995;
        const P=A.api.pulse; P.visible=run>0; P.geometry.setDrawRange(Math.max(0,n-46)*36,Math.min(n,46)*36);
        wireA.getPointAt(Math.min(1,run),tgt);
        eye.copy(plug).add(off.set(-.55,-.06,.95)); view.pos.lerpVectors(room.camera.pos,eye,ramp(k,0,.5)); off.copy(plug).add(V(.05,-.12,0)); view.look.lerpVectors(room.camera.look,off,ramp(k,0,.42));
        const go=ramp(k,.55,1); off.copy(tgt).add(V(-.35,.55,2.2)); view.pos.lerp(off,go); view.look.lerp(tgt,ramp(k,.45,.75)); view.look.y+=go*.5;
        view.fov=lerp(room.camera.fov,44,ramp(k,0,.5)); view.phoneFov=lerp(room.camera.phoneFov,66,ramp(k,0,.5));
        if (k>.05&&!rung) { audio.play('ring'); rung=true; } if (g.ring!==(k>.05)) { g.ring=k>.05; g.face.paint(0); }
        this.exposure=lerp(room.exposure??1.7,2.6,ramp(k,.9,1)); this.bloom=lerp(room.bloom??.3,.6,ramp(k,.9,1)); this.black=0;
      } else if (u<T1) {
        shot.scene=scene; const k=span(u,T0,T1), h=along(k), j=Math.min(1199,Math.floor(h*1200)), a=off; a.lerpVectors(pts[j],pts[j+1],h*1200-j);
        dot.visible=k<.985; dot.to(streak,0); dot.scale=.30; dot.floor=-9; dot.glow=5; tan.subVectors(pts[Math.min(1200,j+4)],pts[Math.max(0,j-4)]).normalize(); q0.setFromUnitVectors(ax,tan); dot.quaternion.copy(q0); eye.set(0,.5*dot.scale,0).applyQuaternion(q0); dot.position.copy(a).sub(eye);
        pulse.position.copy(a); pulse.position.z+=.5; tailM.uniforms.h.value=h;
        for (let i=0;i<3;i++) {
          const g=signs[i], L=centres[i], w=ramp(k,WAKE[i][0],WAKE[i][1]), gone=ramp(k,HOLD[i]+.005,HOLD[i]+.07), on=w*(1-gone*.62); g.update(t,true);
          if (w>.02&&!woke[i]) { woke[i]=1; audio.note(i*2); }
          g.face.material.emissiveIntensity=power[i]*lerp(.05,1,ramp(w,0,.12));
          for (let q=0;q<L.length;q++) { const d=a.x-L[q], failed=q===[5,2,7][i]||q===L.length-1, lit=k<WAKE[i][0]?0:ramp(d,-.35,.25); g.letter(q,.03+lit*(1+.7*Math.exp(-Math.max(0,d)*1.4))*lerp(1,failed?.02:.7,gone)); }
          lamps[i].intensity=[74,62,70][i]*on; fills[i].intensity=[30,16,34][i]*(.34+.66*on);
          for (const m of warmed[i]) { const s=m.userData.k*lerp(.30,1.25,on); m.userData.c?m.color.copy(m.userData.c).multiplyScalar(s):m.color.setScalar(s); }
        }
        stand(k,view); view.fov=48; view.phoneFov=76; rain.position.set(view.pos.x,0,view.pos.z-7); rain.update(t); steam.update?.(t);
        this.exposure=lerp(lerp(2.6,1.7,ramp(k,0,.04)),2.0,ramp(k,.97,1)); this.bloom=lerp(.5,.26,ramp(k,0,.05)); this.black=0;
      } else {                                                          // and pours out on the pillow
        const k=span(u,T1,1), d=B.dot; B.update?.(t,dt); shot.scene=B.scene; const e=ramp(k,.05,1), pour=ramp(k,0,.8);
        dot.visible=true; dot.to(k>=.999?lull:part(lull,x=>ramp(pour*1.4,span(x,x0,x1),span(x,x0,x1)+.36)),0); dot.position.copy(d.at); dot.rotation.set(0,d.turn||0,0); dot.quaternion.setFromEuler(dot.rotation); dot.scale=d.size??B.plan.size; dot.floor=d.floor||0; dot.glow=lerp(1.6,d.glow??.12,ramp(k,.2,.9)); if (d.look) dot.look(d.look);
        eye.copy(d.at).add(V(-.20,.24,.56)); view.pos.lerpVectors(eye,B.camera.pos,e); tgt.copy(d.at).add(V(0,.07,0)); view.look.lerpVectors(tgt,B.camera.look,e); view.fov=lerp(36,B.camera.fov,e); view.phoneFov=lerp(56,B.camera.phoneFov||64,e);
        this.exposure=lerp(2.5,B.exposure??1.7,ramp(k,0,.5)); this.bloom=lerp(.26,B.bloom??.28,ramp(k,0,.5)); this.black=0;
      }
      ctx.app.view(null,view); return shot;
    },
    dispose(){ dot.visible=true; texs.forEach(x=>x.dispose()); signs.forEach(s=>s.dispose()); far(); clearSet(kit,scene); },
  };
}
