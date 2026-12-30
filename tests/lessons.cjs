const assert=require('node:assert/strict');
const {chromium}=require('playwright');
require('./server.cjs')(async baseURL=>{
 const browser=await chromium.launch();
 try{
  for(const english of [false,true]){
   const page=await browser.newPage({baseURL});
   page.setDefaultTimeout(5000);
   const errors=[];
   page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
   if(english)await page.addInitScript(()=>localStorage.setItem('tempo-language','en'));
   await page.goto('./tactics.html');
   await page.waitForSelector('#session-size:enabled');
   const cards=page.locator('.tx-pat');
   const count=await cards.count();
   assert.ok(count>=41);
   for(let i=0;i<count;i++){
    await cards.nth(i).click();
    const text=await page.innerText('#lesson');
    assert.doesNotMatch(text.replace(/\b[KQRBN]?[a-h]?x?[a-h][1-8]/g,''),english?/[А-Яа-я]/:/[A-Za-z]{3,}/);
    await page.click('#lesson-back');
   }
   assert.deepEqual(errors,[]);
   console.log(english?'EN':'RU',count);
   await page.close();
  }
 }finally{await browser.close()}
});
