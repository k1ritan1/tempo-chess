import {gestures} from './gestures.js';
import {t} from './language.js';

function build(course,ids){
  const root={path:[],children:new Map(),count:ids.length};
  for(const i of ids){
    let node=root;
    for(const san of course.lines[i].moves){
      if(!node.children.has(san))node.children.set(san,{san,path:[...node.path,san],children:new Map(),count:0,parent:node});
      node=node.children.get(san);
      node.count++;
    }
  }
  return root;
}
function control(parent,text,click){
  const b=document.createElement('button');
  b.textContent=text;
  b.onclick=click;
  parent.append(b);
  return b;
}
export function branchViews(course,plan,select){
  const host=document.querySelector('#views');
  const tabs=document.createElement('div');
  tabs.className='view-tabs';
  const canvas=document.createElement('div');
  canvas.className='tree-scroll';
  const tools=document.createElement('div');
  tools.className='tree-tools';
  const caption=document.createElement('small');
  const list=document.querySelector('#branches');
  const heading=document.querySelector('h1');
  host.append(tabs,tools,canvas,caption);
  let fit=false,mode=0,zoom=1,position=[],filtered=false,all=false;
  const roots=[build(course,course.lines.map((_,i)=>i)),build(course,plan.ids)];
  const folded=new Set();
  const labels=[t('Ходы','Moves'),t('Граф','Graph'),t('Частоты','Shares'),t('Список','Outline')];
  labels.forEach((label,i)=>control(tabs,label,()=>{mode=i;draw()}));
  function draw(){
    [...tabs.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mode)));
    list.hidden=heading.hidden=!!mode;
    canvas.hidden=caption.hidden=!mode;
    tools.hidden=mode!==1&&mode!==2;
    canvas.style.touchAction=mode===1||mode===2?'none':'';
    canvas.classList.toggle('fitted',fit&&mode!==3);
    toggle.textContent=all?t('Развилка','Fork'):t('Всё дерево','Full tree');
    canvas.replaceChildren();
    if(!mode)return;
    const root=roots[Number(filtered)];
    let active=root;
    for(const san of position)active=active?.children.get(san);
    caption.textContent=mode===2?t('Толщина и доля показывают, сколько вариантов родительской ветки идёт этим ходом.','Width and share count course lines taking this move from its parent.'):
      mode===3?t('Стрелка сворачивает ветку. Ход открывает позицию.','Use arrows to collapse branches. Select a move to open its position.'):
      t('Тяните дерево мышью или пальцем. Масштаб — колесом или двумя пальцами.','Drag to pan. Scroll or pinch to zoom.');
    let focus=active||root;
    if(!all&&mode!==3){
      while(focus.children.size===1)focus=focus.children.values().next().value;
    }
    const depthLimit=all||mode===3?Infinity:focus.path.length+(mode===2?1:2);
    const nodes=[];
    let leaves=0;
    function layout(node){
      nodes.push(node);
      const kids=[...node.children.values()];
      if(!kids.length||node.path.length>=depthLimit||mode===3&&folded.has(node))node.row=leaves++;
      else{
        kids.forEach(layout);
        node.row=(kids[0].row+kids.at(-1).row)/2;
      }
    }
    layout(root);
    let target;
    const stage=document.createElement('div');
    stage.className=mode===3?'outline':'diagram';
    canvas.append(stage);
    const dx=mode===2?148:108;
    const dy=mode===2&&!all?44:54;
    if(mode!==3){
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      const w=(Math.max(...nodes.map(n=>n.path.length))+1)*dx,h=leaves*dy;
      svg.setAttribute('viewBox',[0,0,w,h].join(' '));
      if(fit){
        stage.classList.add('overview');
        zoom=Math.min(1,(canvas.clientWidth-6)/w,(canvas.clientHeight-6)/h);
        caption.textContent=t('Нажмите на участок, чтобы приблизить его.','Select an area to zoom in.')+' · '+Math.round(zoom*100)+'%';
        stage.tabIndex=0;
        stage.setAttribute('role','button');
        stage.ariaLabel=caption.textContent;
        stage.onclick=e=>{
          const rect=stage.getBoundingClientRect();
          const x=(e.clientX-rect.left)/zoom,y=(e.clientY-rect.top)/zoom;
          fit=false;zoom=1;draw();
          canvas.scrollTo(x-canvas.clientWidth/2,y-canvas.clientHeight/2);
        };
        stage.onkeydown=e=>{
          if(e.key==='Enter'||e.key===' '){e.preventDefault();fit=false;zoom=1;draw();canvas.querySelector('[aria-current]')?.focus()}
        };
      }
      svg.style.width=stage.style.width=w*zoom+'px';
      svg.style.height=stage.style.height=h*zoom+'px';
      stage.append(svg);
      for(const node of nodes.slice(1)){
        const edge=document.createElementNS(svg.namespaceURI,'path');
        const x=node.path.length*dx,y=(node.parent.row+.5)*dy,z=(node.row+.5)*dy;
        edge.setAttribute('d',`M${x-dx/2} ${y} C${x} ${y} ${x} ${z} ${x+dx/2} ${z}`);
        edge.setAttribute('stroke-width',mode===2?Math.max(2,28*node.count/node.parent.count):2);
        if(zoom<.45){
          edge.setAttribute('vector-effect','non-scaling-stroke');
          edge.setAttribute('stroke-width',mode===2?1+3*node.count/node.parent.count:1.15);
          if(node===active||node.path.every((m,i)=>position[i]===m))edge.classList.add('trace');
          const dot=document.createElementNS(svg.namespaceURI,'circle');
          dot.setAttribute('cx',x+dx/2);
          dot.setAttribute('cy',z);
          dot.setAttribute('r',Math.min(16,1.55/zoom));
          svg.append(dot);
        }
        svg.append(edge);
      }
    }
    if(fit){canvas.scrollTo(0,0);return}
    for(const n of nodes){
      const depth=n.path.length;
      const name=n.san||t('Начало','Start');
      let row=stage;
      let label=name;
      if(mode===3){
        row=document.createElement('div');
        row.style.paddingLeft=12*depth+'px';
        stage.append(row);
        const arrow=control(row,n.children.size?folded.has(n)?'▸':'▾':'·',()=>{
          if(folded.has(n))folded.delete(n);else folded.add(n);
          const left=canvas.scrollLeft,top=canvas.scrollTop;
          draw();canvas.scrollTo(left,top);
          stageFocus();
          function stageFocus(){canvas.querySelectorAll('.outline>div')[nodes.indexOf(n)]?.firstElementChild.focus({preventScroll:true})}
        });
        arrow.disabled=!n.children.size;
        arrow.ariaLabel=t('Ветка ','Branch ')+name;
        arrow.setAttribute('aria-expanded',String(!folded.has(n)));
        label=(depth?Math.ceil(depth/2)+(depth%2?'. ':'… '):'')+name+'  ·  '+n.count;
      }else if(mode===2&&depth)label+=' '+(100*n.count/n.parent.count).toLocaleString(undefined,{maximumFractionDigits:1})+'%';
      const b=control(row,label,()=>select(n.path));
      if(mode!==3){
        b.style.left=(depth+.5)*dx*zoom+'px';
        b.style.top=(n.row+.5)*dy*zoom+'px';
        b.style.transform='translate(-50%,-50%) scale('+zoom+')';
      }
      if(n===active)b.setAttribute('aria-current','true');
      if(n===focus)target=b;
    }
    if(target)canvas.scrollTo(target.offsetLeft-Math.min(canvas.clientWidth*.32,dx*.66),target.offsetTop-canvas.clientHeight/2);
  }
  gestures(canvas,(x,y,k,dx,dy)=>{
    if(k===1){canvas.scrollBy(-dx,-dy);return}
    const origin=canvas.firstElementChild.getBoundingClientRect();
    const rect=canvas.getBoundingClientRect();
    const u=(x+rect.left-origin.left)/zoom,v=(y+rect.top-origin.top)/zoom;
    fit=false;
    zoom=Math.min(2.5,Math.max(.04,zoom*k));
    draw();
    canvas.scrollTo(u*zoom-x-dx,v*zoom-y-dy);
  },()=>mode===1||mode===2);
  control(tools,'−',()=>{if(zoom<=.55){fit=all=true}else zoom-=.15;draw()}).ariaLabel=t('Уменьшить','Zoom out');
  control(tools,'+',()=>{fit=false;zoom=Math.max(.45,Math.min(1.9,zoom+.15));draw()}).ariaLabel=t('Увеличить','Zoom in');
  control(tools,t('К позиции','Center'),()=>{fit=false;zoom=1;draw()});
  const toggle=control(tools,t('Всё дерево','Full tree'),()=>{
    all=!all;fit=all;if(!fit)zoom=1;
    draw();
  });
  control(tools,t('Вписать','Fit'),()=>{
    all=fit=true;draw();
    canvas.scrollIntoView({block:'center'});
  });
  new ResizeObserver(()=>{if(fit&&mode>0&&mode!==3)draw()}).observe(canvas);
  return (path,limited)=>{position=path;filtered=limited;draw()};
}
