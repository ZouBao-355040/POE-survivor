import test from 'node:test';
import assert from 'node:assert/strict';
import {actOne,sideAreas,advanceRoute} from './act-one.mjs';
import {beginExploration,stepTrial} from './campaign.mjs';
import {trackQuestEvents,questState,turnInQuest} from './act-one-quests.mjs';
import {encodeCheckpoint,decodeCheckpoint} from './checkpoint.mjs';
import {newTownServices,equippedSocketLayout} from './town-services.mjs';
import {GemInventory} from './gem-inventory.mjs';
import {allocate,refundPassive,tracePath,points} from './passive-tree.mjs';
import {flaskBaseFor,starterFlasks} from './flasks.mjs';
const base={zone:'town',routeIndex:0,player:{life:100,maximumLife:100,mana:80,maximumMana:80,speed:4},gold:0,progression:{level:1,characterClass:'Ranger',passivePoints:0},quests:{flags:[],claimed:[]}};
const at=(s,pos)=>({...s,player:{...s.player,x:pos.x,y:pos.y}});
const cleared=s=>s.encounter.phase==='cleared';
test('all 11 main areas and 4 optional maps have spawnable packs, physical exits, and correct linked entrances',()=>{
 const all=[...actOne,...sideAreas];
 assert.equal(all.length,15);
 for(const area of all){
  const s=beginExploration(base,area),e=s.encounter;
  assert.equal(e.packs.length,area.packs,area.id);
  if(e.layout==='coast')assert.ok(e.packs.every(p=>p.enemies.length>=3&&p.enemies.length<=6));
  else assert.deepEqual(e.packs.map(p=>p.enemies.length),Array(area.packs).fill(area.packSize));
  assert.ok(e.exit.x>e.packs.at(-1).x&&e.margin>=8);
  if(area.parent){
   const parent=beginExploration(base,actOne.find(a=>a.id===area.parent));
   assert.equal(parent.encounter.branch.id,area.id);
   assert.equal(e.parent,area.parent);
   assert.equal(advanceRoute({...s,encounter:{...e,phase:'cleared'}}).routeIndex,0);
  }
 }
});
test('Fetid Pool requires the last living enemy before quest completion',()=>{
 const s=beginExploration(base,sideAreas.find(x=>x.id==='fetid'));
 const near=at({...s,encounter:{...s.encounter,bossDefeated:true}},s.encounter.exit);
 assert.equal(cleared(stepTrial(near,.02)),false);
 const next=stepTrial({...near,encounter:{...near.encounter,packs:[]}},.02);
 assert.equal(cleared(next),true);
 assert.equal(questState(trackQuestEvents(base.quests,'fetid',next.events),'dirty-job'),'ready');
});
test('Allflame spawns Fairgraves only in the Ship Graveyard and unlocks the hand-in only after his death',()=>{
 const cave=beginExploration(base,sideAreas.find(x=>x.id==='graveyard-cave'));
 const found=stepTrial(at(cave,cave.encounter.questItem),.02);
 const quest=trackQuestEvents(base.quests,'graveyard-cave',found.events);
 assert.ok(quest.flags.includes('allflame'));assert.equal(questState(quest,'marooned'),'open');
 const area=actOne.find(x=>x.id==='ship-graveyard');
 const without=beginExploration(base,area);
 assert.ok(!stepTrial(at(without,without.encounter.fairgravesPosition),.02).enemies.some(e=>e.id==='fairgraves'));
 const ship=beginExploration({...base,quests:quest},area);
 const fight=stepTrial(at(ship,ship.encounter.fairgravesPosition),.02);
 assert.equal(fight.enemies.filter(e=>e.id==='fairgraves').length,1);
 const finish=stepTrial({...fight,enemies:fight.enemies.map(e=>e.id==='fairgraves'?{...e,life:0}:e)},.02);
 assert.equal(questState(trackQuestEvents(quest,area.id,finish.events),'marooned'),'ready');
});
test('quest hand-ins settle only in town, distinguish two passive points from respecs, and persist against reclaims',()=>{
 const quests={claimed:[],flags:['dweller','fairgraves','allflame','fetid-cleared','medicine']};
 let s={...base,quests};
 assert.equal(turnInQuest({...s,zone:'trial'},'dweller','塔格拉'),null);
 for(const id of ['dweller','marooned','dirty-job','mercy-mission'])s=turnInQuest(s,id,id==='marooned'?'畢斯特':id==='mercy-mission'?'奈莎':'塔格拉').state;
 assert.equal(s.progression.passivePoints,2);
 assert.equal(s.progression.refundPoints,2);
 for(const id of ['dweller','marooned','dirty-job','mercy-mission','way-forward'])assert.equal(turnInQuest(s,id,id==='marooned'?'畢斯特':id==='mercy-mission'?'奈莎':'塔格拉'),null);
 const t=newTownServices({starter:true,individualSockets:true});
 const inv=new GemInventory();inv.setLayout(equippedSocketLayout(t));
 const out=decodeCheckpoint(encodeCheckpoint({state:s,town:t,inventory:inv},'0.5.34'),'0.5.34');
 assert.equal(out.status,'ready');assert.equal(out.progression.passivePoints,2);assert.equal(out.progression.refundPoints,2);
 assert.equal(turnInQuest({...s,quests:out.quests,progression:out.progression},'dweller','塔格拉'),null);
 assert.ok(flaskBaseFor({mediumLifeFlask:true},'life').amount>flaskBaseFor({},'life').amount);
 assert.equal(starterFlasks({mediumLifeFlask:true}).life.charges,28);
});
test('a quest refund reopens a spendable point but cannot disconnect the tree',()=>{
 const route=tracePath({characterClass:'Ranger'},39821);
 let p={characterClass:'Ranger',passivePoints:20,refundPoints:2};
 const chain=route.length>2?route:tracePath(p,50338);
 for(const id of chain.slice(1))p=allocate(p,id);
 assert.ok(chain.length>2);
 assert.equal(refundPassive(p,chain[1]),null);
 const n=refundPassive(p,chain.at(-1));
 assert.equal(n.refundPoints,1);assert.equal(points(n).remaining,points(p).remaining+1);
});
test('PoE side bosses do not block the main route; Brutus, Merveil and glyph quests do',()=>{
 for(const id of ['coast','ledge','prisoners-gate','upper-prison','cavern-anger','mud-flats']){
  const area=actOne.find(z=>z.id===id),s=beginExploration(base,area);
  const expected=['coast','ledge','prisoners-gate'].includes(id);
  assert.equal(cleared(stepTrial(at(s,s.encounter.exit),.02)),expected,id);
 }
});
test('packs that were pulled away return to their own spawn rather than chasing to the next area',()=>{
 const area=actOne.find(z=>z.id==='coast'),s=beginExploration(base,area),pack=s.encounter.packs[0];
 const spawned=stepTrial(at(s,pack),.02),original=spawned.enemies.find(e=>e.id==='coast-0');
 assert.ok(original?.packHome);
 const displaced={...original,x:original.x+6,y:original.y};
 const next=stepTrial(at({...spawned,enemies:[displaced]}, {x:displaced.x+8,y:displaced.y}),.02);
 const returning=next.enemies.find(e=>e.id===original.id);
 assert.ok(returning.retreating&&returning.x<displaced.x);
});
