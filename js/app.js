import {resizableBoard} from './board-size.js';
import {finishPlan,tacticalNote} from './theory.js';
import {showPage} from './tool-page.js';
import {profile as localStorage} from './profile.js';
import {english,t,lang,resumeOnSwitch} from './language.js';
import {selector} from './selector.js';
import {explorer} from './explorer.js';
import {story} from './story.js';
import {leaks} from './leaks.js';
import {bindProgress} from './progress.js';
import {study} from './study.js';
import {memory} from './memory.js';
import {makePlan,configure,planLabel,shortcuts} from './plan.js';
import { names, tips } from './ru.js';
import { Chessground } from '../vendor/chessground.min.js';
import { Chess } from '../vendor/chess.js';
import { loadCourse } from './courses.js';
import { getSettings, saveSettings, getProgress, saveProgress, resetProgress } from './store.js';
import { themes, applyTheme, BOARDS, PIECE_SETS, pieceUrl } from './theme.js';
import { promptFor, autoExplain } from './explain.js';
import { evaluate, haptic, confetti, toast } from './fx.js';
import { toPgn } from './pgn.js';
import { startTimer as startStudyTimer, onTimerTick, timeStats, fmtClock, statsHtml, refreshStats } from './timer.js';

const $ = sel => document.querySelector(sel);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DAY = 86400000;
const isPhone = () => matchMedia('(max-width: 899px)').matches;

// ---------------------------------------------------------------- setup
const params = new URLSearchParams(location.search);
const tool=['study','story','progress','games','plan','mode-pick','btn-settings','cloud','keys','time-pill','course-title','explorer','go-help'].find(id=>id===params.get('tool'));
const courseId = params.get('course') || 'italian';
let course;
try { course = await loadCourse(courseId); }
catch (e) { if(localStorage.getItem("tempo:last")===courseId) localStorage.removeItem("tempo:last"); document.body.innerHTML = `<div class="home"><h2>${t("Курс недоступен","Course unavailable")}</h2><p><a href="library.html">${t("К библиотеке","Back to courses")}</a></p></div>`; throw e; }

if (!english && names[courseId] && course.section === 'masters') {
  course.title = names[courseId];
  course.intro=({
    alapin:'Пешка c3 готовит d4. После размена белые смогут взять пешкой и сохранить центр.',
    'caro-kann':'Чёрные готовят d5 ходом c6 и сохраняют свободу слона c8.',
    scandinavian:'После размена на d5 развивайте фигуры с нападением на ферзя.',
    french:'Конь c3 защищает e4 и атакует d5.',
    okelly:'Ход a6 отнимает поле b5 и готовит расширение на ферзевом фланге.',
    kan:'Чёрные играют e6 и a6, сохраняя выбор поля для коня b8.',
    'caro-counter':'Продвижение e5 отнимает поле f6 у коня и даёт белым пространство.',
    'open-sicilian':'Ход d4 вскрывает центр. После размена белые развивают коня на d4.'
  })[courseId] || course.intro;
  if (courseId === 'italian') course.intro = 'В итальянской партии белые выводят слона на c4 и атакуют поле f7. Следите за ответом чёрных — от него зависит план игры.';
  course.notes = { ...course.notes, ...tips };
}
$('.brand').href = './';
localStorage.setItem('tempo:last',courseId);
selector($('#course-title'),()=>courseId,id=>location.assign('train.html?course='+encodeURIComponent(id)));
const live=explorer($('#live-controls'),$('#rates'));
$('#personal').textContent=t('Статистика','Statistics');
$('#progress').textContent=t('Повторение','Review');
$('#games').textContent=t('Партии','Games');
$('#story').textContent=t('Идеи','Ideas');
$('#invite').textContent=t('Поделиться сайтом','Share website');
$('#invite').onclick=async()=>{
  const url=new URL('./',location.href).href;
  const status=$('#share-status');
  if(navigator.share){
    try{await navigator.share({title:'Tempo',url});return}
    catch(error){if(error.name==='AbortError')return}
  }
  try{
    await navigator.clipboard.writeText(url);
    status.textContent=t('Ссылка скопирована','Link copied');
  }catch{status.textContent=url}
  status.scrollIntoView({block:'nearest'});
};
function reviewNext(){
  const entry=deck.pending(plan.ids)[0];
  if(!entry)return $('#progress').click();
  stopTimer();
  S.mode='practice';
  startLine(entry[1].index,{startPly:entry[1].ply,positionOnly:true});
}
story(course);
$('#games').onclick=()=>leaks(course,deck,path=>{
  stopTimer();
  S.mode='practice';
  startLine(path.index,{startPly:path.ply});
});
let settings = getSettings();
let prog = getProgress(courseId);
applyTheme(settings);
document.title = `${course.title} · Темп`;
$('#course-title').textContent = course.title;

let OUR = course.color === 'white' ? 'w' : 'b';   // changes per line in position-start courses
const lineColor = i => lines[i]?.color || course.color;
// personal courses are puzzles: never reveal the move before the student tries
const QUIZ = course.section === 'personal';
// which side moves at ply index i of a line (lines can start from a position with Black to move)
const startTurn = moves => (moves.startFen ? moves.startFen.split(' ')[1] : 'w');
const sideAt = (moves, i) => ((startTurn(moves) === 'w') === (i % 2 === 0) ? 'w' : 'b');
const lines = course.lines;
const commonPrefix = (() => {
  let n = 0;
  const first = lines[0].moves;
  if (lines.some(l => l.fen)) return 0;
  while (n < first.length && lines.every(l => l.moves[n] === first[n])) n++;
  return Math.min(n, Math.min(...lines.map(l => l.moves.length)) - 1);
})();

let deck = memory(course);
live.setCourse(deck);
const coachRow=$('.coach-row');
const idea=document.createElement('div');
idea.id='course-plan';
const heading=document.createElement('b');
heading.textContent=t('Идея дебюта','Opening idea');
idea.append(heading,course.intro);
coachRow.prepend(idea);
function fitIdea(){
  idea.hidden=course.section!=='masters'||S.mode!=='learn'||S.view!==null||S.done||!isPhone();
  if(!idea.hidden && idea.offsetHeight+24>coachRow.clientHeight-$('#bubble').offsetHeight)idea.hidden=true;
}
const coachSize=new ResizeObserver(fitIdea);
coachSize.observe(coachRow);
coachSize.observe($('#bubble'));
let plan = makePlan(course,prog);
function tierLines() { return new Set(plan.ids); }
const isDiscovered = i => !!prog.discovered[i];
function discoveredList() { return Object.keys(prog.discovered).map(Number).filter(i => plan.ids.includes(i)); }
function dueList(now = Date.now()) { return discoveredList().filter(i => deck.lineDue(i) <= now); }
const save = () => saveProgress(courseId, prog);
const buzz = kind => { if (settings.haptics) haptic(kind); };

const MODES = [
  { id: 'learn', label:  'Со стрелками', sub: 'Новые варианты с пояснениями', need: 0 },
  { id: 'practice', label: 'По памяти', sub: 'Повторить изученное', need: 1 },
  { id: 'drill', label: 'Закрепить', sub: 'До двух безошибочных попыток', need: 3 },
  { id: 'time', label: 'На время', sub: '3 минуты', need: 3 },
  { id: 'puzzles', label: 'Задачи', sub: 'Найти ход', need: 2 },
  { id: 'arena', label: 'Экзамен', sub: 'Без подсказок', need: 2 },
];

// ---------------------------------------------------------------- state
const S = {
  mode: 'learn', lineIdx: 0, ply: 0, startPly: 0, chess: new Chess(),
  mistakes: 0, tries: 0, done: false, view: null, token: 0, lastNote: null,
  puzzle: null, arena: null, timer: null, hinted: false,
};

// ---------------------------------------------------------------- board
const cg = Chessground($('#board'), {
  orientation: course.color,
  coordinates: true,
  animation: { enabled: true, duration: 220 },
  highlight: { lastMove: true, check: true },
  movable: { free: false, color: undefined, showDests: true, events: { after: onUserMove } },
  premovable: { enabled: true, showDests: true, castle: true },
  draggable: { enabled: true, showGhost: true },
  drawable: { enabled: true, visible: true, defaultSnapToValidMove: true },
});
document.body.classList.toggle('orientation-black', course.color === 'black');
$('#evalbar').classList.toggle('flipped', course.color === 'black');
const mountBoardSize = resizableBoard($('#board-wrap'));
new ResizeObserver(() => cg.redrawAll()).observe($('#board-wrap'));

function dests(chess) {
  const d = new Map();
  for (const m of chess.moves({ verbose: true })) {
    if (!d.has(m.from)) d.set(m.from, []);
    d.get(m.from).push(m.to);
  }
  return d;
}
function syncBoard(opts = {}) {
  const ch = S.chess;
  const hist = ch.history({ verbose: true });
  const last = hist[hist.length - 1];
  const ourTurn = ch.turn() === OUR && !S.done && S.view === null && opts.movable !== false;
  // while the opponent is "thinking", let the student queue a premove
  const canPremove = settings.premove && ch.turn() !== OUR && !S.done && S.view === null;
  cg.set({
    fen: ch.fen(),
    turnColor: ch.turn() === 'w' ? 'white' : 'black',
    lastMove: last ? [last.from, last.to] : undefined,
    check: ch.inCheck() ? (ch.turn() === 'w' ? 'white' : 'black') : false,
    movable: { color: ourTurn || canPremove ? (OUR === 'w' ? 'white' : 'black') : undefined, dests: ourTurn ? dests(ch) : new Map() },
    premovable: { enabled: !!settings.premove },
  });
  cg.setAutoShapes(opts.shapes || []);
  live.show(ch.fen(),last);
  fitIdea();
  updateEval(ch.fen());
  updateProgress();
  updateNav();
}
function arrowFor(san, fen, brush = 'yellow') {
  const ch = new Chess(fen);
  try { const m = ch.move(san); return [{ orig: m.from, dest: m.to, brush }]; } catch { return []; }
}
// a warm orange arrow like a coach's marker
cg.set({ drawable: { brushes: { ...cg.state.drawable.brushes, yellow: { key: 'y', color: '#f59e0b', opacity: 0.9, lineWidth: 12 }, blue: { key: 'b', color: '#3d8bff', opacity: 0.9, lineWidth: 12 } } } });

let evalSeq = 0;
function updateEval(fen) {
  const bar = $('#evalbar');
  bar.classList.toggle('hidden', !settings.evalBar);
  if (!settings.evalBar) return;
  const seq = ++evalSeq;
  evaluate(fen, 16).then(r => {
    if (!r || seq !== evalSeq) return;
    const cp = Math.max(-1000, Math.min(1000, r.cp));
    const pct = 50 + 50 * (2 / (1 + Math.exp(-0.004 * cp)) - 1);
    const fill = bar.querySelector('.fill');
    fill.style.height = pct + '%';
    fill.style.width = pct + '%';
    const ours = OUR === 'w' ? cp : -cp;
    bar.classList.toggle('losing', ours < 0 && !isPhone());
    bar.querySelector('.num').textContent = r.mate ? `${r.mate > 0 ? '' : '-'}M${Math.abs(r.mate)}` : `${r.cp > 0 ? '+' : r.cp < 0 ? '−' : ''}${(Math.abs(r.cp) / 100).toFixed(1)}`;
    bar.title = r.mate ? `Mate in ${Math.abs(r.mate)} for ${r.mate > 0 ? 'White' : 'Black'}` : `${(r.cp / 100).toFixed(2)} (White's view)`;
  });
}

function updateProgress() {
  const len = lines[S.lineIdx]?.moves.length || 1;
  const linePct = (S.ply - S.startPly) / Math.max(1, len - S.startPly);
  const r = prog.drillRound;
  const pct = S.mode === 'time' && S.timer ? Math.max(0, (S.timer.end - Date.now()) / 180000) * 100
    : S.mode === 'drill' && r ? Math.max(4, ((Object.keys(r.done).length + (S.done ? 0 : linePct)) / r.size) * 100)
    : Math.max(4, linePct * 100);
  $('#pbar').style.width = pct + '%';
  $('#pbar-desk').style.width = pct + '%';
}
function updateNav() {
  const cur = S.view ?? S.ply;
  $('#prompt').hidden = S.view!==null;
  $('#actions').hidden = S.view!==null;
  $('#btn-prev').disabled = cur <= 0;
  $('#btn-next').disabled = cur >= S.ply;
}

// ---------------------------------------------------------------- notes / bubble
const pathKey = (moves, n) => (moves.prefix || '') + moves.slice(0, n).join(' ');
function fenAt(moves, n) { const c = new Chess(moves.startFen); for (let i = 0; i < n; i++) c.move(moves[i]); return c.fen(); }
function moveLabel(ply, san, moves = []) {
  const f = moves.startFen ? moves.startFen.split(' ') : null;
  const p = ply + (f && f[1] === 'b' ? 1 : 0);
  const first = f ? +f[5] : 1;
  return `${first + Math.floor(p / 2)}${p % 2 === 0 ? '.' : '...'}${san}`;
}
function noteFor(lineIdx, plyIdx) {
  const moves = lines[lineIdx].moves;
  const key = pathKey(moves, plyIdx + 1);
  const tactic=tacticalNote(lines[lineIdx],plyIdx);
  if(tactic)return {text:tactic,key};
  if(!english && course.section==='masters' && !tips[key]){
    const note=autoExplain(fenAt(moves,plyIdx),moves[plyIdx]).replace(/^\S+\s/, "");
    return {text:note,auto:false,key,original:course.notes[key]};
  }
  if (course.notes[key]) return { text: course.notes[key], auto: false, key };
  return { text: autoExplain(fenAt(moves, plyIdx), moves[plyIdx]), auto: true, key };
}
function noteHtml(lineIdx, plyIdx) {
  const n = noteFor(lineIdx, plyIdx);
  const san = lines[lineIdx].moves[plyIdx];
  const text = n.auto ? n.text.replace(/^\S+\s/, '') : n.text;
  const body = esc(text.charAt(0).toUpperCase() + text.slice(1)).replace(/(?<![A-Za-z0-9.])(\d+\.(?:\.\.)?[KQRBNO][^\s,.;:)]*|\d+\.(?:\.\.)?[a-h][x1-8][^\s,.;:)]*)/g, '<span class="move-ref">$1</span>');
  const label = moveLabel(plyIdx, san, lines[lineIdx].moves);
  if (text.replace(/\.\s+/, '.').startsWith(label)) return `<p>${body}</p>`;
  const original=n.original?`<details class="original"><summary>Комментарий тренера · EN</summary>${esc(n.original)}</details>`:'';
  return `<p><span class="move-ref">${esc(label)}</span> — ${body}</p>${original}`;
}
function setCoach(tag, html) {
  $('#coach-text').innerHTML = (tag ? `<span class="tag">${esc(tag)}</span>` : '') + html;
  const n = $('#coach-text');
  n.scrollTop = 0;
  $('#bubble').scrollTop = 0;
  requestAnimationFrame(() => n.classList.toggle('fade', n.scrollHeight > n.clientHeight + 4));
}
$('#coach-text').addEventListener('scroll', e => { const n = e.target; n.classList.toggle('fade', n.scrollTop + n.clientHeight < n.scrollHeight - 4); });
function setPrompt(text, cls = '') { const p = $('#prompt'); p.className = 'prompt ' + cls; p.innerHTML = text; }
function setActions(btns) {
  const box = $('#actions'); box.innerHTML = '';
  for (const b of btns) {
    if (!b) continue;
    const el = document.createElement('button');
    el.className = 'bbtn ' + (b.cls || '');
    el.innerHTML = b.label;
    el.onclick = () => { buzz('tap'); b.onClick(); };
    box.appendChild(el);
  }
}

// ---------------------------------------------------------------- header + modes
function modeState(m) {
  const disc = discoveredList().length;
  const tier = tierLines();
  const locked = disc < m.need;
  let big = '', small = '';
  if (m.id === 'learn') { big = `${[...tier].filter(isDiscovered).length}/${tier.size}`; small = 'изучено'; }
  else if (m.id === 'practice') { const rq = (prog.practiceRetry || []).length; big = `${dueList().length}`; small = rq ? t('ошибок · ','retry · ')+rq : t('из ','of ')+disc; }
  else if (m.id === 'drill') {
    const r = prog.drillRound;
    if (r && r.queue.length) { big = `${Object.keys(r.done).length}/${r.size}`; small = 'закреплено'; }
    else { big = `×${prog.drillStreak}`; small = `best ×${prog.drillBest}`; }
  }
  else if (m.id === 'time') { big = `${prog.timeBest}`; small = 'рекорд'; }
  else if (m.id === 'puzzles') { big = `${Math.round(prog.puzzleRating)}`; small = 'рейтинг'; }
  else if (m.id === 'arena') { big = `${Math.round(prog.arenaRating)}`; small = 'рейтинг'; }
  return { locked, big, small, disc };
}
function lockHtml(m, disc) {
  const left = m.need - disc;
  const dots = Array.from({ length: m.need }, (_, i) => `<i class="${i < disc ? 'on' : ''}"></i>`).join('');
  const lockSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  return `<span class="mv"><span class="lock">${lockSvg}<span class="dots">${dots}</span></span><small>${t('Изучите ещё','Learn')} ${left}${t(left===1?' вариант':' варианта',left===1?' more line':' more lines')}</small></span>`;
}
function modeCards(inPopover) {
  return MODES.map((m, i) => {
    const st = modeState(m);
    const wide = !inPopover && i < 2;
    const right = st.locked ? lockHtml(m, st.disc) : `<span class="mv">${st.big}<small>${st.small}</small></span>`;
    return `<button class="mcard ${wide ? 'wide' : ''} ${S.mode === m.id ? 'active' : ''} ${st.locked ? 'locked' : ''}" data-mode="${m.id}">
      <span class="mt"><b>${m.label}</b><small>${m.sub}</small></span>${right}</button>`;
  }).join('') + (inPopover ? `<button class="depth-row" id="pop-depth"> Объём курса <span class="v">${plan.count} ›</span></button>` : '');
}
function bindModeCards(root, after) {
  root.querySelectorAll('.mcard').forEach(b => b.onclick = () => {
    const m = MODES.find(x => x.id === b.dataset.mode);
    if (modeState(m).locked) { buzz('wrong'); toast(t(m.need===1?'Изучите первый вариант':`Изучите ${m.need} варианта`,`Learn ${m.need} line(s) first`)); return; }
    buzz('tap'); after?.(); switchMode(m.id);
  });
  root.querySelector('#pop-depth')?.addEventListener('click', () => { after?.(); openDepthSheet(false); });
}
function renderModes() {
  bindProgress(deck,plan,(index,ply)=>{
    stopTimer();
    S.mode='practice';
    startLine(index,{startPly:ply,positionOnly:true});
  });
  $('#plan').textContent=planLabel(plan);
  const m = MODES.find(x => x.id === S.mode);

  $('#mode-name').textContent = m.label;
  const line=lines[S.lineIdx];
  const start=Math.min(commonPrefix,Math.max(0,line.moves.length-3));
  const variation=line.name||toPgn(line.moves.slice(start,start+3),start);
  $('#line-num').textContent='#'+(S.lineIdx+1)+' · '+variation;
  $('#line-pick').title=variation;
  const list = $('#mode-list');
  list.innerHTML = modeCards(false);
  bindModeCards(list);
}

// ---------------------------------------------------------------- popovers
function openPopover(anchor, html, onMount, align = 'left') {
  closePopover();
  const root = $('#popover-root');
  root.trigger=anchor;
  root.innerHTML = `<div class="pop-back"></div><div class="popover">${html}</div>`;
  const pop = root.querySelector('.popover');
  const r = anchor.getBoundingClientRect();
  const w = Math.min(isPhone() ? innerWidth - 16 : 400, 420);
  pop.style.width = w + 'px';
  const left = align === 'right' ? Math.max(8, r.right - w) : Math.min(Math.max(8, r.left - 8), innerWidth - w - 8);
  pop.style.left = left + 'px';
  if (r.top > innerHeight / 2) { pop.style.bottom = (innerHeight - r.top + 8) + 'px'; pop.style.maxHeight = (r.top - 24) + 'px'; }
  else { pop.style.top = (r.bottom + 6) + 'px'; pop.style.maxHeight = (innerHeight - r.bottom - 24) + 'px'; }
  root.querySelector('.pop-back').onclick = closePopover;
  onMount?.(pop);
  pop.querySelector('button,input')?.focus({preventScroll:true});
}
function closePopover() {
  const root=$('#popover-root');
  root.replaceChildren();
  root.trigger?.focus({preventScroll:true});
  root.trigger=null;
}

function openModePopover(anchor) {
  openPopover(anchor, `<div class="mode-list">${modeCards(true)}</div>`, pop => bindModeCards(pop, closePopover), anchor.id === 'btn-mode' ? 'right' : 'left');
}
let showPgns = false;
function lineDots(i) {
  const a = isDiscovered(i), b = (prog.srs[i]?.reps || 0) > 0;
  return `<span class="dots"><i class="${a ? 'on' : ''}"></i><i class="${b ? 'on' : ''}"></i></span>`;
}
function openLinePopover(anchor) {
  const tier = tierLines();
  const traps=lines.map((l,i)=>l.trap?i:-1).filter(i=>i>=0);
  openPopover(anchor, `${traps.length?`<label class="trap-filter"><input id="lp-traps" type="checkbox"> ${t('Все ловушки','All traps')} · ${traps.length}</label>`:''}<div id="lp-list"></div>
    <div class="pop-foot"><input type="text" id="lp-q" placeholder="Номер или ходы"></div>
    <label class="pop-foot" style="border:0;margin:0;padding-top:4px"><input type="checkbox" class="cb" id="lp-pgn" ${showPgns ? 'checked' : ''}> Показать ходы</label>`, pop => {
    const render = () => {
      const q = pop.querySelector('#lp-q').value.trim().toLowerCase();
      pop.querySelector('#lp-list').classList.toggle('compact', !showPgns);
      const choices=pop.querySelector('#lp-traps')?.checked?traps:plan.ids;
      pop.querySelector('#lp-list').innerHTML = choices.map(i => {
        const l=lines[i];
        const pgn = toPgn(l.moves);
        if (q && (/^\d+$/.test(q) ? !String(i + 1).startsWith(q) : !`${l.name} ${pgn}`.toLowerCase().includes(q))) return '';
        return `<button class="line-row ${i === S.lineIdx ? 'cur' : ''} ${tier.has(i) ? '' : 'outside'}" data-i="${i}" title="${plan.popular ? plan.scores[i].label + ' · ' : ''}${esc(pgn)}">
          <span class="n">${i + 1}</span>
          <span class="t"><b>${esc(l.name || pgn)}</b><span class="${showPgns ? 'full' : ''}">${esc(pgn)}</span></span>${lineDots(i)}</button>`;
      }).join('') || '<p style="color:var(--muted);padding:10px">Нет совпадений</p>';
      pop.querySelectorAll('.line-row').forEach(b => b.onclick = () => {
        closePopover(); stopTimer(); buzz('tap');
        const i = +b.dataset.i;
        S.mode = S.mode === 'practice' && isDiscovered(i) ? 'practice' : 'learn';
        renderModes(); startLine(i);
      });
    };
    pop.querySelector('#lp-traps')?.addEventListener('change',render);
    pop.querySelector('#lp-q').oninput = render;
    pop.querySelector('#lp-q').onkeydown = e => { if(e.key==='Escape') closePopover(); };
    pop.querySelector('#lp-pgn').onchange = e => { showPgns = e.target.checked; render(); };
    render();
    pop.querySelector('.line-row.cur')?.scrollIntoView({ block: 'center' });
  }, 'right');
}

// ---------------------------------------------------------------- navigation
let delayedReply;
function viewPly(n) {
  if(n===S.ply && delayedReply){
    S.view=null;
    const reply=delayedReply;
    delayedReply=null;
    reply();
    return;
  }
  if (n < 0 || n > S.ply) return;
  if (n === S.ply) { S.view = null; syncBoard({ shapes: S.liveShapes || [] }); if(S.savedCoach!==undefined)$('#coach-text').innerHTML=S.savedCoach; return; }
  if(S.view===null)S.savedCoach=$('#coach-text').innerHTML;
  S.view = n;
  const mv = lines[S.lineIdx].moves;
  const c = new Chess(mv.startFen);
  let last = null;
  for (let i = 0; i < n; i++) last = c.move(mv[i]);
  cg.set({ fen: c.fen(), lastMove: last ? [last.from, last.to] : undefined, movable: { color: undefined, dests: new Map() }, check: c.inCheck() ? (c.turn() === 'w' ? 'white' : 'black') : false });
  cg.setAutoShapes([]);
  live.show(c.fen(),last);
  fitIdea();
  updateEval(c.fen());
  updateNav();
  if(n===0)setCoach('Просмотр','Начальная позиция');
  if (n > 0 && S.mode !== 'time' && S.mode !== 'arena') setCoach('Просмотр', noteHtml(S.lineIdx, n - 1));
}
function refreshCoachForCurrent() { if (S.ply > 0) setCoach('', noteHtml(S.lineIdx, S.ply - 1)); }
$('#btn-prev').onclick = () => { buzz('tap'); viewPly((S.view ?? S.ply) - 1); };
$('#btn-next').onclick = () => { buzz('tap'); viewPly((S.view ?? S.ply) + 1); };
shortcuts({
  KeyF:['Частоты Lichess',()=>document.querySelector('#live-controls .live-toggle').click()],
  ArrowLeft:['Предыдущий ход',()=>$('#btn-prev').click()],
  ArrowRight:['Следующий ход',()=>$('#btn-next').click()],
  KeyH:['Подсказка',showHint],
  KeyL:['Выбор варианта',()=>$('#line-pick').click()],
  KeyP:['План тренировки',()=>$('#plan').click()],
  KeyM:['Режим',()=>$('#mode-pick').click()],
  KeyR:['Заново в уроке или практике',()=>{
    if(['learn','practice'].includes(S.mode)) startLine(S.lineIdx,{startPly:0});
  }],
  Space:['Показать или сделать ход',()=>{
    if(S.done || S.view!==null || S.chess.turn()!==OUR || ['arena','time','puzzles'].includes(S.mode))return;
    const move=new Chess(S.chess.fen()).move(lines[S.lineIdx].moves[S.ply]);
    if(!S.liveShapes.some(shape=>shape.orig===move.from && shape.dest===move.to))return showHint();
    onUserMove(move.from,move.to);
  }],
  Escape:['Закрыть список',closePopover]
});

// ---------------------------------------------------------------- line flow
function setSide(idx) {
  const color = lineColor(idx);
  OUR = color[0];
  if (cg.state.orientation !== color) cg.set({ orientation: color });
  document.body.classList.toggle('orientation-black', color === 'black');
  $('#evalbar').classList.toggle('flipped', color === 'black');
}
function startLine(idx, opts = {}) {
  delayedReply=null;
  S.token++;
  S.lineIdx = idx;
  S.chess = new Chess(lines[idx].moves.startFen);
  setSide(idx);
  S.helped=false; S.mistakes = 0; S.tries = 0; S.done = false; S.view = null; S.hinted = false; S.liveShapes = [];
  const skip = prog.skipStart && prog.finishedAny && S.mode !== 'puzzles';
  S.positionOnly=!!opts.positionOnly;
  S.startPly = opts.startPly ?? (skip ? commonPrefix : 0);
  for (let i = 0; i < S.startPly; i++) S.chess.move(lines[idx].moves[i]);
  S.ply = S.startPly;
  setActions([]);
  syncBoard();
  renderModes();
  advance(opts.firstDelay ?? 350);
}

function advance(delay = 450) {
  const token = S.token;
  const moves = lines[S.lineIdx].moves;
  if (S.ply >= moves.length) return finishLine();
  if (S.chess.turn() !== OUR) {
    syncBoard({ movable: false });
    setTimeout(function reply() {
      if (token !== S.token) return;
      if (S.view !== null && S.mode!=='time') { delayedReply=reply; return; }
      S.view=null;
      const pm = cg.state.premovable.current; // [orig, dest] queued during the opponent's turn
      cg.cancelPremove();
      playMove(moves[S.ply]);
      afterOpponentMove();
      advance(450);
      if (pm && settings.premove && !S.done && S.chess.turn() === OUR) onUserMove(pm[0], pm[1]);
    }, delay);
    return;
  }
  awaitUser();
}

function playMove(san) {
  const mv = S.chess.move(san);
  S.ply++;
  syncBoard();
  return mv;
}

function explainBefore(plyIdx) {
  if (S.mode !== 'learn' || QUIZ) return false;
  if (settings.coach === 'every') return true;
  if (settings.coach === 'tap') return false;
  const key = pathKey(lines[S.lineIdx].moves, plyIdx + 1);
  return !prog.seen[key] || (prog.mistakes[key] || 0) > 0;
}

function awaitUser() {
  const moves = lines[S.lineIdx].moves;
  const plyIdx = S.ply;
  const expected = moves[plyIdx];
  const fen = S.chess.fen();
  const mv = new Chess(fen).move(expected);
  let shapes = [];
  const showNote = explainBefore(plyIdx);
  const firstEver = plyIdx === 0 && S.startPly === 0 && !prog.finishedAny;
  if (S.mode === 'learn') {
    if (!QUIZ && (settings.arrows === 'always' || (settings.arrows === 'notes' && showNote))) shapes = arrowFor(expected, fen);
    if (showNote) {
      setCoach('', noteHtml(S.lineIdx, plyIdx));
      prog.seen[pathKey(moves, plyIdx + 1)] = true; save();
      setPrompt(!english && !tips[pathKey(moves,plyIdx+1)]?'':esc(promptFor(mv)), 'info');
    } else {
      if (firstEver) setCoach('', '');
      else if (!S.lastNote) setCoach('', '');
      setPrompt(QUIZ ? t('Найдите лучший ход','Find the best move') : '', 'info');
    }
  } else if (S.mode === 'puzzles') {
    setPrompt(t('Найдите лучший ход','Find the best move'), 'info');
  } else {
    if (!S.lastNote && S.mode !== 'time') setCoach('', '');
    setPrompt('');
  }
  S.lastNote = null;
  S.liveShapes = shapes;
  syncBoard({ shapes });
  const history=moves.slice(0,plyIdx).map((san,i)=>({san,i})).slice(-6);
  const canExplain=!['time','arena','puzzles'].includes(S.mode) && !showNote;
  const actions=[];
  if(!showNote && S.mode!=='puzzles' && S.mode!=='arena' && S.mode!=='time'){
    for(const {san,i} of history)actions.push({label:esc(moveLabel(i,san,moves)),cls:'history-step',onClick:()=>{if(i+1===S.ply)setCoach("",noteHtml(S.lineIdx,i));else viewPly(i+1)}});
  }
  if(canExplain && (S.mode==='learn'||plyIdx===0))actions.push({
    label:S.mode==='learn'?t('Идея хода','Move idea'):t('План дебюта','Opening plan'),
    cls:'explain-move',onClick:showWhy
  });
  setActions(actions);
}

function showHint() {
  if (S.done || S.view !== null || S.chess.turn() !== OUR) return;
  if (['arena','time'].includes(S.mode)) return;
  const exp = lines[S.lineIdx].moves[S.ply];
  S.liveShapes = arrowFor(exp, S.chess.fen(), 'blue');
  cg.setAutoShapes(S.liveShapes);
  buzz('tap');
  if (!S.hinted && S.mode !== 'learn') registerMistake();
  // A guided lesson already offers arrows. Requesting one is not a failed recall.
  if (S.mode !== 'learn') {
    if (!S.tries && !S.helped) deck.record(S.lineIdx,S.ply,'again');
    S.helped=true;
  }
  S.hinted = true;
  if (['learn', 'practice', 'drill'].includes(S.mode)) setCoach('Подсказка', noteHtml(S.lineIdx, S.ply));
  setPrompt(esc(promptFor(new Chess(S.chess.fen()).move(exp))), 'info');
}
$('#btn-hint').onclick = showHint;

function showWhy() {
  const idx = S.mode === 'learn' && S.chess.turn() === OUR && !S.done ? S.ply : S.ply - 1;
  if (idx < 0) { setCoach('', `<p>${esc(course.intro)}</p>`); setActions([]); return; }
  if (S.mode !== 'learn' && idx === S.ply) return;
  setCoach('', noteHtml(S.lineIdx, idx));
  setActions([]);
}

function afterOpponentMove() {
  const idx = S.ply - 1;
  const key = pathKey(lines[S.lineIdx].moves, idx + 1);
  const hasNote = !!course.notes[key];
  const show = settings.coach === 'every' || (settings.coach === 'auto' && S.mode === 'learn' && hasNote && !prog.seen[key]);
  if (show && !['time', 'arena', 'puzzles'].includes(S.mode)) {
    setCoach('Ход соперника', noteHtml(S.lineIdx, idx));
    prog.seen[key] = true; save();
    S.lastNote = key;
  }
}

function onUserMove(orig, dest) {
  if (S.done || S.view !== null) return;
  const moves = lines[S.lineIdx].moves;
  const expected = moves[S.ply];
  const test = new Chess(S.chess.fen());
  let mv;
  // use the repertoire move's promotion piece (e.g. c8=R#) when the squares match
  let promo = 'q';
  try { const em = new Chess(S.chess.fen()).move(expected); if (em.from === orig && em.to === dest && em.promotion) promo = em.promotion; } catch {}
  try { mv = test.move({ from: orig, to: dest, promotion: promo }); } catch { syncBoard(); return; }
  if (mv.san === expected) {
    if(!S.tries && !S.helped) deck.record(S.lineIdx,S.ply,S.mode==='learn'?'learn':'good');
    S.helped=false;
    S.tries = 0;
    const plyIdx = S.ply;
    playMove(expected);
    buzz(mv.captured ? 'capture' : S.chess.inCheck() ? 'check' : 'move');
    const key = pathKey(moves, plyIdx + 1);
    if (S.mode === 'time') { S.timer.score++; updateTimerUi(); }
    if (S.mode === 'learn') {
      prog.seen[key] = true; save();
      setPrompt(t('Верно','Correct'), 'good');
      if (!explainBefore(plyIdx) && settings.coach !== 'tap') { setCoach('', noteHtml(S.lineIdx, plyIdx)); S.lastNote = key; }
    } else if (S.mode === 'practice' || S.mode === 'drill') {
      setPrompt(t('Верно','Correct'), 'good');
      if (settings.coach === 'every') { setCoach('', noteHtml(S.lineIdx, plyIdx)); S.lastNote = key; }
    } else if (S.mode === 'puzzles') {
      S.puzzle.solved++;
      if (S.puzzle.solved >= S.puzzle.need || S.ply >= moves.length) return finishPuzzle(true);
      setPrompt(t('Верно','Correct'), 'good');
    } else {
      setPrompt('✓', 'good');
    }
    if(S.positionOnly){
      S.done=true;
      syncBoard();
      setCoach('',noteHtml(S.lineIdx,plyIdx));
      setActions([
        {label:t('К повторениям','Review queue'),cls:'primary',onClick:()=>$('#progress').click()},
        {label:t('Сыграть весь вариант','Play full line'),onClick:()=>startLine(S.lineIdx,{startPly:0})}
      ]);
      return;
    }
    advance(S.mode === 'time' ? 200 : 450);
  } else {
    if(deck.has(S.chess,mv.san) && ['learn','practice','drill'].includes(S.mode)){
      syncBoard();
      setPrompt('Ход из другой ветки. Найдите ход этой линии.','info');
      return;
    }
    if(!S.tries && !S.helped)deck.record(S.lineIdx,S.ply,'again');
    buzz('wrong');
    const wrap = $('#board-wrap'); wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake');
    S.tries++;
    registerMistake(pathKey(moves, S.ply + 1));
    const fen = S.chess.fen();
    const wrongToken=S.token,wrongPly=S.ply;
    cg.set({ fen: test.fen(), lastMove: [orig, dest] });
    setTimeout(() => {
      if(S.token!==wrongToken || S.ply!==wrongPly || S.view!==null)return;
      S.liveShapes = ((S.mode === 'learn' && !QUIZ) || S.tries >= 2) && !['arena', 'puzzles'].includes(S.mode) ? arrowFor(expected, fen) : [];
      syncBoard({ shapes: S.liveShapes });
    }, 380);
    if (S.mode === 'arena') return finishArena(false, mv.san);
    if (S.mode === 'puzzles') return finishPuzzle(false, mv.san);
    if (S.mode === 'time') { S.timer.end -= 5000; setPrompt(S.tries >= 2 ? `✗ The move is ${esc(expected)} (−5s)` : `✗ Not ${esc(mv.san)} (−5s)`, 'bad'); updateTimerUi(); return; }
    setPrompt(`${esc(mv.san)} · ${t('попробуйте другой ход','try a different move')}`, 'bad');
    if (settings.coach !== 'tap' || S.mode === 'learn') setCoach('', noteHtml(S.lineIdx, S.ply));
  }
}

function registerMistake(key) {
  S.mistakes++;
  if (key) prog.mistakes[key] = (prog.mistakes[key] || 0) + 1;
  if (S.mode === 'drill') prog.drillStreak = 0;
  save(); renderModes();
}

function finishLine() {
  S.done = true;
  syncBoard();
  const idx = S.lineIdx;
  const now = Date.now();
  const lastNote = S.ply > 0 ? noteHtml(idx, S.ply - 1) : '';
  if (S.mode === 'learn') {
    const first = !isDiscovered(idx);
    prog.discovered[idx] = prog.discovered[idx] || now;
    if (first || !prog.srs[idx]) prog.srs[idx] = { due: now, interval: 0, reps: 0, lapses: 0 };
    prog.finishedAny = true;
    save();
    if (settings.confetti) confetti();
    buzz('done');
    const summary=first?t('Вариант добавлен в очередь повторения.','Line added to the review queue.'):t('Повторение завершено.','Review complete.');
    setCoach('',`<div class="lesson-result"><b>${t('Вариант пройден','Line complete')}</b><p>${summary}</p>
      ${lastNote?`<details><summary>${t('Последний ход и план','Last move and plan')} · ${esc(lines[idx].moves[S.ply-1])}</summary>${lastNote}<p>${esc(finishPlan(course,lines[idx]))}</p></details>`:''}</div>`);
    setPrompt('');
    const next = nextLearnLine();
    setActions([
      next !== null && { label: 'Следующий вариант →', cls: 'primary', onClick: () => startLine(next) },
      { label: 'Сыграть по памяти', onClick: () => { S.mode = 'practice'; startLine(idx); } },
      { label: '↺ Заново', onClick: () => startLine(idx) },
    ]);
  } else if (S.mode === 'practice') {
    const r = prog.srs[idx] || { due: now, interval: 0, reps: 0, lapses: 0 };
    r.due=deck.lineDue(idx);
    r.interval=Math.max(0,(r.due-now)/DAY);
    if(S.mistakes===0) r.reps++; else r.lapses++;
    r.last = now;
    prog.srs[idx] = r; prog.discovered[idx] = prog.discovered[idx] || now; prog.finishedAny = true;
    // session retry queue: count lines, not minutes. A miss comes back after 2 other lines.
    prog.practiceRetry = (prog.practiceRetry || []).filter(x => x.idx !== idx).map(x => ({ ...x, wait: x.wait - 1 }));
    if (S.mistakes) prog.practiceRetry.push({ idx, wait: 2 });
    prog.practiceRecent = [idx, ...(prog.practiceRecent || []).filter(i => i !== idx)].slice(0, 4);
    save();
    if (S.mistakes === 0 && settings.confetti) confetti();
    buzz('done');
    const when = S.mistakes === 0 ? r.due <= now ? t("Можно повторить сейчас","Ready for review") : t('Следующее повторение — ','Next review · ') + new Date(r.due).toLocaleDateString(lang) : t('Повторим после двух других вариантов.','Retry after two other lines.');
    setCoach('Вариант пройден', lastNote + `<p>${when}</p>`);
    setPrompt(S.mistakes === 0 ? t('Без ошибок','Perfect') : '', 'good');
    setActions([{ label: 'Следующий вариант →', cls: 'primary', onClick: () => startPractice() }, { label: '↺ Ещё раз', onClick: () => startLine(idx) }]);
  } else if (S.mode === 'drill') {
    finishDrillLine(idx, lastNote);
  } else if (S.mode === 'time') {
    const tok = S.token;
    setTimeout(() => { if (tok === S.token && S.timer?.running) startLine(randomFrom(timePool()), { firstDelay: 150 }); }, 250);
  } else if (S.mode === 'arena') {
    finishArena(true);
  } else if (S.mode === 'puzzles') {
    finishPuzzle(true);
  }
  renderModes();
}

function nextLearnLine() {
  const tier = plan.popular ? plan.ids : [...tierLines()].sort((a, b) => a - b);
  const n = tier.find(i => !isDiscovered(i));
  return n === undefined ? null : n;
}
function randomFrom(arr) { return arr[(Math.random() * arr.length) | 0]; }

// ---------------------------------------------------------------- modes
function stopTimer() { if (S.timer?.iv) clearInterval(S.timer.iv); S.timer = null; $('#timer-box').classList.add('hidden'); }

function switchMode(mode) {
  stopTimer();
  S.mode = mode;
  S.token++;
  setActions([]);
  renderModes();
  ({ learn: startLearn, practice: startPractice, drill: startDrill, time: introTime, puzzles: startPuzzle, arena: introArena })[mode]();
}
function resetBoardIdle() { S.done = true; S.chess = new Chess(); S.ply = 0; S.startPly = 0; S.view = null; syncBoard(); }

function startLearn() {
  const n = nextLearnLine();
  if (n === null) {
    resetBoardIdle();
    setCoach('', `<p>Можно повторить изученное по памяти или изменить план.</p>`);
    setPrompt('Все варианты изучены.', 'good');
    setActions([{ label: 'По памяти', cls: 'primary', onClick: () => switchMode('practice') }, plan.count < lines.length && { label: 'Расширить курс', onClick: () => openDepthSheet(false) }]);
    return;
  }
  startLine(n);
}

function startPractice() {
  const disc = discoveredList();
  if (!disc.length) return switchMode('learn');
  S.mode = 'practice'; renderModes();
  const retry = (prog.practiceRetry || []).filter(x => plan.ids.includes(x.idx));
  const waiting = new Set(retry.filter(x => x.wait > 0).map(x => x.idx));
  const ready = retry.filter(x => x.wait <= 0);
  const recent = new Set((prog.practiceRecent || []).slice(0, Math.max(1, Math.min(4, discoveredList().length - 1))));
  let idx;
  // 1) a missed line whose turn has come  2) lines due by the schedule  3) extra review of weak lines
  const due = dueList().filter(i => !waiting.has(i) && !recent.has(i));
  if (ready.length) idx = ready[0].idx;
  else if (due.length) { due.sort((a, b) => deck.lineDue(a) - deck.lineDue(b)); idx = due[0]; }
  else {
    idx = drawLines('practice', 1, new Set([...waiting, ...recent]))[0] ?? drawLines('practice', 1)[0];
    if (!retry.length) toast('Всё повторили. Продолжаем в свободном режиме.');
  }
  setCoach('По памяти', `<p>Сыграйте вариант по памяти. Если ошибётесь, он вернётся раньше.</p>`);
  S.lastNote = 'intro';
  startLine(idx);
}

// ---- Drill: Quizlet-Learn-style rounds -------------------------------------------
// A round holds ~8 of your weakest discovered lines. A clean line is mastered; a missed
// line comes back two lines later and must then be played clean twice in a row.
const ROUND_SIZE = 8;
// Shuffle-bag: deal every discovered line once, in random order, before any repeats.
// `key` names the cycle (drill / practice); `exclude` lines are skipped this draw.
function shuffled(arr) { const a = [...arr]; for (let k = a.length - 1; k > 0; k--) { const j = (Math.random() * (k + 1)) | 0; [a[k], a[j]] = [a[j], a[k]]; } return a; }
function drawLines(key, n, exclude = new Set()) {
  const disc = discoveredList();
  const usedKey = key + 'Used';
  let used = new Set((prog[usedKey] || []).filter(i => i < lines.length));
  const out = [];
  while (out.length < n) {
    let bag = disc.filter(i => !used.has(i) && !exclude.has(i) && !out.includes(i));
    if (!bag.length) {
      // cycle finished: start a new one (lines just dealt still can't repeat in this draw)
      if (!disc.some(i => !exclude.has(i) && !out.includes(i))) break;
      used = new Set(); bag = disc.filter(i => !exclude.has(i) && !out.includes(i));
    }
    const i = bag[(Math.random() * bag.length) | 0];
    out.push(i); used.add(i);
  }
  prog[usedKey] = [...used];
  save();
  return out;
}
function newDrillRound() {
  // A mastered round is done: the next round is dealt fresh from the shuffled cycle.
  // (Lines you missed get extra review through Practice's schedule, not by repeating here.)
  const prev = prog.lastDrillRound || { lines: [] };
  let fresh = drawLines('drill', ROUND_SIZE, new Set(prev.lines));
  if (fresh.length < Math.min(ROUND_SIZE, discoveredList().length)) {
    // small course: allow last round's lines rather than a short round
    fresh = [...fresh, ...drawLines('drill', ROUND_SIZE - fresh.length, new Set(fresh))];
  }
  const picked = shuffled(fresh);
  prog.drillRound = { queue: picked, need: Object.fromEntries(picked.map(i => [i, 1])), done: {}, missed: {}, size: picked.length };
  save();
}
function drillStatus() {
  const r = prog.drillRound;
  const done = Object.keys(r.done).length;
  const retry = r.queue.filter(i => r.need[i] > 1).length;
  return `${done}/${r.size} mastered${retry ? ` · ${retry} to retry` : ''}`;
}
function startDrill() {
  const disc = discoveredList();
  if (!disc.length) return switchMode('learn');
  S.mode = 'drill';
  if (!prog.drillRound || !prog.drillRound.queue.length || prog.drillRound.queue.some(i => !plan.ids.includes(i))) newDrillRound();
  const r = prog.drillRound;
  const idx = r.queue[0];
  const again = r.need[idx] > 1;
  setCoach(again ? 'Try again' : 'Закрепить', `<p>${again ? 'You missed this one earlier — play it clean to lock it in.' : 'Play the whole line from memory.'} <b>${drillStatus()}</b></p>`);
  S.lastNote = 'intro';
  startLine(idx, { firstDelay: 200 });
}
function finishDrillLine(idx, lastNote) {
  const r = prog.drillRound;
  if (!r) return;
  if (r.queue[0] === idx) r.queue.shift(); else r.queue = r.queue.filter(i => i !== idx);
  const srs = prog.srs[idx] || (prog.srs[idx] = { due: Date.now(), interval: 0, reps: 0, lapses: 0 });
  srs.last = Date.now();
  const clean = S.mistakes === 0;
  if (clean) {
    prog.drillStreak++; prog.drillBest = Math.max(prog.drillBest, prog.drillStreak);
    r.need[idx] = (r.need[idx] || 1) - 1;
    if (r.need[idx] <= 0) r.done[idx] = true;
    else r.queue.splice(Math.min(1, r.queue.length), 0, idx); // one more clean rep, after another line
  } else {
    prog.drillStreak = 0;
    r.need[idx] = 2;
    r.missed[idx] = (r.missed[idx] || 0) + 1;
    srs.drillMiss = (srs.drillMiss || 0) + 1;
    srs.interval = 0; srs.due = Math.min(srs.due ?? Infinity, Date.now() + 10 * 60000);
    r.queue.splice(Math.min(2, r.queue.length), 0, idx); // comes back after two other lines
  }
  save(); renderModes(); updateProgress();
  buzz(clean ? 'done' : 'wrong');
  if (!r.queue.length) {
    const missed = Object.keys(r.missed).map(Number);
    if (settings.confetti) confetti();
    setCoach('Round complete', `<p>All ${r.size} lines mastered! </p>` + (missed.length
      ? `<p>Tricky ones this round:</p><p>${missed.map(i => `• ${esc(lines[i].name || 'Line ' + (i + 1))}${r.missed[i] > 1 ? ` (×${r.missed[i]})` : ''}`).join('<br>')}</p>`
      : '<p>Not a single miss — perfect round.</p>'));
    setPrompt(`✓ Round done · streak ×${prog.drillStreak}`, 'good');
    prog.lastDrillRound = { lines: Object.keys(r.need).map(Number), missed };
    prog.drillRound = null; save();
    setActions([{ label: 'Следующий раунд →', cls: 'primary', onClick: () => { newDrillRound(); startDrill(); } }]);
    return;
  }
  if (clean) {
    setPrompt(r.done[idx] ? `✓ Mastered · ${drillStatus()}` : `✓ Clean · once more later · ${drillStatus()}`, 'good');
    const tok = S.token;
    setTimeout(() => { if (tok === S.token && S.mode === 'drill') startDrill(); }, 1100);
  } else {
    setCoach('Missed', lastNote + `<p>This line will come back in a moment — you'll need to play it clean twice. <b>${drillStatus()}</b></p>`);
    setPrompt('Вариант пройден с ошибкой', 'bad');
    setActions([{ label: 'Дальше →', cls: 'primary', onClick: startDrill }]);
  }
}

function timePool() { const d = discoveredList(); return d.length ? d : [...tierLines()]; }
function introTime() {
  resetBoardIdle();
  setCoach('На время', `<p>${t('3 минуты. Верный ход даёт очко, ошибка отнимает 5 секунд.','3 minutes. A correct move earns one point. A mistake costs 5 seconds.')}</p><p>${t('Рекорд','Best')} <b>${prog.timeBest}</b></p>`);
  setPrompt('');
  setActions([{ label: ' Начать · 3:00', cls: 'primary', onClick: startTimer }]);
}
function startTimer() {
  stopTimer();
  S.timer = { end: Date.now() + 180000, score: 0, running: true };
  $('#timer-box').classList.remove('hidden');
  setCoach('', '');
  S.timer.iv = setInterval(() => { updateTimerUi(); if (Date.now() >= S.timer.end) endTimer(); }, 200);
  updateTimerUi();
  startLine(randomFrom(timePool()), { firstDelay: 150 });
}
function updateTimerUi() {
  if (!S.timer) return;
  const left = Math.max(0, S.timer.end - Date.now());
  $('#timer').textContent = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;
  $('#timer-score').textContent = `${S.timer.score} moves`;
  updateProgress();
}
function endTimer() {
  if (!S.timer) return;
  const score = S.timer.score;
  clearInterval(S.timer.iv); S.timer.running = false;
  S.token++; S.done = true; syncBoard();
  const best = score > prog.timeBest;
  if (best) { prog.timeBest = score; save(); if (settings.confetti) confetti(); }
  buzz('done');
  renderModes();
  setCoach('На время', `<p>Time! You scored <b>${score}</b> correct moves.${best ? ' New personal best!' : ` Best: ${prog.timeBest}.`}</p>`);
  setPrompt(`Score: ${score}`, 'good');
  setActions([{ label: ' Ещё раз', cls: 'primary', onClick: startTimer }]);
}

function puzzleDifficulty(lineIdx, ply) {
  const mis = prog.mistakes[pathKey(lines[lineIdx].moves, ply + 1)] || 0;
  return Math.min(2200, 850 + ply * 38 + mis * 60);
}
function startPuzzle() {
  const pool = discoveredList().length ? discoveredList() : [...tierLines()];
  let best = null;
  for (let k = 0; k < 40; k++) {
    const li = randomFrom(pool);
    const mv = lines[li].moves, mine = lineColor(li)[0];
    const ourPlies = mv.map((_, i) => i).filter(i => sideAt(mv, i) === mine && i >= (mv.startFen ? 1 : Math.max(2, commonPrefix)));
    if (!ourPlies.length) continue;
    const p = randomFrom(ourPlies);
    const d = puzzleDifficulty(li, p);
    const score = Math.abs(d - prog.puzzleRating) + Math.random() * 120;
    if (!best || score < best.score) best = { li, p, d, score };
  }
  if (!best) return switchMode('learn');
  S.mode = 'puzzles';
  S.puzzle = { rating: best.d, solved: 0, need: Math.min(2, Math.ceil((lines[best.li].moves.length - best.p) / 2)) };
  setCoach(t('Задача','Puzzle'), `<p>${t('Рейтинг','Rating')} · ${best.d}</p>`);
  S.lastNote = 'intro';
  startLine(best.li, { startPly: best.p - 1, firstDelay: 600 });
}
function finishPuzzle(ok, wrongSan) {
  if (S.done && !ok) return;
  S.done = true; S.token++;
  const exp = 1 / (1 + 10 ** ((S.puzzle.rating - prog.puzzleRating) / 400));
  const won = ok && !S.hinted;
  const delta = Math.round(24 * ((won ? 1 : 0) - exp));
  prog.puzzleRating = Math.max(400, prog.puzzleRating + delta);
  save(); renderModes();
  const idx = S.lineIdx;
  setCoach(won ? 'Solved!' : 'Not quite', noteHtml(idx, ok ? S.ply - 1 : S.ply));
  setPrompt(won ? `✓ Solved! ${delta >= 0 ? '+' : ''}${delta}` : `✗ ${wrongSan ? esc(wrongSan) + ' — the move was ' + esc(lines[idx].moves[S.ply]) + '. ' : ''}${delta}`, won ? 'good' : 'bad');
  if (won) buzz('done');
  setActions([{ label: 'Следующая задача →', cls: 'primary', onClick: startPuzzle }]);
  syncBoard();
}

function introArena() {
  resetBoardIdle();
  setCoach('Экзамен', `<p>${t('Сыграйте случайный вариант из плана без ошибок.','Play a random line from your plan without mistakes.')}</p><p>${t('Рейтинг','Rating')} <b>${Math.round(prog.arenaRating)}</b></p>`);
  setPrompt('');
  setActions([{ label: ' Начать экзамен', cls: 'primary', onClick: startArena }]);
}
function startArena() {
  const opp = Math.round(prog.arenaRating + (Math.random() - 0.5) * 300);
  S.arena = { opp };
  S.mode = 'arena';
  setCoach('Экзамен', `<p>Opponent rated <b>${opp}</b>. Good luck!</p>`);
  S.lastNote = 'intro';
  startLine(randomFrom([...tierLines()]), { startPly: 0 });
}
function finishArena(won, wrongSan) {
  if (!S.arena || S.arena.over) return;
  S.arena.over = true; S.done = true; S.token++;
  const exp = 1 / (1 + 10 ** ((S.arena.opp - prog.arenaRating) / 400));
  const delta = Math.round(32 * ((won && !S.hinted ? 1 : 0) - exp));
  prog.arenaRating = Math.max(400, prog.arenaRating + delta);
  save(); renderModes();
  if (won && settings.confetti) confetti();
  if (won) buzz('done');
  const idx = S.lineIdx;
  setCoach(won ? 'Victory' : 'Defeat', won ? `<p>You played the whole line perfectly. ${delta >= 0 ? '+' : ''}${delta} rating.</p>` : `<p>You played <b>${esc(wrongSan)}</b>; the repertoire move was <b>${esc(lines[idx].moves[S.ply])}</b>. ${delta} rating.</p>${noteHtml(idx, S.ply)}`);
  setPrompt(won ? ` Won ${delta >= 0 ? '+' : ''}${delta}` : `Lost ${delta}`, won ? 'good' : 'bad');
  setActions([{ label: ' Ещё партия', cls: 'primary', onClick: startArena }, !won && { label: 'Разобрать вариант', onClick: () => { S.mode = 'learn'; renderModes(); startLine(idx); } }]);
  syncBoard();
}

// ---------------------------------------------------------------- sheets
const X_SVG = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>';
const CHEV = '<svg class="chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m9 18 6-6-6-6"/></svg>';
function openSheet(title, html, onMount, opts = {}) {
  closePopover();
  const root = $('#modal-root');
  root.innerHTML = `<dialog class="sheet-back" aria-label="${esc(title || 'Dialog')}"><div class="sheet"><div class="grab"></div>
    ${title !== null ? `<header><h3>${esc(title)}</h3>${opts.headExtra || ''}<button class="x" aria-label="Close">${X_SVG}</button></header>` : ''}
    <div class="content">${html}</div></div></dialog>`;
  const dialog=root.querySelector('dialog');
  const close=()=>dialog.close();
  dialog.addEventListener('close',()=>{dialog.remove();opts.onClose?.()},{once:true});
  dialog.oncancel=e=>{e.preventDefault();if(!opts.modal)close()};
  const route=title==='Study time'?'time-pill':title==='Help'?'go-help':'btn-settings';
  showPage(dialog,route,title);
  root.querySelector('.x')?.addEventListener('click', close);
  root.querySelector('.sheet-back').onclick = e => { if (e.target.classList.contains('sheet-back') && !opts.modal) close(); };
  // swipe down to close
  const sheet = root.querySelector('.sheet');
  let y0 = null;
  sheet.addEventListener('touchstart', e => { if (sheet.querySelector('.content').scrollTop <= 0) y0 = e.touches[0].clientY; }, { passive: true });
  sheet.addEventListener('touchmove', e => { if (y0 === null) return; const dy = e.touches[0].clientY - y0; if (dy > 0) sheet.style.transform = `translateY(${dy}px)`; }, { passive: true });
  sheet.addEventListener('touchend', e => { if (y0 === null) return; const dy = e.changedTouches[0].clientY - y0; y0 = null; if (dy > 110 && !opts.modal) close(); else sheet.style.transform = ''; });
  onMount?.(root.querySelector('.content'), close);
}

function openDepthSheet(firstTime) {
  configure(course,plan,(limit,popular,source)=>{
    prog.source=source;
    prog.planVersion=2;
    prog.limit=limit;
    prog.popular=popular;
    prog.depthChosen=true;
    prog.depth=course.tiers.findIndex(t=>t.count>=limit);
    plan=makePlan(course,prog);
    prog.drillRound=null;
    save();
    switchMode('learn');
  },firstTime);
}
$('#plan').onclick=()=>openDepthSheet(false);

const COACH_DESC = {
  auto: 'Explains a move the first time and after a mistake. Moves you know, it just asks.',
  every: 'Explains every move, every time — great for a first pass through a course.',
  tap: t('Пояснения открываются по кнопке «Идея хода».','Select Move idea to reveal a note.'),
};
const ARROW_DESC = {
  off: 'No arrows.',
  notes: 'Shows the move as an arrow whenever the coach explains it.',
  always: 'Always shows the move to play while learning.',
};
const EYE_OFF = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#555" stroke-width="2.6"><path d="M2 2l20 20M10.6 6.1A10 10 0 0 1 22 12a14 14 0 0 1-2.4 3.2M6.6 6.6A14 14 0 0 0 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/></svg>';
function coachIll(v) {
  if (v === 'auto') return '<div class="ill"><div class="ln"><i></i></div><div class="ln">?</div></div>';
  if (v === 'every') return '<div class="ill"><div class="ln"><i></i></div><div class="ln"><i></i></div></div>';
  return `<div class="ill"><div class="ln off">${EYE_OFF}<i></i></div><div class="ln off">${EYE_OFF}<i></i></div></div>`;
}
function arrowIll(v) {
  const arrow = '<svg viewBox="0 0 100 44" preserveAspectRatio="none"><path d="M22 38 L76 10" stroke="#f59e0b" stroke-width="6" stroke-linecap="round"/><path d="M68 6 L82 7 L76 19 Z" fill="#f59e0b"/></svg>';
  const note = '<svg viewBox="0 0 100 44" preserveAspectRatio="none"><rect x="54" y="4" width="40" height="30" rx="6" fill="#fff"/><rect x="60" y="12" width="28" height="4" rx="2" fill="#999"/><rect x="60" y="21" width="20" height="4" rx="2" fill="#999"/></svg>';
  return `<div class="ill board">${'<i></i>'.repeat(8)}${v === 'off' ? '' : v === 'notes' ? arrow + note : arrow}</div>`;
}
function switchHtml(key, checked) { return `<label class="switch"><input type="checkbox" data-toggle="${key}" ${checked ? 'checked' : ''}><span></span></label>`; }

function openSettings() {
  const boards = Object.entries(BOARDS).map(([k, [l, d, name]]) => `<button class="swatch ${settings.board === k ? 'on' : ''}" data-board="${k}"><span class="sq"><i style="background:${l}"></i><i style="background:${d}"></i><i style="background:${d}"></i><i style="background:${l}"></i></span>${name}</button>`).join('');
  const pieces = Object.entries(PIECE_SETS).map(([k, name]) => `<button class="swatch ${settings.pieces === k ? 'on' : ''}" data-pieces="${k}"><span class="sq" style="display:block;background:var(--light-sq)"><img src="${pieceUrl(k, 'w', 'N')}" alt=""></span>${name}</button>`).join('');
  const sizes = [['default', 'Default', 15], ['large', 'Large', 18], ['xl', 'Extra large', 21]];
  const shared = toPgn(lines[0].moves.slice(0, commonPrefix));
  const tiles = (key, opts, ill) => `<div class="tiles" data-key="${key}">${opts.map(([v, l]) => `<button class="tile ${settings[key] === v ? 'on' : ''}" data-v="${v}">${ill(v)}${l}</button>`).join('')}</div>`;
  const hapticPill = () => `<button class="chip-btn" id="hap-pill">${settings.haptics ? ' Haptics on' : ' Haptics off'}</button>`;
  openSheet('Settings', `
    <div class="gi"><div class="lbl">${t('Размер доски','Board size')}</div><div id="board-size"></div></div>
    <button class="nav-card" id="go-lines"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M10 6h11M10 12h11M10 18h11M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/></svg>Select Line${CHEV}</button>
    <button class="nav-card" id="go-help"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/></svg>Help${CHEV}</button>

    <div class="group-h"><b>Coach</b><span>Every course</span></div>
    <div class="group">
      <div class="gi"><div class="lbl">Coach notes</div>${tiles('coach', [['auto', 'Auto'], ['every', 'Every move'], ['tap', 'On tap']], coachIll)}<div class="desc" data-desc="coach">${COACH_DESC[settings.coach]}</div></div>
      <div class="gi"><div class="lbl">Arrows</div>${tiles('arrows', [['off', 'Off'], ['notes', 'With notes'], ['always', 'Always']], arrowIll)}<div class="desc" data-desc="arrows">${ARROW_DESC[settings.arrows]}</div></div>
      <div class="gi"><div class="lbl">Evaluation bar ${switchHtml('evalBar', settings.evalBar)}</div><div class="desc" style="margin-top:-4px">Shows who's better after each move. Stockfish runs right in your browser.</div></div>
    </div>

    <div class="group-h"><b>Looks</b><span>Every course</span></div>
    <div class="group">
      <div class="gi"><div class="lbl">${t('Тема интерфейса','Interface theme')}</div><div class="swatches">
        ${themes.map(name=>`<button data-ui="${name.toLowerCase()}" class="swatch ${document.documentElement.dataset.ui===name.toLowerCase()?'on':''}">${name}</button>`).join('')}
      </div></div>
      <div class="gi"><div class="lbl">Board</div><div class="swatches">${boards}</div></div>
      <div class="gi"><div class="lbl">Pieces</div><div class="swatches">${pieces}</div></div>
      <div class="gi"><div class="lbl">Coach text size</div><div class="swatches">${sizes.map(([k, l, px]) => `<button class="swatch ${settings.textSize === k ? 'on' : ''}" data-size="${k}"><span class="sq" style="display:grid;place-items:center;background:#fff;color:#111;font-weight:800;font-size:${px}px">Aa</span>${l}</button>`).join('')}</div></div>
    </div>

    <div class="group-h"><b>This course</b><span>${esc(course.title)}</span></div>
    <div class="group">
      <button class="gi" id="go-depth" style="width:100%;text-align:left"><div class="lbl" style="margin:0">Объём курса <span style="color:var(--muted);font-weight:600">${planLabel(plan)} ›</span></div></button>
      ${commonPrefix > 0 ? `<div class="gi"><div class="lbl">Skip the shared start ${switchHtml('skipStart', prog.skipStart)}</div><div class="desc" style="margin-top:-4px">Every line opens ${esc(shared)}. Start each one where it branches off. Kicks in after your first finished line.</div></div>` : ''}
    </div>

    <div class="group-h"><b>Feel</b><span>Every course</span></div>
    <div class="group">
      <div class="gi"><div class="lbl">Haptics ${switchHtml('haptics', settings.haptics)}</div><div class="desc" style="margin-top:-4px">A light buzz for moves, mistakes and finished lines. No sounds, ever.</div></div>
      <div class="gi"><div class="lbl">Premoves ${switchHtml('premove', settings.premove)}</div><div class="desc" style="margin-top:-4px">Queue your next move while the opponent is moving. A wrong premove counts as a mistake.</div></div>
      <div class="gi"><div class="lbl">Confetti ${switchHtml('confetti', settings.confetti)}</div><div class="desc" style="margin-top:-4px">Plays when you finish a line.</div></div>
    </div>

    <div class="group-h"><b>Position</b><span></span></div>
    <div class="action-row">
      <button class="abtn" id="share-pos"> Share this position</button>
      <button class="abtn" id="start-over">↺ Start over</button>
      <button class="abtn" id="mark-learned">✓ Mark course as learned</button>
      <button class="abtn danger" id="reset-course">Reset course progress</button>
    </div>`, (box, close) => {
    const refreshPill = () => { const p = $('#hap-pill'); if (p) p.outerHTML = hapticPill(); bindPill(); };
    const bindPill = () => { const p = $('#hap-pill'); if (p) p.onclick = () => { settings.haptics = !settings.haptics; saveSettings(settings); buzz('tap'); refreshPill(); const t = box.querySelector('[data-toggle=haptics]'); if (t) t.checked = settings.haptics; }; };
    bindPill();
    box.querySelectorAll('.tiles').forEach(g => g.querySelectorAll('.tile').forEach(b => b.onclick = () => {
      const key = g.dataset.key;
      settings[key] = b.dataset.v; saveSettings(settings); buzz('tap');
      g.querySelectorAll('.tile').forEach(x => x.classList.toggle('on', x === b));
      box.querySelector(`[data-desc="${key}"]`).textContent = (key === 'coach' ? COACH_DESC : ARROW_DESC)[b.dataset.v];
    }));
    box.querySelectorAll('[data-toggle]').forEach(inp => inp.onchange = () => {
      const k = inp.dataset.toggle;
      if (k in settings) { settings[k] = inp.checked; saveSettings(settings); if (k === 'evalBar') updateEval(S.chess.fen()); if (k === 'haptics') refreshPill(); }
      else { prog[k] = inp.checked; save(); }
      buzz('tap');
    });
    const pickSw = (attr, key) => box.querySelectorAll(`[data-${attr}]`).forEach(b => b.onclick = () => { settings[key] = b.dataset[attr]; saveSettings(settings); applyTheme(settings); buzz('tap'); box.querySelectorAll(`[data-${attr}]`).forEach(x => x.classList.toggle('on', x === b)); });
    pickSw('ui','interfaceTheme'); pickSw('board', 'board'); pickSw('pieces', 'pieces'); pickSw('size', 'textSize');
    mountBoardSize(box.querySelector('#board-size'));
    box.querySelector('#go-lines').onclick = () => { close(); openLinePopover($('#line-pick')); };
    box.querySelector('#go-help').onclick = () => { location.assign('index.html?page=help'); };
    box.querySelector('#go-depth').onclick = () => { close(); openDepthSheet(false); };
    box.querySelector('#share-pos').onclick = () => {
      const url = new URL("train.html",location.href);
      url.search = new URLSearchParams({ course: courseId, line: S.lineIdx + 1, ply: S.view ?? S.ply }).toString();
      if (navigator.share && isPhone()) navigator.share({ title: course.title, url: url.href }).catch(() => {});
      else navigator.clipboard?.writeText(url.href).then(() => toast('Link copied'), () => prompt('Copy this link', url.href));
    };
    box.querySelector('#start-over').onclick = () => { close(); stopTimer(); if (['time', 'arena'].includes(S.mode)) switchMode(S.mode); else startLine(S.lineIdx, { startPly: S.mode === 'puzzles' ? S.startPly : undefined }); };
    box.querySelector('#mark-learned').onclick = () => {
      const main = lines.map((l, i) => i).filter(i => !lines[i].trap && !isDiscovered(i));
      if (!main.length) { toast('Every line is already learned'); return; }
      if (!confirm(`Mark ${main.length} lines of ${course.title} as learned? This unlocks Practice, Drill and the other modes. Trap lines stay in Learn.`)) return;
      const now = Date.now();
      for (const i of main) {
        prog.discovered[i] = now;
        // spread the first reviews over the next few days so Practice isn't flooded
        prog.srs[i] = { due: now + Math.random() * 4 * DAY, interval: 2, reps: 1, lapses: 0 };
        deck.scheduleLine(i, prog.srs[i].due);
      }
      deck.save();
      prog.finishedAny = true; prog.depthChosen = true;
      prog.depth = course.tiers.length - 1; prog.limit=lines.length; plan=makePlan(course,prog);
      save(); renderModes(); close(); buzz('done');
      toast(`${main.length} lines marked as learned`);
      switchMode('drill');
    };
    box.querySelector('#reset-course').onclick = () => {
      if (!confirm(`Reset all progress for ${course.title}? This cannot be undone.`)) return;
      resetProgress(courseId); deck.reset(); prog = getProgress(courseId); plan=makePlan(course,prog); close(); S.mode = 'learn'; renderModes(); openDepthSheet(true);
    };
  }, { headExtra: hapticPill() });
}

function openHelp() {
  const rows=[
    [t('Урок','Guided'),t('Следуйте стрелке. Перетащите фигуру или нажмите на два поля.','Follow the arrow. Drag the piece or tap the two squares.')],
    [t('По памяти','Practice'),t('FSRS планирует повторение каждого хода. Ошибки можно повторить сразу.','FSRS schedules each move. Missed moves are ready for immediate review.')],
    [t('Закрепление','Drill'),t('Повторяйте самые трудные линии без ошибок.','Repeat your weakest lines until you can play them cleanly.')],
    [t('Спринт','Sprint'),t('Три минуты. Верный ход приносит очко, ошибка отнимает пять секунд.','Three minutes. Correct moves earn a point. Errors cost five seconds.')],
    [t('Задачи','Puzzles'),t('Найдите ход из курса в середине варианта.','Find the repertoire move midway through a variation.')],
    [t('Экзамен','Exam'),t('Сыграйте случайный вариант из плана без подсказок.','Play a random line in your plan without hints.')],
    [t('Прогресс','Progress'),t('Гостевой прогресс хранится на устройстве. Войдите в аккаунт для синхронизации.','Guest progress stays on this device. Sign in to sync across devices.')]
  ];
  openSheet('Help', '<div class="help">'+rows.map(([label,body])=>'<h4>'+label+'</h4><p>'+body+'</p>').join('')+'</div>');
}

$('#btn-settings').onclick = () => { buzz('tap'); openSettings(); };

// ---------------------------------------------------------------- study timer
startStudyTimer();
function paintTimer(active) {
  $('#time-today').textContent = fmtClock(timeStats().today);
  $('#time-pill').classList.toggle('paused', !active);
  const box = document.querySelector('#time-sheet');
  if (box) refreshStats(box);
}
onTimerTick(paintTimer);
paintTimer(true);
$('#time-pill').onclick = () => {
  buzz('tap');
  openSheet('Study time', `<div id="time-sheet">${statsHtml()}<p class="small-note">Counts only while this site is open, visible and in use. It pauses when you switch away or after 5 idle minutes.</p></div>`);
};
$('#mode-pick').onclick = e => { buzz('tap'); openModePopover(e.currentTarget); };
$('#btn-mode').onclick = e => { buzz('tap'); openModePopover(e.currentTarget); };
$('#line-pick').onclick = e => { buzz('tap'); openLinePopover(e.currentTarget); };

// ---------------------------------------------------------------- boot
renderModes();
for(const [id,label] of [['btn-prev',t('Предыдущий ход','Previous move')],['btn-next',t('Следующий ход','Next move')]]){
  const control=document.getElementById(id);
  control.title=label;
  control.setAttribute('aria-label',label);
}
const shareLine = +params.get('line');
const resume=resumeOnSwitch(()=>{
  if(S.done || !['learn','practice','drill'].includes(S.mode))return null;
  return {courseId,index:S.lineIdx,mode:S.mode,positionOnly:S.positionOnly,ply:S.ply,tries:S.tries,mistakes:S.mistakes,helped:S.helped,hinted:S.hinted,arrows:S.liveShapes.length>0};
});
if(resume?.courseId===courseId && lines[resume.index]?.moves.length>resume.ply){
  S.mode=resume.mode;
  startLine(resume.index,{startPly:resume.ply,positionOnly:resume.positionOnly});
  S.tries=resume.tries;
  S.mistakes=resume.mistakes;
  S.helped=resume.helped;
  S.hinted=resume.hinted;
  if(resume.arrows && S.chess.turn()===OUR){
    const move=lines[S.lineIdx].moves[S.ply];
    S.liveShapes=arrowFor(move,S.chess.fen());
    syncBoard({shapes:S.liveShapes});
    setCoach('',noteHtml(S.lineIdx,S.ply));
    setActions([]);
  }
} else if (Number.isInteger(shareLine) && shareLine >= 1 && shareLine <= lines.length) {
  const ply = Math.max(0, Math.min(Math.floor(+params.get('ply')) || 0, lines[shareLine - 1].moves.length - 1));
  startLine(shareLine - 1, { startPly: ply });
} else if (params.get('mode')==='review'){
  if(!deck.pending(plan.ids).length)startLearn();
  reviewNext();
} else if (params.get('mode') && MODES.some(m => m.id === params.get('mode') && !modeState(m).locked)) {
  switchMode(params.get('mode'));
} else {
  setCoach('', `<p>${esc(course.intro)}</p>`);
  if(tool){
    resetBoardIdle();
    setActions([{label:t('Начать урок','Start lesson'),cls:'primary',onClick:()=>location.assign('train.html?course='+encodeURIComponent(courseId))}]);
  }else if (!prog.depthChosen && course.tiers.length > 1) {
    resetBoardIdle();
    setPrompt(`Сделайте первый ход`, 'info');
    openDepthSheet(true);
  } else startLearn();
}

$('#study').onclick=()=>study(S.view===null?S.chess.fen():fenAt(lines[S.lineIdx].moves,S.view),OUR==='w'?'white':'black');

$('#board-wrap').ariaBusy='false';
$('#lesson-loading').remove();
$('.tr-panel').inert=false;
if(tool){
  if(tool==='cloud')await import('./cloud.js');
  const target=tool==='explorer'?$('#live-controls .live-settings'):document.getElementById(tool);
  if(tool==='go-help')openHelp();
  else if(target.hidden || (tool==='cloud' && (!target.onclick || target.textContent===t('Нет связи с облаком','Cloud offline')))){
   setPrompt(tool==='cloud'?t('Нет связи с облаком','Cloud offline'):t('В этом курсе нет плана игры','This course has no game plan'),'info');
  }
  else target.click();
}
