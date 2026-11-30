import assert from 'node:assert/strict';
import test from 'node:test';
import {prisonTrial,nearTrialPlaque,toggleTrialPlaque,spikePhase} from './ascendancy-trial.mjs';
import {areaById,sideAt,advanceRoute} from './act-one.mjs';
import {beginExploration,stepTrial} from './campaign.mjs';
import {encodeCheckpoint,decodeCheckpoint} from './checkpoint.mjs';
import {GemInventory} from './gem-inventory.mjs';
import {newTownServices,equippedSocketLayout} from './town-services.mjs';
const initial={zone:'town',routeIndex:5,player:{x:0,y:0,life:100,maximumLife:100,mana:50,maximumMana:50,speed:4},
 progression:{level:8,characterClass:'Ranger',passivePoints:7},gold:0};
const fresh=()=>beginExploration(initial,prisonTrial);
test('the first ascendancy trial is an optional branch in the Lower Prison, not an extra main map',()=>{
 assert.equal(sideAt('lower-prison'),prisonTrial);
 assert.equal(areaById(prisonTrial.id),prisonTrial);
 const parent=beginExploration(initial,areaById('lower-prison'));
 assert.equal(parent.encounter.branch.id,prisonTrial.id);
 const reached=stepTrial({...parent,player:{...parent.player,...parent.encounter.exit}},.02);
 assert.equal(advanceRoute(reached).routeIndex,6);
 assert.equal(parent.ascendancyTrials,undefined);
});
test('spikes warn, strike once per cycle, and temporarily stop movement',()=>{
 const s=fresh(),trap=s.encounter.ascendancy.spikes[0];
 const here={...s,player:{...s.player,x:trap.x}};
 assert.equal(spikePhase(trap,.22).kind,'warning');
 assert.equal(stepTrial({...here,time:.22},.02).player.life,100);
 const hit=stepTrial({...here,time:.61},.02);
 assert.equal(hit.player.life,75);assert.ok(hit.events.some(ev=>ev.type==='spike-hit'));
 const locked=stepTrial(hit,.02,{direction:{x:1,y:0}});
 assert.equal(locked.player.x,hit.player.x);assert.equal(locked.player.life,75);
 const safe=stepTrial({...here,time:2.2},.02);
 assert.equal(safe.player.life,100);
 assert.equal(stepTrial({...here,time:.61,player:{...here.player,life:20}},.02).dead,true);
});
test('actual movement can cross the three safe windows and finish only by using the end plaque',()=>{
 let s=fresh();
 assert.equal(toggleTrialPlaque(s),s);
 for(let i=0;i<1000&&!nearTrialPlaque(s);i++){
  const upcoming=s.encounter.ascendancy.spikes.find(t=>s.player.x<t.x+t.width/2+.15);
  const inFront=upcoming&&s.player.x>=upcoming.x-upcoming.width/2-.24&&s.player.x<upcoming.x-upcoming.width/2;
  const crossesSafely=!inFront||Array.from({length:11},(_,n)=>spikePhase(upcoming,s.time+n*.09).kind).every(x=>x==='safe');
  s=stepTrial(s,.02,{direction:{x:crossesSafely?1:0,y:0}});
 }
 assert.ok(nearTrialPlaque(s));
 assert.equal(s.player.life,100);
 assert.notEqual(s.encounter.phase,'cleared');
 const completed=toggleTrialPlaque(s);
 assert.deepEqual(completed.ascendancyTrials,['prison-spikes']);
 assert.ok(completed.encounter.ascendancy.plaqued);
 assert.equal(completed.progression.passivePoints,initial.progression.passivePoints);
 assert.equal(toggleTrialPlaque(completed),completed);
 assert.equal(advanceRoute(completed).routeIndex,initial.routeIndex);
 const town=newTownServices({starter:true}),inventory=new GemInventory();
 inventory.setLayout(equippedSocketLayout(town));
 const checkpoint=encodeCheckpoint({state:{...completed,zone:'town'},town,inventory},'0.5.34');
 const restored=decodeCheckpoint(checkpoint,'0.5.34');
 assert.equal(restored.status,'ready');assert.deepEqual(restored.ascendancyTrials,['prison-spikes']);
});
