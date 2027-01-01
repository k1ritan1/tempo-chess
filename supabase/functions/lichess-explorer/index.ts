const origins=new Set([
  'https://k1ritan1.github.io',
  'http://localhost:8770',
  'http://127.0.0.1:8770'
]);
const keys=Object.values(JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}'));
const ratings=new Set(['400','1000','1200','1400','1600','1800','2000','2200','2500']);
const speeds=new Set(['ultraBullet','bullet','blitz','rapid','classical','correspondence']);
const base=Deno.env.get('SUPABASE_URL')!;
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
// Only fixed event codes and HTTP statuses are logged. Never log requests or credentials.
function diagnostic(code:string,status:number){
  console.warn(JSON.stringify({event:'lichess_explorer',code,status}));
}
async function rpc(name:string,args:Record<string,unknown>){
  const r=await fetch(base+'/rest/v1/rpc/'+name,{
    method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},
    body:JSON.stringify(args),signal:AbortSignal.timeout(4000)
  });
  if(!r.ok)throw Error('storage');
  const body=await r.text();
  return body?JSON.parse(body):null;
}
Deno.serve(async req=>{
  const origin=req.headers.get('origin');
  if(!origin||!origins.has(origin))return new Response(null,{status:403});
  const headers=new Headers({
    'Access-Control-Allow-Origin':origin,'Vary':'Origin',
    'Access-Control-Allow-Headers':'apikey, content-type',
    'Access-Control-Allow-Methods':'POST, OPTIONS',
    'Access-Control-Expose-Headers':'Retry-After',
    'Cache-Control':'no-store','Content-Type':'application/json'
  });
  const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers});
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(req.method!=='POST')return reply(405,{error:'method'});
  if(!keys.includes(req.headers.get('apikey')||''))return reply(401,{error:'key'});
  const token=Deno.env.get('LICHESS_EXPLORER_TOKEN');
  if(!token){diagnostic('not_configured',503);return reply(503,{error:'not_configured'})}
  let masters=false;
  let fen:string,rating:string,speed:string;
  try{
    const reader=req.body?.getReader();
    if(!reader)return reply(400,{error:'body'});
    const chunks:Uint8Array[]=[];
    let size=0;
    while(true){
      const part=await reader.read();
      if(part.done)break;
      size+=part.value.length;
      if(size>1024){await reader.cancel();return reply(413,{error:'size'})}
      chunks.push(part.value);
    }
    const body=JSON.parse(await new Blob(chunks).text());
    masters=body.masters===true;fen=body.fen;rating=body.rating||'';speed=body.speed||'';
    if(typeof fen!=='string'||fen.length>120||
       !/^[prnbqkPRNBQK1-8/]+ [wb] (?:-|[KQkq]{1,4}) (?:-|[a-h][36])(?: \d{1,4} \d{1,5})?$/.test(fen)||
       typeof rating!=='string'||(rating&&!rating.split(',').every(x=>ratings.has(x)))||
       typeof speed!=='string'||(speed&&!speed.split(',').every(x=>speeds.has(x))))return reply(400,{error:'filters'});
  }catch{return reply(400,{error:'body'})}
  fen=fen.split(' ').slice(0,4).join(' ')+' 0 1';
  const query=new URLSearchParams({fen,moves:'50',topGames:'0',recentGames:'0'});
  if(rating)query.set('ratings',rating);
  if(speed)query.set('speeds',speed);
  const key=(masters?'masters:':'')+query.toString();
  if(key.length>400)return reply(400,{error:'filters'});
  const lease=crypto.randomUUID();
  let acquired=false,data:unknown=null,delay=2;
  try{
    const slot=await rpc('tempo_explorer_acquire',{p_key:key,p_lease:lease});
    if(slot.data)return reply(200,masters?{...slot.data,masters:true}:slot.data);
    if(!slot.acquired){
      headers.set('Retry-After',String(slot.wait||2));
      return reply(429,{error:'busy'});
    }
    acquired=true;
    const upstream=await fetch('https://explorer.lichess.org/'+(masters?'masters':'lichess')+'?'+query,{
      headers:{Authorization:'Bearer '+token,Accept:'application/json'},
      redirect:'error',signal:AbortSignal.timeout(10000)
    });
    if(upstream.status===429){
      const retry=upstream.headers.get('retry-after');
      delay=Math.min(3600,Math.max(60,Number(retry)||0,Math.ceil((Date.parse(retry||'')-Date.now())/1000)||0));
      headers.set('Retry-After',String(delay));
      diagnostic('upstream_rate_limited',429);
      return reply(429,{error:'rate_limited'});
    }
    if(!upstream.ok){delay=60;diagnostic('upstream_error',upstream.status);return reply(503,{error:'upstream'})}
    const raw=await upstream.json();
    const valid=(r:Record<string,unknown>)=>r&&['white','draws','black'].every(k=>Number.isSafeInteger(r[k])&&Number(r[k])>=0);
    if(!valid(raw)||!Array.isArray(raw.moves)||!raw.moves.every(valid))throw Error('response');
    data={
      ...(masters?{masters:true}:{}),white:raw.white,draws:raw.draws,black:raw.black,
      moves:raw.moves.slice(0,50).map((m:Record<string,unknown>)=>({
        san:m.san,uci:m.uci,white:m.white,draws:m.draws,black:m.black
      }))
    };
    return reply(200,data);
  }catch{delay=5;diagnostic('unavailable',503);return reply(503,{error:'unavailable'})}
  finally{
    if(acquired)try{
      await rpc('tempo_explorer_finish',{p_key:key,p_lease:lease,p_data:data,p_delay:delay});
    }catch{diagnostic('cache_finish_failed',503)}
  }
});
