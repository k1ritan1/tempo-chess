import {Chess} from '../../vendor/chess.js';
import {assessment} from '../accuracy.js';

const cache=new Map();
export const scoreText=s=>!s?'—':s.mate!=null?(s.mate<0?'−':'')+'M'+Math.abs(s.mate):(s.cp>0?'+':'')+(s.cp/100).toFixed(2);
export function parseInfo(line,fen){
 const hit=line.match(/^info depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+) .*?pv (.+)/);
 if(!hit||/bound/.test(line))return;
 const [,depth,index,kind,raw,moves]=hit;
 const sign=fen.split(' ')[1]==='w'?1:-1;
 const board=new Chess(fen);
 const pv=[];
 for(const code of moves.trim().split(/\s+/).slice(0,8)){
  try{pv.push(board.move({from:code.slice(0,2),to:code.slice(2,4),promotion:code[4]}).san)}catch{break}
 }
 if(!pv.length)return;
 return {depth:+depth,index:+index,pv,[kind]:sign*Number(raw)};
}
export function grade(best,move,white){
 const cp=s=>(white?1:-1)*(s.cp??(Math.sign(s.mate)*100000));
 return assessment(cp(best),cp(move),move.depth)[2];
}
export function analyze(fen,depth,signal,code=''){
 const key=[fen,depth,code].join('|');
 signal.throwIfAborted();
 if(cache.has(key))return Promise.resolve(cache.get(key));
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('../../vendor/stockfish-17.1-lite-single.js',import.meta.url));
  const results=new Map();
  const timer=setTimeout(()=>finish(Error('timeout')),depth>14?180000:45000);
  function abort(){finish(signal.reason)}
  function finish(error){
   signal.removeEventListener('abort',abort);
   clearTimeout(timer);
   worker.terminate();
   if(error||!results.size)return reject(error||Error('engine'));
   const rows=[...results.values()].sort((a,b)=>a.index-b.index);
   if(cache.size>=160)cache.delete(cache.keys().next().value);
   cache.set(key,rows);
   resolve(rows);
  }
  signal.addEventListener('abort',abort,{once:true});
  worker.onerror=()=>finish(Error('engine'));
  worker.onmessage=({data})=>{
   if(data==='readyok'){
    worker.postMessage('position fen '+fen);
    worker.postMessage('go depth '+depth+(code?' searchmoves '+code:''));
   }else if(data.startsWith('bestmove'))finish();
   else if(data.includes(' score ')){
    const line=parseInfo(data,fen);
    if(line)results.set(line.index,line);
   }
  };
  for(const command of ['uci','setoption name Hash value 16','setoption name MultiPV value '+(code?1:4),'isready'])worker.postMessage(command);
 });
}
