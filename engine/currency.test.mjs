import {grantExperience} from './progression.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {currencyDrop} from './currency.mjs';
import {newTownServices,emptyBattleLoot,queueBattleLoot,claimBattleLoot} from './town-services.mjs';
import {stepWorld} from './game-loop.mjs';
import {beginTrial,stepTrial} from './campaign.mjs';
import {gemById} from './projectile-catalog.mjs';

const player={x:0,y:0,life:100,maximumLife:100,mana:50,maximumMana:50};
test('single and chained levels award exactly one passive point per level and retain XP',()=>{
 const start={level:2,passivePoints:1,experience:4};
 assert.deepEqual(grantExperience(start,5,()=>10),{...start,experience:9});
 assert.deepEqual(grantExperience(start,6,()=>10),{level:3,passivePoints:2,experience:0});
 assert.deepEqual(grantExperience(start,29,()=>10),{level:5,passivePoints:4,experience:3});
});
test('kill loot does not enter the wallet on the field; multiple areas preserve it until exactly one settlement',()=>{
 const killed=stepWorld({player,enemies:[{id:'one',x:9,y:0,life:0,goldReward:3}],gold:4,goldDrops:[],projectiles:[]},.02,{deferLoot:true});
 assert.equal(killed.gold,4);assert.deepEqual(killed.goldDrops,[]);
 const gem=gemById.get('fireball');
 const loot=queueBattleLoot(emptyBattleLoot(),killed.events[0],{gem,random:()=>0});
 const later=beginTrial({...killed,pendingLoot:loot});
 assert.equal(later.pendingLoot,loot);
 const bonus=queueBattleLoot(later.pendingLoot,{gold:5,boss:true},{gem,random:()=>.99});
 const hillock=queueBattleLoot(bonus,{gold:0,boss:true},{hillock:true});
 const claim=claimBattleLoot(newTownServices(),4,hillock,()=>.8);
 assert.equal(claim.town.gear.length,1);
 assert.equal(claim.gold,4+3+5+9);
 assert.equal(claim.claimedOrbs,3);
 assert.equal(Object.hasOwn(claim.town,'orbs'),false);
 assert.equal(claim.town.storedOrbs['富豪石'],1);
 assert.equal(claim.town.storedGems.get(gem.id).experience,0);
 assert.equal(claim.claimedGems,1);
 assert.deepEqual(claim.pending,emptyBattleLoot());
 const next=claimBattleLoot(claim.town,claim.gold,claim.pending);
 assert.equal(next.gold,claim.gold);
 assert.deepEqual(next.town,claim.town);
 assert.equal(currencyDrop({boss:false},()=>.7),null);
});
test('area clear retains passive points on the final kill',()=>{
 const rules={id:'tiny',name:'測試圖',duration:30,packs:1,packSize:1,maxActive:1,refillAt:0};
 const opts={random:()=>.4,experienceRequired:()=>1,deferLoot:true};
 const s=stepTrial(beginTrial({player,zone:'town',gold:0,progression:{level:1}},rules),.02,opts);
 const clear=stepTrial({...s,enemies:s.enemies.map(e=>({...e,life:0}))},.02,opts);
 assert.equal(clear.encounter.phase,'cleared');
 assert.ok(clear.progression.passivePoints>0);
 assert.equal(clear.progression.passivePoints,clear.progression.level-1);
 assert.equal(clear.progression.pendingChoices,undefined);
});
