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
 const [symbol,name]=[
  sacrifice?['!!',t('Блестящий?','Brilliant?')]:line===best?(only?['!',t('Сильный','Great')]:['★',t('Лучший','Best')]):
   loss!=null&&loss<=15?['✓',t('Отличный','Excellent')]:['+',t('Хороший','Good')],
  ['?!',t('Неточность','Inaccuracy')],['?',t('Ошибка','Mistake')],['??',t('Зевок','Blunder')]
 ][level];
 row.grade=name+(theory?' · '+t('Теория','Book'):'');
 row.engineLabel=san+symbol+' '+row.value+' Δ'+(loss==null?'—':(loss/100).toFixed(2));
}

export function control(host,c,black,side,focus,threat){
 const xy=s=>[s.charCodeAt(0)-97,8-Number(s[1])].map(x=>50+100*(black?7-x:x));
 function paint(tag,attrs){
  const item=document.createElementNS(host.namespaceURI,tag);
  for(const [key,value] of Object.entries(attrs))item.setAttribute(key,value);
  host.append(item);return item;
 }
 const pieces=c.board().flat().filter(Boolean);
 const available=new Map();
 if(focus)for(const m of c.moves({square:focus,verbose:true}))available.set(m.to,new Chess(m.after));
 const motifs=[];
 for(const file of 'abcdefgh')for(const rank of '12345678'){
  const s=file+rank,[x,y]=xy(s),piece=c.get(s);
  if(threat){
   if(!piece)continue;
   for(const color of ['w','b'])for(const from of c.attackers(s,color)){
    if(focus&&from!==focus)continue;
    const [x1,y1]=xy(from);
    paint('line',{x1,y1,x2:x,y2:y,stroke:color===piece.color?'#099969':'#df4538','stroke-width':6,'stroke-dasharray':'10 8',opacity:.72});
   }
   continue;
  }
  if(focus&&!available.has(s))continue;
  const position=available.get(s)||c;
  const w=position.attackers(s,'w').length,b=position.attackers(s,'b').length;
  const score=side==='w'?w:side==='b'?-b:w-b;
  if(!score&&!focus)continue;
  paint('rect',{x:x-49,y:y-49,width:98,height:98,fill:score>0?'#0089ed':score<0?'#f6521c':'#999','fill-opacity':Math.min(.68,.22+.13*Math.abs(score))});
  paint('text',{x:x-45,y:y+41,fill:'white',stroke:'#222','stroke-width':4,'paint-order':'stroke','font-size':25}).textContent=String(Math.abs(score));
 }
 if(!threat)return '';
 for(const p of pieces){
  if(focus&&focus!==p.square)continue;
  const targets=pieces.filter(q=>q.color!==p.color&&q.type!=='p'&&c.attackers(q.square,p.color).includes(p.square));
  if(targets.length>=2)motifs.push(t('Вилка? ','Fork? ')+p.square+' → '+targets.map(q=>q.square).join(', '));
  if(p.type==='k')continue;
  const king=pieces.find(q=>q.color===p.color&&q.type==='k');
  const enemy=p.color==='w'?'b':'w';
  const copy=new Chess(c.fen());
  copy.remove(p.square);
  if(copy.attackers(king.square,enemy).some(a=>!c.attackers(king.square,enemy).includes(a)))motifs.push(t('Связка ','Pin ')+p.square);
 }
 return motifs.join(' · ');
}
