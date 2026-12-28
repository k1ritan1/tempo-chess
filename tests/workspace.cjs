const {chromium}=require('playwright');
const assert=require('node:assert/strict');
require('./server.cjs')(async baseURL=>{
 const browser=await chromium.launch();
 try{
 for(const width of [1280,375]){
  const p=await browser.newPage({baseURL,viewport:{width,height:800}});
  p.setDefaultTimeout(4000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  if(width===1280)await p.addInitScript(()=>localStorage.setItem('tempo-language','en'));
  for(const path of ['','?page=help','?page=play','?page=progress','?page=analysis','?page=settings','?page=me','library.html','tactics.html','blindfold.html','train.html?course=italian&line=1','tree.html?course=italian','?page=tour']){
   await p.goto('/'+path);
   await p.waitForSelector('.tempo-rail',{state:'attached'});
   if(path==='')await p.waitForSelector('.preview-board img');
   if(path.startsWith('train'))await p.waitForSelector('#board-wrap[aria-busy=false]');
   if(path==='library.html')await p.waitForSelector('.ccard');
   const w=await p.evaluate(()=>document.documentElement.scrollWidth);
   assert.ok(w<=width,path+' overflow at '+width);
   if(process.env.TEMPO_SCREENSHOTS)await p.screenshot({path:'/tmp/work-'+width+'-'+(path.split('.')[0]||'home')+'.png'});
   assert.deepEqual(errors,[],path+errors);
  }
  const saved=await p.evaluate(()=>localStorage.getItem('openreps:progress:italian'));
  const board=await p.locator('.tour-board cg-board').boundingBox();
  const square=(x,y)=>[board.x+(x-.5)*board.width/8,board.y+(8.5-y)*board.height/8];
  await p.mouse.move(...square(5,2));
  await p.mouse.down();
  await p.mouse.move(...square(5,4),{steps:12});
  await p.mouse.up();
  await p.waitForSelector('.tutorial h2:text("g1")');
  for(const [x,y] of [[7,1],[6,3]])await p.mouse.click(...square(x,y));
  await p.waitForSelector('.tutorial h2:text("f1")');
  for(const [x,y] of [[6,1],[3,4]])await p.mouse.click(...square(x,y));
  await p.waitForSelector('.tutorial .primary-link');
  assert.equal(await p.evaluate(()=>localStorage.getItem('openreps:progress:italian')),saved);
  await p.goto('/?page=help');
  const tours=await p.locator('.show-tour').evaluateAll(nodes=>nodes.map(n=>n.href));
  console.log('Tours',width,tours.length);
  assert.ok(tours.length>=39);
  for(const href of tours){
   await p.goto(href);
   try{
    await p.waitForSelector('.guide-tip');
    const count=Number((await p.innerText('.guide-tip p')).split(' / ')[1].split(' ')[0]);
    assert.ok(count>=2);
    for(let i=0;i<count;i++){
     assert.ok((await p.innerText('.guide-tip p')).startsWith((i+1)+' / '));
     await p.click('.guide-tip button:nth-of-type(2)');
    }
    assert.equal(await p.locator('.guide-tip').count(),0);
    assert.deepEqual(errors,[],href+errors);
   }catch(e){console.error(href,errors);throw e}
  }
  await p.goto('/tree.html?course=italian');
  await p.locator('.view-tabs button').nth(1).click();
  await p.locator('.tree-tools button').last().click();
  await p.waitForSelector('.overview');
  assert.ok(await p.locator('.tree-scroll').evaluate(el=>el.scrollHeight<=el.clientHeight+1&&el.scrollWidth<=el.clientWidth+1));
  await p.click('.overview');
  await p.waitForSelector('.diagram button',{state:'attached'});
  await p.goto('/');
  const home=await p.locator('.rail-home').boundingBox();
  await p.mouse.move(home.x+12,home.y+10);
  await p.mouse.down();
  await p.waitForSelector('.orbit:not([hidden])');
  const target=await p.locator('.orbit span').nth(2).boundingBox();
  await p.mouse.move(target.x+10,target.y+10);
  await p.mouse.up();
  await p.waitForURL('**/tactics.html');
  for(const [tool,selector] of Object.entries({study:'#sandbox',progress:'.plan-dialog[open]',story:'.answers','btn-settings':'#go-depth',keys:'dialog[open]','mode-pick':'.popover'})){
   await p.goto('/train.html?course=italian&tool='+tool);
   await p.waitForSelector(selector);
   assert.deepEqual(errors,[],tool+errors);
  }
  await p.close();
 }
 }finally{await browser.close()}
});
