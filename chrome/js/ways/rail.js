import * as T from 'three';
import { Bake, TRACK, beam, only, shot } from '../places/platform.js';
import { ease, span, lerp, bump, clamp } from '../engine/maths.js';
import { track, shudder } from '../engine/motion.js';
import { Span } from './lib/rail-span.js';

export const V = (x, y, z) => new T.Vector3(x, y, z);
export const ramp = (u, a, b) => ease(span(u, a, b));
const { x, y, broke, far } = TRACK;

// Borrow the actual room cameras at the splices, including phone lens and pointer sway.
export function take(ctx, A, B, seconds, cues) {
  const { dot, app, audio } = ctx, from = shot(ctx, A), to = shot(ctx, B);
  let startTime=null;                                        // the journey may be built long before it is played
  const view = { pos: V(), look: V() }, result = {};
  let last = 0;
  return {
    view, from, to,
    frame(u, scene, pos, look, fov, a = 0, b = 0, phone = Math.min(86, fov * 1.4)) {
      const room = a ? A : b ? B : null, k = a || b, end = a ? from : to;
      if (room) shot(ctx, room, end);
      view.pos.copy(pos).lerp(end.pos, k); view.look.copy(look).lerp(end.look, k);
      view.fov = lerp(fov, end.fov, k);
      view.phoneFov = lerp(phone, end.phoneFov || Math.min(80, end.fov * 1.45), k);
      app.view(null, view);
      for (let i = 0; i < cues.length; i++) {
        const cue = cues[i];
        if (last < cue[0] && u >= cue[0] && app.frozen == null) audio.play(cue[1]);
      }
      last = u;
      result.scene = scene;
      return result;
    },
    room(v, u, dt) {
      startTime??=app.t-(app.frozen==null?u*seconds:0);
      v.update?.(startTime+u*seconds, app.frozen == null ? dt : 0);
    },
    settle(v) {
      const d = v.dot;
      dot.visible = !d.hidden; dot.position.copy(d.at); dot.scale = d.size ?? v.plan.size;
      dot.rotation.set(0, d.turn || 0, 0); dot.floor = d.floor ?? 0;
      dot.glow = .12; dot.ripple = .15; dot.look(d.look || null);
      dot.between(d.shape || 'drop', d.shape || 'drop', 1);
    }
  };
}

// Dispose only geometry and private effects. Baked materials and kit maps are shared.
export function release(root) {
  root.removeFromParent();
  root.traverse(o => {
    if (o.name === 'dot') return;
    o.geometry?.dispose();
    if (!o.userData.from && (o.material?.isShaderMaterial || o.material?.isMeshBasicMaterial || o.isSprite)) {
      if (o.material.map?.isCanvasTexture && !o.isSprite) o.material.map.dispose();
      o.material.dispose();
    }
  });
}

function express(kit) {
  const train = new T.Group(), b = new Bake({seed:81}), r = b.r;
  const iron = kit.mat('metal', {color:'#375059', rust:.54, soot:.64});
  const cream = kit.mat('paint', {color:'#ebe0bf', rust:.32, grime:.56});
  const red = kit.mat('paint', {color:'#ac3625', soot:.4});
  const glass = kit.mat('tile', {color:'#09202b', rough:.12, damp:.8});
  const light = kit.glow('#ffd397', 1.5), head = kit.glow('#fff4d9', 18);
  for (let j = 0; j < 3; j++) {
    const z = -5.8 - j*11.8;
    b.box(cream, 2.82, 2.72, 11.56, 0, 1.88, z, {r:.43, seg:4});
    b.box(iron, 2.74, .58, 11.59, 0, .68, z, {r:.18, seg:2});
    b.box(red, 2.846, .32, 11.61, 0, 1.24, z, {r:.15});
    b.box(iron, 2.43, .24, 8.6, 0, 3.28, z, {r:.11});
    if (j) b.box(iron, 2.32, 2.37, .43, 0, 1.84, z+5.9);
    for (let k = -4; k<=4; k++) {
      b.box(iron, 2, .09, .11, 0, 3.42, z+k, {r:.02});
      for (const side of [-1,1]) {
        const door = Math.abs(k)===3;
        b.box(door ? red : iron, .055, door ? 2.24 : 1.12, .98, side*1.41, door ? 1.87 : 2.18, z+1.13*k, {r:.04});
        b.box(r()<.12 ? glass : light, .058, .88, door ? .58 : .83, side*1.42, 2.18, z+1.13*k, {r:.03,tint:.25+r()*.75});
        if (!door) b.box(iron,.06,.88,.20,side*1.425,2.18,z+1.13*k+.2,{r:0});
        if (r()<.52) {
          const h=2.06+r()*.23, w=z+1.13*k-.1;
          b.add(glass,new T.SphereGeometry(1,12,8),[side*1.447,h,w],null,[.025,.128,.102]);
          b.add(glass,new T.SphereGeometry(1,12,8),[side*1.448,h-.285,w],null,[.026,.22,.197]);
        }
        b.box(iron,.044,.025,.89,side*1.469,2.45,z+1.13*k,{r:0});
        b.box(glass,.021,.12,.82,side*1.477,1.796,z+1.13*k,{r:0});
        b.box(cream,.033,.028,.98,side*1.465,1.601,z+1.13*k,{r:0});
      }
    }
    for (const q of [-4,4]) {
      b.box(iron, 1.48, .29, 2.15, 0, .38, z+q);
      for (const s of [-1,1]) b.cyl(iron,.27,.27,1.13,0,.27,z+q+s*.56,{rot:[0,0,Math.PI/2]});
    }
  }
  b.box(glass,2.53,1.27,.35,0,2.15,.02,{r:.17,seg:4,rot:[-.17,0,0]});
  b.box(iron,.07,1.24,.12,0,2.16,.19,{rot:[-.17,0,0]});
  b.box(iron,.72,.4,.48,0,.62,.16,{r:.1});
  const ember=kit.glow('#ff951b',11);
  for(let i=0;i<41;i++){
    const s=i%2?1:-1, a=.075+r()*.74;
    b.rod(ember,[s*a,.02+a*r()*.3,-1-a],[s*(a+.08),.04+a*.22,-1.3-a],.004,{seg:3,tint:r()});
    if(i%3===0)b.rod(ember,[s*a,.02+a*.17,-33-a],[s*(a+.19),.03+a*.23,-33.4-a],.006,{seg:3,tint:.75});
  }
  const tailLight=new T.PointLight('#ff802e',2.3,2.5);
  train.ember=tailLight;                                                     // the caller hangs it up: lamps must not come and go with the train
  for (const s of [-1,1]) {
    b.rod(iron,[s*.1,1.64,.29],[s*.95,2.05,.24],.019);
    b.rod(iron,[s*.83,1.65,.3],[s*1.1,2.51,.18],.024);
    b.cyl(iron,.23,.25,.29,s*.98,1.13,.05,{rot:[Math.PI/2,0,0]});
    b.cyl(head,.17,.17,.03,s*.98,1.13,.21,{rot:[Math.PI/2,0,0]});
    const cone = beam(kit,13,2.8,'#ffcb87',.32);
    cone.position.set(s*.98,1.13,.22); cone.rotation.x = -1.44; train.add(only(cone));
  }
  b.into(train,{cast:false});
  const sign = kit.screen(1.42,.26,(c,w,h)=>{
    c.fillStyle='#100b07';c.fillRect(0,0,w,h);c.fillStyle='#ffb845';
    c.font='bold 66px "CMU Bright"'; c.fillText('NIGHT MAIL',34,70,440);
    c.fillStyle='#211917';for(let i=0;i<h;i+=5)c.fillRect(0,i,w,1);
  });
  sign.position.set(0,2.93,.04); train.add(sign);
  return train;
}

function terminus(kit,rig) {
  const b=new Bake(), iron=kit.mat('paint',{color:'#304347',rust:.6}),
    old=kit.mat('concrete',{color:'#67625a',grime:.77}), warm=kit.glow('#ffbd71',2.3);
  for(let i=0;i<7;i++) {
    const z=far-19-i*5.6;
    b.box(iron,.29,4.6,.32,x+1.92,2.3,z);
    b.box(old,.47,69,.47,x+8.63,-34.58,z,{r:0});
    b.rod(iron,[x+8.63,-8,z],[x+2.25,-.26,z],.18);
    b.rod(iron,[x+1.92,3.58,z],[x+3.36,4.48,z],.078);
    b.box(iron,10,.22,.21,x+4.6,4.53,z);
    b.box(iron,7.7,4.16,.16,x+5.7,2.18,z,{rot:[0,Math.PI/2,0]});
    for(let j=0;j<6;j++)b.box(warm,.12,1.72,.74,x+5.58,2.23,z+j*.92,{r:0,tint:b.r()**2});
    b.sag(iron,[x+1.92,4.4,z],[x+1.92,4.4,z-5.6],.54,.03);
  }
  for(let j=0;j<6;j++){
    const z=far-7-j*2.2;
    b.box(old,8,.26,2.3,x+5.6,-.13,z);
    b.box(iron,8,.24,2.2,x+5.6,-.38,z);
    b.box(warm,.086,.038,2.05,x+1.68,.014,z);
    b.rod(iron,[x+1.9,0,z],[x+1.9,.92,z],.046);
    b.rod(iron,[x+1.9,.92,z],[x+1.9,.92,z-2.2],.038);
  }
  b.into(rig,{cast:false});
}

// The lift shaft under the far platform: a lit iron tube. The same piece hangs in both scenes, so falling from one into the other has no seam.
function well(kit,length) {
  const g=new T.Group(), b=new Bake({ground:null,seed:33}), R=3.2;
  const wall=kit.mat('metal',{color:'#c9c0ae',rust:.16,soot:.05,side:T.DoubleSide}), iron=kit.mat('metal',{color:'#6a5f50',rust:.66});
  const lamp=kit.glow('#ffc98a',5), cool=kit.glow('#a8e6ff',4);
  for(let i=0;i<14;i++){
    const a=(i+.5)/14*Math.PI*2;
    b.box(wall,1.17,length,.05,Math.sin(a)*R,-length/2,Math.cos(a)*R,{rot:[0,a,0],r:0,tint:.8+b.r()*.4});
    b.box(iron,.09,length,.1,Math.sin(a+.224)*R*.985,-length/2,Math.cos(a+.224)*R*.985,{rot:[0,a+.224,0],r:0});
  }
  for(let i=0;i*2.1<length;i++) b.add(iron,new T.TorusGeometry(R*.975,i?.055:.15,8,56),[0,-i*2.1,0],[Math.PI/2,0,0]);
  // Lamps run the whole way down, so the light slides over the metal and never blinks.
  for(const [a,m] of [[2.5,lamp],[3.9,cool],[.35,lamp],[5.4,cool]]) b.box(m,.10,length,.05,Math.sin(a)*R*.95,-length/2,Math.cos(a)*R*.95,{rot:[0,a,0],r:0});
  b.into(g,{cast:false,receive:false});
  return g;
}

/* One idea: the line is broken, so Dot becomes the missing piece of it.
   It runs for the edge, throws itself over drawing its own metal out behind, takes hold of the far side, carries the express, and lets go. */
export default async function rail(ctx,A,B) {
  const { kit,dot,calm,app,audio } = ctx, seconds = 6.8;
  const EDGE=.205, GRIP=.425, HIT=.535, OFF=.655, SLIP=.685, SLAM=.745, DROP=.77, CUT=.825, LAND=.885;
  const film = take(ctx,A,B,seconds,[[.05,'whoosh'],[EDGE,'stretch'],[GRIP,'clink'],[HIT-.03,'ring'],[SLIP,'rip'],[SLAM,'splash'],[DROP,'whoosh'],[LAND,'splash']]);
  const rig = new T.Group(), train = express(kit), span1 = new Span(ctx);
  rig.visible=false;
  terminus(kit,rig);
  const top=y+.192, mid=top-.30, grab=V(x,mid,far+.62);                        // the underside of a wheel, the middle of the metal, where the hand is
  const key = new T.DirectionalLight('#ffa466',2); key.position.set(-4,5,5);
  const lamp = new T.PointLight('#ffd9a8',0,11), halo = new T.PointLight('#fad69b',24,9);
  const rain = kit.rain(1300,[20,14,34],{length:.5,opacity:.26});
  // The lamps are there from the first frame to the last, dark when not wanted: a changing number of lamps freezes the picture.
  const lights=new T.Group(), ember=train.ember; lights.add(key,lamp,halo,ember); A.scene.add(lights);
  const tube=well(kit,60), tubeB=well(kit,14); tubeB.visible=false;
  // Big soft windows that only Dot sees, so that it always has something bright to mirror and something dark next to it.
  const cards=new T.Group();
  cards.add(kit.card(1.5,3.4,'#fff1dc',3.4,[-3.1,1.9,1.7],[0,0,0]),kit.card(.34,4.4,'#ffb566',5,[2.5,.9,1.9],[0,0,0]),
    kit.card(4.6,.5,'#d6f1ff',3.2,[0,3.1,-1.2],[0,0,0]),kit.card(.5,2.8,'#ffd2a0',3,[-2.4,-.7,-2.5],[0,0,0]),kit.card(3,.3,'#9fe0ff',2,[.4,-2.7,1.2],[0,0,0]));
  rig.add(train,span1.mesh,rain,tube,cards); only(rain);
  A.scene.add(rig);
  tube.position.set(x-.1,-4.6,far+2.1);
  const extra=new T.Group(), chase=new T.PointLight('#ffe0b8',0,10);        // left visible: its lamp must be counted when the room is made ready
  const cardsB=cards.clone(); extra.add(tubeB,chase,cardsB); B.scene.add(extra);

  // shapes. Lengths are in metres here, and are put into Dot's own size when they are used.
  const S=1.16, own=list=>list.map(l=>l.map((v,i)=>i%4===1?v/S+.5:v/S));
  const nose={melt:.16,limbs:[[0,.5,-.10,.44,0,.5,.12,.46],[0,.48,.35,.36,0,.46,.75,.30]]};
  // Not fingers: the metal pours over the end of the beam like a fat sleeve and runs on along it in three tongues.
  const hand={melt:.24,limbs:own([[0,.0,-.12,.62,0,.0,.15,.52],[0,-.02,.3,.42,0,-.04,.9,.36],
    [-.20,.16,-.3,.40,-.22,.18,-.95,.26],[-.22,.18,-.95,.26,-.20,.15,-1.75,.15],[.20,.16,-.3,.40,.24,.20,-1.0,.25],[.24,.20,-1.0,.25,.22,.17,-1.55,.14],
    [-.34,-.10,-.3,.36,-.44,-.10,-1.1,.24],[-.44,-.10,-1.1,.24,-.45,-.14,-2.25,.13],[.34,-.10,-.3,.34,.44,-.10,-1.1,.22],[.44,-.10,-1.1,.22,.45,-.12,-1.9,.12],
    [-.45,-.14,-2.32,.16,-.45,-.15,-2.36,.15]])};
  const hang={melt:.17,limbs:[[0,.5,0,.46,0,.42,0,.49],[0,.8,-.05,.26,-.02,1.1,-.28,.13],[-.02,1.1,-.28,.13,-.04,1.2,-.72,.10],[-.04,1.2,-.72,.10,-.1,1.16,-1.0,.05]]};
  const ball={melt:.12,limbs:[[0,.5,0,.5,0,.5,0,.5],[0,.5,0,.4,0,.6,0,.4]]};

  // where the head is along the line, in metres of z
  const run=track([[.10,-1.2,-60],[EDGE-.012,broke+2.6,-250],[EDGE+.02,broke-3.4,-230],[.31,-76,-420],[GRIP-.006,grab.z,-240]],{free:true});
  const home=A.dot.at, head=V(), p=V(), l=V(), q=V(), off=V(), c=V(), v=V(), load=[], out=V(.218,0,.976);
  const swim=(s,L,u)=>{                                                        // the wander of the metal while it is still reaching
    const w=s/Math.max(L,1), loose=Math.min(1,L/9)*(1-ramp(u,GRIP-.03,GRIP+.012)), t=u*seconds;
    q.set(Math.sin(s*.42-t*9)*.46*loose*Math.pow(w,.7), Math.sin(s*.31-t*7+1)*.34*loose*Math.pow(w,.7)-Math.sin(Math.PI*w)*1.5*loose*Math.min(1,L/40), 0); return q;
  };
  const shake=t=>t<=0?0:Math.exp(-3.1*t)*Math.sin(t*31);                       // the note it is left ringing with
  const fall=u=>{ const d=Math.max(0,u-DROP), e=.026; return d<e?.5*264/e*d*d:264*(d-e*.5); };
  const BESIDE=V(-1.5,1.75,2.45), target=B.dot.at, SB=B.dot.size??B.plan.size, drop=fall(LAND);
  let last=0, begun=false;
  const once=(u,at)=>app.frozen==null&&last<at&&u>=at;

  function metal(u,z) {                                                        // draw the span from the broken end to the hand
    const t=u*seconds, tg=(u-GRIP)*seconds, to=(u-OFF)*seconds, held=ramp(u,GRIP-.02,GRIP+.05), back=Math.pow(span(u,SLIP,SLAM),2.1), z0=lerp(broke+1.1,z-.2,back), slack=ramp(u,SLIP,SLIP+.018), front=train.position.z;
    load.length=0; for(let j=0;j<3;j++) for(const b of [-4,4]) load.push(front-5.8-j*11.8+b);
    const on=u>HIT-.02&&u<OFF+.02;
    span1.material.uniforms.uT.value=t; span1.material.uniforms.uLive.value=calm?.4:lerp(1,.55,held)+.9*slack;
    span1.draw(z0,z,(s,k,o)=>{
      const zz=z0+(z-z0)*k, L=Math.abs(z-z0), w=swim(s,L,u), e=Math.min(1,(L-s)/2.2);
      let X=w.x, Y=w.y, r=lerp(.36,.40,held);
      r*=1+(.20*(1-held)+.05)*Math.sin(s*1.35-t*15)*Math.min(1,s/2)*(1-.8*k*held);                                     // swallowing its way forward
      r+=.14*(1-held)*Math.exp(-(L-s)*1.5);                                                                               // it swells into the head without a step
      r+=.10*Math.exp(-s*1.1);                                                                                             // the fat collar where it holds the broken end
      const arch=Math.sin(Math.PI*k);
      if(tg>0){ const f=s-L+tg*70; Y+=.30*Math.exp(-tg*2.2)*Math.exp(-f*f*.03)*Math.sin(f*.8); Y+=.55*arch*Math.exp(-3*tg)*Math.cos(tg*17); }   // pulled tight: a kick runs back down it
      if(on){ for(const b of load){ const d=zz-b; if(Math.abs(d)<5){ Y-=.12*Math.exp(-d*d*.9)-.05*Math.exp(-1.6*(Math.abs(d)-1.9)**2); r+=.035*Math.exp(-2*(Math.abs(d)-1.6)**2); } } const m=clamp((zz-(front-18))/40,-1,1); Y-=.15*arch*(1-m*m); }
      if(to>0){ const n=shake(to); Y+=(.32*Math.sin(3*Math.PI*k)+.30*Math.sin(7*Math.PI*k)+.16*Math.sin(23*Math.PI*k))*n*(calm?.4:1); r*=1+.10*n*Math.sin(s*2.6); }
      if(slack>0){ const wild=slack*Math.min(1,(L-s)/3); X+=.75*wild*Math.sin(s*.75+t*26); Y+=wild*(.5*Math.sin(s*.62+t*23)-.5); r=lerp(r,.30+.22*Math.min(1,(L-s)/6)*Math.exp(-(L-s)*.05)+.12*Math.sin(s*1.9+t*20),slack); r*=Math.min(1,s/1.2+.12); }
      o.x=x+X*e+(head.x-x)*(1-e); o.y=mid+Y*e+(head.y-mid)*(1-e); o.r=r; o.flat=held*(1-slack)*.8;
    },lerp(1.5,2.3,Math.min(1,Math.abs(z-z0)/30)));
  }

  return { seconds, flood:0, blur:0, sets:[A.scene,B.scene], exposure:A.exposure, bloom:A.bloom,
    update(u,dt) {
      if(!begun){begun=true;ctx.camera.layers.enable(2);}
      const world=u<CUT?A.scene:B.scene, t=u*seconds;
      this.bloom=lerp(A.bloom??.30,B.bloom??.28,ramp(u,.80,.90)); this.exposure=lerp(A.exposure??1.7,B.exposure??1.7,ramp(u,.80,.90));
      this.blur=calm?0:.34*ramp(u,.12,.17)*(1-ramp(u,GRIP-.05,GRIP))+.40*ramp(u,DROP+.01,DROP+.03)*(1-ramp(u,LAND-.03,LAND+.01));
      rig.visible=u>.075&&u<CUT; extra.visible=true;
      key.intensity=2*ramp(u,.08,.16); halo.intensity=ember.intensity=lamp.intensity=0;
      if(u===0){ film.room(A,u,dt); film.settle(A); dot.flow=dot.tail=1; last=0; return film.frame(u,A.scene,home,home,50,1); }

      if (world===A.scene) {
        film.room(A,u,dt);
        train.position.set(x,top,far+9+292*(u-HIT)); train.visible=u>HIT-.16; halo.intensity=24*ramp(u,HIT-.12,HIT-.03); ember.intensity=u>HIT-.16?2.3:0;
        halo.position.set(x,top+1.55,train.position.z+1.4); ember.position.set(x-.48,top+.024,train.position.z-33.1);
        tube.visible=u>.60;
        const gather=ramp(u,.004,.075), hop=span(u,.066,.118), off0=u<.118;
        dot.rotation.set(0,0,0); dot.ripple=.15+.3*bump(span(u,0,.2)); dot.look(null); dot.glow=.12*(1-ramp(u,0,.1));
        if(off0) {                                                             // it lets go of the machine, pulls itself together, and springs down on to the line
          dot.scale=lerp(A.dot.size,1.3,ramp(u,.01,.09)); dot.floor=hop>.02?-3:0;
          p.copy(home).lerp(V(-1.5,.0,1.2),ramp(u,.012,.085)); c.set(x,mid+.10-.5*1.3,-5.5);
          head.set(lerp(p.x,x,hop),lerp(p.y,c.y,hop)+4*1.05*hop*(1-hop),lerp(p.z,run(.118),hop*hop*(1.6-.6*hop)));
          dot.position.copy(head); dot.between(A.dot.shape,ball,gather); dot.tail=1; dot.flow=1; span1.mesh.visible=false;
          head.y+=.5*dot.scale;
        } else {
          let z=u<GRIP-.006?run(u):grab.z; const L=Math.max(0,broke-z), hold=ramp(u,GRIP-.022,GRIP+.022), w=swim(L,L,u);
          head.set(x+w.x,mid+w.y+.10*(1-ramp(u,EDGE,EDGE+.04)),z);
          // the brace, the train's weight, the note afterwards
          if(u>GRIP){ const tg=(u-GRIP)*seconds, to=(u-OFF)*seconds; head.z+=.55*Math.exp(-5*tg)*Math.sin(tg*19); if(u>HIT)head.y-=.13*ramp(u,HIT,HIT+.02)*(1-ramp(u,OFF,OFF+.03)); head.y+=.10*shake(to); }
          const swell=ramp(u,SLIP+.02,SLAM+.004), slip=ramp(u,SLAM+.008,DROP+.012);
          if(swell){ head.y-=.42*swell+.55*slip; head.z+=.25*swell; }
          head.y-=fall(u);
          dot.scale=lerp(1.3,S,ramp(u,EDGE,.27))+.20*bump(span(u,EDGE-.03,EDGE+.045))+.62*swell;
          dot.floor=-3; dot.tail=u<EDGE?.8:u<DROP+.004?0:.5; dot.flow=u<EDGE?1:u<SLAM?.55:u<DROP+.01?1:.5;
          if(u<EDGE+.03) dot.between(ball,nose,ramp(u,EDGE-.02,EDGE+.03));
          else if(u<SLIP) dot.between(nose,hand,hold);
          else if(u<DROP) dot.between(hand,hang,ramp(u,SLIP+.012,SLAM+.006));
          else dot.between(hang,ball,ramp(u,DROP-.002,DROP+.022));
          dot.position.copy(head); dot.position.y-=.5*dot.scale;
          span1.mesh.visible=u>EDGE&&u<SLAM; if(span1.mesh.visible)metal(u,head.z);
          if(once(u,GRIP)){ dot.knock(v.set(0,0,-1),1.1); dot.spill(2,v.set(.4,2.2,1.6),.4); }
          if(once(u,HIT+.004))dot.knock(v.set(0,-1,.3),.8);
          if(once(u,SLAM)){ dot.knock(v.set(0,-.2,-1),1.5); dot.spill(3,v.set(-.6,1.6,-1.2),.5); }
        }
        cards.position.copy(head); lamp.position.set(head.x-1.4,head.y+1.6-2.2*ramp(u,DROP,CUT-.02),head.z+1.5);
        lamp.intensity=9*ramp(u,.12,.2)+34*ramp(u,DROP,CUT-.02); lamp.color.set('#ffd9a8');

        // The lens: just behind its shoulder all the way over, then down by the hand while the train goes across.
        const near=ramp(u,GRIP-.05,GRIP+.05), away=ramp(u,SLIP-.01,SLAM), dive=ramp(u,DROP-.012,DROP+.032);
        const phone=innerHeight>innerWidth?1.25:1, low=ramp(u,HIT-.10,HIT-.01);
        off.set(-2.05-.35*Math.sin(t*1.7),.95-.25*ramp(u,.24,.34),3.3+.5*ramp(u,.2,.3)).multiplyScalar(phone*lerp(.78,1,ramp(u,EDGE-.03,EDGE+.05)));
        p.set(lerp(head.x,x,.6),lerp(head.y,mid,.6),head.z).add(off); l.set(lerp(head.x,x,.5)+.45,mid+.12,head.z-2.4);
        c.set(x-2.55-.35*low,mid+.62-.52*low,grab.z+3.55-.35*low); if(phone>1)c.z+=.8; p.lerp(c,near); c.set(x+.42,mid+.14+.34*low*(1-ramp(u,OFF,SLIP)),grab.z-.75); l.lerp(c,near);
        if(away){ c.set(x-2.5,mid+.30,grab.z+4.6); p.lerp(c,away); c.copy(head); c.y+=.1; l.lerp(c,away); }
        if(dive){ c.copy(head).add(BESIDE).addScaledVector(off.set(-1.0,-.9,1.4),1-ramp(u,DROP,DROP+.045)); p.lerp(c,dive); c.copy(head); c.y+=.12; l.lerp(c,dive); }
        if(!calm){ p.addScaledVector(shudder((u-GRIP)*seconds,q),.07); const rumble=ramp(u,HIT-.02,HIT+.01)*(1-ramp(u,OFF-.01,OFF+.02)); p.y+=.012*rumble*Math.sin(t*71); p.x+=.008*rumble*Math.sin(t*57+1); p.addScaledVector(shudder((u-SLAM)*seconds,q),.06); }
        rain.position.set(p.x,p.y-6,p.z-6); rain.update(t); rain.visible=u<DROP+.02;
        last=u;
        const start=1-ramp(u,.03,.15);
        return film.frame(u,A.scene,p,l,lerp(56,50,near)+8*dive,start,0,lerp(76,70,near)+6*dive);
      }

      // the same shaft, the same fall, with the sealed room at the bottom of it
      film.room(B,u,dt);
      const down=drop-fall(Math.min(u,LAND)), set=span(u,LAND,.985), slope=.36*Math.min(down,7.5)*(1-.25*Math.min(1,down/7.5));
      dot.rotation.set(0,B.dot.turn*ramp(set,.0,.8),0); dot.scale=lerp(S+.62,SB,ramp(set,0,.7)); dot.look(null);
      head.copy(target).addScaledVector(out,slope); head.y+=down+.5*dot.scale;
      dot.position.copy(head); dot.position.y-=.5*dot.scale;
      if(u<LAND){ dot.floor=-3; dot.between(hang,ball,1); dot.tail=.5; dot.flow=.5; }
      else { dot.floor=B.dot.floor??0; dot.tail=set>.3?1:0; dot.flow=1; dot.between(ball,B.dot.shape,ramp(set,.08,1)); }
      if(once(u,LAND)){ dot.knock(v.set(0,-1,-.25),1.3); dot.spill(3,v.set(0,2.4,.9),.5); }
      dot.ripple=lerp(.45,.15,set); dot.glow=lerp(0,.055,set); dot.u.uRough.value=0;
      tubeB.position.set(target.x+out.x*2.1,20.2,target.z+out.z*2.1); tubeB.visible=down>4;
      cardsB.position.copy(head); cardsB.visible=set<.9; cardsB.scale.setScalar(1); chase.position.set(head.x-1.4,head.y-.6,head.z+1.5); chase.intensity=43*(1-ramp(u,LAND-.02,LAND+.05))+9*bump(span(u,LAND-.02,.98))*.6;
      const join=ramp(u,CUT+.008,.945);
      p.copy(head).add(BESIDE); l.copy(head); l.y+=.12;
      last=u;
      if (u===1){ film.settle(B); dot.glow=.055; dot.flow=dot.tail=1; }
      return film.frame(u,B.scene,p,l,58,0,join,76);
    },
    dispose(){ if(begun)dot.flow=dot.tail=1; span1.dispose(); lights.removeFromParent(); release(rig); release(extra); }
  };
}
