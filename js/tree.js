import {branchViews} from './branches.js';
import {t,english,resumeOnSwitch} from './language.js';
import {names} from './ru.js';
import {loadCourse} from './courses.js';
import {makePlan} from './plan.js';
import {getProgress,getCustomCourses,saveCustomCourses,getSettings} from './store.js';
import {applyTheme} from './theme.js';
import {memory} from './memory.js';
import {toPgn} from './pgn.js';
import {Chess} from '../vendor/chess.js';
import {Chessground} from '../vendor/chessground.min.js';

const $=s=>document.querySelector(s);
const query=new URLSearchParams(location.search);
const id=query.get('course')||'italian';
const course=await loadCourse(id).catch(()=>null);
if(!course || course.lines.some(l=>l.moves.startFen)){
 location.replace('library.html');
}else{
 setup(course);
}

function setup(course){
 applyTheme(getSettings());
 const title=(!english&&names[id])||course.title;
 $('strong').textContent=title;
 document.title=title+' · '+t('Дерево дебюта','Opening tree');
 const url='train.html?course='+encodeURIComponent(id);
 $('#back').href=url;
 $('#back').title=t('К курсу','Back to course');
 $('#prev').title=t('Назад','Undo');
 $('#next').title=t('Вперёд','Redo');
 $('#export').title=t('Скачать курс','Download course');
 $('#save').textContent=course.section==='custom'?t('Добавить вариант','Add line'):t('Сохранить как свой курс','Save as my course');
 const game=new Chess();
 const deck=memory(course);
 const graph=new Map();
 deck.keys.forEach((keys,i)=>keys.forEach((key,ply)=>{
   const san=course.lines[i].moves[ply];
   const position=key.slice(0,key.lastIndexOf(' '));
   if(!graph.has(position)) graph.set(position,new Map());
   const branches=graph.get(position);
   if(!branches.has(san)) branches.set(san,{key,lines:new Set()});
   branches.get(san).lines.add(i);
 }));
 let history=[],cursor=0;
 const plan=makePlan(course,getProgress(id));
 const filter=$('#plan-only');
 const planIds=new Set(plan.ids);
 $('#scope').hidden=plan.count===course.lines.length;
 $('#scope span').textContent=t('Только мой план','My plan only')+' · '+plan.count;
 filter.onchange=render;
 const showTree=branchViews(course,plan,path=>{
   game.reset();
   history=[...path];cursor=history.length;
   history.forEach(move=>game.move(move));
   render();
 });
 const resume=resumeOnSwitch(()=>({id,history,cursor,filtered:filter.checked}));
 filter.checked=resume?.id===id && !!resume.filtered && !$('#scope').hidden;
 const selected=course.lines[Number(query.get('line'))-1];
 if(resume?.id===id){history=resume.history;cursor=resume.cursor}
 else if(selected){history=[...selected.moves];cursor=history.length}
 for(const move of history.slice(0,cursor))game.move(move);
 const board=Chessground($('#board'),{orientation:course.color,premovable:{enabled:false},movable:{free:false,events:{after(from,to){
   let promotion='q';
   if(game.get(from)?.type==='p'&&/[18]$/.test(to)){
     promotion=prompt(t('Выберите фигуру (q, r, b, n)','Promote to q, r, b or n'),'q')?.toLowerCase();
     if(!['q','r','b','n'].includes(promotion))return render();
   }
   play({from,to,promotion});
 }}}});
 function play(move){
   const san=game.move(move).san;
   history=history.slice(0,cursor);
   history.push(san);cursor++;render();
 }
 function seek(n){
   if(n<0||n>history.length)return;
   while(cursor>n){game.undo();cursor--}
   while(cursor<n)game.move(history[cursor++]);
   render();
 }
 $('#prev').onclick=()=>seek(cursor-1);
 $('#next').onclick=()=>seek(cursor+1);
 document.onkeydown=e=>{
   if(e.altKey||e.metaKey||e.ctrlKey)return;
   if(e.key==='ArrowLeft')seek(cursor-1);
   if(e.key==='ArrowRight')seek(cursor+1);
 };
 function button(parent,label,action){
   const b=document.createElement('button');
   b.textContent=label;b.onclick=action;parent.append(b);return b;
 }
 function render(){
   const dests=new Map();
   if(!game.isGameOver())for(const {from,to} of game.moves({verbose:true})){
     if(!dests.has(from))dests.set(from,[]);
     dests.get(from).push(to);
   }
   const last=game.history({verbose:true}).at(-1);
   const color=game.turn()==='w'?'white':'black';
   board.set({fen:game.fen(),turnColor:color,check:game.inCheck(),lastMove:last?[last.from,last.to]:undefined,movable:{color,dests}});
   $('#prev').disabled=!cursor;
   $('#next').disabled=cursor===history.length;
   const path=$('#path');
   path.replaceChildren();
   button(path,t('Начало','Start'),()=>seek(0));
   history.forEach((san,i)=>button(path,(i%2?'':(i/2+1)+'. ')+san,()=>seek(i+1)));
   const current=path.children[cursor];
   current.setAttribute('aria-current','true');
   path.scrollLeft=current.offsetLeft-path.firstElementChild.offsetLeft-path.clientWidth/2;
   const branches=graph.get(game.fen().split(' ').slice(0,4).join(' '));
   const list=$('#branches');list.replaceChildren();

   for(const [san,{key,lines}] of branches||[]){
     const count=filter.checked?[...lines].filter(i=>planIds.has(i)).length:lines.size;
     if(!count)continue;
     const b=button(list,san,()=>play(san));
     const info=document.createElement('small');
     const card=deck.stats.cards[key];
     let status='';
     if(deck.stats.errors[key]){status=t('Ошибка','Mistake');info.dataset.state='error'}
     else if(card){status=card.due<=Date.now()?t('Повторить','Due'):t('Изучено','Studied');info.dataset.state='known'}
     info.textContent=(status?status+' · ':'')+t('Вариантов','Lines')+' '+count;
     b.append(info);
   }
   const played=history.slice(0,cursor);
   $('h1').textContent=list.childElementCount?t('Продолжения','Continuations'):
     branches?t('Нет продолжений в плане','No continuations in your plan'):t('Конец ветки','End of branch');
   showTree(played,filter.checked);
   const matches=line=>played.every((m,i)=>line.moves[i]===m);
   const original=course.lines.findIndex(matches);
   const idx=filter.checked?(plan.ids.find(i=>matches(course.lines[i]))??-1):original;
   const canSave=original<0&&cursor>=(course.color==='black'?2:1);
   $('#save').hidden=!canSave;
   $('#train').hidden=idx<0;
   $('p').textContent=idx<0&&original>=0?t('Этот вариант вне плана. Снимите фильтр, чтобы тренировать его.','This line is outside your plan. Clear the filter to train it.'):canSave?t('Новая ветка. Продолжайте на доске или сохраните.','New branch. Keep playing or save it.'):t('Выберите продолжение или сделайте ход на доске.','Choose a continuation or play on the board.');
   if(idx>=0){
     const line=course.lines[idx];
     const nextDecision=cursor+(game.turn()===course.color[0]?0:1);
     const ply=nextDecision>=line.moves.length?0:cursor;
     $('#train').href=url+'&line='+(idx+1)+'&ply='+ply;
     $('#train').textContent=ply?t('Тренировать отсюда','Train from here'):t('Тренировать вариант','Train line');
   }
 }
 $('#save').onclick=()=>{
   const courses=getCustomCourses();
   const copy=course.section!=='custom';
   const target=copy?{id:'custom-'+crypto.randomUUID(),title:title+t(' · Мой курс',' · My course'),color:course.color,lines:course.lines.map(l=>({name:l.name,pgn:toPgn(l.moves)}))}:courses.find(c=>c.id===id);
   if(!target||target.lines.length!==course.lines.length){
     $('p').textContent=t('Курс изменился. Обновите страницу.','Course changed. Reload this page.');return;
   }
   target.lines.push({name:'',pgn:toPgn(history.slice(0,cursor))});
   if(copy)courses.push(target);
   saveCustomCourses(courses);
   if(getCustomCourses().find(c=>c.id===target.id)?.lines.length!==target.lines.length){
     $('p').textContent=t('Не удалось записать курс. Проверьте свободное место.','Save failed. Check available storage.');return;
   }
   location.replace('tree.html?course='+encodeURIComponent(target.id)+'&line='+target.lines.length);
 };
 $('#export').onclick=()=>{
   const pgn=course.lines.map((l,i)=>'[Event "Line '+(i+1)+'"]\n[Result "*"]\n\n'+toPgn(l.moves)+' *').join('\n\n');
   const a=document.createElement('a');
   a.href=URL.createObjectURL(new Blob([pgn],{type:'application/x-chess-pgn'}));
   a.download=id+'.pgn';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
 };
 render();
}
