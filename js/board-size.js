import {t} from './language.js';
import {profile} from './profile.js';

export function resizableBoard(wrap) {
  const grip = document.createElement('button');
  grip.className = 'board-grip';
  grip.title = t('Размер доски · потяните или нажмите', 'Board size · drag or click');
  grip.setAttribute('aria-label', grip.title);
  grip.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19 19 4M12 19l7-7" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
  wrap.append(grip);
  const label = t('Размер доски','Board size');
  const dialog = document.createElement('dialog');
  dialog.className = 'size-dialog';
  dialog.setAttribute('aria-label',label);
  dialog.innerHTML = '<form method="dialog"><button aria-label="'+t('Закрыть','Close')+'">×</button><strong>'+label+'</strong><div></div></form>';
  dialog.onclose = ()=>dialog.remove();
  const key = () => 'tempo.board.'+(innerWidth < 900 ? 'compact' : 'wide');
  const read = () => Number(profile.getItem(key())) || 100;
  let base, min, max, value, drag, controls;
  function apply(n, save=true) {
    value = Math.max(min, Math.min(max, Math.round(n)));
    if(base)wrap.style.width = Math.round(base*value/100)+'px';
    if (save) profile.setItem(key(),String(value));
    if (controls?.isConnected) {
      const input = controls.querySelector('input');
      Object.assign(input, {min,max,value});
      controls.querySelector('output').value = value+'%';
    }
  }
  const layout = wrap.closest('.tr,.tx-layout');
  const training = layout.matches('.tr');
  const bar = layout.querySelector('.evalbar');
  function measure(){
    // Opening Settings hides the board. Keep its last valid geometry for the slider.
    if (!wrap.getClientRects().length) {
      if(base)apply(read(),false);
      return;
    }
    wrap.style.width='';
    const css=getComputedStyle(layout);
    const wide=innerWidth>=900;
    const beside=wide || (training ? innerWidth>innerHeight : innerWidth>=700&&innerHeight<=680);
    const natural=wrap.getBoundingClientRect().width;
    if(!natural)return;
    let limit=natural;
    if(beside){
      const content=layout.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
      const gutter=parseFloat(css.columnGap)||0;
      const evaluation=wide&&bar?.offsetWidth ? bar.offsetWidth+parseFloat(getComputedStyle(bar.parentElement).columnGap) : 0;
      const panelWidth=parseFloat(css.getPropertyValue('--panel-min'));
      const panel=training&&!wide?Math.min(panelWidth,content*.51)+8:panelWidth;
      const vertical=innerHeight-(layout.getBoundingClientRect().top+scrollY+parseFloat(css.paddingTop))-16;
      limit=Math.floor(Math.min(content-panel-gutter-evaluation,vertical));
      limit=Math.max(220,limit);
    }
    base=Math.min(natural,limit);
    min=Math.min(100,Math.max(55,Math.ceil(22000/base)));
    max=Math.max(100,Math.floor(100*limit/base));
    apply(read(),false);
  }
  function mount(box) {
    controls = box;
    box.classList.add('size-controls');
    box.innerHTML = '<input type="range" aria-label="'+label+'"><output></output><button type="button">'+t('Авто','Auto')+'</button>';
    box.querySelector('input').oninput = e=>apply(+e.target.value);
    box.querySelector('button').onclick = ()=>apply(100);
    measure();
    if(!base) {
      min=55;max=Math.max(100,read());value=read();
      Object.assign(box.querySelector('input'),{min,max,value});
      box.querySelector('output').value=value+'%';
    }
  }
  grip.onpointerdown = e=>{
    if(e.button || !e.isPrimary) return;
    measure();
    grip.setPointerCapture(e.pointerId);
    drag = {x:e.clientX,y:e.clientY,start:value,moved:false};
  };
  grip.onpointermove = e=>{
    if(!drag || !grip.hasPointerCapture(e.pointerId)) return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if(Math.max(Math.abs(dx),Math.abs(dy))<4 && !drag.moved) return;
    drag.moved=true;
    apply(drag.start+100*(Math.abs(dx)>Math.abs(dy)?dx:dy)/base,false);
  };
  grip.onpointerup = ()=>{if(drag?.moved)apply(value)};
  grip.onpointercancel = ()=>{drag=null;measure()};
  grip.onclick = e=>{
    if(e.detail && drag?.moved) return;
    document.body.append(dialog);
    mount(dialog.querySelector('div'));
    dialog.showModal();
    controls.querySelector('input').focus();
  };
  window.addEventListener('resize',measure);
  let lastWidth;
  new ResizeObserver(([entry])=>{
    if(entry.contentRect.width===lastWidth)return;
    lastWidth=entry.contentRect.width;
    if(lastWidth)measure();
  }).observe(layout);
  if(bar)new MutationObserver(measure).observe(bar,{attributes:true,attributeFilter:['class']});
  measure();
  return mount;
}
