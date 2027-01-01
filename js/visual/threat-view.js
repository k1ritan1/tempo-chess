import {Chess} from '../../vendor/chess.js';
import {t} from '../language.js';
import {arrowPath} from './overlay.js';

const names={
 mate:t('Мат в один ход','Mate in one'),mate2:t('Мат в два хода','Mate in two'),
 check:t('Шах','Check'),material:t('Возможное взятие','Potential gain'),
 promotion:t('Превращение','Promotion'),fork:t('Возможная вилка','Possible fork'),
 pin:t('Связка с королём','Absolute pin'),attack:t('Нападение','Attack'),guard:t('Защита','Defense')
};
const changes={new:t('Новая','New'),gone:t('Исчезла','Gone'),same:t('Сохранилась','Persists'),up:t('Усилилась','Stronger'),down:t('Ослабла','Weaker')};
const types={risk:t('Риск','Risk'),defense:t('Защита','Defense'),king:t('Король','King'),attack:t('Тактика','Tactic'),idea:t('Идея','Idea'),quiet:t('Без явной тактики','No immediate tactic')};
const team=c=>c==='w'?t('Белые','White'):t('Чёрные','Black');
const lane=e=>e.kind==='guard'?'defense':e.rank>=5?'king':e.rank>=2?'attack':'idea';
const route=e=>e.from+' → '+e.to+(e.second?' / '+e.second:'');
const pieceNames={p:t('пешка','pawn'),n:t('конь','knight'),b:t('слон','bishop'),r:t('ладья','rook'),q:t('ферзь','queen'),k:t('король','king')};
const describe=e=>team(e.color)+' · '+names[e.kind]+' · '+route(e);
const pieces=e=>[e.piece&&pieceNames[e.piece]+' '+e.from,e.victim&&pieceNames[e.victim]+' '+e.to].filter(Boolean).join(' → ');
const evidence=e=>{
 if(e.kind==='check')return e.escapes?.length?t('Ответы: ','Replies: ')+e.escapes.slice(0,6).join(', ')+(e.escapes.length>6?'…':''):t('Король под шахом','King in check');
 if(e.kind==='mate2')return [e.san,...e.lines[0]].join(' ')+' · '+t('Проверены все ответы','All replies checked')+' ('+e.lines.length+')';
 if(e.kind==='pin')return t('Уход с линии откроет шах. Выигрыш не доказан.','Leaving the line exposes the king. No proven gain.');
 if(e.kind==='fork')return t('Две цели. Выигрыш не доказан.','Two targets. No proven gain.');
 if(e.rank===0)return t('Геометрия поля. Выгода не оценивалась.','Geometric relation only. No gain evaluated.');
 const line=[e.after,e.san,e.reply].filter(Boolean).join(' ');
 if(e.kind==='mate')return line;
 return line+' · '+t('Баланс после ответа +','Balance after reply +')+e.net+t('. Дальнейшая компенсация возможна.','. Later compensation is possible.');
};
export function branchLabel(branch){
 if(!branch||!branch.main)return '';
 const {main:e,type}=branch;
 const mate=e.kind==='mate'||e.kind==='mate2';
 if(type==='defense'&&mate)return t('Защита от мата','Stops mate');
 if(type==='defense'&&e.kind==='material')return t('Снижает риск · ','Reduces risk · ')+e.to;
 if(mate&&e.conditional)return t('Угроза мата','Mate threat');
 if(type==='king'&&mate)return names[e.kind];
 const reason=type==='defense'?t('Снято','Stops'):type==='risk'&&mate?t('Допускает мат','Allows mate'):mate?names[e.kind]:e.kind==='check'?names.check:types[type];
 return reason+' · '+(e.san||route(e));
}
export function branchHint(branch){
 if(!branch)return '';
 if(!branch.main)return types.quiet;
 const {main,type}=branch;
 if(type==='defense'){
  const counter=branch.changes.find(x=>x.change==='new'&&x.color!==main.color&&x.san);
  return t('Снимает угрозу ','Stops ')+(main.san||route(main))+(counter?t(' · ответная идея ',' · counterplay ')+counter.san:'');
 }
 const also=branch.defense&&type==='risk'?t(' · снимает ',' · stops ')+(branch.defense.san||route(branch.defense)):'';
 return types[type]+' · '+describe(main)+' · '+evidence(main)+also;
}

function links(c,defense){
 const result=[];
 for(const target of c.board().flat().filter(Boolean)){
  const color=defense?target.color:target.color==='w'?'b':'w';
  for(const from of c.attackers(target.square,color))result.push({
   from,to:target.square,kind:defense?'guard':'attack',rank:0,color
  });
 }
 return result;
}

function overlay(host,e,black){
 host.replaceChildren();
 if(!e||e.change==='gone')return;
 const point=s=>[s.charCodeAt(0)-97,8-Number(s[1])].map(i=>50+(black?7-i:i)*100);
 function paint(tag,attrs){
  const shape=document.createElementNS(host.namespaceURI,tag);
  for(const [key,value] of Object.entries(attrs))shape.setAttribute(key,value);
  host.append(shape);
 }
 const [x,y]=point(e.from);
 const color={king:'#c42d46',attack:'#bc560c',idea:'#6256ba',defense:'#147553'}[lane(e)];
 for(const dest of e.kind==='fork'?[e.to,e.second]:[e.to]){
  const [a,b]=point(dest);
  if(e.rank<=1||e.conditional){
   const d=Math.hypot(a-x,b-y),u=(a-x)/d,v=(b-y)/d;
   paint('line',{x1:x+u*30,y1:y+v*30,x2:a-u*30,y2:b-v*30,stroke:color,'stroke-width':9,'stroke-dasharray':'13 6'});
   paint('circle',{cx:a,cy:b,r:40,stroke:color,'stroke-width':6,fill:'none'});
  }else paint('path',{d:arrowPath(x,y,a,b,14,0),fill:color,stroke:'#fff','stroke-width':2});
 }
 paint('circle',{cx:x,cy:y,r:42,stroke:color,'stroke-width':5,fill:'none'});
}

function add(host,tag,text){
 const el=document.createElement(tag);
 if(text)el.textContent=text;
 host.append(el);
 return el;
}

export function threatView({host,container,footer,focus,ground,restore,visible,orientation}){
 const panel=add(container,'section');
 panel.id='threat-panel';
 const controls=add(panel,'div');
 const filter=(title,options)=>{
  const select=add(controls,'select');
  select.ariaLabel=title;
  for(const [value,label] of Object.entries(options))select.add(new Option(label,value));
  select.onchange=()=>{selected=0;render()};
  return select;
 };
 const color=filter(t('Сторона','Side'),{all:t('Обе стороны','Both sides'),w:team('w'),b:team('b')});
 const category=filter(t('Фильтр угроз','Threat filter'),{
  all:t('Главное','Main threats'),new:t('Новые','New'),gone:t('Исчезнувшие','Gone'),
  critical:t('Король','King'),potential:t('Если не ответить','If ignored'),motifs:t('Мотивы','Motifs'),
  attack:t('Нападения','Attacks'),guard:t('Защита','Defense')
 });
 controls.append(focus);
 const body=add(panel,'div');
 const strip=add(footer,'div');
 strip.id='threat-strip';
 let current,result,selected=0,preview,lines,failed=false;
 function reset(){
  if(preview){preview=null;restore()}
 }
 function render(){
  if(panel.hidden)return;
  reset();
  body.replaceChildren();
  strip.replaceChildren();
  delete body.dataset.tone;
  delete strip.dataset.tone;
  host.replaceChildren();
  if(!result){
   add(body,'small',failed?t('Расчёт угроз недоступен','Threat scan unavailable'):t('Проверяем легальные ответы…','Checking legal replies…'));
   return;
  }
  const group=category.value;
  const auxiliary=['guard','attack'].includes(group);
  const all=auxiliary?links(new Chess(current.fen),group==='guard'):result.events;
  const items=all.filter(e=>{
   if(color.value!=='all'&&color.value!==e.color)return false;
   if(focus.value&&![e.from,e.to,e.second].includes(focus.value))return false;
   if(group==='gone')return e.change==='gone';
   if(['gone','played','missed'].includes(e.change))return false;
   if(group==='new')return e.change==='new'||e.change==='up';
   if(group==='critical')return e.rank>=5;
   if(group==='potential')return e.conditional;
   if(group==='motifs')return e.rank===1;
   return true;
  });
  selected=Math.min(selected,Math.max(0,items.length-1));
  const e=items[selected];
  if(!e){
   add(body,'b',result.terminal?t('Партия завершена','Game over'):group==='all'&&!focus.value&&color.value==='all'?t('Прямых угроз не найдено','No immediate threats found'):t('Нет совпадений','No matches'));
   if(!result.terminal)add(body,'small',t('Проверены короткие варианты. Дальние комбинации возможны.','Short lines checked. Deeper tactics may exist.'));
  }else{
   body.dataset.tone=lane(e);
   const heading=add(body,'div');
   if(items.length>1){
    const cycle=(label,step)=>{
     const button=add(heading,'button',label);
     button.onclick=()=>{selected=(selected+items.length+step)%items.length;render()};
    };
    cycle(t('Назад','Prev'),-1);
    add(heading,'small',(selected+1)+' / '+items.length);
    cycle(t('Далее','Next'),1);
   }
   add(body,'b',team(e.color)+' · '+names[e.kind]);
   add(body,'small',e.kind==='fork'||e.kind==='pin'?route(e):pieces(e)||route(e));
   const timing=e.change==='gone'?t('До последнего хода','Before last move'):e.conditional?t('После неточного ответа','After an inaccurate reply'):e.kind==='check'?t('Нужен ответ','Must respond'):e.rank>=2?t('Сейчас','Now'):t('Связь фигур','Piece relation');
   add(body,'small',[changes[e.change],timing].filter(Boolean).join(' · '));
   if(e.discovered)add(body,'small',t('Вскрыта линия после ухода с ','Line opened by vacating ')+e.discovered);
   const text=evidence(e);
   if(!e.san||e.change==='gone')add(body,'p',text);
   else if(text.includes(' · '))add(body,'p',text.split(' · ').slice(1).join(' · '));
   if(e.san&&e.change!=='gone'){
    const sequence=e.lines?[e.san,...e.lines[0]]:[e.after,e.san,e.reply].filter(Boolean);
    const row=add(body,'div');
    const position=new Chess(current.fen);
    for(const san of sequence){
     const move=position.move(san);
     const choice=add(row,'button',san);
     choice.title=t('Показать позицию после ','Show position after ')+san;
     choice.onclick=()=>{
      preview=move;
      ground.set({fen:move.after,lastMove:[move.from,move.to],check:/[+#]$/.test(san),movable:{color:undefined,dests:new Map()}});
      host.replaceChildren();
      for(const b of row.children)b.setAttribute('aria-pressed',String(b===choice));
      strip.replaceChildren();
      add(strip,'b',t('Просмотр варианта · ','Line preview · ')+san);
     };
    }
    add(row,'button',t('К позиции','Return')).onclick=render;
   }
   if(e.stops&&e.change!=='gone'){
    const stops=e.stops;
    const best=lines?.best?.pv[0];
    const examples=[...new Set([...(stops.includes(best)?[best]:[]),...stops])];
    add(body,'small',stops.length?t('Избегают этого сценария: ','Avoid this line: ')+examples.slice(0,4).join(', ')+(stops.length>4?'…':''):t('Этот ответ возможен на любой ход','Possible after every move'));
   }
   if(visible())overlay(host,e,orientation());
  }
  const missed=result.events.find(e=>e.change==='missed');
  if(missed&&group==='all')add(body,'small',t('Упущена матовая возможность: ','Missed mating opportunity: ')+missed.san);
  const gone=result.events.filter(x=>x.change==='gone');
  if(current.san&&gone.length&&group==='all'){
   const details=add(body,'details');
   add(details,'summary',current.san+t(' · исчезло идей: ',' · ideas gone: ')+gone.length);
   for(const old of gone)add(details,'small',describe(old)+(old.san?' · '+old.san:''));
  }
  if(lines?.best){
   const best=lines.best;
   const proof=result.events.find(x=>x.rank===6&&!x.conditional&&!['missed','gone','played'].includes(x.change));
   if(best.mate!=null&&!proof){
    add(body,'b',team(best.mate>0?'w':'b')+t(' · Stockfish видит мат за ',' · Stockfish sees mate in ')+Math.abs(best.mate));
   }
   add(body,'small',(proof&&best.pv[0]!==proof.san?t('Другой вариант · ','Alternative · '):'')+'Stockfish · '+t('глубина ','depth ')+best.depth+' · '+best.pv.slice(0,6).join(' '));
  }
  const key=add(strip,'div');
  for(const type of ['risk','attack','defense','idea']){
   const tag=add(key,'span',type==='risk'?t('Риск / король','Risk / king'):types[type]);
   tag.dataset.tone=type;
  }
  add(strip,'small',t('Наведите на ход для сравнения. Пунктир обозначает условный вариант или связь фигур.','Hover a move to compare. Dashes indicate conditional lines or piece relations.'));
 }
 function show(node,report,analysis,error){
  const next=!!node;
  reset();
  panel.hidden=strip.hidden=!next;
  if(!next){current=null;return}
  if(current!==node)selected=0;
  current=node;result=report;lines=analysis;failed=error;
  render();
 }
 function peek(node){
  if(!current||!result)return;
  if(!node){if(preview)render();return}
  if(node.parent!==current)return;
  const branch=result.branches[node.san];
  if(!branch||preview===node)return;
  preview=node;
  ground.set({fen:node.fen,lastMove:[node.code.slice(0,2),node.code.slice(2,4)],check:node.san.endsWith('+'),movable:{color:undefined,dests:new Map()}});
  const e=branch.main;
  const drawn=e&&e.san===node.san&&!e.conditional?null:e;
  overlay(host,visible()?drawn:null,orientation());
  strip.replaceChildren();
  strip.dataset.tone=branch.type;
  add(strip,'b',t('Просмотр ','Preview ')+node.number+' '+node.san+' · '+branchHint(branch));
  const score=lines?.scores.get(node.san);
  const pv=score?.pv;
  if(pv)add(strip,'small','Stockfish · '+t('глубина ','depth ')+score.depth+' · '+pv.join(' '));
 }
 return {show,peek};
}
