import * as T from 'three';
import { breathe } from './breathe.js';

const parts = m => [].concat(m || []);
/** Hold `on` visible (and `off` hidden) for as long as f takes, then put everything back. */
function showing(on, off, f) { const was = [...on, ...off].map(o => [o, o.visible]); on.forEach(o => o.visible = true); off.forEach(o => o.visible = false); try { return f(); } finally { was.forEach(([o, v]) => o.visible = v); } }

/** Who looks at a scene: the lens, and Dot, whose reflections (like the water's) leave out a few lamps. A different number of lamps is a different shader, so both have to be ready. */
function eyes(app, scene, on, off) {
  const masks = [app.camera.layers.mask | 1, app.cube.children[0].layers.mask], lamps = [];
  showing(on, off, () => scene.traverseVisible(o => { if (o.isLight) lamps.push(o); }));
  const sees = masks.map(m => lamps.map(o => +!!(o.layers.mask & m)).join('')); return { masks, same: sees[0] === sees[1] };
}

/** Have the graphics driver compile everything in a scene, side by side and without stopping the picture. Resolves when it is all done.
 *  `also` are things hidden now but shown (with their lights) once the film starts, `without` the other way round:
 *  the number of lights has to be exactly the film's, or none of the work counts. `roots`: only these things. */
export async function compile({ app, dot }, scene, also = [], without = [], roots = [scene]) {
  const r = app.renderer, seen = new Set(), todo = [], made = new Set();
  for (const root of roots) root.traverse(o => { if (!o.material || o === dot.mesh) return; const key = parts(o.material).map(m => m.uuid).join() + !!o.isInstancedMesh + !!o.isSkinnedMesh + !!o.receiveShadow + !!o.geometry?.attributes.color + !!o.instanceColor; if (!seen.has(key)) { seen.add(key); todo.push(o); } });
  const { masks, same } = eyes(app, scene, also, without), eye = new T.PerspectiveCamera();
  for (const o of todo) for (const mask of same ? masks.slice(0, 1) : masks) {
    eye.layers.mask = mask;
    showing(also, without, () => { const kids = o.children; o.children = []; try { r.compile(o, eye, scene).forEach(m => { const p = r.properties.get(m).currentProgram; if (p) made.add(p); }); } finally { o.children = kids; } });      // without its children: they have a turn of their own
    await breathe(app.busy ? 9 : 5);
  }
  for (const p of made) while (!p.isReady()) await new Promise(done => setTimeout(done, 12));      // ask about one at a time: asking is not free
}

/** Draw everything a scene will ever show once, tiny and out of sight, a little at a time. A graphics driver only really
 *  finishes a shader when it is first drawn, and finishing one in the middle of a film stops the film. Compile first.
 *  `until` is the moment to stop waiting, once the visitor has pressed Next. */
export async function rehearse({ app, kit, dot }, scene, also = [], without = [], until = Infinity, roots = [scene]) {
  const r = app.renderer, eye = new T.PerspectiveCamera(60, 1, .05, 300), seen = new Set(), acts = [];
  const { masks, same } = eyes(app, scene, also, without), films = [app.quality?.msaa || 0, 0].filter((n, i) => !i || n || !same).map(samples => new T.WebGLRenderTarget(16, 16, { type: T.HalfFloatType, samples }));      // the lens has smooth edges, Dot's reflection does not
  eye.layers.set(30); eye.position.set(0, 2, 8);
  for (const root of roots) root.traverse(o => {
    if (!o.material || o === dot.mesh) return;
    const key = parts(o.material).map(m => m.uuid).join() + o.geometry?.uuid + !!o.isInstancedMesh + !!o.receiveShadow;
    if (!seen.has(key)) { seen.add(key); acts.push(o); }
  });
  acts.sort((a, b) => kit.mirrors.has(a) - kit.mirrors.has(b));                 // water last: it draws the whole room again
  let late = 0;
  try {
    for (let i = 0; i < acts.length;) {
      if (app.busy) { late ||= Math.min(until, performance.now() + 1600); if (performance.now() > late) break; }      // asked to leave: a small stutter beats a long wait
      const from = performance.now();
      while (i < acts.length && performance.now() - from < 7) {
        const o = acts[i++], undo = [], root = roots.find(q => { for (let x = o; x; x = x.parent) if (x === q) return true; }), show = (x, on = true) => { const v = x.visible; undo.push(() => { x.visible = v; }); x.visible = on; };
        if (root && root !== scene) { let top = root; while (top.parent) top = top.parent; if (top !== scene) { const from = root.parent; T.Object3D.prototype.add.call(scene, root); undo.push(() => from ? T.Object3D.prototype.add.call(from, root) : root.removeFromParent()); } }      // something the film brings in later
        if (!o.parent) continue;
        for (let x = o; x; x = x.parent) show(x);
        also.forEach(x => show(x)); if (!without.includes(o)) without.forEach(x => x && show(x, false));
        const lit = []; scene.traverse(x => { if (x.isLight && x !== o) lit.push([x, x.layers.mask]); }); const own = o.layers.mask; undo.push(() => { o.layers.mask = own; lit.forEach(([x, m]) => { x.layers.mask = m; }); }); o.layers.enable(30);
        const culled = o.frustumCulled, before = scene.onBeforeRender, auto = r.shadowMap.autoUpdate, was = r.getRenderTarget();
        o.frustumCulled = false; scene.onBeforeRender = () => {}; r.shadowMap.autoUpdate = false;
        const began = performance.now();
        try { films.forEach((f, k) => { for (const [x, m] of lit) x.layers.mask = m & masks[k] ? m | 1 << 30 : m; r.setRenderTarget(f); r.render(scene, eye); }); }
        finally { r.setRenderTarget(was); r.shadowMap.autoUpdate = auto; scene.onBeforeRender = before; o.frustumCulled = culled; undo.reverse().forEach(f => f()); }
        app.slow?.push([o.name || o.material.name || o.type, Math.round(performance.now() - began)]);
      }
      // a frame of the picture between every few of these, always
      await new Promise(done => setTimeout(done, app.busy ? 0 : 24));
    }
    // once more for the shadows, which have shaders of their own: the whole scene as the lens sees it, without its water
    const lamps = []; scene.traverse(x => { if (x.isLight && x.castShadow && x.shadow) lamps.push([x.shadow, x.shadow.needsUpdate]); });
    if (lamps.length && performance.now() < (late || Infinity)) {
      const wet = [...kit.mirrors], was = r.getRenderTarget(), before = scene.onBeforeRender, auto = r.shadowMap.autoUpdate; eye.layers.mask = masks[0]; scene.onBeforeRender = () => {}; r.shadowMap.autoUpdate = true; lamps.forEach(([l]) => { l.needsUpdate = true; });
      try { showing(also, [...without.filter(Boolean), ...wet], () => { r.setRenderTarget(films[0]); r.render(scene, eye); }); }
      finally { r.setRenderTarget(was); r.shadowMap.autoUpdate = auto; scene.onBeforeRender = before; lamps.forEach(([l, n]) => { l.needsUpdate = n || !l.autoUpdate; }); }
    }
  } catch (e) { console.debug('rehearsal', e); }
  for (const f of films) f.dispose();
}
