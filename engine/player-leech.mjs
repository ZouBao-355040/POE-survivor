import {damageProxy} from './combat-recovery.mjs?v=0.5.18';
import {recoveryLimit} from './resources.mjs?v=0.5.18';
import {LeechPool} from './recovery.mjs?v=0.5.9';
const resources=[['life','maximumLife'],['mana','maximumMana'],['energyShield','maximumEnergyShield']];
const descriptor=Object.fromEntries(resources.map(entry=>[entry[0],entry]));
const total=damage=>Object.values(damage).reduce((acc,n)=>acc+Math.max(0,n??0),0);

// Only damage from successful direct hits is eligible unless a modifier explicitly transfers proxy leech.
export function addHitLeech(player,shot,result,modifiers){
 if(!(player.life>0)||!result.hit.hit||result.mitigation?.blocked||!result.mitigation?.damage)return;
 const damage=result.target?.rules?.immuneChaos?{...result.mitigation.damage,chaos:0}:result.mitigation.damage;
 const delivered=total(damage);
 if(!(delivered>0))return;
 const source=shot.skill.source??'attack';
 const proxy=damageProxy(shot);
 if(proxy&&proxy!=='totem')return;
 const context={...shot.skill.context,tags:[...(shot.skill.context?.tags??[]),source]};
 const f=stat=>modifiers.calculate(0,stat,context);
 const life=proxy==='totem'
  ?(source==='attack'?(damage.physical??0)*f('leechTotemPhysicalLife'):0)
  :delivered*f('leechLife')+(damage.physical??0)*f('leechPhysicalLife');
 const amounts={life:player.rules?.ghostReaver?0:life,
  mana:proxy?0:delivered*f('leechMana')+(damage.physical??0)*f('leechPhysicalMana'),
  energyShield:(proxy?0:delivered*f('leechEnergyShield'))+(player.rules?.ghostReaver?life:0)};
 const cfg=player.leechConfig??{};
 for(const [resource,amount] of Object.entries(amounts)){
  const [key,max]=descriptor[resource],maximum=player[max];
  const cap=recoveryLimit(player,key),current=player[key]??0;
  const retain=cfg[resource]?.retainAtFull??false;
  if(!(amount>0&&maximum>0&&(current<cap||retain)))continue;
  const pool=new LeechPool(resource);
  pool.instances=[...(player.activeLeech?.[resource]??[])];
  const instantFraction=key==='life'&&player.rules?.vaalPact&&shot.hitKind==='melee'?1:Math.min(1,Math.max(0,cfg.instant??0));
  const instanceCap=cfg[resource]?.instanceCap??.1;
  const size=Math.min(amount,maximum*instanceCap),instant=size*instantFraction;
  if(instant>0)player[key]=Math.min(cap,current+instant);
  if((player[key]??current)<cap||retain)pool.add(size-instant,1,maximum,{instanceCap,instanceRate:.02*(cfg[resource]?.rate??1)});
  else pool.instances=[];
  player.activeLeech={...player.activeLeech,[resource]:pool.instances};
 }
}

export function advancePlayerLeech(player,dt){
 if(!player.activeLeech)return;
 if(!(player.life>0)){delete player.activeLeech;return;}
 const cfg=player.leechConfig??{},next={};
 for(const [key,max] of resources){
  const pending=player.activeLeech[key],maximum=player[max];
  if(!pending?.length||!(maximum>0))continue;
  const pool=new LeechPool(key);
  pool.instances=pending.map(instance=>({...instance}));
  player[key]=pool.advance(dt,player[key]??0,maximum,{
   totalRate:(key==='energyShield'?.1:.2)*(cfg[key]?.cap??1)*(key==='energyShield'&&player.rules?.ghostReaver?2:1),
   unreservedMaximum:recoveryLimit(player,key),retainAtFull:cfg[key]?.retainAtFull??false
  });
  if(pool.instances.length)next[key]=pool.instances;
 }
 if(Object.keys(next).length)player.activeLeech=next;
 else delete player.activeLeech;
}
