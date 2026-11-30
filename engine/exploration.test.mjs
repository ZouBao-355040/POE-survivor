import test from 'node:test';
import assert from 'node:assert/strict';
import {beginExploration,stepTrial,coastBossId} from './campaign.mjs';
import {actOne} from './act-one.mjs';
import {ModifierStore} from './modifiers.mjs';
const initial={zone:'town',player:{x:0,y:0,speed:5,life:70,maximumLife:70,mana:58,maximumMana:58},progression:{level:1},gold:0};
const opts={enemyModifiers:new ModifierStore(),random:()=>.4};
const step=s=>stepTrial(s,.02,opts);
const at=(s,point)=>({...s,player:{...s.player,...point}});
test('waiting past the old deadline does not make monsters or a boss appear',()=>{
 const s=beginExploration(initial),next=step({...s,time:s.encounter.duration+60});
 assert.equal(next.encounter.packs.length,s.encounter.groups);
 assert.equal(next.encounter.phase,'explore');
 assert.equal(next.enemies.length,0);
});
test('nearby packs wake once at their fixed map position; distant packs remain',()=>{
 const s=beginExploration(initial),first=s.encounter.packs[0];
 const near=at(s,{x:first.x,y:first.y}), next=step(near);
 assert.ok(next.enemies.some(e=>e.id==='coast-0'));
 assert.ok(next.encounter.packs.length<s.encounter.packs.length);
 assert.ok(next.encounter.packs.length>0);
 assert.equal(next.enemies.filter(e=>e.id==='coast-0').length,1);
 assert.equal(step(next).enemies.filter(e=>e.id==='coast-0').length,1);
 assert.equal(s.player.x,0);
});
test('only approaching the end spawns a boss, and clearing the boss unlocks the exit without full clear',()=>{
 const s=beginExploration(initial,actOne.find(a=>a.id==='upper-prison')),expected=s.encounter.bossPosition;
 const next=step(at(s,s.encounter.exit));
 const boss=next.enemies.find(e=>e.id===coastBossId);
 assert.ok(boss&&Math.abs(boss.x-expected.x)<.1);
 assert.equal(next.encounter.phase,'boss');
 assert.equal(next.events.find(e=>e.type==='boss-arrives')?.reason,'approach');
 assert.equal(step(next).enemies.filter(e=>e.id===coastBossId).length,1);
 assert.equal(step({...next,encounter:{...next.encounter,bossDefeated:true},enemies:[]}).encounter.phase,'cleared');
 assert.ok(next.encounter.packs.length>0);
});
test('non-boss maps clear at their exit, with no timer or compulsory full clear',()=>{
 const s=beginExploration(initial,actOne.find(x=>x.id==='lower-prison'));
 const next=step(at(s,s.encounter.exit));
 assert.equal(next.encounter.phase,'cleared');
 assert.ok(next.encounter.packs.length);
});
test('an exploration move advances continuously without an attack command',()=>{
 let s=beginExploration(initial);
 for(let i=0;i<100;i++)s=stepTrial(s,.02,{...opts,direction:{x:1,y:0}});
 assert.ok(s.player.x>9&&s.player.x<11);
 assert.ok(s.enemies.length);
});
