import test from 'node:test';
import assert from 'node:assert/strict';
import {ModifierStore} from './modifiers.mjs';
import {newTownServices} from './town-services.mjs';
import {applyLoadout} from './player-loadout.mjs';
import {rangerHooks} from './ranger.mjs';
import {stepWorld} from './game-loop.mjs';
import {Character} from './character.mjs';
import {equipmentRequirements,missingRequirements,equipmentBases} from './equipment-bases.mjs';
import {mitigateHit} from './defence.mjs';
const flat=(stat,value)=>({stat,kind:'flat',value});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b);
const player={x:0,y:0,accuracy:1000,maximumLife:100,life:100,maximumMana:100,mana:100};
const target={id:'enemy',x:1,y:0,life:1000,maximumLife:1000,evasion:0};
const packet={skill:{id:'hit',active:{},source:'attack',context:{tags:['attack','bow']},baseDamage:{physical:100}},rolls:{critical:1,confirmation:1,block:1,ignite:1}};
test('skill conversion claims its share before equipment; gain-as-extra retains its original and chained types',()=>{
 const m=new ModifierStore(),hooks=rangerHooks({modifiers:m,random:()=>.9});
 m.replace('gear',[{stat:'damageConversion',kind:'conversion',from:'physical',to:'cold',value:1},
  {stat:'damageConversion',kind:'conversion',from:'cold',to:'fire',value:.5},
  {stat:'damageConversion',kind:'gainAsExtra',from:'physical',to:'chaos',value:.2}]);
 const shot={...packet,skill:{...packet.skill,conversion:[{from:'physical',to:'lightning',fraction:.7,kind:'convert',priority:'skill'}]}};
 const foe={...target,defence:{resistances:{lightning:.5,cold:.5,fire:0,chaos:0}}};
 near(foe.life-hooks.onImpact(foe,shot,0,player).life,35+7.5+15+20);
 m.remove('gear');near(foe.life-hooks.onImpact(foe,shot,1,player).life,65);
});
test('attribute-derived bonuses can be suppressed separately from the actual attribute and level requirements',()=>{
 const m=new ModifierStore(),c=new Character('Ranger',1,m);
 m.replace('item',[{...flat('strength',1),fromStat:'dexterity',per:2},flat('strengthNoInherentBonus',1),flat('ignoreAttributeRequirements',1)]);
 const s=c.snapshot();assert.equal(s.strength,30);assert.equal(s.maximumLife,50);
 const p=applyLoadout(player,newTownServices({starter:false}),{level:1,characterClass:'Ranger'},m);
 assert.equal(p.strength,30);assert.equal(p.ignoreAttributeRequirements,true);
 const item={baseId:[...equipmentBases.values()].find(b=>b.requirements?.strength>20&&b.requirements.level>1).id};
 assert.deepEqual(missingRequirements(item,p,1),['等級 '+equipmentRequirements(item).level]);
 m.remove('item');assert.equal(c.snapshot().maximumLife,57);
});
test('three resource pools retain full-resource leech, consume elapsed time and recover on subsequent field ticks',()=>{
 const m=new ModifierStore(),h=rangerHooks({modifiers:m,random:()=>.8});
 const mods=[flat('energyShield',100)];
 for(const name of ['Life','Mana','EnergyShield'])mods.push(flat('leech'+name,.8),flat('retain'+name+'Leech',1),{stat:'leech'+name+'InstanceCap',kind:'override',value:.05});
 m.replace('item:overleech',mods);
 const p=applyLoadout(player,newTownServices({starter:false}),{level:1},m,{refill:true});
 h.onImpact(target,packet,0,p);
 for(const [key,max] of [['life','maximumLife'],['mana','maximumMana'],['energyShield','maximumEnergyShield']])near(p.activeLeech[key][0].remaining,p[max]*.05);
 let w=stepWorld({player:p,enemies:[],projectiles:[]},.05,h);
 for(const key of ['life','mana','energyShield'])w.player[key]-=5;
 const before={...w.player};w=stepWorld(w,.05,h);
 for(const [key,max] of [['life','maximumLife'],['mana','maximumMana'],['energyShield','maximumEnergyShield']])near(w.player[key]-before[key],before[max]*.001);
});
test('Divine Shield counts post-shift physical prevention from armour, suppression, taken multipliers and block',()=>{
 const h=mitigateHit({source:'spell',damage:{physical:200},defender:{takenAs:[{from:'physical',to:'fire',fraction:.5}],armour:500,
  hitTakenMultipliers:[.8],spellBlock:.75,blockedDamageFraction:.65,suppressionChance:1},suppressRoll:0,blockRoll:0});
 near(h.damage.physical,13);near(h.physicalPrevented,87);
});

test('the town equip command and the field agree on derived attributes, bypass and the level gate',async()=>{
 const {changeEquipment}=await import('./inventory-commands.mjs');
 const {GemInventory}=await import('./gem-inventory.mjs');
 const m=new ModifierStore(),inventory=new GemInventory(),town=newTownServices({starter:false});
 const coat={id:'coat',baseId:'BodyStr2',slot:'body',name:'護甲',socketGroups:[]};
 town.gear.push(coat);
 const equip=level=>{
  const progression={level,characterClass:'Ranger'};
  const state={zone:'town',progression,player:applyLoadout(player,town,progression,m)};
  const decision=changeEquipment(state,town,inventory,coat,'body',m);
  return decision.town?applyLoadout(player,decision.town,progression,m).activeEquipment.body:null;
 };
 assert.equal(equip(10),null);
 m.replace('conversion',[{...flat('strength',1),fromStat:'dexterity'}]);assert.equal(equip(10),'coat');
 m.remove('conversion');assert.equal(equip(10),null);
 m.replace('bypass',[flat('ignoreAttributeRequirements',1)]);assert.equal(equip(10),'coat');assert.equal(equip(1),null);
});
