const {chromium}=require('playwright');
const assert=require('node:assert/strict');
require('./server.cjs')(async baseURL=>{
 const browser=await chromium.launch();
 try{
 const p=await browser.newPage({baseURL});
 p.setDefaultTimeout(9000);
 await p.route('**/supabase.local.json',route=>route.fulfill({json:{url:baseURL,publishable:'mock'}}));
 let calls=0;
 await p.route('**/functions/v1/lichess-explorer',async route=>{
  calls++;
  const q=route.request().postDataJSON();
  if(q.rating==='2200')return route.fulfill({status:429,headers:{'Retry-After':'90'}});
  if(q.speed==='rapid')await new Promise(resolve=>setTimeout(resolve,1000));
  const san=q.speed==='blitz'?'d4':'e4';
  const row={white:6,draws:1,black:3};
  await route.fulfill({json:{...row,moves:[{san,...row}]}}).catch(()=>{});
 });
 await p.goto('./visual.html');
 await p.click('#analysis button');
 const boxes=p.locator('#sources select');
 await boxes.first().selectOption('live');
 await p.waitForFunction(()=>document.querySelector('.vx-option[data-san=e4]')?.innerText.includes('100%'));
 await Promise.all([p.waitForRequest('**/functions/v1/lichess-explorer'),boxes.nth(2).selectOption('rapid')]);
 await boxes.nth(2).selectOption('blitz');
 await p.waitForFunction(()=>document.querySelector('.vx-option[data-san=d4]')?.innerText.includes('100%'));
 await p.waitForTimeout(1100);
 assert.deepEqual(await p.locator('.vx-option[data-san=d4] i').evaluateAll(bars=>bars.map(b=>Number(b.style.flexGrow))),[6,1,3]);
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
