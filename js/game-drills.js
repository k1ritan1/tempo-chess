import {profile} from './profile.js';
import {Chess} from '../vendor/chess.js';
import {t} from './language.js';

const key='tempo.game-drills.v1';
const read=()=>JSON.parse(profile.getItem(key)||'[]');
const identity=fen=>fen.split(' ').slice(0,4).join(' ');

// Only save the selected positions and moves, never the PGN or player names.
export function keepFindings(findings){
  const saved=new Map(read().map(entry=>[identity(entry.fen),entry]));
  for(const {m,suggested,loss,mate,depth=10} of findings){
    const position=identity(m.before);
    const previous=saved.get(position);
    if(previous && previous.loss>=loss)continue;
    saved.set(position,{fen:m.before,played:m.san,suggested,loss,depth,mate:!!mate});
  }
  profile.setItem(key,JSON.stringify([...saved.values()]));
  return saved.size;
}

export function gameDrills(){
  return read().sort((a,b)=>b.loss-a.loss).map(({fen,played,suggested,loss,mate,depth=10})=>{
    const m=new Chess(fen).move(suggested);
    return {
      fen,key:'game '+identity(fen)+' '+suggested,
      answers:[m.from+m.to+(m.promotion||'')],priority:loss,
      title:t('Мои партии','My games')+' · Stockfish '+depth+' ply',
      engine:true,
      note:t('В партии','Played')+' '+played+' → '+suggested+' · '+
        (mate?t('Мат в расчёте','Mate line'):t('Потеря','Loss')+' '+(loss/100).toFixed(2))
    };
  });
}
