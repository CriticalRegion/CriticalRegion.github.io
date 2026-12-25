import * as THREE from 'three';
import { rng, ease, span } from '../engine/maths.js';
import { Batch, breathe, TALL, beam, bev, cityPlan, cyl, mainOnly, many, page, place, ring, skyline, slab, squareTo, tube } from './blocks.js';
import { players, start } from '../demos/callit.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
const steel = '#535659', rust = '#8c4022', dark = '#171c1d', cream = '#e8ddb8';

function turf(kit) {
  const m = kit.screen(100, 66, (x, w, h) => {
    const r = rng(97);
    for (let j = 0; j < 20; j++) {
      x.fillStyle = j % 2 ? '#285440' : '#24503b'; x.fillRect(j * 52, 0, 52, h);
    }
    for (let i = 0; i < 210; i++) {
      x.fillStyle = i % 2 ? '#b2a44e14' : '#011b1a1a'; x.fillRect(r() * w, r() * h, 6 + 46 * r(), 6 + 23 * r());
    }
    x.save(); x.translate(w / 2, h / 2); x.scale(w / 100, h / 66);
    const arc = (a, b, radius, lo = 0, hi = 7) => { x.beginPath(); x.arc(a, b, radius, lo, hi); x.stroke(); };
    x.strokeStyle = '#d0d9b9'; x.lineWidth = .19;
    x.strokeRect(-47, -30, 94, 60); x.strokeRect(0, -30, .01, 60); arc(0, 0, 9.15); arc(0, 0, .2);
    for (let j = 0; j < 2; j++) {
      x.strokeRect(30.5, -20, 16.5, 40); x.strokeRect(41.5, -9.1, 5.5, 18.2);
      arc(36, 0, 9.15, PI - .92, PI + .92); arc(36, 0, .17);
      arc(47, 30, 1.1, PI, PI * 1.5); arc(47, -30, 1.1, PI * .5, PI);
      for (let i = 0; i < 860; i++) {
        x.fillStyle = i % 3 ? '#aa864327' : '#07181536';
        x.fillRect(46.8 - r() * r() * 10, (r() - .5) * 15, r() * .63, r() * .34);
      }
      x.rotate(PI);
    }
    x.restore();
    for (let i = 0; i < 64000; i++) {
      x.fillStyle = i % 3 ? '#010e191e' : '#c5dd9a28'; x.fillRect(w * r(), h * r(), r() * 1.9, .83);
    }
    const g = x.createRadialGradient(382, 526, 32, 382, 526, 566);
    g.addColorStop(0, '#b1ff930e'); g.addColorStop(.57, '#02151276'); g.addColorStop(1, '#020d16df');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  }, { px: 1024, k: 1.09 });
  m.rotation.x = -PI / 2; return m;
}

// Gait is paired across the hips and shoulders. Each segment of all 22
// silhouettes is a transform in one mesh, not a hierarchy per athlete.
function teams(ctx, scene) {
  const { kit } = ctx;
  const count = 11, part = new THREE.SphereGeometry(1, 9, 6);
  const material = new THREE.ShaderMaterial({
    vertexShader: `varying vec3 light;
      void main(){
        vec3 n = normalize(normalMatrix * (mat3(instanceMatrix) * (normal / vec3(
          dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),
          dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)))));
        light = instanceColor*(.49+1.3*max(dot(n,vec3(-.6,.8,0.)),0.)+2.2*pow(1.-abs(n.z),2.));
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
      }`,
    fragmentShader: `varying vec3 light; void main(){ gl_FragColor = vec4(light,1.); }`,
  });
  const runners = many(part, material, players.length * count, i => [place(), i < 11 * count ? '#7edfff' : '#ff9344']);
  const shadow = many(new THREE.CircleGeometry(1, 16).rotateX(-PI / 2),
    new THREE.MeshBasicMaterial({ transparent: true, color: 0, opacity: .46, depthWrite: false }), 22, () => [place()]);
  scene.add(runners, shadow); mainOnly(ctx, runners, shadow);
  const p = V(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), s = V();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.16, 18, 12), kit.glow('#fff2be', 2)); scene.add(ball);
  const shirt = kit.screen(.49, .48, (x,w,h) => {
    x.fillStyle = '#10435b'; x.fillRect(0,0,w,h);
    x.fillStyle = '#c3ffff'; x.textAlign = 'center'; x.font = '900 184px "DIN Condensed", sans-serif';
    x.fillText('42', w/2, 196, 218); x.fillRect(12,214,232,9);
  }, {px:256, k: 1.5});
  shirt.rotation.set(-.21, -.59, -.11, 'YXZ'); scene.add(shirt);
  const tall = TALL();
  let k, x, z;
  function bone(a, b, c, d, width, side = 0) {
    p.set(x + (a + c) / 2, (b + d) / 2, z + side);
    q.set(0, 0, Math.sin(Math.atan2(a - c, d - b) / 2), Math.cos(Math.atan2(a - c, d - b) / 2));
    s.set(width, Math.hypot(d - b, c - a) * .5 + width * .65, width);
    runners.setMatrixAt(k++, m.compose(p, q, s));
  }
  const play = t => {
    k = 0;
    for (const who of players) {
      const time = who.id === 5 ? .29 * t + 2.4 * Math.sin(.29 * t) : t;
      const duel = who.id === 1 || who.id === 3;
      const a = time * .58 + who.id * 1.42, stride = Math.sin(time * 9 + who.id), dir = duel || Math.cos(a) > 0 ? 1 : -1;
      const keeper = who.line === 'keeper';
      x = who.x * (tall && !keeper ? .69 : 1) + (keeper ? 1 : 4.6) * Math.sin(a);
      z = who.z + 2.6 * Math.cos(time * .56 + who.id) - (tall && !keeper ? 6 : 0);
      if (who.z >= 16 && who.x < 0) z -= 5.3;
      if (duel) {
        const lead = who.id === 3 ? 1.35 + .96 * Math.sin(.92 * t) : 0;
        x = -20.1 + 1.54 * Math.sin(.82 * t) + lead;
        z = 27.1 - .78 * Math.sin(.82 * t) - .3 * lead;
      }
      who.X = x; who.Z = z;                    // where everybody is now, for the journey that arrives from above
      shadow.setMatrixAt(who.id, m.compose(p.set(x, .02, z), q.identity(), s.set(1.34, 1, .5)));
      const y = .89 + .085 * stride * stride, lean = dir * (who.id === 5 ? .34 : .19);
      if (who.id === 1) shirt.position.set(x - .05, y + .34, z + .193);
      bone(0, y, lean, y + .62, .192);
      bone(lean, y + .58, lean * 1.33, y + .73, .102);
      bone(lean * 1.38, y + .79, lean * 1.4, y + .9, .146);
      for (let i = -1; i <= 1; i += 2) {
        const f = stride * i, knee = .24 * f + .12 * dir, ankle = .42 * f - .08 * dir;
        const foot = .04 + .29 * Math.max(0, -dir * f);
        bone(0, y, knee, .48, .109, i * .11); bone(knee, .48, ankle, foot, .077, i * .11);
        const elbow = lean - f * .31;
        bone(lean, y + .59, elbow, y + .29, .078, i * .195);
        bone(elbow, y + .29, elbow + .27 * dir, y + .28 - .2 * f * dir, .062, i * .195);
      }
    }
    runners.instanceMatrix.needsUpdate = shadow.instanceMatrix.needsUpdate = true;
    ball.position.set(13 * Math.sin(t * .74), .31 + .42 * Math.abs(Math.sin(4 * t)), Math.cos(t * .88) * 10);
  };
  play.dispose = () => shirt.material.map.dispose();
  return play;
}

async function stands(ctx, scene) {
  const { kit } = ctx, r = rng(7), b = new Batch(kit), seats = [], crowd = [], scarves = [];
  const white = kit.glow('#d9edff', 2.35), creamLamp = kit.glow('#ffe19c', 1.45), red = kit.glow('#ff4c20', 2.3);
  const mosaic = ['   #   #### ','  ##  #    #',' # #      # ','#  #     #  ','#####   #   ','   #   #    ','   #  ######'];
  const fault = kit.glow('#ffe9b0', 6);
  for (const [x, z, a, n] of [[0, -35, 0, 150], [52, 0, -PI / 2, 97], [-52, 0, PI / 2, 97]]) {
    const base = place(x, 0, z, 0, a);
    b.from(base);
    for (let row = 0; row < 18; row++) {
      await breathe();
      b.add(slab(n * .72, .58, 1.16), 'concrete', '#534b48', 0, .55 * row + .21, -row);
      for (let j = 0; j < n; j++) {
        const tile = !a && mosaic[6 - ((row - 2) >> 1)]?.[(j - 63) >> 1] === '#';
        if (!tile && (j % 24 < 2 || r() < .072)) continue;
        const X = (j - n * .5) * .72, Y = row * .55 + .85;
        const broken = r() < .067;
        seats.push([base.clone().multiply(place(X, Y, -row, broken ? 1.2 : -.19, 0, broken ? r() : 0)), r() > .5 ? '#702e24' : '#38404c']);
        if (tile || (!broken && r() < .88)) {
          if (tile || r() < .17) scarves.push([base.clone().multiply(place(X, Y + .63 + .13*r(), -row + .36, -.16, 0, .3*r()-.15)), tile ? '#e08d36' : r() < .54 ? '#74261d' : '#264462']);
          crowd.push([base.clone().multiply(place(X, Y + r() * .47, -row + .2, r() * .24, 0, r() * .4 - .2)), ['#404556', '#2d1416', '#131510', '#686547', '#172c30'][r() * 5 | 0]]);
          if (r() < .083) b.add(slab(.10, .16, .025), creamLamp, null, X + .14, Y + .38 + r() * .45, -row + .52);
        }
      }
    }
    b.add(slab(n * .72, 7, .56), 'concrete', '#433f3b', 0, 11.2, -18)
      .add(slab(n * .72, .45, 14), 'rust', '#5a4435', 0, 14, -13, .075);
    await breathe();
    for (let j = -n * .36; j < n * .36; j += 4) {
      b.add(slab(.19, 6, .21), 'metal', steel, j, 11, -15)
        .add(slab(.09, 2.7, .13), 'rust', rust, j, 13.61, -6, .08, 0, .91)
        .add(slab(4, .16, .16), 'metal', dark, j + 2, 12.96, -6);
      if (r() > .21) b.add(slab(2.7, .078, .1), creamLamp, null, j, 12.79, -6);
    }
    for (let j = 0; j < n / 8; j++) b.add(slab(5.66, 1.05, .12), 'paint', j % 4 === 1 ? '#b85721' : '#395050', j * 5.76 - n * .36 + 2.88, .58, 1.17, 0, 0, r() * .05);
  }
  const simple = new THREE.MeshLambertMaterial({ emissive: '#130e08' });
  await breathe(); const chairs = many(slab(.56, .61, .14), simple, seats.length, i => seats[i]);
  await breathe(); const heads = many(new THREE.OctahedronGeometry(.26).scale(1, 1.93, .91), simple, crowd.length, i => crowd[i]);
  await breathe(); const flags = many(slab(.68, .32, .05), kit.glow('#fff', 1.38), scarves.length, i => scarves[i]);
  await breathe(); const faces = many(new THREE.OctahedronGeometry(.169), simple, crowd.length, i =>
    [crowd[i][0].clone().multiply(place(0,.49,0)), i%3 ? '#c87749' : '#422923']);
  scene.add(chairs, heads, faces, flags); mainOnly(ctx, chairs, heads, faces, flags);
  for (const side of [-1, 1]) {
    await breathe(); b.from(place(47 * side, 0, 0, 0, -side * PI / 2));
    for (const s of [-1, 1]) {
      b.add(cyl(.102, .102, 2.54, 10), 'paint', cream, s * 3.68, 1.27, 0)
        .add(slab(.07, 2.6, .07), 'paint', cream, s * 3.68, 1.25, -1.12, .66);
    }
    b.add(slab(7.58, .17, .17), 'paint', cream, 0, 2.5, 0);
    for (let j = 0; j < 30; j++) b.add(slab(.018, 2.7, .018), 'fabric', cream, -3.6 + j * .25, 1.25, -1.4, .32);
    for (let j = 0; j < 11; j++) b.add(slab(7.4, .015, .015), 'fabric', cream, 0, j * .25, -1.81 + .082 * j);
    // Water sitting inside the two low dugouts.
    b.from(place(side * 11, 0, -32.4)).add(bev(12, .16, 2.2), 'paint', dark, 0, 2.25, 0, .12)
      .add(slab(11.8, 2, .2), 'paint', '#344a50', 0, 1.1, -.99)
      .add(slab(11.7, .04, 1.8), 'tile:.1', '#1b394a', 0, .06, .1);
    for (let j = -5; j <= 5; j++) b.add(slab(.069, 2.2, .08), 'rust', rust, j, 1.1, .92)
      .add(bev(.7, .14, .6), 'paint', '#9f432b', j, .47, -.13);
  }
  const shafts = [];
  for (const s of [-1, 1]) for (const inner of [true, false]) {
    const x = (inner ? (s < 0 ? -14 : 41) : 47*s), z = inner ? -39 : -12, y = inner ? 21 : 24;
    await breathe(); b.from(place(x, 0, z, 0, -.38 * s, .012 * s));
    for (const h of [-1, 1]) {
      b.add(cyl(.25, .16, y, 12), 'metal', '#954c2d', h * .88, y / 2, 0);
      for (let i = 0; i < y / 2.5; i++) b.add(slab(.105, 3.06, .11), 'rust', rust, 0, i * 2.5, 0, 0, 0, h * .62);
    }
    b.add(bev(8.7, 3.67, .54), 'metal', steel, 0, y, 0, .26).add(slab(.16, .26, .16), red, null, 0, y + 2.06, 0);
    for (let j = -4; j <= 4; j++) for (let i = 0; i < 4; i++) {
      const dead = inner && j === 2 * s && i === 2;
      b.add(cyl(.37, .33, .47, 10), 'rust', rust, j * .93, y - 1.28 + i * .83, i * .22 + .14, PI / 2 + .24)
        .add(cyl(.32, .32, .06, 12), dead ? 'rubber' : j === -3 && !i ? fault : white, dead ? dark : null,
          j * .93, y - 1.36 + i * .83, i * .22 + .4, PI / 2 + .24);
    }
    const shaft = beam(kit, 66, 20, '#bcdfff', inner ? .043 : .023);
    shaft.position.set(x, y, z + 1); shaft.quaternion.setFromUnitVectors(V(0, -1, 0), V(-x, -y, -z).normalize());
    scene.add(shaft); shafts.push(shaft);
  }
  scene.add(mainOnly(ctx, await b.gather({ cast: false })));
  mainOnly(ctx, ...shafts);
  return { fault, flags };
}

async function rail(ctx, scene) {
  const { kit } = ctx, b = new Batch(kit);
  b.add(bev(6, .18, .66), kit.mat('rubber', { color: '#172224', clean: true }), null, 0, 15.96, 47.22)
    .add(slab(6, 1.27, .12), 'metal', dark, 0, 15.25, 47.31)
    .add(cyl(.058, .058, 6, 18), 'metal', steel, 0, 15.87, 47.59, 0, 0, PI / 2);
  for (let j = -4; j < 5; j++) b.add(cyl(.018, .018, .014, 6), 'rust', rust, j * .58, 16.053, 47.45);
  b.add(slab(6,.18,3), 'concrete', '#1a2423', 0,14.65,48.61);
  const seat = place(TALL() ? .59 : .82, 16.233, 47.21, -.43, -.25, 0, TALL() ? .76 : .92);
  b.from(seat).add(bev(.756, .47, .071, .03), 'paint', '#585442', 0, 0, -.04)
    .add(bev(.709, .425, .022), 'rubber', dark, 0, 0, -.009);
  const pad = kit.screen(.664, .386, (x, w, h) => {
    x.fillStyle = '#10211e'; x.fillRect(0, 0, w, h); x.strokeStyle = '#5b8a76'; x.lineWidth = 3;
    x.strokeRect(23, 25, w - 46, h - 48); x.strokeRect(w / 2, 25, 1, h - 48);
    x.beginPath(); x.arc(w / 2, h / 2, 69, 0, 7); x.stroke();
    for (const p of players) {
      x.fillStyle = p.team > 0 ? '#80edff' : '#ffab76';
      x.beginPath(); x.arc(w * .5 + p.x * 8.7, h * .5 + p.z * 9, 16, 0, 7); x.fill();
    }
    x.fillStyle = '#041111ed'; x.fillRect(0, h - 96, w, 96);
    x.fillStyle = '#efedcf'; x.font = 'bold 54px "CMU Bright"'; x.textAlign = 'center';
    x.fillText('Simulated match', w / 2, h - 29);
    x.fillStyle = '#0008'; x.fillRect(0, 473, w, 4);
  }, { px: 1024, k: 1.25 });
  pad.applyMatrix4(seat); pad.translateZ(.005); scene.add(pad);
  b.from(place(-.285, 16.054, 47.22)).add(bev(.41, .062, .316), 'metal', steel, 0, .031, 0);
  for (const s of [-1, 1]) for (const j of [-1, 1]) b.add(slab(.012, .295, .012), 'metal', steel, s * .195, .19, j * .147);
  const glass = kit.box(.39, .28, .29, kit.glass({ opacity: .23 }), -.285, 16.25, 47.22);
  const lid = new THREE.Group(); lid.position.set(-.285, 16.394, 47.07);
  lid.add(kit.box(.413, .024, .306, kit.mat('metal'), 0, 0, .15),
    kit.box(.072, .075, .018, kit.mat('rust'), 0, -.03, .305));
  for (const s of [-1, 1]) {
    b.add(slab(.402, .012, .014), 'metal', steel, 0, .334, s * .148)
      .add(slab(.014, .012, .304), 'metal', steel, s * .194, .334, 0)
      .add(cyl(.016, .016, .094, 12), 'rust', rust, s * .134, .343, -.15, 0, 0, PI / 2);
  }
  b.add(bev(.032, .078, .036), 'rust', rust, -.03, .079, .092);
  const slip = kit.screen(.25, .13, (x, w, h, n) => {
    x.fillStyle = '#dfc8a3'; x.fillRect(0, 0, w, h); x.fillStyle = '#421904'; x.font = 'bold 73px "CMU Serif"';
    x.fillText(`#${n || 42}`, 47, 92);
    x.fillStyle = '#843a24'; x.fillRect(0, 11, w, 4); x.fillRect(0, h - 13, w, 3);
    x.font = 'bold 17px monospace'; x.fillText('DUE 65:00', 131, 111);
  }, { px: 256, k: .9 });
  slip.position.set(-.3, 16.217, 47.31); slip.rotation.set(-.19, .08, -.238);
  b.from().add(tube([[.92, 16.09, 47.18], [1.44, 16.09, 47.21], [1.49, 15.68, 47.63], [1.12, 15.49, 47.6]], .014), 'rubber', dark);
  scene.add(glass, lid, slip, await b.gather());
  return { pad, lid, slip };
}

// The meniscus clings to the edge of the sealed box and drains along the rail.
const seal = { melt: .18, limbs: [
  [-.07,.13,0,.24, -.24,.51,0,.20], [-.24,.51,0,.21, -.22,1.02,-.04,.071],
  [-.22,1.02,-.04,.07,-.3,1.19,-.08,.092], [-.3,1.19,-.08,.08,-.79,1.22,-.17,.039],
  [-.04,.064,0,.14,.84,.038,.053,.048], [.27,.06,.03,.095,.57,.04,.25,.04],
  [.98,.044,.04,.048,.99,.044,.04,.048],
] };

export default async function (ctx, plan) {
  await breathe(); const { kit, calm } = ctx, scene = new THREE.Scene(), tall = TALL();
  scene.environment = kit.ambient('#7395b3', '#283a45', '#20211c', 1.1);
  await breathe(); const pitch = turf(kit); await breathe(); const billboard = page(29);
  billboard.position.set(-64, 35, -177);
  await breathe(); scene.add(kit.sky(), skyline([...cityPlan(221, { near: 192, far: 1370, seed: 22, y: -72 }),
    [-74, -193, 33, 30, 147, -80]], { k: .79, haze: .00086 }), billboard, pitch,
    kit.box(132, .24, 108, kit.mat('concrete', { color: '#172125' }), 0, -.42, 0));
  await breathe(); const [frameModel, crowd] = await Promise.all([kit.model('flap-board'), kit.model('crowd')]);
  await breathe(); const { fault, flags } = await stands(ctx, scene); await breathe(); const play = teams(ctx, scene), stand = new THREE.Group();
  await breathe(); const { pad, lid, slip } = await rail(ctx, stand);
  await breathe(); const az = -.58, eye = V(-26, 4.28, 34.75);
  await breathe(); const seat = V(0, -.94, -1.73).applyAxisAngle(V(0,1,0), az).add(eye);
  stand.rotation.y = az;
  stand.position.copy(seat).sub(V(0,16.05,47.22).applyQuaternion(stand.quaternion));
  await breathe(); scene.add(stand);
  await breathe(); const weave = new Batch(kit);
  await breathe(); weave.from(place(-.89, 16.058, 47.22, 0, -.21));
  await breathe(); for (let i = 0; i < 12; i++) {
    const c = i%3 ? '#982813' : '#e0b687';
    weave.add(slab(.49,.009,.058), 'fabric', c, 0,.004,-.329+i*.058);
    if (i < 6) weave.add(slab(.49,.058,.012), 'fabric', c, 0,-.029-i*.058,.343);
  }
  await breathe(); for (let j=0; j<31; j++) weave.add(cyl(.003,.002,.077+rng(j+2)()*.03,5),'fabric',cream,
    -.236+j*.0156,-.386,.346,.12,0,Math.sin(j)*.14);
  await breathe(); stand.add(weave.build());
  await breathe(); const local = (x,y,z) => V(x,y,z).applyQuaternion(stand.quaternion).add(seat);
  await breathe(); const at = local(.052,.006,.125);
  await breathe(); for (const [id,x,y,z,turn,size] of [[0,-.72,-1.21,.72,.34,1.01],[9,1.16,-1.31,.61,-.12,1.04],[7,-1.42,-1.35,-.1,.12,.94]]) {
    const fan = crowd?.getObjectByName('person_'+id); if (!fan) continue;
    fan.position.copy(local(x,y,z)); fan.rotation.y = PI+az+turn; fan.scale.setScalar(size);
    scene.add(mainOnly(ctx,fan));
  }
  await breathe(); const board = new THREE.Group(); board.position.set(tall ? 17 : 11,17.9,-39); board.rotation.y = -.41; scene.add(board);
  if (frameModel) {
    frameModel.scale.setScalar(5.65); frameModel.position.set(3.16,-3.39,-.98);
    board.add(mainOnly(ctx,frameModel));
  }
  await breathe(); const hand = frameModel?.getObjectByName('second');
  await breathe(); const sign = kit.signFor('stadium', { h: 4.98, px: 860, chip: .34 });
  sign.face.material.bumpScale = .08;
  // 2 mm between backing and paint is less than a depth step from this seat.
  sign.face.position.z = .067;
  await breathe(); const frame = new Batch(kit);
  await breathe(); for (let i = -2; i <= 2; i++) frame.add(slab(.31, 10, .31), 'rust', rust, i * 4, -5, -1.76);
  await breathe(); const flaps = [];
  await breathe(); for (let i = 0; i < 11; i++) {
    const leaf = kit.box(1.77, 4.89, .07, kit.mat('paint', { color: i % 3 ? '#151716' : '#363328' }), 0, 0, 0);
    leaf.position.set((i - 5) * 1.82, 0, .215); sign.add(leaf); flaps.push(leaf);
  }
  await breathe(); const clock = kit.screen(16.4, 2.2, (x, w, h, t) => {
    x.fillStyle = '#120e08'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#ffbc52'; x.font = 'bold 72px monospace'; x.textAlign = 'center';
    x.fillText(`SIM  ${String(60 + Math.floor(t)).padStart(2, '0')}:${String(Math.floor(t * 60) % 60).padStart(2, '0')}  #42`, w / 2, 95);
    x.fillStyle = '#1a120aaa'; for (let i = 0; i < h; i += 7) x.fillRect(0, i, w, 2);
  }, { px: 1024, k: 1.7 }); clock.position.set(0, -4.27, .72);
  await breathe(); board.add(sign, frame.build(), clock);
  await breathe(); scene.add(kit.spot('#f4f7ff', 1300, [4, 23, -24], [11, 18, -40], { angle: .86 }),
    kit.spot('#bfeeff', 32, local(1.7,2.3,-.6).toArray(), seat.toArray(), { angle: .86 }),
    kit.spot('#ff5126', 14, local(-1.7,1.5,-.3).toArray(), seat.toArray(), {angle:.73}));
  await breathe(); const sun = new THREE.DirectionalLight('#ddf2ff', 1.22); sun.position.set(4, 5, -5); scene.add(sun);
  await breathe(); const rain = kit.rain(3100, [88, 32, 77], { opacity: .09 }); scene.add(mainOnly(ctx, rain));
  let ui, sealed = false, verdict = '', last = -1;
  await breathe(); const vote = kit.screen(20.1, 5.04, (x, w, h) => {
    x.fillStyle = '#171819'; x.fillRect(0, 0, w, h);
    x.textAlign = 'center'; x.font = 'bold 127px "CMU Bright"';
    x.fillStyle = '#f6ebc6'; x.fillText('CALL IT', w / 2, 171, w - 45);
    x.fillStyle = '#030605'; x.fillRect(0, h / 2, w, 7);
    for (let i = 1; i < 11; i++) x.fillRect(i * w / 11, 0, 4, h);
  }, { px: 1024, k: .91 });
  vote.position.z = .172; sign.add(vote);
  await breathe(); for (const [x,y,z,w,h,c,k] of [[-.8,.9,1,.35,2.3,'#bbebff',7],[1,.3,.48,.14,1,'#ff4b1e',5],
    [.36,.14,1,.17,1.55,'#edfaff',8], [.5,-.03,.86,2,.095,'#78e6ff',5],
    [.1,1.3,-.5,1.6,.14,'#fffbe3',6],[.74,.25,-1,1.36,.105,'#48c6ff',3]]) {
    scene.add(kit.card(w,h,c,k,local(x,y,z).toArray(),at.toArray()));
  }
  // Lamps for the roofs the ball will cross on its way out. They wait here, dark, so that nothing has to be recompiled when it goes.
  const roofLamps = Array.from({ length: 4 }, () => new THREE.PointLight('#ff9a4c', 0, 13)), roofSpot = kit.spot('#67c7ff', 0, [-6, 24, -66], [-2, 20, -63], { angle: .72 }); scene.add(...roofLamps, roofSpot);
  let epoch = 0;
  const box = {
    reset() { sealed = false; verdict = ''; slip.paint(42); },
    seal(n) { sealed = true; slip.paint(n); },
    open(v) { verdict = v; },
  };
  const room = {
    scene, players, roofLamps, roofSpot, bed: 'crowd', exposure: 1.48, bloom: .21, cards:false,
    enter() { epoch = ctx.app.t; },
    dot: { at, size: plan.size, shape: seal, turn: az },
    camera: { pos: tall ? local(0,1.3,2.57) : eye, look: tall ? local(0,.54,0) : local(0,.65,0), fov: 51, phoneFov: 72, sway: .025 },
    demo: { object: pad, label: 'Make a call', focus: squareTo(pad, .664*pad.scale.x, .386*pad.scale.y, .79),
      start(stage) { ui = start(ctx, stage, pad, box); }, stop() { ui?.stop(); ui = null; }, update(t, dt) { ui?.update(t, dt); } },
    update(t) {
      sign.update(t, calm); play(calm ? .16 * t : t); rain.update(calm ? .25 * t : t);
      const cycle = calm || sealed ? 0 : (t - epoch) % 13, open = ease(span(cycle, 8, 8.55)) - ease(span(cycle, 11, 11.55));
      vote.visible = cycle < 8.5 || cycle >= 12;
      vote.scale.x = Math.max(.001, 1 - span(cycle, 8, 8.5) + span(cycle,12,12.6));
      vote.position.x = (1 - vote.scale.x) * 10;
      if (hand) hand.rotation.z = -cycle * PI/6;
      flags.position.y = .46 * open;
      lid.rotation.x = sealed ? (verdict ? -2.8 : 0) : calm ? 0 : -2.8 * open;
      for (let j = 0; j < flaps.length; j++) {
        const k = cycle - 8 - j * .058;
        flaps[j].visible = !calm && k >= 0 && k < .46;
        flaps[j].rotation.x = k * 6.82;
      }
      const minute = Math.min(5, cycle * .625);
      if (Math.abs(minute - last) > .12 || (minute === 5 && last !== 5)) { clock.paint(minute); last = minute; }
      fault.color.set('#ffe0bb').multiplyScalar(!calm && t % 8.3 > 8 && Math.sin(t * 44) > 0 ? .12 : 2);
    },
    dispose() { play.dispose(); sign.dispose(); for (const mesh of [billboard, clock, pitch, pad, slip, vote]) mesh.material.map.dispose(); },
  };
  room.update(0); return room;
}
