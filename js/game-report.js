import {automatic} from './auto-review.js';
import {trendPanel} from './trends.js';
import {accuracyText,weightedMoves} from './accuracy.js';
import {depth,depthPicker,levels,breakdown} from './review-settings.js';
import {phases,timeline} from './phases.js';
import {openingLab} from './opening-lab.js';
import {Chess} from '../vendor/chess.js';
import {t,lang} from './language.js';
import {importLimit,importGames,linked,saveChecks,playerName,retryMessage,syncSample} from './leaks.js';
import {evaluateMoves,parseGames} from './game-review.js';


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
const histories=new WeakMap();
function historyOf(g){
 if(!histories.has(g)){
  const board=new Chess();
  const moves=(g.notation||g.start).map(san=>board.move(san));
  histories.set(g,moves);
  g.phases??=timeline(moves);
 }
 return histories.get(g);
}
function own(g,index){return index%2===(g.color==='white'?0:1)}
function positionKey(m,phase){
 return phase+' '+m.before.split(' ').slice(0,4).join(' ')+' '+m.san;
}
function mistakes(parent,games,signal,openStudy,persist,lab,train,auto,update){
 add(parent,'h3',t('Точность и ошибки по стадиям','Accuracy and mistakes by phase'));
 const scope=lab?add(parent,'select',null,'review-scope'):null;
 if(scope){
  scope.ariaLabel=t('Какие партии проверить','Games to review');
  scope.add(new Option(t('Все партии в выборке','All selected games'),'group'));
  scope.add(new Option(t('Партия на доске','Game on the board'),'game'));
 }
 const picker=depthPicker(parent,()=>{auto.pause();auto.schedule();update();lab?.busy(false);show()});
 const tabs=add(parent,'div',null,'phase-tabs');
 const counts=add(parent,'p',null,'review-counts');
 const severity=add(parent,'select',null,'review-severity');
 severity.ariaLabel=t('Тип потери','Error type');
 severity.add(new Option(t('Все типы','All types'),'0'));
 levels.slice(1).forEach((name,index)=>severity.add(new Option(name,index+1)));
 severity.onchange=show;
 const stats=add(parent,'small');
 const caption=add(parent,'p');
 caption.setAttribute('role','status');
 const button=add(parent,'button',t('Проверить ходы','Check moves'),'check-moves');
 const list=add(parent,'section',null,'phase-errors');
 const info=add(parent,'details');
 add(info,'summary',t('Как считаются ошибки','How mistakes are counted'));
 add(info,'small',t('Точность по модели Lichess. Сравниваем ваш ход с лучшим на выбранной глубине. Потеря шансов на победу от 5, 10 и 15 процентных пунктов означает неточность, ошибку и зевок соответственно. При смене глубины нужен новый расчёт. Считаем только ваши проверенные ходы. Дебют заканчивается после 10-го хода или размена ферзей. Эндшпиль начинается, когда у обеих сторон вместе осталось не более 26 очков фигур без пешек или до 32 без ферзей. Это приблизительная граница.','Lichess-style accuracy compares your move with the best move at the selected depth. Win probability drops of 5, 10 and 15 percentage points indicate inaccuracies, mistakes and blunders. Changing depth requires a new search. Only your checked moves count. Opening ends after move 10 or when both queens are gone. Endgame starts at 26 points of combined non-pawn material, or 32 without queens. This is an approximation.'));
 if(games.some(g=>!g.notation))add(parent,'small',t('У части партий сохранено только начало. Обновите профиль для полного разбора.','Some games only have opening moves. Refresh your profile for complete games.'));
 let phase=-1,runner;
 const selected=()=>scope?.value==='game'?[lab.active()]:games;
 const buttons=[t('Все стадии','All phases'),...phases].map((name,i)=>{
  const tab=add(tabs,'button',name);
  add(tab,'strong');
  add(tab,'small');
  tab.onclick=()=>{phase=i-1;show()};
  return tab;
 });
 function show(){
  const totals=buttons.map(()=>({checked:0,total:0,bad:0,rows:[]}));
  const errors=new Map();
  for(const g of selected()){
   const rows=weightedMoves(g.marks,+picker.value);
   if(!g.phases)historyOf(g);
   for(let i=g.color==='white'?0:1;i<g.phases.length;i+=2){
    const stage=Number(g.phases[i]);
    const suggested=rows[i]&&g.checks[i];
    for(const total of [totals[0],totals[stage+1]]){
     total.total++;
     if(rows[i]){total.checked++;total.rows.push(rows[i])}
     if(suggested)total.bad++;
    }
    if(!suggested||(phase>=0&&phase!==stage)||(+severity.value&&rows[i].level!==+severity.value))continue;
    const m=historyOf(g)[i];
    const key=positionKey(m,stage);
    if(!errors.has(key))errors.set(key,{m,level:rows[i].level,color:g.color,suggested,count:0,name:opening(g),stage,game:g});
    errors.get(key).count++;
   }
  }
  buttons.forEach((tab,i)=>{
   const {checked}=totals[i];
   tab.setAttribute('aria-pressed',String(i===phase+1));
   tab.disabled=!!runner;
   tab.querySelector('strong').textContent=accuracyText(totals[i].rows);
   tab.querySelector('small').textContent=t('Проверено ','Checked ')+checked+' / '+totals[i].total;
  });
  picker.disabled=!!runner;
  counts.textContent=t('Точность','Accuracy')+' · '+accuracyText(totals[phase+1].rows)+' · '+breakdown(totals[phase+1].rows);
  if(scope)scope.disabled=!!runner;
  const {checked,total,bad}=totals[phase+1];
  stats.textContent=t('Проверено','Checked')+' '+checked+' / '+total;
  if(!runner)caption.textContent=!total?t('В этой стадии нет ваших ходов.','No moves from this phase.'):checked===total&&!bad?t('Неточностей и ошибок нет.','No inaccuracies or mistakes.'):'';
  button.hidden=!runner&&checked===total;
  button.textContent=runner?t('Остановить','Stop'):checked?t('Продолжить анализ','Continue analysis'):t('Проверить ходы','Check moves');
  list.replaceChildren();
  lab?.mark();
  const ordered=[...errors.values()].sort((a,b)=>b.count-a.count);
  severity.hidden=!bad;
  if(!ordered.length){
   if(bad&&!runner)caption.textContent=t('В этой категории нет позиций.','No positions in this category.');
   return;
  }
  const practise=add(list,'button',t('Тренировать ошибки','Practise mistakes')+' · '+ordered.length,'train-errors');
  practise.onclick=()=>train(ordered);
  if(!lab&&phase===-1&&!+severity.value&&!runner){
   const weak=totals.slice(1).map(({checked,bad},stage)=>({checked,bad,stage}))
    .filter(x=>x.checked>=10&&x.bad).sort((a,b)=>b.bad/b.checked-a.bad/a.checked)[0];
   if(weak){
    const tasks=ordered.filter(x=>x.stage===weak.stage).sort((a,b)=>b.level-a.level||b.count-a.count).slice(0,5);
    add(list,'small',t('Чаще всего теряете точность','Highest error rate')+' · '+phases[weak.stage]+' · '+weak.bad+' / '+weak.checked);
    add(list,'button',t('Тренировка дня','Daily practice')+' · '+tasks.length,'daily-review').onclick=()=>train(tasks);
   }
  }
  for(const item of ordered.slice(0,lab?ordered.length:6)){
   const {m,count,color,suggested,name,stage}=item;
   const row=add(list,'button',levels[item.level]+' · '+phases[stage]+' · '+name,'error-move');
   add(row,'small',sides[color]+' · '+m.before.split(' ')[5]+(color==='white'?'. ':'… ')+m.san+' → '+suggested+' · ×'+count);
   row.onclick=()=>openStudy(m.before,color,row);
   if(lab)add(list,'button',t('Тренировать позицию','Practise position'),'train-one').onclick=()=>train([item]);
  }
 }
 async function analyze(fullGame){
  if(runner){runner.abort();return}
  auto.busy(true);
  runner=new AbortController();
  const stop=()=>runner.abort();
  signal.addEventListener('abort',stop,{once:true});
  show();
  lab?.busy(true);
  let failed=false;
  try{
   const unique=new Map();
   for(const [num,g] of selected().entries()){
    if(num%4===0){
     caption.textContent=t('Подготовка партий…','Preparing games…');
     await new Promise(resolve=>setTimeout(resolve,0));
     runner.signal.throwIfAborted();
    }
    for(const [index,m] of historyOf(g).entries()){
     const stage=Number(g.phases[index]);
     if(phase>=0&&stage!==phase)continue;
     if(!fullGame&&!own(g,index))continue;
     if(g.marks[index]?.[0]===+picker.value&&typeof g.checks[index]==='string'&&(!fullGame||Number.isFinite(g.scores[index])))continue;
     const key=fullGame?index:positionKey(m,stage);
     if(!unique.has(key))unique.set(key,{m,refs:[]});
     unique.get(key).refs.push({g,index});
    }
   }
   const queue=[...unique.values()].sort((a,b)=>b.refs.length-a.refs.length);
   for(let offset=0;offset<queue.length;offset+=15){
    const batch=queue.slice(offset,offset+15);
    const scores=[],marks=[];
    const found=await evaluateMoves(batch.map(x=>x.m),runner.signal,n=>{
     lab?.progress(offset+n,queue.length);
     caption.textContent=t('Анализ','Analyzing')+' · '+(offset+n)+' / '+queue.length;
    },(i,score,mark)=>{scores[i]=score;marks[i]=mark},+picker.value);
    runner.signal.throwIfAborted();
    for(const [i,item] of batch.entries()){
     const suggestion=found.find(x=>x.m===item.m)?.suggested||'';
     for(const {g,index} of item.refs){
      g.checks[index]=suggestion;
      g.scores[index]=scores[i];
      g.marks[index]=marks[i];
     }
    }
    persist();
    show();
   }
  }catch{failed=!runner.signal.aborted}
  finally{
   signal.removeEventListener('abort',stop);
   runner=null;
   auto.busy(false);
   if(!signal.aborted){
    lab?.busy(false);
    show();
    if(failed)caption.textContent=t('Не удалось завершить анализ. Повторите попытку.','Analysis failed. Try again.');
   }
  }
 }
 if(lab){
  scope.onchange=show;
  lab.onSelect(()=>{if(!runner&&scope.value==='game')show()});
  lab.onAnalyze(()=>{if(!runner){scope.value='game';phase=-1}analyze(true)});
 }
 button.onclick=()=>analyze(false);
 show();
}

export function gameReport(root,openStudy){
 const head=add(root,'div',null,'report-head');
 add(head,'h2',t('Мои партии','My games'));
 const filter=add(head,'select');
 filter.ariaLabel=t('Источник партий','Game source');
 const settings=add(root,'details');
 add(settings,'summary',t('Профили и обновление','Profiles and refresh'));
 add(settings,'p',t('На этом устройстве сохраняются ник, соперники, даты, результаты и ходы. Задайте число партий за каждый цвет. Старые партии сохраняются.','This device stores your username, opponents, dates, results and moves. Choose the number per color. Older games are kept.'));
 const fields=add(settings,'div',null,'profile-fields');
 const status=add(settings,'p');
 status.setAttribute('role','status');
 const auto=automatic(root,providers,()=>render(filter.value));
 add(settings,'p',t('После загрузки включите автоанализ отдельно для каждой площадки. Пока главная открыта, раз в 15 минут проверяем новые партии. Сначала разбираем последние завершённые игры. При ручном разборе и в скрытой вкладке очередь приостанавливается.','After importing, enable auto-review per site. While Home is open we check every 15 minutes, analyzing recent finished games first. Manual review and hidden tabs pause the queue.'));
 const prep=add(root,'details',null,'opponent-prep');
 add(prep,'summary',t('Подготовка к сопернику','Opponent preparation'));
 add(prep,'p',t('Только до начала игры. Показываем завершённые публичные партии отдельно от вашего профиля.','Before play only. Completed public games stay separate from your profile.'));
 const form=add(prep,'form');
 const service=add(form,'select');
 service.ariaLabel=t('Площадка соперника','Opponent site');
 for(const [site,title] of Object.entries(providers))service.add(new Option(title,site));
 const opponent=add(form,'input');
 opponent.required=true;
 opponent.placeholder=opponent.ariaLabel=t('Ник соперника','Opponent username');
 const prepCount=importLimit(form);
 const go=add(form,'button',t('Посмотреть дебюты','Explore openings'));
 const results=add(prep,'div');
 results.setAttribute('role','status');
 form.onsubmit=async e=>{
  e.preventDefault();
  const user=playerName(opponent.value),site=service.value;
  if(!/^[a-zA-Z0-9_-]{1,50}$/.test(user)){results.textContent=t('Проверьте ник','Check username');return}
  auto.busy(true);
  go.disabled=service.disabled=opponent.disabled=true;
  results.textContent=t('Загружаем партии…','Fetching games…');
  try{
   const archives={};
   const groups=[];
   for(const [color,label] of Object.entries(sides)){
    const games=await importGames(site,user,color,archives,prepCount.valueAsNumber);
    const families=new Map();
    for(const game of games){
     const name=opening(game);
     if(!families.has(name))families.set(name,[]);
     families.get(name).push(game);
    }
    groups.push({label,count:games.length,lines:[...families].sort((a,b)=>b[1].length-a[1].length).slice(0,5)});
   }
   results.replaceChildren();
   for(const {label,count,lines} of groups){
    add(results,'h3',user+' · '+label+' · '+count);
    for(const [name,list] of lines){
     const losses=list.filter(g=>g.outcome==='loss').length;
     add(results,'p',name+' · '+list.length+' / '+count+' · '+t('Поражения','Losses')+' '+losses);
     add(results,'small',list[0].start.slice(0,8).join(' '));
    }
   }
  }catch{results.textContent=retryMessage(site)||t('Не удалось получить партии','Could not fetch games')}
  finally{go.disabled=service.disabled=opponent.disabled=false;auto.busy(false)}
 };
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
     game.scores??=[];
     game.marks??=[];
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
  for(const [site,account] of snapshots){
   if(filter.value!=='all'&&filter.value!==site)continue;
   const scores=account.scores||{};
   const history=account.history||[];
   const names={bullet:t('Пуля','Bullet'),blitz:t('Блиц','Blitz'),rapid:t('Рапид','Rapid')};
   const ratings=Object.keys(names).filter(k=>Number.isFinite(scores[k])).map(k=>{
    const change=scores[k]-history.at(-2)?.scores?.[k];
    return names[k]+' '+scores[k]+(change?' ('+(change>0?'+':'')+change+')':'');
   });
   if(ratings.length)add(body,'p',providers[site]+' · '+ratings.join(' · '));
  }
  const update=trendPanel(body,[...snapshots].filter(([site])=>filter.value==='all'||filter.value===site).map(([,account])=>account));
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
   update();
  };
  const index=add(openings,'div',null,'opening-list');
  function choose(key,group,row,side='all'){
   if(row)auto.pause();else if(!detail.hidden)auto.schedule();
   controller.abort();
   controller=new AbortController();
   detail.replaceChildren();
   analysis.replaceChildren();
   for(const el of index.children)el.setAttribute('aria-expanded',String(el===row));
   detail.hidden=!row;
   if(!row){
    let practice;
    mistakes(analysis,data,controller.signal,openStudy,persist,null,queue=>{
     if(!practice){
      detail.hidden=false;
      add(detail,'button',t('Закрыть','Close')).onclick=()=>choose();
      practice=openingLab(detail,[...new Set(queue.map(x=>x.game))],providers,controller.signal);
     }
     auto.pause();
     practice.train(queue);
    },auto,update);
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
   mistakes(panel,subset,controller.signal,openStudy,persist,lab,lab.train,auto,update);
   const jump=add(analysis,'button',t('К ошибкам по стадиям ↓','Review by phase ↓'));
   jump.onclick=()=>panel.scrollIntoView({block:'center'});
   add(analysis,'p',key+' · '+subset.length);
   detail.scrollIntoView({block:'start'});
  }
  const recent=add(body,'button',t('Разобрать последнюю партию','Review latest game'),'train-errors');
  grid.before(recent);
  const ordered=[...data].sort((a,b)=>[b.date,b.time].join(' ').localeCompare([a.date,a.time].join(' ')));
  recent.onclick=()=>choose(t('Партии по дате','Games by date'),ordered,recent);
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
  const amount=importLimit(form);
  const button=add(form,'button',t('Обновить','Refresh'));
  const upload=add(box,'label',t('Вместо обновления загрузить PGN','Import PGN instead of refreshing'),'report-upload');
  const file=add(upload,'input');
  auto.control(site,box);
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
   auto.busy(true);
   button.disabled=input.disabled=file.disabled=true;
   status.textContent=title+' · '+t('Загрузка партий…','Loading games…');
   try{
    const count=await syncSample(site,user,archive?await archive.text():undefined,undefined,amount.valueAsNumber,
      (color,n)=>status.textContent=title+' · '+sides[color]+' '+n+' / '+amount.value);
    input.value=user;
    render('all');
    status.textContent=title+' · '+t('Получено партий · ','Games fetched · ')+count;
   }catch(error){
    if(error.name==='QuotaExceededError'){status.textContent=t('Недостаточно места. Выберите меньше партий.','Storage full. Choose fewer games.');return}
    status.textContent=title+' · '+(retryMessage(site)||(error.message==='empty'?t('Нет подходящих партий.','No matching games.'):t('Не удалось обновить. Проверьте ник и подключение.','Refresh failed. Check username and connection.')));
   }finally{button.disabled=input.disabled=file.disabled=false;auto.busy(false);auto.reset()}
  };
 }
 filter.onchange=()=>render(filter.value);
 render('all');
 auto.reset();
}
