import {compass} from './compass.js';
import {t,english,lang} from './language.js';
import {profile} from './profile.js';
import {listCourses,loadCourse} from './courses.js';
import {names} from './ru.js';
import {tourLink,showGuide} from './guides.js';
import {timeStats} from './timer.js';
import {icon} from '../vendor/rail.js';
import {getProgress,getSettings,saveSettings} from './store.js';
import {Chessground} from '../vendor/chessground.min.js';
import {themes,applyTheme,pieceUrl,BOARDS} from './theme.js';
import {Chess} from '../vendor/chess.js';
import {study} from './study.js';
import {personal} from './personal.js';

applyTheme(getSettings());
const query=new URLSearchParams(location.search);
const courses=listCourses();
const current=courses.find(c=>c.id===(query.get('course')||profile.getItem('tempo:last'))) || courses.find(c=>c.id==='italian');
const title=c=>english?c.title:names[c.id]||c.title;
const lesson='train.html?course='+encodeURIComponent(current.id);
const action=id=>lesson+'&tool='+id;
const tree=current.section==='personal'?'tree.html?course=italian':'tree.html?course='+encodeURIComponent(current.id);
const desk=document.querySelector('#desk');
const route=location.pathname.split('/').pop();
const destinations={
 home:[t('Главная','Home'),'./'],
 open:[t('Дебюты','Openings'),'library.html'],
 tactics:[t('Тактика','Tactics'),'tactics.html'],
 play:[t('Игра','Play')],
 analysis:[t('Разбор','Analysis')],
 games:[t('Мои партии','My games'),action('games')],
 progress:[t('Прогресс','Progress')],
 help:[t('Справка','Help & guides')],
 settings:[t('Настройки','Settings')],
 me:[t('Профиль','Me')]
};
const page=desk?query.get('page')||'home':route==='train.html'&&query.get('tool')==='games'?'games':({'blindfold.html':'play','tactics.html':'tactics'})[route]||'open';
const url=id=>destinations[id][1]||'index.html?page='+id;
function add(parent,tag,text,cls){
 const el=document.createElement(tag);
 if(text)el.textContent=text;
 if(cls)el.className=cls;
 parent.append(el);
 return el;
}
function link(parent,label,href,cls='path-link'){
 const el=add(parent,'a',label,cls);
 el.href=href;
 return el;
}
const rail=add(document.body,'nav',null,'tempo-rail');
rail.ariaLabel=t('Разделы','Main navigation');
const logo=link(rail,t('Темп','Tempo'),'./','wordmark');
const horse=new Image();
horse.alt='';
horse.src=pieceUrl('cburnett','w','N');
logo.prepend(horse);
for(const [key,[label]] of Object.entries(destinations)){
 const a=link(rail,label,url(key),'rail-'+key);
 a.prepend(icon(key));
 if(key===page)a.setAttribute('aria-current','page');
}
compass([logo,rail.querySelector('.rail-home'),document.querySelector('#home-link')],[
 [t('Урок','Lesson'),lesson],[t('Дерево','Tree'),tree],
 [t('Тактика','Tactics'),url('tactics')],[t('Разбор','Analysis'),url('analysis')],
 [t('Партии','Games'),url('games')],[t('Прогресс','Progress'),url('progress')]
]);
const brand=document.querySelector('.site-head .brand');
if(brand)brand.href='./';
if(route==='train.html'){
 document.querySelector('#guide-link').textContent=t('Помощь','Help');
 document.querySelector('#home-link').ariaLabel=t('Главная','Home');
}
if(desk)render();
if(desk&&page==='me'){
 const share=add(desk,'button',t('Поделиться сайтом','Share website'),'primary-link');
 const status=add(desk,'output');
 share.onclick=async()=>{
  const url=new URL('./',location.href).href;
  try{
   if(navigator.share)return await navigator.share({title:'Tempo',url});
   await navigator.clipboard.writeText(url);
   status.textContent=t('Ссылка скопирована','Link copied');
  }catch(error){if(error.name!=='AbortError')status.textContent=url}
 };
}
if(query.has('guide')){
 if(route==='train.html')await import('./app.js');
 if(route==='tree.html')await import('./tree.js');
 if(route==='tactics.html')await import('./tactics.js');
 showGuide(query.get('guide'));
}

function render(){
 const header=desk.querySelector('header');
 const search=add(header,'input');
 search.type='search';
 search.placeholder=t('Найти курс или инструмент','Find a course or tool');
 search.ariaLabel=search.placeholder;
 header.prepend(search);
 const results=add(desk,'section',null,'matches');
 results.hidden=true;
 const content=add(desk,'div');
 const sections={
  play:[['blind','board','arena'],['mixed','end','spot']],
  analysis:[['visual','board','tree','rates'],['games','end','import']],
  settings:[['options','account','keys','explorer','clock','manual'],['help','tour']],
  me:[['progress','games','analysis'],['account','settings','help']],
  help:[['tour','lesson','plan','tree','ideas','import','library','resize','export','lines'],['review','modes','practice','drill','time','puzzles','mixed','patterns','repertoire','wood','spot','end'],['blind','voice','arena','board','engine','rates','games','profiles','findings'],['progress','options','keys','account','navigation','daily','share','controls','manage','explorer','clock']]
 };
 const items={
  settings:[destinations.settings[0],url("settings")],analysis:[destinations.analysis[0],url("analysis")],
  manual:[t('Правила тренировки','Training reference'),action('go-help')],
  explorer:['Lichess Explorer',action('explorer')],
  clock:[t('Время занятий','Study time'),action('time-pill')],
  export:[t('Экспорт PGN','Export PGN'),tree],
  lines:[t('Выбор варианта','Choose a line'),lesson+'&line=1'],
  voice:[t('Голосовые команды','Voice commands'),'blindfold.html'],
  engine:[t('Игра со Stockfish','Play Stockfish'),action('study')],
  profiles:[t('Профили Lichess и Chess.com','Lichess and Chess.com profiles'),action('games')],
  findings:[t('Задачи из партий','Turn games into puzzles'),action('games')],
  share:[t('Поделиться позицией','Share a position'),action('btn-settings')],
  controls:[t('Предходы и вибрация','Premoves and haptics'),action('btn-settings')],
  manage:[t('Управление прогрессом','Manage progress'),action('btn-settings')],
  navigation:[t('Навигация по кругу','Hold and slide'),'./',t('Удерживайте коня или «Главная».','Hold the knight or Home to switch tasks.')],
  daily:[t('Цель на день','Daily goal'),'./'],
  library:[t('Фильтры курсов','Course filters'),'library.html'],
  resize:[t('Размер доски','Resize board'),lesson+'&line=1'],
  patterns:[t('Мотивы','Pattern lessons'),'tactics.html#patterns'],
  repertoire:[t('Задачи по дебюту','Opening puzzles'),'tactics.html#drill-course'],
  practice:[t('По памяти','Recall'),action('mode-pick')],
  drill:[t('Закрепление','Drill'),action('mode-pick')],
  time:[t('Спринт','Sprint'),action('mode-pick')],
  puzzles:[t('Задачи курса','Course puzzles'),action('mode-pick')],
  lesson:[t('Урок','Lesson'),lesson,t('Повторяйте ходы на доске. Стрелка подскажет ход.','Play the indicated move. Use Hint to see the arrow again.')],
  tour:[t('Первые ходы','First moves'),'index.html?page=tour',t('Попробуйте три хода без записи результата.','Try three moves without affecting your progress.')],
  plan:[t('План тренировки','Training plan'),action('plan'),t('Выберите число вариантов и порядок. Частота начала не равна частоте всей линии.','Pick a line count and order. Prefix counts cover only the moves shown.')],
  visual:[t('Карта дебютов','Opening map'),'visual.html',t('Доска, граф вариантов и анализ Stockfish.','Board, variation graph and Stockfish analysis.')],
  tree:[t('Дерево дебюта','Opening tree'),tree,t('Выберите ветку или сыграйте свой ход. Новую ветку можно сохранить и выгрузить в PGN.','Follow a branch or play your own move. Save new branches and export PGN.')],
  ideas:[t('План игры','Game plan'),action('story'),t('Изучите цель дебюта перед тренировкой.','Read the main ideas before playing the line.')],
  import:[t('Импорт PGN','Import PGN'),'library.html#import',t('Вставьте запись партии и выберите сторону.','Paste a game and select your side to create a course.')],
  review:[t('Повторить позиции','Review positions'),lesson+'&mode=review',t('Сыграйте ход по памяти. Если очередь пуста, посмотрите расписание.','Recall the move. An empty queue opens the schedule.')],
  modes:[t('Режимы урока','Lesson modes'),action('mode-pick'),t('Изучите вариант, затем повторите без подсказок или на время.','Learn a line, then try recall, drills, puzzles or timed play.')],
  mixed:[t('Смешанная тактика','Daily tactics'),'tactics.html',t('Начните смешанное занятие или выберите задачи по дебюту.','Start a mixed session or pick puzzles from an opening.')],
  wood:[t('Дятел','Woodpecker'),'tactics.html#wood',t('Создайте набор и решайте его быстрее с каждым кругом.','Build a set and repeat it faster each cycle.')],
  spot:[t('Узнать мотив','Spot the pattern'),'tactics.html#spot',t('Назовите мотив за восемь секунд.','Identify the motif in eight seconds.')],
  end:[t('Эндшпили','Endgames'),'tactics.html?practice=endgames',t('Выберите тип окончания или отработайте выигрыш и ничью с Syzygy.','Choose an endgame type or practise wins and draws with Syzygy.')],
  blind:[t('Вслепую','Blindfold'),'blindfold.html',t('Выберите соперника. Вводите ходы текстом или голосом.','Choose an opponent. Type or speak your moves.')],
  arena:[t('Экзамен','Exam'),lesson+'&mode=arena',t('Изучите два варианта и сыграйте случайную линию без подсказок.','Learn two lines, then play a random line without hints.')],
  board:[t('Доска анализа','Analysis board'),action('study'),t('Пробуйте продолжения и включите Stockfish для ответа.','Explore continuations and let Stockfish reply.')],
  rates:[t('Частоты Lichess','Lichess Explorer'),action('study'),t('Включите частоты и выберите рейтинг.','Turn on frequencies and choose a rating range.')],
  games:[destinations.games[0],url('games'),t('Загрузите партии Lichess или Chess.com и найдите отклонения от курса.','Load Lichess or Chess.com games to find departures from your course.')],
  progress:[destinations.progress[0],url('progress'),t('Сравните точность и откройте курс с повторениями.','Compare accuracy and open a course with due positions.')],
  options:[t('Доска и подсказки','Board and coaching'),action('btn-settings'),t('Выберите фигуры, цвет доски и частоту подсказок.','Choose pieces, board colour and when the coach explains.')],
  account:[t('Аккаунт и синхронизация','Account and sync'),action('cloud'),t('Войдите на обоих устройствах с одним адресом.','Sign in with the same address on both devices.')],
  keys:[t('Горячие клавиши','Keyboard shortcuts'),action('keys'),t('Посмотрите команды навигации по уроку.','Check the keys for navigating a lesson.')],
  help:[destinations.help[0],url('help')]
 };
 function row(parent,id,detail=true){
  const [name,href,desc]=items[id];
  const guide=detail&&(page==='help'||parent===results)&&tourLink(id,href);
  const group=guide?add(parent,'div',null,'guided-row'):parent;
  const a=link(group,name,href);
  if(guide)link(group,t('Показать','Show me'),guide,'show-tour');
  if(detail&&desc)add(a,'small',desc);
 }
 search.oninput=()=>{
  const q=search.value.trim().toLowerCase();
  results.hidden=!q;
  content.hidden=!!q;
  results.replaceChildren();
  if(!q)return;
  for(const [id,[name,,desc]] of Object.entries(items))if((name+' '+(desc||'')).toLowerCase().includes(q))row(results,id);
  for(const c of courses)if((title(c)+' '+c.title).toLowerCase().includes(q))link(results,title(c),'train.html?course='+encodeURIComponent(c.id));
  if(!results.children.length)add(results,'p',t('Совпадений нет','No matches'));
 };
 search.onkeydown=e=>{if(e.key==='Enter')results.querySelector('a')?.click()};
 document.addEventListener('keydown',e=>{
   if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search.focus()}
 });
 const heading=page==='home'?t('Сегодня','Today’s practice'):destinations[page]?.[0]||items.tour[0];
 document.title=heading+' · Tempo';
 add(content,'h1',heading);
 if(page==='settings'||page==='home'){
  const label=add(content,'label',t('Тема интерфейса','Interface theme'),'goal');
  const select=add(label,'select');
  select.name='interfaceTheme';
  for(const name of themes)select.add(new Option(name,name.toLowerCase()));
  select.value=document.documentElement.dataset.ui;
  select.onchange=()=>{
   const settings={...getSettings(),interfaceTheme:select.value};
   saveSettings(settings);
   applyTheme(settings);
  };
 }
 if(page==='progress'){
  personal(content);
  link(content,t('Позиции курса','Course positions')+' · '+title(current),action('progress'));
 }else if(page==='tour')tour(content);
 else if(Object.hasOwn(sections,page)){
  const labels=page==='help'?[t('Дебюты','Openings'),t('Тренировка','Practice'),t('Игра и разбор','Play and analysis'),t('Профиль','Profile')]:[];
  sections[page].forEach((ids,i)=>{
   const group=add(content,'section',null,'directory');
   if(labels[i])add(group,'h2',labels[i]);
   ids.forEach(id=>row(group,id));
  });
 }else{
  const goal=add(content,'div',null,'goal');
  const today=Math.floor(timeStats().today/60);
  const summary=add(goal,'span');
  const time=add(goal,'select');
  time.ariaLabel=t('Цель на день','Daily goal');
  for(const min of [5,15,30])time.add(new Option(min+t(' мин',' min'),min));
  time.value=profile.getItem('tempo.goal')||'15';
  const meter=add(goal,'progress');
  meter.ariaLabel=time.ariaLabel;
  const describe=()=>{
   meter.max=Number(time.value);
   meter.value=today;
   summary.textContent=today+t(' мин · цель',' min · goal');
  };
  describe();
  time.onchange=()=>{profile.setItem('tempo.goal',time.value);describe()};
  const grid=add(content,'div',null,'practice-grid');
  const board=add(grid,'div',null,'preview-board');
  const practice=add(grid,'section');
  add(practice,'h2',title(current));
  const count=Object.keys(getProgress(current.id).discovered).length;
  add(practice,'p',count?t('Изучено вариантов','Lines learned')+' · '+count:t('Первый урок','First lesson'));
  link(practice,profile.getItem('tempo:last')?t('Продолжить →','Resume lesson →'):t('Начать урок →','Start lesson →'),lesson,'primary-link');
  add(practice,'h3',t('Далее','Up next'));
  for(const id of ['review','mixed','end'])row(practice,id,false);
  const side=add(grid,'section');
  add(side,'h3',t('Быстрый доступ','Quick access'));
  const analyze=add(side,'button',items.board[0],'path-link');
  analyze.disabled=true;
  const stats=add(side,'button',t('Моя статистика','My statistics'),'path-link');
  for(const id of ['visual','games','blind'])row(side,id,false);
  const tools=add(content,'div',null,'home-tools');
  tools.hidden=true;
  function collapse(){
   tools.querySelector('dialog[open]')?.close();
   tools.replaceChildren();
   tools.hidden=true;
   for(const button of [stats,analyze])button.setAttribute('aria-expanded','false');
  }
  function toggle(button,renderTool){
   const active=button.getAttribute('aria-expanded')==='true';
   collapse();
   if(active)return;
   button.setAttribute('aria-expanded','true');
   tools.hidden=false;
   renderTool();
   tools.scrollIntoView({block:'nearest'});
  }
  stats.onclick=()=>toggle(stats,()=>{
   add(tools,'button',t('Закрыть','Close'),'close-stats').onclick=()=>{collapse();stats.focus()};
   personal(tools);
  });
  collapse();
  const report=add(content,'section',null,'game-report');
  import('./game-report.js').then(({gameReport})=>gameReport(report,(fen,color,source)=>{
   collapse();
   toggle(analyze,()=>study(fen,color,tools,()=>{collapse();source.focus()}));
  }));
  if(!count){
   const intro=link(practice,t('Как играть?','Take a tour'),items.tour[1],'intro-link');
   practice.querySelector('.primary-link').after(intro);
  }
  else row(side,'tour',false);
  Promise.all([loadCourse(current.id),import('./plan.js'),import('./memory.js')]).then(([c,{makePlan},{memory}])=>{
   const progress=getProgress(current.id);
   const plan=makePlan(c,progress);
   const order=plan.popular?plan.ids:[...plan.ids].sort((a,b)=>a-b);
   const next=order.find(i=>!Object.hasOwn(progress.discovered,i));
   const id=next??order[0];
   const line=c.lines[id];
   const game=new Chess(line.moves.startFen||line.fen);
   for(const m of line.moves.slice(0,5))game.move(m);
   const color=line.color||c.color;
   draw(board,game,color==='black');
   analyze.disabled=false;
   analyze.onclick=()=>toggle(analyze,()=>study(game.fen(),color,tools,()=>{
    collapse();
    analyze.focus();
   }));
   const learned=plan.ids.filter(i=>Object.hasOwn(progress.discovered,i)).length;
   const coverage=add(practice,'div',null,'coverage');
   practice.querySelector('p').after(coverage);
   add(coverage,'small',t('Изучено по плану','Plan coverage')+' · '+learned+' / '+plan.ids.length);
   const bar=add(coverage,'progress');
   bar.max=plan.ids.length||1;
   bar.value=learned;
   bar.ariaLabel=coverage.textContent;
   const notation=add(practice,'div',game.pgn().split('\n').at(-1).replace(/\s*\*$/, ''),'book-moves');
   practice.querySelector('h2').after(notation);
   const counts=plan.scores[id].counts;
   if(counts.length){
    const charts=add(content,'div',null,'course-charts');
    const chart=add(charts,'section',null,'frequency-chart');
    add(chart,'h3',t('Как часто встречается начало','Opening frequency'));
    add(chart,'p',line.moves.slice(0,plan.start-1).join(' ')+' · '+(plan.source==='twic'?'TWIC':'Lichess')+' · '+plan.games.toLocaleString(lang)+t(' партий',' games'));
    const options=add(chart,'div',null,'chart-mode');
    const modes=[t('Число партий','Games'),t('Доля от предыдущего хода','Share of previous move')];
    const rows=add(chart,'div',null,'chart-rows');
    const note=add(chart,'small');
    const percent=new Intl.NumberFormat(lang,{style:'percent',maximumFractionDigits:1});
    const switches=modes.map((label,index)=>{
     const button=add(options,'button',label);
     button.onclick=()=>renderChart(index);
     return button;
    });
    function renderChart(relative){
     switches.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===relative)));
     rows.replaceChildren();
     for(const [i,n] of counts.entries()){
      const row=add(rows,'div');
      const ply=plan.start+i;
      const ratio=n/(relative&&i?counts[i-1]:counts[0]);
      add(row,'span',Math.ceil(ply/2)+(ply%2?'. ':'… ')+line.moves[ply-1]);
      const track=add(row,'i');
      add(track,'b').style.width=100*ratio+'%';
      add(row,'span',relative?percent.format(ratio):n.toLocaleString(lang));
      if(ply===game.history().length)row.className='shown-ply';
     }
     note.textContent=relative?t('Первая строка — 100%. Далее показана доля партий, в которых после предыдущего хода сыграли указанный ход.','The first row is 100%. Each next row shows the share of the preceding games that continued with this move.'):t('Число партий с той же последовательностью ходов. Длина полосы дана относительно первой строки.','Games matching the sequence through each move. Bars are relative to the first row.');
     if(rows.querySelector('.shown-ply'))note.textContent+=t(' Янтарным выделена позиция на доске.',' Amber marks the position on the board.');
    }
    renderChart(0);
    // A transposition may have a different sample. Match the entire SAN prefix.
    const depth=game.history().length;
    const base=counts[depth-plan.start];
    if(base){
     const replies=new Map();
     const prefix=line.moves.slice(0,depth).join(' ');
     for(const index of plan.ids){
      const moves=c.lines[index].moves;
      const n=plan.scores[index].counts[depth+1-plan.start];
      if(n&&moves.slice(0,depth).join(' ')===prefix)replies.set(moves[depth],n);
     }
     if(replies.size){
      const side=add(charts,'section',null,'frequency-chart replies');
      add(side,'h3',t('Ответы из плана','Replies in your plan'));
      add(side,'p',t('После ','After ')+line.moves[depth-1]+' · '+base.toLocaleString(lang)+t(' партий',' games'));
      const list=add(side,'div',null,'chart-rows');
      for(const [move,n] of [...replies].sort((a,b)=>b[1]-a[1])){
       const row=add(list,'div');
       add(row,'span',move);
       const track=add(row,'i');
       add(track,'b').style.width=100*n/base+'%';
       add(row,'span',percent.format(n/base));
      }
      add(side,'small',t('Доля всех партий с этим началом. Ходы вне плана не показаны.','Share of all games with this opening sequence. Moves outside your plan are omitted.'));
     }
    }
   }
   const review=practice.querySelector('.path-link');
   if(c.section==='personal')review.remove();
   else{
    const due=memory(c).pending(plan.ids).length;
    if(due)review.textContent+=' · '+due;
    else{
     review.textContent=items.tree[0];
     review.href=tree;
    }
   }
  }).catch(()=>link(board,t('Выбрать курс','Choose course'),'library.html'));
 }
}

function draw(board,game,reverse=false){
 const settings=getSettings();
 const squares=game.board().flat();
 if(reverse)squares.reverse();
 board.replaceChildren();
 squares.forEach((piece,i)=>{
  const cell=add(board,'span');
  cell.style.backgroundColor=(BOARDS[settings.board]||BOARDS.default)[(Math.floor(i/8)+i)%2];
  if(piece){
   const img=new Image();
   img.alt='';
   img.src=pieceUrl(settings.pieces,piece.color,piece.type.toUpperCase());
   cell.append(img);
  }
 });
}

function tour(parent){
 const game=new Chess();
 const moves=[['e2','e4','e5'],['g1','f3','Nc6'],['f1','c4']];
 const grid=add(parent,'div',null,'tutorial');
 const board=add(grid,'div',null,'tour-board');
 const panel=add(grid,'section');
 panel.setAttribute('aria-live','polite');
 applyTheme(getSettings());
 let step=0;
 const ground=Chessground(board,{
  animation:{enabled:true,duration:180},premovable:{enabled:false},
  movable:{free:false,events:{after:play}},
  draggable:{enabled:true,showGhost:true},selectable:{enabled:true}
 });
 function update(wrong=false){
  panel.replaceChildren();
  const dests=new Map();
  if(step<moves.length)for(const m of game.moves({verbose:true})){
   if(!dests.has(m.from))dests.set(m.from,[]);
   dests.get(m.from).push(m.to);
  }
  ground.set({fen:game.fen(),turnColor:'white',movable:{color:'white',dests}});
  add(panel,'p',t('Пример без записи прогресса','Practice example · No progress saved'));
  if(step===moves.length){
   ground.setAutoShapes([]);
   add(panel,'h2',t('Итальянская партия','Italian Game'));
   add(panel,'p',t('Слон на c4 атакует слабое поле f7.','Your bishop on c4 attacks the weak f7 square.'));
   link(panel,t('Перейти к уроку','Start lesson'),'train.html?course=italian','primary-link').focus({preventScroll:true});
   return;
  }
  const [from,to]=moves[step];
  ground.setAutoShapes([{orig:from,dest:to,brush:'yellow'}]);
  add(panel,'h2',(step+1)+' / 3 · '+from+' → '+to);
  add(panel,'p',wrong?t('Попробуйте ход по стрелке.','Try the move shown by the arrow.'):t('Перетащите фигуру или нажмите на два поля.','Drag the piece or tap both squares.'));
  const key=add(panel,'button',t('Сыграть','Play')+' '+from+' → '+to);
  key.onclick=()=>play(from,to);
  link(panel,t('Выйти из примера','Skip tour'),'./');
 }
 function play(from,to){
  const [a,b,reply]=moves[step];
  if(from!==a||to!==b)return update(true);
  game.move({from,to});
  if(reply)game.move(reply);
  step++;
  update();
 }
 update();
}
