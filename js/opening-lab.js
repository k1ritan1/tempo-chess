import {depth,levels} from './review-settings.js';
import {phases,timeline} from './phases.js';
import {Chess} from '../vendor/chess.js';
import {Chessground} from '../vendor/chessground.min.js';
import {t} from './language.js';

function node(parent,tag,text,cls){
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text)el.textContent=text;
 parent.append(el);
 return el;
}
function action(parent,label,fn,cls){
 const button=node(parent,'button',label,cls);
 button.onclick=fn;
 return button;
}
const colorName=color=>color==='white'?t('Белыми','White'):t('Чёрными','Black');
const outcomes={win:t('Победа','Win'),draw:t('Ничья','Draw'),loss:t('Поражение','Loss')};

// One mounted board per opening, shared by replay and exercises.
export function openingLab(parent,games,providers,signal){
 const lab=node(parent,'div',null,'opening-lab');
 const board=node(lab,'div',null,'lab-board');
 const panel=node(lab,'div',null,'lab-panel');
 const ground=Chessground(board,{movable:{color:undefined,free:false},premovable:{enabled:false},animation:{duration:140}});
 signal.addEventListener('abort',()=>ground.destroy(),{once:true});
 const back=node(lab,'div',null,'lab-back');
 const records=node(parent,'details',null,'game-records');
 records.open=true;
 node(records,'summary',t('Партии','Games')+' · '+games.length);
 const entries=node(records,'div',null,'record-list');
 let active,revision=0,analyze,select,refresh,busy=false;
 function lock(value){
  busy=value;
  for(const entry of entries.children)entry.disabled=value;
  const btn=panel.querySelector('.full-review');
  if(btn){
   const total=(active.notation||active.start).length;
   const checked=active.marks.filter(m=>m?.[0]===depth()).length;
   btn.disabled=!value&&checked===total;
   btn.textContent=value?t('Остановить анализ','Stop analysis'):checked===total?t('Партия разобрана','Analysis complete'):t('Разобрать всю партию','Analyze full game');
  }
 }
 function reset(){
  refresh=null;
  revision++;
  panel.replaceChildren();
  ground.cancelMove();
  ground.setAutoShapes([]);
 }
 function display(fen,orientation,lastMove){
  ground.set({fen,orientation,lastMove,check:false,turnColor:fen.split(' ')[1]==='w'?'white':'black',
   movable:{color:undefined,dests:new Map(),free:false}});
 }
 function title(g){
  return [providers[g.site],g.date,g.opponent,colorName(g.color),outcomes[g.outcome]].filter(Boolean).join(' · ');
 }
 function replay(g){
  reset();
  active=g;
  back.hidden=true;
  for(const [i,button] of [...entries.children].entries())button.setAttribute('aria-pressed',String(games[i]===g));
  const moves=g.notation||g.start;
  const chess=new Chess();
  const states=[{fen:chess.fen()}];
  const history=[];
  for(const san of moves){
   const move=chess.move(san);
   history.push(move);
   states.push({fen:chess.fen(),last:[move.from,move.to]});
  }
  node(panel,'h3',title(g));
  if(/^https:\/\/(?:(?:www\.)?chess\.com\/game\/(?:live|daily)\/\d+|lichess\.org\/(?:game\/)?[a-zA-Z0-9]{8})$/i.test(g.source)){
   const link=node(panel,'a',t('Открыть оригинал партии','View original game'));
   link.href=g.source;
   link.target='_blank';
   link.rel='noopener noreferrer';
  }
  if(!g.notation)node(panel,'small',t('Сохранено только начало. Обновите профиль для полной записи.','Opening only. Refresh your profile for full games.'));
  g.phases??=timeline(history);
  const graph=node(panel,'div',null,'eval-graph');
  const bars=moves.map((san,i)=>action(graph,'',()=>go(i+1)));
  const score=node(panel,'output',null,'eval-score');
  const legend=node(panel,'small',t('Выше нуля — преимущество белых, ниже — чёрных. Пунктир отмечает смену стадии.','Above zero favours White, below favours Black. Dashed lines mark phase changes.'),'eval-legend');
  const controls=node(panel,'div',null,'replay-controls');
  let ply;
  const previous=action(controls,t('← Назад','← Back'),()=>go(ply-1));
  const counter=node(controls,'output');
  const next=action(controls,t('Вперёд →','Next →'),()=>go(ply+1));
  const notation=node(panel,'div',null,'game-notation');
  const buttons=moves.map((san,i)=>action(notation,(i%2?'':(1+i/2)+'. ')+san,()=>go(i+1)));
  const feedback=node(panel,'p');
  const retryMove=action(panel,t('Тренировать этот ход','Practise this move'),()=>{
   train([{m:history[ply-1],suggested:g.checks[ply-1],color:g.color}]);
  },'retry-move');
  const full=action(panel,'',()=>analyze?.(),'full-review');
  full.hidden=!analyze;
  lock(busy);
  function describe(value){
   if(!Number.isFinite(value))return '—';
   if(Math.abs(value)>=100000)return value>0?t('Мат белыми','White mates'):t('Мат чёрными','Black mates');
   return (value>0?'+':'')+(value/100).toFixed(2);
  }
  refresh=()=>{
   graph.hidden=legend.hidden=!g.marks.some(m=>m?.[0]===depth());
   retryMove.hidden=g.marks[ply-1]?.[0]!==depth()||!g.checks[ply-1]||history[ply-1]?.color!==g.color[0];
   lock(busy);
   full.hidden=!analyze;
   bars.forEach((bar,i)=>{
    const value=g.marks[i]?.[0]===depth()?g.scores[i]:undefined;
    const height=Number.isFinite(value)?Math.tanh(value/400)*49:0;
    bar.style.setProperty('--size',Math.abs(height)+'%');
    bar.classList.toggle('negative',height<0);
    bar.classList.toggle('boundary',i>0&&g.phases[i]!==g.phases[i-1]);
    bar.setAttribute('aria-current',String(i+1===ply));
    bar.title=(Math.floor(i/2)+1)+(i%2?'… ':'. ')+moves[i]+' · '+describe(value);
    bar.ariaLabel=bar.title;
    bar.tabIndex=-1;
   });
   score.textContent=phases[Number(g.phases[Math.max(0,ply-1)])]+' · '+t('Оценка за белых','White evaluation')+' '+describe(g.marks[ply-1]?.[0]===depth()?g.scores[ply-1]:undefined);
   feedback.textContent=g.marks[ply-1]?.[0]===depth()&&g.checks[ply-1]?levels[g.marks[ply-1][2]]+' · '+t('Лучше было ','Better was ')+g.checks[ply-1]:'';
  };
  function go(index){
   ply=index;
   const state=states[ply];
   display(state.fen,g.color,state.last);
   previous.disabled=!ply;
   next.disabled=ply===moves.length;
   counter.textContent=ply+' / '+moves.length;
   buttons.forEach((b,i)=>b.setAttribute('aria-current',String(i+1===ply)));
   const current=buttons[ply-1];
   notation.scrollTop=current?current.offsetTop-notation.clientHeight/2:0;
   refresh();
  }
  go(Math.min(5,moves.length));
 }
 for(const g of games)action(entries,title(g),()=>{
  replay(g);
  select?.();
  mark();
  lab.scrollIntoView({block:'nearest'});
 });
 function mark(){
  if(!active)return;
  refresh?.();
  const current=panel.querySelector('.game-notation');
  if(!current)return;
  [...current.children].forEach((button,i)=>button.classList.toggle('missed',active.marks[i]?.[0]===depth()&&!!active.checks[i]));
 }
 replay(games[0]);
 mark();

 function train(queue){
  let index=0,score=0;
  back.hidden=false;
  function exercise(){
   reset();
   const token=revision;
   const {m,color,suggested}=queue[index];
   const game=new Chess(m.before);
   const target=new Chess(m.before).move(suggested);
   const dests=new Map();
   for(const legal of game.moves({verbose:true})){
    if(!dests.has(legal.from))dests.set(legal.from,[]);
    dests.get(legal.from).push(legal.to);
   }
   node(panel,'h3',t('Тренировка','Practice')+' · '+(index+1)+' / '+queue.length);
   node(panel,'p',colorName(color)+' · '+t('Найдите ход Stockfish вместо ','Find the Stockfish move instead of ')+m.san);
   const feedback=node(panel,'p');
   feedback.setAttribute('role','status');
   const controls=node(panel,'div',null,'lab-actions');
   let clean=true;
   function retry(){
    ground.set({fen:m.before,orientation:color,lastMove:undefined,turnColor:color,viewOnly:false,
     movable:{color,free:false,dests,events:{after:attempt}}});
   }
   function finish(revealed){
    if(clean&&!revealed)score++;
    display(target.after,color,[target.from,target.to]);
    controls.replaceChildren();
    feedback.textContent=(revealed?t('Решение','Solution'):t('Верно','Correct'))+' · '+suggested+' · '+t('С первой попытки','First try')+' '+score+'/'+(index+1);
    if(index+1<queue.length)action(controls,t('Дальше','Next'),()=>{index++;exercise()});
    else action(controls,t('Повторить','Repeat'),()=>train(queue));
   }
   function attempt(from,to){
    if(signal.aborted||revision!==token)return;
    if(from===target.from&&to===target.to){
     if(!target.promotion)return finish(false);
     controls.replaceChildren();
     for(const piece of ['q','r','b','n'])action(controls,piece.toUpperCase(),()=>{
      if(piece===target.promotion)finish(false);
      else{clean=false;feedback.textContent=t('Выберите другую фигуру','Choose another piece')}
     });
     return;
    }
    clean=false;
    feedback.textContent=t('Stockfish выбрал другой ход. Попробуйте ещё.','Stockfish preferred another move. Try again.');
    retry();
   }
   action(controls,t('Подсказка','Hint'),()=>{clean=false;feedback.textContent=t('Фигура на ','Piece on ')+target.from});
   action(controls,t('Решение','Solution'),()=>finish(true));
   retry();
  }
  exercise();
  lab.scrollIntoView({block:'nearest'});
 }
 action(back,t('К партии','Back to game'),()=>{replay(active);mark()});
 return {train,mark,busy:lock,progress:(n,total)=>{
  const btn=panel.querySelector('.full-review');
  if(btn)btn.textContent=t('Остановить','Stop')+' · '+n+' / '+total;
 },active:()=>active,onAnalyze:fn=>{analyze=fn;mark()},onSelect:fn=>{select=fn}};
}
