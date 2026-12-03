import assert from 'node:assert/strict';
import test from 'node:test';
import {applyLoadout} from './player-loadout.mjs';
import {newTownServices} from './town-services.mjs';
import {stepWorld} from './game-loop.mjs';
import {rangerHooks} from './ranger.mjs';
import {ModifierStore} from './modifiers.mjs';
import {CombatEvents} from './events.mjs';
import {gemById} from './projectile-catalog.mjs';
import {beginExploration} from './campaign.mjs';
import {tracePath,allocate} from './passive-tree.mjs';
import {actOne} from './act-one.mjs';
import {gameRandom} from './random.mjs';

const near=(v,w)=>assert.ok(Math.abs(v-w)<1e-8,`${v} ≠ ${w}`);
const player={x:0,y:0,id:'player',attackRange:10,accuracy:500,life:50,maximumLife:100,mana:50,maximumMana:100};
const target={id:'enemy',x:1,y:0,evasion:0,life:20,maximumLife:20,radius:.4,speed:0};
const flat=(stat,value)=>({stat,kind:'flat',value});

test('incoming conversion precedes resistance, shield, Mind over Matter and four seconds of sourced recoup',()=>{
 const modifiers=new ModifierStore(),enemyModifiers=new ModifierStore(),combatEvents=new CombatEvents();
 const town=newTownServices({starter:false}),progression={characterClass:'Ranger',level:10,talents:[34098]};
 modifiers.replace('equipment:ward',[{stat:'damageTakenAs',kind:'conversion',from:'physical',to:'fire',value:.5,tags:['attack']},
  flat('res:fire',.75),flat('energyShield',5),flat('recoupLife',.24),flat('recoupMana',.1)]);
 const load=()=>applyLoadout(player,town,progression,modifiers,{refill:true});
 const p=load(),foe={...target,x:.1,accuracy:1000,attack:{source:'attack',attacksPerSecond:1,baseDamage:{physical:40}}};
 const tick=(world)=>stepWorld(world,.05,{modifiers,enemyModifiers,combatEvents,random:()=>.8});
 const strike=()=>tick({player:{...p,evasion:0},enemies:[foe],projectiles:[]});
 const hit=strike();near(hit.events.find(e=>e.type==='onDamageTaken').damage,25);
 near(hit.player.energyShield,0);near(p.mana-hit.player.mana,8);near(p.life-hit.player.life,12);
 let settled={...hit,enemies:[]};for(let i=0;i<80;i++)settled=tick(settled);
 near(settled.player.life-hit.player.life,6);near(settled.player.mana-hit.player.mana,2.5);
 modifiers.remove('equipment:ward');
 assert.deepEqual(load().combatRecovery,{});near(load().maximumEnergyShield,0);
 near(strike().events.find(e=>e.type==='onDamageTaken').damage,40);
});
test('Frenzy converts an equipped attack, crits, ignites, kills, gains speed and leeches its resolved damage',()=>{
 const modifiers=new ModifierStore(),random=gameRandom(1437).combat;
 modifiers.replace('equipment:weapon',[flat('physicalDamage',30),{stat:'damageConversion',kind:'conversion',from:'physical',to:'fire',value:1}]);
 modifiers.replace('talents',[flat('leechLife',.2),{stat:'criticalChance',kind:'override',value:1}]);
 const hooks=rangerHooks({modifiers,active:gemById.get('frenzy'),supports:[],random});
 let world={player,enemies:[target],projectiles:[]},events=[];
 for(let i=0;i<20;i++){world=stepWorld(world,.02,hooks);events.push(...world.events);}
 const hit=events.find(e=>e.type==='onHit'),kill=events.find(e=>e.type==='onKill');
 const ignite=events.find(e=>e.ailment==='ignite');
 const base=hit.damage/1.5;
 near(ignite.effect,base*.9*1.5);assert.ok(base>=30);
 assert.equal(hit.id,ignite.parentId);assert.equal(kill.parentId,hit.id);
 assert.equal(events.filter(e=>e.type==='onKill').length,1);
 assert.equal(hooks.charges.snapshot(world.time).frenzy,1);near(modifiers.calculate(1,'attackSpeed'),1.04);
 near(world.player.life,player.life+2*(world.time-hit.time));
 const before=hooks.onFire(world.player,target,1).cooldown;
 const after=hooks.onFire(world.player,target,12).cooldown;near(before*1.04*1.05,after);
});
test('a deployed ballista emits its own hit and kill under the player cast and never grants direct attack recovery',()=>{
 const modifiers=new ModifierStore(),rng=gameRandom(27);
 modifiers.replace('equipment:bow',[flat('physicalDamage',100)]);
 const hooks=rangerHooks({modifiers,random:rng.combat,active:gemById.get('split-arrow'),supports:[gemById.get('ballista-totem')]});
 let world={player:{...player,combatRecovery:{life:{attackHit:10,killFlat:5,killFraction:0}}},enemies:[target],projectiles:[]};
 const seen=[];
 for(let i=0;i<90;i++){world=stepWorld(world,.02,hooks);seen.push(...world.events);}
 const hit=seen.find(e=>e.type==='onHit'),kill=seen.find(e=>e.type==='onKill');
 assert.equal(hit.actor,'totem');assert.equal(hit.owner,'player');assert.equal(kill.actor,'totem');
 assert.equal(kill.parentId,hit.id);assert.equal(kill.rootId,seen.find(e=>e.type==='onSkillUse').id);
 assert.equal(world.player.life,player.life);
});
test('area pack modifiers affect the generated non-coast map and expire when entering the next instance',()=>{
 const rng=gameRandom(1437),rules=actOne[1],town={player,progression:{level:1}};
 const changed=beginExploration(town,rules,{random:rng.area,extraPacks:2,increasedPackSize:.5});
 const plain=beginExploration(changed,rules,{random:rng.area});
 assert.equal(changed.encounter.packs.length,plain.encounter.packs.length+2);
 assert.equal(changed.encounter.packs[0].enemies.length,Math.floor(rules.packSize*1.5));
 assert.equal(plain.encounter.packs[0].enemies.length,rules.packSize);
});
test('chain impacts share a cast; Mirage Archer subscribes only to successful hits',()=>{
 const run=(blocked,supports)=>{
  const modifiers=new ModifierStore(),hooks=rangerHooks({active:gemById.get('frenzy'),modifiers,supports:supports.map(id=>gemById.get(id)),random:()=>.1});
  const mob={...target,life:1000,maximumLife:1000,defence:blocked?{attackBlock:.75}:{}};
  let world={player,enemies:[mob,{...mob,id:'next',x:2.4}],projectiles:[]};
  const seen=[];for(let i=0;i<20;i++){world=stepWorld(world,.02,hooks);seen.push(...world.events);}
  return {world,hits:seen.filter(e=>e.type==='onHit')};
 };
 const {world,hits}=run(false,['chain','mirage-archer']);
 assert.deepEqual(hits.map(e=>e.target),['enemy','next']);assert.equal(hits[0].rootId,hits[1].rootId);
 assert.equal(world.fields.filter(f=>f.deploy==='archer').length,1);
 assert.equal(run(true,['mirage-archer']).world.fields.length,0);
 assert.equal(run(false,[]).world.fields.length,0);
});
test('a lethal burn retains its inflicting cast after a different skill hits the same target',()=>{
 const modifiers=new ModifierStore();modifiers.replace('bow',[flat('fireDamage',10)]);
 const hooks=rangerHooks({active:gemById.get('frenzy'),modifiers,supports:[],random:()=>0});
 const enemy={...target,life:500,maximumLife:500};
 const fire=hooks.onFire(player,enemy,0).projectile;
 const burning=hooks.onImpact(enemy,fire,.1,{...player});
 const cause=burning.ignites[0].origin;
 const other=rangerHooks({modifiers:new ModifierStore(),combatEvents:hooks.combatEvents,active:gemById.get('split-arrow'),supports:[],random:()=>.7});
 const second=other.onFire(player,burning,.2).projectile;
 const tagged=other.onImpact(burning,second,.2,{...player});
 assert.notEqual(tagged.lastHitRoot,cause.rootId);
 const world=stepWorld({player,time:.2,enemies:[{...tagged,life:.01}],projectiles:[]},.02,{combatEvents:hooks.combatEvents});
 const kill=world.events.find(e=>e.type==='onKill');
 assert.equal(kill.kind,'dot');assert.equal(kill.rootId,cause.rootId);assert.equal(kill.skill,'frenzy');
});
test('the allocated Iron Will keystone applies the strength bonus to a real physical spell impact',()=>{
 const start={characterClass:'Ranger',level:80,passivePoints:79};
 const route=tracePath(start,50288);
 assert.equal(route.at(-1),50288);
 const previous=route.slice(1,-1).reduce((p,id)=>allocate(p,id),start);
 const after=allocate(previous,50288),town=newTownServices({starter:true});
 const cast=progression=>{
  const modifiers=new ModifierStore();
  const p=applyLoadout(player,town,progression,modifiers,{refill:true});
  const hooks=rangerHooks({active:gemById.get('ethereal-knives'),supports:[],modifiers,random:()=>.7});
  const foe={...target,life:10000,maximumLife:10000};
  const shot=hooks.onFire(p,foe,0).projectile;
  const impact=hooks.onImpact(foe,shot,.1,p);
  return {loss:foe.life-impact.life,strength:p.strength,increase:modifiers.breakdown(['damage','physicalDamage'],shot.skill.context).increased};
 };
 const off=cast(previous),on=cast(after);
 assert.ok(off.loss>0);near(on.increase-off.increase,Math.floor(on.strength/5)*.01);
 near(on.loss/off.loss,(1+on.increase)/(1+off.increase));
});
