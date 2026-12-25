// The four little lights on the roof become four more, a hundred and fifty metres down.
import * as T from 'three';
import { bump, ease, lerp, rng, span } from '../engine/maths.js';

const V=(x,y,z)=>new T.Vector3(x,y,z);
const pour={melt:.184,limbs:[
  [0,.21,0,.204,.01,.38,.04,.154],
  [.01,.38,.04,.154,0,.63,.15,.091],
  [0,.63,.15,.091,0,.74,.34,.065],
  [0,.74,.34,.065,.05,.76,.57,.049],
  [.05,.76,.57,.049,.13,.75,.8,.04],
  [.13,.75,.8,.04,.12,.73,1.16,.063],
  [.12,.73,1.16,.063,.08,.73,1.45,.025]
]};
const stream={ melt:.18, limbs:[
  [0,.23,0,.21, .01,.48,0,.14],
  [.01,.46,0,.14, -.012,1.25,.03,.048],
  [-.012,1.23,.03,.045, .03,1.89,.06,.016],
  [.03,2.09,.053,.033, .03,2.11,.053,.028],
  [.035,2.35,.07,.02, .035,2.35,.07,.02],
] };
const film={melt:.16,limbs:[
  [0,.042,0,.163,.11,.04,.02,.145],
  [.11,.04,.02,.145,.22,.032,.04,.092],
  [.22,.032,.04,.092,.32,.032,.062,.06],
  [.32,.032,.062,.06,.415,.03,.055,.04],
  [.415,.03,.055,.04,.47,.032,.035,.036]
]};
const neck={melt:.09,limbs:[
  [0,.17,0,.164,0,.43,0,.123],
  [0,.43,0,.123,-.03,.78,0,.062],
  [-.03,.78,0,.062,.02,1.07,0,.024],
  [.02,1.07,0,.024,.04,1.19,.02,.044],
  [.04,1.19,.02,.044,.048,1.29,.03,.02]
]};

function fracture(group,noise,drop) {
  // Both sides of the fault started as the same edge. Offset the torn
  // faces by depth, keeping the route between them open for the lens.
  const r=rng(920), vertices=[], indices=[];
  for(const side of [-1,1]){
    let walk=0;
    for(let i=0;i<=240;i++){
      const x=(i-120)*.061, edge=Math.min(1,Math.abs(x)*2.4);
      walk=walk*.84+.1*(r()-.5);
      const lip=-4.55+.11*Math.sin(4*x)+walk*edge+side*(.046+r()*.023+Math.abs(x)*.085);
      const y=1.075+edge*(r()*.083+.045*Math.sin(4*x));
      const start=vertices.length/3;
      vertices.push(x,.32,lip+side*.16,x,.78,lip+side*(.005+r()*.08),x,y-.03-r()*.085,lip,
        x,y-.006,lip+side*(.028+r()*.067),x,y,lip+side*.22,x,y-.03,-4.55+side*5.6);
      if(i) for(let j=0;j<5;j++){
        const a=start+j; indices.push(a-6,a-5,a,a,a-5,a+1);
      }
    }
  }
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();
  const mat=new T.ShaderMaterial({side:T.DoubleSide, uniforms:{stone:noise,drop:{value:drop}},
    vertexShader:`varying vec3 p,N;void main(){p=position;N=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec3 p,N; uniform sampler2D stone;uniform vec3 drop;
    void main(){
      vec3 n=normalize(mix(gl_FrontFacing ? N : -N,vec3(0.,1.,0.),smoothstep(1.,1.066,p.y)*.84));
      vec2 uv=p.xz+vec2(.07,.86)*p.y;
      vec4 a=texture2D(stone,uv*.85),b=texture2D(stone,uv*4.2),c=texture2D(stone,uv*13.);
      float k=.42*b.b+.36*c.g+.22*b.a;
      float seam=abs(p.z+4.55-.13*sin(4.*p.x))-.12*abs(p.x);
      float rough=1.-smoothstep(.07,.25,seam+.075*(b.g-.5));
      float crack=abs(a.g-.5+.14*(b.b-.5)+.05*(c.b-.5));
      float key=exp(-pow(abs(p.x+.62*(p.z+4.9)-.16)*3.1,2.));
      vec3 light=vec3(.11,.22,.28)+vec3(.9,.067,.021)*abs(p.x)+vec3(1.25,.74,.31)*key;
      vec3 albedo=mix(vec3(.052,.061,.066),vec3(.22,.182,.149),rough);
      albedo*=.22+1.48*k+.52*smoothstep(.57,.68,k);
      albedo*=1.-.81*smoothstep(.32,.63,a.b)*(1.-smoothstep(.002,.008+.021*b.r,crack));
      float tar=step(.32,seam)*smoothstep(.48,.55,a.r+b.g*.12);
      vec3 v=normalize(cameraPosition-p),h=normalize(v+normalize(vec3(-1.,.8,1.)));
      vec3 normal=normalize(n+vec3(b.b-.5,0.,c.b-.5)*(.53+rough*.79));
      vec3 wet=vec3(.92,.29,.12)*pow(max(dot(h,normal),0.),18.+46.*tar);
      vec3 col=light*albedo*(.25+.75*max(normal.y,0.))*(1.-tar*.68)+wet*(.08+tar);
      col*=.13+.87*smoothstep(.81,1.09,p.y+.024*(c.g-.5));
      col+=vec3(.12,.022,.004)*exp(-abs(p.y-.71)*15.)*k;
      col*=1.-.93*exp(-distance(p,drop)*9.);
      gl_FragColor=vec4(col,1.);
    }`});
  group.add(new T.Mesh(g,mat));
}

function rescue(kit, group) {
  const r=rng(620), mat=kit.mat('concrete',{color:'#544b46',grime:.81,damp:.85}), iron=kit.mat('metal',{color:'#32261c',rust:.45,grime:.88});
  const build=(shape,m,count)=>{
    const mesh=new T.InstancedMesh(shape,m,count), part=new T.Object3D(); group.add(mesh); mesh.count=0;
    return (x,y,z,w,h,d,roll=0,yaw=0,pitch=0)=>{
      part.position.set(x,y,z); part.scale.set(w,h,d); part.rotation.set(pitch,yaw,roll);
      part.updateMatrix(); mesh.setMatrixAt(mesh.count++,part.matrix);
    };
  };
  const stone=new T.IcosahedronGeometry(1,1), attr=stone.attributes.position;
  for(let i=0;i<attr.count;i++){
    const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i);
    const s=.93+.18*Math.sin(x*14+y*5+z*17);
    attr.setXYZ(i,x*s,Math.min(.54,y*s),z*s);
  }
  stone.computeVertexNormals();
  const slab=build(new T.BoxGeometry(),mat,110), rock=build(stone,mat,1024);
  const bar=new T.CylinderGeometry(1,1,1,7,12), v=bar.attributes.position;
  for(let i=0;i<v.count;i++) {
    const s=1+.17*Math.cos(v.getY(i)*Math.PI*12);
    v.setXYZ(i,s*v.getX(i),v.getY(i),s*v.getZ(i));
  }
  bar.computeVertexNormals();
  const rod=build(bar,iron,170);
  for(const side of [-1,1]){
    for(let i=0;i<185;i++){
      const x=r()*3-1.5,z=-4.55+Math.sin(x*4)*.13+side*(.13+Math.abs(x)*.12+r()**2*.7);
      const size=.004+r()**3*.032;
      rock(x,1.057,z,size,size*.77,size*.86,r(),r()*6,r()*.6);
    }
    for(let i=0;i<165;i++){
      const x=r()*13-6.5, z=-4.55+side*(.4+Math.abs(x)*.16+r()**2*2.35), s=.023+r()**3*(Math.abs(x)*.16+.055);
      rock(x,1.04+s*.34,z,s,s*(r()+.44),s*(r()+.52),r()*3,r()*4,r()*5);
      if(i%3===0 && Math.abs(x)>.57) rod(x,1.04,z,.014,.32+r()*.7,.014,r()*2,r()*4,r()*3);
    }
  }
  const tape=build(new T.BoxGeometry(),kit.mat('paint',{color:'#f1a524',grime:.51}),90);
  for(let i=0;i<250;i++) {
    const a=r()*Math.PI, rad=4.6+r()**2*9.4, x=rad*Math.cos(a), z=-4.-rad*Math.sin(a);
    const s=(.24+r()**2*1.35)*Math.min(1,6/rad);
    rock(x,.34*s,z,s,.48*s,s*.86,r()*.6,r()*6,r()*.7);
    if(i%4===0) slab(x,s*.55,z,s*2.1,s*.16,s,r()-.5,r()*3,r()-.5);
  }
  for(let i=0;i<16;i++){
    const x=i*1.19-9;
    rod(x,.64,-14,.028,1.28,.028,.05);
    for(let j=0;j<5;j++) tape(x+j*.23,1.23,-14,.18,.09,.023,-.19);
  }
  const burn=build(new T.SphereGeometry(1,12,8),kit.glow('#ff3a13',28),4);
  for(const x of [-1.28,1.28]) for(const z of [-3.26,-5.72]){
    rod(x,1.54,z,.053,1.12,.053,.04);
    burn(x,2.11,z,.073,.095,.073);
    const l=new T.PointLight('#ff2908',2.1,5); l.position.set(x,2.03,z); group.add(l);
  }
  const trench=kit.box(10,.18,3,kit.glow('#080e14',.9),0,.37,-4.55); group.add(trench);
  for(const x of [-.47,-.293,-.22,.17,.32,.41]){
    const z=-4.55+.11*Math.sin(x*4);
    rod(x,.927,z,.009,.56,.009,x*.38,0,Math.PI*.47);
    rod(x+.022,.922,z,.003,.56,.003,.12,0,Math.PI*.51);
  }
  const ember=new T.PointLight('#ff5224',.031,.57); ember.position.set(.08,.84,-4.51); group.add(ember);
  group.add(kit.card(.45,.032,'#8bebff',5,[0,.93,-4.61],[0,1.07,-4.55]));
  const beam=kit.spot('#ffc280',65,[4,7,-9],[.2,1,-4.4],{angle:.43,soft:.82});
  group.add(beam);
}

function shaft(kit, group) {
  const pipe=kit.mat('metal',{color:'#876048',rust:.74}), rail=kit.mat('metal',{color:'#485459',rust:.7});
  const collars=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,12),rail,500);
  const brackets=new T.InstancedMesh(new T.BoxGeometry(),pipe,500);
  const lamps=new T.InstancedMesh(new T.BoxGeometry(),kit.glow('#ffe5a8',3),50);
  collars.count=brackets.count=lamps.count=0;
  const matrix=new T.Matrix4();
  for(const x of [-2.4,-2.17,1.66,2.8,3.1]){
    const radius=Math.abs(x)>2.3?.116:.061;
    const drain=new T.Mesh(new T.CylinderGeometry(radius,radius,148,12),pipe);
    drain.position.set(x,75,-2.52); group.add(drain);
    for(let y=3;y<149;y+=2.9) {
      const r=radius+.02;
      collars.setMatrixAt(collars.count++,matrix.makeScale(r,.064,r).setPosition(x,y,-2.52));
      brackets.setMatrixAt(brackets.count++,matrix.makeScale(.36,.06,.16).setPosition(x,y,-2.425));
      if(Math.sin(y*x)>.82)
        collars.setMatrixAt(collars.count++,matrix.makeScale(r,.21,r).setPosition(x,y+.29,-2.52));
    }
  }
  for(let row=1;row<51;row+=2) {
    const y=row*2.9+.38;
    brackets.setMatrixAt(brackets.count++,matrix.makeScale(1.08,.18,.18).setPosition(-.2,y,-2.45));
    if(row%9!==0) lamps.setMatrixAt(lamps.count++,matrix.makeScale(.94,.033,.027).setPosition(-.22,y,-2.54));
  }
  group.add(collars,brackets,lamps);
  const sills=new T.InstancedMesh(new T.BoxGeometry(28,.089,.24),rail,51);
  for(let i=0;i<51;i++) sills.setMatrixAt(i,new T.Matrix4().makeTranslation(0,.57+2.9*i,-2.43));
  group.add(sills);
  const frames=new T.InstancedMesh(new T.BoxGeometry(),rail,51*7*4), m=new T.Matrix4();
  frames.count=0;
  for(let row=0;row<51;row++) for(let k=-3;k<=3;k++){
    const y=2.9*(row+.52),x=k*30/13;
    for(const dx of [-.854,0,.854])
      frames.setMatrixAt(frames.count++,m.makeScale(.053,1.81,.086).setPosition(x+dx,y,-2.393));
    frames.setMatrixAt(frames.count++,m.makeScale(1.83,.07,.14).setPosition(x,y+.88,-2.414));
  }
  group.add(frames);
  for(const y of [33,74,115]) group.add(kit.cables([-6,y,-2.7],[6,y+1,-2.73],3,{sag:.108}));
}

export default async function(ctx,A,B) {
  const {kit,app,dot,calm,audio}=ctx, set=new T.Group();
  const ground=new T.Group();
  rescue(kit,ground); shaft(kit,set); set.add(ground); A.scene.add(set);
  fracture(ground,A.city.air.uNoise,dot.position);
  const strip=new T.Group();
  strip.add(kit.card(.25,3.7,'#8beaff',3,[1,.1,-1.1],[0,0,0]),
    kit.card(.08,3.8,'#ff6227',4,[-1.3,-.2,.8],[0,0,0]),
    kit.card(2,.17,'#deefff',2,[.1,-1.1,-1],[0,0,0]));
  set.add(strip);
  const a=A.camera, b=B.camera, at=A.dot.at, end=B.dot.at, p=dot.position;
  const pos=V(), look=V(), offset=V(), aim=V(), glance=V(), view={pos,look};
  const eye0=a.pos.clone().sub(at), aim0=a.look.clone().sub(at);
  const from={scene:A.scene}, to={scene:B.scene};
  const start=app.t, seconds=8.65;
  const skyline=A.city.group.children.filter(m=>['relief','pipes','railings','tanks','blocks','far towers','lamps','specks','bay'].includes(m.name));
  const lens=(c,d,k)=>{
    view.fov=lerp(c.fov,d.fov,k);
    view.phoneFov=lerp(c.phoneFov||Math.min(80,c.fov*1.45),d.phoneFov||Math.min(80,d.fov*1.45),k);
    app.view(null,view);
  };
  const chase={fov:50,phoneFov:66}, close={fov:36,phoneFov:52};
  const cues=[[.184,'plip'],[.31,'stretch'],[.365,'whoosh'],[.806,'splash']];
  let form, last=0;
  // Directly interpolate matching rods here: the standard between() melts
  // a second time on exit and pads missing limbs by duplicating the head.
  function impact(flat,draw) {
    if(form!==film){ dot.to(film,0); form=film; }
    const {uA,uB,uBox,uK}=dot.u;
    for(let i=0;i<5;i++) {
      const a=stream.limbs[i], b=film.limbs[i], c=neck.limbs[i];
      for(let j=0;j<8;j++) (j<4 ? uA : uB).value[i].setComponent(j%4,lerp(lerp(a[j],b[j],flat),c[j],draw));
    }
    uBox.value.set(.8,2.55,.4); uK.value=lerp(lerp(.18,.16,flat),.14,draw);
  }
  function pose(a,b,k) {
    const stable=k===0?a:k===1?b:null;
    if(stable && stable===form) return;
    form=stable;
    if(stable) dot.to(stable,0); else dot.between(a,b,k);
  }
  return {seconds,black:0,flood:0,sets:[A.scene],
    update(u,dt) {
      const t=start+u*seconds, s=(a,b)=>ease(span(u,a,b));
      if(app.frozen==null) for(const cue of cues) if(last<cue[0] && u>=cue[0]) audio.play(cue[1]);
      last=u;
      this.black=s(.877,.901)*(1-s(.904,.937));
      dot.visible=true; dot.floor=0; dot.rotation.set(0,0,0);
      if(u>=.902){
        B.update?.(t,dt);
        const k=s(.902,.997), up=s(.902,.963);
        p.copy(end); p.y-=.205*(1-up);
        dot.rotation.y=B.dot.turn||0; dot.scale=B.dot.size??B.plan.size; dot.floor=B.dot.floor??0;
        dot.glow=.03; dot.ripple=lerp(.45,.15,up); dot.look(B.dot.look||null);
        pose(B.dot.shape||'drop',null,0);
        pos.copy(end).add(offset.set(.02,.23,.51)).lerp(b.pos,k);
        look.copy(end); look.y+=.076; look.lerp(b.look,k);
        lens(close,b,k);
        this.exposure=B.exposure??1.7; this.bloom=B.bloom??.28;
        return to;
      }
      const lean=s(.01,.115)*(1-s(.176,.3)), hop=span(u,.122,.184), lip=s(.208,.348);
      const fall=span(u,.352,.806), sink=s(.847,.915), land=s(.749,.805);
      const distance=148.763*fall*fall*(1.76-.76*fall);
      p.copy(at);
      p.x+=.16*lip+.32*Math.sin(9*fall)*Math.sin(Math.PI*fall);
      p.y+=.16*hop*(1-hop)+.056*s(.246,.29)-.22*s(.302,.345)-distance-.55*sink;
      p.z-=.618*lip+.322*s(.35,.46)+1.91*s(.697,.806)-.28*s(.818,.867);
      dot.scale=lerp(A.dot.size,.24,s(.50,.79));
      dot.glow=.008*s(.4,.66); dot.ripple=.15-.1*s(.22,.30)+.095*bump(fall)+.48*bump(span(u,.177,.223));
      glance.copy(A.billboard.dotPosition).lerp(aim.set(0,1,-4.55),s(.172,.27)); dot.look(u===0?null:glance);
      if(u<.205) pose('drop','puddle',.19*bump(span(u,.092,.122))+.38*bump(span(u,.18,.205)));
      else if(u<.357) {
        pose('drop',pour,s(.205,.316));
        // Hold the last bead on the coping while the first tumbles over it.
        if(u>=.316) {
          const reach=(150.058-p.y)/dot.scale;
          for(let i=0;i<pour.limbs.length;i++){
            const l=pour.limbs[i];
            dot.u.uA.value[i].y=l[1]*reach/.76;
            dot.u.uB.value[i].y=l[5]*reach/.76;
          }
        }
      }
      else if(u<.805) pose(pour,stream,s(.357,.382));
      else impact(s(.805,.821),s(.83,.884));
      A.drops.scale.setScalar(1-s(.205,.307)); A.ledge.visible=u<.46; set.visible=u>.195;
      ground.visible=u>.47;
      strip.position.copy(p); strip.rotation.y=fall*3;
      A.rain.position.y=p.y-4*s(.23,.44)-1; A.update(t,dt);
      for(const m of skyline) m.visible=u<.444;
      const tip=s(.20,.37), arc=s(.26,.455), dive=s(.32,.51), swing=s(.51,.728);
      const angle=arc*2.37+1.88*swing, tight=s(.376,.483)*(1-s(.592,.705));
      offset.copy(eye0); offset.y-=.18*lean; offset.z-=.20*lean;
      offset.lerp(aim.set(Math.sin(angle)*1.63,1.18+1.81*dive-1.55*tight,Math.cos(angle)*1.63),tip);
      const overhead=s(.61,.727)*(1-s(.764,.804));
      offset.x*=1-.78*overhead; offset.z*=1-.85*overhead;
      offset.multiplyScalar(1-.34*tight-.28*overhead);
      const peer=s(.81,.878);
      offset.lerp(aim.set(.30-.26*peer,.93-.2*peer,-.91+.82*peer),land).multiplyScalar(1-.69*sink);
      offset.y+=.34*sink;
      pos.copy(p).add(offset);
      look.copy(aim0); look.x+=(ctx.phone ? .05 : .042)*lean; look.y-=.128*lean;
      look.lerp(aim.set(0,.06-.34*dive+.47*tight,.02),tip).lerp(aim.set(0,.05,0),land);
      look.add(p);
      const lift=.16*hop*(1-hop);
      pos.y-=lift; look.y-=lift;
      if(!calm) pos.x+=Math.sin(fall*17)*.077*bump(fall);
      lens(a,chase,tip);
      this.exposure=A.exposure??1.7; this.bloom=A.bloom??.28;
      return from;
    },
    dispose(){
      A.ledge.visible=true; A.drops.scale.setScalar(1); A.rain.position.y=149;
      for(const m of skyline) m.visible=true;
      set.removeFromParent();
      set.traverse(o=>{o.geometry?.dispose(); if(o.isInstancedMesh) o.dispose(); if(o.material?.isMeshBasicMaterial || o.material?.isShaderMaterial) o.material.dispose();});
    }
  };
}
