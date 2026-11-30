import test from 'node:test';
import assert from 'node:assert/strict';
import {stepWorld} from './game-loop.mjs';
const player={x:0,y:0,speed:5,life:100,maximumLife:100,mana:50,maximumMana:50,attackRange:7};
const enemy=(id,x)=>({id,x,y:0,life:20,maximumLife:20,speed:0});
const base={player,enemies:[enemy('far',6),enemy('near',3),enemy('outside',9)],projectiles:[],time:0};
const fire=(p,aim,t,enemies,env,cast)=>({player:p,projectiles:[],skill:cast.linked?.active.id??'basic',cooldown:.5});
const step=(s,pressed,linked=null,opts={})=>stepWorld(s,.02,{onFire:fire,buttonAttack:{pressed,linked},...opts});
test('movement and proximity alone do not attack',()=>{
 const s=step(base,false,null,{direction:{x:1,y:0}});
 assert.ok(s.player.x>0);
 assert.deepEqual(s.events,[]);
});
test('a press aims at the nearest valid target automatically and respects basic cooldown',()=>{
 const s=step(base,true);
 assert.deepEqual(s.events,[{type:'fire',target:'near',skill:'basic',manual:true}]);
 assert.equal(step(s,true).events.length,0);
 assert.equal(step({...s,cooldown:0},false).events.length,0);
});
test('one press casts the selected skill once, without auto casting other slotted gems',()=>{
 const skill={active:{id:'test-arrow'},supports:[]};
 const s=step(base,true,skill,{castPlan:{auto:[{active:{id:'other'}}],manual:null}});
 assert.equal(s.skillCooldowns['test-arrow'],.5);
 assert.deepEqual(s.events,[{type:'fire',target:'near',skill:'test-arrow',manual:true}]);
 assert.equal(step(s,true,skill).events.length,0);
});
test('an out-of-range enemy does not cause an attack or start cooldown',()=>{
 const s=step({...base,enemies:[enemy('outside',9)]},true);
 assert.deepEqual(s.events,[]);
 assert.equal(s.cooldown,0);
});
