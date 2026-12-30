import {t,lang} from './language.js';
import {accuracyText,weightedMoves} from './accuracy.js';
import {phases} from './phases.js';
import {depth} from './review-settings.js';

// Keep individual results for completed samples that leave the rolling archive.
// Repeated imports replace individual games, including corrected PGNs.
export function collect(account){
 const records=new Map((account.trend||[]).map(row=>[row.id,row]));
 for(const color of ['white','black']){
  for(const game of account[color]?.sample||[]){
   const {date,marks,notation,phases:stages,outcome}=game;
   if(!notation||!marks||!stages||outcome==='unknown'||!/^\d{4}\.\d{2}\.\d{2}$/.test(date))continue;
   const first=color==='white'?0:1;
   const limit=marks[first]?.[0];
   if(!limit)continue;
   const rows=weightedMoves(marks,limit);
   const own=[];
   for(let i=first;i<notation.length;i+=2){
    if(!rows[i])break;
    own.push({...rows[i],stage:+stages[i]});
   }
   if(!own.length||own.length!==Math.ceil((notation.length-first)/2))continue;
   const values=[-1,0,1,2].map(stage=>{
    const list=own.filter(m=>stage<0||m.stage===stage);
    return list.length?parseFloat(accuracyText(list)):null;
   });
   const id=[limit,color,game.source||[date,game.time,game.opponent,notation.join(' ')].join('/')].join('|');
   records.set(id,{id,date,limit,values,color,outcome,mode:game.mode,rating:game.rating,bad:own.filter(m=>m.level).length});
  }
 }
 return [...records.values()].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,500);
}

export function trendPanel(root,accounts){
 const panel=document.createElement('section');
 panel.className='accuracy-history';
 root.append(panel);
 const node=(parent,tag,text)=>{
  const el=document.createElement(tag);
  el.textContent=text||'';
  parent.append(el);
  return el;
 };
 const top=node(panel,'div');
 top.className='report-head';
 node(top,'h3',t('Динамика точности','Accuracy history'));
 const select=(label,items)=>{
  const el=node(top,'select');
  el.ariaLabel=label;
  items.forEach(([id,name])=>el.add(new Option(name,id)));
  el.onchange=update;
  return el;
 };
 const stage=select(t('Стадия','Phase'),[t('Все стадии','All phases'),...phases].map((s,i)=>[i,s]));
 const side=select(t('Цвет','Color'),[['',t('Оба цвета','Both sides')],['white',t('Белые','White')],['black',t('Чёрные','Black')]]);
 const mode=select(t('Контроль времени','Time control'),[['',t('Все контроли','All speeds')],['bullet',t('Пуля','Bullet')],['blitz',t('Блиц','Blitz')],['rapid',t('Рапид','Rapid')],['long',t('Длинные партии','Long games')]]);
 const content=node(panel,'div');
 const fmt=n=>n.toLocaleString(lang,{maximumFractionDigits:1})+'%';
 const mean=rows=>rows.reduce((a,b)=>a+b.values[+stage.value],0)/rows.length;
 function update(){
  content.replaceChildren();
  const limit=depth();
  const games=accounts.flatMap(collect).filter(r=>r.limit===limit&&r.values[+stage.value]!=null&&(!side.value||side.value===r.color)&&(!mode.value||mode.value===r.mode));
  if(!games.length){
   node(content,'p',t('Разберите все свои ходы в партии с датой. Глубина ','Finish reviewing your moves in a dated game. Depth ')+limit);
   return;
  }
  const days=new Map();
  for(const row of games){
   if(!days.has(row.date))days.set(row.date,[]);
   days.get(row.date).push(row);
  }
  const series=[...days].sort(([a],[b])=>a.localeCompare(b)).slice(-14);
  const visible=series.flatMap(([,rows])=>rows);
  const heading=node(content,'p');
  node(heading,'strong',fmt(mean(visible)));
  heading.append(' · '+t('Партий','Games')+' '+visible.length+' · '+t('Победы','Wins')+' '+fmt(100*visible.filter(r=>r.outcome==='win').length/visible.length)+' · '+t('Глубина','Depth')+' '+limit);
  const latest=Date.parse(series.at(-1)[0].replaceAll('.','-'));
  const age=g=>(latest-Date.parse(g.date.replaceAll('.','-')))/86400000;
  const current=games.filter(g=>age(g)<7);
  const previous=games.filter(g=>age(g)>=7&&age(g)<14);
  if(previous.length&&current.length){
   const diff=mean(current)-mean(previous);
   const summary=rows=>fmt(mean(rows))+' ('+rows.length+')';
   node(content,'p',t('Неделя по последнюю игру и предыдущая, точность (партий)','Seven days ending on latest game vs prior week, accuracy (games)')+' · '+summary(current)+' / '+summary(previous)+' · '+(diff>0?'+':'')+diff.toFixed(1)+t(' п. п.',' pp'));
  }
  const plot=node(content,'div');
  plot.className='trend-plot';
  const detail=node(content,'output');
  let active;
  for(const [date,rows] of series){
   const avg=mean(rows);
   const bar=node(plot,'button');
   bar.ariaLabel=date+' · '+fmt(avg);
   const fill=node(bar,'i');
   fill.style.height=Math.max(1,avg/1.26)+'%';
   node(bar,'span',date.slice(8)+'.'+date.slice(5,7));
   bar.onclick=()=>{
    active?.setAttribute('aria-pressed','false');
    active=bar;
    bar.setAttribute('aria-pressed','true');
    detail.textContent=date.split('.').reverse().join('.')+' · '+fmt(avg)+' · '+t('Партий','Games')+' '+rows.length;
    if(!+stage.value)detail.textContent+=' · '+t('Потерь','Mistakes')+' '+rows.reduce((a,r)=>a+r.bad,0);
    if(accounts.length===1&&mode.value){
     const ratings=rows.map(r=>r.rating).filter(Number.isFinite);
     if(ratings.length)detail.textContent+=' · '+t('Средний рейтинг','Mean rating')+' '+Math.round(ratings.reduce((a,b)=>a+b)/ratings.length);
    }
   };
  }
  plot.lastElementChild.click();
  plot.scrollLeft=plot.scrollWidth;
  node(content,'small',t('Среднее по полностью проверенным партиям за последние 14 игровых дней с оценками. Выберите столбец для подробностей.','Mean of fully reviewed games for the last 14 rated days. Select a bar for details.'));
 }
 update();
 return update;
}
