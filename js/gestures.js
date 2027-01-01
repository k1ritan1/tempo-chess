export function gestures(host,transform,enabled=()=>true){
  const points=new Map();
  let moved=false;
  const down=e=>{
   if(!points.size)moved=false;
   if(!enabled()||e.button!==0||e.target.closest('.react-flow__panel'))return;
   points.set(e.pointerId,[e.clientX,e.clientY]);
  };
  const geometry=()=>{
   const [a,b=a]=[...points.values()];
   const rect=host.getBoundingClientRect();
   return [(a[0]+b[0])/2-rect.left,(a[1]+b[1])/2-rect.top,Math.hypot(a[0]-b[0],a[1]-b[1])];
  };
  const move=e=>{
   const old=points.get(e.pointerId);
   if(!old||points.size>2)return;
   if(!moved&&points.size===1&&Math.hypot(e.clientX-old[0],e.clientY-old[1])<4)return;
   moved=true;
   host.setPointerCapture(e.pointerId);
   const [x,y,d]=geometry();
   points.set(e.pointerId,[e.clientX,e.clientY]);
   const [a,b,r]=geometry();
   transform(x,y,d?r/d:1,a-x,b-y);
  };
  const up=e=>points.delete(e.pointerId);
  const wheel=e=>{
   if(!enabled())return;
   e.preventDefault();
   e.stopPropagation();
   const rect=host.getBoundingClientRect();
   const delta=e.deltaY*(e.deltaMode?16:1);
   transform(e.clientX-rect.left,e.clientY-rect.top,Math.exp(-delta*(e.ctrlKey?.01:.002)),-e.deltaX);
  };
  const click=e=>{
   if(moved&&e.detail){e.stopPropagation();e.preventDefault();moved=false}
  };
  const events={pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,wheel,click};
  for(const [name,fn] of Object.entries(events))host.addEventListener(name,fn,{capture:true,passive:false});
  window.addEventListener('pointerup',up);
  return ()=>{
   window.removeEventListener('pointerup',up);
   for(const [name,fn] of Object.entries(events))host.removeEventListener(name,fn,true);
  };
}
