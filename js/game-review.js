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
    const moves=game.history({verbose:true}).filter(m=>m.color===color[0]);
    if(!moves.length||h.FEN||h.Variant&&h.Variant!=='Standard'){skipped++;continue}
    const result=h.Result;
    const outcome=result==='1/2-1/2'?'draw':['1-0','0-1'].includes(result)?
      ((result==='1-0')===(color==='white')?'win':'loss'):'unknown';
    const source=h.Link || (/^https:\/\/lichess\.org\/[a-zA-Z0-9]{8}/.test(h.Site)?h.Site:null);
    const gameId=source || [h.Date,h.UTCTime,h.White,h.Black,game.history().join(' ')].join('|');
    games.push({gameId,moves,outcome,date:h.UTCDate||h.Date,opponent:h[side==='White'?'Black':'White']});
    if(games.length===50)break;
  }
  return {games,skipped};
}

// Both searches start from the same side, so their scores have the same sign.
async function evaluateMoves(moves,signal,progress){
  const worker=new Worker(new URL('../vendor/stockfish-17.1-lite-single.js',import.meta.url));
  function run(commands,until){
    return new Promise((resolve,reject)=>{
      signal.throwIfAborted();
      const abort=()=>finish(new Error('cancelled'));
      const timer=setTimeout(()=>finish(new Error('timeout')),15000);
      let score;
      function finish(error,value){
        clearTimeout(timer);
        signal.removeEventListener('abort',abort);
        if(error)reject(error);else resolve(value);
      }
      signal.addEventListener('abort',abort,{once:true});
      worker.onerror=()=>finish(new Error('engine'));
      worker.onmessage=({data})=>{
        const match=data.match(/score (cp|mate) (-?\d+)/);
        if(match)score={value:+match[2],mate:match[1]==='mate'};
        if(data.startsWith(until))finish(null,{score,move:data.split(' ')[1]});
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
      const best=await run([position,'go depth 10'],'bestmove ');
      const actual=m.from+m.to+(m.promotion||'');
      if(best.move===actual)continue;
      const played=await run([position,'go depth 10 searchmoves '+actual],'bestmove ');
      if(played.move!==actual||!best.score||!played.score)throw Error('search');
      const loss=numeric(best.score)-numeric(played.score);
      if(loss<70)continue;
      const suggested=new Chess(m.before).move({from:best.move.slice(0,2),to:best.move.slice(2,4),promotion:best.move[4]});
      findings.push({m,suggested:suggested.san,loss,mate:best.score.mate||played.score.mate});
    }
    return findings.sort((a,b)=>b.loss-a.loss);
  }finally{worker.terminate()}
}

export function gameList(parent,games,color,signal){
  const heading=document.createElement('h3');
  heading.textContent=t('Разобрать со Stockfish','Review with Stockfish');
  const hint=document.createElement('p');
  hint.textContent=t('До 24 ваших ходов с начала партии. Глубина 10. Нажмите на результат, чтобы открыть позицию.','Up to 24 of your moves from the start. Depth 10. Select a result to open the position.');
  parent.append(heading,hint);
  const outcomes={win:t('Победа','Win'),draw:t('Ничья','Draw'),loss:t('Поражение','Loss'),unknown:t('Без результата','Unfinished')};
  for(const [i,game] of games.entries()){
    const button=document.createElement('button');
    const panel=document.createElement('div');
    button.textContent=[game.fresh?t('Новая','New'):null,i+1,game.date,game.opponent,outcomes[game.outcome]].filter(v=>v&&!String(v).includes('?')).join(' · ');
    button.onclick=async()=>{
      const buttons=[...parent.querySelectorAll('button')];
      buttons.forEach(b=>b.disabled=true);
      try{
        const findings=await evaluateMoves(game.moves.slice(0,24),signal,(n,total)=>panel.textContent=t('Анализ','Analyzing')+' · '+n+'/'+total);
        panel.replaceChildren();
        if(!findings.length)panel.textContent=t('Потерь от 0,7 пешки на проверенных ходах не найдено.','No losses of 0.7 pawns or more found in the moves checked.');
        for(const {m,suggested,loss,mate} of findings){
          const link=document.createElement('button');
          link.textContent=m.before.split(' ')[5]+(m.color==='w'?'. ':'… ')+m.san+' → '+suggested+' · '+(mate?t('Мат в расчёте','Mate line'):'−'+(loss/100).toFixed(2));
          link.onclick=()=>study(m.before,color);
          panel.append(link);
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
      finally{buttons.forEach(b=>b.disabled=false)}
    };
    parent.append(button,panel);
  }
}
