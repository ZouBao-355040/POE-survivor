import {modifierSource} from './modifiers.mjs';
import {skillCosts} from './skill-cost.mjs?v=0.5.14';
import {rollWeaponDamage} from './weapon.mjs';

function typeExpression(expr,types){
 const stack=[];
 for(const op of expr??[]){
  if(op==='NOT')stack.push(!stack.pop());
  else if(op==='AND'||op==='OR'){const b=stack.pop(),a=stack.pop();stack.push(op==='AND'?a&&b:a||b);}
  else {stack.push(types.has(op));}
 }
 return stack.length===0||stack.some(Boolean);
}
export function compatible(active,support){
 const tags=new Set([...(active.tags??[]),...(active.weaponTypes??[]).map(t=>t.toLowerCase())]);
 if(!(support.requiresAll??[]).every(t=>tags.has(t))||(support.requiresAny?.length&&!support.requiresAny.some(t=>tags.has(t)))||(support.excludes??[]).some(t=>tags.has(t)))return false;
 if(active.types&&support.supportRules){
  const types=new Set(active.types);
  if(!typeExpression(support.supportRules.allowed_types,types))return false;
  if(support.supportRules.excluded_types?.length&&typeExpression(support.supportRules.excluded_types,types))return false;
 }
 return support.appliesTo?.(active)!==false;
}
export function effectiveSupports(active,supports){
 const byFamily=new Map();
 for(const s of supports.filter(s=>compatible(active,s))){
  const key=s.family??s.id,old=byFamily.get(key);
  if(!old||(!old.family&&s.family))byFamily.set(key,s);
 }
 return [...byFamily.values()];
}
export function compileAttack(active,weapon,supports,modifiers,random,context={}){
 const linked=effectiveSupports(active,supports);
 const any=key=>linked.some(s=>s[key]);
 const deployment=active.deploy??linked.find(s=>s.deploy)?.deploy;
 const tags=[...new Set([...(context.tags??[]),...(active.tags??[]),...(deployment?[deployment]:[]),...(active.melee?['melee']:[])])];
 const damageRule=(r,skillConversion)=>({stat:'damageConversion',kind:r.kind==='extra'?'gainAsExtra':'conversion',
  from:r.from,to:r.to,value:r.fraction,skillConversion});
 const localSources=[...(context.localSources??[]),modifierSource('skill:'+active.id,
  (active.conversion??[]).map(r=>damageRule(r,r.priority==='skill')))];
 const supportElements=new Set();
 const roll=([min,max])=>min+(max-min)*random();
 for(const support of linked){
  const mods=[];
  if(support.lifePerChargeConsumed)mods.push({stat:'lifePerChargeConsumed',kind:'flat',value:support.lifePerChargeConsumed});
  if(support.igniteRadius)mods.push({stat:'igniteProliferationRadius',kind:'flat',value:support.igniteRadius});
  for(const stat of ['costMultiplier','attackSpeedMultiplier','projectileSpeedMultiplier','chainMultiplier','returnMultiplier','echoRate','echoLast','damageMultiplier','hitDamageMultiplier','projectileDamageMultiplier','physicalChaosMultiplier']){
   const factor=support[stat];
   if(factor!==undefined&&factor!==1)mods.push({stat,kind:factor<1?'less':'more',value:Math.abs(factor-1)});
  }
  for(const stat of ['increasedProjectileSpeed','increasedProjectileDamage','additionalProjectiles','pierce','fork','chain','extraForkChance','echo','sequenceTimePerShot']){
   if(support[stat])mods.push({stat,kind:'flat',value:support[stat]});
  }
  if(support.gainFire)mods.push(damageRule({from:'physical',to:'fire',kind:'extra',fraction:support.gainFire},false));
  if(support.increasedAttackSpeed)mods.push({stat:'attackSpeed',kind:'increased',value:support.increasedAttackSpeed});
  if(support.increasedCastSpeed)mods.push({stat:'castSpeed',kind:'increased',value:support.increasedCastSpeed});
  if(mods.length)localSources.push(modifierSource('support:'+support.id,mods));
 }
 const ctx={...context,tags,localSources};
 const product=stat=>modifiers.calculate(1,stat,ctx);
 const sum=stat=>modifiers.breakdown(stat,ctx).flat;
 const spell=tags.includes('spell')&&!tags.includes('attack');
 const effectiveness=active.effectiveness??1;

 const baseDamage=spell?Object.fromEntries(Object.entries(active.baseSpellDamage??{}).map(([t,r])=>[t,roll(r)])):rollWeaponDamage(weapon,random);
 if(!spell)for(const t of Object.keys(baseDamage))baseDamage[t]*=active.weaponDamageMultiplier??effectiveness;
 for(const [t,r] of Object.entries(active.baseAddedDamage??{}))baseDamage[t]=(baseDamage[t]??0)+roll(r);
 if(active.equipmentDamage)localSources.push(modifierSource('equipment:addedDamage',
  Object.entries(active.equipmentDamage).filter(([,range])=>range.some(Boolean)).map(([type,range])=>({stat:type+'Damage',kind:'flat',value:roll(range)}))));
 for(const support of linked){
  const added=Object.entries(support.addedDamage??{}).map(([type,range])=>{
   supportElements.add(type);
   return {stat:'addedSupport:'+type,kind:'flat',value:roll(range)};
  });
  if(added.length)localSources.push(modifierSource('support:'+support.id+':added',added));
 }
 for(const type of supportElements)baseDamage[type]=(baseDamage[type]??0)+effectiveness*modifiers.calculate(0,'addedSupport:'+type,ctx);
 const flatFire=(active.lifeFire??0)*(ctx.maximumLife??0);
 const flatLightning=(active.manaLightning??0)*(ctx.maximumMana??0);
 if(active.lifeChaos)baseDamage.chaos=(baseDamage.chaos??0)+active.lifeChaos*((ctx.maximumLife??0)+(ctx.maximumEnergyShield??0));
 if(active.elementalOnly){delete baseDamage.physical;delete baseDamage.chaos;}
 if(flatFire)baseDamage.fire=(baseDamage.fire??0)+flatFire;
 if(flatLightning)baseDamage.lightning=(baseDamage.lightning??0)+flatLightning;
 const rateKey=spell?'castSpeed':'attackSpeed';
 const speedBase=spell?1/(active.castTime??1):weapon.attacksPerSecond*(active.attackSpeedMultiplier??1)*product('attackSpeedMultiplier');
 const speed=modifiers.breakdown(rateKey,ctx);
 const speedSlope=speed.override===undefined?(speedBase+speed.flat)*speed.multipliers.reduce((a,b)=>a*b,1):0;
 const criticalBase=spell?(active.spellCriticalChance??.05):weapon.criticalChance;
 const costs=skillCosts(active,Math.floor(product('costMultiplier')*1e4+1e-9)/1e4,modifiers,ctx);
 return {source:spell?'spell':'attack',id:active.id,active,context:ctx,baseDamage,effectiveness,
  attackSpeedPerIncrease:speedSlope,attacksPerSecond:modifiers.calculate(speedBase,rateKey,ctx),
  criticalChanceScale:modifiers.calculate(1,'criticalChance',ctx)-modifiers.calculate(0,'criticalChance',ctx),
  baseCriticalChance:criticalBase+(active.critBonus??0),
  criticalChance:Math.min(1,modifiers.calculate(criticalBase+(active.critBonus??0),'criticalChance',ctx)),criticalMultiplier:modifiers.calculate(1.5,'criticalMultiplier',ctx),
  costs,cost:costs.mana,noBlock:modifiers.calculate(0,'noBlock',ctx)>0,
  increasedProjectileSpeed:sum('increasedProjectileSpeed'),projectileSpeedMultiplier:product('projectileSpeedMultiplier'),
  increasedProjectileDamage:sum('increasedProjectileDamage'),additionalProjectiles:sum('additionalProjectiles'),
  pierce:active.noPierce?0:(active.pierce??0)+modifiers.calculate(0,'pierce',ctx),extraPierce:active.noPierce?0:modifiers.calculate(0,'pierce',ctx),fork:sum('fork'),chain:Math.floor(((active.chain??0)+sum('chain'))*product('chainMultiplier')),
  canReturn:active.canReturn||any('canReturn')||modifiers.calculate(0,'return',ctx)>0,split:(active.split??0)+(active.splitCountInstead?sum('additionalProjectiles'):0),
  extraForkChance:sum('extraForkChance'),returnMultiplier:product('returnMultiplier'),
  echo:sum('echo'),echoRate:product('echoRate'),echoLast:product('echoLast'),
  unleash:linked.some(s=>s.unleash)?Math.max(0,...linked.map(s=>s.unleash??0))+modifiers.calculate(0,'unleashSeals',ctx):0,unleashPeriod:Math.min(1.2,...linked.map(s=>s.unleashPeriod??1.2)),
  mirage:any('mirage'),wisps:any('wisps'),voidstorm:any('voidstorm'),phantasm:any('phantasm'),pointBlank:any('pointBlank'),pinpoint:any('pinpoint'),gluttony:any('gluttony'),windburst:any('windburst'),retaliate:any('retaliate'),ironGrip:any('ironGrip'),deploy:active.deploy??linked.find(s=>s.deploy)?.deploy,focused:any('focused'),volley:any('volley'),nova:any('nova'),
  sequence:active.sequence||any('sequence'),sequenceTimePerShot:sum('sequenceTimePerShot'),
  spendCharge:active.spendCharge??linked.find(s=>s.spendCharge)?.spendCharge,linkedSupports:linked.map(s=>s.id),igniteChance:active.igniteChance??0,damageMultiplier:product('damageMultiplier'),
  hitDamageMultiplier:product('hitDamageMultiplier'),projectileDamageMultiplier:product('projectileDamageMultiplier'),
  physicalChaosMultiplier:product('physicalChaosMultiplier')};
}
