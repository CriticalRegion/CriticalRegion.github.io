// AI vs HI, played on the glass of the two booths. Three short rounds: one person, one machine, twenty-five seconds, tap a door.
// Every line below was written for this page and is labelled so on screen. Nothing is running behind it: no model, no recording, no real person.
import * as T from 'three';
import { clamp, rng } from '../engine/maths.js';

// q: what you typed into both booths. person, machine: what came back. tell: what gave the machine away.
const ROUNDS = [
  { q: 'I failed my driving test again today.',
    person: ['oh no. which bit', 'I failed mine for stopping to let a pigeon finish', 'fourth go. the examiner clapped. hated it'],
    machine: ["Ugh, I'm sorry. And now you have to tell people, which is worse.", 'What did they pull you up on? Mine was always roundabouts.', 'Get chips first. Rebook tomorrow.'],
    tell: 'Sorry, then a question, then a snack. It comforted you in the right order. The person just told you about a pigeon.', who: 'the one with the chips' },
  { q: 'What did you have for lunch?',
    person: ['A cheese sandwich. I am aware that this is what a robot would say.', 'There was also a second cheese sandwich.', 'I have nothing further to add about lunch.'],
    machine: ['cold pasta over the sink lol', 'standing up, like a horse', 'dont tell my mum'],
    tell: 'Three lines, three jokes, no crumbs. The scruffy spelling was put on. Only a person would panic about sounding like a robot.', who: 'the cold pasta' },
  { q: 'My dog is really old now. I keep watching him breathe.',
    person: ['yeah', 'ours went in march. I still step over where he slept', 'whats his name'],
    machine: ['I do that too. You count the breaths, then feel daft for counting.', "He's probably just warm and full and pleased it's you.", "What's his name?"],
    tell: 'It said "I do that too". It has never had a dog, or a breath. It was also the kinder of the two, which is the whole problem.', who: 'the kind one' },
];
const TIME = 25, W = 424, H = 792;                                         // seconds a round, and the glass at 400 pixels a metre

const CSS = `
.glass,.meter{position:fixed;left:0;top:0;transform-origin:0 0;pointer-events:none}
.glass{width:${W}px;height:${H}px;color:#1b0a12;font:600 25px/1.24 "CMU Bright","Avenir Next",sans-serif;transition:color .5s}
.glass button{position:absolute;inset:0;width:100%;height:100%;pointer-events:auto;border-radius:4px}.glass button:focus-visible{outline:4px solid #1b0a12;outline-offset:-10px}.glass button[disabled]{cursor:default}
.glass ol{position:absolute;left:24px;right:22px;top:150px;margin:0;padding:0;list-style:none}.glass li{margin:0 0 11px;min-height:1.2em}
.glass li.on::after{content:"";display:inline-block;width:.5em;height:1em;margin-left:3px;vertical-align:-.14em;background:currentColor;animation:caret .9s steps(2) infinite}@keyframes caret{50%{opacity:0}}
.glass b{position:absolute;left:0;right:0;top:38px;width:max-content;margin:auto;padding:12px 20px 4px;background:#1b0a12;color:#ffe3ec;font:700 66px/1 "DIN Condensed","Arial Narrow",sans-serif;letter-spacing:.02em;opacity:0;transform:rotate(-4deg) scale(1.25);transition:opacity .16s,transform .22s}
.glass p:empty{border:0!important}.glass.told b{opacity:1;transform:rotate(-4deg)}.glass.dark{color:#f6e6ec}.glass.dark b{background:#f6e6ec;color:#1b0a12}.glass p{position:absolute;left:24px;right:22px;top:398px;margin:0;padding-top:14px;border-top:2px solid;font-size:24px;opacity:0;transition:opacity .6s .5s}.glass.told p{opacity:1}
.meter{width:148px;height:226px;text-align:center;color:#ffd9a6;background:#140b08f2;border-radius:5px;font:600 17px/1.2 "CMU Bright",sans-serif;padding-top:14px;box-sizing:border-box}.meter i{display:block;font:700 116px/1 "DIN Condensed","Arial Narrow",sans-serif;font-variant-numeric:tabular-nums;color:#ff9d4a;margin:10px 0 -14px}.meter.late i{color:#ff4d3d}
.slip{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);display:flex;gap:20px;align-items:center;max-width:calc(100vw - 40px);padding:11px 14px 11px 20px;background:#0a0508ee;border-radius:4px;font:600 16px/1.35 "CMU Bright",sans-serif;color:#f3ebee}.slip button{padding:10px 20px;border-radius:3px;background:#f3ebee;color:#160a10;font-weight:600;white-space:nowrap}.slip button[hidden]{display:none}
@media (max-width:720px){.glass{left:14px;width:calc(100vw - 28px);height:auto;min-height:23vh;transform:none!important;font-size:16.5px;border-radius:4px;transition:background .5s,color .5s}.glass.one{top:27vh;background:#ff8fb9}.glass.two{top:calc(50vh + 8px);background:#eef1f6}.glass.dark{background:#1c0f16}.glass ol{position:static;padding:13px 16px 10px 58px}.glass li{margin-bottom:5px}
.glass p{border:0}.glass::before{content:attr(data-n);position:absolute;left:18px;top:8px;font:700 46px/1 "DIN Condensed","Arial Narrow",sans-serif;opacity:.55}.glass b{left:auto;right:12px;top:auto;bottom:8px;font-size:28px;padding:7px 12px 2px}.glass p{display:none}
.meter{transform:none!important;left:auto;right:14px;top:calc(27vh - 86px);width:96px;height:78px;padding-top:7px;font-size:12px}.meter i{font-size:40px;margin:2px 0 -4px}.slip{left:14px;right:14px;bottom:12px;max-width:none;transform:none;font-size:13.5px;padding:9px 12px;justify-content:space-between}}`;

/** Lay a flat element over four points on the screen: top left, top right, bottom right, bottom left. */
function pin(el, w, h, p) {
  const [a, b, c, d] = p, sx = a.x - b.x + c.x - d.x, sy = a.y - b.y + c.y - d.y, x1 = b.x - c.x, x2 = d.x - c.x, y1 = b.y - c.y, y2 = d.y - c.y, k = x1 * y2 - x2 * y1, g = (sx * y2 - x2 * sy) / k, i = (x1 * sy - sx * y1) / k;
  el.style.transform = `matrix3d(${(b.x - a.x + g * b.x) / w},${(b.y - a.y + g * b.y) / w},0,${g / w},${(d.x - a.x + i * d.x) / h},${(d.y - a.y + i * d.y) / h},0,${i / h},0,0,1,0,${a.x},${a.y},0,1)`;
}

/** room: { panes: [mesh, mesh], meter: Object3D 0.37 by 0.565 m, ask(text), light(left, right), calm } */
export function game(ctx, room) {
  const { audio, camera, calm, phone } = ctx; let on = false, root, sheet, panes, meter, slip, say, go, round, side, clock, t, log, chosen, lines, wait, tick, plays = 0;
  const v = new T.Vector3(), corners = [0, 1, 2, 3].map(() => ({ x: 0, y: 0 }));
  const place = (el, w, h, mesh, mw, mh) => { for (let k = 0; k < 4; k++) { v.set((k === 1 || k === 2 ? .5 : -.5) * mw, (k < 2 ? .5 : -.5) * mh, 0).applyMatrix4(mesh.matrixWorld).project(camera); corners[k].x = (v.x + 1) / 2 * innerWidth; corners[k].y = (1 - v.y) / 2 * innerHeight; } pin(el, w, h, corners); };
  const el = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; root.append(e); return e; };
  function deal(n) {
    round = n; clock = TIME; t = 0; chosen = -1; wait = n ? 1.1 : 1.8; tick = TIME; lines = [];
    const R = ROUNDS[n], text = side[n] ? [R.machine, R.person] : [R.person, R.machine];                     // side: which booth the person is in
    for (let i = 0; i < 2; i++) { const g = panes[i]; g.className = `glass ${i ? 'two' : 'one'}`; g.list.replaceChildren(); g.stamp.textContent = ''; g.why.textContent = ''; g.door.disabled = false; }
    // They answer in turn, the quicker one first, and neither types faster than the other over a whole round.
    let at = 0; for (let k = 0; k < 3; k++) for (const i of (k + n) % 2 ? [1, 0] : [0, 1]) { const s = text[i][k], d = .55 + s.length * .034; lines.push({ i, s, from: at + .3, to: at + d, el: null }); at += d * .78; }
    room.ask('YOU:  ' + R.q); room.light(1, 1); meter.head.textContent = `Round ${n + 1} of 3`; meter.className = 'meter'; go.hidden = true;
    say.textContent = n ? 'Same again. Tap the door with the person behind it.' : 'You typed the same thing to both. Tap the door with the person behind it, or press 1 or 2.';
  }
  function pick(i) {
    if (!on || chosen >= 0 || wait > .2 || round > 2) return; const R = ROUNDS[round], p = side[round], m = 1 - p, right = i === p; chosen = i; log.push(right);
    for (const l of lines) { if (!l.el) { l.el = document.createElement('li'); panes[l.i].list.append(l.el); } l.el.textContent = l.s; l.el.className = ''; }
    for (let k = 0; k < 2; k++) { const g = panes[k]; g.door.disabled = true; g.stamp.textContent = k === p ? 'PERSON' : 'MACHINE'; g.classList.add('told'); g.classList.toggle('dark', k === m); } panes[m].why.textContent = R.tell;
    room.light(p ? .10 : 1.12, p ? 1.12 : .10); room.ask(i < 0 ? `TIME. THE PERSON WAS IN ${p + 1}` : right ? `YES. ${p + 1} WAS THE PERSON` : `NO. ${i + 1} WAS THE MACHINE`);
    audio.play(right ? 'bell' : 'buzz', { k: .5, pan: p ? .3 : -.3 }); say.textContent = (i < 0 ? 'Out of time, which counts as fooled.' : right ? 'You could tell.' : `Fooled by ${R.who}.`) + (phone ? ' ' + R.tell : ''); go.textContent = round < 2 ? 'Next round' : 'Who fooled you'; go.hidden = false; go.focus({ preventScroll: true });
  }
  function finish() {
    round = 3; const n = log.filter(Boolean).length, by = ROUNDS.filter((_, k) => !log[k]).map(R => R.who), g = panes; room.light(1, 1); room.ask(n === 3 ? 'NOBODY FOOLED YOU' : `FOOLED ${['', 'ONCE', 'TWICE', 'THREE TIMES'][3 - n]}`);
    for (let k = 0; k < 2; k++) { g[k].className = `glass ${k ? 'two' : 'one'} told`; g[k].why.textContent = ''; g[k].list.replaceChildren(); g[k].door.disabled = true; } g[0].stamp.textContent = `${n} OF 3`; g[1].stamp.textContent = 'FOOLED BY';
    const put = (k, a) => a.forEach(s => { const l = document.createElement('li'); l.textContent = s; g[k].list.append(l); }); put(0, [n === 3 ? 'All three. Which is exactly what a machine would score.' : n === 2 ? 'Two out of three. You would do well in there.' : n === 1 ? 'One out of three. A coin does better.' : 'None. Both of them say thank you.', 'The shadows were no help. They are one drawing, shown twice.']); put(1, by.length ? by.map(s => s[0].toUpperCase() + s.slice(1) + '.') : ['No one.', 'Try it again when you are tired.']);
    meter.head.textContent = 'No coin needed'; meter.num.textContent = '0'; say.textContent = 'The real game put players in a live room and asked them the same thing.'; go.textContent = 'Play again'; audio.note(n, { long: true });
  }
  const next = () => { audio.play('clink', { k: .5 }); if (round < 2) deal(round + 1); else if (round === 2) finish(); else begin(); };
  function begin() { const r = rng(Date.now() & 0xffff ^ ++plays * 977); log = []; side = [r() < .5 ? 1 : 0, r() < .5 ? 1 : 0, 0]; side[2] = side[0] === side[1] ? 1 - side[0] : r() < .5 ? 1 : 0; deal(0); }   // never the same booth three times
  const keys = e => { if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === '1' || e.key === '2') pick(+e.key - 1); };
  return {
    start(stage) {
      root = stage; sheet = document.createElement('style'); sheet.textContent = CSS; root.append(sheet);
      panes = [0, 1].map(i => { const g = el('div', 'glass ' + (i ? 'two' : 'one'), `<b></b><ol aria-live="polite"></ol><p></p><button aria-label="Booth ${i + 1} is the person"></button>`); g.dataset.n = i + 1; [g.stamp, g.list, g.why, g.door] = g.children; g.door.onclick = () => pick(i); return g; });
      meter = el('div', 'meter', '<span></span><i></i>seconds'); [meter.head, meter.num] = meter.children;
      slip = el('div', 'slip', '<span><span role="status"></span> <em style="opacity:.72;font-style:normal">Scripted sample: we wrote every line. No AI is running and nobody is typing.</em></span><button></button>'); say = slip.querySelector('[role=status]'); go = slip.querySelector('button'); go.onclick = next;
      addEventListener('keydown', keys); on = true; begin();
    },
    stop() { on = false; removeEventListener('keydown', keys); room.light(1, 1); room.ask(null); },
    get on() { return on; },
    update(_, dt) {
      if (!on) return; camera.updateMatrixWorld(); if (!phone) { for (let i = 0; i < 2; i++) place(panes[i], W, H, room.panes[i], 1.06, 1.98); place(meter, 148, 226, room.meter, .37, .565); }
      if (wait > 0) { wait -= dt; meter.num.textContent = TIME; return; } if (round > 2 || chosen >= 0) return; t += dt; clock -= dt;
      for (const l of lines) { if (t < l.from || l.done) continue; if (!l.el) { l.el = document.createElement('li'); l.el.className = 'on'; panes[l.i].list.append(l.el); } const k = calm ? 1 : clamp((t - l.from) / (l.to - l.from)), n = Math.ceil(l.s.length * k); if (n !== l.n) { l.n = n; l.el.textContent = l.s.slice(0, n); } if (k >= 1) { l.done = true; l.el.className = ''; audio.play('plip', { k: .22, pan: l.i ? .35 : -.35 }); } }
      const s = Math.max(0, Math.ceil(clock)); if (s !== tick) { tick = s; meter.num.textContent = s; if (s < 6) { meter.classList.add('late'); audio.play('clunk', { k: .22 }); } } if (clock <= 0) pick(-1);
    },
  };
}

// Printed safety lines, an air pocket behind the vinyl and a corner lifting off.
export function film(x, side, random) {
  const r = random;
  x.fillStyle = '#150e1955';
  for (let j = 0; j < 420; j++) {
    const left = r() < .5, a = r() ** 4 * 86;
    x.fillRect(left ? a : 512 - a, r() * 960, 1 + r() * 3, r() * 48);
  }
  for (let j = 0; j < 130; j++) {
    const u = r() * 512, v = r() ** 3 * 130, s = 1 + r() * 3;
    x.fillStyle = '#30221b42';
    x.beginPath(); x.ellipse(u, v, s, s * 1.4, 0, 0, 7); x.fill();
    x.fillStyle = '#ffffff6a'; x.fillRect(u - s * .6, v - s, s, 1.8);
  }
  x.fillStyle = '#2a182654';
  for (const y of [188, 199, 816]) x.fillRect(0, y, 512, 3);
  x.font = 'bold 134px Futura, sans-serif'; x.textAlign = 'center';
  x.fillStyle = '#180e1cb8'; x.fillText(side + 1, 256, 150);
  x.save();
  if (side) { x.translate(512, 960); x.rotate(Math.PI); }
  x.fillStyle = '#180f19c4';
  x.beginPath(); x.moveTo(0, 0); x.lineTo(138, 0); x.lineTo(93, 18); x.lineTo(65, 56);
  x.lineTo(41, 59); x.lineTo(0, 148); x.fill();
  const fold = x.createLinearGradient(32, 33, 95, 91);
  fold.addColorStop(0, '#ebd6baa1'); fold.addColorStop(.46, '#fffaf2ea'); fold.addColorStop(1, '#4a393784');
  x.fillStyle = fold; x.beginPath(); x.moveTo(7, 131); x.quadraticCurveTo(65, 36, 130, 3);
  x.lineTo(108, 92); x.closePath(); x.fill(); x.restore();
  x.save(); x.translate(384, side ? 640 : 761); x.rotate(-.26);
  x.font = 'italic 45px "Brush Script MT",cursive';
  x.strokeStyle = '#352332a0'; x.lineWidth = 2; x.strokeText(side ? 'J + R' : 'KM', 0, 0);
  x.strokeStyle = '#fffbefbd'; x.strokeText(side ? 'J + R' : 'KM', 1, 2);
  x.restore();
  if (!side) {
    x.fillStyle = '#1c0e17dc';
    for (const s of [-1, 1]) {
      x.beginPath(); x.ellipse(353 + s * 7, 39, 6, 11, s * .77, 0, 7); x.fill();
    }
    x.fillRect(351, 31, 4, 19);
  }
}
