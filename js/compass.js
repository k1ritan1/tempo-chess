import {t} from './language.js';

// One gesture can finish on a target, or leave a menu for a second tap.
export function compass(anchors,places){
 const ring=document.createElement('dialog');
 ring.className='orbit';
 ring.hidden=true;
 ring.ariaLabel=t('Перейти к разделу','Go to section');
 const hub=document.createElement('button');
 hub.type='button';
 hub.ariaLabel=t('Закрыть','Close');
 hub.textContent='×';
 ring.append(hub);
 const nodes=places.map(([name,href])=>{
  const link=document.createElement('a');
  link.href=href;
  const label=document.createElement('span');
  label.textContent=name;
  link.append(label);
  ring.append(link);
  return label;
 });
 let hold;
 function open(){
  document.body.append(ring);
  ring.hidden=false;
  const width=innerWidth,height=innerHeight;
  const rx=Math.min(146,(width-112)/Math.sqrt(3));
  const ry=Math.min(146,(height-60)/2);
  const clamp=(v,pad,max)=>Math.max(pad,Math.min(max-pad,v));
  const cx=clamp(hold.x,rx*Math.sqrt(3)/2+56,width);
  const cy=clamp(hold.y,ry+30,height);
  for(const [key,value] of Object.entries({cx,cy,rx,ry}))ring.style.setProperty('--'+key,value+'px');
  nodes.forEach((node,i)=>{
   const angle=i*Math.PI/3;
   node.style.left=cx+rx*Math.sin(angle)+'px';
   node.style.top=cy-ry*Math.cos(angle)+'px';
  });
  hold.boxes=nodes.map(n=>n.getBoundingClientRect());
 }
 function aim(x,y){
  const chosen=nodes.findIndex((_,i)=>{
   const r=hold.boxes[i];
   return x>=r.left-4&&x<=r.right+4&&y>=r.top-4&&y<=r.bottom+4;
  });
  nodes.forEach((node,i)=>node.classList.toggle('aim',i===chosen));
  return chosen;
 }
 function cancel(){
  clearTimeout(hold?.timer);
  hold=null;
  if(ring.open)ring.close();
  ring.hidden=true;
  ring.remove();
  nodes.forEach(n=>n.classList.remove('aim'));
 }
 function pin(){
  hold=null;
  ring.showModal();
  hub.focus({preventScroll:true});
 }
 hub.onclick=cancel;
 ring.onclick=e=>{if(e.target===ring)cancel()};
 ring.oncancel=cancel;
 window.addEventListener('blur',cancel);
 window.addEventListener('resize',cancel);
 document.addEventListener('visibilitychange',cancel);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')cancel()});
 for(const trigger of anchors.filter(Boolean)){
  trigger.title=t('Главная · удерживайте для меню или нажмите Alt + ↓','Home · hold for menu or press Alt + ↓');
  trigger.classList.add('orbit-trigger');
  let suppressClick=false;
  trigger.onkeydown=e=>{
   if(!e.altKey||e.key!=='ArrowDown')return;
   e.preventDefault();
   cancel();
   const r=trigger.getBoundingClientRect();
   hold={x:r.left+r.width/2,y:r.top+r.height/2};
   open();
   pin();
  };
  trigger.oncontextmenu=e=>e.preventDefault();
  trigger.ondragstart=e=>e.preventDefault();
  trigger.onpointerdown=e=>{
   if(e.button||!e.isPrimary||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
   cancel();
   suppressClick=false;
   trigger.setPointerCapture(e.pointerId);
   hold={id:e.pointerId,x:e.clientX,y:e.clientY,timer:setTimeout(()=>{
    suppressClick=true;
    open();
   },340)};
  };
  trigger.onpointermove=e=>{
   if(hold?.id!==e.pointerId)return;
   if(hold.boxes)aim(e.clientX,e.clientY);
   else if(Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>16){
    suppressClick=true;
    cancel();
   }
  };
  trigger.onpointerup=e=>{
   if(hold?.id!==e.pointerId)return;
   if(!hold.boxes)return cancel();
   if(Math.hypot(e.clientX-hold.x,e.clientY-hold.y)<16)return pin();
   const target=places[aim(e.clientX,e.clientY)];
   cancel();
   if(target)location.assign(target[1]);
  };
  trigger.onpointercancel=trigger.onlostpointercapture=e=>{
   if(hold?.id===e.pointerId)cancel();
  };
  trigger.onclick=e=>{if(suppressClick&&e.detail)e.preventDefault()};
 }
}
