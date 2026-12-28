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
    wrap.style.width = value===100 ? '' : Math.round(base*value/100)+'px';
    if (save) profile.setItem(key(),String(value));
    if (controls?.isConnected) {
      const input = controls.querySelector('input');
      Object.assign(input, {min,max,value});
      controls.querySelector('output').value = value+'%';
    }
  }
  function measure() {
    if (!wrap.getClientRects().length) return;
    wrap.style.width = '';
    base = wrap.getBoundingClientRect().width;
    min = Math.min(100,Math.max(60,Math.ceil(24000/base)));
    const available=innerWidth-parseFloat(getComputedStyle(document.body).paddingLeft);
    const room = wrap.closest('.tr') ? Math.min(available-510,innerHeight-82)
      : Math.min(740,available-465,innerHeight-125);
    max = innerWidth>=900 && innerHeight>680 ? Math.max(100,Math.floor(room/base*100)) : 100;
    apply(read(),false);
  }
  function mount(box) {
    controls = box;
    box.classList.add('size-controls');
    box.innerHTML = '<input type="range" aria-label="'+label+'"><output></output><button type="button">'+t('Авто','Auto')+'</button>';
    box.querySelector('input').oninput = e=>apply(+e.target.value);
    box.querySelector('button').onclick = ()=>apply(100);
    measure();
  }
  grip.onpointerdown = e=>{
    if(e.button || !e.isPrimary) return;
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
  grip.onlostpointercapture = ()=>{if(drag?.moved) apply(value)};
  grip.onclick = e=>{
    if(e.detail && drag?.moved) return;
    document.body.append(dialog);
    mount(dialog.querySelector('div'));
    dialog.showModal();
    controls.querySelector('input').focus();
  };
  window.addEventListener('resize',measure);
  new IntersectionObserver(entries=>{if(entries[0].isIntersecting) measure()}).observe(wrap);
  measure();
  return mount;
}
