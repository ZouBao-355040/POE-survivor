import {spreadSources,nearbyAilments,ailmentRemains,spreadOnKill} from './ailment-spread.mjs';
import {syncInfluences} from './combat-utilities.mjs';
import {fieldFloor,fieldCamera,followFieldCamera,partitionEnemies,constrainField} from './field-space.mjs';
import {ailmentStats,defenceDuringAilments} from './elemental-ailments.mjs';
import {ModifierStore,modifierSource} from './modifiers.mjs';
import {defaultRandom} from './random.mjs';
import {recordFieldExploration,coastGrid} from './coast-layout.mjs';
import {beltMovementSpeed,chargesForMonster} from './flasks.mjs';
import {refreshPlayerStatuses,statusValue} from './status-effects.mjs';
import {chargeEffects} from './charges.mjs';
import {characterExperience} from './monster-level.mjs';
import {tickLifeRecharge,interruptLifeRecharge} from './life-recharge.mjs?v=0.5.22';
import {integrateBleed} from './bleed.mjs?v=0.5.21';
import {aimEnemyArrow,launchEnemyArrow,moveEnemyArrows,enemyArrowLimit} from './enemy-arrows.mjs?v=0.5.16';
import {damageProxy,queueHitRecoup,recoverOnKill,tickHitRecoup} from './combat-recovery.mjs?v=0.5.18';
import {advancePlayerLeech} from './player-leech.mjs?v=0.5.18';
import {collectGold} from './gem-shop.mjs';
import {advanceFlaskRecovery,autoFlasks} from './flasks.mjs?v=0.5.35';
import {clipEnemyBodies,distance,moveToward,nearestEnemy,spawnEnemy} from './world.mjs';
import {stepProjectiles} from './projectile.mjs?v=0.5.7';
import {igniteIntervals} from './ignite.mjs?v=0.5.27';
import {mitigateDot,integrateDot} from './dot.mjs?v=0.5.21';
import {applyDamage,recover,recoveryLimit} from './resources.mjs?v=0.5.18';
import {resolveAttackImpact} from './combat.mjs?v=0.5.34';
import {rechargeShield} from './recovery.mjs';
import {agnosticStep,tickGhostShrouds,consumeGhostShroud,recordDivineShieldHit,tickDivineShield} from './keystones.mjs?v=0.5.18';
import {grantExperience} from './progression.mjs';
export function stepWorld(state,dt,{direction={x:0,y:0},combatEvents,spawnInterval=2,spawnRadius=12,enemyStats,random=defaultRandom,modifiers=new ModifierStore(),onImpact,onFire,castPlan,manualRequest,buttonAttack,onTerminate,onPulse,onTick,onHitEffect,steer,onMove,addSouls,charges,updateCharges,momentum,manaRegen=0,baseManaRegen=manaRegen,enemyModifiers,experienceRequired,deferLoot=false,constrain}={}){
 if(!Number.isFinite(dt)||dt<0||dt>.05)throw new RangeError('World step must be between 0 and 50ms');
 if(state.paused||state.dead)return {...state,events:[]};
 combatEvents?.advance(dt);
 if(updateCharges)updateCharges(state.time??0);else charges?.snapshot(state.time??0);
 const layout=state.encounter?.layout;
 const spatialField=state.zone==='beach'||state.zone==='practice'||state.encounter?.mode==='exploration';
 const priorCamera=spatialField?(layout==='coast'?state.encounter.camera:state.fieldCamera)??fieldCamera(state):null;
 let fieldSpatial,frozenCasts=[];
 if(spatialField){
  const previouslySleeping=layout==='coast'?state.encounter.sleeping:state.fieldSleeping;
  const all=[...state.enemies,...(previouslySleeping??[])],now=state.time??0;
  fieldSpatial=partitionEnemies(all,state.player,priorCamera,now);
  const asleep=new Set(fieldSpatial.sleeping.map(enemy=>enemy.id));
  const woke=new Map(all.filter(enemy=>enemy.sleepSince!==undefined&&!asleep.has(enemy.id)).map(enemy=>[enemy.id,now-enemy.sleepSince]));
  const casts=[];
  for(const cast of state.enemyCasts??[]){
   if(asleep.has(cast.source))frozenCasts.push(cast);
   else casts.push(woke.has(cast.source)?{...cast,impactAt:cast.impactAt+woke.get(cast.source)}:cast);
  }
  state={...state,enemies:fieldSpatial.active,enemyCasts:casts};
  constrain??=((from,to,radius)=>constrainField(state,from,to,radius));
 }
 let flasks=state.flasks;
 let player={...state.player},enemies=state.enemies.map(e=>({...e})),projectiles=[],events=[];
 let time=state.time??0,nextSpawn=state.nextSpawn??0,nextId=state.nextId??0;
 refreshPlayerStatuses(player,time,modifiers,true);
 const flaskSpeed=beltMovementSpeed(player,flasks);
 const momentumSpeed=momentum?.movementSpeed(time)??0;
 if(flaskSpeed)modifiers.replace('flask:movement',[{stat:'movementSpeed',kind:'increased',value:flaskSpeed}]);
 else modifiers.remove('flask:movement');
 if(momentumSpeed)modifiers.replace('buff:momentum',[{stat:'movementSpeed',kind:'increased',value:momentumSpeed}]);
 else modifiers.remove('buff:momentum');
 const length=Math.hypot(direction.x,direction.y);
 if(length){
  momentum?.move();
  const totems=player.movePerTotem?(state.fields??[]).filter(f=>f.deploy==='totem'&&f.totemGroup&&f.until>time+1e-9).length:0;
  const stepSpeed=player.speed+(player.moveBase??player.speed)*(player.movePerTotem??0)*totems;
  const speed=modifiers.calculate(stepSpeed,'movementSpeed');
  onMove?.(stepSpeed*dt);player.x+=direction.x/length*speed*dt;player.y+=direction.y/length*speed*dt;
  if(spatialField&&!modifiers.calculate(0,'phasing'))Object.assign(player,clipEnemyBodies(state.player,player,enemies,coastGrid.playerRadius,time));
  if(constrain)Object.assign(player,constrain(state.player,player));
 }
 player.moving=player.x!==state.player.x||player.y!==state.player.y;
 if(enemyStats&&spawnInterval>0)while(nextSpawn<=time){enemies.push(spawnEnemy('enemy-'+nextId++,player,random()*Math.PI*2,spawnRadius,enemyStats));nextSpawn+=spawnInterval;}
 if(Number.isFinite(player.maximumMana))player.mana=Math.min(player.maximumMana-(player.reservedMana??0),(player.mana??0)+(manaRegen+modifiers.calculate(baseManaRegen,'manaRegeneration')-baseManaRegen)*dt);
 const warcryRegen=player.warcryUntil>time?player.maximumLife*(player.warcryRegen??0)*Math.min(dt,player.warcryUntil-time):0;
 const regenerated=(player.lifeRegen??0)*dt+warcryRegen;
 if(Number.isFinite(player.maximumLife)&&player.life>0&&regenerated>0)player.life=recover(player,'life',regenerated).life;
 player=tickLifeRecharge(player,time,dt);
 if(player.maximumEnergyShield>0){
  const previous=Math.min(player.maximumEnergyShield,player.energyShield??0);
  player.energyShield=previous;
  const since=time+dt-(player.shieldInterruptedAt??0);
  // In Survivor, Eternal Youth redirects the recharge even when Vaal Pact blocks life recovery.
  const charged=player.rules?.ghostReaver||player.rules?.eternalYouth?previous:rechargeShield(previous,player.maximumEnergyShield,since,dt,{delay:player.esRechargeDelay??2,rate:player.esRechargeRate??1/3});
  const recharged=recover(player,'energyShield',charged-previous).energyShield;
  if(recharged>previous&&!player.shieldCharging){player.shieldRechargeStarted=time+dt;player.shieldCharging=true;}
  player.energyShield=recharged;
  player=recover(player,'energyShield',(player.esRegen??0)*dt);
  if(player.energyShield>=recoveryLimit(player,'energyShield'))player.shieldCharging=false;
 }
 player=tickDivineShield(player,time,dt);
 if(player.rules?.agnostic)player=agnosticStep(player,dt);
 player=tickHitRecoup(tickGhostShrouds(player,dt),dt);
 if(flasks)({player,flasks}=advanceFlaskRecovery(player,flasks,dt));
 advancePlayerLeech(player,dt);
 const sources=spreadSources(enemies,state.fields,time);
 const withNearbyAilments=(enemy,at)=>sources.length?nearbyAilments(enemy,sources,at):enemy;
 const frozen=(enemy,at)=>withNearbyAilments(enemy,at).frozenUntil>at;
 enemies=enemies.map(e=>{
  e=syncInfluences(player,e,time,modifiers);
  let target=e;
  const nearby=withNearbyAilments(e,time);
  const ailments=ailmentStats(nearby,time);
  const actionSpeed=Math.min(ailments.actionSpeed,e.groundChillUntil>time?.9:1);
  const speed=e.engaged===false||frozen(e,time)||e.arrowWindingUntil>time?0:statusValue(e,time,e.speed??0,'movementSpeed')*actionSpeed*(e.ensnaredUntil>time?.7:1);
  const retreating=!!(e.packHome&&distance(e.packHome,player)>11);
  const destination=retreating?e.packHome:player;
  const stop=retreating?.35:e.attackRange??.5;
  const movingUntil=time+(speed>0?Math.min(dt,Math.max(0,distance(e,destination)-stop)/speed):0);
  const defence=defenceDuringAilments(e,time,ailments);
  for(const i of igniteIntervals(nearby.ignites??[],time,time+dt)){
   if(target.life<=0)break;
   const rates=mitigateDot({fire:i.rate},defence);
   target=applyDamage(target,Object.fromEntries(Object.entries(rates).map(([k,v])=>[k,v*(i.end-i.start)])),target.rules).state;
   if(target.life<=0)target.dotOrigin=i.origin;
  }
  if(target.life>0){
   const dots=e.dots??[],bleeds=dots.filter(i=>i.key==='bleed');
   const damage=integrateDot(dots.filter(i=>i.key!=='bleed').map(i=>i.type==='chaos'&&e.witherUntil>time?{...i,rate:i.rate*1.15}:i),time,time+dt,defence);
   damage.physical+=integrateBleed(bleeds,time,time+dt,movingUntil,defence);
   target=applyDamage(target,damage,target.rules).state;
   if(target.life<=0){
    // Simultaneous effects retain a stable cause. Strongest eligible contribution wins ties by application order.
    const active=dots.filter(i=>i.start<time+dt&&i.end>time&&i.rate>0);
    const amount=i=>i.key==='bleed'?integrateBleed([i],time,time+dt,movingUntil,defence):integrateDot([i],time,time+dt,defence)[i.type];
    target.dotOrigin=active.map(i=>({effect:i,damage:amount(i)})).filter(x=>x.damage>0).sort((a,b)=>b.damage-a.damage)[0]?.effect.origin;
   }
  }
  if(e.life>0&&target.life<=0){target.killCredit='player-dot';player=recoverOnKill(player);}
  target={...target,dots:(e.dots??[]).filter(i=>i.end>time+dt),ignites:(e.ignites??[]).filter(i=>i.end>time+dt)};
  if(target.life<=0)return target;
  const haste=target.packId!==undefined&&enemies.some(ally=>ally.hasteAura&&ally.life>0&&ally.packId===target.packId&&distance(ally,target)<=4);
  const moved=moveToward(target,destination,speed*(haste?1.15:1),dt,stop);
  return {...moved,...(constrain?constrain(target,moved,target.radius):null),retreating};
 });
 const hit=(e,p,sourcePlayer=player)=>{const i=enemies.findIndex(t=>t.id===e.id);if(i<0||enemies[i].life<=0)return;const before=enemies[i].life+(enemies[i].energyShield??0);if(onImpact){const t=enemies[i];const next=onImpact(t,p,time+dt,sourcePlayer,env);if(next.life<=0){const owned=!damageProxy(p);next.killCredit=owned?'player-hit':'proxy-hit';if(owned)Object.assign(sourcePlayer,recoverOnKill(sourcePlayer));}enemies[i]=next;}if(enemies[i].engaged===false&&before>enemies[i].life+(enemies[i].energyShield??0))enemies[i].engaged=true;onHitEffect?.(p,enemies[i],env);events.push({type:'impact',target:e.id,skill:p.skill?.id,x:e.x,y:e.y,damage:Math.max(0,before-Math.max(0,enemies[i].life)-(enemies[i].energyShield??0)),element:p.skill?.context?.tags.find(t=>['fire','cold','lightning','chaos'].includes(t))});};
 const env={player,enemies,hit,time:time+dt,nearbyAilments:sources.length?target=>nearbyAilments(target,sources,time+dt):null};
 const fields=[],spawned=[];
 env.spawn=p=>spawned.push(p);
 env.findField=filter=>fields.find(filter)??state.fields?.find(f=>f.until>time&&filter(f));
 env.activeFields=filter=>fields.filter(f=>f.until>time&&filter(f));
 env.removeField=field=>{const i=fields.indexOf(field);if(i>=0)fields.splice(i,1);};
 env.addField=field=>fields.push(field);
 for(const field of state.fields??[]){
  if(field.until<=time)continue;
  if(field.next<=time){let updated={...field};if(field.moving){const aim=nearestEnemy(field,enemies,5);if(aim)updated=moveToward(field,aim,1.4,field.pulseEvery);}onPulse?.(updated,env);fields.push({...updated,next:field.next+field.pulseEvery});}
  else fields.push(field);
 }
 projectiles=stepProjectiles(state.projectiles,dt,{enemies,player,impact:hit,steer:(p,dt)=>steer?.(p,dt,enemies,player)??p,pulse:p=>onPulse?.(p,env),terminate:(p,e)=>onTerminate?.(p,e,env)});
 onTick?.(env,dt);
 const projectilesSpawnedBeforeCast=spawned.length;
 projectiles.push(...spawned);

 const enemyCasts=[];
 let enemyArrows=state.enemyArrows??[];
 if(enemyModifiers){
  const rollHit=(attacker,skill)=>{
   const outgoing=ailmentStats(withNearbyAilments(attacker,time+dt),time+dt).outgoingDamage;
   if(outgoing!==1)skill={...skill,hitDamageMultiplier:(skill.hitDamageMultiplier??1)*outgoing};
   const end=charges?.defensiveEffects?.(time+dt)??chargeEffects(charges?.snapshot(time+dt));
   const def=player.defence??{};
   const defenceContext={localSources:[modifierSource('charges:endurance',[
    {stat:'additionalPhysicalReduction',kind:'flat',value:end.additionalPhysicalReduction},
    {stat:'additionalElementalReduction',kind:'flat',value:end.additionalElementalReduction}])]};
   const takenAs=modifiers?.damageTakenAs({tags:[skill.source,skill.attackKind].filter(Boolean)})??[];
   const result=resolveAttackImpact({attacker,target:{...player,defence:{...def,hitTakenMultipliers:[...(def.hitTakenMultipliers??[]),modifiers.calculate(1,'hitDamageTaken')],takenAs:[...(def.takenAs??[]),...takenAs],
    additionalPhysicalReduction:modifiers.calculate(def.additionalPhysicalReduction??0,'additionalPhysicalReduction',defenceContext),
    additionalElementalReduction:modifiers.calculate(def.additionalElementalReduction??0,'additionalElementalReduction',defenceContext)}},skill,modifiers:enemyModifiers,combatTime:time+dt,
    rolls:{critical:random(),confirmation:random(),block:random(),ignite:random(),...(skill.source==='spell'&&(player.defence?.suppressionChance>0||player.defence?.spellDodge>0)?{suppress:random(),suppressRetry:random()}:{})}});
   if(result.rechargeInterrupted&&!(player.rules?.wickedWard&&player.shieldCharging&&time+dt-player.shieldRechargeStarted<4)){
    result.target.shieldInterruptedAt=time+dt;result.target.shieldCharging=false;
   }
   result.target.defence=def;
   const affected=interruptLifeRecharge(player,result.target,time+dt);
   player=recordDivineShieldHit(consumeGhostShroud(queueHitRecoup(player,affected),result),result,time+dt);
   if(combatEvents){
    const payload={target:'player',skill:skill.id??skill.attackKind??skill.source,tags:skill.context?.tags,damage:result.mitigation?.total??0};
    const attempt=combatEvents.emit('onAttackAttempt',attacker.id,payload);
    const child={...payload,parentId:attempt.id,rootId:attempt.id};
    if(result.hit.hit){
     if(result.mitigation?.blocked)combatEvents.emit('onBlock','player',{...child,target:attacker.id},{player,foe:attacker,time:time+dt});
     else{
      const landed=combatEvents.emit('onHit',attacker.id,child);
      if(result.hit.critical)combatEvents.emit('onCrit',attacker.id,{...child,parentId:landed.id});
     }
     if(player.rage){const loss=Math.floor(Math.max(0,time+dt-player.rageLast-2)*10+1e-9);player.rage=Math.max(0,player.rage-loss);player.rageLast=time+dt;}
     if(payload.damage>0)combatEvents.emit('onDamageTaken','player',{...child,target:attacker.id});
    }
   }
   events.push({type:'enemyAttack',source:attacker.id,attackKind:skill.attackKind,hit:result.hit.hit,blocked:result.mitigation?.blocked??false,dead:result.dead??false});
  };
  const swept=moveEnemyArrows(enemyArrows,dt,state.player,player);
  enemyArrows=swept.active;
  for(const arrow of swept.contacts)if(player.life>0)rollHit(arrow.attacker,arrow.skill);
  for(const cast of state.enemyCasts??[]){
   if(cast.kind==='arrow-windup'){
    const archer=enemies.find(e=>e.id===cast.source&&e.life>0&&!frozen(e,time+dt));
    if(!archer||player.life<=0)continue;
    if(cast.impactAt>time+dt){enemyCasts.push(cast);continue;}
    if(enemyArrows.length<enemyArrowLimit){
     enemyArrows.push(launchEnemyArrow(cast,archer));
    }
    continue;
   }
   if(cast.impactAt>time+dt){enemyCasts.push(cast);continue;}
   if(player.life>0&&Math.hypot(cast.x-player.x,cast.y-player.y)<=cast.radius)
    rollHit(enemies.find(e=>e.id===cast.source)??{id:cast.source},{source:'spell',baseDamage:{[cast.element??'fire']:cast.damage},criticalChance:0,igniteChance:0});
  }
  for(const e of enemies){
   if(e.life<=0||player.life<=0||!e.attack||e.retreating||frozen(e,time))continue;
   const actionSpeed=Math.min(ailmentStats(withNearbyAilments(e,time),time).actionSpeed,e.groundChillUntil>time?.9:1);
   e.attackCooldown=Math.max(0,(e.attackCooldown??0)-dt*actionSpeed);
   if(e.engaged===false||e.attackCooldown!==0||Math.hypot(e.x-player.x,e.y-player.y)>(e.attackRange??.5)+1e-8)continue;
   e.attackCooldown=1/e.attack.attacksPerSecond;
   if(e.arrow){
    const aim=aimEnemyArrow(e,player,time+dt);
    e.arrowWindingUntil=aim.impactAt;
    enemyCasts.push(aim);
   }else if(e.fireCast){
    enemyCasts.push({x:player.x,y:player.y,source:e.id,impactAt:time+dt+e.fireCast.windup,...e.fireCast});
   }else rollHit(e,{...e.attack,attackKind:e.attack.attackKind??'melee'});
  }
 }else enemyCasts.push(...(state.enemyCasts??[]));
 let cooldown=Math.max(0,(state.cooldown??0)-dt);
 const target=nearestEnemy(player,enemies,player.attackRange??10);
 const skillCooldowns=(castPlan||buttonAttack)?Object.fromEntries(Object.entries(state.skillCooldowns??{})
  .filter(([,left])=>left>dt).map(([id,left])=>[id,left-dt])):null;
 const cast=(aim,options)=>{
  env.player=player;
  const shot=onFire(player,aim,time,enemies,env,options);
  if(!shot)return null;
  if(shot.deferred)return shot;
  player=shot.player??player;env.player=player;
  projectiles.push(...(shot.projectiles??[shot.projectile]));
  events.push({type:'fire',target:aim.id??null,skill:shot.skill,...(shot.visual?{visual:shot.visual}:{}),...(options?.manual?{manual:true}:{})});
  return shot;
 };
 if(player.life>0&&onFire){
  if(buttonAttack){
   const {pressed,linked}=buttonAttack,id=linked?.active.id;
   if(pressed&&(target||linked?.active.warcry||linked?.active.aura)&&(id?!skillCooldowns[id]:cooldown===0)){
    const shot=cast(target??player,{linked:linked??null,manual:true});
    if(shot&&!shot.deferred){if(id)skillCooldowns[id]=shot.cooldown;else cooldown=shot.cooldown;}
   }
  }else if(castPlan){
   if(manualRequest&&castPlan.manual&&!skillCooldowns[castPlan.manual.active.id]){
    const aim=target??{x:player.x+(manualRequest.x??1)*4,y:player.y+(manualRequest.y??0)*4};
    const shot=cast(aim,{linked:castPlan.manual,manual:true});
    if(shot)skillCooldowns[castPlan.manual.active.id]=shot.cooldown;
   }
   let attempted=0,fired=0;
   if(target)for(const linked of castPlan.auto){
    if(skillCooldowns[linked.active.id])continue;
    attempted++;
    const aim=nearestEnemy(player,enemies,player.attackRange??10);
    if(!aim)break;
    const shot=cast(aim,{linked,manual:false});
    if(shot){skillCooldowns[linked.active.id]=shot.cooldown;fired++;}
   }
   // Keep the original fallback for unequipped starters and unaffordable auto loadouts, never for a manual-only loadout.
   if(target&&cooldown===0&&!castPlan.manual&&(!castPlan.auto.length||(attempted===castPlan.auto.length&&!fired))){
    const shot=cast(target,{linked:null,manual:false});
    if(shot)cooldown=shot.cooldown;
   }
  }else if(cooldown===0&&target){
   const shot=cast(target);
   if(shot)cooldown=shot.cooldown;
  }
 }
 projectiles.push(...spawned.slice(projectilesSpawnedBeforeCast));
 if(player.life<=0)delete player.activeLeech;
 let progression=state.progression,flaskCharges=0;
 const dropped=[];
 const economy=Number.isSafeInteger(state.gold)&&!state.practice&&!deferLoot;
 for(const e of enemies.filter(e=>e.life<=0)){
  const remains=ailmentRemains(e,time+dt);if(remains)fields.push(remains);
  spreadOnKill(e,enemies,time+dt,modifiers,random);
  flaskCharges+=player.flaskLoadout?chargesForMonster(e):e.flaskChargeReward??1;
  if(economy&&player.life>0)dropped.push({x:e.x,y:e.y,amount:e.goldReward??1});
  const baseXP=e.experienceReward??0,earned=characterExperience(baseXP,progression?.level??1,e.monsterLevel);
  combatEvents?.emit('onKill',e.killCredit==='player-dot'?'player':e.lastHitSource??'player',{
   owner:'player',target:e.id,tags:e.lastHitTags,skill:e.lastHitSkill,parentId:e.lastHitEvent,rootId:e.lastHitRoot,...(e.killCredit==='player-dot'?e.dotOrigin:null),
   kind:e.killCredit==='player-dot'?'dot':'hit'},{chargeOnKill:e.chargeOnKill,player,foe:e,time:time+dt});
  events.push({type:'kill',target:e.id,credit:e.killCredit,experience:baseXP,
   ...(e.monsterLevel?{monsterLevel:e.monsterLevel,characterExperience:earned}:{}),gold:e.goldReward??1,boss:!!e.boss,x:e.x,y:e.y,name:e.name,rarity:e.rarity});
  addSouls?.(1,time+dt);
  if(experienceRequired)progression=grantExperience(progression??{},earned,experienceRequired);
 }
 if(flasks){
  // Battle time, not wall time: pausing stops both recovery and charge clocks.
  const periods=Math.floor((time+dt+1e-8)/3)-Math.floor((time+1e-8)/3);
  const result=autoFlasks(player,flasks,flaskCharges,periods);flasks=result.flasks;
  delete player.pendingLifeFlaskCharges;
  for(const resource of result.used){
   const fraction=player.flaskLoadout&&resource!=='life'?0:player.flaskConfig?.lifeOnUse??0;
   if(fraction>0)player=recover(player,'life',player.maximumLife*fraction);
   events.push({type:'flask',resource});
  }
 }else delete player.pendingLifeFlaskCharges;
 let wallet={};
 if(economy&&player.life>0){
  const collected=collectGold(player,state.goldDrops??[],dropped,{all:progression?.level>(state.progression?.level??1)});
  wallet={gold:state.gold+collected.amount,goldDrops:collected.remaining};
  if(collected.amount>0)events.push({type:'gold',amount:collected.amount});
 }
 if(combatEvents){
  for(const key of ['life','mana','energyShield']){
   const delta=(player[key]??0)-(state.player[key]??0);
   if(delta)combatEvents.emit('onResourceChange','player',{resource:key,delta,value:player[key]});
  }
  events.push(...combatEvents.frame);
 }
 const camera=spatialField?followFieldCamera(state,player,priorCamera,dt):null;
 const spatial=spatialField&&layout==='coast'?{encounter:{...state.encounter,sleeping:fieldSpatial.sleeping,camera}}:
  spatialField?{fieldSleeping:fieldSpatial.sleeping,fieldCamera:camera,
   fieldExploration:recordFieldExploration(state.fieldExploration,player,(x,y)=>fieldFloor(state,x,y))}:{};
 enemyCasts.push(...frozenCasts);
 return {...state,...spatial,...wallet,...(flasks?{flasks}:{}),progression,dead:player.life<=0,player,enemies:enemies.filter(e=>e.life>0),projectiles,fields,...(enemyCasts.length||state.enemyCasts?{enemyCasts}:{}),...(enemyArrows.length||state.enemyArrows?{enemyArrows}:{}),time:time+dt,nextSpawn,nextId,cooldown,...(skillCooldowns?{skillCooldowns}:{}),events};
}
