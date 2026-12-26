// Small shared tools for the magnet and the silk: smooth paths, the splice to the real rooms, and shapes that change without sinking.
import * as T from 'three';
import { ease, lerp, span } from '../../engine/maths.js';
import { shot } from '../../places/platform.js';

export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const ramp = (u, a, b) => ease(span(u, a, b));

/** The two real rooms at the ends, with their own cameras, phone lenses and sway. */
export function reel(ctx, A, B, seconds, cues) {
  const { dot, app, audio } = ctx, from = shot(ctx, A), to = shot(ctx, B), view = { pos: V(), look: V(), fov: 40, phoneFov: 60 }, out = {}; let last = 0, began = null;                       // the film may be built long before it is played
  return {
    from, to,
    /** a: 1 is the first room's own camera, 0 is ours. b: the same for the last room. */
    frame(u, scene, pos, look, fov, a = 0, b = 0, phone = Math.min(84, fov * 1.38)) {
      const k = a || b, end = a ? from : to; if (k) shot(ctx, a ? A : B, end);
      view.pos.copy(pos).lerp(end.pos, k); view.look.copy(look).lerp(end.look, k); view.fov = lerp(fov, end.fov, k); view.phoneFov = lerp(phone, end.phoneFov || Math.min(80, end.fov * 1.45), k); app.view(null, view);
      for (const c of cues) if (last < c[0] && u >= c[0] && app.frozen == null) audio.play(c[1], c[2]);
      last = u; out.scene = scene; return out;
    },
    room(v, u, dt) { began ??= app.t - u * seconds; v.update?.(began + u * seconds, app.frozen == null ? dt : 0); },
    settle(v) {
      const d = v.dot; dot.visible = !d.hidden; dot.position.copy(d.at); dot.scale = d.size ?? v.plan.size; dot.rotation.set(0, d.turn || 0, 0); dot.floor = d.floor ?? 0; dot.glow = .12; dot.ripple = .15; dot.look(d.look || null); dot.between(d.shape || 'drop', d.shape || 'drop', 1);
    }
  };
}

const pad = l => [l[0], l[1], l[2], -.24, l[4], l[5], l[6], -.24];
/** Shapes of Dot, blended limb by limb with nothing sinking on the way. */
export function morph() {
  const live = { melt: .1, limbs: Array.from({ length: 32 }, () => new Array(8).fill(0)), slabs: Array.from({ length: 6 }, () => new Array(8).fill(0)) }, spareL = [0, .3, 0, -.24, 0, .3, 0, -.24], spareS = [0, .3, 0, 0, 0, 0, -.3, 1];
  const full = new WeakMap(), fill = s => { let f = full.get(s); if (!f) { const L = s.limbs || [], S = s.slabs || []; f = { melt: s.melt, nl: L.length, ns: S.length, L: Array.from({ length: 32 }, (_, i) => L[i] || (L.length ? pad(L[i % L.length]) : S.length ? [S[0][0], S[0][1], S[0][2], -.24, S[0][0], S[0][1], S[0][2], -.24] : spareL)), S: Array.from({ length: 6 }, (_, i) => S[i] ? [...S[i], 0].slice(0, 8) : S.length ? [S[0][0], S[0][1], S[0][2], 0, 0, 0, -.3, S[0][7] || 0] : spareS) }; full.set(s, f); } return f; };
  return (dot, a, b, k) => {
    const A = fill(a), B = fill(b); live.melt = lerp(A.melt, B.melt, k);
    for (let i = 0; i < 32; i++) for (let j = 0; j < 8; j++) live.limbs[i][j] = lerp(A.L[i][j], B.L[i][j], k);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) live.slabs[i][j] = lerp(A.S[i][j], B.S[i][j], k);
    dot.between(live, live, 1); return live;
  };
}

/** Draw or do not draw Dot's own body, while the engine still follows it, reflects it and measures it. */
export const body = (dot, on) => { dot.mesh.layers.mask = on ? 1 : 0; dot.mesh.traverse?.(o => { if (o !== dot.mesh) o.layers.mask = on ? (o.userData.mask ?? 1) : 0; }); };

/** Many copies of one of Astra's models in as many draws as it has parts. spots: [[x, y, z, rx, ry, rz, sx, sy, sz], ...] */
export function many(model, spots, o = {}) {
  const g = new T.Group(); if (!model) return g; model.updateMatrixWorld(true); const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = V(), S = V();
  model.traverse(c => { if (!c.isMesh || c.isSkinnedMesh && 0) return; const dead = x => { const k = x.clone(); if (k.emissive) { k.emissive.setRGB(0, 0, 0); k.emissiveMap = null; } k.color?.multiplyScalar(k.isMeshBasicMaterial ? .02 : .36); if (k.metalness != null) k.roughness = Math.max(k.roughness, .35); return k; }, m = new T.InstancedMesh(c.geometry, o.dead ? Array.isArray(c.material) ? c.material.map(dead) : dead(c.material) : c.material, spots.length); m.userData.shared = true; spots.forEach((s, i) => { M.compose(P.set(s[0], s[1], s[2]), Q.setFromEuler(E.set(s[3] || 0, s[4] || 0, s[5] || 0)), S.set(s[6] ?? 1, s[7] ?? s[6] ?? 1, s[8] ?? s[6] ?? 1)).multiply(c.matrixWorld); m.setMatrixAt(i, M); }); m.castShadow = o.cast ?? true; m.receiveShadow = true; m.frustumCulled = false; g.add(m); });
  return g;
}

/** Free what a journey made for itself. Baked and kit materials are shared and stay. */
export function free(root) {
  root.removeFromParent(); root.traverse(o => { if (o.name === 'dot') return; if (o.isInstancedMesh) o.dispose(); if (!o.userData.shared) o.geometry?.dispose(); if (!o.userData.from && (o.material?.isShaderMaterial || o.material?.isMeshBasicMaterial || o.isSprite)) { if (o.material.map?.isCanvasTexture && !o.isSprite) o.material.map.dispose(); o.material.dispose(); } });
}
