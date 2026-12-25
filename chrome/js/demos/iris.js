// Room 7's demo. One made-up salon week, worked through in the same order as the real thing:
// photograph the shelf, check the rows, project seven days of bookings, source, approve once.
import * as T from 'three';
import { Batch, rbox, slab, cyl, hoop } from './kinetic.js';
import { clamp, damp, ease, lerp, rng, span } from '../engine/maths.js';

const DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'], ML = 200, SLOTS = 8;
export const GOODS = [
  {name:'Quince',price:6.2,ink:'#e8a368'}, {name:'Bay rum',price:7.5,ink:'#d9774f'},
  {name:'Mallow',price:5.8,ink:'#79b5a1'}, {name:'Juniper',price:8.1,ink:'#d8c37c'},
  {name:'Tar',price:9.6,ink:'#b9a3a0'}];
// Which bottle stands where along the counter. The gap is where Dot is pretending.
export const SHELF = [0,1,2,3,0,4,2,null,3,1,0];
// Recipes: millilitres of each product that one appointment uses.
const JOBS = [{name:'a wash and cut',use:[40,0,30,0,0]}, {name:'a shave',use:[10,35,0,0,0]},
  {name:'a beard trim',use:[0,0,0,30,20]}, {name:'a scalp treatment',use:[25,0,20,0,45]}];
const ROTA = [0,1,0,2,1,0,3,2], job = (d,s) => JOBS[ROTA[(d*3+s)%8]];
const WEEK = [4,5,4,6,7,8,3];
const SELLERS = [{name:'Supplier A',day:1,rate:1.5,sells:[0,1,2,3,4]},
  {name:'Supplier B',day:2,rate:1.2,sells:[0,1,2,3,4]}, {name:'Supplier C',day:4,rate:1,sells:[0,1,2,3]}];

/** Walk the week in order. Finds the first appointment each product cannot cover, and by how much it falls short. */
export function project(stock, week, arrive = []) {
  const left = stock.map(n => n*ML), out = GOODS.map(() => null), short = GOODS.map(() => 0);
  const level = GOODS.map((_,g) => { const a = new Float32Array(DAYS.length*SLOTS+1); a[0] = left[g]; return a; });
  for (let d=0; d<DAYS.length; d++) {
    for (const a of arrive) if (a.day===d) { left[a.good] += a.n*ML; level[a.good][d*SLOTS] = left[a.good]; }
    for (let s=0; s<SLOTS; s++) {
      if (s < week[d]) job(d,s).use.forEach((ml,g) => {
        if (ml > left[g]) { short[g] += ml-left[g]; out[g] ||= {day:d, slot:s, at:d*SLOTS+s+1, job:job(d,s).name}; left[g] = 0; }
        else left[g] -= ml;
      });
      left.forEach((v,g) => level[g][d*SLOTS+s+1] = v);
    }
  }
  return {level, out, short};
}

/** Hard filters first (sells it, arrives in time), then the cheapest. `one` is the owner's feedback: a single delivery. */
export function source(plan, one = false) {
  const need = GOODS.map((g,i) => ({good:i, n:Math.ceil(plan.short[i]/ML), by:plan.out[i]})).filter(l => l.n);
  const fits = (s,l) => s.sells.includes(l.good) && s.day <= l.by.day, cost = (s,l) => GOODS[l.good].price*s.rate;
  const rank = (list,ls) => [...list].sort((a,b) => ls.reduce((t,l) => t+l.n*(cost(a,l)-cost(b,l)),0) || a.day-b.day);
  const sole = one && (rank(SELLERS.filter(s => need.every(l => fits(s,l))),need)[0] || SELLERS[0]);
  return need.map(l => {
    const from = sole || rank(SELLERS.filter(s => fits(s,l)),[l])[0] || SELLERS[0], late = !fits(from,l);
    const cheaper = SELLERS.find(s => cost(s,l) < cost(from,l));
    const why = late ? 'Nobody arrives sooner' : sole ? 'One delivery, all in time' : !cheaper ? 'Cheapest, and in time' :
      cheaper.sells.includes(l.good) ? `${cheaper.name.slice(-1)} is cheaper but too late` : `${cheaper.name.slice(-1)} does not sell it`;
    return {...l, from, late, why, each:cost(from,l)};
  });
}

const money = n => '£'+n.toFixed(2), hour = s => `${String(9+s).padStart(2,'0')}:00`, W = 1376, H = 888;

export default function salon(ctx, room) {
  const {kit, phone, calm, dot, audio, app} = ctx, {scene, mirror, eye, carriage, fan, start, spacing, odd, bottle, home, count} = room;
  const tall = innerHeight > innerWidth, F = phone ? 1.62 : 1, canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const x = canvas.getContext('2d'), tex = new T.CanvasTexture(canvas); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  const glass = new T.Mesh(new T.PlaneGeometry(1.7,1.097), new T.MeshBasicMaterial({map:tex, transparent:true, depthWrite:false, fog:false, color:new T.Color(1.22,1.2,1.16)}));
  glass.position.z = .034; glass.renderOrder = 4; glass.visible = false; mirror.add(glass);
  // The photograph is a real one: the counter, seen by the eye.
  const PW = 1.60, PH = .456, SPAN = 2.72, MID = start+5*spacing+.02;
  const film = new T.WebGLRenderTarget(phone?768:1280, phone?219:365, {type:T.HalfFloatType, samples:phone?0:4});
  const shot = new T.Mesh(new T.PlaneGeometry(PW,PH), new T.MeshBasicMaterial({map:film.texture, fog:false}));
  shot.position.set(0,.205,.03); shot.visible = false; shot.renderOrder = 3; mirror.add(shot);
  const lens = new T.PerspectiveCamera(2*Math.atan(SPAN*PH/PW/2/1.75)*180/Math.PI, PW/PH, .1, 30);
  lens.position.set(MID,1.40,2.38); lens.lookAt(MID,1.165,.646);
  // Marks on the counter, one round the foot of every bottle it has counted.
  const marks = SHELF.map((g,i) => { const m = new T.Mesh(hoop(i===odd?.17:.108,.0045,40,6), kit.glow(i===odd?'#ff5a2c':'#8ff4ee',2.6)); m.rotation.x = Math.PI/2; m.position.set(start+i*spacing,1.009,.648); m.visible = false; scene.add(m); return m; });
  const flash = new T.PointLight('#dff6ff',0,5); flash.position.set(MID,1.75,1.7); scene.add(flash);
  // The docket: a clipboard that comes down in front of the bottles.
  const DW = 640, DH = 860, paper = document.createElement('canvas'); paper.width = DW; paper.height = DH;
  const y = paper.getContext('2d'), slipTex = new T.CanvasTexture(paper); slipTex.colorSpace = T.SRGBColorSpace; slipTex.anisotropy = 8;
  const board = new Batch(), wood = kit.mat('wood',{color:'#4a2a1c',grime:.8}), steel = kit.mat('metal',{color:'#8d8f8a',rust:.35}), tape = kit.mat('fabric',{color:'#8c7f6b'});
  board.add(rbox(.53,.70,.016,.012),wood,0,.35,0); board.add(rbox(.17,.045,.03,.008),steel,.01,.683,.016,0,0,.02); board.add(cyl(.013,.013,.17,14),steel,.01,.70,.028,0,0,Math.PI/2); board.add(slab(.07,.17,.004),tape,-.235,.09,.010,0,0,.5);
  const docket = board.done({cast:false}), sheet = new T.Mesh(new T.PlaneGeometry(.47,.632), new T.MeshBasicMaterial({map:slipTex, transparent:true, fog:false, color:new T.Color(.80,.76,.70)}));
  sheet.position.set(.004,.338,.0125); sheet.rotation.z = -.008; docket.add(sheet); docket.rotation.set(-.13,tall?0:-.13,.012); docket.visible = false; scene.add(docket);
  const rest = tall ? new T.Vector3(.10,1.004,.80) : new T.Vector3(1.225,1.004,.815);

  const views = tall ? { photo:[[.05,1.55,3.06],[.05,.90,.14]], week:[[.05,1.62,3.06],[.05,.90,.14]], basket:[[.10,1.36,1.78],[.10,1.15,.8]] }
    : { photo:[[.33,1.80,2.98],[.33,1.655,.14]], week:[[.27,1.82,2.90],[.27,1.665,.14]], basket:[[.40,1.80,2.84],[.40,1.655,.14]] };
  const focus = {pos:new T.Vector3(...views.photo[0]), look:new T.Vector3(...views.photo[1]), fov:39, phoneFov:tall?69:39}, pull = new T.Vector3();
  let S = null, panel, el, dirty = true, noise = rng(12);
  const fresh = () => ({step:'photo', T:0, n:0, taken:false, read:GOODS.map((_,g) => SHELF.filter(v => v===g).length), pick:0, week:[...WEEK], day:4, reveal:0, basket:[], fill:0, one:false, order:null, presses:0, shown:null, drop:1});
  const plan = () => project(S.read, S.week, S.step==='basket'||S.step==='done' ? S.basket.slice(0,Math.floor(S.fill)).map(l => ({good:l.good,n:l.n,day:l.from.day})) : []);

  // ── writing on the glass ──
  const font = (n,face='"CMU Bright"',w='600') => { x.font = `${w} ${Math.round(n*F)}px ${face}`; };
  const wax = (a,b,c,d,col,w=4) => { x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(a,b); x.quadraticCurveTo((a+c)/2+2,(b+d)/2+3,c,d); x.stroke(); };
  function fog(top) {
    x.clearRect(0,0,W,H); const g = x.createRadialGradient(W/2,H*.46,H*.3,W/2,H/2,W*.66); g.addColorStop(0,'#0b1518f4'); g.addColorStop(.7,'#0d181bee'); g.addColorStop(1,'#1b1613c0'); x.fillStyle = g; x.fillRect(0,0,W,H);
    if (top) x.clearRect(...top);
  }
  const col0 = phone ? 292 : 232, colW = (W-col0-34)/7, head = phone ? 158 : 146, rowH = (H-head-(phone?18:52))/5, rowsY = 566, sixth = (W-60)/6;
  function drawPhoto() {
    const pw = PW/1.7*W, ph = PH/1.097*H, px = (W-pw)/2, py = (1.097/2-.205-PH/2)/1.097*H; fog(S.taken ? [px,py,pw,ph] : null);
    x.textAlign = 'left'; font(phone?27:29); x.fillStyle = '#f7dfc6'; x.fillText(S.step==='photo' ? S.taken ? 'Counting the photo' : 'Hold still' : 'Check these rows', px+4, py-14);
    const tw = x.measureText('Counting the photo').width; x.fillStyle = '#b9c9c6'; font(phone?21:23,'"CMU Bright"','400'); x.fillText('Stock: not changed yet', px+tw+34, py-14);
    if (S.taken) {
      x.strokeStyle = '#efe2cb'; x.lineWidth = 9; x.strokeRect(px,py,pw,ph);
      for (let i=0; i<S.n; i++) {
        const v = new T.Vector3(start+i*spacing,1.0,.71).project(lens), top = new T.Vector3(start+i*spacing,i===odd?1.37:1.36,.65).project(lens), cx = px+(v.x*.5+.5)*pw, by = py+(.5-v.y*.5)*ph+5, ty = py+(.5-top.y*.5)*ph, bw = i===odd?84:62, un = i===odd;
        x.strokeStyle = un ? '#ff6a38' : '#8ff4ee'; x.lineWidth = un ? 5 : 3.4; const q = 17; for (const [a,b,sx,sy] of [[cx-bw/2,ty,1,1],[cx+bw/2,ty,-1,1],[cx-bw/2,by,1,-1],[cx+bw/2,by,-1,-1]]) { x.beginPath(); x.moveTo(a+sx*q,b); x.lineTo(a,b); x.lineTo(a,b+sy*q); x.stroke(); }
        x.textAlign = 'center'; font(phone?18:21); x.fillStyle = un ? '#ff6a38' : '#0b1518'; if (!un) { x.fillStyle = '#8ff4ee'; x.fillRect(cx-15*F,ty-15*F,30*F,25*F); x.fillStyle = '#0b1518'; } x.fillText(un ? '?' : String(i<odd?i+1:i), cx, ty+4*F);
      }
    }
    const seen = GOODS.map((_,g) => S.step==='photo' ? SHELF.slice(0,S.n).filter(v => v===g).length : S.read[g]);
    for (let g=0; g<=5; g++) {
      const cx = 30+sixth*(g+.5), un = g===5, n = un ? +(S.n>odd) : seen[g], on = S.step==='confirm' && g===S.pick; x.textAlign = 'center';
      if (on) { x.fillStyle = '#ffb48a26'; x.fillRect(cx-sixth/2+5,rowsY-22,sixth-10,H-rowsY-36); wax(cx-sixth*.33,H-70,cx+sixth*.33,H-74,'#ffb48a',7); }
      x.fillStyle = un ? '#ff7a4c' : GOODS[g].ink; font(phone?27:31); x.fillText(un ? 'No match' : GOODS[g].name, cx, rowsY+22);
      x.fillStyle = un ? '#ff7a4c' : '#fff3df'; font(phone?72:92,'"DIN Condensed","CMU Bright"','700'); x.fillText(String(n), cx, rowsY+(phone?148:128));
      x.fillStyle = '#b9c9c6'; font(phone?18:21,'"CMU Bright"','400'); x.fillText(un ? 'left off' : n===1 ? 'bottle' : 'bottles', cx, rowsY+(phone?188:168));
      if (un && n && S.step==='confirm') { wax(cx-48,rowsY+118,cx+50,rowsY+62,'#ff5a2c',8); wax(cx-44,rowsY+70,cx+46,rowsY+112,'#ff5a2c',7); }
    }
  }
  function drawWeek(P) {
    fog(); const X = i => col0+colW*i/SLOTS, max = GOODS.map((_,g) => Math.max(500,S.read[g]*ML,...P.level[g]));
    for (let d=0; d<7; d++) {
      const a = col0+colW*d, on = S.step==='week' && d===S.day; if (on) { x.fillStyle = '#ffb48a24'; x.fillRect(a+2,20,colW-4,H-48); }
      x.textAlign = 'center'; x.fillStyle = on ? '#ffcfae' : '#f1e3cf'; font(phone?29:31); x.fillText(DAYS[d], a+colW/2, 24+30*F);
      for (let s=0; s<SLOTS; s++) { x.fillStyle = s<S.week[d] ? on ? '#ffb48a' : '#d9c7ae' : '#ffffff17'; const w = (colW-28)/SLOTS; x.fillRect(a+14+w*s, 24+46*F, w-4, phone?28:22); }
      x.strokeStyle = '#f7dfc62b'; x.lineWidth = 2; x.beginPath(); x.moveTo(a,24); x.lineTo(a+2,H-34); x.stroke();
    }
    x.textAlign = 'left'; x.fillStyle = '#b9c9c6'; font(phone?21:24,'"CMU Bright"','400'); x.fillText('Bookings', 26, 24+63*F);
    GOODS.forEach((g,i) => {
      const base = head+rowH*(i+1)-16, tall = rowH-(phone?36:40), lev = S.shown[i], o = P.out[i], end = S.reveal, Y = v => base-tall*v/max[i];
      x.textAlign = 'left'; x.fillStyle = g.ink; font(phone?30:33); x.fillText(g.name, 26, base-tall*.45); x.fillStyle = '#c9d2cd'; font(phone?20:22,'"CMU Bright"','400'); x.fillText(`${S.read[i]} on shelf`, 26, base-tall*.45+27*F);
      x.strokeStyle = '#f7dfc655'; x.lineWidth = 2; x.beginPath(); x.moveTo(col0,base); x.lineTo(W-34,base+1); x.stroke();
      x.beginPath(); x.moveTo(X(0),base); const n = Math.min(56,Math.floor(end)); for (let k=0; k<=n; k++) x.lineTo(X(k),Y(lev[k])); if (n<56) x.lineTo(X(end),Y(lerp(lev[n],lev[n+1],end-n))); const last = X(Math.min(56,end)); x.lineTo(last,base); x.closePath(); x.globalAlpha = .34; x.fillStyle = g.ink; x.fill(); x.globalAlpha = 1;
      x.strokeStyle = g.ink; x.lineWidth = 5; x.lineJoin = 'round'; x.beginPath(); for (let k=0; k<=n; k++) x[k?'lineTo':'moveTo'](X(k),Y(lev[k])); if (n<56) x.lineTo(X(end),Y(lerp(lev[n],lev[n+1],end-n))); x.stroke();
      if (o && o.at<=end) {
        const a = X(o.at); x.fillStyle = '#ff4b2a'; for (let k=a; k<last-8; k+=20) { x.globalAlpha = .75; wax(k,base-3,k+11,base-19,'#ff4b2a',4); } x.globalAlpha = 1;
        x.beginPath(); x.arc(a,base,11,0,7); x.fill(); const text = `Out ${DAYS[o.day]} ${hour(o.slot)}`; font(phone?28:29); const tw = x.measureText(text).width, right = a+tw+20<W-30; x.textAlign = right ? 'left' : 'right'; x.fillStyle = '#ff9a7c'; x.fillText(text, right ? a+14 : a-14, base-30);
      }
    });
    if (S.reveal<56) wax(X(S.reveal),30,X(S.reveal),H-40,'#ffcfae',5);
    for (const l of S.basket.slice(0,Math.floor(S.fill))) { const a = X(l.from.day*SLOTS), b = head+rowH*(l.good+1)-16; if (!l.n) continue; x.textAlign = 'left'; font(phone?24:24); x.fillStyle = '#fff3df'; x.fillText(`+${l.n} ${l.from.name.slice(-1)}`, a+7, b-rowH+(phone?46:44)); wax(a,b-rowH+24,a,b,'#fff3df',4); }
  }
  function drawDocket() {
    y.clearRect(0,0,DW,DH); y.fillStyle = '#f0e3c8'; y.beginPath(); y.moveTo(4,3); y.lineTo(DW-5,0); y.lineTo(DW-2,DH-34); for (let i=0;i<=24;i++) y.lineTo(DW-2-i*(DW-6)/24,DH-22+(i%2?13:0)); y.closePath(); y.fill();
    const r = rng(8); for (let i=0;i<150;i++) { y.fillStyle = r()<.5?'#8a5a2a12':'#5a3a1c10'; y.fillRect(r()*DW,r()*DH,r()*70,1+r()*3); } y.strokeStyle = '#7a451f22'; y.lineWidth = 15; y.beginPath(); y.arc(505,715,74,.3,5.7); y.stroke();
    const t = (s,a,b,n,col='#2a1a12',al='left',face='"CMU Bright"',w='600') => { y.font = `${w} ${n}px ${face}`; y.fillStyle = col; y.textAlign = al; y.fillText(s,a,b); };
    t('Supplier basket',34,92,46,'#2a1a12','left','"CMU Serif"','700'); t('Simulated order, made-up prices',35,128,27,'#6d3a22','left','"CMU Bright"','400'); y.fillStyle = '#2a1a12'; y.fillRect(34,142,DW-68,3);
    const step = Math.min(122,560/Math.max(1,S.basket.length)), n = S.fill; S.basket.forEach((l,i) => {
      if (n < i+.15) return; const b = 150+step*i, done = n>=i+1, on = S.step==='basket' && i===S.pick && n>=S.basket.length; if (on) { y.fillStyle = '#e8794a38'; y.fillRect(24,b+5,DW-48,step-8); }
      t(GOODS[l.good].name,38,b+46,35); if (!done) return t(n<i+.6 ? 'Asking three suppliers' : 'Dropping the late ones',38,b+80,24,'#7b5038','left','"CMU Bright"','400');
      t(`${l.n} × ${money(l.each)}`,DW-190,b+46,29,'#2a1a12','right'); t(money(l.n*l.each),DW-38,b+46,33,'#2a1a12','right'); t(`${l.from.name.slice(-1)}, ${DAYS[l.from.day]} morning. ${l.why}.`,38,b+82,27,l.late?'#b32d12':'#63452f','left','"CMU Bright"','400'); y.fillStyle = '#2a1a1230'; y.fillRect(34,b+step-1,DW-68,2);
    });
    if (S.basket.length && n>=S.basket.length) { const vans = new Set(S.basket.filter(l => l.n).map(l => l.from.name)).size; y.fillStyle = '#2a1a12'; y.fillRect(34,DH-124,DW-68,3); t(`${vans} ${vans===1?'delivery':'deliveries'}`,38,DH-78,28,'#63452f','left','"CMU Bright"','400'); t(money(total()),DW-38,DH-74,46,'#2a1a12','right'); }
    if (!S.basket.length && S.step!=='week') { t('Nothing runs out.',38,220,34); t('Nothing to order.',38,264,34); }
    if (S.order) { y.save(); y.translate(330,DH-196); y.rotate(-.17); y.strokeStyle = y.fillStyle = '#b3260fdd'; y.lineWidth = 8; y.strokeRect(-222,-60,444,112); y.font = '700 74px "DIN Condensed","CMU Bright"'; y.textAlign = 'center'; y.fillText('ORDERED ONCE',0,24); y.restore(); }
    slipTex.needsUpdate = true;
  }
  const total = () => S.basket.reduce((t,l) => t+l.n*l.each,0);

  // ── the panel ──
  function build(stage) {
    panel = document.createElement('section'); panel.id = 'salon';
    panel.innerHTML = `<style>
      #salon{position:absolute;bottom:max(14px,env(safe-area-inset-bottom));width:min(96vw,860px);background:#190e0bf4;color:#fbeedb;padding:15px 16px 10px;font-size:17px;line-height:1.3}
      #salon::before{content:"";position:absolute;inset:0 0 auto;height:5px;background:repeating-linear-gradient(115deg,#b9202f 0 16px,#f6e6cd 16px 30px,#1f4a6b 30px 46px,#f6e6cd 46px 60px)}
      #salon p{margin:0 0 9px;min-height:1.3em}#salon .row{display:flex;gap:6px;align-items:stretch;flex-wrap:wrap}
      #salon .tabs{display:flex;gap:4px;flex:1 1 330px}#salon .amount{display:flex;gap:4px;align-items:center}#salon .amount b{min-width:34px;text-align:center;font-size:21px}
      #salon button{min-height:44px;padding:7px 12px;border:1px solid #a98768;background:#33201a;color:#fbeedb;font-size:16px;touch-action:manipulation}
      #salon .tabs button{flex:1;padding:4px 2px}#salon button[aria-pressed=true]{background:#ffb48a;color:#25110a;border-color:#ffb48a}#salon button.main{background:#fbeedb;color:#25110a;border-color:#fbeedb;font-weight:600}
      #salon button:hover{border-color:#ffb48a}#salon small{display:block;margin-top:8px;font-size:14px;color:#d9c3ab}#salon [hidden]{display:none!important}
      @media(min-width:1000px){#salon{left:24px;width:min(66vw,860px)}}
      @media(max-width:620px){#salon{font-size:16px;padding:13px 10px 9px}#salon .tabs{flex-basis:100%}#salon .tabs button{font-size:14px}#salon button{padding:6px 9px}#salon .main{flex:1}}
      @media(max-height:520px){#salon{padding:9px 10px 5px;bottom:0;font-size:14px}#salon p{margin-bottom:4px}#salon button{min-height:34px}#salon small{margin-top:3px;font-size:12px}}
      </style><p aria-live="polite"></p><div class="row"><div class="tabs"></div><div class="amount"><button data-a="less" aria-label="One fewer">−</button><b></b><button data-a="more" aria-label="One more">+</button></div><button data-a="back"></button><button class="main" data-a="go"></button></div>
      <small>Simulation. The salon, its bookings, recipes, suppliers and prices are made up.</small>`;
    stage.append(panel); const q = s => panel.querySelector(s); el = {say:q('p'), tabs:q('.tabs'), amount:q('.amount'), num:q('b'), back:q('[data-a=back]'), go:q('[data-a=go]')};
    panel.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.i) { S.pick = S.day = +b.dataset.i; audio.play('clink',{k:.15}); refresh(); } else act[b.dataset.a]?.(); };
  }
  function advise() {
    if (S.step==='photo') return S.taken ? 'The eye has photographed the shelf. It is counting what it sees.' : 'Photographing the shelf.';
    if (S.step==='confirm') return `It reads ${S.read.reduce((a,b) => a+b)} bottles, and one shiny thing that matches nothing you sell. Nothing changes until you confirm.`;
    const P = plan(), first = P.out.map((o,g) => o && {...o,g}).filter(Boolean).sort((a,b) => a.at-b.at), f = first[0];
    if (S.step==='week') return S.reveal<56 ? 'Taking each booking off the stock, in order.' : f ? `${GOODS[f.g].name} runs out first: ${DAYS[f.day]} at ${hour(f.slot)}, during ${f.job}. Change a day and watch it move.` : 'Nothing runs out this week. Add some bookings.';
    if (S.step==='basket') return S.fill<S.basket.length ? 'Searching suppliers. Late ones are ruled out, then the cheapest wins.' : !S.basket.length ? 'Nothing runs out, so there is nothing to buy. Go back and add bookings.' : f ? `${GOODS[f.g].name} still runs out on ${DAYS[f.day]} at ${hour(f.slot)}${S.basket.some(l => l.late) ? '. Nobody can deliver sooner.' : '. Order more.'}` : `Nothing runs out now. ${money(total())}. ${S.one ? 'All in one delivery. Approve it, or go back to the cheapest.' : 'Change an amount, send it back for one delivery, or approve it.'}`;
    return S.presses>1 ? `Approved ${S.presses} times. Still exactly one order.` : 'One order placed. Press it again: it still places only one.';
  }
  function refresh() {
    if (!S) return; dirty = true; const s = S.step, list = s==='confirm' ? GOODS.map((g,i) => [g.name,i]) : s==='week' ? DAYS.map((d,i) => [`${d} ${S.week[i]}`,i]) : s==='basket' && S.fill>=S.basket.length ? S.basket.map((l,i) => [GOODS[l.good].name,i]) : [];
    if (s==='basket') S.pick = Math.min(S.pick,Math.max(0,S.basket.length-1)); const sel = s==='week' ? S.day : S.pick, had = panel.contains(document.activeElement) && document.activeElement.dataset.i;
    el.say.textContent = advise(); el.tabs.hidden = el.amount.hidden = !list.length; el.tabs.innerHTML = list.map(([n,i]) => `<button data-i="${i}" aria-pressed="${i===sel}">${n}</button>`).join(''); if (had!=null && had!==false) el.tabs.querySelector(`[data-i="${had}"]`)?.focus();
    el.num.textContent = s==='confirm' ? S.read[sel] : s==='week' ? S.week[sel] : S.basket[sel]?.n ?? '';
    const ready = s==='confirm' || s==='week' && S.reveal>=56 || s==='basket' && S.fill>=S.basket.length || s==='done'; el.go.hidden = !ready || s==='basket' && !S.basket.length; el.go.textContent = {confirm:'Confirm the count',week:'Find suppliers',basket:'Approve',done:'Approve again'}[s] || '';
    el.back.hidden = !ready || s==='confirm' || s==='week'; el.back.textContent = s==='done' ? 'Start again' : !S.basket.length ? 'Back to bookings' : S.one ? 'Cheapest instead' : 'One delivery only';
  }
  const change = k => { if (S.step==='confirm') S.read[S.pick] = clamp(S.read[S.pick]+k,0,6); else if (S.step==='week') S.week[S.day] = clamp(S.week[S.day]+k,0,SLOTS); else if (S.step==='basket' && S.basket[S.pick]) S.basket[S.pick].n = clamp(S.basket[S.pick].n+k,0,9); else return; audio.play('clink',{k:.2}); refresh(); };
  const search = () => { S.step = 'basket'; S.basket = source(project(S.read,S.week),S.one); S.fill = 0; S.pick = 0; refresh(); };
  const act = {
    less:() => change(-1), more:() => change(1),
    back() { if (S.step==='done') { S = fresh(); marks.forEach(m => m.visible = false); shot.visible = false; dot.to(bottle,.8); } else if (!S.basket.length) { S.step = 'week'; } else { S.one = !S.one; search(); } refresh(); },
    go() {
      if (S.step==='confirm') { S.step = 'week'; S.day = 4; S.reveal = calm ? 56 : 0; S.shown = project(S.read,S.week).level.map(a => a.slice()); shot.visible = false; marks.forEach(m => m.visible = false); dot.to('puddle',.6); audio.play('splash',{k:.4}); }
      else if (S.step==='week') search(); else if (S.step==='basket') { S.order = {total:total()}; S.presses = 1; S.step = 'done'; audio.play('clunk'); dot.to(bottle,.8); dot.jiggle(1); docket.rotation.z = .05; }
      else if (S.step==='done') { S.presses++; audio.play('clink',{k:.4}); docket.rotation.z = -.04; } refresh();
    },
  };
  const click = e => {
    ctx.pointer.set(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight); const h = app.hit([glass]); if (!h?.uv || !S) return; const a = h.uv.x*W, b = (1-h.uv.y)*H;
    if (S.step==='confirm' && b>rowsY-30) { const g = Math.floor((a-30)/sixth); if (g>=0 && g<5) { S.pick = g; refresh(); } } else if (S.step==='week' && a>col0) { const d = clamp(Math.floor((a-col0)/colW),0,6); if (d!==S.day) { S.day = d; refresh(); } else change(1); }
  };
  function photograph() {
    const r = app.renderer, keep = [r.getRenderTarget(),glass.visible,fan.visible,shot.visible]; glass.visible = fan.visible = shot.visible = false; lens.layers.mask = ctx.camera.layers.mask; lens.updateMatrixWorld(); r.setRenderTarget(film); r.render(scene,lens); r.setRenderTarget(keep[0]); glass.visible = keep[1]; fan.visible = keep[2]; shot.visible = S.taken = true;
  }
  return {
    object:mirror, label:'Order for next week', focus,
    start(stage) { S = fresh(); build(stage); glass.visible = true; app.renderer.domElement.addEventListener('click',click); docket.position.copy(rest); docket.position.y += 2; focus.pos.set(...views.photo[0]); focus.look.set(...views.photo[1]); refresh(); },
    stop() { if (!S) return; S = null; app.renderer.domElement.removeEventListener('click',click); panel?.remove(); glass.visible = shot.visible = docket.visible = false; flash.intensity = 0; marks.forEach(m => m.visible = false); fan.scale.set(1,1,1); if (dot.shape!=='custom') dot.to(bottle,.7); },
    update(t,dt) {
      if (!S) return; S.T += dt; flash.intensity *= Math.exp(-dt*7); const s = S.step, slot = 1.35, each = .37;
      if (s==='photo') {
        if (!S.taken && S.T>slot) { photograph(); if (!calm) flash.intensity = 26; audio.play('clink',{k:.5}); refresh(); }
        const n = S.taken ? clamp(Math.floor((S.T-slot-.5)/each)+1,0,SHELF.length) : 0;
        if (n!==S.n) { S.n = n; marks[n-1].visible = true; count(n<=odd ? n : n===odd+1 ? n : n); if (n===odd+1) { dot.jiggle(.7); audio.play('buzz',{k:.5}); } else audio.note(n%5); dirty = true; }
        if (S.T > slot+.5+each*SHELF.length+.6) { S.step = 'confirm'; refresh(); }
      } else if (s==='week' && S.reveal<56) {
        const was = S.reveal; S.reveal = Math.min(56,S.reveal+dt*13); if ((was/8|0)!==(S.reveal/8|0)) audio.play('clink',{k:.2}); if (project(S.read,S.week).out.some(o => o && o.at>was && o.at<=S.reveal)) audio.play('buzz',{k:.4}); dirty = true; if (S.reveal>=56) refresh();
      } else if (s==='basket' && S.fill<S.basket.length) { const was = S.fill|0; S.fill = Math.min(S.basket.length,S.fill+dt*(calm?9:.85)); dirty = true; if ((S.fill|0)!==was) { audio.play('clink',{k:.3}); refresh(); } }
      // The eye runs the counter, then hangs back over the docket.
      const run = S.taken ? clamp((S.T-slot-.5)/each,0,10) : 0, at = s==='photo' ? start+spacing*(Math.floor(run)+ease(clamp((run%1)*1.5))) : s==='basket'||s==='done' ? rest.x+.05 : start+10*spacing+.06;
      eye.position.x = damp(eye.position.x,at,s==='photo'?14:3.4,dt); carriage.position.y = damp(carriage.position.y,.60,5,dt); eye.position.y = carriage.position.y+1.72; fan.visible = s==='photo' && S.taken; fan.scale.y = 1.86; fan.scale.x = 1.15; fan.material.uniforms.pulse.value = S.n===odd+1 ? .9 : 0;
      const down = s==='basket'||s==='done'; if (down) docket.visible = true; docket.position.set(rest.x,damp(docket.position.y,rest.y+(down?0:2),down?6:3,dt),rest.z); docket.rotation.z = damp(docket.rotation.z,.012,5,dt); if (!down && docket.position.y>rest.y+1.6) docket.visible = false;
      const V = views[s==='photo'||s==='confirm' ? 'photo' : s==='week' ? 'week' : 'basket']; pull.set(...V[0]); if (tall && s==='photo' && S.taken) pull.x += clamp(eye.position.x-.05,-.35,.75)*.8; const px = pull.x-V[0][0]; focus.pos.set(damp(focus.pos.x,pull.x,2.6,dt),damp(focus.pos.y,pull.y,2.6,dt),damp(focus.pos.z,pull.z,2.6,dt)); focus.look.set(damp(focus.look.x,V[1][0]+px,2.6,dt),damp(focus.look.y,V[1][1],2.6,dt),damp(focus.look.z,V[1][2],2.6,dt));
      if (S.shown) { const P = plan(); let move = 0; S.shown.forEach((a,g) => { for (let k=0;k<a.length;k++) { const v = damp(a[k],P.level[g][k],9,dt); move = Math.max(move,Math.abs(v-a[k])); a[k] = v; } }); if (move>.4) dirty = true; }
      if (dirty) { dirty = false; if (s==='photo'||s==='confirm'||S.step==='confirm') drawPhoto(); else drawWeek(plan()); tex.needsUpdate = true; if (S.step==='basket'||S.step==='done') drawDocket(); }
    },
    go: () => act.go(), state: () => S,
    dispose() { tex.dispose(); slipTex.dispose(); film.dispose(); },
  };
}
