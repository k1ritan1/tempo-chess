const assert=require('node:assert/strict');
const {chromium}=require('playwright');
require('./server.cjs')(async baseURL=>{
 const browser=await chromium.launch();
 try{
  for(const language of ['ru','en']){
  const p=await browser.newPage({baseURL,viewport:{width:375,height:812}});
  await p.addInitScript(lang=>localStorage.setItem('tempo-language',lang),language);
  p.setDefaultTimeout(5000);
  await p.goto('/?page=settings');
  const theme=p.locator('[name=interfaceTheme]');
  await theme.selectOption('distribution');
  for(const url of ['/','/library.html','/train.html?course=italian','/tactics.html','/visual.html?course=italian','/blindfold.html','/?page=settings']){
   await p.goto(url);
   await p.waitForSelector('html[data-ui=distribution]');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),url);
   if(url==='/'){
    await p.hover('.rail-home');
    await p.mouse.down();
    await p.waitForSelector('.orbit span');
    const boxes=await p.locator('.orbit span').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
    for(const [i,b] of boxes.entries()){
     assert.ok(b.left>=0&&b.right<=375&&b.top>=0&&b.bottom<=812);
     for(const a of boxes.slice(0,i))assert.ok(a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top,JSON.stringify([a,b]));
    }
    await p.keyboard.press('Escape');
    await p.mouse.up();
   }
  }
  await theme.selectOption('graphite');
  await p.reload();
  await p.waitForSelector('html[data-ui=graphite]');
  await p.close();
  }
 }finally{await browser.close()}
});
