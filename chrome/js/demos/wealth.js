// The model behind the coin hall, and the page on the dealer's table that drives it.
//
// The model is the Chakraborti–Chakrabarti exchange: two people meet, each keeps a share s of what they have, the rest goes in a pot,
// and luck splits the pot. Three things are added so that there is a policy to test:
//   1. Below a poverty line (40% of the average pot) nobody can afford to keep anything back, so s = 0. That is the trap.
//   2. Each chair changes hands once every LIFE rounds. What the last person had goes to the people still playing, in proportion to what
//      they hold; the newcomer inherits the share `heir` of it, which is nothing unless the visitor changes it.
//   3. Policy. "cash": once, at round START, everybody gets a handful. "bonds": from round START on, every newcomer gets a handful.
//      Both are paid for by the same flat share of every pot, so there are always 1,000 coins in the room.
// The dealer defaults to equal gross budgets: four generations, so each bond is a quarter of the one-off payment.
import { rng } from '../engine/maths.js';

export const N = 100, EACH = 10, LIFE = 60, START = 120, ROUNDS = 360, LINE = .4;
export const DEFAULTS = { policy: 'none', seed: 14, save: .8, hand: 5, heir: 0 };
export const POLICIES = [['none', 'No policy'], ['cash', 'One-off cash'], ['bonds', 'Baby bonds']];

/** The Gini coefficient: 0 when everybody has the same, close to 1 when one person has the lot. Exact, from the sorted list. */
const sorted = new Float64Array(N);
export function gini(w) { const s = w.length === N ? sorted : new Float64Array(w.length); s.set(w); s.sort(); const n = s.length; let c = 0, t = 0; for (let i = 0; i < n; i++) { c += (i + 1) * s[i]; t += s[i]; } return t > 0 ? 2 * c / (n * t) - (n + 1) / n : 0; }

export class Hall {
  constructor(o = {}) { this.set(o); }
  set(o) { this.o = { ...DEFAULTS, ...this.o, ...o }; const r = this.r = rng(this.o.seed * 7919 + 11); this.w = new Float64Array(N).fill(EACH); this.born = Float64Array.from({ length: N }, () => r() * LIFE); this.t = 0; this.given = 0; this.g = [0]; this.line = LINE * EACH; return this; }
  get gini() { return this.g[this.g.length - 1]; }
  get poor() { let q = 0; for (let i = 0; i < N; i++) if (this.w[i] < this.line) q++; return q; }
  get done() { return this.t >= ROUNDS; }
  /** One round: on average everybody trades once. seen(from, to, coins) and born(i, coins) are only for the picture. */
  round(seen, born) {
    if (this.done) return this;
    const { w, r } = this, { policy, save, heir } = this.o, t = this.t, hand = Math.max(0, Math.min(EACH, this.o.hand));
    if (t === START && policy === 'cash') { const f = Math.min(1, hand / EACH); for (let i = 0; i < N; i++) w[i] = w[i] * (1 - f) + hand; this.given += hand * N; }
    for (let i = 0; i < N; i++) if (Math.floor((t + 1 - this.born[i]) / LIFE) > Math.floor((t - this.born[i]) / LIFE)) {
      const rest = w[i] * (1 - heir); w[i] -= rest; let others = 0; for (let k = 0; k < N; k++) if (k !== i) others += w[k];
      for (let k = 0; k < N; k++) if (k !== i) w[k] += others > 0 ? rest * w[k] / others : rest / (N - 1);
      if (t >= START && policy === 'bonds') { const f = hand / (N * EACH); for (let k = 0; k < N; k++) w[k] *= 1 - f; w[i] += hand; this.given += hand; } born?.(i, w[i]);
    }
    for (let k = 0; k < N / 2; k++) { const i = r() * N | 0; let j = r() * (N - 1) | 0; if (j >= i) j++; const a = w[i], b = w[j], si = a < this.line ? 0 : save, sj = b < this.line ? 0 : save, pot = (1 - si) * a + (1 - sj) * b, e = r(); w[i] = si * a + e * pot; w[j] = sj * b + (1 - e) * pot; if (seen) { const d = w[i] - a; d > 0 ? seen(j, i, d) : seen(i, j, -d); } }
    this.t++; this.g.push(gini(w)); return this;
  }
  /** Where the night ended up: the average over its last 60 rounds, so that one lucky round does not decide it. */
  end() { while (!this.done) this.round(); let s = 0; for (let i = this.g.length - 60; i < this.g.length; i++) s += this.g[i]; return s / 60; }
}

const inks = ['#f4efe2', '#ff976f', '#f9d06d'];
const rules = `
#dealer{--gold:#f9d06d;--ink:#fff7dc;width:min(800px,92vw);margin-top:46px;max-height:calc(100dvh - 104px);
 overflow:auto;padding:clamp(14px,2.2vw,30px);font:500 16px/1.28 "CMU Bright",sans-serif;color:var(--ink);
 background:repeating-linear-gradient(65deg,#091e1c16 0 1px,transparent 1px 3px),#062522ed;
 border-block:3px double #c9a766ad;box-shadow:0 0 24px #041b18a6}
#dealer .lineup{display:flex;align-items:center;gap:12px;justify-content:space-between;flex-wrap:wrap}
#dealer [data-angle]{color:var(--gold);display:inline-flex;align-items:center;gap:6px}
#dealer [data-angle]::before{content:"";display:inline-block;width:38px;border-top:2px solid;transform:rotate(var(--slope))}
#dealer h2,#dealer strong{font:500 32px/1.1 "CMU Serif",serif;margin:0}
#dealer strong{color:var(--gold);font-variant-numeric:tabular-nums}
#dealer p{margin:5px 0 10px} #dealer .aside{color:#d5d9c6;font-size:15px}
#dealer .policies{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:6px}
#dealer button{border:1px solid #eedaad69;padding:7px 12px;min-height:40px;line-height:1.12}
#dealer button:hover{background:#ffe2a31c} #dealer button:focus-visible{outline:2px solid #ffde85;outline-offset:1px}
#dealer button[aria-pressed=true],#dealer .go{background:var(--gold);color:#231809;border-color:transparent}
#dealer .policies button{border-top:3px solid var(--ink);display:flex;align-items:baseline;justify-content:center;gap:8px}
#dealer .policies button[aria-pressed=true]{background:var(--ink)}
#dealer canvas{width:100%;height:clamp(100px,22vh,210px);display:block;margin-top:6px}
#dealer [data-status]{font-variant-numeric:tabular-nums}
#dealer .foot{border-top:1px solid #e7cb9266;padding-top:10px;gap:8px;justify-content:start}
#dealer summary{cursor:pointer;color:var(--gold);padding-top:9px}
@media(min-width:960px){#dealer{justify-self:start;width:min(43vw,620px);margin-left:2vw;padding:20px}
#dealer h2,#dealer strong{font-size:clamp(22px,2.1vw,30px)}#dealer .policies button{padding-inline:4px;flex-wrap:wrap}}
@media(max-width:650px) and (orientation:portrait){#dealer{align-self:end;margin-bottom:2vh;max-height:55dvh}#dealer canvas{height:92px}}
@media(max-width:650px){#dealer{font-size:15px;margin-top:58px;width:94vw}#dealer h2,#dealer strong{font-size:23px}
#dealer button{padding:7px 5px;min-height:44px}#dealer .policies button{display:grid;gap:5px}
#dealer .lineup{gap:6px}#dealer .foot{display:grid;grid-template-columns:1fr 1.5fr 1.15fr}
#dealer .foot button:last-child{grid-column:span 2}#dealer .aside{font-size:14px}}
`;

export function dealer(ctx, object, focus, show, angle) {
  let root, select, chart, readout, run, status, details, seedBtn, budgetBtn, saveBtn, model;
  let policy = 2, seed = DEFAULTS.seed, save = DEFAULTS.save, equal = true, playing = true, carry = 0;
  const setPolicy = i => {
    policy = i;
    select.forEach((btn, j) => btn.setAttribute('aria-pressed', i === j));
    show(model[i]);
    paint();
  };
  function reset() {
    model = POLICIES.map(([policy]) => new Hall({ seed, policy, save,
      hand: equal && policy === 'bonds' ? DEFAULTS.hand * LIFE / (ROUNDS - START) : DEFAULTS.hand }));
    carry = 0; playing = true;
    seedBtn.textContent = `Seed ${seed}`;
    budgetBtn.textContent = equal ? 'Pay 5 per bond' : 'Cap total at 500';
    saveBtn.textContent = `Saving: ${Math.round(100 * save)}%`;
    details.textContent = `Cash: 5 each once (500 total). Bonds: ${equal ? '1.25 per arrival (500 total)' : '5 per arrival (2,000 total)'}.`;
    setPolicy(policy);
  }
  function paint() {
    const h = model[policy];
    run.textContent = h.done ? 'Replay' : playing ? 'Pause' : 'Run';
    readout.textContent = `${h.done ? 'Final ' : ''}Gini ${h.gini.toFixed(3)}`;
    status.textContent = `Round ${h.t} / ${ROUNDS}   •   ${h.poor} below 4   •   ${h.given.toFixed(2)} paid`;
    const w = chart.clientWidth, height = chart.clientHeight;
    if (!w || !height) return;
    const scale = Math.min(2, 1024 / w);
    if (chart.width !== Math.round(w * scale) || chart.height !== Math.round(height * scale)) {
      chart.width = Math.round(w * scale); chart.height = Math.round(height * scale);
    }
    const c = chart.getContext('2d'), x = n => 32 + (w - 36) * n / ROUNDS;
    let max = .6;
    for (const m of model) for (const g of m.g) if (g > max) max = 1;
    const y = g => height - 12 - g / max * (height - 26);
    c.setTransform(scale, 0, 0, scale, 0, 0); c.clearRect(0, 0, w, height);
    c.font = '14px "CMU Bright"'; c.fillStyle = '#d6d6bc';
    for (let i = 0; i <= 2; i++) {
      const v = i * max / 2;
      c.fillText(v.toFixed(1), 1, y(v) + 4); c.fillStyle = '#fff6dc38'; c.fillRect(32, y(v), w - 32, 1); c.fillStyle = '#d6d6bc';
    }
    c.fillRect(x(START), 5, 1, height - 15); c.fillText('Policy starts', x(START) + 6, 12);
    for (let j = 1; j <= 3; j++) {
      const i = (policy + j) % 3, m = model[i];
      c.globalAlpha = policy === i ? 1 : .72;
      c.lineWidth = policy === i ? 2.5 : 1.5; c.strokeStyle = inks[i]; c.beginPath();
      if (i !== policy) c.setLineDash(i === 0 ? [3, 5] : [8, 4]);
      for (let k = 0; k <= m.t; k++) c.lineTo(x(k), y(m.g[k]));
      if (h.t > START || i === policy) c.stroke();
      c.setLineDash([]); c.globalAlpha = 1;
      select[i].lastChild.textContent = (m.done ? m.end() : m.gini).toFixed(3);
    }
    root.querySelector('[data-measure]').textContent = h.done ? 'Last 60 rounds · mean Gini' : h.t <= START ? 'Same Gini until round 120' : 'Live Gini · lower is more equal';
  }
  return {
    object, focus, label: 'Run the coin hall',
    start(stage) {
      root = document.createElement('section'); root.id = 'dealer'; root.className = 'scroll';
      root.innerHTML = `<style>${rules}</style>
        <div class="lineup"><h2>The dealer's table</h2><strong></strong></div>
        <p>Small rebuild. Pick a policy. A coin stops halfway when payments start after round 120.</p>
        <div class="lineup aside"><span data-measure></span><span data-angle></span></div>
        <div class="policies">${POLICIES.map(([,name], i) => `<button style="--ink:${inks[i]}">${name}<b></b></button>`).join('')}</div>
        <canvas aria-label="Gini over 360 rounds, for all three policies"></canvas>
        <div data-status></div><p class="aside" data-pay></p>
        <div class="lineup foot"><button class="go"></button><button data-budget title="Switch the funding rule and restart"></button><button data-save title="Change saving rate and restart"></button>
        <button data-seed title="Return to fixed seed 14"></button><button data-new>New seed</button></div>
        <details class="aside"><summary>How the 100 players trade</summary>
        <p>Not the original research code. Start with 10 each. Each round, 50 random pairs save a share, pool the rest and split it at random. Below 4, a player saves nothing.</p>
        <p>Every 60 rounds each seat changes hands once. The old stake goes to the others in proportion to their wealth. Payments come from a proportional levy, so the hall keeps 1,000 coins. Seats are ranked from poor to rich for display only.</p>
        <p>Change the saving rate or funding rule to restart all runs. Replay keeps the same seed; tap the seed number to restore 14. Gini is 0 for equal shares and 0.99 if one player holds everything here.</p>
        <p>We ran 200 seeds of this rebuild. At 1.25 a bond, bonds ended lower than no policy in 199, by about 0.015. At 5 a bond they ended lower in all 200, by about 0.13. That rests on one rule: newcomers inherit nothing. When we let them inherit the whole old stake, bonds at 5 ended lower in only 16 of 200.</p></details>`;
      stage.append(root);
      const get = s => root.querySelector(s);
      select = [...root.querySelectorAll('.policies button')]; chart = get('canvas'); readout = get('strong');
      status = get('[data-status]'); details = get('[data-pay]'); run = get('.go');
      seedBtn = get('[data-seed]'); budgetBtn = get('[data-budget]'); saveBtn = get('[data-save]');
      const click = (btn, fn) => { btn.onclick = () => { ctx.audio.play('coin', { k: .45 }); fn(); }; };
      select.forEach((btn, i) => click(btn, () => setPolicy(i)));
      click(run, () => { if (model[0].done) reset(); else { playing = !playing; paint(); } });
      click(budgetBtn, () => { equal = !equal; reset(); });
      click(saveBtn, () => { save = save === .8 ? .5 : save === .5 ? .95 : .8; reset(); });
      click(seedBtn, () => { seed = DEFAULTS.seed; reset(); });
      click(get('[data-new]'), () => { seed = 1 + (Math.random() * 9999 | 0); reset(); });
      reset(); run.focus({ preventScroll: true }); addEventListener('resize', paint);
    },
    update(t, dt) {
      if (!root) return;
      const dial = root.querySelector('[data-angle]'), deg = (angle() * 180 / Math.PI).toFixed(1);
      if (dial.dataset.value !== deg) {
        dial.dataset.value = deg; dial.style.setProperty('--slope', `${deg}deg`); dial.textContent = `${deg}\u00b0 tilt`;
      }
      if (!playing) return;
      carry += dt * 24;
      if (carry < 1) return;
      while (carry >= 1 && !model[0].done) {
        for (const m of model) m.round();
        carry--;
        if (model[0].t === START + 1) ctx.audio.play('bell', { k: .48 });
      }
      if (model[0].done) playing = false;
      paint();
    },
    stop() {
      removeEventListener('resize', paint); root?.remove(); root = null; show(null);
    }
  };
}
