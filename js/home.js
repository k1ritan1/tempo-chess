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
  const pct = total ? Math.round(disc / total * 100) : 0;
  const el = document.createElement('a');
  el.className = 'ccard';
  const title=english?c.title:names[c.id]||c.title;
  el.dataset.search = `${title} ${c.title} ${c.blurb || ''}`.toLowerCase();
  el.href = `train.html?course=${encodeURIComponent(c.id)}`;
  const segs = 3, filled = total ? disc / total * segs : 0;
  const bar = Array.from({ length: segs }, (_, i) => `<i><b style="width:${Math.max(0, Math.min(1, filled - i)) * 100}%"></b></i>`).join('');
  el.innerHTML = `
    <div class="thumb">${c.startFen ? miniBoard(lines[0].slice(0, 1), c.color, c.startFen) : miniBoard(lines[0]?.slice(0, Math.max(1, n)) || [], c.color)}</div>
    <div class="info">
      <h3>${esc(title)}</h3>
      <span class="side">${c.section === 'personal' ? t('Примеры из партий','Sample games') : `${c.color === 'white' ? '<b class="w">WHITE</b>' : '<b>BLACK</b>'} ${c.section === 'custom' ? 'Your course' : 'Masters course'}`}</span>
      <p>${esc(c.blurb || toPgn((lines[0] || []).slice(0, n)))}</p>
      <span class="count">${t('Вариантов','Lines')} · ${total}${disc ? ` · ${t('изучено','learned')} ${disc}` : ''}${due ? ` · ${t('позиций к повторению','positions due')} ${due}` : ''}</span>
      <div class="segbar">${bar}</div>
      <span class="go">${disc ? 'Continue' : 'Try the first line'} <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>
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
    box.innerHTML = '';
    const list = all.filter(c => c.section === sec);
    if (!list.length && sec === 'personal') { box.closest('section')?.classList.add('hidden'); continue; }
    if (!list.length) box.innerHTML = '<p style="color:var(--muted);margin:0 2px">No imported courses yet — paste some PGN below.</p>';
    const cards=await Promise.all(list.map(c=>card(c).catch(error=>{
      console.warn('skipping course',c.id,error);
      return null;
    })));
    box.append(...cards.filter(Boolean));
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
$('#q').oninput = () => {
  const q = $('#q').value.trim().toLowerCase();
  document.querySelectorAll('.ccard').forEach(c => { c.style.display = !q || c.dataset.search.includes(q) ? '' : 'none'; });
};
render();
