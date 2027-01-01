// The public Supabase key identifies the gateway. The Lichess token stays on the server.
let config;
async function gateway(){
 if(!config)config=fetch(['localhost','127.0.0.1'].includes(location.hostname)?'supabase.local.json':'public-config.json',{cache:'no-store'})
  .then(async r=>{if(!r.ok)throw Error('config');const c=await r.json();if(!c.url||!c.publishable)throw Error('config');return c})
  .catch(e=>{config=null;throw e});
 return config;
}
export async function explorerStats(fen,rating,speed,signal,masters=false){
 signal?.throwIfAborted();
 fen=fen.split(' ').slice(0,4).join(' ')+' 0 1';
 const key='tempo.explorer.v2:'+JSON.stringify([fen,rating,speed,masters]);
 const now=Date.now();
 try{
  const hit=JSON.parse(localStorage.getItem(key));
  if(hit?.until>now)return hit.data;
  const retry=Math.ceil((Number(localStorage.getItem('tempo.explorer.retry'))-now)/1000);
  if(retry>0)throw Object.assign(Error('Lichess · 429'),{status:429,retry});
 }catch(e){if(e.status)throw e}
 const {url,publishable}=await gateway();
 signal?.throwIfAborted();
 const res=await fetch(url.replace(/\/$/,'')+'/functions/v1/lichess-explorer',{
  method:'POST',headers:{apikey:publishable,'Content-Type':'application/json'},
  body:JSON.stringify({fen,rating,speed,masters}),credentials:'omit',redirect:'error',
  signal:signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)
 });
 if(!res.ok){
  const error=Error('Lichess Explorer · HTTP '+res.status);
  error.status=res.status;
  error.retry=Number(res.headers.get('Retry-After'))||0;
  if(error.status===429)try{localStorage.setItem('tempo.explorer.retry',Date.now()+1000*(error.retry||60))}catch{}
  throw error;
 }
 const data=await res.json();
 if(masters&&data.masters!==true)throw Error('Masters unavailable');
 try{
  const keys=Object.keys(localStorage).filter(k=>k.startsWith('tempo.explorer.v2:'));
  if(keys.length>=80)localStorage.removeItem(keys[0]);
  localStorage.setItem(key,JSON.stringify({until:Date.now()+86400000,data}));
 }catch{}
 return data;
}
