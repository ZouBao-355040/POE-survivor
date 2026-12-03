import test from 'node:test';
import assert from 'node:assert/strict';
import {elementalEffect,alternateEffect,freezeDuration} from './ailments.mjs';
import {stepWorld} from './game-loop.mjs';

test('field poison stacks while only the strongest active ignite burns',()=>{
 const world={projectiles:[],player:{x:0,y:0,life:100},enemies:[{id:'mob',x:0,y:0,life:100,maximumLife:100,
  dots:[10,20].map(rate=>({type:'chaos',key:'poison',rate,start:0,end:2})),
  ignites:[{rate:30,start:0,end:4},{rate:50,start:0,end:1}]}]};
 assert.equal(stepWorld(world,.05).enemies[0].life,96);
 assert.equal(stepWorld({...world,time:2},.05).enemies[0].life,98.5);
});
test('moving field bleed uses the strongest rate and triples only while pursuing',()=>{
 const mob={id:'mob',x:2,y:0,life:100,maximumLife:100,dots:[{type:'physical',key:'bleed',rate:70,start:0,end:5}]};
 const world={projectiles:[],player:{x:0,y:0,life:100},enemies:[mob]};
 assert.equal(stepWorld(world,.05).enemies[0].life,96.5);
 assert.equal(stepWorld({...world,enemies:[{...mob,speed:1}]},.05).enemies[0].life,89.5);
});
test('non-damaging ailments have independently bounded magnitude and duration',()=>{
 assert.equal(elementalEffect('shock',100,100),.5);assert.equal(elementalEffect('chill',100,100),.3);
 assert.equal(freezeDuration(1,100),0);assert.equal(freezeDuration(250,100,2),6);
 assert.ok(Math.abs(alternateEffect('brittle',1,100)-.1*Math.pow(.01,.4))<1e-10);
});
