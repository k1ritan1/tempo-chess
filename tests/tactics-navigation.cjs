const {chromium}=require('playwright');
const assert=require('node:assert/strict');
async function run(baseURL){
 const browser=await chromium.launch();
 try {
  const p=await browser.newPage({baseURL});
  p.setDefaultTimeout(10000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto('./tactics.html');
  await p.waitForSelector('#session-size:enabled');
  await p.selectOption('#session-size','50');
  await p.click('#jump-patterns');
  await p.fill('#filter-patterns','вилка');
  await p.click('#patterns button:visible');
  assert.match(await p.innerText('#lesson-go'),/50/);
  await p.click('#lesson-back');
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.t),'fork');
  await p.click('#jump-syzygy');
  await p.locator('#endgame-training select').first().selectOption('queenEndgame');
  assert.match(await p.innerText('#endgame-go'),/7$/);
  await p.reload();
  await p.waitForSelector('#session-size:enabled');
  assert.equal(await p.inputValue('#session-size'),'50');
  for(const width of [360,805,1280]){
   await p.setViewportSize({width,height:width===805?560:780});
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  assert.deepEqual(errors,[]);
  console.log('Navigation OK');
 }finally{await browser.close()}
}
if(process.env.PUBLIC)run('https://k1ritan1.github.io/tempo-chess/');
else require('./server.cjs')(run);
