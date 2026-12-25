// The city's surfaces: towers whose windows have rooms behind them, streets, the bay, neon, and the wet teal air in front of it all.
// Everything is worked out in the city's own space, so the whole city can be moved or turned. Call surfaces() once for each city.
import * as THREE from 'three';
import { SKY } from '../engine/kit.js';
import { rng } from '../engine/maths.js';

// ---- pieces of shader every surface shares ----
const AIR = /* glsl */`${SKY}
uniform mat4 uInv; uniform float uT, uHaze; uniform sampler2D uNoise;
float fogT(vec3 a, vec3 b) { float ya = max(a.y, 0.), yb = max(b.y, 0.), h = (exp(-ya / 330.) + 2. * exp(-.5 * (ya + yb) / 330.) + exp(-yb / 330.)) * .25; return exp(-distance(a, b) * .0003 * h * uHaze); }
vec3 air(vec3 c, vec3 eye, vec3 p) { float T = fogT(eye, p); return c * T + (hazeCol(normalize(p - eye)) * .92 + vec3(.150, .078, .066)) * (1. - T); }
vec3 around(vec3 d) { float e = max(d.y, 0.), g = glowAz(d); vec3 c = mix(vec3(.011, .078, .104), vec3(.0045, .027, .044), smoothstep(0., .7, e)) + vec3(1., .235, .016) * (1.25 * exp(-e * 4.6) + .35 * exp(-e * 2.9)) * g; return mix(vec3(.030, .040, .044), c, smoothstep(-.12, .06, d.y)); }
// light that reaches a wall from the sky, the streets and the rest of the city
vec3 soft(vec3 n, vec3 p) { float up = n.y * .5 + .5; return vec3(.046, .085, .104) * (.35 + .65 * up) + vec3(.34, .105, .040) * max(-n.z * .9 + .1, 0.) + vec3(.16, .092, .054) * (1. - up * .6) * exp(-max(p.y, 0.) / 90.) + mix(vec3(.093,.119,.128),vec3(.205,.158,.134),smoothstep(160.,740.,length(p.xz))); }
`;
const EYE = 'varying vec3 vP; varying vec3 vEye; uniform mat4 uInv;';
const HASH = /* glsl */`float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float hs(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
vec3 tintOf(float h) { return h < .50 ? vec3(1, .60, .24) : h < .70 ? vec3(1, .84, .60) : h < .87 ? vec3(.34, .84, 1) : h < .95 ? vec3(1, .32, .11) : vec3(1, .26, .50); }`;

// ---- towers ----
export const CELL_W = [3.3, 1.8, 2.5, 6.0, 2.3], FLOOR_H = [3.3, 3.9, 3.7, 4.6, 2.9], LIT = [.33, .26, .20, .16, .40];
const FACADE_V = /* glsl */`attribute vec3 aN, aCol; attribute vec2 aDim; attribute vec4 aCell; ${EYE}
#ifdef FAR
attribute vec3 aBase;
#else
attribute vec2 aUv; attribute vec3 aLit;
#endif
varying vec2 vUv; varying vec3 vLit; flat varying vec2 vDim; flat varying vec3 vN, vCol; flat varying vec4 vC;
void main() {
#ifdef FAR
  vUv = position.xy * aDim;
  vP = aBase + vec3(aN.z * vUv.x, vUv.y, -aN.x * vUv.x);
  vLit = vec3(0.);
#else
  vP = position; vUv = aUv; vLit = aLit;
#endif
  vEye = (uInv * vec4(cameraPosition, 1.)).xyz; vDim = aDim; vN = aN; vCol = aCol; vC = aCell;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.);
}`;
const FACADE_F = /* glsl */`${AIR}${HASH}
varying vec3 vP, vEye, vLit; varying vec2 vUv; flat varying vec2 vDim; flat varying vec3 vN, vCol; flat varying vec4 vC;   // vC: cell width, share of rooms lit, seed, style
const vec4 WR[5] = vec4[5](vec4(.20, .24, .80, .80), vec4(.025, .30, .975, .88), vec4(.035, .05, .965, .95), vec4(.28, .36, .72, .60), vec4(.13, .22, .87, .82));
const float FH[5] = float[5](3.3, 3.9, 3.7, 4.6, 2.9);
float cut(vec2 id, float sd) { return h2(floor(id / vec2(5., 7.)) + sd * 1.3); }                                                                       // whole blocks where the power has gone
float fate(vec2 id, float sd) { return h2(id * 1.17 + sd + 97.); }                                                                                    // what became of this window
// is this room's light on, what colour is it, and how bright
bool on(vec2 id, int st, float p, float sd) { if (cut(id, sd) < .085 || fate(id, sd) < .10) return false; if (st == 1 || st == 2) { float fl = h2(vec2(id.y, sd)); p = fl < .13 ? .92 : fl > .72 ? .03 : p; } return h2(id + sd) * .6 + h2(vec2(floor(id.x / 3.), id.y) + sd * 1.7) * .4 < p * .93 + .04; }
vec3 lampOf(vec2 id, float sd, out float s) { s = h2(id * 1.31 + sd + 5.); return tintOf(h2(vec2(floor(id.x / 3.), id.y) + sd * 2.3)) * (.55 + 1.5 * s * s); }
// look through a window into a small lit room
vec3 room(vec3 P, vec3 d, vec3 dim, float s, vec3 tint) {
  vec3 t = vec3(d.x > 0. ? (dim.x - P.x) / d.x : -P.x / min(d.x, -1e-4), d.y > 0. ? (dim.y - P.y) / d.y : -P.y / min(d.y, -1e-4), dim.z / max(d.z, 1e-4)); float m = min(t.x, min(t.y, t.z)); vec3 q = P + d * m, r = q / dim, lamp = vec3(.5, .96, .45) * dim; float dl = distance(q, lamp), lev = 1.5 / (1. + dl * dl * .32);
  vec3 wall = mix(vec3(.75, .70, .62), vec3(.42, .55, .60), hs(s * 3.1));
  if (m == t.y) return d.y > 0. ? (abs(r.x - .5) < .16 && abs(r.z - .45) < .28 ? tint * 5.5 : tint * wall * .55) : tint * vec3(.30, .24, .19) * lev;
  float u = m == t.z ? r.x : r.z, v = r.y; vec3 c = tint * wall * lev * (.72 + .28 * smoothstep(0., .5, v)); float col = floor(u * (4. + floor(hs(s) * 5.))), hh = .18 + .42 * h2(vec2(col, s * 57.));
  if (v < hh) c *= .16 + .30 * h2(vec2(col + 9., s * 31.));                                                                                          // furniture and shelves
  if (m == t.z && hs(s * 7.7) < .30) { vec2 k = (vec2(u, v) - vec2(.35 + .3 * hs(s * 5.), .56)) / vec2(.13, .12); if (max(abs(k.x), abs(k.y)) < 1.) c = mix(vec3(.25, .8, 1.), vec3(1., .35, .5), step(.5, hs(s * 11.))) * 1.7; }   // a screen
  if (m == t.z && hs(s * 9.3) < .16) { vec2 k = vec2((u - .62) * dim.x, v * dim.y); if (length(k - vec2(0., 1.62)) < .13 || (abs(k.x) < .23 && k.y < 1.45)) c *= .05; }   // somebody home
  return c;
}
// ---- thirty years. Every mark has a cause: sills drip, bolts bleed, panels get replaced with whatever was to hand ----
bool burnt(vec2 id, float sd) { return h2(id + sd + 211.) < .007; }
vec3 wallAt(vec2 uv, vec2 f, vec2 id, vec2 cell, int st, float sd, float px, out vec3 glow) {
  vec4 a = texture2D(uNoise, vec2(uv.x * .020 + sd * .013, uv.y * .0032 + sd * .031)), b = texture2D(uNoise, uv * .055 + sd * .017), c = texture2D(uNoise, uv * .31), run = texture2D(uNoise, vec2(uv.x * .13 + sd * .07, uv.y * .0045)); vec4 w = WR[st]; glow = vec3(0.);
  vec3 col = vCol * (.40 + .75 * a.r) * (.80 + .34 * b.g) * (.78 + .44 * c.b); float fine = c.r, big = b.r, open = f.x > w.x && f.x < w.z ? 1. : 0.;
  // repairs: panels swapped for a different concrete, a sheet of tin, or bare block
  vec2 pc = floor(uv / (cell * vec2(2., 3.))), pf = fract(uv / (cell * vec2(2., 3.))); float ph = h2(pc + sd * 2.1); vec2 pe = min(pf, 1. - pf) * cell * vec2(2., 3.); float rag = min(pe.x, pe.y) - .10 - .28 * c.g;
  if (ph > .80 && rag > 0.) { float k = h2(pc + sd + 5.); vec3 r = k < .5 ? vec3(.25, .24, .22) * (.55 + .7 * fine) : k < .8 ? mix(vec3(.17, .165, .16), vec3(.20, .075, .028), smoothstep(.44, .62, b.g)) * (.62 + .5 * mix(abs(fract(uv.x * 3.1) - .5) * 2., .5, smoothstep(.08, .25, px))) : vec3(.19, .11, .08) * (.7 + .5 * fine) * mix(step(.10, fract(uv.y * 4.)) * step(.05, fract(uv.x * 2. + .5 * floor(uv.y * 4.))) * .5 + .5, .85, smoothstep(.05, .14, px)); col = mix(col, r * (.6 + .6 * a.r), .82); } else if (ph > .80) col *= .55;
  // concrete that has fallen away, with the bars showing
  float sp = smoothstep(.605, .620, big * .62 + b.b * .16 + fine * .22); vec2 bar = abs(fract(uv / .42) - .5) * .42; col = mix(col, vec3(.075, .062, .052) * (.6 + fine) + vec3(.16, .05, .014) * (1. - smoothstep(.012, .03 + px, min(bar.x, bar.y))) * (1. - smoothstep(.06, .2, px)), sp * .9);
  // water: tide marks down the wall, black runs from both ends of every sill, rust under the bolts
  col *= 1. - .62 * smoothstep(.47, .68, run.g) * (.55 + .45 * fine); float under = w.y - f.y, h0 = h2(id + sd + 31.), h1 = h2(id + sd + 37.); float ends = min(abs(f.x - w.x - .02), abs(f.x - w.z + .02)) * cell.x, len = (.25 + .75 * h0) * w.y + .02;
  if (under > 0.) col *= 1. - .70 * exp(-ends * (7. - 4. * under)) * (1. - smoothstep(len * .4, len, under)) - .34 * open * smoothstep(.42, .62, texture2D(uNoise, vec2(uv.x * .55, uv.y * .02)).g) * (1. - under / w.y * .6);
  float bx = abs(uv.x / cell.x - floor(uv.x / cell.x) - h1) * cell.x, drop = fract(uv.y / (cell.y * 3.) + h2(vec2(id.x, sd))); if (h2(vec2(id.x, floor(uv.y / (cell.y * 3.) + h2(vec2(id.x, sd)))) + sd) < .34) col = mix(col, vec3(.21, .070, .020) * (.55 + .7 * fine), exp(-bx * (5. + 16. * (1. - drop))) * smoothstep(1., .92, drop) * smoothstep(.15, .9, drop) * .85);
  // soot above a window that burnt
  for (int i = 0; i < 3; i++) { vec2 q = vec2(id.x, id.y - float(i)); if (burnt(q, sd)) { float up = f.y + float(i) - w.w, sx = abs(f.x - .5) * cell.x; if (up > 0.) col *= 1. - .92 * exp(-up * .75) * (1. - smoothstep(.5, 1.1 + up * .7, sx + (fine - .5) * 1.2)); else col *= .45; } }
  float seam = min(min(f.x, 1. - f.x) * cell.x, min(f.y, 1. - f.y) * cell.y); col *= mix(1., .30, (1. - smoothstep(.045 - px * .5, .045 + px * .5, seam)) * min(1., .09 / px));
  if(px<.035){
    vec4 grit=texture2D(uNoise,uv*4.1),salt=texture2D(uNoise,uv*13.2);
    float trail=texture2D(uNoise,uv*vec2(2.4,.049)).b;
    col*=.29+.64*grit.b+.48*salt.g+.34*grit.a;
    col*=1.-.56*smoothstep(.52,.67,trail+.15*(fine-.5));
    col+=vec3(.07,.14,.16)*smoothstep(.60,.73,grit.b)*smoothstep(.4,.7,trail);
    col*=.47+.53*smoothstep(.035,.089,seam+.035*(grit.b-.5));
  }
  col = mix(col, vec3(.028, .042, .020) * (.5 + fine), smoothstep(.50, .70, run.r * .6 + big * .5) * (.25 + .75 * exp(-uv.y / 26.)) * .75);                     // green where it never dries
  if (st == 3) { float k = h2(floor(uv / vec2(3., 2.3)) + sd), v = fract(uv.y / 2.3); if (k < .30) col *= .30 + .8 * mix(smoothstep(.2, .7, fract(uv.y * 3.2)), .5, smoothstep(.05, .2, px)); else if (k > .955) glow = vec3(1., .34, .08) * (k > .975 ? 1.6 : .12) * step(.42, v) * step(v, .52); }
  return col;
}
uniform float uCalm, uEcho;
float shiver(vec2 id, float sd) { float k = h2(id + sd + 131.); if (uCalm > .5 || k > .020) return 1.; float q = floor(uT * 11. + k * 900.), bad = step(.45, sin(uT * .6 + k * 700.)); return mix(1., .18 + .82 * step(.45, hs(q)), bad); }
void main() {
  int st = int(vC.w + .001); float ruin = fract(vC.w + .001) * 100.; float cw = vC.x, sd = vC.z, fh = FH[st]; vec2 uv = vUv, cell = vec2(cw, fh), g = uv / cell; vec4 w = WR[st]; vec2 d2 = fwidth(uv) + 1e-5; float px = max(d2.x, d2.y); vec3 rd = normalize(vP - vEye), col = vec3(0.), glow;
  if (ruin > 1.) { vec2 i2 = floor(g), f2 = fract(g); float line = vDim.y - ruin * (.55 + .75 * h2(vec2(floor(i2.x / 2.), sd))); if (uv.y > line && uv.y < vDim.y - .5) { float beam = max(step(min(f2.x, 1. - f2.x) * cw, .22 + px * .3), step(f2.y * fh, .38 + px * .3)); if (beam < .5 && h2(i2 + sd + 3.) > .13) discard; col = vec3(.11, .10, .09) * (.4 + texture2D(uNoise, uv * .1).r) * (soft(vN, vP) + vLit); gl_FragColor = vec4(air(col, vEye, vP), 1.); return; } }   // the top never got finished, or did not last
#ifdef FAR
  #ifdef ECHO
  // A reflected pane covers less than a pixel on the bay or the drop.
  // Keep the actual room's switch and tint, skip plaster and damage.
  vec2 id=floor(g),f=g-id;
  vec2 d=min(f-w.xy,w.zw-f)*cell;
  float window=smoothstep(-.5*px,.5*px,min(d.x,d.y));
  col=vCol*vec3(.107,.145,.16)*(1.-.84*window);
  if(window>0. && on(id,st,vC.y,sd)){
    float s; col+=lampOf(id,sd,s)*window*.45*shiver(id,sd);
  }
  #else
  // a long way off a window is a pixel or two, so take four samples of each pixel or the lights crawl
  vec2 dx = dFdx(uv), dy = dFdy(uv); vec3 em = vec3(0.); float win = 0.;
  for (int i = 0; i < 4; i++) { vec2 o = i == 0 ? vec2(-.125, -.375) : i == 1 ? vec2(.375, -.125) : i == 2 ? vec2(-.375, .125) : vec2(.125, .375), q = uv + dx * o.x + dy * o.y, k = q / cell, id = floor(k), f = k - id;
    if (f.x > w.x && f.x < w.z && f.y > w.y && f.y < w.w && q.y > .4 && q.y < vDim.y - .7) { win += .25; if (on(id, st, vC.y, sd)) { float s; vec3 l = lampOf(id, sd, s); em += l * (.30 + .30 * h2(id + sd + 41.)) * shiver(id, sd); } else if (h2(id + sd + 71.) < .16) em += vec3(.03, .02, .01); } }
  // Across the bay the visible wear is the scale of a repair crew's
  // patch, a whole riser or a blacked-out floor, not individual bolts.
  vec2 patchId=floor(g/vec2(3.,4.));
  vec2 stain=texture2D(uNoise,uv*vec2(.026,.005)+sd).rg;
  vec3 wall=mix(vCol,vec3(.155,.073,.041),step(.86,h2(patchId+sd))*.52);
  wall*=.32+.6*stain.x+.23*stain.y;
  // Past resolving distance read suites rather than random pinpricks.
  // Filter the strip along the floor in metres, independent of tower yaw.
  vec2 bank=floor(g/vec2(4.,1.));
  float occupied=smoothstep(.67,.88,h2(bank+sd));
  float band=1.-smoothstep(.12,.36+min(.32,d2.y/fh*.22),abs(fract(g.y)-.54));
  vec3 office=mix(vec3(.19,.44,.55),vec3(.83,.50,.24),h2(bank+sd+23.));
  float lod=smoothstep(530.,1230.,length(vP-vEye));
  vec3 suites=office*occupied*band*(.18+.29*win);
  col=wall*soft(vN,vP)*(1.-win)+mix(min(em*.20,vec3(1.4)),suites,.77*lod);
  // A wave of lit rooms runs up the opposite bank after a splash.
  if (uEcho>0.) {
    float crest=uEcho*309.-165.-.0011*pow(abs(vP.x+63.),2.);
    float wave=1.-smoothstep(4.,49.,abs(vP.y-crest));
    col+=vec3(.08,1.28,1.72)*wave*occupied*band*(.3+.7*win);
  }
  col+=around(reflect(rd,vN))*win*(.03+.5*pow(1.-clamp(abs(dot(rd,vN)),0.,1.),5.))*.6;
  #endif
#else
  vec2 id = floor(g), f = g - id, a = (f - w.xy) * cell, b = (w.zw - f) * cell, e = min(a, b); float in1 = smoothstep(-d2.x * .5, d2.x * .5, e.x) * smoothstep(-d2.y * .5, d2.y * .5, e.y) * step(.4, uv.y) * step(uv.y, vDim.y - .7);
  if (in1 < 1.) { vec3 c = wallAt(uv, f, id, cell, st, sd, px, glow); float lip = smoothstep(.0, .22, -a.y) + step(0., a.y); vec3 spill = vec3(0.); if (px < .3 && on(id, st, vC.y, sd)) { float s; vec2 far = max(max(-a, -b), 0.); spill = lampOf(id, sd, s) * .34 * exp(-length(far) * 2.1) * shiver(id, sd); } col = c * (soft(vN, vP) + vLit + spill) * mix(1.5, 1., clamp(lip, 0., 1.)) + glow; }
  if (in1 > 0.) {
    vec3 up = vec3(0., 1., 0.), T = normalize(cross(up, vN)); vec2 q = (f - w.xy) / (w.zw - w.xy), k = vec2(h2(id + sd + 11.), h2(id + sd + 23.)) - .5; vec3 n = normalize(vN + T * k.x * .014 + up * k.y * .014); float mull = min(e.x, e.y), mid = st == 0 || st == 4 ? abs(q.x - .5) * (w.z - w.x) * cw : 9.;
    vec3 c = vec3(0.); float frame = max(1. - smoothstep(.07 - px * .5, .07 + px * .5, mull), (1. - smoothstep(.035 - px * .5, .035 + px * .5, mid)) * min(1., .07 / px));
    float fa = fate(id, sd); vec4 gr = texture2D(uNoise, uv * .23 + sd); vec3 dull = soft(vN, vP) + vLit; float F = .03 + .97 * pow(1. - clamp(-dot(rd, n), 0., 1.), 5.); vec3 sheen = around(reflect(rd, n)) * F; bool boards = false;
    if (frame < 1. || fa < .055) {
      if (fa < .036) { boards = true; float lean = (h2(id + sd + 3.) - .5) * .10, y = (f.y + (f.x - .5) * lean) * fh / .27, k = floor(y); vec3 wood = mix(vec3(.23, .155, .085), vec3(.11, .10, .09), h2(vec2(k, id.x) + sd)) * (.45 + .9 * texture2D(uNoise, vec2(uv.x * .05, uv.y * .9)).g); c = wood * dull * mix(step(.07, fract(y)), .93, smoothstep(.06, .16, px)); if (h2(vec2(k, id.y) + sd + 9.) < .16) c = vec3(.004); }      // planks, one or two gone
      else if (fa < .055) { boards = true; c = (h2(id + sd + 8.) < .4 ? vec3(.030, .085, .150) * (.7 + .6 * gr.r) : mix(vec3(.16, .16, .155), vec3(.21, .075, .022), smoothstep(.42, .60, gr.g + .14 * q.y)) * (.7 + .3 * sin(uv.x * 24.))) * dull; }                                                                              // a tarpaulin, a sheet of tin
      else if (fa < .085) { vec2 z = q - vec2(.45, .55); float ang = atan(z.y, z.x), jag = .20 + .30 * texture2D(uNoise, vec2(ang * .23, fa * 31.)).g + .10 * abs(fract(ang * 2.4 + fa * 90.) - .5); float hole = step(length(z), jag); c = mix(sheen * 1.2 + vec3(.004), vec3(.0015), hole) + smoothstep(.03, .0, abs(length(z) - jag)) * around(reflect(rd, n)) * .20; }                                        // broken
      else if (burnt(id, sd)) c = vec3(.0015);
      else {
        bool landing = vC.y > .60 && id.x == 6.;
        bool lit = landing || on(id, st, vC.y, sd); float cover = 0.;
        if (lit) { float s; vec3 l = lampOf(id, sd, s) * shiver(id, sd); float bl = h2(id + sd + 41.);
          if (landing) {
            vec2 t=q+vec2(dot(rd,T),rd.y)*.22/max(.25,-dot(rd,vN));
            float x=mod(id.y,2.)<1.?t.x:1.-t.x;
            float stairs=t.y-.046*floor(14.*x);
            float rail=t.y-.644*x;
            float shadow=step(.09,stairs)*smoothstep(.012,.023,abs(rail-.42));
            shadow*=1.-.93*step(abs(fract(14.*x)-.5),.087)*step(rail,.42);
            c=vec3(1.,.39,.084)*(.65+.34*s)*(.15+shadow)*(.48+.8*gr.g);
            c+=vec3(1.,.75,.36)*3.*step(.96,q.y)*step(abs(q.x-.5),.31);
          }
          else if (bl < .20) { float gap = h2(vec2(floor(uv.y * 7.5), id.x) + sd); c = l * (.42 + .34 * mix(smoothstep(.1, .5, fract(uv.y * 7.5 + (gap < .12 ? (f.x - .5) * 1.4 : 0.))), .72, smoothstep(.04, .09, px))) * (.75 + .25 * q.y) * (gap < .05 ? 1.9 : 1.); }                    // blinds, a few slats hanging
          else if (bl < .38) { float k = h2(id + sd + 43.); vec3 cloth = k < .4 ? vec3(1.) : k < .6 ? vec3(1., .42, .30) : k < .8 ? vec3(.55, .85, .55) : vec3(.55, .65, 1.); c = l * cloth * .55 * (.8 + .2 * sin(uv.x * 21. + sd) * (1. - smoothstep(.05, .15, px))) * (q.x > .32 + .5 * h2(id + 7.) ? .30 : 1.); }   // half a curtain
          else if (bl < .46) { cover = step(q.y, .45 + .3 * h2(id + 9.) + .04 * gr.r); c = l * mix(vec3(.62), vec3(.30, .22, .13) * (.6 + .5 * gr.g), cover); }                                                                                                                                                             // newspaper taped to the glass
          else { vec3 d = vec3(dot(rd, T), rd.y, max(-dot(rd, vN), .02)); vec3 near = px < .34 ? room(vec3(f.x * cw, f.y * fh, 0.), d, vec3(cw, fh, 2.6 + 3.2 * s), s + vC.z / 211.7, l) * .80 : vec3(0.); c = mix(near, l * .30, smoothstep(.20, .34, px)); }
        } else if (h2(id + sd + 71.) < .16) c = tintOf(h2(vec2(floor(id.x / 3.), id.y) + sd * 2.3)) * .035;
        float dirt = clamp(.30 + .9 * smoothstep(.38, .70, gr.g) + .5 * (1. - q.y) * gr.r + .45 * exp(-mull * 7.), 0., 1.); c *= mix(1., .38, dirt); c += sheen * (1. - dirt * .5) + vec3(.012, .010, .007) * dull.g * 6. * dirt;                                                                                     // nobody has cleaned this glass
      }
      if(px<.04 && fa>.085){
        vec4 drops=texture2D(uNoise,uv*vec2(3.2,.42)+vec2(0.,uT*.044));
        float run=texture2D(uNoise,vec2(uv.x*3.2+.029*drops.g+id.y,uv.y*.18+uT*.061)).b;
        float film=smoothstep(.59,.73,run+.18*(drops.g-.5))*smoothstep(.24,.61,gr.r);
        vec3 ray=reflect(rd,n);
        vec2 pane=vec2(atan(ray.x,-ray.z),ray.y)*27.+vec2(.17*film,.38*drops.b);
        vec2 side=abs(fract(pane)-.5);
        float glint=(1.-smoothstep(.25,.32,max(side.x,side.y)))*step(.74,h2(floor(pane)));
        vec3 city=mix(vec3(.036,.21,.31),vec3(1.,.46,.17),step(.6,h2(floor(pane)+3.)));
        c+=city*glint*(.04+F)*(.3+.7*drops.b)+vec3(.016,.064,.087)*film;
        c*=.89+.18*drops.b-.21*film;
        c+=vec3(.15,.24,.32)*smoothstep(.64,.74,drops.b)*film;
      }
      c *= .55 + .45 * smoothstep(0., .16, b.y);
    }
    if (boards) frame *= .25; c = mix(c, mix(vec3(.035), vec3(.17, .055, .016), smoothstep(.50, .66, gr.r)) * dull, frame); col = mix(col, c, in1);
  }
#endif
  gl_FragColor = vec4(air(col, vEye, vP), 1.);
}`;

// ---- everything built of boxes and pipes: ledges, balconies, tanks, masts, the bridge, the maglev ----
const MOVE = /* glsl */`uniform vec3 uTrain; uniform float uT; vec3 shift(vec3 p, float m) { return m < .5 ? p : m < 1.5 ? p + uTrain : p + vec3(sin(uT * .021 + m * 7.) * 14., sin(uT * .8 + m * 3.) * .12, cos(uT * .017 + m * 5.) * 5.); }`;
const BOX_V = /* glsl */`attribute vec3 iPos, iHalf, iCol, iLit; attribute vec4 iDir; attribute float iTilt; ${EYE}${MOVE} varying vec3 vN, vCol, vLit; varying float vE;   // iDir: cos, sin, kind, moves
vec3 turn(vec3 p) { float c = cos(iTilt), s = sin(iTilt); p = vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); return vec3(iDir.x * p.x - iDir.y * p.z, p.y, iDir.y * p.x + iDir.x * p.z); }
void main() { vEye = (uInv * vec4(cameraPosition, 1.)).xyz; vec3 o = shift(iPos, iDir.w), d = vEye - o, sg = vec3(dot(d, turn(vec3(1, 0, 0))) < 0. ? -1. : 1., dot(d, turn(vec3(0, 1, 0))) < 0. ? -1. : 1., dot(d, turn(vec3(0, 0, 1))) < 0. ? -1. : 1.);   // turn the three faces towards the eye
  vN = turn(normal * sg); vP = o + turn(position * sg * iHalf); vCol = iCol; vLit = iLit; vE = iDir.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }`;
const PIPE_V = /* glsl */`attribute vec3 iA, iB, iCol, iLit; attribute vec3 iR; ${EYE}${MOVE} varying vec3 vN, vCol, vLit; varying float vE;   // iR: radius, glows, moves
void main() { vec3 d = normalize(iB - iA), s = normalize(cross(abs(d.y) > .9 ? vec3(1, 0, 0) : vec3(0, 1, 0), d)), t = cross(d, s); vN = normal.x * s + normal.z * t + normal.y * d; vP = shift(mix(iA, iB, position.y) + (position.x * s + position.z * t) * iR.x, iR.z); vEye = (uInv * vec4(cameraPosition, 1.)).xyz; vCol = iCol; vLit = iLit; vE = iR.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }`;
// kind: 0 stone and cloth, .3 metal, .7 neon with dead stretches, 1 light
const SOLID_F = /* glsl */`${AIR} varying vec3 vP, vEye, vN, vCol, vLit; varying float vE;
void main() { vec3 n = normalize(vN), a = abs(n), rd = normalize(vP - vEye), c; vec2 q = a.y > .7 ? vP.xz : a.x > a.z ? vP.zy : vP.xy; float wet = max(n.y, 0.);
  if (vE > .5) { c = vCol; if (vE < .9) { float k = hh(floor(vec2(vP.y / 6.3, dot(vP.xz, vec2(.05))))); c *= k < .26 ? .03 : k < .34 ? .25 + .75 * step(.4, hh(vec2(floor(uT * 12.), k * 99.))) : .75 + .25 * hh(floor(vP.yy)); } else c *= .72 + .28 * hh(floor(vP.xz * .43 + 3.)); }
  else { float k = texture2D(uNoise, q * .09).r, k2 = texture2D(uNoise, q * .41).g, dr = texture2D(uNoise, vec2(q.x * .37, q.y * .021)).g; vec3 b = vCol * (.42 + .9 * k) * (.7 + .6 * k2);
    if (vE > .2) b = mix(b, vec3(.105, .044, .020) * (.35 + 1.1 * k2), smoothstep(.42, .62, k * .55 + dr * .5) * .8); else b *= 1. - .55 * smoothstep(.45, .68, dr) * (1. - wet); b = mix(b, vec3(.030, .045, .020), wet * smoothstep(.52, .66, k) * .6);
    c = b * (soft(n, vP) + vLit * (.55 + .45 * abs(n.z) + .2 * n.y)) + around(reflect(rd, n)) * (.015 + .22 * pow(1. - abs(dot(rd, n)), 5.) + .05 * wet * k); }
  gl_FragColor = vec4(air(c, vEye, vP), 1.); }`;
const MESH_V = `attribute vec4 aCol; attribute vec3 aLit; ${EYE} varying vec3 vN, vCol, vLit; varying float vE; void main() { vP = position; vN = normal; vCol = aCol.rgb; vE = aCol.a; vLit = aLit; vEye = (uInv * vec4(cameraPosition, 1.)).xyz; if (dot(vN, vEye - vP) < 0.) vN = -vN; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const RAIL_V = /* glsl */`attribute vec3 iPos, iDir; ${EYE} varying vec2 vQ; void main() { vQ = vec2(position.x * iDir.z, position.y * .95); vP = iPos + vec3(iDir.x, 0., iDir.y) * (position.x - .5) * iDir.z + vec3(0., vQ.y, 0.); vEye = (uInv * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }`;
const RAIL_F = /* glsl */`${AIR} varying vec3 vP, vEye; varying vec2 vQ; void main() { float s = .13, px = fwidth(vQ.x), x = abs(fract(vQ.x / s) - .5) * s, a = mix(1. - smoothstep(.014 - px * .5, .014 + px * .5, x), .22, smoothstep(.05, .13, px)); a = max(a, smoothstep(.88, .90, vQ.y)); gl_FragColor = vec4(air(vec3(.0035, .0040, .0042), vEye, vP), a); }`;

// ---- roofs, streets, the bay ----
const FLAT_V = `attribute vec3 aCol; ${EYE} varying vec3 vCol; void main() { vP = position; vCol = aCol; vEye = (uInv * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const ROOF_F = /* glsl */`${AIR} varying vec3 vP, vEye, vCol; void main() { float k = texture2D(uNoise, vP.xz * .021 + vCol.x).r, k2 = texture2D(uNoise, vP.xz * .17).g, wet = smoothstep(.48, .58, k); vec3 rd = normalize(vP - vEye), n = vec3(0., 1., 0.); vec3 c = vec3(.040, .042, .044) * (.5 + k2) * soft(n, vP) * 1.4 + around(reflect(rd, n)) * (.03 + .97 * pow(1. - abs(rd.y), 5.)) * mix(.08, .9, wet); gl_FragColor = vec4(air(c, vEye, vP), 1.); }`;
const STREET_F = /* glsl */`${AIR}${HASH} varying vec3 vP, vEye, vCol;
void main() { vec3 p = vP, em = vec3(0.); vec2 g = p.xz / 46., id = floor(g + .5), f = (g - id) * 46., b = 23. - abs(f); float road = min(b.x, b.y); bool xr = b.x < b.y; float along = xr ? p.z : p.x, across = xr ? (f.x > 0. ? b.x : -b.x) : (f.y > 0. ? b.y : -b.y), n = texture2D(uNoise, p.xz * .03).r, rough = smoothstep(.35, .6, n); vec3 base = vec3(.030, .032, .034) * (.6 + n);
  if (road < 6.2) { float way = across > 0. ? 1. : -1., lane = floor(across / 3.), k = (along + uT * way * 9.) / 8.5 + hs(lane + (xr ? id.x + floor(g.x) * 3. : id.y + floor(g.y) * 5.) * 7.3) * 9., c = floor(k), u = (k - c) * 8.5, v = across - (lane + .5) * 3., s = h2(vec2(c, lane * 7. + (xr ? floor(g.x + .5) : floor(g.y + .5) + 91.))); if (way < 0.) u = 8.5 - u;
    if (s < .62) {
      vec2 car=vec2(abs(u-3.31),abs(v)), rim=max(car-vec2(1.72,.55),0.);
      base*=.36+.64*smoothstep(.34,.71,length(rim));
      if(length(rim)<.35){
        base=tintOf(s)*(.023+.19*hs(s*91.));
        if(car.x<1.45 && car.y<.76) base*=.13+.55*step(car.x,.79)*step(car.y,.60);
        if(car.y>.82) base+=vec3(.14,.18,.19);
      }
      vec2 lamp=vec2(u-1.29,car.y-.62);
      vec3 L=way>0.?vec3(1.,.9,.72):vec3(1.,.03,.015);
      em+=L*(9.*exp(-dot(lamp,lamp)*66.)+.62*exp(-abs(lamp.y)*6.-abs(lamp.x)*1.4));
    }
    if(abs(across)<.09 && fract(along/6.)<.5)base=vec3(.5,.42,.2);
    if(abs(across)>5.8)base*=.32;
  }
  else if (road < 7.) base = vec3(.10); else { vec2 q = floor(p.xz / 3.1); if (h2(q) < .10) em = tintOf(h2(q + 9.)) * 1.1 * step(length(fract(p.xz / 3.1) - .5), .32); }
  float lamp = abs(fract((xr ? p.z : p.x) / 23.) - .5) * 23.; vec2 lv = vec2(lamp, road - 6.6); vec3 pool = vec3(1., .55, .20) * .55 * exp(-dot(lv, lv) * .030); vec3 rd = normalize(p - vEye);
  float grit=texture2D(uNoise,p.xz*.57).b;
  pool*=.22+.45*rough+.57*grit;
  gl_FragColor = vec4(air(base * (soft(vec3(0., 1., 0.), p) + pool * 2.2) * (.55+grit) + pool * .13 + em + around(reflect(rd, vec3(0., 1., 0.))) * mix(.5, .05, rough) * (.03 + .97 * pow(1. - abs(rd.y), 5.)), vEye, p), 1.); }`;
const WAVES = /* glsl */`float n2(vec2 p) { return vn(p); } vec2 waves(vec2 q, float t, float far) { vec2 g = vec2(0.); float a = 1., f = .035; mat2 R = mat2(.8, .6, -.6, .8); for (int i = 0; i < 6; i++) { float e = .25, fade = 1. - smoothstep(.25, .9, far * f); vec2 k = q * f * vec2(1., 1.5) + float(i) * 13.1 + t * vec2(.10, .17) * (1. + float(i) * .35); float n0 = n2(k); g += vec2(n2(k + vec2(e, 0.)) - n0, n2(k + vec2(0., e)) - n0) / e * a * f * 9. * fade; q = R * q; f *= 2.05; a *= .60; } return g * .075; }`;
const WATER_V = `uniform mat4 textureMatrix; ${EYE} varying vec4 vU; void main() { vU = textureMatrix * vec4(position, 1.); vP = (uInv * modelMatrix * vec4(position, 1.)).xyz; vEye = (uInv * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const WATER_F = /* glsl */`${AIR}${WAVES} uniform sampler2D tDiffuse; varying vec4 vU; varying vec3 vP, vEye;
void main() { vec3 rd = normalize(vP - vEye); float dist = distance(vP, vEye), px = fwidth(vP.z) + fwidth(vP.x); vec2 g = waves(vP.xz, uT, px); vec3 n = normalize(vec3(-g.x, 1., -g.y)); vec2 u = vU.xy / vU.w; float cv = max(dot(n, -rd), 0.02), F = .03 + .97 * pow(1. - cv, 5.); vec3 c = vec3(0.); float j = hh(gl_FragCoord.xy + fract(uT) * 17.);
  for (int i = 0; i < 6; i++) { float k = (float(i) + j) / 6. - .5; vec2 o = vec2(n.x * .056, n.z * .52 + k * .105); vec2 q = u + o; q.y = clamp(q.y, .002, .998); q.x = clamp(q.x, .002, .998); c += min(texture2D(tDiffuse, q).rgb, vec3(6.)); }
  c = c / 6. * F * vec3(.48,.84,1.04) + vec3(.0010, .0022, .0026);
  gl_FragColor = vec4(mix(c,air(c, vEye, vP),.58), 1.); }`;

// ---- lights, signs, and the glow signs hang in wet air ----
const DISC_V = /* glsl */`attribute vec4 iPos; attribute vec3 iCol; attribute vec2 iBlink; ${EYE}${MOVE} varying vec2 vQ; varying vec3 vCol; uniform float uPx;
void main() { vec3 o = shift(iPos.xyz, iBlink.y); vEye = (uInv * vec4(cameraPosition, 1.)).xyz; vec4 c = modelViewMatrix * vec4(o, 1.); float d = max(-c.z, .1), want = iPos.w * 1.12, least = d * uPx * .85, r = max(want, least); vQ = position.xy; vCol = iCol * min(1., (want * want) / (r * r)) * (iBlink.x > 0. ? .25 + .75 * smoothstep(.1, .3, abs(fract(uT * .45 + iBlink.x) - .5)) : 1.); c.xy += position.xy * r; vP = o; gl_Position = projectionMatrix * c; }`;
const DISC_F = `${AIR} varying vec3 vP, vEye, vCol; varying vec2 vQ; void main() { float r = length(vQ), a = 1. - smoothstep(.58, 1., r); if (a <= 0.) discard; gl_FragColor = vec4(vCol * a * fogT(vEye, vP), a); }`;
const SIGN_V = `attribute vec2 aUv; attribute vec2 aK; ${EYE} varying vec2 vUv, vK; void main() { vP = position; vUv = aUv; vK = aK; vEye = (uInv * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const SIGN_F = /* glsl */`${AIR} uniform sampler2D uMap; uniform float uCalm; varying vec3 vP, vEye; varying vec2 vUv, vK;   // vK: brightness, and a number of its own that decides how it has aged
void main() { vec3 t = texture2D(uMap, vUv).rgb, c = t * vK.x; float s = vK.y; vec2 q = vP.xy + vP.zz * .7 + s * 40.; vec4 a = texture2D(uNoise, q * .045), b = texture2D(uNoise, vec2(q.x * .21, q.y * .017)), d = texture2D(uNoise, q * .23);
  if (s > 0.) { float tube = hh(floor(vUv * vec2(26., 26.) + s * 9.)); c *= .62 + .38 * hh(floor(vUv * 40.) + s); if (fract(s * 7.3) < .55) c *= tube < .22 ? .05 : 1.; c *= 1. - .72 * smoothstep(.46, .66, b.g); float bare = smoothstep(.60, .63, a.r * .6 + d.g * .4 + .06 * fract(s * 3.1)); c = mix(c, vec3(.022, .012, .008) * (.6 + d.r), bare); c = mix(c, vec3(.05, .016, .005), smoothstep(.55, .72, b.r) * .7);
    if (uCalm < .5 && fract(s * 5.7) < .4) { float k = floor(uT * 13.); c *= hh(vec2(k, s * 91.)) < .3 && hh(vec2(floor(uT * .35), s * 7.)) < .45 ? .18 : 1.; } }
  gl_FragColor = vec4(air(c, vEye, vP), 1.); }`;
const HALO_V = `attribute vec4 iPos; attribute vec3 iCol; ${EYE} varying vec2 vQ; varying vec3 vC, vL; varying float vS; void main() { vEye = (uInv * vec4(cameraPosition, 1.)).xyz; vC = iPos.xyz; vS = iPos.w; vL = iCol; vec4 c = modelViewMatrix * vec4(iPos.xyz, 1.); c.xyz += normalize(-c.xyz) * 2.; c.xy += position.xy * iPos.w; vQ = position.xy; vP = c.xyz; gl_Position = projectionMatrix * c; }`;
const HALO_F = `varying vec3 vEye, vC, vL; varying vec2 vQ; varying float vS; uniform float uHaze; void main() { float r = length(vQ); if (r >= 1.) discard; float L = distance(vC, vEye); gl_FragColor = vec4(vL * uHaze * 1.571 / sqrt(r * r * vS * vS + 9.) * (1. - r) * exp(-L * .0005), 1.); }`;

const SPECK_V = /* glsl */`attribute vec4 aCol; attribute vec3 aMid; ${EYE} uniform float uPx; varying vec3 vN, vCol, vLit; varying float vE; void main() { vEye = (uInv * vec4(cameraPosition, 1.)).xyz; vec3 o = (instanceMatrix * vec4(aMid, 1.)).xyz; float D = distance(o, vEye), k = aCol.a > .5 ? max(1., D * uPx * 3.) : 1.; vP = (instanceMatrix * vec4(aMid + (position - aMid) * k, 1.)).xyz; vN = normalize(mat3(instanceMatrix) * normal); vE = aCol.a; vCol = aCol.a > .5 ? aCol.rgb * mix(1., .55, min(D / 900., 1.)) : aCol.rgb * instanceColor * .30; vLit = vec3(0.); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }`;

/** The materials for one city. They share one set of uniforms, `air`. */
export function surfaces({ calm }) {
  const n = 256, r = rng(11), oct = (base, seed, k = 5) => { const out = new Float32Array(n * n); let amp = 1, sum = 0; for (let o = 0; o < k; o++) { const g = Math.min(base << o, 256), rr = rng(seed + o * 7), v = Float32Array.from({ length: g * g }, rr); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const fx = x / n * g, fy = y / n * g, a = fx | 0, b = fy | 0, u = fx - a, w = fy - b, sx = u * u * (3 - 2 * u), sy = w * w * (3 - 2 * w), i = (p, q) => v[(q % g) * g + p % g]; out[y * n + x] += amp * ((i(a, b) * (1 - sx) + i(a + 1, b) * sx) * (1 - sy) + (i(a, b + 1) * (1 - sx) + i(a + 1, b + 1) * sx) * sy); } sum += amp; amp *= .55; } return out.map(v => v / sum); };
  const A = oct(4, 3), B = oct(8, 31), C = oct(32, 71, 3), px = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { px[i * 4] = A[i] * 255; px[i * 4 + 1] = B[i] * 255; px[i * 4 + 2] = C[i] * 255; px[i * 4 + 3] = r() * 255; }
  const noise = new THREE.DataTexture(px, n, n); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = THREE.LinearFilter; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.generateMipmaps = true; noise.anisotropy = 4; noise.needsUpdate = true;
  const air = { uInv: { value: new THREE.Matrix4() }, uT: { value: 0 }, uEcho: { value: 0 }, uHaze: { value: 1 }, uNoise: { value: noise }, uTrain: { value: new THREE.Vector3() }, uPx: { value: .001 }, uCalm: { value: calm ? 1 : 0 } };
  const make = (vertexShader, fragmentShader, o = {}, uniforms = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...air, ...uniforms }, ...o });
  const glow = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  return {
    air, near: make(FACADE_V, FACADE_F), far: make(FACADE_V, FACADE_F, { defines: { FAR: 1 } }), echo: make(FACADE_V, FACADE_F, {defines:{FAR:1,ECHO:1}}), box: make(BOX_V, SOLID_F, { side: THREE.DoubleSide }), mesh: make(MESH_V, SOLID_F, { side: THREE.DoubleSide }), pipe: make(PIPE_V, SOLID_F), rail: make(RAIL_V, RAIL_F, { transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    speck: make(SPECK_V, SOLID_F), roof: make(FLAT_V, ROOF_F), street: make(FLAT_V, STREET_F), disc: make(DISC_V, DISC_F, glow), sign: map => make(SIGN_V, SIGN_F, {}, { uMap: { value: map } }), halo: make(HALO_V, HALO_F, glow), water: { vertexShader: WATER_V, fragmentShader: WATER_F, uniforms: { ...air, color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } } },
    /** Put the same air in front of an ordinary three.js material (cars, for example). */
    ghost: map => make(SIGN_V, `${AIR} uniform sampler2D uMap; varying vec3 vP, vEye; varying vec2 vUv, vK; void main() { vec3 c = texture2D(uMap, vUv).rgb; vec4 n = texture2D(uNoise, vP.xy * .05 + vK.y), f = texture2D(uNoise, vP.xy * .33), r = texture2D(uNoise, vec2(vP.x * .2, vP.y * .012)); float a = vK.x * .55 * smoothstep(.62, .38, n.r * .6 + f.g * .4) * (1. - .6 * smoothstep(.45, .65, r.g)) * smoothstep(0., .03, min(min(vUv.x, 1. - vUv.x), 1.)); float l = dot(c, vec3(.33)); gl_FragColor = vec4(air(mix(vec3(l), c, .55) * vec3(.10, .085, .07) * 1.6, vEye, vP), a * smoothstep(.01, .08, l)); }`, { transparent: true, depthWrite: false }, { uMap: { value: map } }),
    hazed(m, worn) { if (m.userData.hazed) return m; m.userData.hazed = true; const before = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m), k0 = Object.hasOwn(m, 'customProgramCacheKey') ? key() : Object.hasOwn(m, 'onBeforeCompile') ? before.toString() : ''; m.onBeforeCompile = (s, r) => { before.call(m, s, r); Object.assign(s.uniforms, { uInv: air.uInv, uT: air.uT, uHaze: air.uHaze, uNoise: air.uNoise }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAirP, vAirE, vAirL; uniform mat4 uInv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAirL = position;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 airW = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nairW = instanceMatrix * airW;\n#endif\nvAirP = (uInv * modelMatrix * airW).xyz; vAirE = (uInv * vec4(cameraPosition, 1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAirP, vAirE, vAirL;\n${AIR}`).replace('#include <map_fragment>', '#include <map_fragment>' + (worn ? '\n{ vec4 g = texture2D(uNoise, vAirL.zy * .21), h = texture2D(uNoise, vAirL.zx * .83), v = texture2D(uNoise, vec2(vAirL.z * .9, vAirL.y * .06)); float low = smoothstep(1.1, .3, vAirL.y); diffuseColor.rgb *= 1. - .55 * low * g.r - .35 * smoothstep(.45, .65, v.g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17, .058, .018) * (.4 + h.g), smoothstep(.50, .60, g.r * .5 + h.r * .42 + low * .10)); }' : '')).replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = air(gl_FragColor.rgb, vAirE, vAirP);'); }; m.customProgramCacheKey = () => 'hazed' + (worn ? 'worn' : '') + k0; m.needsUpdate = true; return m; },
    dispose() { noise.dispose(); for (const k of ['near', 'far', 'echo', 'box', 'pipe', 'rail', 'roof', 'street', 'disc', 'halo', 'speck', 'mesh']) this[k].dispose(); },
  };
}
