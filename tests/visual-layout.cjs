const assert=require('node:assert/strict');
const {chromium}=require('playwright');
require('./server.cjs')(async baseURL=>{
 const browser=await chromium.launch();
 try{
  const p=await browser.newPage({baseURL});
  p.setDefaultTimeout(6000);
  const errors=[];
  p.on('pageerror',error=>errors.push(error.message));
  await p.route('**/supabase.local.json',route=>route.fulfill({json:{url:baseURL,publishable:'mock'}}));
  await p.route('**/functions/v1/**',route=>route.fulfill({status:503}));
  await p.goto('./visual.html');
  await p.waitForSelector('.react-flow__minimap-node');
  const tab=index=>p.locator('#tabs button').nth(index).click();
  const zoom=()=>p.locator('.react-flow__viewport').evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).a);
  const frame=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  for(const [width,height] of [[1280,800],[1440,900],[1600,900],[1920,1080],[390,844]]){
   await p.setViewportSize({width,height});
   await frame();
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(width>1000)assert(await p.evaluate(()=>document.documentElement.scrollHeight<=innerHeight));
   assert(await p.evaluate(()=>[...document.querySelectorAll('#tabs button')].every(b=>b.scrollWidth<=b.clientWidth)));
   await p.screenshot({path:'/tmp/vx'+width+'.png'});
  }
  await p.setViewportSize({width:1440,height:900});
  const split=await p.locator('.splitter').first().boundingBox();
  const board=p.locator('#ground cg-board');
  const before=await board.boundingBox();
  await p.mouse.move(split.x+2,split.y+40);
  await p.mouse.down();await p.mouse.move(split.x+60,split.y+40);await p.mouse.up();
  await frame();
  assert((await board.boundingBox()).width>before.width);
  const flow=await p.locator('#flow').boundingBox();
  await p.mouse.move(flow.x+120,flow.y+140);
  await p.mouse.wheel(0,-100);await p.waitForFunction(()=>document.querySelector('.react-flow__viewport').style.transform.includes('scale(1.'));
  const scale=await zoom();
  await p.click('.vx-option[data-san=e4]>button:last-of-type');
  assert.equal(await p.innerText('#ply'),'Старт');
  await p.click('[data-move=e4] button:first-of-type');
  await p.waitForSelector('.current[data-move=e4]');
  assert.equal(await zoom(),scale);
  await tab(5);
  await p.check('#heat-tools input[type=checkbox]');
  for(let i=0;i<2;i++){
   await p.waitForSelector('#heat text');
   assert.deepEqual(await p.locator('#heat').boundingBox(),await board.boundingBox());
   await p.click('#flip');await frame();
  }
  for(const index of [6,7,8,4,3,2,1,0]){
   await tab(index);
   assert(!(await p.innerText('body')).includes('[object Object]'));
  }
  await p.getByRole('button',{name:'EN',exact:true}).click();
  await p.waitForSelector('html[lang=en] .current[data-move=e4]');
  assert(!/[а-я]/i.test(await p.innerText('body')));
  assert.deepEqual(errors,[]);
  console.log('Viewport, tabs, resizing, zoom, heatmap and language OK');
 }finally{await browser.close()}
});
