import {bagCanAdd} from './field-loot.mjs';
import {addGear,gearBlueprint,satchelLimit,withIndividualSockets} from './town-services.mjs';

export const townNpcs=Object.freeze({
 tarkleigh:{name:'塔格拉',shop:'武器與護甲',slots:['weapon','weapon','body','helmet','gloves','boots','boots','offhand']},
 nessa:{name:'奈莎',shop:'飾品與藥劑',slots:['ring','ring','amulet','belt','weapon','flask','flask','flask']},
 bestel:{name:'畢斯特',slots:[]}
});
const limit=13;
const count=Object.values(townNpcs).flatMap(n=>n.slots).length;
const offerIds=Array.from({length:count},(_,i)=>String(i));
export function normalizeVendorStock(value,level=100){
 if(value?.catalog!==5||!Number.isSafeInteger(value?.seed)||value.seed<0||value.seed>0xffffffff||
  !Number.isSafeInteger(value.level)||value.level<1||value.level>level||!Array.isArray(value.sold))return undefined;
 return {catalog:5,socketRules:value.socketRules===2?2:1,seed:value.seed,level:value.level,sold:offerIds.filter(id=>value.sold.includes(id))};
}
export function initVendorStock(town,level,random=Math.random){
 if(town.vendorStock?.level===level)return town;
 const seed=town.vendorStock?.seed??Math.floor(random()*2**32);
 return {...town,vendorStock:{catalog:5,socketRules:2,seed,level,sold:[]}};
}
function stream(seed){
 let x=seed;
 return ()=>{x=(x+0x6d2b79f5)|0;let n=Math.imul(x^(x>>>15),1|x);
  n^=n+Math.imul(n^(n>>>7),61|n);return ((n^(n>>>14))>>>0)/2**32;};
}
export function vendorOffers(town,npc){
 const ledger=town.vendorStock;
 if(!ledger||!Object.hasOwn(townNpcs,npc))return [];
 const all=Object.entries(townNpcs).flatMap(([vendor,{slots}])=>slots.map(slot=>({vendor,slot})));
 const itemLevel=Math.min(limit,ledger.level+1);
 return all.flatMap(({vendor,slot},i)=>{
  if(vendor!==npc)return [];
  const random=stream(ledger.seed^Math.imul(ledger.level,2654435761)^Math.imul(i+1,2246822519));
  const rank=random()<.32?1:0;
     const flaskRow=i-(all.length-3);
  const item=gearBlueprint(slot,random,rank,itemLevel,{canonical:true,legacySockets:ledger.socketRules!==2,filter:b=>{
   if(slot==='flask')return flaskRow===0?b.resource==='life':flaskRow===1?b.resource==='mana':['hybrid','utility'].includes(b.resource)||itemLevel<4;
   return slot!=='weapon'||(npc==='nessa'?b.family==='Wand':i===0?b.family==='Bow':b.family!=='Wand');
  }});
  return item?[{id:String(i),level:ledger.level,price:3+rank*3+Math.floor(itemLevel/5),
   sold:ledger.sold.includes(String(i)),item:withIndividualSockets(item,town.individualSockets)}]:[];
 });
}
export function buyVendorOffer(town,state,npc,offerId,stockLevel,inventory){
 if(state.zone!=='town'||state.progression.pendingChoices>0||stockLevel!==state.progression.level||
  town.vendorStock?.level!==stockLevel)return null;
 const offer=vendorOffers(town,npc).find(x=>x.id===offerId);
 if(!offer||offer.sold||state.gold<offer.price||
  (inventory?!bagCanAdd(town,inventory,{kind:'gear',data:offer.item,slot:offer.item.slot}):town.gear.length>=satchelLimit))return null;
 const {town:next,item}=addGear(town,offer.item);
 return {town:{...next,vendorStock:{...town.vendorStock,sold:[...town.vendorStock.sold,offer.id]}},item,gold:state.gold-offer.price};
}
