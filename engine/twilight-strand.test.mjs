import test from 'node:test';
import assert from 'node:assert/strict';
import {strandRoute,strandEdges,positionOnStrand} from './twilight-strand.mjs';
import {gate,openingBeach,hillockId,awakeHungryCorpse,stepBeach} from './campaign.mjs';
test('opening follows weapon, survivor, narrowing chest, Hillock, then town',()=>{
 const route=strandRoute;
 assert.ok(route.weapon.x<route.exile.x&&route.exile.x<route.supportChest.x&&route.supportChest.x<route.hillock.x&&route.hillock.x<gate.x);
 assert.ok(gate.x>=65);
 const wide=strandEdges(26),narrow=strandEdges(route.supportChest.x);
 assert.ok(wide.south-wide.north>narrow.south-narrow.north);
 for(const x of [0,20,33,52,69]){
  assert.equal(positionOnStrand({x,y:100}).y,strandEdges(x).south-.25);
  assert.equal(positionOnStrand({x,y:-100}).y,strandEdges(x).north+.25);
 }
 assert.ok(openingBeach().length>12);
 assert.ok(!openingBeach({guided:true}).some(e=>e.id==='shore-1'));
 assert.equal(awakeHungryCorpse().id,'shore-1');
});
test('only teaching mode blocks the bend before the first gem; Hillock changes phase once',()=>{
 const strand={guided:true};
 const player={x:15,y:0,life:100,maximumLife:100,mana:58,speed:0};
 const boss=openingBeach().find(e=>e.id===hillockId);
 const before={zone:'beach',strand,player,projectiles:[],enemies:[{...boss,life:boss.maximumLife*.4}],gold:0};
 const blocked=stepBeach(before,.02,{starterSkillReady:false});
 assert.equal(blocked.player.x,strandRoute.tutorialEdge);
 assert.equal(blocked.enemies[0].life,boss.maximumLife);
 assert.ok(blocked.events.some(e=>e.type==='boss-phase'));
 const open=stepBeach({...blocked,player},.02,{starterSkillReady:true});
 assert.ok(open.player.x>strandRoute.tutorialEdge);
 assert.ok(!open.events.some(e=>e.type==='boss-phase'));
});
