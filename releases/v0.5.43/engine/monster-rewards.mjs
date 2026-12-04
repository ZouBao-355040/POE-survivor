import {defaultRandom} from './random.mjs';
import {placeFieldLoot} from './field-loot.mjs';
import {actOne} from './act-one.mjs';
import {randomCurrency} from './currency.mjs';
import {gearBlueprint} from './town-services.mjs';

// One settlement per monster in this area instance, including its base gold.
export function dropMonsterReward(state,kill,{random=defaultRandom,catalog=[],ownedIds=[]}={}){
 if(state.practice||!['beach','trial'].includes(state.zone)||kill.type!=='kill'||
    !(kill.boss||kill.rarity==='unique')||typeof kill.target!=='string'||
    !Number.isFinite(kill.x)||!Number.isFinite(kill.y)||state.rewardedKills?.includes(kill.target))return state;
 const area=state.encounter;
 const chapter=area?.stageId===actOne.at(-1).id&&kill.target==='coast-boss';
 const monsterLevel=kill.monsterLevel??area?.areaLevel??1,level=monsterLevel+2;
 const seen=new Set(ownedIds);
 const pool=catalog.filter(g=>!seen.has(g.id)&&!g.tags?.some(tag=>['awakened','vaal','exceptional','pact'].includes(tag))&&
  !/Alt[A-Z]$/.test(g.sourceKey??'')&&(g.requiredLevel??1)<=Math.max(1,monsterLevel));
 const dice=n=>Math.floor(random()*n);
 const gold=chapter?92+dice(71):16+2*level+dice(17+level);
 const orbs=Array.from({length:chapter?4+dice(3):2+dice(2)},()=>randomCurrency(random));
 const slots=['weapon','body','helmet','gloves','boots','ring','amulet','belt','offhand'];
 const gear=Array.from({length:chapter?2+dice(2):1+Number(random()<.3)},(_,i)=>{
  const rank=chapter&&i===0?2:random()<(chapter?.28:.08)?2:random()<.56?1:0;
  const slot=slots[dice(slots.length)];
  return {...gearBlueprint(slot,random,rank,level,{canonical:true}),dropArea:area?.stageName??'絕望岩灘',dropSource:kill.name??area?.boss?.name??'傳奇怪物'};
 });
 const picked=[];
 for(let i=0,n=chapter?2:1;i<n&&pool.length;i++)picked.push(pool.splice(dice(pool.length),1)[0]);
 return placeFieldLoot({...state,gold:(state.gold??0)+(kill.gold??0)+gold,
  rewardedKills:[...(state.rewardedKills??[]),kill.target]},kill,{orbs,gear,gems:picked});
}
