import test from 'node:test';
import assert from 'node:assert/strict';
import {affixCatalog,rollGearAffixes} from './gear-crafting.mjs';
import {newTownServices} from './town-services.mjs';
import {applyLoadout} from './player-loadout.mjs';
import {ModifierStore} from './modifiers.mjs';
import {rangerHooks} from './ranger.mjs';
test('basic affixes unlock by item level, slot, and actual tiers',()=>{
 assert.equal(affixCatalog('ring',6).some(x=>x.key==='chaos'),false);
 assert.deepEqual(affixCatalog('ring',7).find(x=>x.key==='chaos').tiers.map(x=>x.tier),[3]);
 assert.deepEqual(affixCatalog('ring',8).find(x=>x.key==='chaos').tiers.map(x=>x.tier),[2,3]);
 assert.equal(affixCatalog('weapon',3).some(x=>x.key==='attackSpeed'),false);
 assert.equal(affixCatalog('weapon',4).some(x=>x.key==='attackSpeed'),true);
 assert.equal(affixCatalog('amulet',12).some(x=>x.key==='move'),false);
 for(const slot of ['weapon','body','boots','helmet','gloves','amulet','ring','belt']){
  const item=rollGearAffixes({slot,rarity:'稀有',itemLevel:1},()=>.99);
  assert.ok(item.affixes.every(a=>affixCatalog(slot,1).some(x=>x.key===a.key&&x.side===a.side)));
 }
});
test('equipped attack speed alters actual cooldown and armour, shield, regeneration, chaos, stats affect loadout',()=>{
 const town=newTownServices({starter:true}),mods=new ModifierStore();
 const player={life:70,mana:58},progression={level:10,characterClass:'Ranger'};
 const target={x:3,y:0,id:'test'};
 const prep=items=>{
  const stats=applyLoadout(player,items,progression,mods,{refill:true});
  return {stats,cooldown:rangerHooks({modifiers:mods}).onFire({...stats,x:0,y:0},target,0).cooldown};
 };
 const before=prep(town),[weapon,body]=town.gear;
 const withStats={...town,gear:[{...weapon,affixes:[{key:'attackSpeed',value:7}]},
  {...body,affixes:[{key:'armour',value:14},{key:'energyShield',value:8},{key:'lifeRegen',value:2}]},
  {id:'ring',slot:'ring',name:'測試基底',value:0,affixes:[{key:'chaos',value:8},{key:'strength',value:6},{key:'dexterity',value:7},{key:'intelligence',value:8}]}],
  equipped:{...town.equipped,ring:'ring'}};
 const after=prep(withStats);
 assert.ok(after.cooldown<before.cooldown);
 assert.equal(after.stats.defence.armour,before.stats.defence.armour+14);
 assert.ok(after.stats.maximumEnergyShield>=before.stats.maximumEnergyShield+8);
 assert.equal(after.stats.lifeRegen,2);assert.equal(after.stats.defence.resistances.chaos,.08);
 assert.deepEqual([after.stats.strength,after.stats.dexterity,after.stats.intelligence],[20,39,22]);
});
