// The coin Dot becomes. One mesh that runs from exactly Dot's own flattened drop (melt 1) to a struck coin (melt 0):
// a plain person's profile on one face, a plain machine's head on the other. Both invented, both worn.
import * as THREE from 'three';
import { clamp, lerp, rng } from '../../engine/maths.js';
import { breathe } from '../../engine/breathe.js';

const PI = Math.PI;

/** Two faces as heights. r: person, g: machine, b and a: how deep in a hollow each point is, where the dirt stays. */
async function strike(N) {
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }), S = N / 2, R = rng(61);
  const mask = draw => { x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.setTransform(S, 0, 0, -S, S, S); x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; draw(); const d = x.getImageData(0, 0, N, N).data, f = new Float32Array(N * N); for (let i = 0; i < f.length; i++) f[i] = d[i * 4] / 255; return f; };
  const blur = (src, rad) => { let a = src, r = Math.max(1, rad * S / 1.7 | 0); const w = 2 * r + 1; for (let pass = 0; pass < 2; pass++) { let b = new Float32Array(N * N); for (let y = 0; y < N; y++) { let s = 0; const o = y * N; for (let i = -r; i <= r; i++) s += a[o + clamp(i, 0, N - 1)]; for (let i = 0; i < N; i++) { b[o + i] = s / w; s += a[o + Math.min(N - 1, i + r + 1)] - a[o + Math.max(0, i - r)]; } } a = b; b = new Float32Array(N * N); const sum = new Float32Array(N); for (let i = -r; i <= r; i++) { const o = clamp(i, 0, N - 1) * N; for (let i2 = 0; i2 < N; i2++) sum[i2] += a[o + i2]; } for (let y = 0; y < N; y++) { const o = y * N, p = Math.min(N - 1, y + r + 1) * N, q = Math.max(0, y - r) * N; for (let i = 0; i < N; i++) { b[o + i] = sum[i] / w; sum[i] += a[p + i] - a[q + i]; } } a = b; } return a; };
  const curve = p => { x.beginPath(); const n = p.length; x.moveTo((p[n - 1][0] + p[0][0]) / 2, (p[n - 1][1] + p[0][1]) / 2); for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; x.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } x.closePath(); };
  const line = (p, w) => { x.lineWidth = w; x.beginPath(); p.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.stroke(); }, dot = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }, box = (a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); };
  const out = [new Float32Array(N * N), new Float32Array(N * N)];
  /** Lay a shape on: a crisp step at its edge, then a swell towards its middle. */
  const lay = async (f, m, step, swell, wide) => { await breathe(4); const soft = blur(m, .007), a = blur(m, wide), b = blur(m, wide * .4); for (let i = 0; i < f.length; i++) f[i] += soft[i] * step + m[i] * swell * (Math.max(0, a[i] - .30) * .9 + Math.max(0, b[i] - .4) * .5); };
  const cut = async (f, m, k, wide = .006) => { await breathe(4); const s = blur(m, wide); for (let i = 0; i < f.length; i++) f[i] += s[i] * k; };

  // a person: nobody in particular, looking to the right
  const head = [[.19, -.70], [.16, -.56], [.12, -.47], [.16, -.405], [.27, -.415], [.355, -.40], [.385, -.335], [.35, -.275], [.392, -.235], [.375, -.195], [.352, -.175], [.392, -.140], [.385, -.095], [.352, -.055], [.425, -.030], [.482, .005], [.455, .060], [.395, .130], [.352, .205], [.375, .265], [.380, .340], [.345, .450], [.255, .555], [.10, .625], [-.08, .635], [-.26, .575], [-.385, .455], [-.435, .295], [-.420, .130], [-.355, -.010], [-.300, -.130], [-.290, -.270], [-.330, -.420], [-.440, -.560], [-.590, -.660], [-.42, -.735], [-.10, -.775], [.10, -.755]];
  const hair = [[.345, .440], [.255, .570], [.10, .655], [-.09, .668], [-.28, .605], [-.415, .475], [-.470, .300], [-.450, .130], [-.390, .00], [-.330, -.120], [-.285, -.175], [-.245, -.09], [-.215, .02], [-.150, .06], [-.130, .15], [-.03, .19], [.00, .30], [.10, .345], [.235, .385]];
  const P = out[0];
  await lay(P, mask(() => { curve(head); x.fill(); }), .42, .9, .20);
  await lay(P, mask(() => { curve(hair); x.fill(); }), .17, .34, .12);
  await cut(P, mask(() => { for (let i = 0; i < 15; i++) { const k = i / 14, a = []; for (let j = 0; j <= 16; j++) { const t = j / 16; a.push([lerp(.30 - .05 * k, lerp(-.40, -.22, k), t), lerp(.43 - .10 * k, lerp(.10, -.12, k), t) + Math.sin(t * PI) * lerp(.36, .06, k)]); } line(a, .011); } }), -.17, .005);
  await cut(P, mask(() => { curve([[-.135, .135], [-.075, .165], [-.030, .125], [-.040, .050], [-.080, -.020], [-.115, -.055], [-.140, -.010]]); x.fill(); }), .24, .010); await cut(P, mask(() => { curve([[-.105, .105], [-.070, .120], [-.055, .090], [-.075, .030], [-.105, .010]]); x.fill(); }), -.28, .008);
  await cut(P, mask(() => { x.beginPath(); x.ellipse(.268, .150, .058, .030, -.12, 0, 7); x.fill(); }), -.22, .012); await cut(P, mask(() => { x.beginPath(); x.ellipse(.285, .145, .034, .020, -.1, 0, 7); x.fill(); }), .26, .006); await cut(P, mask(() => { line([[.200, .160], [.255, .190], [.325, .172]], .013); line([[.190, .238], [.265, .272], [.348, .240]], .022); }), .13, .006);
  await cut(P, mask(() => { line([[.385, -.172], [.320, -.178], [.272, -.190]], .012); line([[.395, .008], [.372, -.018], [.392, -.040]], .013); }), -.13, .009); await cut(P, mask(() => { line([[-.10, -.12], [-.02, -.27], [.14, -.385]], .05); line([[.325, .02], [.285, -.06]], .03); }), -.07, .026);
  await cut(P, mask(() => { line([[-.06, -.32], [.0, -.46], [.02, -.60]], .030); line([[-.20, -.30], [-.10, -.48], [-.06, -.62]], .022); }), .08, .02);

  // a machine: a plain box of a head on a jointed neck, one lens, a grille
  const M = out[1];
  await lay(M, mask(() => { box(-.36, -.22, .74, .76, .17); box(-.24, -.40, .56, .26, .08); }), .46, .55, .20);
  await lay(M, mask(() => { for (let i = 0; i < 4; i++) box(-.17 - i * .012, -.485 - i * .073, .36 + i * .024, .054, .025); curve([[-.52, -.76], [-.36, -.68], [.38, -.68], [.52, -.76], [.10, -.80], [-.10, -.80]]); x.fill(); }), .40, .40, .06);
  await cut(M, mask(() => { box(-.05, -.03, .48, .44, .12); }), -.17, .010); await lay(M, mask(() => dot(.19, .19, .175)), .26, .10, .08); await cut(M, mask(() => dot(.19, .19, .135)), -.30, .008); await lay(M, mask(() => dot(.19, .19, .108)), .12, .85, .07); await cut(M, mask(() => dot(.232, .232, .022)), .10, .008);
  await cut(M, mask(() => { for (let i = 0; i < 5; i++) box(-.13 + i * .085, -.345, .043, .165, .02); }), -.36, .006);
  await lay(M, mask(() => dot(-.235, .16, .105)), .24, .25, .06); await cut(M, mask(() => { x.lineWidth = .014; x.beginPath(); x.arc(-.235, .16, .068, 0, 7); x.stroke(); }), -.20, .005); await cut(M, mask(() => { box(-.263, .20, .052, .52, .02); dot(-.237, .735, .046); }), .34, .008);
  await cut(M, mask(() => { line([[-.34, .43], [.36, .43]], .012); line([[-.10, .54], [-.10, .43]], .012); line([[-.34, -.10], [-.10, -.10], [-.10, -.03]], .012); }), -.20, .005); await cut(M, mask(() => { for (const [a, b] of [[-.30, .485], [.31, .485], [-.30, -.16], [.32, -.12], [.02, .485], [-.18, -.36], [.26, -.36]]) dot(a, b, .017); }), .20, .005);

  // both: a raised rim, a ring of beads, then forty years of pockets
  const rim = mask(() => { x.lineWidth = .080; x.beginPath(); x.arc(0, 0, .955, 0, 7); x.stroke(); }), beads = mask(() => { for (let i = 0; i < 88; i++) dot(Math.cos(i * PI / 44) * .868, Math.sin(i * PI / 44) * .868, .0135); });
  for (const f of out) { await lay(f, rim, .52, .16, .03); await lay(f, beads, .16, .8, .012); }
  const wear = mask(() => { for (let i = 0; i < 90; i++) { x.globalAlpha = .15 + R() * .5; const a = R() * 7, d = Math.sqrt(R()) * .95, t = R() * 7, l = .02 + R() ** 4 * .42; line([[d * Math.cos(a), d * Math.sin(a)], [d * Math.cos(a) + l * Math.cos(t), d * Math.sin(a) + l * Math.sin(t)]], .0016 + R() * .0022); } x.globalAlpha = 1; }), dents = mask(() => { for (let i = 0; i < 26; i++) { x.globalAlpha = .2 + R() * .6; const a = R() * 7, d = .2 + R() * .78; x.beginPath(); x.ellipse(d * Math.cos(a), d * Math.sin(a), .006 + R() * .016, .004 + R() * .008, a, 0, 7); x.fill(); } x.globalAlpha = 1; });
  const px = new Uint16Array(N * N * 4), H = THREE.DataUtils.toHalfFloat;
  for (let k = 0; k < 2; k++) {
    const f = out[k], w = k ? wear.slice().reverse() : wear, d = k ? dents.slice().reverse() : dents; await breathe(4); const db = blur(d, .006);
    for (let i = 0; i < f.length; i++) { const v = f[i]; f[i] = v > .86 ? .86 + (v - .86) * .35 : v; f[i] -= w[i] * .020 + db[i] * .09; }                 // the high places are rubbed flat
    await breathe(4); const low = blur(f, .045); for (let i = 0; i < f.length; i++) { px[i * 4 + k] = H(f[i]); px[i * 4 + 2 + k] = H(f[i] - low[i]); }
  }
  const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat, THREE.HalfFloatType); t.flipY = false; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

/** What a coin would reflect at one spot in a room, taken once. */
export function surroundings(ctx, scene, at, lights = [], px = ctx.phone ? 512 : 1024) {
  const { app, dot, kit } = ctx, r = app.renderer, rt = new THREE.WebGLCubeRenderTarget(px, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(.05, 400, rt);
  cam.children.forEach(c => c.layers.enable(1)); cam.position.copy(at); const cards = new THREE.Group(), L = [at.x, at.y, at.z]; for (const [w, h, c, k, x, y, z] of lights) cards.add(kit.card(w, h, c, k, [L[0] + x, L[1] + y, L[2] + z], L)); scene.add(cards); cards.updateMatrixWorld(true); const vis = dot.mesh.visible, old = r.getRenderTarget(), sh = r.shadowMap.autoUpdate; dot.mesh.visible = false; for (const m of kit.mirrors) m.visible = false; r.shadowMap.autoUpdate = false; cam.updateMatrixWorld(); cam.update(r, scene); r.shadowMap.autoUpdate = sh; for (const m of kit.mirrors) m.visible = true; dot.mesh.visible = vis; r.setRenderTarget(old); scene.remove(cards); cards.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); return rt;
}

/** R: radius in metres. H: half the thickness. y is the axis: the person is on top, the machine underneath. */
export async function makeCoin(ctx, R, H) {
  const tex = await strike(ctx.phone ? 512 : 1024), rings = []; for (let i = 0; i <= 22; i++) rings.push(i / 22 * PI / 2, Math.acos(Math.min(1, Math.pow(i / 22, 7)))); rings.sort((a, b) => a - b); const phi = [...rings.map(v => -v).reverse(), ...rings], A = 112, prm = [], idx = [];
  for (const p of phi) for (let j = 0; j <= A; j++) prm.push(p, j / A * 2 * PI, 0); for (let i = 0; i < phi.length - 1; i++) for (let j = 0; j < A; j++) { const a = i * (A + 1) + j, b = a + A + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(prm, 3)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R * 1.3);
  const D = ctx.dot.u, u = { uEnv: D.uEnv, uEye: D.uEye, uTint: D.uTint, uA: { value: null }, uB: { value: null }, uAB: { value: 0 }, uStill: { value: 0 }, uMap: { value: tex }, uR: { value: R }, uH: { value: H }, uP: { value: 14 }, uRel: { value: 1 }, uWob: { value: 0 }, uT: { value: 0 }, uRes: { value: 256 }, uLo: { value: ctx.phone ? .5 : 1.5 }, uK: { value: 1 } };
  const mat = new THREE.RawShaderMaterial({ uniforms: u, glslVersion: THREE.GLSL3, transparent: true,
    vertexShader: `precision highp float;in vec3 position;uniform mat4 projectionMatrix,viewMatrix,modelMatrix;uniform float uR,uH,uP,uWob,uT;out vec3 vL,vN,vW;
      void main(){float c=max(cos(position.x),0.),s=sin(position.x),e=2./uP,r=pow(max(c,1e-5),e),y=sign(s)*pow(max(abs(s),1e-5),e),a=position.y;if(c<1e-4)r=0.;
      float w=1.+uWob*(.10*sin(2.*a+uT*11.)+.05*sin(3.*a-uT*17.)),bend=uWob*.5*uR*r*r*sin(2.*a+uT*9.);vec3 p=vec3(cos(a)*r*uR*w,y*uH+bend,sin(a)*r*uR*w);
      vec3 n=vec3(cos(a)*pow(max(r,1e-5),uP-1.)/uR,sign(y)*pow(abs(y),uP-1.)/uH,sin(a)*pow(max(r,1e-5),uP-1.)/uR);vL=p;vN=normalize(n);vec4 q=modelMatrix*vec4(p,1.);vW=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
    fragmentShader: `precision highp float;in vec3 vL,vN,vW;out vec4 o;uniform samplerCube uEnv,uA,uB;uniform sampler2D uMap;uniform mat4 modelMatrix;uniform vec3 cameraPosition,uEye,uTint;uniform float uAB,uStill,uR,uRel,uRes,uK,uLo;
      vec3 env(vec3 r,float l){float m=max(uLo,l+uLo-.2);vec3 c=vec3(0.);if(uStill<.999)c+=textureLod(uEnv,r,l).rgb*(1.-uStill);if(uStill>.001)c+=mix(uAB<.999?textureLod(uA,r,m).rgb:vec3(0.),uAB>.001?textureLod(uB,r,m).rgb:vec3(0.),uAB)*uStill;return c/(1.+uStill*.75*max(c.r,max(c.g,c.b)));}
      void main(){vec3 n=normalize(vN);float top=step(0.,n.y),face=smoothstep(.55,.97,abs(n.y))*uRel,side=(1.-smoothstep(.2,.8,abs(n.y)))*uRel;vec2 q=vL.xz/uR;q.y*=mix(-1.,1.,top);vec2 uv=q*.5+.5;
        vec4 m=texture(uMap,uv);float px=max(length(dFdx(uv)),length(dFdy(uv))),e=max(.0011,px*.7);
        #define HT(d) mix(texture(uMap,uv+d).g,texture(uMap,uv+d).r,top)
        vec2 gr=vec2(HT(vec2(e,0.))-HT(vec2(-e,0.)),HT(vec2(0.,e))-HT(vec2(0.,-e)))/(2.*e);gr.y*=mix(-1.,1.,top);gr=clamp(gr*.030,-1.35,1.35);
        n=normalize(n-vec3(gr.x,0.,gr.y)*face);float a=atan(vL.z,vL.x),far=smoothstep(.004,.0008,length(fwidth(vL))/uR*.5),cut=cos(a*150.);n=normalize(n+vec3(-sin(a),0.,cos(a))*sin(a*150.)*.75*side*far);
        float hollow=mix(m.a,m.b,top),dirt=mix(1.,.16+.84*smoothstep(-.115,.035,hollow),face)*mix(1.,.55+.45*smoothstep(-.8,.5,cut),side*far);
        vec3 wn=normalize(mat3(modelMatrix)*n),wd=normalize(vW-cameraPosition);if(dot(wn,wd)>0.)wn=normalize(wn-wd*dot(wn,wd)*1.02);vec3 r=reflect(wd,wn);float f=pow(1.-clamp(dot(wn,-wd),0.,1.),5.);
        vec3 rx=dFdx(r),ry=dFdy(r);float gg=max(dot(rx,rx),dot(ry,ry)),bl=clamp(.5*log2(gg*uRes*uRes*.25+1e-6),0.,3.2);
        vec3 c=env(r,max(bl,.30*uRel))*mix(uTint,vec3(1.),f)*.95+env(wn,6.)*.16*uTint;c*=mix(vec3(1.),vec3(.96,.93,.88),face);c*=dirt;
        float ee=dot(r,uEye),s=max(.0008,(abs(dFdx(ee))+abs(dFdy(ee)))*.6);c+=(vec3(1.,.985,.96)*26.*min(1.,.0022/s)*smoothstep(.9976-s,.9976+s,ee)*mix(1.,.35,uRel)+vec3(.9,.95,1.)*mix(.45,.16,uRel)*smoothstep(.90,1.,ee))*dirt;
        o=vec4(clamp(c*uK,vec3(0.),vec3(50.)),1.);}` });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'coin'; mesh.layers.set(2); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = false; ctx.camera.layers.enable(2); mesh.u = u;
  const gm = new THREE.RawShaderMaterial({ uniforms: { ...u, uK: { value: .2 } }, glslVersion: THREE.GLSL3, transparent: true, vertexShader: mat.vertexShader, fragmentShader: mat.fragmentShader }); gm.blending = THREE.AdditiveBlending; gm.depthTest = false; gm.depthWrite = false; gm.fragmentShader = gm.fragmentShader.replace('vec3(50.)),1.)', 'vec3(3.)),1.)');
  const ghost = new THREE.Mesh(g, gm); ghost.layers.set(2); ghost.frustumCulled = false; ghost.matrixAutoUpdate = false; ghost.renderOrder = 2; mesh.renderOrder = 4; mesh.ghost = ghost;
  mesh.dispose = () => { gm.dispose(); g.dispose(); mat.dispose(); tex.dispose(); }; return mesh;
}
