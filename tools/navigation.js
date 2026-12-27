import '@awesome.me/webawesome/dist/components/divider/divider.js';
import {createElement, Activity,BookOpen,Brain,Layers,Timer,Crosshair,Trophy, Repeat2,Map,History,GitBranch,ChartNoAxesColumn,Keyboard,FileUp,Puzzle,EyeOff,UserRound,Share2,X,Library} from 'lucide';
const icons={personal:Activity,review:Repeat2,story:Map,games:History,tree:GitBranch,progress:ChartNoAxesColumn,keys:Keyboard,import:FileUp,tactics:Puzzle,blind:EyeOff,cloud:UserRound,invite:Share2,library:Library};
for(const [id,icon] of Object.entries(icons)){
  const item=document.getElementById(id);
  const row=document.createElement('div');
  row.className='nav-row';
  item.before(row);
  row.append(createElement(icon),item);
}
document.querySelector('#dismiss-tools').replaceChildren(createElement(X));

const modes={learn:BookOpen,practice:Brain,drill:Layers,time:Timer,puzzles:Crosshair,arena:Trophy};
const list=document.querySelector('#mode-list');
function paint(){
  for(const row of list.querySelectorAll('[data-mode]')){
    if(!row.firstElementChild.matches('svg'))row.prepend(createElement(modes[row.dataset.mode]));
  }
}
new MutationObserver(paint).observe(list,{childList:true});
paint();
