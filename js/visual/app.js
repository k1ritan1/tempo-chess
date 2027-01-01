import {analyze,grade,scoreText} from './engine.js';
import {dataset,stats,games,fenKey} from './data.js';
import {arrows,color,percent} from './overlay.js';
import {depth} from '../review-settings.js';
import {annotate,control} from './modes.js';

import {importGames,importLimit,syncSample,playerName,linked,retryMessage} from '../leaks.js';
import {Chess} from '../../vendor/chess.js';
import {Chessground} from '../../vendor/chessground.min.js';
import {graph} from '../../vendor/visual.js';
import {applyTheme} from '../theme.js';
import {getSettings} from '../store.js';
import {profile} from '../profile.js';
import {t} from '../language.js';
import {root,child,path,parse,exportPgn} from './model.js';

applyTheme(getSettings());
const $=s=>document.querySelector(s);
const el=(box,tag,label,click)=>{
 const item=document.createElement(tag);
 item.textContent=label;
 if(click)item.onclick=click;
 box.append(item);
 return item;
};
const startLabel=t('Старт','Start');
$('#visual').innerHTML=`
<header><a href="./?page=analysis">← ${t('Разбор','Analysis')}</a><h1>${t('Карта дебютов','Opening map')}</h1>
<button id="files">FEN / PGN</button><button id="new">${t('Новая карта','New map')}</button></header>
<section class="vx-left"><div class="vx-bar"><b id="turn"></b><button id="flip">⇅ ${t('Повернуть','Flip')}</button></div>
<div class="vx-board"><div id="ground"></div><svg id="arrows" viewBox="0 0 800 800"></svg></div>
<nav><button id="first">|‹</button><button id="back">‹</button><b id="ply"></b><button id="next">›</button><button id="end">›|</button></nav>
<div id="line"></div>
<label>${t('Комментарий к позиции','Position note')}<textarea id="note" rows="2"></textarea></label></section>
<section class="vx-mid"><div class="vx-bar"><b id="opening"></b><button id="traffic" aria-pressed="false">Traffic</button></div><div id="flow"></div><div id="sources"></div></section>
<aside><div class="vx-bar"><b>${t('Продолжения','Continuations')}</b><button id="main">${t('В главную линию','Make main line')}</button></div>
<div id="analysis"></div><div id="choices"></div><div id="extra"></div></aside>
<footer><output id="message"></output>${t('Для обучения и разбора завершённых партий.','For study and completed games.')}</footer>
<dialog id="io"><form method="dialog"><button>×</button></form><label>FEN<textarea id="fen"></textarea></label><button id="loadfen">${t('Открыть FEN','Open FEN')}</button>
<label>PGN<textarea id="pgn" rows="7"></textarea></label><button id="loadpgn">${t('Открыть PGN','Open PGN')}</button> <button id="download">↓ PGN</button><output></output></dialog>
<dialog id="promote"></dialog>`;
for(const [id,name] of [['first',t('В начало','First')],['back',t('Предыдущий ход','Previous move')],['next',t('Следующий ход','Next move')],['end',t('В конец','End')]]){
 $('#'+id).ariaLabel=$('#'+id).title=name;
}
el($('header'),'button',t('EN','RU'),()=>{
 localStorage.setItem('tempo-language',t('en','ru'));
 location.reload();
});
const warning=t('Некорректная позиция или партия','Invalid position or game');
const key='visual-map.v1';
let start=root(),current=start,black=false,traffic=false,hover,restorationFailed=false;
const previews=new WeakMap();
try{
 const saved=JSON.parse(profile.getItem(key));
 if(saved){
  start=parse(saved.pgn);current=start;
  for(const code of saved.path)current=current.kids.find(k=>k.code===code)||current;
 }
}catch{restorationFailed=true;$('#message').textContent=t('Сохранённая карта не прочитана. Автосохранение приостановлено.','Saved map unreadable. Autosave paused.')}
function save(){
 if(restorationFailed)return;
 try{profile.setItem(key,JSON.stringify({pgn:exportPgn(start),path:path(current).slice(1).map(n=>n.code)}))}
 catch{$('#message').textContent=t('Не удалось сохранить карту','Could not save map')}
}
const draw=graph($('#flow'));
const recenter=el($('.vx-mid .vx-bar'),'button',t('К ходу','Center move'),()=>$('#flow').dispatchEvent(new Event('recenter')));
const guide=el($('.vx-mid'),'small',t('Тяните граф мышью или пальцем. Масштаб — колесом или двумя пальцами.','Drag to pan. Scroll or pinch to zoom.'));
$('#flow').after(guide);
function move(from,to){
 const promotions=new Chess(current.fen).moves({verbose:true}).filter(m=>m.from===from&&m.to===to&&m.promotion);
 if(!promotions.length)return play({from,to});
 board();
 const dialog=$('#promote');
 dialog.replaceChildren();
 for(const m of promotions)el(dialog,'button',m.san,()=>{dialog.close();play(m.san)});
 dialog.showModal();
}
const ground=Chessground($('#ground'),{movable:{free:false,events:{after:move}},drawable:{enabled:false}});
function board(){
 const c=new Chess(current.fen);
 const color=c.turn()==='w'?'white':'black';
 const dests=new Map();
 if(!c.isGameOver())for(const m of c.moves({verbose:true})){
  if(!dests.has(m.from))dests.set(m.from,[]);
  dests.get(m.from).push(m.to);
 }
 ground.set({fen:current.fen,orientation:black?'black':'white',turnColor:color,check:c.inCheck(),
  lastMove:current.code?[current.code.slice(0,2),current.code.slice(2,4)]:undefined,
  movable:{color,dests}});
 $('#turn').textContent=c.isCheckmate()?t('Мат','Checkmate'):c.isDraw()?t('Ничья','Draw'):color==='white'?t('Ход белых','White to move'):t('Ход чёрных','Black to move');
}
function play(input){
 let n;
 try{n=child(current,input)}catch{board();return}
 select(n);
}
function select(n){
 current=n;
 for(const a of path(n))a.open=true;
 hover=null;
 board();
 $('#note').value=n.note;
 $('#main').disabled=!n.parent||n.parent.kids[0]===n;
 $('#first').disabled=$('#back').disabled=!n.parent;
 $('#next').disabled=$('#end').disabled=!n.kids.length;
 $('#line').replaceChildren();
 const list=path(n);
 let last=n;
 while(last.kids[0]){last=last.kids[0];list.push(last)}
 for(const x of list)el($('#line'),'button',x.san?x.number+' '+x.san:startLabel,()=>select(x)).setAttribute('aria-current',x===n);
 const selected=$('#line [aria-current=true]');
 if(selected)$('#line').scrollTop=selected.offsetTop-$('#line').offsetTop;
 $('#ply').textContent=n.san?n.number+' '+n.san:startLabel;
 $('#opening').textContent=t('Дерево вариантов','Variation tree');
 save();
 load();
}
const source=el($('#sources'),'select','');
source.ariaLabel=t('Источник','Source');
for(const [id,name] of [['archive','Lichess · 01/2013'],['live','Lichess Explorer'],['chess',t('Мои · Chess.com','My Chess.com')],['lichess',t('Мои · Lichess','My Lichess')]])source.add(new Option(name,id));
function filter(label,options){
 const box=el($('#sources'),'select','');
 box.ariaLabel=label;
 box.add(new Option(label,''));
 for(const [id,name] of options)box.add(new Option(name,id));
 box.onchange=changeSource;
 return box;
}
const rating=filter(t('Все рейтинги','All ratings'),[400,1000,1200,1400,1600,1800,2000,2200,2500].map(n=>[n,t('Группа ','Bucket ')+n]));
const speed=filter(t('Все контроли','All speeds'),[['bullet',t('Пуля','Bullet')],['blitz',t('Блиц','Blitz')],['rapid',t('Рапид','Rapid')],['classical',t('Классика','Classical')]]);
const config=el($('#sources'),'a',t('Настройки Explorer','Explorer settings'));
config.href='train.html?course=italian&tool=explorer';
const sample=el($('#sources'),'small','');
const engine=el($('#analysis'),'button','Stockfish');
engine.setAttribute('aria-pressed','true');
const limits=el($('#analysis'),'select','');
limits.ariaLabel=t('Глубина','Depth');
for(const n of [8,10,12,14,16,18,20])limits.add(new Option(t('Глубина ','Depth ')+n,n));
limits.value=depth();
const info=el($('#analysis'),'small','');
const evaluation=el($('#analysis'),'strong','');
const showArrows=el($('#sources'),'button',t('Стрелки','Arrows'));
showArrows.setAttribute('aria-pressed','true');
const mapHelp=el($('#sources'),'details','');
el(mapHelp,'summary',t('Как читать карту','Reading the map'));
el(mapHelp,'small',t('Активная линия выделена цветом. Клик по подсказке добавит ход в карту. Первый сохранённый ответ — главный. Traffic показывает частоту толщиной линии, пунктир означает отсутствие данных. Оценка Stockfish за белых. Знаки ?!, ? и ?? означают потерю от 5, 10 и 15 процентных пунктов шансов на победу за ходящую сторону.','Color highlights the current line. Choose a suggestion to add it. The first saved reply is the main move. Traffic weights edges by observed share and dashes unknowns. Scores favour White. ?!, ? and ?? indicate drops of at least 5, 10 and 15 percentage points in the mover’s winning chances.'));
const gamesBox=el($('#extra'),'details','');
el(gamesBox,'summary',t('Импорт партий','Import games'));
const provider=el(gamesBox,'select','');
provider.ariaLabel=t('Площадка','Site');
provider.add(new Option('Chess.com','chess'));
provider.add(new Option('Lichess','lichess'));
const username=el(gamesBox,'input','');
username.placeholder=username.ariaLabel=t('Ник или ссылка','Username or link');
const amount=importLimit(gamesBox);
const fetchButton=el(gamesBox,'button',t('Загрузить','Fetch'));
const feedback=el(gamesBox,'output','');
const records=el(gamesBox,'div','');
function showGames(){
 const site=provider.value;
 username.value=linked(site)?.user||'';
 records.replaceChildren();
 const outcomes={win:t('Победа','Win'),loss:t('Поражение','Loss'),draw:t('Ничья','Draw')};
 for(const g of games(site).sort((a,b)=>String(b.date).localeCompare(String(a.date)))){
  el(records,'button',[g.date,g.opponent,outcomes[g.outcome]].filter(Boolean).join(' · '),()=>{
   try{
    const n=parse(g.notation.join(' '));
    if(confirmChange()){replace(n);gamesBox.open=false}
   }catch{feedback.textContent=warning}
  });
 }
}
provider.onchange=()=>{showGames();if(mode.value==='mine'){source.value=provider.value;changeSource()}};
fetchButton.onclick=async()=>{
 const site=provider.value,user=playerName(username.value);
 if(!/^[\w-]{1,50}$/.test(user)){feedback.textContent=t('Проверьте ник','Check username');return}
 if(!amount.reportValidity())return;
 const old=linked(site);
 if(old&&old.user.toLowerCase()!==user.toLowerCase()&&!confirm(t('Заменить профиль и его выборку партий?','Replace the linked profile and its games?')))return;
 fetchButton.disabled=provider.disabled=username.disabled=true;
 feedback.textContent=t('Загрузка…','Loading…');
 try{
  await syncSample(site,user,undefined,undefined,amount.valueAsNumber,
   (color,n)=>feedback.textContent=(color==='white'?t('Белые','White'):t('Чёрные','Black'))+' · '+n);
  showGames();
  feedback.textContent=t('Завершено · ','Completed · ')+games(site).length;
  source.value=site;changeSource();
 }catch(error){feedback.textContent=error.name==='QuotaExceededError'?t('Не хватает места. Уменьшите выборку.','Storage full. Reduce the sample.'):retryMessage(site)||t('Не удалось загрузить партии','Game import failed')}
 finally{fetchButton.disabled=provider.disabled=username.disabled=false}
};
showGames();
el($('#extra'),'small',t('Частота — доля хода в выборке. Победы — за ходящую сторону после этого хода. Оценка — за белых. Прогноз не используется.','Frequency is the observed share. Wins are for the mover after this move. Scores favour White. No prediction.'));
const legend=el($('#extra'),'div','');
legend.className='vx-key';
const grades=[t('Точно','Accurate'),t('Неточность','Inaccuracy'),t('Ошибка','Mistake'),t('Зевок','Blunder')];
[...grades,t('Без оценки','Unscored')].forEach((name,i)=>el(legend,'span',name).style.setProperty('--ink',color(i)));
let request,probe,activeRows=[],openingDb={},suggestions=[],positions=new WeakMap(),book=new WeakMap(),maxRows=4;
const mobile=matchMedia('(pointer: coarse)').matches;
if(mobile){limits.value='8';engine.setAttribute('aria-pressed','false')}
const mode=filter(t('Обзор','Overview'),[
 ['prob',t('Вероятность','Probability')],['engine',t('Движок','Engine')],
 ['rare',t('Сюрприз','Surprise')],['wins',t('Результаты','Winrate')],
 ['heat',t('Контроль полей','Heatmap')],['threat',t('Угрозы','Threat')],
 ['mine',t('Мой репертуар','Personal repertoire')],['prep',t('Соперник','Opponent preparation')]
]);
$('#sources').prepend(mode);
const side=filter(t('Баланс атак','Attack balance'),[['w',t('Атаки белых','White attacks')],['b',t('Атаки чёрных','Black attacks')]]);
const focus=filter(t('Все фигуры','All pieces'),[]);
side.onchange=focus.onchange=()=>refresh();
const compare=filter(t('Без сравнения','No comparison'),[['live',t('Группа Lichess','Lichess pool')],['masters',t('Мастера','Masters')]]);
const hint=el($('#sources'),'small','');
const motifs=el($('#analysis'),'small','');
const rival=el($('#sources'),'input','');
rival.placeholder=rival.ariaLabel=t('Ник Lichess','Lichess username');
let opponents=[],opponentName='',benchmark;
const opponentLimit=importLimit($('#sources'));
const prepare=el($('#sources'),'button',t('Подготовиться','Prepare'),async()=>{
 const user=playerName(rival.value);
 if(!/^[\w-]{1,30}$/.test(user)){hint.textContent=t('Проверьте ник','Check username');return}
 if(!opponentLimit.reportValidity())return;
 prepare.disabled=true;
 try{
  const rows=[];
  for(const color of ['white','black']){
   const games=await importGames('lichess',user,color,{},opponentLimit.valueAsNumber);
   for(const g of games)if(g.outcome!=='unknown')rows.push({notation:g.notation,color,outcome:g.outcome});
  }
  opponents=rows;opponentName=user;
  if(mode.value==='prep')changeSource();
 }catch{hint.textContent=t('Не удалось загрузить партии','Game import failed')}
 finally{prepare.disabled=false}
});
mode.onchange=()=>{
 const m=mode.value;
 positions=new WeakMap();
 if(m==='mine')source.value=provider.value;
 else if(m==='prob')source.value='live';
 else if(m==='prep')compare.value='';
 engine.setAttribute('aria-pressed',String(['engine','rare','threat'].includes(m)||(!mobile&&!m)));
 changeSource();
};
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&enabled(engine)){
  request?.abort();probe?.abort();
  engine.setAttribute('aria-pressed','false');
  info.textContent=t('Анализ остановлен в фоне','Analysis stopped in background');
 }
});
const enabled=b=>b.getAttribute('aria-pressed')==='true';
function toggle(b){b.setAttribute('aria-pressed',String(!enabled(b)))}
function changeSource(){
 book=new WeakMap();
 load();
}
function filters(){
 const m=mode.value;
 const local=m==='mine'||m==='prep';
 opponentLimit.parentElement.hidden=rival.hidden=prepare.hidden=m!=='prep';
 side.hidden=m!=='heat';
 focus.hidden=!['heat','threat'].includes(m);
 compare.hidden=m!=='mine';
 source.hidden=local||['engine','heat','threat'].includes(m);
 rating.hidden=speed.hidden=config.hidden=local?m==='prep'||compare.value!=='live':source.hidden||source.value!=='live';
 engine.hidden=limits.hidden=m==='prep';
 gamesBox.hidden=m==='prep';
 hint.textContent=({
  rare:t('Частота <5%, потеря ≤0,30 пешки среди MultiPV. Редкость не гарантирует перевеса.','Share <5%, loss ≤0.30 pawns among MultiPV. Rarity does not guarantee an edge.'),
  engine:t('Δ в пешках. ★ лучший, ! отрыв ≥1,50, ✓ потеря ≤0,15. !! возможная жертва по линии. Теория по ECO.','Δ in pawns. ★ best, ! lead ≥1.50, ✓ loss ≤0.15. !! possible PV sacrifice. Book by ECO.'),
  heat:t('Синий — белые, оранжевый — чёрные. Число атак или разница. Для фигуры — после хода.','Blue for White, orange for Black. Attack count or difference. Select a piece for control after moving.'),
  threat:t('Пунктир — атаки и защита (зелёный). Сплошные — шахи и взятия из MultiPV. Вилки требуют проверки.','Dashed attacks and green defenses. Solid checks and captures from MultiPV. Verify possible forks.'),
  prep:t('Только до игры. Завершённые партии за ходящую сторону · ','Before play only. Finished games as mover · ')+opponentName,
  mine:t('Сторона хода · ошибки из сохранённых разборов. Площадка в импорте.','Mover only · errors from saved reviews. Select site in import.'),
  wins:t('Победы/ничьи/поражения. История выборки не предсказывает ваш результат.','Wins/draws/losses. History does not predict your result.')
 })||t('⚠ меньше 30 партий. Частота в выборке, без прогноза.','⚠ under 30 games. Sample frequency only.');
 if(!focus.hidden){
  focus.options.length=1;
  for(const p of new Chess(current.fen).board().flat().filter(Boolean))if(m==='threat'||p.color===current.fen.split(' ')[1])focus.add(new Option(p.type.toUpperCase()+' '+p.square,p.square));
 }
}
source.onchange=changeSource;
engine.onclick=()=>{toggle(engine);positions=new WeakMap();load()};
limits.onchange=()=>{positions=new WeakMap();load()};
showArrows.onclick=()=>{toggle(showArrows);refresh()};
$('#traffic').onclick=()=>{toggle($('#traffic'));traffic=!traffic;renderGraph()};
function details(parent,san){
 const analysis=positions.get(parent);
 const stat=book.get(parent)?.moves.find(m=>m.san===san);
 const line=analysis?.scores.get(san);
 const level=line?grade(analysis.best,line,parent.fen.split(' ')[1]==='w'):undefined;
 return {stat,line,level,value:scoreText(line)};
}
async function inspect(n){
 if(!enabled(engine)||document.hidden||mode.value==='prep')return;
 probe?.abort();
 const action=probe=new AbortController();
 const analysis=positions.get(current);
 if(!analysis)return;
 info.textContent='Stockfish · '+n.san+' …';
 try{
  const [line]=await analyze(current.fen,+limits.value,action.signal,n.code);
  action.signal.throwIfAborted();
  analysis.scores.set(n.san,line);
  info.textContent=n.san+' · '+line.pv.join(' ');
  refresh();
 }catch{if(!action.signal.aborted)info.textContent=t('Ошибка анализа','Analysis failed')}
}
function openingName(){
 const names=path(current).map(n=>openingDb[fenKey(n)]?.[0]).filter(Boolean);
 const title=names.at(-1)||t('Дерево вариантов','Variation tree');
 $('#opening').textContent=title;
 $('#opening').title=title;
}
function load(){
 request?.abort();probe?.abort();
 const {signal}=request=new AbortController();
 const n=current;
 const c=new Chess(n.fen);
 benchmark=null;
 filters();
 maxRows=4;
 evaluation.textContent=info.textContent='';
 sample.textContent=t('Загрузка выборки…','Loading sample…');
 openingName();
 refresh();
 if(c.isGameOver()){
  evaluation.textContent=c.isCheckmate()?(c.turn()==='w'?'0–1':'1–0'):'½–½';
  sample.textContent=t('Партия завершена','Game over');return}
 const m=mode.value;
 const skip=['engine','heat','threat'].includes(m);
 const collection=m==='prep'?opponents:m==='mine'?games(provider.value):undefined;
 const observed=(skip?Promise.resolve({total:0,moves:[]}):stats(n,collection?'sample':source.value,rating.value,speed.value,signal,collection)).then(async data=>{
  if(signal.aborted)return;
  book.set(n,data);
  sample.textContent=data.total?t('Партий · ','Games · ')+data.total.toLocaleString():t('Для этой позиции нет данных','No data for this position');
  if(skip)sample.textContent='';
  if(data.total&&data.total<30)sample.textContent+=t(' ⚠ Малая выборка',' ⚠ Small sample');
  if(m==='mine'&&compare.value){
   refresh();
   const live=compare.value==='live';
   try{
    const ref=await stats(n,compare.value,live?rating.value:'',live?speed.value:'',signal);
    if(signal.aborted)return;
    benchmark=ref;
    sample.textContent+=' · '+compare.selectedOptions[0].text+' n='+ref.total;
   }catch{if(signal.aborted)return;sample.textContent+=t(' · сравнение недоступно',' · comparison unavailable')}
  }
  if(!skip&&!collection&&source.value==='archive')sample.textContent+=t(' · совпадение ходов, от 20 партий',' · exact sequences, 20+ games');
  refresh();
 }).catch(err=>{
  if(signal.aborted)return;
  sample.textContent=err.name==='Error'?err.message:t('Статистика недоступна','Statistics unavailable');
  el(sample,'button',t('Повторить','Retry'),load);
 });
 if(!enabled(engine)||document.hidden||m==='prep')return;
 info.textContent=t('Анализ позиции…','Analyzing position…');
 analyze(n.fen,+limits.value,signal).then(async lines=>{
  if(signal.aborted)return;
  positions.set(n,{best:lines[0],scores:new Map(lines.map(line=>[line.pv[0],line]))});
  evaluation.textContent=scoreText(lines[0]);
  info.textContent='MultiPV · '+lines.length+' · '+lines[0].pv.join(' ');
  refresh();
  if(mobile||m==='rare'||m==='threat')return;
  const parentAnalysis=positions.get(n.parent);
  if(parentAnalysis&&!parentAnalysis.scores.has(n.san)){
   const [played]=await analyze(n.parent.fen,+limits.value,signal,n.code);
   signal.throwIfAborted();
   if(played.pv[0]===n.san)parentAnalysis.scores.set(n.san,played);
   renderGraph();
  }
  await observed;
  signal.throwIfAborted();
  const analysis=positions.get(n);
  // Analyze observed choices missing from MultiPV by restricting the root move.
  for(const {node} of activeRows.slice(0,4)){
   if(analysis.scores.has(node.san))continue;
   const [line]=await analyze(n.fen,+limits.value,signal,node.code);
   signal.throwIfAborted();
   if(line.pv[0]===node.san)analysis.scores.set(node.san,line);
  }
  refresh();
 }).catch(()=>{if(!signal.aborted)info.textContent=t('Stockfish недоступен. Включите ещё раз.','Stockfish unavailable. Toggle to retry.')});
}
function choose(n){
 if(n.parent&&!n.parent.kids.includes(n))return select(child(n.parent,n.san));
 select(n);
}
function highlight(n){
 hover=n;
 renderGraph();
 for(const b of document.querySelectorAll('.vx-option'))b.classList.toggle('lit',b.dataset.san===n?.san);
}
function refresh(){
 const data=book.get(current);
 const variations=positions.get(current);
 const moves=new Chess(current.fen);
 const legal=moves.isGameOver()?[]:moves.moves();
 const order=[...new Set([
  ...current.kids.map(n=>n.san),
  ...(data?.moves||[]).map(m=>m.san),
  ...(variations?.scores.keys()||[]),
  ...(openingDb[fenKey(current)]?.[1]||[]),
  ...legal
 ])].filter(san=>legal.includes(san));
 const priority=[...new Set([...current.kids.map(n=>n.san),...order.slice(0,maxRows),...(variations?.scores.keys()||[])])];
 const m=mode.value;
 const personal=['mine','prep'].includes(m);
 const pool=benchmark?.moves||[];
 const ranked=[...new Set([...(data?.moves||[]).map(x=>x.san),...pool.map(x=>x.san)])].filter(s=>legal.includes(s));
 let visible=priority;
 if(personal||['prob','wins'].includes(m))visible=ranked.slice(0,maxRows);
 if(m==='rare')visible=[...(variations?.scores.keys()||[])];
 if(m==='engine'||m==='threat')visible=[...new Set([...(variations?.scores.keys()||[]),...order.slice(0,maxRows)])];
 activeRows=visible.map(san=>({node:child(current,san,false),...details(current,san)}));
 for(const row of activeRows){
  const {node,stat,line}=row;
  annotate(row,variations,moves.turn()==='w',!!openingDb[fenKey(node)]?.[0]);
  const notes=[];
  if(line)notes.push(row.grade);
  if(stat){
   const results=[stat.wins,stat.draws,stat.count-stat.wins-stat.draws].join('/');
   notes.push(results+' · n='+stat.count+(stat.count<30?' ⚠':''));
   if(m==='threat')row.caption=node.san;
   if(m==='wins')row.caption=node.san+' '+percent(stat.winRate)+' '+results;
   if(personal){
    if(stat.errors>=2)notes.push(t('Ошибки ×','Errors ×')+stat.errors);
    if(stat.count-stat.wins-stat.draws>=2&&stat.winRate<.4)notes.push(t('Повторные поражения','Repeated losses'));
    if(stat.share<.05)notes.push(t('Редкий','Rare'));
   }
  }
  if(personal&&benchmark){
   const ref=pool.find(x=>x.san===node.san);
   if(ref)notes.push(compare.selectedOptions[0].text+' '+percent(ref.share)+(ref.count<30?' ⚠':''));
   if(!stat&&ref?.share>=.1)notes.push(t('Нет в выборке','Missing from sample'));
  }
  if(m==='threat'&&line){
   row.caption=node.san+' '+row.value;
   if(node.san.endsWith('+')){
    const replies=new Chess(node.fen).moves({verbose:true});
    if(replies.length&&replies.every(reply=>new Chess(reply.after).moves().some(s=>s.endsWith('#')))){
     notes.push(t('Форсированный мат в 2','Forced mate in 2'));
     row.caption=node.san+' M2';
    }
   }
  }
  if(m==='engine'||m==='rare')row.caption=(row.engineLabel||node.san)+(m==='rare'?' '+percent(stat?.share):'');
  row.notes=notes;
 }
 if(m==='rare')activeRows=activeRows.filter(r=>r.stat?.share<.05&&r.loss!=null&&r.loss<=30);
 if(m==='wins')activeRows.sort((a,b)=>b.stat.winRate-a.stat.winRate);
 motifs.textContent=m==='rare'&&!activeRows.length?t('Пока нет совпадений в MultiPV','No MultiPV matches yet'):'';

 suggestions=activeRows.map(r=>r.node).filter(n=>!current.kids.includes(n));
 previews.set(current,suggestions);
 renderGraph();
 const host=$('#arrows');
 const shown=m==='heat'?[]:m==='threat'?activeRows.filter(r=>r.line&&/[+#x]/.test(r.node.san)&&(!focus.value||r.node.code.startsWith(focus.value))):m==='engine'?activeRows.filter(r=>r.line):activeRows;
 arrows(host,enabled(showArrows)?shown:[],black,highlight,choose);
 if(enabled(showArrows)&&['heat','threat'].includes(m))motifs.textContent=control(host,moves,black,side.value,focus.value,m==='threat');
 const list=$('#choices');
 list.replaceChildren();
 if(!activeRows.length)return;
 const head=el(list,'div','');
 head.className='vx-cols';
 for(const str of [t('Ход','Move'),t('Частота','Share'),t('Победы','Wins'),'SF'])el(head,'small',str);
 for(const row of activeRows){
  const {node,stat,line,level,value}=row;
  const box=el(list,'div','');
  box.className='vx-option';
  box.dataset.san=node.san;
  box.style.setProperty('--ink',color(level));
  box.onpointerenter=()=>highlight(node);
  box.onpointerleave=()=>highlight(null);
  const b=el(box,'button','',()=>choose(node));
  b.title=[stat?.count,grades[level],line?.pv.join(' ')].filter(Boolean).join(' · ');
  el(b,'b',node.san);
  el(b,'span',percent(stat?.share));
  el(b,'span',percent(stat?.winRate));
  const check=el(box,'button',line?value:'＋',()=>inspect(node));
  check.disabled=!variations;
  check.title=check.ariaLabel=t('Разобрать ход ','Analyze move ')+node.san;
  if(row.notes.length)el(box,'small',[...row.notes,line?.pv.slice(0,5).join(' ')].filter(Boolean).join(' · '));
  if(stat)box.style.setProperty('--share',100*stat.share+'%');
 }
 const count=personal||['prob','wins'].includes(m)?ranked.length:order.length;
 if(m!=='rare'&&activeRows.length<count)el(list,'button',t('Ещё ходы','More moves')+' · '+(count-activeRows.length),()=>{maxRows+=6;refresh()});
}
function renderGraph(){
 const chain=new Set(path(current)),nodes=[],edges=[];
 let row=0;
 function layout(n,column){
  const nearby=n===current.parent?(previews.get(n)||[]).filter(m=>!n.kids.some(k=>k.code===m.code)).slice(0,2):[];
  const branches=n===current?[...n.kids,...suggestions]:[...n.kids,...nearby];
  const children=n.open?branches:[];
  const ys=children.map(k=>layout(k,column+1));
  const y=ys.length?(ys[0]+ys.at(-1))/2:row++*80;
  const {stat,line,level,value}=n.parent?details(n.parent,n.san):{};
  const ownScore=positions.get(n)?.best;
  const main=n.parent?.kids[0]===n;
  const data={number:n.number,san:n.san||startLabel,value:(line?value:ownScore?scoreText(ownScore):stat?percent(stat.share):'')+(n.note?' ✎':''),ink:color(level),grade:level,
   title:[main?t('Основной ход','Main move'):'',n.note,grades[level],stat?percent(stat.share):'',line?.pv.join(' ')].filter(Boolean).join(' · '),
   state:n===current?'current':hover?.id===n.id?'lit':chain.has(n)?'chain':main?'preferred':'',select:()=>choose(n)};
  if(branches.length&&(!chain.has(n)||n===current)){
   data.open=n.open;
   data.foldLabel=n.open?t('Свернуть','Collapse'):t('Раскрыть','Expand');
   data.toggle=()=>{n.open=!n.open;renderGraph()};
  }
  nodes.push({id:n.id,type:'move',position:{x:column*222,y},data});
  if(n.parent)edges.push({id:'e'+n.id,source:n.parent.id,target:n.id,style:{stroke:chain.has(n)?'var(--mint)':'var(--muted)',strokeWidth:traffic&&stat?1+14*Math.sqrt(stat.share):chain.has(n)?3:main?2.5:1.5,strokeDasharray:traffic&&!stat?'4 5':undefined}});
  return y;
 }
 layout(start,0);
 draw({nodes,edges,active:current.id});
}
function replace(n){start=n;select(n)}
$('#first').onclick=()=>select(start);
$('#back').onclick=()=>select(current.parent);
$('#next').onclick=()=>select(current.kids[0]);
$('#end').onclick=()=>{let n=current;while(n.kids[0])n=n.kids[0];select(n)};
$('#flip').onclick=()=>{black=!black;board();refresh()};
$('#note').oninput=e=>{current.note=e.target.value;save();renderGraph()};
$('#main').onclick=()=>{
 for(const x of path(current).slice(1)){
  const kids=x.parent.kids;
  kids.unshift(kids.splice(kids.indexOf(x),1)[0]);
 }
 select(current);
};
const confirmChange=()=>!start.kids.length&&!start.note&&start.fen===root().fen||confirm(t('Заменить карту? Сначала экспортируйте PGN, если хотите её сохранить.','Replace map? Export PGN first to keep a copy.'));
$('#new').onclick=()=>{if(confirmChange())replace(root())};
$('#files').onclick=()=>{
 $('#fen').value=current.fen;$('#pgn').value=exportPgn(start);$('#io output').textContent='';$('#io').showModal();
};
for(const kind of ['fen','pgn'])$('#load'+kind).onclick=()=>{
 try{
  const input=$('#'+kind).value.trim();
  const n=kind==='fen'?root(input):parse(input);
  if(confirmChange()){$('#io').close();replace(n)}
 }catch{$('#io output').textContent=warning}
};
const file=el($('#io'),'input','');
file.type='file';
file.accept='.pgn,.txt';
file.ariaLabel=t('Файл PGN','PGN file');
file.onchange=async()=>{
 try{
  const f=file.files[0];
  if(!f)return;
  if(f.size>1000000)throw Error();
  $('#pgn').value=await f.text();
  $('#io output').textContent=t('Нажмите «Открыть PGN» для импорта одной партии.','Press Open PGN to import one game.');
 }catch{$('#io output').textContent=t('Не удалось прочитать PGN до 1 МБ','Unable to read PGN up to 1 MB')}
 file.value='';
};
$('#download').onclick=()=>{
 const a=document.createElement('a');
 a.download='tempo.pgn';a.href=URL.createObjectURL(new Blob([exportPgn(start)],{type:'application/x-chess-pgn'}));
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
select(current);

dataset('openings').then(db=>{openingDb=db;openingName();refresh()}).catch(()=>{$('#message').textContent=t('Справочник ECO недоступен','ECO unavailable')});
