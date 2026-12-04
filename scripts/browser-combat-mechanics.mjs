import assert from 'node:assert/strict';
import {openGame} from './browser-entry.mjs';
import {buildVersion} from '../engine/version-check.mjs';
import {checkpointKey,encodeCheckpoint} from '../engine/checkpoint.mjs';
import {GemInventory} from '../engine/gem-inventory.mjs';
import {gemById} from '../engine/projectile-catalog.mjs';
import {equippedSocketLayout,newTownServices} from '../engine/town-services.mjs';
import {shortcutStore} from '../engine/combat-controls.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,
 ...(process.env.BROWSER_PROXY?{proxy:{server:process.env.BROWSER_PROXY}}:{})});
try{
 const page=await browser.newPage({viewport:{width:850,height:390},hasTouch:true,isMobile:true,ignoreHTTPSErrors:!!process.env.BROWSER_PROXY});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 const town=newTownServices({starter:true,canonical:true,individualSockets:true}),inv=new GemInventory();
 inv.setLayout(equippedSocketLayout(town));inv.acquire(gemById.get('pressure-aura'));inv.equip('pressure-aura','weapon',0);
 const saved=encodeCheckpoint({town,inventory:inv,state:{zone:'town',routeIndex:1,gold:25,
  progression:{level:30,characterClass:'Ranger',passivePoints:29}}},buildVersion);
 const store={[checkpointKey]:saved};shortcutStore({getItem:k=>store[k],setItem:(k,v)=>store[k]=v}).set('q','pressure-aura');
 await page.addInitScript(data=>{for(const [k,v] of Object.entries(data))localStorage.setItem(k,v);},store);
 await page.clock.install();await openGame(page);await page.locator('#resume-checkpoint').tap();await page.locator('#leave-town').tap();
 const key=page.locator('[data-combat-slot="q"]'),mana=page.locator('#mana-num');
 assert.match(await key.getAttribute('aria-label'),/威壓光環/);
 const [initial,max]=(await mana.innerText()).split('/').map(Number);assert.equal(initial,max);
 await key.tap();await page.clock.runFor(120);
 const reserved=Math.ceil(max*.25);assert.equal(await page.locator('#mana').getAttribute('title'),'保留 '+reserved+' 魔力');
 assert.equal(Number((await mana.innerText()).split('/')[0]),max-reserved);
 await page.clock.runFor(700);await key.tap();await page.clock.runFor(120);
 assert.equal(await page.locator('#mana').getAttribute('title'),'魔力');
 await page.clock.runFor(1200);assert.ok(Number((await mana.innerText()).split('/')[0])>max-reserved);
 assert.deepEqual(errors,[]);
 console.log('Live bound aura toggled in field: maximum',max,'reserved',reserved,'available',max-reserved,'then recovered',await mana.innerText());
}finally{await browser.close();}
