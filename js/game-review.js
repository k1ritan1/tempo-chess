import {accuracyText,weightedMoves} from './accuracy.js';
import {depth,depthPicker,levels,breakdown} from './review-settings.js';
import {assessment} from './accuracy.js';
import {phases,timeline} from './phases.js';
import {keepFindings} from './game-drills.js';
import {Chess} from '../vendor/chess.js';
import {t} from './language.js';
import {study} from './study.js';

export function parseGames(text,color,user=''){
  const games=[];
  const side=color==='white'?'White':'Black';
  let skipped=0;
  for(const raw of text.replace(/\r/g,'').split(/\n(?=\[Event\s)/).filter(g=>g.trim())){
    const game=new Chess();
    try{game.loadPgn(raw.trim())}catch{skipped++;continue}
    const h=game.getHeaders();
    if(user&&h[side]?.toLowerCase()!==user.toLowerCase())continue;
    const history=game.history({verbose:true});
    const moves=history.filter(m=>m.color===color[0]);
    if(!moves.length||h.FEN||h.Variant&&h.Variant!=='Standard'){skipped++;continue}
    const result=h.Result;
    const outcome=result==='1/2-1/2'?'draw':['1-0','0-1'].includes(result)?
      ((result==='1-0')===(color==='white')?'win':'loss'):'unknown';
    const source=h.Link || (/^https:\/\/lichess\.org\/(?:game\/)?[a-zA-Z0-9]{8}/.test(h.Site)?h.Site:null);
    const gameId=source || [h.Date,h.UTCTime,h.White,h.Black,game.history().join(' ')].join('|');
    const publicLink=source?.match(/^https:\/\/(?:(?:www\.)?chess\.com\/game\/(?:live|daily)\/\d+|lichess\.org\/(?:game\/)?[a-zA-Z0-9]{8})(?=$|[/?#])/i)?.[0];
    const notation=history.map(m=>m.san);
    const [base,inc]=String(h.TimeControl||'').split('+').map(Number);
    const seconds=base+40*(inc||0);
    const mode=!seconds?null:seconds<180?'bullet':seconds<600?'blitz':seconds<1800?'rapid':'long';
    const rating=Number(h[side+'Elo'])||null;
    games.push({gameId,source:publicLink,time:h.UTCTime,mode,rating,moves,history,outcome,notation,phases:timeline(history),start:notation.slice(0,20),eco:h.ECO,date:h.UTCDate||h.Date,opponent:h[side==='White'?'Black':'White']});

  }
  return {games,skipped};
}

function variation(fen,{score,pv,move}){
  const board=new Chess(fen);
  const moves=pv[0]===move?pv:[move];
  const line=moves.map(u=>board.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}).san);
  const value=score.mate?'#'+score.value:(score.value>0?'+':'')+(score.value/100).toFixed(2);
  return line.join(' ')+'  ('+value+')';
}

// Both searches start from the same side, so their scores have the same sign.
export async function evaluateMoves(moves,signal,progress,onScore,limit=depth()){
  const worker=new Worker(new URL('../vendor/stockfish-17.1-lite-single.js',import.meta.url));
  function run(commands,until){
    return new Promise((resolve,reject)=>{
      signal.throwIfAborted();
      const abort=()=>finish(new Error('cancelled'));
      const timer=setTimeout(()=>finish(new Error('timeout')),limit>14?180000:30000);
      let score,pv=[];
      function finish(error,value){
        clearTimeout(timer);
        signal.removeEventListener('abort',abort);
        if(error)reject(error);else resolve(value);
      }
      signal.addEventListener('abort',abort,{once:true});
      worker.onerror=()=>finish(new Error('engine'));
      worker.onmessage=({data})=>{
        const match=data.match(/score (cp|mate) (-?\d+)/);
        if(match){
          score={value:+match[2],mate:match[1]==='mate'};
          pv=data.split(' pv ')[1]?.trim().split(/\s+/).slice(0,4)||[];
        }
        if(data.startsWith(until))finish(null,{score,pv,move:data.split(' ')[1]});
      };
      for(const cmd of commands)worker.postMessage(cmd);
    });
  }
  const numeric=s=>s.mate?Math.sign(s.value)*100000:s.value;
  const findings=[];
  try{
    await run(['uci','setoption name Hash value 16','isready'],'readyok');
    for(const [i,m] of moves.entries()){
      progress(i+1,moves.length);
      const position='position fen '+m.before;
      const best=await run([position,'go depth '+limit],'bestmove ');
      const actual=m.from+m.to+(m.promotion||'');
      const played=best.move===actual?best:await run([position,'go depth '+limit+' searchmoves '+actual],'bestmove ');
      if(played.move!==actual||!best.score||!played.score)throw Error('search');
      const loss=numeric(best.score)-numeric(played.score);
      // Positive scores always favour White on the plot.
      const mark=assessment(numeric(best.score),numeric(played.score),limit);
      if(mark[2]){
        mark[5]=[played,best].map(result=>variation(m.before,result).split('  (')[0].split(' '));
      }
      onScore?.(i,(m.color==='w'?1:-1)*numeric(played.score),mark);
      if(!mark[2])continue;
      const suggested=new Chess(m.before).move({from:best.move.slice(0,2),to:best.move.slice(2,4),promotion:best.move[4]});
      findings.push({m,depth:limit,level:mark[2],lines:[variation(m.before,played),variation(m.before,best)],suggested:suggested.san,loss,mate:best.score.mate||played.score.mate});
    }
    return findings.sort((a,b)=>b.loss-a.loss);
  }finally{worker.terminate()}
}

export function gameList(parent,games,color,signal,onReview){
  const heading=document.createElement('h3');
  heading.textContent=t('Разобрать со Stockfish','Review with Stockfish');
  const hint=document.createElement('p');
  hint.textContent=t('Чем больше глубина, тем дольше анализ. Выберите результат, чтобы открыть позицию.','Greater depth takes longer. Choose a result to open the position.');
  parent.append(heading,hint);
  const picker=depthPicker(parent);
  const outcomes={win:t('Победа','Win'),draw:t('Ничья','Draw'),loss:t('Поражение','Loss'),unknown:t('Без результата','Unfinished')};
  for(const [i,game] of games.entries()){
    const button=document.createElement('button');
    const panel=document.createElement('div');
    button.textContent=[game.fresh?t('Новая','New'):null,i+1,game.date,game.opponent,outcomes[game.outcome]].filter(v=>v&&!String(v).includes('?')).join(' · ');
    button.onclick=async()=>{
      const buttons=[...parent.querySelectorAll('button')];
      buttons.forEach(b=>b.disabled=true);
      try{
        picker.disabled=true;
        const scores=[],marks=[],limit=+picker.value;
        const all=await evaluateMoves(game.history,signal,(n,total)=>panel.textContent=t('Анализ','Analyzing')+' · '+n+'/'+total,(i,score,mark)=>{scores[i]=score;marks[i]=mark},limit);
        const findings=all.filter(x=>x.m.color===color[0]);
        const answers=new Map(all.map(x=>[x.m,x.suggested]));
        onReview?.(game,scores,game.history.map(m=>answers.get(m)||''),marks);
        panel.replaceChildren();
        const phaseOf=m=>Number(game.phases[(Number(m.before.split(' ')[5])-1)*2+(m.color==='b'?1:0)]);
        const summary=document.createElement('p');
        const rows=weightedMoves(marks,limit);
        summary.append('Stockfish · '+limit+' · '+t('Точность','Accuracy'));
        [t('Вся партия','Full game'),...phases].forEach((name,i)=>{
          const own=rows.filter((_,j)=>game.history[j].color===color[0]&&(!i||+game.phases[j]===i-1));
          if(own.length)summary.append(document.createElement('br'),name+' · '+accuracyText(own)+' · '+breakdown(own));
        });
        panel.append(summary);
        if(!findings.length)panel.append(t('Неточностей и ошибок нет.','No inaccuracies or mistakes.'));
        for(const {m,suggested,loss,mate,lines,level} of findings){
          const link=document.createElement('button');
          link.textContent=levels[level]+' · '+phases[phaseOf(m)]+' · '+m.before.split(' ')[5]+(m.color==='w'?'. ':'… ')+m.san+' → '+suggested+' · '+(mate?t('Мат в расчёте','Mate line'):'−'+(loss/100).toFixed(2));
          link.onclick=()=>study(m.before,color);
          const comparison=document.createElement('details');
          comparison.className='move-comparison';
          const summary=document.createElement('summary');
          summary.textContent=t('Сравнить варианты','Compare lines');
          comparison.append(summary);
          const labels=[t('В партии','Played'),'Stockfish'];
          lines.forEach((line,i)=>{
            const row=document.createElement('div');
            row.textContent=labels[i]+' · '+line;
            comparison.append(row);
          });
          const caption=document.createElement('small');
          caption.textContent=t('Оценка за сторону, которая ходит. Глубина ','Scores favour the side to move when positive. Depth ')+limit;
          comparison.append(caption);
          panel.append(link,comparison);
        }
        if(findings.length){
          const save=document.createElement('button');
          save.className='save-findings';
          save.textContent=t('Добавить в тактику на этом устройстве','Save to Tactics on this device')+' · '+findings.length;
          save.onclick=()=>{
            try{
              const count=keepFindings(findings);
              const link=document.createElement('a');
              link.href='tactics.html?practice=games';
              link.className='pill-btn';
              link.textContent=t('Тренировать мои позиции','Practise my positions')+' · '+count+' →';
              save.replaceWith(link);
            }catch{save.textContent=t('Не удалось сохранить. Повторить','Could not save. Retry')}
          };
          panel.append(save);
        }
      }catch{panel.textContent=t('Движок недоступен. Повторите анализ.','Engine unavailable. Try again.')}
      finally{picker.disabled=false;buttons.forEach(b=>b.disabled=false)}
    };
    parent.append(button,panel);
  }
}
