import {allocate,refundPassive} from './passive-tree.mjs';
import {compatible} from './skill.mjs';
import {GemInventory} from './gem-inventory.mjs';
import {openingBeach,awakeHungryCorpse,canEnterTown,beginExploration} from './campaign.mjs';
import {campaignXpCost,refreshPlayerEquipment} from './playable-field.mjs';
import {newCampaignProgression} from './character.mjs';
import {newTownServices,equippedSocketLayout,emptyBattleLoot,claimBattleLoot,transferGem,equipGear} from './town-services.mjs';
import {actOne,advanceRoute,trialStage} from './act-one.mjs';
import {atWaypoint,furthestRouteIndex,waypointRouteIndex} from './waypoints.mjs';
import {rememberTown,firstTown} from './town-portal.mjs';
import {grantExperience} from './progression.mjs';
import {starterFlasks} from './flasks.mjs';
import {normalizeAscendancyTrials} from './ascendancy-trial.mjs';
import {strandClose,strandRoute} from './twilight-strand.mjs';
import {placeFieldLoot} from './field-loot.mjs';
import {gemById} from './projectile-catalog.mjs';

export function createCampaign(trials,modifiers){
 const townItems=newTownServices({starter:true,individualSockets:true,canonical:true});
 delete townItems.equipped.weapon;
 const inventory=new GemInventory();
 inventory.setLayout(equippedSocketLayout(townItems));
 const state={zone:'beach',strand:{guided:false,weapon:false,exile:false,firstGem:false,support:false},gateOpen:false,routeIndex:0,furthestRoute:0,waypoints:[],quests:{flags:[],claimed:[]},ascendancyTrials:trials,chapterComplete:false,player:{x:0,y:0,speed:4,attackRange:12,life:0,mana:0,energyShield:0,defence:{}},
  enemies:openingBeach({guided:true}),lootChests:[],fieldDrops:[],rewardedKills:[],projectiles:[],flasks:starterFlasks(),gold:0,goldDrops:[],pendingLoot:emptyBattleLoot(),time:0,progression:newCampaignProgression(),kills:0};
 return {state:refreshPlayerEquipment(state,townItems,inventory,modifiers,{refill:true}),townItems,inventory};
}
export function startOpening(state,guided){
 if(state.zone!=='beach'||state.strand.exile)return state;
 return {...state,strand:{...state.strand,guided,exile:!guided},
  enemies:guided?state.enemies:[...state.enemies,awakeHungryCorpse()]};
}
export function restoreTown(state,saved,localTrials){
 return {...state,zone:'town',gateOpen:true,routeIndex:saved.routeIndex,furthestRoute:saved.routeIndex,waypoints:saved.waypoints,quests:saved.quests,ascendancyTrials:normalizeAscendancyTrials([...saved.ascendancyTrials,...localTrials]),chapterComplete:saved.routeIndex>=actOne.length,
  gold:saved.gold,lastTown:saved.lastTown,kills:saved.kills,progression:saved.progression,bossGearRewards:saved.bossGearRewards,enemies:[]};
}
export function settleTown(state,townItems,inventory,modifiers,rng,options){
 const fromWaypoint=options?.waypoint===true&&atWaypoint(state);
 const fromPortal=options?.portal===true&&state.zone==='trial'&&!state.dead;
 if(state.zone==='beach'){
  if(!canEnterTown(state))return null;
  state={...state,progression:grantExperience(state.progression,state.beachXP??0,campaignXpCost)};
  state={...state,zone:'town',enemies:[],projectiles:[],fields:[],enemyCasts:[],enemyArrows:[],goldDrops:[],time:0,
    cooldown:0,skillCooldowns:{},nextSpawn:0,flasks:starterFlasks(state.player),player:{...state.player,activeLeech:undefined,recoupEffects:undefined,divineShieldHits:undefined,lifeCharging:false,lifeRechargeStarted:undefined,lifeRechargeInterruptedAt:undefined,lastAttackHit:undefined,flaskHitReadyAt:undefined,pendingLifeFlaskCharges:undefined,ghostClock:0,ghostShrouds:0,life:state.player.maximumLife,mana:state.player.maximumMana,energyShield:state.player.maximumEnergyShield??0,shieldInterruptedAt:0,shieldCharging:false,x:0,y:0}};
 }else if(state.zone==='trial'&&(state.dead||state.encounter?.phase==='cleared'||fromWaypoint||fromPortal)){
  const route=advanceRoute(state),furthest=furthestRouteIndex(route);
  state={...route,routeIndex:furthest,furthestRoute:furthest,chapterComplete:furthest>=actOne.length,zone:'town',dead:false,encounter:null,enemies:[],projectiles:[],fields:[],enemyCasts:[],enemyArrows:[],time:0,
    flasks:starterFlasks(state.player),player:{...state.player,activeLeech:undefined,recoupEffects:undefined,divineShieldHits:undefined,lifeCharging:false,lifeRechargeStarted:undefined,lifeRechargeInterruptedAt:undefined,lastAttackHit:undefined,flaskHitReadyAt:undefined,pendingLifeFlaskCharges:undefined,ghostClock:0,ghostShrouds:0,life:state.player.maximumLife,mana:state.player.maximumMana,energyShield:state.player.maximumEnergyShield??0,shieldInterruptedAt:0,shieldCharging:false,x:0,y:0}};
 }else return null;
 state=rememberTown({...state,lootChests:[],fieldDrops:[]},options?.townId??firstTown);
 const incomingGems=state.pendingLoot.gems;
 const claimed=claimBattleLoot(townItems,state.gold,state.pendingLoot,rng.loot);
 townItems=claimed.town;
 for(const g of incomingGems)if(!inventory.owned.has(g.id)&&townItems.storedGems.has(g.id))transferGem(townItems,inventory,g.id,false);state.gold=claimed.gold;state.pendingLoot=claimed.pending;
 if(claimed.hillock){
  const loot=claimed.hillock;
  state.openingLoot='西拉克戰利品：'+loot.gold+' 金幣'+(loot.item?'、'+loot.item.name+'、'+loot.orb:'');
 }
 state.lootReceipt=claimed.claimedGold||claimed.claimedOrbs||claimed.claimedGems||claimed.claimedGear?'回城已收取：'+claimed.claimedGold+' 金幣、'+claimed.claimedOrbs+' 顆通貨、'+claimed.claimedGems+' 顆寶石'+(claimed.claimedGear?'、'+claimed.claimedGear+' 件裝備':''):'';
 return {state:refreshPlayerEquipment(state,townItems,inventory,modifiers,{refill:true}),townItems};
}
export function enterStage(route,rng,atArrivalWaypoint){
 const next=trialStage(route.routeIndex??0);
 if(!next)return null;
 const state=beginExploration(route,next,{random:rng.area});
 return {...state,player:{...state.player,...(atArrivalWaypoint?state.encounter.waypoint:null),shieldInterruptedAt:0,shieldCharging:false}};
}
export function restorePortal(area,hub){
 return {...area,paused:false,waypoints:hub.waypoints,quests:hub.quests,ascendancyTrials:hub.ascendancyTrials,
  lastTown:hub.lastTown,furthestRoute:Math.max(hub.furthestRoute??0,area.furthestRoute??0),chapterComplete:hub.chapterComplete,progression:hub.progression,
  gold:hub.gold,kills:hub.kills,pendingLoot:hub.pendingLoot,bossGearRewards:hub.bossGearRewards,
  player:{...area.player,life:hub.player.life,mana:hub.player.mana,energyShield:hub.player.energyShield},flasks:hub.flasks};
}
export function restoreParentArea(previous,child){
 const branch=previous.encounter.branch;
 return {...previous,waypoints:child.waypoints,progression:child.progression,quests:child.quests,ascendancyTrials:child.ascendancyTrials,bossGearRewards:child.bossGearRewards,
  pendingLoot:child.pendingLoot,gold:child.gold,kills:child.kills,flasks:child.flasks,
  fields:[],projectiles:[],enemyArrows:[],enemyCasts:[],events:[],skillCooldowns:{},
  player:{...previous.player,life:child.player.life,mana:child.player.mana,energyShield:child.player.energyShield,x:branch.x,y:branch.y+1.7},
  encounter:{...previous.encounter,fairgravesAvailable:previous.encounter.stageId==='ship-graveyard'&&child.quests.flags.includes('allflame')}
 };
}
export function canInteractOnStrand(state,action){
 if(!['weapon','exile','support'].includes(action)||state.zone!=='beach'||state.dead||!state.strand||state.strand[action])return false;
 return strandClose(state.player,action==='support'?'supportChest':action,action==='support'?2.3:2.6);
}
export function interactOnStrand(state,townItems,action){
 if(!canInteractOnStrand(state,action))return null;
 state={...state,strand:{...state.strand,[action]:true}};
 if(action==='weapon')townItems=equipGear(townItems,'starter-weapon');
 if(action==='exile')state={...state,enemies:[...state.enemies,awakeHungryCorpse()]};
 if(action==='support')state=placeFieldLoot(state,strandRoute.supportChest,{gems:[gemById.get('momentum')]});
 return {state,townItems};
}

export function practiceSkill(state,active,catalog){
 const inventory=new GemInventory();
 inventory.acquire(active);inventory.equip(active.id,'weapon',0);inventory.select(active.id);
 for(const support of catalog.filter(s=>s.kind==='support'&&compatible(active,s)))inventory.acquire(support);
 const enemies=[[6,0],[8,1.75],[8,-1.75]].map(([x,y],i)=>({id:'dummy-'+(i+1),x,y,life:2000,maximumLife:2000,evasion:0,defence:{},radius:.4,speed:0}));
 return {state:{...state,practice:true,zone:'practice',encounter:null,fieldExploration:null,fieldCamera:null,fieldSleeping:[],player:{...state.player,x:0,y:0},enemies},inventory};
}
export function setCampaignPassive(state,id,option,{refund=false}={}){
 if(state.practice||refund&&state.zone!=='town')return null;
 const progression=refund?refundPassive(state.progression,id):allocate(state.progression,id,option);
 return progression?{...state,progression}:null;
}

export function routeToWaypoint(state,id){
 const routeIndex=waypointRouteIndex(state,id);
 return routeIndex===null?null:{...state,routeIndex,furthestRoute:furthestRouteIndex(state)};
}
export function routeBeyondExit(state){
 const route=advanceRoute(state);
 return route===state?null:{...route,furthestRoute:furthestRouteIndex(route)};
}
export function pauseCampaign(state,paused){return {...state,paused};}
export function branchDestination(state,parent){
 const branch=state.encounter?.branch;
 return !state.dead&&state.encounter?.phase!=='cleared'&&!parent&&branch&&Math.hypot(state.player.x-branch.x,state.player.y-branch.y)<=1.9?branch.id:null;
}
export function canReturnToParent(state,parent){
 return !!parent&&!state.dead&&(state.encounter?.phase==='cleared'||Math.hypot(state.player.x,state.player.y)<=1.9);
}
