import test from 'node:test';
import assert from 'node:assert/strict';
import {ModifierStore} from './modifiers.mjs';
import {rangerHooks} from './ranger.mjs';
import {gemById} from './projectile-catalog.mjs';
import {stepWorld} from './game-loop.mjs';
import {gameRandom} from './random.mjs';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} ≠ ${expected}`);
const player={id:'player',x:0,y:0,accuracy:1000,attackRange:15,life:100,maximumLife:100,mana:100,maximumMana:100};
const target={id:'target',x:2,y:0,radius:.4,life:10000,maximumLife:10000,ailmentThreshold:100,speed:0,evasion:0};
function build(alternate,defender={}){
 const rng=gameRandom(1437),modifiers=new ModifierStore();
 modifiers.replace('equipment:bow',[
  ...['physical','fire','cold','lightning'].map(type=>({stat:type+'Damage',kind:'flat',value:100})),
  ...['criticalChance','bleedChance','poisonChance'].map(stat=>({stat,kind:'override',value:1}))]);
 if(alternate)modifiers.replace('passive:secrets-of-suffering',[{stat:'secretsOfSuffering',kind:'flat',value:1}]);
 const hooks=rangerHooks({modifiers,random:rng.combat,active:gemById.get('frenzy'),supports:[]});
 let world={player:{...player},time:0,progression:{level:1},projectiles:[],enemies:[{...target,...defender}]};
 const tick=()=>world=stepWorld(world,.02,hooks);
 for(let i=0;i<30;i++){
  tick();
  if(world.events.some(e=>e.type==='onHit'||e.type==='onBlock'))return {world,modifiers,hooks,tick};
 }
 assert.fail('Projectile never reached target');
}
test('ordinary elemental and damaging ailments arise from a seeded Frenzy hit and damage the enemy on the next tick',()=>{
 const {world,tick}=build(false),hit=world.events.find(e=>e.type==='onHit');
 const applied=world.events.filter(e=>e.type==='onAilment');
 assert.deepEqual(applied.map(e=>e.ailment),['bleed','poison','ignite','chill','freeze','shock']);
 for(const e of applied){
  assert.equal(e.parentId,hit.id);assert.equal(e.rootId,hit.rootId);
  assert.equal(e.actor,'player');assert.equal(e.skill,'frenzy');assert.equal(e.target,'target');
  assert.ok(e.effect>0);
 }
 const [, , ,chill,freeze,shock]=applied;
 near(chill.effect,.3);near(freeze.duration,6);near(shock.effect,.5);
 const dot=applied.slice(0,3).reduce((sum,e)=>sum+e.effect,0);
 near(world.enemies[0].life-tick().enemies[0].life,dot*1.5*.02);
 assert.deepEqual(build(false).world.events,world.events);
});
test('Secrets of Suffering uses the same skill and source store, changes the three elemental ailments and expires independently',()=>{
 const {world,hooks,modifiers}=build(true);
 const effects=world.events.filter(e=>e.type==='onAilment');
 assert.deepEqual(effects.map(e=>e.ailment),['bleed','poison','scorch','brittle','sap']);
 const [scorch,brittle,sap]=effects.slice(2);
 near(scorch.effect,.3);near(brittle.effect,.06);near(sap.effect,.2);
 assert.ok(effects.slice(2).every(e=>e.duration===4));
 const foe=world.enemies[0],p=world.player;
 modifiers.remove('passive:secrets-of-suffering');
 const fire=hooks.onFire(p,foe,1).projectile;
 const impact=(enemy,time)=>hooks.onImpact(enemy,fire,time,{...p});
 const before=impact(foe,1),after=impact(foe,6);
 assert.ok(before.life<after.life);
 assert.ok(before.elementalAilments.some(e=>e.type==='shock'));
 assert.ok(after.elementalAilments.every(e=>!['scorch','brittle','sap'].includes(e.type)));
});
test('full avoidance, immunity and subthreshold damage suppress real non-damaging ailments',()=>{
 for(const defender of [{ailmentAvoidance:{chill:1,freeze:1,shock:1}},{ailmentImmunity:['chill','freeze','shock']},{ailmentThreshold:1e14}]){
  const {world}=build(false,defender);
  assert.deepEqual(world.events.filter(e=>e.type==='onAilment').map(e=>e.ailment),['bleed','poison','ignite']);
 }
});
