// Runs the show: one renderer, one Dot, one room at a time, and the journeys between them.
import * as THREE from 'three';
import { PLAN, at } from '../plan.js';
import { Dot } from './dot.js'; import { Kit } from './kit.js'; import { Post } from './post.js'; import { Audio } from './audio.js'; import { UI } from './ui.js'; import { compile, rehearse } from './rehearse.js'; import { CUTS } from '../ways/cuts.js';
import { clamp, damp, ease, lerp } from './maths.js'; import { breathe } from './breathe.js'; import { dried } from './signs.js';

const Q = new URLSearchParams(location.search), small = Math.min(innerWidth, innerHeight) < 560;
const wait = s => new Promise(r => setTimeout(r, s * 1000));
export class App {
  constructor(canvas) {
    const level = Q.get('q') || (small ? 'low' : 'high'); this.quality = { low: { level, pixels: 1.25, msaa: 0, mirror: .3, env: 96, shadow: 0 }, mid: { level, pixels: 1.25, msaa: 2, mirror: .4, env: 128, shadow: 1024 }, high: { level, pixels: 1.6, msaa: 4, mirror: .5, env: 256, shadow: 2048 } }[level];
    this.calm = Q.has('calm') || matchMedia('(prefers-reduced-motion: reduce)').matches; this.phone = small;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); this.renderer.toneMapping = THREE.NoToneMapping; this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.shadowMap.enabled = !!this.quality.shadow; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; this.renderer.info.autoReset = false; this.renderer.debug.checkShaderErrors = (Q.has('at') || Q.has('way')) && !Q.has('live');
    this.camera = new THREE.PerspectiveCamera(42, 1, .02, 9000); this.kit = new Kit(this.renderer, this.quality); this.dot = new Dot(); this.dot.calm = this.calm; this.audio = new Audio(); this.pointer = new THREE.Vector2(); this.sway = new THREE.Vector2(); this.t = 0; this.places = new Map(); this.i = -1; this.mode = 'boot'; this.flood = 0; this.log = [];
    this.ctx = { THREE, app: this, kit: this.kit, dot: this.dot, audio: this.audio, camera: this.camera, quality: this.quality, calm: this.calm, phone: this.phone, pointer: this.pointer, rc: new THREE.Raycaster() };
    const rt = this.rt = new THREE.WebGLCubeRenderTarget(this.quality.env, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cube = new THREE.CubeCamera(.05, 6000, rt); this.cube.children.forEach(c => c.layers.enable(1)); this.dot.u.uEnv.value = rt.texture; this.dot.u.uRes.value = this.quality.env; this.face = 0;
    this.post = new Post(this.renderer, this.quality); this.post.u.uEnv.value = rt.texture; this.ui = new UI(this); addEventListener('resize', () => this.size()); this.size();
    for (const k of ['pointermove', 'pointerdown', 'pointerup']) addEventListener(k, e => this.pointer.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), true); canvas.addEventListener('click', () => this.click());
  }
  size() { const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio, this.quality.pixels); this.renderer.setPixelRatio(r); this.renderer.setSize(w, h, false); this.post.size(w, h, r); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  /** Build a room once and keep it. Rooms far from here are thrown away to save memory. */
  async place(i) { const p = PLAN[i]; if (!p) return null; if (!this.places.has(p.id)) this.places.set(p.id, (async () => { let m; try { m = await import(`../places/${p.file}.js`); } catch (e) { if (Q.has('at') || Q.has('way')) this.fail(e); m = await import('../places/_empty.js'); } const v = await m.default(this.ctx, p); await dried(); v.plan = p; v.scene ||= new THREE.Scene(); if (v.cards !== false) { const a = v.dot?.at || new THREE.Vector3(), s = Math.max(v.dot?.size ?? p.size, .2) * 4, o = [a.x, a.y + s * .1, a.z], g = new THREE.Group(), K = (w, h, c, k, x, y, z) => g.add(this.kit.card(w * s, h * s, c, k, [a.x + x * s, a.y + y * s, a.z + z * s], o)); K(.5, 1.5, '#dff2ff', 1.7, -1.5, 1.0, .9); K(.12, 1.7, p.colour, 3.2, 1.5, .8, .5); K(1.8, .22, '#bfe6f2', 1.3, 0, 1.9, -.3); K(1.5, .35, p.colour, .9, .2, .55, -1.9); g.name = 'cards'; v.scene.add(g); } return v; })()); return this.places.get(p.id); }
  /** Get the next room ready while you look at this one: its shaders first, then one texture at a time, so nothing stutters when you leave. */
  async warm(i) { const v = await this.place(i); if (v) return v.warm ||= this.ready(v); }
  async ready(v) {
    const r = this.renderer, tick = () => Promise.race([new Promise(requestAnimationFrame), wait(.1)]); let from = performance.now(), late = 0;
    try {
      const shaders = compile(this.ctx, v.scene);
      for (const t of this.textures(v)) {
        if (!t.image || t.isVideoTexture) continue; if (this.busy) { late ||= performance.now() + 900; if (performance.now() > late) break; }
        r.initTexture(t); if (!this.busy || performance.now() - from > 9) { await tick(); from = performance.now(); }
      }
      await shaders; await rehearse(this.ctx, v.scene);
    } catch (e) { console.warn('could not warm ' + v.plan.id, e); }
  }
  /** Make the journey out of this room while you are still looking at it, so that a press can start it on the very next frame.
   *  Whatever it puts into the two rooms stays hidden until then. `open` is when its first scene can be shown, `done` when all of it can. */
  prepare(i) {
    const A = this.now, j = { i, A, ok: new Set([A.scene]) }, dead = () => this.prep !== j; this.prep = j; let open; j.open = new Promise(r => open = r);
    j.done = (async () => {
      const [W, B] = await Promise.all([this.way(i), this.place(i + 1)]); if (!W || !B || dead()) return;
      const shaders = compile(this.ctx, B.scene), run = await this.build(W, A, B); j.run = run; if (dead()) return this.drop(j);
      // sets: the scenes it plays in. An entry can also be { scene, also, without, bring }: that scene as it is later in the film, with things shown, hidden or brought in. Lamps that come and go change every material.
      const later = (run.sets || []).filter(s => !s.isScene), sets = [...new Set([A.scene, ...(run.sets || []).map(s => s.isScene ? s : s.scene), B.scene])].map(scene => [{ scene, plain: true }, ...later.filter(l => l.scene === scene)]);
      const held = s => run.held.filter(g => g.parent === s), lamps = s => { let n = 0; held(s).forEach(g => g.traverse(o => { n += !!o.isLight; })); return n; };
      const how = q => { const s = q.scene, h = held(s), room = s === A.scene || s === B.scene; return [[...h, ...(q.also || [])], (q.without || []).filter(Boolean), q.bring || (q.plain && room && !lamps(s) ? h : [s])]; };
      const all = sets.map(L => Promise.all(L.map(q => { const [on, off, roots] = how(q); return compile(this.ctx, q.scene, on, off, roots); }))); all.push(shaders);
      for (const [k, L] of sets.entries()) {      // first things first: what the film shows first is ready first
        const s = L[0].scene; await all[k]; if (s === B.scene) { await shaders; await this.warm(i + 1); } if (dead()) return this.drop(j);
        for (const t of this.textures({ scene: s })) if (t.image && !t.isVideoTexture) { this.renderer.initTexture(t); await breathe(4); }
        for (const q of L) { const [on, off, roots] = how(q); await rehearse(this.ctx, s, on, off, Infinity, roots); if (dead()) return this.drop(j); }
        j.ok.add(s); if (!k) open();
      }
      j.ready = true;
      // One further: with that room built, even pressing Next the moment you arrive hardly waits. Not on a phone, where memory is short.
      if (Math.min(innerWidth, innerHeight) > 600) wait(1.2).then(() => { if (!dead() && !j.gone && this.mode === 'stay' && this.i === i) this.place(i + 2); });
    })().catch(e => this.fail(e)).finally(open);
    return j;
  }
  async build(W, A, B) {
    const add = THREE.Object3D.prototype.add, dot = this.dot.mesh, app = this, held = [...new Set([A.scene, B.scene])].map(scene => { const g = new THREE.Group(); g.name = 'soon'; g.visible = false; add.call(scene, g); scene.add = function (...o) { for (const x of o) add.call(x === dot || app.stepping ? this : g, x); return this; }; return g; });
    let run; try { run = await W(this.ctx, A, B); await dried(); } finally { delete A.scene.add; delete B.scene.add; }
    run.A = A; run.B = B; run.held = held; run.show = () => { for (const g of held) { const s = g.parent; if (!s) continue; for (const o of [...g.children]) add.call(s, o); g.removeFromParent(); } held.length = 0; }; return run;
  }
  /** A journey that was made ready but not taken. */
  drop(j) { const r = j?.run; if (!r || r.gone) return; r.gone = true; r.show(); r.dispose?.(); }
  textures(v) { const S = new Set(); v.scene.traverse(o => { for (const m of [].concat(o.material || [])) for (const t of Object.values(m)) if (t?.isTexture && !t.isRenderTargetTexture && !t.isCubeTexture) S.add(t); }); return S; }
  async way(i) { const p = PLAN[i]; if (!p?.way) return null; try { return (await import(`../ways/${p.way}.js`)).default; } catch (e) { if (Q.has('way')) this.fail(e); return null; } }
  tidy() { for (const [id, v] of this.places) if (Math.abs(at(id) - this.i) > 1) { this.places.delete(id); v.then(p => { p.dispose?.(); p.scene.traverse(o => { if (o.name === 'mirror') { this.kit.mirrors.delete(o); o.dispose?.(); } if (o.geometry && !o.geometry.shared) o.geometry.dispose(); }); this.forget(p); }); } }
  /** Give back the memory of a room's pictures, except the ones a room we are keeping also uses. */
  async forget(p) { const keep = new Set(); for (const v of this.places.values()) for (const t of this.textures(await v)) keep.add(t); for (const t of this.textures(p)) if (!keep.has(t)) t.dispose(); }
  fail(e) { this.log.push(String(e?.stack || e)); console.error(e); }
  view(v, o) { const c = this.camera; c.position.copy(o.pos); c.up.set(0, 1, 0); c.lookAt(o.look); const f = this.phone || innerHeight > innerWidth ? o.phoneFov || Math.min(o.fov * 1.45, 80) : o.fov; if (c.fov !== f) { c.fov = f; c.updateProjectionMatrix(); } }
  /** Put Dot where this room keeps it. */
  settle(v, quick = 0) { const d = this.dot, s = v.dot || {}; d.position.copy(s.at || new THREE.Vector3()); d.rotation.set(0, s.turn || 0, 0); d.scale = s.size ?? v.plan.size; d.floor = s.floor ?? 0; d.glow = v.plan.id === 'roof' ? 0 : .12; d.ripple = .15; d.visible = s.hidden !== true; d.look(s.look || null); if (d.shape !== (s.shape || 'drop')) d.to(s.shape || 'drop', quick); }
  async start() {
    const film = Q.get('way') === 'opening', w = film ? null : Q.get('way'), a = film ? null : Q.get('at') || location.hash.slice(1), i = Math.max(at(w || a), 0); this.frozen = Q.has('u') ? +Q.get('u') : null; this.last = performance.now();
    if (w && Q.has('ahead')) { await this.arrive(i); const j = this.prepare(i); await j.done; for (let k = 0; k < 60; k++) this.step(1 / 30); await this.go(PLAN[i + 1].id); }      // the way a visitor really gets it: made while they read, then Next
    else if (w) { const [A, B, W] = await Promise.all([this.place(i), this.place(i + 1), this.way(i)]); this.i = i; if (!W) return this.fail('no journey called ' + PLAN[i].way); this.settle(A); this.run = await this.build(W, A, B); this.run.show(); this.u = 0; this.mode = 'way'; }
    else { this.making = true; await this.arrive(i); if (film || !a && !Q.has('at') && !this.calm) { try { const o = (await import('../ways/opening.js')).default, A = this.now; this.run = await o(this.ctx, null, A); this.run.B = A; this.u = 0; this.mode = 'way'; this.ui.leave(); document.body.classList.add('film'); } catch (e) { this.fail(e); } } this.making = false; }
    if (Q.has('t')) { const T = +Q.get('t'); for (let k = 0; k < T * 30; k++) this.step(1 / 30); this.hold = !Q.has('u'); }
    if (this.drawing || this.now) { const p = this.post, b = p.blur; p.blur = 1; p.render(this.drawing || this.now.scene, this.camera, 0); p.blur = b; }
    this.renderer.setAnimationLoop(() => this.frame()); window.__ready = true;
  }
  async arrive(i) { const v = await this.place(i); this.i = i; this.now = v; this.mode = 'stay'; document.body.classList.remove('film'); this.settle(v, 0); v.enter?.(); this.fresh = true; this.ui.arrive(v.plan, v); this.audio.size = i / PLAN.length; this.audio.bed(v.bed || 'city'); if (!Q.has('at')) history.replaceState(null, '', i ? '#' + v.plan.id : location.pathname + location.search); this.tidy(); if (!this.calm && PLAN[i].way) wait(.25).then(async () => { while (this.making) await wait(.1); if (this.i === i && this.prep?.i !== i && !(this.mode === 'way' && this.run?.A === v)) this.prepare(i); }); }
  next() { return this.mode === 'way' ? this.hurry() : this.i < PLAN.length - 1 ? this.go(PLAN[this.i + 1].id) : null; }
  back() { return this.mode === 'way' ? this.hurry() : this.i > 0 ? this.go(PLAN[this.i - 1].id) : null; }
  /** A second, deliberate press while a journey plays: it picks up speed, gently. A held key or the tail of a swipe is not one. */
  hurry() { const r = this.run; if (r && this.mode === 'way' && this.u * r.seconds > .9) r.hurried = true; }
  async go(id) {
    const i = at(id); if (i < 0 || this.busy || (i === this.i && this.mode === 'stay')) return; if (this.mode === 'way') { this.queued = id; return this.hurry(); }
    this.busy = true; this.pressed = performance.now(); const on = i === this.i + 1 && !this.calm && PLAN[this.i].way; if (on) this.lean = { t: 0, a: 0, k: 0 }; else this.floodTo = 1;      // the answer to the press, on the very next frame
    if (this.demoOpen) await this.closeDemo(); this.ui.leave(); this.now?.leave?.();
    try {
      if (on) {
        const j = this.prep?.i === this.i ? this.prep : this.prepare(this.i); if (!j.ready) { this.dot.jiggle(.8); this.audio.play('stretch', { k: .5 }); await j.open; }
        const run = j.run; if (!run) throw new Error('no journey out of ' + PLAN[this.i].id); this.prep = null; j.gone = true; run.show(); run.ok = j.ready ? null : j.ok; run.cuts = CUTS[PLAN[this.i].way]; this.keep(j); this.run = run; this.u = 0; this.mode = 'way';
      } else { this.drop(this.prep); this.prep = null; await this.cut(i); }
    } catch (e) { this.fail(e); this.lean = null; await this.cut(i); } this.busy = false;
  }
  /** Carry on getting the later scenes ready while the first one plays. */
  keep(j) { this.prep = j; j.done.then(() => { if (this.prep === j) this.prep = null; if (j.run) j.run.ok = null; }); }
  /** How fast time runs. If the next scene is not ready, the film slows down as it gets there instead of stopping dead. */
  pace(r) { let k = 1; if (r.ok && r.cuts) { const sets = [...new Set([r.A.scene, ...(r.sets || []).map(s => s.isScene ? s : s.scene).filter(s => s !== r.B.scene), r.B.scene])], n = r.cuts.findIndex(c => c > this.u); if (n >= 0 && !r.ok.has(sets[Math.min(n + 1, sets.length - 1)])) k = clamp((r.cuts[n] - this.u) * r.seconds / .8, .02, 1); } return r.rate = damp(r.rate ?? 1, r.hurried ? Math.max(k * 2.6, k) : k, k < (r.rate ?? 1) ? 14 : 5, this.dt || 1 / 60); }
  /** The short way: Dot slips into a reflection and steps out where you asked. */
  async cut(i) { this.floodTo = 1; await wait(this.calm ? .25 : .55); await Promise.race([this.warm(i), wait(6)]); await this.arrive(i); this.dot.jiggle(1.2); this.floodTo = 0; }
  async openDemo() { const d = this.now?.demo; if (!d || this.demoOpen || this.mode !== 'stay') return; this.demoOpen = true; document.body.classList.add('demo'); this.zoom = 0; await d.start?.(document.querySelector('#stage')); }
  async closeDemo() { if (!this.demoOpen) return; this.demoOpen = false; document.body.classList.remove('demo'); await this.now?.demo?.stop?.(); document.querySelector('#stage').replaceChildren(); }
  hit(objects) { this.ctx.rc.layers.mask = this.camera.layers.mask; this.ctx.rc.setFromCamera(this.pointer, this.camera); return this.ctx.rc.intersectObjects([].concat(objects), true)[0] || null; }
  click() { if (this.mode !== 'stay' || this.demoOpen) return; const v = this.now; if (v.demo?.object && this.hit(v.demo.object)) return this.openDemo(); const p = this.dot.position.clone(); p.y += this.dot.scale * .5; p.project(this.camera); if (Math.hypot((p.x - this.pointer.x) * this.camera.aspect, p.y - this.pointer.y) < .16) { this.dot.jiggle(1.6); this.audio.note(Math.random() * 5 | 0); } v.click?.(); }
  reflect(scene) { // one side of Dot's surroundings per frame, all six when the place changes
    const n = this.fresh || this.scene !== scene ? 6 : 1, d = this.dot.mesh, r = this.renderer, vis = d.visible, C = this.cube; d.visible = false; for (const m of this.kit.mirrors) m.visible = false; C.position.copy(d.position); C.position.y += this.dot.scale * .5; if (C.coordinateSystem !== r.coordinateSystem) { C.coordinateSystem = r.coordinateSystem; C.updateCoordinateSystem(); } C.updateMatrixWorld(); const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; for (let k = 0; k < n; k++) { this.face = (this.face + 1) % 6; r.setRenderTarget(this.rt, this.face); r.clear(); r.render(scene, C.children[this.face]); } r.shadowMap.autoUpdate = sh; r.setRenderTarget(null); d.visible = vis; for (const m of this.kit.mirrors) m.visible = true; this.fresh = false; this.scene = scene;
  }
  /** The lens leans in towards Dot from the moment you press until the journey's own movement takes over. */
  leanIn(dt, scene) {
    const l = this.lean; if (!l) return; l.t += dt; const off = this.mode === 'way'; if (off) l.off = (l.off || 0) + dt; l.a = damp(l.a, off && l.off > .12 ? 0 : 1 - Math.exp(-1.5 * l.t - .25), off ? 5 : 3, dt); l.k = damp(l.k, l.a, 9, dt);
    if (off && (scene !== this.run?.A?.scene || l.k < .002) || this.mode === 'land') { this.lean = null; return; }
    const c = this.camera, p = this._n ||= new THREE.Vector3(), q = this._q ||= new THREE.Quaternion(); p.copy(this.dot.position); p.y += this.dot.scale * .45; q.copy(c.quaternion); c.lookAt(p); q.slerp(c.quaternion, .30 * l.k); c.position.lerp(p, .20 * l.k); c.quaternion.copy(q);
  }
  step(dt) { this.stepping = true; try { this.advance(dt); } finally { this.stepping = false; } }
  advance(dt) {
    this.t += dt; const t = this.t, d = this.dot; this.sway.x = damp(this.sway.x, this.pointer.x, 3, dt); this.sway.y = damp(this.sway.y, this.pointer.y, 3, dt); let scene = this.now?.scene;
    if (this.mode === 'stay') {
      const v = this.now, z = this.zoom = damp(this.zoom || 0, this.demoOpen && v.demo?.focus ? 1 : 0, 4, dt), a = v.camera, k = ease(clamp(z)), f = v.demo?.focus || a, sw = (a.sway ?? .06) * a.pos.distanceTo(a.look) * (1 - k); v.update?.(t, dt); const P = this._p ||= new THREE.Vector3(), L = this._l ||= new THREE.Vector3(); P.lerpVectors(a.pos, f.pos, k); L.lerpVectors(a.look, f.look, k); P.x += this.sway.x * sw; P.y += this.sway.y * sw * .5; this.view(v, { pos: P, look: L, fov: lerp(a.fov, f.fov, k), phoneFov: a.phoneFov && lerp(a.phoneFov, f.phoneFov || f.fov * 1.3, k) }); if (!v.dot?.look && !v.dot?.busy) d.look(this._look ||= new THREE.Vector3()) && this._look.set(this.pointer.x, this.pointer.y, .5).unproject(this.camera); v.demo?.update?.(t, dt);
    } else if (this.mode === 'way') {
      const r = this.run; this.dt = dt; this.u = this.frozen ?? Math.min(1, this.u + dt / r.seconds * this.pace(r)); const o = r.update(this.u, dt, t) || {}; scene = o.scene || (this.u < .5 ? r.A : r.B)?.scene;
      if (this.u >= 1 && this.frozen == null) { r.dispose?.(); this.run = null; const q = this.queued; this.queued = null; this.arrive(r.B.plan.id === 'roof' && !r.A ? 0 : at(r.B.plan.id)).then(() => q && this.go(q)); this.mode = 'land'; }
    }
    this.leanIn(dt, scene);
    if (this.floodTo != null) this.flood = damp(this.flood, this.floodTo, 9, dt); d.update(dt, t, this.camera, scene); if (d.mesh.parent !== scene && scene) scene.add(d.mesh); this.drawing = scene; this.post.track(this.camera, scene, dt, this.mode === 'way' && !this.calm ? this.run?.blur || 0 : 0);
  }
  frame() {
    const n = performance.now(), dt = Math.min((n - this.last) / 1000, .05); this.last = n; this.ms = damp(this.ms || 16, dt * 1000, 2, dt); if (!this.hold) this.step(dt); const s = this.drawing; if (!s) return; const u = this.post.u; u.uFlood.value = this.mode === 'way' && this.run?.flood != null ? this.run.flood : this.flood < .004 ? 0 : this.flood; const p = (this._f ||= new THREE.Vector3()).copy(this.dot.position).project(this.camera); u.uAt.value.set(clamp(p.x * .5 + .5, .1, .9), clamp(p.y * .5 + .5, .1, .9)); const L = this.mode === 'way' ? this.run : this.now; u.uEv.value = L?.exposure ?? 1.7; u.uWhite.value = L?.white ?? 0; u.uBlack.value = L?.black ?? 0; this.post.bloom.strength = L?.bloom ?? .28;
    for (const m of this.kit.mirrors) if (m.material.uniforms.uT) m.material.uniforms.uT.value = this.t; this.renderer.info.reset(); u.uGrain.value = this.calm || this.now?.plan.id === 'eeg' ? 0 : 1; if (this.dot.visible || u.uFlood.value > .001) this.reflect(s); this.post.render(s, this.camera, this.t); this.frames = (this.frames || 0) + 1; }
}
