import {path,initial} from './model.js';
import {t} from '../language.js';
import {profile} from '../profile.js';
const cache=new Map();
const json=new Map();
const sum=r=>r.white+r.draws+r.black;
const record=([white,draws,black])=>({white,draws,black});
export const fenKey=n=>n.fen.split(' ').slice(0,4).join(' ');
export async function dataset(name){
 if(!json.has(name))json.set(name,fetch(new URL(name+'.json',import.meta.url)).then(r=>{
  if(!r.ok)throw Error('data');
  return r.json();
 }).catch(e=>{json.delete(name);throw e}));
 return json.get(name);
}
export function games(site){
 const link=JSON.parse(profile.getItem('public-games:'+site)||'null');
 return ['white','black'].flatMap(color=>(link?.[color]?.sample||[]).filter(g=>g.notation&&['win','loss','draw'].includes(g.outcome)).map(g=>({...g,color})));
}
function local(node,site){
 if(path(node)[0].fen!==initial)return;
 const line=path(node).slice(1).map(n=>n.san);
 const total=[0,0,0,{}];
 for(const g of games(site)){
  if(!line.every((san,i)=>g.notation[i]===san))continue;
  const winner=g.outcome==='draw'?1:(g.color==='white')===(g.outcome==='win')?0:2;
  total[winner]++;
  const san=g.notation[line.length];
  if(san)(total[3][san]??=[0,0,0])[winner]++;
 }
 return total;
}
function unpack(row){
 if(!row)return;
 return {...record(row),moves:Object.entries(row[3]).map(([san,result])=>({san,...record(result)}))};
}
let until=0;
async function live(fen,rating,speed,signal){
 const query=new URLSearchParams({fen,moves:30,topGames:0,recentGames:0});
 if(rating)query.set('ratings',rating);
 if(speed)query.set('speeds',speed);
 const key=String(query);
 if(cache.get(key)?.expires>Date.now())return cache.get(key).data;
 if(Date.now()<until)throw Error(t('Лимит Lichess. Подождите минуту.','Rate limit. Wait a minute.'));
 const token=sessionStorage.getItem('lichess-explorer-token')||localStorage.getItem('lichess-explorer-token');
 if(!token)throw Error(t('Нужен токен Lichess. Откройте настройки Explorer.','Configure a Lichess token in Explorer settings.'));
 await new Promise(resolve=>setTimeout(resolve,350));
 signal.throwIfAborted();
 const res=await fetch('https://explorer.lichess.ovh/lichess?'+query,{
  headers:{Authorization:'Bearer '+token},credentials:'omit',redirect:'error',
  signal:AbortSignal.any([signal,AbortSignal.timeout(12000)])
 });
 if(res.status===429){
  const retry=res.headers.get('Retry-After');
  until=Math.max(Date.now()+60000,Date.now()+1000*(Number(retry)||0),Date.parse(retry)||0);
  throw Error(t('Лимит Lichess. Повторите позже.','Rate limited. Retry later.'));
 }
 if([401,403].includes(res.status))throw Error(t('Проверьте токен Lichess.','Check your Lichess token.'));
 if(!res.ok)throw Error('Lichess · HTTP '+res.status);
 const data=await res.json();
 const valid=row=>['white','draws','black'].every(k=>Number.isSafeInteger(row[k])&&row[k]>=0);
 if(!Array.isArray(data.moves)||!valid(data)||!data.moves.every(valid))throw Error('Lichess · JSON');
 if(cache.size>=200)cache.delete(cache.keys().next().value);
 cache.set(key,{data,expires:Date.now()+600000});
 return data;
}
// Historical observations only. A future prediction provider must have a
// separate output, not overwrite either share or winRate.
export async function stats(node,source,rating,speed,signal){
 let data;
 if(source==='live')data=await live(node.fen,rating,speed,signal);
 else if(source==='archive'){
  if(path(node)[0].fen===initial)data=unpack((await dataset('history'))[path(node).slice(1).map(n=>n.san).join(' ')]);
 }else data=unpack(local(node,source));
 signal.throwIfAborted();
 if(!data||!sum(data))return {total:0,moves:[]};
 const total=sum(data);
 if(!Number.isSafeInteger(total)||total<0)throw Error('Invalid sample');
 return {total,moves:data.moves.filter(m=>sum(m)>0&&sum(m)<=total).map(m=>({
  san:m.san,count:sum(m),share:sum(m)/total,winRate:(node.fen.split(' ')[1]==='w'?m.white:m.black)/sum(m)
 })).sort((a,b)=>b.count-a.count)};
}
