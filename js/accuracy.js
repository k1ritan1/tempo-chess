// Lichess win probability and AccuracyPercent, applied to paired searches
// from the mover's perspective. https://lichess.org/page/accuracy
const win=cp=>100/(1+Math.exp(-0.00368208*cp));
export function assessment(best,played,depth){
 const before=win(best),after=win(played);
 const drop=Math.max(0,before-after);
 const accuracy=Math.min(100,103.1668100711649*Math.exp(-0.04354415386753951*drop)-3.166924740191411+1);
 return [depth,+accuracy.toFixed(3),drop>=15?3:drop>=10?2:drop>=5?1:0,+before.toFixed(2),+after.toFixed(2)];
}

// Keep windows inside a single game. Partial reviews can omit opponent plies.
export function weightedMoves(marks,depth){
 const size=Math.min(8,Math.max(2,Math.floor(marks.length/10)));
 return marks.map((mark,i)=>{
  if(mark?.[0]!==depth)return null;
  const values=[mark[4],mark[3]];
  for(let j=i-1;j>=0&&values.length<size;j--){
   const prior=marks[j];
   if(prior?.[0]!==depth)break;
   values.push((i-j)%2?100-prior[3]:prior[3]);
  }
  const mean=values.reduce((a,b)=>a+b)/values.length;
  const deviation=Math.sqrt(values.reduce((s,v)=>s+(v-mean)**2,0)/values.length);
  return {accuracy:mark[1],level:mark[2],weight:Math.max(.5,Math.min(12,deviation))};
 });
}
export function accuracyText(rows){
 if(!rows.length)return '—';
 let weighted=0,weights=0,inverse=0;
 for(const {accuracy,weight} of rows){
  weighted+=accuracy*weight;
  weights+=weight;
  inverse+=1/accuracy;
 }
 return ((weighted/weights+rows.length/inverse)/2).toFixed(1)+'%';
}
