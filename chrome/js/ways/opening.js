import * as T from 'three';
import { buildBillboard } from '../world/billboard.js';
import { ease, lerp, rng, span } from '../engine/maths.js';
import { shudder, track } from '../engine/motion.js';
import { rehearse } from '../engine/rehearse.js';

const LEAD = 1.8;                                            // seconds of darkness and floodlights before the clock starts
const V = (x, y, z) => new T.Vector3(x, y, z);
const step = (t, a, b) => ease(span(t, a, b));

const PINCH = 4.95, HIT = 14.5;                                // the thread breaks; Dot meets the roof
// Film time against real time: the poster is read at its own pace, the fall and the walk back into the room are quicker.
const WARP = track([[-LEAD, -LEAD, 1], [5.3, 5.3, 1], [9.85, 11.4], [11.25, 12.9], [12.6, HIT], [14.95, 16.9], [17.6, 20.8, 1.1]]);
const LONG = 17.6 + LEAD;

// Loose metal that is not Dot's own body: the thread it hangs by, the crown it throws up, the beads that run home.
function liquid(ctx, root) {
  const metal = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { sky: ctx.dot.u.uEnv },
    vertexShader: `varying vec3 N,E;void main(){vec4 p=modelMatrix*vec4(position,1.);vec3 n=normal;
      #ifdef USE_INSTANCING
        p=modelMatrix*instanceMatrix*vec4(position,1.);n=mat3(instanceMatrix)*n;
      #endif
      E=p.xyz-cameraPosition;N=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `uniform samplerCube sky;varying vec3 N,E;void main(){vec3 e=normalize(E),n=normalize(N);if(dot(n,e)>0.)n=-n;
      vec3 r=reflect(e,n),c=textureCube(sky,r).rgb*1.15;float f=pow(1.-abs(dot(n,e)),4.);
      c+=vec3(.62,.76,.86)*(f*.7+.9*smoothstep(.86,.97,dot(r,normalize(vec3(-.5,.72,.48)))));gl_FragColor=vec4(c,1.);}` });
  const mesh = (g, n) => { const m = n ? new T.InstancedMesh(g, metal, n) : new T.Mesh(g, metal); m.layers.set(2); m.frustumCulled = false; root.add(m); return m; };
  const thread = mesh(new T.CylinderGeometry(1, 1, 1, 20, 48, true)), tv = thread.geometry.attributes.position, t0 = tv.array.slice();
  const N = 132, H = 12, crown = mesh(new T.PlaneGeometry(1, 1, N, H)), cv = crown.geometry.attributes.position;
  const beads = mesh(new T.SphereGeometry(1, 16, 12), 30), at = new T.Object3D(), r = rng(41);
  const fly = Array.from({ length: 26 }, (_, i) => ({ a: (i + r() * .7) / 26 * Math.PI * 2, out: .8 + r() * 1.7, up: 1.3 + r() * 1.7, s: .016 + r() * r() * .034, back: .62 + r() * .42 }));
  const left = [[.30, .040, .16], [.52, .058, 0], [.72, .030, .07], [.02, .062, .42]].map(([w, s, wait]) => ({ w, s, wait, p: V() }));
  return {
    /** a: where it is stuck, b: the middle of Dot, sag: 0..1 how far drawn, gone: seconds since it broke */
    hang(a, b, sag, gone) {
      thread.visible = sag > .02 && gone < .34;
      if (!thread.visible) return;
      const back = gone > 0 ? 1 - Math.pow(1 - span(gone, 0, .3), 2) : 0, reach = gone > 0 ? .46 * (1 - back) + .03 : 1;
      const wire = lerp(.105, .007, Math.pow(sag, .62)), root0 = lerp(.17, .085, sag) * (1 - .5 * back);
      for (let j = 0; j < tv.count; j++) {
        const w = .5 - t0[j * 3 + 1], q = w * reach;
        let rad = wire * (1 - .35 * Math.exp(-(((w - .46) / .16) ** 2))) + root0 * Math.exp(-((w / .13) ** 2)) + .11 * Math.exp(-(((1 - w) / .2) ** 2));
        if (gone > 0) rad = root0 * Math.exp(-((w / .4) ** 2)) * Math.sqrt(Math.max(0, 1 - w * w)) + (.007 + .03 * back) * Math.sqrt(Math.max(0, 1 - w ** 6));
        tv.setXYZ(j, lerp(a.x, b.x, q) + t0[j * 3] * rad, lerp(a.y, b.y, q), lerp(a.z, b.z, q) + t0[j * 3 + 2] * rad);
      }
      tv.needsUpdate = true; thread.geometry.computeVertexNormals();
    },
    /** what the thread leaves behind: beads that let go one after another and catch Dot up */
    follow(a, b, dotAt, gone) {
      for (let i = 0; i < left.length; i++) {
        const d = left[i], s = gone - d.wait, join = step(gone, .55 + .13 * i, 1.12 + .16 * i);
        d.p.lerpVectors(a, b, d.w); if (s > 0) d.p.y -= 3.1 * s * s; d.p.z += .1 * Math.max(0, s);
        at.position.lerpVectors(d.p, dotAt, join); const long = 1 + Math.min(.6, Math.max(0, s));
        at.rotation.set(0, 0, 0); at.scale.set(1 / Math.sqrt(long), long, 1 / Math.sqrt(long)).multiplyScalar(gone > 0 && join < 1 ? d.s * Math.min(1, gone / .05) : 0); at.updateMatrix(); beads.setMatrixAt(26 + i, at.matrix);
      }
    },
    /** s: seconds since the landing, k: how big it is */
    burst(s, k) {
      crown.visible = s > 0 && s < .72;
      if (crown.visible) {
        const R = k * (.24 + .62 * Math.pow(s, .62)), up = k * 1.05 * Math.pow(Math.sin(Math.PI * Math.pow(s / .72, .62)), 1.1), thin = 1 - span(s, .3, .72);
        for (let j = 0; j <= H; j++) for (let i = 0; i <= N; i++) {
          const w = j / H, a = i / N * Math.PI * 2, f = .5 + .5 * Math.cos(a * 13 + .9 * Math.sin(a * 3)), tip = Math.pow(f, 1.6) * (.75 + .25 * Math.sin(a * 5 + 1));
          const h = w * up * (.42 + .78 * tip * Math.min(1, s * 7)), rad = R + k * (.2 * w * w + .07 * tip * w * w * w) + k * .05 * Math.exp(-w * 7) - k * .012 * Math.sin(w * 9);
          cv.setXYZ(j * (N + 1) + i, Math.sin(a) * rad, h * (.25 + .75 * thin) + .004, Math.cos(a) * rad);
        }
        cv.needsUpdate = true; crown.geometry.computeVertexNormals();
      }
      for (let i = 0; i < fly.length; i++) {
        const d = fly[i], home = span(s, d.back, d.back + .5), hop = 2 * d.up / 9.8;
        let y = d.up * s - 4.9 * s * s; if (s > hop) { const q = s - hop, v = d.up * .34; y = Math.max(0, v * q - 4.9 * q * q); }
        const rad = (k * .22 + d.out * (1 - Math.exp(-2.6 * s)) / 2.6 * 1.25) * (1 - home * home), flat = y > .002 ? 1 : .68;
        at.position.set(Math.sin(d.a + home * .5) * rad, y + d.s * flat * .9, Math.cos(d.a + home * .5) * rad); at.rotation.set(0, 0, 0);
        at.scale.set(d.s * (1.5 - .5 * flat), d.s * flat, d.s * (1.5 - .5 * flat)).multiplyScalar(s > .02 && home < 1 ? Math.min(1, s / .08) : 0); at.updateMatrix(); beads.setMatrixAt(i, at.matrix);
      }
      beads.instanceMatrix.needsUpdate = true;
    },
    dispose() { metal.dispose(); beads.dispose(); },
  };
}

function paper(ctx, root) {
  const b = buildBillboard(ctx, { w: 26, h: 12.4 }), page = b.group.getObjectByName('poster');
  root.add(b.group);
  b.group.position.set(21, 38, -48);
  const rain = { value: 0 }, bead = { value: 0 }, contact = { value: 0 };
  const steel = ctx.kit.mat('metal', { rust: .87, grime: .75 });
  const truss = new T.Group(); b.group.add(truss);
  for (let i = 0; i < 4; i++) {
    const x = -11.5 + 7.6 * i;
    truss.add(ctx.kit.box(.29, 10, .31, steel, x, -4, -1.21));
    for (const y of [-8.4, -4.7]) {
      const p = V(x, y, -1.35), q = V(24, y - 5, -39);
      const beam = ctx.kit.box(.24, .37, p.distanceTo(q), steel);
      beam.position.lerpVectors(p,q,.5); beam.lookAt(q);
      truss.add(beam);
    }
  }
  truss.add(ctx.kit.cables([-11.5,-7,-1], [8,-6,-1], 3, { sag: .19, radius: .057 }));
  const spill = new T.PointLight('#ffca7c', 12, 5);
  spill.position.set(-5.2,-7.85,2.8);
  spill.position.add(b.group.position); root.add(spill);          // on its own, so the number of lights never changes mid-film
  // One raindrop runs down the advertisement to the dot, and magnifies what it passes over.
  const m = page.material, before = m.onBeforeCompile;
  m.customProgramCacheKey = () => 'title-advert';
  m.onBeforeCompile = (s, renderer) => {
    before(s, renderer);
    Object.assign(s.uniforms, { rain, bead, contact });
    s.fragmentShader = 'uniform float rain,bead,contact;\n' + s.fragmentShader.replace('vec4 bC=bill(vBU,bH,bW);', `
      vec2 xy=(vBU-uDot.xy)*uSize;
      float lineX=xy.x-.06*sin(xy.y*5.)-.018*sin(xy.y*18.);
      vec2 q=vec2(lineX,(xy.y-4.+rain*4.)*.65)/.17;
      vec4 bC=bill(vBU-.10*bead*q*exp(-dot(q,q))/uSize,bH,bW);
      float wet=exp(-abs(lineX)*30.)*smoothstep(0.,.07,q.y)*(1.-smoothstep(0.,29.,q.y));
      bC.rgb*=1.-.38*wet*bead;
      bC.rgb*=1.-.62*bead*exp(-abs(length(q)-.82)*7.);
      bC.rgb+=bead*(vec3(.72,.84,1.)*exp(-7.*length(q-vec2(-.25,.48)))*2.6
        +vec3(.78,.87,1.)*exp(-abs(length(q)-.97)*15.)*max(0.,q.y-q.x)*.6
        +vec3(.7,.62,.4)*exp(-10.*abs(length(q)-.66))*max(0.,-q.y)*.6);
      vec2 under=(xy-vec2(.6,-.8)*uDot.z)/uDot.z;
      bC.rgb*=1.-contact*.62*exp(-.55*dot(under,under));
    `);
  };
  // The floodlights come on one after another, left to right and not quite in order.
  // Each comes on once. The fourth thinks about it first. Nothing flickers.
  const at = [-1.62, -1.38, -1.2, -.98, -1.08];
  return { b, at, update(t) {
    b.setWhole(1 - step(t, 3.4, 3.8));                             // Dot draws its own outline in under itself. After that the i is bare
    rain.value = -.64 + 1.64 * step(t, 1.71, 3.56);
    bead.value = step(t, 1.6, 1.8) * (1 - step(t, 3.5, 3.9));
    contact.value = step(t, 3.5, 3.9)*(1-step(t, 4.7, 5.36));
    b.strike = t > .2 ? null : ctx.calm ? Array(5).fill(step(t, -1.6, -.4)) : at.map((a, i) =>
      i === 3 ? .4 * step(t, a, a + .1) * (1 - step(t, a + .18, a + .34)) + step(t, a + .5, a + .72) : step(t, a, a + .16));
    // Slowed, and started past the stuttering lamp's bad spell, so it stays steady while the poster is on screen.
    b.update(ctx.calm ? 0 : 10 + .55 * (t + 1.8));
    spill.intensity = 12 * step(t,5.15,5.75);
  } };
}

function crossing(ctx, root, car) {
  const { kit, dot } = ctx;
  const wire = kit.mat('rubber'), iron = kit.mat('metal', { rust: .8 });
  const timber = kit.mat('wood', { color: '#b4986a', damp: .62 }), random = rng(92);
  function line(a, b, c, r, mat) {
    const path = new T.QuadraticBezierCurve3(a, b, c);
    root.add(new T.Mesh(new T.TubeGeometry(path, 48, r, 8), mat));
    return path;
  }
  const wash = line(V(-12, 24, -19), V(4, 20, -19), V(20, 24, -19), .024, wire);
  const laundry = [];
  for (let i = 0; i < 10; i++) {
    const p = wash.getPoint(.29 + .043 * i);
    if (Math.abs(p.x - 4) < .95) continue;
    const shirt = i === 4 || i === 7, h = shirt ? 1.1 : 1.32 + random() * .64;
    const geo = new T.PlaneGeometry(1.18, h, 28, 32).translate(0, -h/2, 0);
    const v = geo.attributes.position;
    const dyes = [];
    for (let j = 0; j < v.count; j++) {
      const x = v.getX(j), y = -v.getY(j) / h;
      const cuff = shirt && y < .35;
      const fold = Math.sin(19*x + y*.65+i) + .36*Math.sin(x*40 + y*3);
      const hem = y > .94 || !shirt && Math.abs(y-.82)<.027;
      const dye = .93 + .08*random() - .32*Math.pow(y, 3);
      if (hem) dyes.push(.13,.2,.22); else dyes.push(dye,dye,dye);
      v.setXYZ(j,x*(shirt ? cuff ? 1.04 : .62 : .88) + .12*y*y,
        -h*y - (1-y)*(shirt ? .22*Math.exp(-x*x*42) : .046)*Math.cos(x*4.1),
        .054*fold + .26*y*y + .032*Math.sin(8*y+x*11));
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(dyes,3));
    geo.computeVertexNormals();
    const cloth = kit.mat('fabric', { color: ['#b32d23', '#d7c4a1', '#506577'][i % 3], side: T.DoubleSide, damp: .82, seed: 34 });
    cloth.vertexColors = true;
    const rag = new T.Mesh(geo, cloth);
    rag.position.copy(p);
    rag.rotation.z = (5-i) * -.022;
    for (const side of [-1,1]) {
      const peg = kit.box(.033,.156,.042,timber,p.x+side*.435,p.y+.017,p.z+.033);
      peg.rotation.z = (random()-.4)*.63;root.add(peg);
    }
    root.add(rag);
    laundry.push(rag);
  }
  const lamp = new T.PointLight('#ffb668', 52, 12);
  lamp.position.set(6, 23, -16);
  root.add(lamp);
  const bay = new T.Group(); root.add(bay);
  bay.position.set(7.5, 21.8, -20.78); bay.rotation.y = -.69;
  bay.add(kit.box(4.5,4.5,1.1,kit.mat('concrete'),0,0,-.62),
    kit.box(4.8,.23,2.3,iron,0,-1.38,.53));
  const light = kit.screen(4, 2.52, (c,w,h) => {
    const g = c.createRadialGradient(310,93,6,310,93,360);
    g.addColorStop(0,'#fff4bd');g.addColorStop(.43,'#f4974a');g.addColorStop(1,'#703422');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.fillStyle='#2b1c19';c.fillRect(0,218,w,110);
    for(let i=0;i<40;i++)c.fillRect(270+random()*245,144+random()*72,8+random()*14,85);
    c.fillRect(305,0,4,75);
    c.beginPath();c.ellipse(307,77,50,14,0,0,7);c.fill();
    c.fillStyle='#fff2d9';c.fillRect(262,82,88,4);
    c.fillStyle='#542a20';
    for(let i=0;i<6;i++)c.fillRect(10,i*42,130,6);
    for(let i=0;i<900;i++){c.globalAlpha=random()*.35;c.fillRect(random()*w,random()*h,1,random()*36);}
  },{ k: 1.25 });
  bay.add(light);
  for(const x of [-2,-.56,.86,2]) bay.add(kit.box(.078,2.58,.15,iron,x,0,.085));
  for(const y of [-1.26,.61,1.26]) bay.add(kit.box(4,.09,.13,iron,0,y,.12));
  const dog = new T.Group(), coat = kit.mat('fabric',{color:'#603422',grime:.8});
  dog.position.set(-1.16,-.64,.52); bay.add(dog);
  for (const [x,y,z,w,h,d] of [[0,.04,0,.28,.23,.22],[-.23,.02,.12,.17,.1,.14],[.16,.15,0,.105,.21,.17]]) {
    const part = new T.Mesh(new T.SphereGeometry(1,20,12),coat);
    part.position.set(x,y,z);part.scale.set(w,h,d);dog.add(part);
  }
  const body = new T.Mesh(new T.SphereGeometry(1,20,12),coat);
  body.scale.set(.31,.39,.3);body.position.set(-1.06,-.98,.47);bay.add(body);
  bay.add(kit.box(4,.05,.04,iron,0,-.81,1.09));
  const cable = line(V(-35, 17, -8), V(1.2, 5, -8), V(37.4, 17, -8), .053, iron);
  for (let i = -2; i <= 2; i++) {
    const binding = new T.Mesh(new T.CylinderGeometry(.067,.068,i===1 ? .32 : .145,16),wire);
    binding.rotation.z = Math.PI*.5;
    binding.position.copy(cable.getPoint(.5+i*.0208)); root.add(binding);
  }
  root.add(kit.cables([-35,17,-8.12],[37.4,17,-8.12],2,{sag:.071, radius:.028, spread:.04}));
  const metal = new T.MeshStandardMaterial({ metalness: 1, roughness: .11, envMap: dot.u.uEnv.value, envMapIntensity: 2 });
  const threads = [];
  for (let i = -2; i <= 2; i++) {
    const m = new T.Mesh(new T.CylinderGeometry(1,1,1,14,36), metal);
    const bead = new T.Mesh(new T.SphereGeometry(.055,14,10),metal);
    bead.layers.set(2); m.layers.set(2); root.add(m,bead);
    threads.push({m,bead,rest:m.geometry.attributes.position.array.slice()});
  }
  if (!car) {
    car = new T.Group();
    car.add(kit.box(1.77,.46,4.28,iron,0,.62,0),kit.box(1.62,.61,2.43,wire,0,1.13,-.38));
    const jet = kit.glow('#58e9f3',4);
    for(const x of [-1.11,1.11]) for (const z of [-1.55,1.55]) {
      const pod = new T.Mesh(new T.CylinderGeometry(.44,.42,.28,24),iron);
      pod.position.set(x,.48,z);
      const ring = new T.Mesh(new T.TorusGeometry(.4,.027,7,28),jet);
      ring.rotation.x=Math.PI/2;ring.position.set(x,.36,z);car.add(pod,ring);
    }
  }
  root.add(car);
  const here = V(), end = V(), up = V(0, 1, 0);
  const update = (t, p) => {
    dog.rotation.y = -.25 - step(t,9.12,9.73);
    dog.rotation.z = .45 * step(t,9.45,10);
    bay.visible = t < 11;
    lamp.intensity = 52 * step(t, 7, 9) * (1 - step(t, 11, 12));
    laundry.forEach((m, i) => { m.rotation.x = ctx.calm ? 0 : .23 * Math.sin(t * 4 + i); });
    if (car) {
      car.position.set(2.68 + (t - 10.5) * 15, 13.4, -14.52);
      car.rotation.set(0, 1.9, -.12);
      car.visible = t > 8 && t < 13;
    }
    threads.forEach(({ m, bead, rest }, i) => {
      const k = step(t, 11.4, 12.4), snap = step(t, 12.4 - Math.abs(i - 2) * .105 + .019*i, 12.82 + i*.046);
      cable.getPoint(.5+(i-2)*k*.0208,here).lerp(p,snap);
      end.subVectors(here, p);
      m.visible = t > 11.4 && snap < .995;
      bead.visible=m.visible;
      if (m.visible) {
        bead.position.copy(here);
        bead.scale.setScalar(1-snap*.6);
        m.position.lerpVectors(here, p, .5);
        const v = m.geometry.attributes.position;
        for(let j=0;j<v.count;j++){
          const w = .5 + rest[3*j+1], flex = Math.sin(w*Math.PI), d = Math.abs(i-2);
          const radius = (.032 - d*.008 + .094*(1-w)**7 + .042*w**9)*(1-snap);
          v.setXYZ(j,rest[3*j]*radius + flex*(.04*Math.sin(t*7+i)-.15*(i-2))*k,
            rest[3*j+1]*end.length(),rest[3*j+2]*radius+flex*.075*Math.sin(i*5+w*5+t));
        }
        v.needsUpdate = true; m.geometry.computeVertexNormals(); m.frustumCulled=false;
        m.quaternion.setFromUnitVectors(up, end.normalize());
      }
    });
  };
  update.dispose = () => { metal.dispose(); light.material.map.dispose(); light.material.dispose(); };
  return update;
}

export default async function opening(ctx, _, roof) {
  const { app, camera, dot, kit, audio, calm } = ctx, { scene } = roof;
  const [car, cleaner] = await Promise.all([
    kit.model('car'), kit.model('sweeper-cracked').then(async model =>
      model || (await import('./rise.js')).substitute(kit)),
  ]);
  const root = new T.Group(), landing = roof.dot.at;
  root.position.copy(landing); scene.add(root);
  const original = scene.getObjectByName('hoarding');
  const skyline = roof.city?.group || scene.getObjectByName('city');
  const page = paper(ctx, root), { b } = page;
  await b.ready;
  const start = b.group.position.clone().add(b.dotPosition);
  const mask = camera.layers.mask;
  camera.layers.enable(2);
  const size1 = roof.dot.size, loose = liquid(ctx, root), hung = start.clone().add(V(0, -.62, .2));
  const flight = track([[PINCH, hung, V(0, -1.5, .5)], [5.6, start.clone().add(V(-.5, -2.5, 1.35))], [6.4, V(14.6, 32.2, -44)],
    [7.95, V(3.37, 28, -26)], [9.5, V(4, 21.4, -17.8)], [11.4, V(1.2, 11.2, -8)],
    [12.45, V(1.2, 9.5, -7.65)], [13.2, V(.88, 7.4, -5.8)], [HIT, V(0, .5 * size1, 0), V(-.5, -9.5, 4.2)]]);
  // The camera falls with it, but it has weight: it is still coming down when Dot has already hit.
  const arriving = track([[13.2, flight(13.2, V()), flight.velocity(13.2, V())], [HIT + .55, V(0, .13, 0), V(0, -.25, .1)], [HIT + 1.3, V(0, .13, 0)]]);
  const boom = track([[PINCH, V(.42, -.06, 1.5)], [5.7, V(.7, .05, 1.75)], [6.5, V(.2, -.44, 2.1)],
    [7.95, V(-.62, -.25, 1.75)], [9.5, V(-.76, .34, 2.1)], [10.52, V(.49, .95, 1.7)],
    [11.48, V(.6, -.4, 2)], [12.44, V(-.45, -.5, 2.9)], [13.32, V(-.9, .5, 2.1)],
    [HIT + .1, V(-.21, .3, 1.55)], [16.6, V(.05, .24, 1.5)], [18.7, V(.32, .51, 1.36)]]);
  const cross = crossing(ctx, root, car);
  const rain = kit.rain(2250, [11, 9, 11], { length: .255 }), strip = kit.card(.7, 2.6, '#c4f0ff', 4.5, [-1, .8, .8]), ember = kit.card(.34, 2.4, '#ffb070', 3.5, [1.1, .2, .7]);
  const fill = new T.DirectionalLight('#ffc393', .8); fill.position.set(-3, 6, 5);
  root.add(rain, strip, ember, fill);
  const patrol = new T.Group(), spot = kit.spot('#fff3d9', 1.2, [0, .31, .09], [0, 0, .7], { angle: .39 });
  if (cleaner) patrol.add(cleaner);
  const neck = cleaner?.getObjectByName('neck');
  const beam = new T.Group(); beam.add(spot); root.add(patrol, beam);
  const p = V(), c = V(), down = V(0, -1, 0), pos = V(), look = V(), aim = V(), delta = V(), target = V(), f = roof.camera;
  const view = { pos, look, fov: 42, phoneFov: 62 };
  const frame = { scene };
  const taut = { melt:.28, limbs: [[0,.42,0,.435,0,.42,0,.435],[0,.49,0,.32,0,1.06,-.05,.066]] };
  const quiet = document.createElement('style');
  quiet.textContent = `body.film :is(header,#lift-wrap,#back){visibility:hidden}
    body.film #next{color:#fff;background:none;border:0;text-decoration:underline;text-underline-offset:.23em;text-shadow:0 0 3px #000,0 1px 9px #000c}
    @media(max-width:720px){body.film footer{bottom:max(28px,env(safe-area-inset-bottom))}}`;
  document.head.append(quiet);
  const skip = document.querySelector('#next'), label = skip?.textContent;
  const finish = () => { if (app.run && app.mode === 'way') app.u = 1; };
  if (skip) { skip.textContent = 'Skip'; skip.addEventListener('click', finish); }
  // Draw everything once before the curtain goes up: a shader finished in the middle of a film stops the film.
  const gl = app.renderer, busy = app.busy, pause = s => new Promise(r => setTimeout(r, s * 1000));
  root.visible = false; await Promise.race([gl.compileAsync(scene, camera), pause(3)]);
  root.visible = true; await Promise.race([gl.compileAsync(scene, camera), pause(3)]);
  scene.children.unshift(scene.children.splice(scene.children.indexOf(root), 1)[0]);
  app.busy = true; try { await rehearse(ctx, scene); await rehearse(ctx, scene, [], [root]); } finally { app.busy = busy; }
  let last = -LEAD - .1, settled = false;
  const cue = (at, sound, t) => { if (last < at && t >= at) audio.play(sound); };
  audio.bed('none');
  return {
    seconds: calm ? 28 : LONG, flood: 0,
    update(u, dt) {
      const t = u >= 1 ? 20.8 : WARP(u * LONG - LEAD), lift = step(t, 3.42, 4.7), push = step(t, 2.75, 4.2);
      const release = step(t, PINCH, PINCH + .6), hit = step(t, HIT, HIT + .2), stand = step(t, 15.3, 16.85);
      const join = step(t, 17.3, 20.65), vanish = 1 - step(t, 15.8, 18.7), gone = t - PINCH, sag = span(t, 3.5, PINCH);
      page.update(t);
      root.visible = u < 1;
      if (original) original.visible = t >= 10.4;
      b.group.visible = t < 10.4;
      // It fills, sags, and creeps; then its own weight wins, quicker and quicker, until the thread cannot hold it.
      if (gone < 0) { const k = .2 * step(sag, 0, .5) + .8 * sag ** 3.4; p.lerpVectors(start, hung, k); p.z = start.z + .06 + .14 * lift; if (!calm) p.x += .012 * Math.sin(t * 9) * sag * (1 - sag); }
      else flight(Math.min(t, HIT), p);
      loose.hang(start, p, sag, gone); loose.follow(start, hung, p, gone);
      const size = lerp(b.dotRadius * 2.9, .39, step(t, 3.8, 4.7)) * step(t,3.24,3.62);
      dot.scale = lerp(size, size1, step(t, 12.7, 14.3));
      loose.burst(t - HIT, size1);
      const early = t < .15 - LEAD;                               // drawn once in the dark, so it is ready when its moment comes
      if (early) dot.scale = .02;
      dot.visible = (early || t >= 3.24) && (u < 1 || !roof.dot.hidden);
      dot.rotation.set(0, (roof.dot.turn || 0) * join, 0);
      dot.floor = lerp(-.05, roof.dot.floor || 0, hit); dot.glow = 0;
      dot.ripple = lerp(.025, .15, stand);
      dot.position.copy(p).add(landing);
      dot.position.y = t >= HIT ? landing.y : dot.position.y - dot.scale * .5;
      if (last < PINCH && t >= PINCH && last > 0) dot.knock(down, .9);
      if (last < HIT && t >= HIT && last > 0) dot.knock(down, 1.2);
      if (last < 15.75 && t >= 15.75 && last > 0) dot.knock(down, .35);
      const jump = span(t, 18.5, 19.1);
      dot.position.y += .16 * jump * (1 - jump);
      if (stand < 1) settled = false;
      if (sag > 0 && gone < .16 && t < 6) {                       // drawn out towards the thread it hangs from
        const k = step(sag, .1, .85) * (1 - span(gone, 0, .16)), limb = taut.limbs[1];
        limb[3] = lerp(.32, .3, k); limb[5] = .49 + .56 * k; limb[6] = -.1 * k; limb[7] = lerp(.3, .075, k); dot.to(taut, 0);
      } else if (t > 11.4 && t < 13.15 && !calm) {
        const stretch = step(t,11.4,12.25)*(1-step(t,12.6,13.15));
        const limb = taut.limbs[1];
        limb[5] = .49+.57*stretch;
        limb[6] = -.05*stretch; limb[3] = .32; limb[7] = .066;
        dot.to(taut,0);
      }
      else if (t < HIT) { if (dot.shape !== 'marble') dot.to('marble', 0); }
      else if (stand <= 0) dot.between('marble', 'puddle', hit);
      else if (stand < 1) dot.between('puddle', roof.dot.shape || 'drop', stand);
      else if (!settled) { dot.to(roof.dot.shape || 'drop', 0); settled = true; }
      boom(t, delta);
      // While it hangs the lens holds the place it hangs from as well, so the stretch can be seen.
      if (gone < .75) { c.copy(start); c.y -= .3 * step(sag, 0, .9) + .06; c.lerp(p, step(t, PINCH - .12, PINCH + .75)); }
      else if (t < 13.2) c.copy(p); else arriving(t, c);
      pos.copy(c).add(delta);
      look.copy(p).lerp(c, gone < .75 ? 1 : .35 * step(t, 13.2, 14.2));
      const pan = step(t, 5.35, 7.4) * (1 - step(t, 8.55, 9.7));
      look.x += (camera.aspect < 1 ? .28 : .11) * pan; look.y += .146 * pan - .055 * hit;
      const portrait = camera.aspect < 1;
      // The whole hoarding, lamps and all, in a window of any shape. Narrow ones stand further back.
      const wide = 27.9 / camera.aspect, tall = Math.max(16, wide), back = Math.max(17, wide / 1.5);
      const openFov = 2 * Math.atan(tall / (2 * back)) * 180 / Math.PI;
      if (push < 1) {
        pos.lerpVectors(target.set(21, 37.3, back - 48), pos, push);
        look.lerpVectors(target.set(21, 37.3, -48), look, push);
        const bias = (portrait ? 1.6 : .7) * Math.sin(push * Math.PI);
        pos.x -= bias; look.x -= bias;
      }
      if (!calm && t > HIT) pos.addScaledVector(shudder(t - HIT), .035);
      pos.add(landing).lerp(f.pos, join); look.add(landing).lerp(f.look, join);
      look.y += .134 * step(t,17.78,18.5) * (1 - step(t,19.22,20.62));
      const lens = lerp(openFov, 39 + 19 * release, push);
      view.fov = lerp(lens, f.fov, join);
      view.phoneFov = lerp(portrait ? lerp(openFov, 67 + 12 * release + 21 * pan, push) : lens, f.phoneFov || Math.min(80, f.fov * 1.45), join);
      app.view(null, view);
      if (!calm) camera.rotateZ((portrait ? .061 : .104) * Math.sin(t * 1.65) * release * (1 - step(t,12.8,14.42)));
      aim.copy(dot.position).add(delta.set(-1 + step(t, 3.8, 4.2) * 2, .38, .26)).lerp(pos, lift);
      target.copy(b.group.position).add(landing); target.y += 35 * stand;
      dot.look(join === 1 ? roof.dot.look || null : aim.lerp(target, stand));
      strip.position.copy(p).add(delta.set(-1, .8, .8)); strip.visible = t < 15.5; ember.position.copy(p).add(delta.set(1.1, .15, .7)); ember.visible = strip.visible && t > 5.2;
      rain.position.copy(p); rain.update(t); rain.u.uO.value = (portrait ? .106 : .15) * release * vanish;
      fill.intensity = (.23 + .7 * step(t, 6, 8)) * vanish;
      patrol.visible = t > 14.3 && t < 17.8;
      patrol.position.set(-2.2 + 1.86 * step(t, 14.3, 15.43) + 2.54 * step(t, 16, 17.8), .047, -.95);
      patrol.scale.setScalar(.74); patrol.rotation.y = .96;
      beam.position.copy(patrol.position); beam.scale.copy(patrol.scale); beam.rotation.copy(patrol.rotation); spot.light.intensity = patrol.visible ? 1.2 : 0;
      if (neck) neck.rotation.x = .53 * step(t,14.72,15.55)*(1-step(t,16,16.46));
      cross(t, p);
      roof.update?.(t, dt);
      this.exposure = lerp(1.24 * (.01 + .99 * step(t, -1.75, -.7)), roof.exposure ?? 1.7, release);
      this.bloom = lerp(.03, roof.bloom ?? .28, release);
      if (t - last < 1) {
        if (!calm) page.at.forEach((a, i) => cue(i === 3 ? a + .5 : a, 'clunk', t)); cue(-.9, 'buzz', t);
        cue(3.57, 'stretch', t); cue(PINCH, 'plip', t); cue(5.8, 'rip', t); cue(10.34, 'whoosh', t);
        cue(12.5, 'clink', t); cue(HIT, 'splash', t); cue(15.3, 'brush', t);
        if (last < 5.9 && t >= 5.9) audio.bed('rain');
        for (let i = 0; i < 5; i++) if (last < 17 + i * .61 && t >= 17 + i * .61) audio.note(i);
      }
      last = t;
      return frame;
    },
    dispose() {
      camera.layers.mask = mask; loose.dispose(); cross.dispose();
      quiet.remove();
      if (skip) { skip.textContent = label; skip.removeEventListener('click', finish); }
      if (original) original.visible = true;
      if (skyline) skyline.visible = true;
      root.removeFromParent();
      car?.removeFromParent(); cleaner?.removeFromParent();
      b.dispose(); b.group.removeFromParent();
      root.traverse(o => o.geometry?.dispose());
      rain.material.dispose(); strip.material.dispose(); ember.material.dispose();
    },
  };
}
