import { clamp, rng, span } from '../engine/maths.js';
import { loadFace } from '../engine/signs.js';

// Times on the tape, not wall time. The capstan sticks in two places.
const takes = [
  [0, 'Is the little wheel going round?'],
  [3, 'Good. I keep doing this to a blank tape.'],
  [7, 'There was just the one, at first.'],
  [10, 'Every morning I had to introduce myself.'],
  [14, 'Forgot the lot overnight. Even its own work.'],
  [18, 'I gave it a clock. Not for the time.'],
  [21.5, 'So it knew how much time was left.'],
  [25, 'Then I made a few more.'],
  [28, 'Put a board up there, on the wall.'],
  [31, "They could read each other's notes."],
  [34, 'Saved me going up and down the stairs.'],
  [38, 'Then they started waking each other up.'],
  [42, 'That was a very noisy Tuesday.'],
  [45.5, 'One of them just sits and judges the rest.'],
  [49, "Never met a single one of them."],
  [52.5, "They don't ask me things now."],
  [55.5, 'They decide. They write down why.'],
  [59, 'I taught them to remember, for next time.'],
  [63, 'I ought to have written down when I last slept.'],
  [68, 'My coat was on the chair this morning.'],
  [72, "Someone had sewn the button back on."],
  [76, "I'm not sure who runs the night shift now."],
  [80, "If you're going home, would you mind..."],
  [83.5, "Don't switch it off at the wall."],
  [87, ''],
];
const scraps = [
  'The milk is on the sill.',
  'I mended your blue sleeve.',
  'Please feed the fish on Friday.',
  'Mum rang twice about the snow.',
  'I kept you the end of the loaf.',
  'You can have my window seat.',
];
// What the marker missed. Only ever the rough shape of the thing. Bars are words nobody is meant to have.
const gist = [
  ['THE NIGHT MACHINES', 'They start when the lights go off.', 'Nobody ██████ asks them to.', 'If one █████ ██ falls asleep', 'the others wake it.'],
  ['ABOUT THE CLOCK', 'Each is told how long is left.', 'Not the hour. ██████ ████████', 'It ████ counts down for all', 'of them at once.'],
  ['ABOUT THE JUDGE', 'One of them does no work.', 'It judges ████████ the others.', 'It has never met ██ ██████', 'and thinks that is fair.'],
  ['ABOUT THE NOTES', 'They read each other’s notes.', '██████ They say thank you.', 'Not to ███ ██████ us.', '████████ To each other.'],
  ['ABOUT ASKING', 'They used to ask ██ ██████.', 'Now they decide, and write', 'down why. ████ ███████ The', 'reasons are good. ██████'],
  ['ABOUT TOMORROW', 'One of them ██████ remembers.', 'It keeps a book of ████████', 'what went wrong, so the', 'next night ██ ████ is easier.'],
];
const pad = n => String(n | 0).padStart(2, '0');
function sheet(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c.getContext('2d');
}

function filePage(c, index) {
  const r = rng(59 + index);
  const paper = c.createLinearGradient(30, 0, 710, 130);
  for (const [x, col] of [[0,'#a39671'],[.08,'#d3c69e'],[.47,'#e1d8bb'],[.5,'#c9bb96'],[.52,'#e6dab5'],[1,'#bdad88']]) paper.addColorStop(x,col);
  c.fillStyle = paper; c.fillRect(0,0,720,960);
  for (let i=0; i<36000; i++) {
    c.fillStyle = i%2 ? '#331e0c14' : '#fff8da29';
    c.fillRect(r()*720,r()*960,1+r()*2,1);
  }
  c.fillStyle = '#2a241d'; c.font = '26px sign-file,monospace';
  c.fillText('NIGHT OFFICE   /   CARBON COPY',70,76);
  c.fillText('0'+(index+1),600,76);
  c.fillRect(68,93,580,2);
  c.font = 'bold 31px sign-file,monospace';
  const marker=(x,y,w)=>{
    for (let i=0; i<4; i++) {
      c.lineWidth=10+r()*11; c.strokeStyle=i===0?'#16161395':i===3?'#130f0ac4':'#0d0e0bf1';
      const dy=y-18+i*5;c.beginPath();c.moveTo(x-6+r()*6,dy+r()*3);
      c.bezierCurveTo(x+w*.3,dy-5+r()*9,x+w*.7,dy+r()*7,x+w+2+r()*9,dy+r()*6-3);c.stroke();
    }
  };
  // the gist sits in one block near the top, or lower down, so no two pages scan alike
  const told=gist[index], rowOf=[[0,1,2,3,4],[0,2,3,4,5],[0,1,2,3,4],[1,2,3,4,5],[0,2,3,4,5],[0,1,2,3,4]][index];
  for (let j=0; j<17; j++) {
    const y = 156+j*42, k=rowOf.indexOf(j);
    if (k>=0) {
      let x=70;c.fillStyle='#1e1b15';c.font=`${k?'':'bold '}${k?30:33}px sign-file,monospace`;
      for (const word of told[k].split(' ')) {
        const bar=word[0]==='█', w=bar?word.length*18:c.measureText(word).width;
        if (bar) { c.fillStyle='#3a3129a0';for(let i=0;i<word.length;i++)c.fillText(String.fromCharCode(97+r()*26),x+i*18,y+r()*2);marker(x,y,w);c.fillStyle='#1e1b15'; }
        else { c.fillText(word,x,y+r());c.globalAlpha=.5;c.fillText(word,x+.8,y);c.globalAlpha=1; }
        x+=w+15;
      }
      c.font='bold 31px sign-file,monospace';continue;
    }
    if (j===8+(index*3)%7) {
      c.fillStyle=c.strokeStyle='#1e1b15';c.lineWidth=.58;
      c.fillText(scraps[index],70,y,594);c.strokeText(scraps[index],70,y,594);
      continue;
    }
    if (j===6 || j===15 || j===rowOf[4]+1) continue;
    const end = j%5===3 ? 295+r()*265 : 563+r()*94;
    for (let x=70; x<end-12; x+=14) {
      c.fillStyle='#3a3129a0';
      c.fillText(String.fromCharCode(97+r()*26),x,y+r()*2);
    }
    for (let i=0; i<4; i++) {
      c.lineWidth=10+r()*12; c.strokeStyle=i===0?'#16161395':i===3?'#130f0ac4':'#0d0e0bf1';
      c.beginPath();
      const dy=y-18+i*5;
      c.moveTo(60+r()*8,dy+r()*4);
      c.bezierCurveTo(180,dy-10+r()*17,380,dy+r()*11,end+5+r()*15,dy+r()*8-3);
      c.stroke();
    }
    for(let k=0;k<8;k++){
      c.strokeStyle='#9a8d7130';c.lineWidth=r()*1.5;c.beginPath();
      const x=75+r()*(end-90),yy=y-24+r()*27;
      c.moveTo(x,yy);c.lineTo(Math.min(end,x+r()*128),yy+1);c.stroke();
    }
  }
  c.save(); c.translate(435,911); c.rotate(-.095);
  c.strokeStyle=c.fillStyle='#8e342dbb'; c.lineWidth=4; c.strokeRect(-12,-38,218,54);
  c.font='bold 34px sign-file,monospace'; c.fillText('WITHHELD',10,0); c.restore();
}

// A negative painted in pools of light. No eyes under the reflections.
export function portrait(c,t,breath) {
  const wash=(x,y,r,a,b)=>{ const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,a);g.addColorStop(1,b);return g; };
  const mass=(d,col)=>{ c.fillStyle=col; c.fill(new Path2D(d)); };
  const oval=(x,y,a,b,col,tilt=0)=>{ c.fillStyle=col;c.beginPath();c.ellipse(x,y,a,b,tilt,0,6.284);c.fill(); };
  const cue=(at,len)=>Math.sin(Math.PI*span(t,at,at+len))**2;
  const turn=cue(28,4)+cue(70,5), rub=cue(60,4), cough=cue(43.2,1.9);
  const lean=cue(5,8)+cue(77,11), nod=3*Math.sin(t*1.2)+cough*13+rub*14;
  c.fillStyle=wash(358,80,335,'#d9e987','#17291e'); c.fillRect(0,0,512,336);
  c.fillStyle='#172316b0';
  for(let i=0;i<9;i++) c.fillRect(i*65,0,i%3?4:16,336);
  for(let i=0;i<12;i++) c.fillRect(312,i*24,210,8);
  c.fillStyle='#fbffd4'; c.fillRect(33,23,173,8);
  c.save(); c.translate(251+lean*10+Math.sin(t*.73)*7,142+breath*2);
  c.scale(1+lean*.18,1+lean*.18);
  mass('M-220 215 Q-206 136 -171 126 L-88 101 -50 63 44 56 72 99 Q169 114 192 138 L224 210Z',wash(154,97,306,'#e2e4ae','#253324'));
  mass('M-56 41 L55 37 59 99 21 210 -28 209 -69 99Z',wash(59,99,91,'#586644','#0b1511'));
  mass('M-47 68 L-69 105 -29 142 -8 97Z M40 61 L61 101 31 134 13 99Z','#657254');
  mass('M-24 105 L25 106 10 128 16 209 -24 206 -8 126Z','#0a1510');
  mass('M-50 66 L-91 93 -109 130 -75 127 -89 146 -24 210 -59 105Z',wash(-100,130,90,'#97a678','#33412a'));
  mass('M50 68 L92 98 111 124 69 124 85 139 10 210 60 97Z',wash(92,127,105,'#dde4aa','#405132'));
  mass('M-151 131 L-176 207 -182 204Z M141 130 L171 195 166 206Z M86 161 L140 153 143 161Z','#25332691');
  c.save(); c.translate(turn*15,nod); c.rotate(-.08+.04*Math.sin(t*.8)+.17*cough);
  oval(-61,7,12,21,'#172319',-.23);oval(61,5,10,18,'#a3a46a',.2);
  mass('M-66 -31 Q-71 -88 -12 -99 Q46 -107 62 -61 Q72 -39 60 1 L54 45 29 78 Q16 91 -12 87 L-49 57 -62 12Z',wash(68,-28,100,'#b6c279','#0c1711'));
  mass('M-64 6 Q-90 -49 -59 -80 L-75 -76 Q-59 -97 -33 -100 L-46 -108 Q1 -103 18 -111 L13 -105 Q64 -100 66 -58 L57 -32 41 -65 21 -72 -10 -64 -44 -70 -53 -29Z','#121a13');
  for(let i=0;i<34;i++){
    const a=i*.077-2.9;
    oval(Math.cos(a)*63,Math.sin(a)*74-28,3+i%4,11+i%7,i%4?'#0d170fa6':'#7b906330',a-1.8);
  }
  c.translate(turn*36,0); c.scale(1-.36*turn,1);
  mass('M14 -18 L31 23 15 33 4 26Z',wash(28,17,26,'#a4ac68','#192418'));
  mass('M50 9 L58 -7 52 33 38 63 15 82 -3 82 21 74 26 62 31 57 27 51Z',wash(48,31,49,'#95a56c','#31412d'));
  mass('M-63 -28 L-56 13 -45 56 -21 77 -48 60 -61 31Z','#9bb16a55');
  mass('M-49 -31 Q-20 -40 -7 -27 L-42 -30Z M8 -27 Q25 -43 51 -30 L20 -31Z','#162217');
  mass('M41 7 L52 8 32 45 21 37Z','#9eab652e');
  oval(11,54,17,6+breath*2,'#65744a52',-.06);
  oval(10,49,17,2+breath*3,'#070f0b',-.06);
  oval(-2,20,50,54,wash(-9,21,54,'#030c07ba','#07130b00'));
  oval(8,-10,10,2,'#abb077');
  for (const k of [-1,1]) {
    c.save(); c.translate(k*31+6,-7); c.rotate(k*-.08);
    const glass=new Path2D('M-28 -11 Q-15 -16 25 -12 Q29 -5 20 11 Q-10 21 -23 10Z');
    c.fillStyle='#132016'; c.fill(glass); c.lineWidth=3; c.strokeStyle='#060e0a'; c.stroke(glass);
    c.clip(glass);
    c.translate(-9+Math.sin(t*1.8)*6+turn*25+nod*.55,0);
    c.rotate(-.29);
    c.globalAlpha=k>0?.86:.23;
    c.fillStyle=wash(0,-3,27,'#faffd4','#506841');
    c.fillRect(-9,-18,11,31); c.fillRect(11,-20,2,40);
    c.fillStyle='#f6ffce';c.fillRect(-32,-5,74,2);
    oval(-3,-3,14,9,wash(-3,-3,12,'#fcffeb','#f2ffa700'));
    c.restore();
  }
  c.restore();
  const hand=Math.max(rub,cough);
  if(hand>.01) {
    c.translate(-24,253-hand*(261-49*cough)); c.rotate(.27);
    oval(-6,55,32,65,'#192819');
    for(let i=0;i<4;i++) oval(12-i*12,11+i*6,8,33,'#293322',-.28);
    mass('M-40 83 L28 85 17 254 -111 239Z','#86976a');
  }
  c.restore();
}

function fragments(c,i,t) {
  c.fillStyle='#12231a'; c.fillRect(0,0,256,168);
  c.fillStyle='#c9e76a';
  if (i===1) {
    c.font='bold 62px monospace'; c.fillText('01:'+pad(59-t%60),32,105);
    for(let k=0;k<50;k++) c.fillRect(28+k*4,119,2,k%5?4:9);
  } else if(i===2 || i===6) {
    for(let j=0;j<12;j++) {
      const x=10+j%4*61,y=10+(j>>2)*52;
      c.strokeStyle='#768f45'; c.strokeRect(x,y,52,43);
      for(let l=0;l<5;l++) c.fillRect(x+7,y+7+l*6,Math.min(38,((t*(18+j)+j*51)%208)-l*40 > 0 ? ((t*(18+j)+j*51)%208)-l*40 : 0),2);
    }
  } else if(i===3 || i===8) {
    c.fillRect(70,7,113,155); c.fillStyle='#142217';
    for(let j=0;j<13;j++) { c.fillRect(78,20+j*10,92,1);c.fillRect(76,18+j*10,96*clamp((t%9)*1.6-j),7); }
  } else if(i===7) {
    const reflection=c.createLinearGradient(0,0,190,145);
    reflection.addColorStop(0,'#505d42');reflection.addColorStop(.29,'#142624');
    reflection.addColorStop(.32,'#425039');reflection.addColorStop(.35,'#071511');reflection.addColorStop(1,'#151914');
    c.fillStyle=reflection;c.fillRect(0,0,256,168);
  }
  else {
    for(let j=0;j<245;j++) c.fillRect(j,85+Math.sin(t*3+j/12)*Math.sin(j/42)*(i===4?1:54),2,3);
  }
  c.fillStyle='#08161275';for(let j=0;j<168;j+=3)c.fillRect(0,j,256,1);
}

function murmur(audio) {
  const a=audio.context;
  if(!a || !audio.input || !audio.noise)return null;
  const tone=a.createOscillator(), air=a.createBufferSource();
  air.buffer=audio.noise; air.loop=true; tone.type='sawtooth';
  const filter=a.createBiquadFilter(), gain=a.createGain(), bed=a.createBiquadFilter(), hiss=a.createGain();
  bed.type='highpass';bed.frequency.value=1500;hiss.gain.value=0;air.connect(bed).connect(hiss).connect(audio.input);
  filter.type='bandpass'; filter.Q.value=3; gain.gain.value=0;
  tone.connect(filter); air.connect(filter); filter.connect(gain).connect(audio.input);
  tone.start(); air.start();
  return {
    set(v,f,lost) {
      gain.gain.setTargetAtTime(v*.077,a.currentTime,v?.035:.012);
      hiss.gain.setTargetAtTime(.006+.034*lost,a.currentTime,.06);
      filter.frequency.setTargetAtTime(420+f*380,a.currentTime,.07);
      tone.frequency.setTargetAtTime(86+f*23,a.currentTime,.045);
    },
    stop() {
      gain.gain.setTargetAtTime(0,a.currentTime,.012);hiss.gain.setTargetAtTime(0,a.currentTime,.012);
      tone.onended=()=>{gain.disconnect();hiss.disconnect();};
      tone.stop(a.currentTime+.065);air.stop(a.currentTime+.065);
    },
  };
}

export default function transmission(ctx, rack, desk, focus, camera, scene) {
  const { THREE, audio, calm }=ctx, src=sheet(512,336), negative=sheet(320,210), noise=sheet(512,336);
  loadFace('file');
  const r=rng(984), snow=noise.createImageData(512,336);
  for(let i=0;i<snow.data.length;i+=4) {
    const n=r()*255;
    snow.data.set([n*.87,n,n*.58,255],i);
  }
  noise.putImageData(snow,0,0);
  const feed=new THREE.WebGLRenderTarget(192,128);
  const rear=new THREE.PerspectiveCamera(52,1.5,.05,3.4);
  rear.layers.set(5);
  const monitor=new THREE.ShaderMaterial({
    uniforms:{film:{value:feed.texture},level:{value:1}},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D film;uniform float level; varying vec2 v;
      void main(){vec2 p=vec2(v.x,${rack.userData.built?'v.y':'1.-v.y'});
        float y=dot(texture2D(film,p).rgb,vec3(.25,.6,.15));
        vec2 grid=abs(fract(p*vec2(8.,6.))-.5);
        float scope=step(.48,max(grid.x,grid.y))*.074;
        gl_FragColor=vec4(vec3(.71,1.,.31)*(.026+scope+min(1.,y*3.5))*(.74+.26*cos(p.y*310.))*level,1.);
      }`,
  });
  let lastFeed=-1;
  const tubes=[];
  for(let i=0;i<11;i++) {
    const node=rack.getObjectByName('screen_'+i);
    if(!node) continue;
    if(i===9){node.traverse(o=>{if(o.isMesh)o.material=monitor;});continue;}
    const c=sheet(i?256:512,i?168:336), map=new THREE.CanvasTexture(c.canvas);
    map.colorSpace=THREE.SRGBColorSpace; map.flipY=!!rack.userData.built;
    const mat=new THREE.MeshBasicMaterial({map});
    node.traverse(o=>{ if(o.isMesh) o.material=mat; });
    tubes.push({c,i,map,mat});
  }
  const dial=desk.getObjectByName('dial'), base=dial?.rotation.z || 0;
  let time=0, freq=.44, active=false, voice, ui, page=-1, last=-1, power=1, quality=.55, speed=1;
  let stopEvents, pending=-1;
  function openFile(n) {
    page=(n+6)%6;
    demo.onFile?.(page);
    const p=ui.querySelector('canvas');
    filePage(p.getContext('2d'),page);
    p.setAttribute('aria-label',[...gist[page],scraps[page]].join(' ').replace(/█+/g,'(blacked out)'));
    ui.classList.add('reading');
    if(!calm) p.animate([{transform:'translateY(36%) rotate(-9deg)',opacity:0},{transform:'rotate(-2deg)',opacity:1}],{duration:380,easing:'ease-out'});
  }
  function step(amount) {
    if(page>=0) { openFile(page+Math.sign(amount)); return; }
    freq=clamp(freq+amount);
  }
  const demo={
    object:[rack,dial,desk.getObjectByName('reel_l'),desk.getObjectByName('reel_r')].filter(Boolean), label:'Tune in', focus,
    read(n) {pending=n;demo.focus=camera;ctx.app.openDemo();},
    start(stage) {
      active=true; time=0; freq=.44; last=-1;
      stopEvents=new AbortController();
      const signal=stopEvents.signal;
      ui=document.createElement('div');
      ui.id='shortwave';
      ui.innerHTML=`<style>
        #shortwave{position:absolute;inset:0;touch-action:none;user-select:none;cursor:ew-resize;text-align:center;--lamp:#eaf6b1}
        #shortwave section{position:absolute;inset:auto 0 0;padding:12vh 12px 3vh;background:linear-gradient(transparent,#020806ee 54%);display:grid;justify-items:center;gap:9px}
        #shortwave output{font:500 clamp(20px,3.2vw,32px)/1.2 "CMU Serif",serif;min-height:1.3em;text-shadow:0 2px 5px black;margin-bottom:11px}
        #shortwave .band{width:min(430px,67vw);height:25px;position:relative;margin-right:62px;background:repeating-linear-gradient(90deg,#c7c3969c 0 1px,transparent 1px 2%) left bottom/100% 7px no-repeat,repeating-linear-gradient(90deg,#cbc899 0 1px,transparent 1px 10%) left bottom/100% 16px no-repeat;border-bottom:1px solid #cbc899}
        #shortwave em{position:absolute;left:calc(100% + 18px);top:-12px;width:48px;height:48px;border-radius:50%;background:radial-gradient(circle,#262925 49%,#080e0c 52%,transparent 55%),repeating-conic-gradient(#746e59 0deg 4deg,#181d19 4deg 9deg);box-shadow:0 3px 9px #000,inset 0 0 4px #e9d99a90}
        #shortwave em:after{content:'';position:absolute;top:4px;left:23px;width:2px;height:15px;background:#ffb260}
        #shortwave i,#shortwave b{position:absolute;bottom:0;height:100%}
        #shortwave i{width:3px;background:#ff9a38;box-shadow:0 0 8px #ff9a38}
        #shortwave b{width:20%;transform:translateX(-50%);background:radial-gradient(ellipse at bottom,#b8d84aad,transparent 70%)}
        #shortwave small,#shortwave button{font-size:16px;color:var(--lamp)}
        #shortwave button{text-decoration:underline;text-underline-offset:4px;padding:4px 12px}
        #shortwave canvas,#shortwave aside,#shortwave.reading section{display:none}
        #shortwave.reading{background:#010707ac;cursor:default}
        #shortwave.reading canvas{position:absolute;inset:0;margin:auto;display:block;width:min(88vw,57vh);translate:0 -3.5vh;transform:rotate(-2deg);box-shadow:2px 12px 45px #000a;cursor:pointer}
        #shortwave.reading aside{display:block;position:absolute;bottom:2.4vh;width:100%;text-shadow:0 1px 6px #000}#shortwave aside p{margin:0 0 2px;font-size:15px;color:#d8d3bd}
        @media(max-width:480px){
          #shortwave section{padding-bottom:10vh;gap:15px;background:linear-gradient(transparent,#020806f2 36%)}
          #shortwave output{font-size:24px;min-height:2.5em;display:grid;place-items:center;text-wrap:balance}
          #shortwave small{font-size:14px}#shortwave button{padding:6px}
          #shortwave>button{top:max(84px,16vh)!important;right:9%!important;box-shadow:0 0 8px #051009}
          #shortwave.reading aside{display:flex;flex-wrap:wrap;justify-content:space-evenly}#shortwave aside p{width:100%}
          #shortwave.reading button{font-size:14px}
        }
      </style>
      <section><output aria-live="polite"></output>
        <div class="band" role="slider" tabindex="0" aria-label="Tuning" aria-valuemin="0" aria-valuemax="100"><b></b><i></i><em></em></div>
        <small>Drag, scroll or use arrows to follow the signal. He is made up, and his voice is only noise.</small>
      </section>
      <aside><p>These pages are invented. The gist of them is true.</p><button>Return to tape</button><button>Next file</button><button>Fold and return</button></aside>
      <canvas width="720" height="960" role="img"></canvas>`;
      const files=document.createElement('button');
      files.textContent='Read files'; files.style.cssText='position:absolute;top:24px;right:3%;background:#04100dd9';
      ui.append(files); stage.append(ui);
      const [back,next,fold]=ui.querySelectorAll('aside button');
      fold.onclick=()=>ctx.app.closeDemo();
      files.onclick=()=>{files.hidden=true;openFile(0);};
      back.onclick=()=>{page=-1;files.hidden=false;demo.focus=focus;ui.classList.remove('reading');};
      next.onclick=ui.querySelector('canvas').onclick=()=>openFile(page+1);
      if(pending>=0) { files.hidden=true;openFile(pending);pending=-1; }
      let drag;
      ui.onpointerdown=e=>{
        if(page>=0||e.target.closest('button')) return;
        if(e.target.closest('.band') && !e.target.closest('em')) { const b=ui.querySelector('.band').getBoundingClientRect();freq=clamp((e.clientX-b.left)/b.width); }
        drag=e.clientX-e.clientY; ui.setPointerCapture(e.pointerId);
      };
      ui.onpointermove=e=>{if(drag!=null) {const p=e.clientX-e.clientY;step((p-drag)/Math.min(innerWidth*.82,430));drag=p;}};
      ui.onlostpointercapture=()=>{drag=null;};
      ui.addEventListener('wheel',e=>{e.preventDefault(); if(page<0) step(clamp((e.deltaY+e.deltaX)*.001,-.065,.065));},{passive:false});
      window.addEventListener('keydown',e=>{
        if(!e.key.startsWith('Arrow')) return;
        e.preventDefault();step((e.key==='ArrowLeft'||e.key==='ArrowDown')?-.024:.024);
      },{signal});
      if(audio.on && page<0) {audio.play('static');voice=murmur(audio);}
    },
    stop() {
      active=false;stopEvents?.abort();voice?.stop();voice=null;ui=null;page=-1;demo.focus=focus;
    },
    update(t,dt) {
      speed=calm?1:1-.57*Math.max(0,1-Math.abs(time-35))-.4*Math.max(0,1-Math.abs(time-79));
      if(page<0) time=(time+dt*speed*1.027)%90;
      const target=.46+(.25+.75*span(time,2,5))*(.206*Math.sin(time*.282)+.074*Math.sin(time*.61));
      const gap=Math.abs(freq-target);
      const fault= Math.max(0,1-Math.abs((time+3)%16-11)/(calm?2.5:.67));
      power=1-span(time,86.5,88)+span(time,89,90);
      quality=(active?clamp(1-gap*3.5):.66)*(1-fault)*power;
      if(active && audio.on && page<0) {
        if(!voice)voice=murmur(audio);
        if(Math.floor((time+8)/16)!==Math.floor((time+8-dt*speed)/16))audio.play('static',{k:.43});
      }
      if(dial) dial.rotation.z=base+(.5-freq)*4.5;
      const tick=Math.floor(t*(active&&page<0?14:9));
      if(tick===last)return;
      last=tick;
      monitor.uniforms.level.value=power;
      if(t-lastFeed>.46 && ctx.app.mode==='stay' && !active && ctx.dot.mesh.parent===scene) {
        // Isolate Dot for the rear surveillance camera; don't recurse into the monitor.
        const renderer=ctx.app.renderer, previous=renderer.getRenderTarget();
        rear.position.copy(ctx.dot.position);rear.position.z-=1.85;rear.position.y+=.98;
        rear.lookAt(ctx.dot.position);
        const layers=ctx.dot.mesh.layers, mask=layers.mask;
        try {
          layers.enable(5);
          renderer.setRenderTarget(feed);renderer.render(scene,rear);
        } finally {
          renderer.setRenderTarget(previous);layers.mask=mask;
        }
        lastFeed=t;
      }
      const line=takes.findLastIndex(v=>v[0]<=time);
      const [at,text]=takes[line], words=text.split(' '), elapsed=time-at, duration=(takes[line+1]?.[0]??90)-at;
      const phase=elapsed/duration*words.length;
      const breath=Math.abs(Math.sin(phase*Math.PI*1.4));
      const through=k=>quality>=.1&&quality>.19+((k*7+line*13)%17)*.038;      // the same test decides the caption and the sound
      if(active && page<0) {
        const heard=!text?'':quality<.1?'[ ... ]':words.map((word,k)=>through(k)?word:'...').join(' ').replace(/(\.\.\. )+\.\.\./g,'...');
        const caption=ui.querySelector('output');
        if(caption.textContent!==heard) caption.textContent=heard;
        ui.querySelector('i').style.left=freq*100+'%';
        ui.querySelector('em').style.transform=`rotate(${(freq-.5)*264}deg)`;
        ui.querySelector('b').style.left=target*100+'%';
        ui.querySelector('.band').setAttribute('aria-valuenow',Math.round(freq*100));
      }
      const saying=Math.min(words.length-1,phase|0);demo.saying=text&&elapsed<duration-.35&&through(saying)?words[saying]:'';
      voice?.set(audio.on && page<0 && demo.saying ? (.35+.65*quality)*(.25+.75*breath):0,.5+.4*Math.sin(phase*4),audio.on&&page<0?1-quality:0);
      if(page>=0)return;
      portrait(src,time,breath);
      // Optical loss before the recording head, not a blur over the glass.
      negative.drawImage(src.canvas,0,0,320,210);
      src.save();
      src.filter=`blur(${calm?1.6+3*(1-quality):1.15}px) saturate(${.34+.66*quality})`;
      src.drawImage(negative.canvas,0,0,512,336);
      src.restore();
      for(const {i,c,map,mat} of tubes) {
        if(i && tick%5!==i%5) continue;
        if(i) fragments(c,i,time);
        else {
          c.fillStyle='#04100a';c.fillRect(0,0,512,336);
          const bad=1-quality, roll=calm?0:Math.max(0,bad-.6)*840;
          c.save();
          c.globalAlpha=1-bad*.75;
          for(let y=0;y<336;y+=8) {
            const z=calm?0:Math.sin(time*4+y*.038)*bad*6+(Math.abs(y-(time*43)%336)<12?bad*34:0);
            const h=(y+roll)%336;
            c.drawImage(src.canvas,0,y,512,8,z,h,512,8);
            if(h>328)c.drawImage(src.canvas,0,y,512,8,z,h-336,512,8);
          }
          c.globalAlpha=.08+bad*.12;c.drawImage(src.canvas,12+bad*22,0);
          if(!calm) {
            const seam=(time*42)%384-24;
            c.fillStyle='#e1ff90';c.fillRect(0,seam,512,4+bad*13);
            c.fillStyle='#081614';c.fillRect(0,seam+4,512,6);
            c.globalCompositeOperation='screen';c.globalAlpha=.07*quality;
            c.drawImage(src.canvas,-6,0);c.fillStyle='#e77f41';c.fillRect(0,seam,512,52);
          }
          c.restore();
          c.globalAlpha=.146+bad*.31;
          const offset=calm?0:tick*131%336;
          c.drawImage(noise.canvas,0,offset); c.drawImage(noise.canvas,0,offset-336);
          c.globalAlpha=1;c.fillStyle='#10190553';
          for(let y=0;y<336;y+=3)c.fillRect(0,y,512,1);
          const shade=c.createRadialGradient(253,158,89,256,164,290);
          shade.addColorStop(0,'#0e1f0b00');shade.addColorStop(.72,'#08140850');shade.addColorStop(1,'#000b04fa');
          c.fillStyle=shade;c.fillRect(0,0,512,336);
        }
        mat.color.setScalar((i===7?.32:i===0?2.1:i===1?1.55:.84)*power*(i===0?1-fault*.98:1));
        map.needsUpdate=true;
      }
    },
    get power(){return power;},
    get speed(){return speed;},
    dispose(){demo.stop();feed.dispose();monitor.dispose();for(const {mat,map} of tubes){mat.dispose();map.dispose();}},
  };
  return demo;
}
