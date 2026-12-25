// Runs the show: one renderer, one Dot, one room at a time, and the journeys between them.
import * as THREE from 'three';
import { PLAN, at } from '../plan.js';
import { Dot } from './dot.js'; import { Kit } from './kit.js'; import { Post } from './post.js'; import { Audio } from './audio.js'; import { UI } from './ui.js'; import { rehearse } from './rehearse.js';
import { clamp, damp, ease, lerp } from './maths.js';

const Q = new URLSearchParams(location.search), small = Math.min(innerWidth, innerHeight) < 560;
const wait = s => new Promise(r => setTimeout(r, s * 1000));
export class App {
  constructor(canvas) {
    const level = Q.get('q') || (small ? 'low' : 'high'); this.quality = { low: { level, pixels: 1.25, msaa: 0, mirror: .3, env: 96, shadow: 0 }, mid: { level, pixels: 1.25, msaa: 2, mirror: .4, env: 128, shadow: 1024 }, high: { level, pixels: 1.6, msaa: 4, mirror: .5, env: 256, shadow: 2048 } }[level];
    this.calm = Q.has('calm') || matchMedia('(prefers-reduced-motion: reduce)').matches; this.phone = small;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); this.renderer.toneMapping = THREE.NoToneMapping; this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.shadowMap.enabled = !!this.quality.shadow; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; this.renderer.info.autoReset = false;
    this.camera = new THREE.PerspectiveCamera(42, 1, .02, 9000); this.kit = new Kit(this.renderer, this.quality); this.dot = new Dot(); this.dot.calm = this.calm; this.audio = new Audio(); this.pointer = new THREE.Vector2(); this.sway = new THREE.Vector2(); this.t = 0; this.places = new Map(); this.i = -1; this.mode = 'boot'; this.flood = 0; this.log = [];
    this.ctx = { THREE, app: this, kit: this.kit, dot: this.dot, audio: this.audio, camera: this.camera, quality: this.quality, calm: this.calm, phone: this.phone, pointer: this.pointer, rc: new THREE.Raycaster() };
    const rt = this.rt = new THREE.WebGLCubeRenderTarget(this.quality.env, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cube = new THREE.CubeCamera(.05, 6000, rt); this.cube.children.forEach(c => c.layers.enable(1)); this.dot.u.uEnv.value = rt.texture; this.dot.u.uRes.value = this.quality.env; this.face = 0;
    this.post = new Post(this.renderer, this.quality); this.post.u.uEnv.value = rt.texture; this.ui = new UI(this); addEventListener('resize', () => this.size()); this.size();
    for (const k of ['pointermove', 'pointerdown', 'pointerup']) addEventListener(k, e => this.pointer.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), true); canvas.addEventListener('click', () => this.click());
  }
  size() { const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio, this.quality.pixels); this.renderer.setPixelRatio(r); this.renderer.setSize(w, h, false); this.post.size(w, h, r); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  /** Build a room once and keep it. Rooms far from here are thrown away to save memory. */
  async place(i) { const p = PLAN[i]; if (!p) return null; if (!this.places.has(p.id)) this.places.set(p.id, (async () => { let m; try { m = await import(`../places/${p.file}.js`); } catch (e) { if (Q.has('at') || Q.has('way')) this.fail(e); m = await import('../places/_empty.js'); } const v = await m.default(this.ctx, p); v.plan = p; v.scene ||= new THREE.Scene(); if (v.cards !== false) { const a = v.dot?.at || new THREE.Vector3(), s = Math.max(v.dot?.size ?? p.size, .2) * 4, o = [a.x, a.y + s * .1, a.z], g = new THREE.Group(), K = (w, h, c, k, x, y, z) => g.add(this.kit.card(w * s, h * s, c, k, [a.x + x * s, a.y + y * s, a.z + z * s], o)); K(.5, 1.5, '#dff2ff', 1.7, -1.5, 1.0, .9); K(.12, 1.7, p.colour, 3.2, 1.5, .8, .5); K(1.8, .22, '#bfe6f2', 1.3, 0, 1.9, -.3); K(1.5, .35, p.colour, .9, .2, .55, -1.9); g.name = 'cards'; v.scene.add(g); } return v; })()); return this.places.get(p.id); }
  /** Get the next room ready while you look at this one: its shaders first, then one texture at a time, so nothing stutters when you leave. */
  async warm(i) { const v = await this.place(i); if (v) return v.warm ||= this.ready(v); }
  async ready(v) {
    const r = this.renderer, tick = () => Promise.race([new Promise(requestAnimationFrame), wait(.1)]); let from = performance.now(), late = 0, built = false;
    try {
      await Promise.race([r.compileAsync(v.scene, this.camera), wait(6), (async () => { while (!this.busy && !built) await wait(.1); await wait(.7); })()]); built = true;
      for (const t of this.textures(v)) {
        if (!t.image || t.isVideoTexture) continue; if (this.busy) { late ||= performance.now() + 900; if (performance.now() > late) break; }
        r.initTexture(t); if (!this.busy || performance.now() - from > 9) { await tick(); from = performance.now(); }
      }
      await rehearse(this.ctx, v.scene);
    } catch (e) { console.warn('could not warm ' + v.plan.id, e); }
  }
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
    if (w) { const [A, B, W] = await Promise.all([this.place(i), this.place(i + 1), this.way(i)]); this.i = i; if (!W) return this.fail('no journey called ' + PLAN[i].way); this.settle(A); this.run = await W(this.ctx, A, B); this.run.A = A; this.run.B = B; this.u = 0; this.mode = 'way'; }
    else { await this.arrive(i); if (film || !a && !Q.has('at') && !this.calm) { try { const o = (await import('../ways/opening.js')).default, A = this.now; this.run = await o(this.ctx, null, A); this.run.B = A; this.u = 0; this.mode = 'way'; this.ui.leave(); document.body.classList.add('film'); } catch (e) { this.fail(e); } } }
    if (Q.has('t')) { const T = +Q.get('t'); for (let k = 0; k < T * 30; k++) this.step(1 / 30); this.hold = !Q.has('u'); }
    this.renderer.setAnimationLoop(() => this.frame()); window.__ready = true;
  }
  async arrive(i) { const v = await this.place(i); this.i = i; this.now = v; this.mode = 'stay'; document.body.classList.remove('film'); this.settle(v, 0); v.enter?.(); this.fresh = true; this.ui.arrive(v.plan, v); this.audio.size = i / PLAN.length; this.audio.bed(v.bed || 'city'); if (!Q.has('at')) history.replaceState(null, '', i ? '#' + v.plan.id : location.pathname + location.search); if (!this.calm) wait(1.2).then(() => this.warm(i + 1)).then(() => this.way(i)); this.tidy(); }
  next() { return this.mode === 'way' ? this.hurry() : this.i < PLAN.length - 1 ? this.go(PLAN[this.i + 1].id) : null; }
  back() { return this.mode === 'way' ? this.hurry() : this.i > 0 ? this.go(PLAN[this.i - 1].id) : null; }
  hurry() { if (this.run) this.run.rush = 4; }
  async go(id) {
    const i = at(id); if (i < 0 || this.busy || (i === this.i && this.mode === 'stay')) return; if (this.mode === 'way') { this.queued = id; return this.hurry(); }
    this.busy = true; await this.closeDemo(); this.ui.leave(); this.now?.leave?.();
    try { const W = i === this.i + 1 && !this.calm ? await this.way(this.i) : null, B = await this.place(i); if (W) { await Promise.race([this.warm(i), wait(2)]); const run = await W(this.ctx, this.now, B), until = performance.now() + 1500; for (const set of run.sets || []) await rehearse(this.ctx, set, [], [], until); this.run = run; this.run.A = this.now; this.run.B = B; this.u = 0; this.mode = 'way'; } else await this.cut(i); } catch (e) { this.fail(e); await this.cut(i); } this.busy = false;
  }
  /** The short way: Dot slips into a reflection and steps out where you asked. */
  async cut(i) { this.floodTo = 1; await wait(this.calm ? .25 : .55); await Promise.race([this.warm(i), wait(1.6)]); await this.arrive(i); this.dot.jiggle(1.2); this.floodTo = 0; }
  async openDemo() { const d = this.now?.demo; if (!d || this.demoOpen || this.mode !== 'stay') return; this.demoOpen = true; document.body.classList.add('demo'); this.zoom = 0; await d.start?.(document.querySelector('#stage')); }
  async closeDemo() { if (!this.demoOpen) return; this.demoOpen = false; document.body.classList.remove('demo'); await this.now?.demo?.stop?.(); document.querySelector('#stage').replaceChildren(); }
  hit(objects) { this.ctx.rc.layers.mask = this.camera.layers.mask; this.ctx.rc.setFromCamera(this.pointer, this.camera); return this.ctx.rc.intersectObjects([].concat(objects), true)[0] || null; }
  click() { if (this.mode !== 'stay' || this.demoOpen) return; const v = this.now; if (v.demo?.object && this.hit(v.demo.object)) return this.openDemo(); const p = this.dot.position.clone(); p.y += this.dot.scale * .5; p.project(this.camera); if (Math.hypot((p.x - this.pointer.x) * this.camera.aspect, p.y - this.pointer.y) < .16) { this.dot.jiggle(1.6); this.audio.note(Math.random() * 5 | 0); } v.click?.(); }
  reflect(scene) { // one side of Dot's surroundings per frame, all six when the place changes
    const n = this.fresh || this.scene !== scene ? 6 : 1, d = this.dot.mesh, r = this.renderer, vis = d.visible, C = this.cube; d.visible = false; for (const m of this.kit.mirrors) m.visible = false; C.position.copy(d.position); C.position.y += this.dot.scale * .5; if (C.coordinateSystem !== r.coordinateSystem) { C.coordinateSystem = r.coordinateSystem; C.updateCoordinateSystem(); } C.updateMatrixWorld(); const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; for (let k = 0; k < n; k++) { this.face = (this.face + 1) % 6; r.setRenderTarget(this.rt, this.face); r.clear(); r.render(scene, C.children[this.face]); } r.shadowMap.autoUpdate = sh; r.setRenderTarget(null); d.visible = vis; for (const m of this.kit.mirrors) m.visible = true; this.fresh = false; this.scene = scene;
  }
  step(dt) {
    this.t += dt; const t = this.t, d = this.dot; this.sway.x = damp(this.sway.x, this.pointer.x, 3, dt); this.sway.y = damp(this.sway.y, this.pointer.y, 3, dt); let scene = this.now?.scene;
    if (this.mode === 'stay') {
      const v = this.now, z = this.zoom = damp(this.zoom || 0, this.demoOpen && v.demo?.focus ? 1 : 0, 4, dt), a = v.camera, k = ease(clamp(z)), f = v.demo?.focus || a, sw = (a.sway ?? .06) * a.pos.distanceTo(a.look) * (1 - k); v.update?.(t, dt); const P = this._p ||= new THREE.Vector3(), L = this._l ||= new THREE.Vector3(); P.lerpVectors(a.pos, f.pos, k); L.lerpVectors(a.look, f.look, k); P.x += this.sway.x * sw; P.y += this.sway.y * sw * .5; this.view(v, { pos: P, look: L, fov: lerp(a.fov, f.fov, k), phoneFov: a.phoneFov && lerp(a.phoneFov, f.phoneFov || f.fov * 1.3, k) }); if (!v.dot?.look && !v.dot?.busy) d.look(this._look ||= new THREE.Vector3()) && this._look.set(this.pointer.x, this.pointer.y, .5).unproject(this.camera); v.demo?.update?.(t, dt);
    } else if (this.mode === 'way') {
      const r = this.run; this.u = this.frozen ?? Math.min(1, this.u + dt / r.seconds * (r.rush || 1)); const o = r.update(this.u, dt, t) || {}; scene = o.scene || (this.u < .5 ? r.A : r.B)?.scene;
      if (this.u >= 1 && this.frozen == null) { r.dispose?.(); this.run = null; const q = this.queued; this.queued = null; this.arrive(r.B.plan.id === 'roof' && !r.A ? 0 : at(r.B.plan.id)).then(() => q && this.go(q)); this.mode = 'land'; }
    }
    if (this.floodTo != null) this.flood = damp(this.flood, this.floodTo, 9, dt); d.update(dt, t, this.camera, scene); if (d.mesh.parent !== scene && scene) scene.add(d.mesh); this.drawing = scene; this.post.track(this.camera, scene, dt, this.mode === 'way' && !this.calm ? this.run?.blur || 0 : 0);
  }
  frame() {
    const n = performance.now(), dt = Math.min((n - this.last) / 1000, .05); this.last = n; this.ms = damp(this.ms || 16, dt * 1000, 2, dt); if (!this.hold) this.step(dt); const s = this.drawing; if (!s) return; const u = this.post.u; u.uFlood.value = this.mode === 'way' && this.run?.flood != null ? this.run.flood : this.flood < .004 ? 0 : this.flood; const p = (this._f ||= new THREE.Vector3()).copy(this.dot.position).project(this.camera); u.uAt.value.set(clamp(p.x * .5 + .5, .1, .9), clamp(p.y * .5 + .5, .1, .9)); const L = this.mode === 'way' ? this.run : this.now; u.uEv.value = L?.exposure ?? 1.7; u.uWhite.value = L?.white ?? 0; u.uBlack.value = L?.black ?? 0; this.post.bloom.strength = L?.bloom ?? .28;
    for (const m of this.kit.mirrors) if (m.material.uniforms.uT) m.material.uniforms.uT.value = this.t; this.renderer.info.reset(); u.uGrain.value = this.calm || this.now?.plan.id === 'eeg' ? 0 : 1; if (this.dot.visible || u.uFlood.value > .001) this.reflect(s); this.post.render(s, this.camera, this.t); this.frames = (this.frames || 0) + 1; }
}
