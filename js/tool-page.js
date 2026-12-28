import {t} from './language.js';

const labels={
 'course-title':t('Сменить дебют','Switch opening'),explorer:'Lichess Explorer',
 games:t('Мои партии','My games'),study:t('Доска анализа','Analysis board'),
 plan:t('План тренировки','Training plan'),story:t('План игры','Game plan'),
 progress:t('Повторение','Review'),cloud:t('Аккаунт','Account'),
 keys:t('Горячие клавиши','Keyboard shortcuts'),wood:t('Дятел','Woodpecker'),
 'btn-settings':t('Настройки урока','Lesson settings')
};

// A route owns the viewport. Only a secondary task above it needs a modal.
export function showPage(dialog,key,title,initial=false){
 if(document.querySelector('.tool-page[open],dialog:modal')){
  dialog.showModal();
  return;
 }
 const url=new URL(location.href);
 const direct=url.searchParams.get('tool')===key;
 const oldTitle=document.title;
 const previous=document.activeElement;
 const section=({games:'games',study:'analysis',explorer:'analysis',cloud:'me',progress:'progress','btn-settings':'settings',keys:'help'})[key];
 const active=document.querySelector('.tempo-rail [aria-current]');
 const destination=section&&document.querySelector('.rail-'+section);
 if(destination){
  active?.removeAttribute('aria-current');
  destination.setAttribute('aria-current','page');
 }
 const scroll=scrollY;
 const header=document.createElement('header');
 header.className='tool-heading';
 const back=document.createElement('button');
 back.textContent=t('← Назад','← Back');
 back.onclick=()=>initial?location.assign('library.html'):dialog.close();
 const label=document.createElement('h1');
 label.textContent=title||labels[key];
 document.title=label.textContent+' · Tempo';
 const guides=document.createElement('a');
 guides.href='index.html?page=help';
 guides.textContent=t('Справка','Guide');
 header.append(back,label,guides);
 document.body.prepend(header);
 dialog.classList.add('tool-page');
 dialog.dataset.tool=key;
 dialog.ariaLabel=label.textContent;
 if(!direct&&!initial){
  url.searchParams.set('tool',key);
  history.pushState({tool:key},'',url);
 }
 dialog.show();
 back.focus({preventScroll:true});
 window.scrollTo(0,0);
 let popped=false;
 function leave(){popped=true;dialog.close()}
 function escape(e){
  if(e.key!=='Escape'||document.querySelector('dialog:modal,.guide-tip'))return;
  e.preventDefault();
  back.click();
 }
 window.addEventListener('popstate',leave,{once:true});
 document.addEventListener('keydown',escape);
 dialog.addEventListener('close',()=>{
  window.removeEventListener('popstate',leave);
  document.removeEventListener('keydown',escape);
  header.remove();
  destination?.removeAttribute('aria-current');
  active?.setAttribute('aria-current','page');
  document.title=oldTitle;
  if(!popped&&!initial&&!document.querySelector('.tool-page[open]')){
   if(direct){
    url.searchParams.delete('tool');
    url.searchParams.delete('guide');
    history.replaceState(null,'',url);
   }else if(history.state?.tool===key)history.back();
  }
  window.scrollTo(0,scroll);
  previous?.focus({preventScroll:true});
 },{once:true});
}

// Re-enter a page when the user follows a forward history entry.
window.addEventListener('popstate',event=>{
 if(event.state?.tool&&!document.querySelector('.tool-page[open]'))location.reload();
});
