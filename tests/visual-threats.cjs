const {chromium}=require('playwright');
const assert=require('node:assert/strict');
require('./server.cjs')(async baseURL=>{
 const browser=await chromium.launch();
 try{
  const p=await browser.newPage({baseURL,viewport:{width:1414,height:843},deviceScaleFactor:.7});
  p.setDefaultTimeout(8000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('dialog',d=>d.accept());
  await p.goto('./visual.html');
  const tab=i=>p.locator('#tabs button').nth(i).click();
  await tab(6);
  const load=async text=>{
   await p.click('#files');await p.fill('#pgn',text);await p.click('#loadpgn');await p.click('#end');
   await p.waitForSelector('#threat-panel b');
  };
  const snap=async n=>{
   await p.mouse.move(0,0);await p.waitForTimeout(350);
   for(const scale of ['device','css'])await p.screenshot({scale,path:'/tmp/'+(scale==='device'?'vx':'tp')+n+'.png'});
  };
  await load('1. e4 *');
  assert.equal(await p.locator('#arrows>*').count(),0);
  await snap('quiet');
  await load('1. e4 e5 2. Nf3 *');
  assert.match(await p.innerText('#threat-panel'),/Nxe5/);
  await snap('direct');
  await load('1. e4 e5 2. Bc4 Nc6 3. Qh5 *');
  await p.waitForSelector('.vx-option[data-san=g6][data-tone=defense]');
  await snap('critical');
  const saved=await p.evaluate(()=>JSON.stringify(localStorage));
  const fen=()=>p.locator('#ground piece.white.queen').boundingBox();
  const origin=await fen();
  await p.locator('#threat-panel button').filter({hasText:'Qxf7#'}).click();
  await p.waitForTimeout(300);
  assert.notDeepEqual(await fen(),origin);
  await p.getByText('К позиции',{exact:true}).click();
  await p.waitForTimeout(300);
  assert.deepEqual(await fen(),origin);
  await p.locator('.vx-move[data-move=g6]').hover();
  assert.match(await p.innerText('#threat-strip'),/Снимает угрозу/);
  await p.mouse.move(0,0);
  assert.equal(saved,await p.evaluate(()=>JSON.stringify(localStorage)));
  await p.selectOption('#threat-panel select:nth-child(2)','guard');
  assert.equal(await p.locator('#arrows line').count(),1);
  await p.selectOption('#threat-panel select:nth-child(2)','all');
  await p.click('#files');await p.fill('#fen','7k/8/5K2/8/8/8/3Q4/8 w - - 0 1');await p.click('#loadfen');
  await p.getByText(/Проверены все ответы/).waitFor();
  await p.waitForSelector('.vx-move[data-move="Qh6+"]');
  assert.match(await p.innerText('.vx-option[data-san="Qh6+"]'),/Мат в два/);
  await snap('forced');
  await tab(5);await p.waitForSelector('#heat rect');
  assert.equal(await p.locator('#threat-panel').isVisible(),false);
  await tab(6);await p.waitForSelector('#threat-panel b');
  assert.deepEqual(errors,[]);
  console.log('Threat filters, board, branch preview, proof replay and mode switch OK');
 }finally{await browser.close()}
});
