import '@awesome.me/webawesome/dist/components/divider/divider.js';
import {createElement, Zap,Repeat2,Map,History,GitBranch,ChartNoAxesColumn,Keyboard,FileUp,Puzzle,EyeOff,UserRound,Share2,X,Library} from 'lucide';
const icons={quick:Zap,review:Repeat2,story:Map,games:History,tree:GitBranch,progress:ChartNoAxesColumn,keys:Keyboard,import:FileUp,tactics:Puzzle,blind:EyeOff,cloud:UserRound,invite:Share2,library:Library};
for(const [id,icon] of Object.entries(icons)){
  const item=document.getElementById(id);
  const row=document.createElement('div');
  row.className='nav-row';
  item.before(row);
  row.append(createElement(icon),item);
}
document.querySelector('#dismiss-tools').replaceChildren(createElement(X));
