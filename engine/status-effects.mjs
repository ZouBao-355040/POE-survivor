import {BuffPool} from './buffs.mjs';
import {ModifierStore,modifierSource} from './modifiers.mjs';
const mod=(stat,kind,value)=>({stat,kind,value});
export function statusModifiers(id,{effect=1,stacks=0,element,exposure=.1}={}){
 if(!Number.isFinite(effect)||effect<0||!Number.isFinite(stacks)||stacks<0)throw new RangeError('Invalid status');
 const inc=(stat,v)=>mod(stat,'increased',v*effect);
 switch(id){
 case 'onslaught':return ['attackSpeed','castSpeed','movementSpeed'].map(s=>inc(s,.2));
 case 'arcaneSurge':return [inc('castSpeed',.2),inc('manaRegeneration',.3)];
 case 'adrenaline':return [inc('damage',1),...['attackSpeed','castSpeed','movementSpeed'].map(s=>inc(s,.25)),mod('additionalPhysicalReduction','flat',.1*effect)];
 case 'intimidate':return [inc('attackDamageTaken',.1)];
 case 'blind':return ['accuracy','evasion'].map(stat=>mod(stat,'less',Math.min(1,.2*effect)));
 case 'maim':return [inc('movementSpeed',-.3)];
 case 'hinder':return [inc('movementSpeed',-.3)];
 case 'exposure':if(!['fire','cold','lightning'].includes(element))throw new Error('Invalid exposure');return [mod(element+'Resistance','flat',-exposure*effect)];
 case 'rage':return [mod('attackDamage','more',.01*stacks*effect)];
 case 'fortification':return [mod('hitDamageTaken','more',-Math.min(1,.01*stacks*effect))];
 case 'phasing':return [mod('phasing','override',1)];
 default:throw new Error('Unknown status');
 }
}

const stats=new ModifierStore();
export function applyStatus(actor,id,source,time,duration,options={}){
 const pool=new BuffPool(actor.statusEffects);
 const key=id==='exposure'?'exposure:'+options.element:id;
 const strength=(options.effect??1)*(id==='exposure'?(options.exposure??.1):1);
 pool.apply({id:key,source,duration,strength,modifiers:statusModifiers(id,options)},time);
 return {...actor,statusEffects:pool.snapshot(time)};
}
export function statusContext(actor,time){
 if(!actor.statusEffects?.length)return {};
 const pool=new BuffPool(actor.statusEffects);
 const active=pool.active(time);
 const hinder=Math.max(0,...active.flatMap(e=>e.modifiers.filter(m=>m.stat==='curseHinder').map(m=>m.value)));
 if(hinder)pool.apply({id:'hinder',source:'curse:hinder',strength:hinder/.3,modifiers:statusModifiers('hinder',{effect:hinder/.3})},time);
 return {localSources:pool.active(time).map(e=>modifierSource(e.source,e.modifiers))};
}
export function statusIncrease(actor,time,stat){
 return stats.breakdown(stat,statusContext(actor,time)).increased;
}
export function statusValue(actor,time,base,stat){
 return actor.statusEffects?.length?stats.calculate(base,stat,statusContext(actor,time)):base;
}
export function elementalEquilibrium(actor,damage,time){
 const elements=['fire','cold','lightning'];
 const exposed=elements.filter(element=>!(damage[element]>0));
 const pool=new BuffPool(actor.statusEffects);
 for(const element of elements)if(damage[element]>0)pool.removeGroup('exposure:'+element);
 let next={...actor,exposed,statusEffects:pool.snapshot(time)};
 for(const element of exposed)next=applyStatus(next,'exposure','keystone:elementalEquilibrium',time,4,{element,exposure:.25});
 return next;
}

// The event bus owns trigger order. Actor snapshots retain the pool's sources and expiry times.
export function triggerStatuses(event,ctx,modifiers,random){
 if(event.actor!=='player'||!ctx?.player)return;
 const context={tags:event.tags,localSources:ctx.localSources,conditions:{lowLife:ctx.player.life<=ctx.player.maximumLife*(ctx.player.rules?.lowLifeThreshold??.5),critical:ctx.result?.hit.critical,rareOrUnique:ctx.foe?.boss===true||['rare','unique'].includes(ctx.foe?.rarity)}};
 const rageGains=new Map();
 for(const rule of modifiers.matching('status'+event.type.slice(2),context)){
  if(rule.elementHit&&!(ctx.result?.damage?.[rule.elementHit]>0))continue;
  if(rule.value<=0||(rule.value<1&&random()>=rule.value))continue;
  const actor=rule.target==='enemy'?ctx.foe:ctx.player;
  if(!actor)continue;
  const id=rule.status,time=ctx.time,source=JSON.stringify([rule.source,rule.id]);
  const effect=modifiers.calculate(rule.effect??1,id+'Effect',context);
  const duration=modifiers.calculate(rule.duration??4,id+'Duration',context);
  if(!duration)continue;
  if(id==='adrenaline'&&new BuffPool(actor.statusEffects).active(time).some(e=>e.id===id))continue;
  if(id==='rage'){
   if(time<(actor.nextRageHit??-Infinity))continue;
   rageGains.set(actor,(rageGains.get(actor)??0)+(rule.stacks??1));
  }else if(id==='fortification'){
   const pool=new BuffPool(actor.statusEffects);
   pool.apply({id,source:source+'#'+event.id,duration,strength:rule.stacks??1,policy:'stack'},time);
   actor.statusEffects=pool.snapshot(time);
  }else{
   const next=applyStatus(actor,id,source,time,duration,{effect,element:rule.element,exposure:rule.exposure});
   actor.statusEffects=next.statusEffects;
  }
 }
 for(const [actor,amount] of rageGains){
  actor.rage=Math.min(Math.floor(modifiers.calculate(30,'maximumRage')),rageAt(actor,ctx.time)+amount);
  actor.rageLast=ctx.time;actor.nextRageHit=ctx.time+.5;
 }
}
function rageAt(actor,time){
 return Math.max(0,(actor.rage??0)-Math.floor(Math.max(0,time-(actor.rageLast??time)-2)*10+1e-9));
}
export function refreshPlayerStatuses(player,time,modifiers,prune=false){
 if(!player.statusEffects?.length&&!player.rage){modifiers.remove('system:buffs');return;}
 const pool=new BuffPool(player.statusEffects),active=pool.active(time);
 if(prune)player.statusEffects=pool.snapshot(time);
 const values=active.flatMap(entry=>entry.modifiers);
 if(active.some(e=>e.id==='phasing')){
  const bonus=modifiers.calculate(0,'movementWhilePhasing');
  if(bonus)values.push(mod('movementSpeed','increased',bonus));
 }
 const stacks=active.filter(e=>e.id==='fortification').reduce((n,e)=>n+e.strength,0);
 if(stacks)values.push(...statusModifiers('fortification',{stacks:Math.min(stacks,modifiers.calculate(20,'maximumFortification'))}));
 const rage=rageAt(player,time);
 if(rage)values.push(...statusModifiers('rage',{stacks:rage}));
 else if(prune)delete player.rage;
 modifiers.replace('system:buffs',values);
}
