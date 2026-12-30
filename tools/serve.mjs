import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import publicGames from '../api/public-games.js';

const types={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.mp3':'audio/mpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 try{
  const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(path==='/api/public-games')return await publicGames(req,res);
  const file=path==='/'?'index.html':path.slice(1);
  if(!/^(?:(?:css|data|js|vendor|tactics)\/|[\w-]+\.html$|(?:supabase.local|public-config)\.json$)/.test(file)||file.split('/').some(s=>s.startsWith('.')))throw Error();
  const body=await readFile(file);
  res.setHeader('Content-Type',(types[extname(file)]||'application/octet-stream'));
  res.end(body);
 }catch{res.writeHead(404);res.end()}
});
server.listen(Number(process.env.PORT||8770),'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port));
