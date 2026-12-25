import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LINKS } from '../content.js';
import { buildBillboard } from '../world/billboard.js';
import { SHAPES } from '../engine/shapes.js';
import { ease, lerp, span } from '../engine/maths.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const step = (t, a, b) => ease(span(t, a, b));

// Group the fixed steelwork, including the hoarding's original repairs.
function weld(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), buckets = new Map();
  root.traverse(o => {
    if (!o.isMesh || !/Box|Cylinder|Tube/.test(o.geometry.type)) return;
    if (!buckets.has(o.material)) buckets.set(o.material, []);
    buckets.get(o.material).push(o);
  });
  for (const [mat, pieces] of buckets) {
    if (pieces.length < 2) continue;
    const parts = pieces.map(m => {
      const g = m.geometry.toNonIndexed();
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,m.matrixWorld));
      m.removeFromParent(); m.geometry.dispose();
      return g;
    });
    root.add(new T.Mesh(mergeGeometries(parts),mat));
    for(const g of parts) g.dispose();
  }
}

// Keep the live paper, not the procedural iron behind it. The GLB is shared
// with the opening; only the five bulbs need private materials.
export async function frameFor(ctx, page) {
  const surface = page.group.getObjectByName('poster').material;
  const original = surface.onBeforeCompile;
  surface.customProgramCacheKey = () => 'raking-daylight';
  surface.onBeforeCompile = (s,r) => {
    original(s,r);
    s.fragmentShader = s.fragmentShader.replace('c*=1.-.30*exp','c*=1.-.14*exp')
      .replace('-.18*exp(-pow((tide','-.06*exp(-pow((tide')
      .replace('#include <opaque_fragment>',`float blade=vBU.x-.31*vBU.y;
        outgoingLight*=1.14-.50*smoothstep(.55,.82,blade)-.24*smoothstep(.86,.98,vBU.y);
        #include <opaque_fragment>`);
  };
  const frame = await ctx.kit.model('billboard-frame');
  if (!frame) { weld(page.group); return; }
  const old = page.group.children.find(o => o.isGroup);
  old?.removeFromParent();
  old?.traverse(o => o.geometry?.dispose());
  const lamps = [];
  frame.traverse(o => {
    if (!o.isMesh || !/^lamp_[0-4]$/.test(o.material.name)) return;
    o.material = o.material.clone();
    lamps[+o.material.name.slice(-1)] = o.material;
  });
  page.group.add(frame);
  const refresh = page.update, dispose = page.dispose;
  page.update = t => {
    refresh(t);
    const feed = ctx.calm || t % 11 < 6 ? .82 : t % 11 < 8.2 && Math.sin(t*14)+Math.sin(t*5.7)>0 ? .9 : .06;
    lamps.forEach((m, i) => { m.emissiveIntensity = page.power * [1,.92,.5,feed,0][i] * 3; });
  };
  page.dispose = () => {
    frame.removeFromParent(); lamps.forEach(m => m.dispose()); dispose();
  };
}

// The birds leave the patched pigeon loft when the hand goes up.
function flock(tower) {
  const geo = new T.BufferGeometry(), count = 23;
  const vertices = new T.BufferAttribute(new Float32Array(count*18*3),3);
  geo.setAttribute('position',vertices);
  const birds = new T.Mesh(geo, new T.MeshBasicMaterial({color:'#11171a',side:T.DoubleSide}));
  birds.frustumCulled=false;
  tower.add(birds);
  return {
    update(t, portrait) {
      birds.visible=t>2.86 && t<9.6;
      if(!birds.visible) return;
      let v=0;
      for(let i=0;i<count;i++){
        const a=Math.max(0,t-2.86-i*.049), phase=i*17.3;
        const s=(.74+.37*Math.sin(phase))*step(a,0,.23)*(1-step(a,3,4.5));
        const x=-10+a*(portrait?2.6:-5.8)+Math.cos(phase)*(.65+a*.6);
        const y=7.86+a*((portrait?2:-2.48)+.65*Math.sin(phase))+.5*Math.sin(phase+a*2);
        const z=a*(2.36+Math.sin(i)*1.4), flap=Math.sin(a*19+phase);
        for(const side of [-1,1]){
          const wing=side*s*(.46-.16*Math.abs(flap)), tip=y+s*(.32*flap+.12*side*Math.sin(phase+a));
          vertices.setXYZ(v++,x,y,z+.23*s);vertices.setXYZ(v++,x-.08*s,y,z-.18*s);vertices.setXYZ(v++,x+.08*s,y,z-.18*s);
          vertices.setXYZ(v++,x,y,z+.13*s);vertices.setXYZ(v++,x+wing*.6,tip+.055*s,z+.08*s);vertices.setXYZ(v++,x,y,z-.09*s);
          vertices.setXYZ(v++,x,y,z-.09*s);vertices.setXYZ(v++,x+wing*.6,tip+.055*s,z+.08*s);vertices.setXYZ(v++,x+wing,tip,z-.19*s);
        }
      }
      vertices.needsUpdate=true;
    },
    dispose(){ birds.material.dispose(); },
  };
}

function landing(kit, scene, foot) {
  const deck = new T.Group(), steel = kit.mat('metal',{rust:.69, grime:.7});
  deck.position.copy(foot); scene.add(deck);
  const mat = kit.mat('metal',{color:'#153138', rough:.57, damp:.48, grime:.64});
  deck.add(kit.box(19,.6,6.6,mat,6,-.31,1.86));
  deck.add(kit.box(19,.17,.12,steel,6,.008,-1.4));
  deck.add(kit.box(.073,.11,6.6,steel,-3.5,-.046,1.86));
  const coals = kit.glow('#ff3811',8), flares = [];
  for (const x of [-1.54,1.82]) for(const z of [-.83,.86]){
    const stand = new T.Group(); stand.position.set(x,0,z); deck.add(stand);
    for(const [r,h,y,m] of [[.11,.04,.021,steel],[.033,.42,.22,steel],[.038,.05,.394,coals],[.046,.044,.44,steel]]){
      const part=new T.Mesh(new T.CylinderGeometry(r,r,h,18),m);
      part.position.y=y;stand.add(part);
    }
    const tip = new T.Mesh(new T.SphereGeometry(.031,14,10),kit.glow('#ffbd74',29));
    tip.position.y=.478;stand.add(tip);
    const key = new T.PointLight('#ff3210',1.8,2.27);
    key.position.set(x,.48,z);deck.add(key);flares.push(key);
  }
  for(let i=0;i<23;i++) deck.add(kit.box(.031,.025,.86,steel,(i-11)*.044,0,0));
  for (const z of [-.48,.48]) deck.add(kit.box(1.1,.035,.079,steel,0,0,z));
  weld(deck);
  return k => {
    for (const light of flares) light.intensity = 2.65*(1-k);
    deck.visible = k < 1;
  };
}

function destinations(ctx, scene) {
  const { kit } = ctx, rack = new T.Group(), links = document.createElement('div');
  scene.add(rack);
  const paint = [
    ['fight', '#182727', '#fff0ca'], ['station', '#19415a', '#ecf4e7'],
    ['brushneon', '#902a17', '#ffe2a2'], ['typed', '#e7c899', '#301c12'],
  ];
  const point = V(), far = V(), near = V();
  const boards = LINKS.filter(([, url]) => !/^mailto:|@/i.test(url)).map(([title, url], i) => {
    const [face, back, colour] = paint[i % paint.length];
    const board = kit.signFor({ text: title, face, base: 'ply', letters: 'paint', colour, back,
      tilt: [-3, 2, -1.5, 3.4][i], chip: .72, fade: .29, water: .5, grime: .34, rust: .35 }, { h: 1.55, px: 768, pad:i===0 ? 182 : 110 });
    const anchor = document.createElement('a');
    // At 46 m a 2 mm separation from the ply is less than a depth step.
    board.face.position.z = .035;
    anchor.href = url; anchor.target = '_blank'; anchor.rel = 'noopener'; anchor.setAttribute('aria-label', title);
    anchor.style.cssText = 'position:fixed;transform:translate(-50%,-50%);min-height:44px;min-width:44px;cursor:pointer';
    anchor.onfocus = anchor.onpointerenter = () => board.face.material.emissive.setRGB(.16, .095, .036);
    anchor.onblur = anchor.onpointerleave = () => board.face.material.emissive.setScalar(0);
    links.append(anchor);
    const support = new T.Group(), suspension = new T.Group();
    support.add(board); rack.add(support);
    const arrow = kit.screen(.3,.3,(c,w,h)=>{
      c.clearRect(0,0,w,h);c.strokeStyle=colour;c.lineWidth=15;
      c.beginPath();c.moveTo(16,111);c.lineTo(107,21);c.lineTo(34,23);
      c.moveTo(107,21);c.lineTo(105,95);c.stroke();
    },{px:128,k:1.2});
    arrow.material.transparent=true;
    support.add(suspension,arrow);
    const width = [4.32, 5.1, 7.9, 4.8][i], x = [-9.42, -4.15, 2.8, 9.8][i];
    support.position.set(x, -8.3 - (i % 2) * .28, 2.42);
    for (const side of [-1, 1]) {
      const a = side * width * .37;
      suspension.add(kit.cables([a * .96, -6.2 - support.position.y, -1.3], [a, .58, .06], 2, { spread: .05, radius: .03, sag: .05 }));
    }
    return { board, support, suspension, arrow, anchor, width, x, i };
  });
  return {
    show(on) { if (on && !links.isConnected) document.body.append(links); if (!on) links.remove(); },
    update(t) {
      const phone = ctx.camera.aspect < 1;
      for (const { board, support, suspension, arrow, anchor, width, x, i } of boards) {
        board.update(t, ctx.calm);
        const w = phone ? (i===2 ? 14.5 : i===3 ? 9.4 : 11.9) : width;
        support.position.set(phone ? (i%2 ? 6.6 : -6.6) + (i>=2 ? 1.22 : 0) : x,
          phone ? -9.2 - Math.floor(i/2)*4.22 : -8.3 - (i%2)*.28, 2.64);
        support.rotation.y = .027*Math.sin(i*4+1);
        suspension.scale.set(w/width, phone ? (i>=2 ? 3.2 : 1.48) : 1, 1);
        board.scale.set(w/board.w,phone ? 2.12 : 1,1);
        arrow.scale.setScalar(phone ? 2 : 1);
        arrow.position.set(w*.432,(phone ? .93 : .45)+board.rotation.z*w*.432,.076);
        board.updateWorldMatrix(true, false);
        if (!links.isConnected) continue;
        point.set(0, 0, 0).applyMatrix4(board.matrixWorld).project(ctx.camera);
        near.set(-board.w * .5, -.74, 0).applyMatrix4(board.matrixWorld).project(ctx.camera);
        far.set(board.w * .5, .74, 0).applyMatrix4(board.matrixWorld).project(ctx.camera);
        anchor.style.left = (1 + point.x) * 50 + '%'; anchor.style.top = (1 - point.y) * 50 + '%';
        anchor.style.width = Math.abs(far.x - near.x) * 50 + '%';
        anchor.style.height = Math.abs(far.y - near.y) * 50 + '%';
      }
    },
    dispose() { links.remove(); boards.forEach(({ board, arrow }) => {
      board.dispose(); arrow.material.map.dispose(); arrow.material.dispose();
    }); },
  };
}

export default async function home(ctx) {
  const { kit, dot, calm } = ctx, scene = new T.Scene();
  scene.environment = kit.ambient('#829aa4', '#765043', '#211b19', .92);
  let city;
  try {
    const { buildCity } = await import('../world/city.js');
    city = await buildCity(ctx, { detail: 'far', height: 283, sky: false, haze: 1.6 });
    const other = city.group.getObjectByName('hoarding');
    if (other) other.visible = false;
    city.group.rotation.y = ctx.camera.aspect < 1 ? .07 : .34;
    city.group.position.x = -7.5;
    city.group.position.z = 30;
    scene.add(city.group);
  } catch (e) { console.warn('No distant city', e); }
  const sky = kit.sky();
  const dawn = { value: 0 }, sunrise = { value: V() };
  sky.material.uniforms.dawn = dawn;
  sky.material.uniforms.sunrise = sunrise;
  sky.material.fragmentShader = sky.material.fragmentShader.replace('void main()', `
    uniform float dawn; uniform vec3 sunrise;
    vec3 firstLight(vec3 ray){
      float sun=distance(ray,normalize(sunrise));
      vec3 east=vec3(ray.x*.943-ray.z*.333,ray.y,ray.x*.333+ray.z*.943);
      vec3 base=sky(east)*.39+vec3(.54,.21,.075)*exp(-abs(ray.y)*10.)+vec3(.032,.085,.16);
      return mix(sky(east),base+vec3(1.,.48,.18)*(.044/(.031+sun*sun*1.6)+1.25*(1.-smoothstep(.026,.028,sun))),dawn);
    }
    void main()`).replace('sky(normalize(d))','firstLight(normalize(d))');
  scene.add(sky);
  const tower = new T.Group();
  const pigeons = flock(tower);
  scene.add(tower);
  const page = buildBillboard(ctx), links = destinations(ctx, tower); await page.ready;
  await frameFor(ctx, page);
  // Keep a dawn highlight on the final dot even on a direct, calm visit
  // where the engine never renders a live reflection cube.
  const silver = new T.MeshStandardMaterial({ metalness:1, roughness:.07, envMapIntensity:2.1 });
  silver.onBeforeCompile = shader => {
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=vec3(1.,.84,.64)*6.*smoothstep(.88,.96,dot(normal,normalize(vec3(-.36,.56,1.))));
      outgoingLight+=vec3(.45,.82,1.)*pow(1.-abs(normal.z),3.);
      #include <opaque_fragment>`);
  };
  const seal = new T.Mesh(new T.SphereGeometry(1,24,18),silver);
  seal.visible=false;scene.add(seal);
  const tail = new T.Mesh(new T.CylinderGeometry(1,1,1,16,46,true),silver);
  const verts = tail.geometry.attributes.position, rest = verts.array.slice();
  tail.frustumCulled=false; tail.visible=false; scene.add(tail);
  const sun = new T.DirectionalLight('#ffcea0', 3.75);
  sun.position.set(-10, 3, 3.4);
  tower.add(page.group);
  scene.add(sun, new T.HemisphereLight('#9ed9f1', '#644044', .51));
  const beam = kit.mat('metal', { rust: .27, grime: .62 });
  for (let i = -2; i <= 2; i++) {
    tower.add(kit.box(.42, 24, .44, beam, i * 5, -14, -1.4));
    const brace = kit.box(.24, 7.55, .22, beam, i * 5, -9.45, -1.5);
    brace.rotation.z = i % 2 ? .65 : -.65;
    tower.add(brace);
  }
  const base = V(-13.9, -5.2, 24), foot = V(-14.77, -9.22, 25.18);
  const deck = landing(kit, scene, foot);
  const spec = { at: foot, size: 2.42, shape: 'drop', look: V(-38, -1, -72), busy: true };
  const start = V(-11.16, -5.76, 30.95), focus = V(-14.68, -7.42, 24.2);
  const ledge = new T.Group();
  ledge.position.copy(base);scene.add(ledge);
  const timber = kit.mat('wood', { color: '#896143', damp: .47 });
  for(let i=0;i<6;i++){
    const board = kit.box(2.18 + .13*Math.cos(i*7), .104,.19,timber,.13,-.053,-.56+i*.211);
    board.rotation.y = .006*Math.sin(i); ledge.add(board);
  }
  for(const x of [-.3,.3]){
    ledge.add(kit.box(.074,4,.09,beam,x,-2,.52));
    const brace=kit.box(.14,5.16,.15,beam,x,-2,-1.49);
    brace.rotation.x=.65;ledge.add(brace);
    ledge.add(kit.box(.18,.23,25,beam,x,-.22,-11.88));
    for(const z of [-.55,.32]) ledge.add(kit.box(.085,.017,.085,beam,x,.005,z));
  }
  for(let i=0;i<13;i++) ledge.add(kit.box(.6,.041,.068,beam,0,-.2-i*.31,.52));
  weld(ledge);
  const shadow = kit.screen(1.15,.76,(c,w,h)=>{
    c.clearRect(0,0,w,h);
    for(const x of [.34,.66]){
      const g=c.createRadialGradient(x*w,h*.5,0,x*w,h*.5,w*.32);
      g.addColorStop(0,'#010403fa');g.addColorStop(.26,'#010403af');g.addColorStop(1,'#01040300');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    }
  },{px:128});
  shadow.rotation.x=-Math.PI/2;shadow.position.copy(base);shadow.position.y+=.006;
  shadow.material.transparent = true; shadow.material.depthWrite = false;
  const shade = shadow.clone();shade.material=shadow.material.clone();scene.add(shade);
  shade.rotation.x=0;
  scene.add(shadow,kit.cables([-14.2,-5.37,22],[-12.63,4,-.63],2,{sag:.032,radius:.031}),
    kit.card(1.05,6,'#cbfaff',6,[-16,-4,26],base.toArray()),
    kit.card(.69,5,'#ffa759',6,[-12,-4,22],base.toArray()),
    kit.card(3.8,.32,'#fff2d2',5,[-13,-2,27],base.toArray()));
  const camera = { pos: start.clone(), look: focus.clone(), fov: 46, phoneFov: 65, sway: 0 };
  const here = V(), end = V(), aim = V(), spot = V(), height = V();
  const climbing = { melt:.14, limbs:[
    [0,.068,0,.058,.029,.61,0,.04],
    [.029,.56,0,.052,-.059,.84,.018,.112],
    [-.04,.32,.016,.05,-.15,.11,.03,.019],
    [.04,.44,.016,.046,.162,.27,0,.026],
  ] };
  const person = { ...SHAPES.figure, limbs: SHAPES.figure.limbs.map(l => l.slice()) };
  person.limbs.push([-.118,.49,.026,.020,-.118,.47,.03,.012]);
  const reach = person.limbs, finger = reach.at(-1), arm = (l, i, x, y, z) => { l[i] = x; l[i+1] = y; l[i+2] = z; };
  let epoch = null, whole = false, active = false, roughness;
  const style = document.createElement('style');
  style.textContent = `body[data-place=home]:not(.whole) #card{opacity:0;pointer-events:none}
    body[data-place=home] #next{display:none}
    body[data-place=home] :is(header,footer) button{text-shadow:0 1px 4px black,0 0 15px #04141a}
    body[data-place=home] #card p{text-wrap:balance;text-shadow:0 2px 3px #04141a,0 0 12px #04141a}
    @media(max-width:500px){body[data-place=home] #name{font-size:17px}body[data-place=home] nav{gap:13px;font-size:15px}}`;
  const state = {
    scene, camera, dot: spec, cards:false, bed: 'wind', exposure: 1.27, bloom: .16,
    card: '<p style="font:italic 500 24px/1.25 CMU Serif,serif">It took a whole city to write one dot.</p>',
    enter() {
      epoch = ctx.app.t; active = true;
      roughness = dot.u.uRough.value;
      dot.u.uRough.value = .21;
      seal.visible=false;
      tail.visible=false; document.head.append(style);
      if (whole) page.setWhole(whole = false);
      document.body.classList.remove('whole');
    },
    leave() {
      tail.visible=false; dot.u.uRough.value = roughness;
      active = false; links.show(false); style.remove(); document.body.classList.remove('whole');
    },
    update(t, dt) {
      const age = active ? calm ? 10 : Math.max(0, t - epoch) : 0;
      const climb = step(age, 0, .98), stand = step(age, .62, 1.57), turn = step(age, 2.65, 4.17);
      const lift = step(age, 4.72, 6.94), pull = step(age, 5.17, 7.85), narrow = ctx.camera.aspect < 1;
      const k = step(age, .08, 1.63);
      dawn.value = step(age, 0, 2.47);
      // In portrait the loft lives one storey higher, not behind the figure.
      const storey = narrow ? 12.8 : 0;
      tower.position.y = storey;
      sunrise.value.set(narrow ? .13 : -.29, narrow ? .91 : .061, -1);
      pigeons.update(age,narrow);
      spot.copy(page.dotPosition); spot.z += .08; spot.y += storey;
      here.set(narrow ? -15.44 : -11.71, narrow ? -2.16 : -3.95, narrow ? 29.3 : 31.8);
      shadow.material.opacity=climb*(1-step(age,4.65,5.25));
      camera.pos.lerpVectors(start, here, k).lerp(end.set(narrow ? -3 : -7.5, .65+storey, narrow ? 46 : 30), pull);
      camera.look.lerpVectors(focus, height.set(narrow ? -2.7 : -6, narrow ? 1.19 : -1.7, 0), k).lerp(end.set(narrow ? 0 : -3.2, narrow ? storey-4.54 : -2.24, 0), pull);
      const arc = Math.sin(lift*Math.PI), follow = step(age,5.3,6.31)*(1-step(age,6.83,7.85));
      camera.look.lerp(spot,.41*follow);
      camera.pos.z -= (narrow ? 4 : 7)*follow;
      camera.fov = lerp(46, Math.max(39,2*Math.atan(21/(ctx.camera.aspect*31.8))*180/Math.PI),k)-2*pull;
      camera.phoneFov = narrow ? lerp(65, 2 * Math.atan(15.6 / ((31+15*pull) * ctx.camera.aspect)) * 180 / Math.PI, k) : camera.fov;
      deck(step(age, 1.04, 1.7));
      city?.update(t, dt); page.power = .25; page.update(calm ? 0 : t);
      if (active) {
        dot.position.lerpVectors(foot, base, climb).lerp(spot, lift);
        dot.position.x += .19*Math.sin(climb*Math.PI);
        dot.position.z += .72*Math.sin(climb*Math.PI);
        dot.position.z += arc * 1.65;
        dot.position.y += arc * (narrow ? 1.6 : .94);
        dot.scale = lerp(spec.size - .75*Math.sin(climb*Math.PI), page.dotRadius * 2, lift);
        dot.position.y -= page.dotRadius * lift;
        shade.position.copy(dot.position);shade.position.y-=arc*.25;shade.position.x+=.31*arc;
        shade.position.z=.062; shade.scale.setScalar(.53+.91*arc);
        shade.material.opacity=step(lift,.24,.5)*(1-step(lift,.9,1))*.6;
        dot.rotation.y = (-3.06 - .57 * turn) * stand;
        dot.rotation.z = .23*Math.sin(climb*Math.PI);
        dot.look(aim.copy(spec.look).lerp(spot, turn));
        dot.ripple = .026; dot.glow = .035; dot.floor = 0;
        // The near hand comes out of its pocket and points at the gap in the name.
        const ex=lerp(-.172,-.268,turn),ey=lerp(.625,.790,turn),ez=lerp(-.022,.012,turn),hx=lerp(-.118,-.405,turn),hy=lerp(.49,.872,turn),hz=lerp(.026,.052,turn);
        arm(reach[13],4,ex,ey,ez);arm(reach[14],0,ex,ey,ez);arm(reach[14],4,hx,hy,hz);arm(finger,0,hx,hy,hz);arm(finger,4,hx-.062*turn,hy+.046*turn-.01,hz+.01);
        // The heel runs over the plank lip, then draws back up after Dot.
        tail.visible=stand>.96 && lift<.57;
        if(tail.visible){
          const draw=step(lift,0,.12), snap=step(lift,.19,.57);
          for(let i=0;i<verts.count;i++){
            const u=rest[i*3+1]+.5, a=lerp(snap,1,u);
            const r=(.023+.11*u**6+.046*(1-u)**8)*step(stand,.96,1)*(1-snap);
            verts.setXYZ(i,lerp(base.x-.17, dot.position.x-.18*(1-draw),a)+r*rest[i*3],
              lerp(base.y-.27, dot.position.y+.04+dot.scale*draw*.42,a)
                +.29*Math.min(1,u*2)*(1-u)*(1-draw)+r*rest[i*3+2]*(1-draw),
              lerp(base.z+.63,dot.position.z,a**3*(1-draw)+a*draw)+r*rest[i*3+2]*draw);
          }
          verts.needsUpdate=true;tail.geometry.computeVertexNormals();
        }
        if (age < .62) dot.between('drop',climbing,step(age,0,.62));
        else if (stand < 1) dot.between(climbing,person,stand);
        else if (age < 4.76) dot.to(person,0);
        else if (!whole) dot.between(person, 'marble', step(age, 4.76, 5.72));
        dot.visible = age < 6.98;
        if (!whole && !dot.visible) {
          whole = true; document.body.classList.add('whole'); ctx.audio.note(4);
          seal.visible = true; seal.position.copy(spot);
        }
        if (whole) page.setWhole(calm ? 1 : step(age, 6.96, 7.55));            // its outline spreads out from under it
        if (whole) seal.scale.setScalar(page.dotRadius * (1.21 + (calm ? 0 : .05 * Math.sin(t*2.4))));
        links.show(whole || (stand===1 && lift===0));
      }
      links.update(t);
    },
    dispose() {
      style.remove(); pigeons.dispose(); links.dispose(); page.dispose(); city?.dispose(); scene.environment.dispose();
      shadow.material.map.dispose(); shadow.material.dispose(); shade.material.dispose(); sky.material.dispose(); seal.material.dispose();
    },
  };
  return state;
}
