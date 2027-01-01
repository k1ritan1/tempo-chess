const assert=require('node:assert/strict');
const {chromium}=require('playwright');
require('./server.cjs')(async baseURL=>{
 const browser=await chromium.launch();
 try{
  for(const width of [1280,375,320]){
   const p=await browser.newPage({baseURL,viewport:{width,height:800}});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.setDefaultTimeout(5000);
   await p.goto('/');
   await p.waitForSelector('.preview-board img');
   for(const theme of ['theory','distribution']){
    await p.selectOption('[name=interfaceTheme]',theme);
    await p.evaluate(()=>document.fonts.ready);
    if(theme==='distribution'){
     await p.waitForSelector('.frequency-chart b');
     await p.click('.chart-mode button:last-child');
     assert.match(await p.innerText('.frequency-chart:first-child .chart-rows'),/100\s*%/);
     await p.click('.chart-mode button:first-child');
     await p.waitForSelector('.replies .chart-rows b');
     await p.evaluate(()=>scrollTo(0,0));
    }
    if(theme==='theory')await p.waitForSelector('.book-moves');
    if(process.env.TEMPO_SCREENSHOTS)await p.screenshot({fullPage:true,path:'/tmp/'+theme+width+'.png'});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),theme+width);
   }
   const home=p.locator('.rail-home');
   await home.hover();
   await p.mouse.down();
   await p.waitForSelector('.orbit span');
   await p.mouse.up();
   await p.waitForSelector('.orbit[open]');
   await p.click('.orbit button');
   await home.press('Alt+ArrowDown');
   await p.waitForSelector('.orbit[open]');
   await p.keyboard.press('Escape');
   const buttons=p.locator('.practice-grid button.path-link');
   await buttons.first().click();
   await p.waitForSelector('#sandbox piece');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'analysis '+width);
   const board=await p.locator('#sandbox cg-board').boundingBox();
   for(const rank of [7,5])await p.mouse.click(board.x+3.5*board.width/8,board.y+(8.5-rank)*board.height/8);
   await p.waitForSelector('#undo:enabled');
   await p.click('#undo');
   await p.click('#exit');
   await buttons.last().click();
   await p.waitForSelector('.home-tools .personal');
   await p.click('.close-stats');
   assert.equal(p.url(),baseURL+'/');
   await home.hover();
   await p.mouse.down();
   await p.waitForSelector('.orbit span');
   await p.mouse.up();
   await p.click('.orbit a:nth-of-type(2) span');
   await p.waitForURL('**/visual.html?course=italian');
   assert.deepEqual(errors,[]);
   await p.close();
   console.log(width,'OK');
  }
 }finally{await browser.close()}
});
