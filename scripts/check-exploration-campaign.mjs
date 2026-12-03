import {coastPoint} from '../engine/coast-layout.mjs';
// Deterministic engine run using actual gems, movement, cooldowns, enemies and loot.
// This is a scripted route and kiting baseline, not a human clear time or mobile FPS test.
import {actOne,sideAreas} from '../engine/act-one.mjs';
import {beginExploration,openingBeach,gate,stepBeach,stepTrial,canEnterTown} from '../engine/campaign.mjs';
import {actOneQuests,questState,trackQuestEvents,turnInQuest} from '../engine/act-one-quests.mjs';
import {newTownServices,emptyBattleLoot,queueBattleLoot,queueTrialLoot,claimBattleLoot,addGear,equipGear,equippedSocketLayout} from '../engine/town-services.mjs';
import {rangerHooks} from '../engine/ranger.mjs';
import {ModifierStore} from '../engine/modifiers.mjs';
import {initVendorStock,vendorOffers,buyVendorOffer} from '../engine/town-vendors.mjs';
import {itemBase,baseImplicits,activeEquipment} from '../engine/equipment-bases.mjs';
import {flaskBlueprint,flaskById} from '../engine/flask-equipment.mjs';
import {applyLoadout,equipmentCore} from '../engine/player-loadout.mjs';
import {GemInventory} from '../engine/gem-inventory.mjs';
import {gemById} from '../engine/projectile-catalog.mjs';
import {starterFlasks} from '../engine/flasks.mjs';
import {grantExperience,resolveLevelChoice} from '../engine/progression.mjs';
import {allocate,points,tracePath} from '../engine/passive-tree.mjs';
const seed=n=>()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/4294967296;
const random=seed(1437),lootRandom=seed(1737),xpCost=l=>24+l*13;
const inventory=new GemInventory(),modifiers=new ModifierStore(),enemyModifiers=new ModifierStore();
let town=newTownServices({starter:true,individualSockets:true,canonical:true});
inventory.setLayout(equippedSocketLayout(town));
for(const id of ['burning-arrow','momentum'])inventory.acquire(gemById.get(id));
inventory.equip('burning-arrow','weapon',0);inventory.equip('momentum','weapon',1);inventory.select('burning-arrow');
let state={zone:'beach',strand:{weapon:true,exile:true,firstGem:true,support:true},routeIndex:0,time:0,progression:{level:1,characterClass:'Ranger'},quests:{flags:[],claimed:[]},gold:0,pendingLoot:emptyBattleLoot(),
 flasks:starterFlasks(),enemies:openingBeach(),projectiles:[],
 player:{x:0,y:0,gearActive:true,speed:4,attackRange:12,life:70,maximumLife:70,mana:58,maximumMana:58,energyShield:0,accuracy:90,evasion:15,defence:{}}};
const move=(a,b)=>({x:b.x-a.x,y:b.y-a.y}),distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const rows=[];
function settle(){
 const batch=claimBattleLoot(town,state.gold,state.pendingLoot,lootRandom);
 town=batch.town;state={...state,zone:'town',gold:batch.gold,pendingLoot:batch.pending};
 while(state.progression.pendingChoices)state.progression=resolveLevelChoice(state.progression);
 for(const q of actOneQuests)if(questState(state.quests,q.id)==='ready'){
  state=turnInQuest(state,q.id,q.npc).state;
  if(q.flask){
   const reward=addGear(town,flaskBlueprint('FlaskLife2'));
   town=equipGear(reward.town,reward.item.id,'flask1');
  }
 }
 for(const goal of [39821,45035,54142,50338,2094,16851]){
  if(!points(state.progression).remaining)break;
  for(const id of tracePath(state.progression,goal,{preview:false}).slice(1)){
   if(!points(state.progression).remaining)break;
   state.progression=allocate(state.progression,id);
  }
 }
 const core=equipmentCore(state.progression),level=state.progression.level;
 town=initVendorStock(town,level,lootRandom);
 const weapon=itemBase(town.gear.find(x=>x.id===town.equipped.weapon));
 const armament=vendorOffers(town,'tarkleigh').find(o=>itemBase(o.item)?.family==='Bow'&&!o.sold);
 const req=itemBase(armament?.item)?.requirements;
 if(req&&req.dexterity<=core.dexterity&&req.level<=level&&req.level>(weapon?.requirements.level??0)){
  const sale=buyVendorOffer(town,state,'tarkleigh',armament.id,armament.level,inventory);
  if(sale){town=equipGear(sale.town,sale.item.id);state.gold=sale.gold;}
 }
 for(const [slot,key] of [['flask1','life'],['flask2','mana']]){
  const flask=flaskById.get(town.gear.find(x=>x.id===town.equipped[slot])?.baseId);
  const offer=vendorOffers(town,'nessa').filter(o=>!o.sold&&flaskById.get(o.item.baseId)?.resource===key&&
   flaskById.get(o.item.baseId).requirements.level<=(level)&&flaskById.get(o.item.baseId).requirements.level>(flask?.requirements.level??1))
   .sort((a,b)=>flaskById.get(b.item.baseId).requirements.level-flaskById.get(a.item.baseId).requirements.level)[0];
  if(offer){const sale=buyVendorOffer(town,state,'nessa',offer.id,offer.level,inventory);
   if(sale){town=equipGear(sale.town,sale.item.id,slot);state.gold=sale.gold;}}
 }
 for(const [slot,filter] of [['ring',x=>x.key==='cold'],['ringRight',x=>x.key==='life'],['amulet',x=>x.key==='lifeRegen']]){
  if(town.equipped[slot])continue;
  const offer=vendorOffers(town,'nessa').find(o=>!o.sold&&o.item.slot===(slot==='ringRight'?'ring':slot)&&
   itemBase(o.item)?.requirements.level<=level&&baseImplicits(o.item).some(filter));
  if(offer){const sale=buyVendorOffer(town,state,'nessa',offer.id,offer.level,inventory);
   if(sale){town=equipGear(sale.town,sale.item.id,slot);state.gold=sale.gold;}}
 }
 for(const slot of ['body','helmet','gloves','boots']){
  const best=town.gear.filter(g=>g.slot===slot).sort((a,b)=>b.value-a.value)[0];
  if(best&&town.equipped[slot]!==best.id)town=equipGear(town,best.id);
 }
 inventory.setLayout(equippedSocketLayout(activeEquipment(town,core,level)));
 if(!inventory.board.groups.weapon?.some(g=>g?.id==='burning-arrow')&&inventory.board.groups.weapon?.length){
  inventory.equip('burning-arrow','weapon',0);
  if(inventory.board.connected('weapon',0,1))inventory.equip('momentum','weapon',1);
  inventory.select('burning-arrow');
 }
 state.player=applyLoadout(state.player,town,state.progression,modifiers,{refill:true});
}
function run(area=null){
 const oldLevel=state.progression.level;
 if(area)state=beginExploration({...state,flasks:starterFlasks(state.player)},area,{random});
 const coastRoute=[[40,53],[40,39],[12,39],[12,22],[56,22],[56,10],[72,10]].map(coastPoint);
 let shots=0,kills=0,lowest=state.player.life;
 const hooks=rangerHooks({modifiers,inventory,random});
 for(let i=0;i<13500&&!state.dead&&(area?state.encounter.phase!=='cleared':!canEnterTown(state));i++){
  while(state.progression.pendingChoices)state.progression=resolveLevelChoice(state.progression);
  const p=state.player,e=state.encounter;
  const foe=state.enemies.filter(x=>x.life>0&&(!x.retreating||e?.fullClear)).sort((a,b)=>distance(p,a)-distance(p,b))[0];
  let objective=area?(e.questItem&&!e.questItem.taken?e.questItem:
   e.glyphs.find(g=>!g.taken)??
   (area.id==='ship-graveyard'&&e.fairgravesAvailable&&!e.fairgravesSeen?e.fairgravesPosition:null)??
   (e.fullClear?(e.packs[0]??foe):null)??e.exit):gate;
  if(e?.layout==='coast'&&coastRoute.length){
   if(distance(p,coastRoute[0])<.6)coastRoute.shift();
   objective=coastRoute[0]??objective;
  }
  let direction=move(p,objective);
  if(foe&&distance(p,foe)<12){
   const d=distance(p,foe);
   if(d<(area?.id==='cavern-anger'?6:3.5)&&area){
    const c=move(foe,p);direction={x:c.x-c.y*.65,y:c.y+c.x*.65};
    if((p.x<-.9&&direction.x<0)||(p.x>e.endX+2&&direction.x>0))direction={x:0,y:p.y>0?-1:1};
    if((p.y<-e.margin+1&&direction.y<0)||(p.y>e.margin-1&&direction.y>0))direction={x:p.x>e.endX*.6?-1:1,y:0};
   }else if(area&&(e.requiresBoss&&!e.bossDefeated||e.fullClear||e.fairgravesSeen&&state.enemies.some(enemy=>enemy.id==='fairgraves'))&&!e.glyphs.some(g=>!g.taken)&&(!e.questItem||e.questItem.taken))direction={x:0,y:0};
  }else if(foe&&distance(p,objective)<2&&e?.fullClear)direction=move(p,foe);
  const aimed=state.enemyCasts?.find(t=>t.kind==='arrow-windup'&&t.impactAt-state.time<.32&&
   (p.x-t.x)*t.dx+(p.y-t.y)*t.dy>0&&Math.abs((p.x-t.x)*t.dy-(p.y-t.y)*t.dx)<.4);
  if(aimed){
   const sign=((p.x-aimed.x)*aimed.dy-(p.y-aimed.y)*aimed.dx)>=0?1:-1;
   direction={x:aimed.dy*sign,y:-aimed.dx*sign};
  }
  const danger=state.enemyCasts?.find(t=>t.kind!=='arrow-windup'&&distance(p,t)<t.radius+.25&&t.impactAt-state.time<.55);
  if(danger){
   const d=move(danger,p);
   direction={x:Math.abs(d.x)+Math.abs(d.y)<.1?1:d.x,y:d.y};
   if((p.y<(1-(e?.margin??8))&&direction.y<0)||(p.y>(e?.margin??8)-1&&direction.y>0))direction={x:p.x>4?-1:1,y:0};
  }
  const cast=state.time<.05||i%9===0;
  const currentLevel=state.progression.level;
  state=(area?stepTrial:stepBeach)(state,.02,{...hooks,random,enemyModifiers,direction,deferLoot:true,manaRegen:2.85,experienceRequired:xpCost,
   buttonAttack:{pressed:cast,linked:inventory.current()}});
  if(state.progression.level>currentLevel)state.player=applyLoadout(state.player,town,state.progression,modifiers,{refill:false});
  state.quests=trackQuestEvents(state.quests,area?.id??'beach',state.events);
  for(const ev of state.events){
   if(ev.type==='fire')shots++;
   if(ev.type==='kill'){
    kills++;inventory.grantExperience(ev.experience,state.progression.level,{skillIds:['burning-arrow']});
    state=area?queueTrialLoot(state,ev,{random:lootRandom}):{...state,pendingLoot:queueBattleLoot(state.pendingLoot,ev,{hillock:ev.target==='hillock',rollCurrency:false})};
   }
  }
  lowest=Math.min(lowest,state.player.life);
 }
 if(!area)state.progression=grantExperience(state.progression,state.beachXP??0,xpCost);
 const ok=area?state.encounter.phase==='cleared':canEnterTown(state);
 rows.push({area:area?.name??'絕望岩灘',level:oldLevel+'→'+state.progression.level,passed:ok,kills,shots,lowestLife:Math.round(lowest),boss:state.encounter?.bossDefeated??ok,seconds:Math.round(state.time)});
 settle();
 return ok;
}
state.player=applyLoadout(state.player,town,state.progression,modifiers,{refill:true});
state.flasks=starterFlasks(state.player);
run();
for(const area of actOne){
 const branch=sideAreas.find(x=>x.parent===area.id);
 if(branch)run(branch);
 run(area);
}
console.table(rows);
console.log('Quests',state.quests.claimed,'passive bonus',state.quests.claimed.filter(x=>['dweller','marooned'].includes(x)).length);
if(rows.some(row=>!row.passed))process.exitCode=1;
