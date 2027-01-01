import {analyzeThreats} from './tactics.js';
self.onmessage=({data})=>{
 const {fen,parent,previous}=data;
 self.postMessage(analyzeThreats(fen,parent,previous));
};
