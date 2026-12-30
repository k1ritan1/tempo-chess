import {loadGames} from '../supabase/functions/public-games/handler.js';
export default async function publicGames(req,res){
  if(req.method!=='GET'){res.writeHead(405);res.end();return}
  const response=await loadGames(new URL(req.url,'http://localhost').searchParams,new Headers());
  res.writeHead(response.status,Object.fromEntries(response.headers));
  res.end(await response.text());
}
