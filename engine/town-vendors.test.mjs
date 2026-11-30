import test from 'node:test';
import assert from 'node:assert/strict';
import {newTownServices,equipGear,equippedStats,equippedSocketLayout,accessoryImplicit,transferGear} from './town-services.mjs';
import {vendorOffers,initVendorStock,buyVendorOffer} from './town-vendors.mjs';
import {encodeCheckpoint,decodeCheckpoint} from './checkpoint.mjs';
import {GemInventory} from './gem-inventory.mjs';
import {baseImplicits} from './equipment-bases.mjs';
import {turnInQuest} from './act-one-quests.mjs';

const state={zone:'town',routeIndex:0,gold:100,progression:{level:1,experience:0,characterClass:'Ranger',pendingChoices:0}};
const stock=()=>initVendorStock(newTownServices({individualSockets:true}),1,()=>.123);
const never=()=>{throw new Error('stock should not resample the seed')};
test('NPCs have distinct visible assortments and stock changes only at a level-up',()=>{
 const town=stock(),nessa=vendorOffers(town,'nessa'),tark=vendorOffers(town,'tarkleigh');
 assert.deepEqual(nessa.map(x=>x.item.slot),['ring','ring','amulet','belt','weapon','flask','flask','flask']);
 assert.deepEqual(tark.map(x=>x.item.slot),['weapon','weapon','body','helmet','gloves','boots','boots','offhand']);
 assert.deepEqual(vendorOffers(town,'bestel'),[]);
 assert.equal(initVendorStock(town,1,never),town);
 assert.deepEqual(vendorOffers(town,'tarkleigh'),tark);
 const up=initVendorStock(town,2,never);
 assert.equal(vendorOffers(up,'nessa')[0].item.itemLevel,3);
 assert.notDeepEqual(vendorOffers(initVendorStock(town,13,never),'tarkleigh').map(x=>x.item),vendorOffers(initVendorStock(town,14,never),'tarkleigh').map(x=>x.item));
 assert.equal(vendorOffers(initVendorStock(town,30,never),'nessa')[0].item.itemLevel,13);
 assert.equal(buyVendorOffer(up,{...state,progression:{level:2}},'nessa',nessa[0].id,1),null);
});
test('buying is transactional, cannot duplicate same-level stock, and round trips with two rings',()=>{
 let town=stock(),current=state;
 const offers=vendorOffers(town,'nessa');
 assert.equal(buyVendorOffer(town,current,'tarkleigh',offers[0].id,1),null);
 assert.equal(buyVendorOffer(town,{...state,zone:'beach'},'nessa',offers[0].id,1),null);
 assert.equal(buyVendorOffer(town,{...state,gold:0},'nessa',offers[0].id,1),null);
 assert.equal(buyVendorOffer({...town,gear:Array(18)},current,'nessa',offers[0].id,1),null);
 for(const [offer,slot] of offers.slice(0,2).map((offer,i)=>[offer,i?'ringRight':'ring'])){
  const result=buyVendorOffer(town,current,'nessa',offer.id,1);
  const {id,...item}=result.item;
  assert.deepEqual(item,offer.item);
  assert.equal(result.gold,current.gold-offer.price);
  town=equipGear(result.town,id,slot);current={...current,gold:result.gold};
  assert.throws(()=>transferGear(town,id,true));
  assert.equal(buyVendorOffer(town,current,'nessa',offer.id,1),null);
 }
 const inventory=new GemInventory();inventory.setLayout(equippedSocketLayout(town));
 const raw=encodeCheckpoint({state:current,town,inventory},'0.5.34');
 const restored=decodeCheckpoint(raw,'0.5.34');
 assert.equal(restored.status,'ready');
 assert.deepEqual(restored.town,town);
 assert.equal(vendorOffers(restored.town,'nessa').filter(x=>x.sold).length,2);
 assert.equal(vendorOffers(initVendorStock(restored.town,2,never),'nessa').filter(x=>x.sold).length,0);
 assert.deepEqual(equippedSocketLayout(town),{});
 const implicit=baseImplicits(town.gear.find(x=>x.id===town.equipped.ringRight))[0];
 const before=equippedStats(town),after=equippedStats(equipGear(town,town.equipped.ringRight));
 if(!implicit)return;
 if(implicit.key==='physicalAttackMin')assert.ok(before.addedAttack.physical[0]>after.addedAttack.physical[0]);
 else if(implicit.key==='lightning')assert.ok(before.resistances.lightning>after.resistances.lightning);
 else assert.ok(before[implicit.key]>after[implicit.key]);
});
test('town rewards from NPC pages can only be claimed from the assigned NPC',()=>{
 let at={...state,quests:{flags:['medicine','dweller','fairgraves'],claimed:[]}};
 for(const [quest,owner,wrong] of [['mercy-mission','奈莎','塔格拉'],['dweller','塔格拉','畢斯特'],['marooned','畢斯特','奈莎']]){
  assert.equal(turnInQuest(at,quest,wrong),null);
  at=turnInQuest(at,quest,owner).state;
  assert.equal(turnInQuest(at,quest,owner),null);
 }
 assert.equal(at.progression.passivePoints,2);
});
