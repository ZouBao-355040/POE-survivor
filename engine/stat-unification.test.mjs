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
