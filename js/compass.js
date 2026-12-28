import {t} from './language.js';

// Keep tap-to-home and ordinary links. Holding and sliding is a shortcut.
export function compass(anchors,places){
 const ring=document.createElement('div');
 ring.className='orbit';
 ring.hidden=true;
 ring.setAttribute('aria-hidden','true');
 const hub=document.createElement('strong');
 hub.textContent='♞';
 ring.append(hub);
 document.body.append(ring);
 const nodes=places.map(([name],i)=>{
  const label=document.createElement('span');
  label.textContent=name;
  const angle=i*2*Math.PI/places.length-Math.PI/2;
  label.style.left=(50+38*Math.cos(angle))+'%';
  label.style.top=(50+38*Math.sin(angle))+'%';
  ring.append(label);
  return label;
 });
 for(const trigger of anchors){
  if(!trigger)continue;
  trigger.title=t('Нажмите для перехода на главную. Удерживайте и ведите к разделу.','Tap for Home. Hold and slide to a destination.');
  trigger.classList.add('orbit-trigger');
  let timer,pointer,start,chosen=-1,block=false;
  function clear(){
   clearTimeout(timer);
   pointer=null;
   ring.hidden=true;
   chosen=-1;
   nodes.forEach(n=>n.classList.remove('aim'));
   window.removeEventListener('keydown',cancel);
  }
  function cancel(e){if(e.key==='Escape')clear()}
  trigger.oncontextmenu=e=>{if(pointer!=null)e.preventDefault()};
  trigger.ondragstart=e=>e.preventDefault();
  trigger.onpointerdown=e=>{
   if(e.button||!e.isPrimary)return;
   block=false;
   pointer=e.pointerId;
   start=[e.clientX,e.clientY];
   trigger.setPointerCapture(pointer);
   timer=setTimeout(()=>{
    block=true;
    ring.hidden=false;
    const r=ring.offsetWidth/2+12;
    ring.style.left=Math.min(innerWidth-r,Math.max(r,start[0]))+'px';
    ring.style.top=Math.min(innerHeight-r,Math.max(r,start[1]))+'px';
    window.addEventListener('keydown',cancel);
   },380);
  };
  trigger.onpointermove=e=>{
   if(e.pointerId!==pointer)return;
   if(ring.hidden){
    if(Math.hypot(e.clientX-start[0],e.clientY-start[1])>14){block=true;clear()}
    return;
   }
   const dx=e.clientX-parseFloat(ring.style.left),dy=e.clientY-parseFloat(ring.style.top);
   const length=Math.hypot(dx,dy);
   chosen=length<35||length>ring.offsetWidth*.64?-1:
    (Math.round((Math.atan2(dy,dx)+Math.PI/2)*places.length/(2*Math.PI))+places.length)%places.length;
   nodes.forEach((n,i)=>n.classList.toggle('aim',i===chosen));
  };
  trigger.onpointerup=e=>{
   if(e.pointerId!==pointer)return;
   const target=places[chosen];
   clear();
   if(target)location.assign(target[1]);
  };
  trigger.onpointercancel=clear;
  trigger.onclick=e=>{if(block&&e.detail)e.preventDefault()};
 }
}
