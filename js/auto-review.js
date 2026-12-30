import {t} from './language.js';
import {depth} from './review-settings.js';
import {linked,refreshRatings,syncSample,saveChecks,retryMessage} from './leaks.js';
import {profile} from './profile.js';
import {evaluateMoves} from './game-review.js';
import {Chess} from '../vendor/chess.js';

const key=site=>'tempo.auto-review.'+site;
const interval=15*60*1000;
const enabled=site=>!!profile.getItem(key(site))&&profile.getItem(key(site))===linked(site)?.user;
const identity=g=>g.source||[g.date,g.time,g.opponent,g.notation.join(' ')].join('|');

async function review(site,item,signal,report){
 const limit=depth();
 const board=new Chess();
 const pending=[];
 const game=item.game;
 const {color}=item;
 game.scores??=[];
 game.marks??=[];
 game.checks??=[];
 for(const [i,san] of game.notation.entries()){
  const move=board.move(san);
  if(game.marks[i]?.[0]!==limit)pending.push({move,i});
 }
 for(let offset=0;offset<pending.length;offset+=12){
  signal.throwIfAborted();
  const batch=pending.slice(offset,offset+12);
  const matches=await evaluateMoves(batch.map(x=>x.move),signal,n=>report(offset+n,pending.length),
   (j,score,mark)=>{
    const index=batch[j].i;
    game.scores[index]=score;
    game.marks[index]=mark;
   },limit);
  signal.throwIfAborted();
  const account=linked(site);
  if(!enabled(site)||depth()!==limit||account.user!==item.user)throw Error('changed');
  const target=account[color]?.sample.find(g=>g.notation&&identity(g)===identity(game));
  if(!target||target.notation.join(' ')!==game.notation.join(' '))return;
  for(const {move,i} of batch){
   (target.checks??=[])[i]=matches.find(x=>x.m===move)?.suggested||'';
   (target.marks??=[])[i]=game.marks[i];
   (target.scores??=[])[i]=game.scores[i];
  }
  saveChecks(site,account);
 }
}

export function automatic(root,providers,refresh){
 const output=document.createElement('p');
 output.className='auto-status';
 output.setAttribute('role','status');
 root.append(output);
 let runner,timer,manual=0;
 const controls=new Map();
 const ratingRequested=new Set();
 const lifecycle=new AbortController();
 function pause(){
  clearTimeout(timer);
  runner?.abort();
 }
 function schedule(ms=1000){
  clearTimeout(timer);
  if(!root.isConnected){lifecycle.abort();return}
  timer=setTimeout(run,ms);
 }
 function blocked(){
  return manual||document.hidden||!root.isConnected||root.querySelector('.opening-detail:not([hidden])');
 }
 function reset(){
  pause();
  for(const [site,input] of controls){
   input.checked=enabled(site);
   input.disabled=!linked(site)?.user;
  }
  output.textContent='';
  schedule();
 }
 function control(site,box){
  const label=document.createElement('label');
  label.className='auto-choice';
  const input=document.createElement('input');
  input.type='checkbox';
  label.append(input,t('Автоанализ новых партий','Auto-review new games'));
  controls.set(site,input);
  box.append(label);
  input.onchange=()=>{
   if(input.checked){
    profile.setItem(key(site),linked(site).user);
    ratingRequested.add(site);
   }
   else profile.removeItem(key(site));
   reset();
  };
 }
 async function run(){
  if(blocked()||runner)return schedule(15000);
  const sites=Object.keys(providers).filter(enabled);
  if(!sites.length)return;
  runner=new AbortController();
  const {signal}=runner;
  const warnings=[];
  const jobs=[];
  try{
   for(const site of sites){
    const account=linked(site);
    const title=providers[site];
    if(!account.lastSync||Date.now()-account.lastSync>=interval){
     output.textContent=title+' · '+t('Обновляем партии…','Refreshing games…');
     try{
      await syncSample(site,account.user,undefined,signal);
      ratingRequested.add(site);
      refresh();
     }catch{
      signal.throwIfAborted();
      warnings.push(title+' · '+(retryMessage(site)||t('Нет связи. Используем сохранённые партии.','Offline. Using saved games.')));
     }
    }
    if(ratingRequested.delete(site)){
     try{await refreshRatings(site,account.user,signal);refresh()}
     catch{signal.throwIfAborted();warnings.push(title+' · '+t('Рейтинг не обновлён','Rating unavailable'))}
    }
    const current=linked(site);
    const limit=depth();
    for(const color of ['white','black']){
     for(const game of current[color]?.sample||[]){
      if(!game.notation||game.outcome==='unknown'||game.notation.every((_,i)=>game.marks?.[i]?.[0]===limit))continue;
      jobs.push({site,user:current.user,game,color});
     }
    }
   }
   jobs.sort((a,b)=>[b.game.date,b.game.time].join().localeCompare([a.game.date,a.game.time].join()));
   const started=Date.now();
   for(const [i,item] of jobs.entries()){
    if(Date.now()-started>=interval)break;
    if(blocked())break;
    signal.throwIfAborted();
    await review(item.site,item,signal,(n,total)=>{
     output.textContent=providers[item.site]+' · '+t('Автоанализ','Auto-review')+' '+(i+1)+' / '+jobs.length+' · '+t('Полуход','Ply')+' '+n+' / '+total;
    });
    if(!blocked())refresh();
   }
   signal.throwIfAborted();
   output.textContent=warnings.join(' ')||t('Автоанализ включён · проверка каждые 15 минут','Auto-review on · checking every 15 minutes');
  }catch{
   if(!signal.aborted)output.textContent=t('Автоанализ прерван. Повторим позже.','Auto-review interrupted. Will retry later.');
  }finally{
   runner=null;
   const next=Math.min(...sites.map(site=>(linked(site)?.lastSync||0)+interval-Date.now()));
   schedule(signal.aborted?15000:warnings.length?interval:Math.max(1000,next));
  }
 }
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)pause();else schedule();
 },{signal:lifecycle.signal});
 new MutationObserver((_,observer)=>{
  if(!root.isConnected){pause();lifecycle.abort();observer.disconnect()}
 }).observe(document.body,{subtree:true,childList:true});
 return {control,reset,pause,schedule,busy:value=>{
  manual+=value?1:-1;
  if(value)pause();else schedule();
 }};
}
