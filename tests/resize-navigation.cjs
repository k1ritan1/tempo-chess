const assert=require('node:assert/strict');
const {chromium}=require('playwright');
require('./server.cjs')(async baseURL=>{
 const browser=await chromium.launch();
 try{
 for(const [width,height] of [[1280,800],[1022,664],[1440,900],[805,560],[375,812]]){
  const phone=width===375;
  const p=await browser.newPage({baseURL,viewport:{width,height},hasTouch:phone,isMobile:phone});
  p.setDefaultTimeout(4500);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const rect=sel=>p.locator(sel).boundingBox();
  const ready=()=>p.waitForSelector('#board-wrap[aria-busy=false] piece');
  const size=async()=>Math.round((await rect('#board-wrap')).width);
  const drag=async delta=>{
   const r=await rect('.board-grip');
   const x=r.x+r.width*.78,y=r.y+r.height*.78;
   await p.mouse.move(x,y);
   await p.mouse.down();
   await p.mouse.move(x+delta,y+delta,{steps:8});
   await p.mouse.up();
  };
  await p.goto('/train.html?course=italian&line=1');
  await ready();
  const initial=await size();
  await drag(phone?-68:130);
  const changed=await size();
  assert.ok(phone?changed<initial-40:changed>initial+25,JSON.stringify({width,initial,changed}));
  const board=await rect('#board-wrap');
  const panel=await rect('.tr-panel');
  if(!phone)assert.ok(board.x+board.width<=panel.x&&panel.x+panel.width<=width+1);
  await p.reload();
  await ready();
  assert.equal(await size(),changed);
  const positions=()=>p.evaluate(()=>['.plan-tools','.toolbar','.tr-panel','#board-wrap'].map(s=>document.querySelector(s).getBoundingClientRect().top));
  const start=await positions();
  await p.evaluate(()=>document.querySelector('#coach-text').textContent='An unusually long move explanation. '.repeat(30));
  assert.deepEqual(await positions(),start);
  if(!phone)assert.ok(await p.locator('#bubble').evaluate(b=>b.scrollHeight>b.clientHeight));
  await p.evaluate(()=>document.querySelector('#coach-text').textContent='');
  assert.deepEqual(await positions(),start);
  await p.click('#btn-settings');
  await p.press('#board-size input','Home');
  await p.keyboard.press('Escape');
  await ready();
  assert.ok(await size()<initial);
  await p.click('#btn-settings');
  await p.click('#board-size button');
  await p.keyboard.press('Escape');
  await ready();
  assert.equal(await size(),initial);
  const handle=await rect('#home-link');
  const x=Math.round(handle.x+handle.width/2),y=Math.round(handle.y+handle.height/2);
  await p.mouse.move(x,y);
  await p.mouse.down();
  await p.waitForSelector('.orbit:not([hidden])');
  await p.keyboard.press('Escape');
  await p.mouse.up();
  assert.ok(await p.isHidden('.orbit'));
  assert.ok(p.url().includes('train.html'));
  if(phone){
   const session=await p.context().newCDPSession(p);
   const touch=(type,x,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
   await touch('touchStart',x,y);
   await p.waitForSelector('.orbit:not([hidden])');
   const target=await rect('.orbit a:nth-of-type(2) span');
   await touch('touchMove',target.x+target.width/2,target.y+target.height/2);
   await p.waitForSelector('.orbit span.aim');
   await touch('touchEnd');
   await p.waitForURL('**/visual.html?course=italian');
  }
  await p.goto('/tactics.html');
  await p.click('[data-go=mixed]');
  await p.waitForSelector('#play cg-board');
  const tactics=await size();
  await drag(-60);
  assert.ok(await size()<tactics-20);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log({width,initial,changed,tactics});
  await p.close();
 }
 }finally{await browser.close()}
});
