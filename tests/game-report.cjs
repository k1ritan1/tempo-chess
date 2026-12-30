const {chromium}=require('playwright');
const assert=require('node:assert/strict');
require('./server.cjs')(async baseURL=>{
 const browser=await chromium.launch();
 try{
  for(const width of [1280,375]){
   const p=await browser.newPage({baseURL,viewport:{width,height:820}});
   const errors=[];
   p.setDefaultTimeout(7000);
   p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
   if(width===375)await p.addInitScript(()=>localStorage.setItem('tempo-language','en'));
   await p.route('**/api/public-games?*',route=>{
    const q=new URL(route.request().url()).searchParams;
    const user=q.get('user'),white=q.get('color')==='white';
    const headers={'X-Tempo-API':'1'};
    if(q.get('kind')==='archives')return route.fulfill({headers,json:{archives:['https://api.chess.com/pub/player/test/games/2026/01']}});
    const pgn=(id,result,moves)=>['[Event "Test"]','[Site "https://lichess.org/game/abcdefgh'+id+'"]','[White "'+(white?user:'Rival')+'"]','[Black "'+(white?'Rival':user)+'"]','[Result "'+result+'"]','','1. '+moves+' '+result].join('\n');
    const games=white?[pgn(1,'1-0','e4 e5 2. Nf3 Nc6 3. Bc4'),pgn(2,'1/2-1/2','e4 c5 2. Nf3')]:[pgn(3,'1-0','e4 e5 2. Nf3 Nc6 3. Bc4 Qh4 4. Nxh4')];
    if(q.get('site')==='lichess')return route.fulfill({headers,body:games.join('\n\n')});
    return route.fulfill({headers,json:{games:games.map(pgn=>({pgn,rules:'chess',[q.get('color')]:{username:user}}))}});
   });
   await p.goto('/');
   await p.selectOption('[name=interfaceTheme]',width===375?'theory':'distribution');
   await p.waitForSelector('.profile-fields form');
   for(const form of await p.locator('.profile-fields form').all()){
    await form.locator('input').fill('Student');
    await form.locator('button').click();
    await form.locator('button:enabled').waitFor();
   }
   await p.reload();
   await p.waitForSelector('.score-label');
   assert.deepEqual((await p.locator('.score-label strong').allTextContents()).map(x=>x.replace(/\s/g,'')),['50%','0%']);
   assert.match(await p.innerText('.opening-frequency:first-of-type'),/4 · /);
   await p.selectOption('.report-head select','chess');
   assert.match(await p.innerText('.opening-frequency:first-of-type'),/2 · /);
   const italian=p.locator('.opening-frequency').first();
   assert.deepEqual((await italian.locator('small span').allTextContents()).map(s=>s.replace(/\D/g,'')),['10011','001']);
   await italian.click();
   assert.equal(await p.locator('.record-list button').count(),2);
   await p.locator('.replay-controls button').first().click();
   assert.match(await p.innerText('.replay-controls output'),/^4 /);
   await p.locator('.opening-detail>.lab-actions button').last().click();
   assert.equal(await p.locator('.record-list button').count(),1);
   await p.click('.check-moves');
   await p.waitForSelector('.error-move',{timeout:30000});
   await p.click('.train-errors');
   await p.waitForSelector('.lab-board piece');
   if(process.env.TEMPO_SCREENSHOTS)await p.screenshot({fullPage:true,path:'/tmp/lesson'+width+'.png'});
   const expected=await p.locator('.lab-errors .error-move small').first().innerText();
   const coords=await p.evaluate(async text=>{
    const {Chess}=await import('./vendor/chess.js');
    const game=new Chess();
    const [before,answer]=text.split(' · ')[1].split(' → ');
    const start=JSON.parse(localStorage.getItem('public-games:chess')).black.sample[0].start;
    for(const move of start.slice(0,2*parseInt(before)-1))game.move(move);
    const m=game.move(answer);
    return [m.from,m.to];
   },expected);
   const square=async key=>{
    const box=await p.locator('.lab-board cg-board').boundingBox();
    await p.mouse.click(box.x+(104.5-key.charCodeAt(0))*box.width/8,box.y+(Number(key[1])-.5)*box.height/8);
   };
   for(const key of coords)await square(key);
   await p.waitForFunction(()=>/1\/1/.test(document.querySelector('.lab-panel [role=status]').textContent));
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.reload();
   await p.waitForSelector('.error-move');
   await p.locator('.error-move').first().click();
   await p.waitForSelector('.home-tools #sandbox piece');
   await p.click('.home-tools #exit');
   await p.evaluate(()=>scrollTo(0,0));
   if(process.env.TEMPO_SCREENSHOTS)await p.screenshot({fullPage:true,path:'/tmp/report'+width+'.png'});
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.locator('.game-report summary').first().click();
   const sample='[Event "Archive"]\n[Date "2026.01.05"]\n[White "Student"]\n[Black "Rival"]\n[Result "1-0"]\n\n1. e4 c6 2. d4 d5 1-0';
   await p.locator('.report-upload input').first().setInputFiles({name:'games.pgn',mimeType:'text/plain',buffer:Buffer.from(sample)});
   await p.locator('.opening-frequency').filter({hasText:/Каро-Канн|Caro-Kann/}).click();
   assert.match(await p.innerText('.record-list'),/Rival/);
   await p.goto('/train.html?course=italian&tool=course-title');
   await p.waitForSelector('#choices button');
   if(process.env.TEMPO_SCREENSHOTS)await p.screenshot({path:'/tmp/picker'+width+'.png'});
   assert.equal(await p.locator('#side [aria-pressed=true]').evaluate(el=>getComputedStyle(el).backgroundColor),await p.locator('.tempo-rail [aria-current]').evaluate(el=>getComputedStyle(el).backgroundColor));
   assert.deepEqual(errors,[]);
   console.log(width,'OK');
   await p.close();
  }
 }finally{await browser.close()}
});
