import {t} from './language.js';

export function bindTablebase(button, result) {
  let current, request;
  button.textContent=t('Проверить в Syzygy','Check Syzygy');
  button.onclick=async()=>{
    const query=request=new AbortController();
    button.disabled=true;
    result.textContent=t('Проверяю позицию…','Checking position…');
    const timer=setTimeout(()=>query.abort(),9000);
    try{
      const response=await fetch('https://tablebase.lichess.ovh/standard?'+new URLSearchParams({fen:current}),{signal:query.signal});
      if(!response.ok) throw Error();
      const data=await response.json();
      if(request!==query)return;
      const outcomes={
        win:t('Выигрыш','Win'),loss:t('Поражение','Loss'),draw:t('Ничья','Draw'),
        'cursed-win':t('Ничья по правилу 50 ходов','Draw under the 50-move rule'),
        'blessed-loss':t('Ничья по правилу 50 ходов','Draw under the 50-move rule')
      };
      if(!Object.hasOwn(outcomes,data.category))throw Error();
      const side=current.split(' ')[1]==='w'?t('Белые','White'):t('Чёрные','Black');
      result.textContent=[side,outcomes[data.category],data.moves?.[0]?.san].filter(Boolean).join(' · ');
    }catch{
      if(request===query)result.textContent=t('Syzygy недоступна. Попробуйте позже.','Syzygy unavailable. Try again later.');
    }finally{
      clearTimeout(timer);
      if(request===query)button.disabled=false;
    }
  };
  return fen=>{
    request?.abort();
    request=null;
    current=fen;
    result.textContent='';
    button.disabled=false;
    const [board,,castling]=(fen||'').split(' ');
    button.hidden=!fen||castling!=='-'||board.replace(/[0-9/]/g,'').length>7;
  };
}

// Both requests must succeed before changing the board. The tablebase describes
// each move from the next player's perspective.
const probes=new Map();
async function probe(game,signal){
  const fen=game.fen();
  if(probes.has(fen))return probes.get(fen);
  const response=await fetch('https://tablebase.lichess.ovh/standard?'+new URLSearchParams({fen}),{signal});
  if(!response.ok)throw Error('tablebase unavailable');
  const {moves,category}=await response.json();
  const legal=new Set(game.moves({verbose:true}).map(m=>m.from+m.to+(m.promotion||'')));
  if(!Array.isArray(moves)||!moves.length||moves.length!==legal.size||
     moves.some(m=>!legal.delete(m.uci)||!['win','draw','loss','blessed-loss','cursed-win'].includes(m.category)))
    throw Error('incomplete tablebase');
  const result={moves,category};
  probes.set(fen,result);
  return result;
}

export async function continuation(game,goal){
  const signal=AbortSignal.timeout(10000);
  const opponent=goal==='win'?'loss':'draw';
  const response=await probe(game,signal);
  const reply=response.moves.find(m=>m.category===goal);
  if(response.category!==opponent||!reply)throw Error('inconsistent result');
  const move=game.move({from:reply.uci.slice(0,2),to:reply.uci.slice(2,4),promotion:reply.uci[4]});
  if(game.isGameOver())return {reply:move.san,terminal:true,fen:game.fen()};
  const next=await probe(game,signal);
  const answers=next.moves.filter(m=>m.category===opponent||
    (goal==='draw'&&['blessed-loss','cursed-win'].includes(m.category))).map(m=>m.uci);
  if(next.category!==goal||!answers.length)throw Error('no continuation');
  return {fen:game.fen(),reply:move.san,answers};
}
