import test from 'node:test';
import assert from 'node:assert/strict';
import {Character,classAttributes,levelBaseStats,attributeBonuses} from './character.mjs';
test('all classes share natural growth without gaining attributes',()=>{
 for(const name of Object.keys(classAttributes)){
  const a=new Character(name,1).snapshot(),b=new Character(name,100).snapshot();
  for(const k of ['strength','dexterity','intelligence'])assert.equal(a[k],b[k]);
  assert.equal(b.maximumLife-a.maximumLife,99*12);
  assert.equal(b.maximumMana-a.maximumMana,99*6);
  assert.equal(b.accuracy-a.accuracy,99*2);
 }
});
test('attribute bonuses use shared thresholds',()=>{
 assert.deepEqual(attributeBonuses({strength:10,dexterity:10,intelligence:10}),{life:5,mana:5,accuracy:20,meleePhysicalIncrease:.02,evasionIncrease:.02,energyShieldIncrease:.01});
 assert.equal(attributeBonuses({strength:14,dexterity:14,intelligence:14}).evasionIncrease,.02);
 assert.throws(()=>levelBaseStats(0),RangeError);
 assert.throws(()=>levelBaseStats(101),RangeError);
});

import {applyLoadout} from './player-loadout.mjs';
import {newTownServices} from './town-services.mjs';
import {ModifierStore} from './modifiers.mjs';
test('live loadout uses the character snapshot for every class and growth boundary',()=>{
 const town=newTownServices();
 for(const characterClass of Object.keys(classAttributes)){
  for(const level of [1,2,99,100,101,1000]){
   const expected=new Character(characterClass,Math.min(level,100)).snapshot();
   const live=applyLoadout({life:1,mana:1},town,{characterClass,level},new ModifierStore());
   for(const key of ['strength','dexterity','intelligence','maximumLife','maximumMana','accuracy','evasion'])
    assert.equal(live[key],expected[key],characterClass+' level '+level+' '+key);
   assert.equal(live.life,1);
   assert.equal(live.mana,1);
  }
 }
});
