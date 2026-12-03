import assert from 'node:assert/strict';
import test from 'node:test';
import {gameRandom} from './random.mjs';
import {encodeCheckpoint,decodeCheckpoint} from './checkpoint.mjs';
import {newTownServices,equippedSocketLayout} from './town-services.mjs';
import {craftGear} from './gear-crafting.mjs';
import {initVendorStock,vendorOffers} from './town-vendors.mjs';
import {beginExploration} from './campaign.mjs';
import {advancePlayableField,refreshPlayerEquipment} from './playable-field.mjs';
import {ModifierStore} from './modifiers.mjs';
import {GemInventory} from './gem-inventory.mjs';
import {gemById} from './projectile-catalog.mjs';
import {rangerHooks} from './ranger.mjs';
import {shortcutStore} from './combat-controls.mjs';
import {buildVersion} from './version-check.mjs';

test('versioned streams have stable boundaries, independent draws and checked snapshots',()=>{
 const run=gameRandom(0);
 assert.equal(run.combat()*2**32,1541420728);
 const prior=run.snapshot(),restored=gameRandom(0,prior);
 run.loot();run.vendor();
 assert.equal(run.combat(),restored.combat());
 assert.notEqual(run.loot(),restored.loot());
 assert.throws(()=>gameRandom(-1),RangeError);
 assert.throws(()=>gameRandom(0,{...prior,algorithm:'unknown'}),RangeError);
 assert.throws(()=>gameRandom(0,{...prior,states:{...prior.states,loot:2**32}}),RangeError);
 assert.ok(gameRandom(0xffffffff).craft()<1);
});

function townRun(seed){
 const rng=gameRandom(seed),inventory=new GemInventory();
 const town=initVendorStock(newTownServices({starter:true,canonical:true,individualSockets:true}),30,rng.vendor);
 town.storedOrbs['點金石']=2;
 inventory.setLayout(equippedSocketLayout(town));
 inventory.acquire(gemById.get('burning-arrow'));inventory.equip('burning-arrow','weapon',0);inventory.select('burning-arrow');
 const state={zone:'town',routeIndex:0,gold:25,kills:0,progression:{characterClass:'Ranger',level:30,passivePoints:29}};
 return {state,town,inventory,rng};
}

// Repeat exactly the same commands used by the browser, without a renderer or clock.
function leaveAndFight({state,town,inventory,rng}){
 const modifiers=new ModifierStore(),enemyModifiers=new ModifierStore();
 const hooks=rangerHooks({modifiers,inventory,random:rng.combat});
 const crafted=craftGear(town,'starter-body','點金石',rng.craft);
 const townItems=crafted.town;
 state=refreshPlayerEquipment({...state,player:{x:0,y:0,attackRange:12,defence:{}}},townItems,inventory,modifiers,{refill:true});
 state=beginExploration(state,undefined,{random:rng.area});
 const packs=state.encounter.packs.map(p=>[p.rarity,p.enemies.length]);
 const collected=[];
 const shortcuts=shortcutStore({getItem:()=>null});
 for(let tick=0;tick<500;tick++){
  const input={direction:{x:tick<100?1:0,y:0},slot:tick%5===0?'main':null};
  ({state}=advancePlayableField(state,input,{inventory,townItems,rng,modifiers,enemyModifiers,shortcuts,hooks}));
  collected.push(...state.events.filter(e=>['impact','kill'].includes(e.type)));
 }
 return {packs,affixes:crafted.item.affixes,offers:vendorOffers(town,'nessa'),collected,
  drops:state.fieldDrops,gold:state.gold,life:state.player.life,mana:state.player.mana,rng:rng.snapshot()};
}

test('town checkpoint continues actual crafting, fixed vendor stock, pack generation, hits and ground drops',()=>{
 const original=townRun(1437);
 for(const draw of ['area','combat','loot','craft','vendor'])original.rng[draw]();
 const raw=encodeCheckpoint(original,buildVersion),decoded=decodeCheckpoint(raw,buildVersion);
 assert.equal(decoded.status,'ready');
 const state={zone:'town',kills:decoded.kills,gold:decoded.gold,progression:decoded.progression};
 const resumed=leaveAndFight({state,town:decoded.town,inventory:decoded.inventory,rng:decoded.rng});
 assert.deepEqual(resumed,leaveAndFight(original));
 assert.equal(resumed.packs.length,10);
 assert.ok(resumed.collected.some(e=>e.type==='impact'&&e.damage>0));
 assert.equal(resumed.collected.filter(e=>e.type==='kill').length,6);
 assert.equal(resumed.gold,31);
 assert.equal(resumed.drops.length,1);
 assert.deepEqual(resumed.affixes.map(a=>[a.key,a.value]),[['mana',6],['lightning',8],['fire',10]]);
 assert.notDeepEqual(resumed.packs,leaveAndFight(townRun(10)).packs);
 const damaged=JSON.parse(raw);damaged.rng.states.craft=-1;
 assert.equal(decodeCheckpoint(JSON.stringify(damaged),buildVersion).status,'invalid');
 delete damaged.rng;
 assert.equal(decodeCheckpoint(JSON.stringify(damaged),buildVersion).status,'ready');
});
