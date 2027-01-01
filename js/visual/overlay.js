const colors=['#147553','#946300','#bf5126','#bc2844'];
export const color=level=>colors[level]||'#496483';
const glyphs=['M-8 0L-2 6L9 -7','M-7 0H7','M0 -9V2M0 7V8','M-6 -6L6 6M-6 6L6 -6'];
export const percent=n=>n==null?'—':(n*100).toFixed(n<.1?1:0)+'%';
function svg(box,tag,attrs){
 const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
 box.append(e);
 return e;
}
// Draw the shaft and head as one silhouette. Both sides enter the
// neck parallel to the axis through the destination square.
export function arrowPath(x,y,a,b,width,side){
 const length=Math.hypot(a-x,b-y);
 const u=(a-x)/length,v=(b-y)/length;
 const r=width/2,wing=Math.max(17,r+8);
 const neck=length-31;
 const run=neck-34;
 const bend=side*Math.min(run*.53,70);
 const p=(along,across)=>[x+along*u-across*v,y+along*v+across*u].join(' ');
 return [
  'M'+p(34,-r),
  'C'+p(34+run*.34,bend-r)+' '+p(neck-run*.3,-r)+' '+p(neck,-r),
  'L'+p(neck,-wing),'L'+a+' '+b,'L'+p(neck,wing),'L'+p(neck,r),
  'C'+p(neck-run*.3,r)+' '+p(34+run*.34,bend+r)+' '+p(34,r),
  'A'+r+' '+r+' 0 0 1 '+p(34,-r)+'Z'
 ].join(' ');
}
export function arrows(host,rows,black,enter,go){
 host.replaceChildren();
 const point=s=>[s.charCodeAt(0)-97,8-Number(s[1])].map(x=>50+100*(black?7-x:x));
 const occupied=[];
 const labels=[];
 const shown=rows.slice(0,4);
 const heads=shown.map(r=>point(r.node.code.slice(2)));
 const origins=shown.map(r=>point(r.node.code));
 const leaders=[];
 function crosses([x,y,a,b],[px,py,w]){
  // Clip the leader segment against a padded label rectangle.
  let lo=0,hi=1;
  for(const [delta,offset,radius] of [[a-x,px-x,w/2+4],[b-y,py-y,25]]){
   if(!delta){if(Math.abs(offset)>radius)return false;continue}
   const t=offset/delta,span=radius/Math.abs(delta);
   lo=Math.max(lo,t-span);
   hi=Math.min(hi,t+span);
  }
  return lo<=hi;
 }
 for(const [i,row] of rows.slice(0,4).entries()){
  const {node,stat,level,value}=row;
  const [x,y]=point(node.code),[a,b]=point(node.code.slice(2));
  const length=Math.hypot(a-x,b-y),u=(a-x)/length,v=(b-y)/length;
  const stroke=color(level),width=stat?6+20*Math.sqrt(stat.share):8;
  const group=svg(host,'g',{'data-arrow':node.san});
  const earlier=shown.findIndex(r=>r.node.code.slice(0,2)===node.code.slice(0,2));
  const side=(earlier%2?1:-1)*(earlier===i?1:-1);
  svg(group,'path',{d:arrowPath(x,y,a,b,width,side),fill:stroke,
   stroke:'#fff','stroke-width':2.5,'stroke-linejoin':'round'});
  const text=row.caption??[node.san,percent(stat?.share),value].join('  ');
  const w=54+text.length*12;
  const candidates=[];
  for(const sign of [1,-1])for(const off of [60,118,176,234])for(const side of [0,64,132,210]){
   const px=Math.max(w/2+3,Math.min(797-w/2,a+sign*side*v+u*off));
   const py=Math.max(24,Math.min(776,b-sign*side*u+v*off));
   if(occupied.some(([j,k,z])=>Math.abs(j-px)<(w+z)/2+6&&Math.abs(k-py)<50))continue;
   const blocks=[...heads,...origins].filter(([j,k])=>Math.abs(j-px)<w/2+18&&Math.abs(k-py)<41).length;
   const overlap=occupied.some(rect=>crosses([a,b,px,py],rect))||leaders.some(line=>crosses(line,[px,py,w]));
   candidates.push([px,py,blocks*600+(overlap?400:0)+Math.hypot(px-a,py-b)]);
  }
  const best=candidates.sort((x,y)=>x[2]-y[2])[0];
  if(best){
   const [px,py]=best;
   occupied.push([px,py,w]);
   leaders.push([a,b,px,py]);
   svg(group,'line',{x1:a+(px-a)*.12,y1:b+(py-b)*.12,x2:px,y2:py,stroke,'stroke-width':3,'stroke-dasharray':'6 5','pointer-events':'none'});
   const label=svg(group,'g',{transform:'translate('+(px-w/2)+' '+py+')'});
   svg(label,'rect',{y:-21,width:w,height:42,rx:13,fill:stroke,stroke:'#fff','stroke-width':2});
   if(level!=null)svg(label,'path',{d:glyphs[level],transform:'translate(19 0)',fill:'none',stroke:'white','stroke-width':4,'stroke-linecap':'round'});
   svg(label,'text',{x:level==null?14:35,y:7,fill:'white','font-size':21,'font-weight':700,'font-family':'monospace'}).textContent=text;
   labels.push([group,label]);
  }
  group.onpointerenter=()=>enter(node);
  group.onpointerleave=()=>enter(null);
  group.onclick=()=>go(node);
 }
 // Prevent later paths covering earlier labels.
 for(const [group,label] of labels){
  host.append(label);
  label.onpointerenter=group.onpointerenter;
  label.onpointerleave=group.onpointerleave;
  label.onclick=group.onclick;
 }
}
