import * as T from 'three';
import { buildBillboard } from '../world/billboard.js';
import { ease, lerp, rng, span } from '../engine/maths.js';
import { rehearse } from '../engine/rehearse.js';

const LEAD = 1.8;                                            // seconds of darkness and floodlights before the clock starts
const V = (x, y, z) => new T.Vector3(x, y, z);
const step = (t, a, b) => ease(span(t, a, b));

// A timed dolly track. Tangents are in metres/second, not metres/keyframe.
function track(keys) {
  const tangent = keys.map(([t, p], i) => {
    if (!i || i === keys.length - 1) return V();
    const [a, A] = keys[i - 1], [b, B] = keys[i + 1];
    return B.clone().sub(A).multiplyScalar(1 / (b - a));
  });
  return (t, out) => {
    let i = 0;
    while (i + 2 < keys.length && keys[i + 1][0] < t) i++;
    const [a, A] = keys[i], [b, B] = keys[i + 1], s = span(t, a, b);
    return out.lerpVectors(A, B, s * s * (3 - 2 * s))
      .addScaledVector(tangent[i], (b - a) * s * (1 - s) ** 2)
      .addScaledVector(tangent[i + 1], (b - a) * s * s * (s - 1));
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
  const leash = new T.Mesh(new T.CylinderGeometry(.028, .024, 1, 16),
    new T.MeshStandardMaterial({ envMap: dot.u.uEnv.value, roughness: .08, metalness: 1, envMapIntensity: 1.65 }));
  leash.layers.set(2); root.add(leash);
  const axis = V(0, 1, 0);
  const flight = track([[4.7, start.clone().add(V(0, -.14, .21))],
    [5.4, start.clone().add(V(-.12, -1.81, 1.32))], [6.15, V(14, 32, -44)],
    [7.95, V(3.37, 28, -26)], [9.5, V(4, 21.4, -17.8)], [11.4, V(1.2, 11.2, -8)],
    [12.45, V(1.2, 9.5, -7.65)], [13.2, V(.88, 7.7, -5.8)], [14.64, V(0, .13, 0)]]);
  const boom = track([[4.7, V(.22, -.11, .83)], [5.5, V(.64, .11, 1.5)], [6.4, V(.12, -.48, 2.3)],
    [7.95, V(-.62, -.25, 1.85)], [9.5, V(-.76, .34, 2.65)], [10.52, V(.49, 1.28, 1.76)],
    [11.48, V(.63, -.4, 2.1)], [12.44, V(-.45, -.56, 4.1)], [13.32, V(-1, .5, 2.2)],
    [14.64, V(-.21, .135, 1.21)], [16.6, V(.05, .21, 1.37)], [18.7, V(.32, .51, 1.36)]]);
  const cross = crossing(ctx, root, car);
  const rain = kit.rain(2250, [11, 9, 11], { length: .255 }), strip = kit.card(.46, 2, '#b1edff', 3, [-1, .8, .8]);
  const fill = new T.DirectionalLight('#ffc393', .8); fill.position.set(-3, 6, 5);
  root.add(rain, strip, fill);
  const patrol = new T.Group(), spot = kit.spot('#fff3d9', 1.2, [0, .31, .09], [0, 0, .7], { angle: .39 });
  if (cleaner) patrol.add(cleaner);
  const neck = cleaner?.getObjectByName('neck');
  const beam = new T.Group(); beam.add(spot); root.add(patrol, beam);
  const p = V(), pos = V(), look = V(), aim = V(), delta = V(), target = V(), f = roof.camera;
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
    seconds: calm ? 32.6 : 20.8 + LEAD, flood: 0,
    update(u, dt) {
      const t = u * (20.8 + LEAD) - LEAD, lift = step(t, 3.42, 4.7), push = step(t, 3, 4.65);
      const release = step(t, 4.7, 5.25), hit = step(t, 14.43, 14.73), stand = step(t, 16.42, 17.85);
      const join = step(t, 17.68, 20.65), vanish = 1 - step(t, 15.8, 18.7);
      page.update(t);
      root.visible = u < 1;
      if (original) original.visible = t >= 10.4;
      b.group.visible = t < 10.4;
      flight(t, p);
      const tremble = calm ? 0 : Math.sin(t * 34) * Math.sin(lift * Math.PI) * .011;
      if (t < 4.7) p.copy(start).add(delta.set(tremble, -.14 * lift ** 4, .06 + .15 * lift));
      leash.visible = t > 4.03 && t < 5.13;
      if (leash.visible) {
        leash.position.lerpVectors(start, p, .5);
        const thin = 1 - step(t, 4.66, 5.13);
        leash.scale.set(thin, delta.subVectors(p, start).length(), thin);
        leash.quaternion.setFromUnitVectors(axis, delta.normalize());
      }
      const size = lerp(b.dotRadius * 2.9, .39, step(t, 3.8, 4.7)) * step(t,3.24,3.62);
      dot.scale = lerp(size, roof.dot.size, step(t, 12.7, 14.6));
      const early = t < .15 - LEAD;                               // drawn once in the dark, so it is ready when its moment comes
      if (early) dot.scale = .02;
      dot.visible = (early || t >= 3.24) && (u < 1 || !roof.dot.hidden);
      dot.rotation.set(0, (roof.dot.turn || 0) * join, 0);
      dot.floor = lerp(-.05, roof.dot.floor || 0, hit); dot.glow = 0;
      dot.ripple = lerp(.025, .15, stand);
      dot.position.copy(p).add(landing);
      dot.position.y = lerp(dot.position.y - dot.scale * .5, landing.y, hit);
      const jump = span(t, 18.5, 19.1);
      dot.position.y += .16 * jump * (1 - jump);
      if (stand < 1) settled = false;
      if (t > 11.4 && t < 13.15 && !calm) {
        const stretch = step(t,11.4,12.25)*(1-step(t,12.6,13.15));
        const limb = taut.limbs[1];
        limb[5] = .49+.57*stretch;
        limb[6] = -.05*stretch;
        dot.to(taut,0);
      }
      else if (t < 14.43) { if (dot.shape !== 'marble') dot.to('marble', 0); }
      else if (t < 16.42) dot.between('marble', 'puddle', hit);
      else if (stand < 1) dot.between('puddle', roof.dot.shape || 'drop', stand);
      else if (!settled) { dot.to(roof.dot.shape || 'drop', 0); settled = true; }
      boom(t, delta);
      pos.copy(p).add(delta);
      look.copy(p);
      look.y -= .092 * push * (1 - release);
      look.y += .17 * step(t, 4.67, 5.16) * (1-step(t,5.3,5.93));
      const pan = step(t, 5.35, 7.4) * (1 - step(t, 8.55, 9.7));
      look.x += (camera.aspect < 1 ? .28 : .11) * pan; look.y += .146 * pan - .055 * hit;
      const portrait = camera.aspect < 1;
      // The whole hoarding, lamps and all, in a window of any shape. Narrow ones stand further back.
      const wide = 27.9 / camera.aspect, tall = Math.max(16, wide), back = Math.max(17, wide / 1.5);
      const openFov = 2 * Math.atan(tall / (2 * back)) * 180 / Math.PI;
      if (t < 4.7) {
        pos.lerpVectors(target.set(21, 37.3, back - 48), pos, push);
        look.lerpVectors(target.set(21, 37.3, -48), look, push);
        const bias = (portrait ? 1.6 : .7) * Math.sin(push * Math.PI);
        pos.x -= bias; look.x -= bias;
      }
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
      strip.position.copy(p).add(delta.set(-1, .8, .8)); strip.visible = t < 14.5;
      rain.position.copy(p); rain.update(t); rain.u.uO.value = (portrait ? .106 : .15) * release * vanish;
      fill.intensity = (.23 + .7 * step(t, 6, 8)) * vanish;
      patrol.visible = t > 14.3 && t < 17.8;
      patrol.position.set(-2.2 + 1.86 * step(t, 14.3, 15.43) + 2.54 * step(t, 16, 17.8), .047, -.23);
      patrol.scale.setScalar(.74); patrol.rotation.y = .96;
      beam.position.copy(patrol.position); beam.scale.copy(patrol.scale); beam.rotation.copy(patrol.rotation); spot.light.intensity = patrol.visible ? 1.2 : 0;
      if (neck) neck.rotation.x = .53 * step(t,14.72,15.55)*(1-step(t,16,16.46));
      cross(t, p);
      roof.update?.(t, dt);
      this.exposure = lerp(1.24 * (.01 + .99 * step(t, -1.75, -.7)), roof.exposure ?? 1.7, release);
      this.bloom = lerp(.03, roof.bloom ?? .28, release);
      if (t - last < 1) {
        if (!calm) page.at.forEach((a, i) => cue(i === 3 ? a + .5 : a, 'clunk', t)); cue(-.9, 'buzz', t);
        cue(3.57, 'stretch', t); cue(4.7, 'plip', t); cue(5.8, 'rip', t); cue(10.34, 'whoosh', t);
        cue(12.5, 'clink', t); cue(14.58, 'splash', t); cue(15.3, 'brush', t);
        if (last < 5.9 && t >= 5.9) audio.bed('rain');
        for (let i = 0; i < 5; i++) if (last < 17 + i * .61 && t >= 17 + i * .61) audio.note(i);
      }
      last = t;
      return frame;
    },
    dispose() {
      camera.layers.mask = mask; leash.material.dispose(); cross.dispose();
      quiet.remove();
      if (skip) { skip.textContent = label; skip.removeEventListener('click', finish); }
      if (original) original.visible = true;
      if (skyline) skyline.visible = true;
      root.removeFromParent();
      car?.removeFromParent(); cleaner?.removeFromParent();
      b.dispose(); b.group.removeFromParent();
      root.traverse(o => o.geometry?.dispose());
      rain.material.dispose(); strip.material.dispose();
    },
  };
}
