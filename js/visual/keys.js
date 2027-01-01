import {t} from '../language.js';

export function shortcuts({el,help,actions}){
 const panel=el(help,'details','');
 el(panel,'summary',t('Горячие клавиши','Keyboard shortcuts'));
 const bindings=new Map();
 function bind(keys,label,action,repeat=false){
  const row=el(panel,'div','');
  el(row,'kbd',keys.map(k=>k.replace('Key','').replace('ArrowLeft','←').replace('ArrowRight','→').replace('ArrowUp','↑').replace('ArrowDown','↓')).join(' / '));
  el(row,'span',label);
  for(const key of keys)bindings.set(key,{action,repeat});
 }
 panel.className='vx-keys';
 const click=id=>()=>document.querySelector('#'+id).click();
 bind(['ArrowLeft'],t('Назад','Previous move'),click('back'),true);
 bind(['ArrowRight'],t('Вперёд','Next move'),click('next'),true);
 bind(['ArrowUp','ArrowDown'],t('Соседняя ветка','Sibling variation'),actions.sibling,true);
 bind(['Home','End'],t('Начало / конец линии','First / last move'),code=>click(code==='Home'?'first':'end')());
 bind(['KeyF'],t('Повернуть доску','Flip board'),click('flip'));
 bind(['KeyC'],t('К текущему ходу','Center move'),actions.center);
 bind(['KeyA'],t('Слой анализа','Analysis layer'),actions.arrows);
 bind(['KeyE'],t('Движок','Engine'),actions.engine);
 bind(['KeyT'],t('Угрозы / обзор','Threats / overview'),actions.threat);
 bind(['KeyN'],t('Заметка','Position note'),()=>{
  document.querySelector('#notes').open=true;
  document.querySelector('#note').focus();
 });
 bind(['KeyP'],t('FEN / PGN','FEN / PGN'),click('files'));
 const zoom=el(panel,'div','');
 el(zoom,'kbd','+ / − / 0');el(zoom,'span',t('Масштаб / вписать карту','Zoom / fit map'));
 document.addEventListener('keydown',event=>{
  if(event.metaKey||event.ctrlKey||event.altKey||event.isComposing||document.querySelector('dialog[open]'))return;
  if(event.target.closest('input,textarea,select,[contenteditable],.splitter,[role=slider]'))return;
  const code=event.code;
  const zoomAction={Equal:'zoomin',NumpadAdd:'zoomin',Minus:'zoomout',NumpadSubtract:'zoomout',Digit0:'fitview',Numpad0:'fitview'}[code];
  if(event.shiftKey&&code!=='Equal')return;
  const binding=bindings.get(code);
  if(!binding&&!zoomAction)return;
  event.preventDefault();
  event.stopPropagation();
  if(zoomAction)document.querySelector('.react-flow__controls-'+zoomAction)?.click();
  else if(!event.repeat||binding.repeat)binding.action(code);
 },true);
}
