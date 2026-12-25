// The last steps for every frame: blur from the camera's own movement (only when a journey asks), bloom, film tone, cool shadows, and the flood of chrome that hides a cut.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SKY } from './kit.js';
/** A film camera's shutter: everything smears along the way the camera moved, near things more than far ones. Dot stays sharp: its shader leaves a hole in the picture's alpha, and nothing from inside the hole is smeared out of it. */
class Shutter extends ShaderPass {
  constructor() { super({ uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, uBack: { value: new THREE.Matrix4() }, uK: { value: 0 }, uAsp: { value: 1 } }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform sampler2D tDiffuse,tDepth;uniform mat4 uBack;uniform float uK,uAsp;varying vec2 vU;
    vec2 go(vec2 u){vec4 a=uBack*vec4(u*2.-1.,texture2D(tDepth,u).r*2.-1.,1.);vec2 v=(u-(a.xy/max(a.w,1e-5)*.5+.5))*uK;float l=length(v*vec2(uAsp,1.));return a.w>0.?v*min(1.,.14/max(l,1e-6)):vec2(0.);}
    void main(){vec4 c=texture2D(tDiffuse,vU);vec2 v=go(vU);if(length(v*vec2(uAsp,1.))<.0006||c.a<.02){gl_FragColor=c;return;}
      float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),W=1e-4;vec3 s=vec3(0.);for(int i=0;i<16;i++){vec4 k=texture2D(tDiffuse,vU+v*((float(i)+j)/16.-.5));float w=clamp(k.a,0.,1.)+1e-5;s+=min(k.rgb,vec3(60.))*w;W+=w;}gl_FragColor=vec4(mix(c.rgb,s/W,clamp(c.a,0.,1.)),c.a);}` }); this.enabled = false; }
  render(renderer, write, read, dt, mask) { this.uniforms.tDepth.value = read.depthTexture; super.render(renderer, write, read, dt, mask); }
}
export class Post {
  constructor(renderer, quality) {
    const s = renderer.getDrawingBufferSize(new THREE.Vector2()); this.renderer = renderer; this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: quality.msaa })); for (const t of [this.composer.renderTarget1, this.composer.renderTarget2]) t.depthTexture = new THREE.DepthTexture(s.x, s.y);
    this.scene = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera()); this.bloom = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), .28, .55, 1.0);
    this.last = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uEv: { value: 1.7 }, uT: { value: 0 }, uFlood: { value: 0 }, uAt: { value: new THREE.Vector2(.5, .4) }, uAsp: { value: 1 }, uWhite: { value: 0 }, uBlack: { value: 0 }, uGrade: { value: 1 }, uGrain: { value: 1 }, uEnv: { value: null }, uView: { value: new THREE.Matrix3() }, uTan: { value: .4 } }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform sampler2D tDiffuse;uniform float uEv,uT,uFlood,uAsp,uWhite,uBlack,uGrade;uniform vec2 uAt;uniform samplerCube uEnv;uniform mat3 uView;uniform float uTan,uGrain;varying vec2 vU;${SKY}
      float fold(vec2 p){p*=1.5;p+=.42*vec2(sin(p.y*1.6+uT*.9),cos(p.x*1.4-uT*.7));p+=.20*vec2(sin(p.y*2.9-uT*1.2),cos(p.x*2.6+uT*1.1));return .5*sin(p.x*1.8+uT*.5)*cos(p.y*2.1-uT*.4)+.20*sin(p.x*3.7-p.y*3.1+uT*1.2);}
      vec3 aces(vec3 x){const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);vec3 v=A*x;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081);return clamp(B*v,0.,1.);}
      void main(){vec2 u=vU;vec2 q=(u-uAt)*vec2(uAsp,1.);float edge=0.;vec3 chrome=vec3(0.);
        float shade=1.;
        if(uFlood>.001){ // a wall of liquid metal rushing outwards. It reflects the real place it is in, so the next room is in it before you arrive
          float L=length(q),a=atan(q.y,q.x),w=.05*sin(a*3.+uT*1.3)+.035*sin(a*5.-uT*1.9)+.10*fold(q*1.6),R=uFlood*1.75-w*(1.-uFlood*.5)-.04;edge=smoothstep(R+.003,R-.003,L);shade=1.-.55*smoothstep(.10,0.,L-R)*(1.-edge);
          vec2 e=vec2(.012,0.);float h0=fold(q);vec2 g=vec2(fold(q+e.xy)-h0,fold(q+e.yx)-h0)/e.x;float rim=pow(clamp(1.-(R-L)/.20,0.,1.),2.);vec3 n=normalize(vec3(-g*.42+normalize(q+1e-4)*rim*1.5,1.));
          vec3 v=normalize(vec3((vU*2.-1.)*vec2(uAsp,1.)*uTan,-1.)),r=reflect(v,n),wr=uView*r;chrome=textureCube(uEnv,wr,.4).rgb*vec3(.95,.965,.98);chrome=mix(chrome,textureCube(uEnv,wr,2.5).rgb*1.25,.18);
          chrome+=vec3(1.,.985,.96)*(2.6*smoothstep(.988,.9975,dot(r,normalize(vec3(-.35,.62,.72))))+.10*smoothstep(.80,1.,dot(r,normalize(vec3(-.35,.62,.72)))));}
        vec3 c=clamp(mix(texture2D(tDiffuse,u).rgb*shade,chrome,edge),0.,1e4)*uEv;c=aces(c);float l=dot(c,vec3(.2126,.7152,.0722)),t=pow(clamp(1.-l/.16,0.,1.),1.5)*uGrade;c=clamp(c*(1.+t*vec3(-.20,.05,.13))+t*vec3(-.0006,.0016,.0024),0.,1.);vec2 v=vU-.5;c*=1.-.42*dot(v*vec2(1.,.8),v*vec2(1.,.8));
        c=mix(c,vec3(.955,.955,.94),uWhite)*(1.-uBlack);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-6)),vec3(1./2.4))-.055,step(vec3(.0031308),c));c+=(hh(gl_FragCoord.xy+fract(uT)*61.*uGrain)-.5)/255.*1.4;gl_FragColor=vec4(c,1.);}` });
    const hp = this.bloom.materialHighPassFilter, cut = 'vec4 texel = texture2D( tDiffuse, vUv );'; if (hp.fragmentShader.includes(cut)) hp.fragmentShader = hp.fragmentShader.replace(cut, cut + ' texel = clamp( texel, 0., 400. ); if ( !( texel.r + texel.g + texel.b < 1300. ) ) texel = vec4( 0. );'); // one bad pixel must never black out the picture
    this.shutter = new Shutter(); this.blur = 0; this.now = new THREE.Matrix4(); this.was = new THREE.Matrix4(); this._at = new THREE.Vector3(1e9, 0, 0); this.composer.addPass(this.scene); this.composer.addPass(this.shutter); this.composer.addPass(this.bloom); this.composer.addPass(this.last); this.u = this.last.uniforms;
  }
  size(w, h, r) { this.composer.setPixelRatio(r); this.composer.setSize(w, h); this.bloom.setSize(w * r / 2, h * r / 2); this.u.uAsp.value = w / h; }
  /** Called after every step of time, so that the blur knows how the camera moved. A new scene, or a jump, is a cut: nothing to blur. */
  track(camera, scene, dt, blur = 0) { const cut = scene !== this._scene || !(this.blur > 0) || this._at.distanceTo(camera.position) > 12; this.blur = blur; this._scene = scene; if (!(blur > 0)) return; camera.updateMatrixWorld(); this.was.copy(this.now); this.now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); if (cut) this.was.copy(this.now); this._at.copy(camera.position); if (dt > 0) this._dt = dt; }
  render(scene, camera, t) { const b = this.shutter; if (b.enabled = this.blur > .002) { b.uniforms.uBack.value.copy(this.now).invert().premultiply(this.was); b.uniforms.uK.value = Math.min(this.blur, 1) * .024 / (this._dt || 1 / 60); b.uniforms.uAsp.value = camera.aspect; } this.scene.scene = scene; this.scene.camera = camera; this.u.uView.value.setFromMatrix4(camera.matrixWorld); this.u.uTan.value = 1 / camera.projectionMatrix.elements[5]; this.u.uT.value = t; this.composer.render(); }
}
