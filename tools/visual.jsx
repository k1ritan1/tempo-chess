import {gestures} from '../js/gestures.js';
import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ReactFlow,Background,Controls,Handle,Position} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

function Move({data:d}){
 return <div className={'vx-move '+d.state} style={{'--ink':d.ink}} data-move={d.san}>
  <Handle type="target" position={Position.Left}/>
  <button onClick={d.select} title={d.title}><small>{d.number}</small><b>{d.san}{['✓','?!','?','??'][d.grade]}</b><span>{d.value}</span></button>
  {d.toggle&&<button className="vx-fold" aria-label={d.foldLabel} onClick={d.toggle}>{d.open?'−':'+'}</button>}
  <Handle type="source" position={Position.Right}/>
 </div>;
}
const nodeTypes={move:Move};
function Graph({host,nodes,edges,active}){
 const [flow,set]=useState(null);
 const pos=nodes.find(n=>n.id===active)?.position;
 const children=nodes.filter(n=>n.id.startsWith(active+'-')&&n.position.x===pos.x+222);
 const extent=children.length?Math.max(...children.map(n=>Math.abs(n.position.y-pos.y))):0;
 useEffect(()=>{
  if(!flow||!pos)return;
  const center=()=>{
   const zoom=Math.max(.35,Math.min(1,(host.clientWidth-24)/(children.length?430:230),(host.clientHeight-30)/(extent*2+65)));
   const offset=children.length?Math.max(32,Math.min(110,315-(host.clientWidth/zoom-24)/2)):0;
   flow.setCenter(pos.x+88+offset,pos.y+25,{zoom,duration:0});
  };
  const resize=new ResizeObserver(center);
  resize.observe(host);
  host.addEventListener("recenter",center);
  return ()=>{resize.disconnect();host.removeEventListener("recenter",center)};
 },[flow,active]);
 useEffect(()=>{
  if(!flow)return;
  const transform=(x,y,k,dx=0,dy=0)=>{
   const v=flow.getViewport();
   const zoom=Math.min(3,Math.max(.1,v.zoom*k));
   flow.setViewport({zoom,x:x+dx+(v.x-x)*zoom/v.zoom,y:y+dy+(v.y-y)*zoom/v.zoom});
  };
  return gestures(host,transform);
 },[host,flow]);
 return <ReactFlow onInit={set} nodes={nodes} edges={edges} nodeTypes={nodeTypes}
   nodesDraggable={false} nodesConnectable={false} elementsSelectable={false}
   deleteKeyCode={null} panOnDrag={false} zoomOnScroll={false} zoomOnPinch={false} zoomOnDoubleClick={false} minZoom={.1} maxZoom={3} defaultViewport={{x:0,y:0,zoom:.85}}>
   <Background color="var(--line)" gap={18} size={1.4}/>
   <Controls showInteractive={false} fitViewOptions={{padding:.1,maxZoom:1.1}}/>
 </ReactFlow>;
}
export function graph(host){
 const app=createRoot(host);
 return props=>app.render(<Graph host={host} {...props}/>);
}
