import {t} from './language.js';
import {profile} from './profile.js';
const key='tempo.review-depth';
const options=[8,10,12,14,16,18,20];
export function depth(){
 const n=Number(profile.getItem(key));
 return options.includes(n)?n:10;
}
export function depthPicker(parent,change){
 const label=document.createElement('label');
 label.className='review-depth';
 label.append(t('Глубина Stockfish','Stockfish depth'));
 const select=document.createElement('select');
 for(const n of options)select.add(new Option(n,n));
 select.value=depth();
 select.onchange=()=>{
  profile.setItem(key,select.value);
  change?.();
 };
 label.append(select);
 parent.append(label);
 return select;
}
export const levels=['',t('Неточность','Inaccuracy'),t('Ошибка','Mistake'),t('Зевок','Blunder')];
export function breakdown(rows){
 return [t('Неточности','Inaccuracies'),t('Ошибки','Mistakes'),t('Зевки','Blunders')]
  .map((name,i)=>name+' '+rows.filter(r=>r.level===i+1).length).join(' · ');
}
