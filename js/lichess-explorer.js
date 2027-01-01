// The public Supabase key identifies the gateway. The Lichess token stays on the server.
let config;
async function gateway(){
 if(!config)config=fetch(['localhost','127.0.0.1'].includes(location.hostname)?'supabase.local.json':'public-config.json',{cache:'no-store'})
  .then(async r=>{if(!r.ok)throw Error('config');const c=await r.json();if(!c.url||!c.publishable)throw Error('config');return c})
  .catch(e=>{config=null;throw e});
 return config;
}
export async function explorerStats(fen,rating,speed,signal){
 const {url,publishable}=await gateway();
 signal?.throwIfAborted();
 const res=await fetch(url.replace(/\/$/,'')+'/functions/v1/lichess-explorer',{
  method:'POST',headers:{apikey:publishable,'Content-Type':'application/json'},
  body:JSON.stringify({fen,rating,speed}),credentials:'omit',redirect:'error',
  signal:signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)
 });
 if(!res.ok){
  const error=Error('Lichess Explorer · HTTP '+res.status);
  error.status=res.status;
  error.retry=Number(res.headers.get('Retry-After'))||0;
  throw error;
 }
 return res.json();
}
