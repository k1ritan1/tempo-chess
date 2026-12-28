// Run the real browser client against an isolated in-memory PostgREST fixture.
const assert=require('node:assert/strict');
module.exports=async function checkCloud(browser,baseURL){
 const rows=[];
 async function device(width){
   const context=await browser.newContext({baseURL,viewport:{width,height:840}});
   const page=await context.newPage();
   page.setDefaultTimeout(8000);
   await page.route('**/supabase.local.json',r=>r.fulfill({json:{url:baseURL,publishable:'fixture'}}));
   await page.route('**/auth/v1/**',r=>r.fulfill({json:{}}));
   await page.route('**/rest/v1/tempo_progress**',route=>{
     const req=route.request();
     const params=new URL(req.url()).searchParams;
     const match=rows.filter(row=>['item','revision','player'].every(k=>!params.has(k)||params.get(k)==='eq.'+row[k]));
     if(req.method()==='POST'){const row=req.postDataJSON();rows.push(row);match.push(row)}
     if(req.method()==='PATCH')Object.assign(match[0],req.postDataJSON());
     return route.fulfill({json:req.headers().accept?.includes('object')?match[0]:match});
   });
   await page.addInitScript(()=>{
     if(!sessionStorage.getItem('started')){
       sessionStorage.setItem('started','1');
       localStorage.setItem('tempo.active','test');
       localStorage.setItem('sb-127-auth-token',JSON.stringify({access_token:'fixture',refresh_token:'fixture',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'test'}}));
     }
   });
   await page.goto('/train.html?course=ponziani&line=1');
   return page;
 }
 const desktop=await device(1200);
 await desktop.waitForFunction(()=>document.querySelector('#cloud')?.textContent==='Сохранено');
 await desktop.evaluate(async()=>{
   const {loadCourse}=await import('/js/courses.js');
   const c=await loadCourse('ponziani');
   const i=c.lines.findIndex(l=>l.moves.length>40);
   if(i<0)throw Error('long line missing');
   const {toPgn}=await import('/js/pgn.js');
   (await import('/js/store.js')).saveCustomCourses([{id:'custom-roundtrip',title:'Roundtrip',color:'white',lines:[{pgn:toPgn(c.lines[i].moves)}]}]);
   (await import('/js/memory.js')).memory(c).record(i,40,'again');
 });
 await desktop.waitForFunction(()=>localStorage.getItem('player/test/sync:tempo:ponziani'));
 await desktop.waitForFunction(()=>localStorage.getItem('player/test/sync:openreps:custom-courses'));
 const phone=await device(375);
 await phone.waitForFunction(()=>JSON.parse(localStorage.getItem('player/test/tempo:ponziani'))?.total===1);
 await phone.waitForFunction(()=>document.querySelector('#cloud')?.textContent==='Сохранено');
 assert.equal(await phone.evaluate(()=>localStorage.getItem('tempo:ponziani')),null);
 assert.ok(await phone.evaluate(async()=>{
   const {loadCourse}=await import('/js/courses.js');
   const c=await loadCourse('ponziani');
   const line=c.lines.find(l=>l.moves.length>40);
   const saved=await loadCourse('custom-roundtrip');
   const data=JSON.parse(localStorage.getItem('player/test/tempo:ponziani'));
   return Object.values(data.cards).some(v=>v.ply===40)&&saved.lines[0].moves.join(' ')===line.moves.join(' ');
 }));
 await phone.goto('/index.html?page=progress');
 assert.equal(await phone.locator('.week div').count(),7);
 await phone.click('.rail-me');
 await phone.click('a[href*="tool=cloud"]');await phone.click('#out');
 await phone.waitForFunction(()=>!location.search&&!localStorage.getItem('tempo.active')&&document.querySelector('#board-wrap')?.ariaBusy==='false');
 assert.equal(await phone.evaluate(()=>localStorage.getItem('tempo:ponziani')),null);
 await phone.context().close();await desktop.context().close();
};
