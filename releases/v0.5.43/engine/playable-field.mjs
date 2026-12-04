import {applyReservationSources} from './reservation.mjs';
import {constrainField,followFieldCamera,fieldFloor} from './field-space.mjs';
import {recordCoastExploration,recordFieldExploration} from './coast-layout.mjs';
import {stepWorld} from './game-loop.mjs';
import {stepBeach,stepTrial} from './campaign.mjs';
import {applyLoadout} from './player-loadout.mjs';
import {equippedSocketLayout,queueTrialLoot,emptyBattleLoot} from './town-services.mjs';
import {starterFlasks} from './flasks.mjs';
import {attackSlots,linkedShortcut} from './combat-controls.mjs';
import {nearestEnemy} from './world.mjs';
import {trackQuestEvents} from './act-one-quests.mjs';
import {dropMonsterReward} from './monster-rewards.mjs';
import {placeFieldLoot} from './field-loot.mjs';
import {selectDroppedGem,shopCampaign} from './gem-shop.mjs';
import {catalog,gemById} from './projectile-catalog.mjs';

export const campaignXpCost=level=>24+level*13;
export const starterSkillSocketed=inventory=>inventory.board.groups.weapon?.some(g=>g?.id==='burning-arrow')===true;
export function refreshPlayerEquipment(state,townItems,inventory,modifiers,{refill=state.zone==='town'}={}){
 const mediumLifeFlask=!townItems.flaskBelt&&state.quests?.claimed?.includes('mercy-mission')===true;
 const oldBelt=JSON.stringify(state.player.flaskLoadout);
 const upgrade=!state.player.mediumLifeFlask&&mediumLifeFlask;
 let player=applyLoadout({...state.player,mediumLifeFlask,gearActive:!state.practice},townItems,state.progression,modifiers,{refill});
 inventory.setLayout(equippedSocketLayout({...townItems,equipped:player.activeEquipment}));
 if(player.activeAuras?.length){
  const slotted=new Set(Object.values(inventory.board.groups).flat().map(g=>g?.id));
  const activeAuras=player.activeAuras.filter(a=>slotted.has(a.id));
  if(activeAuras.length!==player.activeAuras.length)player=applyReservationSources({...player,activeAuras},modifiers);
 }
 let flasks=state.flasks;
 if(player.flaskLoadout&&JSON.stringify(player.flaskLoadout)!==oldBelt)flasks=starterFlasks(player);
 else if(upgrade)flasks={...flasks,life:starterFlasks(player).life};
 return {...state,player,flasks};
}

// The browser and headless replays both submit one command per 20 ms tick.
export function advancePlayableField(state,{direction,slot},{hooks,rng,inventory,townItems,shortcuts,modifiers,enemyModifiers}){
 const messages=[];
 if(state.encounter?.phase==='cleared'){
  const magnitude=Math.hypot(direction.x,direction.y),e=state.encounter;
  const v=.02*state.player.speed/Math.max(1,magnitude);
  const player={...state.player,...constrainField(state,state.player,{x:state.player.x+direction.x*v,y:state.player.y+direction.y*v})};
  const camera=followFieldCamera(state,player,e.camera??state.fieldCamera,.02);
  const encounter=e.layout==='coast'?{...e,camera,exploration:recordCoastExploration(e.exploration,player)}:e;
  const exploration=e.layout==='coast'?{}:{fieldExploration:recordFieldExploration(state.fieldExploration,player,(x,y)=>fieldFloor(state,x,y))};
  return {state:{...state,...exploration,player,encounter,fieldCamera:camera,events:[]},messages};
 }
 const linked=slot?linkedShortcut(inventory,slot,shortcuts):null;
 const pressed=!!slot&&(slot==='main'||!!linked);
 const visibleTarget=pressed&&!linked?.active.warcry&&!linked?.active.aura?nearestEnemy(state.player,state.enemies,state.player.attackRange??10):null;
 if(pressed&&!visibleTarget&&!linked?.active.warcry&&!linked?.active.aura&&(state.noTargetHintUntil??0)<=state.time){
  state={...state,noTargetHintUntil:state.time+1.1};messages.push('射程內沒有敵人');
 }
 if(pressed&&linked?.active?.warcry&&!state.player.ignoreAttributeRequirements&&state.player.strength<linked.active.strengthRequirement)
  messages.push('力量未達 '+linked.active.strengthRequirement+'，無法使用'+linked.active.name);
 if(pressed&&linked?.active?.tags.includes('attack')&&linked.active.weaponTypes?.length&&state.player.gearActive&&
  !linked.active.weaponTypes.includes(state.player.weaponFamily)&&!(state.player.shieldEquipped&&linked.active.weaponTypes.includes('Shield')))
   messages.push('武器類型不符合 '+linked.active.name+' 的需求');
 const step=state.zone==='beach'?stepBeach:state.zone==='trial'?stepTrial:stepWorld;
 const baseManaRegen=(state.practice?22:2.85)+(state.player.manaRegenFlat??0);
 const previousLevel=state.progression.level;
 state=step(state,.02,{...hooks,random:rng.combat,direction,buttonAttack:{pressed,linked},baseManaRegen,manaRegen:baseManaRegen*(state.player.manaRegenMultiplier??1),enemyModifiers,experienceRequired:state.practice?null:campaignXpCost,deferLoot:true,starterSkillReady:starterSkillSocketed(inventory)});
 if(state.progression.level>previousLevel)state=refreshPlayerEquipment(state,townItems,inventory,modifiers,{refill:false});
 state.quests=trackQuestEvents(state.quests,state.encounter?.stageId??state.zone,state.events??[]);
 const fieldOwnedIds=()=>[...inventory.ownedIds(),...townItems.storedGems.keys(),...(state.fieldDrops??[]).filter(x=>x.kind==='gem').map(x=>x.data.id)];
 for(const ev of state.events??[]){
  if(ev.type==='kill'){
   state.kills++;
   const ups=inventory.grantExperience(ev.experience,state.progression.level,{skillIds:attackSlots.map(slot=>linkedShortcut(inventory,slot,shortcuts)?.active.id).filter(Boolean)});
   if(ups.length)messages.push(ups.map(g=>g.name+' 升到 '+g.level+' 級').join('、'));
   if(state.zone==='beach'||state.zone==='trial'){
    if(!ev.boss&&ev.rarity!=='unique')state.gold+=ev.gold;
    if(state.zone==='beach'&&state.strand&&ev.target==='shore-1'&&!state.strand.gemDropped){
     state={...placeFieldLoot(state,ev,{gems:[gemById.get('burning-arrow')]}),strand:{...state.strand,gemDropped:true}};
     messages.push('飢餓的屍體掉了燃燒箭矢，走近可以撿起。');
    }
    if(ev.boss||ev.rarity==='unique'){
     const next=dropMonsterReward(state,ev,{random:rng.loot,catalog,ownedIds:fieldOwnedIds()});
     if(next!==state)messages.push((ev.name??'傳奇怪物')+'已擊敗 · 金幣已收取，其餘戰利品可在地面撿取');
     state=next;
    }else if(state.zone==='trial'){
     const gem=selectDroppedGem(ev,catalog,fieldOwnedIds(),{progression:state.progression,campaign:shopCampaign(state)},rng.loot);
     const dropped=queueTrialLoot({...state,pendingLoot:emptyBattleLoot()},ev,{gem,canonical:true,random:rng.loot}).pendingLoot;
     state=placeFieldLoot(state,ev,dropped);
    }
   }
  }
 }
 return {state,messages};
}
