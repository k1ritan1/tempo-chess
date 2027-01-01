import {loadCourse} from '../courses.js';
import {makePlan} from '../plan.js';
import {memory} from '../memory.js';
import {getProgress,getCustomCourses,saveCustomCourses} from '../store.js';
import {toPgn} from '../pgn.js';
import {names} from '../ru.js';
import {t,english} from '../language.js';
import {path,child,initial} from './model.js';

export async function coursePanel(id,{host,el,choose,refresh}){
 const course=await loadCourse(id);
 if(!course||course.lines.some(l=>l.moves.startFen))throw Error('Unsupported course');
 const title=(!english&&names[id])||course.title;
 const url='train.html?course='+encodeURIComponent(id);
 const plan=makePlan(course,getProgress(id));
 const deck=memory(course);
 const indices=course.lines.map((_,i)=>i);
 const panel=el(host,'section','');
 panel.id='course-map';
 el(panel,'a',title).href=url;
 const picker=el(panel,'select','');
 picker.ariaLabel=t('Открыть вариант','Open variation');
 const label=el(panel,'label',t('Только мой план','My plan only'));
 const filter=el(label,'input','');
 filter.type='checkbox';filter.id='plan-only';
 label.prepend(filter);
 label.hidden=plan.ids.length===indices.length;
 const branches=el(panel,'div','');
 branches.id='branches';
 const status=el(panel,'small','');
 status.id='course-status';
 const train=el(panel,'a','');
 train.id='train';
 const save=el(panel,'button',course.section==='custom'?t('Добавить вариант','Add line'):t('Сохранить как свой курс','Save as my course'));
 save.id='save';
 const download=el(panel,'button',t('PGN курса','Course PGN'));
 download.id='export';
 let current,played,ids;
 function options(){
  ids=filter.checked?plan.ids:indices;
  picker.replaceChildren(new Option(t('Открыть вариант','Open line')+' · '+ids.length,''));
  for(const i of ids){
   const line=course.lines[i];
   picker.add(new Option((i+1)+'. '+(line.name||line.moves.slice(0,9).join(' ')),String(i)));
  }
 }
 options();
 filter.onchange=()=>{options();refresh()};
 function open(start,index){
  let n=start;
  if(start.fen===initial&&course.lines[index]){
   for(const san of course.lines[index].moves)n=child(n,san);
  }
  return n;
 }
 picker.onchange=()=>{
  if(picker.value==='')return;
  const start=path(current)[0];
  if(start.fen!==initial){status.textContent=t('Для курса нужна начальная позиция.','Course requires the starting position.');return}
  choose(open(start,+picker.value));
  picker.value='';
 };
 const positions=new Map();
 deck.keys.forEach((keys,i)=>keys.forEach((key,ply)=>{
  const fen=key.slice(0,key.lastIndexOf(' '));
  if(!positions.has(fen))positions.set(fen,[]);
  positions.get(fen).push({i,key,san:course.lines[i].moves[ply]});
 }));
 const allowed=new Set(plan.ids);
 function render(n){
  current=n;
  const history=path(n);
  played=history.slice(1).map(x=>x.san);
  const matches=i=>history[0].fen===initial&&played.every((s,j)=>course.lines[i].moves[j]===s);
  const index=ids.find(matches);
  const original=index!==undefined||indices.some(matches);
  const replies=new Map();
  for(const {i,key,san} of positions.get(n.fen.split(' ').slice(0,4).join(' '))||[]){
   if(filter.checked&&!allowed.has(i))continue;
   if(!replies.has(san))replies.set(san,{lines:new Set(),key});
   replies.get(san).lines.add(i);
  }
  branches.replaceChildren();
  for(const [san,{lines,key}] of replies){
   const b=el(branches,'button',san,()=>choose(child(n,san)));
   const card=deck.stats.cards[key];
   const state=card&&!deck.stats.errors[key]?(card.due<=Date.now()?t('Повторить','Due'):t('Изучено','Studied')):'';
   el(b,'small',[state,t('Вариантов','Lines')+' '+lines.size].filter(Boolean).join(' · '));
  }
  train.hidden=index===undefined;
  save.hidden=original||history[0].fen!==initial||played.length<(course.color==='black'?2:1);
  status.textContent=train.hidden&&original?t('Вариант вне плана','Line outside your plan'):'';
  if(!train.hidden){
   const decision=played.length+(n.fen.split(' ')[1]===course.color[0]?0:1);
   const ply=decision>=course.lines[index].moves.length?0:played.length;
   train.href=url+'&line='+(index+1)+'&ply='+ply;
   train.textContent=ply?t('Тренировать отсюда','Train from here'):t('Тренировать вариант','Train line');
  }
  return [...replies.keys()];
 }
 save.onclick=()=>{
  const courses=getCustomCourses();
  const copy=course.section!=='custom';
  const target=copy?{id:'custom-'+crypto.randomUUID(),title:title+t(' · Мой курс',' · My course'),color:course.color,lines:course.lines.map(l=>({name:l.name,pgn:toPgn(l.moves)}))}:courses.find(c=>c.id===id);
  if(!target||target.lines.length!==course.lines.length){status.textContent=t('Курс изменился. Обновите страницу.','Course changed. Reload this page.');return}
  target.lines.push({name:'',pgn:toPgn(played)});
  if(copy)courses.push(target);
  try{
   saveCustomCourses(courses);
   if(getCustomCourses().find(c=>c.id===target.id)?.lines.length!==target.lines.length)throw Error();
   location.replace('visual.html?course='+encodeURIComponent(target.id)+'&line='+target.lines.length);
  }catch{status.textContent=t('Не удалось записать курс.','Could not save course.')}
 };
 download.onclick=()=>{
  const pgn=course.lines.map((l,i)=>'[Event "Line '+(i+1)+'"]\n[Result "*"]\n\n'+toPgn(l.moves)+' *').join('\n\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([pgn],{type:'application/x-chess-pgn'}));
  a.download=id+'.pgn';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
 };
 function finish(n){
  const index=ids.find(i=>played.every((s,j)=>course.lines[i].moves[j]===s)&&course.lines[i].moves.length>played.length);
  return index===undefined?n:open(path(n)[0],index);
 }
 return {render,open,finish,black:course.color==='black',url};
}
