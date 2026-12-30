import {Chess} from '../../vendor/chess.js';
export const initial=new Chess().fen();
export const uci=m=>m.from+m.to+(m.promotion||'');
export function root(fen=initial){
 const board=new Chess(fen);
 // chess.js validates FEN fields, but a side may not leave its own king in check.
 const last=board.turn()==='w'?'b':'w';
 const kings=board.board().flat().filter(p=>p?.type==='k'&&p.color===last);
 if(kings.length!==1||board.isAttacked(kings[0].square,board.turn()))throw Error('FEN');
 return {id:'r',fen:board.fen(),kids:[],note:'',open:true};
}
export function child(parent,input,save=true){
 const c=new Chess(parent.fen);
 const m=c.move(input);
 const code=uci(m);
 const found=parent.kids.find(x=>x.code===code);
 if(found)return found;
 const node={fen:m.after,kids:[],note:'',id:parent.id+'-'+code,code,san:m.san,parent,open:false,
  number:parent.fen.split(' ')[5]+(m.color==='w'?'.':'…')};
 if(save)parent.kids.push(node);
 return node;
}
export function path(node){
 const list=[];
 for(let n=node;n;n=n.parent)list.unshift(n);
 return list;
}
// A variation starts immediately before the move that precedes '('.
export function parse(text){
 if(text.length>1000000||(text.match(/^\[Event\s/gm)||[]).length>1)throw Error('PGN');
 const start=root(text.match(/^\[FEN\s+"([^"]+)"\]/m)?.[1]);
 const stack=[];
 let n=start,count=0;
 for(const token of text.replace(/^\s*\[\w+\s+"[^\n]*"\]\s*$/gm,'').match(/\{[^}]*\}|;[^\n]*|[()]|[^\s(){};]+/g)||[]){
  if(token==='('){
   if(!n.parent)throw Error('PGN');
   stack.push(n);
   n=n.parent;
  }else if(token===')'){
   if(!stack.length)throw Error('PGN');
   n=stack.pop();
  }else if(/^[{;]/.test(token)){
   n.note=[n.note,token.slice(1,token[0]==='{'?-1:undefined).trim()].filter(Boolean).join(' ');
  }else{
   const san=token.replace(/^\d+\.+/,'').replace(/\$\d+/g,'').replace(/[!?]+$/,'');
   if(!san||/^(?:1-0|0-1|1\/2-1\/2|\*|\.\.\.)$/.test(san))continue;
   if(++count>4000||stack.length>100)throw Error('PGN');
   n=child(n,san);
  }
 }
 if(stack.length||(!count&&!text.includes('[FEN')&&!text.includes('*')))throw Error('PGN');
 return start;
}
export function exportPgn(start){
 const comment=n=>n.note?' {'+n.note.replace(/[{}]/g,'')+'}':'';
 function line(node,side=false){
  let out='';
  while(node){
   out+=node.number.replace('…','...')+' '+node.san+comment(node)+' ';
   if(!side)for(const other of node.parent.kids.slice(1))out+='('+line(other,true)+') ';
   node=node.kids[0];
   side=false;
  }
  return out.trim();
 }
 return '[Event "Tempo"]\n[Result "*"]\n'+(start.fen===initial?'':'[SetUp "1"]\n[FEN "'+start.fen+'"]\n')+'\n'+comment(start)+ ' '+line(start.kids[0])+' *';
}
