// A small, inspectable precision experiment, not GGUF inference or a session replay.
export function packPair(a,b,bits) {
  const levels=2**bits-1;
  const encode=x=>Math.round((x+1)*levels/2);
  const decode=q=>2*q/levels-1;
  const word=(encode(a)<<bits)|encode(b);
  return {a:decode((word>>>bits)&levels),b:decode(word&levels),
    hex:(word>>>0).toString(16).padStart(bits/2,'0').toUpperCase()};
}

export function trace(c,w,h,state) {
  const {bits,value}=state, sample=packPair(value,-.38,bits);
  c.fillStyle='#02120f';c.fillRect(0,0,w,h);
  c.font='40px "sign-label",monospace';c.fillStyle='#9fffd2';
  c.fillText(`8B / ${bits} BIT    OFFLINE`,44,68);
  c.fillRect(44,88,w-88,2);
  c.fillText('Two example weights',44,152);
  c.fillStyle='#ffdf95';c.font='52px "sign-label",monospace';
  c.fillText(`${value.toFixed(3)}    -0.380`,44,223);
  c.fillStyle='#c2ffea';c.fillText(`packed  0x${sample.hex}`,44,311,w-88);
  c.fillText(`${sample.a.toFixed(3)}    ${sample.b.toFixed(3)}`,44,401);
  c.font='32px "sign-label",monospace';
  c.fillText('Unpacked / uniform rounding',44,456);
  c.fillStyle='#80beaa';c.fillText('Illustration, not model output',44,534,w-88);
  c.fillStyle='#04130e44';for(let y=0;y<h;y+=5)c.fillRect(0,y,w,1);
}

export function open(ctx,stage,st,screen) {
  const panel=document.createElement('form');
  panel.innerHTML=`<style>
    .weight-test{position:absolute;left:4vw;width:min(36vw,415px);max-height:78dvh;overflow:auto;padding:24px;color:#201e19;background:repeating-linear-gradient(#0000 0 25px,#66553624 25px 26px),#d8d1b6;border-inline:5px double #5d624c;box-shadow:0 14px 34px #0009;font:500 17px/1.38 "CMU Bright",sans-serif}
    .weight-test h3{font:700 28px "CMU Serif",serif;margin:0}.weight-test p{margin:8px 0 14px}
    .weight-test input{width:100%;accent-color:#176052;height:30px;margin:0}.weight-test output{display:block;color:#16493e;font-weight:600;margin-bottom:10px}
    .weight-test :focus-visible{outline:2px solid #176052}.weight-test small{display:block;line-height:1.28}
    @media(orientation:portrait){.weight-test{bottom:2dvh;width:92vw;max-height:46dvh;padding:14px;font-size:15px}.weight-test h3{font-size:23px}}
  </style><h3>What fits in four bits?</h3>
  <p>Change the bit depth, then slide a weight to see how it rounds.</p>
  <label>Bits per weight (4 / 8 / 16)<input type="range" min="0" max="2" value="0" step="1" aria-label="Bits per weight"></label>
  <output></output>
  <label>First example weight<input type="range" min="-1" max="1" step=".001" value=".417"></label>
  <output></output>
  <small>Local arithmetic, not a recording or the trained model. Uniform steps from −1 to 1 illustrate precision loss. Size counts weights only, not GGUF overhead.</small>`;
  panel.className='weight-test';
  const [precision,weight]=panel.querySelectorAll('input'),[size,result]=panel.querySelectorAll('output');
  function update(){
    const bits=4<<Number(precision.value), value=Number(weight.value);
    const pack=packPair(value,-.38,bits);
    precision.setAttribute('aria-valuetext',`${bits} bits`);
    st.test={bits,value};
    st.goal=6-3*Number(precision.value);
    size.textContent=`${bits} bits × 8 billion = ${bits} GB`;
    result.textContent=`${value.toFixed(3)} becomes ${pack.a.toFixed(4)} / error ${Math.abs(value-pack.a).toFixed(5)}`;
    screen.paint(0);
  }
  panel.oninput=update;
  panel.onkeydown=e=>{if(e.key==='Escape')ctx.app.closeDemo();};
  stage.append(panel);update();precision.focus({preventScroll:true});
  return ()=>{st.test=null;panel.remove();};
}
