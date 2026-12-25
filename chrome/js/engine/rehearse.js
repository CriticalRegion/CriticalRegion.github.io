import * as T from 'three';

/** Draw everything a scene will ever show once, tiny and out of sight, a little at a time. A graphics driver only really
 *  finishes a shader when it is first drawn, and finishing one in the middle of a film stops the film.
 *  `also` are things hidden now but shown (with their lights) once the film starts, `without` the other way round:
 *  the number of lights has to be exactly the film's, or none of the work counts.
 *  `until` is the moment to stop waiting, once the visitor has pressed Next. */
export async function rehearse({ app, kit, dot }, scene, also = [], without = [], until = Infinity) {
  const r = app.renderer, eye = new T.PerspectiveCamera(60, 1, .05, 300), seen = new Set(), acts = [];
  const films = [...new Set([app.quality?.msaa || 0, 0])].map(samples => new T.WebGLRenderTarget(16, 16, { type: T.HalfFloatType, samples }));
  eye.layers.set(30); eye.position.set(0, 2, 8);
  scene.traverse(o => {
    if (!o.material || o === dot.mesh) return;
    const key = [].concat(o.material).map(m => m.uuid).join() + o.geometry?.uuid + !!o.isInstancedMesh + !!o.receiveShadow;
    if (!seen.has(key)) { seen.add(key); acts.push(o); }
  });
  acts.sort((a, b) => kit.mirrors.has(a) - kit.mirrors.has(b));                 // water last: it draws the whole room again
  let late = 0;
  try {
    for (let i = 0; i < acts.length;) {
      if (app.busy) { late ||= Math.min(until, performance.now() + 1600); if (performance.now() > late) break; }      // asked to leave: a small stutter beats a long wait
      const from = performance.now();
      while (i < acts.length && performance.now() - from < 7) {
        const o = acts[i++], undo = [], show = (x, on = true) => { const v = x.visible; undo.push(() => { x.visible = v; }); x.visible = on; };
        if (!o.parent) continue;
        for (let x = o; x; x = x.parent) show(x);
        also.forEach(x => show(x)); if (!without.includes(o)) without.forEach(x => x && show(x, false));
        const lit = [o]; scene.traverse(x => { if (x.isLight) lit.push(x); });
        for (const x of lit) { const m = x.layers.mask; undo.push(() => { x.layers.mask = m; }); x.layers.enable(30); }
        const culled = o.frustumCulled, before = scene.onBeforeRender, auto = r.shadowMap.autoUpdate, was = r.getRenderTarget();
        o.frustumCulled = false; scene.onBeforeRender = () => {}; r.shadowMap.autoUpdate = false;
        const began = performance.now();
        try { for (const f of films) { r.setRenderTarget(f); r.render(scene, eye); } }
        finally { r.setRenderTarget(was); r.shadowMap.autoUpdate = auto; scene.onBeforeRender = before; o.frustumCulled = culled; undo.reverse().forEach(f => f()); }
        app.slow?.push([o.name || o.material.name || o.type, Math.round(performance.now() - began)]);
      }
      // gently while someone is reading; briskly once they have asked to leave
      await new Promise(done => setTimeout(done, app.busy ? 0 : 90));
    }
  } catch (e) { console.debug('rehearsal', e); }
  for (const f of films) f.dispose();
}
