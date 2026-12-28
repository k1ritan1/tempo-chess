import {createElement,BookOpen,Brain,Layers,Timer,Crosshair,Trophy} from 'lucide';
const modes={learn:BookOpen,practice:Brain,drill:Layers,time:Timer,puzzles:Crosshair,arena:Trophy};
const list=document.querySelector('#mode-list');
function paint(){
  for(const row of list.querySelectorAll('[data-mode]')){
    if(!row.firstElementChild.matches('svg'))row.prepend(createElement(modes[row.dataset.mode]));
  }
}
new MutationObserver(paint).observe(list,{childList:true});
paint();
