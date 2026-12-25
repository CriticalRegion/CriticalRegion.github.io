import { panel } from './aftershock.js';

// Paired errors are planned, not sampled. The transmission is read back as
// fields; a decision depends on what actually came back over the radio.
const calls = ['Bay 17', 'Kite 53', 'Bay 28', 'North 81', 'Kite 72'];
const choices = [
  [['left', '240'], ['right', '090'], ['left', '310']],
  [['climb', '4000'], ['descend', '2000'], ['climb', '6000']],
  [['right', '270'], ['left', '210'], ['right', '150']],
  [['descend', '3000'], ['climb', '5000'], ['descend', '1000']],
  [['left', '140'], ['right', '250'], ['left', '080']],
];
const words = ([action, value]) => value.length === 3
  ? `Turn ${action} heading ${value}` : `${action === 'climb' ? 'Climb' : 'Descend'} to ${Number(value).toLocaleString('en-GB')} feet`;

export function transmission(round, pick) {
  const sent = choices[round][pick], reply = sent.slice();
  if (round === 0) reply[0] = sent[0] === 'left' ? 'right' : 'left';
  if (round === 3) reply[1] = String(+sent[1] + 1000);
  if (round === 4 && pick !== 1) reply[1] = sent[1][0] + sent[1][2] + sent[1][1];
  return { sent: words(sent), reply: words(reply), wrong: sent.some((v, i) => v !== reply[i]) };
}

const css = `
.vv{--ice:#a1dbff;--ink:#071626;background:#08192a;color:#e6f6ff;display:grid;grid-template-columns:46% 1fr;align-items:center;font:500 21px/1.32 "CMU Bright",sans-serif;box-shadow:inset 0 0 36px #02070f}
.vv canvas{width:100%;display:block;mask-image:radial-gradient(circle,#000 66%,transparent 71%)}
.vv article{padding:20px 32px 20px 16px}
.vv h2{margin:8px 0;font:600 42px/1.12 "CMU Bright",sans-serif}
.vv p{margin:8px 0 16px}
.vv aside{display:flex;justify-content:space-between;color:var(--ice);font-variant-numeric:tabular-nums}
.vv small{display:block;color:#adcae0;font-size:17px}
.vv button{display:block;width:100%;background:repeating-linear-gradient(#c9dfec 0 3px,#c6dbe8 3px 4px);color:var(--ink);border-left:12px solid #377fc6;padding:12px 16px;margin:9px 0;text-align:left;font-weight:600;box-shadow:inset 0 -3px #869bad,0 3px 0 #020a0e}
.vv button[data-accept=no]{border-left-color:#ea812c}
.vv button:hover,.vv button:focus-visible{background:#ffe1a1;outline:2px solid #fff;outline-offset:2px}
.vv strong{color:#ffe2a1}.vv .out{border-left:3px solid #729bbe;padding-left:12px}
.vv.small{display:block;padding:14px 16px 24px;font-size:18px}
.vv article>small{border-top:1px solid #395573;margin-top:16px;padding-top:10px}
.vv kbd{font:600 15px "CMU Bright";margin-right:16px;border:1px solid #68859b;padding:1px 6px}
.vv.small canvas{display:block;width:min(63vw,29vh);margin:auto}
.vv.small article{padding:0}.vv.small h2{font-size:32px}.vv.small small{font-size:15px}`;

export function start(ctx, stage, mesh, radio) {
  const ui = panel(ctx, stage, mesh, 1080, 620, css, `
    <div></div><article><aside></aside><div aria-live="polite"></div>
    <small>Small text version of VoiceVector, the voice app. Simulated flights and planned readback errors.</small></article>`, 'vv');
  const el = ui.el, body = el.querySelector('[aria-live]'), status = el.querySelector('aside');
  el.setAttribute('aria-label', 'VoiceVector controller desk');
  el.firstElementChild.append(radio.scope);
  let round = 0, score = 0, tx, phase;
  function paint(next, first = false) {
    phase = next;
    const name = calls[round];
    status.innerHTML = `<span>Flight ${round + 1} / 5</span><span>${score} correct</span>`;
    if (phase === 'send') {
      body.innerHTML = `<h2>${name}</h2><p>Give an instruction. Check that the pilot repeats it exactly.</p>
        ${choices[round].map((c, i) => `<button data-pick="${i}" ${i ? '' : 'data-first'}><kbd>${i + 1}</kbd>${words(c)}</button>`).join('')}`;
    } else {
      body.innerHTML = `<div class="out"><small>Tower to ${name}</small>${tx.sent}</div>
        <h2>${name}</h2><p>&ldquo;${tx.reply}, ${name}.&rdquo;</p>` + (phase === 'check'
        ? `<button data-accept="yes">Readback correct</button><button data-accept="no">Negative &mdash; repeat instruction</button>`
        : `<p><strong>${tx.right ? 'Correct.' : 'Not quite.'}</strong> ${tx.wrong ? `The pilot should have said &ldquo;${tx.sent}.&rdquo;` : 'The pilot repeated your instruction exactly.'}</p>
          <button data-next>${round === 4 ? `Play again (${score} / 5)` : 'Next flight'}</button>`);
    }
    if (!first) body.querySelector('button').focus();
  }
  el.addEventListener('keydown', e => {
    if (phase === 'send' && /^[123]$/.test(e.key) && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey)
      body.querySelector(`[data-pick="${Number(e.key) - 1}"]`).click();
  });
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (phase === 'send') {
      tx = transmission(round, +b.dataset.pick);
      radio.say(calls[round], tx.sent, tx.reply);
      ctx.audio.play('ring'); paint('check');
    } else if (phase === 'check') {
      tx.right = (b.dataset.accept === 'no') === tx.wrong;
      if (tx.right) score++;
      radio.say(calls[round], tx.wrong ? 'Negative.' : 'Correct.', tx.sent);
      ctx.audio.note(tx.right ? 4 : 0); paint('grade');
    } else {
      if (++round === calls.length) round = score = 0;
      radio.say(calls[round], 'On frequency', 'Standing by');
      paint('send');
    }
  });
  paint('send', true);
  return { update: ui.place, stop() { radio.say(); } };
}
