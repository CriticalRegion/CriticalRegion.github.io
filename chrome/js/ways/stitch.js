import * as T from 'three';
import { Bake, chrome, only, paint, parts, sculpt, C, E, B as box, towers, downtown } from '../places/platform.js';
import { weave } from '../demos/hnn.js';
import { bump, lerp, rng, span } from '../engine/maths.js';
import { V, ramp, release, take } from './rail.js';

const PI=Math.PI;
// a bolt of metal cloth: folds down its length, a hem that is not straight
const sheet={melt:.17,limbs:Array.from({length:15},(_,i)=>{const x=i/14*1.36-.68,f=Math.sin(i*1.27+.4),g=Math.sin(i*.83+1.9);return[x+.012*g,.075+.045*g,.034*f+.02*g,.036,x-.01*f,.985-.028*Math.abs(Math.sin(i*.45)),.014*f,.030];})};

function courier(ctx,prices) {
  const {kit}=ctx, actor=new T.Group(), coat=new T.Group(), rider=new T.Group();
  actor.add(rider,coat);
  const m=kit.mat('paint',{color:'#b05524',rust:.33,grime:.6}),
    ink=kit.mat('rubber',{color:'#151621',grime:.36}), seam=kit.mat('fabric',{color:'#291428'}),
    leather=kit.mat('fabric',{color:'#51363b',grime:.58}), gold=kit.mat('metal',{color:'#edba65',metal:.43}),
    red=kit.glow('#ff3414',7), optic=kit.glow('#ffa641',1.69);
  const shapes=[box(.075,0,1.32,0,.236,.325,.132,.092),E(.076,0,1.555,-.016,.307,.167,.143),
    E(.044,0,1.69,-.02,.149,.112,.134),box(.045,0,1.04,.01,.245,.079,.141,.054)];
  for(const s of [-1,1]) shapes.push(C(.078,s*.232,1.57,0,.103,s*.365,1.266,.039,.087),
    C(.06,s*.365,1.266,.039,.089,s*.38,1.025,-.087,.074));
  const shell=sculpt(parts(shapes,(x,y,z)=>.006*Math.sin(x*50+y*22)*Math.cos(y*18-z*21)
    +.009*Math.sin(y*67+Math.sin(x*14+z*19)*2)*Math.min(1,Math.abs(x)*3.6)
    +.008*Math.exp(-(((y-1.08)/.012)**2))),[-.51,.9,-.24],[.51,1.85,.24],.012);
  const silk=paint(576,576,c=>weave(c,prices));
  const metal=chrome(ctx,{rough:.14,uniforms:{dye:{value:silk},tailor:{value:0}},
    head:'uniform float tailor;',move:`float full=mix(.025,1.,tailor); p.z*=full; n=normalize(vec3(n.xy,n.z/max(full,.16))+vec3(.10*sin(p.y*9.+p.x*5.),.03*sin(p.x*14.),0.)*(1.-tailor));`,
    fhead:'uniform sampler2D dye;uniform float tailor;',
    paint:`c=c/(1.+.39*c);
      vec2 st=vec2(vO.x/.45+.5,(vO.y-1.105)/.45);
      float border=max(abs(st.x-.5),abs(st.y-.5));
      float stitch=.68+.32*sin((st.x+st.y)*355.);
      vec3 cloth=texture2D(dye,clamp(st,0.,1.)).rgb*stitch;
      if(border>.49)cloth=vec3(.82,.29,.04)*stitch;
      if(border>.501&&border<.52&&sin(180.*(st.x+st.y))>.0)cloth=vec3(.12,.02,.015);
      float body=step(border,.53)*smoothstep(.06,.104,vO.z);
      c=mix(c,mix(c*.55+vec3(.025,.015,.048),cloth,.86*body),tailor);
      c+=vec3(.23,.08,.04)*smoothstep(.4,.95,f);`
  });
  const jacket=only(new T.Mesh(shell,metal)); coat.add(jacket);
  const b=new Bake(), trims=new Bake(), ball=new T.SphereGeometry(1,44,28);
  b.add(ink,ball,[0,1.876,-.07],null,[.169,.196,.174]);
  b.add(m,ball,[0,1.93,-.068],null,[.18,.16,.189]);
  b.cyl(ink,.186,.176,.057,0,1.898,-.067,{seg:48});
  b.box(red,.118,.019,.024,0,1.899,.116,{r:.008});
  for(const x of [-.057,-.04]){
    const stripe=[];
    for(let i=0;i<=16;i++)stripe.push([x,1.93+.16*Math.sin(i*PI/16),-.068+.187*Math.cos(i*PI/16)]);
    b.tube(gold,stripe,.006,{n:28,seg:6});
  }
  for(let i=0;i<6;i++)b.box(ink,.028,.006,.014,.04,.925+1+i*.012,.119-i*.003,{rot:[.2,.17,.2],r:.002});
  b.box(ink,.22,.3,.21,0,1.674,-.058,{r:.07});
  for(const s of [-1,1]){
    b.cyl(ink,.076,.076,.037,s*.166,1.872,-.061,{rot:[0,0,PI/2]});
    b.cyl(gold,.049,.049,.04,s*.174,1.872,-.061,{rot:[0,0,PI/2]});
    b.rod(ink,[s*.38,1.002,-.073],[s*.36,.986,-.225],.056);
    b.rod(leather,[s*.12,1.12,0],[s*.194,.69,-.274],.123,{r2:.09,seg:20});
    b.rod(ink,[s*.194,.69,-.274],[s*.173,.314,.009],.09,{r2:.064,seg:18});
    b.box(ink,.162,.143,.29,s*.172,.302,-.064,{r:.058,seg:2});
    b.rod(gold,[s*.385,.984,-.22],[0,.813,-.455],.028);
    trims.tube(seam,[[s*.134,1.688,.06],[s*.25,1.614,.087],[s*.303,1.456,.132],[s*.389,1.271,.128],[s*.394,1.06,.015]],.009);
    trims.cyl(seam,.08,.084,.06,s*.379,1.047,-.07,{rot:[.41,0,0]});
    for(let j=0;j<21;j++){
      trims.box(optic,.004,.011,.006,s*.211,1.108+j*.021,.147,{r:0});
    }
    trims.tube(gold,[[0,1.612,.147],[s*.144,1.608,.148],[s*.25,1.562,.119],[s*.295,1.524,.111]],.008);
    b.box(leather,.188,.33,.38,s*.226,.63,.226,{r:.042,seg:2,rot:[.04,.025*s,.033*s]});
    b.box(ink,.2,.087,.403,s*.226,.757,.225,{r:.023,rot:[.04,.025*s,.033*s]});
    b.box(leather,.045,.317,.018,s*.226,.653,.43,{r:.004});
    b.box(gold,.067,.057,.02,s*.226,.678,.441,{r:.009});
    b.bolt(ink,s*.226,.678,.454,[PI/2,0,0],.014);
  }
  trims.cyl(seam,.156,.163,.062,0,1.714,-.018,{seg:48});
  trims.add(leather,new T.TorusGeometry(.142,.03,10,44),[0,1.69,-.012],[1.5,0,.07]);
  for(const s of [-1,1])trims.bolt(gold,s*.073,1.684,.137,[PI/2,0,0],.012);
  trims.cyl(ink,.241,.23,.055,0,1.005,0,{seg:52});
  b.box(ink,.337,.26,.883,0,.725,-.043,{r:.114,seg:3});
  b.box(m,.4,.161,.53,0,.725,.237,{r:.074,seg:3});
  b.box(red,.273,.047,.045,0,.724,.492);
  b.add(ink,new T.TorusGeometry(.238,.069,12,40),[0,.31,.234],[0,PI/2,0]);
  b.cyl(gold,.186,.186,.043,0,.31,.234,{rot:[0,0,PI/2]});
  b.into(rider);const trim=trims.into(coat);
  return {actor,coat,rider,trim,silk,tailor:metal.uniforms.tailor};
}

// Resolve window lights into short diagonal stitches. At street level the fibres
// leave the masonry entirely and run back into the coat.
function street(ctx) {
  const {kit}=ctx,scene=new T.Scene(),r=rng(442);
  const rows=downtown(208,4,{near:89,free:(x,z,w)=>Math.abs(x)<w/2+8});
  for(let i=0;i<31;i++)for(const s of [-1,1]){
    const x=s*(11+r()*4),z=6-6.4*i,h=10+r()*42;
    rows.push([x,-3,z,12,h,6.3,0,.58],[x-s*6.14,2.45,z,.42,1+r()*4,.55,2]);
  }
  const city=towers(rows,{haze:.011}),sky=kit.sky(), cloth={value:0};
  for(const o of [city,sky]){
    o.material.uniforms.cloth=cloth;
    const f=o.material.fragmentShader;
    o.material.fragmentShader='uniform float cloth;\n'+f.slice(0,f.lastIndexOf('}'))+`
      vec2 a=gl_FragCoord.xy/vec2(5.,8.); a.x+=mod(floor(a.y),2.)*.5;
      vec2 b=fract(a)-.5;b.x+=b.y*.37;
      float strand=1.-smoothstep(.23,.53,length(b*vec2(1.32,.81)));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.023,.006,.035)+
        strand*pow(gl_FragColor.rgb,vec3(.82))*vec3(1.6,.84,1.48),cloth);
    }`;
  }
  scene.add(city,sky);
  const lines=new Bake({seed:97}), neon=[kit.glow('#fc945e',2),kit.glow('#be88ff',2.2),kit.glow('#ff5a91',2),kit.glow('#a3e7f4',1.65)];
  const comb=kit.mat('metal',{color:'#a77847',rust:.5});
  for(let i=0;i<180;i++){
    const s=i%2?1:-1,x=s*(1.6+r()*4.35),y=.17+6*r(),c=neon[i%4];
    if(i<62){
      const z=-i*1.4;
      lines.sag(c,[s*7,y,z],[s*6.5,y+4*r(),z-23],1+r(),.008+r()*.015);
      lines.rod(comb,[s*6.5,0,z],[s*6.5,7.2,z],.041,{seg:6});
    } else if(i%4===0){
      lines.tube(c,Array.from({length:37},(_,k)=>[x+.35*Math.sin(k*2+i),.12+.07*Math.cos(i+k*2),-k*3]),.009,{n:104,seg:4,tint:.55});
    } else lines.rod(c,[x,.04+r()*.05,0],[x,.04,-108],.006,{seg:4,tint:.51});
  }
  const threads=new T.Group();lines.into(threads,{cast:false});scene.add(threads);
  scene.add(kit.box(15,.26,158,kit.mat('tile',{color:'#281932',damp:.54,rough:.49}),0,-.13,-65));
  const signs=['sandchef','bullet','zetamac','barberneon','ring','openlate'].map((key,i)=>{
    const s=kit.signFor(key,{h:i===3?3.4:1.02,px:512});
    const side=i%2?1:-1;
    s.position.set(4.9*side,3.6+i%3,-23-i*11);
    s.rotation.y=-side*.36;
    scene.add(s);
    return s;
  });
  const key=new T.DirectionalLight('#ffbf89',3.6);key.position.set(-4,7,3);scene.add(key);
  const edge=new T.DirectionalLight('#a875ff',5);edge.position.set(4,1,-4);scene.add(edge);
  return {scene,cloth,threads,signs};
}

export default async function stitch(ctx,A,B) {
  const {kit,dot}=ctx, seconds=5.9;
  const film=take(ctx,A,B,seconds,[[.06,'stretch'],[.19,'rip'],[.27,'stitch'],[.34,'whoosh'],[.58,'brush'],[.78,'clink'],[.94,'plip']]);
  const {scene,cloth,threads,signs}=street(ctx);scene.environment=A.scene.environment;
  const {actor,rider,coat,trim,silk,tailor}=courier(ctx,A.prices);
  const loom=new T.Group(),cutters=new T.Group(), blade=kit.mat('metal',{color:'#ac9775',rough:.29});
  A.scene.add(loom);loom.add(cutters);
  const warp=new Bake(), warpLines=new T.Group(), silkThread=kit.glow('#e9bdff',.81);
  for(let i=0;i<=42;i++){
    const x=1.1+(i-21)*.048;
    warp.rod(silkThread,[x,1.69,-.88],[x,1.99,1.31],.004,{seg:4,tint:.22+(i%3)*.2});
  }
  warp.into(warpLines,{cast:false});loom.add(warpLines);
  for(const s of [-1,1]) {
    const bladeArm=new Bake();
    bladeArm.rod(blade,[-.29,0,.05],[.48,0,.05],.036,{r2:.005,seg:14});
    bladeArm.add(kit.mat('paint',{color:'#c85a23'}),new T.TorusGeometry(.083,.024,9,40),[-.36,.056*s,.05]);
    bladeArm.bolt(blade,0,0,.076,[PI/2,0,0],.052);
    const arm=new T.Group();arm.position.z=s*.022;
    bladeArm.into(arm,{cast:false});cutters.add(arm);
  }
  const p=V(),l=V(), pattern=V(1.1,.45,1.34), station=V(), hook=B.dot.at;
  const sleeve=new T.Group(), hand=new Bake();
  const glove=kit.mat('rubber'), cuff=kit.mat('fabric',{color:'#66313c',grime:.6});
  hand.add(cuff,sculpt(parts([
    C(.14,-1.19,.99,.56,.127,-.565,1.14,.375,.106),
    C(.08,-.565,1.14,.375,.116,-.205,1.637,.204,.071)
  ],(x,y,z)=>.004*Math.sin(y*78+x*26+Math.cos(z*42)*1.6)+.004*Math.sin(13*x+y*42)),
  [-1.37,.85,.06],[-.104,1.75,.74],.011));
  hand.rod(glove,[-.255,1.57,.218],[-.194,1.663,.19],.087,{r2:.081,seg:28});
  hand.rod(kit.mat('metal',{rust:.47,grime:.71}),[-.23,1.612,.204],[-.221,1.626,.201],.089,{seg:32});
  hand.rod(glove,[-.205,1.64,.21],[-.074,1.771,.106],.071,{r2:.064,seg:22});
  hand.rod(glove,[-.117,1.714,.147],[-.044,1.69,.107],.026);
  for(let i=0;i<4;i++)hand.tube(glove,[[-.096,1.778-i*.016,.117],[-.046,1.823-i*.019,.117],[.017,1.833-i*.022,.082],[.02,1.807-i*.022,.045]],.014);
  hand.into(sleeve,{cast:false});B.scene.add(sleeve);
  const actorLight=kit.card(1,3,'#ffd49a',3.5,[-1,2,1],[0,1.3,0]);
  actor.add(actorLight);
  // The last stitch runs down the right sleeve. Match on the same cuff in the booth.
  const seam=new T.CatmullRomCurve3([V(.19,1.62,.12),V(.28,1.52,.105),V(.37,1.29,.127),V(.38,1.05,.001)]);
  const piping=only(new T.Mesh(new T.TubeGeometry(seam,32,.008,8),kit.glow('#ffe8c5',1.52)));
  coat.add(piping);
  const bead=only(new T.Mesh(new T.SphereGeometry(.034,24,16),chrome(ctx,{rough:.045})));
  const thread=only(new T.Mesh(new T.CylinderGeometry(.006,.003,1,10),bead.material));
  B.scene.add(thread);
  return {seconds, flood:0, sets:[scene],
    update(u,dt) {
      const lift=ramp(u,0,.16), cut=ramp(u,.152,.29), go=ramp(u,.28,.382), ride=span(u,.31,.79);
      const close=ramp(u,.679,.779), hang=ramp(u,.78,.93), land=ramp(u,.84,1);
      const back=u>=.779, mill=u<.31;
      this.exposure=lerp(lerp(A.exposure??1.7,1.65,go),B.exposure??1.7,hang);
      this.bloom=lerp(A.bloom??.28,B.bloom??.28,land)-.19*bump(span(u,.06,.308));
      loom.visible=mill; sleeve.visible=back&&u<.965;
      const world=mill?A.scene:back?B.scene:scene;
      const follow=ramp(u,.676,.774), drip=span(u,.79,.886);
      if(bead.parent!==(back?B.scene:coat))(back?B.scene:coat).add(bead);
      bead.visible=u>.66&&u<.914;
      thread.visible=back&&u<.884;
      piping.visible=!mill;
      if(mill||back)film.room(mill?A:B,u,dt);
      if(actor.parent!==world)world.add(actor);
      actor.visible=!back && u>.152; rider.visible=!mill;
      tailor.value=ramp(u,.257,.41);trim.forEach(m=>m.visible=u>.31);
      dot.visible=true;dot.ripple=.15;dot.floor=0;
      if(mill) {
        dot.position.lerpVectors(A.dot.at,pattern,lift);dot.rotation.y=A.dot.turn*(1-lift);
        dot.scale=lerp(A.dot.size,1.62,lift)*(1-.999*ramp(u,.194,.284));
        if (!u)film.settle(A);
        else dot.between(A.dot.shape,sheet,lift);
        actor.position.set(1.1,1.2-1.34*1.96,1.46);actor.scale.setScalar(1.96);
        cutters.visible=u>.12&&u<.292;
        cutters.position.set(lerp(.06,2.31,cut),1.46+.43*bump(cut),1.65);cutters.rotation.z=.48*Math.cos(cut*PI);
        const angle=.23+.18*Math.cos(cut*18);
        cutters.children[0].rotation.z=angle;cutters.children[1].rotation.z=-angle;
        warpLines.visible=u>.092&&u<.278;
        p.set(1.1,1.63,4.92-2.18*ramp(u,.23,.31));l.set(1.1,1.24,1.36);
        return film.frame(u,world,p,l,43,1-ramp(u,0,.156));
      }
      if(!back) {
        for(const sign of signs)sign.update(u*seconds,ctx.calm);
        const z=-ride*78,sway=.36*Math.sin(ride*8), jog=.032*Math.sin(ride*42);
        actor.position.set(sway,jog,z);actor.rotation.z=-.108*Math.cos(ride*8);actor.scale.setScalar(1);
        coat.rotation.y=.025*Math.sin(ride*36);coat.position.y=.018*Math.sin(ride*21);
        station.copy(actor.position);station.y+=1.39;
        dot.position.copy(station);dot.rotation.y=0;dot.scale=.00001;
        cloth.value=ramp(u,.38,.626);threads.scale.y=.065+.935*cloth.value;
        const narrow=ctx.camera.aspect<.85;
        seam.getPoint(follow,bead.position);
        const distance=.69+(narrow?2.12:1.68)*bump(ride)+.32*close;
        p.set(sway*.47+.32*Math.sin(ride*6)*bump(ride),1.46+jog*.6,z+distance);
        l.copy(station);l.z-=.31*bump(ride);
        if(narrow){l.x-=1.26*actor.rotation.z;l.y-=.06*bump(ride);}
        p.x+=.59*close;p.y-=.31*close;
        l.x+=.34*close;l.y-=.22*close;
        return film.frame(u,world,p,l,58);
      }
      dot.scale=B.dot.size;dot.position.copy(hook);
      dot.position.x-=.48*(1-hang);dot.position.y+=.17*bump(hang);dot.position.z+=.88*(1-hang);
      dot.rotation.set(0,(B.dot.turn||0)*hang,0);dot.between(B.dot.shape,B.dot.shape,1);
      dot.glow=.035;dot.u.uRough.value=.12;
      sleeve.position.copy(dot.position);sleeve.position.x-=ramp(u,.918,.965)*2;
      const cuff=V(.345,1.11,.053).applyEuler(dot.rotation).add(dot.position);
      bead.position.copy(cuff);bead.position.y=lerp(cuff.y,.036,drip*drip);
      bead.scale.setScalar(1-ramp(u,.886,.914));bead.scale.y*=1+1.1*bump(drip);
      const len=(cuff.y-bead.position.y)*(1-ramp(u,.846,.884));
      thread.scale.y=len;thread.position.copy(cuff);thread.position.y-=len*.5;
      l.copy(dot.position);l.y+=1.17-.65*bump(drip);l.x+=.34*(1-hang);
      p.copy(l);p.z+=1.12+1.46*hang;p.x+=.25-hang*.81;p.y+=.16;
      if(u===1){film.settle(B);dot.glow=.035;}
      return film.frame(u,world,p,l,49,0,land);
    },
    dispose(){for(const sign of signs)sign.dispose?.();silk.dispose();release(bead);release(thread);release(actor);release(sleeve);release(loom);release(scene);}
  };
}
