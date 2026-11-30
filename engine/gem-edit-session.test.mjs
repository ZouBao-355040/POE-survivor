import test from 'node:test';
import assert from 'node:assert/strict';
import {GemInventory} from './gem-inventory.mjs';
import {SocketBoard} from './sockets.mjs';
import {gemEditSession} from './gem-edit-session.mjs';
function fixture(){
 const inv=new GemInventory(new SocketBoard({weapon:2,body:1})),edit=gemEditSession();
 for(const gem of [{id:'attack',kind:'active'},{id:'support',kind:'support'}])inv.acquire(gem);
 inv.equip('support','weapon',1);
 return {inv,edit};
}
test('inspection is the default and cannot pick up, move, or remove a socketed gem',()=>{
 const {inv,edit}=fixture();
 assert.equal(edit.enabled,false);
 assert.equal(edit.pick('attack'),false);
 assert.equal(edit.place(inv,'weapon',0),null);
 assert.equal(edit.remove(inv,'support'),false);
 assert.deepEqual(inv.board.groups.weapon.map(g=>g?.id??null),[null,'support']);
});
test('edit mode can socket from bag, move between equipment, and remove to bag',()=>{
 const {inv,edit}=fixture();edit.setEnabled(true);
 edit.pick('attack');assert.equal(edit.place(inv,'weapon',0),'attack');
 assert.equal(inv.linked('attack').supports.length,1);
 edit.pick('attack');edit.place(inv,'body',0);
 assert.equal(inv.linked('attack').supports.length,0);
 assert.equal(edit.remove(inv,'attack'),true);
 assert.ok(inv.owned.has('attack')&&!inv.board.groups.body[0]);
});
test('leaving edit mode clears held selection without socket changes',()=>{
 const {inv,edit}=fixture();edit.setEnabled(true);edit.pick('attack');
 edit.setEnabled(false);assert.equal(edit.held,null);
 edit.setEnabled(true);assert.equal(edit.place(inv,'weapon',0),null);
 assert.deepEqual(inv.board.groups.weapon.map(g=>g?.id??null),[null,'support']);
});
