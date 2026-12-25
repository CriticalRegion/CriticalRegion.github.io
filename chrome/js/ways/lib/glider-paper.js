// The form, and the plane it folds itself into. One sheet with enough points in it to bend under a weight.
import * as THREE from 'three';
import { ease, lerp, span } from '../../engine/maths.js';
import { paper } from '../../places/claw.js';

const NU = 22, NV = 26, { exp, abs, sin, max, PI } = Math;
/** Where the paper is: a from -1 (left edge) to 1, v from 0 (tail) to 1 (nose). s holds the shape of the moment. */
export function onSheet(s, a, v, out) {
  const k = s.fold, w = lerp(1, (1 - v) * .97 + .03, ease(span(k, .05, .75))) * s.w / 2, x = a * w, z = (.5 - v) * s.l, q = abs(x);
  let y = k * (.30 * q + .05 * exp(-(((q - .036) / .03) ** 2)) * (1 - v * .6)) + (1 - k) * ease(span(k, 0, .25)) * .10 * q;
  y += sin(PI * k) * .32 * q * (1 - v * .3);                                                          // the edges lift first
  y += s.flap * abs(a) ** 3 * (1 - v);                                                                // wing tips, in the wind
  const dx = x - s.x, dz = z - s.z, d = dx * dx + dz * dz; y -= s.dent * exp(-d / .0145) + s.sag * exp(-d / .09); // the weight
  y += s.curl * v * v * v; return out.set(x, y, z);
}
export function makePaper() {
  const form = paper(1024, 740, (c, w, h) => {
    c.scale(1.6, 1.608); w = 640; h = 460; c.fillStyle = '#e8dbbd'; c.fillRect(0, 0, w, h); c.fillStyle = '#133334'; c.font = 'bold 50px Georgia'; c.fillText('Emergency support', 24, 68);
    for (let j = 0; j < 6; j++) { c.fillRect(24, 100 + j * 38, 290, 3); c.strokeRect(348, 96 + j * 38, 240, 31); }
    c.fillStyle = '#a3291f'; c.fillRect(20, 344, 600, 96); c.fillStyle = '#fce8c2'; c.font = 'bold 68px monospace'; c.fillText('076   REVIEW', 66, 414);
  }); form.anisotropy = 8;
  const n = (NU + 1) * (NV + 1), g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3), uv = new Float32Array(n * 2), ix = [];
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const o = j * (NU + 1) + i; uv[o * 2] = i / NU; uv[o * 2 + 1] = j / NV; if (i < NU && j < NV) ix.push(o, o + 1, o + NU + 1, o + 1, o + NU + 2, o + NU + 1); }
  pos.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', pos); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
  const mat = new THREE.MeshStandardMaterial({ map: form, side: THREE.DoubleSide, roughness: .8, emissive: '#ffffff', emissiveMap: form, emissiveIntensity: .1 });
  const sheet = new THREE.Mesh(g, mat), kg = new THREE.BufferGeometry(), kp = new THREE.BufferAttribute(new Float32Array(NV * 6 + 6), 3), ki = []; for (let j = 0; j < NV; j++) ki.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2);
  kg.setAttribute('position', kp); kg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(NV * 4 + 4).fill(.4), 2)); kg.setIndex(ki); const keel = new THREE.Mesh(kg, mat);
  const group = new THREE.Group(); group.add(sheet, keel); for (const o of [sheet, keel]) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; }
  const state = { fold: 0, w: .442, l: .32, x: 0, z: 0, dent: 0, sag: 0, flap: 0, curl: 0, keel: 0 }, p = new THREE.Vector3();
  return { group, state, mat, at: (x, z, out) => { const v = .5 - z / state.l, w = lerp(1, (1 - v) * .97 + .03, ease(span(state.fold, .05, .75))) * state.w / 2; return onSheet(state, x / max(w, .02), v, out); },
    draw() {
      for (let j = 0; j <= NV; j++) { for (let i = 0; i <= NU; i++) { onSheet(state, i / NU * 2 - 1, j / NV, p); pos.setXYZ(j * (NU + 1) + i, p.x, p.y, p.z); } onSheet(state, 0, j / NV, p); kp.setXYZ(j * 2, 0, p.y, p.z); kp.setXYZ(j * 2 + 1, 0, p.y - .001 - state.keel * (1 - j / NV), p.z); }
      pos.needsUpdate = kp.needsUpdate = true; g.computeVertexNormals(); kg.computeVertexNormals();
    },
    dispose() { g.dispose(); kg.dispose(); mat.dispose(); form.dispose(); } };
}
