import {constrainField,fieldCamera} from './field-space.mjs';
import {coastPoint} from './coast-layout.mjs';
import {ModifierStore} from './modifiers.mjs';
import {defaultRandom} from './random.mjs';
import {coastCameraTarget,coastTier,recordCoastExploration,coastLandmarks,coastPacks,inCoastArena} from './coast-layout.mjs';
import {strandRoute} from './twilight-strand.mjs';
import {newSpikeTrial,settleSpikes,trialLength} from './ascendancy-trial.mjs';
import {regionalEnemy,openingLevel} from './monster-level.mjs';
import {starterFlasks} from './flasks.mjs?v=0.5.35';
import {actOne,sideAt} from './act-one.mjs';
import {stepWorld} from './game-loop.mjs?v=0.5.35';

export const places=Object.freeze({beach:'絕望岩灘',town:'獅眼守望',trial:'暮光海灘',practice:'試射場'});
export const gate=strandRoute.gate;
export const hillockId='hillock';
const soulsDefault={range:.65,speed:1.6};
function shoreEnemy(id,x,y,life=12,options={}){
 const {speed=soulsDefault.speed,range=soulsDefault.range,physical=3,attacksPerSecond=.8,...extra}=options;
 return {id,x,y,life,maximumLife:life,evasion:0,accuracy:72,defence:{},speed,attackRange:range,radius:.38,experienceReward:7,
  attack:{baseDamage:{physical},attacksPerSecond,criticalChance:0},...extra};
}
export function openingBeach({guided=false}={}){
 const crowds=[
  [10.1,1.5,10],[14,-1.8,11],[17.8,2.8,11],[21,-2.7,12],[24.5,3.5,13],[28,-3.9,12],
  [30,1,13],[40.8,2.1,13],[44,-3.5,13],[45.5,4.8,15],[49.5,-1.8,15],[52.5,3.6,15],
  [55,-3.1,17],[57.7,4.7,16]
 ];
 const {x,y}=strandRoute.hillock;
 return [
  ...(!guided?[shoreEnemy('shore-1',strandRoute.exile.x+.8,1,9,{name:'飢餓的屍體',speed:1.36})]:[]),
  ...crowds.map(([x,y,life],i)=>shoreEnemy('shore-'+(i+2),x,y,life,{name:'溺屍',speed:1.55+(i%3)*.07,physical:3+Math.floor(i/6)})),
  shoreEnemy(hillockId,x,y,88,{boss:true,name:'西拉克',speed:1.38,range:1.15,physical:10,attacksPerSecond:.54,
   radius:.68,experienceReward:16,goldReward:0,flaskChargeReward:11,attackCooldown:.7})
 ].map(enemy=>({...regionalEnemy(enemy,openingLevel,{boss:enemy.boss,tutorial:true}),packHome:{x:enemy.x,y:enemy.y}}));
}
export const awakeHungryCorpse=()=>({...regionalEnemy(shoreEnemy('shore-1',strandRoute.exile.x+.8,1,9,{name:'飢餓的屍體',speed:1.36}),openingLevel,{tutorial:true}),packHome:{x:strandRoute.exile.x+.8,y:1}});

function clearTransientRecovery(player={}){
 const {activeLeech,ghostClock,ghostShrouds,lifeCharging,lifeRechargeStarted,lifeRechargeInterruptedAt,divineShieldHits,recoupEffects,lastAttackHit,flaskHitReadyAt,pendingLifeFlaskCharges,...rest}=player;return rest;
}
export function retryBeach(state){
 if(state.zone!=='beach'||!state.dead)return state;
 const survivors=new Set([...state.enemies,...(state.fieldSleeping??[])].filter(e=>e.life>0).map(e=>e.id));
 return {...state,fieldSleeping:[],fieldCamera:null,dead:false,paused:false,combatVisual:undefined,time:0,cooldown:0,skillCooldowns:{},
  enemies:openingBeach().filter(e=>survivors.has(e.id)),projectiles:[],fields:[],enemyCasts:[],enemyArrows:[],events:[],
  flasks:starterFlasks(),player:{...clearTransientRecovery(state.player),x:0,y:0,life:state.player.maximumLife,
   mana:state.player.maximumMana,energyShield:state.player.maximumEnergyShield??0}};
}
export function canEnterTown(state){
 return state.zone==='beach'&&!state.dead&&state.gateOpen===true&&Math.hypot(state.player.x-gate.x,state.player.y-gate.y)<=2.7;
}
export function stepBeach(state,dt,options){
 if(state.zone!=='beach'||state.paused||state.dead)return state;
 const tutorialBlocked=!!state.strand?.guided&&!options?.starterSkillReady;
 if(tutorialBlocked&&state.player.x>strandRoute.tutorialEdge)state={...state,
  player:{...state.player,...constrainField(state,state.player,{x:strandRoute.tutorialEdge,y:state.player.y})}};
 const next=stepWorld(state,dt,{...options,enemyStats:null,
  constrain:(from,to,radius)=>constrainField(state,from,to,radius,{tutorialBlocked:from===state.player&&tutorialBlocked}),
  // Bank opening-beach experience until the first town entry.
  experienceRequired:null});
 // Beach callers retain the full roster. Inactive entries carry their sleep timestamp
 // and stepWorld partitions them before any simulation or combat query.
 next.enemies.push(...next.fieldSleeping);
 next.fieldSleeping=[];
 const opened=next.events.some(e=>e.type==='kill'&&e.target===hillockId);
 if(!opened&&state.strand){
  const hillock=next.enemies.find(e=>e.id===hillockId&&(e.sleepSince===undefined||e.sleepSince===(state.time??0))&&!e.enraged&&e.life>0&&e.life<=e.maximumLife/2);
  if(hillock){
   next.enemies=next.enemies.map(e=>e===hillock?{...e,enraged:true,life:e.maximumLife,attackRange:1.5,
    attack:{...e.attack,baseDamage:{physical:14},attacksPerSecond:.66}}:e);
   next.events.push({type:'boss-phase',name:'西拉克拔出胸口的劍'});
  }
 }
 let gold=next.gold,goldDrops=next.goldDrops;
 if(opened){
  gold+=(goldDrops??[]).reduce((sum,d)=>sum+d.amount,0);goldDrops=[];
 }
 // Keep tutorial XP earned so the town is not a progression reset.
 const beachXP=(state.beachXP??0)+next.events.filter(e=>e.type==='kill').reduce((sum,e)=>sum+(e.characterExperience??e.experience??0),0);
 return {...next,gold,goldDrops,gateOpen:!!(state.gateOpen||opened),beachXP};
}

export const coastRules=actOne[0];
export const coastBossId='coast-boss';
export function trialBudget({packs,packSize},{extraPacks=0,increasedPackSize=0}={}){
 const modifiers=new ModifierStore();
 modifiers.replace('area:pack-budget',[{stat:'packs',kind:'flat',value:extraPacks},
  {stat:'packSize',kind:'increased',value:increasedPackSize}]);
 const groups=Math.floor(modifiers.calculate(packs,'packs'));
 const perGroup=Math.floor(modifiers.calculate(packSize,'packSize'));
 return {groups,perGroup,total:groups*perGroup};
}
export function beginTrial(state,rules=coastRules,mapMods){
 const budget=trialBudget(rules,mapMods);
 const maxActive=rules.maxActive??coastRules.maxActive;
 const refillAt=rules.refillAt??Math.floor(maxActive/2);
 if(!Number.isSafeInteger(maxActive)||maxActive<1||!Number.isSafeInteger(refillAt)||refillAt<0||refillAt>=maxActive)
  throw new RangeError('Active ceiling must exceed the non-negative refill line');
 return {...state,zone:'trial',fieldSleeping:[],fieldCamera:null,fieldExploration:undefined,time:0,nextSpawn:0,cooldown:0,skillCooldowns:{},dead:false,
  paused:false,combatVisual:undefined,lootChests:[],rewardedKills:[],fieldDrops:[],nextDropId:0,projectiles:[],enemies:[],fields:[],enemyCasts:[],enemyArrows:[],goldDrops:[],events:[],
  player:{...clearTransientRecovery(state.player),x:0,y:0},encounter:{...budget,generated:0,arrivals:0,
   duration:rules.duration,maxActive,refillAt,phase:'waves',bossReason:null,heldEnemy:null,
   stageId:rules.id??'coast',stageName:rules.name??'暮光海灘',theme:rules.theme??'coast',
   rank:Math.max(0,actOne.findIndex(s=>s.id===rules.id)),
   boss:Object.hasOwn(rules,'id')?(rules.boss??null):coastRules.boss,
   glyphs:rules.glyphs?[{x:0,y:-5.5,taken:false},{x:-7,y:3,taken:false},{x:7,y:3,taken:false}]:[]}};
}
// PoE Coast families: Cannibal, Cannibal Fire-eater, Shore Crab and Fire Fury.
const coastFamilies=['cannibal','cannibal','fire-eater','cannibal','crab','cannibal'];
function coastNormal(id,x,y,band,i){
 const family=coastFamilies[(i+Math.floor(band/2))%coastFamilies.length];
 const life=Math.floor(band/3)*3;
 if(family==='fire-eater')return shoreEnemy(id,x,y,19+life,{family,name:'食人族噬火者',speed:1.48,range:5.6,attacksPerSecond:.33,
  radius:.37,experienceReward:6,fireCast:{damage:7,radius:1.12,windup:.82}});
 if(family==='crab')return shoreEnemy(id,x,y,27+life,{family,name:'沿岸蟹',speed:1.45,range:.7,physical:5,
  radius:.46,experienceReward:6,defence:{armour:5}});
 return shoreEnemy(id,x,y,19+life,{family,name:'食人族',speed:2.02+.08*(i%3),physical:4+Math.floor(band/4),experienceReward:6});
}
function routeNormal(encounter,id,x,y,band,i){
 if(encounter.theme==='coast')return coastNormal(id,x,y,band,i);
 const role=(i+band)%6,rank=encounter.rank,life=20+rank*2+Math.floor(band/3)*3;
 const kind=encounter.theme==='mud'?'恐喙鳥':encounter.theme==='prison'?'囚牢不死者':encounter.theme==='ridge'?'山道襲擊者':'洞穴爬行者';
 if(role===2&&encounter.stageId==='ledge')return shoreEnemy(id,x,y,life,{family:'ancient-archer',name:'遠古之弓',
  speed:1.55,range:7.1,physical:9,attacksPerSecond:.45,arrow:{speed:12,windup:.48,lifetime:.92},experienceReward:6});
 if(role===2)return shoreEnemy(id,x,y,life,{family:'fire-eater',name:'遠程伏擊者',speed:1.48,range:5.9,attacksPerSecond:.34,
  fireCast:{damage:8+Math.floor(rank*.7),radius:1.2,windup:.86},experienceReward:6});
 if(role===4)return shoreEnemy(id,x,y,life+10,{family:'crab',name:'重甲'+kind,speed:1.58,physical:6,radius:.49,defence:{armour:6+rank},experienceReward:6});
 return shoreEnemy(id,x,y,life,{family:'chaser',name:kind,speed:2.02+rank*.034,physical:4+Math.floor(rank/3),experienceReward:6});
}
function refill(state,random){
 const e=state.encounter;
 const alive=state.enemies.filter(enemy=>enemy.life>0).length;
 if(alive>e.refillAt)return state;
 const count=Math.min(e.maxActive-alive,e.total-e.generated);
 if(count<=0)return state;
 const additions=[];
 let arrivals=e.arrivals;
 while(additions.length<count){
  const groupLength=Math.min(e.perGroup,count-additions.length);
  const angle=2.399963*arrivals+random()*Math.PI/2;
  arrivals++;
  const x=state.player.x+Math.cos(angle)*11,y=state.player.y+Math.sin(angle)*11;
  for(let i=0;i<groupLength;i++){
   const n=e.generated+additions.length,band=Math.floor(n/e.perGroup),side=(i-(groupLength-1)/2)*.62;
   additions.push(routeNormal(e,e.stageId+'-'+n,x+side*Math.sin(angle),y-side*Math.cos(angle),band,n%e.perGroup));
  }
 }
 return {...state,enemies:[...state.enemies,...additions],encounter:{...e,arrivals,generated:e.generated+additions.length}};
}
function createStageBoss(player,encounter){
 const b=encounter.boss;
 return shoreEnemy(coastBossId,player.x+8,player.y,b.health,{boss:true,name:b.name,speed:b.speed??1.64,
  range:b.range??1.35,physical:b.physical??12,attacksPerSecond:b.rate,radius:.8,
  experienceReward:23,goldReward:9,flaskChargeReward:11,...(b.fireCast?{fireCast:b.fireCast}:{})});
}
function launchBoss(state,reason){
 const e=state.encounter,enemies=[...state.enemies];
 const heldEnemy=enemies.length>=e.maxActive?enemies.pop():null;
 return {...state,encounter:{...e,phase:'boss',bossReason:reason,heldEnemy},
  enemies:[...enemies,createStageBoss(state.player,e)],
  events:[...(state.events??[]),{type:'boss-arrives',reason,name:e.boss.name}]};
}
function collectGlyphs(next){
 const e=next.encounter;
 if(!e.glyphs.length)return next;
 const glyphs=e.glyphs.map(g=>g.taken||Math.hypot(g.x-next.player.x,g.y-next.player.y)>1.4?g:{...g,taken:true});
 if(glyphs.every((g,i)=>g===e.glyphs[i]))return next;
 return {...next,encounter:{...e,glyphs},events:[...next.events,{type:'glyph',count:glyphs.filter(g=>g.taken).length}]};
}
function finishStage(next){
 const encounter=next.encounter;
 const gold=next.gold+(next.goldDrops??[]).reduce((total,item)=>total+item.amount,0);
 const waiting=encounter.glyphs.some(g=>!g.taken);
 return {...next,gold,goldDrops:[],enemyCasts:[],enemyArrows:[],
  ...(waiting?{enemies:[],projectiles:[],fields:[]}:{}),
  encounter:{...encounter,phase:waiting?'glyphs':'cleared',heldEnemy:null},
  events:[...next.events,{type:waiting?'glyphs-needed':'trial-cleared'}]};
}
// Exploration is chosen at the browser entry; the old wave mode remains available to
// existing balance simulations for comparison. No combat formulas are changed.
export function beginExploration(state,rules=coastRules,mapMods){
 const next=beginTrial(state,rules,mapMods),e=next.encounter;
 const endX=rules.ascendancy?trialLength:14+e.groups*4.1,margin=rules.width??(e.theme==='cave'?8:9);
 const bends={coast:[0,2,1,-1,0],'mud-flats':[0,-3,-1,2,0],passage:[0,-3,2,-2,0],ledge:[0,1.5,-1,-2,0],
  climb:[0,-2,-1,2,0],'lower-prison':[0,2,-2,2,0],'upper-prison':[0,-2,0,-2,0],
  'prisoners-gate':[0,-3,-3,1,0],'ship-graveyard':[0,1,2,-2,0],'cavern-wrath':[0,3,1,-3,0],
  'cavern-anger':[0,-1,-2,-1,0],tidal:[0,3,4,1,0],fetid:[0,-2,-1,2,0],depths:[0,2,-2,2,0],
  'graveyard-cave':[0,3,2,-2,0]};
 const flow=bends[e.stageId]??[0,0,0,0,0];
 const lanes=[-2.7,2.8,-1.7,1.5],branch=sideAt(rules.id);

 const coast=e.stageId==='coast';
 const packs=Array.from({length:coast?coastPacks.length:e.groups},(_,group)=>{
  const x=coast?coastPacks[group].x:8+group*4.1,y=coast?coastPacks[group].y:flow[Math.min(flow.length-1,Math.floor(group/e.groups*flow.length))]+lanes[(group+e.rank)%lanes.length];

  // Upgrade share is provisional: four in five upgraded packs are magic.
  const random=mapMods?.random??defaultRandom;
  const rarity=coast&&random()<.3?(random()<.8?'magic':'rare'):'normal';
  const count=!coast?e.perGroup:rarity==='rare'?5:rarity==='magic'?3+Math.floor(random()*2):4+Math.floor(random()*3);
  return {x,y,rarity,enemies:Array.from({length:count},(_,i)=>{
   const band=group,angle=i*2.399963,r=i===0?0:1+Math.floor((i-1)/6);
   const enemy=regionalEnemy(routeNormal(e,e.stageId+'-'+(group*(coast?Math.max(6,e.perGroup):e.perGroup)+i),x+Math.cos(angle)*r,y+Math.sin(angle)*r,band,i),rules.areaLevel);
   if(!coast)return enemy;
   const kind=rarity==='rare'&&i>0?'normal':rarity;
   const maximumLife=Math.round(enemy.maximumLife*(kind==='rare'?2:kind==='magic'?1.4:1));
   return {...enemy,rarity:kind,maximumLife,life:maximumLife,packId:group,...(kind==='rare'?{hasteAura:true}:{})};
  })};
 });
 const lootChests=coast?[[[25,60],'點金石'],[[29,31],'富豪石'],[[43,14],'點金石']].map(([tile,orb])=>({...coastPoint(tile),orb})):next.lootChests;
 return {...next,lootChests,encounter:{...e,mode:'exploration',phase:'explore',packs,endX,areaLevel:rules.areaLevel??null,waypoint:rules.waypoint?{x:4,y:2.5}:null,
  bossPosition:{x:endX-2,y:0},exit:{x:endX+2,y:0},bossDefeated:false,margin,
  branch:branch?{id:branch.id,name:branch.name,x:Math.round(endX*.52),y:-margin+1.6}:null,
  ascendancy:rules.ascendancy?newSpikeTrial():null,requiresBoss:!!e.boss&&rules.requireBoss!==false,parent:rules.parent??null,fullClear:!!rules.fullClear,questItem:rules.questItem?{...rules.questItem,x:endX-5,y:4,taken:false}:null,
  fairgravesAvailable:rules.id==='ship-graveyard'&&!!state.quests?.flags?.includes('allflame'),
  fairgravesSeen:false,fairgravesPosition:rules.id==='ship-graveyard'?{x:endX-8,y:-4}:null,
  ...(coast?{layout:'coast',camera:coastCameraTarget(next.player),exploration:recordCoastExploration(null,next.player),waypoint:coastLandmarks.waypoint,bossPosition:coastLandmarks.boss,exit:coastLandmarks.exit,
   branch:branch?{...coastLandmarks.branch,id:branch.id,name:branch.name}:null,total:packs.reduce((sum,p)=>sum+p.enemies.length,0)}:{}),
  glyphs:e.glyphs.map((g,i)=>({...g,x:8+i*(endX-14)/2,y:i===1?-6:5}))}};
}
function stepExploration(state,dt,options){
 const e=state.encounter,player=state.player,near=(target,range)=>Math.hypot(player.x-target.x,player.y-target.y)<=range;
 const coast=e.layout==='coast',camera=e.camera??coastCameraTarget(player);
 const combatCamera=coast?camera:state.fieldCamera??fieldCamera(state);
 const reachable=pack=>pack.enemies.some(enemy=>coastTier(enemy,player,combatCamera)!=='sleep');
 const waking=e.packs.filter(reachable),waiting=e.packs.filter(pack=>!reachable(pack));
 const arrivals=waking.flatMap(pack=>pack.enemies.map(enemy=>({...enemy,packHome:{x:enemy.x,y:enemy.y}})));
 const fairgravesStarts=e.fairgravesAvailable&&!e.fairgravesSeen&&near(e.fairgravesPosition,5);
 if(fairgravesStarts){
  const {x,y}=e.fairgravesPosition;
  arrivals.push(regionalEnemy(shoreEnemy('fairgraves',x,y,3700,{boss:true,name:'費爾船長',speed:1.78,range:1.6,physical:19,attacksPerSecond:.64,experienceReward:25,radius:.8}),e.areaLevel,{boss:true}));
 }
 const bossStarts=!!(e.boss&&!e.bossDefeated&&e.phase!=='boss'&&(e.layout==='coast'?inCoastArena(player):near(e.bossPosition,7)));
 if(bossStarts){
  const {x,y}=e.bossPosition;
  arrivals.push(regionalEnemy(createStageBoss({x:x-8,y},e),e.areaLevel,{boss:true}));
 }
 let next=collectGlyphs(stepWorld({...state,enemies:[...state.enemies,...arrivals],
  encounter:{...e,packs:waiting,generated:e.generated+waking.reduce((n,p)=>n+p.enemies.length,0),
   phase:bossStarts?'boss':e.phase,bossReason:bossStarts?'approach':e.bossReason,fairgravesSeen:e.fairgravesSeen||fairgravesStarts}},
  dt,{...options,...(e.ascendancy?.lockedUntil>state.time?{direction:{x:0,y:0}}:null),enemyStats:null}));
 if(coast)next.encounter={...next.encounter,exploration:recordCoastExploration(e.exploration,next.player)};
 if(e.ascendancy)return settleSpikes(next);
 if(next.dead)return next;
 if(bossStarts)next.events.push({type:'boss-arrives',reason:'approach',name:e.boss.name});
 if(next.events.some(event=>event.type==='kill'&&event.target===coastBossId)){
  next.encounter={...next.encounter,bossDefeated:true,phase:'explore'};
  next.events.push({type:'map-boss-defeated'});
 }else if(next.encounter.phase==='boss'&&e.boss?.phaseTwo){
  const boss=next.enemies.find(x=>x.boss&&!x.enraged&&x.life<=x.maximumLife/2);
  if(boss){
   next.enemies=next.enemies.map(x=>x===boss?{...x,enraged:true,
    fireCast:{...x.fireCast,radius:x.fireCast.radius*1.25,windup:x.fireCast.windup*.8},
    attack:{...x.attack,attacksPerSecond:x.attack.attacksPerSecond*1.3}}:x);
   next.events.push({type:'boss-phase',name:boss.name});
  }
 }
 const item=next.encounter.questItem;
 if(item&&!item.taken&&Math.hypot(next.player.x-item.x,next.player.y-item.y)<=1.45){
  next.encounter={...next.encounter,questItem:{...item,taken:true}};
  next.events.push({type:'quest-item',id:item.id,label:item.label});
 }
 const cleaned=!e.fullClear||(next.encounter.packs.length===0&&next.enemies.length===0&&!next.fieldSleeping?.length&&!next.encounter.sleeping?.length);
 if(cleaned&&(!item||next.encounter.questItem.taken)&&(!e.requiresBoss||next.encounter.bossDefeated)&&next.encounter.glyphs.every(g=>g.taken)&&
  Math.hypot(next.player.x-e.exit.x,next.player.y-e.exit.y)<=1.5)return finishStage(next);
 return next;
}
export function stepTrial(state,dt,options={}){
 if(!Number.isFinite(dt)||dt<0||dt>.05)throw new RangeError('Trial step must be between 0 and 50ms');
 if(state.zone!=='trial'||state.paused||state.dead||state.encounter?.phase==='cleared')return {...state,events:[]};
 if(state.encounter?.mode==='exploration')return stepExploration(state,dt,options);
 const random=options.random??defaultRandom;
 // Load the starting monsters immediately, then check the threshold again after combat.
 const input=state.encounter.phase==='waves'&&state.time<state.encounter.duration&&state.encounter.generated===0
  ?refill(state,random):state;
 const next=collectGlyphs(stepWorld(input,dt,{...options,enemyStats:null}));
 if(next.dead)return next;
 const encounter=next.encounter;
 if(encounter.phase==='waves'){
  const time=next.time+1e-9>=encounter.duration;
  const clear=encounter.generated===encounter.total&&next.enemies.length===0;
  if(time||clear)return encounter.boss?launchBoss(next,time?'time':'clear'):finishStage(next);
  return refill(next,random);
 }
 if(encounter.phase==='boss'&&next.events.some(event=>event.type==='kill'&&event.target===coastBossId))return finishStage(next);
 if(encounter.phase==='glyphs'&&encounter.glyphs.every(g=>g.taken))return finishStage(next);
 if(encounter.phase==='boss'&&encounter.boss?.phaseTwo){
  const boss=next.enemies.find(e=>e.boss&&!e.enraged&&e.life<=e.maximumLife/2);
  if(boss)return {...next,enemies:next.enemies.map(e=>e===boss?{...e,enraged:true,
   fireCast:{...e.fireCast,radius:e.fireCast.radius*1.25,windup:e.fireCast.windup*.8},
   attack:{...e.attack,attacksPerSecond:e.attack.attacksPerSecond*1.3}}:e),
   events:[...next.events,{type:'boss-phase',name:boss.name}]};
 }
 if(encounter.phase==='boss'&&encounter.heldEnemy&&next.enemies.length<encounter.maxActive){
  return {...next,enemies:[...next.enemies,encounter.heldEnemy],encounter:{...encounter,heldEnemy:null}};
 }
 return next;
}
