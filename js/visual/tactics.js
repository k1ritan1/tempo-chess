import {Chess} from '../../vendor/chess.js';

const price={p:1,n:3,b:3,r:5,q:9,k:0};
const opposite=c=>c==='w'?'b':'w';
const gain=m=>(price[m.captured]||0)+(m.promotion?price[m.promotion]-1:0);
const key=x=>[x.color,x.kind,x.from,x.to,x.target,x.second].join(':');
const sort=(a,b)=>b.rank-a.rank||b.net-a.net;
const pieces=c=>c.board().flat().filter(Boolean);

// Only count legal replies. This is a two-ply material screen, not a static
// exchange oracle: even a positive balance may be refuted on a later move.
function candidate(m,deep=false){
 const item={color:m.color,from:m.from,to:m.to,san:m.san,target:m.captured,net:0};
 if(m.san.endsWith('#'))return {...item,kind:'mate',rank:6};
 if(!gain(m)&&!(deep&&m.san.endsWith('+')))return;
 const next=new Chess(m.after);
 if(next.isDraw())return;
 const replies=next.moves({verbose:true});
 if(deep&&next.inCheck()&&replies.length){
  const lines=[];
  for(const reply of replies){
   const mate=new Chess(reply.after).moves().find(s=>s.endsWith('#'));
   if(!mate)break;
   lines.push([reply.san,mate]);
  }
  if(lines.length===replies.length)return {...item,kind:'mate2',rank:6,lines};
 }
 if(!gain(m)||replies.some(r=>r.san.endsWith('#')))return;
 const best=replies.reduce((a,b)=>gain(b)>gain(a)?b:a,replies[0]);
 const net=gain(m)-gain(best);
 if(net<=0)return;
 return {...item,kind:m.promotion?'promotion':'material',rank:net>=3?4:2,net,
  reply:best.san,recapture:replies.some(r=>r.to===m.to&&r.captured)};
}

function scan(c,deep=false){
 if(c.isGameOver())return [];
 return c.moves({verbose:true}).map(m=>candidate(m,deep)).filter(Boolean).sort(sort);
}

// A change of turn only seeds hypotheses. Never present it as a legal line.
// Every conditional motif needs a witness in the actual legal response tree.
function hypotheses(c){
 if(c.inCheck()||c.isGameOver())return [];
 const fields=c.fen().split(' ');
 fields[1]=opposite(c.turn());
 fields[3]='-';
 return scan(new Chess(fields.join(' ')));
}
function match(a,b){return key(a)===key(b)}
function witness(item,replies,known){
 const hits=[],stops=[];
 for(const r of replies){
  let hit;
  if(known)hit=known[r.san].find(x=>match(x,item));
  else{
   const board=new Chess(r.after);
   const move=board.moves({square:item.from,verbose:true}).find(m=>m.san.replace(/[+#]$/,'')===item.san.replace(/[+#]$/,''));
   if(move)hit=candidate(move);
  }
  if(hit&&match(hit,item)){
   hits.push({move:r.san,hit});
   if(!known)break;
  }else stops.push(r.san);
 }
 if(!hits.length)return;
 const {hit,move}=hits[0];
 return {...hit,conditional:true,after:move,stops:known?stops:undefined,count:known?hits.length:undefined};
}

function motifs(c){
 const all=pieces(c),out=[];
 for(const king of all.filter(p=>p.type==='k')){
  const color=opposite(king.color);
  for(const from of c.attackers(king.square,color))
   out.push({kind:'check',rank:5,from,to:king.square,color});
 }
 for(const p of all){
  if(p.type==='k')continue;
  const enemy=opposite(p.color);
  const targets=all.filter(q=>q.color===enemy&&q.type!=='p'&&c.attackers(q.square,p.color).includes(p.square));
  if(targets.length>=2&&targets.some(q=>q.type==='k'||price[q.type]>price[p.type]))
   out.push({kind:'fork',rank:1,color:p.color,from:p.square,to:targets[0].square,second:targets[1].square});
  const king=all.find(q=>q.color===p.color&&q.type==='k');
  const copy=new Chess(c.fen());
  copy.remove(p.square);
  const from=copy.attackers(king.square,enemy).find(a=>!c.attackers(king.square,enemy).includes(a));
  if(from)out.push({kind:'pin',rank:1,color:enemy,from,to:p.square,second:king.square});
 }
 return out;
}

function summary(c,immediate,known,deep){
 const replies=c.isGameOver()?[]:c.moves({verbose:true});
 const pending=hypotheses(c).map(x=>witness(x,replies,known)).filter(Boolean);
 const events=[...immediate,...pending,...motifs(c)].sort(sort);
 for(const e of events){
  e.piece=c.get(e.from)?.type;
  e.victim=c.get(e.to)?.type;
 }

 if(deep&&c.inCheck())for(const e of events)if(e.kind==='check')e.escapes=replies.map(m=>m.san);
 return events;
}

export function compare(events,previous){
 const before=previous||[];
 const changes=events.map(e=>{
  const was=before.find(x=>match(e,x));
  const delta=was?(e.net||0)-(was.net||0):0;
  return {...e,change:!previous?'':!was?'new':delta>0?'up':delta<0?'down':'same'};
 });
 if(previous)for(const old of before)if(!events.some(x=>match(x,old)))changes.push({...old,change:'gone'});
 return changes;
}

export function analyzeThreats(fen,parentFen,priorEvents){
 const board=new Chess(fen);
 const moves=board.isGameOver()?[]:board.moves({verbose:true});
 const replies=Object.fromEntries(moves.map(m=>[m.san,scan(new Chess(m.after))]));
 const events=summary(board,scan(board,true),replies,true);
 const parent=parentFen&&new Chess(parentFen);
 const previous=priorEvents?priorEvents.filter(e=>!['gone','played','missed'].includes(e.change))
  .map(({discovered,change,...event})=>event):parent?summary(parent,scan(parent,true)):null;
 const moved=parent?.moves({verbose:true}).find(m=>m.after===fen);
 if(moved)for(const e of events){
  if(e.color===moved.color&&e.from!==moved.to&&['b','r','q'].includes(board.get(e.from)?.type)
   &&!parent.attackers(e.to,e.color).includes(e.from)&&board.attackers(e.to,e.color).includes(e.from))e.discovered=moved.from;
 }
 const branches={};
 for(const move of moves){
  const next=new Chess(move.after);
  const changed=compare(summary(next,replies[move.san]),events);
  const created=changed.filter(x=>x.change==='new'||x.change==='up');
  // A threat which survived the move is now executable. Even if its
  // geometry did not change, ignoring mate must never look quiet.
  const risk=changed.find(x=>x.change!=='gone'&&x.color!==move.color&&
   (x.rank===6||x.net>gain(move)));

  const idea=created.find(x=>x.color===move.color);
  const defense=changed.find(x=>x.change==='gone'&&x.color!==move.color&&x.rank>=2);
  const played=events.find(x=>x.san===move.san&&!x.conditional);
  const main=played?.rank===6?played:risk?.rank===6||risk?.net>=3?risk:
   defense?.rank===6?defense:risk||played||idea||defense;
  const type=!main?'quiet':main===risk?'risk':main===defense?'defense':main.rank>=5?'king':main.rank===1?'idea':'attack';
  branches[move.san]={type,main,changes:changed,defense};
 }
 const changes=compare(events,previous);
 for(const e of changes)if(e.change==='gone'&&moved&&e.color===moved.color&&e.san){
  if(e.san===moved.san)e.change='played';
  else if(e.kind==='mate'||e.kind==='mate2')e.change='missed';
 }
 // Declining mate is a missed opportunity even if the opponent may
 // still overlook it on their next turn.
 if(moved&&!moved.san.endsWith('#')&&!changes.some(e=>e.change==='missed')){
  const missed=previous.find(e=>!e.conditional&&e.kind==='mate');
  if(missed)changes.push({...missed,change:'missed'});
 }
 return {events:changes,branches,turn:board.turn(),terminal:board.isGameOver()};
}
