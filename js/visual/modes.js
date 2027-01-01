import {t} from '../language.js';
import {percent} from './overlay.js';
import {Chess} from '../../vendor/chess.js';

export function annotate(row,analysis,white,theory){
 const {line,node,level,stat}=row;
 const san=node.san;
 row.caption=san+' '+percent(stat?.share);
 if(!line)return;
 const best=analysis.best;
 const loss=best.cp!=null&&line.cp!=null?Math.max(0,(best.cp-line.cp)*(white?1:-1)):null;
 row.loss=loss;
 const second=[...analysis.scores.values()].find(x=>x.index===2);
 const only=second&&best.cp!=null&&second.cp!=null&&(best.cp-second.cp)*(white?1:-1)>=150;
 // A speculative sacrifice tag requires an accepted offer in the PV.
 let sacrifice=false;
 if(line===best&&only&&line.pv.length>=3&&best.cp*(white?1:-1)>=0){
  const pv=new Chess(node.parent.fen);
  const [move,reply,next]=line.pv.slice(0,3).map(s=>pv.move(s));
  const price={p:1,n:3,b:3,r:5,q:9,k:0};
  sacrifice=reply.to===move.to&&reply.captured&&price[reply.captured]-(price[move.captured]||0)-(price[next.captured]||0)>=2;
 }
 const key=['good','inaccuracy','mistake','blunder'][level];
 row.kind=level?key:sacrifice?'brilliant':line===best?(only?'great_find':'best'):loss!=null&&loss<=15?'excellent':'good';
 row.grade=classes[row.kind]+(theory?' · '+classes.book:'');
 row.badge=badgeUrl(row.kind);
 row.theory=theory;
 row.engineLabel=san+' '+row.value+(loss?' (−'+(loss/100).toFixed(2)+')':'');
}
export const classes={
 brilliant:t('Блестящий ход (эвристика)','Brilliant (heuristic)'),great_find:t('Сильный ход','Great'),
 best:t('Лучший ход','Best'),excellent:t('Отличный ход','Excellent'),good:t('Хороший ход','Good'),
 book:t('Теория','Book'),inaccuracy:t('Неточность','Inaccuracy'),mistake:t('Ошибка','Mistake'),blunder:t('Зевок','Blunder')
};
export const badgeUrl=key=>'vendor/classifications/'+key+'.png';
export function heatColor(score,light){
 const palette=score>0?light?['#a2d4ff','#67b7ff','#2996fc']:['#669ddf','#347fda','#145db3']:
  light?['#ffd39b','#ffaf55','#ff8a22']:['#eb994e','#e87924','#be4d0b'];
 return palette[Math.min(3,Math.abs(score))-1];
}

export function control(host,c,black,side,focus,numbers){
 const xy=s=>[s.charCodeAt(0)-97,8-Number(s[1])].map(x=>50+100*(black?7-x:x));
 function paint(tag,attrs){
  const item=document.createElementNS(host.namespaceURI,tag);
  for(const [key,value] of Object.entries(attrs))item.setAttribute(key,value);
  host.append(item);return item;
 }

 const available=new Map();
 if(focus)for(const m of c.moves({square:focus,verbose:true}))available.set(m.to,new Chess(m.after));

 for(const file of 'abcdefgh')for(const rank of '12345678'){
  const s=file+rank,[x,y]=xy(s);
  if(focus&&!available.has(s))continue;
  const position=available.get(s)||c;
  const w=position.attackers(s,'w').length,b=position.attackers(s,'b').length;
  const score=side==='w'?w:side==='b'?-b:w-b;
  if(!score&&!focus)continue;
  if(score)paint('rect',{x:x-50,y:y-50,width:100,height:100,fill:heatColor(score,(file.charCodeAt(0)+Number(rank))%2===1)});
  else if(focus)paint('circle',{cx:x,cy:y,r:9,fill:'#fff',stroke:'#344151','stroke-width':3});
  if(numbers)paint('text',{x:x-31,y:y+32,fill:'white',stroke:'#222','stroke-width':4,'paint-order':'stroke','font-size':25}).textContent=String(Math.abs(score));
 }
}
