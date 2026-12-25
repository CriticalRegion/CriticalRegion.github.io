const live = 'https://oxford-finhack-26.vercel.app';

export function frontline() {
  let frame;
  return {
    start(stage) {
      const bay = document.createElement('div'), link = document.createElement('a');
      bay.style.cssText = 'position:fixed;inset:85px 3vw 1vh;display:flex;flex-direction:column;align-items:center;gap:7px;font:500 17px "CMU Bright",sans-serif';
      link.href = live; link.target = '_blank'; link.rel = 'noopener noreferrer';
      link.textContent = 'Open Frontline in a new tab';
      link.style.cssText = 'padding:9px 18px;color:#ffebc2;background:#181611;text-decoration:underline';
      const loading=document.createElement('div');
      loading.style.cssText='position:absolute;inset:0 0 48px;display:grid;place-items:center;pointer-events:none;color:#ffebc2;font:500 26px "CMU Serif",serif';
      loading.textContent='Connecting to Frontline...';
      loading.setAttribute('role','status');
      frame = document.createElement('iframe');
      frame.title = 'Frontline: live council caseworker, service window one';
      frame.setAttribute('sandbox','allow-scripts allow-same-origin');
      frame.referrerPolicy = 'no-referrer';
      frame.style.cssText = 'width:100%;max-width:148vh;flex:1;min-height:0;border:3px solid #564430;background:#101927;box-shadow:0 0 0 5px #171a16';
      frame.addEventListener('load',()=>loading.remove(),{once:true});
      frame.src = live;
      bay.append(frame,loading,link);stage.append(bay);
    },
    stop() { frame?.remove(); frame=null; },
  };
}
