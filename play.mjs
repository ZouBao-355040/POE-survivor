import {strandRoute,strandEdges,strandClose,strandNextObjective} from './engine/twilight-strand.mjs';
import {itemVisual,itemSlotVisual,itemPngUrl} from './item-art.mjs';
import {combatVisuals,drawStrike,drawReadableProjectile,drawHitCue} from './engine/combat-visuals.mjs';
import {socketCapacity,socketSummary} from './engine/socket-roll.mjs';
import {flaskSlotIds,flaskBlueprint,flaskById} from './engine/flask-equipment.mjs';
import {itemBase,equipmentRequirements,missingRequirements,knownImplicitPending,offhandMatches,activeEquipment} from './engine/equipment-bases.mjs';
import {firstTown,normalizeLastTown,lastTownName,rememberTown} from './engine/town-portal.mjs';
import {spawnLootChest,nearbyChest,openLootChest} from './engine/loot-chests.mjs';
import {bagEntries,bagLayout,bagFits,gearChangeFits,bagCanAdd,removeBagEntry,pickupName,resalePrice,placeFieldLoot,placeFieldEntries,nearbyFieldDrops,pickFieldEntry} from './engine/field-loot.mjs';
import {townNpcs,initVendorStock,vendorOffers,buyVendorOffer} from './engine/town-vendors.mjs';
import {spikePhase,nearTrialPlaque,toggleTrialPlaque,normalizeAscendancyTrials} from './engine/ascendancy-trial.mjs';
import {actOneQuests,questState,trackQuestEvents,turnInQuest} from './engine/act-one-quests.mjs';
import {campaignMap} from './engine/world-map.mjs';
import {atWaypoint,touchWaypoint,waypointRouteIndex,furthestRouteIndex} from './engine/waypoints.mjs';
import {gemEditSession} from './engine/gem-edit-session.mjs';
import {attackSlots,linkedShortcut,shortcutStore,shortcutLabels,controlPlacement,keyboardAttackSlot,mouseAttackSlot} from './engine/combat-controls.mjs';
import {nearestEnemy} from './engine/world.mjs';
import {pixelActor,pixelGround,pixelActorBounds,coastArtFiles,registerCoastArt} from './pixel-art.mjs?v=0.5.35';
import {checkpointStore} from './engine/checkpoint.mjs?v=0.5.35';
import {buildVersion,versionCheck} from './engine/version-check.mjs?v=0.5.35';
import {recoveryLimit} from './engine/resources.mjs?v=0.5.18';
import {campaignCharacter,newCampaignProgression} from './engine/character.mjs?v=0.5.10';
import {starterFlasks,flaskBases,flaskBaseFor} from './engine/flasks.mjs?v=0.5.35';
import {stepWorld} from './engine/game-loop.mjs?v=0.5.35';
import {rangerHooks} from './engine/ranger.mjs?v=0.5.35';
import {ModifierStore} from './engine/modifiers.mjs';
import {GemInventory} from './engine/gem-inventory.mjs?v=0.5.35';
import {gemPrice,purchaseGem,shopStock,shopCampaign,gemAvailability,selectDroppedGem} from './engine/gem-shop.mjs?v=0.5.35';
import {catalog,gemById,researchIndex} from './engine/projectile-catalog.mjs?v=0.5.35';
import {gemLevelCap,gemXpRequired} from './engine/gem-growth.mjs';
import {compatible,effectiveSupports} from './engine/skill.mjs?v=0.5.14';
import {grantExperience} from './engine/progression.mjs';
import {actOne,advanceRoute,trialStage,areaById} from './engine/act-one.mjs';
import {places,gate,hillockId,canEnterTown,openingBeach,awakeHungryCorpse,retryBeach,stepBeach,beginExploration,stepTrial} from './engine/campaign.mjs?v=0.5.35';
import {gearSlots,wearSlots,wornSlot,newTownServices,seedFlasks,addGear,emptyBattleLoot,queueTrialLoot,claimBattleLoot,equipGear,transferGear,transferGem,socketStoredGem,equippedSocketLayout,itemAffix,gearDefenceLabel} from './engine/town-services.mjs?v=0.5.35';
import {claimLevelCurrency,rollCurrencyChoices,currencies,currencyBalance,creditCurrency} from './engine/currency.mjs?v=0.5.10';
import {applyLoadout,equipmentCore} from './engine/player-loadout.mjs?v=0.5.35';
import {allocate as allocateTalent,points as talentPoints,refundPassive} from './engine/passive-tree.mjs?v=0.5.35';
import {renderTalentTree} from './talent-ui.mjs?v=0.5.35';
import {craftCategories,craftAvailability,craftGear,affixCatalog,affixText} from './engine/gear-crafting.mjs?v=0.5.35';

const $=s=>document.querySelector(s);
const panel=$('#gem-panel'),toggle=$('#gear-open'),canvas=$('canvas'),ctx=canvas.getContext('2d'),status=$('#status'),reward=$('#reward');
for(const [key,file] of Object.entries(coastArtFiles)){
 const bitmap=new Image();
 bitmap.onload=()=>registerCoastArt(key,bitmap);
 bitmap.src=new URL('./assets/coast-art/'+file,import.meta.url).href;
}
const town=$('#town'),townDialog=$('#town-dialog'),guideChoice=$('#guide-choice'),gameMenu=$('#game-menu');
let modifiers=new ModifierStore(),enemyModifiers=new ModifierStore();
const names={Bow:'弓',Wand:'法杖',Claw:'爪',Shield:'盾牌','One Hand Sword':'單手劍','One Hand Axe':'單手斧',Unarmed:'空手'};
const socketNames={weapon:'武器',body:'胸甲',helmet:'頭盔',gloves:'手套',boots:'鞋子',offhand:'副手',ring:'左戒指',ringRight:'右戒指'};
const gemName=id=>gemById.get(id)?.name??'普通攻擊';
const mapCleared=()=>state.encounter?.phase==='cleared';
const mapHasLoot=()=>!!(state.lootChests?.length||state.fieldDrops?.length);
const canInteract=()=>!portraitLock()&&state.zone!=='town'&&!state.practice&&!panel.open&&!townDialog.open&&!guideChoice.open&&!gameMenu.open&&!state.dead&&!(state.progression.pendingChoices>0);
const orientationQuery=matchMedia('(orientation: portrait) and (pointer: coarse)');
const portraitLock=()=>orientationQuery.matches;
const enabled=()=>!portraitLock()&&state.zone!=='town'&&(!mapCleared()||mapHasLoot())&&!panel.open&&!townDialog.open&&!guideChoice.open&&!gameMenu.open&&!state.dead&&!(state.progression.pendingChoices>0);
const div=(txt,cls)=>{const n=document.createElement('div');n.textContent=txt;if(cls)n.className=cls;return n;};
const button=(txt,fn,options={})=>{const b=document.createElement('button');b.type='button';b.textContent=txt;b.onclick=fn;
 if(options.selected!==undefined)b.setAttribute('aria-pressed',options.selected);
 if(options.title)b.title=options.title;
 if(options.className)b.className=options.className;
 return b;};
const heading=(txt,h='h2')=>{const node=document.createElement(h);node.textContent=txt;return node;};
function card(g,fn,selected=false,training=false){
 const b=button(g.name+(training?'':' · 等級 '+(g.level??1)),fn,{selected,className:'gem-card'});
 if(g.description){const details=document.createElement('small');details.textContent=g.description;b.append(details);}
 if(!training&&g.experience!==undefined){const xp=document.createElement('small');xp.textContent=(g.level??1)>=gemLevelCap?'已達最高等級':'經驗 '+g.experience+'/'+gemXpRequired(g.level??1);b.append(xp);}
 return b;
}
let inventory,hooks,state,townItems,activeCurrencyChoices=null,guide=false,tab='owned',search='',filter='all';
let suspendedCampaign=null,returnFromBranch=null,townPortal=null;
let shopTab='active',shopSearch='',shopCompatible=true,shopShowLocked=false;
let dir={x:0,y:0},facing={x:1,y:0},manualQueued=null,origin=null,last=performance.now(),acc=0,toastUntil=0;
const keys=new Set();
const storage={
 getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value),removeItem:key=>localStorage.removeItem(key)
};
const saves=checkpointStore(storage,buildVersion),shortcuts=shortcutStore(storage);
const trialProgressKey='poe-act1-ascendancy-trials';
function localTrialProgress(){
 try{return normalizeAscendancyTrials(JSON.parse(storage.getItem(trialProgressKey)??'[]'));}catch{return [];}
}
function keepTrialProgress(){
 try{storage.setItem(trialProgressKey,JSON.stringify(normalizeAscendancyTrials(state.ascendancyTrials)));}catch{}
}

let startupSave=saves.load(),saveMessage='',availableVersion=null,replaceRequested=false;
const updates=versionCheck({now:()=>performance.now(),read:async()=>{
 const url=new URL('./version.json',import.meta.url);
 url.searchParams.set('check',Date.now());
 const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(5000)});
 if(!response.ok)return null;
 return response.json();
},show:version=>{availableVersion=version;renderVersion();}});
function saveTown(){
 if(state?.zone!=='town')return false;
 townItems=initVendorStock(townItems,state.progression.level);
 const ok=saves.save({state,town:townItems,inventory,choices:activeCurrencyChoices});
 saveMessage=ok?'已儲存 · 獅眼守望':'無法寫入存檔。其他分頁可能已儲存，或瀏覽器未允許儲存。';
 renderVersion();
 return ok;
}
function renderVersion(){
 const badge=$('#version-badge'),section=$('#version-message'),atTown=state?.zone==='town';
 badge.hidden=!availableVersion;
 section.hidden=!availableVersion;
 $('#apply-version').hidden=!availableVersion||!atTown;
 if(availableVersion)$('#version-message-copy').textContent='有新版 v'+availableVersion+'。'+(atTown?'可先儲存再重新載入。':'回到獅眼守望後可儲存更新，不會在戰鬥中重新載入。');
 $('#checkpoint-status').textContent=saveMessage||(atTown?'此瀏覽器可保留獅眼守望存檔。':'續玩會從最近一次在獅眼守望的存檔開始。');
}
function setupStartup(){
 const ready=startupSave.status==='ready',msg=$('#checkpoint-start-message');
 $('#start-guide').hidden=ready;$('#skip-guide').hidden=ready;
 $('#resume-checkpoint').hidden=!ready;$('#replace-checkpoint').hidden=!ready;
 $('#replace-checkpoint').textContent=replaceRequested?'確認放棄存檔':'重新開始';
 $('#guide-choice-title').textContent=ready?'繼續流亡之旅':'你在絕望岩灘醒來了';
 msg.hidden=startupSave.status==='empty';
 msg.textContent=ready?(replaceRequested?'確認後會清除目前這個存檔。':'已有獅眼守望存檔，可從上一個安全點繼續。'):
  startupSave.status==='incompatible'?'存檔來自較新的或不相容的版本。原檔不會被覆蓋。':
  startupSave.status==='invalid'?'這個存檔無法讀取，原檔不會被覆蓋。':'此瀏覽器無法讀取本機存檔。';
}
function resumeCheckpoint(){
 if(startupSave.status!=='ready')return false;
 const saved=startupSave;
 reset(false);
 inventory=saved.inventory;townItems=seedFlasks({...saved.town,individualSockets:true});
 hooks=rangerHooks({modifiers,inventory});
 state={...state,zone:'town',gateOpen:true,routeIndex:saved.routeIndex,furthestRoute:saved.routeIndex,waypoints:saved.waypoints,quests:saved.quests,ascendancyTrials:normalizeAscendancyTrials([...saved.ascendancyTrials,...localTrialProgress()]),chapterComplete:saved.routeIndex>=actOne.length,
  gold:saved.gold,lastTown:saved.lastTown,kills:saved.kills,progression:saved.progression,bossGearRewards:saved.bossGearRewards,enemies:[]};
 activeCurrencyChoices=saved.choices;
 updateEquipment({refill:true});
 saveMessage='已讀取存檔 · 獅眼守望';
 guideChoice.close();clearInput();renderVersion();return true;
}
function newRun(){
 if(state.practice)return;
 const cleared=saves.clear();
 if(!cleared&&['ready','empty'].includes(startupSave.status)){
  saveMessage='無法清除存檔。其他分頁可能已儲存，或瀏覽器未允許儲存。未重開本局。';
  renderVersion();
  const msg=$('#checkpoint-start-message');msg.hidden=false;msg.textContent=saveMessage;
  return;
 }
 if(cleared)startupSave={status:'empty'};
 saveMessage='';replaceRequested=false;reset();setupStartup();
}

function clearInput(){manualQueued=null;keys.clear();origin=null;dir={x:0,y:0};}
function showOrientation(){
 const prompt=$('#landscape-prompt'),locked=portraitLock();
 prompt.hidden=!locked;
 if(locked){clearInput();acc=0;if(!prompt.open)prompt.showModal();}
 else if(prompt.open)prompt.close();
}
orientationQuery.addEventListener?.('change',showOrientation);
window.addEventListener('resize',showOrientation);
$('#landscape-fullscreen').onclick=async()=>{
 try{
  if(!document.fullscreenElement)await document.documentElement?.requestFullscreen?.({navigationUI:'hide'});
  await screen.orientation?.lock?.('landscape');
 }catch{}
 showOrientation();
};
$('#landscape-prompt').addEventListener('cancel',e=>e.preventDefault());
function notify(message){$('#toast').textContent=message;toastUntil=(state.time??0)+3;}
const xpCost=l=>24+l*13;
const ownedOrStored=()=>[...inventory.ownedIds(),...townItems.storedGems.keys()];
function reset(askGuide=true){
 returnFromBranch=null;townPortal=null;
 inventory=new GemInventory();
 townItems=newTownServices({starter:true,individualSockets:true,canonical:true});delete townItems.equipped.weapon;craftSelection={item:null,category:'basic',entry:null,family:null};inventory.setLayout(equippedSocketLayout(townItems));modifiers.remove('town-gear');modifiers.remove('talents');guide=false;
 gemEditor.setEnabled(false);packDetail=null;tab='owned';if(panel.open)panel.close();
 if(townDialog.open)townDialog.close();if(guideChoice.open)guideChoice.close();if(gameMenu.open)gameMenu.close();
 clearInput();facing={x:1,y:0};acc=0;shopTab='active';shopSearch='';shopCompatible=true;hooks=rangerHooks({modifiers,inventory});
 state={zone:'beach',strand:{guided:false,weapon:false,exile:false,firstGem:false,support:false},gateOpen:false,routeIndex:0,furthestRoute:0,waypoints:[],quests:{flags:[],claimed:[]},ascendancyTrials:localTrialProgress(),chapterComplete:false,player:{x:0,y:0,speed:4,attackRange:12,life:70,maximumLife:70,mana:58,maximumMana:58,energyShield:0,accuracy:90,evasion:15,defence:{}},
  enemies:openingBeach({guided:true}),lootChests:[],fieldDrops:[],openedChests:[],projectiles:[],flasks:starterFlasks(),gold:0,goldDrops:[],pendingLoot:emptyBattleLoot(),time:0,progression:newCampaignProgression(),kills:0};
 updateEquipment({refill:true});
 $('#toast').textContent='';reward.hidden=true;town.inert=false;activeCurrencyChoices=null;
 if(askGuide){$('#campaign-character').textContent=campaignCharacter.name;guideChoice.showModal();showOrientation();}
}
function startGuide(want){
 updateEquipment({refill:true});guideChoice.close();guide=want;tab='owned';clearInput();
 state.strand.guided=want;if(!want){state.strand.exile=true;state.enemies=[...state.enemies,awakeHungryCorpse()];}
 notify('在岸上拾取粗製弓，再沿著海岸前進。');
}
$('#start-guide').onclick=()=>startGuide(true);
$('#skip-guide').onclick=()=>startGuide(false);
guideChoice.addEventListener('cancel',e=>{e.preventDefault();if(!resumeCheckpoint())startGuide(false);});
$('#resume-checkpoint').onclick=resumeCheckpoint;
$('#replace-checkpoint').onclick=()=>{if(replaceRequested)newRun();else{replaceRequested=true;setupStartup();}};
function enterTown(options){
 const fromWaypoint=options?.waypoint===true&&atWaypoint(state);
 const fromPortal=options?.portal===true&&state.zone==='trial'&&!state.dead&&!state.progression.pendingChoices;
 if(state.zone==='beach'){
  if(!canEnterTown(state))return;
  state.progression=grantExperience(state.progression,state.beachXP??0,xpCost);
  state={...state,zone:'town',enemies:[],projectiles:[],fields:[],enemyCasts:[],enemyArrows:[],goldDrops:[],time:0,
    cooldown:0,skillCooldowns:{},nextSpawn:0,flasks:starterFlasks(state.player),player:{...state.player,activeLeech:undefined,recoupEffects:undefined,divineShieldHits:undefined,lifeCharging:false,lifeRechargeStarted:undefined,lifeRechargeInterruptedAt:undefined,lastAttackHit:undefined,flaskHitReadyAt:undefined,pendingLifeFlaskCharges:undefined,ghostClock:0,ghostShrouds:0,life:state.player.maximumLife,mana:state.player.maximumMana,energyShield:state.player.maximumEnergyShield??0,shieldInterruptedAt:0,shieldCharging:false,x:0,y:0}};
 }else if(state.zone==='trial'&&(state.dead||state.encounter?.phase==='cleared'||fromWaypoint||fromPortal)){
  const route=advanceRoute(state),furthest=furthestRouteIndex(route);
  state={...route,routeIndex:furthest,furthestRoute:furthest,chapterComplete:furthest>=actOne.length,zone:'town',dead:false,encounter:null,enemies:[],projectiles:[],fields:[],enemyCasts:[],enemyArrows:[],time:0,
    flasks:starterFlasks(state.player),player:{...state.player,activeLeech:undefined,recoupEffects:undefined,divineShieldHits:undefined,lifeCharging:false,lifeRechargeStarted:undefined,lifeRechargeInterruptedAt:undefined,lastAttackHit:undefined,flaskHitReadyAt:undefined,pendingLifeFlaskCharges:undefined,ghostClock:0,ghostShrouds:0,life:state.player.maximumLife,mana:state.player.maximumMana,energyShield:state.player.maximumEnergyShield??0,shieldInterruptedAt:0,shieldCharging:false,x:0,y:0}};
 }else return;
 returnFromBranch=null;
 state=rememberTown({...state,lootChests:[],fieldDrops:[]},options?.townId??firstTown);
 const incomingGems=state.pendingLoot.gems;
 const claimed=claimBattleLoot(townItems,state.gold,state.pendingLoot);
 townItems=claimed.town;
 for(const g of incomingGems)if(!inventory.owned.has(g.id)&&townItems.storedGems.has(g.id))transferGem(townItems,inventory,g.id,false);state.gold=claimed.gold;state.pendingLoot=claimed.pending;
 if(claimed.hillock){
  const loot=claimed.hillock;
  state.openingLoot='西拉克戰利品：'+loot.gold+' 金幣'+(loot.item?'、'+loot.item.name+'、'+loot.orb:'');
 }
 state.lootReceipt=claimed.claimedGold||claimed.claimedOrbs||claimed.claimedGems||claimed.claimedGear?'回城已收取：'+claimed.claimedGold+' 金幣、'+claimed.claimedOrbs+' 顆通貨、'+claimed.claimedGems+' 顆寶石'+(claimed.claimedGear?'、'+claimed.claimedGear+' 件裝備':''):'';
 acc=0;clearInput();$('#toast').textContent='';saveTown();updates.check();
}
function startStage(route,{atArrivalWaypoint=false}={}){
 const next=trialStage(route.routeIndex??0);
 if(!next)return;
 if(state.zone==='town')saveTown();
 if(townDialog.open)townDialog.close();
 returnFromBranch=null;townPortal=null;hooks=rangerHooks({modifiers,inventory});
 state=beginExploration(route,next);state.player={...state.player,...(atArrivalWaypoint?state.encounter.waypoint:null),shieldInterruptedAt:0,shieldCharging:false};acc=0;clearInput();$('#toast').textContent='';
}
function portalToTown(){
 if(!panel.open||state.zone!=='trial'||state.dead||state.progression.pendingChoices)return;
 closeGems();
 townPortal={area:state,parent:returnFromBranch};
 enterTown({portal:true,townId:normalizeLastTown(state.lastTown)});
}
function resumeTownPortal(){
 if(!townPortal||state.zone!=='town'||state.progression.pendingChoices)return;
 saveTown();
 const {area,parent}=townPortal,hub=state;
 townPortal=null;returnFromBranch=parent;hooks=rangerHooks({modifiers,inventory});
 state={...area,paused:false,waypoints:hub.waypoints,quests:hub.quests,ascendancyTrials:hub.ascendancyTrials,
  lastTown:hub.lastTown,furthestRoute:Math.max(hub.furthestRoute??0,area.furthestRoute??0),chapterComplete:hub.chapterComplete,progression:hub.progression,
  gold:hub.gold,kills:hub.kills,pendingLoot:hub.pendingLoot,bossGearRewards:hub.bossGearRewards,
  player:{...area.player,life:hub.player.life,mana:hub.player.mana,energyShield:hub.player.energyShield},flasks:hub.flasks};
 updateEquipment({refill:true});acc=0;clearInput();notify('返回'+area.encounter.stageName);
}
$('#resume-town-portal').onclick=resumeTownPortal;
function leaveTown(){if(state.zone==='town'&&!state.progression.pendingChoices)startStage(state);}
function nextZone(){
 if(state.progression.pendingChoices)return;
 const route=advanceRoute(state);
 if(route!==state)startStage({...route,furthestRoute:furthestRouteIndex(route)});
}
const nearArea=(area,n=1.9)=>area&&Math.hypot(state.player.x-area.x,state.player.y-area.y)<=n;
function visitBranch(){
 const branch=state.encounter?.branch,rules=areaById(branch?.id);
 if(!rules||!enabled()||mapCleared()||!nearArea(branch)||returnFromBranch)return;
 returnFromBranch=state;
 hooks=rangerHooks({modifiers,inventory});
 state=beginExploration(state,rules);
 acc=0;clearInput();notify('進入'+rules.name);
}
function leaveBranch(){
 if(!returnFromBranch||state.dead||state.progression.pendingChoices>0||
   (state.encounter?.phase!=='cleared'&&!nearArea({x:0,y:0})))return;
 const child=state,previous=returnFromBranch,branch=previous.encounter.branch;
 returnFromBranch=null;hooks=rangerHooks({modifiers,inventory});
 state={...previous,waypoints:child.waypoints,progression:child.progression,quests:child.quests,ascendancyTrials:child.ascendancyTrials,bossGearRewards:child.bossGearRewards,
  pendingLoot:child.pendingLoot,gold:child.gold,kills:child.kills,flasks:child.flasks,
  fields:[],projectiles:[],enemyArrows:[],enemyCasts:[],events:[],skillCooldowns:{},
  player:{...previous.player,life:child.player.life,mana:child.player.mana,energyShield:child.player.energyShield,x:branch.x,y:branch.y+1.7},
  encounter:{...previous.encounter,fairgravesAvailable:previous.encounter.stageId==='ship-graveyard'&&child.quests.flags.includes('allflame')}
 };
 updateEquipment({refill:false});acc=0;clearInput();notify('返回'+previous.encounter.stageName);
}
$('#branch-entry').onclick=visitBranch;
$('#branch-return').onclick=leaveBranch;
$('#trial-plaque').onclick=()=>{
 if(!enabled())return;
 const result=toggleTrialPlaque(state);
 if(result===state)return;
 state=result;keepTrialProgress();clearInput();notify('昇華試煉已完成 · 回程傳送門已開啟');
};
function openWorldMap({activate=false}={}){
 if(townDialog.open||panel.open||guideChoice.open||gameMenu.open||state.progression.pendingChoices)return;
 if(activate){
  if(!atWaypoint(state))return;
  state=touchWaypoint(state);
 }
 clearInput();acc=0;
 const chart=campaignMap(state);
 townPage('第一章 · 世界地圖');
 townDialog.classList.add('world-map-dialog');
 const headingNote=chart.nodes.find(zone=>zone.current)?.name??'試射場';
 townDialog.append(div('目前位置：'+headingNote+(chart.travel?' · 點選已啟用的傳送之陣':' · 查看路線'), 'world-map-intro'));
 const legend=div('◆ 已啟用　◇ 尚未啟用　虛線：支線','muted world-map-legend');
 townDialog.append(legend);
 const viewport=div('','world-map-scroll'),surface=div('','world-map-surface'),ns='http://www.w3.org/2000/svg';
 const lines=document.createElementNS(ns,'svg');
 lines.setAttribute('viewBox','0 0 100 100');lines.setAttribute('preserveAspectRatio','none');
 lines.setAttribute('aria-hidden','true');lines.classList.add('world-map-lines');
 const positions=new Map(chart.nodes.map(zone=>[zone.id,zone.position]));
 for(const link of chart.links){
  const [x1,y1]=positions.get(link.from),[x2,y2]=positions.get(link.to),line=document.createElementNS(ns,'line');
  for(const [k,v] of Object.entries({x1,y1,x2,y2}))line.setAttribute(k,v);
  if(link.side)line.classList.add('side');
  lines.append(line);
 }
 surface.append(lines);
 for(const zone of chart.nodes){
  const label=(zone.waypoint?(zone.unlocked?'◆ ':'◇ '):'')+zone.name;
  const mark=zone.destination?button(label,()=>{
   if(zone.id==='town'){townDialog.close();enterTown({waypoint:true});return;}
   const index=waypointRouteIndex(state,zone.id);
   if(index===null)return;
   startStage({...state,routeIndex:index,furthestRoute:furthestRouteIndex(state)},{atArrivalWaypoint:true});
  },{className:'world-map-node'}):div(label,'world-map-node');
  mark.style.left=zone.position[0]+'%';mark.style.top=zone.position[1]+'%';
  if(zone.current)mark.setAttribute('aria-current','location');
  mark.dataset.current=String(zone.current);mark.dataset.side=String(zone.side);mark.dataset.unlocked=String(zone.unlocked&&zone.waypoint);
  const desc=zone.current?'你在這裡':zone.id==='lower-prison'&&state.ascendancyTrials?.length?'試煉已完成':zone.side?'支線 · Lv. '+zone.areaLevel:zone.areaLevel?'Lv. '+zone.areaLevel:zone.waypoint?'城鎮傳送之陣':'';
  if(desc)mark.append(div(desc,'world-map-node-hint'));
  surface.append(mark);
 }
 viewport.append(surface);townDialog.append(viewport);
 townDialog.showModal();
}
$('#map-open').onclick=()=>openWorldMap();
$('#waypoint-entry').onclick=()=>openWorldMap({activate:true});
$('#town-waypoints').onclick=()=>openWorldMap();
function renderQuests(npc=null){
 townPage(npc?townNpcs[npc].name+' · 任務回報':'第一章 · 任務紀錄');
 if(npc)townDialog.append(button('返回'+townNpcs[npc].name,()=>renderNpc(npc)));
 else townDialog.append(div('昇華試煉：'+(state.ascendancyTrials?.length??0)+'/6 · 第一處在禁靈之獄下層','quest-reward'));
 const quests=npc?actOneQuests.filter(q=>q.npc===townNpcs[npc].name):actOneQuests;
 for(const quest of quests){
  const status=questState(state.quests,quest.id),row=div('','quest-card');
  row.append(heading(quest.name+' · '+quest.npc,'h3'),div(quest.text,'muted'));
  const reward=quest.passive?quest.passive+' 點天賦點':quest.refund?quest.refund+' 點天賦重置點':quest.flask?'生命、魔力或水銀藥劑（三選一）':gemName(quest.gem);
  row.append(div('獎勵：'+reward+' · '+({open:'進行中',ready:'可回報',claimed:'已領取',locked:'第二章才可完成'}[status]),'quest-reward'));
  if(status==='ready'&&state.zone==='town'&&!npc)row.append(button('找'+quest.npc,()=>renderNpc(Object.keys(townNpcs).find(k=>townNpcs[k].name===quest.npc))));
  const grant=flask=>{
   const entry=flask?{kind:'gear',slot:'flask',data:flaskBlueprint(flask)}:null;
   if(entry&&!bagCanAdd(townItems,inventory,entry)){row.append(div('背包沒有空格，獎勵可稍後再領。','shop-lock'));return;}

   const gem=gemById.get(quest.gem),needGem=gem&&!ownedOrStored().includes(gem.id);
   if(needGem&&!bagCanAdd(townItems,inventory,{kind:'gem',data:gem})){
    row.append(div('背包沒有空格，獎勵可稍後再領。','shop-lock'));return;
   }
   const result=turnInQuest(state,quest.id,townNpcs[npc].name);
   if(!result)return;
   state=result.state;
   if(entry)townItems=addGear(townItems,entry.data).town;
   if(quest.gem&&gemById.has(quest.gem)&&!ownedOrStored().includes(quest.gem))inventory.acquire(gemById.get(quest.gem));
   updateEquipment();saveTown();renderQuests(npc);
  };
  if(status==='ready'&&state.zone==='town'&&npc){
   if(quest.flask)for(const id of ['FlaskLife2','FlaskMana2','FlaskUtility6'])
    row.append(button('領取 '+flaskById.get(id).name,()=>grant(id)));
   else row.append(button('領取獎勵',()=>grant()));
  }
  townDialog.append(row);
 }
}
$('#quests-open').onclick=()=>openService(()=>renderQuests());
function updateEquipment({refill=state.zone==='town'}={}){
 const mediumLifeFlask=!townItems.flaskBelt&&state.quests?.claimed?.includes('mercy-mission')===true;
 const oldBelt=JSON.stringify(state.player.flaskLoadout);
 const upgrade=!state.player.mediumLifeFlask&&mediumLifeFlask;
  state.player=applyLoadout({...state.player,mediumLifeFlask,gearActive:!state.practice},townItems,state.progression,modifiers,{refill});
 inventory.setLayout(equippedSocketLayout({...townItems,equipped:state.player.activeEquipment}));
 if(state.player.flaskLoadout&&JSON.stringify(state.player.flaskLoadout)!==oldBelt)state.flasks=starterFlasks(state.player);
 else if(upgrade)state.flasks={...state.flasks,life:starterFlasks(state.player).life};

}
$('#town-entry').onclick=enterTown;
$('#beach-retry').onclick=()=>{
 const next=retryBeach(state);
 if(next===state)return;
 state=next;hooks=rangerHooks({modifiers,inventory});acc=0;clearInput();
 notify('戰利品已保留。抵達獅眼守望後會自動入帳。');
};
$('#return-town').onclick=enterTown;
$('#leave-town').onclick=leaveTown;
$('#next-zone').onclick=nextZone;
let packDetail=null;
const gemEditor=gemEditSession();
function closeGems(){
 guide=false;gemEditor.setEnabled(false);packDetail=null;
 if(panel.open)panel.close();
 state={...state,paused:false};acc=0;clearInput();if(state.zone==='town')saveTown();toggle.focus();
}
function openGems(){
 if(panel.open||townDialog.open||guideChoice.open||gameMenu.open||state.progression.pendingChoices)return;
 gemEditor.setEnabled(false);packDetail=null;
 state={...state,paused:true};acc=0;clearInput();tab='owned';renderGems();panel.showModal();
}
panel.addEventListener('cancel',e=>{e.preventDefault();closeGems();});
function renderGems(){
 panel.replaceChildren();
 const editing=gemEditor.enabled,picked=gemEditor.held;
 panel.dataset.gemEdit=String(editing);
 const top=div('','panel-top pack-top'),title=heading('背包');title.id='gem-title';
 top.append(title,div('金幣 '+state.gold,'shop-wallet'),button('關閉',closeGems));panel.append(top);
 const current=inventory.current(),chosen=current?.active;
 const slotted=Object.values(inventory.board.groups).flat().filter(Boolean),socketed=new Set(slotted.map(g=>g.id));
 const isStarterSlotted=socketed.has('burning-arrow');
 const task=chosen?'done':!editing?'mode':isStarterSlotted?'select':picked==='burning-arrow'?'socket':'pick';
 if(guide){
  const hints={mode:'① 點左側「調整寶石」，開啟鑲嵌。',pick:'② 在右側背包點「燃燒箭矢」。',socket:'③ 點左側短弓的空插槽。',select:'④ 點短弓上已插好的燃燒箭矢，設為主攻擊。',done:'完成！按攻擊鍵出招，遊戲會替你瞄準。'};
  const tip=div(hints[task],'guide-tip');tip.setAttribute('role','status');top.after(tip);
  if(task==='done')tip.append(button('完成教學',closeGems));
 }
 const body=div('','pack-body'),wear=div('','pack-equipment'),carry=div('','pack-carry');
 const wearTop=div('','pack-wear-head');
 const carryTop=div('','pack-carry-head');
 const editButton=button(editing?'完成調整':'調整寶石',()=>{
  gemEditor.setEnabled(!editing);packDetail=null;renderGems();
  panel.querySelector('.pack-edit-button')?.focus({preventScroll:true});
 },{selected:editing,className:'pack-edit-button'});
 if(guide&&task==='mode')editButton.classList.add('guide-target');
 wearTop.append(heading('穿戴裝備','h3'),editButton);
 if(state.zone==='trial'&&!state.dead)wearTop.append(button('傳送回'+lastTownName(state),portalToTown,{title:'建立回程門，清完背包可回到這張地圖'}));
 wear.append(wearTop);carryTop.append(heading('背包物品','h3'));carry.append(carryTop);
 body.append(wear,carry);panel.append(body);
 const equipment=div('','pack-worn-grid');
 for(const [group,name] of Object.entries(wearSlots)){
  const equipped=townItems.gear.find(item=>item.id===townItems.equipped[group]);
  const cell=div('','pack-worn');
  cell.dataset.slot=group;
  const slots=inventory.board.groups[group]??[];
  cell.dataset.socketCount=String(slots.length);
  const inspect=()=>{gemEditor.clear();packDetail=equipped?{gear:equipped}:null;renderGems();};
  const caption=button(name,inspect);
  caption.className='pack-worn-name';caption.disabled=!equipped;
  cell.append(caption);
  const plate=div('','pack-plate');
  cell.append(plate);
  if(equipped){
   plate.append(gearIcon(equipped));
   if(!editing){
    const inspectArea=button('',inspect,{title:equipped.name,className:'pack-plate-inspect'});
    inspectArea.setAttribute('aria-label','查看 '+equipped.name);
    plate.append(inspectArea);
   }
  }
  else plate.append(gearIcon(null,group));
  if(slots.length){
   const row=div('','pack-sockets'),ns='http://www.w3.org/2000/svg';
   const cols=slots.length===1?1:2,rows=Math.ceil(slots.length/cols);
   const xy=i=>{const row=Math.floor(i/2);return [cols===1?50:28+44*(row%2?1-i%2:i%2),(row+1)*100/(rows+1)];};
   const links=document.createElementNS(ns,'svg');
   links.setAttribute('viewBox','0 0 100 100');links.setAttribute('preserveAspectRatio','none');
   links.setAttribute('aria-hidden','true');links.classList.add('pack-socket-links');
   for(let i=1;i<slots.length;i++)if(inventory.board.connected(group,i-1,i)){
    const line=document.createElementNS(ns,'line'),[x1,y1]=xy(i-1),[x2,y2]=xy(i);
    for(const [key,v] of Object.entries({x1,y1,x2,y2}))line.setAttribute(key,v);
    links.append(line);
   }
   row.append(links);
   if(!editing)row.setAttribute('aria-hidden','true');
   slots.forEach((g,i)=>{
    const slot=button(g?(g.kind==='active'?'◆':'✦'):'',()=>{
     if(!gemEditor.enabled)return;
     const placed=gemEditor.place(inventory,group,i);
     if(placed){packDetail={gem:placed};}
     else if(g){
      packDetail={gem:g.id};
      if(guide&&g.kind==='active')inventory.select(g.id);
     }
     renderGems();
    },{selected:!!g&&(packDetail?.gem===g.id||chosen?.id===g.id),title:g?.name??name+'第 '+(i+1)+' 個空插槽',className:'pack-socket'});
    slot.disabled=!editing||(!picked&&!g);
    slot.setAttribute('aria-label',slot.title);
    slot.dataset.gem=g?.kind??'empty';
    const [x,y]=xy(i);slot.style.left=x+'%';slot.style.top=y+'%';
    if(editing&&picked&&!g)slot.dataset.placement='true';
    if(guide&&editing&&((task==='socket'&&group==='weapon'&&!g&&i===slots.indexOf(null))||(task==='select'&&g?.id==='burning-arrow')))slot.classList.add('guide-target');
    row.append(slot);
   });
   plate.append(row);
  }else if(equipped&&Object.hasOwn(socketNames,group)){plate.append(div('無插槽','pack-unsocketed'));}
  equipment.append(cell);
 }
 wear.append(equipment);
 if(townItems.flaskBelt){
  const belt=div('','pack-flask-belt');belt.append(heading('藥劑欄','h3'));
  for(const [i,slot] of flaskSlotIds.entries()){
   const g=townItems.gear.find(item=>item.id===townItems.equipped[slot]);
   const key=button((i+1)+(g?' '+g.name:' 空欄'),()=>{gemEditor.clear();packDetail={gear:g};renderGems();});
   key.disabled=!g;belt.append(key);
  }
  wear.append(belt);
 }
 const defence=state.player.defence??{};
 wear.append(div('力量 '+state.player.strength+' · 敏捷 '+state.player.dexterity+' · 智慧 '+state.player.intelligence,'muted'));
 wear.append(div('護甲 '+(defence.armour??0)+' · 閃避 '+(state.player.evasion??0)+' · 護盾 '+(state.player.maximumEnergyShield??0),'muted'));
 wear.append(div('主攻擊：'+(chosen?.name??'普通攻擊'),'muted'));
 if(chosen)wear.append(button('改用普通攻擊',()=>{inventory.automatic.clear();inventory.manual=null;inventory.selected=null;renderGems();}));
 const rows=bagEntries(townItems,inventory);
 const grid=div('','pack-grid');
 const layout=bagLayout(rows);
 carryTop.append(div(layout.positions.reduce((n,p)=>n+p.w*p.h,0)+'／60 格','pack-usage'));
 grid.style.setProperty('--pack-columns',layout.columns);grid.style.setProperty('--pack-rows',layout.rows);
 for(const {item,x,y,w,h} of layout.positions){
  const g=item.data,isGem=item.kind==='gem',isOrb=item.kind==='orb',selected=isGem?(editing?picked===g.id:packDetail?.gem===g.id):isOrb?packDetail?.orb?.id===g.id:packDetail?.gear?.id===g.id;
  const tile=button('',()=>{
   if(isGem){gemEditor.pick(g.id);packDetail={gem:g.id};}
   else{gemEditor.clear();packDetail=isOrb?{orb:g}:{gear:g};}
   renderGems();
  },{selected,title:g.name,className:'pack-item'});
  tile.style.gridArea=(y+1)+' / '+(x+1)+' / span '+h+' / span '+w;
  tile.dataset.kind=isGem?g.kind:item.kind;
  if(item.kind==='gear'){tile.dataset.rarity=g.rarity;tile.dataset.footprint=w+'x'+h;}
  tile.setAttribute('aria-label',g.name);
  tile.append(isGem?div(g.kind==='active'?'◆':'✦','pack-gem-icon'):isOrb?div('◈ ×'+g.count):gearIcon(g));
  if(item.kind==='gear'&&w>1)tile.append(div(gearFamily(g),'pack-item-kind'));
  if(isGem&&guide&&task==='pick'&&g.id==='burning-arrow')tile.classList.add('guide-target');
  grid.append(tile);
 }
 carry.append(grid);
 const details=div('','pack-details');details.setAttribute('aria-live','polite');carry.append(details);
 const selectedGear=packDetail?.gear,selectedGem=inventory.owned.get(packDetail?.gem),selectedOrb=packDetail?.orb;
 const disposal=entry=>{
  if(state.practice||state.zone==='town'||editing)return;
  details.append(button('丟到地上',()=>{
   const next=removeBagEntry(townItems,inventory,entry);
   if(!next)return;
   townItems=next;state=placeFieldEntries(state,state.player,[entry]);gemEditor.clear();packDetail=null;renderGems();
  }));
 };
 if(selectedGear){
  const equipped=!!wornSlot(townItems,selectedGear.id);
  details.append(gearLabel(selectedGear,{detail:true}));
  if(!equipped)disposal({kind:'gear',data:selectedGear,slot:selectedGear.slot});
  if(!editing&&state.zone==='town'){
   const equip=slot=>{
    const next=equipGear(townItems,selectedGear.id,slot);
    const activeNext=activeEquipment(next,equipmentCore(state.progression),state.progression.level);
    if(!equipped&&!wornSlot(activeNext,selectedGear.id)){
     const reason=missingRequirements(selectedGear,state.player,state.progression.level).join('、');
     details.append(div(reason?'需求未達：'+reason:'無法搭配目前武器，或缺少其他裝備提供的素質。','shop-lock'));return;
    }
    if(!gearChangeFits({...townItems,equipped:state.player.activeEquipment},activeNext,inventory)){details.append(div('背包沒有位置放卸下的裝備或寶石。','shop-lock'));return;}
    townItems=next;updateEquipment();saveTown();renderGems();
   };
   if(selectedGear.slot==='flask'&&!equipped){
    for(const [i,key] of flaskSlotIds.entries())details.append(button('配置到 '+(i+1),()=>equip(key)));
   }else if(selectedGear.slot==='ring'&&!equipped)details.append(button('戴左戒',()=>equip('ring')),button('戴右戒',()=>equip('ringRight')));
   else details.append(button(equipped?'卸下':'穿戴',()=>equip()));
  }
  else if(state.zone!=='town')details.append(div('回城後可以更換裝備。','muted'));
 }else if(selectedOrb){
  details.append(heading(pickupName({kind:'orb',data:selectedOrb}),'h3'));disposal({kind:'orb',data:selectedOrb});
 }else if(selectedGem){
  details.append(heading(selectedGem.name+' · 等級 '+(selectedGem.level??1),'h3'));
  if(selectedGem.description)details.append(div(selectedGem.description,'muted'));
  if(socketed.has(selectedGem.id)){
   const actions=div('','button-row');
   if(selectedGem.kind==='active'){
    const gem=inventory.linked(selectedGem.id);
    details.append(div('生效輔助：'+(effectiveSupports(gem.active,gem.supports).map(g=>g.name).join('、')||'無連線且相容的輔助寶石'),'muted'));
    actions.append(button('主攻擊',()=>{inventory.select(selectedGem.id);renderGems();},{selected:chosen?.id===selectedGem.id}));
    for(const key of attackSlots.slice(1)){
     const active=shortcuts.get(key)===selectedGem.id;
     actions.append(button(shortcutLabels[key],()=>{shortcuts.set(key,active?null:selectedGem.id);renderGems();},{selected:active}));
    }
   }
   if(editing){
    actions.append(button(picked===selectedGem.id?'取消移動':'移動寶石',()=>{
     if(gemEditor.pick(selectedGem.id))renderGems();
    },{selected:picked===selectedGem.id}));
    actions.append(button('拔回背包',()=>{if(!bagFits([...rows,{kind:'gem',data:selectedGem}])){details.append(div('背包沒有空格，不能拔下寶石。','shop-lock'));return;}if(gemEditor.remove(inventory,selectedGem.id))renderGems();}));
   }
   details.append(actions);
  }else {disposal({kind:'gem',data:selectedGem});details.append(div(editing?(picked?'點左側裝備的插槽以鑲嵌。':'點寶石拿起，再點插槽。'):'開啟左側「調整寶石」才能鑲嵌。','muted'));}
 }else details.append(div(editing?'點右側寶石，再點左側插槽；點已鑲嵌的寶石可移動或拔下。':'點裝備或物品查看資訊。要移動寶石，先開啟左側「調整寶石」。','muted'));
}
window.addEventListener('resize',()=>{if(panel.open&&tab==='owned')renderGems();});
function practice(id){
 const active=gemById.get(id);if(active?.kind!=='active')return;
 closeGems();
 if(!state.practice){
  if(state.zone==='town')saveTown();
  suspendedCampaign={state,townItems,inventory,hooks,modifiers,enemyModifiers,activeCurrencyChoices,facing,craftSelection,shopTab,shopSearch,shopCompatible,shopShowLocked,townPortal,returnFromBranch,
   toast:$('#toast').textContent,toastUntil};
 }
 modifiers=new ModifierStore();enemyModifiers=new ModifierStore();reset(false);
 inventory=new GemInventory();inventory.acquire(active);inventory.equip(active.id,'weapon',0);inventory.select(active.id);hooks=rangerHooks({modifiers,inventory});
 state.practice=true;state.zone='practice';
 for(const candidate of catalog.filter(s=>s.kind==='support'&&compatible(active,s)))inventory.acquire(candidate);
 state.enemies=[{id:'dummy-1',x:6,y:0,life:2000,maximumLife:2000,evasion:0,defence:{},radius:.4,speed:0},
 {id:'dummy-2',x:8,y:1.75,life:2000,maximumLife:2000,evasion:0,defence:{},radius:.4,speed:0},
 {id:'dummy-3',x:8,y:-1.75,life:2000,maximumLife:2000,evasion:0,defence:{},radius:.4,speed:0}];
 notify('試射場：'+active.name+'。從選單離開試射，即可回到主線。');
}
function leavePractice(){
 if(!state.practice||!suspendedCampaign)return;
 const saved=suspendedCampaign;
 suspendedCampaign=null;
 ({state,townItems,inventory,hooks,modifiers,enemyModifiers,activeCurrencyChoices,facing,craftSelection,shopTab,shopSearch,shopCompatible,shopShowLocked,townPortal,returnFromBranch,toastUntil}=saved);
 $('#toast').textContent=saved.toast;
 closeMenu();renderVersion();
}
function renderLibrary(){
 const text=tab==='practice'?'用木樁試射任一已接入技能，並從背包搭配相容輔助。主線會暫停，從選單離開試射即可返回。同一分頁才會保留未存進度。':'收錄 PoE 1 3.30 投射物主動寶石及直接相關的輔助。這是倖存者版改編，並非原作逐項數值複製。';
 panel.append(div(text,'muted'));
 const toolbar=div('','toolbar'),input=document.createElement('input');input.type='search';input.placeholder='搜尋繁中或英文名稱';input.value=search;input.setAttribute('aria-label','搜尋寶石');
 toolbar.append(input);
 const result=div('','library-list'),summary=div('','muted');
 function refresh(){
  const q=search.trim().toLowerCase(),isPractice=tab==='practice';
  const list=researchIndex.filter(g=>(!isPractice||(g.playable&&!g.support))&&(filter==='all'||(filter==='active'&&!g.support)||(filter==='support'&&g.support)||(filter==='enabled'&&g.playable))&&(!q||[g.zh,g.en].some(n=>n.toLowerCase().includes(q))));
  summary.textContent=list.length+' 筆結果';
  result.replaceChildren();
  for(const rec of list){
   if(isPractice){const g=catalog.find(x=>x.sourceKey===rec.key);result.append(card(g,()=>practice(g.id),false,true));continue;}
   const item=div('','index-item'),title=document.createElement('a');title.href='https://poedb.tw/tw/'+rec.slug;title.target='_blank';title.rel='noopener noreferrer';title.textContent=rec.zh;
   const details=document.createElement('small');details.textContent=(rec.support?'輔助':'主動')+' · '+(rec.playable?'已接入':'僅圖鑑')+' · '+rec.en;item.append(title,details);result.append(item);
  }
 }
 if(tab==='library')for(const [k,n] of [['all','全部'],['active','主動'],['support','輔助'],['enabled','已接入']])toolbar.append(button(n,()=>{filter=k;for(const b of toolbar.querySelectorAll('button'))b.setAttribute('aria-pressed',b.textContent===n);refresh();},{selected:filter===k}));
 input.addEventListener('input',()=>{search=input.value;refresh();});panel.append(toolbar,summary,result);refresh();
}
function renderLevelReward(){
 reward.replaceChildren();
 const choices=activeCurrencyChoices??rollCurrencyChoices();
 activeCurrencyChoices=choices;
 if(state.zone==='town')saveTown();
 const level=state.progression.level-state.progression.pendingChoices+1;
 reward.append(heading('等級 '+level+' · 通貨三選一'),div('選一顆通貨，直接存入倉庫。','muted'));
 const options=div('','currency-choices');
 for(const orb of choices)options.append(button(orb+' ×1',()=>{
  if(activeCurrencyChoices!==choices||!state.progression.pendingChoices||state.dead)return;
  const result=claimLevelCurrency(state.progression,townItems.storedOrbs,choices,orb);
  state.progression=result.progression;
  townItems={...townItems,storedOrbs:result.wallet};
  notify('已取得 '+orb);
  activeCurrencyChoices=null;
  if(state.progression.pendingChoices>0)renderLevelReward();
  else {activeCurrencyChoices=null;reward.hidden=true;town.inert=false;}
 }));
 reward.append(options);
}
function renderShop(){
 const surface=townDialog;surface.classList.remove('craft-dialog');
 surface.replaceChildren();
 const top=div('','shop-top');
 top.append(heading('奈莎 · 寶石'),button('返回奈莎',()=>renderNpc('nessa')));
 const wallet=div('持有金幣：'+state.gold,'shop-wallet');wallet.id='shop-wallet';
 top.append(wallet);
 top.append(div('普通寶石隨主線與角色等級開放。覺醒、變異等特殊寶石不販售。','muted'));
 const tools=div('','toolbar');
 const chosen=inventory.current()?.active;
 const filter=button(shopCompatible?'只看目前技能相容':'顯示全部輔助',()=>{
  shopCompatible=!shopCompatible;filter.textContent=shopCompatible?'只看目前技能相容':'顯示全部輔助';filter.setAttribute('aria-pressed',shopCompatible);refresh();
 },{selected:shopCompatible});
 const activeBtn=button('主動技能',()=>changeTab('active'),{selected:shopTab==='active'});
 const supportBtn=button('輔助寶石',()=>changeTab('support'),{selected:shopTab==='support'});
 const locked=button('顯示未解鎖',()=>{
  shopShowLocked=!shopShowLocked;locked.textContent=shopShowLocked?'隱藏未解鎖':'顯示未解鎖';
  locked.setAttribute('aria-pressed',shopShowLocked);refresh();
 },{selected:shopShowLocked});
 locked.textContent=shopShowLocked?'隱藏未解鎖':'顯示未解鎖';
 const input=document.createElement('input');input.type='search';input.placeholder='搜尋寶石';input.setAttribute('aria-label','搜尋商店寶石');input.value=shopSearch;
 const results=div('','library-list shop-list');
 const count=div('','muted');
 const done=button('關閉',()=>townDialog.close());
 function changeTab(kind){
  shopTab=kind;shopSearch='';input.value='';
  activeBtn.setAttribute('aria-pressed',kind==='active');supportBtn.setAttribute('aria-pressed',kind==='support');
  filter.hidden=kind!=='support'||!chosen;refresh();
 }
 function refresh(){
  const active=shopTab==='support'&&shopCompatible?chosen:null;
  const q=shopSearch.trim().toLowerCase();
  const context={progression:state.progression,campaign:shopCampaign(state)};
  const stock=shopStock(catalog,ownedOrStored(),shopTab,active).map(g=>({g,status:gemAvailability(g,context)}))
   .filter(({g,status})=>status.listed&&(!q||g.name.toLowerCase().includes(q)||g.id.includes(q.replaceAll(' ','-'))));
  const offers=stock.filter(({status})=>status.available||shopShowLocked||q)
   .sort((a,b)=>Number(b.status.available)-Number(a.status.available)||a.status.requiredLevel-b.status.requiredLevel);
  count.textContent=offers.length?offers.filter(({status})=>status.available).length+' 顆已解鎖':'沒有符合條件的普通寶石。';
  results.replaceChildren();
  for(const {g,status} of offers){
   const cost=gemPrice(g);
   const item=card({...g,name:g.name+' · '+cost+' 金幣'},()=>{
    if(!bagCanAdd(townItems,inventory,{kind:'gem',data:g}))return;
    const bought=purchaseGem({progression:state.progression,campaign:shopCampaign(state),gold:state.gold,
      catalog,ownedIds:ownedOrStored(),inTown:state.zone==='town'},g.id);
    inventory.acquire(bought.gem);
    state.gold=bought.gold;
    wallet.textContent='持有金幣：'+state.gold;
    saveTown();
    notify('已購買 '+g.name+'，可在寶石背包插上並選為目前技能。');
    refresh();
   },false,true);
   if(!status.available)item.append(div('未解鎖：'+status.reason,'shop-lock'));
   else if(state.gold<cost)item.append(div('金幣不足','shop-lock'));
   else if(!bagCanAdd(townItems,inventory,{kind:'gem',data:g}))item.append(div('背包沒有空格','shop-lock'));
   item.classList.add('shop-item');item.disabled=!status.available||state.gold<cost||!bagCanAdd(townItems,inventory,{kind:'gem',data:g});results.append(item);
  }
 }
 input.addEventListener('input',()=>{shopSearch=input.value;refresh();});
 filter.hidden=shopTab!=='support'||!chosen;
 tools.append(activeBtn,supportBtn,filter,locked,input);
 top.append(tools,count);
 surface.append(top,results,done);
 refresh();
}
function townPage(title){
 townDialog.classList.remove('craft-dialog','talent-dialog','world-map-dialog');townDialog.replaceChildren();
 const top=div('','panel-top');
 top.append(heading(title),button('關閉',()=>townDialog.close()));
 townDialog.append(top,div('持有金幣：'+state.gold,'shop-wallet'));
}
const gearFamily=g=>itemVisual(g).label;
function gearIcon(g,emptySlot){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.classList.add('gear-icon');svg.setAttribute('aria-hidden','true');svg.dataset.rarity=g?.rarity??'普通';
 const icon=g?itemVisual(g):itemSlotVisual(emptySlot);svg.dataset.empty=String(!g);
 const use=document.createElementNS(svg.namespaceURI,'use');
 use.setAttribute('href','./assets/item-atlas.svg?v='+buildVersion+'#'+icon.id);svg.append(use);
 if(g){
  const png=document.createElementNS(svg.namespaceURI,'image');
  png.setAttribute('width','100%');png.setAttribute('height','100%');
  png.style.imageRendering='pixelated';
  const bitmap=new Image();
  bitmap.onload=()=>{png.setAttribute('href',bitmap.src);use.remove();svg.append(png);};
  bitmap.src=itemPngUrl(g);
 }
 return svg;
}
function gearLabel(g,{detail=false}={}){
 const card=div('','gear-label'),caption=div('','gear-copy');
 const title=document.createElement('strong');title.textContent=g.name;
 card.dataset.rarity=g.rarity;
  caption.append(title,div((itemBase(g)?.en?gearFamily(g):gearSlots[g.slot])+' · '+g.rarity+(g.id&&wornSlot(townItems,g.id)?' · 穿戴中':''),'gear-tagline'));
 const mods=g.affixes??[];
 const put=(text,cls='gear-base-line')=>caption.append(div(text,cls));
  if(detail&&g.baseId){
  const r=equipmentRequirements(g),base=itemBase(g),missing=missingRequirements(g,state.player,state.progression.level);
  caption.append(div('需求：等級 '+r.level+['strength','dexterity','intelligence'].map((k,i)=>r[k]?' · '+['力量','敏捷','智慧'][i]+' '+r[k]:'').join(''),missing.length?'shop-lock':'muted'));
  if(base.resource)caption.append(div('消耗 '+base.cost+'／'+base.capacity+' 充能 · '+base.duration+' 秒 · 充能滿自動使用'+
   Object.entries(base.recovery).map(([k,n])=>' · 回復 '+n+(k==='life'?' 生命':' 魔力')).join('')+(base.move?' · +40% 移動速度':''),'muted'));
  if(base.weapon)caption.append(div('物理 '+base.weapon.damage.physical.join('–')+' · 攻速 '+base.weapon.attacksPerSecond+' · 暴擊 '+Math.round(1000*base.weapon.criticalChance)/10+'%','muted'));
  if(base.sourceImplicit)caption.append(div('底材固有：'+base.sourceImplicit+(knownImplicitPending(g)?'（效果尚未接入）':''),'muted'));
  if(g.id&&wornSlot(townItems,g.id)&&!Object.values(state.player.activeEquipment??{}).includes(g.id))caption.append(div('目前不符合裝備條件，效果停用','shop-lock'));
 }
 if(detail&&g.itemLevel)caption.append(div('物品等級 '+g.itemLevel+(g.socketGroups?' · '+socketSummary(g.socketGroups)+(itemBase(g)&&socketCapacity(itemBase(g),g.itemLevel)?'（此底材與物品等級最多 '+socketCapacity(itemBase(g),g.itemLevel)+' 孔）':''):''),'muted'));
 if(detail&&g.dropArea)caption.append(div('掉落：'+g.dropArea+' · '+g.dropSource,'muted'));
 if(detail){
  const def=gearDefenceLabel(g);
  if(def.length)put(def.join('　'));
  if(!g.baseId)put(itemAffix(g));
  if(mods.length){
   caption.append(div('','gear-affix-divider'));
   for(const mod of [...mods].sort((a,b)=>a.side===b.side?0:a.side==='prefix'?-1:1))put(affixText(mod)+(mod.tier?'　T'+mod.tier:''),'gear-affix-line');
  }
 }
 card.append(gearIcon(g),caption);return card;
}
function renderEquipment(){
 townPage('背包');
 const sections=div('','toolbar');
 sections.append(button('裝備與物品',()=>{},{selected:true}),button('寶石與技能',()=>{
  townDialog.close();openGems();
 }));
 townDialog.append(sections);
 const equipped=Object.entries(gearSlots).map(([slot,label])=>[slot,label,townItems.gear.find(g=>g.id===townItems.equipped[slot])]);
 const grid=div('','equipment-grid');
 for(const [,label,item] of equipped)grid.append(item?gearLabel(item,{detail:true}):div(label+' · 未穿戴','muted gear-empty'));
 const d=state.player.defence??{},pct=n=>new Intl.NumberFormat('zh-TW',{style:'percent',maximumFractionDigits:1}).format(n);
 const stat=div('攻擊格擋 '+pct(d.attackBlock??0)+'／'+pct(d.maximumAttackBlock??.75)+' 上限 · 法術格擋 '+pct(d.spellBlock??0)+'／'+pct(d.maximumSpellBlock??.75)+' 上限','muted');
 stat.id='block-summary';
 const armour=div('護甲 '+(d.armour??0)+' · 閃避值 '+(state.player.evasion??0)+' · 能量護盾 '+(state.player.maximumEnergyShield??0)+((state.player.rules?.divineShield||state.player.rules?.ghostDance)?
  ' · 能量護盾回復上限 '+recoveryLimit(state.player,'energyShield'):''),'muted');
 armour.id='armour-summary';
 townDialog.append(heading('角色防禦','h3'),stat,armour,heading('已穿戴','h3'),grid,heading('裝備背包','h3'));
 for(const item of townItems.gear)renderGearRow(item,renderEquipment);
 if(state.zone!=='town')townDialog.append(div('回城後可更換與打造裝備。','muted'));
}
function renderGearRow(g,refresh){
 const equipped=!!wornSlot(townItems,g.id);
 const row=div('','town-item');row.append(gearLabel(g,{detail:true}));
 if(state.zone==='town')row.append(button(equipped?'卸下 '+g.name:'穿戴 '+g.name,
  ()=>{townItems=equipGear(townItems,g.id);updateEquipment();refresh();},{selected:equipped}));
 townDialog.append(row);
}
function renderNpc(npc){
 const person=townNpcs[npc];
 townPage('獅眼守望 · '+person.name);
 const ready=actOneQuests.filter(q=>q.npc===person.name&&questState(state.quests,q.id)==='ready').length;
 const actions=div('','button-row');
 actions.append(button('任務回報'+(ready?'（'+ready+'）':''),()=>renderQuests(npc)));
 if(person.shop)actions.append(button('購買'+person.shop,()=>renderVendor(npc)),button('販賣物品',()=>renderSell(npc)));
 if(npc==='nessa')actions.append(button('購買寶石',renderShop));
 townDialog.append(actions);
}
function renderVendor(npc){
 const person=townNpcs[npc],before=townItems;
 townItems=initVendorStock(townItems,state.progression.level);
 if(before!==townItems)saveTown();
 townPage(person.name+' · '+person.shop);
 townDialog.append(button('返回'+person.name,()=>renderNpc(npc)),
  div('角色每升 1 級換一批貨。同級來回進城、關閉商店或讀檔都不會補貨。購買前可查看詞綴和插槽。','muted'));
 for(const offer of vendorOffers(townItems,npc)){
  const row=div('','town-item');
  const sell=button(offer.sold?'售完':'購買 · '+offer.price+' 金幣',()=>{
   const bought=buyVendorOffer(townItems,state,npc,offer.id,offer.level,inventory);
   if(!bought)return;
   townItems=bought.town;state.gold=bought.gold;saveTown();notify('已購買 '+bought.item.name+'，請到背包查看。');renderVendor(npc);
  });
  const fits=bagCanAdd(townItems,inventory,{kind:'gear',slot:offer.item.slot,data:offer.item});
  if(!fits&&!offer.sold)sell.textContent='背包沒有位置';
  sell.disabled=offer.sold||state.gold<offer.price||!fits;
  row.append(gearLabel(offer.item,{detail:true}),sell);townDialog.append(row);
 }
}
function renderSell(npc){
 townPage(townNpcs[npc].name+' · 販賣物品');
 townDialog.append(button('返回'+townNpcs[npc].name,()=>renderNpc(npc)),div('只會列出背包物品，不會賣掉已穿戴的裝備和已鑲嵌的寶石。','muted'));
 const entries=bagEntries(townItems,inventory);
 if(!entries.length)townDialog.append(div('背包沒有可販賣的物品。','muted'));
 for(const entry of entries){
  const row=div('','town-item');
  row.append(entry.kind==='gear'?gearLabel(entry.data,{detail:true}):div(pickupName(entry)));
  const price=resalePrice(entry);
  row.append(button('賣出 · '+price+' 金幣',()=>{
   if(state.zone!=='town')return;
   const next=removeBagEntry(townItems,inventory,entry);
   if(!next)return;
   townItems=next;state.gold+=price;saveTown();renderSell(npc);
  }));
  townDialog.append(row);
 }
}
function renderStash(){
 townPage('獅眼守望 · 倉庫');
 townDialog.append(div('存取本局的裝備與寶石。需先卸下穿戴中的裝備或插槽中的寶石。','muted'));
 const row=(label,action,disabled=false)=>{
  const r=div('','town-item'),b=button(action.label,action.run);b.disabled=disabled;r.append(typeof label==='string'?div(label):label,b);townDialog.append(r);
 };
 const vault=div('','currency-vault');vault.setAttribute('aria-label','通貨倉庫');
 for(const orb of currencies){
  const cell=div('','currency-cell');
  cell.append(div(orb),div('×'+currencyBalance(townItems.storedOrbs,orb),'currency-count'));vault.append(cell);
 }
 for(const [orb,count] of Object.entries(townItems.carriedOrbs??{}))row(orb+' ×'+count,{
  label:'存入倉庫',run:()=>{
   const carriedOrbs={...townItems.carriedOrbs};delete carriedOrbs[orb];
   townItems={...townItems,carriedOrbs,storedOrbs:creditCurrency(townItems.storedOrbs,Array(count).fill(orb))};saveTown();renderStash();
  }});
 townDialog.append(heading('通貨倉庫','h3'),vault,div('通貨固定格累計；打造時直接從倉庫扣除。','muted'),heading('背包','h3'));
 for(const g of townItems.gear)row(gearLabel(g),{label:'存入 '+g.name,run:()=>{townItems=transferGear(townItems,g.id,true);renderStash();}},!!wornSlot(townItems,g.id));
 const socketed=new Set(Object.values(inventory.board.groups).flat().map(g=>g?.id));
 for(const g of inventory.owned.values())row(g.name+' · 等級 '+g.level,{label:'存入 '+g.name,run:()=>{transferGem(townItems,inventory,g.id,true);gemEditor.clear();renderStash();}},socketed.has(g.id));
 townDialog.append(heading('已存放','h3'));
 if(!townItems.storedGear.length&&!townItems.storedGems.size)townDialog.append(div('倉庫目前是空的。','muted'));
 for(const g of townItems.storedGear){
  const entry={kind:'gear',slot:g.slot,data:g};
  row(gearLabel(g),{label:'取出 '+g.name,run:()=>{
   if(!bagCanAdd(townItems,inventory,entry)||!townItems.storedGear.some(x=>x.id===g.id))return;
   townItems={...townItems,storedGear:townItems.storedGear.filter(x=>x.id!==g.id),gear:[...townItems.gear,g]};saveTown();renderStash();
  }},!bagCanAdd(townItems,inventory,entry));
 }
 for(const g of townItems.storedGems.values())row(g.name+' · 等級 '+g.level,{label:'取出 '+g.name,run:()=>{transferGem(townItems,inventory,g.id,false);renderStash();}},inventory.owned.has(g.id)||!bagFits([...bagEntries(townItems,inventory),{kind:'gem',data:g}]));
}
let craftSelection={item:null,category:'basic',entry:null,family:null};
function renderCraft({message='',focus}={}){
 const oldRail=townDialog.querySelector('.craft-rail')?.scrollTop??0;
 const oldTabs=townDialog.querySelector('.craft-tabs')?.scrollLeft??0;
 townPage('獅眼守望 · 裝備打造');
 townDialog.classList.add('craft-dialog');
 const categories=craftCategories.filter(group=>group.entries.length);
 const category=categories.find(group=>group.id===craftSelection.category)??categories[0];
 const item=townItems.gear.find(g=>g.id===craftSelection.item)??townItems.gear[0];
 craftSelection.item=item?.id??null;
 const picker=document.createElement('select');picker.id='craft-target';picker.setAttribute('aria-label','選擇裝備');
 if(!item)picker.append(new Option('背包沒有可打造的裝備',''));
 for(const piece of townItems.gear)picker.append(new Option(piece.name+' · '+piece.rarity+(!!wornSlot(townItems,piece.id)?' · 穿戴中':''),piece.id));
 picker.value=item?.id??'';picker.disabled=!item;
 picker.onchange=()=>{craftSelection.item=picker.value;renderCraft({focus:'craft-target'});};
 const tabs=div('','craft-tabs');tabs.setAttribute('aria-label','打造分類');
 for(const group of categories){
  const tab=button(group.name,()=>{
   if(category.id!==group.id)craftSelection={...craftSelection,category:group.id,entry:null,family:null};
   renderCraft({focus:'craft-tab-'+group.id});
  },{selected:category.id===group.id});tab.id='craft-tab-'+group.id;tabs.append(tab);
 }
 const split=div('','craft-body'),rail=div('','craft-rail'),sheet=div('','craft-item');
 rail.setAttribute('aria-label','通貨與工藝');sheet.setAttribute('aria-label','裝備目前狀態');
 const entries=category.entries,families=new Map();
 const addEntry=(entry,container)=>{
  const selected=craftSelection.entry===entry.id;
  const pick=button(entry.name,()=>{craftSelection.entry=entry.id;renderCraft({focus:'craft-entry-'+entries.findIndex(e=>e.id===entry.id)});},{selected});
  pick.id='craft-entry-'+entries.findIndex(e=>e.id===entry.id);
  pick.append(div('倉庫 '+currencyBalance(townItems.storedOrbs,entry.id),'currency-count'));container.append(pick);
 };
 for(const entry of entries){
  if(entry.family){if(!families.has(entry.family))families.set(entry.family,[]);families.get(entry.family).push(entry);}
  else addEntry(entry,rail);
 }
 for(const [family,tiers] of families){
  const expanded=family===craftSelection.family;
  const toggle=button(family,()=>{craftSelection.family=expanded?null:family;renderCraft();});
  toggle.setAttribute('aria-expanded',String(expanded));rail.append(toggle);
  if(expanded)for(const tier of tiers)addEntry({...tier,name:tier.tier?'T'+tier.tier:tier.name},rail);
 }
 if(item){
  sheet.append(gearLabel(item),div('物品等級 '+(item.itemLevel??1),'muted'),heading('底材屬性','h3'),div(itemAffix(item),'muted'));
  for(const [side,label] of [['prefix','前綴'],['suffix','後綴']]){
   const lines=(item.affixes??[]).filter(a=>a.side===side);
   const cap=item.rarity==='稀有'?3:item.rarity==='魔法'?1:0;
   sheet.append(heading(label+' '+lines.length+'／'+cap,'h3'));
   if(!lines.length)sheet.append(div('無','muted'));
   for(const line of lines)sheet.append(div('T'+(line.tier??3)+' · '+affixText(line),'craft-affix'));
  }
  const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='可能出現的詞綴';details.append(summary);
  for(const [side,label] of [['prefix','前綴'],['suffix','後綴']]){
   details.append(heading(label,'h3'));
   for(const line of affixCatalog(item.slot,item.itemLevel,item.baseId).filter(a=>a.side===side))
    for(const tier of line.tiers)details.append(div('T'+tier.tier+' · '+tier.text,'muted'));
  }
  sheet.append(details);
 }else sheet.append(div('先在背包準備一件裝備。','muted'));
 split.append(rail,sheet);
 const footer=div('','craft-footer'),selected=entries.find(entry=>entry.id===craftSelection.entry);
 const verdict=selected?craftAvailability(item,selected.id,townItems.storedOrbs):null;
 const note=div(message||(verdict?.reason??'')||(selected?'消耗 1 顆 '+selected.name:'先選擇左欄的通貨。'),'muted');
 note.setAttribute('role','status');
 const apply=button(selected?'打造 · '+selected.name+' ×1':'打造',()=>{
  if(state.zone!=='town')return;
  const result=craftGear(townItems,item.id,selected.id);
  townItems=result.town;updateEquipment();
  renderCraft({message:'已使用 1 顆 '+selected.name+'。',focus:'craft-apply'});
 });
 apply.id='craft-apply';apply.disabled=!verdict?.enabled;
 if(verdict?.description)footer.append(div(verdict.description));
 footer.append(note,apply);
 townDialog.append(picker,tabs,split,footer);
 rail.scrollTop=oldRail;tabs.scrollLeft=oldTabs;
 if(focus)document.getElementById(focus)?.focus({preventScroll:true});
}
function renderTalents(){
 townPage('主天賦樹');
 townDialog.classList.add('talent-dialog');
 const tree=div('','talent-tree');
 townDialog.append(tree);
 renderTalentTree(tree,{progression:state.progression,onRefund:state.zone==='town'&&!state.practice?id=>{
  const result=refundPassive(state.progression,id);
  if(!result)return null;
  state.progression=result;updateEquipment();saveTown();return state.progression;
 }:null,onAllocate:(id,option)=>{
  if(state.practice)return;
  state.progression=allocateTalent(state.progression,id,option);
  updateEquipment();return state.progression;
 }});
 if(state.practice)townDialog.append(div('技能試射不會保留或使用主線天賦點。','muted'));
}
function openService(render){
 if(state.zone!=='town'||state.progression.pendingChoices)return;
 clearInput();render();townDialog.showModal();
}
for(const npc of Object.keys(townNpcs))$('#npc-'+npc).onclick=()=>openService(()=>renderNpc(npc));
$('#stash-keeper').onclick=()=>openService(renderStash);
$('#forge-open').onclick=()=>openService(()=>renderCraft());
function openCharacterPanel(draw){
 if(townDialog.open||guideChoice.open||panel.open||gameMenu.open||state.progression.pendingChoices)return;
 clearInput();acc=0;draw();townDialog.showModal();
}
$('#gear-open').onclick=openGems;
$('#talent-open').onclick=()=>openCharacterPanel(renderTalents);
townDialog.addEventListener('close',()=>{townDialog.classList.remove('craft-dialog','talent-dialog','world-map-dialog');clearInput();acc=0;});
reset(false);setupStartup();guideChoice.showModal();updates.check();
const menuStart=$('#menu-start'),restart=$('#restart'),confirmRestart=$('#confirm-restart');
function restartPhase(confirming){
 restart.hidden=confirming||state.practice;confirmRestart.hidden=!confirming||state.practice;
 $('#exit-practice').hidden=!state.practice;
 $('#restart-warning').hidden=!confirming;
}
$('#menu-open').onclick=()=>{clearInput();acc=0;restartPhase(false);renderVersion();gameMenu.showModal();};
function closeMenu(){gameMenu.close();clearInput();acc=0;$('#menu-open').focus();}
menuStart.onclick=closeMenu;
 $('#exit-practice').onclick=leavePractice;
restart.onclick=()=>{restartPhase(true);confirmRestart.focus();};
confirmRestart.onclick=newRun;
$('#version-badge').onclick=()=>$('#menu-open').click();
$('#dismiss-version').onclick=()=>{updates.dismiss(availableVersion);availableVersion=null;renderVersion();};
$('#apply-version').onclick=()=>{
 if(!availableVersion||state.zone!=='town'||!saveTown())return;
 const url=new URL('./',location.href);url.searchParams.set('v',availableVersion);location.replace(url);
};
document.addEventListener('click',e=>{
 if(e.target.closest?.('button'))queueMicrotask(()=>{if(state.zone==='town')saveTown();});
});
document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState==='hidden'){if(state.zone==='town')saveTown();}
 else updates.check();
});
addEventListener('pagehide',()=>{if(state.zone==='town')saveTown();});
gameMenu.addEventListener('cancel',e=>{e.preventDefault();closeMenu();});
addEventListener('keydown',e=>{
 if(!enabled())return;
 const shortcut=keyboardAttackSlot(e.code);
 if(shortcut&&!e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();if(!e.repeat)queueAttack(shortcut);return;}
 if(e.key.toLowerCase()==='i'){openGems();return;}
 if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))e.preventDefault();
 keys.add(e.key.toLowerCase());
});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
addEventListener('blur',clearInput);
const attackButtons=Object.fromEntries(attackSlots.map(slot=>[slot,slot==='main'?$('#manual-skill'):$('[data-combat-slot="'+slot+'"]')]));
function queueAttack(slot){
 if(enabled()&&!mapCleared()&&(slot==='main'||linkedShortcut(inventory,slot,shortcuts))){
  const key=attackButtons[slot];key.dataset.tap='true';
  setTimeout(()=>{key.dataset.tap='false';},130);manualQueued=slot;
 }
}
for(const slot of attackSlots){
 const button=attackButtons[slot],{x,y,size}=controlPlacement(slot);
 button.style.setProperty('--slot-x',x+'px');button.style.setProperty('--slot-y',y+'px');
 button.style.setProperty('--slot-size',size+'px');
 button.onclick=()=>queueAttack(slot);
}
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onmousedown=e=>{
 const slot=mouseAttackSlot(e.button);
 if(slot&&slot!=='main'&&enabled()){e.preventDefault();queueAttack(slot);}
};
canvas.onpointerdown=e=>{
 if(!enabled()||e.button!==0||origin)return;
 origin={x:e.clientX,y:e.clientY,id:e.pointerId,mouse:e.pointerType==='mouse',dragged:false};canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove=e=>{
 if(origin?.id!==e.pointerId)return;
 const x=e.clientX-origin.x,y=e.clientY-origin.y;
 if(Math.hypot(x,y)>=6)origin.dragged=true;
 if(origin.dragged)dir={x:x/40,y:y/40};
};
function endDrag(e,click=false){
 if(origin?.id!==e.pointerId)return;
 const tap=origin.mouse&&!origin.dragged&&Math.hypot(e.clientX-origin.x,e.clientY-origin.y)<6;
 origin=null;dir={x:0,y:0};
 if(click&&tap)queueAttack('main');
}
canvas.onpointerup=e=>endDrag(e,true);
canvas.onlostpointercapture=canvas.onpointercancel=endDrag;
function simulate(){
 const direction=origin?dir:{x:Number(keys.has('arrowright'))-Number(keys.has('arrowleft')),
  y:Number(keys.has('arrowdown'))-Number(keys.has('arrowup'))};
 const magnitude=Math.hypot(direction.x,direction.y);
 if(magnitude)facing={x:direction.x/magnitude,y:direction.y/magnitude};
 if(mapCleared()){
  const v=.02*state.player.speed/Math.max(1,magnitude),e=state.encounter;
  state.player={...state.player,x:Math.max(-3,Math.min(e.endX+4,state.player.x+direction.x*v)),
   y:Math.max(-e.margin,Math.min(e.margin,state.player.y+direction.y*v))};return;
 }
 const slot=manualQueued;manualQueued=null;
 const linked=slot?linkedShortcut(inventory,slot,shortcuts):null;
 const pressed=!!slot&&(slot==='main'||!!linked);
 const visibleTarget=pressed&&!linked?.active.warcry?nearestEnemy(state.player,state.enemies,state.player.attackRange??10):null;
 if(pressed&&!visibleTarget&&!linked?.active.warcry&&(state.noTargetHintUntil??0)<=state.time){
  state.noTargetHintUntil=state.time+1.1;notify('射程內沒有敵人');
 }
 if(pressed&&linked?.active?.warcry&&state.player.strength<linked.active.strengthRequirement)
  notify('力量未達 '+linked.active.strengthRequirement+'，無法使用'+linked.active.name);
 if(pressed&&linked?.active?.tags.includes('attack')&&linked.active.weaponTypes?.length&&state.player.gearActive&&
  !linked.active.weaponTypes.includes(state.player.weaponFamily)&&!(state.player.shieldEquipped&&linked.active.weaponTypes.includes('Shield')))
   notify('武器類型不符合 '+linked.active.name+' 的需求');
 const step=state.zone==='beach'?stepBeach:state.zone==='trial'?stepTrial:stepWorld;
 const previousLevel=state.progression.level;
 state=step(state,.02,{...hooks,direction,buttonAttack:{pressed,linked},manaRegen:((state.practice?22:2.85)+(state.player.manaRegenFlat??0))*(state.player.manaRegenMultiplier??1),enemyModifiers,experienceRequired:state.practice?null:xpCost,deferLoot:true,starterSkillReady:gemSocketedForOpening()});
 state.combatVisual=combatVisuals(state.combatVisual,state.events,state.time);
 state.animMoving=magnitude>0;
 if(state.combatVisual.strike?.at===state.time&&Math.hypot(state.combatVisual.strike.dx,state.combatVisual.strike.dy)>0)
  facing={x:state.combatVisual.strike.dx,y:state.combatVisual.strike.dy};
 if(state.progression.level>previousLevel)updateEquipment({refill:false});
 state.quests=trackQuestEvents(state.quests,state.encounter?.stageId??state.zone,state.events??[]);
 for(const ev of state.events??[]){
  if(ev.type==='quest-item')notify('取得 '+ev.label);
  if(ev.type==='spike-hit'&&!state.dead)notify('被尖刺刺中 · 短暫定身');
  if(ev.type==='boss-arrives')notify('遭遇 '+ev.name+'！');
  if(ev.type==='map-boss-defeated')notify('尾王已擊敗，繼續往出口前進。');
  if(ev.type==='trial-cleared')notify(state.encounter.stageName+'通關。');
  if(ev.type==='boss-phase')notify(state.zone==='beach'?ev.name:ev.name+'進入第二階段！');
  if(ev.type==='glyphs-needed')notify('獸巢還有雕紋。走近未拾取的雕紋即可收集。');
  if(ev.type==='glyph')notify('已找到 '+ev.count+'/3 個雕紋。');
  if(ev.type==='kill'){
   state.kills++;
   const ups=inventory.grantExperience(ev.experience,state.progression.level,{skillIds:attackSlots.map(slot=>linkedShortcut(inventory,slot,shortcuts)?.active.id).filter(Boolean)});
   if(ups.length)notify(ups.map(g=>g.name+' 升到 '+g.level+' 級').join('、'));
   if(state.zone==='beach'||state.zone==='trial'){
    state.gold+=ev.gold;
    if(state.zone==='beach'&&state.strand&&ev.target==='shore-1'&&!state.strand.gemDropped){
     state={...placeFieldLoot(state,ev,{gems:[gemById.get('burning-arrow')]}),strand:{...state.strand,gemDropped:true}};
     notify('飢餓的屍體掉了燃燒箭矢，走近可以撿起。');
    }
    if(ev.boss||ev.rarity==='unique'){
     const next=spawnLootChest(state,ev);
     if(next!==state)notify((ev.name??'傳奇怪物')+'已擊敗 · 地上掉落戰利品寶箱');
     state=next;
    }else if(state.zone==='trial'){
     const gem=selectDroppedGem(ev,catalog,fieldOwnedIds(),{progression:state.progression,campaign:shopCampaign(state)});
     const dropped=queueTrialLoot({...state,pendingLoot:emptyBattleLoot()},ev,{gem,canonical:true}).pendingLoot;
     state=placeFieldLoot(state,ev,dropped);
    }
   }
  }
 }
 if(!enabled())clearInput();
}
const fieldOwnedIds=()=>[...ownedOrStored(),...(state.fieldDrops??[]).filter(x=>x.kind==='gem').map(x=>x.data.id)];
let groundSignature=null;
const gemSocketedForOpening=()=>inventory.board.groups.weapon?.some(g=>g?.id==='burning-arrow')===true;
function strandCan(action){return canInteract()&&state.zone==='beach'&&state.strand&&!state.strand[action]&&strandClose(state.player,action==='support'?'supportChest':action,action==='support'?2.3:2.6);}
for(const [key,id] of [['weapon','strand-weapon'],['exile','strand-exile'],['support','strand-chest']])$('#'+id).onclick=()=>{
 if(!strandCan(key))return;
 state.strand={...state.strand,[key]:true};
 if(key==='weapon'){
  townItems=equipGear(townItems,'starter-weapon');updateEquipment({refill:false});notify('已拾取並裝備粗製弓。');
 }else if(key==='exile'){
  state={...state,enemies:[...state.enemies,awakeHungryCorpse()]};notify('飢餓的屍體從流亡者旁撲了過來！');
 }else{
  state=placeFieldLoot(state,strandRoute.supportChest,{gems:[gemById.get('momentum')]});
  notify('大箱子裡有動量輔助，撿起後裝在與主動寶石相連的插槽。');
 }
 renderLootActions();
};
function renderLootActions(){
 $('#strand-weapon').hidden=!strandCan('weapon');
 $('#strand-exile').hidden=!strandCan('exile');
 $('#strand-chest').hidden=!strandCan('support');
 const chest=$('#loot-chest-open'),ground=$('#ground-pickup');
 const available=canInteract(),near=available?nearbyChest(state):null;
 const drops=available?nearbyFieldDrops(state):[];
 chest.hidden=!near;
 if(near)chest.textContent=near.chapter?'開啟章節寶箱':'開啟戰利品寶箱';
 ground.hidden=!drops.length;
 const signature=drops.map(x=>x.floorId+':'+pickupName(x)).join('|');
 if(signature===groundSignature)return;
 groundSignature=signature;ground.replaceChildren();
 for(const entry of drops){
  const row=div('','loot-action-row');
  row.append(button('撿取 '+pickupName(entry),()=>{
  if(!canInteract())return;
  const result=pickFieldEntry(state,townItems,inventory,entry.floorId);
  if(!result){notify('背包沒有位置或已有這顆寶石。物品仍留在地上。');return;}
  state=result.state;townItems=result.town;notify('已撿取 '+pickupName(entry));
  if(state.zone==='beach'&&entry.kind==='gem'&&entry.data.id==='burning-arrow'&&state.strand){
   state.strand={...state.strand,firstGem:true};
   if(state.strand.guided){guide=true;openGems();}
  }
  renderLootActions();
  }));
  if(entry.kind==='gear')row.append(button('查看',()=>{
   if(!canInteract()||!nearbyFieldDrops(state).some(x=>x.floorId===entry.floorId))return;
   openCharacterPanel(()=>{
    townPage('地面裝備');townDialog.append(gearLabel(entry.data,{detail:true}));
   });
  },{title:'查看 '+pickupName(entry)+' 詞綴'}));
  ground.append(row);
 }
}
$('#loot-chest-open').onclick=()=>{
 if(!canInteract())return;
 const seen=new Set(fieldOwnedIds());
 const chest=nearbyChest(state);
 if(!chest)return;
 const pool=catalog.filter(g=>!seen.has(g.id)&&!g.tags?.some(tag=>['awakened','vaal','exceptional','pact'].includes(tag))&&
  !/Alt[A-Z]$/.test(g.sourceKey??'')&&(g.requiredLevel??1)<=Math.max(1,chest.level));
 const result=openLootChest(state,{gems:pool});
 if(!result)return;
 state=placeFieldLoot({...result.state,gold:result.state.gold+result.loot.gold},result.chest,result.loot);
 notify('金幣 +'+result.loot.gold+' · 其餘戰利品請在地面撿取');
 renderLootActions();
};
function render(){
 const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(2,devicePixelRatio||1),cw=Math.round(w*dpr),ch=Math.round(h*dpr);
 if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
 ctx.setTransform(dpr,0,0,dpr,0,0);
 const p=state.player,scale=Math.min(w,h)/20;
 const trial=state.zone==='trial'?state.encounter:null;
 if(!(scale>0))return;
 pixelGround(ctx,{width:w,height:h,player:p,scale,zone:state.zone,theme:trial?.theme,time:state.time,useIllustration:false});
 const point=o=>[w/2+(o.x-p.x)*scale,h/2+(o.y-p.y)*scale];
 function dot(o,r,c){const [x,y]=point(o);ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r*scale,0,Math.PI*2);ctx.fill();}
 if(state.zone==='beach'){
  if(state.strand)for(const [key,loc,label] of [['weapon',strandRoute.weapon,'粗製弓'],['exile',strandRoute.exile,'受傷的流亡者'],['support',strandRoute.supportChest,'大箱子']]){
   if(state.strand[key])continue;
   const [x,y]=point(loc);
   ctx.fillStyle='#232022';ctx.fillRect(x-8,y-6,16,12);ctx.fillStyle=key==='support'?'#d3aa5d':'#e6d5a8';ctx.fillRect(x-5,y-3,10,5);
   ctx.fillStyle='#ffe6a8';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillText(label,x,y-9);ctx.textAlign='start';
  }
  const [gx,gy]=point(gate),top=Math.round(gy-scale*4),bottom=Math.round(gy+scale*4),u=Math.max(2,Math.round(scale/6));
  const left=Math.round(gx)-2*u;
  ctx.fillStyle='#1a1d20';ctx.fillRect(left-u,top-u,6*u,bottom-top+2*u);
  ctx.fillStyle=state.gateOpen?'#426756':'#76594c';ctx.fillRect(left,top,4*u,bottom-top);
  for(let y=top;y<bottom;y+=4*u){
   ctx.fillStyle=state.gateOpen?'#8cbc97':'#af8464';ctx.fillRect(left,y,4*u,Math.min(u,bottom-y));
  }
  ctx.fillStyle='#f8dca3';ctx.font='bold 13px sans-serif';ctx.textAlign='center';
  ctx.fillText(state.gateOpen?'獅眼守望 →':'城門',gx,gy-scale*4-7);ctx.textAlign='start';
 }
 if(trial?.ascendancy){
  const asc=trial.ascendancy;
  for(const trap of asc.spikes){
   const [x,y]=point(trap),phase=spikePhase(trap,state.time).kind,w=trap.width*scale,h=trap.height*scale;
   ctx.fillStyle=phase==='active'?'#844642':phase==='warning'?'#866440':'#434343';
   ctx.fillRect(Math.round(x-w/2),Math.round(y-h/2),Math.round(w),Math.round(h));
   ctx.strokeStyle=phase==='warning'?'#ffdb85':phase==='active'?'#ffc294':'#b2a388';ctx.lineWidth=2;
   ctx.strokeRect(Math.round(x-w/2),Math.round(y-h/2),Math.round(w),Math.round(h));
   const tile=Math.max(8,Math.round(scale*.62));
   for(let xx=x-w/2+tile/2;xx<x+w/2-1;xx+=tile)for(let yy=y-h/2+tile/2;yy<y+h/2-1;yy+=tile){
    if(phase==='active'){ctx.fillStyle='#f4d4a8';ctx.fillRect(Math.round(xx)-1,Math.round(yy)-3,3,6);ctx.fillRect(Math.round(xx),Math.round(yy)-6,1,8);}
    else{ctx.fillStyle=phase==='warning'?'#ffc773':'#292b2c';ctx.fillRect(Math.round(xx)-1,Math.round(yy)-1,3,3);}
   }
  }
  const [x,y]=point(asc.plaque);
  ctx.fillStyle=asc.plaqued?'#4b8c80':'#8a7a5c';ctx.fillRect(Math.round(x)-9,Math.round(y)-13,18,18);
  ctx.strokeStyle=asc.plaqued?'#bcedcb':'#f0d8ac';ctx.strokeRect(Math.round(x)-7,Math.round(y)-11,14,14);
  ctx.fillStyle='#fff0bc';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText(asc.plaqued?'回程傳送門':'試煉石碑',x,y-19);ctx.textAlign='start';
 }
 if(trial?.branch||trial?.questItem&&!trial.questItem.taken){
  const markers=[trial.branch,trial.questItem&&!trial.questItem.taken?trial.questItem:null].filter(Boolean);
  for(const marker of markers){
   const [x,y]=point(marker);
   ctx.fillStyle='#283638';ctx.fillRect(Math.round(x)-8,Math.round(y)-7,16,14);
   ctx.strokeStyle='#e2c17b';ctx.strokeRect(Math.round(x)-8,Math.round(y)-7,16,14);
   ctx.fillStyle='#f7df9d';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText(marker.label??marker.name,x,y-11);ctx.textAlign='start';
  }
 }
 if(trial?.waypoint){
  const [x,y]=point(trial.waypoint),lit=state.waypoints?.includes(trial.stageId),u=Math.max(2,Math.round(scale/6));
  ctx.fillStyle='#273039';ctx.fillRect(Math.round(x)-4*u,Math.round(y)-3*u,8*u,6*u);
  ctx.strokeStyle=lit?'#90d9fc':'#c5c2a7';ctx.lineWidth=2;ctx.strokeRect(Math.round(x)-3*u,Math.round(y)-2*u,6*u,4*u);
  ctx.fillStyle=lit?'#c9f1ff':'#e6dfb5';ctx.fillRect(Math.round(x)-u,Math.round(y)-u,2*u,2*u);
  ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText('傳送之陣',x,y-4*u);ctx.textAlign='start';
 }
 if(trial?.mode==='exploration'&&!trial.ascendancy){
  const [x,y]=point(trial.exit),open=(!trial.requiresBoss||trial.bossDefeated)&&trial.glyphs.every(g=>g.taken)&&
   (!trial.questItem||trial.questItem.taken)&&(!trial.fullClear||!trial.packs.length&&!state.enemies.length);

  const u=Math.max(2,Math.round(scale/7));
  ctx.fillStyle='#17191b';ctx.fillRect(Math.round(x)-6*u,Math.round(y)-6*u,12*u,12*u);
  ctx.fillStyle=open?'#87ac7a':'#986951';ctx.fillRect(Math.round(x)-5*u,Math.round(y)-5*u,10*u,10*u);
  ctx.fillStyle='#293139';ctx.fillRect(Math.round(x)-3*u,Math.round(y)-3*u,6*u,8*u);
  ctx.fillStyle='#f8dca3';ctx.font='bold 13px sans-serif';ctx.textAlign='center';
  ctx.fillText(open?(trial.parent?'返回主路':'區域出口'):'出口未開啟',x,y-7*u);ctx.textAlign='start';
 }
 for(const chest of state.lootChests??[]){
  const [x,y]=point(chest),px=Math.round(x),py=Math.round(y),u=Math.max(2,Math.round(scale/7));
  if(x<-40||x>w+40||y<-40||y>h+40)continue;
  ctx.fillStyle='#1a1715';ctx.fillRect(px-5*u,py-3*u,10*u,7*u);
  ctx.fillStyle=chest.chapter?'#ae753c':'#8c5a34';ctx.fillRect(px-4*u,py-2*u,8*u,5*u);
  ctx.fillStyle='#f4cd70';ctx.fillRect(px-4*u,py,8*u,u);ctx.fillRect(px-u,py-u,2*u,3*u);
  ctx.font='bold 12px sans-serif';ctx.fillStyle='#ffe49d';ctx.textAlign='center';
  ctx.fillText(chest.chapter?'章節寶箱':'戰利品寶箱',x,y-5*u);ctx.textAlign='start';
 }
 const lootMarkers=new Map();
 for(const drop of state.fieldDrops??[]){
  const key=drop.x+','+drop.y;
  const group=lootMarkers.get(key)??{drop,n:0};group.n++;lootMarkers.set(key,group);
 }
 for(const {drop,n} of lootMarkers.values()){
  const [x,y]=point(drop);if(x<-48||x>w+48||y<-30||y>h+30)continue;
  dot(drop,.20,drop.kind==='gem'?'#69d8a0':drop.kind==='orb'?'#edc483':'#e1dcca');
  ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillStyle='#fff0cc';
  ctx.fillText(n===1?pickupName(drop):n+' 件掉落物',x,y-6);ctx.textAlign='start';
 }
 for(const glyph of trial?.glyphs??[]){
  if(glyph.taken)continue;
  dot(glyph,.32,'#efd184');const [gx,gy]=point(glyph);
  ctx.fillStyle='#f7e5ac';ctx.font='bold 12px sans-serif';ctx.fillText('雕紋',gx-12,gy-12);
 }
 for(const f of state.fields??[]){
  const [x,y]=point(f);
  if(f.tornadoImpact){
   const t=Math.max(0,Math.min(1,(state.time-f.start)/f.duration));
   ctx.save();ctx.globalAlpha=1-t;ctx.strokeStyle='#c8e5dc';ctx.lineWidth=2;
   for(let i=0;i<3;i++){
    const phase=i*Math.PI*2/3+t*4;
    ctx.beginPath();ctx.arc(x,y,scale*(.25+t*.65),phase,phase+1.20);ctx.stroke();
   }
   ctx.restore();continue;
  }
  if(f.beamTo){const [bx,by]=point(f.beamTo);ctx.strokeStyle='#d8c9ff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(bx,by);ctx.stroke();continue;}ctx.globalAlpha=f.visual?.34:.23;ctx.fillStyle=f.color??'#b7d879';ctx.beginPath();ctx.arc(x,y,(f.radius??1)*scale,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
 }
 for(const cast of state.enemyCasts??[]){
  if(cast.kind==='arrow-windup'){
   const [x,y]=point(cast),progress=Math.max(0,1-(cast.impactAt-state.time)/cast.windup);
   ctx.save();ctx.setLineDash([5,5]);ctx.globalAlpha=.35+progress*.45;ctx.strokeStyle='#efaaee';ctx.lineWidth=1.5;
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+cast.dx*cast.range*scale,y+cast.dy*cast.range*scale);ctx.stroke();ctx.restore();
   continue;
  }
  const [x,y]=point(cast),r=cast.radius*scale;
  const progress=Math.max(0,1-(cast.impactAt-state.time)/cast.windup);
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
  ctx.fillStyle=(cast.element==='cold'?'rgba(113,161,240,':'rgba(234,76,27,')+(0.12+progress*.22)+')';ctx.fill();
  ctx.strokeStyle=cast.element==='cold'?'#9cdcff':'#f79255';ctx.lineWidth=2;ctx.stroke();
  ctx.beginPath();ctx.arc(x,y,r*progress,0,Math.PI*2);ctx.stroke();
 }
 for(const arrow of state.enemyArrows??[]){
  const [x,y]=point(arrow),tail=scale*.65,spread=scale*.14,back=scale*.23;
  ctx.beginPath();ctx.strokeStyle='#ffbaff';ctx.lineWidth=2.25;
  ctx.moveTo(x-arrow.dx*tail,y-arrow.dy*tail);ctx.lineTo(x,y);
  ctx.lineTo(x-arrow.dx*back-arrow.dy*spread,y-arrow.dy*back+arrow.dx*spread);
  ctx.moveTo(x,y);ctx.lineTo(x-arrow.dx*back+arrow.dy*spread,y-arrow.dy*back-arrow.dx*spread);
  ctx.stroke();
 }
 const lock=enabled()?nearestEnemy(p,state.enemies,p.attackRange??10):null;
 for(const e of state.enemies){
  const [x,y]=point(e),boss=!!e.boss,bounds=pixelActorBounds(x,y,scale,e),bar=boss?28:16,top=bounds.y-5;
  pixelActor(ctx,x,y,scale,e,state.time,!(e.frozenUntil>state.time));
  ctx.fillStyle='#17191b';ctx.fillRect(Math.round(x-bar/2)-1,top-1,bar+2,5);
  ctx.fillStyle=boss?'#e99467':'#d98187';ctx.fillRect(Math.round(x-bar/2),top,Math.round(bar*Math.max(0,Math.min(1,e.life/e.maximumLife))),3);
  if(e===lock){
   const px=Math.max(1,Math.round(scale/13)),rx=Math.ceil(bounds.w/2)+2*px,ry=Math.ceil(bounds.h/2)+2*px,cy=Math.round(bounds.y+bounds.h/2),cx=Math.round(x);
   ctx.fillStyle='#f9cd77';
   for(const sx of [-1,1])for(const sy of [-1,1]){
    const bx=cx+sx*rx,by=cy+sy*ry;
    ctx.fillRect(sx<0?bx:bx-3*px,by,4*px,px);
    ctx.fillRect(bx,sy<0?by:by-3*px,px,4*px);
   }
  }
  if(boss){ctx.fillStyle='#ffd1a4';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText(e.name,x,top-4);ctx.textAlign='start';}
 }
 for(const a of state.projectiles){
  if(a.delay>0)continue;
  const [x,y]=point(a);if(a.noCollision&&a.pulseEvery){ctx.globalAlpha=.17;dot(a,.9,a.color);ctx.globalAlpha=1;dot(a,.25,a.color);continue;}
  if(a.tornadoStage==='payload'){
   const t=1-Math.min(1,a.remainingRange/Math.max(.001,a.flight));
   const lift=Math.sin(Math.PI*t)*scale*1.75;
   const landing={x:a.x+a.dx*a.remainingRange,y:a.y+a.dy*a.remainingRange};
   const [lx,ly]=point(landing);
   ctx.save();ctx.globalAlpha=.55;ctx.strokeStyle='#c8e5dc';ctx.lineWidth=1.4;
   ctx.beginPath();ctx.ellipse(lx,ly,scale*.34,scale*.19,0,0,Math.PI*2);ctx.stroke();
   ctx.globalAlpha=1;ctx.lineWidth=2.6;ctx.beginPath();ctx.moveTo(x,y-lift);
   ctx.lineTo(x-a.dx*scale*.48,y-lift-a.dy*scale*.48+(2*t-1)*scale*-.44);ctx.stroke();ctx.restore();continue;
  }
  const secondary=a.tornadoStage==='secondary',primary=a.tornadoStage==='primary';
  const trail=primary?1.00:secondary?Math.min(.76,a.age*a.speed):.65;
  if(a.skill.source==='spell'){
   drawReadableProjectile(ctx,x,y,scale,a,trail*.62,secondary);dot(a,.18,a.color??'#d5e8ff');
  }else drawReadableProjectile(ctx,x,y,scale,a,Math.max(.8,trail),secondary);
 }
 const strike=state.combatVisual?.strike;
 pixelActor(ctx,Math.round(w/2),Math.round(h/2),scale,{isPlayer:true,life:p.life,facingX:facing.x,strike},state.time,state.animMoving);
 drawStrike(ctx,w/2,h/2-scale*.26,scale,strike,state.time);
 for(const hit of state.combatVisual?.hits??[]){const [x,y]=point(hit);drawHitCue(ctx,x,y,scale,hit,state.time);}
 let phase=0;
 for(const [k,n] of Object.entries(hooks.charges.snapshot(state.time))){for(let i=0;i<n;i++){const a=state.time*1.9+(phase++)*1.9;dot({x:p.x+.91*Math.cos(a),y:p.y+.91*Math.sin(a)},.12,{power:'#a5bdff',frenzy:'#80db8c',endurance:'#e88985'}[k]);}}
 $('#life').value=p.life/p.maximumLife;$('#life-num').textContent=Math.ceil(p.life)+'/'+p.maximumLife;
 $('#mana').value=p.maximumMana?p.mana/p.maximumMana:0;$('#mana-num').textContent=p.maximumMana?Math.floor(p.mana)+'/'+p.maximumMana:'血魔法';
 const shield=$('#es-meter');shield.hidden=!(p.maximumEnergyShield>0||p.rules?.ghostDance);
 shield.textContent=shield.hidden?'':'護盾 '+Math.ceil(p.energyShield??0)+'/'+(p.maximumEnergyShield??0)+(p.rules?.ghostDance?' · 鬼影 '+(p.ghostShrouds??0)+'/3':'');
 const beltHud=$('#flask-belt-hud');
 beltHud.hidden=!state.player.flaskLoadout;
 if(state.player.flaskLoadout)for(const [i,key] of flaskSlotIds.entries()){
  const tag=$('#flask-slot-'+(i+1)),base=flaskBaseFor(state.player,key),f=state.flasks?.[key];
  const blocked=base?.resource==='life'&&state.player.rules?.vaalPact;
  tag.dataset.active=String(!blocked&&(f?.remaining??0)>0);
  tag.dataset.ready=String(!blocked&&!!base&&f?.charges===base.capacity);
  tag.title=base?base.name+' · 充能滿時使用':'空藥劑欄';
  tag.textContent=(i+1)+' '+(base?{life:'紅',mana:'藍',hybrid:'複合',utility:'水銀'}[base.resource]+' '+Math.floor(f?.charges??0)+'／'+base.capacity:'空');
 }
 for(const key of Object.keys(flaskBases)){
  const tag=$('#flask-'+key);tag.hidden=!!state.player.flaskLoadout;
  if(tag.hidden)continue;
  const base=flaskBaseFor(p,key),f=state.flasks?.[key];
  tag.textContent=(key==='life'?'紅水':'藍水')+' '+Math.floor(f?.charges??0)+'/'+base.capacity;
 }
 const n=Math.floor(state.time??0);
 const remaining=talentPoints(state.progression).remaining;
 $('#talent-open').textContent=remaining?'天賦 '+remaining:'天賦';
 status.textContent=(trial?.stageName??places[state.zone])+(trial?.areaLevel||state.zone==='beach'?' · 區域 Lv.'+(trial?.areaLevel??1):'')+' · 角色 Lv.'+state.progression.level+' · '+String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')+' · 擊殺 '+state.kills+(state.dead?' · 已死亡':'');
 $('#gold-hud').textContent='金幣 '+state.gold;
 const pending=state.pendingLoot;
 $('#field-loot').hidden=!pending.gold&&!pending.orbs.length&&!pending.gems.length&&!pending.gear.length&&!pending.hillock;
 $('#field-loot').textContent='待回城：'+pending.gold+' 金幣 · '+pending.orbs.length+' 通貨 · '+pending.gems.length+' 寶石'+(pending.gear.length?' · '+pending.gear.length+' 裝備':'')+(pending.hillock?' · 西拉克戰利品':'');
 const combatVisible=!(state.dead||state.zone==='town'||state.encounter?.phase==='cleared');
 $('#combat-pad').hidden=!combatVisible;
 const knob=$('#move-stick-knob'),stickScale=Math.max(1,Math.hypot(dir.x,dir.y));
 knob.style.setProperty('--stick-x',Math.round(dir.x/stickScale*20)+'px');
 knob.style.setProperty('--stick-y',Math.round(dir.y/stickScale*20)+'px');
 for(const slot of attackSlots){
  const current=linkedShortcut(inventory,slot,shortcuts)?.active,button=attackButtons[slot];
  const label=current?.name??(slot==='main'?'普通攻擊':'未配置');
  const wait=current?(state.skillCooldowns?.[current.id]??0):(slot==='main'?(state.cooldown??0):0);
  button.disabled=!enabled()||mapCleared()||(slot!=='main'&&!current);
  const text=slot==='main'?label:current?shortcutLabels[slot]:'';
  if(button.textContent!==text)button.textContent=text;
  button.title=shortcutLabels[slot]+'：'+label;
  button.setAttribute('aria-label',button.title);
  button.dataset.cooling=String(wait>.02);
  button.dataset.empty=String(slot!=='main'&&!current);
 }
 const attackName=inventory.current()?.active.name??'普通攻擊';
 $('#hint').textContent=state.zone==='beach'?attackName+(state.gateOpen?' · 往右走到城門':state.strand?.guided&&state.strand.firstGem&&!gemSocketedForOpening()?' · 先把燃燒箭矢鑲進武器':' · '+strandNextObjective(state.strand)):
   state.zone==='town'?'安全區 · 可整理裝備':attackName+' · 拖曳移動，按攻擊出手';
 renderLootActions();
 town.hidden=state.zone!=='town';
 if(state.zone==='town'){
  const gateBack=$('#resume-town-portal');
  gateBack.hidden=!townPortal;
  if(townPortal)gateBack.textContent='使用回程傳送門 · '+townPortal.area.encounter.stageName;
  $('#opening-loot').textContent=state.openingLoot??'';
  $('#town-loot').textContent=state.lootReceipt??'';
  const next=trialStage(state.routeIndex??0);
  $('#leave-town').hidden=!next;
  if(next)$('#leave-town').textContent='前往'+next.name;
  $('#chapter-status').textContent=state.chapterComplete?'第一章已完成，第二章尚未開放。':'第一章主線：'+(state.routeIndex??0)+'/'+actOne.length+' 張地圖已完成';
 }
 $('#town-entry').hidden=!canEnterTown(state);
 const branchEntry=$('#branch-entry'),branchReturn=$('#branch-return');
 branchEntry.hidden=!(trial?.branch&&nearArea(trial.branch)&&enabled()&&!mapCleared());
 branchEntry.textContent=trial?.branch?'進入'+trial.branch.name:'進入支線';
 branchReturn.hidden=!(trial?.parent&&!state.dead&&!state.progression.pendingChoices&&(trial.phase==='cleared'||nearArea({x:0,y:0})));
 branchReturn.textContent=trial?.ascendancy?.plaqued?'使用回程傳送門':trial?.parent?'返回'+(areaById(trial.parent)?.name??'主路'):'返回主路';
 $('#trial-plaque').hidden=!nearTrialPlaque(state);

 const waypointButton=$('#waypoint-entry');
 waypointButton.hidden=!atWaypoint(state)||state.progression.pendingChoices>0;
 waypointButton.textContent=state.waypoints?.includes(trial?.stageId)?'使用傳送之陣':'啟用傳送之陣';

 $('#beach-retry').hidden=state.zone!=='beach'||!state.dead;
 const boss=state.enemies.find(e=>e.boss&&e.life>0&&(state.zone!=='beach'||Math.hypot(e.x-p.x,e.y-p.y)<12)),bar=$('#boss-hud'),meter=$('#boss-meter');
 bar.hidden=!boss||state.dead||trial?.phase==='cleared';
 if(!bar.hidden){
  meter.max=boss.maximumLife;meter.value=boss.life;
  $('#boss-label').textContent=boss.name+(boss.enraged?' · 第二階段':'');
  $('#boss-hp').textContent=Math.ceil(boss.life)+' / '+boss.maximumLife;
 }
 const hud=$('#zone-objective');
 hud.hidden=!trial;
 if(trial){
  if(trial.phase==='cleared')hud.textContent=trial.stageName+'通關'+(trial.parent?' · 返回主路':trialStage((state.routeIndex??0)+1)?'':' · 第一章完成');
  else if(trial.phase==='boss')hud.textContent='尾王 · '+trial.boss.name;
  else{
   const exitDirection=state.player.x>trial.exit.x?'←':'→';
   hud.textContent=trial.requiresBoss&&!trial.bossDefeated?'沿路探索 '+exitDirection+' · 尋找 '+trial.boss.name:
    trial.glyphs.some(g=>!g.taken)?'收集雕紋 · 出口在右側':'前往區域出口 '+exitDirection;
  }
  if(trial.fullClear&&trial.phase!=='cleared'){
   const remaining=trial.packs.reduce((n,p)=>n+p.enemies.length,0)+state.enemies.length+(trial.bossDefeated||trial.phase==='boss'?0:1);
   hud.textContent+=' · 剩餘 '+remaining+' 隻';
   if(remaining>0&&remaining<=3){
    const p=state.player,targets=[...state.enemies,...trial.packs];
    if(!trial.bossDefeated&&trial.phase!=='boss')targets.push(trial.bossPosition);
    targets.sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));
    const t=targets[0];
    if(t){const dx=t.x-p.x,dy=t.y-p.y;hud.textContent+=' '+(Math.abs(dx)>Math.abs(dy)?dx>0?'→':'←':dy>0?'↓':'↑');}
   }
  }
  if(trial.questItem&&!trial.questItem.taken)hud.textContent+=' · 尋找'+trial.questItem.label;
  if(trial.ascendancy)hud.textContent=trial.ascendancy.plaqued?'穿刺真理已完成 · 回程傳送門已開啟':'等尖刺收回再通過 · 終點有試煉石碑';
  if(trial.glyphs.length&&trial.phase!=='cleared')hud.textContent+=' · 雕紋 '+trial.glyphs.filter(g=>g.taken).length+'/3';
 }
 const next=trialStage((state.routeIndex??0)+1);
 const onward=$('#next-zone');onward.hidden=!trial||!!trial.parent||state.dead||trial.phase!=='cleared'||!next;
 if(!onward.hidden)onward.textContent='前往'+next.name;
 const back=$('#return-town');back.hidden=!trial||(!state.dead&&(trial.phase!=='cleared'||!!trial.parent));
 if(!back.hidden)back.textContent=state.dead?'返回獅眼守望 · 重試':'返回獅眼守望';
 if(state.time>=toastUntil)$('#toast').textContent='';
 const showReward=(state.zone==='trial'||state.zone==='town')&&state.progression.pendingChoices>0&&!state.dead;
 if(showReward&&reward.hidden)renderLevelReward();
 reward.hidden=!showReward;town.inert=showReward;
 if(!showReward)activeCurrencyChoices=null;
}
function frame(now){
 try{
  if(enabled())acc+=Math.min(.1,Math.max(0,(now-last)/1000));else acc=0;
  last=now;
  while(acc>=.02&&enabled()){simulate();acc-=.02;}
  render();requestAnimationFrame(frame);
 }catch(e){status.textContent='引擎錯誤';console.error(e);}
}
showOrientation();
requestAnimationFrame(frame);
