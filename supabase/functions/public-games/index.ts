import {loadGames} from './handler.js';

const origin='https://k1ritan1.github.io';
const keys=Object.values(JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}'));
Deno.serve(async req=>{
  const headers=new Headers({
    'Access-Control-Allow-Origin':origin,
    'Access-Control-Allow-Headers':'apikey, content-type',
    'Access-Control-Allow-Methods':'POST, OPTIONS',
    'Access-Control-Expose-Headers':'X-Tempo-API, Retry-After',
    'Access-Control-Max-Age':'600',
    'Cache-Control':'no-store'
  });
  if(req.headers.get('origin')!==origin)return new Response(null,{status:403});
  if(req.method==='OPTIONS')return new Response(null,{headers,status:204});
  const key=req.headers.get('apikey');
  if(!key||!keys.includes(key))return new Response(null,{headers,status:401});
  if(req.method!=='POST')return new Response(null,{headers,status:405});
  const body=await req.text();
  if(body.length>256)return new Response(null,{headers,status:400});
  return loadGames(new URLSearchParams(body),headers);
});
