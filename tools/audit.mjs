import fs from 'node:fs';
export function read(id){
 const s=fs.readFileSync('js/courses/'+id+'.js','utf8');
 return s.includes('"lines":')?JSON.parse(s.split('export default ')[1].trim().replace(/;$/,'')):
 {id,color:s.match(/color:'(\w+)'/)[1],lines:[...s.matchAll(/^  '([^']+)',/gm)].map(m=>({moves:m[1].split(' ')}))};
}
export const ids=fs.readdirSync('js/courses').filter(f=>!f.startsWith('my-')&&f.endsWith('.js')).map(f=>f.slice(0,-3));
if(process.argv[1].endsWith('audit.mjs'))for(const id of ids){
 const {lines}=read(id),n=lines.map(l=>l.moves.length);
 console.log(id,n.length,lines.filter(l=>l.trap).length,Math.min(...n),Math.max(...n),n.filter(x=>x<16).length,lines[0].moves.slice(0,6).join(' '));
}
if(process.argv.includes('--json'))fs.writeFileSync(process.argv.at(-1),JSON.stringify(ids.map(read)));
