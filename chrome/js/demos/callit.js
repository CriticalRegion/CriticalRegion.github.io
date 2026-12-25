import { panel } from './aftershock.js';

// All distances, cutoffs and the five-minute clock are local to this fixture.
// Keep seconds and metres separate: missing coverage is not zero running.
const numbers = [31, 42, 53, 14, 25, 68, 34, 56, 47, 79, 12, 16, 71, 29, 39, 44, 61, 88, 57, 66, 33, 52];
const positions = [[-44, 0], [-32, -22], [-32, -7], [-32, 7], [-32, 22],
  [-19, -18], [-19, 0], [-19, 18], [-6, -16], [-6, 1], [-6, 17]];
export const players = numbers.map((number, id) => {
  const team = id < 11 ? 1 : -1, slot = id % 11, [x, z] = positions[slot];
  return { id, number, team, x: x * team, z: z * team, line: !slot ? 'keeper' : slot < 5 ? 'backs' : slot < 8 ? 'midfield' : 'forwards' };
});
export function fixture(seed = 0) {
  return players.map(p => {
    const base = p.line === 'keeper' ? .7 : 5 + (p.id * 7 + seed) % 9;
    return Array.from({ length: 65 }, (_, i) => {
      const missed = (i + p.id * 3) % 17 === 0 || (i >= 60 && p.id === 15 && i < 64);
      const seconds = missed ? 0 : 60 - ((i * 7 + p.id) % 9);
      const factor = i < 55 ? 1 : p.id === 5 + seed % 3 ? (i < 60 ? .56 : .39)
        : p.team === -1 && p.line === 'forwards' ? .62 : .94;
      const metres = seconds / 60 * base * factor * (1 + .24 * Math.sin(i * 1.14 + p.id + seed));
      return { seconds, metres };
    });
  });
}
function rate(records, a, b) {
  let seconds = 0, metres = 0;
  for (let i = a; i < b; i++) {
    if (!records[i]) continue;
    seconds += records[i].seconds; metres += records[i].metres;
  }
  return seconds >= .6 * (b - a) * 60 ? metres * 60 / seconds : null;
}
function stats(track, end) {
  const first = rate(track, 0, 20), recent = rate(track, end - 5, end);
  return { first, recent, drop: first && recent != null ? 1 - recent / first : null };
}
export function settle(call, minute, tracks) {
  if (minute < call.due) return null;
  const who = players[call.id], own = stats(tracks[call.id], call.due);
  const peers = players.filter(p => p.team === who.team && p.line === who.line && p !== who)
    .map(p => stats(tracks[p.id], call.due).drop).filter(v => v != null);
  const line = peers.length ? peers.reduce((a, b) => a + b) / peers.length : null;
  const verdict = own.drop == null || line == null ? 'Not enough data' : own.drop < .25 ? 'Still going'
    : own.drop - line >= .15 ? 'Called it' : 'Game slowed';
  return { ...own, line, verdict };
}
const css = `
.ci{display:grid;grid-template-columns:62% 1fr;background:#101919;color:#f4f1df;font:500 19px/1.29 "CMU Bright",sans-serif}
.ci section,.ci article{padding:24px;min-width:0}
.ci .clock{display:flex;justify-content:space-between;margin:0 0 12px;align-items:baseline}
.ci h2{font:700 39px/1 "CMU Serif",serif;margin:0}
.ci time{font-size:27px;color:#eacc77;font-variant-numeric:tabular-nums}
.ci .grass{aspect-ratio:1.55;position:relative;background:repeating-linear-gradient(90deg,#184835 0 10%,#1d533b 10% 20%);border:2px solid #acbaa4}
.ci .grass:before,.ci .grass:after{content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:18%;aspect-ratio:1;border-radius:50%;border:1px solid #a6cba3}
.ci .grass:after{width:1px;height:100%;background:#a6cba3;border:none}
.ci .area{position:absolute;top:23%;width:12%;height:54%;border:1px solid #9fc1a490}
.ci .area:last-of-type{right:0}
.ci .shirt{position:absolute;left:var(--x);top:var(--z);transform:translate(-50%,-50%);z-index:1;width:54px;height:56px;font-weight:600;font-size:18px;line-height:1}
.ci .shirt b{display:grid;place-items:center;background:var(--shirt);border-radius:50%;width:34px;height:34px;margin:auto;color:#101e22;box-shadow:0 2px 5px #04140995}
.ci .shirt span{display:block;margin-top:2px;text-shadow:1px 1px 2px #000;font-variant-numeric:tabular-nums;font-size:15px}
.ci .shirt:not(:disabled):hover b,.ci .shirt:focus-visible b,.ci .shirt[aria-pressed=true] b{outline:solid 3px #fff;outline-offset:3px}
.ci .shirt:disabled{cursor:default}.ci .shirt[aria-pressed=false]:disabled{opacity:.58}
.ci p{margin:13px 0}.ci article{background:#e6dfc5;color:#14231e;box-shadow:inset 6px 0 19px #76410b25}
.ci article h3{font:700 34px/1 "CMU Serif",serif;margin:8px 0 18px}
.ci small{display:block;font-size:16px}.ci section small{color:#bad1bc}
.ci .again{background:#162e27;color:white;padding:10px 20px;margin:12px 0}
.ci .again:focus-visible{outline-color:#192519}
.ci progress{accent-color:#276d57;width:100%}
.ci.small{display:block;font-size:16px}.ci.small section,.ci.small article{padding:14px}
.ci.small .grass{aspect-ratio:1.08}.ci.small .shirt{width:min(44px,11.9%);height:54px}
.ci.small .shirt b{width:29px;height:29px;font-size:16px}.ci.small .shirt span{font-size:13px}
.ci.small h2,.ci.small article h3{font-size:28px}.ci.small small{font-size:14px}`;
const percent = n => n == null ? '?' : `${n > 0 ? '-' : '+'}${Math.abs(Math.round(n * 100))}%`;

export function start(ctx, stage, mesh, box) {
  const ui = panel(ctx, stage, mesh, 1050, 610, css, `
    <section><div class="clock"><h2>Call It</h2><time>60:00</time></div><div class="grass"></div>
    <p>High-speed metres per tracked minute: <span style="white-space:nowrap">last 5 vs first 20.</span></p>
    <small>Simulation. Made-up match, shirts and tracking data.</small></section>
    <article aria-live="polite"></article>`, 'ci');
  const el = ui.el, grass = el.querySelector('.grass'), clock = el.querySelector('time'), note = el.querySelector('article');
  el.setAttribute('aria-label', 'Call It match tracker');
  let tracks, call, elapsed, seed = 0, result;
  function reset() {
    tracks = fixture(seed++); call = result = null; elapsed = 0; clock.textContent = '60:00'; box.reset();
    grass.innerHTML = '<i class="area"></i><i class="area"></i>' + players.map(p => {
      const trend = percent(stats(tracks[p.id], 60).drop);
      return `<button class="shirt" data-id="${p.id}" ${p.id === 1 ? 'data-first' : ''} aria-pressed="false"
        aria-label="Shirt ${p.number}, ${p.line}, ${trend}" style="--x:${50 + p.x}%;--z:${50 + p.z * 1.52}%;--shirt:${p.team > 0 ? '#c0f8ff' : '#ffad72'}">
        <b>${p.number}</b><span>${trend}</span></button>`;
    }).join('');
    note.innerHTML = `<h3>Who&rsquo;s tiring?</h3><p>Tap a shirt to seal your call. It settles at 65 minutes.</p>
      <p>Look for one player dropping off while the rest of his line keeps up. A whole line slowing down can mean the game has changed.</p>
      <small>Demo rule: a drop of at least 25%, and at least 15 percentage points more than his line. Keepers have no line-mates, so return &ldquo;Not enough data&rdquo;.</small>`;
  }
  el.addEventListener('click', e => {
    const btn = e.target.closest('button'); if (!btn) return;
    if (btn.classList.contains('again')) { reset(); grass.querySelector('[data-first]').focus(); return; }
    if (call) return;
    call = Object.freeze({ id: +btn.dataset.id, due: 65 });
    const p = players[call.id];
    btn.setAttribute('aria-pressed', 'true');
    for (const b of grass.querySelectorAll('button')) b.disabled = true;
    note.innerHTML = `<h3>Sealed: #${p.number}</h3><p>${p.line}. Waiting for minute 65.</p><progress max="5" value="0" aria-label="Minutes tracked"></progress>`;
    box.seal(p.number); ctx.audio.play('clink');
  });
  reset();
  return { update(t, dt) {
    ui.place(); if (!call || result) return;
    elapsed = Math.min(5, elapsed + dt);
    const minute = 60 + Math.floor(elapsed);
    clock.textContent = `${minute}:${String(Math.floor(elapsed * 60) % 60).padStart(2, '0')}`;
    note.querySelector('progress').value = elapsed;
    result = settle(call, minute, tracks);
    if (!result) return;
    const { first, recent, drop, line, verdict } = result;
    const p = players[call.id];
    box.open(verdict); ctx.audio.play('bell');
    note.innerHTML = `<small>#${p.number} &middot; ${p.line} &middot; settled at 65:00</small><h3>${verdict}</h3>
      <p>${drop == null ? 'Too few tracked minutes to compare.' : `First 20: ${first.toFixed(1)} m/min.<br>Last five: ${recent.toFixed(1)} m/min.<br>Change: ${percent(drop)}.`}</p>
      <p>${line == null ? 'No tracked team-mates in this line.' : `Other ${p.line}: ${percent(line)} on average.`}</p>
      <small>${({ 'Called it': 'His drop stands out from the line.', 'Game slowed': 'His team-mates slowed too.', 'Still going': 'His drop did not reach 25%.', 'Not enough data': 'This demo needs 60% tracking coverage in both periods and a line comparison.' })[verdict]}</small>
      <button class="again">New match</button>`;
    note.querySelector('button').focus();
  }, stop() { box.reset(); } };
}
