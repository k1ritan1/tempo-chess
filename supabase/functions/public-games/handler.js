// Only public, read-only provider endpoints. Never forward browser credentials.
const agent='TempoChess/1.0 (+https://github.com/k1ritan1/tempo-chess)';
export async function loadGames(params,headers){
  headers.set('X-Tempo-API','1');
  headers.set('Cache-Control','no-store');
  const user=params.get('user')||'',site=params.get('site'),kind=params.get('kind');
  const color=params.get('color'),month=params.get('month');
  const fail=status=>new Response(null,{status,headers});
  if(!/^[a-zA-Z0-9_-]{1,50}$/.test(user))return fail(400);
  const lichess=site==='lichess';
  if(!lichess&&site!=='chess')return fail(400);
  const base='https://api.chess.com/pub/player/'+user.toLowerCase();
  let url;
  if(kind==='ratings')url=lichess?'https://lichess.org/api/user/'+user:base+'/stats';
  else if(!lichess&&kind==='archives')url=base+'/games/archives';
  else if(kind==='games'&&['white','black'].includes(color)){
    const until=params.get('until')||'';
    if(until&&!/^\d{1,13}$/.test(until))return fail(400);
    if(lichess)url='https://lichess.org/api/games/user/'+user+'?max=50&color='+color+'&clocks=false&evals=false&opening=false'+(until?'&until='+until:'');
    else if(/^20\d\d\/(0[1-9]|1[0-2])$/.test(month))url=base+'/games/'+month;
  }
  if(!url)return fail(400);
  const pgn=lichess&&kind==='games';
  try{
    const upstream=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(20000),
      headers:{'User-Agent':agent,Accept:pgn?'application/x-chess-pgn':'application/json'}});
    if(!upstream.ok){
      const retry=upstream.headers.get('retry-after');
      if(retry)headers.set('Retry-After',retry);
      return fail(upstream.status);
    }
    headers.set('Content-Type',pgn?'text/plain; charset=utf-8':'application/json');
    if(pgn)return new Response(await upstream.text(),{headers});
    const data=await upstream.json();
    if(kind==='games'){
      data.games=data.games.filter(g=>g.rules==='chess'&&g[color]?.username?.toLowerCase()===user.toLowerCase()&&g.pgn)
        .map(g=>({rules:g.rules,[color]:g[color],pgn:g.pgn}));
    }
    return new Response(JSON.stringify(data),{headers});
  }catch(error){return fail(error.name==='TimeoutError'?504:502)}
}
