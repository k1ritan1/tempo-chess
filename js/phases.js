import {t} from './language.js';

export const phases=[t('Дебют','Opening'),t('Миттельшпиль','Middlegame'),t('Эндшпиль','Endgame')];

// Classify the position before each move. Promotions never restart a phase.
const values={q:9,r:5,b:3,n:3};
export function timeline(moves){
 let phase=0;
 return moves.map((move,i)=>{
  const board=move.before.split(' ')[0].toLowerCase();
  let material=0;
  for(const piece of board)material+=values[piece]||0;
  if(material<=26||(!board.includes('q')&&material<=32))phase=2;
  else if(phase===0&&(i>=20||!board.includes('q')))phase=1;
  return phase;
 }).join('');
}
