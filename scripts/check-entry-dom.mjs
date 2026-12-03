// Lightweight document integration check through the actual browser entry module.
// Does not replace a real browser layout, canvas or device test.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const nop=()=>{},frames=[],keys={};
const ctx=new Proxy({},{get:(o,k)=>o[k]??nop});
class Element {
 constructor(tag){this.tagName=tag;this.textContent='';this.dataset={};this.attrs={};this.children=[];this.open=false;
  this.style={setProperty:nop};const names=new Set();
  this.classList={add:(...x)=>x.forEach(y=>names.add(y)),remove:(...x)=>x.forEach(y=>names.delete(y)),contains:x=>names.has(x),toggle:(x,on)=>on?names.add(x):names.delete(x)};
 }
 append(...items){for(const x of items){if(typeof x==='object')x.parent=this;this.children.push(x);}}
 after(item){const p=this.parent;if(p){item.parent=p;p.children.splice(p.children.indexOf(this)+1,0,item);}}
 replaceChildren(...a){this.children=[];this.append(...a);}
 setAttribute(k,v){this.attrs[k]=v;}
 removeAttribute(k){delete this.attrs[k];}
 getAttribute(k){return this.attrs[k];}
 addEventListener(){}
 focus(){}
 showModal(){if(this.open)throw new Error('already open');this.open=true;}
 close(){this.open=false;}
 setPointerCapture(){}
 getContext(){return ctx;}
 get clientWidth(){return 850;}get clientHeight(){return 390;}
 flatten(){return [this,...this.children.flatMap(x=>x instanceof Element?x.flatten():[])];}
 querySelector(s){return this.flatten().find(e=>s[0]==='.'?e.className?.split(' ').includes(s.slice(1)):e.id===s.slice(1))??null;}
}
const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(x=>[x[1],new Element('html')]));
const slots=new Map([...html.matchAll(/data-combat-slot="([^"]+)"/g)].map(x=>[x[1],new Element('button')]));
const mapCanvas=new Element('canvas');
const document={createElement:n=>new Element(n),createElementNS:(_,n)=>new Element(n),addEventListener:nop,
 getElementById:id=>ids.get(id),
 querySelector:s=>s==='canvas'?mapCanvas:s.startsWith('#')?ids.get(s.slice(1))??null:slots.get(s.match(/="([^"]+)"/)?.[1])??null,
};
const storage=new Map();
let coarsePortrait=process.argv.includes('--portrait');let orientationChanged;
Object.assign(globalThis,{document,devicePixelRatio:1,window:{addEventListener:nop},addEventListener:(type,f)=>(keys[type]??=[]).push(f),matchMedia:query=>({get matches(){return query.includes('pointer: coarse')&&coarsePortrait;},addEventListener:(name,f)=>{orientationChanged=f;}}),
 requestAnimationFrame:f=>frames.push(f),Image:class{},fetch:async()=>({ok:false}),
 localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});
const savedTown=process.argv.includes('--town');
if(savedTown){
 const {newTownServices,equippedSocketLayout}=await import('../engine/town-services.mjs');
 const {encodeCheckpoint,checkpointKey}=await import('../engine/checkpoint.mjs');
 const {GemInventory}=await import('../engine/gem-inventory.mjs');
 const town=newTownServices({starter:true,individualSockets:true}),inventory=new GemInventory();
 inventory.setLayout(equippedSocketLayout(town));
 const state={zone:'town',routeIndex:0,gold:100,quests:{flags:['dweller','fairgraves','medicine'],claimed:[]},
  progression:{level:1,experience:0,passivePoints:0,pendingChoices:0,characterClass:'Ranger'}};
 storage.set(checkpointKey,encodeCheckpoint({town,inventory,state},'0.5.34'));
}
const fieldTest=process.argv.includes('--field');
globalThis.location=new URL('http://localhost/?seed=1437');
if(fieldTest&&process.env.GAME_RELEASE) Math.random=()=>.36;
await import(process.env.GAME_RELEASE?'../releases/'+process.env.GAME_RELEASE+'/play.mjs':'../play.mjs');
const id=name=>ids.get(name);
let clock=performance.now();
function render(){assert.ok(frames.length,'animation stopped');clock+=20;frames.shift()(clock);assert.notEqual(id('status').textContent,'引擎錯誤');}
if(savedTown){
 id('resume-checkpoint').onclick();render();
 if(!process.env.GAME_RELEASE)assert.equal(id('life-num').textContent,'57/57');
 const ui=id('town-dialog'),find=(label)=>ui.flatten().find(n=>n.textContent===label);
 const click=label=>{const b=find(label);assert.ok(b&&!b.disabled,label);b.onclick();};
 id('npc-nessa').onclick();click('購買飾品與藥劑');
 const purchase=ui.flatten().find(n=>n.textContent.startsWith('購買 · '));
 assert.ok(purchase&&!purchase.disabled);
 const purchasedName=purchase.parent.flatten().find(n=>n.tagName==='strong').textContent;
 purchase.onclick();
 assert.ok(find('售完').disabled);
 ui.close();id('npc-nessa').onclick();click('購買飾品與藥劑');
 assert.ok(find('售完').disabled);
 ui.close();id('npc-bestel').onclick();click('任務回報（1）');
 assert.ok(find('被放逐的水手 · 畢斯特'));
 assert.ok(!find('黑淵危機 · 塔格拉'));
 click('領取獎勵');assert.ok(!find('領取獎勵'));
 ui.close();id('npc-tarkleigh').onclick();click('購買武器與護甲');
 assert.ok(!find('售完'));assert.ok(ui.flatten().some(n=>n.textContent.startsWith('購買 · ')));
 ui.close();id('leave-town').onclick();render();
 assert.match(id('status').textContent,/暮光海灘/);
 id('gear-open').onclick();
 const bag=id('gem-panel');
 bag.flatten().find(n=>n.attrs['aria-label']===purchasedName).onclick();
 bag.flatten().find(n=>n.textContent==='丟到地上').onclick();
 const portal=bag.flatten().find(n=>n.textContent==='傳送回獅眼守望');
 assert.ok(portal);portal.onclick();render();
 assert.match(id('status').textContent,/獅眼守望/);
 assert.match(id('resume-town-portal').textContent,/暮光海灘/);
 id('resume-town-portal').onclick();render();
 assert.match(id('status').textContent,/暮光海灘/);
 const ground=id('ground-pickup'),dropped=ground.flatten().find(n=>n.textContent==='撿取 '+purchasedName);
 assert.ok(dropped);dropped.onclick();render();
 id('gear-open').onclick();
 bag.flatten().find(n=>n.textContent==='傳送回獅眼守望').onclick();render();
 const beforeSale=Number(id('gold-hud').textContent.split(' ').at(-1));
 id('npc-nessa').onclick();click('販賣物品');
 ui.flatten().find(n=>n.textContent.startsWith('賣出 · ')).onclick();render();
 assert.ok(Number(id('gold-hud').textContent.split(' ').at(-1))>beforeSale);
 assert.ok(!ui.flatten().some(n=>n.textContent===purchasedName));
 console.log('Town NPC stores, fixed stock, NPC quest rewards, portal-preserved ground loot, and resale passed.');


 process.exit(0);
}
if(coarsePortrait){
 assert.ok(id('landscape-prompt').open);
 coarsePortrait=false;orientationChanged();
 assert.equal(id('landscape-prompt').open,false);
 id('skip-guide').onclick();render();
 coarsePortrait=true;orientationChanged();
 assert.ok(id('landscape-prompt').open);
 const still=id('status').textContent;
 for(let i=0;i<80;i++)render();
 assert.equal(id('status').textContent,still);
 coarsePortrait=false;orientationChanged();
 assert.equal(id('landscape-prompt').open,false);
 for(let i=0;i<80;i++)render();
 assert.notEqual(id('status').textContent,still);
 console.log('Phone portrait pauses combat and rotation resumes it.');process.exit(0);
}
const guideTest=process.argv.includes('--guide');
id(guideTest?'start-guide':'skip-guide').onclick();
render();
assert.match(id('status').textContent,/絕望岩灘.*區域 Lv.1/);
const move=(key,down)=>(keys[down?'keydown':'keyup']??[]).forEach(f=>f({code:key,key,preventDefault:nop}));
const attackTick=()=>{id('manual-skill').onclick();render();};
const ground=id('ground-pickup');
const findPickup=name=>!ground.hidden&&ground.flatten().find(n=>n.textContent==='撿取 '+name);
const bow=id('strand-weapon');assert.equal(bow.hidden,false);bow.onclick();render();
move('ArrowRight',true);
for(let i=0;i<165&&!findPickup('燃燒箭矢');i++){
 const exile=id('strand-exile');if(guideTest&&!exile.hidden)exile.onclick();
 attackTick();
}
move('ArrowRight',false);
assert.ok(findPickup('燃燒箭矢'),id('status').textContent);
findPickup('燃燒箭矢').onclick();render();
if(guideTest){assert.ok(id('gem-panel').open);assert.match(id('gem-panel').flatten().map(x=>x.textContent).join(' '),/調整寶石/);}

if(fieldTest){
 const side=id('strand-chest');
 const gearOnGround=()=>!ground.hidden&&ground.flatten().some(n=>n.textContent==='查看');
 let visited=false;
 move('ArrowRight',true);
 for(let i=0;i<2200&&!gearOnGround();i++){
  if(i===920)move('ArrowRight',false);
  if(i===1200)move('ArrowLeft',true);
  if(i===1400){move('ArrowLeft',false);move('ArrowRight',true);}
  if(!visited&&!side.hidden){
   visited=true;side.onclick();const gem=findPickup('動量輔助');assert.ok(gem);gem.onclick();
  }
  attackTick();
 }
 move('ArrowLeft',false);move('ArrowRight',false);
 assert.ok(visited,'the halfway chest is reachable and provides its support gem');
 assert.ok(gearOnGround(),id('status').textContent+' '+id('toast').textContent);
 assert.ok(Number(id('gold-hud').textContent.split(' ').at(-1))>=18);
 assert.equal(ground.hidden,false);
 const pickup=ground.flatten().find(n=>n.textContent.startsWith('撿取 ')&&n.parent?.flatten().some(n=>n.textContent==='查看'));
 assert.ok(pickup);pickup.parent.flatten().find(n=>n.textContent==='查看').onclick();
 assert.ok(id('town-dialog').open);id('town-dialog').close();render();
 pickup.onclick();render();
 const name=pickup.textContent.replace('撿取 ','');
 assert.ok(!ground.flatten().some(n=>n.textContent===pickup.textContent));
 id('gear-open').onclick();
 const bag=id('gem-panel'),item=bag.flatten().find(n=>n.attrs['aria-label']===name);assert.ok(item);item.onclick();
 bag.flatten().find(n=>n.textContent==='丟到地上').onclick();
 bag.flatten().find(n=>n.textContent==='關閉').onclick();render();
 assert.ok(ground.flatten().some(n=>n.textContent===pickup.textContent));
 console.log('Actual entry loop: defeated Hillock, looted preplaced chest, received boss gold directly, inspected, picked up, and dropped gear.');
 process.exit(0);
}
if(!id('gem-panel').open)id('gear-open').onclick();
const bag=id('gem-panel'),find=(el,fn)=>el.flatten().find(fn);
assert.equal(bag.dataset.gemEdit,'false');
assert.ok(bag.flatten().some(n=>String(n.attrs.href??'').includes('item-atlas.svg')));
const byLabel=(el,text)=>find(el,n=>n.attrs['aria-label']===text);
byLabel(bag,'燃燒箭矢').onclick();
assert.ok(byLabel(bag,'武器第 1 個空插槽').disabled);
find(bag,n=>n.textContent==='調整寶石').onclick();
byLabel(bag,'燃燒箭矢').onclick();
byLabel(bag,'武器第 1 個空插槽').onclick();
assert.ok(byLabel(bag,'燃燒箭矢'));
find(bag,n=>n.textContent==='主攻擊').onclick();
find(bag,n=>n.textContent==='關閉').onclick();
render();
assert.equal(id('manual-skill').textContent,'燃燒箭矢');
id('map-open').onclick();
const map=id('town-dialog');
assert.ok(find(map,n=>n.attrs['aria-current']==='location'&&n.textContent.includes('絕望岩灘')));
assert.ok(find(map,n=>n.textContent==='海潮孤島'));
console.log('Entry boot, starter setup, protected gem insertion, active shortcut and campaign map passed.');
