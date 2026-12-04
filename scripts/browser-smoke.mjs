import {openGame} from './browser-entry.mjs';
// Browser coverage for the first-chapter build. Deterministic combat is also
// tested via check-entry-dom.mjs --field and check-exploration-campaign.mjs.
import assert from 'node:assert/strict';
import {checkpointKey,encodeCheckpoint} from '../engine/checkpoint.mjs';
import {buildVersion} from '../engine/version-check.mjs';
import {newTownServices,equippedSocketLayout} from '../engine/town-services.mjs';
import {GemInventory} from '../engine/gem-inventory.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const browser=await chromium.launch({headless:true,
 ...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),
 ...(process.env.BROWSER_PROXY?{proxy:{server:process.env.BROWSER_PROXY}}:{})});
const town=newTownServices({starter:true,canonical:true,individualSockets:true}),inventory=new GemInventory();
inventory.setLayout(equippedSocketLayout(town));
const legacy=JSON.parse(encodeCheckpoint({town,inventory,state:{zone:'town',routeIndex:0,gold:100,
 progression:{level:5,experience:0,passivePoints:4,pendingChoices:0,characterClass:'Ranger'},
 quests:{flags:['hillock','dweller','medicine'],claimed:[]}}},'0.5.39'));
legacy.progression.pendingChoices=2;
legacy.choices=['改造石','富豪石','點金石'];
legacy.town.orbs['改造石']='7';
const raw=JSON.stringify(legacy);

async function visit({width,height,mobile,saved=false}){
 const page=await browser.newPage({ignoreHTTPSErrors:!!process.env.BROWSER_PROXY,viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:mobile?2:1});
 const failures=[];
 page.on('console',m=>{if(m.type()==='error')failures.push(m.text());});
 page.on('pageerror',error=>failures.push(error.message));
 page.on('response',r=>{if(r.status()>=400&&/\.mjs(\?|$)|\.css(\?|$)|\/coast-art\//.test(r.url()))failures.push(r.status()+' '+r.url());});
 if(saved)await page.addInitScript(({k,v})=>{if(!localStorage.getItem(k))localStorage.setItem(k,v);},{k:checkpointKey,v:raw});
 if(!saved)await page.clock.install();
 await openGame(page);
 await page.locator('.brand').filter({hasText:'v'+buildVersion}).waitFor();
 const el=id=>page.locator('#'+id);
 const click=async locator=>{if(mobile)await locator.tap();else await locator.click();};
 const btn=(name,scope=page)=>scope.getByRole('button',{name,exact:typeof name==='string'});
 const dialog=el('town-dialog'),bag=el('gem-panel');
 if(!saved){
  await click(el('start-guide'));
  await el('status').filter({hasText:'絕望岩灘'}).waitFor();
  assert.equal(await el('manual-skill').textContent(),'普通攻擊');
  await el('flask-slot-1').filter({hasText:'21／21'}).waitFor();
  await click(el('strand-weapon'));
  await page.keyboard.down('ArrowRight');
  for(let i=0;i<40&&!await el('strand-exile').isVisible();i++)await page.clock.runFor(100);
  await page.keyboard.up('ArrowRight');
  await click(el('strand-exile'));
  await page.keyboard.down('ArrowRight');await page.clock.runFor(650);await page.keyboard.up('ArrowRight');
  const skillDrop=btn('撿取 燃燒箭矢');
  for(let i=0;i<22&&!await skillDrop.isVisible();i++){
   await click(el('manual-skill'));
   await page.clock.runFor(380);
  }
  assert.ok(await skillDrop.isVisible(),JSON.stringify({errors:failures,status:await el('status').textContent(),toast:await el('toast').textContent()}));
  await click(skillDrop);
  if(!await bag.isVisible())await click(el('gear-open'));
  assert.ok((await bag.locator('svg use').first().getAttribute('href')).includes('item-atlas.svg'));
  assert.equal(await bag.getAttribute('data-gem-edit'),'false');
  await click(btn('調整寶石',bag));
  await click(btn('燃燒箭矢',bag));
  await click(btn('武器第 1 個空插槽',bag));
  // Now inspect and bind the slotted gem to the main attack.
  await click(btn('主攻擊',bag));
  await click(btn('完成調整',bag));
  await click(btn('關閉',bag));
  await el('manual-skill').filter({hasText:'燃燒箭矢'}).waitFor();
  await click(el('map-open'));
  await dialog.locator('[aria-current=location]').filter({hasText:'絕望岩灘'}).waitFor();
  assert.equal(await dialog.locator('.world-map-node').filter({hasText:'海潮孤島'}).count(),1);
  await click(btn('關閉',dialog));
  if(!mobile)await fieldRewards(page);
 }else{
  await click(el('resume-checkpoint'));
  await el('status').filter({hasText:'獅眼守望'}).waitFor();
  await el('life-num').filter({hasText:'105/105'}).waitFor();
  assert.equal(await el('talent-open').textContent(),'天賦 4');
  assert.equal(await page.locator('#reward').count(),0);
  await click(el('npc-nessa'));
  await click(btn('購買飾品與藥劑',dialog));
  await click(btn(/^購買 · /,dialog).first());
  await btn('售完',dialog).first().waitFor();
  const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),checkpointKey);
  assert.equal(saved.town.orbs['改造石'],'7');assert.equal(saved.progression.passivePoints,4);
  assert.equal(saved.choices,undefined);assert.equal(saved.progression.pendingChoices,undefined);
  await click(btn('關閉',dialog));
  await click(el('npc-tarkleigh'));
  await click(btn(/^任務回報/,dialog));
  await dialog.getByRole('heading',{name:'黑淵危機 · 塔格拉',exact:true}).waitFor();
  await click(btn('領取獎勵',dialog).last());
  await click(btn('關閉',dialog));
  await click(el('leave-town'));
  await el('status').filter({hasText:'暮光海灘'}).waitFor();
  await click(el('overlay-toggle'));
  assert.equal(await el('overlay-toggle').getAttribute('aria-pressed'),'true');
  await click(el('menu-open'));
  const before=await el('status').textContent();
  const values={terrain:30,wall:75,marker:65,zoom:125};
  for(const [key,v] of Object.entries(values)){
   await el('map-'+key).fill(String(v));await el('map-'+key+'-value').filter({hasText:v+'%'}).waitFor();
  }
  assert.equal(await el('status').textContent(),before);
  if(process.env.SMOKE_SCREENSHOT)await page.screenshot({path:process.env.SMOKE_SCREENSHOT});
  await click(el('menu-start'));
  await click(el('gear-open'));
  await click(btn('傳送回獅眼守望',bag));
  await el('status').filter({hasText:'獅眼守望'}).waitFor();
  await click(el('resume-town-portal'));
  await el('status').filter({hasText:'暮光海灘'}).waitFor();
  await page.reload();await click(el('resume-checkpoint'));await click(el('menu-open'));
  for(const [key,v] of Object.entries(values))assert.equal(await el('map-'+key).inputValue(),String(v));
  await click(el('map-reset'));
  for(const [key,v] of Object.entries({terrain:10,wall:55,marker:90,zoom:100}))assert.equal(await el('map-'+key).inputValue(),String(v));

 }
 assert.deepEqual(failures,[]);
 await page.close();
}
async function fieldRewards(page){
 const el=id=>page.locator('#'+id);
 const gold=()=>el('gold-hud').innerText().then(t=>Number(t.split(' ').at(-1)));
 const pickup=page.getByRole('button',{name:/^撿取 /});
 const gear=el('ground-pickup').getByText('查看',{exact:true});
 const support=el('strand-chest');
 let visited=false,sawBoss=false,gateOpen=false;
 await page.clock.runFor(120);
 await page.keyboard.down('ArrowRight');
 for(let i=0;i<450&&!gateOpen;i++){
  // Hold position once in bow range, then walk to the actual death site.
  if(!sawBoss&&await el('boss-hud').isVisible()){
   await page.clock.runFor(850);await page.keyboard.up('ArrowRight');sawBoss=true;
  }
  if(!visited&&await support.isVisible()){
   await support.click();visited=true;
   await page.getByRole('button',{name:'撿取 動量輔助'}).click();
  }
  await page.keyboard.press('Space');await page.clock.runFor(150);
  gateOpen=(await el('hint').innerText()).includes('往右走到城門');
 }
 assert.ok(sawBoss&&gateOpen,[await el('status').innerText(),await el('hint').innerText(),await el('boss-hp').textContent()].join(' | '));
 await page.keyboard.down('ArrowRight');
 for(let i=0;i<50&&!await gear.first().isVisible();i++)await page.clock.runFor(80);
 await page.keyboard.up('ArrowRight');
 if(!await gear.first().isVisible()){
  await page.keyboard.down('ArrowLeft');
  for(let i=0;i<80&&!await gear.first().isVisible();i++)await page.clock.runFor(80);
  await page.keyboard.up('ArrowLeft');
 }
 assert.ok(visited);assert.ok(await gold()>=18);
 assert.ok(await gear.count(),[await el('status').innerText(),await el('hint').innerText(),await el('toast').innerText(),await el('ground-pickup').textContent()].join(' | '));assert.equal(await el('loot-chest-open').count(),0);
 await pickup.first().click();
 await page.keyboard.down('ArrowRight');
 for(let i=0;i<70&&!await el('town-entry').isVisible();i++)await page.clock.runFor(100);
 await page.keyboard.up('ArrowRight');await el('town-entry').click();await page.clock.runFor(40);
 const toast=await el('toast').innerText();
 assert.match(toast,/升到 (\d+) 級 · 獲得 (\d+) 點天賦點/);
 const level=Number(toast.match(/升到 (\d+)/)[1]);
 assert.ok(level>2,'opening XP produced consecutive levels');
 assert.equal(await el('talent-open').innerText(),'天賦 '+(level-1));
 const save=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),checkpointKey);
 assert.equal(save.progression.passivePoints,level-1);
 assert.ok(Object.values(save.town.orbs).every(n=>Number(n)===0));
 await el('leave-town').click();await page.clock.runFor(100);
 assert.match(await el('status').innerText(),/暮光海灘/);
 console.log('Desktop field: opened preset support chest, defeated Hillock, collected direct drops, entered town, '+toast+'.');
}
try{
 await visit({width:1280,height:800,mobile:false});
 await visit({width:850,height:390,mobile:true});
 await visit({width:850,height:390,mobile:true,saved:true});
 console.log('Browser smoke: desktop entry, mobile controls and sockets, NPC shop and quests, return portal.');
}finally{await browser.close();}

// CI exercises the same CDP contact sequence as the public release check.
await import('./browser-multitouch.mjs');
await import('./browser-field-acceptance.mjs');
await import('./browser-combat-mechanics.mjs');
