import { rng } from '../engine/maths.js';

export const levels = ['Calm','Normal','Wild'];
const sigma=[.42,1,2.8], fee=.30, spread=.42;
const transition=[[.97,.025,.005],[.02,.96,.02],[.005,.045,.95]];

// Five one-minute log returns per observation. The hidden state is inferred
// strictly forwards: the dial changes the generator, never the probabilities.
export class Detector {
  constructor(seed=470) {
    this.r=rng(seed); this.p=[.02,.96,.02]; this.logp=[0,0,0];
    this.source=this.state=1;
    this.price=100; this.hour=new Float64Array(12); this.cursor=0;
    this.trace=new Float64Array(65); this.samples=0;
    this.stats=levels.map(()=>({n:0,sum:0,sq:0}));
    this.up=this.down=this.wait=0;
    for(let i=0;i<65;i++) this.tick();
    this.delay=0;
  }
  set(k) {
    if(this.source===k) return;
    this.source=k; this.wait=0; this.delay=k===this.state?0:null;
  }
  tick() {
    let variance=0, change=0;
    for(let i=0;i<5;i++) {
      const cycle=1+.24*Math.cos((this.samples*5+i)*Math.PI/195);
      const z=Math.sqrt(-2*Math.log(1-this.r()))*Math.cos(2*Math.PI*this.r());
      const raw=sigma[this.source]*z*cycle;
      change+=raw; variance+=(raw/cycle)**2;
    }
    this.price*=Math.exp(change/10000);
    this.trace.copyWithin(0,1); this.trace[64]=this.price;
    // Only the state known before this return can own it.
    const old=this.stats[this.state];
    old.n++; old.sum+=change; old.sq+=change*change;
    let prior=0;
    for(const v of this.hour) prior+=v;
    this.ratio=this.samples<12?1:Math.sqrt(variance*12/Math.max(.0001,prior));
    this.shock=this.ratio>2.5;
    this.hour[this.cursor]=variance; this.cursor=(this.cursor+1)%12;
    this.samples++;
    const p=this.p, scores=this.logp;
    for(let j=0;j<3;j++) {
      let pred=0;
      for(let i=0;i<3;i++) pred+=p[i]*transition[i][j];
      scores[j]=Math.log(pred)-5*Math.log(sigma[j])-.5*variance/(sigma[j]**2);
    }
    const peak=Math.max(...scores);
    let total=0,best=0;
    for(let j=0;j<3;j++) {
      total+=p[j]=Math.exp(scores[j]-peak);
      if (p[j]>p[best]) best=j;
    }
    for(let i=0;i<3;i++) p[i]/=total;
    // Two-sided CUSUM on log volatility relative to the latched state.
    // Dead band and threshold here are illustrative, not fitted QTE parameters.
    const residual=.5*Math.log(Math.max(1e-6,variance/5)/(sigma[this.state]**2))+.1066;
    this.up=Math.max(0,this.up+residual-.19); this.down=Math.max(0,this.down-residual-.19);
    if (p[best]>.72 && ((best>this.state && this.up>1.38)||(best<this.state && this.down>1.38))) {
      this.state=best; this.up=this.down=0;
    }
    if(this.delay===null) {
      this.wait++;
      if(this.source===this.state) this.delay=this.wait;
    }
    const s=this.stats[this.state], n=s.n;
    this.mean=s.sum/Math.max(1,n); this.cost=spread+2*fee;
    this.t=n<2?0:this.mean/Math.sqrt(Math.max(1e-9,(s.sq-s.sum*this.mean)/(n-1)/n));
    this.trade=!this.shock && n>=2 && Math.abs(this.t)>=2 && Math.abs(this.mean)>this.cost;
    this.closed=this.shock || this.state===2;
  }
}

export function controls(ctx,stage,sim,choose,levers) {
  const desk=document.createElement('section');
  desk.id='gatehouse';
  desk.innerHTML=`<style>
    #gatehouse{position:absolute;bottom:max(14px,env(safe-area-inset-bottom));background:#0c181cf5;color:#ece6cf;border-top:3px solid #ab885e;width:min(96vw,680px);padding:11px 16px;font-size:16px;line-height:1.32}
    #gatehouse .report{display:flex;gap:14px;align-items:center}
    #gatehouse canvas{width:29%;height:74px;border-left:1px solid #95744e;border-bottom:1px solid #95744e}
    #gatehouse output{display:block;font:600 21px "CMU Bright";color:#ffcf8c}
    #gatehouse .levers{display:flex;gap:5px;margin:9px 0}
    #gatehouse button{flex:1;padding:8px 4px;min-height:44px;border:1px solid #897f68;border-bottom-width:4px;background:#233437}
    #gatehouse button[aria-pressed=true]{background:#ebcf9d;color:#112329;border-color:#d9a45b}
    #gatehouse small{display:block;color:#c5d0cb;font-size:14px}
    @media(max-width:580px){#gatehouse{padding:9px;font-size:14px}#gatehouse canvas{display:none}#gatehouse output{font-size:18px}#gatehouse small{font-size:13px}}
    @media(max-height:540px){#gatehouse{bottom:0;font-size:13px}#gatehouse canvas{display:none}#gatehouse .levers{margin:3px 0}#gatehouse button{min-height:34px;padding:3px}}
    </style><div class="report"><canvas width="360" height="144" aria-label="Recent simulated prices"></canvas>
    <div>Change the water. Time the gate in five-minute bars.<output></output>
    <div class="tape"></div><div class="rule"></div></div></div>
    <div class="levers">${levels.map((l,i)=>`<button aria-keyshortcuts="${i+1}">${i+1} &nbsp; ${l}</button>`).join('')}</div>
    <small>Simulated prices &amp; spread. HMM + CUSUM. Stop above 2.5&times; hourly volatility. Real patterns failed to beat costs reliably.</small>`;
  stage.append(desk);
  const buttons=desk.querySelectorAll('button'), tape=desk.querySelector('.tape'),
    rule=desk.querySelector('.rule'), status=desk.querySelector('output'), x=desk.querySelector('canvas').getContext('2d');
  let last=-1;
  function draw() {
    if(last===sim.samples) return;
    last=sim.samples;
    const lo=Math.min(...sim.trace), hi=Math.max(...sim.trace);
    x.clearRect(0,0,360,144); x.strokeStyle='#375251'; x.lineWidth=1;
    for(let i=1;i<=5;i++) x.strokeRect(i*60,0,0,144);
    x.lineWidth=3; x.strokeStyle='#90d6cb'; x.beginPath();
    sim.trace.forEach((v,i)=>x.lineTo(i*5.59,135-(v-lo)*126/(hi-lo || 1))); x.stroke();
    const lag=sim.delay===null?`waiting ${sim.wait} bars`:sim.source!==sim.state?'signal drift':sim.delay?`noticed in ${sim.delay} bar${sim.delay===1?'':'s'}`:'in sync';
    status.textContent=`Gate: ${levels[sim.state]} / ${lag}`;
    tape.textContent=`Simulated ${sim.price.toFixed(3)}  |  5m / 1h: ${sim.ratio.toFixed(2)}x${sim.shock?'  Shock stop':''}`;
    rule.textContent=`${sim.trade?'Trade':'Sit out'}: t = ${sim.t.toFixed(1)}, move ${Math.abs(sim.mean).toFixed(2)} vs ${sim.cost.toFixed(2)} bp cost`;
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===sim.source)));
  }
  const pull=i=>{choose(i); last=-1; draw();};
  buttons.forEach((b,i)=>b.onclick=()=>pull(i));
  const key=e=>{ if (!e.repeat && !e.metaKey && !e.altKey && !e.ctrlKey && /^[123]$/.test(e.key)) pull(+e.key-1); };
  const click=e=>{
    ctx.pointer.set(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight);
    const hit=ctx.app.hit(levers);
    if(hit) for(let o=hit.object;o;o=o.parent) if(levers.includes(o)){pull(levers.indexOf(o));break;}
  };
  addEventListener('keydown',key); ctx.app.renderer.domElement.addEventListener('click',click); draw();
  return {draw, close(){removeEventListener('keydown',key); ctx.app.renderer.domElement.removeEventListener('click',click); desk.remove();}};
}
