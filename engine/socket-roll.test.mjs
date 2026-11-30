import test from 'node:test';
import assert from 'node:assert/strict';
import {socketCapacity,rollSocketGroups,validBaseSocketGroups} from './socket-roll.mjs';
import {equipmentBases} from './equipment-bases.mjs';
import {gearBlueprint} from './town-services.mjs';
const b=id=>equipmentBases.get(id);
test('item level limits socket count independently of the requirement level; the base adds its own cap',()=>{
 const levels=[1,2,24,25,34,35,49,50];
 assert.deepEqual(levels.map(n=>socketCapacity(b('Bow1'),n)),[2,3,3,4,4,5,5,6]);
 assert.equal(socketCapacity(b('OneHandSword1'),100),3);
 assert.equal(socketCapacity(b('GlovesStr1'),100),4);
 assert.equal(socketCapacity(b('ShieldStr1'),100),3);
 assert.equal(socketCapacity(b('QuiverNew1'),100),0);
 assert.equal(socketCapacity(b('Ring2'),100),0);
 assert.equal(socketCapacity(b('FlaskLife1'),100),0);
 assert.deepEqual(rollSocketGroups(b('Ring15'),5,()=>0),[1]);
});
test('the same count can roll three links, a linked pair and an isolated socket, or no links',()=>{
 const rng=(...values)=>()=>values.shift();
 for(const [rolls,want] of [[ [.99,.1,.1],[3] ],[ [.99,.99,.1],[1,2] ],[ [.99,.1,.99],[2,1] ],[ [.99,.99,.99],[1,1,1] ]])
  assert.deepEqual(rollSocketGroups(b('Bow1'),2,rng(...rolls)),want);
 assert.deepEqual(rollSocketGroups(b('Bow1'),1,rng(.99,.1)),[2]);
 assert.equal(validBaseSocketGroups(b('Bow1'),1,[3]),false);
 assert.equal(validBaseSocketGroups(b('GlovesStr1'),15,[4]),false);
 assert.equal(validBaseSocketGroups(b('Ring15'),5,[]),false);
 assert.equal(validBaseSocketGroups(b('Ring15'),5,[1]),true);
 assert.equal(validBaseSocketGroups(b('Ring2'),15,[1]),false);
});
test('ordinary drop and vendor item blueprint stores its own socket roll',()=>{
 const make=n=>gearBlueprint('weapon',()=>n,0,2,{canonical:true,filter:g=>g.id==='Bow1'});
 assert.deepEqual(make(0).socketGroups,[1]);
 assert.deepEqual(make(.99).socketGroups,[1,1,1]);
});
