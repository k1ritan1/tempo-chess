import {Chess} from '../vendor/chess.js';
import {english,t} from './language.js';
import {profile} from './profile.js';
import {names} from './ru.js';
import {listCourses,loadCourse} from './courses.js';
import {memory} from './memory.js';

// WDL snapshots from https://tablebase.lichess.ovh/standard?fen=...
// Moves are scored from the successor's perspective: loss for a win, draw for a draw.
export const endings = [
  ["8/5k2/8/3PK3/8/8/8/8 w - - 0 1", "win", ["d5d6", "e5d6"]],
  ["8/k1P5/2K5/8/8/8/8/8 w - - 0 1", "win", ["c7c8r", "c6d7", "c6d6"]],
  ["8/8/8/8/2k5/8/p1K5/8 w - - 0 1", "draw", ["c2b2"]],
  ["8/8/8/8/8/2K5/1R6/k7 w - - 0 1", "win", ["b2c2", "b2b3", "b2d2", "b2e2", "b2f2", "b2g2", "b2h2", "b2b4", "b2b5", "b2b6", "b2b7", "b2b8"]],
  ["8/8/8/8/8/2K5/2Q5/k7 w - - 0 1", "win", ["c2b2", "c2c1", "c2d2", "c2e2", "c2f2", "c2g2", "c2h2", "c2d1", "c2d3", "c2a4", "c2e4", "c2f5", "c2g6", "c2h7"]],
  ["8/4k3/8/4KP2/8/8/8/8 b - - 0 1", "draw", ["e7f7"]],
  ["8/8/4k3/8/3PK3/8/8/8 b - - 0 1", "draw", ["e6d6"]],
  ["8/8/8/2k5/8/1PK5/8/8 b - - 0 1", "draw", ["c5b5"]],
  ["8/8/8/8/8/3K4/4P3/4k3 w - - 0 1", "win", ["e2e4", "e2e3", "d3e3"]],
  ["8/8/8/8/8/3K4/3P4/4k3 w - - 0 1", "win", ["d3e3", "d3c2", "d3c3"]],
  ["8/3k4/8/2KP4/8/8/8/8 b - - 0 1", "draw", ["d7c7"]],
].map(([fen,goal,answers])=>({
  fen,answers,key:fen,goal,
  title:'Syzygy · '+(goal==='win'?t('Сохраните выигрыш','Keep the win'):t('Удержите ничью','Hold the draw')),
  note:fen.includes('k1P5')?t('Ферзь оставит короля без ходов. Ладья избегает пата.','A queen stalemates the king. A rook avoids stalemate.'):
    /[RQ]/.test(fen)?t('Проверьте пат и защиту фигуры перед шахом.','Check for stalemate and protect your piece before checking.'):
    goal==='draw'?t('Перекройте путь пешке или отрежьте короля от поля превращения.','Block the pawn or keep its king away from the promotion square.'):
    t('Сравните продвижение пешки с подходом короля к полю превращения.','Compare pushing the pawn with bringing the king closer to promotion.')
}));

export const courses=listCourses().filter(c=>c.section!=='personal');
export const title=c=>english?c.title:names[c.id]||c.title;
const uci=m=>m.from+m.to+(m.promotion||'');
function pattern(ch,move){
  if(move.san.endsWith('#'))return ['mateIn1',t('Мат в один ход','Mate in one')];
  if(move.promotion)return ['promotion',t('Превращение','Promotion')];
  const after=new Chess(move.after);
  const targets=after.board().flat().filter(p=>p&&p.color!==move.color&&'kqr'.includes(p.type));
  const king=targets.find(p=>p.type==='k');
  if(king && after.attackers(king.square,move.color).length>1)return ['doubleCheck',t('Двойной шах','Double check')];
  if(targets.filter(p=>after.attackers(p.square,move.color).includes(move.to)).length>=2)
    return ['fork',t('Вилка','Fork')];
  if(move.captured&&move.captured!=='p'&&!ch.attackers(move.to,after.turn()).length)
    return ['hangingPiece',t('Незащищённая фигура','Hanging piece')];
  return [];
}
export async function courseDrills(id){
  const course=await loadCourse(id);
  const deck=memory(course);
  const result=[];
  for(const [position,choices] of deck.alternatives){
    const san=[...choices].find(s=>/[+#]/.test(s)) || [...choices].find(s=>s.includes('x'));
    if(!san)continue;
    const key=position+' '+san;
    const {index,ply}=deck.paths.get(key)[0];
    if(ply<3)continue;
    const fen=position+' 0 '+(1+Math.floor(ply/2));
    const ch=new Chess(fen);
    const moves=ch.moves({verbose:true}).filter(m=>choices.has(m.san));
    if(!moves.length)continue;
    const line=course.lines[index];
    const expected=moves.find(m=>m.san===san)||moves[0];
    const [theme,label]=pattern(ch,expected);
    const motif=label||(san.endsWith('#')?t('Мат','Checkmate'):san.includes('+')?
      (san.includes('x')?t('Взятие с шахом','Capture with check'):t('Шах','Check')):
      line.moves[ply-1]?.includes('x'+san.slice(-2))?t('Ответное взятие','Recapture'):t('Взятие','Capture'));
    const variations=new Map(moves.map(move=>{
      const path=deck.paths.get(position+' '+move.san)[0];
      const name=course.lines[path.index].name;
      return [uci(move),{title:title(course)+' · #'+(path.index+1),theme:move===expected?theme:pattern(ch,move)[0],
        note:(move===expected?motif:t('Другой вариант курса','Course alternative'))+' · '+move.san+(name?' · '+name:''),
        href:'train.html?'+new URLSearchParams({course:id,line:path.index+1,ply:path.ply})}];
    }));
    result.push({key,fen,variations,answers:[uci(expected),...moves.filter(m=>m!==expected).map(uci)],priority:Number(!!theme)*4+Number(!!deck.stats.errors[key])*10+
      (san.endsWith('#')?3:san.includes('+')?2:1),
      title:title(course)+' · #'+(index+1),...variations.get(uci(expected))});
  }
  return result;
}

const historyKey='tempo.drills.v1';
export function history(){return JSON.parse(profile.getItem(historyKey)||'{}')}
export function recordDrill(item,ok){
  const data=history();
  const old=data[item.key];
  const time=Date.now();
  const progress={misses:(old?.misses||0)+Number(!ok),ok,time};
  if(item.engine){
    // Early voluntary practice should not push a scheduled review further away.
    const days=[1,3,7,14,30];
    const early=ok&&old?.ok&&old.due>time;
    progress.stage=ok?Math.min(days.length,(old?.stage||0)+Number(!early)):0;
    progress.due=early?old.due:ok?time+days[progress.stage-1]*86400000:time;
  }
  if(item.goal&&!ok&&!endings.some(x=>x.key===item.key)){
    progress.followUp={fen:item.fen,answers:item.answers,goal:item.goal};
  }
  data[item.key]=progress;
  profile.setItem(historyKey,JSON.stringify(data));
  return progress;
}

export function endingQueue(){
  const extra=Object.values(history()).flatMap(({followUp})=>{
    if(!followUp||endings.some(x=>x.key===followUp.fen))return [];
    const {fen,answers,goal}=followUp;
    return [{fen,key:fen,answers,goal,title:endings.find(x=>x.goal===goal).title,
      note:t('Результат сохранён','Result preserved')}];
  });
  return queue([...endings,...extra]);
}
export function queue(items){
  const data=history();
  const weight=item=>data[item.key]?.ok===false?2:data[item.key]?0:1;
  return [...items].sort((a,b)=>weight(b)-weight(a)||
    (data[a.key]?.time||0)-(data[b.key]?.time||0)||(b.priority||0)-(a.priority||0));
}

// Rank recurring themes using recent outcomes, and mix in unseen examples.
export function recommend(log,puzzles,lessons,pools,rating){
  const groups=new Map();
  for(const {id,ok} of log.slice(-50)){
    if(!puzzles[id])continue;
    for(const theme of new Set(puzzles[id][3].split(' '))){
      if(!lessons[theme]||!pools[theme]?.length)continue;
      const group=groups.get(theme)||{theme,total:0,misses:0,ids:new Set()};
      group.total++;
      if(ok)group.ids.delete(id);
      else {group.misses++;group.ids.add(id)}
      groups.set(theme,group);
    }
  }
  const score=g=>g.misses*g.misses/(g.total+2);
  const pick=[...groups.values()].filter(g=>g.misses>=2&&g.ids.size)
    .sort((a,b)=>score(b)-score(a))[0];
  if(!pick)return;
  const recent=new Set(log.map(r=>r.id));
  const fresh=pools[pick.theme].filter(id=>puzzles[id]&&!recent.has(id))
    .sort((a,b)=>Math.abs(puzzles[a][2]-rating)-Math.abs(puzzles[b][2]-rating));
  return {...pick,ids:[...[...pick.ids].slice(-3),...fresh].slice(0,5)};
}
