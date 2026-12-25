// The claim slip beside the station clock. Wind the clock with a finger, the slider or the arrow keys.
// Where the numbers come from: the project says 25% at 15 to 29 minutes and a full return fare at 120 or more. The two bands between are the
// standard published UK Delay Repay ones (as on Avanti West Coast's Delay Repay page). The slip says so, and says that train companies differ.
export const BANDS = [[15, 'from 15', 25, 12.5], [30, 'from 30', 50, 25], [60, 'from 60', 100, 50], [120, 'from 120', 100, 100]];
export const owed = (min, fare, kind) => {
  const band = BANDS.findLast(b => min >= b[0]);
  const pc = band ? band[kind === 'return' ? 3 : 2] : 0;
  return { pc, pay: Math.round(Math.round(fare * 100) * pc / 100) / 100, band };
};
const CSS = `.slip{--ink:#221a12;position:absolute;right:max(3vw,20px);top:50%;transform:translateY(-50%) rotate(.6deg);width:min(392px,calc(100vw - 32px));padding:26px 26px 20px;color:var(--ink);font:500 16px/1.42 "CMU Bright",sans-serif;background:radial-gradient(120px 70px at 86% 92%,#8f6a3455,transparent 70%),radial-gradient(90px 90px at 8% 6%,#a57f4640,transparent 70%),repeating-linear-gradient(0deg,#0000 0 27px,#6b51301c 27px 28px),#d9cba9;box-shadow:0 26px 60px #000a,inset 0 0 60px #7a5a2a4d;clip-path:polygon(0 1%,4% 0,37% .8%,71% 0,100% .6%,99.4% 34%,100% 70%,99% 99%,92% 100%,88% 98.8%,52% 100%,20% 99.2%,1% 100%,.5% 61%)}
.slip h3{font:500 25px/1.1 "CMU Serif",serif;margin:0 0 2px}.slip .how{margin:0 0 14px}.slip label{display:block}.slip .row{display:flex;gap:18px;align-items:end;margin:0 0 14px}.slip .fare{display:flex;align-items:baseline;gap:5px;border-bottom:2px solid var(--ink);font:500 22px "CMU Serif",serif}.slip input[type=number]{width:92px;border:0;background:none;color:inherit;font:inherit;padding:2px 0;-moz-appearance:textfield}.slip .kind{display:flex;gap:14px}.slip .kind label{display:flex;gap:6px;align-items:center;cursor:pointer}.slip input[type=radio]{accent-color:#8c2d12;width:17px;height:17px;margin:0}
.slip input[type=range]{width:100%;margin:2px 0 10px;accent-color:#b5560f;height:26px;cursor:grab}.slip output{display:block}.slip .owe{font:500 54px/1 "CMU Serif",serif;margin:2px 0 2px;color:#8c2d12;font-variant-numeric:tabular-nums}.slip table{width:100%;border-collapse:collapse;margin:14px 0 10px;font-size:15px;font-variant-numeric:tabular-nums}.slip th,.slip td{text-align:right;padding:4px 6px;border-top:1px solid #4a372255;font-weight:500}.slip th:first-child,.slip td:first-child{text-align:left}.slip thead th{border:0;font-size:13.5px}.slip tr.on{background:#8c2d12;color:#f6ead0}.slip .small{font-size:13.5px;line-height:1.38;margin:0}.slip :focus-visible{outline:2px solid #8c2d12;outline-offset:3px}
@media (max-width:720px){.slip{right:50%;top:auto;bottom:12px;transform:translateX(50%);padding:16px 18px 14px}.slip .owe{font-size:38px}.slip table{margin:6px 0;font-size:14px}.slip td,.slip th{padding:2px 6px}.slip h3{font-size:20px}.slip .row{margin-bottom:6px}.slip .how{margin-bottom:6px;font-size:14px}.slip .small{font-size:12px}}`;
export function open(ctx, stage, clock) {
  const el = document.createElement('form'), css = document.createElement('style'), canvas = ctx.app.renderer.domElement; css.textContent = CSS; el.className = 'slip'; el.addEventListener('submit', e => e.preventDefault());
  el.innerHTML = `<h3>How late were you?</h3><p class="how">Turn the hand on the clock, or slide this.</p><input type="range" min="0" max="120" step="1" aria-label="Minutes late"><div class="row"><label>What you paid<span class="fare">£<input type="number" min="0" max="999" step="0.01" value="50" inputmode="decimal" aria-label="Fare in pounds"></span></label><div class="kind" role="radiogroup" aria-label="Ticket"><label><input type="radio" name="kind" value="single" checked>Single</label><label><input type="radio" name="kind" value="return">Return</label></div></div><output aria-live="polite"><span class="line"></span><div class="owe"></div></output><table><thead><tr><th>Minutes late</th><th>Single</th><th>Return</th></tr></thead><tbody>${BANDS.map(b => `<tr><td>${b[1]}</td><td>${b[2]}%</td><td>${b[3]}%</td></tr>`).join('')}</tbody></table><p class="small">The bot’s bands run from 25% at 15 minutes to the full return fare at 120. The ones between, and the return column, are the usual published UK Delay Repay bands. Train companies differ, so check yours, and claim within 28 days. The £50 is only an example.</p>`;
  css.textContent += `body.demo #city{touch-action:none}.slip{max-height:calc(100dvh - 96px);overflow:auto}.slip .line{display:block}
    @media(max-width:720px){.slip{max-height:53dvh}.slip .row{gap:18px}.slip input[type=number]{width:73px}.slip .kind{flex-wrap:wrap;gap:12px}}
    @media(max-height:640px) and (orientation:landscape){.slip{width:40vw;top:56%;right:2vw;padding:16px}.slip .row{flex-wrap:wrap}}`;
  stage.append(css, el);
  const $ = q => el.querySelector(q), range = $('[type=range]'), fare = $('[type=number]'), rows = [...el.querySelectorAll('tbody tr')];
  $('.small').textContent = 'UK Delay Repay 15 (DR15), one delayed journey. Train companies differ. Claim within 28 days. £50 is an example.';
  const show = () => {
    const m = Math.round(clock.get()), kind = $('[name=kind]:checked').value;
    const o = owed(m, fare.valueAsNumber, kind);
    const valid = fare.value !== '' && fare.validity.valid;
    range.value = m;
    const delay = `${m}${m === 120 ? '+' : ''} min late`;
    range.setAttribute('aria-valuetext', delay);
    $('.line').textContent = delay + (!valid ? ' / Enter £0 to £999 in pounds and pence.' :
      m<15 ? ' / Compensation starts at 15 min' : ` / ${o.pc}% of the ${kind} fare`);
    $('.owe').textContent = valid ? '£' + o.pay.toFixed(2) : '—';
    rows.forEach((r, i) => r.classList.toggle('on', BANDS[i] === o.band));
    clock.show(valid ? ('£' + o.pay.toFixed(2)).padStart(7, ' ') : '  -  ');
  };
  const set = m => { clock.set(m); show(); }; range.addEventListener('input', () => set(+range.value)); fare.addEventListener('input', show); el.addEventListener('change', show); el.addEventListener('keydown', e => { if (e.key === 'Escape') ctx.app.closeDemo(); });
  let held = false, was = 0; const down = e => { point(e); const a = clock.angle(); if (!a || a.l > 1.35) return; held = true; canvas.setPointerCapture?.(e.pointerId); canvas.style.cursor = 'grabbing'; was = a.m; if (a.l > .35) set(Math.round(Math.abs(a.m - clock.get()) > 100 ? clock.get() : a.m)); }, point = e => ctx.pointer.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), move = e => { point(e); const a = clock.angle(); if (!held) { canvas.style.cursor = a && a.l < 1.35 ? 'grab' : ''; return; } if (!a) return; let d = a.m - was; if (d > 60) d -= 120; if (d < -60) d += 120; was = a.m; turn += d; set(Math.round(Math.min(120, Math.max(0, turn)))); turn = Math.min(130, Math.max(-10, turn)); }, up = () => { held = false; canvas.style.cursor = ''; }; let turn = clock.get(); canvas.addEventListener('pointerdown', e => { down(e); turn = clock.get(); }, { signal: (el.off = new AbortController()).signal }); canvas.addEventListener('pointermove', move, { signal: el.off.signal }); canvas.addEventListener('pointerup', up, { signal: el.off.signal }); canvas.addEventListener('pointercancel', up, { signal: el.off.signal });
  show(); range.focus({ preventScroll: true }); return () => { el.off.abort(); canvas.style.cursor = ''; css.remove(); el.remove(); };
}
