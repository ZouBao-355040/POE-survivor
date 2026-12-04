import {bagCanAdd,hasRoomForLooseGem,gearChangeFits,removeBagEntry,resalePrice,placeFieldEntries} from './field-loot.mjs';
import {purchaseGem,shopCampaign} from './gem-shop.mjs';
import {catalog,gemById} from './projectile-catalog.mjs';
import {addGear,equipGear,wornSlot,transferGem} from './town-services.mjs';
import {activeEquipment,missingRequirements} from './equipment-bases.mjs';
import {equipmentCore} from './player-loadout.mjs';
import {flaskBlueprint} from './flask-equipment.mjs';
import {turnInQuest} from './act-one-quests.mjs';
import {creditCurrency} from './currency.mjs';

export function sellCarried(state,town,inventory,entry){
 if(state.zone!=='town')return null;
 const next=removeBagEntry(town,inventory,entry);
 return next?{town:next,state:{...state,gold:state.gold+resalePrice(entry)}}:null;
}
export function discardCarried(state,town,inventory,entry){
 if(state.practice||state.zone==='town'||state.dead)return null;
 const next=removeBagEntry(town,inventory,entry);
 return next?{town:next,state:placeFieldEntries(state,state.player,[entry])}:null;
}
export function depositCurrency(town,orb){
 const count=town.carriedOrbs?.[orb]??0;
 if(!count)return town;
 const carriedOrbs={...town.carriedOrbs};delete carriedOrbs[orb];
 return {...town,carriedOrbs,storedOrbs:creditCurrency(town.storedOrbs,Array(count).fill(orb))};
}
export function canWithdrawGem(town,inventory,id){
 const gem=town.storedGems.get(id);
 return !!gem&&!inventory.owned.has(id)&&hasRoomForLooseGem(town,inventory,gem);
}
export function withdrawStoredGem(town,inventory,id){
 if(canWithdrawGem(town,inventory,id))transferGem(town,inventory,id,false);
}
export function withdrawStoredGear(town,inventory,id){
 const item=town.storedGear.find(g=>g.id===id);
 if(!item||!bagCanAdd(town,inventory,{kind:'gear',slot:item.slot,data:item}))return town;
 return {...town,storedGear:town.storedGear.filter(g=>g.id!==id),gear:[...town.gear,item]};
}
export function changeEquipment(state,town,inventory,item,slot){
 if(state.zone!=='town')return {error:'回城後才可更換裝備。'};
 const next=equipGear(town,item.id,slot);
 const active=activeEquipment(next,equipmentCore(state.progression),state.progression.level);
 if(!wornSlot(town,item.id)&&!wornSlot(active,item.id)){
  const reason=missingRequirements(item,state.player,state.progression.level).join('、');
  return {error:reason?'需求未達：'+reason:'無法搭配目前武器，或缺少其他裝備提供的素質。'};
 }
 if(!gearChangeFits({...town,equipped:state.player.activeEquipment},active,inventory))return {error:'背包沒有位置放卸下的裝備或寶石。'};
 return {town:next};
}
export function buyGem(state,town,inventory,gem){
 if(!bagCanAdd(town,inventory,{kind:'gem',data:gem}))return null;
 const result=purchaseGem({progression:state.progression,campaign:shopCampaign(state),gold:state.gold,
  catalog,ownedIds:[...inventory.ownedIds(),...town.storedGems.keys()],inTown:state.zone==='town'},gem.id);
 inventory.acquire(result.gem);return {...state,gold:result.gold};
}
export function claimQuest(state,town,inventory,id,npc,flask){
 const result=turnInQuest(state,id,npc);
 if(!result)return null;
 const quest=result.quest;
 if(quest.flask&&!['FlaskLife2','FlaskMana2','FlaskUtility6'].includes(flask))return null;
 const gem=gemById.get(quest.gem);
 const entry=quest.flask?{kind:'gear',slot:'flask',data:flaskBlueprint(flask)}:
  gem&&!inventory.owned.has(gem.id)&&!town.storedGems.has(gem.id)?{kind:'gem',data:gem}:null;
 if(entry&&!bagCanAdd(town,inventory,entry))return {error:'背包沒有空格，獎勵可稍後再領。'};
 if(entry?.kind==='gear')town=addGear(town,entry.data).town;
 if(entry?.kind==='gem')inventory.acquire(entry.data);
 return {state:result.state,town};
}
