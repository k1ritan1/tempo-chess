const assert=require('node:assert/strict');
module.exports=async function usability(browser,baseURL){
 for(const [width,height] of [[805,560],[375,812],[360,710],[1280,800]]){
  const page=await browser.newPage({baseURL,viewport:{width,height},isMobile:width<500,hasTouch:width<500});
  page.setDefaultTimeout(7000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('tempo-language','en'));
  const rect=s=>page.locator(s).first().boundingBox();
  const fits=async s=>{
   const r=await rect(s);
   assert.ok(r&&r.height>0&&r.y>=0&&r.y+r.height<=height+1&&r.x>=0&&r.x+r.width<=width+1,s+' '+JSON.stringify(r));
  };
  for(const [path,resource,selector] of [['tactics','**/tactics/puzzles.json','[data-go=mixed]'],['blindfold','**/js/blindfold.js','#start']]){
   let release;
   const gate=new Promise(r=>release=r);
   await page.route(resource,async route=>{await gate;await route.continue()});
   await page.goto('/'+path+'.html',{waitUntil:'commit'});
   await page.waitForSelector(selector);
   await page.evaluate(()=>document.fonts.ready);
   const y=(await rect(selector)).y;
   assert.ok(await page.isDisabled(selector));
   release();
   await page.waitForSelector(selector+':enabled');
   assert.ok(Math.abs((await rect(selector)).y-y)<2,path+' shifted at '+width);
   await fits(selector);
   if(path==='tactics'){
    await page.click('[data-go=woodpecker]');
    await page.waitForSelector('#wood-reset:enabled');
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog',{state:'detached'});
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.go),'woodpecker');
    await page.click(selector);
    await page.waitForSelector('#play cg-board');
    if(width===805){
     const missed=await page.evaluate(()=>window.__txCur().id);
     await page.click('#tx-actions button:text("Show solution")');
     await page.waitForFunction(()=>window.__txCur().done);
     await page.reload();
     await page.click('#missed button');
     assert.equal(await page.evaluate(()=>window.__txCur().id),missed);
    }
    await page.click('a.pill-btn[href="library.html"]');
    await page.waitForSelector('#masters .ccard');
    await fits('#q');
    assert.ok((await rect('#masters')).y<height);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }else{
    await page.click('[data-i="3"]');
    await page.click('#start');
    await page.click('#peek');
    await page.waitForSelector('#peek-time:text("8s")');
    await fits('#board-box cg-board');
    if(width===805){
     await page.waitForSelector('#peek-time:text("7s")');
     await page.waitForSelector('#board-box',{state:'hidden',timeout:9000});
    }else await page.keyboard.press('Escape');
    if(width===805)await page.route('**/stockfish-17.1-lite-single.js',r=>r.fulfill({contentType:'application/javascript',body:'// stalled worker'}),{times:1});
    await page.fill('#type-input','e4');
    await page.press('#type-input','Enter');
    if(width===805){
     await page.waitForSelector('#bf-msg:text("Starting Stockfish")');
     await page.waitForSelector('#retry-bot:visible',{timeout:18000});
     assert.match(await page.innerText('#pgn'),/e4/);
     await page.click('#retry-bot');
    }
    await page.waitForFunction(()=>!['—','…'].includes(document.querySelector('#bf-bot').textContent),null,{timeout:15000});
    assert.equal(await page.innerText('#bf-turn'),'Your move');
   }
  }
  await page.goto('/train.html?course=italian&line=51');
  await page.waitForSelector('cg-board piece');
  const initial=(await rect('#board-wrap')).width;
  if(width>=500){
   const g=await rect('.board-grip');
   await page.mouse.move(g.x+g.width/2,g.y+g.height/2);
   await page.mouse.down();
   await page.mouse.move(g.x-62,g.y-58,{steps:5});
   await page.mouse.up();
  }else{
   await page.tap('.board-grip');
   await page.press('.size-dialog input','Home');
   await page.keyboard.press('Escape');
  }
  const smaller=(await rect('#board-wrap')).width;
  assert.ok(smaller<initial-20,JSON.stringify({width,initial,smaller}));
  await page.reload();
  await page.waitForSelector('cg-board piece');
  assert.equal((await rect('#board-wrap')).width,smaller);
  await page.click('#btn-settings');
  await page.click('#board-size button');
  await page.keyboard.press('Escape');
  assert.equal((await rect('#board-wrap')).width,initial);
  await page.click('.live-toggle');
  await fits('#rates');await fits('#btn-hint');
  assert.match(await page.innerText('#line-num'),/51 · .+/);
  await page.click('#mode-pick');
  await page.waitForSelector('.popover .locked');
  await page.keyboard.press('Escape');
  await page.click('#study');
  await page.waitForSelector('#sandbox cg-board');
  await page.waitForSelector('#sandbox cg-board piece');
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  const board=await rect('#sandbox cg-board');
  for(const rank of [1.5,3.5]){
   const x=board.x+board.width*4.5/8,y=board.y+board.height*(8-rank)/8;
   if(width<500)await page.touchscreen.tap(x,y);
   else await page.mouse.click(x,y);
  }
  await page.waitForSelector('#status:text("Black to move")');
  assert.equal(await page.innerText('#status'),'e4 · Black to move');
  await fits('#status');
  assert.deepEqual(errors,[]);
  await page.close();
 }
};
