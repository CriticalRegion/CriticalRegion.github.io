// The coordinator's table. A small, honest version of Aftershock: 340 made-up residents, a roll call, a queue that needs
// a person to say yes, and beds given out all together, hard rules first. Everything runs here in the page.
import { HOMES } from '../places/blocks.js';
import { rng } from '../engine/maths.js';

// ---------------------------------------------------------------- a panel that sits exactly on something in the room
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Lay a page of HTML over a flat mesh. It follows the mesh on screen; on a phone it simply fills the screen. */
export function panel(ctx, stage, mesh, w, h, css, html, name) {
  const el = document.createElement('section'), st = document.createElement('style');
  const { THREE, camera } = ctx, a = new THREE.Vector3(), b = new THREE.Vector3();
  const box = mesh.geometry.parameters, close = document.querySelector('#close');
  let shown = false, small, width, height;
  st.textContent = css + '\nbody.demo #ui :is(header,footer,#card,#lift-wrap){visibility:hidden}';
  el.className = 'pn ' + name; el.setAttribute('role', 'dialog'); el.innerHTML = html;
  stage.append(st, el);
  el.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const controls = el.querySelectorAll('button:not(:disabled)');
    if (e.target === controls[e.shiftKey ? 0 : controls.length - 1]) { e.preventDefault(); close.focus(); }
  });
  function size() {
    width = innerWidth; height = innerHeight;
    small = width < 890 || height < 635 || height > width || ctx.phone;
    el.classList.toggle('small', small);
    el.style.cssText = (small ? 'position:absolute;inset:74px 0 0;overflow:auto;overscroll-behavior:contain;'
      : `position:absolute;left:0;top:0;width:${w}px;height:${h}px;transform-origin:0 0;`) +
      `opacity:${shown ? 1 : 0};transition:opacity .3s`;
  }
  size();
  return { el, style: st, get small() { return small; }, place() {
    if (width !== innerWidth || height !== innerHeight) size();
    if (!small) {
      a.set(-box.width / 2, box.height / 2, 0).applyMatrix4(mesh.matrixWorld).project(camera);
      b.set(box.width / 2, -box.height / 2, 0).applyMatrix4(mesh.matrixWorld).project(camera);
      const x = (a.x + 1) * width / 2, y = (1 - a.y) * height / 2;
      el.style.transform = `translate(${x}px,${y}px) scale(${(b.x - a.x) * width / (2 * w)},${(a.y - b.y) * height / (2 * h)})`;
    }
    if (!shown && ctx.app.zoom > .965) {
      shown = true; el.style.opacity = 1; el.querySelector('[data-first]')?.focus({ preventScroll: true });
    }
  } };
}

// ---------------------------------------------------------------- made-up people
const TONGUES = ['English', 'Tamil', 'Bengali', 'Polish', 'Arabic', 'Somali', 'Turkish', 'Urdu', 'Portuguese', 'Romanian', 'Spanish', 'Yoruba', 'Cantonese', 'Ukrainian', 'French', 'Hindi', 'Punjabi', 'Italian', 'Greek', 'Vietnamese', 'Farsi', 'Lithuanian', 'Tigrinya', 'Gujarati', 'Albanian'];
const SAFE = ['We are out. Two of us, on the grass.', 'I am fine. The stairs are gone though.', 'All right here. Can somebody ring my son?', 'We are at the tent already.', 'Yes, yes, I am safe. I have the cat.', 'Shaken, that is all.', 'Me and the baby are out.', 'I was at work. The flat was empty.'];
const HURT = ['My arm is broken, I think. I can walk.', 'Glass in my foot. I am by the lift.', 'I hit my head. I feel sick.', 'My mother cannot put weight on her leg.'], TRAP = ['The door will not open. The ceiling came down.', 'I am under the table. I can hear you.', 'We cannot get past the stairs. There is smoke.', 'I can move my hands. Not my legs.'];

/** The best way to match every household to a room at once (Hungarian method). cost[h][r], Infinity where a hard rule forbids it. */
export function match(cost) { const n = cost.length, m = cost[0]?.length || 0, BIG = 1e6, N = Math.max(n, m), a = (i, j) => i < n && j < m ? Math.min(cost[i][j], BIG) : i < n ? BIG * .9 : 0, u = Array(N + 1).fill(0), v = Array(N + 1).fill(0), p = Array(N + 1).fill(0), way = Array(N + 1).fill(0); for (let i = 1; i <= N; i++) { p[0] = i; let j0 = 0; const min = Array(N + 1).fill(Infinity), used = Array(N + 1).fill(false); do { used[j0] = true; const i0 = p[j0]; let d = Infinity, j1 = 0; for (let j = 1; j <= N; j++) if (!used[j]) { const c = a(i0 - 1, j - 1) - u[i0] - v[j]; if (c < min[j]) { min[j] = c; way[j] = j0; } if (min[j] < d) { d = min[j]; j1 = j; } } for (let j = 0; j <= N; j++) if (used[j]) { u[p[j]] += d; v[j] -= d; } else min[j] -= d; j0 = j1; } while (p[j0]); do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0); } const out = Array(n).fill(-1); for (let j = 1; j <= m; j++) if (p[j] && p[j] <= n && cost[p[j] - 1][j - 1] < BIG) out[p[j] - 1] = j - 1; return out; }
/** Hard rules first. Returns the ones that fail. */
const breaks = (h, r) => [h.size > r.beds && `sleeps ${r.beds}, they are ${h.size}`, h.step && !r.step && 'has stairs', h.pet && !r.pet && 'takes no pets', !h.car && r.far > 3 && !r.bus && `${r.far} km with no transport`].filter(Boolean);

const CSS = `.af{font:500 15px/1.35 "CMU Bright","Avenir Next",sans-serif;color:#f1e6d4;background:#10181b;display:grid;grid-template-columns:1fr 372px;gap:0;box-shadow:inset 0 0 60px #000a}
.af button{font:inherit}.af .map{padding:18px 20px 14px;display:flex;flex-direction:column;min-width:0}.af .top{display:flex;align-items:baseline;gap:18px;margin-bottom:10px}.af h3{font:500 27px/1 "CMU Serif",serif;margin:0}.af .sim{color:#c9a27a;font-size:13.5px}.af .plan{position:relative;flex:1;display:grid;grid-template-columns:repeat(4,1fr);gap:14px 20px;align-items:end}
.af .blk{display:grid;grid-template-columns:38px 1fr;align-items:end;border-bottom:3px solid #6e4a2a;position:relative}.af .blk b{font:500 30px/1 "CMU Serif",serif;color:#b98a5c;align-self:end;padding-bottom:4px}.af .dots{display:grid;grid-template-columns:repeat(4,1fr);gap:5px 7px;background:#1b1a17;border:1.5px solid #4a3826;border-bottom:0;padding:8px 9px 5px;transform-origin:50% 100%}.af .dots i{height:13px;background:#26343a;transition:background .2s;position:relative}.af .dots i.s,.af .key .s{background:#ffc27a}.af .dots i.h,.af .key .h{background:linear-gradient(135deg,#ff8a34 49%,#5a2a10 51%)}.af .dots i.t,.af .key .t{background:#ff2f1c;box-shadow:0 0 0 2px #ff2f1c66}.af .dots i.r,.af .key .r{background:#fff6e6;box-shadow:0 0 6px #fff6e688}.af .dots i.now{outline:2px solid #fff;outline-offset:1px}
.af .map{background:radial-gradient(circle at 81% 88%,transparent 43px,#5a3a1c55 45px,#5a3a1c22 49px,transparent 51px),radial-gradient(circle at 83% 84%,transparent 43px,#5a3a1c3a 44px,transparent 47px)}
.af .key{display:flex;gap:16px;font-size:13px;margin-top:10px;color:#d8c8b0}.af .key i{display:inline-block;width:15px;height:10px;margin-right:6px}
.af .side{border-left:2px solid #5a3c22;background:#0b1113;padding:18px 18px 14px;display:flex;flex-direction:column;min-height:0;gap:10px}.af .side h4{font:600 16px/1.25 "CMU Bright",sans-serif;margin:0}.af .side p{margin:0}.af .big{background:#f1e6d4;color:#14100a;border:0;border-radius:3px;padding:12px 16px;font-weight:600;font-size:16px;cursor:pointer;text-align:left}.af .big:hover{background:#ffb066}.af .big:disabled{opacity:.4;cursor:default}
.af .nums{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.af .nums div{border-top:2px solid var(--c);padding-top:4px;font-size:12.5px;color:#cdbda6}.af .nums b{display:block;font-size:24px;line-height:1.1;color:#fff;font-weight:600;font-variant-numeric:tabular-nums}
.af .say{border-left:3px solid #ff9a4a;padding:2px 0 2px 10px;min-height:62px;font-size:14px}.af .say em{color:#d8a878;font-style:normal;display:block;font-size:12.5px}
.af .list{overflow:auto;flex:1;min-height:0;display:flex;flex-direction:column;gap:5px;padding-right:4px}.af .row{display:flex;justify-content:space-between;gap:8px;align-items:center;background:#162125;border:1px solid transparent;border-radius:3px;padding:7px 9px;font-size:13.5px;text-align:left;color:inherit;width:100%}button.row{cursor:pointer}.af button.row:hover,.af .row[aria-pressed=true]{border-color:#ff9a4a}.af .row small{color:#bda88e;font-size:12.5px;display:block}.af .row .go{background:#ff5a2a;color:#160602;border:0;border-radius:3px;padding:6px 10px;font-weight:600;cursor:pointer;white-space:nowrap}.af .row .go.w{background:transparent;color:#ffb48a;border:1px solid #8a5030}.af .why{background:#1a130c;border:1px solid #5a3c22;border-radius:3px;padding:9px 11px;font-size:13px;max-height:196px;overflow:auto}.af .why ul{margin:5px 0 0;padding-left:16px}.af .why li{margin:1px 0;color:#d3bfa5}
.af button:focus-visible{outline:2px solid #fff;outline-offset:2px}.af.small{display:block;background:#10181b;padding-bottom:30px}.af.small .side{border-left:0;border-top:2px solid #5a3c22;min-height:0}.af.small .list{max-height:none;overflow:visible}.af.small .plan{grid-template-columns:repeat(3,1fr);gap:8px}.af.small .dots{padding:5px;gap:3px 4px}.af.small .dots i{height:9px}.af.small .blk{grid-template-columns:22px 1fr}.af.small .blk b{font-size:20px}.af.small .top{flex-wrap:wrap;gap:4px 14px}.af.small .key{flex-wrap:wrap;gap:4px 12px}`;

export function start(ctx, stage, mesh, room) {
  const P = panel(ctx, stage, mesh, 1160, 690, CSS, `<div class="map"><div class="top"><h3>The twelve blocks</h3><span class="sim">A simulation. The quake, the 340 residents and every room are made up.</span></div><div class="plan">${Array.from({ length: 12 }, (_, b) => `<div class="blk"><b aria-label="Block ${b + 1}">${b + 1}</b><div class="dots" style="transform:rotate(${[1.2, -1.6, 2, -2.2, .8, -1, .4, -1.4, 1.8, 1.1, -.6, 2.1][b]}deg)">${HOMES.map((h, i) => [h, i]).filter(q => q[0].block === b).sort((q, w) => w[0].floor - q[0].floor || q[0].col - w[0].col).map(q => `<i data-i="${q[1]}"></i>`).join('')}</div></div>`).join('')}</div><div class="key"><span><i style="background:#26343a"></i>no answer yet</span><span><i class="s"></i>safe</span><span><i class="h"></i>injured</span><span><i class="t"></i>trapped</span><span><i class="r"></i>team sent</span></div></div><div class="side" aria-live="polite"></div>`, 'af');
  const el = P.el, side = el.querySelector('.side'), dots = [...el.querySelectorAll('.dots i')].sort((a, b) => a.dataset.i - b.dataset.i), calm = ctx.calm; let r = rng(Date.now() & 0xffff), S = null, clock = 0, phase = 'before', step = 0;
  el.setAttribute('aria-label', 'Aftershock coordinator table');
  el.querySelector('.key i').style.background = '#42505a';
  P.style.textContent += `
    .af .dots i:not([class]),.af .dots i[class=""]{background:#42505a}
    .af .dots{border-color:#866443}
    .af .side,.af .side h4,.af .big{font-size:18px}
    .af .sim,.af .key,.af .row,.af .say,.af .why{font-size:16px}
    .af .top{flex-wrap:wrap;gap:6px 18px}
    .af .blk b{color:#dca675}
    .af .brief{color:#392a1c;background:linear-gradient(164deg,#dec39a,#efdcb8);margin:34px 5px 0;padding:22px;transform:rotate(-1.8deg);box-shadow:3px 7px 12px #0009}
    .af .brief h4{border-bottom:2px solid #69482d;padding-bottom:7px}
    .af .brief p{font:500 19px/1.35 "CMU Serif",serif;margin:9px 0}
    .af.small .brief{margin-top:15px}.af.small .row,.af.small .big{min-height:46px}
    .af.small .key,.af.small .sim{font-size:14px}.af.small .dots i{height:5px}
    .af.small .key{display:grid;grid-template-columns:1fr 1fr;gap:0 8px}
    .af.small .dots{gap:2px 4px}.af.small .map{padding-block:12px}
    .af.small .brief p{font-size:17px}.af.small .brief{padding:12px 16px}
    .af.small .list{max-height:35vh;overflow:auto}
    .af.small.beds .map{display:none}.af.small .why{max-height:23vh}
    .af .list>*{flex-shrink:0}.af .side>.row{flex-shrink:0}
    .af .side>.big{flex-shrink:0}.af .side .list{min-height:76px}
    .af .side{overflow:auto}`;
  const people = () => HOMES.map((h, i) => { const k = r(); return { ...h, i, lang: TONGUES[r() * TONGUES.length | 0], state: k < .83 ? 's' : k < .962 ? 'h' : 't', known: false }; });
  /** Fourteen households without a home, and eighteen rooms. Some rooms are the only one a family can use. */
  const homes = () => { const names = 'Marlow,Osei,Farrow,Nadar,Kowal,Begum,Teale,Aziz,Quill,Moreau,Haddad,Lund,Ferro,Chau'.split(','), hs = names.map((n, i) => ({ n, i, block: r() * 12 | 0, size: [1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5, 5, 6, 2][i], step: [0, 3, 6, 9].includes(i), pet: [1, 5, 6, 11].includes(i), car: [2, 8, 10, 12].includes(i) })), W = ['Mill Road school', 'St Anne\u2019s hall', 'The Harbour Inn', 'Canal hostel', 'Library annexe', 'Dock Street flat', 'Fire station loft', 'Temple guest house', 'Ferry terminal', 'Rowing club', 'Market rooms', 'Spare room, Ada', 'Spare room, Jun', 'Sixth form block', 'Tram depot', 'Theatre digs', 'Bus garage canteen', 'Allotment hall']; const rs = W.map((n, i) => ({ n, i, beds: [2, 3, 6, 4, 1, 5, 2, 6, 3, 2, 4, 2, 3, 5, 2, 4, 5, 4][i], step: [0, 1, 3, 5, 8, 13, 16, 17].includes(i), pet: [1, 2, 6, 9, 13, 15, 17].includes(i), bus: i % 3 !== 2, far: +(0.4 + r() * 4.8).toFixed(1), gone: false })); return { hs, rs }; };
  // A shortage must not let distance outweigh a family's only option. The
  // whole district's travel cost is below 100; an impossible edge costs 1e6.
  const plan = (hs, rs) => match(hs.map(h => {
    const eligible = rs.filter(m => !m.gone && !breaks(h, m).length);
    return rs.map(m => !eligible.includes(m) ? Infinity : m.far + (eligible.length === 1 ? 0 : 100));
  }));
  const greedy = (hs, rs) => { const used = new Set(); let out = 0; for (const h of hs) { const m = rs.filter(q => !used.has(q.i) && !breaks(h, q).length).sort((a, b) => a.far - b.far)[0]; m ? used.add(m.i) : out++; } return out; };
  const count = k => S.people.filter(p => p.known && p.state === k).length, needs = h => [`${h.size} ${h.size > 1 ? 'people' : 'person'}`, h.step && 'no stairs', h.pet && 'a pet', !h.car && 'no car'].filter(Boolean).join(', ');
  const nums = () => `<div class="nums"><div style="--c:#ffc27a"><b>${count('s')}</b>safe</div><div style="--c:#ff7a2a"><b>${count('h')}</b>injured</div><div style="--c:#ff2f1c"><b>${count('t') + count('r')}</b>trapped</div><div style="--c:#5d747b"><b>${340 - S.at}</b>no answer</div></div>`;
  const draw = () => {
    el.classList.toggle('beds', phase === 'beds');
    if (phase === 'before') side.innerHTML = `<h4>You are the coordinator tonight.</h4><p>Watch the simulated calls come in. Send rescue teams, then find beds for displaced families.</p><button class="big" data-a="quake" data-first>Set off the quake</button>
      <div class="brief"><h4>Warden&rsquo;s handover</h4><p>One light per resident. Red means trapped.</p><p>Keep families together. Check stairs and pets. In this simulation, anyone without a car needs a bus for trips over 3 km.</p><p>If a room falls through, keep the other beds on hold.</p></div>`;
    else if (phase === 'call') side.innerHTML = `<h4>Roll call, 25 languages</h4>${nums()}<div class="say" id="af-say"></div><h4>Trapped: send a team?</h4><div class="list" id="af-q"></div><button class="big" data-a="rush">Hurry the calls</button>`;
    else if (phase === 'queue') side.innerHTML = `<h4>Everyone has answered.</h4>${nums()}<p>${S.queue.length ? 'No team moves until a person says so. That is you.' : 'Every trapped resident has a team.'}</p><div class="list" id="af-q"></div><button class="big" data-a="beds" ${S.queue.length ? 'disabled' : ''} data-first>Find beds for 14 displaced households</button>`;
    else if (phase === 'beds') { const lost = S.pick.filter(x => x < 0).length, h = S.hs[S.sel ?? 0], k = S.pick[h.i]; side.innerHTML = `<h4>${lost ? `${14 - lost} of 14 households placed` : 'All 14 households have a bed.'}</h4><p>${S.note}</p><div class="list">${S.hs.map(q => { const m = S.rs[S.pick[q.i]]; return `<button class="row" data-h="${q.i}" aria-pressed="${q === h}"><span>${esc(q.n)} <small>${needs(q)}</small></span><span style="text-align:right">${m ? esc(m.n) : '<b style="color:#ff6a4a">no room fits</b>'}<small>${m ? m.far + ' km' : 'to a person'}</small></span></button>`; }).join('')}</div><div class="why">${why(h, k)}</div>${k >= 0 ? `<button class="row" data-a="gone"><span>${esc(S.rs[k].n)} has just withdrawn its room</span><span class="go w">Re-plan</span></button>` : ''}<button class="big" data-a="again">Start again</button>`; }
    queue();
    if (phase !== 'before') {
      side.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
      if (P.small) el.scrollTop = phase === 'beds' ? 0 : side.offsetTop - 120;
    }
  };
  const why = (h, k) => {
    const m = S.rs[k], alternatives = S.rs.filter(q => q.i !== k).map(q => {
      const b = breaks(h, q), who = S.pick.indexOf(q.i);
      const reason = q.gone ? 'withdrawn' : b.length ? b.join(', ') : who >= 0 ? `held for ${S.hs[who].n}`
        : !m ? 'review with coordinator' : q.far > m.far ? `further, ${q.far} km` : 'same distance';
      return `<li>${esc(q.n)}: ${esc(reason)}</li>`;
    });
    return `<b>${esc(h.n)}: ${m ? `${esc(m.n)}, because it` : 'no free room fits'}</b>` +
      (m ? ` sleeps ${m.beds}${h.step ? ', has no stairs' : ''}${h.pet ? ', takes pets' : ''}${!h.car ? m.far <= 3 ? ', is within 3 km' : ', is on a bus route' : ''}.`
        : '. Refer to a coordinator.') + `<ul>${alternatives.join('')}</ul>`;
  };
  const queue = () => {
    const q = el.querySelector('#af-q'); if (!q || !S) return;
    const focus = q.contains(document.activeElement) && document.activeElement.dataset.t;
    q.innerHTML = S.queue.map(p => `<div class="row"><span>Block ${p.block + 1}, floor ${p.floor + 1}<small>${esc(p.said)}</small></span><button class="go" data-t="${p.i}">Send a team</button></div>`).join('') || `<p style="color:#bda88e">${phase === 'call' ? 'Nobody yet.' : 'The queue is empty.'}</p>`;
    if (focus) (q.querySelector(`[data-t="${focus}"]`) || q.querySelector('button') || el.querySelector('[data-a="rush"]'))?.focus();
  };
  const quake = () => {
    r = rng((r() * 1e9) | 0);
    const p = people(), order = p.map(q => q.i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    S = { people: p, order, at: 0, queue: [], rate: 11, was: 11, ...homes() };
    dots.forEach(d => d.className = '');
    room?.windows.clear(); room?.windows.quake(1.4); ctx.audio.play('rip');
    phase = 'call'; clock = calm ? 0 : -1.4; draw();
  };
  const ring = () => {
    const p = S.people[S.order[S.at++]];
    p.known = true;
    const replies = p.state === 's' ? SAFE : p.state === 'h' ? HURT : TRAP;
    p.said = replies[Math.floor(r() * replies.length)];
    if (S.last) dots[S.last.i].classList.remove('now');
    dots[p.i].classList.add(p.state);
    if (!calm && S.rate < 20) dots[p.i].classList.add('now');
    room?.windows.light(p.i);
    if (p.state === 't') { S.queue.push(p); queue(); ctx.audio.play('ring'); }
    S.last = p;
  };
  const status = () => { const p = S.last; if (!p) return; const n = el.querySelector('.nums'); if (n) n.outerHTML = nums(); const s = el.querySelector('#af-say'); if (s) s.innerHTML = `<em>Block ${p.block + 1}, floor ${p.floor + 1}, in ${p.lang}</em>\u201c${esc(p.said)}\u201d<br><b>${{ s: 'Safe', h: 'Injured: medic told', t: 'Trapped: waiting for you', r: 'Trapped: team sent' }[p.state]}</b>`; };
  const allocate = (first) => { S.pick = plan(S.hs, S.rs); const g = greedy(S.hs, S.rs), lost = S.pick.filter(x => x < 0).length; S.sel = 0; S.note = first ? `Placed together, hard rules first. First come, first served would have left ${g} ${g === 1 ? 'household' : 'households'} with nowhere${lost ? `, and this leaves ${lost}` : ''}.` : S.note; };
  const withdraw = () => {
    const h = S.hs[S.sel], old = S.rs[S.pick[h.i]];
    old.gone = true;
    S.pick[h.i] = -1;
    const [next] = plan([h], S.rs.map(q => S.pick.includes(q.i) ? { ...q, gone: true } : q));
    S.pick[h.i] = next;
    S.note = `${old.n} withdrawn. ` + (next < 0 ? `No free room fits ${h.n}. Refer to a coordinator.` : `${h.n} now goes to ${S.rs[next].n}.`) + ' Other holds stay put.';
    draw();
  };
  el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a; if (a === 'quake' || a === 'again') quake(); else if (a === 'rush') S.rate = 90; else if (a === 'beds') { phase = 'beds'; allocate(true); draw(); } else if (a === 'gone') withdraw(); else if (b.dataset.h) { S.sel = +b.dataset.h; const y = el.querySelector('.list')?.scrollTop; draw(); el.querySelector('.list').scrollTop = y; el.querySelector(`[data-h="${S.sel}"]`)?.focus({ preventScroll: true }); } else if (b.dataset.t) { const i = +b.dataset.t, p = S.people[i]; p.state = 'r'; dots[i].className = 'r'; S.queue = S.queue.filter(q => q !== p); ctx.audio.play('bell'); if (phase === 'queue') draw(); else queue(); } });
  draw(); return {
    update(t, dt) { P.place(); if (phase !== 'call') return; clock += dt; const n = Math.min(340, Math.max(0, Math.floor(clock * S.rate))); if (S.rate !== S.was) { clock = S.at / S.rate + dt; S.was = S.rate; return; } let k = 0; while (S.at < n && S.at < 340 && k++ < 12) ring(); if (t - step > .28) { step = t; status(); } if (S.at >= 340) { phase = 'queue'; draw(); } },
    stop() { room?.windows.free(); },
    /** For tests. */ get state() { return S; }, get phase() { return phase; },
  };
}
