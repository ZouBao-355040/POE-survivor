// Run with the same browser, URL and source/package selection as browser-smoke.
import assert from 'node:assert/strict';
import {openGame} from './browser-entry.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,
 ...(process.env.BROWSER_PROXY?{proxy:{server:process.env.BROWSER_PROXY}}:{})});
try{
 const page=await browser.newPage({viewport:{width:850,height:390},hasTouch:true,isMobile:true,ignoreHTTPSErrors:!!process.env.BROWSER_PROXY});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.clock.install();await openGame(page);
 await page.locator('#skip-guide').tap();
 const life=()=>page.locator('#life-num').innerText();
 let injured;
 for(let i=0;i<300;i++){
  await page.clock.runFor(100);
  const [current,max]=(await life()).split('/').map(Number);
  if(current>0&&current<max){injured={current,max};break;}
 }
 assert.ok(injured,'a nearby monster must actually damage the player before pause');
 await page.locator('#menu-open').tap();
 const snapshot=async()=>[await life(),await page.locator('#status').innerText(),await page.locator('#mana-num').innerText()];
 const before=await snapshot();
 await page.locator('#map-wall').fill('88');
 await page.clock.runFor(4000);assert.deepEqual(await snapshot(),before);
 await page.locator('#menu-start').tap();await page.clock.runFor(1400);
 assert.notDeepEqual(await snapshot(),before);
 const result=await page.evaluate(async()=>{
  const entry=document.querySelector('script[type=module]').src;
  const {stepWorld}=await import(new URL('engine/game-loop.mjs',entry));
  const {drawGreybox}=await import(new URL('greybox-view.mjs',entry));
  const canvas=document.createElement('canvas');canvas.width=960;canvas.height=540;
  const ctx=canvas.getContext('2d');
  function run(farCount){
   const enemies=Array.from({length:64+farCount},(_,i)=>({id:'bench-'+i,name:'測試怪',life:10,maximumLife:10,
    x:i<32?2+i/10:i<64?25:46+i%10/10,y:0,speed:0}));
   let s={zone:'trial',encounter:{mode:'exploration',endX:68,margin:9},player:{x:0,y:0,life:70,maximumLife:70,speed:0},enemies,projectiles:[],time:0};
   for(let i=0;i<50;i++)s=stepWorld(s,.02);
   const metrics={};drawGreybox(ctx,s,s.fieldCamera,metrics);
   return {active:s.enemies.length,sleep:s.fieldSleeping.length,drawn:metrics.enemyActors,calls:metrics.drawCalls};
  }
  return {baseline:run(0),crowd:run(960)};
 });
 assert.equal(result.crowd.sleep,960);assert.equal(result.crowd.active,64);assert.equal(result.crowd.drawn,32);
 assert.equal(result.crowd.calls,result.baseline.calls);
 assert.deepEqual(errors,[]);
 console.log('850×390 touch emulation, 50 ticks, 4 s combat pause:',JSON.stringify({injured,before,...result}));
}finally{await browser.close();}
