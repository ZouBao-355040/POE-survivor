import test from 'node:test';
import assert from 'node:assert/strict';
import {rangerHooks} from './ranger.mjs';
import {gemById} from './projectile-catalog.mjs';
import {ModifierStore} from './modifiers.mjs';
import {stepWorld} from './game-loop.mjs';
import {CombatEvents} from './events.mjs';

const player={id:'player',x:0,y:0,attackRange:12,accuracy:200,life:50,maximumLife:100,mana:100,maximumMana:100};
const enemy={id:'target',x:2,y:0,speed:0,radius:.4,life:1,maximumLife:100,evasion:0,experienceReward:5};

function fireAt(target,{skill='frenzy',random=()=>0,modifiers=new ModifierStore(),combatEvents=new CombatEvents(),shooter=player}={}){
 const hooks=rangerHooks({modifiers,combatEvents,active:gemById.get(skill),supports:[],random});
 const state={player:{...shooter},enemies:[target],time:0,projectiles:[],progression:{level:1}};
 let world=state;const events=[];
 for(let i=0;i<12;i++){
  world=stepWorld(world,.02,hooks);
  events.push(...world.events.filter(e=>Number.isInteger(e.id)));
 }
 return {world,events,hooks,modifiers,combatEvents};
}

test('a real Frenzy cast crits and kills once, gains a charge, recovers on hit and changes cast rate',()=>{
 const {world,events,hooks,modifiers}=fireAt(enemy,{shooter:{...player,combatRecovery:{life:{attackHit:3,killFlat:2,killFraction:0}}}});
 const types=events.map(e=>e.type),find=t=>events.find(e=>e.type===t);
 for(const t of ['onSkillUse','onHit','onChargeGain','onCrit','onKill','onDamageTaken','onResourceChange'])assert.ok(types.includes(t),t);
 assert.equal(types.filter(t=>t==='onKill').length,1);
 assert.equal(find('onHit').rootId,find('onSkillUse').id);
 assert.equal(find('onKill').rootId,find('onHit').rootId);
 assert.equal(find('onChargeGain').parentId,find('onHit').id);
 assert.equal(find('onHit').skill,'frenzy');
 assert.equal(world.player.life,55);
 assert.equal(modifiers.calculate(1,'attackSpeed'),1.04);
 const faster=hooks.onFire(world.player,enemy,1);
 const expired=hooks.onFire(world.player,enemy,11);
 assert.ok(faster.cooldown<expired.cooldown);
 assert.equal(modifiers.calculate(1,'attackSpeed'),1);
 assert.ok(hooks.combatEvents.frame.some(e=>e.type==='onChargeLoss'));
});

test('a blocked arrow cannot gain a charge, leech or produce a critical trigger',()=>{
 const {events,world,hooks}=fireAt({...enemy,defence:{attackBlock:.75}});
 assert.ok(events.some(e=>e.type==='onBlock'&&e.actor==='target'));
 assert.ok(events.some(e=>e.type==='onAttackAttempt'));
 assert.ok(events.every(e=>!['onHit','onCrit','onKill','onChargeGain'].includes(e.type)));
 assert.equal(hooks.charges.snapshot(1).frenzy,0);assert.equal(world.enemies[0].life,1);
});

import {advancePlayableField,refreshPlayerEquipment} from './playable-field.mjs';
import {gameRandom} from './random.mjs';
import {beginExploration} from './campaign.mjs';
import {coastCameraTarget,coastTier} from './coast-layout.mjs';
import {newTownServices} from './town-services.mjs';
import {GemInventory} from './gem-inventory.mjs';
import {shortcutStore} from './combat-controls.mjs';

test('a sleeping offscreen unique wakes with remaining poison, dies and drops exactly once through the playable tick',()=>{
 const rng=gameRandom(32),inventory=new GemInventory(),modifiers=new ModifierStore(),enemyModifiers=new ModifierStore();
 const townItems=newTownServices({starter:true,canonical:true,individualSockets:true});
 const hooks=rangerHooks({random:rng.combat,modifiers,inventory}),shortcuts=shortcutStore({getItem:()=>null});
 const setup={hooks,modifiers,inventory,townItems,rng,enemyModifiers,shortcuts};
 let state=refreshPlayerEquipment({zone:'town',kills:0,gold:0,progression:{level:1},player:{...player}},townItems,inventory,modifiers);
 state=beginExploration(state,undefined,{random:rng.area});
 state.encounter={...state.encounter,packs:[]};
 const sleeper={...enemy,id:'unique',rarity:'unique',x:37,y:0,life:1,goldReward:7,
  dots:[{key:'poison',type:'chaos',rate:20,start:0,end:1}]};
 state.enemies=[sleeper];
 const tick=()=>{({state}=advancePlayableField(state,{direction:{x:0,y:0},slot:null},setup));};
 for(let i=0;i<100;i++)tick();
 assert.equal(state.encounter.sleeping[0].life,1);assert.equal(state.kills,0);
 assert.equal(state.encounter.sleeping[0].dots[0].end,1);
 const at={...state.player,x:10,y:0};
 // A player at x=10 has x=37 in the combat rectangle outside the drawing rectangle.
 state={...state,player:at,encounter:{...state.encounter,camera:coastCameraTarget(at)}};
 assert.equal(coastTier(sleeper,at,state.encounter.camera),'active');
 tick();assert.ok(Math.abs(state.enemies[0].life-.6)<1e-9);
 assert.ok(Math.abs(state.enemies[0].dots[0].end-3)<1e-9);
 tick();tick();
 assert.equal(state.kills,1);assert.equal(state.events.filter(e=>e.type==='onKill').length,1);
 assert.equal(state.events.find(e=>e.type==='onKill').kind,'dot');
 assert.deepEqual(state.rewardedKills,['unique']);
 const gold=state.gold,drops=state.fieldDrops;
 assert.ok(gold>7);assert.ok(drops.some(d=>d.kind==='gear'));
 assert.ok(drops.every(d=>d.x===37&&d.y===0));
 tick();assert.equal(state.kills,1);assert.equal(state.gold,gold);assert.deepEqual(state.fieldDrops,drops);
});

test('movement combines an active Quicksilver and Swiftness, then expires each source',()=>{
 const modifiers=new ModifierStore(),hooks=rangerHooks({modifiers});
 const runner={...player,speed:4,flaskLoadout:{flask3:'FlaskUtility6'}};
 let world={player:runner,enemies:[],projectiles:[],time:0,flasks:{flask3:{charges:0,remaining:.04}}};
 hooks.momentum.use(0);hooks.momentum.use(0);hooks.momentum.use(0);
 const tick=()=>{world=stepWorld(world,.02,{...hooks,direction:{x:1,y:0}});};
 tick();assert.ok(Math.abs(world.player.x-.148)<1e-9);
 tick();tick();assert.ok(Math.abs(world.player.x-(.148*2+.116))<1e-9);
 assert.deepEqual(modifiers.matching('movementSpeed').map(m=>m.source),['buff:momentum']);
 world={...world,time:2};tick();assert.equal(modifiers.calculate(1,'movementSpeed'),1);
});

test('accuracy to speed and evasion to crit read the equipped character at real cast time',()=>{
 const inventory=new GemInventory(),mods=new ModifierStore();
 const town=newTownServices({starter:true,canonical:true,individualSockets:true});
 const state=refreshPlayerEquipment({zone:'town',player:{...player},progression:{level:30}},town,inventory,mods);
 const hooks=rangerHooks({modifiers:mods,supports:[],random:()=>.25});
 const before=hooks.onFire(state.player,enemy,0);
 mods.replace('equipment:derived',[
  {stat:'attackSpeed',kind:'increased',fromStat:'accuracy',per:100,value:.1},
  {stat:'criticalChance',kind:'flat',fromStat:'evasion',per:10,value:.01}]);
 const after=hooks.onFire(state.player,enemy,1);
 const inc=.1*Math.floor(state.player.accuracy/100);
 assert.ok(Math.abs(after.cooldown-before.cooldown/(1+inc))<1e-9);
 assert.ok(Math.abs(after.projectile.skill.criticalChance-before.projectile.skill.criticalChance-
  .01*Math.floor(state.player.evasion/10))<1e-9);
 mods.remove('equipment:derived');assert.equal(hooks.onFire(state.player,enemy,2).cooldown,before.cooldown);
});
