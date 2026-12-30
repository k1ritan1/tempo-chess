import fs from 'node:fs';
const {Chess}=await import(process.cwd()+'/vendor/chess.js');
const db={};
for(const letter of 'abcde'){
 for(const line of fs.readFileSync(process.argv[2]+'/'+letter+'.tsv','utf8').trim().split('\n').slice(1)){
  const [eco,name,pgn]=line.split('\t');
  const c=new Chess();
  for(const san of pgn.replace(/\d+\./g,'').trim().split(/\s+/)){
   const k=c.fen().split(' ').slice(0,4).join(' ');
   const m=c.move(san);
   const entry=db[k]??=['',[]];
   if(!entry[1].includes(m.san))entry[1].push(m.san);
  }
  (db[c.fen().split(' ').slice(0,4).join(' ')]??=['',[]])[0]=eco+' · '+name;
 }
}
fs.writeFileSync('js/visual/openings.json',JSON.stringify(db));
console.log(Object.keys(db).length)
