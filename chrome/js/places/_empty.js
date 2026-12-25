// What you get when a room has not been built yet. Also the smallest possible example of a room.
export default async function ({ THREE, kit }, plan) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#020507'); scene.environment = kit.ambient('#16323c', '#0a161b', '#0a0705'); scene.fog = new THREE.FogExp2('#04141a', .03);
  scene.add(kit.wetFloor(24, 24, { wet: .55, rain: .6 })); const lamp = kit.spot(plan.colour, 260, [3, 5, 2], [0, 0, 0], { shadow: true, angle: .7 }); scene.add(lamp);
  const sign = kit.sign(plan.title, { color: plan.colour, h: .9 }); sign.position.set(0, 2.1, -3.2); scene.add(sign, kit.box(9, 5, .3, kit.mat('concrete'), 0, 2.5, -3.5)); const rain = kit.rain(1800, [14, 8, 14]); scene.add(rain); const mist = kit.mist(8, [8, 1.5, 6], { color: plan.colour }); scene.add(mist);
  return { scene, camera: { pos: new THREE.Vector3(0, 1.1, 4.4), look: new THREE.Vector3(0, .95, 0), fov: 40 }, dot: { at: new THREE.Vector3(0, 0, .8), size: Math.max(plan.size, .5) }, update(t) { rain.update(t); mist.update(t); } };
}
