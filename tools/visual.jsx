import {createElement,ArrowLeft,ChevronsLeft,ChevronsRight,ChevronLeft,ChevronRight,ArrowDownUp,LocateFixed,Plus,Check,ScanSearch,Waypoints,MoveUpRight,FileCode,Star,CircleAlert,TriangleAlert,OctagonX,X,Cpu,ChartNoAxesColumn,SquarePlus} from 'lucide';
export function icon(name){
 const svg=createElement({ArrowLeft,ChevronsLeft,ChevronsRight,ChevronLeft,ChevronRight,ArrowDownUp,LocateFixed,Plus,Check,ScanSearch,Waypoints,MoveUpRight,FileCode,Star,CircleAlert,TriangleAlert,OctagonX,X,Cpu,ChartNoAxesColumn,SquarePlus}[name]);
 svg.setAttribute('aria-hidden','true');
 return svg;
}
import {gestures} from '../js/gestures.js';
import React,{useEffect,useState,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {ReactFlow,Background,Controls,Handle,Position,MiniMap,useStore} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

function Move({data:d}){
 const detail=useStore(s=>s.transform[2]>=.68);
 return <div className={'vx-move '+d.state} style={{'--ink':d.ink}} data-move={d.san} data-tone={d.tone}
  onPointerEnter={e=>{if(e.pointerType==='mouse')d.preview?.(true)}}
  onPointerLeave={()=>d.preview?.(false)}>
  <Handle type="target" position={Position.Left}/>
  <button onClick={d.select} title={d.title}
   onFocus={e=>{if(e.target.matches(':focus-visible'))d.preview?.(true)}} onBlur={()=>d.preview?.(false)}>{detail&&<small>{d.number}</small>}<b>{d.san}</b>{detail&&d.badge&&<img src={d.badge} alt={d.quality} title={d.quality}/>}{detail&&<span>{d.value}<em>{d.share}</em></span>}</button>
  {d.toggle&&<button className="vx-fold" aria-label={d.foldLabel} onClick={d.toggle}>{d.open?'−':'+'}</button>}
  <Handle type="source" position={Position.Right}/>
 </div>;
}
const nodeTypes={move:Move};
function Graph({host,nodes,edges,active,labels}){
 const [flow,set]=useState(null);
 const pos=nodes.find(n=>n.id===active)?.position;
 const overview=useRef(false);
 const workingZoom=useRef(1);
 const previous=useRef(null);
 const [scale,setScale]=useState(100);
 useEffect(()=>{
  if(!flow||!pos)return;
  const center=(restore=false)=>{
   if(!host.clientWidth||!host.clientHeight)return;
   let zoom=flow.getZoom();
   if(restore){
    zoom=overview.current?workingZoom.current:zoom;
    if(zoom<.8)zoom=1;
    overview.current=false;
   }
   const offset=active==='r'?Math.max(0,Math.min(nodes.some(n=>n.position.x>158)?170:79,host.clientWidth/(2*zoom)-95)):Math.min(32,host.clientWidth/(5*zoom));
   flow.setCenter(pos.x+59+offset,pos.y+17,{zoom});
  };
  const changed=previous.current!==active;
  previous.current=active;
  if(changed||!overview.current)center(changed&&overview.current);
  const reset=()=>center(true);
  const resize=new ResizeObserver(()=>{if(!overview.current)center()});
  resize.observe(host);
  host.addEventListener('recenter',reset);
  return ()=>{resize.disconnect();host.removeEventListener('recenter',reset)};
 },[flow,active,pos?.x,pos?.y]);
 useEffect(()=>{
  if(!flow)return;
  const transform=(x,y,k,dx=0,dy=0)=>{
   if(k!==1)overview.current=false;
   const v=flow.getViewport();
   const zoom=Math.min(3,Math.max(.04,v.zoom*k));
   flow.setViewport({zoom,x:x+dx+(v.x-x)*zoom/v.zoom,y:y+dy+(v.y-y)*zoom/v.zoom});
  };
  return gestures(host,transform);
 },[host,flow]);
 return <ReactFlow ariaLabelConfig={labels.aria} onInit={set} onViewportChange={v=>{
    setScale(Math.round(v.zoom*100));
    if(!overview.current&&v.zoom>=.8)workingZoom.current=v.zoom;
   }} nodes={nodes} edges={edges} nodeTypes={nodeTypes}
   nodesDraggable={false} nodesConnectable={false} elementsSelectable={false}
   deleteKeyCode={null} panOnDrag={false} zoomOnScroll={false} zoomOnPinch={false} zoomOnDoubleClick={false} minZoom={.04} maxZoom={3} defaultViewport={{x:0,y:0,zoom:1}}>
   <Background color="var(--line)" gap={18} size={1.4}/>
   <MiniMap ariaLabel={labels.map} pannable zoomable nodeColor={n=>n.id===active?'var(--mint)':'var(--muted)'} maskColor="rgba(72,88,104,.45)" style={{width:120,height:76}}/>
   <output className="zoom-level">{scale}%</output>
   <Controls onFitView={()=>{overview.current=true}} onZoomIn={()=>{overview.current=false}} onZoomOut={()=>{overview.current=false}} aria-label={labels.controls} showInteractive={false} fitViewOptions={{padding:.08,minZoom:.04,maxZoom:1,includeHiddenNodes:false}}/>
 </ReactFlow>;
}
export function graph(host){
 const app=createRoot(host);
 return props=>app.render(<Graph host={host} {...props}/>);
}
