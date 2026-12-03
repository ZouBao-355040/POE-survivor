import {openGame} from './browser-entry.mjs';
// CDP's touch-point path supports releasing a named contact while its sibling stays down.
import assert from 'node:assert/strict';
import {checkpointKey,encodeCheckpoint} from '../engine/checkpoint.mjs';
import {newTownServices,equippedSocketLayout} from '../engine/town-services.mjs';
import {GemInventory} from '../engine/gem-inventory.mjs';
import {gemById} from '../engine/projectile-catalog.mjs';
import {attackSlots,shortcutStore} from '../engine/combat-controls.mjs';
import {buildVersion} from '../engine/version-check.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,
 args:['--disable-features=SyntheticPointerActions'],...(process.env.BROWSER_PROXY?{proxy:{server:process.env.BROWSER_PROXY}}:{})});
try{
 const page=await browser.newPage({viewport:{width:850,height:390},isMobile:true,hasTouch:true,ignoreHTTPSErrors:!!process.env.BROWSER_PROXY});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await openGame(page);
 const version=await page.locator('.brand small').innerText();
 await page.locator('#skip-guide').tap();
 await page.locator('#strand-weapon').tap();
 const cdp=await page.context().newCDPSession(page);
 const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const center=async(selector,id)=>{
  const {x,y,width,height}=await page.locator(selector).boundingBox();
  return {x:x+width/2,y:y+height/2,id};
 };
 const left=await center('#move-stick',11),drag={...left,x:left.x+12};
 const attack=await center('#manual-skill',22),map=await center('#overlay-toggle',22);
 await page.evaluate(()=>{
  window.audit={contacts:[],casts:0,overlayFrames:0,travel:0};
  const button=document.querySelector('#manual-skill');
  let cooling=false,previousX;
  new MutationObserver(()=>{
   const next=button.dataset.cooling==='true';
   if(next&&!cooling)audit.casts++;
   cooling=next;
  }).observe(button,{attributes:true,attributeFilter:['data-cooling']});
  for(const type of ['touchstart','touchend','touchcancel'])document.addEventListener(type,e=>{
   audit.contacts.push({type,ids:Array.from(e.touches,t=>t.identifier),trusted:e.isTrusted});
  },{capture:true,passive:true});
  // The beach minimap plots the player's fractional world tile. Unwrap it
  // across tile boundaries to observe movement after each independent release.
  const proto=CanvasRenderingContext2D.prototype,fill=proto.fillRect,translate=proto.translate;
  proto.fillRect=function(x,y,w,h){
   if(this.fillStyle==='#7df697'&&w===2&&h===2){
    if(previousX!==undefined){const delta=x-previousX;audit.travel+=delta-Math.round(delta);}
    previousX=x;
   }
   return fill.call(this,x,y,w,h);
  };
  proto.translate=function(x,y){
   if(x===480&&y===270)audit.overlayFrames++;
   return translate.call(this,x,y);
  };
 });
 const sample=()=>page.evaluate(()=>({travel:audit.travel,casts:audit.casts,overlay:audit.overlayFrames,
  pressed:document.querySelector('#overlay-toggle').getAttribute('aria-pressed')}));
 const tapRight=async(point)=>{
  await touch('touchStart',drag,point);
  await touch('touchEnd',point);
  await page.waitForTimeout(180);
 };
 await touch('touchStart',left);await touch('touchMove',drag);
 await page.waitForTimeout(180);
 const samples=[await sample()];
 for(const point of [attack,map,map,attack]){
  await tapRight(point);samples.push(await sample());
  await page.waitForTimeout(280);
 }
 await touch('touchEnd',drag);
 const contacts=await page.evaluate(()=>audit.contacts);
 console.log(JSON.stringify({version,samples,contacts}));
 const one=contacts[0].ids;
 assert.equal(one.length,1);
 assert.ok(contacts.every(e=>e.trusted));
 assert.equal(contacts.length,10);
 for(let i=1;i<9;i+=2){
  assert.equal(contacts[i].ids.length,2);assert.ok(contacts[i].ids.includes(one[0]));
  assert.deepEqual(contacts[i+1].ids,one);
 }
 assert.deepEqual(contacts.at(-1).ids,[]);
 for(let i=1;i<samples.length;i++)assert.ok(samples[i].travel>samples[i-1].travel,'player kept moving');
 if(process.env.EXPECT_BROKEN){
  assert.equal(samples.at(-1).casts,0);assert.equal(samples[2].pressed,'false');
 }else{
  assert.ok(samples[1].casts>0);assert.ok(samples.at(-1).casts>samples[1].casts);
  assert.equal(samples[2].pressed,'true');assert.equal(samples[3].pressed,'false');
  assert.ok(samples[2].overlay>samples[1].overlay);
  // UI finger first, movement second. Releasing the map must preserve motion.
  const minimap=await center('#minimap-toggle',22);
  await touch('touchStart',minimap);await touch('touchStart',minimap,left);await touch('touchMove',drag);
  await touch('touchEnd',minimap);const before=await sample();await page.waitForTimeout(220);
  assert.ok((await sample()).travel>before.travel);
  assert.equal((await sample()).pressed,'true');
  await touch('touchStart',drag,minimap);
  await touch('touchCancel');
  assert.equal((await sample()).pressed,'true','cancelled map press did not activate');
  await page.waitForFunction(()=>document.querySelector('#move-stick-knob').style.getPropertyValue('--stick-x')==='0px');
  const after=await sample();await page.waitForTimeout(180);assert.equal((await sample()).travel,after.travel);
  assert.equal(version,'v'+buildVersion);
  // A normal town save with Burning Arrow equipped on every shortcut.
  const town=newTownServices({starter:true,canonical:true,individualSockets:true}),inventory=new GemInventory();
  inventory.setLayout(equippedSocketLayout(town));inventory.acquire(gemById.get('burning-arrow'));
  inventory.equip('burning-arrow','weapon',0);inventory.select('burning-arrow');
  const saved=encodeCheckpoint({town,inventory,state:{zone:'town',routeIndex:1,gold:13,
   progression:{level:30,passivePoints:29,experience:0,characterClass:'Ranger'}}},buildVersion);
  const stores={[checkpointKey]:saved};
  const bindings=shortcutStore({getItem:k=>stores[k],setItem:(k,v)=>stores[k]=v});
  for(const slot of attackSlots.slice(1))bindings.set(slot,'burning-arrow');
  await page.evaluate(values=>{for(const [k,v] of Object.entries(values))localStorage.setItem(k,v);},stores);
  await page.addInitScript(()=>{Math.random=()=>.99;});
  await page.reload();
  await page.locator('#resume-checkpoint').tap();await page.locator('#leave-town').tap();
  await page.locator('#status').filter({hasText:'炙熱鹽沼'}).waitFor();
  const mana=()=>page.locator('#mana-num').innerText().then(t=>Number(t.split('/')[0]));
  await touch('touchStart',left);await touch('touchMove',drag);
  await page.waitForTimeout(1600);
  for(const slot of attackSlots){
   const selector=slot==='main'?'#manual-skill':'[data-combat-slot="'+slot+'"]';
   // Kite back across the same pack while keeping contact 11 physically down.
   if(slot==='q'||slot==='r'){
    drag.x=left.x+(slot==='q'?-12:12);await touch('touchMove',drag);
   }
   const key=page.locator(selector);
   console.log(slot,await page.locator('#status').innerText(),await page.locator('#toast').innerText(),await key.getAttribute('data-cooling'),await mana());
   assert.match(await key.getAttribute('aria-label'),/燃燒箭矢/);
   await page.waitForFunction(sel=>document.querySelector(sel).dataset.cooling==='false',selector,{timeout:3000}).catch(async e=>{throw new Error(slot+' cooldown: '+await page.locator('#status').innerText()+' '+await page.locator('#life-num').innerText()+' '+await page.locator('#toast').innerText(),{cause:e});});
   const before=await mana(),point=await center(selector,22);
   await tapRight(point);
   assert.equal(await key.getAttribute('data-cooling'),'true',slot+' cast: '+await page.locator('#toast').innerText()+' '+await page.locator('#status').innerText());
   assert.ok(await mana()<before,slot+' spent mana');
  }
  await touch('touchEnd',drag);
  console.log('Burning Arrow cast and consumed mana through all eight bound buttons with the movement contact held.');
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
