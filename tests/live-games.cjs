// Optional real-network smoke test. No saved profile or credentials.
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {chromium}=require('playwright');
(async()=>{
 const server=spawn(process.execPath,['tools/serve.mjs'],{env:{...process.env,PORT:'0'}});
 let browser;
 try{
  const baseURL=String((await once(server.stdout,'data'))[0]).trim();
  browser=await chromium.launch();
  const p=await browser.newPage({baseURL});
  p.on('response',r=>{if(r.url().includes('/api/public-games'))console.log(r.status(),new URL(r.url()).searchParams.get('kind'))});
  p.on('pageerror',e=>console.error(e.message));
  await p.goto('/');
  await p.selectOption('[name=interfaceTheme]','distribution');
  if(process.env.TEMPO_REPORT){
   for(const [i,user] of ['hikaru','DrNykterstein'].entries()){
    const form=p.locator('.profile-fields form').nth(i);
    await form.locator('input').fill(user);
    await form.locator('button').click();
    await form.locator('button:enabled').waitFor({timeout:100000});
    console.log(await p.innerText('.game-report [role=status]'));
   }
   await p.reload();
   await p.waitForSelector('.report-head select:visible');
   await p.click('.check-moves');
   await p.waitForFunction(()=>/([3-9]\d|\d{3,}) \/ /.test(document.querySelector('.report-grid section:last-child p').textContent),null,{timeout:60000});
   await p.click('.check-moves');
   console.log(await p.innerText('.report-grid section:first-child'),await p.locator('.opening-frequency').count());
   await p.evaluate(()=>scrollTo(0,0));
   await p.screenshot({path:'/tmp/report-live.png',fullPage:true});
   await p.selectOption('[name=interfaceTheme]','theory');
   await p.goto('/train.html?course=italian&tool=course-title');
   await p.waitForSelector('#choices button');
   await p.screenshot({path:'/tmp/picker-theory.png'});
   return;
  }
  await p.goto('/train.html?course=italian&tool=games');
  for(const [site,user] of [['lichess','https://lichess.org/@/DrNykterstein'],['chess','https://www.chess.com/member/hikaru']]){
   await p.selectOption('.leaks select',site);
   await p.fill('.leaks input[type=text]',user);
   await p.click('#ratings');
   await p.waitForSelector('#ratings:enabled');
   console.log(site,await p.innerText('#ratings-list'));
   await p.click('#run');
   await p.waitForSelector('#run:enabled',{timeout:55000});
   console.log(await p.innerText('#report'));
   if(!await p.isVisible('.result-split')||!await p.locator('#results h3').count()||!/[0-9]{3}/.test(await p.innerText('#ratings-list')))process.exitCode=1;
  }
 }finally{await browser?.close();server.kill()}
})();
