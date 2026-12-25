import * as T from 'three';
import { rehearse } from '../engine/rehearse.js';
export { rehearse };
import { PLAN } from '../plan.js';
import { SIGNS } from '../engine/signs.js';
import { clamp, ease, lerp, rng, span } from '../engine/maths.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const step = (x, a, b) => ease(span(x, a, b));
const rad = Math.PI / 180;


// These small pieces of Dot share the live cube but never enter it themselves.
// The two long highlights are the white lamp and the amber trouble light.
function silver(ctx) {
  return new T.ShaderMaterial({
    uniforms: { surroundings: ctx.dot.u.uEnv },
    vertexShader: `varying vec3 N,V;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        V=p.xyz-cameraPosition; N=vec3(vec4(normalMatrix*normal,0.)*viewMatrix);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `uniform samplerCube surroundings;varying vec3 N,V;
      void main(){
        vec3 n=normalize(N), r=reflect(normalize(V),n);
        vec3 c=textureCube(surroundings,r).rgb*mix(1.,.38,smoothstep(.68,1.,n.y));
        c+=vec3(.21,.39,.51)*smoothstep(.18,.34,r.y)*(1.-smoothstep(.63,.78,r.y));
        c+=vec3(.8,.95,1.)*1.65*(1.-smoothstep(.04,.085,abs(r.x+.4)));
        c+=vec3(1.,.61,.27)*1.6*(1.-smoothstep(.02,.045,abs(r.x-.57)));
        c+=vec3(.58,.71,.79)*pow(1.-abs(dot(n,normalize(V))),4.);
        gl_FragColor=vec4(c*(1.-.42*max(n.y,0.)),1.);
      }`,
  });
}

export function substitute(kit) {
  const g = new T.Group(), shell = kit.mat('paint', { color: '#b08848', rust: .6 }), steel = kit.mat('metal');
  function part(parent, name, geo, mat, x, y, z) {
    const m = geo ? new T.Mesh(geo, mat) : new T.Group();
    parent.add(m); m.name = name; m.position.set(x, y, z);
    return m;
  }
  part(g, 'body', new T.CylinderGeometry(.22, .245, .11, 40), shell, 0, .086, 0);
  part(g, 'skirt', new T.CylinderGeometry(.24, .248, .03, 40), kit.mat('rubber'), 0, .046, 0);
  const neck = part(g, 'neck', new T.CylinderGeometry(.022, .031, .14).translate(0, .06, 0), steel, 0, .158, .103);
  const lamp = part(neck, 'lamp', new T.CylinderGeometry(.064, .066, .11, 32).rotateX(1.57), shell, 0, .134, .072);
  part(lamp, 'lamp_centre', new T.CircleGeometry(.054, 32), kit.glow('#ffffe2', 2), 0, 0, .056);
  part(lamp, 'crack', new T.BoxGeometry(.006, .096, .002), steel, 0, 0, .058).rotation.z = .42;
  const tank = part(g, 'tank', new T.BoxGeometry(.36, .11, .15).translate(-.215, -.01, 0), steel, .214, .196, -.087);
  part(tank, 'tank_lid', new T.BoxGeometry(.38, .012, .16).translate(0, 0, .08), shell, -.214, .052, -.084);
  part(tank, 'tank_mouth', new T.BoxGeometry(.08, .01, .06).translate(-.04, 0, 0), shell, .04, .04, 0);
  return g;
}

function gift(ctx, A, model, metal) {
  const { kit } = ctx, root = new T.Group(), at = A.dot.at;
  const old = A.bot || A.scene.getObjectByName('tank_mouth')?.parent?.parent;
  root.position.copy(A.sweeper?.isVector3 ? A.sweeper : V(at.x - 1.45, at.y, at.z));
  const ground = root.position.y;
  root.rotation.y = Math.atan2(root.position.z - at.z, at.x - root.position.x);
  root.add(model); A.scene.add(root);
  const node = name => model.getObjectByName(name);
  const neck = node('neck'), head = node('lamp'), lid = node('tank_lid'), tank = node('tank');
  const mouth = node('tank_mouth'), lens = node('lamp_centre');
  const pose = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x * rad, y * rad, z * rad, 'YZX'));
  const tired = pose(34, -9, -7), low = pose(22, 0, 0), kind = pose(24, 28, -22), kindLight = pose(-17, 0, 0);
  const start = pose(-16, 25, 29), high = pose(-8, 0, 0);
  const main = new T.PointLight('#c4eafd', 1.4, 2.4), rim = new T.PointLight('#ff9964', 1.1, 2);
  main.position.set(-.35, .68, .55); rim.position.set(.36, .42, -.46);
  const lamp = kit.spot('#ffefcd', .24, [0, 0, .01], [0, 0, 1], { angle: .45, far: 1.3 });
  lens.add(lamp); root.add(main, rim);
  root.add(kit.card(.48, 1, '#fff2ca', 3, [1, .4, -.7]), kit.card(.12, .6, '#caf6ff', 5, [.55, .44, .8]));
  const geo = new T.CylinderGeometry(1, 1, 1, 28, 28, true), verts = geo.attributes.position;
  const rest = verts.array.slice(), flow = new T.Mesh(geo, metal);
  const pool = new T.Mesh(new T.SphereGeometry(1, 48, 20), metal);
  const drop = new T.Mesh(new T.SphereGeometry(1, 24, 18), metal);
  const waves = Array.from({ length: 3 }, () => new T.Mesh(new T.TorusGeometry(1, .018, 6, 64), metal));
  // Also show the spill in the floor mirror; suppress it for the cube capture.
  const spill = new T.Group();
  spill.add(flow, pool, drop, ...waves);
  root.add(spill);
  const hide = { material: { uniforms: {} }, set visible(v) { spill.visible = v; } };
  kit.mirrors.add(hide);
  const p = V(), eye = V(), focus = V();
  const throat = new T.Group(), pipe = kit.mat('metal', { rust: .69, grime: .84, damp: .67 });
  throat.position.copy(at); throat.position.y += 2.54;
  A.scene.add(throat);
  for (const y of [0,.22]) {
    const ring = new T.Mesh(new T.TorusGeometry(.79,.072,12,64),pipe);
    ring.position.y = y; ring.rotation.x = Math.PI*.5; throat.add(ring);
  }
  const grate = new T.InstancedMesh(new T.CylinderGeometry(.031,.04,.37,8),pipe,24);
  const M = new T.Matrix4();
  for(let i=0;i<24;i++) grate.setMatrixAt(i,M.makeTranslation(.79*Math.cos(i*Math.PI/12),.11,.79*Math.sin(i*Math.PI/12)));
  throat.add(grate);
  const glint = new T.PointLight('#ffc47e', 1.5, 1.88);
  glint.position.set(.42,-.45,.61).add(throat.position); A.scene.add(glint);   // always there, dark until the grate is: a new light would rebuild every shader
  const column = fountain(metal);
  const crest = new T.Mesh(new T.SphereGeometry(.154,24,18),metal);
  crest.position.y=.32;
  crest.scale.set(.88,1.26,.96);
  crest.layers.set(2);
  column.group.add(crest);
  A.scene.add(column.group);
  root.updateMatrixWorld(true);
  const size0 = model.scale.x, parts = [root, glint, throat, column.group];
  for (const o of parts) o.visible = false;
  return {
    eye, focus, parts, old,
    update(t) {
      const bow = .76*step(t,.65,1.51)+.24*step(t,1.7,1.94);
      const kindest = step(t, 1.97, 2.62), tilt = step(t, 2.31, 3.99);
      root.visible = t > 0;
      model.scale.setScalar(t < 4.67 ? size0 : 1e-4); lamp.intensity = t < 4.67 ? .24 : 0;      // shrunk, not hidden: its lamp has to stay in the count
      throat.visible = t > 3.62; glint.visible = t > 0; glint.intensity = throat.visible ? 1.5 : 0;
      column.group.visible = t > 4.28;
      if (column.group.visible) {
        column.update(t,at);
        column.group.position.y += step(t,4.28,5.04)*3.15-.47;
      }
      root.position.y = lerp(ground, at.y - .006, step(t, 0, 1.25));
      if (old) old.visible = !root.visible;
      neck.quaternion.slerpQuaternions(start, tired, bow).slerp(kind, kindest);
      head.quaternion.slerpQuaternions(high, low, bow).slerp(kindLight, kindest);
      head.rotation.x += .093*step(t,2.77,3.99);
      lid.rotation.x = -123 * rad * step(t, 1.78, 2.36);
      tank.rotation.z = -105 * rad * tilt;
      root.worldToLocal(mouth.getWorldPosition(p));
      const pour = step(t, 2.44, 2.73), last = step(t, 3.64, 4.05);
      flow.visible = pour > 0 && last < .999;
      if (flow.visible) {
        for (let i = 0; i < verts.count; i++) {
          const a = lerp(last, pour, .5 - rest[3 * i + 1]), s = a * a;
          const r = (.023 - .008 * (1 - a) ** 5 + .025 * s ** 5 + .002 * Math.sin(t * 26 - a * 15)) * (1 - last);
          verts.setXYZ(i, p.x + .115 * a - .012 + rest[3 * i] * r, p.y * (1 - s) + .002,
            p.z + r * rest[3 * i + 2] * (1.7 - .6 * a));
        }
        verts.needsUpdate = true; geo.computeVertexNormals();
      }
      const spread = step(t, 2.58, 3.73);
      pool.position.set(.374 + .144 * spread, .009, -.087);
      pool.scale.set(.31 * spread, .019 * spread, .18 * spread);
      const dribble = span(t, 3.87, 4.32);
      drop.visible = dribble > 0 && dribble < 1;
      drop.position.copy(p); drop.position.x += .071 * dribble;
      drop.position.y *= 1 - dribble * dribble;
      drop.scale.set(.011, .018, .011).multiplyScalar(step(dribble, 0, .4));
      waves.forEach((m, i) => {
        const s = span(t, 2.7 + i * .31, 3.85 + i * .31);
        m.visible = s > 0 && s < 1;
        m.position.set(.367, .008 - s * .011, -.087);
        m.rotation.x = Math.PI / 2;
        m.scale.set(.28 * s, .24 * s, .13);
      });
      const close = step(t, 1.65, 3.66);
      root.localToWorld(eye.set(.63, .24 + .13 * close, .97 - .112 * close));
      root.localToWorld(focus.set(.08 + .11 * close, .19 + .016*close, .025 - .09 * close));
    },
    dispose() {
      if (old) old.visible = true;
      kit.mirrors.delete(hide);
      glint.removeFromParent(); throat.removeFromParent(); throat.traverse(o=>o.geometry?.dispose()); grate.dispose();
      column.group.removeFromParent(); column.group.traverse(o=>o.geometry?.dispose());
      model.scale.setScalar(size0); root.removeFromParent(); model.removeFromParent();
      root.traverse(o => o.geometry?.dispose());
    },
  };
}

// What is still standing in each room, straight out of the room itself. [model, x, y, z, turn, scale]
// x is towards the side Dot is not on; things with z above 0 lean out over the drop, a hand's width from the lens.
const KEEP = {
  coins:    [['coin-table', 1.75, 0, -.75, -.5, 1.05], ['chandelier', 1.25, 1.55, .85, .4, .92]],
  booths:   [['booth', 1.55, 0, -.35, -.42, 1.12], ['booth', 3.35, 0, -1.3, -.75, 1.12], ['booth', -2.3, 0, -2.5, .35, 1.1]],
  loom:     [['loom', .75, 0, -2.75, -.16, .86]],
  sealed:   [['sealed-pod', 1.95, -.1, -.95, -.35, .98]],
  platform: [['station-clock', 1.42, 0, .55, -.22, 1.42], ['platform-bench', 1.1, 0, -2.6, -.12, 1.1]],
  ring:     [['robot-left', 2.05, 0, -.35, -1.15, 1.18], ['robot-right', -3.05, 0, -1.75, 1.05, 1.0]],
  gate:     [['flood-gate', .9, -.7, -2.9, -.1, .86]],
  barber:   [['barber-chair', 1.55, 0, .35, -.75, 1.65]],
  desk:     [['council-window', 1.65, 0, -.55, -.38, 1.3], ['crowd', -2.6, 0, -1.7, .6, 1.12]],
  sleeper:  [['hospital-bed', 1.75, 0, -.1, -.95, 1.45]],
  claw:     [['claw-gantry', 1.55, .1, -.25, -.3, 1.02]],
  stadium:  [['flap-board', 1.35, 1.05, -.95, -.28, 1.0], ['crowd', 2.3, 0, -.15, -.7, .98], ['crowd', -2.9, 0, -1.9, .5, 1.08]],
  tower:    [['tower-console', 1.75, 0, -.25, -.55, 1.4]],
  blocks:   [['rescue-tent', 1.55, 0, -3.1, -.32, .74], ['crowd', 1.9, 0, .2, -.8, .96]],
};
/** While the visitor is still reading the files: fetch the props, build the climb, and draw all of it once out of sight. */
let early = null;
export function prepare(ctx, A) {
  if (early && early.A !== A) early = null;
  if (early) return early;
  early = (async () => {
    for (const n of new Set(Object.values(KEEP).flat().map(k => k[0]))) {
      const g = await ctx.kit.model(n), seen = new Set();
      g?.traverse(o => { for (const m of [].concat(o.material || [])) for (const v of Object.values(m)) if (v?.isTexture) seen.add(v); });
      for (const t of seen) { ctx.app.renderer.initTexture(t); await new Promise(r => setTimeout(r, ctx.app.busy ? 0 : 60)); }
    }
    const metal = silver(ctx), shaft = await floors(ctx, metal);
    const machine = gift(ctx, A, await ctx.kit.model('sweeper-cracked') || substitute(ctx.kit), metal);
    await rehearse(ctx, shaft.scene);
    await rehearse(ctx, A.scene, machine.parts, [machine.old]);
    return { metal, shaft, machine };
  })();
  early.A = A;
  early.catch(() => { early = null; });
  return early;
}

function fountain(metal) {
  const group = new T.Group(), streams = [];
  for (let i=0;i<7;i++) {
    const g = new T.CylinderGeometry(1,1,1,22,72,true);
    const m = new T.Mesh(g,metal);
    m.layers.set(2); m.frustumCulled=false;
    group.add(m);
    streams.push({ g, rest:g.attributes.position.array.slice() });
  }
  return { group, update(f, p) {
    group.position.copy(p);
    for(let i=0;i<streams.length;i++) {
      const { g,rest }=streams[i], v=g.attributes.position;
      for(let j=0;j<v.count;j++) {
        const d=(.5-rest[j*3+1])*9, a=i*2.399+d*(.55+i*.12)-f*.77;
        const r=(i ? .083-i*.007 : .24)*(.84+.22*Math.sin(a*4)+.11*Math.sin(a*8.2))*(.46+.54*step(d,0,1.2));
        const arc=(i ? .24+i*.062 : .091)*step(d,0,1.83);
        const twist=rest[3*j]*Math.sin(a)+rest[j*3+2]*Math.cos(a);
        const wave=.024*Math.sin(d*9-f*5)*step(d,0,1);
        v.setXYZ(j, Math.sin(a)*arc+rest[j*3]*r-.12*d*Math.sin(f*.6)+wave, .34-d+.075*twist*step(d,0,.54),
          Math.cos(a)*arc+rest[j*3+2]*r);
      }
      v.needsUpdate=true;g.computeVertexNormals();
    }
  } };
}

async function floors(ctx, metal) {
  const { kit } = ctx, scene = new T.Scene();
  scene.background = new T.Color('#04090c'); scene.fog = new T.FogExp2('#0a171c', .034);
  scene.environment = kit.ambient('#5c737b', '#22303a', '#1a100b', 1);
  const slabs = kit.mat('concrete', { color: '#5d584e', damp: .9, grime: .8, soot: .35 }), rust = kit.mat('metal', { rust: .7 }), rubber = kit.mat('rubber');
  const route = PLAN.filter(p => p.id !== 'roof' && p.id !== 'home' && p.id !== 'redacted').reverse(), FLOOR = -1.42;
  const tint = new T.Color(), white = new T.Color('#ffeedd'), hung = [], r = rng(77);
  const floor = (plan, i) => {
    const g = new T.Group(), side = i % 2 ? -1 : 1;                       // side: where the room's own things are
    g.position.y = i * 4.8; scene.add(g);
    const sig = SIGNS[plan.file], sign = kit.signFor(plan.file, { h: .74, px: 640, letters: 'cut', colour: plan.colour, missing: [], dying: [], k: .9 });
    sign.position.set(-side * (ctx.camera.aspect < 1 ? 1.05 : 2.3), 1.98, -2.3);
    // a floor with its middle fallen in, and a ledge that still sticks out on one side
    g.add(sign, kit.box(12, .46, 4.2, slabs, 0, FLOOR - .23, -2.6), kit.box(4.6, .40, 2.3, slabs, side * 3.42, FLOOR - .20, .62), kit.box(12, 4.4, .3, slabs, 0, .75, -4.6));
    const bars = new T.InstancedMesh(new T.CylinderGeometry(.013, .013, .5, 6).rotateX(Math.PI / 2), rust, 26), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = V(), K = V(1, 1, 1);
    for (let j = 0; j < 26; j++) { E.set((r() - .3) * .9, (r() - .5) * .7, 0); K.z = .5 + r(); bars.setMatrixAt(j, M.compose(P.set((j - 12.5) * .31, FLOOR - .1 - r() * .24, j % 2 ? -.42 : -.38), Q.setFromEuler(E), K)); }
    g.add(bars);
    for (const d of [-1, 1]) g.add(kit.box(.24, 4.8, .4, rust, d * 4.4, .2, -4.2));
    g.add(kit.cables([-4.6, 2.75, -3.6], [4.6, 2.65, -3.4], 4, { sag: .05, seed: i }), kit.cables([side * 1.4, FLOOR - .3, -.3], [side * 2.9, FLOOR - 1.6, .2], 3, { sag: .5, seed: i + 40, spread: .5 }));
    g.visible = false;
    hung.push(...(KEEP[plan.file] || []).map(async ([name, x, y, z, turn, k]) => {
      const m = await kit.model(name); if (!m || g.userData.closed) return;
      m.position.set(side * x, FLOOR + y, z); m.rotation.y = side * turn; m.traverse(o => { o.userData.kept = true; }); m.scale.setScalar(k); g.add(m);
    }));
    return { plan, g, sign, n: sig.text.length, side };
  };
  const levels = [];                                                     // one at a time, so the room below never stops
  for (const [i, plan] of route.entries()) { levels.push(floor(plan, i)); await new Promise(r => setTimeout(r, ctx.app.busy ? 0 : 50)); }
  // Three sets of lamps climb with us, so the number of lights never changes and nothing stops to recompile.
  const sets = [0, 1, 2].map(() => {
    const back = new T.PointLight('#fff', 0, 9), face = new T.PointLight('#fff', 0, 8);
    scene.add(back, face); return { back, face };
  });
  scene.add(new T.HemisphereLight('#a9c4d2', '#3a2417', .5));
  await Promise.race([Promise.all(hung), new Promise(done => setTimeout(done, 9000))]);
  const pillar = fountain(metal);
  const hatch = new T.Group();
  hatch.position.y = route.length * 4.8;
  scene.add(hatch);
  const slats = new T.InstancedMesh(new T.BoxGeometry(.19,6,.24),rust,23);
  const transform = new T.Matrix4();
  for (let j=0;j<23;j++) slats.setMatrixAt(j,transform.makeTranslation((j-11)*.41,.43,-3.2));
  const warning = new T.PointLight('#ff3712',25,8);
  warning.position.set(0,.76,-2.7);
  const lamps = kit.glow('#ff8050',8), roofLight = kit.glow('#7a4837',.85);
  warning.position.y += hatch.position.y; scene.add(warning);
  hatch.add(slats,kit.box(9.6,5.9,.35,roofLight,0,.41,-4.3));
  for (const x of [-1.5,1.5]) hatch.add(kit.box(.43,.1,.18,lamps,x,-1.1,-2.88));
  for (const side of [-1,1]) for(let j=0;j<4;j++) {
    const r = .09 + j*.036, pipe = new T.Mesh(new T.CylinderGeometry(r,r,84,16),j%2 ? rust : kit.mat('rubber'));
    pipe.position.set(side*(3.57+j*.34),31,1.1+j*.09);scene.add(pipe);
  }
  const cards = new T.Group();
  cards.add(kit.card(.43, 9, '#bcf4ff', 3, [-2.4, 0, 2]), kit.card(.48, 7, '#ffb175', 2, [2, 2, .35]),
    kit.card(6,.22,'#9bd5e2',1.5,[0,2.2,3]), kit.card(3.2, .31, '#e0f4ff', 2, [0, -.91, 3]));
  for(let i=-4;i<=4;i++) cards.add(kit.card(i%3 ? .14 : .33, 4.7, '#9ecde8', i%3 ? .43 : 1.3, [i*.8,0,3.4]));
  const sizes = { rail:.85, wall:1.18, sheet:1.24, wave:1.26, bottles:1.38, light:1.38 };
  scene.add(pillar.group, cards);
  const eye = V(), focus = V();
  scene.traverse(o => { if (o.isMesh) o.castShadow = false; });
  let held;
  return {
    scene, eye, focus,
    update(t) {
      const f = (t - 5.56) / .49, y = f * 4.8;
      hatch.visible = f > 9; warning.intensity = hatch.visible ? 25 : 0;
      for (let i = 0; i < levels.length; i++) {
        const { sign, n, g, plan, side } = levels[i], d = f - i;
        g.visible = Math.abs(d) < 1.5;
        if (!g.visible) continue;
        const on = step(d, -.95, -.38);
        sign.power = on; sign.update(t, ctx.calm); sign.scale.x = Math.min(1, 3.1 / sign.w);
        for (let j = 0; j < n; j++) sign.letter(j, step(d, -.95 + .36 * j / n, -.7 + .36 * j / n));
        const { back, face } = sets[i % 3]; tint.set(plan.colour);
        back.color.copy(tint); back.position.set(side * .5, i * 4.8 + 1.35, -3.35); back.intensity = 4 + 40 * on;
        face.color.copy(tint).lerp(white, .42); face.position.set(-side * .9, i * 4.8 + 1.7, 2.3); face.intensity = (4 + 58 * on) * (plan.file === 'gate' ? 3 : 1);
      }
      const i = clamp(Math.floor(f), 0, levels.length - 1), j = Math.min(i + 1, levels.length - 1);
      const { dot } = ctx;
      const morph = step(f - i, .29, .77);
      if(morph === 0 || morph === 1) {
        const shape = levels[morph ? j : i].plan.shape;
        if (held !== shape || dot.shape !== shape) dot.to(shape,0);
        held = shape;
      } else {
        held = null;
        dot.between(levels[i].plan.shape, levels[j].plan.shape, morph);
      }
      const shape = levels[i].plan.shape, next = levels[j].plan.shape;
      const phase = step(f-i,.12,.87);
      dot.scale = lerp(sizes[shape] || 1.59, sizes[next] || 1.59, phase);
      const bank = step(f,11.35,11.84)*(1-step(f,12.2,12.71));
      dot.rotation.set(.22 + .49*bank, .51 * Math.cos(f * Math.PI)+.41*bank, -.32*bank);
      dot.position.set(-.95 * Math.cos(clamp(f,0,levels.length-1) * Math.PI), y - .33, .35);
      dot.floor = -.05; dot.ripple = .02; dot.glow = .05;
      pillar.update(f,dot.position);
      const swell = 1 + .83*Math.sin(phase*Math.PI);
      pillar.group.scale.set(swell,1,swell);
      cards.position.copy(dot.position);
      // swing towards whatever is coming past next
      eye.set(.75 * Math.cos(clamp(f,0,levels.length-1) * Math.PI), y + .72, ctx.camera.aspect < 1 ? 7.6 : 4.75);
      focus.set(.12 * Math.cos(f * Math.PI), y - .06, -.6); dot.look(focus);
    },
    dispose() {
      for (const { sign, g } of levels) { sign.dispose(); g.userData.closed = true; }
      scene.traverse(o => { if (o !== ctx.dot.mesh && !o.userData.kept) o.geometry?.dispose(); if(o.isInstancedMesh) o.dispose(); });
      scene.environment.dispose();
      lamps.dispose(); roofLight.dispose();
    },
  };
}

const burst = { melt: .10, limbs: [
  [0, .34, 0, .17, .05, .74, .02, .24], [.05, .74, .02, .23, .20, 1.10, .0, .15], [.20, 1.10, 0, .14, .47, 1.40, -.05, .05], [.47, 1.40, -.05, .05, .66, 1.36, -.04, .035],
  [-.06, .82, .03, .14, -.36, 1.02, .08, .06], [-.36, 1.02, .08, .06, -.47, .90, .10, .042], [.78, 1.52, -.06, .045, .80, 1.53, -.06, .045], [-.52, 1.22, .1, .03, -.52, 1.23, .1, .03]], slabs: [] };

export default async function rise(ctx, A, B) {
  const { kit, dot, app, audio, camera } = ctx;
  const { metal, shaft, machine } = await prepare(ctx, A); early = null;
  const pos = V(), look = V(), target = V(), view = { pos, look, fov: 42, phoneFov: 65 };
  const state = { scene: A.scene }, mask = camera.layers.mask;
  const erupt = fountain(metal);
  B.scene.add(erupt.group); erupt.group.visible = false;
  await rehearse(ctx, B.scene, [erupt.group]);
  const hero = V(), origin = B.dot.at;
  const style = document.createElement('style');
  style.textContent = 'body.rising :is(header,#lift-wrap,#back){visibility:hidden}body.rising #next{opacity:.58;padding:6px 10px}';
  document.head.append(style);
  const phone = c => c.phoneFov ?? Math.min(80, c.fov * 1.45);
  let last = -1, home0 = null;
  return {
    seconds: ctx.calm ? 22 : 14.5, flood: 0,
    update(u, dt) {
      const t = u * 14.5;
      document.body.classList.toggle('rising', t > .14 && t < 14.42);
      camera.layers.enable(2);
      this.flood = step(t, 4.74, 5.07) - step(t, 5.07, 5.41) + step(t, 12.06, 12.53) - step(t, 12.53, 13.15);
      this.exposure = 1.55; this.bloom = .21;
      if (t < 5.07) {
        state.scene = A.scene; A.dim?.(1 - .86 * step(t, .5, 1.6) * (1 - step(t, 3.75, 4.6))); A.update?.(t, dt); machine.update(t);
        const c = A.camera, down = step(t, 0, 1.37), up = step(t, 3.75, 4.97);
        const launch = step(t,4.29,5.06);
        pos.lerpVectors(c.pos, machine.eye, down).lerp(target.copy(A.dot.at).add(look.set(.17, .64, 2.3)), up);
        pos.y += .55 * Math.sin(Math.PI * down) * (1 - up);                 // up and over the file on its box
        target.copy(A.dot.at); target.y += .19 + 1.69*launch;
        look.lerpVectors(c.look, machine.focus, down).lerp(target, up);
        view.fov = lerp(c.fov, 39.5, down)+15*up; view.phoneFov = lerp(phone(c), 69 + 12 * step(t, 1.9, 2.65), down);
        this.exposure = lerp(A.exposure ?? 1.7, 1.42, down); this.bloom = lerp(A.bloom ?? .28, .15, down);
        dot.position.copy(A.dot.at); dot.rotation.set(0, lerp(A.dot.turn || 0, -1.2, A.reachAt ? step(t, .82, 1.5) : down), 0);
        if (A.sweeper?.isVector3) dot.position.lerp(A.sweeper,.16*step(t,2.83,3.82));
        dot.position.y=A.dot.at.y;
        dot.scale = A.dot.size; dot.floor = A.dot.floor || 0; dot.glow = .12 * (1 - down);
        dot.visible = !A.dot.hidden || down > .1;
        const home = step(t, 0, .82);
        if (A.reachAt && t < .82) dot.to(A.reachAt(1 - home), 0);
        else if (A.reachAt) dot.between(home0 ||= A.reachAt(0), 'puddle', step(t, .82, 1.5));
        else if (A.dot.shape !== 'puddle') dot.between(A.dot.shape || 'drop', 'puddle', down);
        else if (dot.shape !== 'puddle') dot.to('puddle', 0);
        dot.look(down ? machine.focus : A.dot.look); dot.ripple = .15 * (1 - down) + launch * .2;
      } else if (t < 12.53) {
        dot.visible = true;
        shaft.update(t); state.scene = shaft.scene;
        pos.copy(shaft.eye); look.copy(shaft.focus);
        view.fov = 52; view.phoneFov = 74;
      } else {
        dot.visible = true;
        state.scene = B.scene; B.update?.(t, dt);
        const arrive = step(t, 13.32, 14.5), c = B.camera;
        const bounce = Math.sin(span(t,12.58,13.9)*Math.PI);
        pos.copy(origin).add(hero.set(1.72, .61 + bounce, 3.6)).lerp(c.pos, arrive);
        look.copy(origin).add(hero.set(0,.67 + .62*bounce,0)).lerp(c.look,arrive);
        view.fov = lerp(51,c.fov,arrive); view.phoneFov = lerp(78, phone(c),arrive);
        dot.position.copy(origin); dot.position.y += 1.66 * bounce;
        dot.scale = lerp(.97,B.dot.size,step(t,13.46,13.95)); dot.floor = B.dot.floor || 0; dot.glow = .12; dot.ripple = .15;
        dot.rotation.set(0, B.dot.turn || 0, 0); dot.look(B.dot.look);
        if(t<13.92) dot.between(burst,'puddle',step(t,13.59,13.92));
        else dot.between('puddle',B.dot.shape,step(t,13.92,14.5));
        erupt.group.visible = t<13.89;
        if (erupt.group.visible) erupt.update(t,dot.position);
        if (last<13.89 && t>=13.89) audio.play('splash');
        this.exposure = B.exposure; this.bloom = B.bloom;
      }
      app.view(null, view);
      if (last < 2.26 && t >= 2.26) audio.play('clink');
      if (last < 2.65 && t >= 2.65) audio.play('splash');
      if (last < 4.04 && t >= 4.04) audio.play('plip');
      for (let j = 0; j < 14; j++) if (last < 5.41 + j * .49 && t >= 5.41 + j * .49) audio.note(j % 5);
      last = t;
      return state;
    },
    dispose() {
      document.body.classList.remove('rising'); style.remove(); A.dim?.(1);
      camera.layers.mask = mask; machine.dispose(); shaft.dispose(); metal.dispose();
      erupt.group.removeFromParent(); erupt.group.traverse(o => o.geometry?.dispose());
    },
  };
}
