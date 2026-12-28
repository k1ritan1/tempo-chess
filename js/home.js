import {profile as localStorage} from './profile.js';
import {persist} from './backup.js';
import {english,t} from './language.js';
import {names} from './ru.js';
import { Chess } from '../vendor/chess.js';
import { listCourses, MASTERS, loadCourse } from './courses.js';
import { getProgress, getSettings, getCustomCourses, saveCustomCourses, resetProgress } from './store.js';
import { BOARDS, pieceUrl } from './theme.js';
import { expandPgn, toPgn } from './pgn.js';
import { startTimer, onTimerTick, statsHtml, refreshStats } from './timer.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
$('#catalog-title').textContent=t('Все курсы','All courses');
const lastCourse=listCourses().find(c=>c.id===localStorage.getItem('tempo:last'));
if(lastCourse){
 const resume=$('#resume-course');
 resume.hidden=false;
 resume.href='train.html?course='+encodeURIComponent(lastCourse.id);
 resume.textContent=t('Продолжить','Resume')+' · '+(english?lastCourse.title:names[lastCourse.id]||lastCourse.title)+' →';
}
const settings = getSettings();
const [light, dark] = BOARDS[settings.board] || BOARDS.default;

function miniBoard(moves, color, fen) {
  const ch = new Chess(fen);
  for (const m of moves) ch.move(m);
  let rows = ch.board();
  if (color === 'black') rows = rows.slice().reverse().map(r => r.slice().reverse());
  let h = '';
  rows.forEach((row, r) => row.forEach((sq, f) => {
    const isLight = (r + f) % 2 === 0;
    h += `<div style="background:${isLight ? light : dark}">${sq ? `<img src="${pieceUrl(settings.pieces, sq.color, sq.type.toUpperCase())}" alt="">` : ''}</div>`;
  }));
  return `<div class="mini-board">${h}</div>`;
}

async function card(c0) {
  let c = c0;
  let lines, total;
  if (c.section !== 'custom') {
    const data = await loadCourse(c.id);
    lines = data.lines.map(l => l.moves);
    total = lines.length;
    if (data.lines[0]?.fen) c = { ...c, startFen: data.lines[0].fen, color: data.lines[0].color };
  } else {
    lines = c.lines.map(l => expandPgn(l.pgn).lines[0]?.moves || []);
    total = lines.length;
  }
  // show the shared starting position
  let n = 0;
  while (lines.length && n < lines[0].length && lines.every(l => l[n] === lines[0][n])) n++;
  const p = getProgress(c.id);
  const disc = Object.keys(p.discovered).length;
  const stats = JSON.parse(localStorage.getItem('tempo:'+c.id) || '{}');
  const due = new Set([...Object.keys(stats.errors || {}), ...Object.entries(stats.cards || {}).filter(([,card])=>card.due<=Date.now()).map(([key])=>key)]).size;

  const el = document.createElement('a');
  el.className = 'ccard';
  const title=english?c.title:names[c.id]||c.title;
  el.dataset.side=c.color;
  el.dataset.started=String(!!disc);
  el.dataset.search = `${title} ${c.title} ${c.blurb || ''}`.toLowerCase();
  el.href = `train.html?course=${encodeURIComponent(c.id)}`;
  const segs = 3, filled = total ? disc / total * segs : 0;
  const bar = Array.from({ length: segs }, (_, i) => `<i><b style="width:${Math.max(0, Math.min(1, filled - i)) * 100}%"></b></i>`).join('');
  el.innerHTML = `
    <div class="thumb" aria-hidden="true">${c.startFen ? miniBoard(lines[0].slice(0, 1), c.color, c.startFen) : miniBoard(lines[0]?.slice(0, Math.max(1, n)) || [], c.color)}</div>
    <div class="info">
      <h3>${esc(title)}</h3>
      <div class="course-meta"><span class="side">${c.section === 'personal' ? t('Пример','Sample') : c.color==='white'?t('За белых','White'):t('За чёрных','Black')}</span>
      <span class="count">${disc?disc+' / '+total+' '+t('изучено','learned'):t('Вариантов','Lines')+' · '+total}${due?' · '+t('к повторению','due')+' '+due:''}</span></div>
      ${disc?'<div class="segbar">'+bar+'</div>':''}
      <p>${esc(c.blurb || toPgn((lines[0] || []).slice(0, n)))}</p>
    </div>`;
  if (c.section === 'custom') {
    const del = document.createElement('button');
    del.className = 'del'; del.textContent = 'Delete';
    del.onclick = e => {
      e.preventDefault();
      if (!confirm(t(`Удалить «${c.title}» и весь прогресс курса?`, `Delete "${c.title}" and all its progress?`))) return;
      saveCustomCourses(getCustomCourses().filter(x => x.id !== c.id));
      if (getCustomCourses().some(x=>x.id===c.id)) return alert(t('Курс не удалён','Course was not deleted'));
      resetProgress(c.id);
      persist('tempo:'+c.id,null);
      if(localStorage.getItem('tempo:last')===c.id) localStorage.removeItem('tempo:last');
      render();
    };
    el.appendChild(del);
  }
  return el;
}

async function render() {
  const all = listCourses();
  for (const [sec, box] of [['masters', $('#masters')], ['personal', $('#personal')], ['custom', $('#custom')]]) {
    if (!box) continue;
    box.ariaBusy="true";
    const list = all.filter(c => c.section === sec);
    if (!list.length && sec === 'personal') { box.closest('section')?.classList.add('hidden');box.ariaBusy='false'; continue; }

    const cards=await Promise.all(list.map(c=>card(c).catch(error=>{
      console.warn('skipping course',c.id,error);
      return null;
    })));
    box.replaceChildren(...cards.filter(Boolean));
    if (!box.children.length) box.textContent=list.length?
      t('Курсы не загрузились. Обновите страницу.','Courses could not load. Reload the page.'):
      t('Добавьте свой курс из PGN ниже.','Import your first PGN below.');
    box.ariaBusy='false';
    $('#q').oninput?.();
    if (sec === 'personal') box.closest('section')?.classList.toggle('hidden', !box.children.length);
  }
}

$('#imp-go').onclick = () => {
  const title = $('#imp-title').value.trim() || 'My course';
  const color = $('#imp-color').value;
  const { lines, errors } = expandPgn($('#imp-pgn').value);
  const msg = $('#imp-msg');
  if (errors.length || !lines.length || lines.some(l=>l.moves.length < (color==='black'?2:1))) {
    msg.textContent = t('Курс не сохранён. ','Course not saved. ') + (errors[0] || t('Добавьте ход за выбранный цвет в каждый вариант.','Add a move for your side in every line.')); msg.style.color = '#ff9b91'; return; }
  const course = {
    id: 'custom-' + Date.now().toString(36),
    title, color,
    lines: lines.map(l => ({ name: l.name || '', pgn: toPgn(l.moves) })),
  };
  saveCustomCourses([...getCustomCourses(), course]);
  if (!getCustomCourses().some(c=>c.id===course.id)) {
    msg.textContent=t('Курс не сохранён. Проверьте свободное место.','Save failed. Check available storage.');
    return;
  }
  msg.style.color = 'var(--good)';
  msg.textContent = `Created "${title}" with ${lines.length} lines${errors.length ? ` (${errors.length} skipped: ${errors[0]})` : ''}.`;
  $('#imp-pgn').value = '';
  render();
};

void MASTERS;
// study timer: runs while this page is open and in use
startTimer();
$('#time-box').innerHTML = statsHtml();
onTimerTick(active => {
  refreshStats($('#time-box'));
  $('#time-state').classList.toggle('paused', !active);
  $('#time-state').lastChild.textContent = active ? 'Tracking' : 'Paused';
});
const scope=document.createElement('select');
scope.ariaLabel=t('Фильтр курсов','Filter courses');
for(const [key,label] of [['',t('Все','All')],['white',t('За белых','White')],['black',t('За чёрных','Black')],['started',t('Начатые','In progress')],['custom',t('Свои','Imported')]])scope.add(new Option(label,key));
$('.search-row').append(scope);
const empty=document.createElement('p');
empty.setAttribute('role','status');
empty.hidden=true;
empty.textContent=t('Нет подходящих курсов. Измените поиск или фильтр.','No matching courses. Change the search or filter.');
$('.search-row').after(empty);
scope.onchange=()=>$('#q').oninput();
$('#q').oninput = () => {
  const q = $('#q').value.trim().toLowerCase();
  let hits=0;
  document.querySelectorAll('.ccard').forEach(c => { const key=scope.value;
    const match=!key||key===c.dataset.side||(key==='started'&&c.dataset.started==='true')||(key==='custom'&&c.closest('#custom'));
    c.style.display = match && c.dataset.search.includes(q) ? '' : 'none';
    if(!c.style.display)hits++;
  });
  empty.hidden=hits>0||!!document.querySelector('.courses[aria-busy=true]');
  for(const box of document.querySelectorAll('.courses')){
    const hide=!!(q||scope.value)&&![...box.querySelectorAll('.ccard')].some(c=>!c.style.display);
    box.hidden=box.previousElementSibling.hidden=hide;
  }
};
render();
