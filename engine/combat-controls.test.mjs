import assert from 'node:assert/strict';
import test from 'node:test';
import {linkedShortcut,shortcutStore} from './combat-controls.mjs';
import {GemInventory} from './gem-inventory.mjs';
import {gemById} from './projectile-catalog.mjs';
const memory=()=>{const data=new Map();return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};};
test('new main attack defaults to the basic attack, then uses the active gem assigned to it',()=>{
 const inv=new GemInventory(),store=shortcutStore(memory());
 assert.equal(linkedShortcut(inv,'main',store),null);
 const gem=gemById.get('burning-arrow');
 inv.acquire(gem);inv.equip(gem.id,'weapon',0);inv.select(gem.id);
 assert.equal(linkedShortcut(inv,'main',store).active.id,gem.id);
 inv.selected=null;assert.equal(linkedShortcut(inv,'main',store),null);
});
test('secondary slot persists independently but never casts an unsocketed gem',()=>{
 const inv=new GemInventory(),storage=memory(),store=shortcutStore(storage);
 const skill=gemById.get('burning-arrow');
 store.set('skill1',skill.id);store.set('main',skill.id);
 const restored=shortcutStore(storage);
 assert.equal(restored.get('main'),null);
 assert.equal(restored.get('skill1'),skill.id);
 assert.equal(linkedShortcut(inv,'skill1',restored),null);
 inv.acquire(skill);inv.equip(skill.id,'weapon',0);
 assert.equal(linkedShortcut(inv,'skill1',restored).active.id,skill.id);
 assert.equal(linkedShortcut(inv,'skill2',restored),null);
 inv.unequip('weapon',0);assert.equal(linkedShortcut(inv,'skill1',restored),null);
 restored.set('skill1',null);assert.equal(shortcutStore(storage).get('skill1'),null);
});

import {attackSlots,keyboardAttackSlot,mouseAttackSlot,controlPlacement} from './combat-controls.mjs';
test('five shortcuts share one radius around left attack; lower pair is separate and hit areas never overlap',()=>{
 assert.deepEqual(attackSlots,['main','q','w','e','r','t','skill1','skill2']);
 const main=controlPlacement('main'),arr=attackSlots.map(controlPlacement);
 for(const s of arr.slice(1,6))assert.ok(Math.abs(Math.hypot(s.x-main.x,s.y-main.y)-92)<1e-7);
 for(const s of arr.slice(6))assert.ok(s.y>main.y);
 for(const [i,a] of arr.entries())for(const b of arr.slice(i+1))assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>(a.size+b.size)/2);
 assert.deepEqual([0,1,2].map(mouseAttackSlot),['main','skill1','skill2']);
 assert.deepEqual(['KeyQ','KeyW','KeyE','KeyR','KeyT'].map(keyboardAttackSlot),['q','w','e','r','t']);
});
