// The bedside monitor. Drag through one night and see how early the warning comes.
// The signal here is made up to show the idea. It is not patient data and not the model's real output, and it says so on the screen.
//
// This demo is about epilepsy, so nothing on it may ever flicker. Traces drift slowly, changes ease in over a second or more,
// and jumping to another time of night never redraws the picture at once: only a soft change in how tall the waves are.
import { clamp, damp, lerp, ease, span } from '../engine/maths.js';
import { rect } from './clawback.js';

export const NIGHT = { from: 22 * 60, long: 8 * 60, warn: 296, onset: 310, end: 312, line: .6 };                  // minutes after 22:00
const bumpy = (t, s) => Math.sin(t * .021 + s) * .5 + Math.sin(t * .053 + s * 2.1) * .3 + Math.sin(t * .117 + s * 3.7) * .2;
export const risk = t => clamp(.15 + .05 * bumpy(t, 1) + .24 * Math.exp(-(((t - 158) / 15) ** 2)) + .80 * ease(span(t, NIGHT.warn - 16, NIGHT.onset + 2)) * (1 - ease(span(t, NIGHT.end, NIGHT.end + 34))) + .008 * Math.sin(t * .9), 0, .97);
const CROSS = (() => { for (let t = 200; t < NIGHT.onset; t += .25) if (risk(t) >= NIGHT.line) return t; return NIGHT.warn; })();
export const LEAD = Math.round(NIGHT.onset - CROSS), WARN = NIGHT.onset - LEAD;
export const clock = t => { const m = Math.round(NIGHT.from + t) % 1440; return String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
/** How stormy the brain is at minute t, 0 to 1. */
export const storm = t => .10 * ease(span(t, WARN, NIGHT.onset)) + .90 * ease(span(t, NIGHT.onset - .6, NIGHT.onset + .6)) * (1 - ease(span(t, NIGHT.end, NIGHT.end + 5)));
export const wave = (x, i, a) => {
  const s = i * 1.93, envelope = Math.sin(x * .66 + s) ** 4;
  const slow = .24*Math.sin(x*.9+s) + .13*Math.sin(x*1.73+s*2) + .06*Math.sin(x*4.1+s*3);
  const fine = (.06 + .19*envelope)*Math.sin(14*x + Math.sin(3*x+s)*2) + .047*Math.sin(32*x+4*s);
  const p = x * 2.6 + s * .12, spike = Math.max(0, Math.sin(p))**5 - .32*(1+Math.sin(p-1.5));
  return lerp(slow+fine, spike+fine*.52, a);
};

const C = { bg: '#04130f', ink: '#dff7ec', dim: '#83b5a3', trace: '#79dcbc', faint: '#1c3f35', warm: '#ffd59a' };
const FONT = '"CMU Bright","Avenir Next",sans-serif', SERIF = '"CMU Serif",serif';
/** Paint the monitor. s = { t: minute of the night, a: how stormy (eased), drift: how far the traces have moved, words } */
export function paintNight(c, w, h, s, full) {
  const u = w / 1000, tall = h / w > .9, top = (tall ? 250 : 128) * u, foot = full ? 0 : 26 * u, plotH = (tall ? 250 : 168) * u, y1 = h - foot - (full ? 34 : 40) * u, y0 = y1 - plotH, x0 = 34 * u, x1 = w - 34 * u, X = t => lerp(x0, x1, t / NIGHT.long);
  c.fillStyle = C.bg; c.fillRect(0, 0, w, h); c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillStyle = C.ink; c.font = `500 ${84 * u}px ${SERIF}`; c.fillText(clock(s.t), x0 - 2 * u, 88 * u);
  // one line of words, which changes by fading
  const say = s.t < WARN ? 'Sleeping quietly' : s.t < NIGHT.onset - .25 ? (n => `Warning. ${n} minute${n > 1 ? 's' : ''} before the seizure`)(Math.max(1, Math.round(NIGHT.onset - s.t))) : s.t < NIGHT.end + .3 ? `Seizure. The warning came ${LEAD} minutes ago` : s.t < NIGHT.end + 40 ? 'Settling. The nurse is there' : 'Sleeping quietly'; if (s.words) { s.words.next = say; if (s.words.now !== say) { s.words.k -= s.dt * 2.2; if (s.words.k <= 0) { s.words.now = say; s.words.k = 0; } } else s.words.k = Math.min(1, s.words.k + s.dt * 1.8); }
  const k = s.words ? s.words.k : 1, now = s.words ? s.words.now : say; c.globalAlpha = k; c.font = `600 ${(tall ? 42 : 33) * u}px ${FONT}`; c.fillStyle = now[0] === 'W' || now.startsWith('Seiz') ? C.warm : C.dim; c.fillText(now, tall ? x0 : 270 * u, (tall ? 158 : 84) * u,(tall?930:689)*u); c.globalAlpha = 1;
  // six channels
  const n = 6, H = (y0 - top - 34 * u) / n; c.lineJoin = 'round'; c.lineWidth = Math.max(1, 2 * u); c.strokeStyle = C.trace; for (let i = 0; i < n; i++) { const y = top + H * (i + .5); c.beginPath(); for (let x = x0; x <= x1; x += 2.5 * u) c.lineTo(x, y - wave((x - x0) / u / 46 + s.drift, i, s.a * (.72 + .28 * Math.sin(i * 1.7) ** 2)) * H * (.62 + .34 * s.a)); c.globalAlpha = .82; c.stroke(); c.globalAlpha = 1; }
  // the whole night, with the warning and the seizure marked
  const Y = v => lerp(y1, y0, v); c.fillStyle = '#0b251e'; c.fillRect(x0, y0, x1 - x0, plotH); c.fillStyle = 'rgba(255,213,154,.20)'; c.fillRect(X(WARN), y0, Math.max(X(NIGHT.onset) - X(WARN), 3), plotH); c.strokeStyle = C.dim; c.lineWidth = 1.5 * u; c.setLineDash([7 * u, 7 * u]); c.beginPath(); c.moveTo(x0, Y(NIGHT.line)); c.lineTo(x1, Y(NIGHT.line)); c.stroke(); c.setLineDash([]);
  c.beginPath(); for (let t = 0; t <= NIGHT.long; t += 2) c.lineTo(X(t), Y(risk(t))); c.strokeStyle = C.ink; c.lineWidth = 3 * u; c.stroke(); c.fillStyle = C.warm; c.fillRect(X(NIGHT.onset) - 1.5 * u, y0, 3 * u, plotH);
  c.font = `600 ${(tall ? 35 : 21) * u}px ${FONT}`; c.fillStyle = C.dim;
  c.fillText('Illustrated seizure risk', x0, y0 - 12 * u);
  c.fillText('Warning threshold', x0 + 10 * u, Y(NIGHT.line) - 9 * u);
  c.textAlign = 'right'; c.fillStyle = C.warm;
  c.fillText(`${LEAD} min early`, X(WARN) - 24 * u, y0 + (tall ? 38 : 26) * u);
  c.textAlign = 'left'; c.fillText('Seizure', X(NIGHT.onset) + 50 * u, y0 + (tall ? 38 : 26) * u);
  if(full){
    c.fillStyle=C.dim; c.font=`500 ${(tall?31:19)*u}px ${FONT}`;
    for(let t=0;t<=NIGHT.long;t+=120) {
      c.textAlign=t===0?'left':t===NIGHT.long?'right':'center';
      c.fillText(clock(t),X(t),y1+(tall?31:24)*u);
    }
  }
  c.strokeStyle = C.ink; c.lineWidth = 2.5 * u; c.beginPath(); c.moveTo(X(s.t), y0 - 5 * u); c.lineTo(X(s.t), y1 + 5 * u); c.stroke(); c.beginPath(); c.arc(X(s.t), Y(risk(s.t)), 8 * u, 0, 7); c.fillStyle = C.ink; c.fill();
  if (!full) { c.font = `600 ${22 * u}px ${FONT}`; c.fillStyle = C.dim; c.fillText('Illustration. Not patient data, not the model’s real output.', x0, h - 16 * u); }
  return { x0, x1, y0, y1 };
}

export function eegDemo(ctx, api) {
  let box, cv, c, slide, s, zone, target = 0, held = false, reveal, focus;
  const layout = () => { const r = rect(ctx, api.screen), small = r.w < 640; const b = small ? { x: 12, y: 74, w: innerWidth - 24, h: Math.min(innerHeight - 100, 640) } : r; Object.assign(box.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' }); return b; };
  return {
    start(stage) {
      s = { t: 0, a: 0, drift: 0, dt: 0, words: { now: 'Sleeping quietly', k: 1 } }; target = 60; api.held = s; box = document.createElement('div'); box.style.cssText = `position:fixed;display:flex;flex-direction:column;background:${C.bg};color:${C.ink};font:500 15px/1.4 "CMU Bright",sans-serif;border-radius:10px;overflow:hidden;opacity:0;transition:opacity 1.2s`;
      cv = document.createElement('canvas'); cv.style.cssText = 'flex:1;min-height:0;width:100%;touch-action:none;cursor:ew-resize'; c = cv.getContext('2d'); slide = document.createElement('input'); Object.assign(slide, { type: 'range', min: 0, max: NIGHT.long, step: 1, value: target }); slide.setAttribute('aria-label', 'Time of night'); slide.style.cssText = `margin:2px 2.6%;accent-color:${C.trace};height:26px`; const note = document.createElement('p'); note.style.cssText = `margin:0;padding:2px 3.4% 14px;color:${C.dim}`; note.innerHTML = `<b style="color:${C.ink}">Drag through the night.</b> Illustration only: a made-up signal, not patient data and not the model’s real output. The real model reached 89% out of sample, up to 15 minutes ahead.`;
      box.append(cv, slide, note); stage.append(box);
      reveal = setTimeout(() => { box.style.opacity = 1; }, 820);
      slide.setAttribute('aria-valuetext',clock(target));
      slide.addEventListener('keydown',e=>{if(e.key==='Escape')ctx.app.closeDemo();});
      focus = setTimeout(() => slide.focus({preventScroll:true}),1100);
      const go = v => {
        target = clamp(Math.round(v), 0, NIGHT.long); slide.value = target;
        const event = target >= NIGHT.onset && target <= NIGHT.end ? 'seizure' :
          target >= WARN && target < NIGHT.onset ? `warning, ${NIGHT.onset-target} minutes before seizure` : 'resting';
        slide.setAttribute('aria-valuetext', `${clock(target)}, ${event}`);
      };
      slide.addEventListener('input', () => go(+slide.value));
      const pull = e => {
        if(!zone) return;
        const r = cv.getBoundingClientRect(), k = cv.width / r.width;
        go(span((e.clientX - r.left) * k, zone.x0, zone.x1) * NIGHT.long);
      };
      cv.addEventListener('pointerdown', e => { held = true; cv.setPointerCapture(e.pointerId); pull(e); });
      cv.addEventListener('pointermove', e => held && pull(e));
      cv.addEventListener('lostpointercapture', () => held = false);
      slide.setAttribute('aria-description', `Illustration only. Warning at ${clock(WARN)}, ${LEAD} minutes before onset at ${clock(NIGHT.onset)}.`);
    },
    stop() { clearTimeout(reveal); clearTimeout(focus); box = cv = slide = null; api.held = null; api.screen.material.color.setScalar(.84); held = false; },
    update(t, dt) {
      if (!box) return;
      layout();
      if(ctx.phone)api.screen.material.color.multiplyScalar(Math.exp(-dt*2.7));
      const R = Math.min(devicePixelRatio, 2, 1024 / Math.max(cv.clientWidth, cv.clientHeight));
      const w = Math.round(cv.clientWidth * R), h = Math.round(cv.clientHeight * R);
      if (w < 10 || h < 10) return;
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      s.dt = dt; s.t = damp(s.t, target, 7, dt);
      if(Math.abs(s.t-target)<.1)s.t=target;
      s.a = damp(s.a, storm(s.t), 1.6, dt);
      if(!ctx.calm)s.drift += dt * .35;
      zone = paintNight(c, w, h, s, true);
    },
  };
}
