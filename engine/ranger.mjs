import {applyElementalHit,defenceDuringAilments,ailmentStats} from './elemental-ailments.mjs';
import {applyStatus,elementalEquilibrium,triggerStatuses,refreshPlayerStatuses} from './status-effects.mjs';
import {modifierSource} from './modifiers.mjs';
import {warcryPower,useUtility} from './combat-utilities.mjs';
import {CombatEvents} from './events.mjs';
import {defaultRandom} from './random.mjs';
import {skillDotRate} from './dot.mjs?v=0.5.34';
import {poisonApplication} from './poison.mjs?v=0.5.29';
import {recordFlaskHit} from './flasks.mjs?v=0.5.35';
import {bleedApplication} from './bleed.mjs?v=0.5.21';
import {recoverOnAttackHit} from './combat-recovery.mjs?v=0.5.18';
import {addHitLeech} from './player-leech.mjs?v=0.5.18';
import {compileAttack} from './skill.mjs?v=0.5.14';
import {weaponStats} from './weapon.mjs';
import {crudeBow,burningArrow,basicBowAttack} from './starter-data.mjs';
import {Momentum,momentumSupport} from './momentum.mjs';
import {paySkillCost,applyDamage,recover} from './resources.mjs?v=0.5.18';
import {resolveAttackImpact} from './combat.mjs?v=0.5.34';
import {projectilePattern,bearing} from './projectile-pattern.mjs';
import {nearestEnemy,distance} from './world.mjs';
import {Charges,chargeTypes,chargeEffects} from './charges.mjs';
import {mitigateDot} from './dot.mjs?v=0.5.34';

const TAU=2*Math.PI;
const segmentDistance=(e,a,b)=>{
 const dx=b.x-a.x,dy=b.y-a.y,n=dx*dx+dy*dy,numerator=(e.x-a.x)*dx+(e.y-a.y)*dy;
 const t=n===0?0:Math.min(1,Math.max(0,numerator/n));
 return Math.hypot(e.x-a.x-t*dx,e.y-a.y-t*dy);
};
const trainingWeapons={
 Bow:crudeBow,Wand:{damage:{physical:[6,11]},attacksPerSecond:1.45,criticalChance:.07},
 Shield:{damage:{physical:[7,13]},attacksPerSecond:1.35,criticalChance:.05},
 'One Hand Sword':{damage:{physical:[7,13]},attacksPerSecond:1.45,criticalChance:.05},
 Claw:{damage:{physical:[5,12]},attacksPerSecond:1.5,criticalChance:.065},
 'One Hand Axe':{damage:{physical:[7,14]},attacksPerSecond:1.35,criticalChance:.05},
 Unarmed:{damage:{physical:[4,8]},attacksPerSecond:1.5,criticalChance:.05}
};
export const trainingWeaponFor=g=>Object.keys(trainingWeapons).find(w=>g?.weaponTypes?.includes(w))??'Bow';
const colorFor={physical:'#efdfc5',fire:'#ff995a',ice:'#8bdefe',lightning:'#dad3ff',chaos:'#afda74'};
const colorForSkill=g=>g.tags.includes('fire')?colorFor.fire:g.tags.includes('cold')?colorFor.ice:g.tags.includes('lightning')?colorFor.lightning:g.tags.includes('chaos')?colorFor.chaos:colorFor.physical;

export function rangerHooks({modifiers,random=defaultRandom,combatEvents=new CombatEvents(),weapon=weaponStats(crudeBow),active=burningArrow,supports=[momentumSupport],momentum=new Momentum(),inventory}){
 modifiers.remove('charges');
 const chargeLimits=type=>{
  const maximum=Math.floor(modifiers.calculate(3,type+'Maximum'));
  return {maximum,minimum:Math.min(maximum,Math.floor(modifiers.calculate(0,type+'Minimum'))),
   duration:modifiers.calculate(10,['chargeDuration',type+'Duration']),retain:modifiers.calculate(0,type+'Retain')>0};
 };
 const effectiveCounts=counts=>Object.fromEntries(chargeTypes.map(type=>[type,
  modifiers.calculate(0,type+'ReplaceEffect')?0:counts[type]]));
 let signature='';
 function syncCharges(counts){
  const effects=chargeEffects(effectiveCounts(counts));
  const bonuses=[
   {stat:'attackSpeed',kind:'increased',value:effects.increasedAttackSpeed},
   {stat:'castSpeed',kind:'increased',value:effects.increasedCastSpeed},
   {stat:'criticalChance',kind:'increased',value:effects.increasedCriticalChance},
   {stat:'damage',kind:'more',value:effects.moreDamage-1}
  ].filter(m=>m.value);
  for(const type of chargeTypes){
   for(const rule of modifiers.matching([type+'PerCharge',type+'AtMaximum'])){
    const factor=rule.stat.endsWith('PerCharge')?counts[type]:Number(counts[type]===chargeLimits(type).maximum);
    if(factor)bonuses.push({stat:rule.bonusStat,kind:rule.bonusKind??'increased',value:rule.value*factor,tags:rule.bonusTags});
   }
  }
  const next=JSON.stringify(bonuses);
  if(next!==signature){signature=next;modifiers.replace('charges',bonuses);}
 }
 const charges=new Charges(({type,count,previous,reason,context},counts)=>{
  syncCharges(counts);
  combatEvents.emit(count>previous?'onChargeGain':'onChargeLoss','player',{charge:type,count,previous,reason,skill:context?.skill??null,tags:context?.tags},context);
 },chargeLimits);
 charges.defensiveEffects=time=>chargeEffects(effectiveCounts(charges.snapshot(time)));
 const updateCharges=time=>syncCharges(charges.snapshot(time));
 function grant(type,time,base=1){
  const chance=modifiers.calculate(1,type+'GainChance');
  if(chance<=0||(chance<1&&random()>=chance))return;
  charges.gain(type,time,Math.floor(modifiers.calculate(base,type+'GainAmount')));
 }
 function triggerCharges(event,ctx){
  if(event.actor!=='player'||!ctx)return;
  for(const rule of modifiers.matching('charge'+event.type.slice(2),{tags:event.tags})){
   if(rule.value>0&&(rule.value>=1||random()<rule.value))grant(rule.charge,ctx.time);
  }
 }
 const runtimes=new Map();
 let souls=60,soulBlockedUntil=0,walked=0,phantasmAt=-Infinity;
 const addSouls=(count,time)=>{if(time>=soulBlockedUntil)souls=Math.min(60,souls+count);};
 const resetIntensity=distance=>{for(const runtime of runtimes.values())runtime.intensity=0;walked=Math.min(10,walked+distance);};
 const rolls=()=>({critical:random(),confirmation:random(),block:random(),ignite:random()});
 const targetWithin=(env,at,range)=>env.enemies.filter(e=>e.life>0&&distance(at,e)<=range+(e.radius??.35));
 const skillDamage=(s,m)=>({...s,damageMultiplier:s.damageMultiplier*m});
 const radial=(p,count,range,phase=0)=>{
  const volley={hits:new Set()},returnVolley={hits:new Set()};
  return Array.from({length:count},(_,i)=>{
   const a=phase+TAU*i/count;
   return {...p,x:p.x,y:p.y,dx:Math.cos(a),dy:Math.sin(a),remainingRange:range,delay:0,age:0,distanceTravelled:0,heading:a,
    hitIds:[],volley,returnVolley,returning:false,noCollision:false,burst:0,nova:0,ignoreId:null};
  });
 };
 function detonate(p,env,exclude,amount=1,radius=p.skill.active.areaRadius??1.2){
  for(const e of targetWithin(env,p,radius))if(e.id!==exclude)env.hit(e,{...p,secondary:true,skill:skillDamage(p.skill,amount)});
  env.addField({x:p.x,y:p.y,radius,color:p.color,until:env.time+.19,visual:true});
 }
 const recentSpells=new Map(),overloadUntil=new Map();
 const elements=['fire','cold','lightning'];
 // Hooks are replaced when an area or loadout runtime is rebuilt.
 combatEvents.removeSource('ranger');
 const listen=(type,fn)=>combatEvents.on(type,fn,{source:'ranger'});
 for(const type of ['onHit','onKill','onCrit','onSkillUse','onBlock'])
  listen(type,(event,ctx)=>triggerStatuses(event,ctx,modifiers,random));
 for(const event of ['onHit','onCrit','onKill'])listen(event,triggerCharges);
 listen('onChargeLoss',(event,ctx)=>{
  if(event.reason!=='consume'||!ctx?.player)return;
  const per=modifiers.calculate(0,'lifePerChargeConsumed',{tags:event.tags,localSources:ctx.localSources});
  if(per>0)ctx.player.life=recover(ctx.player,'life',per*(event.previous-event.count)).life;
 });
 listen('onHit',(event,ctx)=>{
  if(!ctx?.projectile)return;
  const {player,projectile,result,time}=ctx;
  recordFlaskHit(player,projectile,time);
  recoverOnAttackHit(player,projectile);
  addHitLeech(player,projectile,result,modifiers);
  if(!projectile.leechProxy&&projectile.skill.active?.charges==='frenzy'&&!projectile.returning)
   grant('frenzy',time);
 });
 listen('onHit',(event,ctx)=>{
  if(!ctx?.env||ctx.projectile.secondary)return;
  const {projectile:p,env}=ctx;
  if(p.skill.mirage&&!p.fragment&&!env.findField(f=>f.deploy==='archer')){
   const mk=(source,aim)=>{const angle=bearing(source,aim);return [{...p,...source,dx:Math.cos(angle),dy:Math.sin(angle),
    remainingRange:Math.max(10,p.speed*.55),distanceTravelled:0,age:0,leechProxy:'mirage',fragment:true,delay:0,hitIds:[],volley:undefined,canReturn:false,skill:skillDamage(p.skill,.42)}];};
   env.addField({x:env.player.x,y:env.player.y,deploy:'archer',mk,radius:.27,color:'#b1c7ca',next:env.time+.65,pulseEvery:.85,until:env.time+3.5*(1+modifiers.calculate(0,'mirageDuration',p.skill.context))});
  }
 });
 listen('onCrit',(event,ctx)=>{
  if(ctx?.projectile&&ctx.player.rules?.elementalOverload)overloadUntil.set(event.skill,ctx.time+8);
 });
 listen('onKill',(event,ctx)=>{
  if(event.actor==='player'&&ctx?.chargeOnKill==='power')grant('power',ctx.time);
 });
 function authorizedDamage(p,player){
  return !player.rules?.ancestralBond||['totem','trap','mine','minion'].some(tag=>p.skill.context?.tags?.includes(tag));
 }
 function applyDot(p,target,env,type,rate,duration,stack=false,key=p.skill.id){
  if(rate<=0||env.player.rules?.avatarFire&&type!=='fire'||!authorizedDamage(p,env.player))return;
  rate=skillDotRate(rate,type,modifiers,p.skill.context);
  if(rate<=0)return;
  const index=env.enemies.findIndex(e=>e.id===target.id);
  if(index<0)return;
  const t=env.enemies[index],dots=(t.dots??[]).filter(x=>stack||x.key!==key);
  dots.push({type,key,rate,start:env.time,end:env.time+duration,origin:{parentId:p.castId,rootId:p.castId,skill:p.skill.id}});
  env.enemies[index]={...t,dots};
 }
 function paintDormant(p,env,radius=.36,until=1){
  env.addField({x:p.x,y:p.y,color:p.color,radius,until:env.time+until,visual:true});
 }
 function field(p,env,type){
  const a=p.skill.active;
  env.addField({castId:p.castId,x:p.x,y:p.y,radius:a.areaRadius??1.2,color:p.color,type,skill:p.skill,leechProxy:p.leechProxy,
   until:env.time+(a.duration??2),next:env.time,pulseEvery:.2,moving:a.movingGround,fuseGround:a.fuseGround,pierce:p.pierce,rolls:p.rolls,attacker:p.attacker});
 }
 function projectileSpeed(chosen,skill){
  const base=chosen.projectileSpeed??32.6, ps=modifiers.breakdown('projectileSpeed',skill.context);
  const support=ps.override===undefined?(base+ps.flat)*ps.multipliers.reduce((a,b)=>a*b,1)*skill.increasedProjectileSpeed:0;
  return Math.max(.001,(modifiers.calculate(base,'projectileSpeed',skill.context)+support)*(skill.projectileSpeedMultiplier??1));
 }
 return {combatEvents,modifiers,momentum,charges,updateCharges,addSouls,onMove:resetIntensity,onFire(player,target,time,enemies=[target],env,cast){
  refreshPlayerStatuses(player,time,modifiers);
  const linked=cast?cast.linked:inventory?.current();
  let chosen=inventory?(linked?.active??basicBowAttack):active;
  const ctx={conditions:combatEvents.conditions('player',player),maximumLife:player.maximumLife,maximumMana:player.maximumMana,maximumEnergyShield:player.maximumEnergyShield};
  let skillSupports=inventory?(linked?.supports??[]):supports;
  if(chosen.aura||chosen.curse||chosen.warcry==='exert'){
   const next=useUtility(player,target,enemies,chosen,time,modifiers);
   if(!next)return null;
   combatEvents.emit('onSkillUse','player',{skill:chosen.id,tags:chosen.tags,target:target?.id},{player:next,time,localSources:chosen.statusTriggers?[modifierSource('skill:'+chosen.id,chosen.statusTriggers)]:[]});
   return {player:next,skill:chosen.id,projectiles:[],cooldown:chosen.warcry?8:.5};
  }
  if(chosen.warcry==='endurance'){
   if(player.gearActive&&!player.ignoreAttributeRequirements&&(player.strength??0)<chosen.strengthRequirement)return null;
   const payment=paySkillCost(player,chosen.cost);
   if(!payment.paid)return null;
   const power=warcryPower(player,enemies);
   combatEvents.emit('onSkillUse','player',{skill:chosen.id,tags:chosen.tags,target:target?.id});
   if(power>=5)grant('endurance',time,Math.floor(power/5));
   return {player:{...payment.state,warcryUntil:time+2.5,warcryRegen:Math.min(5,Math.floor(power/5))*.02},projectiles:[],skill:chosen.id,cooldown:8,visual:{kind:'warcry',element:'warcry',dx:1,dy:0}};
  }
  if(chosen.pactActive){
   const base=chosen.pactActive,boost=chosen.pact==='beidat',n=(chosen.level??1)-1;
   const baseSpellDamage=Object.fromEntries(Object.entries(base.baseSpellDamage).map(([k,v])=>[k,v.map(x=>x*(1+.13*n)*1.16)]));
   chosen={...base,id:chosen.id,name:chosen.name,sourceKey:chosen.sourceKey,level:chosen.level,
    pact:chosen.pact,baseSpellDamage,baseDot:base.baseDot*1.40,gemDotScale:chosen.gemDotScale,cost:chosen.cost||base.cost,radiation:false,lifeCost:.024,radialLaunch:boost,
    projectileCount:boost?5:2,spiral:boost};
  }
  if(chosen.vaalSouls&&souls<chosen.vaalSouls){
   if(cast?.manual)return null;
   chosen=chosen.fallbackActive??basicBowAttack;
  }
  let weaponType=inventory?trainingWeaponFor(chosen):'Bow';
  let equipped=inventory?weaponStats(trainingWeapons[weaponType]):weapon;
  if(player.gearActive){
   const current=player.weaponFamily;
   const shieldSkill=chosen.weaponTypes?.includes('Shield')&&player.shieldEquipped;
   if(chosen.tags.includes('attack')&&chosen!==basicBowAttack&&chosen.weaponTypes?.length&&!chosen.weaponTypes.includes(current)&&!shieldSkill)
     return null;
   weaponType=shieldSkill?'Shield':current;
   equipped=weaponStats(shieldSkill?trainingWeapons.Shield:player.weaponBase??trainingWeapons[current]??trainingWeapons.Unarmed);
   if(chosen===basicBowAttack&&weaponType!=='Bow'&&weaponType!=='Wand'){
    if(distance(player,target)>2.2)return null;
    chosen={...basicBowAttack,melee:true,noMeleeProjectile:true,tags:['attack','melee']};
   }
   chosen={...chosen,equipmentDamage:chosen.tags.includes('spell')&&!chosen.tags.includes('attack')?player.addedSpell:player.addedAttack};
  }
  const attackContext=chosen.tags.includes('attack')?{...ctx,tags:[weaponType.toLowerCase().replaceAll(' ','-')]}:ctx;
  const c=charges.snapshot(time);syncCharges(c);
  let skill=compileAttack(chosen,equipped,skillSupports,modifiers,random,attackContext);
  const ballista=skill.deploy==='totem'&&skill.source==='attack'&&skill.context.tags.includes('bow');
  const group=ballista?'ballista':skill.deploy==='totem'?'totem':null;
  const deployed=group?env?.activeFields?.(f=>f.totemGroup===group)??[]:[];
  // Preserve the two-ballista Survivor starting limit, not PoE's underlying gem/base split.
  const ballistaExtra=ballista?Math.max(0,Math.floor(modifiers.calculate(0,'ballistaLimit',skill.context))):0;
  const full=deployed.length>=(ballista?2+ballistaExtra:1)+(group&&player.rules?.ancestralBond?1:0);
  if(full&&!cast?.manual)return {player,cooldown:.15,projectiles:[],skill:chosen.id,deferred:true};
  let payment=paySkillCost(player,skill.costs);
  if(!payment.paid&&cast)return null;
  if(!payment.paid){chosen=basicBowAttack;skill=compileAttack(chosen,weapon,[],modifiers,random,{...ctx,tags:['bow']});payment=paySkillCost(player,0);}
  if(!payment.paid||distance(player,target)<1e-9)return null;
  if(payment.state.exertions>0&&skill.source==='attack'&&skill.context.tags.includes('melee')&&!skill.deploy&&!skill.sequence&&!skill.context.tags.includes('travel')){
   payment.state={...payment.state,exertions:payment.state.exertions-1};
   skill={...skill,hitDamageMultiplier:skill.hitDamageMultiplier*1.5};
  }
  if(skill.spendCharge&&!charges.consume(skill.spendCharge.type,time,skill.spendCharge.amount,undefined,
   {...skill.context,player:payment.state,skill:chosen.id}))return null;
  if(chosen!==basicBowAttack&&player.rules?.skillManaRecover&&random()<.1)payment.state.mana=recover(payment.state,'mana',(player.maximumMana??0)*.1).mana;
  if(chosen.vaalSouls){souls-=chosen.vaalSouls;soulBlockedUntil=time+3;}
  if(chosen.lifeCost)payment.state.life=Math.max(1,payment.state.life-payment.state.maximumLife*chosen.lifeCost);
  if(chosen.shell){
   const current=payment.state.energyShield??0, floor=payment.state.maximumLife*.17;
   // Somatic Shell currently tops up the existing shield pool instead of adding another resource.
   payment.state.energyShield=(player.rules?.ghostDance||player.rules?.divineShield)?recover(payment.state,'energyShield',Math.max(0,floor-current)).energyShield:Math.max(current,floor);
  }
  const runtimeId=linked?.active.id??chosen.id;
  if(!runtimes.has(runtimeId))runtimes.set(runtimeId,{casts:0,intensity:0,lastIntensity:0,hunger:0,disgorgeUntil:0,lastSealAt:-4});
  const runtime=runtimes.get(runtimeId);
  const castIndex=++runtime.casts, empowered=chosen.extraFifth&&castIndex%5===0;
  if(skill.pinpoint){if(time-runtime.lastIntensity>1.45)runtime.intensity=0;runtime.lastIntensity=time;}
  if(skill.gluttony&&++runtime.hunger>=10){runtime.hunger=0;runtime.disgorgeUntil=time+4;}
  if(skill.gluttony&&runtime.disgorgeUntil>time){
   chosen={...chosen,radialLaunch:true};
   skill={...skill,active:chosen,additionalProjectiles:skill.additionalProjectiles+5};
  }
  const rawCount=(chosen.projectileCount??1)+(chosen.splitCountInstead||chosen.countLocked?0:skill.additionalProjectiles)-(skill.pinpoint?runtime.intensity:0)+(empowered?4:0);
  const count=Math.max(1,Math.min(48,Math.floor(modifiers.calculate(rawCount,'projectileCount',skill.context))));
  const speed=projectileSpeed(chosen,skill),duration=chosen.projectileLifetime??1;
  const maxFlight=chosen.fixedProjectileRange??speed*duration;
  const range=Math.min(chosen.aimRange||skill.nova?distance(player,target):Infinity,maxFlight);
  const inc=skill.linkedSupports.includes('momentum')?momentum.use(time):0;
  for(const [id,expired] of recentSpells)if(expired<=time)recentSpells.delete(id);
  const recent=skill.source==='spell'?recentSpells.size*modifiers.calculate(0,'castPerRecentSpell',skill.context):0;
  if(skill.source==='spell'&&(chosen.castTime??1)>0)recentSpells.set(runtimeId,time+4);
  const rate=(skill.attacksPerSecond+(inc+recent)*skill.attackSpeedPerIncrease)*
   (chosen.charges==='frenzy'?1+.05*c.frenzy:1);
  skill={...skill,damageMultiplier:skill.damageMultiplier*(chosen.charges==='frenzy'?1+.05*c.frenzy:1),
   criticalChance:Math.min(1,skill.criticalChance*(chosen.charges==='power'?1+.10*c.power:1)),
   criticalMultiplier:skill.criticalMultiplier+(chosen.charges==='power'?.20*c.power:0)};
  if(skill.pinpoint){skill=skillDamage(skill,.81*(1+.20*runtime.intensity));runtime.intensity=Math.min(3,runtime.intensity+1);}
  if(skill.ironGrip)skill={...skill,physicalChaosMultiplier:skill.physicalChaosMultiplier*(1+(player.strength??20)*.002)};
  if(chosen.heavy||empowered)skill=skillDamage(skill,chosen.heavy??1.7);
  if(chosen.wild){
   const type=['fire','cold','lightning'][Math.floor(random()*3)];
   const alternate={fire:{explosion:1.7},cold:{pierce:2},lightning:{chain:4}};
   chosen={...chosen,...alternate[type],tags:[...chosen.tags.filter(tag=>!['fire','cold','lightning'].includes(tag)),type]};
   skill={...skill,active:chosen,chain:chosen.chain??0,pierce:chosen.pierce??0,conversion:[{from:'physical',to:type,fraction:1,kind:'convert',priority:'skill'}]};
  }
  if(!(rate>0))return null;
  const cooldown=(1+count*skill.sequenceTimePerShot)*(1+skill.echo)/(rate*skill.echoRate)+(chosen.windup??0);
  const seals=skill.unleash?Math.min(skill.unleash,Math.max(0,Math.floor((time-runtime.lastSealAt)/skill.unleashPeriod))):0;
  if(seals>0)runtime.lastSealAt=seals===skill.unleash?time:runtime.lastSealAt+seals*skill.unleashPeriod;
  const a=bearing(player,target);
  const castEvent=combatEvents.emit('onSkillUse','player',{skill:chosen.id,tags:skill.context.tags,target:target.id},{player:payment.state,foe:target,time});
  const template={castId:castEvent.id,x:player.x,y:player.y,dx:Math.cos(a),dy:Math.sin(a),speed,remainingRange:range,
   pierce:skill.pierce,fork:skill.fork,chain:skill.chain,split:skill.split,canReturn:skill.canReturn,
   skill,leechProxy:skill.deploy&&['totem','trap','mine'].includes(skill.deploy)?skill.deploy:undefined,attacker:{accuracy:player.accuracy,maximumLife:player.maximumLife,life:player.life,rules:player.rules},rolls:rolls(),color:colorForSkill(chosen),noCollision:chosen.noCollision,
   pulseEvery:chosen.pulseEvery,pulseRadius:chosen.pulseRadius,extraForkChance:skill.extraForkChance,forkRoll:random(),burst:chosen.burst,bounces:chosen.bounce?skill.chain:0,age:0,
   heading:a,launchedX:player.x,launchedY:player.y,wanderSeed:random()*TAU,phaseSeed:random()*TAU};
  const mk=(source,aim,worldEnemies)=>{
   const groups=new Map(),returnGroups=new Map();
   const heading=bearing(source,aim),rangeToTarget=distance(source,aim);
   const seed={...template,x:source.x,y:source.y,launchedX:source.x,launchedY:source.y,heading,dx:Math.cos(heading),dy:Math.sin(heading),remainingRange:Math.min(rangeToTarget,maxFlight)};
   if(skill.nova)return [{...seed,canReturn:false,noCollision:true,nova:count,pulseEvery:0}];
   if(chosen.tornado==='payload'){
    const flight=seed.remainingRange,speed=seed.speed*.68;
    return [{...seed,speed,pierce:0,split:0,fork:0,chain:0,canReturn:false,noCollision:true,
      tornadoStage:'payload',flight,burst:Math.max(1,Math.min(48,chosen.payloadArrows+count-1))}];
   }
   if(chosen.radialLaunch)return radial(seed,count,maxFlight,heading).map((q,i)=>({...q,delay:(chosen.windup??0)+(chosen.spiral?i*.036:0)}));
   if(chosen.rain)return Array.from({length:count},(_,i)=>{
    const lane=i-(count-1)/2,theta=i*2.39996;
    const dispersion=chosen.rain==='line'?lane*.48:chosen.rain==='cross'?Math.abs(lane)*.63:Math.sqrt(i)*.39;
    const angle=chosen.rain==='line'?heading:chosen.rain==='cross'?(i%4)*TAU/4:theta;
    const rainAim=chosen.targetRain?worldEnemies.filter(e=>e.life>0)[i%Math.max(worldEnemies.filter(e=>e.life>0).length,1)]??aim:aim;
    const impact={x:rainAim.x+Math.cos(angle)*dispersion,y:rainAim.y+Math.sin(angle)*dispersion};
    const b=bearing(source,impact);
    return {...seed,dx:Math.cos(b),dy:Math.sin(b),remainingRange:Math.min(maxFlight,Math.max(.2,distance(source,impact))),delay:i*(chosen.slowRain?.12:.028),pierce:0,canReturn:false};
   });
   return projectilePattern({player:source,target:aim,enemies:worldEnemies,count,skill,cooldown}).map(({group,aim:shotAim,...pattern},i)=>{
    if(!groups.has(group)){groups.set(group,{hits:new Set()});returnGroups.set(group,{hits:new Set()});}
    const targetRange=Math.min(chosen.aimRange?rangeToTarget:Infinity,maxFlight);
    const flight=chosen.lob?Math.min(maxFlight,Math.max(1,targetRange*(.82+random()*.36))):targetRange;
    const alternate=chosen.seekEach?worldEnemies.filter(e=>e.life>0)[i%Math.max(worldEnemies.filter(e=>e.life>0).length,1)]:null;
    if(alternate){const angle=bearing(source,alternate);pattern.dx=Math.cos(angle);pattern.dy=Math.sin(angle);}
    if(chosen.tornado==='primary'){
     // Intersect each arrow with the same aiming plane rather than a circular range.
     const forward=Math.max(.1,pattern.dx*Math.cos(heading)+pattern.dy*Math.sin(heading));
     return {...seed,...pattern,tornadoStage:'primary',split:0,fork:0,chain:0,canReturn:false,pierce:Infinity,
      heading:Math.atan2(pattern.dy,pattern.dx),remainingRange:Math.min(maxFlight,rangeToTarget/forward),
      volley:groups.get(group),returnVolley:returnGroups.get(group)};
    }
    return {...seed,...pattern,heading:Math.atan2(pattern.dy,pattern.dx),delay:pattern.delay+(chosen.windup??0),remainingRange:flight,
      volley:chosen.allowShotgun?undefined:groups.get(group),returnVolley:returnGroups.get(group)};
   });
  };
  let projectiles=[];
  if(skill.deploy&&env){
   const dir=bearing(player,target),bolt=['mine','trap'].includes(skill.deploy);
   const pos=bolt||skill.deploy==='geyser'?{x:target.x-Math.cos(dir)*1.4,y:target.y-Math.sin(dir)*1.4}:
    {x:player.x+Math.cos(dir)*1.1,y:player.y+Math.sin(dir)*1.1};
   const fr=ballista?Math.max(.22,1/rate):bolt?.15:skill.focused?.34:.57;
   if(full)env.removeField(deployed[0]);
   env.addField({...pos,radius:bolt?.36:.48,color:template.color,deploy:skill.deploy,totemGroup:group,next:time+(bolt?.24:.05),pulseEvery:fr,until:time+(ballista?7:bolt?1.8:chosen.vaalSouls?5.8:2.9),mk,aim:target,retaliate:skill.retaliate,template});
  }else{
   let source=player;
   if(chosen.melee&&env&&distance(player,target)<=2.2){
    env.hit(target,{...template,secondary:true,hitKind:'melee',skill:skillDamage(skill,1.18)},payment.state);
    if(chosen.fromTarget)source={...player,x:target.x+template.dx*.46,y:target.y+template.dy*.46};
   }
   projectiles=chosen.noMeleeProjectile?[]:mk(source,target,enemies);
   for(let i=0;i<skill.echo;i++){
    const repeat=mk(source,target,enemies);
    projectiles.push(...repeat.map(p=>({...p,delay:(p.delay??0)+cooldown*(i+1)/(1+skill.echo),skill:skillDamage(p.skill,i===skill.echo-1?skill.echoLast:1)})));
   }
   for(let i=0;i<seals;i++)projectiles.push(...mk(source,target,enemies).map(p=>({...p,delay:(p.delay??0)+.10*(i+1),skill:skillDamage(p.skill,.72)})));
   if(skill.wisps&&random()<.44)projectiles.push(...mk({x:source.x-template.dy*.60,y:source.y+template.dx*.60},target,enemies).map(p=>({...p,delay:(p.delay??0)+.12,leechProxy:'wisp',skill:skillDamage(p.skill,.65)})));
   if(chosen.launchCone&&env)for(const e of targetWithin(env,player,range)){
    const turn=Math.atan2(Math.sin(bearing(player,e)-a),Math.cos(bearing(player,e)-a));
    if(Math.abs(turn)<=.5)env.hit(e,{...template,secondary:true},payment.state);
   }
  }
  const placementCooldown=group?(ballista?.48:cooldown)/Math.max(.1,modifiers.calculate(1,'totemPlacementSpeed',skill.context)):cooldown;
  return {player:payment.state,cooldown:placementCooldown,projectile:projectiles[0],projectiles,skill:chosen.id,visual:{kind:chosen.noMeleeProjectile?'melee':skill.source==='spell'?'spell':'attack',
    element:(chosen.tags??[]).find(t=>['fire','cold','lightning','chaos'].includes(t))??(skill.source==='spell'?'cold':'physical'),dx:template.dx,dy:template.dy}};
 },steer(p,dt,enemies,player){
  const a=p.skill.active;
  if(!p.fragment&&(a.wander||a.zigzag||a.helix||a.orbit)){
   let angle;
   if(a.wander)angle=p.heading+(Math.sin(p.wanderSeed+p.age*16)-Math.sin(p.wanderSeed))*(a.wander===true?.44:a.wander);
   else if(a.zigzag)angle=p.heading+(p.age<.085?0:Math.floor((p.age-.085)/.065)%2?.25:-.25);
   else if(a.orbit){
    const t=p.phaseSeed+p.age*3.8;
    const tx=player.x+Math.cos(t)*2.8,ty=player.y+Math.sin(t)*2.8;
    angle=bearing(p,{x:tx,y:ty});p={...p,speed:Math.max(7,Math.min(65,Math.hypot(tx-p.x,ty-p.y)*16+3))};
   }else angle=p.heading+p.age*5.5+Math.atan(p.age*2.5);
   p={...p,dx:Math.cos(angle),dy:Math.sin(angle)};
  }
  if(a.phase&&!p.phaseDone&&(p.age??0)+dt>=.24)p={...p,phaseDone:true,pierce:Infinity,speed:p.speed*4};
  if(a.homing){const target=nearestEnemy(p,enemies,4);if(target){const angle=bearing(p,target);p={...p,dx:Math.cos(angle),dy:Math.sin(angle)};}}
  return p;
 },onImpact(target,p,time,player,env){
  updateCharges(time);refreshPlayerStatuses(player,time,modifiers);
  const active=p.skill.active??{tags:[]};
  if(!authorizedDamage(p,player))return target;
  if(active.explosion&&!p.secondary&&!active.corpse&&!active.explodeOnSplit)return target;
  let mult=(p.returning?Math.min(p.skill.returnMultiplier,active.returnMultiplier??1):1)*(active.chainBonus?1+active.chainBonus*(p.chain??0):1);
  const chainBonus=modifiers.calculate(0,'perChain',p.skill.context)*(p.chainedCount??0);
  const pierceBonus=modifiers.calculate(0,'perPierce',p.skill.context)*(p.piercedBefore??0);
  if(active.pulseDecay)mult*=Math.max(.15,1-(p.age??0)/(active.projectileLifetime??.56)*.85);
  // A collision at distance zero still qualifies; a non-projectile hit carrying a skill's projectile tag does not.
  const travel=p.distanceTravelled;
  const projectileHit=Number.isFinite(travel)&&travel>=0&&p.hitKind!=='melee'&&p.leechProxy!=='minion'&&active.tags?.includes('projectile');
  const ramp=projectileHit?Math.max(0,Math.min(1,(travel-3.5)/3.5)):0;
  const distanceIncrease=projectileHit?modifiers.calculate(0,'longshot',p.skill.context)*ramp+
   modifiers.calculate(0,'adjacentAnimosity',p.skill.context)*(1-ramp):0;
  const pointBlank=projectileHit&&p.skill.source==='attack'&&(p.skill.pointBlank||player.rules?.pointBlank)?
   Math.max(.7,1.3-(travel/14)*.6):1;
  let s={...p.skill,increasedProjectileDamage:(p.skill.increasedProjectileDamage??0)+chainBonus+pierceBonus,damageMultiplier:(p.skill.damageMultiplier??1)*mult,
   elementalOverloadActive:player.rules?.elementalOverload&&(overloadUntil.get(p.skill.id)??0)>time,
   hitDamageMultiplier:(p.skill.hitDamageMultiplier??1)*pointBlank,
   increasedHitDamage:(p.skill.increasedHitDamage??0)+distanceIncrease,
   criticalChance:p.phaseDone&&active.sourceKey==='IceSpear'?Math.min(1,p.skill.criticalChance*7):p.skill.criticalChance,
   criticalMultiplier:(p.skill.criticalMultiplier??1.5)+(p.phaseDone&&active.sourceKey==='IceSpear'?.3:0)};
  const ailments=ailmentStats(env?.nearbyAilments?.(target)??target,time);
  const result=resolveAttackImpact({attacker:{...p.attacker,accuracy:player.accuracy,baseAccuracy:player.baseAccuracy,increasedAccuracy:player.increasedAccuracy,maximumLife:player.maximumLife,life:player.life,rules:p.leechProxy==='minion'?{...player.rules,perfectAgony:false}:player.rules},target:{...target,defence:defenceDuringAilments(target,time,ailments),brittle:ailments.baseCriticalChanceTaken},skill:s,modifiers,rolls:p.rolls,combatTime:time});
  let t={...result.target,defence:target.defence};delete t.brittle;
  const avoidIgnite=target.ailmentAvoidance?.ignite??0;
  if(result.ignite&&(avoidIgnite>=1||(avoidIgnite>0&&random()<avoidIgnite)))result.ignite=null;
  const source=p.leechProxy??'player';
  const payload={owner:'player',target:target.id,skill:s.id,tags:s.context?.tags,
   parentId:p.castId,rootId:p.castId,damage:result.mitigation?.total??0};
  const attempt=combatEvents.emit('onAttackAttempt',source,payload);
  const cause={...payload,parentId:attempt.id,rootId:attempt.rootId};
  if(!result.hit.hit)return t;
  if(result.mitigation?.blocked){
   const block=combatEvents.emit('onBlock',target.id,{...cause,target:source,owner:target.id});
   if(result.mitigation.total>0)combatEvents.emit('onDamageTaken',target.id,{...cause,target:source,owner:target.id,parentId:block.id});
   return t;
  }
  const ctx={player,foe:t,projectile:p,result,time,env};
  const hitEvent=combatEvents.emit('onHit',source,cause,ctx);
  t={...t,lastHitEvent:hitEvent.id,lastHitRoot:hitEvent.rootId,lastHitSkill:s.id,lastHitSource:source,lastHitTags:s.context?.tags};
  const child={...cause,parentId:hitEvent.id};
  if(result.hit.critical)combatEvents.emit('onCrit',source,child,ctx);
  if(result.mitigation.total>0)combatEvents.emit('onDamageTaken',target.id,{...child,owner:target.id,target:source});
  if(player.rules?.elementalEquilibrium&&elements.some(type=>result.damage?.[type]>0))
   t=elementalEquilibrium(t,result.damage,time);
  if(active.cull&&t.life>0&&t.life<=t.maximumLife*.1)t={...t,life:0};
  if(t.life<=0)t.chargeOnKill=active.charges;
  const origin={parentId:hitEvent.id,rootId:hitEvent.rootId,skill:s.id,tags:s.context?.tags,source};
  const added=(type,rate,duration,key,stack=false)=>{
   if(!(rate>0))return;
   t={...t,dots:[...(t.dots??[]).filter(x=>stack||x.key!==key),{type,key,rate,start:time,end:time+duration,origin}]};
  };
  const bleed=bleedApplication({result,skill:s,player,modifiers,time,mult,chainBonus,pierceBonus,minion:p.leechProxy==='minion',random});
  if(bleed)t={...t,dots:[...(t.dots??[]),{...bleed,origin}]};
  const poison=poisonApplication({result,skill:s,player,modifiers,time,mult,chainBonus,pierceBonus,minion:p.leechProxy==='minion',random});
  if(poison)t={...t,dots:[...(t.dots??[]),{...poison,origin}]};
  if(active.drain&&!player.rules?.avatarFire){added('chaos',skillDotRate(active.baseDot*(active.gemDotScale??1)*mult,'chaos',modifiers,p.skill.context),active.duration,'essence-drain');if(!active.noHeal&&player.life>0)player.life=recover(player,'life',active.baseDot*.025).life;}
  const report=(ailment,effect,duration)=>combatEvents.emit('onAilment',source,{...child,ailment,effect,duration});
  if(bleed)report('bleed',bleed.rate,bleed.end-time);
  if(poison)report('poison',poison.rate,poison.end-time);
  if(result.ignite)report('ignite',result.ignite.rate,result.ignite.duration);
  t=applyElementalHit(t,result,s,modifiers,time,random,report);
  if(active.ensnare&&!p.secondary&&(p.pierce??0)===0&&(p.chain??0)===0&&(p.fork??0)===0)t={...t,ensnaredUntil:time+1.5};
  return {...t,ignites:[...(t.ignites??[]),...(result.ignite?[{rate:result.ignite.rate,start:time,end:time+result.ignite.duration,origin,radius:modifiers.calculate(0,'igniteProliferationRadius',s.context)}]:[])]};
 },onHitEffect(p,target,env){
  const a=p.skill.active;
  if(!authorizedDamage(p,env.player))return;
  if(p.skill.phantasm&&!p.fragment&&target.life<=0&&env.time>phantasmAt&&random()<.55){
   phantasmAt=env.time+.25;const origin={x:target.x,y:target.y};
   // A summoned minion fires its own spell; never reuse its summoner's bow crit profile.
   const phantasmSkill={...p.skill,id:'phantasm',source:'spell',baseDamage:{physical:8+(a.level??1)*2},conversion:[],
    baseCriticalChance:.05,criticalChance:.05,criticalMultiplier:1.5,
    context:{...p.skill.context,localSources:[],tags:['spell','physical','projectile','minion']},active:{tags:['spell','physical','projectile'],sourceKey:'Phantasm'},damageMultiplier:.85,igniteChance:0};
   const mk=(source,aim)=>{const direction=bearing(source,aim);return [{...p,...source,dx:Math.cos(direction),dy:Math.sin(direction),
    skill:phantasmSkill,rolls:rolls(),leechProxy:'minion',speed:19,remainingRange:10,pierce:Infinity,canReturn:false,pulseEvery:0,hitIds:[],volley:undefined,
    noCollision:false,burst:0,nova:0,fragment:true,color:'#c4d6cb'}];};
   env.addField({...origin,deploy:'phantasm',mk,radius:.28,color:'#c4d6cb',next:env.time+.15,pulseEvery:.60,until:env.time+4});
  }
  if(p.secondary)return;
  if(p.skill.windburst&&walked>=10){walked=0;const q={...p,pulseEvery:0,fragment:true,skill:skillDamage(p.skill,.8)};for(const shot of radial(q,6,p.speed*.18,p.heading))env.spawn(shot);paintDormant(p,env,1.65,.2);}
  if(a.groundOnImpact)field(p,env,a.ground);
  if(a.fuse){
   const prior=env.findField(f=>f.fuseTarget===target.id);
   if(prior){prior.stacks++;if(prior.stacks>=20)prior.next=env.time;}
   else env.addField({...p,radius:.55,fuseTarget:target.id,stacks:1,next:env.time+1,pulseEvery:1.1,until:env.time+1.04});
  }
  if(a.shieldShard&&!p.fragment){
   for(const shot of radial({...p,chain:0,pierce:0,canReturn:false,fragment:true,skill:skillDamage(p.skill,.64)},a.shieldShard,p.speed*.28,p.heading+.3)){
    env.spawn({...shot,hitIds:[target.id]});
   }
  }
  if(a.explodeOnSplit&&p.split>0)detonate(p,env,target.id,.75);
  if(a.splash==='lightning'){
   const list=targetWithin(env,target,1.8).filter(e=>e.id!==target.id).sort((x,y)=>distance(target,x)-distance(target,y)).slice(0,3);
   for(const e of list)env.hit(e,{...p,secondary:true});
   env.addField({x:target.x,y:target.y,radius:1.8,color:p.color,until:env.time+.13,visual:true});
  }else if(a.splash==='cone'){
   for(const e of targetWithin(env,target,2.25)){
    if(e.id===target.id)continue;
    const dx=e.x-target.x,dy=e.y-target.y,d=Math.hypot(dx,dy)||1;
    if((dx*p.dx+dy*p.dy)/d>=.60)env.hit(e,{...p,secondary:true});
   }
   env.addField({x:p.x+p.dx,y:p.y+p.dy,radius:1.3,color:p.color,until:env.time+.19,visual:true});
  }else if(a.splash==='elemental')detonate(p,env,target.id,1,a.areaRadius);
  else if(a.splash==='cluster'||a.splash==='tight-cluster'){
   for(let i=0;i<4;i++){
    const t=i*TAU/4+(p.age??0)*11;
    detonate({...p,x:p.x+Math.cos(t)*(a.splash==='tight-cluster'?.55:1.1),y:p.y+Math.sin(t)*(a.splash==='tight-cluster'?.55:1.1)},env,null,.60,1.10);
   }
  }
 },onTerminate(p,target,env){
  const a=p.skill.active;
  if(p.nova)return radial({...p,noCollision:false,canReturn:p.skill.canReturn},p.nova,p.speed*(a.projectileLifetime??.85));
  if(a.splitOnEnd&&!target&&p.split>0&&!p.returning)return radial(p,p.split,p.speed*.26,Math.atan2(p.dy,p.dx)).map(q=>({...q,split:0}));
  if(p.tornadoStage&&p.burst){
   const payload=p.tornadoStage==='payload',duration=.30;
   env.addField({x:p.x,y:p.y,tornadoImpact:true,color:p.color,visual:true,start:env.time,until:env.time+duration,duration});
   const phase=random()*TAU,gap=TAU/p.burst;
   const speed=payload?p.speed/.68:p.speed;
   return radial({...p,speed,fragment:true,tornadoStage:'secondary',pierce:Number.isFinite(p.skill.pierce)?p.skill.pierce:
    p.skill.extraPierce,fork:p.skill.fork,chain:p.skill.chain,split:p.skill.split,canReturn:p.skill.canReturn},p.burst,speed*.34,phase)
    .map((q,i)=>{
     const heading=phase+(i+(payload?0:(random()-.5)*.56))*gap;
     return {...q,heading,dx:Math.cos(heading),dy:Math.sin(heading),distanceTravelled:p.distanceTravelled,returnVolley:q.volley};
    });
  }
  if(p.burst)return radial(p,p.burst,p.speed*.34,Math.atan2(p.dy,p.dx)+.25);
  if(a.explosion&&!a.fuseGround)detonate(p,env,null,1,a.explosion);
  if(a.fuseGround&&!a.ground)env.addField({...p,radius:a.explosion,groundBomb:true,next:env.time+.32,until:env.time+.36,pulseEvery:1});
  if(a.ground&&(!a.groundOnImpact||!target))field(p,env,a.ground);
  if(a.bladeRemains)paintDormant(p,env,.22,2.8);
  if(a.thunder)env.addField({...p,radius:2.35,skill:p.skill,leechProxy:p.leechProxy,rolls:p.rolls,attacker:p.attacker,thunder:true,stages:0,inside:false,next:env.time+.25,until:env.time+10,pulseEvery:.25});
  if(p.skill.voidstorm){
   env.addField({...p,type:'void',radius:1.6,skill:p.skill,leechProxy:p.leechProxy,next:env.time+.10,until:env.time+1.6,pulseEvery:.18,color:'#c3a0e3'});
  }
  if(a.anomaly)env.addField({...p,radius:1.45,groundBomb:true,next:env.time+.45,until:env.time+.50,pulseEvery:1});
  if(a.storm)env.addField({...p,radius:.42,storm:true,next:env.time+.45,until:env.time+2.6,pulseEvery:a.stormRate??.50});
  if(a.burstAfterExplosion&&!p.fragment)for(const shot of radial({...p,fragment:true,bounces:0,skill:skillDamage(p.skill,.65)},a.burstAfterExplosion,p.speed*.18,p.heading))env.spawn(shot);
  if(a.corpse)env.addField({x:p.x,y:p.y,radius:.33,color:'#a48069',until:env.time+7,visual:true});
  if(a.catch&&p.returning)env.player.caughtBlades=Math.min(30,(env.player.caughtBlades??0)+1);
  if(a.bounce&&!p.fragment&&p.bounces>0){
   const target=nearestEnemy(p,env.enemies,8);
   const angle=target&&distance(p,target)>.6?bearing(p,target):Math.atan2(p.dy,p.dx);
   return [{...p,dx:Math.cos(angle),dy:Math.sin(angle),remainingRange:target?Math.max(1,distance(p,target)):4,bounces:p.bounces-1}];
  }
  return [];
 },onPulse(p,env){
  if(p.visual)return;
  if(p.deploy){
   const range=['totem','mirage'].includes(p.deploy)?11:7;
   if(p.retaliate){const near=nearestEnemy(p,env.enemies,2.5);
    if(near){const q=p.template;detonate({...q,x:near.x,y:near.y,skill:{...q.skill,baseDamage:{fire:q.skill.baseDamage.fire??13}}},env,null,1,1.35);}
   }
   const source=p.deploy==='archer'?env.player:p;
   const aim=nearestEnemy(source,env.enemies,range);
   if(aim&&(!['mine','trap'].includes(p.deploy)||!p.used)){
    p.used=true;
    for(const shot of p.mk(source,aim,env.enemies))env.spawn(shot);
   }
   return;
  }
  const a=p.skill.active;
  if(p.fuseTarget){
   const target=env.enemies.find(e=>e.id===p.fuseTarget);
   const s=a.stats??{};
   const added=((s.explosive_arrow_explosion_minimum_added_fire_damage??20)+(s.explosive_arrow_explosion_maximum_added_fire_damage??30))/2;
   const ps={...p.skill,baseDamage:{...p.skill.baseDamage,fire:(p.skill.baseDamage.fire??0)+added},damageMultiplier:p.skill.damageMultiplier*(1+.12*p.stacks)};
   detonate({...p,x:target?.x??p.x,y:target?.y??p.y,skill:ps},env,null,1,1.45+Math.min(1,p.stacks*.15));return;
  }
  if(p.groundBomb){detonate(p,env,null,1,p.radius);return;}
  if(p.thunder){
   const inStorm=distance(p,env.player)<p.radius;
   if(inStorm){p.inside=true;p.stages=Math.min(4,p.stages+1);}
   else if(p.inside){if(p.stages>=4)detonate(p,env,null,4,p.radius);p.until=env.time;}
   for(const e of targetWithin(env,p,p.radius)){const i=env.enemies.indexOf(e);env.enemies[i]=applyStatus(e,'blind',p.skill.id,env.time,.32);}
   return;
  }
  if(p.fuseGround&&p.until-env.time<.25){detonate(p,env,null,.80,p.radius);p.fuseGround=false;}
  if(p.storm){
   const other=env.findField(f=>f.storm&&f!==p&&distance(p,f)>.25&&distance(p,f)<7.5);
   if(other){
    for(const e of env.enemies)if(e.life>0&&segmentDistance(e,p,other)<.50)env.hit(e,{...p,secondary:true});
    env.addField({...p,visual:true,beamTo:{x:other.x,y:other.y},until:env.time+.16});
   }
   return;
  }
  if(a.trailGround&&!p.type){field(p,env,a.ground);return;}
  if(a.flightFork&&!p.fragment){
   const tier=p.flightForkTier??0;if(tier>=3)return;
   for(const shot of radial({...p,fragment:false,heading:p.heading,pulseEvery:tier<2?.12:0,flightForkTier:tier+1,skill:skillDamage(p.skill,.8)},2,p.speed*.29,p.heading+.25))env.spawn(shot);
   return;
  }
  if(a.shards&&!p.fragment){
   if(a.radiation)return;
   const q={...p,pulseEvery:0,fragment:true,canReturn:false,skill:skillDamage(p.skill,a.sourceKey.startsWith('EyeOfWinter')?1:.50)};
   for(const shot of radial(q,a.shards,Math.max(2,p.speed*.30),p.age*7.5+p.heading))env.spawn(shot);
   return;
  }
  const radius=p.pulseRadius??p.radius??1.2,dotScale=a.gemDotScale??1;
  for(const e of targetWithin(env,p,radius)){
   if(p.type==='void')applyDot(p,e,env,'chaos',11, .21,false);
   else if(p.type==='cold'){const i=env.enemies.indexOf(e);env.enemies[i]={...e,groundChillUntil:env.time+.3,chilledUntil:Math.max(e.chilledUntil??0,env.time+.3)};if(a.baseDot>0)applyDot(p,e,env,'cold',a.baseDot*dotScale,.25);}
   else if(p.type==='fire')applyDot(p,e,env,'fire',Math.max(5,a.baseDot)*dotScale,.27,false);
   else if(p.type==='chaos'){
    applyDot(p,e,env,'chaos',Math.max(4,a.baseDot)*dotScale,.23,false);
    if(a.wither){const i=env.enemies.findIndex(t=>t.id===e.id);env.enemies[i]={...env.enemies[i],witherUntil:env.time+.4};}
   }
   else if(a.radiation)applyDot(p,e,env,'fire',a.baseDot*dotScale,a.duration,false);
   else if(a.trailDot)applyDot(p,e,env,'chaos',Math.max(a.baseDot,3)*dotScale,.58,false);
   else if(a.sourceKey.startsWith('BallLightning')){
    if(!p.skill.pulseHits)p.skill.pulseHits=new Map();
    if((p.skill.pulseHits.get(e.id)??-Infinity)>env.time- .149)continue;
    p.skill.pulseHits.set(e.id,env.time);env.hit(e,{...p,secondary:true,rolls:rolls()});
   }
   else env.hit(e,{...p,secondary:true});
  }
 }};
}
