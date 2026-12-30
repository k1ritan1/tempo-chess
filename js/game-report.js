import {openingLab} from './opening-lab.js';
import {Chess} from '../vendor/chess.js';
import {t,lang} from './language.js';
import {linked,saveChecks,playerName,retryMessage,syncSample} from './leaks.js';
import {evaluateMoves} from './game-review.js';


const providers={chess:'Chess.com',lichess:'Lichess'};
const sides={white:t('Белыми','White'),black:t('Чёрными','Black')};
const percent=new Intl.NumberFormat(lang,{style:'percent',maximumFractionDigits:1});
const families=[
 ['e4 e5 Nf3 Nc6 Bc4','Итальянская партия','Italian Game'],
 ['e4 e5 Nf3 Nc6 Bb5','Испанская партия','Ruy Lopez'],
 ['e4 e5 Nf3 Nc6 d4','Шотландская партия','Scotch Game'],
 ['e4 e5 Nf3 Nf6','Русская партия','Petrov Defense'],
 ['e4 e5 Nf3 d6','Защита Филидора','Philidor Defense'],
 ['e4 e5 Nc3','Венская партия','Vienna Game'],
 ['e4 e5 f4','Королевский гамбит',"King’s Gambit"],
 ['e4 c5','Сицилианская защита','Sicilian Defense'],
 ['e4 c6','Защита Каро-Канн','Caro-Kann Defense'],
 ['e4 e6','Французская защита','French Defense'],
 ['e4 d5','Скандинавская защита','Scandinavian Defense'],
 ['e4 Nf6','Защита Алехина','Alekhine Defense'],
 ['e4 d6 d4 Nf6 Nc3 g6','Защита Пирца','Pirc Defense'],
 ['d4 Nf6 c4 e6 Nc3 Bb4','Защита Нимцовича','Nimzo-Indian Defense'],
 ['d4 Nf6 c4 g6 Nc3 d5','Защита Грюнфельда','Grünfeld Defense'],
 ['d4 Nf6 c4 g6 Nc3 Bg7 e4 d6','Староиндийская защита',"King’s Indian Defense"],
 ['d4 d5 c4 c6','Славянская защита','Slav Defense'],
 ['d4 d5 c4','Ферзевый гамбит',"Queen’s Gambit"],
 ['d4 f5','Голландская защита','Dutch Defense'],
 ['c4','Английское начало','English Opening']
];
function opening({start,eco}){
 if(start[0]==='d4'&&[2,4].some(i=>start[i]==='Bf4'))return t('Лондонская система','London System');
 const match=families.find(([line])=>line.split(' ').every((m,i)=>m===start[i]));
 return match?t(match[1],match[2]):[eco,start.slice(0,4).join(' ')].filter(Boolean).join(' · ');
}
function add(parent,tag,label,cls){
 const el=document.createElement(tag);
 if(label)el.textContent=label;
 if(cls)el.className=cls;
 parent.append(el);
 return el;
}
function positions(games){
 const unique=new Map();
 for(const {start,color,checks} of games){
  const board=new Chess();
  for(const [index,san] of start.entries()){
   const m=board.move(san);
   if(m.color!==color[0])continue;
   const key=m.before.split(' ').slice(0,4).join(' ')+' '+m.san;
   if(!unique.has(key))unique.set(key,{m,count:0,color,refs:[],name:opening({start:start.slice(0,index+1)})});
   const item=unique.get(key);
   item.count++;
   item.refs.push({checks,index});
   if(typeof checks[index]==='string')item.suggested=checks[index];
  }
 }
 return [...unique.values()].sort((a,b)=>b.count-a.count);
}
function mistakes(parent,games,signal,openStudy,persist,lab){
 add(parent,'h3',t('Частые ошибки','Frequent mistakes'));
 add(parent,'small',t('Первые 10 ходов каждой стороны. Stockfish, глубина 10, потеря от 0,7 пешки.','First 10 moves per side. Stockfish depth 10, loss of at least 0.7 pawns.'));
 const caption=add(parent,'p');
 const list=add(parent,'div');
 const button=add(parent,'button',t('Проверить ходы','Check moves'),'check-moves');
 let pool,runner;
 function show(){
  const checked=pool.filter(x=>x.suggested!==undefined);
  const errors=checked.filter(x=>x.suggested);
  list.replaceChildren();
  caption.textContent=t('Проверено разных ходов','Distinct moves checked')+' · '+checked.length+' / '+pool.length+' · '+t('Ошибок','Mistakes')+' '+errors.reduce((n,x)=>n+x.count,0);
  lab?.mark();
  if(lab&&errors.length){
   const train=add(list,'button',t('Тренировать ошибки','Practise mistakes')+' · '+errors.length,'train-errors');
   train.onclick=()=>lab.train(errors);
  }
  for(const item of errors.slice(0,lab?errors.length:6)){
   const {m,count,color,suggested,name}=item;
   const row=add(list,'button',name,'error-move');
   add(row,'small',sides[color]+' · '+m.before.split(' ')[5]+(color==='white'?'. ':'… ')+m.san+' → '+suggested+' · ×'+count);
   row.onclick=()=>openStudy(m.before,color,row);
   if(lab){
    const practice=add(list,'button',t('Тренировать позицию','Practise position'),'train-one');
    practice.onclick=()=>lab.train([item]);
   }
  }
  button.hidden=checked.length===pool.length;
  button.textContent=t('Продолжить анализ','Continue analysis');
 }
 if(games.some(g=>g.checks.some(v=>typeof v==='string'))){
  pool=positions(games);
  show();
 }
 button.onclick=async()=>{
  if(runner){runner.abort();return}
  runner=new AbortController();
  const stop=()=>runner.abort();
  signal.addEventListener('abort',stop,{once:true});
  try{
   pool??=positions(games);
   const queue=pool.filter(x=>x.suggested===undefined);
   while(queue.length){
    const batch=queue.splice(0,15);
    const done=pool.length-queue.length-batch.length;
    button.textContent=t('Остановить','Stop');
    const found=await evaluateMoves(batch.map(x=>x.m),runner.signal,n=>{
     caption.textContent=t('Проверяем ходы','Checking moves')+' · '+(done+n)+' / '+pool.length;
    });
    if(signal.aborted)return;
    for(const item of batch){
     item.suggested=found.find(x=>x.m===item.m)?.suggested||'';
     for(const {checks,index} of item.refs)checks[index]=item.suggested;
    }
    show();
    persist();
   }
  }catch{
   if(signal.aborted)return;
   if(runner.signal.aborted)show();
   else{
    caption.textContent=t('Не удалось завершить анализ. Попробуйте ещё раз.','Analysis failed. Try again.');
    button.textContent=t('Повторить','Retry');
   }
  }finally{
   signal.removeEventListener('abort',stop);
   runner=null;
  }
 };
}

export function gameReport(root,openStudy){
 const head=add(root,'div',null,'report-head');
 add(head,'h2',t('Мои партии','My games'));
 const filter=add(head,'select');
 filter.ariaLabel=t('Источник партий','Game source');
 const settings=add(root,'details');
 add(settings,'summary',t('Профили и обновление','Profiles and refresh'));
 add(settings,'p',t('На этом устройстве сохраняются ник, соперники, даты, результаты и ходы. До 50 партий на цвет. Для Chess.com берём последний месяц с партиями.','This device stores your username, opponents, dates, results and moves. Up to 50 games per color. Chess.com uses the latest active month.'));
 const fields=add(settings,'div',null,'profile-fields');
 const status=add(settings,'p');
 status.setAttribute('role','status');
 const body=add(root,'div');
 let controller;
 function render(selected){
  controller?.abort();
  controller=new AbortController();
  body.replaceChildren();
  filter.replaceChildren(new Option(t('Обе площадки','Both sites'),'all'));
  const games=[];
  const snapshots=new Map();
  for(const [site,title] of Object.entries(providers)){
   const account=linked(site);
   if(!account)continue;
   snapshots.set(site,account);
   filter.add(new Option(title+' · '+account.user,site));
   for(const color of Object.keys(sides)){
    for(const game of account[color]?.sample||[]){
     game.checks??=[];
     if(game.outcome!=='unknown')games.push({...game,color,site});
    }
   }
  }
  filter.hidden=filter.options.length<3;
  filter.value=filter.options.length===2?filter.options[1].value:selected||'all';
  if(!games.length){
   settings.open=true;
   filter.hidden=true;
   return;
  }
  const data=games.filter(g=>filter.value==='all'||g.site===filter.value);
  if(!data.length){add(body,'p',t('Обновите партии выбранного профиля.','Refresh games for the selected profile.'));return}
  const accounts=[...new Set(data.map(g=>g.site))].map(site=>providers[site]+' · '+linked(site).user);
  add(body,'p',accounts.join('  /  ')+' · '+t('Завершено','Finished')+' '+data.length);
  const grid=add(body,'div',null,'report-grid');
  const scores=add(grid,'section');
  add(scores,'h3',t('Доля побед','Win rate'));
  for(const [color,label] of Object.entries(sides)){
   const group=data.filter(g=>g.color===color);
   const [wins,draws,losses]=['win','draw','loss'].map(k=>group.filter(g=>g.outcome===k).length);
   const line=add(scores,'div',null,'score-label');
   add(line,'span',label);
   add(line,'strong',group.length?percent.format(wins/group.length):'—');
   const track=add(scores,'div',null,'score-track');
   for(const n of [wins,draws,losses])add(track,'i').style.flex=n+' 0 0';
   add(scores,'small',t('Победы / ничьи / поражения','Wins / draws / losses')+' · '+[wins,draws,losses].join(' / '));
  }
  const openings=add(grid,'section',null,'opening-index');
  add(openings,'h3',t('Дебюты и доля побед','Openings and win rates'));
  const groups=new Map();
  for(const game of data){
   const key=opening(game);
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(game);
  }
  const analysis=add(grid,'section');
  const detail=add(body,'section',null,'opening-detail');
  detail.hidden=true;
  const persist=()=>{
   for(const site of new Set(data.map(g=>g.site)))saveChecks(site,snapshots.get(site));
  };
  const index=add(openings,'div',null,'opening-list');
  function choose(key,group,row,side='all'){
   controller.abort();
   controller=new AbortController();
   detail.replaceChildren();
   analysis.replaceChildren();
   for(const el of index.children)el.setAttribute('aria-expanded',String(el===row));
   detail.hidden=!row;
   if(!row){
    mistakes(analysis,data,controller.signal,openStudy,persist);
    return;
   }
   const top=add(detail,'div',null,'report-head');
   add(top,'h3',key);
   const close=add(top,'button',t('Закрыть','Close'));
   close.onclick=()=>{choose();row.focus()};
   const tabs=add(detail,'div',null,'lab-actions');
   for(const [id,label] of Object.entries({all:t('Все','All'),...sides})){
    const n=id==='all'?group.length:group.filter(g=>g.color===id).length;
    const tab=add(tabs,'button',label+' · '+n);
    tab.disabled=!n;
    tab.setAttribute('aria-pressed',String(side===id));
    tab.onclick=()=>choose(key,group,row,id);
   }
   const subset=group.filter(g=>side==='all'||g.color===side);
   const lab=openingLab(detail,subset,providers,controller.signal);
   const panel=add(detail,'section',null,'lab-errors');
   mistakes(panel,subset,controller.signal,openStudy,persist,lab);
   const jump=add(analysis,'button',t('К ошибкам дебюта ↓','Opening mistakes ↓'));
   jump.onclick=()=>panel.scrollIntoView({block:'center'});
   add(analysis,'p',key+' · '+subset.length);
   detail.scrollIntoView({block:'start'});
  }
  for(const [key,group] of [...groups].sort((a,b)=>b[1].length-a[1].length)){
   const row=add(index,'button',null,'opening-frequency');
   add(row,'span',key);
   add(row,'strong',group.length+' · '+percent.format(group.length/data.length));
   const split=add(row,'small');
   for(const [color,label] of Object.entries(sides)){
    const played=group.filter(g=>g.color===color);
    const wins=played.filter(g=>g.outcome==='win').length;
    add(split,'span',label+' '+(played.length?percent.format(wins/played.length)+' ('+wins+'/'+played.length+')':'—'));
   }
   row.style.setProperty('--share',100*group.length/data.length+'%');
   row.onclick=()=>row.getAttribute('aria-expanded')==='true'?choose():choose(key,group,row);
  }
  choose();
 }
 for(const [site,title] of Object.entries(providers)){
  const box=add(fields,'div',null,'report-source');
  const form=add(box,'form');
  const label=add(form,'label',title);
  const input=add(label,'input');
  input.placeholder=t('Ник или ссылка','Username or URL');
  input.value=linked(site)?.user||'';
  input.required=true;
  const button=add(form,'button',t('Обновить','Refresh'));
  const upload=add(box,'label',t('Вместо обновления загрузить PGN','Import PGN instead of refreshing'),'report-upload');
  const file=add(upload,'input');
  file.type='file';
  file.accept='.pgn,.txt';
  form.onsubmit=e=>{e.preventDefault();sync()};
  file.onchange=()=>{
   const selected=file.files[0];
   file.value='';
   if(selected&&form.reportValidity())sync(selected);
  };
  async function sync(archive){
   const user=playerName(input.value);
   if(!/^[\w-]{1,50}$/.test(user)){status.textContent=t('Проверьте ник.','Check the username.');return}
   button.disabled=input.disabled=file.disabled=true;
   status.textContent=title+' · '+t('Загрузка партий…','Loading games…');
   try{
    await syncSample(site,user,archive?await archive.text():undefined);
    input.value=user;
    render('all');
    status.textContent=title+' · '+t('Партии обновлены','Games updated');
   }catch(error){
    status.textContent=title+' · '+(retryMessage(site)||(error.message==='empty'?t('Нет подходящих партий.','No matching games.'):t('Не удалось обновить. Проверьте ник и подключение.','Refresh failed. Check username and connection.')));
   }finally{button.disabled=input.disabled=file.disabled=false}
  };
 }
 filter.onchange=()=>render(filter.value);
 render('all');
}
