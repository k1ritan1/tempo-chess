import {path,initial} from './model.js';
import {t} from '../language.js';
import {profile} from '../profile.js';
import {explorerStats} from '../lichess-explorer.js';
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
function local(node,site,collection){
 if(path(node)[0].fen!==initial)return;
 const line=path(node).slice(1).map(n=>n.san);
 const total=[0,0,0,{}];
 for(const g of collection??games(site)){
  if(collection&&g.color!==(node.fen.split(' ')[1]==='w'?'white':'black'))continue;
  if(!line.every((san,i)=>g.notation[i]===san))continue;
  const winner=g.outcome==='draw'?1:(g.color==='white')===(g.outcome==='win')?0:2;
  total[winner]++;
  const san=g.notation[line.length];
  if(san){
   const counts=total[3][san]??=[0,0,0,0];
   counts[winner]++;
   if(g.marks?.[line.length]?.[2]>=2)counts[3]++;
  }
 }
 return total;
}
function unpack(row){
 if(!row)return;
 return {...record(row),moves:Object.entries(row[3]).map(([san,result])=>({san,errors:result[3]||0,...record(result)}))};
}
let until=0;
async function live(fen,rating,speed,signal,masters){
 const query=new URLSearchParams({fen,moves:30,topGames:0,recentGames:0});
 if(rating)query.set('ratings',rating);
 if(speed)query.set('speeds',speed);
 const key=masters+String(query);
 if(cache.get(key)?.expires>Date.now())return cache.get(key).data;
 if(Date.now()<until)throw Error(t('Лимит Lichess. Подождите минуту.','Rate limit. Wait a minute.'));
 await new Promise(resolve=>setTimeout(resolve,350));
 signal.throwIfAborted();
 let data;
 try{data=await explorerStats(fen,rating,speed,signal,masters)}
 catch(error){
  if(error.status===429){
   until=Date.now()+Math.max(2,error.retry||60)*1000;
   throw Error(t('Лимит Lichess. Повторите позже.','Rate limited. Retry later.'));
  }
  throw error;
 }
 const valid=row=>['white','draws','black'].every(k=>Number.isSafeInteger(row[k])&&row[k]>=0);
 if(!Array.isArray(data.moves)||!valid(data)||!data.moves.every(valid))throw Error('Lichess · JSON');
 if(cache.size>=200)cache.delete(cache.keys().next().value);
 cache.set(key,{data,expires:Date.now()+600000});
 return data;
}
// Historical observations only. A future prediction provider must have a
// separate output, not overwrite either share or winRate.
export async function stats(node,source,rating,speed,signal,collection){
 let data;
 if(source==='live'||source==='masters')data=await live(node.fen,rating,speed,signal,source==='masters');
 else if(source==='archive'){
  if(path(node)[0].fen===initial)data=unpack((await dataset('history'))[path(node).slice(1).map(n=>n.san).join(' ')]);
 }else data=unpack(local(node,source,collection));
 signal.throwIfAborted();
 if(!data||!sum(data))return {total:0,moves:[]};
 const total=sum(data);
 if(!Number.isSafeInteger(total)||total<0)throw Error('Invalid sample');
 return {total,moves:data.moves.filter(m=>sum(m)>0&&sum(m)<=total).map(m=>({
  san:m.san,errors:m.errors,draws:m.draws,wins:node.fen.split(' ')[1]==='w'?m.white:m.black,count:sum(m),share:sum(m)/total,winRate:(node.fen.split(' ')[1]==='w'?m.white:m.black)/sum(m)
 })).sort((a,b)=>b.count-a.count)};
}
