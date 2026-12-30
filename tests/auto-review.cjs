const {chromium}=require('playwright');
const assert=require('node:assert/strict');
require('./server.cjs')(async baseURL=>{
 const browser=await chromium.launch();
 try{
  const p=await browser.newPage({baseURL,viewport:{width:375,height:812}});
  const errors=[];
  p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
  p.setDefaultTimeout(8000);
  let day=1;
  await p.route('**/api/public-games?*',route=>{
   const q=new URL(route.request().url()).searchParams;
   const headers={'X-Tempo-API':'1'};
   if(q.get('kind')==='ratings')return route.fulfill({headers,json:{perfs:{rapid:{rating:1420,games:5}},chess_rapid:{last:{rating:1420}}}});
   if(q.get('kind')==='archives')return route.fulfill({headers,json:{archives:['https://api.chess.com/pub/player/test/games/2026/01']}});
   const pgn='[Event "Game"]\n[Date "2026.01.0'+day+'"]\n[White "Student"]\n[Black "Other"]\n[WhiteElo "1415"]\n[TimeControl "600+0"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 1-0';
   return q.get('site')==='lichess'?route.fulfill({headers,body:pgn}):route.fulfill({headers,json:{games:[{rules:'chess',white:{username:'Student'},black:{username:'Other'},pgn}]}});
  });
  await p.goto('/');
  await p.waitForSelector('.profile-fields form');
  for(const form of await p.locator('.profile-fields form').all()){
   await form.locator('input').fill('Student');
   await form.locator('button').click();
   await form.locator('button').waitFor();
  }
  await p.waitForSelector('.auto-choice input:enabled');
  for(const checkbox of await p.locator('.auto-choice input').all())await checkbox.check();
  await p.waitForFunction(()=>document.querySelector('.accuracy-history output')?.textContent.includes('Партий 2'),null,{timeout:30000});
  day=2;
  await p.evaluate(()=>{
   for(const site of ['chess','lichess']){
    const key='public-games:'+site;
    const link=JSON.parse(localStorage.getItem(key));
    link.lastSync=1;
    localStorage.setItem(key,JSON.stringify(link));
   }
  });
  await p.reload();
  await p.waitForFunction(()=>document.querySelectorAll('.trend-plot button').length===2,null,{timeout:30000});
  await p.waitForFunction(()=>document.querySelector('.game-report').textContent.includes('1420'));
  await p.click('.opponent-prep summary');
  await p.fill('.opponent-prep input','Student');
  await p.click('.opponent-prep button');
  await p.waitForSelector('.opponent-prep h3');
  assert.match(await p.innerText('.opponent-prep'),/Поражения/);
  await p.locator('.accuracy-history select').last().selectOption('rapid');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log('Auto-review OK');
 }finally{await browser.close()}
});
