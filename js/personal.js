import {timeStats} from './timer.js';
import {listCourses} from './courses.js';
import {names} from './ru.js';
import {t,english,lang} from './language.js';
import {profile} from './profile.js';
import {getProgress} from './store.js';

export function personal(container){
  const inline=container instanceof Element;
  const dialog=document.createElement(inline?'section':'dialog');
  dialog.className='plan-dialog personal';
  function add(parent,tag,text){
    const node=document.createElement(tag);
    if(text!==undefined)node.textContent=text;
    parent.append(node);
    return node;
  }
  const head=add(dialog,'header');
  add(head,'h2',t('Моя статистика','My statistics'));
  add(head,'button',t('Закрыть','Close')).onclick=()=>dialog.close();
  const days={};
  let correct=0,attempts=0,learned=0,due=0;
  const rows=[];
  for(const c of listCourses()){
    const stats=JSON.parse(profile.getItem('tempo:'+c.id)||'{}');
    const count=Object.keys(getProgress(c.id).discovered).length;
    const ready=new Set(Object.keys(stats.errors||{}));
    for(const [key,card] of Object.entries(stats.cards||{}))if(card.due<=Date.now())ready.add(key);
    if(!count&&!stats.total&&!Object.keys(stats.cards||{}).length)continue;
    for(const [date,n] of Object.entries(stats.days||{}))days[date]=(days[date]||0)+n;
    correct+=stats.correct||0;attempts+=stats.total||0;learned+=count;due+=ready.size;
    rows.push({c,count,stats,due:ready.size});
  }
  const accuracy=(hits,n)=>n?Math.round(100*hits/n)+'%':'—';
  add(dialog,'p',t('Точность по всем курсам','Accuracy across all courses')+' · '+accuracy(correct,attempts)+' ('+correct+'/'+attempts+')');
  add(dialog,'p',t('Изучено вариантов','Lines learned')+' · '+learned+'   /   '+t('К повторению','Due')+' · '+due);
  add(dialog,'p',t('За неделю, мин','This week, min')+' · '+Math.floor(timeStats().week/60));
  add(dialog,'h3',t('Успешные повторения за 7 дней','Successful reviews over 7 days'));
  const week=Array.from({length:7},(_,i)=>{
    const d=new Date();d.setDate(d.getDate()-6+i);
    return {d,n:days[d.toLocaleDateString('sv-SE')]||0};
  });
  const chart=add(dialog,'div');
  chart.className='week';
  const max=Math.max(1,...week.map(x=>x.n));
  for(const {d,n} of week){
    const bar=add(chart,'div');
    add(bar,'b',n);
    add(bar,'i').style.height=2+56*n/max+'px';
    add(bar,'small',d.toLocaleDateString(lang,{weekday:'short'}));
  }
  add(dialog,'h3',t('По курсам','By course'));
  if(!rows.length)add(dialog,'p',t('Завершите первый вариант, чтобы увидеть результаты.','Finish a line to see your results.'));
  for(const {c,stats,due} of rows.sort((a,b)=>b.due-a.due)){
    const a=add(dialog,'a');
    a.href='train.html?course='+encodeURIComponent(c.id)+(due?'&mode=review':'');
    add(a,'span',(!english&&names[c.id])||c.title);
    add(a,'small',accuracy(stats.correct,stats.total)+' · '+t('Повторить','Due')+' '+due);
  }
  if(inline){head.remove();container.append(dialog);return}
  document.body.append(dialog);
  dialog.onclose=()=>dialog.remove();
  dialog.showModal();
}
