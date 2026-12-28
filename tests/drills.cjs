const assert=require('node:assert/strict');
module.exports=async function drills(browser,baseURL){
 for(const width of [805,375]){
  const p=await browser.newPage({baseURL,viewport:{width,height:width===805?560:812},hasTouch:width<500,isMobile:width<500});
  p.setDefaultTimeout(9000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>localStorage.setItem('tempo-language','en'));
  await p.goto('/tactics.html');
  await p.waitForSelector('#course-start:enabled');
  if(width===805){
    const coverage=await p.evaluate(async()=>{
      const d=await import('./js/drills.js'),{Chess}=await import('./vendor/chess.js');
      let count=0;
      for(const course of d.courses.filter(c=>c.section==='masters')){
        const items=await d.courseDrills(course.id);
        if(!items.length)throw Error(course.id);
        for(const item of items){
          for(const answer of item.answers){
            const path=item.variations.get(answer);
            assertPath(path,item,answer);
          }
        }
        function assertPath(path,item,answer){
          const m=new Chess(item.fen).move({from:answer.slice(0,2),to:answer.slice(2,4),promotion:answer[4]});
          if(!path.note.includes(m.san)||!path.href.includes('line='))throw Error('Wrong repertoire link');
        }
        count+=items.length;
      }
      for(const item of d.endings){
        const legal=new Chess(item.fen).moves({verbose:true}).map(m=>m.from+m.to+(m.promotion||''));
        if(item.answers.some(m=>!legal.includes(m))||item.answers.length>=legal.length)throw Error(item.fen);
      }
      return {count,endings:d.endings.length};
    });
    console.log('Drill coverage',coverage);
  }
  const action=label=>p.locator('#tx-actions button').filter({hasText:label}).first().click();
  await p.click('#ending-start');
  await p.waitForSelector('#play cg-board');
  async function play(uci){
    await p.locator('#board-wrap').scrollIntoViewIfNeeded();
    const r=await p.locator('#board-wrap cg-board').boundingBox();
    for(const [file,rank] of uci.match(/[a-h][1-8]/g)){
      const x=r.x+r.width*(file.charCodeAt(0)-96.5)/8,y=r.y+r.height*(8.5-rank)/8;
      if(width<500)await p.touchscreen.tap(x,y);
      else await p.mouse.click(x,y);
    }
  }
  await play('e5d6');
  await p.waitForSelector('#tx-prompt.good');
  let probe=0;
  await p.route('https://tablebase.lichess.ovh/**',r=>{
    if(!probe++)return r.fulfill({status:503});
    const defending=probe===2;
    const moves=(defending?['f7f6','f7e8','f7g7','f7f8','f7g8','f7g6']:['d6c6','d6c7','d6d7','d6c5'])
      .map(uci=>({uci,category:defending?'win':'loss'}));
    return r.fulfill({json:{moves,category:defending?'loss':'win'}});
  });
  await action('Play on');
  await p.waitForSelector('#tx-prompt:text("Syzygy unavailable")');
  await action('Play on');
  await p.waitForSelector('#tx-note:text("Kf6")');
  await play('d6c6');
  await p.waitForSelector('#tx-prompt.good');
  await action('Next');
  await play('c7c8');
  await action('=Q');
  await p.waitForSelector('#tx-prompt.bad');
  await play('c7c8');
  await action('=R');
  await p.waitForSelector('#tx-prompt:text("Saved for review")');
  await p.click('#play-back');
  assert.match(await p.innerText('#ending-score'),/1\//);
  await p.click('#ending-start');
  assert.ok((await p.evaluate(()=>window.__txCur().moves)).includes('c7c8r'));
  await p.click('#play-back');
  await p.selectOption('#drill-course','italian');
  await p.click('#course-start');
  await action('Solution');
  await action('More like this');
  await p.waitForFunction(()=>window.__txCur().ply===1);
  await p.click('#play-back');
  await p.click('#course-start');
  await action('Solution');
  await action('Open line');
  await p.waitForURL(/train.html.*course=italian.*ply=/);
  await p.waitForSelector('cg-board piece');
  const pool=require('../tactics/puzzles.json').themes.fork.slice(0,2);
  await p.evaluate(ids=>localStorage.setItem('openreps:tactics',JSON.stringify({log:ids.map(id=>({id,ok:false,t:Date.now()}))})),pool);
  await p.goto('/tactics.html');
  await p.click('#suggestion button');
  assert.ok(pool.includes(await p.evaluate(()=>window.__txCur().id)));
  const intervals=await p.evaluate(async()=>{
    const {recordDrill,endingQueue}=await import('./js/drills.js');
    const game={key:'game test',engine:true};
    const first=recordDrill(game,true);
    const early=recordDrill(game,true);
    const missed=recordDrill(game,false);
    const fen='8/8/3K1k2/3P4/8/8/8/8 w - - 2 2';
    const extra={fen,key:fen,goal:'win',answers:['d6c6','d6c7','d6d7','d6c5']};
    recordDrill(extra,false);
    const pending=endingQueue().some(q=>q.key===fen);
    recordDrill(extra,true);
    return [first.due-first.time,first.due===early.due,missed.due===missed.time,pending,endingQueue().some(q=>q.key===fen)];
  });
  assert.deepEqual(intervals,[86400000,true,true,true,false]);
  await p.goto('/train.html?course=italian&line=1');
  const sample='[Event "Test"]\n[Site "https://lichess.org/abcdefgh"]\n[White "Student"]\n[Black "Opponent"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 1-0';
  await p.route('https://lichess.org/api/games/user/**',r=>r.fulfill({body:sample+'\n\n'+sample}));
  const url='https://api.chess.com/pub/player/student/games/2026/01';
  await p.route('https://api.chess.com/**',r=>r.fulfill({json:r.request().url()===url?
    {games:[{white:{username:'Student'},rules:'chess',pgn:sample}]}:{archives:[url]}}));
  let score=1600;
  await p.route('https://lichess.org/api/user/**',r=>r.fulfill({json:{perfs:{rapid:{games:3,rating:score++}}}}));
  await p.route('https://api.chess.com/**/stats',r=>r.fulfill({json:{chess_rapid:{last:{rating:score++}}}}));
  const open=async()=>{await p.click('#games');await p.waitForSelector('.leaks')};
  for(const site of ['lichess','chess']){
    await open();
    await p.selectOption('.leaks select',site);
    await p.fill('.leaks input[type=text]','Student');
    await p.check('#public-link input[type=checkbox]');
    await p.click('#ratings');
    await p.waitForSelector('#ratings-list:text("Rapid")');
    await p.click('#ratings');
    await p.waitForSelector('#ratings-list:text("(+1)")');
    await p.click('#run');
    await p.waitForSelector('#report:text("New 1")');
    await p.keyboard.press('Escape');
    await open();
    await p.selectOption('.leaks select',site);
    assert.equal(await p.inputValue('.leaks input[type=text]'),'Student');
    await p.click('#run');
    await p.waitForSelector('#report:text("New 0")');
    assert.equal(await p.locator('#rating-history li').count(),2);
    const endpoint=site==='lichess'?'https://lichess.org/**':'https://api.chess.com/**';
    let failed=0;
    await p.route(endpoint,r=>{failed++;return r.fulfill({status:429,headers:{'Retry-After':'90'}})});
    await p.click('#run');
    await p.waitForSelector('#report:text("Rate limited")');
    assert.ok(await p.isVisible('#results h3'));
    await p.click('#ratings');
    await p.waitForSelector('#ratings-list:text("Saved ratings")');
    assert.equal(failed,1);
    await p.setInputFiles('#profile-pgn',{name:'second.pgn',mimeType:'text/plain',buffer:Buffer.from(sample.replace('abcdefgh','xyzxyz12'))});
    await p.waitForSelector('#report:text("New 1")');
    await p.click('#unlink');
    assert.equal(await p.inputValue('.leaks input[type=text]'),'');
    await p.keyboard.press('Escape');
  }
  assert.deepEqual(errors,[]);
  await p.close();
 }
};
