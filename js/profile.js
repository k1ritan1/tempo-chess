// Keep guest saves in their original keys. Every signed-in player has a separate cache.
const storage=window.localStorage;
export const owner=storage.getItem('tempo.active');
const prefix=owner?'player/'+owner+'/':'';
export const profile={
  getItem:key=>storage.getItem(prefix+key),
  setItem:(key,value)=>storage.setItem(prefix+key,value),
  removeItem:key=>storage.removeItem(prefix+key),
  keys:()=>Object.keys(storage).filter(key=>key.startsWith(prefix)).map(key=>key.slice(prefix.length))
};
export function switchPlayer(id){
  if(id)storage.setItem('tempo.active',id);
  else storage.removeItem('tempo.active');
  location.replace(new URL('train.html',location.href));
}
window.addEventListener('storage',event=>{
  if(event.key==='tempo.active'&&event.newValue!==owner)location.reload();
});
