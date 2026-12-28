import {t} from './language.js';

// Tours point at live controls. They never play moves or submit forms.
const tours={
 explorer:[
  ['.explorer-settings select','Выберите рейтинг соперников для сравнения.','Choose the player rating range for comparison.'],
  ['.explorer-settings input[type=password]','Личный токен нужен только для сетевых частот. Не отправляйте его другим людям.','A personal token is only needed for online frequencies. Keep it private.']
 ],
 clock:[
  ['#time-sheet .tstats','Сравните время сегодня, за неделю и за месяц.','Compare time today, this week and this month.'],
  ['#time-sheet .tbar','Смотрите занятия по дням. Таймер останавливается на неактивной вкладке.','Read your activity by day. The timer pauses in a background tab.']
 ],
 export:[
  ['#views','Проверьте ветки. Новые линии нужно сохранить в своём курсе до экспорта.','Check the branches. Save new lines to your own course before exporting.'],
  ['#export','Скачайте весь курс в формате PGN. Для проверки откройте файл в шахматном редакторе.','Download the complete course as PGN and open it in a chess editor.']
 ],
 lines:[
  ['#line-pick','Откройте список по названию линии. Ищите по номеру или ходам.','Open the line title to search by moves or number.'],
  ['#plan','Не видите линию? Расширьте план и проверьте порядок вариантов.','Missing a line? Expand your plan and check the sort order.']
 ],
 voice:[
  ['#advanced-label','Настройте голос и скорость чтения. Фонетический алфавит помогает различать поля.','Set voice and speed here. NATO words make the files easier to distinguish.'],
  ['#start','Начните партию и удерживайте микрофон. Скажите «конь f3» или введите Nf3.','Start a game and hold the mic. Say “knight f3” or enter Nf3 using the keyboard.']
 ],
 engine:[
  ['.study select','Выберите силу игры. Сначала попробуйте лёгкий уровень.','Choose a strength. Try the easiest level first.'],
  ['#engine','Включите движок и сыграйте свой ход. Кнопка отмены позволяет проверить другую идею.','Enable the engine and make a move. Undo to try another idea.']
 ],
 profiles:[
  ['.leaks select','Выберите Lichess или Chess.com. Для импорта нужны только публичные партии.','Select Lichess or Chess.com. Imports use public games only.'],
  ['.leaks input[type=text]','Введите имя, отметьте сохранение профиля и нажмите обновление рейтингов. Обновления запускаются вручную.','Enter the username, remember the profile and refresh ratings. Updates are manual.']
 ],
 findings:[
  ['.leaks select','Выберите источник партий и укажите игрока.','Pick a game source and identify the player.'],
  ['.leaks #run','После анализа откройте партию, сохраните найденные ошибки и перейдите к задачам.','After analysis, open a game, save its findings and follow the practice link.']
 ],
 share:[
  ['#share-pos','В уроке выберите позицию и откройте настройки. Эта кнопка копирует ссылку на позицию.','In a lesson, navigate to a position and open settings. This button copies a position link.'],
  ['#start-over','Чтобы вернуться к первому ходу без сброса статистики, начните линию заново.','Restart the line here to return to its first move without resetting statistics.']
 ],
 controls:[
  ['[data-toggle=haptics]','Вибрация работает на поддерживаемых устройствах.','Enable vibration for supported devices.'],
  ['[data-toggle=premove]','Предход выполняется сразу после ответа. Неверный ход считается ошибкой.','Premoves execute after the reply. An incorrect premove counts as a mistake.']
 ],
 manage:[
  ['#mark-learned','Отметка изученных линий открывает режимы. Подтверждайте только для знакомого курса.','Marking lines learned unlocks modes. Confirm only for courses you know.'],
  ['#reset-course','Сброс удаляет прогресс текущего курса. Чтобы повторить линию, используйте «Заново».','Reset deletes this course’s progress. Use Start over to replay a line instead.']
 ],
 lesson:[
  ['#board-wrap','Перетащите фигуру по стрелке или нажмите на два поля.','Drag along the arrow or tap the two squares.'],
  ['#btn-hint','Подсказка показывает ход. Стрелки рядом возвращают к предыдущей позиции.','Hint shows a move. Use the arrows beside it to revisit a position.'],
  ['#line-pick','Здесь можно найти вариант по ходам или номеру.','Find a variation by move sequence or number here.']
 ],
 library:[
  ['#q','Введите название дебюта или первые ходы.','Search for an opening or its first moves.'],
  ['.search-row select','Отберите начатые или импортированные курсы либо выберите сторону.','Filter by side, in-progress courses or your imports.']
 ],
 navigation:[
  ['#desk input','Введите название инструмента. Enter открывает первый результат.','Search for a tool. Enter opens the first result.'],
  ['.rail-home','Удерживайте эту ссылку и ведите к разделу. Отпустите в центре для отмены.','Hold this link, slide to a destination and release. Release in the centre to cancel.']
 ],
 daily:[
  ['.goal select','Выберите 5, 15 или 30 минут. Цель хранится на устройстве.','Pick 5, 15 or 30 minutes. Your target stays on this device.'],
  ['.goal progress','Полоса показывает время занятий сегодня.','Compare today’s study time with your goal.']
 ],
 resize:[
  ['#board-wrap','Настройте размер отдельно для телефона и компьютера.','Phone and desktop board sizes are independent.'],
  ['.board-grip','Потяните за угол или нажмите для точной настройки. Авто вернёт исходный размер.','Drag the corner or tap for a precise value. Auto restores the default.']
 ],
 ideas:[
  ['#sandbox','Оцените позицию. Какие поля важно контролировать?','Inspect the position. Which squares matter?'],
  ['.answers','Выберите ответ и сравните его с планом курса.','Choose a reply to compare it with the course plan.']
 ],
 review:[
  ['.tool-page[data-tool=progress] p','Проверьте срок повторения. Ошибки доступны сразу.','Check when reviews are due. Mistakes are available immediately.'],
  ['.tool-page[data-tool=progress] h3','Выберите позицию из очереди и сыграйте по памяти. Если очередь пуста, продолжите урок.','Pick a queued position and recall the move. Continue the lesson if none are due.']
 ],
 modes:[
  ['.popover .mode-list','Выберите режим. Замок показывает, сколько ещё вариантов нужно изучить.','Pick a mode. Locks show how many more lines you need.'],
  ['.popover [data-mode=learn]','Начните с подсказок и завершите линию.','Start guided and finish a line to unlock recall.']
 ],
 mixed:[
  ['#stats','Посмотрите рейтинг и число повторений.','Check your rating and reviews due.'],
  ['[data-go=mixed]','Начните занятие. Определите мотив самостоятельно. Ошибки вернутся позже.','Start a mixed session. Identify the motif yourself. Missed puzzles return later.']
 ],
 patterns:[
  ['#learned-count','Отмечайте изученные мотивы.','Track the motifs you have learned.'],
  ['#patterns .tx-pat','Выберите тему, прочтите идею и решите примеры.','Pick a theme, read the idea and solve examples.']
 ],
 repertoire:[
  ['#drill-course','Выберите свой дебют.','Choose an opening from your repertoire.'],
  ['#course-start','Запустите задачи из похожих позиций.','Start solving from related positions.']
 ],
 spot:[
  ['#spot','За восемь секунд определите мотив, а не ход.','Identify the pattern in eight seconds. You do not need to move.'],
  ['#patterns','Если путаете мотивы, откройте тему и повторите примеры.','If two motifs look alike, review examples in the theme list.']
 ],
 end:[
  ['#ending-score','Счёт учитывает решения без подсказки.','Check how many endings you solved without hints.'],
  ['#ending-start','Сделайте ход и проверьте исход по Syzygy. При отсутствии связи используйте готовое решение.','Make a move and check the Syzygy outcome. Use the stored solution offline.']
 ],
 board:[
  ['#sandbox','Играйте за обе стороны. Ходы разбора не меняют прогресс.','Move either side here without changing lesson progress.'],
  ['#undo','Отмените ход, чтобы попробовать другой вариант.','Undo a move to explore an alternative.'],
  ['#engine','Выберите уровень и передайте ответ движку Stockfish.','Choose a strength and let Stockfish reply.']
 ],
 rates:[
  ['.study .live-toggle','Включите частоты продолжений.','Turn on move frequencies.'],
  ['.study .live-settings','Укажите рейтинг. Без токена доступны данные курса.','Set a rating range. Without a token you see course data.']
 ],
 progress:[
  ['.personal p','Сравните точность и общее число попыток.','Compare your accuracy and attempts.'],
  ['.personal .week','Проверьте повторения за неделю. Ниже выберите курс с задолженностью.','Check reviews by day. Pick a course with due positions below.']
 ],
 options:[
  ['[data-key=coach]','Выберите частоту комментариев тренера.','Set how often the coach explains moves.'],
  ['[data-key=arrows]','Выберите, когда показывать стрелки.','Decide when to show arrows.'],
  ['[data-board]','Выберите доску и фигуры. Настройки сохраняются сразу.','Choose board colours and pieces. Changes save immediately.']
 ],
 keys:[
  ['.tool-page kbd','Справа от действия указан его клавиатурный эквивалент.','Each action shows the matching key.'],
  ['.tool-page label:last-of-type','Закройте справку и попробуйте команду в уроке.','Close the reference and try a command in your lesson.']
 ],
 account:[
  ['.tool-heading','Используйте один аккаунт на обоих устройствах.','Use the same account on both devices.'],
  ['.account form,.account #sync,.tool-heading','Войдите и синхронизируйте прогресс. Проверьте время обновления перед сменой устройства.','Sign in and sync. Check your sync status before switching devices.']
 ],
 tree:[
  ['#views','Выберите вид дерева. Для сравнения ответов откройте статистику.','Choose a tree view. Use statistics to compare replies.'],
  ['#branches','Нажмите на ход, чтобы открыть ответ. На доске можно сыграть и свой ход.','Choose a continuation or try your own move on the board.'],
  ['#prev','Вернитесь на ход назад, чтобы изучить другую ветку.','Go back one move to explore a different branch.'],
  ['#export','Сохраните новую ветку, затем скачайте курс в PGN.','Save a new branch before downloading the course as PGN.']
 ],
 blind:[
  ['#levels','Выберите силу соперника. Начните с лёгкого уровня.','Choose a bot. Start with a lower strength while learning notation.'],
  ['#color-tiles','За белых вы ходите первым. За чёрных запомните первый ход соперника.','Play White to move first or Black to recall the first reply.'],
  ['#start','Начните партию. Введите e4 или удерживайте микрофон. Если забыли позицию, откройте доску на 8 секунд.','Start a game. Type e4 or hold the microphone to speak. Peek shows the board for eight seconds.']
 ],
 wood:[
  ['#wood','Откройте «Дятел». Первый круг задаёт время для сравнения.','Open Woodpecker. Your first cycle sets a baseline time.'],
  ['#wood','Решайте тот же набор до конца. В следующем круге старайтесь быстрее узнавать позиции.','Finish the set before rebuilding. Repeat the same positions next cycle and compare your time.']
 ],
 games:[
  ['.leaks select','Выберите PGN, Lichess или Chess.com.','Choose PGN, Lichess or Chess.com.'],
  ['.leaks #run','Добавьте файл или имя. Сравните партии с текущим курсом и выберите отклонение для тренировки.','Supply a file or username. Compare games with your current course and pick a deviation to practise.']
 ],
 plan:[
  ['.plan-editor input[type=number]','Выберите размер плана. Можно начать с пяти линий.','Choose the number of lines. Try five to begin.'],
  ['.plan-editor select','Выберите порядок. В популярных линиях число у хода относится к указанному началу.','Choose the order. In Most played, counts beside a move cover the displayed prefix.'],
  ['#depth-go','Примените план. Уже изученные линии сохранятся.','Apply the plan. Your learned lines are preserved.']
 ],
 import:[
  ['#imp-title','Дайте курсу имя и выберите сторону.','Name your course and pick the side you play.'],
  ['#imp-pgn','Вставьте запись с ходами, например 1. e4 e5 2. Nf3 Nc6.','Paste your moves, for example 1. e4 e5 2. Nf3 Nc6.'],
  ['#imp-go','Создайте курс и найдите его в фильтре своих курсов.','Create the course, then find it using the Imported filter.']
 ]
};
for(const [id,ru,en] of [
 ['practice','Вспомните ход без стрелки. Ошибки попадают в очередь.','Recall a move without arrows. Mistakes join the queue.'],
 ['drill','Завершите два круга без ошибок.','Complete two clean runs of your lines.'],
 ['time','За три минуты сыграйте как можно больше верных ходов.','Play as many correct moves as possible in three minutes.'],
 ['puzzles','Найдите продолжение из случайной позиции курса.','Find the continuation from a course position.'],
 ['arena','Пройдите случайную линию без ошибок, чтобы повысить рейтинг.','Complete a random line without mistakes to improve your rating.']
])tours[id]=[['.popover .mode-list','Замки указывают, сколько линий осталось изучить.','Locks show how many lines remain to unlock a mode.'],['.popover [data-mode='+id+']',ru,en]];
export function tourLink(id,href){
 if(!Object.hasOwn(tours,id))return;
 const url=new URL(href,location.href);
 if(id==='daily'||id==='navigation')url.searchParams.set('page','home');
 if(id==='lesson')url.searchParams.set('line','1');
 if(id==='review'||id==='arena'){
  url.searchParams.delete('mode');
  url.searchParams.set('tool',id==='review'?'progress':'mode-pick');
 }
 url.searchParams.set('guide',id);
 return url.href;
}
export function showGuide(id){
 if(!Object.hasOwn(tours,id))return;
 const steps=tours[id];
 let index=0,active;
 const card=document.createElement('div');
 card.className='guide-tip';
 card.setAttribute('role','region');
 card.ariaLabel=t('Обучение','Walkthrough');
 const info=document.createElement('p');
 info.ariaLive='polite';
 card.append(info);
 const back=button(t('Назад','Back'),()=>move(-1));
 const next=button('',()=>move(1));
 button(t('Закрыть','Close'),finish);
 function button(text,fn){
  const el=document.createElement('button');
  el.type='button';
  el.textContent=text;
  el.onclick=fn;
  card.append(el);
  return el;
 }
 function escape(e){
  if(e.key==='Escape'){
   e.preventDefault();
   e.stopImmediatePropagation();
   finish();
  }
 }
 function finish(){
  card.remove();
  active?.classList.remove('guide-focus');
  document.removeEventListener('keydown',escape,true);
  active?.focus({preventScroll:true});
 }
 function move(delta){
  active?.classList.remove('guide-focus');
  index+=delta;
  if(!steps[index])return finish();
  const [selector,ru,en]=steps[index];
  active=document.querySelector(selector);
  if(!active){
   finish();
   return;
  }
  const host=active.closest('dialog')||document.body;
  if(card.parentNode!==host){
   host.append(card);
   host.addEventListener('close',finish,{once:true});
  }
  info.textContent=(index+1)+' / '+steps.length+' · '+t(ru,en);
  back.disabled=!index;
  next.textContent=index===steps.length-1?t('Готово','Done'):t('Далее','Next');
  active.classList.add('guide-focus');
  active.scrollIntoView({block:'center'});
  card.classList.toggle('above',active.getBoundingClientRect().top>innerHeight/2);
  next.focus({preventScroll:true});
 }
 document.addEventListener('keydown',escape,true);
 move(0);
}
