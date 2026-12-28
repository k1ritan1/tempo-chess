import {createElement,House,BookOpen,Crosshair,Play,ChartColumn,Layers,TrendingUp,CircleHelp,Settings,UserRound,Search} from 'lucide';
const icons={home:House,open:BookOpen,tactics:Crosshair,play:Play,analysis:ChartColumn,games:Layers,progress:TrendingUp,help:CircleHelp,settings:Settings,me:UserRound,search:Search};
export const icon=id=>createElement(icons[id]);
