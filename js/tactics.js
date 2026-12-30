import {russianLesson,notes,openingNames} from './lesson-ru.js';
import {showPage} from './tool-page.js';
import {gameDrills} from './game-drills.js';
import {continuation} from './tablebase.js';
import {courses,title,courseDrills,queue,recordDrill,endingQueue,endings,recommend,history as drillHistory} from './drills.js';
import {resizableBoard} from './board-size.js';
import {t} from './language.js';
import {profile as localStorage} from './profile.js';
import {persist} from './backup.js';
// Tactics trainer: learn a motif (blocked), mixed spaced practice (interleaved + retrieval),
// Woodpecker cycles (repeat one set faster), and "Spot the pattern" recognition drills.
import { Chessground } from '../vendor/chessground.min.js';
import { Chess } from '../vendor/chess.js';
import { LESSONS, LESSON_BY_ID, tagName } from './tactics-lessons.js';
import { OWN_PATTERNS, OWN_KINDS as kinds, POSITIONAL_LESSONS } from './tactics-personal.js';
import { getSettings } from './store.js';
import { applyTheme } from './theme.js';
import { haptic, confetti, toast } from './fx.js';
import { startTimer } from './timer.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const size=$('#session-size');
const batchSize=()=>Number(size.value);
$('#size-label').textContent=t('Задач в серии','Round size');
$('#jump-patterns').textContent=t('По темам','By theme');
$('#jump-syzygy').textContent=t('Практика Syzygy','Syzygy practice');
const search=$('#filter-patterns');
search.placeholder=t('Найти тему','Find a theme');
search.setAttribute('aria-label',search.placeholder);
$('#no-patterns').textContent=t('Нет таких тем. Попробуйте другой запрос.','No matches. Try another search.');
$('#jump-patterns').onclick=()=>{search.focus();search.scrollIntoView({block:'center'})};
$('#jump-syzygy').onclick=()=>{
 const box=$('#endgame-training');
 box.open=true;
 box.querySelector('#syzygy-go').focus({preventScroll:true});
 box.scrollIntoView({block:'center'});
};
const DAY = 86400000;
const settings = getSettings();
applyTheme(settings);
startTimer();
const buzz = k => { if (settings.haptics) haptic(k); };

// ---------------------------------------------------------------- data + progress
$('.tx-hero>p').textContent=t('Решайте задачи из своих дебютов, повторяйте ошибки и тренируйте окончания.','Practise your openings, revisit mistakes and solve endgames.');
const DB=await fetch(new URL('../tactics/puzzles.json',import.meta.url)).then(r=>r.json()).catch(error=>{
  const retry=document.createElement('button');
  retry.className='btn';
  retry.textContent=t('Задачи не загрузились. Повторить','Puzzles unavailable. Retry');
  retry.onclick=()=>location.reload();
  $('#stats').replaceChildren(retry);
  $('#stats').ariaBusy='false';
  throw error;
});
const P = DB.puzzles;                       // id -> [fen, moves, rating, themes, why?, alternatives?]
const THEME_IDS = DB.themes;                // theme -> [ids sorted by rating]
// optional personalised data
//   own.json        exercises built from real games in the player's own opening lines, chosen by their mistake profile
//   positional.json explained quiet positions from master games
const loadJson = async f => { try { const r = await fetch(new URL('../tactics/' + f, import.meta.url)); return r.ok ? await r.json() : null; } catch { return null; } };
const [OWN, POS] = await Promise.all([['localhost','127.0.0.1'].includes(location.hostname) ? loadJson('own.json') : null, loadJson('positional.json')]);
if (OWN) Object.assign(P, OWN.puzzles);       // own: [startFen, moves, level, 'own <kind> <pattern> <section>', why, alts, { wrongUci: refutation }]
if (POS) Object.assign(P, POS.puzzles);

// every trainable section: base patterns plus the personalised ones
const topicNames={
  hangingPiece:'Незащищённая фигура',fork:'Вилка',pin:'Связка',skewer:'Сквозное нападение',
  discoveredAttack:'Вскрытое нападение',doubleCheck:'Двойной шах',trappedPiece:'Ловля фигуры',
  mateIn1:'Мат в один ход',backRankMate:'Мат на последней горизонтали',smotheredMate:'Спёртый мат',
  mateIn2:'Мат в два хода',mateIn3:'Мат в три хода',anastasiaMate:'Мат Анастасии',
  arabianMate:'Арабский мат',hookMate:'Мат крюком',bodenMate:'Мат Бодена',doubleBishopMate:'Мат двумя слонами',
  capturingDefender:'Уничтожение защитника',deflection:'Отвлечение',attraction:'Завлечение',
  clearance:'Освобождение поля',interference:'Перекрытие',intermezzo:'Промежуточный ход',
  xRayAttack:'Рентген',sacrifice:'Жертва',quietMove:'Тихий ход',defensiveMove:'Защита',
  kingsideAttack:'Атака на королевском фланге',exposedKing:'Открытый король',promotion:'Превращение пешки',
  advancedPawn:'Продвинутая пешка',zugzwang:'Цугцванг',endgame:'Тактика в эндшпиле'
};
const groupsRu={Basics:'Основы',Mates:'Маты',Combinations:'Комбинации',Attack:'Атака',Endgame:'Эндшпиль'};
const OWN_KINDS=t({
 tactic:{name:'Найдите выигрыш',icon:'',blurb:'Рассчитайте вариант до конца.'},
 defend:{name:'Удержите позицию',icon:'',blurb:'Найдите угрозу соперника и защититесь.'},
 positional:{name:'Лучший ход',icon:'',blurb:'Улучшите позицию спокойным ходом.'}
},kinds);
const SECTIONS = {};
for (const l of LESSONS) SECTIONS[l.id] = { ...t(russianLesson(l),l), name:t(topicNames[l.id]||l.name,l.name), kind: 'pattern', pool: THEME_IDS[l.id] || [] };
if (OWN) {
  for (const o of OWN.sections) {
    const pool = [...o.ids.tactic, ...o.ids.defend, ...o.ids.positional];
    if (pool.length) SECTIONS['op:' + o.key] = { ...o, name:t(openingNames[o.key]||o.line,o.name), id: 'op:' + o.key, kind: 'opening', pool };
  }
  for (const L of OWN_PATTERNS) {
    const pool = OWN.patterns?.[L.key]?.ids || [];
    if (pool.length) SECTIONS['mp:' + L.key] = { ...t(russianLesson(L),L), id: 'mp:' + L.key, kind: 'mistake', pool, yours: OWN.patterns[L.key].yours || 0 };
  }
}
if (POS) for (const L of POSITIONAL_LESSONS) if (POS.themes?.[L.id]?.length) SECTIONS['pos:' + L.id] = { ...t(russianLesson(L),L), id: 'pos:' + L.id, kind: 'positional', group: 'Positional play', pool: POS.themes[L.id] };
const isOwn = id => P[id][3].startsWith('own ');
const ownKind = id => isOwn(id) ? P[id][3].split(' ')[1] : null;
const isPositional = id => P[id][3].startsWith('positional') || ownKind(id) === 'positional';
const explained = id => isOwn(id) || P[id][3].startsWith('positional');      // has a written explanation, no Lichess rating
const sectionFor = t => SECTIONS[t] || SECTIONS['pos:' + t] || SECTIONS['mp:' + t] || SECTIONS['op:' + t];
const KEY = 'openreps:tactics';
function loadState() {
  try { return { rating: 1400, srs: {}, themes: {}, learned: {}, wood: null, log: [], spot: { best: 0 }, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { return { rating: 1400, srs: {}, themes: {}, learned: {}, wood: null, log: [], spot: { best: 0 } }; }
}
let st = loadState();
if([...size.options].some(o=>+o.value===st.batchSize))size.value=st.batchSize;
size.onchange=()=>{st.batchSize=batchSize();save();home()};
const save = () => { try { persist(KEY, JSON.stringify(st)); } catch {} };
const themesOf = id => P[id][3].split(' ');
const ratingOf = id => P[id][2];

// spaced repetition per puzzle: stage -> next interval (days)
const INTERVALS = [0, 1, 3, 7, 16, 35, 80, 180];
function schedule(id, ok) {
  const s = st.srs[id] || { stage: 0, lapses: 0, seen: 0 };
  s.missed = !ok; s.seen++; s.last = Date.now();
  if (ok) { s.stage = Math.min(INTERVALS.length - 1, (s.stage || 0) + (s.seen === 1 ? 2 : 1)); }
  else { s.stage = 1; s.lapses++; }
  s.due = Date.now() + INTERVALS[s.stage] * DAY;
  st.srs[id] = s;
}
const dueIds = () => Object.entries(st.srs).filter(([id, s]) => s.due <= Date.now() && P[id]).sort((a, b) => a[1].due - b[1].due).map(([id]) => id);
function recordTheme(id, ok, ms, section) {
  const keys = themesOf(id).filter(t => LESSON_BY_ID[t]);
  if (isOwn(id)) { const [, , pat, sec] = themesOf(id); keys.push('mp:' + pat, 'op:' + sec); }
  else if (section && !keys.includes(section)) keys.push(section);
  for (const t of keys) {
    const r = st.themes[t] || { tries: 0, ok: 0, ms: 0 };
    r.tries++; if (ok) r.ok++; r.ms += Math.min(ms, 180000);
    st.themes[t] = r;
  }
}
function updateRating(id, ok) {
  const exp = 1 / (1 + 10 ** ((ratingOf(id) - st.rating) / 400));
  const k = st.log.length < 30 ? 40 : 20;   // settle quickly at first
  st.rating = Math.round(Math.max(400, st.rating + k * ((ok ? 1 : 0) - exp)));
}
const mastery = t => { const r = st.themes[t]; if (!r || !r.tries) return 0; return Math.min(1, r.tries / 25) * (r.ok / r.tries); };

// ---------------------------------------------------------------- board + puzzle player
const cg = Chessground($('#board'), {
  coordinates: true, animation: { duration: 220 }, highlight: { lastMove: true, check: true },
  movable: { free: false, showDests: true, events: { after: (o, d) => onMove(o, d) } }, premovable: { enabled: false },
  drawable: { enabled: true },
});
resizableBoard($('#board-wrap'));
new ResizeObserver(() => cg.redrawAll()).observe($('#board-wrap'));

let cur = null;   // { id, chess, moves[], ply, failed, hinted, start, onDone, color }
function dests(ch) { const d = new Map(); for (const m of ch.moves({ verbose: true })) { if (!d.has(m.from)) d.set(m.from, []); d.get(m.from).push(m.to); } return d; }
function sync(shapes = []) {
  const ch = cur.chess; const h = ch.history({ verbose: true }); const last = h[h.length - 1];
  const mine = ch.turn() === cur.color[0] && !cur.done;
  cg.set({ fen: ch.fen(), orientation: cur.color, turnColor: ch.turn() === 'w' ? 'white' : 'black', lastMove: last ? [last.from, last.to] : cur.lastMove,
    check: ch.inCheck() ? (ch.turn() === 'w' ? 'white' : 'black') : false, movable: { color: mine ? cur.color : undefined, dests: mine ? dests(ch) : new Map() } });
  cg.setAutoShapes(shapes);
}
const uciOf = m => m.from + m.to + (m.promotion || '');
function playUci(uci) { const m = cur.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); cur.ply++; return m; }

function startPuzzle(id, opts) {
  const [fen, mv] = P[id];
  const ch = new Chess(fen);
  const first = mv.split(' ');
  const color = ch.turn() === 'w' ? 'black' : 'white';   // the solver moves after the opponent's first move
  cur = { id, chess: ch, moves: first, ply: 0, failed: false, hinted: false, done: false, color, start: 0, ...opts };
  setTag(opts.showTheme ? tagChips(id, opts.showTheme) : '');
  setNote(opts.intro || '');
  setPrompt('');
  setActions([]);
  sync();
  const puzzle=cur;
  setTimeout(() => {
    if (cur!==puzzle) return;
    const m = playUci(cur.moves[0]);
    if (settings.haptics) haptic('move');
    sync();
    cur.start = Date.now();
    const who = color === 'white' ? 'White' : 'Black'; const n = Math.ceil((cur.moves.length - 1) / 2);
    const k = ownKind(id);
    if(session?.kind==='endgame'){
      setPrompt(color==='white'?t('Ход белых','White to move'):t('Ход чёрных','Black to move'),'info');
      setActions([{label:t('Подсказка','Hint'),onClick:hint},{label:t('Решение','Solution'),onClick:reveal}]);
      return;
    }
    const turn=color==='white'?t('Ход белых','White to move'):t('Ход чёрных','Black to move');
    const task=k==='defend'?'Найдите защиту от угрозы соперника.':k==='tactic'?'Найдите выигрыш.':isPositional(id)?'Найдите лучший позиционный ход.':'Найдите лучший ход.';
    setPrompt(opts.prompt || t(turn+'. '+task,(k === 'tactic' ? (n > 1 ? `${who} to move. There is a win here — it takes ${n} exact moves.` : `${who} to move. One move is far stronger than the rest, and it is not obvious.`)
      : k === 'defend' ? `${who} to move. Careful: only one move holds. Work out what they are threatening first.`
      : isPositional(id) ? `${who} to move. No tactic here — find the best positional move.` : `${who} to move — find the best move.`)), 'info');
    setActions([{ label:t('Подсказка',' Hint'), onClick: hint }, { label:t('Показать решение','Show solution'), onClick: reveal }]);
    void m;
  }, 650);
}
function onMove(orig, dest) {
  if (!cur || cur.done) return;
  if(cur.drill)return cur.drill(orig,dest);
  const want = cur.moves[cur.ply];
  const test = new Chess(cur.chess.fen());
  let m;
  try { m = test.move({ from: orig, to: dest, promotion: want?.slice(0, 4) === orig + dest && want[4] ? want[4] : 'q' }); } catch { sync(); return; }
  const lastMove = cur.ply === cur.moves.length - 1;
  const alt = lastMove && (P[cur.id][5] || []).includes(uciOf(m)) && uciOf(m) !== want;
  if (alt) cur.altPlayed = m.san;
  if (uciOf(m) === want || alt || (lastMove && test.isCheckmate())) {
    playUci(uciOf(m)); buzz(m.captured ? 'capture' : 'move'); sync();
    if (cur.ply >= cur.moves.length) return finish(true);
    setPrompt(t('Верно, продолжайте','✓ Good — keep going'), 'good');
    const puzzle=cur;
    setTimeout(() => { if (cur!==puzzle || cur.done) return; playUci(cur.moves[cur.ply]); sync(); if (cur.ply >= cur.moves.length) finish(true); else setPrompt(t('Снова ваш ход.','Your move again.'), 'info'); }, 450);
  } else {
    buzz('wrong');
    cur.failed = true;
    cg.set({ fen: test.fen(), lastMove: [orig, dest] });
    const wrap = $('#board-wrap'); wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake');
    const puzzle=cur;
    setTimeout(() => {if(cur===puzzle)sync()}, 400);
    if(session?.kind==='endgame'){
      setPrompt(t('Попробуйте другой ход или возьмите подсказку.','Try another move or ask for a hint.'),'bad');
      return;
    }
    const refute = P[cur.id][6]?.[uciOf(m)];
    setPrompt(t(esc(m.san)+' · Попробуйте ещё раз.'+(refute?' Возможный ответ — '+esc(refute):''),refute ? (ownKind(cur.id) === 'positional' ? `✗ ${esc(m.san)} is the natural move, but it is weaker. A likely continuation: ${esc(refute)}. Try again.` : `✗ ${esc(m.san)} is the tempting move, and it fails: ${esc(refute)}. Try again.`) : `✗ ${esc(m.san)} isn't it. Try again — or take a hint.`), 'bad');
  }
}
function hint() {
  if (!cur || cur.done) return;
  cur.hinted = true; cur.failed = true;
  const u = cur.moves[cur.ply];
  sync([{ orig: u.slice(0, 2), brush: 'blue' }]);
  if(session?.kind==='endgame')return setPrompt(t('Сделайте ход выделенной фигурой.','Move the highlighted piece.'),'info');
  const lesson = themesOf(cur.id).map(sectionFor).find(Boolean);
  setPrompt(t('Сделайте ход выделенной фигурой.','Move the highlighted piece.')+(lesson&&!isOwn(cur.id)?' · '+esc(lesson.name):''),'info');
}
async function reveal() {
  if (!cur || cur.done) return;
  cur.failed = true;
  const id = cur.id;
  while (cur && cur.id === id && cur.ply < cur.moves.length) { playUci(cur.moves[cur.ply]); sync(); await new Promise(r => setTimeout(r, 650)); }
  if (cur && cur.id === id) finish(false);
}
function finish(solvedLine) {
  cur.done = true;
  const ok = solvedLine && !cur.failed;
  const ms = Date.now() - cur.start;
  sync();
  const sanLine = (() => { const c = new Chess(P[cur.id][0]); return cur.moves.map((u, i) => { const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); return i === 0 ? null : m.san; }).filter(Boolean); })();
  if(session?.kind==='endgame'){
    setTag(t('Эндшпиль','Endgame'));
    setNote(esc(t('Решение','Solution')+' · '+sanLine.join(' ')));
    setPrompt(ok?t('Верно','Correct'):t('На повторение','Saved for review'),ok?'good':'bad');
    buzz(ok?'done':'wrong');
    cur.onDone?.({id:cur.id,ok,ms,hinted:cur.hinted});
    return;
  }
  setTag(tagChips(cur.id, true));
  const lessons = themesOf(cur.id).map(sectionFor).filter(Boolean);
  const why = t(notes[cur.id]||lessons[0]?.idea,P[cur.id][4]);
  setNote(`<p><b>${ok ? t('Решено','Solved!') : cur.altPlayed ? t('Лучший ход','Best move') : t('Решение','Solution')}:</b> ${esc(sanLine.join(' '))}</p>` +
    (cur.altPlayed ? `<p class="tx-small">${esc(cur.altPlayed)} · ${t('Тоже хороший ход','Also a good move')}</p>` : '') +
    (why ? why.split('\n').map(x => `<p>${esc(x)}</p>`).join('') : lessons[0] ? `<p>${esc(lessons[0].idea)}</p>` : '') +
    (isOwn(cur.id) ? `<p class="tx-small">${t('Партия с этим дебютом · уровень','Game in this opening · level')} ${ratingOf(cur.id)}</p>`
      : explained(cur.id) ? `<p class="tx-small">${t('Партия мастеров · уровень','Master game · level')} ${ratingOf(cur.id)}</p>`
      : `<p class="tx-small">${t('Рейтинг задачи','Puzzle rating')} ${ratingOf(cur.id)} · <a href="https://lichess.org/training/${cur.id}" target="_blank" rel="noopener">${t('Открыть на Lichess','Open on Lichess')}</a></p>`));
  if(!cur.keepPrompt)setPrompt(ok?t('Решено за ','Solved in ')+(ms/1000).toFixed(1)+t(' с','s'):t('Задача вернётся на повторение','Saved for review'),ok?'good':'bad');
  buzz(ok ? 'done' : 'wrong');
  cur.onDone?.({ id: cur.id, ok, ms, hinted: cur.hinted });
}
function tagChips(id, reveal) {
  if (!reveal) return '';
  const own = isOwn(id);
  const tags = own ? [...new Set(themesOf(id).slice(2))].filter(sectionFor) : themesOf(id).filter(t => sectionFor(t) || ['mateIn4', 'mateIn5', 'underPromotion', 'enPassant'].includes(t));
  const tag=k=>t(({mateIn4:'Мат в четыре хода',mateIn5:'Мат в пять ходов',underPromotion:'Слабое превращение',enPassant:'Взятие на проходе'})[k]||tagName(k),tagName(k));
  return tags.map(t => `<span class="tx-tag">${sectionFor(t)?.icon || ''} ${esc(sectionFor(t)?.name || tag(t))}</span>`).join('');
}
function setTag(h) { $('#tx-tag').innerHTML = h; }
function setNote(h) { $('#tx-note').innerHTML = h; }
function setPrompt(h, cls = '') { const p = $('#tx-prompt'); p.className = 'prompt ' + cls; p.innerHTML = h; }
function setActions(btns) {
  const box = $('#tx-actions'); box.innerHTML = '';
  for (const b of btns) { if (!b) continue; const el = document.createElement('button'); el.className = 'bbtn ' + (b.cls || ''); el.innerHTML = b.label; el.onclick = () => { buzz('tap'); b.onClick(); }; box.appendChild(el); }
}
function setProgress(i, n, label) { $('#tx-pbar').style.width = Math.max(3, (i / n) * 100) + '%'; $('#tx-count').textContent = label || `${Math.min(i + 1, n)}/${n}`; }

// ---------------------------------------------------------------- picking puzzles
const seenIds = () => new Set(Object.keys(st.srs));
function pickNew(themes, target, avoid = new Set(), spread = 150) {
  const seen = seenIds();
  for (const w of [spread, spread * 2, spread * 4, 3000]) {
    const pool = [];
    for (const t of themes) for (const id of THEME_IDS[t] || []) if (!seen.has(id) && !avoid.has(id) && Math.abs(ratingOf(id) - target) <= w) pool.push(id);
    if (pool.length) return pool[(Math.random() * pool.length) | 0];
  }
  return null;
}
// weakest-first weighting with variety: never the same lead theme twice in a row
function pickFromPool(pool, target, avoid = new Set()) {
  const seen = seenIds();
  for (const w of [200, 400, 800, 3000]) {
    const c = pool.filter(id => !seen.has(id) && !avoid.has(id) && Math.abs(ratingOf(id) - target) <= w);
    if (c.length) return c[(Math.random() * c.length) | 0];
  }
  return null;
}
function weightedThemes() {
  const learned = Object.keys(st.learned);
  const base = learned.length >= 3 ? learned : LESSONS.slice(0, 8).map(l => l.id);
  const all = LESSONS.map(l => l.id).filter(t => THEME_IDS[t]?.length);
  // mostly learned themes, some from everything (interleaving needs variety)
  const easy = OWN ? { mateIn1: 0.1, hangingPiece: 0.4 } : {};      // with a personal profile loaded, one-movers are mostly skipped
  return t => (base.includes(t) ? 3 : 1) * (1.6 - mastery(t)) * (all.includes(t) ? 1 : 0) * (easy[t] ?? 1);
}
function pickTheme(exclude) {
  const w = weightedThemes();
  const opts = LESSONS.map(l => l.id).filter(t => t !== exclude && THEME_IDS[t]?.length).map(t => [t, w(t)]).filter(x => x[1] > 0);
  let r = Math.random() * opts.reduce((a, b) => a + b[1], 0);
  for (const [t, x] of opts) { r -= x; if (r <= 0) return t; }
  return opts[0][0];
}

// ---------------------------------------------------------------- session runner
let session = null;  // { kind, queue: [ids], i, results: [], requeue: Map }
function runSession(kind, ids, opts = {}) {
  session = { kind, queue: [...ids], i: 0, results: [], opts, started: Date.now() };
  show('play');
  next();
}
function next() {
  const s = session;
  if (s.i >= s.queue.length) return endSession();
  const id = s.queue[s.i];
  const attempted=new Set(s.results.map(r=>r.id));
  const total=new Set(s.queue).size;
  const repeat=attempted.has(id);
  const progress=repeat?t('Повтор','Retry')+' · '+attempted.size+'/'+total:(attempted.size+1)+'/'+total;
  setProgress(attempted.size,total,s.opts.counter?.(s)??progress);
  const isReview = !!st.srs[id] && s.kind !== 'learn';
  startPuzzle(id, {
    showTheme: s.opts.showTheme ? true : false,
    intro: s.opts.introFor?.(id) || (isReview ? t('<p>Повторение знакомой позиции</p>','<p>Review a familiar position</p>') : ''),
    onDone: r => {
      s.results.push(r);
      const firstTime = !st.srs[id];
      if (s.kind !== 'woodpecker' || firstTime) { recordTheme(id, r.ok, r.ms, s.opts.section); }
      if (firstTime && s.kind !== 'woodpecker' && !explained(id)) updateRating(id, r.ok);
      schedule(id, r.ok);
      st.log.push({ id, ok: r.ok, ms: r.ms, t: Date.now(), k: s.kind }); if (st.log.length > 400) st.log.splice(0, st.log.length - 400);
      // missed: comes back 3 puzzles later in this session (retrieval practice), once
      if (!r.ok && s.kind !== 'woodpecker' && s.results.filter(x=>x.id===id).length===1 && !s.queue.slice(s.i + 1).includes(id)) s.queue.splice(Math.min(s.queue.length, s.i + 4), 0, id);
      s.opts.after?.(r);
      save();
      setActions([{ label: s.i + 1 >= s.queue.length ? t('Итоги →','Finish →') : t('Дальше →','Next →'), cls: 'primary', onClick: () => { s.i++; next(); } }]);
      if (r.ok && s.opts.autoNext) setTimeout(() => { if (session === s && cur?.id === id) { s.i++; next(); } }, 900);
    },
  });
}
function endSession() {
  const s = session;
  // A retry reinforces the move but cannot turn a miss into a first-try success.
  s.results=s.results.filter((r,i,all)=>all.findIndex(x=>x.id===r.id)===i);
  const n = s.results.length; const ok = s.results.filter(r => r.ok).length;
  const mins = ((Date.now() - s.started) / 60000).toFixed(1);
  if (ok / Math.max(1, n) >= 0.8 && settings.confetti) confetti();
  s.opts.onEnd?.(s);
  cur = null;
  cg.set({ fen: '8/8/8/8/8/8/8/8 w - - 0 1', lastMove: undefined }); cg.setAutoShapes([]);
  if(s.kind==='endgame'){
    setTag(t('Эндшпиль','Endgame'));
    setNote(esc(t('Без ошибок','Solved cleanly')+' · '+ok+'/'+n));
    setPrompt('');
    setActions([{label:t('К тактике','Back to tactics'),cls:'primary',onClick:home},
      {label:t('Ещё подход','Another round'),onClick:s.opts.again}]);
    setProgress(1,1,t('Готово','Done'));
    return;
  }
  setTag(''); setNote(`<p><b>${t('Серия завершена','Session complete')}</b> ${ok}/${n} ${t('с первой попытки за','first try in')} ${mins} ${t('мин. Рейтинг задач','min. Tactics rating')} <b>${st.rating}</b>.</p>${s.opts.summary ? s.opts.summary(s) : ''}`);
  setPrompt('');
  setActions([{ label:t('К тактике','Back to tactics'), cls: 'primary', onClick: () => home() }, s.opts.again && { label:t('Ещё серия','Another round'), onClick: s.opts.again }]);
  setProgress(1,1,t('Готово','Done'));
}

// ---------------------------------------------------------------- modes
function mixed() {
  const due = dueIds().slice(0, Math.ceil(batchSize()*.4));
  const ids = [...due];
  let lastTheme = null;
  const avoid = new Set(ids);
  const personal = Object.values(SECTIONS).filter(x => x.kind !== 'pattern');
  let guard = 0;
  while (ids.length < batchSize() && guard++ < batchSize()*10) {
    let id = null, t = null;
    if (personal.length && Math.random() < 0.45) {
      // the player's own openings first (more where they make more mistakes), then mistake patterns, then master positions
      const w = personal.map(x => [x, (1.6 - mastery(x.id)) * (x.kind === 'opening' ? 1 + Math.min(4, (x.mistakes || 0) / 6) : x.kind === 'mistake' ? 0.6 : 0.3)]);
      let r = Math.random() * w.reduce((a, b) => a + b[1], 0);
      const sec = (w.find(x => (r -= x[1]) <= 0) || w[0])[0];
      id = pickFromPool(sec.pool, st.rating, avoid); t = sec.id;
    } else { t = pickTheme(lastTheme); id = pickNew([t], st.rating, avoid); }
    if (!id) continue;
    ids.splice((Math.random() * (ids.length + 1)) | 0, 0, id);   // interleave new with reviews
    avoid.add(id); lastTheme = t;
  }
  if(ids.length<batchSize()){
    for(const id of Object.keys(st.srs).filter(id=>P[id]&&!avoid.has(id)).sort((a,b)=>st.srs[a].due-st.srs[b].due)){
      ids.push(id);
      if(ids.length===batchSize())break;
    }
  }
  runSession('mixed', ids, { showTheme: false, again: mixed });
}

function learnTheme(topic, sub) {
  const L = SECTIONS[topic];
  const seen = seenIds();
  const all = !sub ? L.pool : L.kind === 'opening' ? L.ids[sub] : L.pool.filter(id => themesOf(id).includes(sub));
  const personal = L.kind === 'opening' || L.kind === 'mistake';
  const pool = all.filter(id => !seen.has(id));
  // Prefer unseen positions, then fill the round with reviews.

  let ids = [];
  const n = Math.min(batchSize(),all.length);
  if (personal) {
    // easier first, but never in a fixed order
    ids = [...pool].sort((a, b) => ratingOf(a) + Math.random() * 250 - ratingOf(b) - Math.random() * 250).slice(0, n);
  } else {
    // a gentle ramp: from below your rating up to it
    const pickNear = r => { let best = null; for (const id of pool) if (!best || Math.abs(ratingOf(id) - r) < Math.abs(ratingOf(best) - r)) best = id; if (best) pool.splice(pool.indexOf(best), 1); return best; };
    for (let k = 0; k < n; k++) { const id = pickNear(st.rating - 350 + k * 400 / n + (Math.random() - 0.5) * 60); if (id) ids.push(id); }
  }
  if(ids.length<n){
    const reviews=all.filter(id=>seen.has(id)&&!ids.includes(id)).sort((a,b)=>st.srs[a].due-st.srs[b].due);
    ids.push(...reviews.slice(0,n-ids.length));
  }
  if(!ids.length)return;
  const name = !sub ? L.name : L.kind === 'opening' ? `${OWN_KINDS[sub].name} · ${L.name}` : `${LESSON_BY_ID[sub]?.name || sub} in the ${L.name}`;
  const pass = s => s.results.filter(r => r.ok).length >= Math.ceil(s.results.length * 0.6);
  runSession('learn', ids, {
    section: topic,
    showTheme: L.kind === 'pattern',
    introFor: () => `<p class="tx-small">${esc(L.icon)} <b>${esc(name)}</b></p>`,
    onEnd: s => { if (pass(s)) { st.learned[topic] = Date.now(); save(); } },
    summary: s => pass(s)?t('<p>Тема зачтена. Пропущенные задачи вернутся в смешанной серии.</p>','<p>Passed. Missed puzzles return in mixed training.</p>'):'<p>'+t('Цель на следующий подход','Next target')+' · '+Math.ceil(s.results.length*.6)+'/'+s.results.length+'</p>',
    again: () => learnTheme(topic, sub),
  });
}

// Woodpecker: one fixed set of 120 puzzles a bit below your level, solved in cycles
const WOOD_SIZE = 120;
function woodpecker() {
  if (!st.wood) {
    const core = ['hangingPiece', 'fork', 'pin', 'skewer', 'discoveredAttack', 'trappedPiece', 'capturingDefender', 'deflection', 'attraction', 'backRankMate', 'mateIn1', 'mateIn2', 'doubleCheck', 'intermezzo', 'promotion', 'xRayAttack', 'clearance', 'interference', 'smotheredMate', 'sacrifice'];
    const set = new Set();
    let k = 0;
    while (set.size < WOOD_SIZE && k < 5000) {
      const t = core[k % core.length]; k++;
      const pool = (THEME_IDS[t] || []).filter(id => !set.has(id) && ratingOf(id) >= st.rating - 450 && ratingOf(id) <= st.rating - 50 && P[id][1].split(' ').length <= 6);
      if (pool.length) set.add(pool[(Math.random() * pool.length) | 0]);
    }
    st.wood = { set: [...set], cycle: 1, idx: 0, cycles: [], cur: { start: Date.now(), ms: 0, ok: 0 } };
    save();
  }
  openWoodSheet();
}
function openWoodSheet() {
  const w = st.wood;
  const rows = w.cycles.map((c, i) => `<tr><td>${t('Цикл','Cycle')} ${i + 1}</td><td>${Math.round(c.ms / 60000)}${t(' мин',' min')}</td><td>${Math.round(c.ok / w.set.length * 100)}%</td></tr>`).join('');
  const target = w.cycles.length ? Math.round(w.cycles[w.cycles.length - 1].ms / 2 / 60000) : null;
  openSheet('Woodpecker cycles', `
    <p>${t('Задач в наборе — '+w.set.length+'. Пройдите его несколько раз. Попробуйте сократить время вдвое, сохранив точность.',`The same <b>${w.set.length} puzzles</b>, solved again and again. Each cycle you'll recognise more instantly — aim to finish each cycle in about <b>half the time</b> of the last.` )}</p>
    <div class="tstats"><div class="ttile"><small>${t('Цикл','Cycle')}</small><b>${w.cycle}</b></div><div class="ttile"><small>${t('Пройдено','Progress')}</small><b>${w.idx}/${w.set.length}</b></div><div class="ttile"><small>${t('Цель','Target')}</small><b>${target ? target + t(' мин',' min') : t('Точность','Accuracy')}</b></div></div>
    ${rows ? `<table class="tx-table"><tr><th></th><th>${t('Время','Time')}</th><th>${t('Точность','Accuracy')}</th></tr>${rows}</table>` : ''}
    <div class="action-row" style="margin-top:14px"><button class="big-btn" id="wood-go">${w.idx ? t('Продолжить цикл','Continue cycle') : t('Начать цикл','Start cycle')} ${w.cycle} →</button></div>
    <p class="small-note"><button class="abtn" id="wood-reset">${t('Собрать новый набор','Build a new set')}</button><br>${t('После подтверждения текущий набор и история его циклов будут заменены.','After confirmation, this replaces the current set and its cycle history.')}</p>`, (box, close) => {
    box.querySelector('#wood-go').onclick = () => { close(); woodRun(); };
    box.querySelector('#wood-reset').onclick = () => { if (confirm(t('Начать заново с новым набором задач?','Start over with a new Woodpecker set?'))) { st.wood = null; save(); close(); woodpecker(); } };
  });
}
function woodRun() {
  const w = st.wood;
  const ids = w.set.slice(w.idx, w.idx + batchSize());
  const resumeAt = w.idx;
  runSession('woodpecker', ids, {
    showTheme: false, autoNext: true,
    counter: s => `${resumeAt + s.i + 1}/${w.set.length}`,
    after: r => { w.idx++; w.cur.ms += r.ms; if (r.ok) w.cur.ok++; if (w.idx >= w.set.length) { w.cycles.push({ ms: w.cur.ms, ok: w.cur.ok }); w.cycle++; w.idx = 0; w.cur = { start: Date.now(), ms: 0, ok: 0 }; toast(t('Цикл завершён','Cycle complete!')); } },
    summary: () => `<p>${t('Цикл','Cycle')} ${w.cycle} · ${w.idx}/${w.set.length}</p>`,
    again: woodRun,
  });
}

// Spot the pattern: 8 seconds to name the motif
const SPOT = ['fork', 'pin', 'skewer', 'discoveredAttack', 'doubleCheck', 'backRankMate', 'smotheredMate', 'deflection', 'attraction', 'trappedPiece', 'hangingPiece', 'capturingDefender', 'promotion', 'interference', 'clearance', 'intermezzo'];
function spot() {
  const limit=batchSize();
  const used=new Set();
  let streak = 0, n = 0, right = 0;
  show('play');
  const round = () => {
    n++;
    const themes=SPOT.filter(key=>THEME_IDS[key]?.some(id=>!used.has(id)));
    const theme=themes[Math.floor(Math.random()*themes.length)];
    const remaining=THEME_IDS[theme].filter(id=>!used.has(id));
    const near=remaining.filter(id=>Math.abs(ratingOf(id)-st.rating)<400);
    const pool=near.length?near:remaining;
    const id=pool[Math.floor(Math.random()*pool.length)];
    used.add(id);
    const tags = themesOf(id);
    const correct = SPOT.find(x => tags.includes(x)) || theme;
    const distract = SPOT.filter(x => !tags.includes(x)).sort(() => Math.random() - 0.5).slice(0, 3);
    const options = [correct, ...distract].sort(() => Math.random() - 0.5);
    setProgress(n-1,limit);
    startPuzzle(id, { showTheme: false, keepPrompt: true, prompt:t('Какой приём ведёт к победе?','What pattern wins here?'), onDone: () => {} });
    setActions([]);
    const box = $('#tx-options'); box.classList.remove('hidden');
    let left = 8, answered = false;
    const activePuzzle=cur;
    const timer = setInterval(() => { if(cur!==activePuzzle)return clearInterval(timer); left--; $('#tx-note').innerHTML = `<p class="tx-timer">${'●'.repeat(Math.max(0, left))}${'○'.repeat(8 - Math.max(0, left))}</p>`; if (left <= 0) answer(null); }, 1000);
    box.innerHTML = options.map(o => `<button class="tx-opt" data-o="${o}">${LESSON_BY_ID[o].icon} ${esc(SECTIONS[o].name)}</button>`).join('');
    const answer = async o => {
      if (answered) return; answered = true; clearInterval(timer);
      const ok = o === correct;
      if (ok) { streak++; right++; buzz('done'); } else { streak = 0; buzz('wrong'); }
      st.spot.best = Math.max(st.spot.best || 0, streak); save();
      box.querySelectorAll('.tx-opt').forEach(b => b.classList.add(b.dataset.o === correct ? 'right' : b.dataset.o === o ? 'wrong' : 'dim'));
      setPrompt(ok ? `✓ ${esc(SECTIONS[correct].name)}!` : `✗ ${t('Верный ответ','Correct answer')} · <b>${esc(SECTIONS[correct].name)}</b>`, ok ? 'good' : 'bad');
      cur.failed = true; await reveal();
      setTag(tagChips(id, true));
      box.classList.add('hidden');
      setActions([{ label: n >= limit ? t('Итоги','Finish') : t('Дальше →','Next →'), cls: 'primary', onClick: () => n >= limit ? done() : round() }]);
    };
    box.querySelectorAll('.tx-opt').forEach(b => b.onclick = () => answer(b.dataset.o));
  };
  const done = () => { $('#tx-options').classList.add('hidden'); cur = null; setTag(''); setNote(`<p><b>${right}/${limit}</b> ${t('верно. Лучшая серия','correct. Best streak')} <b>${st.spot.best}</b>.</p>`); setPrompt(''); setActions([{ label:t('К тактике','Back to tactics'), cls: 'primary', onClick: home }, { label:t('Ещё раз','Play again'), onClick: spot }]); };
  round();
}

// ---------------------------------------------------------------- views
let homeScroll=0,returnTopic;
function show(view) {
  if(view!=='home'&&!$('#home').classList.contains('hidden')){
    homeScroll=window.scrollY;
    returnTopic=document.activeElement?.dataset.t;
  }
  for (const v of ['home', 'lesson', 'play']) $('#' + v).classList.toggle('hidden', v !== view);
  if (view === 'play') requestAnimationFrame(() => cg.redrawAll());
  if(view==='home'&&returnTopic)document.querySelector('[data-t="'+CSS.escape(returnTopic)+'"]')?.focus({preventScroll:true});
  window.scrollTo(0,view==='home'?homeScroll:0);
}
function suggestions(){
  const pick=recommend(st.log,P,LESSON_BY_ID,THEME_IDS,st.rating);
  const box=$('#suggestion');
  box.hidden=!pick;
  if(!pick)return;
  box.querySelector('b').textContent=t('Сегодня · ','Today · ')+SECTIONS[pick.theme].name;
  box.querySelector('small').textContent=t('Ошибок по теме за последние 50 задач: ','Misses in this theme over the last 50 puzzles: ')+pick.misses+'/'+pick.total;
  box.querySelector('button').textContent=t('Тренировать','Practice')+' · '+pick.ids.length;
  box.querySelector('button').onclick=()=>runSession('focus',pick.ids);
}

function setupDrills(){
  const select=$('#drill-course');

  for(const c of courses)select.add(new Option(title(c),c.id));
  const last=localStorage.getItem('tempo:last');
  if(courses.some(c=>c.id===last))select.value=last;
  const start=$('#course-start');
  const launch=$('#ending-start');
  const reset=()=>{
    start.textContent=t('Тактика дебюта','Opening tactics');
    launch.textContent=t('Окончания','Endgames')+' · Syzygy';
  };
  reset();
  start.disabled=launch.disabled=false;
  select.setAttribute('aria-label',t('Дебют','Opening'));
  start.onclick=async()=>{
    start.disabled=select.disabled=launch.disabled=true;
    start.textContent=t('Подбираем позиции…','Finding positions…');
    try{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const items=await courseDrills(select.value);
      if(!items.length)return toast(t('Нет подходящих позиций. Выберите другой курс.','No matching positions. Try another course.'));
      playDrills(queue(items).slice(0,batchSize()));
    }catch{toast(t('Не удалось открыть курс','Could not load the course'))}
    finally{start.disabled=select.disabled=launch.disabled=false;reset()}
  };
  launch.onclick=()=>playDrills(endingQueue().slice(0,batchSize()));
}
function personalPractice(){
  const button=$('#game-drills');
  const saved=queue(gameDrills());
  button.hidden=!saved.length;
  if(!saved.length)return;
  const data=drillHistory();
  const due=saved.filter(item=>data[item.key]?.due<=Date.now());
  const pending=[...due,...saved.filter(item=>!data[item.key])];
  const batch=(pending.length?pending:saved).slice(0,batchSize());
  button.textContent=t('Мои партии','My games')+' · '+(pending.length?
    t('К разбору','To practise')+' '+pending.length:t('Повторить','Review'))+' →';
  button.onclick=()=>playDrills(batch);
}

function playDrills(items){
  show('play');
  session=null;
  let index=0,score=0;
  function nextItem(){
    const item=items[index];
    if(!item){
      setPrompt(t('С первой попытки','First try')+' · '+score+'/'+items.length,'good');
      setTag('');setNote('');
      setActions([{label:t('К тактике','Back to tactics'),cls:'primary',onClick:home},
        {label:t('Ещё раз','Again'),onClick:()=>playDrills(queue(items))}]);
      return;
    }
    const chess=new Chess(item.fen);
    const color=chess.turn()==='w'?'white':'black';
    const options=chess.moves({verbose:true}).filter(m=>item.answers.includes(uciOf(m)));
    const best=options.find(m=>uciOf(m)===item.answers[0])||options[0];
    const side=color==='white'?t('Ход белых','White to move'):t('Ход чёрных','Black to move');
    const target=item.engine?t('Найдите ход, выбранный Stockfish.','Find the move Stockfish chose.'):item.goal?t('Найдите ход, сохраняющий результат.','Find a move that preserves the result.'):t('Сыграйте ход из курса.','Play a move from the course.');
    cur={id:'drill:'+index,chess,color,drill:move,moves:item.answers,ply:0};
    setProgress(index,items.length);
    setTag('<span class="tx-tag">'+esc(item.title)+'</span>');
    setNote(esc(item.reply?t("Ответ","Reply")+" · "+item.reply+" · "+target:target));
    setPrompt(side,'info');
    sync();
    let clean=true;
    const actions=()=>setActions([
      {label:t('Подсказка','Hint'),onClick:()=>{
        clean=false;sync([{orig:best.from,dest:best.to,brush:'green'}]);
      }},
      {label:t('Решение','Solution'),onClick:()=>{clean=false;finishItem(best)}}
    ]);
    actions();
    function move(from,to){
      const legal=chess.moves({verbose:true}).filter(m=>m.from===from&&m.to===to);
      if(!legal.length)return sync();
      if(legal.length===1)return check(legal[0]);
      cur.done=true;sync();
      setPrompt(t('Выберите фигуру','Choose promotion'));
      setActions(legal.map(m=>({label:esc(m.san),onClick:()=>{cur.done=false;check(m)}})));
    }
    function check(m){
      if(item.answers.includes(uciOf(m)))return finishItem(m);
      clean=false;buzz('wrong');sync();actions();
      setPrompt(esc(m.san)+' · '+(item.engine?t('Движок выбрал другой ход. Попробуйте ещё.','The engine preferred a different move. Try again.'):item.goal?t('Результат ухудшается. Попробуйте ещё.','This worsens the result. Try again.'):t('Другой ход в курсе. Попробуйте ещё.','Outside this repertoire. Try again.')),'bad');
    }
    function finishItem(m){
      chess.move(m.san);cur.done=true;sync();
      if(clean)score++;
      const progress=recordDrill(item,clean);
      setPrompt(esc(m.san)+' · '+(clean?t('Верно','Correct'):t('На повторение','Saved for review')),clean?'good':'info');
      const result=item.variations?.get(uciOf(m))||item;
      if(result.title)setTag('<span class="tx-tag">'+esc(result.title)+'</span>');
      const review=clean&&item.engine?'<br>'+esc(t('Повторить','Review')+' · '+new Date(progress.due).toLocaleDateString()):'';
      setNote(esc(result.note)+review+(options.length>1?'<br>'+esc(t('Подходящие ходы','Accepted moves')+' · '+options.map(m=>m.san).join(', ')):''));
      setActions([{label:index+1===items.length?t('Итоги','Results'):t('Дальше','Next'),cls:'primary',onClick:()=>{index++;nextItem()}},
        item.goal&&!chess.isGameOver()&&{label:t('Продолжить с Syzygy','Play on with Syzygy'),onClick:async()=>{
          const active=cur,requested=index;
          const again={label:t('Дальше','Next'),onClick:()=>{index++;nextItem()}};
          const previous=[...$('#tx-actions').children];
          setActions([again]);
          setPrompt(t('Ищу ответ…','Finding a reply…'),'info');
          try{
            const game=new Chess(chess.fen());
            const next=await continuation(game,item.goal);
            if(active!==cur||requested!==index)return;
            if(next.terminal){
              cur.chess=game;sync();
              setPrompt(next.reply+' · '+t('Ничья','Draw'),'good');
              return;
            }
            const later=items.findIndex((entry,i)=>i>index&&entry.key===next.fen);
            if(later>=0)items.splice(later,1);
            items.splice(index+1,0,{...item,...next,key:next.fen,note:t('Результат сохранён','Result preserved')});
            index++;nextItem();
          }catch{
            if(active!==cur||requested!==index)return;
            setPrompt(t('Нет связи с Syzygy. Повторите запрос или перейдите дальше.','Syzygy unavailable. Retry or go to the next exercise.'),'info');
            $('#tx-actions').replaceChildren(...previous);
          }
        }},
        result.theme&&THEME_IDS[result.theme]?.length&&{label:t('Ещё по теме','More like this'),onClick:()=>{
          const ids=[...THEME_IDS[result.theme]].sort((a,b)=>Math.abs(ratingOf(a)-st.rating)-Math.abs(ratingOf(b)-st.rating));
          runSession('focus',ids.slice(0,5));
        }},
        result.href&&{label:t('Открыть вариант','Open line'),onClick:()=>location.assign(result.href)}]);
    }
  }
  nextItem();
}

function missedPractice() {
  const box = $('#missed');
  box.replaceChildren();
  // A first failure and a first recovery both have stage 1. Track the result explicitly.
  const latest = new Map(st.log.map(r=>[r.id,r.ok]));
  const ids = Object.keys(st.srs).filter(id=>P[id] && (st.srs[id].missed ?? (latest.get(id)===false)))
    .sort((a,b)=>st.srs[a].last-st.srs[b].last);
  if (!ids.length) return;
  const groups = new Map();
  for (const id of ids) for (const theme of new Set(themesOf(id))) {
    const lesson = sectionFor(theme);
    if (!lesson) continue;
    if (!groups.has(lesson.name)) groups.set(lesson.name,[]);
    groups.get(lesson.name).push(id);
  }
  const list = [ids,...groups.values()];
  const select = document.createElement('select');
  select.setAttribute('aria-label',t('Тема ошибок','Missed theme'));
  [t('Все темы','All themes'),...groups.keys()].forEach((name,i)=>
    select.add(new Option(name+' · '+list[i].length,i)));
  const start = document.createElement('button');
  start.className = 'bbtn primary';
  start.textContent = t('Повторить ошибки','Retry mistakes');
  start.onclick = ()=> runSession('mistakes',list[select.value].slice(0,batchSize()));
  box.append(select,start);
}
function endgameTraining(){
 const box=$('#endgame-training');
 const pool=THEME_IDS.endgame;
 const categories=[
  ['all',t('Все окончания','All endgames')],
  ['pawnEndgame',t('Пешечные','Pawn endings')],
  ['rookEndgame',t('Ладейные','Rook endings')],
  ['queenEndgame',t('Ферзевые','Queen endings')],
  ['queenRookEndgame',t('Ферзь против ладьи','Queen and rook')],
  ['knightEndgame',t('Коневые','Knight endings')],
  ['bishopEndgame',t('Слоновые','Bishop endings')],
  ['missed',t('Мои ошибки','My mistakes')]
 ];
 const previous=box.querySelector('select')?.value;
 const previousGoal=box.querySelectorAll('select')[1]?.value;
 box.innerHTML=`<summary>${t('Тренировка эндшпиля','Endgame training')} · ${pool.length}</summary>
 <p>${t('Задачи Lichess. Сначала повторения, затем новые позиции по вашему рейтингу.','Lichess puzzles. Due reviews first, then new positions near your rating.')}</p>
 <div><select aria-label="${t('Тип окончания','Ending type')}"></select><button id="endgame-go">${t('Начать','Start')}</button></div>
 <small></small><h3>Syzygy</h3>
 <p>${t('14 позиций и их зеркальные варианты. Все ходы, сохраняющие результат, засчитываются. Для продолжения нужна сеть.','14 positions and their reflections. All result-preserving moves count. Continuing requires a connection.')}</p>
 <div><select aria-label="${t('Цель Syzygy','Syzygy goal')}"></select><button id="syzygy-go">${t('Практика Syzygy','Syzygy practice')}</button></div>`;
 const [type,goal]=box.querySelectorAll('select');
 const go=$('#endgame-go');
 const groups=new Map();
 for(const [id,name] of categories){
  const ids=pool.filter(key=>id==='all'||(id==='missed'?st.srs[key]?.missed:themesOf(key).includes(id)));
  groups.set(id,ids);
  type.add(new Option(name+' · '+ids.length,id));
 }
 if(groups.has(previous))type.value=previous;
 type.onchange=()=>{
  const ids=groups.get(type.value);
  go.disabled=!ids.length;
  go.textContent=t('Начать','Start')+' · '+Math.min(ids.length,batchSize());
  const solved=ids.filter(id=>st.srs[id]&&!st.srs[id].missed).length;
  box.querySelector('small').textContent=ids.length?t('Решено при последней попытке','Solved on last attempt')+' · '+solved+' / '+ids.length:t('Ошибок для повтора пока нет.','No missed puzzles to repeat yet.');
 };
 type.onchange();
 function begin(){
  const ids=groups.get(type.value);
  const priority=id=>!st.srs[id]?1:st.srs[id].due<=Date.now()?0:2;
  const distance=id=>Math.abs(ratingOf(id)-st.rating);
  const selected=[...ids].sort((a,b)=>priority(a)-priority(b)||distance(a)-distance(b)).slice(0,batchSize());
  if(selected.length)runSession('endgame',selected,{again:begin,introFor:()=>t('Эндшпиль · найдите лучшее продолжение.','Endgame · find the best continuation.')});
 }
 go.onclick=begin;
 for(const [id,label] of [['win',t('Реализовать перевес','Convert a win')],['draw',t('Удержать ничью','Hold a draw')]]){
  goal.add(new Option(label+' · '+endingQueue().filter(x=>x.goal===id).length,id));
 }
 if(previousGoal)goal.value=previousGoal;
 const syzygy=$('#syzygy-go');
 const selected=()=>endingQueue().filter(x=>x.goal===goal.value).slice(0,batchSize());
 goal.onchange=()=>{syzygy.textContent=t('Практика Syzygy','Syzygy practice')+' · '+selected().length};
 goal.onchange();
 syzygy.onclick=()=>playDrills(selected());
}

function home() {
  endgameTraining();
  personalPractice();
  missedPractice();
  suggestions();
  const stats=drillHistory();
  $('#ending-score').textContent=t('Решено без подсказок','Solved unaided')+' · '+endings.filter(item=>stats[item.key]?.ok).length+'/'+endings.length;
  session = null; cur = null; $('#tx-options').classList.add('hidden');
  const due = dueIds().length;
  const last = st.log.slice(-50); const acc = last.length ? Math.round(last.filter(r => r.ok).length / last.length * 100) : null;
  const available=new Set([...Object.values(SECTIONS).flatMap(l=>l.pool),...THEME_IDS.endgame]);
  const attempted=[...available].filter(id=>st.srs[id]).length;
  $('#stats').innerHTML = `<div class="tstats"><div class="ttile"><small>${t('Рейтинг задач','Tactics rating')}</small><b>${st.rating}</b></div><div class="ttile"><small>${t('Повторить','Due reviews')}</small><b>${due}</b></div><div class="ttile"><small>${t('Верно','Correct')}</small><b>${acc===null?'—':acc+'%'}</b></div></div>
    <p class="tx-small">${t('Пройдено позиций','Positions tried')} · ${attempted} / ${available.size} · ${t('Последние попытки','Recent attempts')} · ${last.length}</p>`;
  $('#mixed-sub').textContent=due?t('На повторение','Due for review')+' · '+due:t('Новые задачи без подсказки темы','New puzzles with hidden themes');
  $('#wood-sub').textContent=st.wood?t('Цикл','Cycle')+' '+st.wood.cycle+' · '+st.wood.idx+'/'+st.wood.set.length:t('Повторяйте один набор из 120 задач','Repeat the same set of 120 puzzles');
  const lessons=LESSONS.filter(l=>THEME_IDS[l.id]?.length);
  $('#learned-count').textContent=lessons.filter(l=>st.learned[l.id]).length+'/'+lessons.length+' '+t('изучено','learned');
  const tile = l => {
    const total=l.pool.length;
    const solved=l.pool.filter(id=>st.srs[id]?.missed===false).length;
    const m=solved/total;
    return `<button class="tx-pat ${st.learned[l.id] ? 'learned' : ''} ${l.kind}" data-t="${l.id}"><span class="ic">${l.icon}</span><b>${esc(l.name)}</b><small>${t('Верно при последней попытке','Correct on last try')} · ${solved}/${total}</small><span class="mbar"><i style="width:${m*100}%"></i></span></button>`;
  };
  const secs = Object.values(SECTIONS);
  const ops = secs.filter(x => x.kind === 'opening');
  const mps = secs.filter(x => x.kind === 'mistake').sort((a, b) => b.yours - a.yours);
  const poss = secs.filter(x => x.kind === 'positional');
  let personalHtml = '';
  if (OWN) {
    const o = OWN.overall;
    personalHtml += `<div class="tx-report"><h2>${t('Последние партии в рапид','Recent rapid games')} · ${o.games}</h2><p>${esc(t('Победы · ничьи · поражения — '+[o.wins,o.draws,o.losses].join(' / '),o.headline))}</p><button class="tx-link" id="report-more">${t('Подробнее','Full breakdown')} ›</button></div>`;
    for (const [side, title] of [['white',t('Ваши дебюты за белых','Your openings as White')],['black',t('Ваши дебюты за чёрных','What you face as Black')]]) {
      const list = ops.filter(x => x.side === side).sort((a, b) => (b.recent || 0) - (a.recent || 0) || (b.games || 0) - (a.games || 0));
      if (list.length) personalHtml += `<div class="sec-h"><h2>${title}</h2><span>${t('Из партий вашего репертуара','Built from games in your own lines')}</span></div><div class="tx-grid wide">${list.map(x => tile(x, `${x.recent ? x.recent + ' recent game' + (x.recent > 1 ? 's' : '') + ' · ' : ''}${x.pool.length} exercises`)).join('')}</div>`;
    }
    if (mps.length) personalHtml += `<div class="sec-h"><h2>${t('Типичные ошибки','Your mistake patterns')}</h2><span>${t('Сначала самые частые','Most frequent in your games first')}</span></div><div class="tx-grid">${mps.map(x => tile(x, `${x.yours}× in your games · ${x.pool.length}`)).join('')}</div>`;
  }
  if (poss.length) personalHtml += `<div class="sec-h"><h2>${t('Позиционная игра · партии мастеров','Positional play · master games')}</h2><span>${t('Тихие ходы с пояснениями','Quiet moves explained')}</span></div><div class="tx-grid">${poss.map(o => tile(o, `${o.pool.length} position${o.pool.length === 1 ? '' : 's'}`)).join('')}</div>`;
  $('#personal').innerHTML = personalHtml;
  $('#personal').querySelectorAll('.tx-pat').forEach(b => b.onclick = () => lesson(b.dataset.t));
  if ($('#report-more')) $('#report-more').onclick = report;
  const groups = [...new Set(lessons.map(l => l.group))];
  $('#patterns').innerHTML = groups.map(g => `<h3 class="tx-group">${esc(t(groupsRu[g]||g,g))}</h3><div class="tx-grid">${lessons.filter(l => l.group === g).map(l => tile(SECTIONS[l.id])).join('')}</div>`).join('');
  $('#patterns').querySelectorAll('.tx-pat').forEach(b => b.onclick = () => lesson(b.dataset.t));
  search.oninput=()=>{
    const q=search.value.trim().toLowerCase();
    for(const group of document.querySelectorAll('#patterns .tx-grid')){
      for(const b of group.children)b.hidden=![b.querySelector('b').textContent,LESSON_BY_ID[b.dataset.t].name,topicNames[b.dataset.t]].some(name=>name?.toLowerCase().includes(q));
      group.hidden=group.previousElementSibling.hidden=!group.querySelector('button:not([hidden])');
    }
    $('#no-patterns').hidden=!!document.querySelector('#patterns button:not([hidden])');
  };
  search.oninput();
  show('home');
}
const patName = k => SECTIONS['mp:'+k]?.name || OWN_PATTERNS.find(p => p.key === k)?.name || k;
function patBars(by) {
  const rows = Object.entries(by || {}).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]); const max = Math.max(1, ...rows.map(x => x[1]));
  return rows.length ? `<div class="tx-bars">${rows.map(([k, n]) => `<div><span>${esc(patName(k))}</span><i><b style="width:${n / max * 100}%"></b></i><em>${n}</em></div>`).join('')}</div>` : '';
}
function report() {
  const o = OWN.overall;
  if(t(true,false))return openSheet('Партии в рапид · '+o.games,`<p>Победы · ничьи · поражения — ${o.wins} / ${o.draws} / ${o.losses}</p><p>Рейтинг ${o.ratingFrom} → ${o.ratingTo}</p><h3>Типичные ошибки</h3>${patBars(o.byPattern)}`);
  openSheet(`Your last ${o.games} rapid games`, `
    <p>${o.wins} wins, ${o.draws} draws, ${o.losses} losses · rating ${o.ratingFrom} → ${o.ratingTo}</p>
    ${o.summary.map(x => `<p>${esc(x)}</p>`).join('')}
    <h3>Mistakes by kind</h3>${patBars(o.byPattern)}
    ${o.habits?.length ? `<h3>Habits that recur in every opening</h3><ul>${o.habits.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    <h3>When they happen</h3><p>${esc(o.when)}</p>
    <p class="tx-small">Every one of your moves was checked with Stockfish. Only counts and descriptions are stored here: none of your own positions are used as exercises.</p>`);
}
function lesson(topic) {
  const L = SECTIONS[topic]; const r = st.themes[topic];
  const n=Math.min(batchSize(),L.pool.length);
  let body = '', go = '', note = '';
  if (L.kind === 'opening') {
    const rec = L.record ? `${L.record[0]}W ${L.record[1]}D ${L.record[2]}L` : '';
    body = `<p class="tx-line">${esc(L.line)}</p>
      <p class="tx-small">You play this as <b>${esc(L.side)}</b>${L.recent ? ` · ${L.recent} rapid game${L.recent > 1 ? 's' : ''} in the last 30 days (${rec})` : ''}${L.games ? ` · ${L.games} games in six months` : ''}.</p>
      ${L.summary?.length ? `<h3>What goes wrong for you here</h3>${L.summary.map(x => `<p>${esc(x)}</p>`).join('')}${patBars(L.byPattern)}` : ''}
      ${L.focus?.length ? `<h3>What to look for</h3><ul>${L.focus.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <h3>Practise</h3>
      <div class="tx-kinds">${Object.entries(OWN_KINDS).filter(([k]) => L.ids[k].length).map(([k, K]) => `<button class="tx-kind" data-sub="${k}"><span class="ic">${K.icon}</span><span><b>${esc(K.name)}</b><small>${esc(K.blurb)}</small></span><em>${L.ids[k].length}</em></button>`).join('')}</div>`;
    body=t(`<p class="tx-line">${esc(L.line.replace(' without ',' без ').replace(' with ',' с '))}</p><p>${L.side==='white'?'Белыми':'Чёрными'} · партий за полгода — ${L.games||0}</p>
     <h3>Типичные ошибки</h3>${patBars(L.byPattern)}<h3>Выберите задачу</h3>`+body.slice(body.indexOf('<div class="tx-kinds">')),body);
    go = t('Смешанная серия · '+n,`Mixed set of ${n} from this opening →`);
    note = t('Позиции из партий с этим дебютом. После решения вы увидите разбор.','Every position comes from a real game that followed your own opening moves. Each one has a written explanation after you solve it.');
  } else if (L.kind === 'mistake') {
    body = `<p class="tx-idea">${esc(L.idea)}</p>${L.yours ? `<p class="tx-personal">${t('Случаев в последних партиях','Recent occurrences')} · ${L.yours} / ${OWN.overall.games}</p>` : ''}
      <h3>${t('На что обратить внимание','What to look for')}</h3><ul>${L.look.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
    go = t('Начать серию · '+n,`Practise ${n} from all your openings →`);
    note = t('Позиции из разных дебютов вашего репертуара.','Positions from across your repertoire.');
  } else {
    body = `<p class="tx-idea">${esc(L.idea)}</p>${L.kind === 'positional' ? L.paras.map(x => `<p>${esc(x)}</p>`).join('') : ''}
      <h3>${t('На что обратить внимание','What to look for')}</h3><ul>${L.look.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;

    go = t('Начать серию','Start round')+' · '+n+' / '+L.pool.length;
    note = L.kind === 'positional' ? t('Найдите позиционный ход. После решения вы увидите объяснение.','Find a positional move. Each solution includes an explanation.') : t('Для зачёта решите с первой попытки','First-try target')+' '+Math.ceil(n*.6)+' / '+n;
  }
  $('#lesson').innerHTML = `
    <button class="back tx-back" id="lesson-back">← ${t('Тактика','Tactics')}</button>
    <div class="tx-lesson-card">
      <div class="tx-lesson-ic">${L.icon}</div>
      <h1>${esc(L.name)}</h1>
      ${body}
      ${r ? `<p class="tx-small">${t('Успешные попытки','Successful attempts')} · ${r.ok}/${r.tries} (${Math.round(r.ok/r.tries*100)}%) · ${t('Среднее время','Average time')} ${(r.ms/r.tries/1000).toFixed(1)}${t(' с','s')}</p>` : ''}
      <button class="big-btn" id="lesson-go">${go}</button>
      <p class="small-note">${note}</p>
    </div>`;
  $('#lesson-back').onclick = home;
  $('#lesson-go').onclick = () => learnTheme(topic);
  $('#lesson').querySelectorAll('.tx-kind').forEach(b => b.onclick = () => learnTheme(topic, b.dataset.sub));
  show('lesson');
}

function openSheet(title, html, onMount) {
  const root = $('#modal-root');
  root.innerHTML = `<dialog class="sheet-back" aria-labelledby="sheet-heading"><div class="sheet"><div class="grab"></div><header><h3 id="sheet-heading">${esc(title)}</h3><button class="x" aria-label="Close">✕</button></header><div class="content">${html}</div></div></dialog>`;
  const dialog=root.querySelector('dialog');
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  if(title==='Woodpecker cycles')showPage(dialog,'wood',t('Циклы «Дятел»','Woodpecker cycles'));
  else if(title==='How this works')showPage(dialog,'why',t('Как работает тактика','How tactics work'));
  else showPage(dialog,'report',title);
  const close=()=>dialog.close();
  root.querySelector('.x').onclick = close;
  root.querySelector('.sheet-back').onclick = e => { if (e.target.classList.contains('sheet-back')) close(); };
  onMount?.(root.querySelector('.content'), close);
}
function why() {
  openSheet('How this works', t(`<div class="help">
    <h4>Как научиться замечать тактику</h4><p>Начните с одной темы. Прочитайте подсказки и решите серию похожих задач. Для зачёта нужно решить с первой попытки не меньше 60%.</p>
    <h4>Смешанная тренировка</h4><p>Здесь тема скрыта. Перед ходом проверьте шахи, взятия и угрозы. Пропущенная задача вернётся ещё раз в этой серии, затем попадёт в расписание повторений.</p>
    <h4>Циклы «Дятел»</h4><p>Проходите один набор до 120 задач несколько раз. Сначала следите за точностью, затем попробуйте сократить время.</p>
    <h4>Узнать мотив</h4><p>За восемь секунд определите название приёма. После ответа посмотрите решение на доске.</p>
    <h4>Режим занятий</h4><p>Попробуйте заниматься по 15–20 минут в день. После ошибки разберите, какую угрозу вы упустили.</p></div>`, `<div class="help">
    <h4>Pattern recognition is the skill</h4><p>Strong players don't calculate everything — they recognise familiar patterns ("chunks") and calculate only the promising ideas. The aim is to see each motif so many times, in so many settings, that you spot it instantly.</p>
    <h4>1 · Learn a pattern (themed practice)</h4><p>New motifs are easiest to learn in a block of similar puzzles with the theme named. Each lesson gives the idea and what to look for, then a round of puzzles ramping up to your level.</p>
    <h4>2 · Mixed training (interleaving + spaced retrieval)</h4><p>Once you know a pattern, practise it mixed with everything else and the theme hidden — in a game nobody tells you which tactic is there. Mixed practice feels harder but is remembered better. Puzzles you miss come back a few puzzles later, then again after 1, 3, 7, 16… days. Weak patterns show up more often.</p>
    <h4>3 · Woodpecker cycles (repetition to automaticity)</h4><p>Solve one fixed set of 120 puzzles, then do it again faster, and again. Repetition turns slow calculation into instant recognition.</p>
    <h4>4 · Spot the pattern (recognition speed)</h4><p>Eight seconds to name the tactic. This trains the "what's going on here?" step that comes before calculating.</p>
    <h4>Tips</h4><ul><li>Little and often beats one long session — 15–20 minutes a day.</li><li>Before moving, check every check, capture and threat.</li><li>When you miss one, read why: the note names the pattern.</li></ul>
  </div>`));
}

document.querySelectorAll('.tx-mode[data-go]').forEach(b => b.onclick = () => { buzz('tap'); ({ mixed, woodpecker, spot, why })[b.dataset.go](); });
$('#play-back').onclick = () => { if (session && session.results.length && !confirm(t('Завершить подход? Результаты уже сохранены.','Leave this session? Your progress so far is saved.'))) return; home(); };
for(const button of [size,$('#jump-patterns'),$('#jump-syzygy')])button.disabled=false;
$('#spot b').textContent=t('Узнать мотив','Spot the pattern');
$('#spot small').textContent=t('8 секунд на ответ','8 seconds each');
$('[data-go=why] b').textContent=t('Как тренироваться','How this works');
$('[data-go=why] small').textContent=t('Режимы и повторения','Modes and reviews');
$('#patterns-title').textContent=t('Тактические мотивы','Learn the patterns');
$('.tx-home .footer').innerHTML=t('Источник задач — <a href="https://database.lichess.org/">открытая база Lichess</a>. Уроки и методика — OpenReps.',$('.tx-home .footer').innerHTML);
setupDrills();
home();
if(new URLSearchParams(location.search).get('practice')==='endgames'){
 $('#endgame-training').open=true;
 $('#endgame-training').scrollIntoView({block:'center'});
}
if(new URLSearchParams(location.search).get('practice')==='games'&&!$('#game-drills').hidden)$('#game-drills').click();
$('#stats').ariaBusy='false';
document.querySelectorAll('.tx-mode[data-go]').forEach(b=>b.disabled=false);
window.__txCur = () => cur && { id: cur.id, ply: cur.ply, moves: cur.moves, color: cur.color, done: cur.done, wrong: Object.keys(P[cur.id]?.[6] || {})[0] };  // read-only hook for automated tests

const tool=new URLSearchParams(location.search).get('tool');
if(tool==='wood'){
 if(st.wood)openWoodSheet();
 else woodpecker();
}
if(tool==='why')why();
if(tool==='report'&&OWN?.overall)report();
