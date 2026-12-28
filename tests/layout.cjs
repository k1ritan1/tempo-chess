const assert=require('node:assert/strict');
module.exports=async function layout(browser,baseURL){
 for(const [width,height] of [[1022,664],[375,812],[360,710]]){
  const page=await browser.newPage({baseURL,viewport:{width,height},isMobile:width<500,hasTouch:width<500});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    localStorage.setItem('tempo-language','en');
    if(localStorage.getItem('tempo:last'))return;
    localStorage.setItem('tempo:last','italian');
    localStorage.setItem('openreps:progress:italian',JSON.stringify({discovered:{0:123}}));
    localStorage.setItem('openreps:custom-courses',JSON.stringify([{id:'custom-layout',color:'white',title:'Frequency test',
      lines:['e4','d4','Nf3','c4','b3','g3','Nc3','f4'].map(pgn=>({pgn}))}]));
  });
  const fits=async selector=>assert.ok(await page.locator(selector).first().evaluate(el=>el.scrollWidth<=el.clientWidth+1),selector+' overflow '+width);
  for(const [path,loading,ready] of [['library.html','#masters .course-loading','#masters .ccard'],['train.html?course=italian&line=51','#lesson-loading','#board-wrap[aria-busy=false] piece']]){
   let release;
   const gate=new Promise(resolve=>release=resolve);
   await page.route('**/js/courses/italian.js',async route=>{await gate;await route.continue()},{times:1});
   await page.goto('/'+path,{waitUntil:'commit'});
   await page.waitForSelector(loading);
   const old=await page.locator(loading).boundingBox();
   assert.ok(old.height>10);
   release();
   await page.waitForSelector(ready);
   assert.equal(await page.locator(loading).count(),0);
   if(path.startsWith('library')){
    await page.fill('#q','Italian');
    assert.equal(await page.locator('#masters .ccard:visible').count(),1);
    assert.match(await page.innerText('#masters .ccard:visible .count'),/1 \/ 133/);
    assert.ok(await page.isVisible('#resume-course'));
    await fits('#masters');
   }else{
    const board=await page.locator('#board-wrap').boundingBox();
    assert.ok(Math.abs(board.width-old.width)<2);
    await fits('.plan-tools');
    if(width>=900)assert.ok((await page.locator('.coach-row').boundingBox()).y<(await page.locator('.plan-tools').boundingBox()).y);
   }
  }
  await page.goto('/train.html?course=custom-layout&line=1');
  await page.click('.live-toggle');
  await page.press('#rates .more-rates','Space');
  assert.equal(await page.locator('#rates b:visible').count(),8);
  await fits('#rates');
  await page.press('#rates .more-rates','Enter');
  assert.equal(await page.getAttribute('.more-rates','aria-expanded'),'false');
  await page.goto('/tactics.html');
  await page.waitForSelector('#patterns .tx-pat');
  assert.ok(await page.locator('#patterns .tx-grid').first().evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length<=4));
  await page.locator('#patterns .tx-pat').first().press('Enter');
  await page.waitForSelector('#lesson');
  await page.goto('/blindfold.html');
  await page.press('#levels [data-i="4"]','Enter');
  await page.press('#color-tiles [data-color=black]','Space');
  assert.equal(await page.locator('#setup [aria-pressed=true]').count(),2);
  await page.reload();
  await page.waitForSelector('#levels [data-i="4"][aria-pressed=true]');
  await page.waitForSelector('#color-tiles [data-color=black][aria-pressed=true]');
  await fits('body');
  assert.deepEqual(errors,[]);
  await page.close();
 }
};
