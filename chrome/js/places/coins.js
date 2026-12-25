// The last exchange. The masonry stays still; the parquet, tables and all
// hundred players share a pivot. Seat rank is a view, never a trading rule.
import * as T from 'three';
import { breathe } from '../engine/breathe.js';
import { Build, paper, loose } from './booths.js';
import { Hall, dealer, N, START } from '../demos/wealth.js';
import { rng, damp, clamp, lerp } from '../engine/maths.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const PI = Math.PI, TAU = 2 * PI, flat = [-PI / 2, 0, 0], front = [PI / 2, 0, 0];
const sin = Math.sin, cos = Math.cos;
const near = { r: 0 }, fine = { seg: 12 };

function batch(parent, geo, mat, n) {
  const m = new T.InstancedMesh(geo, mat, n), o = new T.Object3D();
  m.frustumCulled = false; parent.add(m);
  m.put = (i, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) => {
    o.position.set(x, y, z); o.scale.set(w, h, d); o.rotation.set(rx, ry, rz, 'YXZ');
    o.updateMatrix(); m.setMatrixAt(i, o.matrix);
  };
  return m;
}

// Inlaid octagons. Fractures start at a joint and shed finer veins on the way.
function marble() {
  const r = rng(14);
  return paper(1024, 1024, x => {
    x.fillStyle = '#1a2423'; x.fillRect(0, 0, 1024, 1024);
    for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
      x.save(); x.translate((i + .5) * 1024 / 6, (j + .5) * 1024 / 6);
      x.rotate(.017 * (r() - .5));
      x.beginPath();
      for (let k = 0; k < 8; k++) x.lineTo(cos((k + .5) * PI / 4) * 91, sin((k + .5) * PI / 4) * 91);
      x.closePath(); x.fillStyle = (i + j) % 2 ? '#746653' : '#bca888'; x.fill();
      x.strokeStyle = '#3d3022'; x.lineWidth = 3; x.stroke();
      x.scale(.93, .93); x.lineWidth = 1.3; x.stroke(); x.restore();
    }
    for (let i = 0; i < 430; i++) {
      let a = r() * 1024, b = r() * 1024;
      x.lineWidth = r() ** 4 * 9 + 1; x.strokeStyle = r() < .5 ? '#fff8cf24' : '#2917081c';
      x.beginPath(); x.moveTo(a, b);
      for (let j = 0; j < 35; j++) x.lineTo(a += (r() - .24) * 12, b += (r() - .31) * 15);
      x.stroke();
    }
    for (let i = 0; i < 23; i++) {
      let a = Math.floor(r() * 6) * 1024 / 6, b = r() * 1024;
      const angle = r() * TAU;
      for (let j = 0; j < 45; j++) {
        const u = angle + (r() - .5) * 2;
        x.beginPath(); x.moveTo(a, b); x.lineTo(a += cos(u) * 10, b += sin(u) * 10);
        x.strokeStyle = '#20160ec0'; x.lineWidth = 3.4 - j * .067; x.stroke();
        if (r() < .22) { x.lineTo(a + sin(u) * 22, b - cos(u) * 27); x.lineWidth = .8; x.stroke(); }
      }
    }
  }, { repeat: [4, 4] });
}

function glazing() {
  const r = rng(607);
  return paper(1024, 1024, x => {
    const g = x.createLinearGradient(0, 0, 0, 1024);
    g.addColorStop(0, '#182930'); g.addColorStop(.38, '#d56528');
    g.addColorStop(.65, '#ffd790'); g.addColorStop(1, '#80260b');
    x.fillStyle = g; x.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 22; i++) {
      const a = r() * 1100 - 86, y = 380 + r() * 440, w = 38 + r() * 111;
      x.fillStyle = i < 13 ? '#49363785' : '#13232ae0'; x.fillRect(a, y, w, 1024 - y);
      x.fillRect(a + w / 2, y - r() * 95, 3, 96);
      x.fillStyle = '#ffe2aaab';
      for (let j = y + 8; j < 1024; j += 16) for (let k = a + 7; k < a + w - 5; k += 13) if (r() < .46) x.fillRect(k, j, 6, 9);
    }
    for (let j = 0; j < 8; j++) for (let i = 0; i < 9; i++) {
      const u = i * 114, v = j * 128;
      x.fillStyle = r() < .14 ? '#0c1215db' : `rgba(243,177,78,${r() * .42})`; x.fillRect(u, v, 114, 128);
      x.strokeStyle = '#29190fb3'; x.lineWidth = 6; x.strokeRect(u, v, 114, 128);
    }
    for (let i = 0; i < 2800; i++) {
      x.fillStyle = i % 3 ? '#150d0a22' : '#ffc26a38';
      x.fillRect(r() * 1024, r() * 1024, r() * 4, r() ** 3 * 230);
    }
  });
}

// A line-engraved note rather than typeset black text. The guilloche is cut
// through the tarnish; a hand has buffed the high points but not the recesses.
function engraving(x) {
  const random = rng(675), g = x.createLinearGradient(0, 0, 1024, 191);
  for (const [u, col] of [[0,'#80502b'],[.25,'#d39c54'],[.53,'#ffd382'],[.89,'#c98a3b'],[1,'#714020']]) g.addColorStop(u, col);
  x.fillStyle = g; x.fillRect(0, 0, 1024, 192);
  for (let j = 0; j < 3400; j++) {
    x.fillStyle = random() < .5 ? '#22100424' : '#ffffec29';
    x.fillRect(random() * 1024, random() * 192, random() * 65, random() * 1.6);
  }
  x.strokeStyle = '#3a1a08';
  for (const y of [23, 169]) for (let j = 0; j < 6; j++) {
    x.beginPath();
    for (let i = 12; i < 1012; i++) x.lineTo(i, y + sin(i * .08 + j * .62) * 7);
    x.stroke();
  }
  for (const j of [7, 35]) x.strokeRect(10, j, 1004, 192 - j * 2);
  x.font = 'bold 124px Georgia, serif'; x.textAlign = 'center';
  const word = 'THE COIN HALL';
  for (let i = 8; i >= 0; i--) {
    x.fillStyle = i === 8 ? '#fff0b2' : i === 0 ? '#2b1509' : '#82451b';
    x.fillText(word, 509 + i * .58, 137 + i, 922);
  }
  x.lineWidth = 1.2; x.strokeStyle = '#e9b660'; x.strokeText(word, 509, 137, 922);
  for (const x0 of [30, 994]) for (const y of [23, 169]) {
    x.beginPath(); x.arc(x0, y, 9, 0, TAU); x.fill();
    x.fillStyle = '#27100722'; x.fillRect(x0 - 4, y, 7, random() * 67); x.fillStyle = '#2b1509';
  }
}

function gallery(scene, kit, M, r, chandelier) {
  const { gold, black, stone, wood, gilt, glass, ruby, lit, green } = M;
  const b = new Build(kit), windows = new T.MeshBasicMaterial({ map: glazing(), color: new T.Color().setScalar(.76) });
  const shaft = [[.54, 0], [.54, .2], [.42, .27], [.39, 1.2], [.46, 1.28], [.32, 1.42], [.28, 4.8], [.4, 4.95], [.58, 5.08]];
  const column = (x, z) => b.at([x, -.8, z], [0, 0, .012 * (r() - .5)], a => {
    a.lathe(stone, shaft, 0, 0, 0, { seg: 16 });
    for (const y of [.17, 1.28, 4.85, 5.08]) a.cyl(gold, y > 5 ? .57 : .45, .46, .09, 0, y, 0, fine);
    for (let k = 0; k < 12; k++) {
      const angle = k * PI / 6;
      // Interrupted leaf at hand height, raw plaster below the remaining strip.
      const d = 2.2 + .95 * r();
      a.cyl(gold, .029, .041, d, cos(angle) * .312, 4.84 - d / 2, sin(angle) * .312, { seg: 6 });
    }
    a.box(wood, 1.13, .23, 1.13, 0, 5.19, 0);
  });
  for (const s of [-1, 1]) {
    b.box(wood, .4, 14, 36, s * 12, 5, -8, near);
    b.box(wood, 2.5, .56, 27, s * 10.51, 4.37, -9);
    for (const y of [4.14, 4.61, 5.47]) b.box(gold, .11, .072, 27, s * 9.25, y, -9);
    for (let j = 0; j < 8; j++) {
      const z = 3 - j * 3.6; column(s * 9.84, z);
      b.at([s * 10, 0, z], [0, -s * PI / 2, 0], a => {
        a.box(stone, .63, 7, .64, 0, 8, 0);
        a.geo(windows, new T.PlaneGeometry(2.85, 4.4), 1.8, 7.3, -1.23);
        for (let k = 0; k < 8; k++) {
          a.box(black, .05, 4.38, .2, .47 + k * .38, 7.3, -1.07, near);
          a.cyl(gold, .021, .031, .9, k * .45, 5, .69, { seg: 6 });
        }
        for (let k = 0; k < 5; k++) a.box(wood, 3.2, .072, .12, 1.8, 5.2 + k, -1.05, near);
        a.box(ruby, 2.8, 2.65, .1, 1.8, 1.42, -1.53);
      });
    }
  }
  b.box(wood, 25, 14, .4, 0, 5.4, -21.4);
  b.box(black, 27, .32, 36, 0, 11.42, -8);
  for (let i = -2; i <= 2; i++) {
    const x = i * 4.4; column(x - 2.2, -19.4);
    b.box(green, 3.94, 3.72, .15, x, 1.95, -20.69);
    b.box(wood, 3.98, 1.68, .86, x, .53, -20.04);
    b.box(gold, 4.05, .096, 1.04, x, 1.41, -20.04);
    b.box(i === 1 ? black : windows, 3.71, 2.32, .18, x, 2.62, -20.43, { fit: true, r: 0 });
    for (let k = -9; k <= 9; k++) b.cyl(gold, .028, .034, 2.41, x + k * .203, 2.63, -20.16, { seg: 6 });
    b.box(gold, 4.4, .22, 1.45, x, 4.6, -19.93);
    if (Math.abs(i) > 0) {
      b.geo(windows, new T.PlaneGeometry(3.6, 5.28), x, 7.52, -20.81);
      for (let j = -4; j <= 4; j++) b.box(black, .052, 5.4, .24, x + j * .39, 7.52, -20.65, near);
      for (let j = 0; j < 6; j++) b.box(wood, 4.04, .067, .2, x, 5 + j, -20.64, near);
    }
  }
  // An old bank vault turned into a rose window, complete with the locking dogs.
  b.at([0, 6.52, -18.85], [0, 0, -.034], a => {
    a.cyl(wood, 3.27, 3.27, .25, 0, 0, 0, { rot: front, seg: 72 });
    a.geo(windows, new T.CircleGeometry(3.18, 80), 0, 0, .129);
    for (const rad of [.58, .82, 2.3, 2.62, 3.14, 3.31]) a.geo(rad > 3 ? gold : black, new T.TorusGeometry(rad, rad > 3 ? .092 : .055, 8, 80), 0, 0, .2);
    for (let j = 0; j < 48; j++) a.at([0, 0, .18], [0, 0, j * TAU / 48], q => {
      q.box(wood, .056, .58, .11, 0, 2.91, 0, near);
      if (j % 2 === 0) q.box(black, .064, 1.78, .16, 0, 1.61, 0, near);
      if (j % 4 === 0) q.box(gold, .18, .51, .12, 0, 2.66, .13).bolt(black, 0, 2.63, .21, .068);
    });
    a.cyl(gold, .52, .49, .3, 0, 0, .18, { rot: front, seg: 48 });
  });
  for (let j = 0; j < 7; j++) {
    const z = 2 - j * 3.6;
    b.box(wood, 23, .46, .62, 0, 11.04, z);
    for (const x of [-6.7, 6.7]) b.cyl(black, .225, .225, 31, x, 10.64, -9, { rot: front });
  }
  const crystals = batch(scene, new T.OctahedronGeometry(1), glass, 1800);
  let n = 0;
  const lights = [[3.25, 5.1, -5.85, 1.26], [-5.72, 5.45, -4.82, .91], [6.86, 5.6, -3.65, .87], [-4.68, 4.36, -12, .81], [4.81, 4.73, -12.7, .93], [-2.9, 4.85, -16.3, .8]];
  for (const [x, y, z, size] of lights) {
    b.cyl(black, .041, .041, 11 - y, x, (11 + y) / 2, z, fine);
    if (chandelier && x === 3.25) {
      chandelier.position.set(x, y - 1.46, z); chandelier.scale.setScalar(1.15);
      chandelier.rotation.z = -.056;
      chandelier.traverse(m => {
        if (!m.isMesh) return;
        m.layers.set(2);
        if (m.material.name === 'GLASS') m.material = kit.glass({ color: '#ffdb92', opacity: .53, roughness: .22 });
        if (m.material.name === 'GLOW_AMBER') m.material = m.name === 'lamp_3' ? black : m.name === 'lamp_7' ? M.dying : lit;
      });
      scene.add(chandelier);
      continue;
    }
    b.at([x, y, z], [0, r(), .09 * (r() - .5)], a => {
      a.lathe(gold, [[.015, -1.1], [.1, -.83], [.25, -.63], [.14, -.4], [.08, .3], [.21, .49], [.07, .7]], 0, 0, 0, { seg: 16 });
      for (const d of [size, size * .68]) a.geo(gold, new T.TorusGeometry(d, .039, 8, 48), 0, -.14, 0, flat);
      for (let j = 0; j < 12; j++) a.at([0, 0, 0], [0, j * PI / 6, 0], q => {
        q.tube(gold, [[0, -.48, 0], [.54 * size, -.56, 0], [size, -.14, 0], [1.12 * size, .02, 0]], .036, { seg: 6, n: 10 });
        q.cyl(gold, .116, .039, .16, 1.12 * size, .06, 0, fine);
        q.geo(j === 3 || r() < .19 ? black : lit, new T.SphereGeometry(1, 8, 6), 1.12 * size, .24, 0, null, [.058, .139, .058]);
        if (j % 3 === 0) q.tube(black, [[0, .65, 0], [size * .56, .05, 0], [size, -.11, 0]], .015, { n: 8, seg: 5 });
      });
    });
    for (let j = 0; j < 48; j++) {
      const a = j * TAU / 48, len = r() < .27 ? 0 : Math.ceil(r() * 7);
      for (let k = 0; k < len; k++) {
        const d = size * (1 - .068 * k);
        crystals.put(n, x + d * cos(a), y - .19 - k * .093, z + d * sin(a), .033, k === len - 1 ? .11 : .053, .036, 0, a);
        crystals.setColorAt(n++, new T.Color().setScalar(.14 + r() ** 3 * 3.2));
      }
    }
    const shaft = kit.beam(y - .4, 2.46, '#ffb65b', .075);
    // A negative base at the last interpolated row would poison the bloom pyramid.
    shaft.material.fragmentShader = shaft.material.fragmentShader.replace('pow(1.-h,1.5)', 'pow(max(0.,1.-h),1.5)');
    shaft.position.set(x, y, z); scene.add(shaft);
  }
  crystals.count = n;
  b.done(scene, { cast: false, index: false });
  return windows;
}

export default async function (ctx) {
  const { kit, phone, calm, audio, dot } = ctx, r = rng(170);
  await breathe(); const [chandelier, tableModel] = await Promise.all([kit.model('chandelier'), kit.model('coin-table')]);
  await breathe(); const scene = new T.Scene(), deck = new T.Group();
  await breathe(); scene.add(deck); scene.background = new T.Color('#101617'); scene.fog = new T.FogExp2('#25180f', .036);
  await breathe(); scene.environment = kit.ambient('#65533b', '#293638', '#352019', 1.33);
  await breathe(); const gold = kit.mat('metal', { color: '#ca893b', metal: .65, rough: .4, rust: .5 });
  await breathe(); const black = kit.mat('metal', { color: '#342620', metal: .42, grime: .75 });
  await breathe(); const stone = kit.mat('plaster', { color: '#bea57d', damp: .6 });
  await breathe(); const wood = kit.mat('wood', { color: '#593317', rough: .52, grime: .75 });
  await breathe(); const green = kit.mat('fabric', { color: '#11504a' }), ruby = kit.mat('fabric', { color: '#6e241b' });
  await breathe(); const gilt = kit.glow('#ffae4e', .79), lit = kit.glow('#ffcb85', 1.62), glass = kit.glow('#ffdc9c', .47);
  await breathe(); const dying = kit.glow('#ffaf63', 4);
  await breathe(); const windows = gallery(scene, kit, { gold, black, stone, wood, gilt, glass, ruby, lit, green, dying }, r, chandelier);
  await breathe(); const marbleMap = marble(), floor = new T.MeshStandardMaterial({ map: marbleMap, color: '#b3a998', bumpMap: marbleMap, bumpScale: .38, roughness: .42, metalness: .24 });
  await breathe(); const plane = new T.PlaneGeometry(26, 32, 78, 96).rotateX(-PI / 2);
  await breathe(); const pv = plane.attributes.position;
  await breathe(); const floorY = (x, z) => -.076 * Math.exp(-((x - 3.6) ** 2 + (z - 1.7) ** 2) * .23) - .008 * Math.abs(sin(x * 1.7) * cos(z * 2));
  await breathe(); for (let i = 0; i < pv.count; i++) {
    const x = pv.getX(i), z = pv.getZ(i) - 7;
    pv.setY(i, floorY(x, z));
  }
  await breathe(); plane.computeVertexNormals(); const ground = new T.Mesh(plane, floor); ground.position.z = -7; deck.add(ground);
  await breathe(); const fade = paper(128, 128, x => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#130a05ff'); g.addColorStop(.62, '#0c0704bb'); g.addColorStop(1, '#0d070400');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  });
  await breathe(); const ao = batch(deck, new T.PlaneGeometry(), new T.MeshBasicMaterial({ map: fade, transparent: true, depthWrite: false }), 128);
  await breathe(); const b = new Build(kit);
  await breathe(); for (let k = 0; k < 3; k++) {
    b.geo(gold, new T.TorusGeometry(1.72 + .09 * k, .017, 6, 88), 0, .003, 1.42, flat);
    for (const s of [-1, 1]) b.box(gold, .019, .018, 18, s * (1.58 + .06 * k), 0, -9, near);
  }
  // Twenty-five tables, four seats apiece. Curved collars, chair backs,
  // bent knees and elbows break the repetition of the ranks.
  await breathe(); const suit = new T.MeshStandardMaterial({ roughness: .92 });
  await breathe(); const skin = new T.MeshStandardMaterial({ roughness: .76 });
  await breathe(); const cloth = batch(deck, new T.SphereGeometry(1, 9, 6), suit, N * 5);
  await breathe(); const legs = batch(deck, new T.CylinderGeometry(1, .8, 1, 7), suit, N * 6);
  await breathe(); const coats = batch(deck, new T.CylinderGeometry(1, .82, 1, 9), suit, N * 2);
  await breathe(); const hats = batch(deck, new T.CylinderGeometry(.93, 1, 1, 16), suit, N);
  await breathe(); let hat = 0;
  await breathe(); const heads = batch(deck, new T.SphereGeometry(1, 10, 7), skin, N * 3);
  await breathe(); const hair = batch(deck, new T.SphereGeometry(1, 10, 6), suit, N);
  await breathe(); const seats = [], coinMat = kit.mat('metal', { color: '#ffbf50', rough: .27, metal: .6, rust: .18 });
  await breathe(); const coin = new T.CylinderGeometry(.054, .054, .018, 14);
  await breathe(); const stackMat = coinMat.clone();
  await breathe(); stackMat.onBeforeCompile = shader => {
    shader.vertexShader = 'varying float rim;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nrim=(position.y+.009)*length(instanceMatrix[1].xyz)/.018;');
    shader.fragmentShader = 'varying float rim;\n' + shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.rgb*=.85+.15*cos(rim*6.283185);');
  };
  await breathe(); const minted = new T.MeshStandardMaterial({color:'#ffca5a',emissive:'#b5560c',emissiveIntensity:.22,roughness:.29,metalness:.55});
  await breathe(); const stacks = batch(deck, coin, stackMat, N * 3), rolls = batch(deck, coin, minted, 38), bets = batch(deck, coin, coinMat, N);
  await breathe(); const tracks = batch(deck,new T.PlaneGeometry(),ao.material,rolls.count);
  await breathe(); tracks.layers.set(2);
  await breathe(); const caught = new T.Group(), mint = new Build(kit); deck.add(caught);
  await breathe(); mint.cyl(minted,.216,.216,.034,0,0,0,{rot:front,seg:60});
  await breathe(); const face = paper(384,384,x => {
    x.fillStyle='#a4520b'; x.fillRect(0,0,384,384);
    x.strokeStyle='#ffcb61'; x.lineWidth=7;
    for(const rad of [176,156,129]) { x.beginPath(); x.arc(192,192,rad,0,TAU); x.stroke(); }
    x.font='bold 246px Georgia,serif'; x.textAlign='center'; x.fillStyle='#431b04'; x.fillText('1',196,277);
    x.fillStyle='#ffe39b'; x.fillText('1',192,272);
    for(let i=0;i<40;i++) x.fillRect(189+143*sin(i*TAU/40),189+143*cos(i*TAU/40),6,6);
  });
  await breathe(); const stamp = new T.MeshStandardMaterial({map:face,bumpMap:face,bumpScale:1.85,metalness:.41,roughness:.35,emissiveMap:face,emissive:'#d79439',emissiveIntensity:.36});
  await breathe(); const witness = new T.Mesh(new T.CircleGeometry(.052,32),stamp);
  await breathe(); witness.layers.set(2); deck.add(witness);
  await breathe(); for (const s of [-1,1]) mint.geo(coinMat, new T.TorusGeometry(.204,.009,8,56),0,0,s*.017);
  await breathe(); for(const s of [-1,1]) mint.geo(stamp,new T.CircleGeometry(.205,52),0,0,.018*s,[0,s<0?PI:0,0]);
  await breathe(); for(let i=0;i<60;i++) mint.at([0,0,0],[0,0,i*TAU/60],q => q.box(gold,.009,.006,.035,0,.216,0,near));
  await breathe(); mint.done(caught,{index:false}); caught.position.set(.112,.681,1.557);
  await breathe(); const hands = batch(deck, new T.SphereGeometry(1, 9, 6), skin, N);
  // The tiny details don't survive the 96-256px reflection probe.
  await breathe(); for (const m of [hands, legs, heads, stacks, hair, hats, rolls, ao, cloth, bets]) m.layers.set(2);
  await breathe(); const jacket = ['#211c19', '#254447', '#5b2915', '#2a2523', '#4c4339', '#671d21', '#342d21'];
  await breathe(); const complexion = ['#bc8152', '#874932', '#dda975', '#995e41', '#69341f'];
  await breathe(); let table = 0;
  await breathe(); for (let row = 0; row < 5; row++) for (let col = 0; col < 5; col++) {
    const x = [-8, -4.34, -.5, 3.74, 7.62][col] + (r() - .5) * .48;
    const z = -row * 3.55 - (col === 2 ? 4.02 : 1.64) + r() * .32;
    const a = r() * PI;
    ao.put(table++, x, .008, z, 4, 4, 1, -PI / 2);
    b.lathe(wood, [[.5, 0], [.52, .06], [.21, .15], [.105, .48], [.24, .63], [.91, .7], [.91, .79]], x, 0, z, { seg: 20 });
    b.cyl(row % 2 ? ruby : green, .88, .88, .048, x, .785, z, { seg: 28 });
    b.geo(wood, new T.TorusGeometry(.883, .055, 6, 28), x, .789, z, flat);
    b.geo(gold, new T.TorusGeometry(.896, .018, 5, 28), x, .731, z, flat);
    b.cyl(gold, .018, .063, .45, x, 1.03, z, fine);
    b.cyl(row === 1 && col === 1 ? black : gilt, .088, .192, .18, x, 1.27, z, fine);
    b.cyl(gold, .09, .09, .022, x, 1.368, z, fine);
    for (let j = 0; j < 4; j++) {
      const i = seats.length, angle = a + j * PI / 2 + (r() - .5) * .36, u = sin(angle), v = cos(angle);
      const X = x + u * 1.13, Z = z + v * 1.13, h = 1.25 + .12 * r(), lean = .11 + r() * .14;
      const c = new T.Color(jacket[Math.floor(r() * jacket.length)]), face = new T.Color(complexion[Math.floor(r() * complexion.length)]);
      seats.push({ x: X, z: Z, u, v, angle, i, h, lean, phase: r() * TAU });
      ao.put(i + 25, X, .012, Z, 1.35, 1.35, 1, -PI / 2);
      b.cyl(wood, .218, .218, .44, X, .23, Z, { seg: 8 });
      b.box(wood, .43, .53, .073, X + u * .23, .7, Z + v * .23, { rot: [.05, angle, 0], r: 0 });
      cloth.put(5 * i, X - u * .04, .88, Z - v * .04, .245, .394, .178, -.22, angle);
      coats.put(i * 2, X - u * .036, .79, Z - v * .036, .243, .607, .162, -.18, angle);
      coats.setColorAt(i * 2, c);
      coats.put(i * 2 + 1, X - u * .128, 1.166, Z - v * .128, .123, .087, .114, -.37, angle);
      coats.setColorAt(i * 2 + 1, c.clone().multiplyScalar(1.7));
      for (const s of [-1, 1]) {
        const k = s < 0 ? 1 : 2;
        const kneeX = X + s * .128 * v, kneeZ = Z - s * .128 * u, j = i * 6 + (s < 0 ? 0 : 3);
        legs.put(j, kneeX - u * .17, .53, kneeZ - v * .17, .104, .46, .105, PI / 2, angle);
        legs.put(j + 1, kneeX - u * .34, .274, kneeZ - v * .34, .091, .51, .093, -.13, angle);
        legs.put(j + 2, kneeX - u * .409, .059, kneeZ - v * .409, .089, .105, .163, 0, angle);
        for (let m = j; m <= j + 2; m++) legs.setColorAt(m, c.clone().multiplyScalar(m === j + 2 ? .19 : .46));
        cloth.put(5 * i + k, X + s * .207 * v - u * .14, .986, Z - s * .207 * u - v * .14, .082, .214, .085, .43, angle);
        cloth.put(5 * i + k + 2, X + s * .189 * v - u * .335, .856, Z - s * .189 * u - v * .335, .067, .063, .229, .12, angle);
      }
      for (let k = 0; k < 5; k++) cloth.setColorAt(5 * i + k, c);
      heads.put(i * 3, X - u * lean, h, Z - v * lean, .114, .149, .127, -.35, angle);
      heads.put(i * 3 + 1, X - u * lean * .68, h - .158, Z - v * lean * .68, .078, .139, .08, -.42, angle);
      heads.put(i * 3 + 2, X - u * (lean + .119), h - .017, Z - v * (lean + .119), .026, .041, .033, 0, angle);
      for (let k = 0; k < 3; k++) heads.setColorAt(i * 3 + k, face);
      hands.setColorAt(i, face);
      hair.put(i, X - u * (lean - .038), h + .056, Z - v * (lean - .038), .126, .077 + r() * .082, .138, -.55, angle);
      hair.setColorAt(i, new T.Color(r() < .24 ? '#6f645a' : '#201715'));
      if (r() < .31) {
        hats.put(hat, X - u * lean, h + .1, Z - v * lean, .221, .018, .242, -.23, angle); hats.setColorAt(hat++, c);
        hats.put(hat, X - u * lean, h + .16, Z - v * lean, .132, .128, .154, -.23, angle); hats.setColorAt(hat++, c);
      }
    }
  }
  await breathe(); hats.count = hat; seats.sort((a, b) => a.x - b.x);
  // The dealer's padded rail has two older coverings peeking out underneath.
  // The two nearest tables are the opposite ends of the distribution.
  await breathe(); const uphill = new Build(kit);
  await breathe(); const poorX = phone ? -2.41 : -2.82, poorZ = .17;
  await breathe(); uphill.at([poorX, 0, poorZ], [0,.18,0], q => {
    q.cyl(wood,.902,.84,.11,0,.756,0,{seg:48});
    q.cyl(green,.88,.87,.023,0,.819,0,{seg:48});
    q.geo(black,new T.TorusGeometry(.89,.038,7,44),0,.81,0,flat);
    q.geo(gold,new T.TorusGeometry(.853,.012,6,44),0,.718,0,flat);
    for(const s of [-1,1]) for(const z of [-.49,.49]) {
      q.lathe(wood,[[.074,0],[.059,.086],[.035,.36],[.084,.41],[.044,.5],[.064,.7]],s*.52,0,z,fine);
      q.cyl(gold,.065,.073,.032,s*.52,.076,z,fine);
    }
    q.cyl(coinMat,.08,.08,.014,.41,.839,.43);
  });
  await breathe(); uphill.done(deck, {index:false});
  await breathe(); const desk = new T.Group(), d = new Build(kit); deck.add(desk); desk.position.set(phone ? 1.94 : 2.12, 0, .74);
  await breathe(); if (!tableModel) {
  d.lathe(wood, [[.72, 0], [.76, .08], [.42, .16], [.27, .52], [.61, .64], [1.08, .71], [1.12, .87]], 0, 0, 0, { seg: 56 });
  await breathe(); for (const [m, y, rad] of [[gold, .71, .025], [ruby, .768, .049], [black, .824, .066], [wood, .879, .081]]) d.geo(m, new T.TorusGeometry(1.12, rad, 10, 64), 0, y, 0, flat);
  await breathe(); d.cyl(green, 1.087, 1.08, .078, 0, .857, 0, { seg: 64 });
  await breathe(); for (const k of [.42, .92, .96]) d.geo(gold, new T.TorusGeometry(k, .006, 5, 68), 0, .897, 0, flat);
  await breathe(); for (let j = 0; j < 42; j++) {
    const a = j * TAU / 42;
    d.bolt(gold, sin(a) * 1.12, .954, cos(a) * 1.12, .016, [0, 0, 0]);
    if (j % 3) d.cyl(coinMat, .052, .052, .022 + r() * .105, sin(a) * .72, .921, cos(a) * .72, fine);
  }
    d.done(desk, { index: false });
  } else {
    tableModel.traverse(m => { if (m.isMesh) m.layers.set(2); });
    const machine = tableModel.getObjectByName('lever_machine');
    if (machine) machine.position.x += .73;
    tableModel.rotation.y = -.18; desk.add(tableModel);
  }
  await breathe(); const treasury = new T.Group(); desk.add(treasury); treasury.position.y = tableModel ? .851 : .898;
  await breathe(); treasury.rotation.y = -.18;
  await breathe(); const riches = batch(treasury, coin, coinMat, 1320);
  await breathe(); let count = 0;
  await breathe(); for (let i = -6; i <= 6; i++) for (let j = -3; j <= 3; j++) {
    const x = i * .153 + r() * .014, z = j * .142;
    if (x*x + z*z*3 > .94 || Math.abs(x) < .54 && j < 0) continue;
    const n = 3 + Math.floor(31 * r() ** 1.7 * (.9 + .4 * cos(i * 1.3)));
    for (let k = 0; k < n; k++) {
      riches.put(count++, x + .003 * k * sin(i+j) + r() * .009, .011 + .022*k, z + .006*r(), 1.31, 1.09, 1.31);
      riches.setColorAt(count - 1, new T.Color().setScalar(.68 + .27 * cos(2*i+j) + .13*sin(k*7.4)));
    }
  }
  await breathe(); riches.count = count; riches.layers.set(2);
  await breathe(); const crank = tableModel?.getObjectByName('crank');
  // The high-detail meshes are on camera layer 2. The app raycaster only
  // tests layer 0, so give the whole cloth a matching invisible hit surface.
  await breathe(); const hit = new T.Mesh(new T.CylinderGeometry(1, 1, .25, 36), new T.MeshBasicMaterial({ visible: false }));
  await breathe(); hit.scale.set(tableModel ? 1.23 : 1.2, 1, tableModel ? .76 : 1.2);
  await breathe(); hit.position.y = .792; hit.rotation.y = tableModel ? -.4 : 0; desk.add(hit);
  // Salvaged display set into the back of the rail. One dead column.
  await breathe(); const gauge = kit.screen(1.11, .32, (x, w, h, value) => {
    x.fillStyle = '#1d160f'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#bc8741'; x.lineWidth = 7; x.strokeRect(6, 6, w - 12, h - 12);
    x.fillStyle = '#ffd484'; x.font = 'bold 76px "CMU Serif",serif'; x.textAlign = 'center';
    x.fillText(`Gini  ${value.toFixed(3)}`, w / 2, h * .69);
    x.fillStyle = '#261c16bb'; x.fillRect(.64 * w, 0, 2, h);
  }, { px: 512, k: 1.3 });
  await breathe(); gauge.position.set(0, .743, .76); gauge.rotation.set(-.09, -.18, 0); desk.add(gauge);
  await breathe(); const casing = kit.box(1.16, .36, .1, gold, .011, .738, .704);
  await breathe(); casing.rotation.copy(gauge.rotation); desk.add(casing);
  await breathe(); ao.put(125, 2.19, .008, 1.02, 3.8, 3.8, 1, -PI / 2);
  await breathe(); ao.put(126, 0, .006, 1.55, 2.8, 1.72, 1, -PI / 2);
  await breathe(); const bucketX = phone ? -1.83 : -2.12;
  await breathe(); ao.put(127, bucketX, .006, .3, 1, 1, 1, -PI / 2);
  await breathe(); const sign = kit.signFor('coins', { h: .5, px: 1024 }); sign.position.set(.42, 2.31, -.25); sign.rotation.z = -.018; scene.add(sign);
  await breathe(); const etched = paper(1024,192,engraving);
  await breathe(); const plate = new T.Mesh(new T.PlaneGeometry(2.67,.5),new T.MeshBasicMaterial({map:etched,color:'#e6d2bf'}));
  await breathe(); plate.position.z = .005; sign.add(plate);
  await breathe(); const chain = new Build(kit);
  await breathe(); for (const s of [-1, 1]) chain.cyl(black, .014, .014, 8.94, sign.position.x + s * 1.14, 6.99, -.27, fine);
  await breathe(); chain.done(scene);
  await breathe(); const bucket = kit.mat('metal', { color: '#879596', rust: .76 });
  await breathe(); b.at([bucketX, 0, .3], null, q => {
    q.lathe(bucket, [[.164, .01], [.178, .03], [.235, .394], [.24, .414], [.223, .42], [.16, .027]]);
    q.cyl(black, .212, .212, .012, 0, .32);
    q.tube(bucket, [[-.22, .36, 0], [-.17, .52, .12], [.01, .57, .16], [.18, .52, .12], [.22, .36, 0]], .008);
  });
  await breathe(); const drip = new T.Mesh(new T.SphereGeometry(.015, 8, 6), glass); drip.scale.y = 2.2; deck.add(drip);
  await breathe(); const ripple = new T.Mesh(new T.TorusGeometry(1, .021, 4, 30), gold);
  await breathe(); ripple.rotation.x = PI / 2; ripple.position.set(bucketX, .33, .3); deck.add(ripple);
  // A straight brass line let into the marble, table to table, with a stud every pace: hold it against the window bars.
  await breathe(); for (let i = 0; i < 26; i++) { const x = -4.1 + i * .34; if (i % 9 === 5) continue; b.box(gold, .325, .010, .048, x, floorY(x, .06) + .006, .06, { r: .002 }); if (i % 3 === 0) b.cyl(gold, .046, .046, .012, x - .17, floorY(x, .06) + .008, .06, { seg: 20 }); }
  await breathe(); b.done(deck, { cast: false, index: false });
  await breathe(); const light = (c, power, x, y, z, distance) => {
    const l = new T.PointLight(c, power, distance, 2); l.position.set(x, y, z); scene.add(l); return l;
  };
  await breathe(); const overhead = light('#ffb658', 38, 1.76, 3.68, -5.78, 14);
  await breathe(); light('#ff9640', 64, -4, 4.34, -12.6, 15);
  await breathe(); light('#49cfde', 14, -2.34, 2.33, -.63, 5);
  await breathe(); scene.add(kit.spot('#99f6ff', 44, [-2.73,3.5,1.77], [-2.93,.75,.19], {angle:.51,soft:.93,far:6}));
  await breathe(); light('#58cad0', 89, 5.45, 3.22, -14.92, 13);
  await breathe(); const key = kit.spot('#ffc578', 153, [2.61, 3.72, 3.43], [1.07, .48, 1.44], { angle: .73, soft: .84, far: 10 }); scene.add(key);
  await breathe(); const pour = light('#ffdca6', 0, -.75, 1.35, 3.1, 6);                        // only the way in uses this one
  await breathe(); const fog = kit.mist(7, [16, 4, 12], { color: '#ffc58b', opacity: .13, size: 4.8, rise: .02 });
  await breathe(); fog.position.z = -8; scene.add(fog);
  await breathe(); const at = V(0, .001, 1.53);
  await breathe(); scene.add(kit.card(2.7, .94, '#fffaff', 6, [-1.56, 1.8, 5.6]), kit.card(1.2, 5, '#89efff', 3, [-3.2, 2, -.7]),
    kit.card(.72, 4.3, '#fff8e0', 4, [2.22, 1, 4.13]), kit.card(4, .32, '#a0dafa', 2, [0, .69, 6]));
  await breathe(); const pool = { melt:.083, slabs:[[0,.007,0,.52,.045,.34,0,1],[-.28,.009,.16,.34,.025,.15,0,1],[.38,.005,.09,.36,.029,.14,0,1]],
    limbs:[[-.26,.029,0,.079,.04,.07,0,.16],[.04,.063,0,.157,.17,.228,0,.102],
      [.17,.23,0,.103,.27,.40,-.02,.058],[.27,.4,-.02,.058,.225,.512,0,.038],
      [.225,.512,0,.038,.15,.547,.01,.022],[.15,.547,.01,.022,.108,.536,.016,.031],
      [-.45,.013,.12,.038,-.71,.014,.07,.017],[-.78,.018,.076,.024,-.78,.018,.076,.024]] };
  await breathe(); const pieces = loose(ctx, 35, new T.SphereGeometry(.5,12,8)); deck.add(pieces);
  await breathe(); const trail = loose(ctx, 9); deck.add(trail);
  await breathe(); const lip = loose(ctx, 1, new T.TorusGeometry(.222,.016,8,52,PI*1.37));
  await breathe(); caught.add(lip); lip.put(0,0,0,0,1,0,0,-1.94); lip.instanceMatrix.needsUpdate=true;
  await breathe(); const strand = [.038,.073,.037], bead = [0,0,0], wet = (s, i) => { bead[0] = s*(1.25+.5*sin(i*3.1)); bead[1] = s*.52; bead[2] = s*(.9+.4*cos(i*1.7)); return bead; };   // spilt, not balls
  await breathe(); const idle = new Hall(); for (let i = 0; i < 86; i++) idle.round();
  await breathe(); let test = null, carry = 0, last = -1, lastRound = -1, lastHall, turn = 0, phase = 0, hover = false;
  await breathe(); const ranking = new Float64Array(N);
  function settle(h) {
    if (!test) gauge.paint(h.gini);
    ranking.set(h.w); ranking.sort();
    for (let i = 0; i < N; i++) {
      const s = seats[i];
      for (let j = 0; j < 3; j++) {
        const height = clamp(ranking[i] - j * 11, .006, 11);
        stacks.put(i * 3 + j, s.x - s.u * .415 + (j - 1) * .113 * s.v, .81 + height * .009,
          s.z - s.v * .415 - (j - 1) * .113 * s.u, 1, height, 1);
      }
    }
    stacks.instanceMatrix.needsUpdate = true;
  }
  await breathe(); const focus = phone ? { pos: V(.4, 1.63, 9.35), look: V(.52, -1.93, .74), fov: 42, phoneFov: 68 }
    : { pos: V(-.35, 1.31, 7.22), look: V(-.58, .84, 1.02), fov: 42, phoneFov: 65 };
  await breathe(); const demo = dealer(ctx, desk, focus,
    h => { test = h; gauge.visible = casing.visible = !h; }, () => -deck.rotation.z);
  await breathe(); const canvas = ctx.app.renderer.domElement;
  await breathe(); const aim = e => ctx.pointer.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
  await breathe(); const room = {
    scene, deck, demo, pour, caught, trail, bed: 'hall', bloom: .2, exposure: 1.55, cards:false,
    camera: phone ? { pos: V(.11, 1.42, 10.3), look: V(.28, .33, -.2), fov: 46, phoneFov: 70, sway: .014 }
      : { pos: V(-.10, 1.46, 7.25), look: V(.10, .80, .3), fov: 42, phoneFov: 67, sway: .018 },
    dot: { at, shape: pool, size: 1.78, floor: 0 },
    enter() { dot.glow = .042; canvas.addEventListener('click', aim, true); },
    leave() { canvas.style.cursor = ''; canvas.removeEventListener('click', aim, true); },
    update(t, dt) {
      sign.update(t, calm); sign.scale.x = 2.67/sign.w; plate.scale.x = sign.w/2.67; fog.update(t);
      if (!calm) dying.color.set('#ffaf63').multiplyScalar(t % 8 > 7.3 ? 2 + 1.3 * sin(38 * t) : 5);
      overhead.intensity = calm ? 38 : 33 + dying.color.r;
      const h = test || idle;
      if (crank) crank.rotation.x = -.042 * h.t;
      if (!test) {
        carry += dt * 6;
        while (carry >= 1) {
          if (idle.done) { turn = (turn + 1) % 3; idle.set({ policy: ['none', 'cash', 'bonds'][turn], hand: turn === 2 ? 1.25 : 5 }); }
          idle.round(); carry--;
        }
      }
      if (h !== lastHall || h.t !== lastRound) { settle(h); lastHall = h; lastRound = h.t; }
      deck.rotation.z = damp(deck.rotation.z, -h.gini * .68, 3.7, dt);
      treasury.scale.y = .36 + h.gini * 2.12;
      if (ctx.app.mode === 'stay' && ctx.app.now === room) {
        dot.rotation.z = deck.rotation.z;
        if (!phone && t % .18 < dt) {
          hover = !test && !!ctx.app.hit(desk);
          ctx.app.renderer.domElement.style.cursor = hover ? 'pointer' : '';
        }
      }
      key.light.intensity = damp(key.light.intensity, hover ? 201 : 153, 6, dt);
      const drop = t % 3.47;
      drip.position.set(bucketX, .33 + (1 - drop) * (1 - drop) * 4.8, .3); drip.visible = drop < 1;
      ripple.visible = drop >= 1 && drop < 1.62; ripple.scale.setScalar(.004 + clamp((drop - 1) / .62) * .19);
      if (last < 1 && last >= 0 && drop >= 1) audio.play('drip', { k: .46, pan: -.38 });
      last = drop;
      for (let i = 0; i < N; i++) {
        const s = seats[i], f = calm ? .52 : .55 + .083 * sin(t * 3.6 + s.phase);
        hands.put(s.i, s.x + .17 * s.v - s.u * f, .857, s.z - s.v * f - .17 * s.u, .056, .034, .092, 0, s.angle);
        const slide = .55 + .54 * clamp(sin(t * 1.8 + s.phase) * 1.6);
        bets.put(i, s.x + .17 * s.v - s.u * slide, .82, s.z - s.v * slide - .17 * s.u, 1, 1, 1);
        const nod = calm ? 0 : .043 * sin(t * 1.8 + s.phase), face = s.angle + nod * 7;
        const x = s.x - s.u * (s.lean + nod), z = s.z - s.v * (s.lean + nod);
        heads.put(s.i * 3, x, s.h - nod * .5, z, .114, .149, .127, -.35 - nod * 2, face);
        heads.put(s.i * 3 + 2, x - sin(face) * .119, s.h - .017 - nod * .7, z - cos(face) * .119, .026, .041, .033, 0, face);
      }
      heads.instanceMatrix.needsUpdate = hands.instanceMatrix.needsUpdate = bets.instanceMatrix.needsUpdate = true;
      const hold = h.given > 0;
      const clock = test ? test.t / 24 : t;
      const toss = calm ? 0 : Math.max(0, sin(clock*1.56)) ** 3;
      caught.rotation.set(.12, .19 + toss*TAU, deck.rotation.z * -.74);
      caught.position.y = .681 + .53*toss;
      caught.position.x = .124 + .064*toss;
      for(let i=0;i<9;i++){
        const k=i/9, bead = .018 + .021*(1-k);
        strand[0]=strand[2]=bead; strand[1]=bead+.055*(1-toss);
        trail.put(i,.21-.052*k+.034*sin(PI*k),.94+.27*k*toss,1.54,toss>.14?strand:0);
      }
      trail.instanceMatrix.needsUpdate = true;
      // This stream illustrates the tilt, not a second tally of the 1,000 coins.
      // Stop one at the centre only after the first actual payment.
      if (!test) phase = (phase + dt*h.gini*.49) % 1;
      const offset = test ? h.t / 168 : phase;
      for (let i = 0; i < rolls.count; i++) {
        const stopped = hold && i === 0;
        const f = stopped ? .5 : (offset + i * .618 + 1.5 - START/168) % 1, x = lerp(-2.72,2.96,f);
        const z = .34 + 2.26*sin(PI*f) + (i ? .077*sin(i*7.13) : .24);
        const v = (i ? .91 + .32*sin(i*2.48) : 1.81) * clamp(Math.min(f,1-f)*21,.03,1);
        const wobble = stopped ? -1.28 : .24*sin(i + clock*4), y = floorY(x,z);
        const height = y+v*(.054*cos(wobble)+.009*Math.abs(sin(wobble))), yaw = -.72*cos(f*PI);
        rolls.put(i,x,height,z,v,v,v,PI/2+wobble,yaw,0);
        if (!i) {
          witness.position.set(x,height,z); witness.scale.setScalar(v);
          witness.rotation.set(wobble,yaw,stopped ? 0 : -x*10,'YXZ'); witness.translateZ(v*.0094);
        }
        tracks.put(i,x,y+.005,z,.26*v,.13*v,1,-PI/2);
      }
      rolls.instanceMatrix.needsUpdate = tracks.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < pieces.count; i++) {
        const a = i * 2.4, f = (i * .713245 + t * .154) % 1, rad = .73 + (1.08 + .31 * sin(i * 3.83)) * (1 - f);
        const size = .113 * sin(PI * f), roll = i % 4 === 0 ? 1.34 * (1 - f) : .07;
        pieces.put(i, sin(a) * rad, .007 + size * (.08 + .48 * sin(roll)), at.z + cos(a) * rad * .67, wet(size, i), roll, a, .14 * sin(t + a));
      }
      pieces.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      canvas.removeEventListener('click', aim, true);
      demo.stop(); sign.dispose(); face.dispose(); stamp.dispose(); minted.dispose(); etched.dispose(); stackMat.dispose(); gauge.material.map.dispose(); marbleMap.dispose(); fade.dispose(); windows.map.dispose(); windows.dispose(); scene.environment.dispose();
      scene.traverse(o => { if (o.isInstancedMesh) o.dispose(); });
    }
  };
  return room;
}
