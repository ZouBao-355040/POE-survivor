import {defaultRandom} from './random.mjs';
import {rollSocketGroups,socketCapacity} from './socket-roll.mjs';
import {flaskSlotIds,flaskBlueprint} from './flask-equipment.mjs';
import {availableBases,itemBase,baseImplicits,baseDefenceFor} from './equipment-bases.mjs';
import {randomCurrency,creditCurrency,currencyDrop} from './currency.mjs?v=0.5.5';
import {rollGearAffixes} from './gear-crafting.mjs?v=0.5.35';
import {bowLayout,supportedSocketSlots} from './sockets.mjs?v=0.5.35';
import {createGemInstance} from './gem-inventory.mjs?v=0.5.35';

export const gearSlots=Object.freeze({weapon:'武器',body:'胸甲',helmet:'頭盔',gloves:'手套',boots:'鞋子',amulet:'項鍊',ring:'戒指',belt:'腰帶',offhand:'副手',flask:'藥劑'});
const {flask:unusedFlask,...equipmentSlots}=gearSlots;
export const wearSlots=Object.freeze({...equipmentSlots,ring:'左戒指',ringRight:'右戒指'});
export const fitsWearSlot=(item,slot)=>item.slot===slot||(slot==='ringRight'&&item.slot==='ring')||(item.slot==='flask'&&flaskSlotIds.includes(slot));
export const wornSlot=(town,id)=>Object.keys(town.equipped).find(slot=>town.equipped[slot]===id);
export const wagerPrice=6;
export const satchelLimit=18;
const gearNames={weapon:['銅紋武裝','海濱武裝','生鏽武裝'],body:['巡岸外衣','漂流鎧衣','獅眼護甲'],helmet:['皮革兜帽','鐵製頭盔','獅眼頭盔'],gloves:['皮革手套','鐵製手甲','獅眼手甲'],boots:['泥痕短靴','鹽漬皮靴','巡路長靴'],amulet:['珊瑚護身符','海靈護身符','黑曜護身符'],ring:['珊瑚戒指','海靈戒指','黃玉戒指'],belt:['皮革腰帶','飾布腰帶','重革腰帶']};
// Independent base defences; the existing slot value and crafting affixes stay intact.
const defenceBases={
 body:[{evasion:16},{armour:24},{energyShield:12}],
 helmet:[{evasion:10},{armour:14},{energyShield:8}],
 gloves:[{evasion:7},{armour:10},{armour:6,energyShield:4}],
 boots:[{evasion:8},{energyShield:5},{armour:6,evasion:4}]
};
export const gearDefenceLabel=item=>Object.entries(item.baseDefence??{}).map(([key,value])=>
 ({armour:'護甲',evasion:'閃避值',energyShield:'能量護盾'}[key]??key)+' +'+value);
export function newTownServices({starter=false,individualSockets=false,canonical=false}={}){
 const gear=starter?[
  {id:'starter-weapon',slot:'weapon',name:'粗製短弓',rarity:'普通',value:0,starter:true,...(canonical?{baseId:'Bow1',name:'粗製弓'}:{}),...(individualSockets?{socketGroups:[2]}:{})},
  {id:'starter-body',slot:'body',name:'漂流者外衣',rarity:'普通',value:0,starter:true,...(canonical?{baseId:'BodyDex1',name:'破舊皮衣',baseDefence:{evasion:29}}:{}),...(individualSockets?{socketGroups:[1]}:{})}
 ]:[];
 const town={...(individualSockets?{individualSockets:true}:{}),nextItem:1,gear,equipped:Object.fromEntries(gear.map(g=>[g.slot,g.id])),storedGear:[],storedGems:new Map(),storedOrbs:{}};
 return canonical&&starter?seedFlasks(town):town;
}
export function seedFlasks(town){
 if(town.flaskBelt===true)return town;
 let next={...town,flaskBelt:true};
 for(const [slot,id] of [['flask1','FlaskLife1'],['flask2','FlaskMana1']]){
  const added=addGear(next,flaskBlueprint(id));
  next={...added.town,equipped:{...added.town.equipped,[slot]:added.item.id}};
 }
 return next;
}
export const equippedSocketLayout=town=>Object.fromEntries(Object.entries(supportedSocketSlots).flatMap(([slot,cap])=>{
 const item=town.gear.find(g=>g.id===town.equipped[slot]&&fitsWearSlot(g,slot));
 return item&&(Object.hasOwn(bowLayout,slot)||item.socketGroups?.length)?[[slot,{itemId:item.id,groups:item.socketGroups??[cap]}]]:[];
}));
export function withIndividualSockets(item,individualSockets){
 if(!individualSockets||item.socketGroups)return item;
  const b=itemBase(item);
 if(b?.id==='Ring15')return {...item,socketGroups:[1]};
 const cap=b?socketCapacity(b,item.itemLevel??1):Math.min(supportedSocketSlots[item.slot]??0,(item.itemLevel??1)<8?3:(item.itemLevel??1)<13?4:6);
 const seed=item.value+(item.itemLevel??1);
 const count=cap?seed%(cap+1):0;
 const chain=count>1?1+Math.floor(seed/3)%count:count;
 return {...item,socketGroups:[...(chain?[chain]:[]),...Array(count-chain).fill(1)]};
}
function sample(random){const n=random();if(!(n>=0&&n<1))throw new RangeError('無效擲骰');return n;}
export function gearBlueprint(slot,random,rank,itemLevel=3,{canonical=false,filter,legacySockets=false}={}){
 const rarity=slot==='flask'?'普通':['普通','魔法','稀有'][rank];
 if(canonical||slot==='offhand'){
  const pool=availableBases(slot,itemLevel,filter),base=pool[Math.floor(sample(random)*pool.length)];
  if(!base)return null;
  let socketGroups;
  if(legacySockets){
   const cap=Math.min(base.socketCap??0,itemLevel<2?2:3),count=base.id==='Ring15'?1:cap?1+Math.floor(sample(random)*cap):0;
   const linked=count>1?1+Math.floor(sample(random)*count):count;
   socketGroups=linked?[linked,...Array(count-linked).fill(1)]:[];
  }else socketGroups=rollSocketGroups(base,itemLevel,random);
  return rollGearAffixes({baseId:base.id,slot,name:base.name,rarity,value:0,itemLevel,socketGroups,baseDefence:baseDefenceFor(base,random)},random);
 }
 const baseIndex=Math.floor(sample(random)*3),name=gearNames[slot][baseIndex];
 const value=slot==='weapon'?8+rank*5+Math.floor(sample(random)*4):slot==='body'?8+rank*5+Math.floor(sample(random)*5):5+rank*4+Math.floor(sample(random)*3);
 const base=defenceBases[slot]?.[baseIndex];
 const baseDefence=base&&Object.fromEntries(Object.entries(base).map(([key,amount])=>[key,Math.round(amount*(1+Math.max(0,itemLevel-2)*.08))]));
 return rollGearAffixes({slot,name,rarity,value,itemLevel,...(baseDefence?{baseDefence}:{})},random);
}
export function addGear(town,blueprint){
 const item={...withIndividualSockets(blueprint,town.individualSockets),id:'gear-'+town.nextItem};
 return {item,town:{...town,nextItem:town.nextItem+1,gear:[...town.gear,item]}};
}
function makeGear(town,slot,random,minRank=0,itemLevel=3){
 const rank=minRank+Math.floor(sample(random)*(3-minRank));
 return addGear(town,gearBlueprint(slot,random,rank,itemLevel));
}
export const regularGearDropChance=.02;
export function trialGearDrop(kill,encounter,bossAlreadyRewarded=false,random=defaultRandom,{canonical=false,rarityBonus=0}={}){
 if(bossAlreadyRewarded&&kill.boss)return null;
 if(!kill.boss&&sample(random)>=regularGearDropChance)return null;
 const draw=1-(1-sample(random))/(1+rarityBonus/100),mapRank=encounter.rank??0;
 const rarity=kill.boss?(encounter.stageId==='coast'?0:draw<.30?0:draw<.85?1:2):
  draw<.74?0:mapRank>=5&&draw>=.97?2:1;
 const slots=canonical?Object.keys(gearSlots):['weapon','body','helmet','gloves','boots'],slot=slots[Math.floor(sample(random)*slots.length)];
 const level=canonical?Math.max(1,(encounter.areaLevel??3+mapRank)+Number(!!kill.boss)*2):3+mapRank+Number(!!kill.boss);
 const item=gearBlueprint(slot,random,rarity,level,{canonical});
 if(!item)return null;
 return {...item,dropArea:encounter.stageName,
  dropSource:kill.boss?(encounter.boss?.name??'區域頭目'):'普通怪'};
}
export function rollGear(town,gold,slot,random=defaultRandom,itemLevel=3){
 if(!Object.hasOwn(gearSlots,slot))throw new Error('未知部位');
 if(!Number.isSafeInteger(gold)||gold<wagerPrice)throw new Error('金幣不足');
 if(town.gear.length>=satchelLimit)throw new Error('裝備背包已滿');
 return {gold:gold-wagerPrice,...makeGear(town,slot,random,0,itemLevel)};
}
export function hillockLoot(town,random=defaultRandom){
 if(sample(random)<.25)return {gold:2+Math.floor(sample(random)*2),item:null,orb:null,town};
 const gold=6+Math.floor(sample(random)*4);
 const slot=['weapon','body','boots'][Math.floor(sample(random)*3)];
 const gear=makeGear(town,slot,random,1,2);
 const orb=randomCurrency(()=>sample(random));
 return {gold,item:gear.item,orb,town:{...gear.town,storedOrbs:creditCurrency(gear.town.storedOrbs,[orb])}};
}
export const emptyBattleLoot=()=>({gold:0,orbs:[],gems:[],gear:[],hillock:false});

export function queueBattleLoot(loot,kill,{hillock=false,rollCurrency=true,gem=null,gear=null,random=defaultRandom}={}){
 const orb=!hillock&&rollCurrency?currencyDrop(kill,random):null;
 return {gold:loot.gold+kill.gold,orbs:orb?[...loot.orbs,orb]:loot.orbs,gems:gem&&!loot.gems.some(g=>g.id===gem.id)?[...loot.gems,gem]:loot.gems,gear:gear?[...(loot.gear??[]),gear]:(loot.gear??[]),hillock:loot.hillock||hillock};
}

export function queueTrialLoot(state,kill,{gem=null,random=defaultRandom,canonical=false}={}){
 const bossGearRewards=state.bossGearRewards??{};
 const stage=state.encounter;
 const gear=trialGearDrop(kill,stage,Object.hasOwn(bossGearRewards,stage.stageId),random,{canonical,rarityBonus:canonical?state.player?.itemRarity??0:0});
 return {...state,pendingLoot:queueBattleLoot(state.pendingLoot,kill,{gem,gear,random}),
  bossGearRewards:kill.boss&&gear?{...bossGearRewards,[stage.stageId]:true}:bossGearRewards};
}

export function claimBattleLoot(town,gold,loot,random=defaultRandom){
 const hillock=loot.hillock?hillockLoot(town,random):null;
 let base=hillock?.town??town;
 let claimedGear=Number(!!hillock?.item);
 // Battlefield items are never lost to a full bag; purchases and manual withdrawals still respect the soft limit.
 for(const blueprint of loot.gear??[]){base=addGear(base,blueprint).town;claimedGear++;}
 const storedGems=new Map(base.storedGems);
 let claimedGems=0;
 for(const gem of loot.gems)if(!storedGems.has(gem.id)){storedGems.set(gem.id,createGemInstance(gem));claimedGems++;}
 return {town:{...base,storedGems,storedOrbs:creditCurrency(base.storedOrbs,loot.orbs)},gold:gold+loot.gold+(hillock?.gold??0),
  claimedGold:loot.gold+(hillock?.gold??0),claimedOrbs:loot.orbs.length+Number(!!hillock?.orb),claimedGems,claimedGear,hillock,pending:emptyBattleLoot()};
}

export function equipGear(town,id,target){
 const item=town.gear.find(g=>g.id===id);
 if(!item)throw new Error('裝備不在背包');
 const equipped={...town.equipped};
 const previous=wornSlot(town,id);
 if(previous&&(!target||target===previous)){delete equipped[previous];return {...town,equipped};}
 const slot=target??(item.slot==='flask'?flaskSlotIds.find(s=>!equipped[s])??flaskSlotIds[0]:item.slot==='ring'&&equipped.ring&&!equipped.ringRight?'ringRight':item.slot);
 if((!Object.hasOwn(wearSlots,slot)&&!flaskSlotIds.includes(slot))||!fitsWearSlot(item,slot))throw new Error('不能裝備在此欄位');
 if(previous)delete equipped[previous];equipped[slot]=id;
 return {...town,equipped};
}
export function transferGear(town,id,toStash){
 const from=toStash?'gear':'storedGear',to=toStash?'storedGear':'gear';
 const item=town[from].find(i=>i.id===id);
 if(!item)throw new Error('找不到裝備');
 if(toStash&&wornSlot(town,id))throw new Error('請先卸下裝備');
 if(!toStash&&town.gear.length>=satchelLimit)throw new Error('裝備背包已滿');
 return {...town,[from]:town[from].filter(i=>i.id!==id),[to]:[...town[to],item]};
}
export function transferGem(town,inventory,id,toStash){
 if(toStash){
  const gem=inventory.owned.get(id);
  if(!gem)throw new Error('找不到寶石');
  if(Object.values(inventory.board.groups).flat().some(g=>g?.id===id))throw new Error('請先卸下插槽中的寶石');
  inventory.owned.delete(id);town.storedGems.set(id,gem);
 }else{
  const gem=town.storedGems.get(id);
  if(!gem||inventory.owned.has(id))throw new Error('無法取出寶石');
  town.storedGems.delete(id);inventory.owned.set(id,gem);
 }
}
export function socketStoredGem(town,inventory,id,group,index){
 inventory.board.check(group,index);
 if(inventory.board.groups[group][index])throw new Error('請先選擇空插槽');
 transferGem(town,inventory,id,false);
 inventory.equip(id,group,index);
}
export function equippedStats(town){
 const equipped=Object.entries(town.equipped).map(([slot,id])=>town.gear.find(g=>g.id===id&&fitsWearSlot(g,slot))).filter(Boolean);
 const value=slot=>equipped.find(g=>g.slot===slot)?.value??0;
 const local=key=>equipped.reduce((n,item)=>n+(item.baseDefence?.[key]??0),0);
 const mods={};
 for(const item of equipped)for(const affix of [...(item.baseId?baseImplicits(item):[accessoryImplicit(item)]),...(item.affixes??[])].filter(Boolean))mods[affix.key]=(mods[affix.key]??0)+affix.value;
 const item=equipped.find(g=>g.slot==='weapon'),offhand=equipped.find(g=>g.slot==='offhand');
 const mainBase=itemBase(item),offBase=itemBase(offhand);
 return {item,mainBase,offBase,rarity:mods.rarity??0,accuracyPercent:(mods.accuracyPercent??0)/100,manaRegen:(mods.manaRegen??0)/100,spellDamage:(mods.spellDamage??0)/100,physicalDamage:(mods.physicalDamage??0)/100,elementalDamage:(mods.elementalDamage??0)/100,criticalChance:(mods.criticalChance??0)/100,criticalMultiplier:(mods.criticalMultiplier??0)/100,lifeHit:mods.lifeHit??0,attackBlock:((mods.attackBlock??0)+(offBase?.defence?.BlockChance??0))/100,spellBlock:(mods.spellBlock??0)/100,suppress:(mods.suppress??0)/100,
  addedAttack:{physical:[mods.physicalAttackMin??0,mods.physicalAttackMax??0],fire:[(mods.fireAttackMin??0)+(mods.fireAnyMin??0),(mods.fireAttackMax??0)+(mods.fireAnyMax??0)]},addedSpell:{fire:[mods.fireAnyMin??0,mods.fireAnyMax??0]},
  attack:(value('weapon')+value('gloves')+(mods.attack??0))/100,
  life:value('body')+value('helmet')+(mods.life??0),speed:1+(value('boots')+(mods.move??0))/100,
  attackSpeed:(mods.attackSpeed??0)/100,lifeRegen:mods.lifeRegen??0,
  strength:mods.strength??0,dexterity:mods.dexterity??0,intelligence:mods.intelligence??0,
  mana:mods.mana??0,accuracy:mods.accuracy??0,evasion:local('evasion')+(mods.evasion??0),armour:local('armour')+(mods.armour??0),energyShield:local('energyShield')+(mods.energyShield??0),
  resistances:Object.fromEntries(['fire','cold','lightning','chaos'].map(key=>[key,((mods[key]??0)+(key==='chaos'?0:(mods.allRes??0)))/100]))};
}
export const accessoryImplicit=item=>{
 const list={ring:['life','mana','lightning'],amulet:['life','mana','accuracy'],belt:['life','attack','life']}[item.slot];
 const key=list?.[gearNames[item.slot].indexOf(item.name)];
 return key?{key,value:item.value*(key==='accuracy'?2:1)}:null;
};
export function itemAffix(item){
 if(item.starter)return '初始裝備';
 if(item.baseId)return itemBase(item)?.en??'';
 if(accessoryImplicit(item)){const {key,value}=accessoryImplicit(item);return ({life:'最大生命 +',mana:'最大魔力 +',lightning:'閃電抗性 +',accuracy:'命中值 +',attack:'攻擊傷害提高 '})[key]+value+(['lightning','attack'].includes(key)?'%':'');}
 return ['weapon','gloves'].includes(item.slot)?'攻擊傷害提高 '+item.value+'%':['body','helmet'].includes(item.slot)?'最大生命 +'+item.value:'移動速度提高 '+item.value+'%';
}
