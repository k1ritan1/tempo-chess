const { chromium } = require("playwright");
const assert = require("node:assert/strict");
require('./server.cjs')(async(baseURL)=>{
 const browser=await chromium.launch();
 try{
 const context=await browser.newContext({baseURL});
 const p=await context.newPage();
 p.setDefaultTimeout(5000);
 const errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 await p.goto("/");
 await p.click(".practice-grid .primary-link");
 await p.waitForSelector("#depth-go");
 await p.fill('.plan-editor input[type=number]', '5');
 await p.selectOption('.plan-editor select',{index:1});
 await p.waitForSelector('.rankings details');
 assert.equal(await p.locator('.rankings details').count(),5);
 assert.ok(!(await p.locator('.rankings').innerText()).includes('434 · 0'));
 await p.click("#depth-go");
 for(const path of ['/quick.html?course=italian','/train.html?course=italian']){
   await p.goto(path);
   await p.waitForFunction(()=>document.querySelector('#plan')?.textContent==='Топ · 5');
 }
 await p.waitForSelector("cg-board piece");
 console.log(await p.evaluate(async()=>{
 const {loadCourse,MASTERS}=await import('/js/courses.js');
 const {memory}=await import('/js/memory.js');
 const {expandPgn}=await import('/js/pgn.js');
 const short=expandPgn('1.e4 e5\n1.e4 e5 2.Nf3\n1.e4 e5');
 if(short.lines.length!==2 || short.errors.length) throw Error('short exercise lost');
 const variations=expandPgn('1.e4 e5 (1... c5 2.Nf3 (2.c3)) 2.Nf3');
 if(variations.lines.length!==3 || variations.errors.length) throw Error('nested PGN');
 let lines=0;
 for(const m of MASTERS){
 const c=await loadCourse(m.id);
 if(!memory(c).paths.size || new Set(c.order).size!==c.lines.length) throw Error(m.id);
 if(c.originalSize){
   const {makePlan}=await import('/js/plan.js');
   const {toPgn}=await import('/js/pgn.js');
   const longest=c.lines.reduce((a,b)=>a.moves.length>b.moves.length?a:b);
   const roundtrip=expandPgn(toPgn(longest.moves));
   if(roundtrip.errors.length||roundtrip.lines[0].moves.length!==longest.moves.length)throw Error('PGN '+m.id);
   for(const popular of [true,false]){
     let prev=[];
     for(const tier of c.tiers){
       const plan=makePlan(c,{limit:tier.count,planVersion:2,popular});
       if(!prev.every(i=>plan.ids.includes(i))||c.lines.some((l,i)=>l.trap&&!plan.ids.includes(i)))throw Error('tiers '+m.id);
       prev=plan.ids;
     }
   }
 }
 lines+=c.lines.length;
 }
 const d=memory({id:"test",color:"white",lines:expandPgn("1.Nf3 d5 2.d4 Nf6 3.c4\n1.d4 Nf6 2.Nf3 d5 3.c4").lines});
 d.record(0,4,"good");
 if(d.pending([1]).length || !d.stats.cards[d.keys[1][4]]?.fsrs) throw Error("transpose");
 d.record(1,4,"again");
 if(!d.pending([0]).length) throw Error("retry");
 d.reset();
 if(d.stats.total||d.pending([0]).length||d.streak()) throw Error("reset");
 return {courses:MASTERS.length,lines};
 }));
 await p.goto('/visual.html?course=italian');
 await p.waitForSelector('#branches button');
 const full=await p.locator('#branches').innerText();
 await p.check('#plan-only');
 const total=await p.locator('#branches small').evaluateAll(nodes=>nodes.reduce((sum,n)=>sum+Number(n.textContent.split(' ').pop()),0));
 assert.equal(total,5);
 const first=await p.evaluate(async()=>{
   const c=await (await import('/js/courses.js')).loadCourse('italian');
   const progress=(await import('/js/store.js')).getProgress('italian');
   return (await import('/js/plan.js')).makePlan(c,progress).ids[0];
 });
 assert.equal(await p.locator('#train').evaluate(a=>Number(new URL(a.href).searchParams.get('line'))),first+1);
 await p.click('#branches button');
 const position=await p.locator('#line').innerText();
 await p.uncheck('#plan-only');
 assert.equal(await p.locator('#line').innerText(),position);
 await p.click('#back');
 assert.equal(await p.locator('#branches').innerText(),full);
 const outside=await p.evaluate(async()=>{
   const c=await (await import('/js/courses.js')).loadCourse('italian');
   const progress=(await import('/js/store.js')).getProgress('italian');
   const {ids}=(await import('/js/plan.js')).makePlan(c,progress);
   return c.lines.findIndex(l=>!ids.some(i=>l.moves.every((m,j)=>c.lines[i].moves[j]===m)));
 });
 assert.ok(outside>=0);
 const mobile=await p.context().newPage();
 await mobile.setViewportSize({width:375,height:812});
 await mobile.addInitScript(()=>localStorage.setItem('tempo-language','en'));
 await mobile.goto('/visual.html?course=italian&line='+(outside+1));
 await mobile.getByLabel('My plan only').check({timeout:5000});
 assert.equal(await mobile.locator('#train').isVisible(),false);
 assert.equal(await mobile.locator('#save').isVisible(),false);
 assert.match(await mobile.locator('#course-status').innerText(),/outside your plan/);
 assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await mobile.uncheck('#plan-only');
 assert.ok(await mobile.locator('#train').isVisible());
 await mobile.evaluate(()=>localStorage.removeItem('tempo-language'));
 await mobile.close();
 await p.goto('/train.html?course=ponziani');
 await p.waitForSelector('cg-board piece',{state:"attached"});
 if(await p.locator('#depth-go').isVisible())await p.click('#depth-go');
 await p.click('.live-toggle');
 assert.match(await p.locator('#rates').innerText(),/В курсе · 3[1-9]/);
 assert.match(await p.locator('#rates').innerText(),/100%/);
 await p.click('.live-toggle');

 assert.equal(await p.locator('#tools,#tools-panel').count(),0);
 await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async url=>window.copied=url}}));
 await p.click('#invite');
 await p.waitForSelector('#share-status:not(:empty)');
 assert.equal(await p.evaluate(()=>window.copied),baseURL+'/');

 await p.route('https://tablebase.lichess.ovh/**',route=>route.fulfill({json:{category:'win',moves:[{san:'Qg2'}]}}));
 await p.evaluate(async()=>{(await import('/js/study.js')).study('7k/8/8/8/8/8/4Q3/4K3 w - - 0 1','white')});
 await p.click('#syzygy');
 await p.waitForSelector('#outcome:text("Qg2")');
 await p.click('#exit');
 await p.goto('/quick.html?course=scandinavian');
 await p.waitForSelector('cg-board piece',{state:"attached"});
 await p.evaluate(async()=>{
 const c=await (await import('/js/courses.js')).loadCourse('scandinavian');
 (await import('/js/memory.js')).memory(c).record(0,2,'again');
 });
 await p.reload();
 await p.waitForSelector("cg-board piece",{state:"attached"});
 if(await p.locator('#depth-go').isVisible())await p.click('#depth-go');

 await p.click('#progress');
 await p.click('.due-position');
 assert.ok(await p.locator('#mode-list [data-mode=practice].active').count());
 await p.waitForSelector('cg-board square.last-move');
 if(await p.locator('#depth-go').isVisible())await p.click('#depth-go');

 await p.click('#tree');
 await p.waitForSelector('#branches button');
 await p.click('#branches button');
 await p.keyboard.press('ArrowLeft');
 await p.keyboard.press('ArrowRight');
 assert.match(await p.locator('#line [aria-current=true]').textContent(),/e4/);
 const box=await p.locator('#ground cg-board').boundingBox();
 const flipped=await p.locator('#ground.orientation-black').count();
 async function square(f,r){await p.mouse.click(box.x+((flipped?9-f:f)-.5)*box.width/8,box.y+(8.5-(flipped?9-r:r))*box.height/8)}
 await square(5,7);await square(5,5);
 await p.waitForSelector('#save');
 await square(7,1);await square(6,3);
 await p.click('#save');
 await p.waitForURL('**/visual.html?course=custom-*');
 await p.waitForSelector('#train');
 assert.match(await p.locator('#line [aria-current=true]').textContent(),/Nf3/);
 const download=p.waitForEvent('download');
 await p.click('#export');
 const text=require('fs').readFileSync(await (await download).path(),'utf8');
 assert.equal(await p.evaluate(async text=>{
 const {expandPgn}=await import('/js/pgn.js');
 const {loadCourse}=await import('/js/courses.js');
 const c=await loadCourse(new URLSearchParams(location.search).get('course'));
 const parsed=expandPgn(text);
 return !parsed.errors.length&&JSON.stringify(parsed.lines.map(l=>l.moves))===JSON.stringify(c.lines.map(l=>l.moves));
 },text),true);
 await p.click('#train');
 await p.waitForSelector('cg-board piece');
 await p.goto('/train.html?course=scandinavian&line=1');

 await p.click('#tree');
 await p.waitForSelector('#branches button');
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await p.setViewportSize({width:375,height:720});
 await p.getByRole('button',{name:'EN',exact:true}).click();
 await p.waitForSelector('html[lang=en] #branches button');
 await p.click('#branches button');
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await p.waitForSelector('.vx-move.current');
 await p.keyboard.press('ArrowLeft');
 await p.keyboard.press('ArrowRight');
 assert.equal(await p.locator('#line button').count(),2);
 await p.keyboard.press('KeyN');
 await p.keyboard.type('test');
 assert.equal(await p.inputValue('#note'),'test');
 await p.locator('#note').blur();
 await p.keyboard.press('KeyT');
 await p.waitForSelector('#threat-panel');
 await p.keyboard.press('KeyT');
 await p.waitForSelector('#threat-panel',{state:'hidden'});
 await p.goto('/train.html?course=caro-kann&line=1');
 await p.waitForSelector('cg-board piece');
 assert.equal(await p.evaluate(async()=>{
 const {botMove}=await import('/js/bot.js');
 const {Chess}=await import('/vendor/chess.js');
 const game=new Chess();
 const move=await botMove(game.fen(),3);
 return game.moves().includes(move.san);
 }),true);
 await p.goto('/library.html');
 await p.waitForSelector('#masters .ccard');
 assert.match(await p.locator('#masters a[href*=ponziani] .count').first().innerText(),/32/);
 await p.waitForSelector('#custom .ccard');
 await p.fill('#imp-pgn','1.e4 e5 2.Nf9');
 await p.click('#imp-go');
 assert.match(await p.locator('#imp-msg').textContent(),/not saved/);
 assert.equal(await p.locator('#custom .ccard').count(),1);
 await p.goto('/train.html?course=scandinavian&line=1');
 await p.waitForSelector('cg-board piece');
 await p.keyboard.press('Space');
 if(await p.isDisabled('#btn-prev'))await p.keyboard.press('Space');
 await p.waitForSelector('#btn-prev:enabled');
 await p.keyboard.press('ArrowLeft');
 await p.waitForSelector('#btn-next:enabled');
 await p.keyboard.press('ArrowRight');
 await p.waitForSelector('#btn-next:disabled');
 await p.setViewportSize({width:1200,height:768});
 await p.goto('/train.html?course=scandinavian&line=1');

 await p.click('#progress');
 assert.equal(await p.locator('.due-position').count(),2);
 await p.locator('.due-position').filter({hasText:'e4 d5'}).click();
 await p.locator('#board cg-board').waitFor();
 await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
 const board=await p.locator('#board cg-board').boundingBox();
 for(const [file,rank] of [[5,4],[4,5]]){
   await p.mouse.click(board.x+(file-.5)*board.width/8,board.y+(8.5-rank)*board.height/8);
 }
 await p.getByText('Review queue',{exact:true}).click();
 // e4 was learned with Space and should still be due. Only exd5 was reviewed.
 assert.equal(await p.locator('.due-position').count(),1);
 assert.match(await p.locator('.due-position').innerText(),/Start/);
 assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('tempo:scandinavian')).errors),{});
 assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('openreps:progress:scandinavian')||'{}').discovered||{}),{});
 assert.deepEqual(errors,[]);
 await require("./cloud.cjs")(browser,baseURL);
 await require("./google.cjs")(browser,baseURL);
 await require("./review.cjs")(browser,baseURL);
 await require("./usability.cjs")(browser,baseURL);
 await require("./drills.cjs")(browser,baseURL);
 await require("./layout.cjs")(browser,baseURL);
 await require("./popularity.cjs")(browser,baseURL);
 console.log("OK");
 }finally{await browser.close()}
}).catch(e=>{console.error(e);process.exitCode=1});
