// The advertisements that have been pasted up on the hoarding. Every one of them sells the same thing: the name.
//   const a = await loadAdvert('polish');            its typefaces
//   const dot = printAdvert(canvas, 'polish', whole) paints it. dot = { x, y, r, reach } in canvas pixels. Without `whole` the i is bare: no dot, no outline, no shadow, no gap
// Units are metres on a board 26 m wide. 0,0 is the middle of the board and y goes down. `e.b` is half its height.
import { face, loadFace } from '../engine/signs.js';
import { rng } from '../engine/maths.js';

const TAU = Math.PI * 2, SUBJECT = 'Economics, Finance and Data Science', PLACE = 'Imperial College London';
const font = k => face(k).replace('200px', '100px');

// ---- the pen ----
function pen(x, W, H, whole) {
  const k = W / 26, e = { x, b: H / k / 2, whole, dot: null };
  x.setTransform(k, 0, 0, k, W / 2, H / 2); x.lineJoin = 'round'; x.lineCap = 'round'; x.textBaseline = 'alphabetic';
  e.fill = c => { x.fillStyle = c; x.fillRect(-13.5, -e.b - .5, 27, e.b * 2 + 1); };
  e.linear = (x0, y0, x1, y1, stops) => { const g = x.createLinearGradient(x0, y0, x1, y1); stops.forEach(([a, c]) => g.addColorStop(a, c)); return g; };
  e.radial = (X, Y, r0, r1, stops) => { const g = x.createRadialGradient(X, Y, r0, X, Y, r1); stops.forEach(([a, c]) => g.addColorStop(a, c)); return g; };
  e.width = (s, f, size, track = 0) => { x.font = font(f); x.letterSpacing = track * 100 + 'px'; const w = x.measureText(s).width / 100 * size; x.letterSpacing = '0px'; return w - track * size; };
  e.size = (s, f, w, track = 0) => w / e.width(s, f, 1, track);
  // text(…, { fill, stroke, line, align, track, dx, dy }). Gradients are given in letter heights: 0 is the baseline, -1 the top of the type
  e.text = (s, f, X, Y, size, o = {}) => {
    x.save(); x.translate(X + (o.dx || 0), Y + (o.dy || 0)); x.scale(size / 100, size / 100); x.font = font(f); x.letterSpacing = (o.track || 0) * 100 + 'px'; x.textAlign = 'left';
    const w = e.width(s, f, 100, o.track || 0), at = o.align === 'centre' ? -w / 2 : o.align === 'right' ? -w : 0; x.font = font(f); x.letterSpacing = (o.track || 0) * 100 + 'px';
    if (o.stroke) { x.strokeStyle = o.stroke; x.lineWidth = o.line * 100 / size; x.strokeText(s, at, 0); }
    if (o.fill) { x.fillStyle = Array.isArray(o.fill) ? e.linear(0, -100 * (o.top ?? .74), 0, 100 * (o.low ?? 0), o.fill) : o.fill; x.fillText(s, at, 0); }
    x.restore(); x.letterSpacing = '0px'; return w;
  };
  // where the dot of the i in Sanjiv would be, in metres, for a word starting at X, Y
  e.find = (f, X, Y, size, o = {}) => {
    const c = document.createElement('canvas'), q = c.getContext('2d', { willReadFrequently: true }), n = 420; c.width = c.height = n; q.font = font(f).replace('100px', '240px'); q.fillStyle = '#fff'; q.fillText('i', 120, 330);
    const D = q.getImageData(0, 0, n, n).data, row = j => { let a = n, b = -1; for (let i = 0; i < n; i++) if (D[(j * n + i) * 4 + 3] > 120) { a = Math.min(a, i); b = i; } return [a, b]; };
    let j = 0; while (j < n && row(j)[1] < 0) j++; const j0 = j; let a = n, b = 0; while (j < n && row(j)[1] >= 0 && j - j0 < 90) { const r = row(j); a = Math.min(a, r[0]); b = Math.max(b, r[1]); j++; }
    const lead = e.width('Sanj', f, size, o.track || 0) + (o.track || 0) * size;
    return [X + lead + ((a + b + 1) / 2 - 120) / 240 * size, Y + ((j0 + j) / 2 - 330) / 240 * size, Math.max(b - a + 1, j - j0) / 480 * size];
  };
  /** Say where the dot is. draw() is only called while the dot is still on the poster. */
  // `reach` is how far from its middle anything belonging to the dot goes. All of it must be drawn in draw(), or something dot-shaped stays behind
  e.mark = (X, Y, r, reach, draw) => { const m = x.getTransform(); e.dot = { x: m.a * X + m.c * Y + m.e, y: m.b * X + m.d * Y + m.f, r: r * k, reach: reach * k }; if (whole) draw(X, Y, r); };
  e.disc = (X, Y, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(X, Y, r, 0, TAU); x.fill(); };
  e.ball = (X, Y, r) => {                                                                      // a chrome ball: sky above, a dark horizon, warm ground below
    e.disc(X, Y, r, e.linear(0, Y - r, 0, Y + r, [[0, '#f4fbff'], [.3, '#a9cde8'], [.47, '#3a5b80'], [.52, '#10182a'], [.6, '#5d3823'], [.8, '#d79a58'], [1, '#fff1d6']]));
    x.fillStyle = '#fff'; x.beginPath(); x.ellipse(X - r * .34, Y - r * .46, r * .27, r * .15, -.6, 0, TAU); x.fill();
  };
  e.glint = (X, Y, r, c = '#fff') => { x.fillStyle = c; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 - TAU / 4, l = i % 2 ? r * .10 : i % 4 ? r * .62 : r; x.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); } x.fill(); };
  e.burst = (X, Y, r, n, deep, c) => { x.fillStyle = c; x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, l = i % 2 ? r * (1 - deep) : r; x.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); } x.fill(); };
  e.rays = (X, Y, n, c, turn = 0) => { x.fillStyle = c; for (let i = 0; i < n; i++) { const a = turn + i * TAU / n, d = TAU / n / 4; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a - d) * 40, Y + Math.sin(a - d) * 40); x.lineTo(X + Math.cos(a + d) * 40, Y + Math.sin(a + d) * 40); x.fill(); } };
  e.skyline = (seed, base, low, high, c, lit) => { const r = rng(seed); for (let X = -13.6; X < 13.6;) { const w = .7 + r() * 1.7, h = low + r() ** 1.7 * (high - low), y = base - h; x.fillStyle = c; x.fillRect(X, y, w + .02, h + 9); if (r() > .6) x.fillRect(X + w * .45, y - .5 - r() * .7, .07, 1.3); if (r() > .72) x.fillRect(X + w * .2, y - .28, w * .6, .3); if (lit) { x.fillStyle = lit; for (let j = y + .32; j < base + 2; j += .34) for (let i = X + .16; i < X + w - .2; i += .27) if (r() > .66) x.fillRect(i, j, .12, .17); } X += w; } };
  return e;
}

// The j of the badge script (Mr Dafoe, Open Font Licence) in its two parts, so that its dot can sit squarely over the j. Left where the
// script leans it, it hangs over the i, and the i looks as if it still had its dot
const J = { stem: 'M199 -341L242 -339Q255 -338 255 -330Q255 -326 223.5 -283.5Q192 -241 126.5 -149Q61 -57 19 2.5Q-23 62 -70.5 127Q-118 192 -152.5 231.5Q-187 271 -224 306Q-293 370 -363 370Q-376 370 -398.5 355Q-421 340 -421 311.5Q-421 283 -368 217.5Q-315 152 -241.5 97Q-168 42 -120 42Q-116 42 -116 44Q-115 46 -113.5 46Q-112 46 -109 43L171 -326Q178 -341 199 -341ZM-354 310Q-328 310 -226 189.5Q-124 69 -124 59Q-124 57 -126 57Q-148 57 -252.5 166.5Q-357 276 -357 307Q-357 310 -354 310Z',
  dot: 'M333 -517Q343 -517 346 -513Q360 -496 360 -485.5Q360 -475 354 -467.5Q348 -460 339.5 -450.5Q331 -441 305.5 -424.5Q280 -408 256 -408Q238 -411 238 -430Q238 -460 274 -488.5Q310 -517 333 -517Z' };

// ---- the advertisements ----
export const ADVERTS = {
  // Metal polish, about 1958. The name is a car badge, and the dot of the i is the only thing on the poster that is really chrome.
  polish: { faces: ['adbadge', 'adround', 'adsans'], draw(e) {
    const { x } = e, red = '#c7331d'; e.fill(red); e.rays(-3, 1.4, 26, '#d9502c', .06); x.fillStyle = e.radial(-3, .6, 2, 17, [[0, '#ffb35a55'], [.5, '#ffb35a00'], [1, '#3a0508aa']]); x.fillRect(-13.5, -8, 27, 16);
    x.save(); x.rotate(-.085);
    const f = 'adbadge', s = e.size('Sanjıv', f, 13.2), X = -9.7, Y = 1.0, gap = .46, w = t => e.width(t, f, s), chrome = [[0, '#f7fcff'], [.26, '#a5cbe8'], [.47, '#3f6490'], [.55, '#0f1728'], [.60, '#5a3522'], [.76, '#c98a4a'], [.92, '#ffe6bb'], [1, '#fff8e6']];
    const j = (d, X0, Y0, o) => { x.save(); x.translate(X0 + (o.dx || 0), Y0 + (o.dy || 0)); x.scale(s / 1000, s / 1000); const P = new Path2D(d); if (o.stroke) { x.strokeStyle = o.stroke; x.lineWidth = o.line * 1000 / s; x.stroke(P); } if (o.fill) { x.fillStyle = e.linear(0, -1000 * o.top, 0, 1000 * o.low, o.fill); x.fill(P); } x.restore(); };
    const name = o => { e.text('San', f, X, Y, s, o); const at = X + w('Sanj') - w('j'); j(J.stem, at, Y, o); j(J.dot, at - .078 * s, Y - .012 * s, o); e.text('ı', f, X + w('Sanj') + gap, Y, s, o); e.text('v', f, X + w('Sanjı') + gap * 1.35, Y, s, o); };
    x.strokeStyle = '#1b1a2b'; x.lineWidth = 1.7; x.beginPath(); x.moveTo(-2, 3.12); x.lineTo(11.1, 3.12); x.stroke();
    for (const [stroke, line, dx, dy] of [['#1a0a10', 1.05, .22, .30], ['#f6e3b8', .74, 0, 0], ['#1b1a2b', .34, 0, 0]]) name({ stroke, line, dx, dy });
    name({ fill: chrome, top: .78, low: .12 });
    const [ix, dy] = e.find(f, X, Y, s), dx = ix + gap, r = .47;
    e.text('KARTHIKEYAN', 'adround', 1.0, 3.55, e.size('KARTHIKEYAN', 'adround', 9.9, .06), { fill: '#f6e3b8', track: .06 });
    e.mark(dx, dy, r, r + 1.2, (a, b, c) => { e.glint(a + 1.0, b - .1, .62); e.disc(a + .1, b + .14, c + .30, '#1a0a10'); e.disc(a, b, c + .24, '#f6e3b8'); e.disc(a, b, c + .07, '#1b1a2b'); e.ball(a, b, c); });
    e.glint(-9.3, -1.9, .95); x.restore();
    e.burst(8.4, -1.6, 2.5, 22, .14, '#1b1a2b'); e.burst(8.3, -1.72, 2.5, 22, .14, '#f0b429');
    x.save(); x.translate(8.3, -1.72); x.rotate(.12); x.scale(.92, .92); e.text('14', 'adround', 0, .22, 2.5, { fill: '#1b1a2b', align: 'centre' }); e.text('PROJECTS', 'adround', 0, 1.05, .66, { fill: '#1b1a2b', align: 'centre', track: .06 }); x.restore();
    e.text(SUBJECT, 'adsans', -10.9, -3.38, .78, { fill: '#f6e3b8' }); e.text(PLACE, 'adsans', -11.1, 3.24, .64, { fill: '#f6e3b8' });
  } },

  // A soft drink, about 1949. A bottle cap six metres across.
  soda: { faces: ['adscript', 'adsans', 'adround'], draw(e) {
    const { x } = e, teal = '#0f5a55', cherry = '#bf2a22', cream = '#f3e4c0'; e.fill(teal); e.rays(0, 0, 40, '#15675f');
    x.fillStyle = '#08332f'; x.beginPath(); for (let i = 0; i <= 240; i++) { const a = i / 240 * TAU, l = 6.85 + .17 * Math.cos(a * 30); x.lineTo(.16 + Math.cos(a) * l, .22 + Math.sin(a) * l); } x.fill();
    x.fillStyle = cream; x.beginPath(); for (let i = 0; i <= 240; i++) { const a = i / 240 * TAU, l = 6.85 + .17 * Math.cos(a * 30); x.lineTo(Math.cos(a) * l, Math.sin(a) * l); } x.fill(); e.disc(0, 0, 6.2, cherry); x.strokeStyle = cream; x.lineWidth = .09; x.beginPath(); x.arc(0, 0, 5.85, 0, TAU); x.stroke();
    x.save(); x.translate(0, -.45); x.scale(.93, .93); x.rotate(-.07); const f = 'adscript', s = e.size('Sanjıv Karthikeyan', f, 23.2), X = -11.7, Y = .95;
    const tail = () => { x.beginPath(); x.moveTo(11.35, .86); x.bezierCurveTo(12.6, 2.4, 9, 2.75, 3, 2.62); x.bezierCurveTo(-1, 2.5, -4.5, 2.65, -8.2, 3.35); x.bezierCurveTo(-4.5, 3.4, -1, 3.62, 3, 3.62); x.bezierCurveTo(10, 3.75, 13.2, 2.8, 11.35, .86); x.closePath(); };
    x.save(); x.translate(.15, .2); tail(); x.strokeStyle = x.fillStyle = '#3a0c10'; x.lineWidth = .3; x.stroke(); x.fill(); x.restore(); e.text('Sanjıv Karthikeyan', f, X, Y, s, { stroke: '#3a0c10', line: .55, dx: .13, dy: .18 });
    tail(); x.fillStyle = cream; x.fill(); e.text('Sanjıv Karthikeyan', f, X, Y, s, { fill: cream });
    const [dx, dy, dr] = e.find(f, X, Y, s), r = Math.max(dr, .34); e.mark(dx, dy, r, r + .50, (a, b, c) => { e.disc(a + .13, b + .18, c + .26, '#3a0c10'); e.disc(a, b, c + .02, cream); });
    x.save(); x.translate(3.1, 3.33); x.rotate(-.004); e.text(SUBJECT, 'adsans', 0, 0, .74, { fill: '#3a0c10', align: 'centre' }); x.restore(); x.restore();
    e.text('FOURTEEN PROJECTS', 'adround', 0, -3.15, .7, { fill: cream, align: 'centre', track: .05 }); e.text('OPEN ALL NIGHT', 'adround', 0, 3.88, .72, { fill: cream, align: 'centre', track: .06 });
    e.text('Imperial', 'adsans', -11.1, 3.05, .7, { fill: cream }); e.text('College London', 'adsans', -11.1, 3.88, .7, { fill: cream });
  } },

  // A fight bill off a letterpress, wood type and three colours of ink bleeding into each other on the roller.
  bout: { faces: ['adslab', 'adthin'], draw(e) {
    const { x } = e, ink = '#191512'; e.fill(e.linear(-13, 0, 13, 0, [[0, '#f0b323'], [.3, '#ee7a2a'], [.55, '#dd3f4b'], [.8, '#8a4a8c'], [1, '#2d6c9c']])); x.fillStyle = e.linear(0, -6, 0, 6, [[0, '#fff2c844'], [.5, '#fff2c800'], [1, '#fff2c822']]); x.fillRect(-13.5, -8, 27, 16);
    x.save(); x.translate(0, -.4); x.scale(.9, .82); const a = e.size('Sanjıv', 'adslab', 13.1), k = e.size('Karthikeyan', 'adslab', 24.3), Y = -.25, y2 = 3.45; e.text('Sanjıv', 'adslab', -12.2, Y, a, { fill: ink }); e.text('Karthikeyan', 'adslab', -12.2, y2, k, { fill: ink });
    const [dx, dy, r] = e.find('adslab', -12.2, Y, a); e.mark(dx, dy, r, r + .05, (p, q, c) => e.disc(p, q, c, ink));
    let y = -3.05; for (const [s, h] of [['ECONOMICS', 1], ['v FINANCE', 1], ['v DATA SCIENCE', 1]]) { const z = e.size(s, 'adthin', 9.9); const cap = Math.min(z, 1.95); x.save(); x.translate(2.1, y + .15); x.scale(z / cap, 1); e.text(s, 'adthin', 0, 0, cap, { fill: ink }); x.restore(); y += 1.62; }
    x.restore(); x.fillStyle = ink; x.fillRect(-13.5, e.b - .7, 27, 2); e.text('FOURTEEN PROJECTS', 'adthin', -10.95, 3.88, 1.0, { fill: ink, track: .04 }); e.text('IMPERIAL COLLEGE LONDON', 'adthin', 5.4, 3.88, 1.0, { fill: ink, align: 'right', track: .04 });
  } },

  // Modern, about 1966. One word, one colour, one dot.
  modern: { faces: ['admodern', 'adsans'], draw(e) {
    const { x } = e; e.fill('#e2532a'); const f = 'admodern', t = -.055, s = e.size('sanjıv', f, 20.8, t), X = -10.9, Y = 1.55; e.text('sanjıv', f, X, Y, s, { fill: '#f4e8cd', track: t });
    const lead = e.width('sanj', f, s, t) + t * s, [ix, iy] = e.find(f, 0, Y, s, { track: t }), dx = X + lead + (ix - e.width('Sanj', f, s, t) - t * s), r = .95; e.mark(dx, iy - .2, r, r + .05, (a, b, c) => e.disc(a, b, c, '#15120f'));
    e.text('karthikeyan', f, -10.8, 3.6, e.size('karthikeyan', f, 11.3, -.045), { fill: '#15120f', track: -.045 }); ['Economics, Finance', 'and Data Science', PLACE].forEach((l, i) => e.text(l, 'adsans', 4.15, 2.5 + i * .72, .63, { fill: '#15120f' }));
  } },

  // A railway poster. The dot of the i is the moon over the city.
  travel: { faces: ['addeco', 'adround'], draw(e) {
    const { x } = e; const sky = ['#122546', '#1d3a5f', '#3b4f74', '#8a5a6c', '#d0704a', '#f0a04b']; sky.forEach((c, i) => { x.fillStyle = c; x.fillRect(-13.5, -e.b + (i ? .5 + i * 1.75 : -1), 27, 14); });
    const f = 'addeco', s = e.size('Sanjıv', f, 16.2), X = -10.9, Y = .3, [dx, dy] = e.find(f, X, Y, s), r = .8, my = dy - .08; if (e.whole) for (const [q, c] of [[3.4, '#ffffff0d'], [2.4, '#ffffff14'], [1.55, '#ffffff1f']]) e.disc(dx, my, q, c);
    e.skyline(7, 3.9, 1.4, 4.4, '#7e4a55'); e.skyline(19, 4.1, 1, 3.3, '#3b2f4d', '#f0a04b'); e.skyline(31, 4.6, .7, 2.2, '#131a30', '#ffd27a');
    e.text('Sanjıv', f, X, Y, s, { fill: '#0e1830', dx: .16, dy: .2 }); e.text('Sanjıv', f, X, Y, s, { fill: '#fbeecb' }); e.mark(dx, my, r, 3.45, (a, b, c) => { e.disc(a, b, c, '#fff0b8'); e.disc(a - .25, b - .1, c * .2, '#f1d98e'); e.disc(a + .28, b + .3, c * .13, '#f1d98e'); });
    const n = e.size('KARTHIKEYAN', 'addeco', 16, .1); e.text('KARTHIKEYAN', 'addeco', -10.8, 2.72, n, { fill: '#0e1830', dx: .1, dy: .13, track: .1 }); e.text('KARTHIKEYAN', 'addeco', -10.8, 2.72, n, { fill: '#fbeecb', track: .1 });
    x.fillStyle = '#fbeecb'; x.fillRect(-13.5, 3.05, 27, 4); ['Economics,', 'Finance and', 'Data Science'].forEach((l, i) => e.text(l, 'adround', 6.4, -1.85 + i * .98, .82, { fill: '#fbeecb' })); e.text('FOURTEEN PROJECTS', 'adround', -10.8, 3.84, .7, { fill: '#122546', track: .04 }); e.text(PLACE.toUpperCase(), 'adround', 10.9, 3.84, .7, { fill: '#122546', align: 'right', track: .04 });
  } },

  // A creature feature. It came off the poster.
  matinee: { faces: ['adlurid', 'adbrush', 'adthin'], draw(e) {
    const { x } = e; e.fill(e.linear(0, -6, 0, 6, [[0, '#0d1a1c'], [.35, '#174a46'], [.68, '#b7b43a'], [1, '#f2dc55']]));
    x.save(); x.globalAlpha = .28; for (const [a, w] of [[-2.25, .11], [-1.9, .09], [-1.2, .1], [-.85, .12]]) { x.fillStyle = '#f7f0a0'; x.beginPath(); x.moveTo(3, 6); x.lineTo(3 + Math.cos(a - w) * 20, 6 + Math.sin(a - w) * 20); x.lineTo(3 + Math.cos(a + w) * 20, 6 + Math.sin(a + w) * 20); x.fill(); } x.restore();
    e.skyline(12, 5.6, 1, 3.4, '#123634'); e.skyline(44, 6, .6, 2.3, '#0a1517', '#f2dc55');
    const blob = () => { x.beginPath(); x.moveTo(5.3, 6.6); x.bezierCurveTo(6.6, 4, 5.4, 3, 6.9, .6); x.bezierCurveTo(6, .5, 4.7, -.6, 4.0, -2.2); x.bezierCurveTo(3.6, -3.2, 4.9, -3.5, 5.2, -2.5); x.bezierCurveTo(5.7, -1.2, 6.8, -.8, 7.6, -.9); x.bezierCurveTo(7, -3, 7.6, -4.7, 9.2, -4.7); x.bezierCurveTo(10.8, -4.7, 11.4, -3, 10.8, -.9); x.bezierCurveTo(11.8, -.8, 12.3, -1.7, 12.4, -2.7); x.bezierCurveTo(12.5, -3.7, 13.8, -3.4, 13.6, -2.2); x.bezierCurveTo(13.4, -.3, 12.4, .8, 11.5, .9); x.bezierCurveTo(12.6, 3, 11.8, 4, 13.2, 6.6); x.closePath(); };
    x.save(); x.translate(1.0, .4); x.scale(.77, .95); blob(); x.strokeStyle = '#0a1517'; x.lineWidth = .3; x.stroke(); x.fillStyle = e.linear(0, -4.8, 0, 6, [[0, '#f8fdff'], [.17, '#a9d3dc'], [.31, '#2f5b66'], [.36, '#0a1517'], [.45, '#4d5e2c'], [.62, '#d9d153'], [.72, '#fffbd0'], [.78, '#37503c'], [1, '#0a1517']]); x.fill(); x.fillStyle = '#ffffffdd'; x.beginPath(); x.ellipse(8.5, -3.6, .5, .26, -.7, 0, TAU); x.fill(); x.restore(); x.fillStyle = '#0a1517'; x.fillRect(-13.5, 2.95, 27, 4);
    x.save(); x.transform(1, -.05, 0, 1, 0, 0); const f = 'adlurid', put = (str, X, Y, s) => { for (let i = 14; i > 0; i--) e.text(str, f, X, Y, s, { fill: i > 12 ? '#0a1517' : '#6d1410', stroke: i > 12 ? '#0a1517' : '#6d1410', line: .22, dx: i * .04, dy: i * .05 }); e.text(str, f, X, Y, s, { stroke: '#0a1517', line: .3 }); e.text(str, f, X, Y, s, { fill: [[0, '#ffe45c'], [.5, '#f58a24'], [1, '#d62a1a']], top: .72 }); };
    const s = e.size('Sanjıv', f, 11.2), X = -10.9, Y = -.8; put('Sanjıv', X, Y, s); put('Karthikeyan', -10.9, 1.75, e.size('Karthikeyan', f, 13.6)); const [dx, dy, r] = e.find(f, X, Y, s); e.mark(dx, dy, r, r + 1.05, (a, b, c) => { for (let i = 14; i > 0; i--) e.disc(a + i * .04, b + i * .05, c + .11, '#6d1410'); e.disc(a, b, c + .15, '#0a1517'); e.disc(a, b, c, '#ffc63e'); }); x.restore();
    e.text('It came off the poster!', 'adbrush', -10.9, 3.82, .92, { fill: '#ffe45c' }); e.text(SUBJECT.toUpperCase(), 'adthin', 11, 3.85, .88, { fill: '#fff6c9', align: 'right', track: .04 }); e.text('FOURTEEN', 'adthin', .75, -3.05, 1.0, { fill: '#fff6c9', track: .03 }); e.text('PROJECTS', 'adthin', .75, -2.13, 1.0, { fill: '#fff6c9', track: .03 });
  } },
};

export const loadAdvert = k => Promise.all((ADVERTS[k] || ADVERTS.polish).faces.map(loadFace));
export function printAdvert(canvas, k, whole = false) {
  const x = canvas.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, canvas.width, canvas.height); const e = pen(x, canvas.width, canvas.height, whole);
  (ADVERTS[k] || ADVERTS.polish).draw(e); return e.dot;
}
