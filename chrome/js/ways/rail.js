import * as T from 'three';
import { Bake, TRACK, beam, chrome, only, railShape, shot } from '../places/platform.js';
import { ease, span, lerp, bump } from '../engine/maths.js';

export const V = (x, y, z) => new T.Vector3(x, y, z);
export const ramp = (u, a, b) => ease(span(u, a, b));
const { x, y, broke, far } = TRACK;

// Borrow the actual room cameras at the splices, including phone lens and pointer sway.
export function take(ctx, A, B, seconds, cues) {
  const { dot, app, audio } = ctx, from = shot(ctx, A), to = shot(ctx, B);
  const startTime=app.t;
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
  tailLight.position.set(-.48,.024,-33.1);train.add(tailLight);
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

export default async function rail(ctx,A,B) {
  const { kit,dot } = ctx, seconds = 6;
  const film = take(ctx,A,B,seconds,[[.07,'whoosh'],[.23,'stretch'],[.43,'clink'],[.54,'ring'],[.63,'whoosh'],[.73,'rip'],[.95,'clink']]);
  const rig = new T.Group(), train = express(kit);
  const steel = chrome(ctx, {
    head:'uniform float len,wave;',
    uniforms:{len:{value:1},wave:{value:0}},
    move:`float s=p.z; p.z=-s*len; n.z=-n.z;
      float a=sin(s*3.14159)*wave; p.y+=a*(.42+.22*sin(s*12.));
      p.x+=a*.18*sin(s*9.);`,
    side:T.DoubleSide,
    bump:`n=normalize(n+vec3(.041*sin(vO.z*2.4+vO.x*43.),0.,.035*sin(vO.z*5.3+vO.x*11.)));`,
    paint:`float hot=pow(.5+.5*cos(vO.z*1.6),8.);
      c=c*.85+vec3(.03,.12,.21)+vec3(.53,.87,1.14)*pow(1.-abs(dot(n,d)),4.);
      c+=vec3(1.,.36,.046)*(1.+hot*4.)*(smoothstep(.13,.146,vO.y)-smoothstep(.149,.16,vO.y));
      c=c/(1.+.15*c);`
  });
  const bridge = only(new T.Mesh(new T.ExtrudeGeometry(railShape(),{depth:1,steps:144,bevelEnabled:false}),steel));
  bridge.frustumCulled = false;
  terminus(kit,rig);
  rig.add(train,bridge,kit.card(4,70,'#fff2c6',4,[x-4,5,-78],[x,y,-78]));
  const key = new T.DirectionalLight('#ffa466',2); key.position.set(-4,5,5);rig.add(key);
  const rain = kit.rain(1600,[20,14,34],{length:.56,opacity:.33});rig.add(only(rain));
  const halo = new T.PointLight('#fad69b',24,9);train.add(halo);halo.position.set(0,1.55,1.4);
  A.scene.add(rig);
  const p=V(),l=V(),leap=V(x,y,broke), landing=V(-.6,.6,5.8);
  // Running for the gap, then thrown across it: a head with everything else streaming out behind.
  const dash={melt:.15,limbs:[[0,.27,-.34,.23,.02,.21,.16,.15],[.02,.21,.16,.14,-.04,.13,1.02,.035],[.12,.22,-.12,.10,.30,.07,.70,.018],[-.13,.20,-.06,.10,-.34,.06,.86,.016],[0,.36,-.30,.11,.05,.47,.42,.014],[-.04,.12,1.16,.030,-.05,.11,1.24,.022]]};
  const spear={melt:.12,limbs:[[0,.22,-1.15,.030,0,.24,-.35,.15],[0,.24,-.35,.15,0,.22,.5,.13],[0,.22,.5,.13,0,.17,1.5,.03],[.10,.24,-.05,.06,.17,.15,1.05,.012],[-.10,.22,.05,.06,-.18,.13,1.22,.012],[0,.17,1.62,.02,0,.17,1.70,.014]]};
  const tendril={melt:.1,limbs:[[0,.34,0,.34,0,.21,0,.11]]};
  const falling={melt:.18,limbs:[[0,.39,0,.38,0,1.28,-.08,.059],[0,1.52,-.1,.08,0,1.6,-.1,.035]]};
  const hatch=new Bake(), lining=kit.mat('metal',{color:'#585549',rust:.66}), bulb=kit.glow('#ff4d15',6);
  for(let j=0;j<8;j++){
    const h=-2.54-j*1.7;
    hatch.add(lining,new T.TorusGeometry(2.86,.16,8,38),[x,h,broke-.24],[Math.PI/2,0,0]);
    for(const s of [-1,1]){
      hatch.box(lining,.23,1.74,.29,x+s*2.68,h-.79,broke);
      hatch.box(bulb,.26,.28,.28,x+s*2.58,h,broke);
    }
  }
  hatch.into(rig,{cast:false});
  const glints=new T.Group();
  glints.add(kit.card(.81,4,'#b3ebff',6,[-1.21,1,1.28]),
    kit.card(3,.36,'#e5f3ff',5,[.1,2,1.38]),
    kit.card(.28,3,'#b7fbff',4,[1.45,.9,.36]));
  B.scene.add(glints);
  // Carry a pair of cage guides through the cut, registered to the falling drop.
  const cage=new T.Group(), guides=new Bake();
  for(const s of [-1,1]){
    for(const z of [-1.15,.75]){
      guides.box(lining,.13,68,.16,1.45*s,-23,z);
      for(let i=0;i<20;i++){
        const y=7-i*3.2;
        guides.box(lining,.29,.43,.22,1.45*s,y,z);
        guides.box(bulb,.08,.26,.035,1.45*s,y,z+.12);
      }
    }
  }
  guides.into(cage,{cast:false});
  const chase=new T.PointLight('#8fbfea',34,10);glints.add(chase);chase.position.set(-.52,.38,1.2);
  glints.add(kit.card(6,1,'#78caff',3,[.3,-1.4,1],[0,.3,0]));
  return { seconds, flood:0, sets:[A.scene],
    update(u,dt) {
      const a=ramp(u,0,.155), run=ramp(u,.115,.245), grow=ramp(u,.22,.445);
      const ride=ramp(u,.394,.707), snap=ramp(u,.70,.789);
      this.bloom=lerp(.30,B.bloom??.28,ramp(u,.78,.88));
      const world=u<.8?A.scene:B.scene;
      if(cage.parent!==world)world.add(cage);
      cage.visible=u>.775&&u<.912;
      cage.position.set(u<.8?x:landing.x,u<.8?y-8:landing.y+51,u<.8?broke:landing.z);
      this.exposure=lerp(A.exposure??1.7,B.exposure??1.7,ramp(u,.78,.88));
      rig.visible=u>.085 && u<.8; key.intensity=2*run; halo.intensity=24*run;
      if (u<.8) {
        film.room(A,u,dt);
        const end=lerp(broke,far,grow*(1-snap)), start=lerp(-1,broke,run);
        bridge.visible=u>.22 && u<.788;
        bridge.position.set(x,y,broke);
        steel.uniforms.len.value=Math.max(.001,broke-end);
        steel.uniforms.wave.value=bump(grow)*1.2-bump(snap)*3;
        train.position.set(x,y+.192,far-43+span(u,.342,.77)*144);
        const slip=ramp(u,.53,.63), z=lerp(broke+7,far+6,ride);
        dot.position.lerpVectors(A.dot.at,leap,a);
        dot.position.z=lerp(A.dot.at.z,start,a)+(end-broke);
        dot.position.y+=1.3*bump(a)-8*ramp(u,.77,.80);
        dot.rotation.set(0,lerp(A.dot.turn,0,a),0); dot.floor=0;
        dot.scale=lerp(A.dot.size,lerp(1.05,.57,grow),a)-.42*grow*(1-snap)+.53*bump(grow)+.31*bump(snap);
        dot.glow=.12+bump(grow)*2+.67*bump(snap);
        if (snap>0&&snap<1) {
          tendril.limbs[0][6]=3.8*bump(snap);
          dot.between(spear,tendril,ramp(u,.70,.722));
        } else if (u===0) film.settle(A);
        else if (u<.22) dot.between(A.dot.shape,dash,a); else dot.between(dash,spear,grow);
        dot.ripple=.15+.32*bump(a);
        if (u<.245) {
          p.set(x-1.65*run,1.22+run*1.42-.95*bump(span(u,.07,.245)),start+4.8-1.55*bump(span(u,.07,.245)));
          l.set(x,.1,start-3);
        } else {
          const arc=bump(span(u,.245,.485)), recoil=ramp(u,.697,.798);
          const side=slip;
          p.set(x-1.65*(1-grow)-11*arc-3.65*side,lerp(2.64,.42,grow)+5.3*arc+1.77*side,z-13*arc);
          l.set(x,lerp(.1,-.33,grow)+1.05*side,z-10-15*arc);
          const duck=bump(span(u,.559,.647));
          p.y-=2.03*duck; p.x-=.28*duck; l.y-=.87*duck;
          const follow=ramp(u,.641,.708);
          p.x=lerp(p.x,x-2.25-3*bump(snap),follow);
          p.y=lerp(p.y,1.2+1.9*bump(snap)-3*recoil,follow);
          p.z=lerp(p.z,end+3.67,follow);
          l.lerp(dot.position,follow); l.y-=recoil*.4;
        }
        rain.position.set(p.x,-6,p.z-6); rain.update(u*seconds);
        const fall=ramp(u,.774,.8);
        if(fall>0)dot.between(tendril,falling,fall);
        p.lerp(V(x-.4,dot.position.y+2.26,broke+2.9),fall);
        l.lerp(dot.position,fall);l.y+=.18*fall;
        return film.frame(u,A.scene,p,l,54+15*ride,1-a);
      }
      const down=1-ramp(u,.80,.92), jump=ramp(u,.887,.975), end=ramp(u,.87,1);
      film.room(B,u,dt);
      dot.position.lerpVectors(landing,B.dot.at,jump);dot.position.y+=down*51+1.8*bump(jump);
      dot.scale=lerp(.58,B.dot.size,jump);dot.rotation.set(0,B.dot.turn*jump,0);
      dot.between(falling,B.dot.shape,jump);dot.ripple=lerp(.48,.15,jump);dot.u.uRough.value=.055*jump;
      dot.glow=lerp(.12,.055,jump);
      glints.position.copy(dot.position);glints.visible=jump<.92;
      p.set(-1,2.86+51*down,8.7);l.set(-.6,down*51+.78,5.8);
      if (u===1){film.settle(B);dot.glow=.055;}
      return film.frame(u,B.scene,p,l,65,0,end);
    },
    dispose(){ release(rig);release(glints);release(cage); }
  };
}
