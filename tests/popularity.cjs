const assert=require('node:assert/strict');
module.exports=async function popularity(browser,baseURL){
 for(const width of [1022,375]){
  const p=await browser.newPage({baseURL,viewport:{width,height:width===375?812:664},isMobile:width===375,hasTouch:width===375});
  p.setDefaultTimeout(7000);
  await p.addInitScript(()=>localStorage.setItem('tempo-language','en'));
  await p.goto('/train.html?course=ponziani&line=1');
  await p.click('#plan');
  const dialog=p.locator('.plan-editor');
  await dialog.locator('input[type=number]').fill('15');
  await dialog.locator('select').first().selectOption({index:1});
  const rows=dialog.locator('.rankings details');
  const first=await rows.nth(0).locator('summary').innerText();
  const second=await rows.nth(1).locator('summary').innerText();
  assert.match(first,/3\.\.\.Nf6 · 392/);
  assert.match(first,/4\.d4 · 219/);
  assert.match(second,/3\.\.\.Bc5 · 222/);
  assert.match(second,/4\.d4 · 143/);
  assert.equal(await rows.count(),15);
  await rows.first().locator('summary').press('Enter');
  assert.match(await rows.first().innerText(),/prefix only/);
  assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await dialog.locator('#sample select').selectOption('twic');
  await dialog.locator('#sample select').selectOption('lichess');
  assert.equal(await rows.first().locator('summary').innerText(),first);
  await dialog.locator('#depth-go').click();
  await p.waitForSelector('#line-num:text("#5 ")');
  await p.waitForURL(url=>!url.searchParams.has('tool'));
  await p.reload();
  await p.click('#plan');
  assert.equal(await rows.first().locator('summary').innerText(),first);
  if(width===1022)console.log(await p.evaluate(async()=>{
    const {makePlan}=await import('/js/plan.js');
    const {MASTERS,loadCourse}=await import('/js/courses.js');
    let checked=0;
    for(const {id} of MASTERS){
      const course=await loadCourse(id);
      const initial=JSON.stringify(course.lines);
      for(const source of ['lichess','twic']){
        const settings={source,popular:true,limit:course.lines.length,planVersion:2,discovered:{2:17},srs:{1:{reps:3}}};
        const saved=JSON.stringify(settings);
        const plan=makePlan(course,settings);
        if(new Set(plan.ids).size!==course.lines.length||JSON.stringify(settings)!==saved||
          JSON.stringify(course.lines)!==initial)throw Error('mutation '+id);
        const seen=new Set();
        let prev=Infinity;
        for(const i of plan.ranked){
          const {branch,depth,counts}=plan.scores[i];
          const path=n=>course.lines[i].moves.slice(0,n).join(' ').replace(/[+#]/g,'');
          if(branch){
            if(branch.count>prev||seen.has(path(branch.depth))||
              branch.count!==counts[branch.depth-plan.start])throw Error('duplicate or misordered branch '+id);
            prev=branch.count;
          }else if(depth&&!seen.has(path(depth)))throw Error('unrepresented branch '+id);
          for(let n=plan.start;n<=depth;n++)seen.add(path(n));
        }
        if(id==='ponziani'&&source==='lichess'){
          if(plan.scores[30].branch||plan.scores[31].branch||plan.scores[30].exact||
            plan.scores[30].count!==219||plan.scores[31].count!==143||
            !plan.scores[15].exact||plan.scores[15].count!==1)throw Error('Ponziani evidence');
        }
        checked++;
      }
    }
    return {popularityChecks:checked};
  }));
  await p.close();
 }
};
