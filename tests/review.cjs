const assert=require('node:assert/strict');
module.exports=async function review(browser,baseURL){
 const p=await browser.newPage({baseURL,viewport:{width:360,height:710},hasTouch:true,isMobile:true});
 p.setDefaultTimeout(12000);
 await p.goto('./train.html?course=ponziani&line=2');
 await p.waitForSelector('cg-board piece');
 await p.click('.live-toggle');
 await p.waitForSelector('#rates');
 for(let i=0;i<85&&!await p.locator('.lesson-result').count();i++){
   await p.keyboard.press('Space');
   await p.waitForTimeout(280);
 }
 await p.waitForSelector('.lesson-result');
 assert.ok(await p.evaluate(()=>{
   const note=document.querySelector('#coach-text');
   const end=document.querySelector('#actions').getBoundingClientRect();
   return note.scrollHeight<=note.clientHeight+1 && getComputedStyle(note).maskImage==='none'
     && end.bottom<=document.querySelector('#board').getBoundingClientRect().top && document.documentElement.scrollWidth<=innerWidth;
 }));
 await p.click('.lesson-result summary');
 assert.ok(await p.locator('.lesson-result details p').first().isVisible());
 await p.click('.lesson-result summary');
 await p.click('#games');
 const sample='[Event "Review"]\n[White "Student"]\n[Black "Opponent"]\n[Result "0-1"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3# 0-1';
 await p.setInputFiles('.leaks #local-file',{name:'review.pgn',mimeType:'text/plain',buffer:Buffer.from(sample)});
 await p.fill('.leaks input[type=text]','student');
 await p.click('#run');
 await p.waitForSelector('#results h3');
 assert.match(await p.locator('#report').textContent(),/0 \/ 0 \/ 1/);
 await p.locator('#results>button').filter({hasText:'Opponent'}).click();
 await p.waitForSelector('#results div button');
 const comparison=p.locator('.move-comparison').first();
 await comparison.locator('summary').click();
 const lines=await comparison.locator('div').allTextContents();
 assert.equal(lines.length,2);
 assert.notEqual(...lines.map(line=>line.split(' · ')[1].split(' ')[0]));
 await p.click('.save-findings');
 const saved=await p.locator('#results a[href*="practice=games"]').getAttribute('href');
 await p.locator('#results div button').first().click();
 await p.waitForSelector('#sandbox piece');
 await p.goto('/'+saved);
 await p.waitForSelector('#play cg-board');
 assert.match(await p.innerText('#tx-tag'),/Stockfish/);
 await p.click('#tx-actions button:last-child');
 await p.waitForSelector('#tx-prompt.info');
 await p.click('#play-back');
 await p.waitForSelector('#game-drills:visible');
 assert.ok(!await p.evaluate(()=>localStorage.getItem('tempo.game-drills.v1').includes('Opponent')));
 await p.goto('./train.html?course=ponziani&line=31&ply=40');
 await p.waitForSelector('cg-board piece');
 for(let i=0;i<20&&!await p.locator('.lesson-result').count();i++){
   await p.keyboard.press('Space');
   await p.waitForTimeout(280);
 }
 await p.waitForSelector('.lesson-result');
 assert.match(await p.locator('.lesson-result summary').textContent(),/Qxd4/);
 await p.click('#line-pick');
 await p.check('#lp-traps');
 assert.ok(await p.locator('#lp-list .line-row').count()>=2);
 await p.close();
};
