// Everything on the page that is not the 3D picture.
import { PLAN } from '../plan.js';
import { PROJECTS } from '../content.js';
const $ = (s, e = document) => e.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/█+/g, x => `<span class="ink" role="img" aria-label="blacked out">${x}</span>`);
// The pictures of the real product: media/<project>/<file>.webp, and a small one beside it for the card.
const print = (p, i, words, name) => { const s = p.shots[i]; return `<button type="button" class="print" data-do="look" data-i="${i}" aria-label="${esc(name)}"><img src="media/${p.id}/${s.file}-small.webp" alt="" width="100" height="62" loading="lazy" decoding="async"><span>${esc(words)}</span></button>`; };
const count = p => p.shots.length > 1 ? `See ${p.shots.length} pictures` : 'See the picture', out = l => `<a href="${esc(l[1])}" target="_blank" rel="noopener">${esc(l[0])}</a>`;
export class UI {
  /** P: paste the next advertisement up on the hoarding, and say which one it is. */
  async nextPoster() {
    if (this.pasting) return; this.pasting = true;
    try {
      const { POSTER_NAMES, posterNow, usePoster } = await import('../world/billboard.js'), k = POSTER_NAMES[(POSTER_NAMES.indexOf(posterNow()) + 1) % POSTER_NAMES.length];
      await usePoster(k); this.tell('Poster: ' + ({ polish: 'Metal polish', soda: 'Soft drink', bout: 'Fight bill', modern: 'Modern', travel: 'Travel', matinee: 'Creature feature' }[k] || k));
    } catch (e) { console.warn('The poster would not change', e); } finally { this.pasting = false; }
  }
  /** One short line that fades by itself. */
  tell(words) { const n = document.querySelector('#note'); if (!n) return; n.textContent = words; n.classList.add('on'); clearTimeout(this.noteTimer); this.noteTimer = setTimeout(() => n.classList.remove('on'), 2200); }
  constructor(app) {
    const note = document.createElement('p'); note.id = 'note'; note.setAttribute('role', 'status'); note.setAttribute('aria-live', 'polite'); document.querySelector('#ui').append(note);
    this.app = app; const root = $('#ui'); this.makeViewer();
    $('#lift').innerHTML = PLAN.filter(p => p.id !== 'home').map(p => { const j = PROJECTS.find(q => q.id === p.id); return `<li><button data-go="${p.id}"><span>${esc(j?.name || p.title)}</span></button></li>`; }).join('');
    root.addEventListener('click', e => { const b = e.target.closest('[data-go],[data-do]'); if (!b) return; if (b.dataset.go) { app.go(b.dataset.go); $('#lift-wrap').classList.remove('open'); } else this[b.dataset.do]?.(b); });
    addEventListener('keydown', e => { if (this.viewer.open) return; if (e.key === 'Escape') return this.closeDemo(); if (e.target.closest?.('input,textarea,select')) return; if (!app.demoOpen && (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'PageDown')) { e.preventDefault(); if (!e.repeat) app.next(); } else if (!app.demoOpen && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'p' && !e.target.isContentEditable && !document.body.classList.contains('film')) this.nextPoster(); else if (!app.demoOpen && (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'PageUp')) { e.preventDefault(); if (!e.repeat) app.back(); } });
    let sum = 0, last = 0, spent = false; addEventListener('wheel', e => { if (this.viewer.open || app.demoOpen || e.target.closest?.('.scroll')) return; const n = performance.now(); if (n - last > 220) { sum = 0; spent = false; } last = n; if (spent || app.mode === 'way') return; sum += e.deltaY; if (Math.abs(sum) > 60) { sum > 0 ? app.next() : app.back(); sum = 0; spent = true; }      /* one swipe is one press, however long it coasts */ }, { passive: true });
  }
  next() { this.app.next(); } back() { this.app.back(); } menu() { $('#lift-wrap').classList.toggle('open'); } sound(b) { const on = this.app.audio.toggle(); b.setAttribute('aria-pressed', on); b.textContent = on ? 'Sound on' : 'Sound off'; }
  demo() { this.app.openDemo(); } closeDemo() { this.app.closeDemo(); } more(b) { const d = $('#detail'); d.hidden = !d.hidden; $('#card').classList.toggle('open', !d.hidden); b.textContent = d.hidden ? 'How it works' : 'Less'; b.setAttribute('aria-expanded', !d.hidden); }
  /** One picture, large, over the page. A dialog keeps the focus inside and gives it back. */
  makeViewer() {
    const v = this.viewer = document.createElement('dialog'); v.id = 'viewer'; v.setAttribute('aria-labelledby', 'v-name');
    v.innerHTML = `<header><h2 id="v-name"></h2><button type="button" data-v="shut">Close</button></header><div class="hold"><div class="photo"><img alt="" decoding="async"></div></div><footer><p aria-live="polite"><span class="says"></span> <small></small></p><div class="turn"><button type="button" data-v="full" aria-pressed="false">Full size</button><button type="button" data-v="prev">Previous</button><span class="nth"></span><button type="button" data-v="more">Next</button></div></footer>`;
    document.body.append(v);
    v.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (e.target.classList.contains('hold')) return v.close(); if (e.target.matches('.photo img')) return this.full(); if (b) ({ shut: () => v.close(), full: () => this.full(), prev: () => this.show(this.nth - 1), more: () => this.show(this.nth + 1) })[b.dataset.v](); });
    v.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); this.show(this.nth + (e.key === 'ArrowRight' ? 1 : -1)); } });
    for (const k of ['wheel', 'pointerdown', 'touchstart']) v.addEventListener(k, e => e.stopPropagation(), { passive: true });
    v.addEventListener('close', () => { if (this.from?.isConnected && this.from.offsetParent) this.from.focus(); });
  }
  look(b) { const p = PROJECTS.find(q => q.id === document.body.dataset.place); if (!p?.shots) return; this.from = b; this.showing = p; this.show(+b.dataset.i || 0); this.viewer.showModal(); $('[data-v=shut]', this.viewer).focus(); }
  full(on = !this.viewer.classList.contains('full')) { const b = $('[data-v=full]', this.viewer); this.viewer.classList.toggle('full', on); b.setAttribute('aria-pressed', on); }
  show(i) {
    const p = this.showing, n = p.shots.length, s = p.shots[this.nth = (i + n) % n], v = this.viewer, im = $('img', v); this.full(false);
    im.removeAttribute('src'); im.alt = s.alt; im.width = s.w; im.height = s.h; v.style.setProperty('--w', s.w); v.style.setProperty('--r', s.w / s.h); im.src = `media/${p.id}/${s.file}.webp`;
    $('#v-name').textContent = p.name; $('.says', v).textContent = s.says; $('small', v).textContent = s.from + '.'; $('.nth', v).textContent = `${this.nth + 1} of ${n}`; v.classList.toggle('one', n < 2);
  }
  /** Called when Dot arrives. */
  arrive(plan, place) {
    const p = PROJECTS.find(q => q.id === plan.id), c = $('#card'); document.body.dataset.place = plan.id; document.documentElement.style.setProperty('--room', plan.colour);
    for (const b of document.querySelectorAll('#lift button')) { b.toggleAttribute('aria-current', b.dataset.go === plan.id); if (b.dataset.go === plan.id) b.classList.add('seen'); }
    const near = (p?.links || []).filter(l => l[0] === 'Code on GitHub' || l[0] === 'Live site'); c.classList.remove('open'); c.classList.toggle('shots', !!p?.shots);
    c.innerHTML = p ? `<h2>${esc(p.name)}</h2><p class="result">${esc(p.result)}</p><p class="line">${esc(p.line)}</p>
      <div class="acts"><div class="do">${place.demo ? `<button class="main" data-do="demo">${esc(place.demo.label || 'Try it')}</button>` : ''}<button data-do="more" aria-expanded="false">How it works</button></div>${near.length ? `<p class="out">${near.map(out).join(' ')}</p>` : ''}${p.shots ? print(p, 0, count(p), `${count(p)} of ${p.name}`) : ''}</div>
      <div id="detail" class="scroll" hidden>${p.shots ? `<div class="prints">${p.shots.map((s, i) => print(p, i, s.title, s.title + ', open the picture')).join('')}</div>` : ''}<ul class="flow">${p.flow.map(f => `<li><b>${esc(f[0])}</b> ${esc(f[1])}</li>`).join('')}</ul>${p.points.map(t => `<p>${esc(t)}</p>`).join('')}<p class="links">${(p.links || []).map(out).join(' ')}${p.code ? esc(p.code) : ''}</p></div>` : (place.card || ''); c.classList.toggle('empty', !c.innerHTML); c.classList.add('in');
  }
  leave() { this.viewer.close(); $('#card').classList.remove('in'); }
}
