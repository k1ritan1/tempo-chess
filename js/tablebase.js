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
