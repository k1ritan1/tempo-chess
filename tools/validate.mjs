import {ids,read} from './audit.mjs';
import {Chess} from '../vendor/chess.js';
import {parseMoves,toPgn,expandPgn} from '../js/pgn.js';
import assert from 'node:assert/strict';

const roots={
 italian:'e4 e5 Nf3 Nc6 Bc4',ponziani:'e4 e5 Nf3 Nc6 c3',scotch:'e4 e5 Nf3 Nc6 d4',
 'queens-gambit':'d4 d5 c4',london:'d4 (?:d5|Nf6) Bf4',alapin:'e4 c5 c3',
 'caro-counter':'e4 c6','caro-kann':'e4 c6',scandinavian:'e4 d5',french:'e4 e6','french-black':'e4 e6',
 okelly:'e4 c5 Nf3 a6',kan:'e4 c5','open-sicilian':'e4 c5'
};
const cost={p:1,n:3,b:3,r:5,q:9,k:0};
export function validate(id,base,patches,root=roots[id]){
 const rows=base.lines.slice(),seen=new Set(),positions=new Map(),warnings=[];
 for(const [i,l] of Object.entries(patches)){
   if(rows[i])assert.deepEqual(l.moves.slice(0,rows[i].moves.length),rows[i].moves,id+' prefix '+i);
   rows[i]={...rows[i],...l};
 }
 for(const [i,l] of rows.entries()){
   const key=id+' #'+(i+1),text=l.moves.join(' ').replace(/[+#]/g,'');
   assert.ok(!seen.has(text),key+' duplicate');seen.add(text);
   assert.ok(new RegExp('^'+root+'( |$)').test(text),key+' '+text);
   const game=new Chess(l.fen);
   for(const [j,m] of l.moves.entries()){
     const before=game.fen().split(' ').slice(0,4).join(' ');
     const played=game.move(m),after=game.fen().split(' ').slice(0,4).join(' ');
     assert.equal(played.san.endsWith('#'),m.endsWith('#'),key);
     const edge=before+' '+played.lan;
     if(positions.has(edge))assert.equal(positions.get(edge),after,key);
     positions.set(edge,after);
     if(l.error===j)assert.equal(played.color===base.color[0],false,key);
   }
   const pgn=toPgn(l.moves);
   if(!l.fen){
     const parsed=parseMoves(pgn);
     assert.ok(!parsed.error&&parsed.moves.length===l.moves.length,key);
   }
   if(l.trap){
     assert.equal(game.isCheckmate(),l.mate,key);
     if(l.mate)assert.notEqual(game.turn(),base.color[0],key);
     else{
       const net=game.board().flat().filter(Boolean).reduce((s,p)=>s+cost[p.type]*(p.color===base.color[0]?1:-1),0);
       assert.ok(net===l.net&&net>=2&&!game.isCheck(),key+' material');
     }
     if(l.error!=null){
       assert.equal(l.moves[l.error+1],l.key,key);
       assert.ok(l.defense&&(l.depth>=22||l.verification>=18),key);
       assert.equal(parseMoves(toPgn(l.moves.slice(0,l.error))+' '+l.defense).error,null,key);
     }
   }else if(!game.isCheckmate() && (l.moves.length<16 || game.isCheck()))warnings.push(i+1);
 }
 console.log(id,rows.length,'review',warnings.join(',')||'—');
}
assert.ok(expandPgn('1. e4 e5 2. Kxe8').errors.length);
for(const id of process.argv.length>2?process.argv.slice(2):ids){
 validate(id,read(id),(await import('../js/theory/'+id+'.js')).default);
}
