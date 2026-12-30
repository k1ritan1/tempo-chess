const {chromium}=require('playwright');
const assert=require('node:assert/strict');
require('./server.cjs')(async baseURL=>{
 const browser=await chromium.launch();
 try{
 const p=await browser.newPage({baseURL});
 p.setDefaultTimeout(9000);
 await p.addInitScript(()=>{
  const get=Storage.prototype.getItem;
  Storage.prototype.getItem=function(key){
   return key==='lichess-explorer-token'?'mock':get.call(this,key);
  };
 });
 let calls=0;
 await p.route('https://explorer.lichess.ovh/**',async route=>{
  calls++;
  const q=new URL(route.request().url()).searchParams;
  if(q.get('ratings')==='2200')return route.fulfill({status:429,headers:{'Retry-After':'90'}});
  if(q.get('speeds')==='rapid')await new Promise(resolve=>setTimeout(resolve,1000));
  const san=q.get('speeds')==='blitz'?'d4':'e4';
  const row={white:6,draws:1,black:3};
  await route.fulfill({json:{...row,moves:[{san,...row}]}}).catch(()=>{});
 });
 await p.goto('./visual.html');
 await p.click('#analysis button');
 const boxes=p.locator('#sources select');
 await boxes.first().selectOption('live');
 await p.waitForFunction(()=>document.querySelector('.vx-option[data-san=e4]')?.innerText.includes('100%'));
 await boxes.nth(2).selectOption('rapid');
 await p.waitForRequest('https://explorer.lichess.ovh/**');
 await boxes.nth(2).selectOption('blitz');
 await p.waitForFunction(()=>document.querySelector('.vx-option[data-san=d4]')?.innerText.includes('100%'));
 await p.waitForTimeout(1100);
 assert.match(await p.innerText('.vx-option[data-san=d4]'),/60%/);
 await boxes.nth(2).selectOption('');
 await p.waitForFunction(()=>document.querySelector('.vx-option[data-san=e4]')?.innerText.includes('100%'));
 assert.equal(calls,3);
 await boxes.nth(1).selectOption('2200');
 await p.waitForFunction(()=>document.querySelector('#sources').textContent.includes('Лимит'));
 await p.click('#sources small button');
 await p.waitForTimeout(500);
 assert.equal(calls,4);
 console.log('API cache, cancellation and cooldown OK');
 }finally{await browser.close()}
});
