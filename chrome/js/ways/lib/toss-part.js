// How the coin changes the room: at the moment it is a line across the picture, the picture parts along that line. The old room slides away above and below it,
// first at the coin and then outwards, and the next room is already there behind. One picture of the old room is taken for it, a frame ahead, so it costs one extra draw.
import * as T from 'three';
export function parting(ctx) {
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: ctx.phone ? 0 : 4 }), size = new T.Vector2(); let taken = false;
  const u = { uMap: { value: rt.texture }, uT: { value: 0 }, uAt: { value: new T.Vector2() }, uDir: { value: new T.Vector2(1, 0) }, uAsp: { value: 1 }, uEv: { value: 1 } };
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v;uniform sampler2D uMap;uniform float uT,uAsp,uEv;uniform vec2 uAt,uDir;
    void main(){vec2 q=(v-uAt)*vec2(uAsp,1.),n=vec2(-uDir.y,uDir.x);float x=dot(q,uDir),y=dot(q,n),k=clamp(uT*1.45-(sqrt(x*x+.06)-.245)*.27,0.,1.),g=2.1*k*k*(1.6-.6*k),e=abs(y)-g;if(e<0.)discard;
      vec2 s=(q-n*sign(y)*g)/vec2(uAsp,1.)+uAt;vec3 c=texture2D(uMap,s*.5+.5).rgb*uEv;float open=smoothstep(0.,.05,g);
      c*=1.-.72*open*exp(-e*9.);c+=vec3(1.,.96,.92)*open*(1.1*exp(-pow((e-.012)/.007,2.))+.10*exp(-e*30.));gl_FragColor=vec4(c,1.);}` }));
  mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.layers.set(2); mesh.visible = false; mesh.u = u;
  /** Take the picture of the room we are leaving, without the coin or Dot in it. */
  mesh.take = (scene, hide) => { if (taken) return; taken = true; const r = ctx.app.renderer, old = r.getRenderTarget(), sh = r.shadowMap.autoUpdate, vis = hide.map(o => o.visible); r.getDrawingBufferSize(size); rt.setSize(size.x, size.y); hide.forEach(o => { o.visible = false; }); r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.clear(); r.render(scene, ctx.camera); r.setRenderTarget(old); r.shadowMap.autoUpdate = sh; hide.forEach((o, i) => { o.visible = vis[i]; }); };
  mesh.drop = () => { rt.dispose(); mesh.geometry.dispose(); mesh.material.dispose(); }; return mesh;
}
