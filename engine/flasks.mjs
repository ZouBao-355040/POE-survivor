import {flaskById} from './flask-equipment.mjs';
import {canRecover} from './resources.mjs?v=0.5.18';
import {damageProxy} from './combat-recovery.mjs?v=0.5.18';

// Called only after a resolved, unblocked hit, not on projectile collision.
export function recordFlaskHit(player,shot,at){
 const amount=player.flaskConfig?.lifeOnHit??0;
 if(!(amount>0&&player.life>0)||damageProxy(shot)||at<(player.flaskHitReadyAt??-Infinity)-1e-9)return;
 player.flaskHitReadyAt=at+1;
 player.pendingLifeFlaskCharges=(player.pendingLifeFlaskCharges??0)+amount;
}

// PoE 1 starter bases. The full-charge enchant is granted to recovery flasks in this game.
export const flaskBases=Object.freeze({
 life:Object.freeze({name:'小型生命藥劑',capacity:21,cost:7,amount:70,duration:3}),
 mana:Object.freeze({name:'小型魔力藥劑',capacity:24,cost:6,amount:50,duration:3}),
});
const kinds=Object.keys(flaskBases);
const mediumLife=Object.freeze({name:'中型生命藥劑',capacity:28,cost:8,amount:150,duration:3.5});
export const flaskBaseFor=(player,key)=>player?.flaskLoadout ? flaskById.get(player.flaskLoadout[key]) : key==='life'&&player?.mediumLifeFlask?mediumLife:flaskBases[key];
const maximum=(player,key)=>key==='life'?player.maximumLife-(player.reservedLife??0):player.maximumMana-(player.reservedMana??0);
export function starterFlasks(player){
 return Object.fromEntries((player?.flaskLoadout?Object.keys(player.flaskLoadout):kinds).map(key=>[key,{charges:flaskBaseFor(player,key).capacity,remaining:0}]));
}
export function advanceFlaskRecovery(player,flasks,dt){
 if(!flasks)return {player,flasks};
 if(player.flaskLoadout)return advanceBelt(player,flasks,dt);
 const next={...player},updated={};
 for(const key of kinds){
  const flask=flasks[key],base=flaskBaseFor(player,key),cap=maximum(player,key);
  if(!canRecover(player,key)){updated[key]={...flask,remaining:0};continue;}
  const span=Math.min(dt,flask.remaining);
  let remaining=flask.remaining;
  if(span>0&&Number.isFinite(cap)&&Number.isFinite(player[key])&&player.life>0){
   next[key]=Math.min(cap,next[key]+span*(flask.recoveryAmount??base.amount)/base.duration);
   remaining=next[key]>=cap?0:Math.max(0,flask.remaining-span);
   if(remaining<1e-9)remaining=0;
  }
  updated[key]={...flask,remaining};
 }
 return {player:next,flasks:updated};
}
export function autoFlasks(player,flasks,gainedCharges=0,periods=0){
 if(!flasks||player.life<=0)return {flasks,used:[]};
 if(player.flaskLoadout)return autoBelt(player,flasks,gainedCharges,periods);
 const next={},used=[];
 for(const key of kinds){
  const flask=flasks[key],base=flaskBaseFor(player,key);
  const gain=(gainedCharges+(key==='life'?(player.pendingLifeFlaskCharges??0):0)+periods*(player.flaskConfig?.periodic?.[key]??0))*(player.flaskConfig?.gain??1);
  const available=flask.charges+gain;
  const charges=available>=base.capacity-1e-9?base.capacity:available;
  // A full corresponding resource refuses use without consuming charges.
  // A refused full flask stays armed; there is no percentage threshold.
  if(canRecover(player,key)&&charges===base.capacity&&player[key]<maximum(player,key)){
   const recoveryAmount=base.amount*(player.flaskConfig?.recovery?.[key]??1)*(player.flaskConfig?.effect??1);
   next[key]={charges:charges-base.cost,remaining:base.duration*(player.flaskConfig?.duration??1),...(recoveryAmount===base.amount?{}:{recoveryAmount})};
   used.push(key);
  }else next[key]={...flask,charges};
 }
 return {flasks:next,used};
}

const keysFor=player=>Object.keys(player.flaskLoadout??{});
const flCfg=(player,key)=>player.flaskConfig?.[key]??1;
function activeRecovery(player,base,resource){
 return base.recovery[resource]&&canRecover(player,resource)&&player[resource]<maximum(player,resource);
}
function advanceBelt(player,flasks,dt){
 const next={...player},updated={},strongest={life:0,mana:0};
 for(const slot of keysFor(player)){
  const base=flaskBaseFor(player,slot),f=flasks[slot]??{charges:0,remaining:0};
  const span=Math.min(f.remaining,dt);
  for(const key of kinds)if(span&&activeRecovery(player,base,key))strongest[key]=Math.max(strongest[key],
   span*base.recovery[key]*(player.flaskConfig?.recovery?.[key]??1)*flCfg(player,'effect')/base.duration);
  updated[slot]={...f,remaining:Math.max(0,f.remaining-dt)};
 }
 for(const key of kinds)if(strongest[key])next[key]=Math.min(maximum(player,key),player[key]+strongest[key]);
 for(const slot of keysFor(player)){
  const base=flaskBaseFor(player,slot);
  if(base.resource!=='utility'&&!kinds.some(k=>activeRecovery(next,base,k)))updated[slot].remaining=0;
 }
 return {player:next,flasks:updated};
}
function autoBelt(player,flasks,gainedCharges,periods){
 const updated={},used=[];
 for(const slot of keysFor(player)){
  const b=flaskBaseFor(player,slot),f=flasks[slot]??{charges:0,remaining:0};
  const canLife=b.resource==='life'||b.resource==='hybrid';
  const bonus=(canLife?player.pendingLifeFlaskCharges??0:0)+periods*Math.max(0,...kinds.map(k=>b.recovery[k]?(player.flaskConfig?.periodic?.[k]??0):0));
  const charges=Math.min(b.capacity,f.charges+(gainedCharges+bonus)*flCfg(player,'gain'));
  if(charges+1e-9>=b.capacity&&(b.resource==='utility'||kinds.some(key=>activeRecovery(player,b,key)))){
   updated[slot]={charges:b.capacity-b.cost,remaining:b.duration*flCfg(player,'duration')};
   used.push(canLife&&activeRecovery(player,b,'life')?'life':b.resource==='utility'?'utility':'mana');
  }else updated[slot]={...f,charges};
 }
 return {flasks:updated,used};
}
export const beltMovementSpeed=(player,flasks)=>Math.max(0,...keysFor(player).map(slot=>
 flasks?.[slot]?.remaining>0?(flaskBaseFor(player,slot)?.move??0)*flCfg(player,'effect'):0));
export const chargesForMonster=enemy=>enemy.boss||enemy.rarity==='unique'?11:enemy.rarity==='rare'?6:enemy.rarity==='magic'?3.5:1;
