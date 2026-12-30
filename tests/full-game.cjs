const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const pgn='[Event "Phases"]\n[White "Player"]\n[Black "Test"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. d3 d6 5. O-O Nf6 6. c3 O-O 7. Re1 a6 8. Bb3 Ba7 9. h3 h6 10. Nbd2 Be6 11. Bc2 Qd7 12. Nxe5 Bxa2 13. Nxc6 Nxe4 14. Nxe4 Qxh3 15. Bxh6 Qxh6 16. Nxa7 Rxa7 17. Rxa2 g5 18. Rxa6 bxa6 19. Nxd6 cxd6 20. b3 Qh3 21. gxh3 Rd8 22. Re7 Rxe7 23. Qb1 Re1+ 24. Qxe1 Re8 25. Kg2 Re2 26. Qxe2 Kh7 27. Qe8 Kg7 28. Qxf7+ Kh8 29. f3 d5 30. Qxd5 a5 31. Qxg5 a4 32. bxa4 Kh7 1-0';
async function run(baseURL){
 const browser=await chromium.launch();
 try{
  const p=await browser.newPage({baseURL,viewport:{width:1280,height:850}});
  p.setDefaultTimeout(9500);
  const errors=[];
  p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
  await p.goto('./');
  await p.selectOption('[name=interfaceTheme]','distribution');
  await p.locator('.profile-fields input:not([type=file])').first().fill('Player');
  await p.locator('.report-upload input').first().setInputFiles({name:'test.pgn',mimeType:'text/plain',buffer:Buffer.from(pgn)});
  await p.click('.opening-frequency');
  await p.click('.full-review');
  await p.waitForFunction(()=>document.querySelectorAll('.eval-graph button').length===64&&document.querySelector('.check-moves').hidden,null,{timeout:120000});
  const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('public-games:chess')).white.sample[0]);
  assert.equal(saved.marks.filter(m=>m[0]===10&&m[1]>=0&&m[1]<=100).length,64);
  assert.equal(await p.locator('.phase-tabs strong').count(),4);
  assert.match(await p.innerText('.review-counts'),/Зевки/);
  await p.selectOption('.lab-errors .review-depth select','12');
  assert.equal(await p.innerText('.phase-tabs strong >> nth=0'),'—');
  assert.ok(await p.isEnabled('.full-review'));
  await p.selectOption('.lab-errors .review-depth select','10');
  assert.equal(saved.scores.filter(Number.isFinite).length,64);
  assert.equal(saved.checks.filter(x=>typeof x==='string').length,64);
  assert.match(saved.phases,/^0{20}1+2+$/);
  console.log(saved.phases,await p.innerText('.phase-tabs'));
  assert.match(await p.innerText('.phase-tabs button:first-child small'),/\/ 32/);
  await p.locator('.eval-graph button').last().click();
  assert.match(await p.innerText('.replay-controls output'),/64 \/ 64/);
  if(process.env.TEMPO_SCREENSHOTS){
   await p.locator('.opening-detail').evaluate(el=>el.scrollIntoView());
   await p.screenshot({path:'/tmp/tempo-phases.png'});
  }
  for(const stage of [1,2,3]){
   await p.locator('.phase-tabs button').nth(stage).click();
   const total=saved.phases.split('').filter((s,i)=>i%2===0&&+s===stage-1).length;
   assert.ok((await p.innerText('.lab-errors>small')).endsWith(total+' / '+total));
  }
  await p.reload();
  await p.locator('.phase-tabs button').nth(3).click();
  await p.click('.train-errors');
  await p.waitForSelector('.lab-panel [role=status]',{state:'attached'});
  await p.goto('./tactics.html?practice=endgames');
  await p.waitForSelector('#endgame-training[open]');
  await p.setViewportSize({width:375,height:810});
  await p.selectOption('#endgame-training select:first-of-type >> nth=0','rookEndgame');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.env.TEMPO_SCREENSHOTS)await p.screenshot({path:'/tmp/tempo-endings.png'});
  await p.click('#endgame-go');
  await p.waitForFunction(()=>window.__txCur()?.ply===1);
  const id=await p.evaluate(()=>window.__txCur().id);
  assert.match(require('../tactics/puzzles.json').puzzles[id][3],/rookEndgame/);
  await p.locator('#tx-actions button').last().click();
  await p.waitForFunction(()=>window.__txCur()?.done,null,{timeout:18000});
  assert.ok(await p.evaluate(id=>JSON.parse(localStorage.getItem('openreps:tactics')).srs[id].missed,id));
  p.once('dialog',d=>d.accept());
  await p.click('#play-back');
  await p.locator('#endgame-training select').first().selectOption('missed');
  assert.ok(await p.isEnabled('#endgame-go'));
  await p.locator('#endgame-training select').last().selectOption('draw');
  await p.click('#syzygy-go');
  await p.waitForSelector('#play cg-board');
  assert.match(await p.innerText('#tx-tag'),/ничью|draw/i);
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
if(process.env.TEMPO_PUBLIC)run('https://k1ritan1.github.io/tempo-chess/');
else require('./server.cjs')(run);
