// One sample per hour. Rows and columns both run oldest to newest.
export const sample = () => Float64Array.from({length:48}, (_,i) =>
  .51 + .19*Math.sin(i*.33) + .132*Math.cos(i*.69) + .079*Math.sin(i*2.85) - .045*Math.cos(i*1.4));

export function gadf(prices) {
  const n=prices.length, lo=Math.min(...prices), hi=Math.max(...prices);
  const phi=Float64Array.from(prices, p=>hi===lo ? 0 : Math.acos(2*((p-lo)/(hi-lo))-1));
  const values=new Float32Array(n*n);
  for(let row=0;row<n;row++) {
    for(let col=0;col<row;col++) {
      const g=Math.sin(phi[row]-phi[col]);
      values[row*n+col]=g;
      values[col*n+row]=-g;
    }
  }
  return values;
}

// The same dye bath is used for the hanging cloth, swatches and the courier's back.
export function weave(c,prices) {
  const field=gadf(prices), n=prices.length, w=c.canvas.width, step=w/n;
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const g=field[j*n+i], f=Math.abs(g)**.77;
    c.fillStyle=g<0 ? `rgb(${40+148*f},${15+118*f},${70+181*f})` :
      `rgb(${40+215*f},${15+160*f},${70+8*f})`;
    c.fillRect(i*step,j*step,step,step);
    c.fillStyle='rgba(17,5,30,.38)';c.fillRect(i*step,j*step,1,step);
    c.fillStyle='rgba(255,233,209,.30)'; c.fillRect(i*step,j*step,step,1);
  }
  for(let i=0;i<w;i+=3) {
    c.fillStyle='rgba(12,3,23,.32)';c.fillRect(0,i,w,1);
    c.fillStyle='rgba(249,213,206,.12)';c.fillRect(i,0,1,w);
  }
  return field;
}

const css=`
.draft{position:absolute;left:5vw;width:min(34vw,490px);top:50%;transform:translateY(-50%);padding:21px 24px;color:#fce6c6;font:500 17px/1.38 "CMU Bright",sans-serif;
 background:repeating-linear-gradient(92deg,#ffffff03 0 1px,transparent 1px 4px),#20132af5;box-shadow:0 8px 32px #100717aa;outline:1px dashed #bb8863;outline-offset:-6px}
.draft h3{font:500 30px/1.1 "CMU Serif",serif;margin:0 0 6px}
.draft p{margin:6px 0}.draft canvas{width:100%;height:clamp(108px,22vh,240px);display:block;touch-action:none;cursor:crosshair;background:#100e1a;border-block:1px solid #966f57}
.draft .ends{display:flex;justify-content:space-between;font-size:14px;margin:6px 0;color:#d8bfeb}
.draft button{text-decoration:underline;text-underline-offset:4px;padding:9px 8px;color:#ffcb79}.draft output{color:#fff0ca}.draft .ends{align-items:center}
.draft .math{font-size:16px;color:#ddcce9}.draft em{color:#d1a2ff;font-style:normal}.draft b{color:#ffba62}.draft .math span{white-space:nowrap}
.draft :focus-visible{outline-color:#fad18f}
@media(orientation:portrait){.draft{top:auto;transform:none;left:4%;bottom:2dvh;width:92%;padding:15px 17px;font-size:15px;max-height:43dvh;overflow:auto}
.draft h3{font-size:22px}.draft canvas{height:13dvh}.draft .math{font-size:14px}.draft .ends{font-size:13px}}
@media(orientation:landscape) and (max-height:570px){.draft{width:41vw;left:2vw;font-size:14px;max-height:92dvh;overflow:auto;padding:14px}.draft h3{font-size:20px}}
`;

export function open(stage,prices,refresh) {
  const wrap=document.createElement('section'),style=document.createElement('style');
  wrap.className='draft';style.textContent=css;
  wrap.innerHTML=`<h3>Draw a price to weave it</h3>
    <p id="draw-help">Drag to draw, or use the arrow keys.</p>
    <div class="ends"><span data-source></span><span>Not market data</span></div>
    <canvas tabindex="0" role="slider" aria-label="Hourly price, arbitrary units" aria-describedby="draw-help" aria-valuemin="0" aria-valuemax="100" width="960" height="384"></canvas>
    <div class="ends"><output></output><span><button type="button">Flatten</button><button type="button">Example</button></span></div>
    <p class="math">Gramian Angular Difference Field. Each square compares two hours: <em>negative</em>, dark zero, <b>positive</b>.</p>
    <p class="math">Scale prices to <span>[-1, 1]</span>, take arccosines, then <span>sin(row angle − column angle)</span>.</p>`;
  stage.append(style,wrap);
  const el=wrap.querySelector('canvas'), c=el.getContext('2d'), out=wrap.querySelector('output');
  const end=prices.length-1, X=i=>14+i*932/end, Y=i=>370-prices[i]*356;
  let idx=0, held=null;
  function draw() {
    c.clearRect(0,0,960,384);
    c.fillStyle='#453351';for(let i=0;i<9;i++)c.fillRect(0,14+i*44.5,960,1);
    for(let i=0;i<=end;i++)c.fillRect(X(i),0,1,384);
    c.strokeStyle='#febc66'; c.lineWidth=5;c.lineJoin='round';c.beginPath();
    for(let i=0;i<=end;i++) c.lineTo(X(i),Y(i));
    c.stroke();c.fillStyle='#dab3ff';c.fillRect(X(idx)-1,0,2,384);
    c.fillStyle='#ffedd6';c.beginPath();c.arc(X(idx),Y(idx),11,0,Math.PI*2);c.fill();
    const value=Math.round(prices[idx]*100);
    out.textContent=`Hour ${idx+1} / 48 : ${value}`;
    el.setAttribute('aria-valuenow',value); el.setAttribute('aria-valuetext',out.textContent);
  }
  function change(source='Your drawn prices') {
    wrap.querySelector('[data-source]').textContent=source;
    refresh(); draw();
  }
  function edit(e,first=false) {
    const box=el.getBoundingClientRect(),clamp=v=>Math.max(0,Math.min(1,v));
    const next=Math.round(clamp(((e.clientX-box.left)*960/box.width-14)/932)*end);
    const v=clamp((370-(e.clientY-box.top)*384/box.height)/356);
    if(!first && next!==idx) {
      const step=Math.sign(next-idx), old=prices[idx];
      for(let i=idx+step;i!==next;i+=step) prices[i]=old+(v-old)*(i-idx)/(next-idx);
    }
    idx=next;prices[idx]=v;change();
  }
  el.onpointerdown=e=>{if(held!==null)return;held=e.pointerId;el.setPointerCapture(held);edit(e,true);};
  el.onpointermove=e=>{if(e.pointerId===held)edit(e);};
  el.onlostpointercapture=()=>{held=null;};
  el.onkeydown=e=>{
    if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      const step=(e.shiftKey?.1:.01)*(e.key==='ArrowUp'?1:-1);
      prices[idx]=Math.max(0,Math.min(1,prices[idx]+step));change();return;
    }
    idx=e.key==='Home'?0:e.key==='End'?end:Math.max(0,Math.min(end,idx+(e.key==='ArrowLeft'?-1:1)));draw();
  };
  const [flat,reset]=wrap.querySelectorAll('button');
  flat.onclick=()=>{prices.fill(.5);change('Flat series');el.focus();};
  reset.onclick=()=>{prices.set(sample());change('Example prices');el.focus();};
  change('Example prices');el.focus({preventScroll:true});
  return ()=>{wrap.remove();style.remove();};
}
