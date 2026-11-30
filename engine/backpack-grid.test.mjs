import test from 'node:test';
import assert from 'node:assert/strict';
import {packCells} from './backpack-grid.mjs';
import {SocketBoard} from './sockets.mjs';
import {GemInventory} from './gem-inventory.mjs';
import {gemById} from './projectile-catalog.mjs';
import {effectiveSupports} from './skill.mjs';
import {equippedSocketLayout,newTownServices,equipGear} from './town-services.mjs';
import {encodeCheckpoint,decodeCheckpoint} from './checkpoint.mjs';
test('gear takes multiple cells, gems use one cell, and overflow never removes items',()=>{
 const input=[...Array.from({length:17},()=>({kind:'gear',slot:'body'})),...Array.from({length:31},()=>({kind:'gem'}))];
 for(const width of [8,12]){
  const {positions,rows}=packCells(input,width);
  const taken=new Set();
  assert.equal(positions.length,input.length);
  assert.ok(rows>5);
  for(const {x,y,w,h,item} of positions){
   assert.deepEqual([w,h],item.kind==='gear'?[2,3]:[1,1]);
   for(let a=x;a<x+w;a++)for(let b=y;b<y+h;b++){
    const cell=b*width+a;
    assert.ok(a<width&&b<rows&&!taken.has(cell));taken.add(cell);
   }
  }
 }
});
test('support must be both linked to the active gem and compatible',()=>{
 const inv=new GemInventory(new SocketBoard({weapon:{itemId:'bow',groups:[2,1]},body:{itemId:'coat',groups:[1]}}));
 for(const id of ['burning-arrow','momentum'])inv.acquire(gemById.get(id));
 inv.equip('burning-arrow','weapon',0);inv.select('burning-arrow');
 for(const [slot,index,expected] of [['weapon',2,0],['body',0,0],['weapon',1,1]]){
  inv.equip('momentum',slot,index);
  const {active,supports}=inv.current();
  assert.equal(effectiveSupports(active,supports).length,expected);
 }
 assert.ok(inv.board.connected('weapon',0,1));
 assert.ok(!inv.board.connected('weapon',1,2));
});
test('gear with no sockets rejects gems and swapping a piece never transfers its gems to the replacement',()=>{
 let town=newTownServices({starter:true,individualSockets:true});
 const inv=new GemInventory(new SocketBoard(equippedSocketLayout(town)));
 inv.acquire(gemById.get('burning-arrow'));inv.equip('burning-arrow','weapon',0);inv.select('burning-arrow');
 town=equipGear({...town,gear:[...town.gear,{id:'gear-1',slot:'weapon',socketGroups:[]}]},'gear-1');
 inv.setLayout(equippedSocketLayout(town));
 assert.equal(inv.current(),null);assert.ok(inv.owned.has('burning-arrow'));
 assert.throws(()=>inv.equip('burning-arrow','weapon',0),/Invalid socket/);
});
test('individual socket counts and links survive a checkpoint round trip',()=>{
 const town=newTownServices({starter:true,individualSockets:true});
 const inv=new GemInventory(new SocketBoard(equippedSocketLayout(town)));
 for(const id of ['burning-arrow','momentum'])inv.acquire(gemById.get(id));
 inv.equip('burning-arrow','weapon',0);inv.equip('momentum','weapon',1);inv.select('burning-arrow');
 const raw=encodeCheckpoint({state:{zone:'town',gold:0,progression:{level:1}},town,inventory:inv},'0.5.34');
 const out=decodeCheckpoint(raw,'0.5.34');
 assert.equal(out.status,'ready');
 assert.deepEqual(out.town.gear[0].socketGroups,[2]);
 assert.equal(out.inventory.current().supports[0].id,'momentum');
});
