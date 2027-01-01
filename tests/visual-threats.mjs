import assert from 'node:assert/strict';
import {Chess} from '../vendor/chess.js';
import {analyzeThreats} from '../js/visual/tactics.js';

function play(text){
 const board=new Chess();
 let before;
 for(const san of text.split(' ')){before=board.fen();board.move(san)}
 return analyzeThreats(board.fen(),before);
}
assert.deepEqual(play('e4').events,[]);
const knight=play('e4 e5 Nf3');
assert(knight.events.some(x=>x.conditional&&x.san==='Nxe5'&&x.change==='new'&&x.stops.includes('Nc6')));
assert.equal(knight.branches.Nc6.type,'defense');
assert(play('e4 e5 Nf3 Nc6').events.some(x=>x.change==='gone'&&x.san==='Nxe5'));
const scholar=play('e4 e5 Bc4 Nc6 Qh5');
assert.equal(scholar.events[0].san,'Qxf7#');
assert.equal(scholar.branches.g6.type,'defense');
assert.equal(scholar.branches.Nf6.type,'risk');
assert.equal(scholar.branches.Nf6.main.san,'Qxf7#');
assert.equal(scholar.branches.Qg5.type,'risk');
assert.equal(scholar.branches.Qg5.main.san,'Qxg5');
const trap=play('e4 e5 Bc4 Nc6 Qh5 Nf6');
assert(trap.events.some(x=>x.san==='Qxf7#'&&!x.conditional));
assert.equal(trap.branches['Qxf7#'].type,'king');
assert(play('e4 e5 Bc4 Nc6 Qh5 Nf6 d3').events.some(e=>e.change==='missed'));
const queen=analyzeThreats('4k3/8/2p5/3p4/8/8/8/3QK3 w - - 0 1');
assert(!queen.events.some(x=>x.san==='Qxd5'));
const pin=analyzeThreats('k3r3/8/8/8/8/5q2/4N3/4K3 w - - 0 1');
assert(pin.events.some(x=>x.kind==='pin'&&x.to==='e2'));
assert(!pin.events.some(x=>x.san==='Nxf3'));
const fork=analyzeThreats('4k3/2N5/8/8/8/8/8/4K3 b - - 0 1');
assert(!fork.events.some(x=>x.kind==='fork'));
assert(analyzeThreats('r3k3/2N5/8/8/8/8/8/4K3 b - - 0 1').events.some(x=>x.kind==='fork'));
assert(analyzeThreats('7k/P7/8/8/8/8/8/4K3 w - - 0 1').events.some(x=>x.kind==='promotion'));
const forced='7k/8/5K2/8/8/8/3Q4/8 w - - 0 1';
const mate=analyzeThreats(forced).events.find(e=>e.kind==='mate2');
assert.equal(mate.san,'Qh6+');
const c=new Chess(forced);
c.move(mate.san);
assert.equal(c.moves().length,mate.lines.length);
for(const [reply,finish] of mate.lines){
 const game=new Chess(c.fen());
 game.move(reply);game.move(finish);
 assert(game.isCheckmate());
}
console.log('Quiet, defense, mate threat, counterplay, pin, fork, promotion and forced mate OK');

// In a crowded middlegame, replay every advertised sequence, including
// conditional threats, from its real position and validate every branch.
const complex='r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';
const report=analyzeThreats(complex);
const legal=new Chess(complex).moves();
assert.equal(legal.length,48);
assert.deepEqual(Object.keys(report.branches).sort(),legal.sort());
let replayed=0;
for(const [san,events] of [['',report.events],...Object.entries(report.branches).map(([s,b])=>[s,b.changes])]){
 for(const event of events){
  if(!event.san||event.change==='gone')continue;
  const board=new Chess(complex);
  for(const move of [san,event.after,event.san,event.reply].filter(Boolean))board.move(move);
  replayed++;
 }
}
assert(replayed>0);
console.log('Middlegame: 48 legal branches, '+replayed+' tactical lines replayed');
