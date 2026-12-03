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
const entry=process.env.GAME_URL??'http://127.0.0.1:8123/';
const town=newTownServices({starter:true,canonical:true,individualSockets:true}),inventory=new GemInventory();
inventory.setLayout(equippedSocketLayout(town));
const raw=encodeCheckpoint({town,inventory,state:{zone:'town',routeIndex:0,gold:100,
 progression:{level:5,experience:0,passivePoints:4,pendingChoices:0,characterClass:'Ranger'},
 quests:{flags:['hillock','dweller','medicine'],claimed:[]}}},buildVersion);

async function visit({width,height,mobile,saved=false}){
 const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:mobile?2:1});
 const failures=[];
 page.on('console',m=>{if(m.type()==='error')failures.push(m.text());});
 page.on('pageerror',error=>failures.push(error.message));
 page.on('response',r=>{if(r.status()>=400&&/\.mjs(\?|$)|\.css(\?|$)|\/coast-art\//.test(r.url()))failures.push(r.status()+' '+r.url());});
 if(saved)await page.addInitScript(({k,v})=>localStorage.setItem(k,v),{k:checkpointKey,v:raw});
 if(!saved)await page.clock.install();
 await page.goto(entry);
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
 }else{
  await click(el('resume-checkpoint'));
  await el('status').filter({hasText:'獅眼守望'}).waitFor();
  await click(el('npc-nessa'));
  await click(btn('購買飾品與藥劑',dialog));
  await click(btn(/^購買 · /,dialog).first());
  await btn('售完',dialog).first().waitFor();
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
try{
 await visit({width:1280,height:800,mobile:false});
 await visit({width:850,height:390,mobile:true});
 await visit({width:850,height:390,mobile:true,saved:true});
 console.log('Browser smoke: desktop entry, mobile controls and sockets, NPC shop and quests, return portal.');
}finally{await browser.close();}
