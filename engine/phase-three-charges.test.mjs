import test from 'node:test';
import assert from 'node:assert/strict';
import {rangerHooks} from './ranger.mjs';
import {stepWorld} from './game-loop.mjs';
import {ModifierStore} from './modifiers.mjs';
import {basicBowAttack} from './starter-data.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b);
const flat=(stat,value)=>({stat,value,kind:'flat'});
const player={x:0,y:0,accuracy:1000,life:100,maximumLife:100,mana:100,maximumMana:100};
const target={id:'target',x:1,y:0,life:1000,maximumLife:1000,evasion:0};
const packet={skill:{id:'charge-hit',source:'attack',baseDamage:{physical:100},context:{tags:['attack']},active:{}},attacker:player,rolls:{critical:1,confirmation:1,block:1,ignite:1}};
test('A: equipped charge limits, per-charge and full-charge bonuses alter actual shots, payment and expiration',()=>{
 const modifiers=new ModifierStore();
 modifiers.replace('equipment:build',[flat('frenzyMaximum',2),flat('frenzyMinimum',1),flat('frenzyGainAmount',1),
  {...flat('chargeHit',1),charge:'frenzy'},{...flat('frenzyPerCharge',.10),bonusStat:'attackSpeed'},
  {...flat('frenzyAtMaximum',.5),bonusStat:'damage',bonusKind:'more'}]);
 const hooks=rangerHooks({modifiers,active:{...basicBowAttack,spendCharge:{type:'frenzy',amount:1}},supports:[],random:()=>.8});
 const damage=time=>target.life-hooks.onImpact(target,packet,time,player).life;
 hooks.updateCharges(0);
 near(damage(0),104);near(damage(1),112);assert.equal(hooks.charges.snapshot(1).frenzy,5);
 const rate=modifiers.calculate(1,'attackSpeed');near(rate,1.7);near(damage(2),180);
 const cast=hooks.onFire(player,target,3);assert.ok(cast);assert.equal(hooks.charges.snapshot(3).frenzy,4);
 assert.ok(hooks.combatEvents.frame.some(e=>e.type==='onChargeLoss'&&e.reason==='consume'));
 modifiers.remove('equipment:build');hooks.updateCharges(4);
 assert.equal(hooks.charges.snapshot(4).frenzy,3);near(modifiers.calculate(1,'attackSpeed'),1.12);
 near(damage(12),100);near(modifiers.calculate(1,'attackSpeed'),1);
 assert.equal(hooks.onFire(player,target,13),null);
});
test('replaced endurance effect, retention, cost floor and power critical rate resolve at combat time',()=>{
 const mods=new ModifierStore(),h=rangerHooks({modifiers:mods,supports:[],active:basicBowAttack,random:()=>.7});
 mods.replace('equipment:ward',[flat('enduranceMaximum',2),flat('enduranceMinimum',1),flat('enduranceRetain',1),flat('powerMaximum',2)]);
 h.charges.gain('endurance',0,8);h.charges.gain('power',0,5);
 const e={...target,x:.1,accuracy:1000,attack:{source:'attack',attacksPerSecond:1,baseDamage:{fire:100}}};
 const hit=time=>stepWorld({player,enemies:[e],projectiles:[],time},.02,{...h,enemyModifiers:new ModifierStore(),random:()=>.9});
 near(hit(1).player.life,20);
 const base=h.onFire(player,target,1).projectile.skill.baseCriticalChance;
 near(h.onFire(player,target,1).projectile.skill.criticalChance,base*3.5);
 mods.replace('alternative',[flat('enduranceReplaceEffect',1)]);
 near(hit(11).player.life,0);assert.equal(h.charges.snapshot(11).endurance,5);
 assert.equal(h.charges.consume('endurance',11,5),false);assert.equal(h.charges.consume('endurance',11,4),true);
});

import {gemById} from './projectile-catalog.mjs';
test('equipped charge-spending support recovers 3 per consumed charge, never on expiry or a failed payment',()=>{
 const modifiers=new ModifierStore(),h=rangerHooks({modifiers,active:basicBowAttack,supports:[gemById.get('field-charge-spend')],random:()=>.8});
 h.charges.gain('frenzy',0,2);
 const damaged={...player,life:50};
 const shot=h.onFire(damaged,target,1);assert.equal(shot.player.life,53);
 assert.equal(h.charges.snapshot(1).frenzy,1);
 h.charges.snapshot(12);
 assert.equal(h.onFire(shot.player,target,12),null);assert.equal(shot.player.life,53);
});
