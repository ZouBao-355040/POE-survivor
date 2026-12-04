import test from 'node:test';
import assert from 'node:assert/strict';
import {ModifierStore} from './modifiers.mjs';
import {rangerHooks} from './ranger.mjs';
import {stepWorld} from './game-loop.mjs';
import {hitChance} from './core.mjs';
import {applyStatus} from './status-effects.mjs';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,actual+' ≠ '+expected);
const player={id:'player',x:0,y:0,speed:4,accuracy:80,evasion:500,life:300,maximumLife:300,mana:50,maximumMana:100};
const target={id:'target',x:.1,y:0,speed:0,accuracy:80,evasion:500,life:1000,maximumLife:1000};
const rolls={critical:1,confirmation:1,block:1,ignite:1};
const packet=(source,type)=>({skill:{id:type,source,baseDamage:{[type]:100},active:{tags:[source]},context:{tags:[source]}},rolls,attacker:player});
const setup=()=>rangerHooks({modifiers:new ModifierStore(),supports:[],random:()=>.8});

test('Thundercloud blind changes attacker accuracy and defender evasion for real hits until contact expires',()=>{
 const hooks=setup(),enemies=[{...target,attack:{id:'claw',source:'attack',attacksPerSecond:1,baseDamage:{physical:10}}}];
 hooks.onPulse({x:0,y:0,thunder:true,radius:2,stages:0,skill:{id:'stormbind',active:{}}},{player,time:1,enemies});
 const blinded=enemies[0];
 const defend=time=>stepWorld({time,player,enemies:[blinded],projectiles:[]},.02,{enemyModifiers:new ModifierStore(),random:()=>.8}).player.entropy;
 near(defend(1),100*hitChance(64,500));near(defend(1.4),100*hitChance(80,500));
 near(hooks.onImpact(blinded,packet('attack','physical'),1,player).entropy,100*hitChance(80,400));
 near(hooks.onImpact(blinded,packet('attack','physical'),1.4,player).entropy,100*hitChance(80,500));
});

test('strongest exposure of one element modifies actual spell hits, falls back to the weaker source and expires',()=>{
 const h=setup();
 let e=applyStatus(target,'exposure','cold skill',0,10,{element:'cold',exposure:.1});
 e=applyStatus(e,'exposure','cold mastery',1,2,{element:'cold',exposure:.18});
 e=applyStatus(e,'exposure','fire skill',1,4,{element:'fire',exposure:.15});
 const damage=(time,type)=>target.life-h.onImpact(e,packet('spell',type),time,player).life;
 near(damage(2,'cold'),118);near(damage(2,'fire'),115);near(damage(3,'cold'),110);near(damage(10,'cold'),100);
});

const trigger=(event,status,options={})=>({id:status+event,stat:'status'+event,kind:'flat',value:1,status,...options});
test('landed kill grants strongest Onslaught and Arcane Surge, timed movement, casting and mana return to base',()=>{
 const h=setup(),mods=h.modifiers;
 mods.replace('item:ring',[trigger('Kill','onslaught',{duration:2,effect:2}),trigger('Kill','arcaneSurge')]);
 mods.replace('talent:onslaught',[trigger('Kill','onslaught',{duration:4})]);
 let w={player:{...player,mana:0},enemies:[{...target,life:0}],projectiles:[],time:0};
 w=stepWorld(w,.02,h);
 const run=time=>stepWorld({...w,time,enemies:[]},.05,{...h,manaRegen:10,direction:{x:1,y:0}});
 const check=(time,x,cast,regen)=>{
  const s=run(time);near(s.player.x,x);near(s.player.mana,regen);near(mods.calculate(1,'castSpeed'),cast);
 };
 check(1,.28,1.6,.65);check(3,.24,1.4,.65);check(5,.2,1,.5);
});
test('landed attack applies maim, hinder and Intimidate; spells bypass attack damage taken',()=>{
 const h=setup(),mods=h.modifiers;
 mods.replace('gear:control',['maim','hinder','intimidate'].map(s=>trigger('Hit',s,{target:'enemy',duration:2})));
 const e=h.onImpact({...target,evasion:0},packet('attack','physical'),0,player);
 const clean=setup(),take=(time,source)=>e.life-clean.onImpact(e,packet(source,'physical'),time,player).life;
 near(take(1,'attack'),110);near(take(1,'spell'),100);near(take(2,'attack'),100);
 const move=time=>stepWorld({player,enemies:[{...e,x:5,speed:5}],projectiles:[],time},.02).enemies[0].x;
 near(move(1),4.96);near(move(2),4.9);
});
test('direct melee hit builds Rage, and a rare melee kill grants independently expiring Fortification',()=>{
 const h=setup(),mods=h.modifiers;
 mods.replace('mastery',[trigger('Hit','rage',{stacks:3,tags:['melee']}),trigger('Kill','fortification',{stacks:20,duration:6,tags:['melee'],conditions:{rareOrUnique:true}})]);
 const p={...player},strike=packet('attack','physical');strike.skill.context.tags.push('melee');
 h.onImpact({...target,evasion:0},strike,0,p);
 const foe={...target,id:'warlord',life:0,rarity:'rare',lastHitTags:['attack','melee']};
 let w=stepWorld({player:p,enemies:[foe],projectiles:[],time:0},.02,h);
 near(1000-h.onImpact({...target,evasion:0},strike,.1,w.player).life,103);
 const incoming={...target,evasion:0,accuracy:10000,attack:{source:'attack',attacksPerSecond:1,baseDamage:{physical:100}}};
 const defend=time=>stepWorld({...w,time,player:{...w.player,evasion:0},enemies:[incoming]},.02,{...h,enemyModifiers:new ModifierStore(),random:()=>.8}).player.life;
 near(defend(1),220);near(defend(7),200);
});

import {gemById} from './projectile-catalog.mjs';
test('a low-life Striking Cry grants Adrenaline once; hits, movement and physical mitigation return to baseline after two seconds',()=>{
 const mods=new ModifierStore(),cry=rangerHooks({modifiers:mods,supports:[],active:gemById.get('striking-cry')});
 const wounded={...player,life:100,evasion:0},foe={...target,evasion:0};
 const first=cry.onFire(wounded,foe,1,[foe]).player;
 const second=cry.onFire(first,foe,2,[foe]).player;
 assert.equal(second.statusEffects[0].expires,3);
 const atk=time=>foe.life-cry.onImpact(foe,packet('attack','physical'),time,second).life;
 near(atk(2),200);near(atk(3),100);
 const hit=time=>stepWorld({time,player:second,enemies:[{...foe,x:.01,accuracy:1000,attack:{source:'attack',attacksPerSecond:1,baseDamage:{physical:50}}}],projectiles:[]},.02,{...cry,onFire:undefined,enemyModifiers:new ModifierStore(),random:()=>.8,direction:{x:1,y:0}});
 near(hit(2).player.life,55);near(hit(2).player.x,.1);near(hit(3).player.life,50);near(hit(3).player.x,.08);
});
test('phasing from a kill permits crossing an enemy body; expiry restores body collision, and terrain still blocks',()=>{
 const h=setup();h.modifiers.replace('passive:phase',[trigger('Kill','phasing',{duration:4})]);
 let w=stepWorld({zone:'practice',player,enemies:[{...target,life:0}],projectiles:[]},.02,h);
 const move=(runner,time)=>stepWorld({zone:'practice',time,player:runner,enemies:[{...target,x:.55,radius:.3}],projectiles:[]},.05,{...h,onFire:undefined,direction:{x:1,y:0}});
 near(move(w.player,1).player.x,.2);near(move(w.player,5).player.x,.05);
 const edge=move({...w.player,x:24.39,speed:100},1);assert.ok(edge.player.x<24.6);
});

test('two melee Rage sources add on one hit and share a single gain cooldown',()=>{
 const h=setup(),p={...player},foe={...target,evasion:0},strike=packet('attack','physical');strike.skill.context.tags.push('melee');
 for(const n of [1,2])h.modifiers.replace('melee:'+n,[trigger('Hit','rage',{stacks:n,tags:['melee']})]);
 for(const [time,count] of [[0,3],[.1,3],[.5,6]]){h.onImpact(foe,strike,time,p);assert.equal(p.rage,count);}
});
