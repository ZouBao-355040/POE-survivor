import {applyDamage} from './resources.mjs';
export const prisonTrial=Object.freeze({
 id:'prison-spikes',parent:'lower-prison',name:'昇華試煉：穿刺真理',areaLevel:8,theme:'prison',
 packs:0,packSize:0,duration:0,width:4.7,ascendancy:true,
});
const period=3.2,windup=.56,active=.8;
const rooms=Object.freeze([
 {id:0,x:7,y:0,width:2.15,height:9.4,delay:0},
 {id:1,x:13,y:0,width:2.55,height:9.4,delay:.85},
 {id:2,x:20,y:0,width:2.55,height:9.4,delay:1.7},
]);
export const trialLength=27;
export function newSpikeTrial(){
 return {plaqued:false,lockedUntil:0,lastStrike:{},plaque:{x:trialLength,y:0},spikes:rooms};
}
export function spikePhase(spike,at){
 const cycle=Math.floor((at+spike.delay)/period);
 const phase=at+spike.delay-cycle*period;
 return {cycle,kind:phase<windup?'warning':phase<windup+active?'active':'safe'};
}
export function settleSpikes(state){
 const setup=state.encounter?.ascendancy;
 if(!setup||state.dead||setup.plaqued)return state;
 const p=state.player;
 const hit=setup.spikes.find(spike=>{
  const phase=spikePhase(spike,state.time);
  return phase.kind==='active'&&setup.lastStrike[spike.id]!==phase.cycle&&
   Math.abs(p.x-spike.x)<=spike.width/2&&Math.abs(p.y-spike.y)<=spike.height/2;
 });
 if(!hit)return state;
 const struck=applyDamage(p,{physical:.25*((p.maximumLife??1)+(p.maximumEnergyShield??0))},p.rules).state;
 const asc={...setup,lastStrike:{...setup.lastStrike,[hit.id]:spikePhase(hit,state.time).cycle},lockedUntil:state.time+.36};
 if(p.maximumEnergyShield>0){struck.shieldInterruptedAt=state.time;struck.shieldCharging=false;}
 return {...state,dead:struck.life<=0,player:struck,encounter:{...state.encounter,ascendancy:asc},
  events:[...(state.events??[]),{type:'spike-hit',room:hit.id}]};
}
export function nearTrialPlaque(state){
 const p=state.player,a=state.encounter?.ascendancy;
 return !!(p&&a&&!a.plaqued&&!state.dead&&!state.progression?.pendingChoices&&Math.hypot(p.x-a.plaque.x,p.y-a.plaque.y)<=1.5);
}
export function toggleTrialPlaque(state){
 if(!nearTrialPlaque(state))return state;
 return {...state,ascendancyTrials:[prisonTrial.id],encounter:{...state.encounter,phase:'cleared',
  ascendancy:{...state.encounter.ascendancy,plaqued:true}},events:[{type:'ascendancy-trial-cleared'}]};
}
export const normalizeAscendancyTrials=ids=>Array.isArray(ids)&&ids.includes(prisonTrial.id)?[prisonTrial.id]:[];
