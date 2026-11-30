import {actOne} from './act-one.mjs';
import {randomCurrency} from './currency.mjs';
import {gearBlueprint} from './town-services.mjs';

export function spawnLootChest(state,kill){
 const {x,y}=kill;
 if(state.practice||!['beach','trial'].includes(state.zone)||kill.type!=='kill'||
    !(kill.boss||kill.rarity==='unique')||!Number.isFinite(x)||!Number.isFinite(y))return state;
 const area=state.encounter?.stageId??state.zone;
 const id=area+':'+kill.target;
 if(typeof kill.target!=='string'||(state.openedChests??[]).includes(id)||(state.lootChests??[]).some(c=>c.id===id))return state;
 const chapter=area===actOne.at(-1).id&&kill.target==='coast-boss';
 const level=kill.monsterLevel??state.encounter?.areaLevel??1;
 const source=kill.name??(kill.target==='hillock'?'西拉克':kill.target==='fairgraves'?'費爾船長':state.encounter?.boss?.name);
 return {...state,lootChests:[...(state.lootChests??[]),{id,x,y,chapter,source,level,areaName:state.encounter?.stageName??'絕望岩灘'}]};
}
export function nearbyChest(state,radius=2.05){
 if(state.dead||state.practice||state.progression?.pendingChoices>0)return null;
 let nearest=null,range=radius;
 for(const chest of state.lootChests??[]){
  const d=Math.hypot(chest.x-state.player.x,chest.y-state.player.y);
  if(d<=range){nearest=chest;range=d;}
 }
 return nearest;
}
export function openLootChest(state,{random=Math.random,gems=[]}={}){
 const chest=nearbyChest(state);
 if(!chest||(state.openedChests??[]).includes(chest.id))return null;
 const dice=n=>Math.floor(random()*n);
 const {chapter}=chest,level=chest.level+2;
 const gold=chapter?92+dice(71):16+2*level+dice(17+level);
 const orbs=Array.from({length:chapter?4+dice(3):2+dice(2)},()=>randomCurrency(random));
 const slots=['weapon','body','helmet','gloves','boots','ring','amulet','belt','offhand'];
 const gear=Array.from({length:chapter?2+dice(2):1+Number(random()<.3)},(_,i)=>{
  const rank=chapter&&i===0?2:random()<(chapter?.28:.08)?2:random()<.56?1:0;
  const slot=slots[dice(slots.length)];
  return {...gearBlueprint(slot,random,rank,level,{canonical:true}),dropArea:chest.areaName,dropSource:chest.source+'的寶箱'};
 });
 const pool=[...gems],picked=[];
 for(let i=0,n=chapter?2:1;i<n&&pool.length;i++)picked.push(pool.splice(dice(pool.length),1)[0]);
 return {chest,state:{...state,lootChests:state.lootChests.filter(c=>c!==chest),openedChests:[...(state.openedChests??[]),chest.id]},
  loot:{gold,orbs,gear,gems:picked,hillock:false}};
}
