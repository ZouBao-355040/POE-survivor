import test from 'node:test';
import assert from 'node:assert/strict';
import {combatVisuals} from '../combat-visuals.mjs';
const spark={type:'impact',target:'a',x:2,y:4,damage:4,element:'cold'};
const fire={type:'fire',manual:true,visual:{kind:'attack',dx:0,dy:-1}};
test('recoil only follows a real cast, and hit feedback groups damage but does not show a miss as a hit',()=>{
 assert.equal(combatVisuals({},[{type:'fire',manual:true}],0).strike,undefined);
 const v=combatVisuals({},[fire,spark,spark,{...spark,target:'miss',damage:0}],1);
 assert.equal(v.strike.dy,-1);assert.equal(v.hits.length,1);assert.equal(v.hits[0].damage,8);
 const ended=combatVisuals(v,[],1.34);
 assert.equal(ended.strike,null);assert.equal(ended.hits.length,0);
});
