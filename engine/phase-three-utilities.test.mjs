import test from 'node:test';
import assert from 'node:assert/strict';
import {gemById} from './projectile-catalog.mjs';
import {rangerHooks} from './ranger.mjs';
import {stepWorld} from './game-loop.mjs';
import {ModifierStore} from './modifiers.mjs';
import {applyReservationSources} from './reservation.mjs';

const p={id:'player',x:0,y:0,life:100,maximumLife:100,mana:100,maximumMana:100,accuracy:1000,attackRange:10};
const target={id:'target',x:1,y:0,speed:0,evasion:0,life:1000,maximumLife:1000};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b);
const geometry=(state,mods)=>stepWorld(state,.02,{modifiers:mods});
function harness(){
 const mods=new ModifierStore(),inventory={current:()=>null};
 const hooks=rangerHooks({modifiers:mods,inventory,supports:[],random:()=>.9});
 const cast=(id,player,foe,enemies,time=0)=>hooks.onFire(player,foe,time,enemies,undefined,{manual:true,linked:{active:typeof id==='string'?gemById.get(id):id,supports:[]}});
 const attack=(player,foe,time=0)=>foe.life-hooks.onImpact(foe,{attacker:p,rolls:{critical:1,confirmation:1,block:1,ignite:1},
  skill:{id:'bow',source:'attack',context:{tags:['attack']},baseDamage:{physical:100},active:{}}},time,player).life;
 return {mods,hooks,cast,attack};
}
test('F: a socket-command aura reserves 25, affects only its radius, preserves earlier reservations on failure, and cancels',()=>{
 const {mods,cast,attack}=harness(),foes=[target,{...target,id:'far',x:6}];
 const active=cast('pressure-aura',p,p,foes).player;
 assert.equal(active.reservedMana,25);assert.equal(active.mana,75);
 mods.replace('equipment:aura',[{stat:'auraEffect',kind:'increased',value:.5}]);
 const state=geometry({player:active,enemies:foes,projectiles:[]},mods);
 near(attack(active,state.enemies[0]),115);near(attack(active,state.enemies[1]),100);
 const fail={...gemById.get('pressure-aura'),id:'other',aura:{...active.activeAuras[0],reservation:.9,id:'other'}};
 assert.equal(cast(fail,active,p,foes),null);assert.equal(active.reservedMana,25);
 mods.replace('gear:reserve',[{stat:'manaReservationFlat',kind:'flat',value:90}]);
 assert.equal(applyReservationSources(active,mods).reservedMana,25);
 const reduced=applyReservationSources({...active,maximumMana:18},mods);assert.equal(reduced.reservedMana,18);assert.equal(reduced.mana,0);
 mods.remove('gear:reserve');
 const expensive={...gemById.get('frenzy'),cost:76};
 assert.equal(cast(expensive,active,foes[0],foes),null);
 const cheap=cast({...expensive,cost:5},active,foes[0],foes);
 assert.equal(cheap.player.mana,70);
 const off=cast('pressure-aura',cheap.player,p,foes,1).player;
 assert.equal(off.reservedMana,0);
 const recovered=stepWorld({...state,player:off,time:1},.05,{modifiers:mods,manaRegen:1000});
 assert.equal(recovered.player.mana,100);near(attack(off,recovered.enemies[0]),100);
});
test('hexes and marks share a target limit and a caster can mark only one enemy at once',()=>{
 const {mods,cast,attack}=harness(),foes=[{...target,speed:5},{...target,id:'next',x:2}];
 let player=cast('drag-hex',{...p,id:'unique-ranger'},foes[0],foes).player;
 const distance=e=>e.x-geometry({player,enemies:[e],projectiles:[]},mods).enemies[0].x;
 near(distance(foes[0]),.07);
 player=cast('hunter-mark',player,foes[0],foes,1).player;
 near(distance(foes[0]),.1);near(attack(player,foes[0],2),120);
 mods.replace('extra curse',[{stat:'curseLimit',kind:'flat',value:1},{stat:'hexEffect',kind:'increased',value:.5}]);
 player=cast('drag-hex',player,foes[0],foes,2).player;
 near(distance(foes[0]),.055);near(attack(player,foes[0],2),120);
 player=cast('hunter-mark',player,foes[1],foes,3).player;
 near(attack(player,foes[0],3),100);near(attack(player,foes[1],3),120);
});
test('warcry power establishes a cooldown and exactly two eligible exerted melee attacks; bow use preserves them',()=>{
 const {cast,hooks,mods}=harness(),foes=[{...target,rarity:'rare'}];
 const linked={active:gemById.get('striking-cry'),supports:[]};
 let world=stepWorld({player:p,enemies:foes,projectiles:[]},.02,{...hooks,buttonAttack:{pressed:true,linked}});
 assert.equal(world.player.exertions,2);assert.equal(world.skillCooldowns['striking-cry'],8);
 world=stepWorld(world,.02,{...hooks,buttonAttack:{pressed:true,linked}});
 assert.equal(world.player.mana,92);assert.equal(world.player.exertions,2);
 const ranged=cast('frenzy',world.player,foes[0],foes,.1);
 assert.equal(ranged.player.exertions,2);
 const melee={...gemById.get('frenzy'),id:'strike',tags:['attack','melee'],melee:true};
 let player=ranged.player;const amounts=[];
 for(let i=0;i<3;i++){
  const next=cast(melee,player,foes[0],foes,1+i);
  player=next.player;const shot=next.projectile;
  amounts.push(foes[0].life-hooks.onImpact(foes[0],shot,1+i,player).life);
  // Reset the independent Frenzy on-hit source so only exertion affects the comparison.
  hooks.charges.consume('frenzy',1+i,1);
 }
 near(amounts[0],amounts[2]*1.5);near(amounts[1],amounts[0]);assert.equal(player.exertions,0);
});

test('the curse mastery Hinders until its hex expires and yields to a stronger Hinder',async()=>{
 const {parsePassiveLine}=await import('./passive-effects.mjs'),{applyStatus}=await import('./status-effects.mjs');
 const {mods,cast}=harness(),foes=[{...target,speed:5,x:3}];
 mods.replace('mastery:34663',parsePassiveLine('Enemies you Curse are Hindered, with 15% reduced Movement Speed')[0]);
 const player=cast('drag-hex',p,foes[0],foes).player;
 const move=(e,time)=>e.x-stepWorld({time,player,enemies:[e],projectiles:[]},.02,{modifiers:mods}).enemies[0].x;
 near(move(foes[0],1),.055);near(move(applyStatus(foes[0],'hinder','field',0,2),1),.04);near(move(foes[0],7),.1);
});
