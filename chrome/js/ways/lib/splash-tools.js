// Small things both of these journeys need.
import * as THREE from 'three';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** The angle of view a room's camera really has on this screen. */
export const seen = (ctx, c) => ctx.phone || innerHeight > innerWidth ? c.phoneFov || Math.min(c.fov * 1.45, 80) : c.fov;

/** Lamps only the chrome can see, which travel with Dot and grow with it: a photographer walking alongside.
 *  list: [x, y, z, width, height, colour, brightness], measured in Dots, looking at Dot's middle. */
export function rig(kit, list) {
  const g = new THREE.Group(); g.name = 'cards';
  for (const [x, y, z, w, h, c, k] of list) { const m = kit.card(w, h, c, k, [x, y, z], [0, .45, 0]); m.userData.full = m.material.color.clone(); g.add(m); }
  g.dim = k => { for (const m of g.children) m.material.color.copy(m.userData.full).multiplyScalar(k); };
  g.free = () => { g.removeFromParent(); for (const m of g.children) { m.geometry.dispose(); m.material.dispose(); } };
  return g;
}

/** Things that happen once, at their moment, however fast the film is run. */
export function cues(list) { let last = -1; return t => { for (const [at, go] of list) if (last < at && t >= at) go(); last = t; }; }

/** The camera, with an up of its own, so that it can look straight down. */
export function aim(camera, pos, look, up, fov) { camera.position.copy(pos); camera.up.copy(up); camera.lookAt(look); camera.up.set(0, 1, 0); if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld(); }
