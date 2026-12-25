// Clawback's demo. You work the claw: aim with the mouse, a finger or the arrow keys, and hand the difference back.
import * as THREE from 'three';

const css = `position:fixed;left:50%;bottom:26px;transform:translateX(-50%);display:flex;gap:22px;align-items:center;max-width:calc(100vw - 32px);padding:13px 20px;background:#04141ae0;border:1px solid #8fdcff55;border-radius:3px;color:#f3f1ea;font:500 17px/1.4 "CMU Bright",sans-serif`;
const btn = (text, act) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.style.cssText = 'flex:none;padding:9px 16px;background:#f3f1ea;color:#0a1114;border-radius:3px;font-weight:600'; b.addEventListener('click', act); return b; };

export function clawGame(ctx, api) {
  let off = [], keys = 0, live, last = -1; const on = (t, e, f) => { t.addEventListener(e, f); off.push(() => t.removeEventListener(e, f)); };
  const play = stage => {
    const { C } = api; api.reset(); C.by = 'you'; C.wait = 1; last = -1;
    const bar = document.createElement('div'); bar.style.cssText = css;
    const say = document.createElement('span');
    live = document.createElement('b'); live.setAttribute('aria-live', 'polite');
    live.style.cssText = 'white-space:nowrap;color:#bfe9ff;font-weight:600';
    say.textContent = ctx.phone ? 'Drag over a coin. Drop on orange.' : 'Aim for a coin with the pointer or arrow keys. Click or press Space to drop.';
    const drop=btn('Drop', e => { e.stopPropagation(); api.drop(); });
    bar.append(say,live,drop); stage.append(bar);drop.focus({preventScroll:true});
    on(window, 'keydown', e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        keys = e.key === 'ArrowLeft' ? -1 : 1; e.preventDefault();
        if(!e.repeat&&!C.pending&&C.phase==='roam')C.tx=Math.max(-5.1,Math.min(5.1,C.tx+keys*.19));
      } else if (e.key === 'ArrowDown' || (e.key === ' ' && e.target.id!=='close')) {
        e.preventDefault(); if(!e.repeat)api.drop();
      }
    });
    on(window, 'keyup', e => { if (e.key.startsWith('Arrow')) keys = 0; });
    on(window, 'blur', () => { keys = 0; });
    const cv = ctx.app.renderer.domElement;
    const aim = e => {
      ctx.pointer.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
      return api.aim();
    };
    const touchAction=cv.style.touchAction; cv.style.touchAction='none';
    off.push(()=>{cv.style.touchAction=touchAction;});
    on(cv, 'pointermove', aim); on(cv, 'click', e => { if (aim(e)) api.drop(); });
    bar.style.flexWrap = 'wrap'; bar.style.justifyContent = 'center'; bar.style.width = 'max-content';
    bar.style.gap = '6px 16px'; bar.style.fontSize = ctx.phone ? '15px' : '17px';
  };
  return {
    start(stage) { return play(stage); },
    stop() { off.forEach(f => f()); off = []; keys = 0; live = null; api.C.by = 'machine'; },
    update(t, dt) {
      const { C, state, PRICE } = api; if (keys && !C.pending && C.phase === 'roam') { C.by = 'you'; C.tx = Math.max(-5.1, Math.min(5.1, C.tx + keys * dt * 3.4)); }
      if (live && last !== state.back) { last = state.back; const all = PRICE.old - PRICE.new; live.textContent = last >= all - .01 ? 'Both phones cost the same now.' : `Example: ${api.euro(last)} of ${api.euro(all)} returned`; }
    },
  };
}

/** Where a flat object is on the page, in CSS pixels. Only exact when the camera faces it. */
const P = new THREE.Vector3();
export function rect(ctx, mesh) { const g = mesh.geometry.parameters, o = { x: 1e9, y: 1e9, X: -1e9, Y: -1e9 }; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.set(a * g.width / 2, b * g.height / 2, 0).applyMatrix4(mesh.matrixWorld).project(ctx.camera); const x = (P.x * .5 + .5) * innerWidth, y = (.5 - P.y * .5) * innerHeight; o.x = Math.min(o.x, x); o.X = Math.max(o.X, x); o.y = Math.min(o.y, y); o.Y = Math.max(o.Y, y); } return { x: o.x, y: o.y, w: o.X - o.x, h: o.Y - o.y }; }
