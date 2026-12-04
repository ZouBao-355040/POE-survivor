import {statusContext} from './status-effects.mjs';
import {alternateEffect,elementalEffect,freezeDuration} from './ailments.mjs';
import {ailmentTrigger,eligibleDamageTypes} from './ailment-trigger.mjs';
import {ModifierStore,modifierSource} from './modifiers.mjs';

const element={chill:'cold',freeze:'cold',shock:'lightning',scorch:'fire',brittle:'cold',sap:'lightning'};
const expiryName={chill:'chilledUntil',freeze:'frozenUntil',shock:'shockedUntil'};
const duration={chill:2,shock:2,scorch:4,brittle:4,sap:4};
const stat={chill:'actionSpeed',shock:'damageTaken',scorch:'resistancePenalty',brittle:'baseCriticalChanceTaken',sap:'outgoingDamage'};

export function activeMagnitude(target,type,time){
 let effect=0;
 for(const entry of target.elementalAilments??[])if(entry.type===type&&entry.end>time)effect=Math.max(effect,entry.effect);
 return effect;
}
export function applyElementalHit(target,result,skill,modifiers,time,random,report){
 if(!result.canInflictHitAilments||!result.hit.hit||result.mitigation.blocked)return target;
 const threshold=target.ailmentThreshold??target.maximumLife??target.life;
 if(!(threshold>0))return target;
 const ctx=skill.context??{};
 const alternate=modifiers.calculate(0,'secretsOfSuffering',ctx)>0;
 const damage=result.mitigation.damage;
 let next=target;
 for(const type of alternate?['scorch','brittle','sap']:['chill','freeze','shock']){
  const eligibleTypes=eligibleDamageTypes(type,modifiers,ctx);
  const amount=eligibleTypes.reduce((sum,t)=>sum+(damage[t]??0),0);
  if(amount<=0)continue;
  const chance=modifiers.calculate(type==='shock'&&skill.active?.guaranteedShock?1:skill.active?.[type+'Chance']??0,type+'Chance',ctx);
  const effectScale=modifiers.calculate(1,['ailmentEffect',type+'Effect'],{...ctx,conditions:{...ctx.conditions,critical:result.hit.critical}});
  const effect=type==='freeze'?1:alternate?alternateEffect(type,amount,threshold,effectScale):elementalEffect(type,amount,threshold,effectScale);
  const durationScale=modifiers.calculate(1,['elementalAilmentDuration',type+'Duration'],ctx);
  const seconds=type==='freeze'?freezeDuration(amount,threshold,durationScale):duration[type]*durationScale;
  const avoid=target.ailmentAvoidance?.[type]??0;
  const triggered=ailmentTrigger({type,source:skill.source,damage,eligibleTypes,critical:result.hit.critical,
   alternateEnabled:alternate,criticalGuarantee:true,chance,roll:chance>0&&chance<1?random():chance>=1?0:1,
   avoidance:avoid,avoidRoll:avoid>0&&avoid<1?random():1,immune:target.ailmentImmunity?.includes(type),minimumEffectMet:effect>0&&seconds>0});
  if(!triggered.applied)continue;
  const end=time+seconds;
  const entries=(next.elementalAilments??[]).filter(e=>e.end>time);
  if(!entries.some(e=>e.type===type&&e.effect>=effect&&e.end>=end)){
   const remaining=entries.filter(e=>e.type!==type||e.effect>effect||e.end>end);
   next={...next,elementalAilments:[...remaining,{type,effect,end,radius:modifiers.calculate(0,type+'ProliferationRadius',ctx)}]};
  }
  const key=expiryName[type];
  if(key)next={...next,[key]:Math.max(next[key]??0,end)};
  report(type,effect,seconds);
 }
 return next;
}

const calculator=new ModifierStore();
const base=Object.freeze({actionSpeed:1,damageTaken:1,resistancePenalty:0,baseCriticalChanceTaken:0,outgoingDamage:1});
export function ailmentStats(target,time){
 if(!target.elementalAilments?.length)return base;
 const mods=[];
 for(const [type,key] of Object.entries(stat)){
  const effect=activeMagnitude(target,type,time);
  if(effect>0)mods.push({stat:key,kind:type==='scorch'||type==='brittle'?'flat':type==='sap'?'less':type==='chill'?'reduced':'increased',value:effect});
 }
 return mods.length?calculator.resolveStats(base,{localSources:[modifierSource('target:ailments',mods)]},value=>value):base;
}
export function defenceDuringAilments(target,time,stats=ailmentStats(target,time)){
 const defence=target.defence??{},shock=stats.damageTaken-1,scorch=stats.resistancePenalty;
 if(!shock&&!scorch&&!target.statusEffects?.length)return defence;
 const context=statusContext(target,time);
 const resistances={...defence.resistances};
 for(const t of ['fire','cold','lightning'])resistances[t]=(resistances[t]??0)-scorch+calculator.breakdown(t+'Resistance',context).flat;
 return {...defence,resistances,increasedTaken:(defence.increasedTaken??0)+shock};
}
