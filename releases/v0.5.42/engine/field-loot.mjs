import {packCells} from './backpack-grid.mjs';
import {addGear,wornSlot,equippedSocketLayout} from './town-services.mjs';
import {createGemInstance} from './gem-inventory.mjs';

export const bagColumns=12,bagRows=5;
const stackCaps={'蛻變石':40,'改造石':20,'增幅石':30,'點金石':20,'富豪石':20};
export const gemSocketed=(inventory,id)=>Object.values(inventory.board.groups).flat().some(g=>g?.id===id);
export const orbStackCap=name=>stackCaps[name]??20;
const gearEntry=data=>({kind:'gear',slot:data.slot,data});
const gemEntry=data=>({kind:'gem',data});
const orbEntries=wallet=>Object.entries(wallet??{}).flatMap(([name,count])=>{
 const cap=orbStackCap(name);
 return Array.from({length:Math.ceil(count/cap)},(_,index)=>({kind:'orb',data:{name,id:name+':'+index,count:Math.min(cap,count-index*cap)}}));
});
export function bagEntries(town,inventory){
 return [...town.gear.filter(g=>!wornSlot(town,g.id)).map(gearEntry),
  ...[...inventory.owned.values()].filter(g=>!gemSocketed(inventory,g.id)).map(gemEntry),...orbEntries(town.carriedOrbs)];
}
export const bagLayout=entries=>packCells(entries,bagColumns,bagRows);
export const bagFits=entries=>bagLayout(entries).rows<=bagRows;
export function gearChangeFits(current,next,inventory){
 const before=equippedSocketLayout(current),after=equippedSocketLayout(next);
 const released=Object.entries(inventory.board.groups).flatMap(([slot,gems])=>
  before[slot]?.itemId!==after[slot]?.itemId?gems.filter(Boolean).map(gemEntry):[]);
 return bagFits([...bagEntries(next,inventory),...released]);
}
export const hasRoomForLooseGem=(town,inventory,gem)=>bagFits([...bagEntries(town,inventory),gemEntry(gem)]);
export function bagCanAdd(town,inventory,entry){
 let next=bagEntries(town,inventory);
 if(entry.kind==='gem'&&(inventory.owned.has(entry.data.id)||town.storedGems.has(entry.data.id)))return false;
 if(entry.kind==='orb'){
  const counts={...town.carriedOrbs,[entry.data.name]:(town.carriedOrbs?.[entry.data.name]??0)+entry.data.count};
  next=[...next.filter(x=>x.kind!=='orb'),...orbEntries(counts)];
 }else next.push(entry);
 return bagFits(next);
}
export function takeBagEntry(town,inventory,entry){
 if(!bagCanAdd(town,inventory,entry))return null;
 const g=entry.data;
 if(entry.kind==='gear')return addGear(town,g).town;
 if(entry.kind==='gem'){
  inventory.owned.set(g.id,{...createGemInstance(g),experience:g.experience??0});
  return town;
 }
 return {...town,carriedOrbs:{...town.carriedOrbs,[g.name]:(town.carriedOrbs?.[g.name]??0)+g.count}};
}
export function removeBagEntry(town,inventory,entry){
 const g=entry.data;
 if(entry.kind==='gear'){
  if(wornSlot(town,g.id)||!town.gear.some(x=>x.id===g.id))return null;
  return {...town,gear:town.gear.filter(x=>x.id!==g.id)};
 }
 if(entry.kind==='gem'){
  if(gemSocketed(inventory,g.id)||!inventory.owned.delete(g.id))return null;
  inventory.validateSelection();return town;
 }
 const count=town.carriedOrbs?.[g.name]??0;
 if(count<g.count)return null;
 const carriedOrbs={...town.carriedOrbs};
 if(count===g.count)delete carriedOrbs[g.name];else carriedOrbs[g.name]=count-g.count;
 return {...town,carriedOrbs};
}
export const pickupName=({kind,data})=>data.name+(kind==='orb'?' ×'+data.count:'');
export const resalePrice=({kind,data})=>kind==='gear'?({'普通':1,'魔法':2,'稀有':4}[data.rarity]??1):kind==='orb'?data.count:1;
export function placeFieldLoot(state,point,{orbs=[],gear=[],gems=[]}={}){
 const wallet={};
 for(const orb of orbs)wallet[orb]=(wallet[orb]??0)+1;
 return placeFieldEntries(state,point,[...gear.map(gearEntry),...gems.map(gemEntry),...orbEntries(wallet)]);
}
export function placeFieldEntries(state,point,entries){
 const {x,y}=point;
 if(!entries.length||!Number.isFinite(x)||!Number.isFinite(y))return state;
 const next=state.nextDropId??0;
 return {...state,nextDropId:next+entries.length,fieldDrops:[...(state.fieldDrops??[]),...entries.map((entry,i)=>
  ({...entry,x,y,floorId:next+i}))]};
}
export function nearbyFieldDrops(state,radius=2.45){
 if(state.dead||state.practice)return [];
 const dist=d=>Math.hypot(d.x-state.player.x,d.y-state.player.y);
 return (state.fieldDrops??[]).filter(d=>dist(d)<=radius).sort((a,b)=>dist(a)-dist(b)||a.floorId-b.floorId);
}
export function pickFieldEntry(state,town,inventory,id){
 const entry=nearbyFieldDrops(state).find(d=>d.floorId===id);
 if(!entry)return null;
 const next=takeBagEntry(town,inventory,entry);
 if(!next)return null;
 const openingGem=state.zone==='beach'&&state.strand&&entry.kind==='gem'&&entry.data.id==='burning-arrow';
 return {town:next,state:{...state,...(openingGem?{strand:{...state.strand,firstGem:true}}:{}),
  fieldDrops:state.fieldDrops.filter(d=>d!==entry)},entry};
}

export function nearbyExplorationChest(state){
 if(state.zone!=='trial'||state.dead||state.paused)return null;
 return state.lootChests?.find(c=>c.orb&&Math.hypot(c.x-state.player.x,c.y-state.player.y)<=2)??null;
}
export function openExplorationChest(state){
 const chest=nearbyExplorationChest(state);
 return chest?placeFieldLoot({...state,lootChests:state.lootChests.filter(c=>c!==chest)},chest,{orbs:[chest.orb]}):state;
}
