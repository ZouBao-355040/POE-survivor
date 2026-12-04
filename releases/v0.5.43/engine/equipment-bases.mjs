import {defaultRandom} from './random.mjs';
import {flaskEquipment} from './flask-equipment.mjs';
import {actOneBaseData} from './act-one-base-data.mjs';
export const equipmentBases=new Map([...actOneBaseData,...flaskEquipment].map(base=>[base.id,base]));
export const itemBase=item=>equipmentBases.get(item?.baseId);
export const availableBases=(slot,level,filter=()=>true)=>[...actOneBaseData,...flaskEquipment].filter(b=>b.slot===slot&&(b.dropLevel??b.requirements.level)<=level&&filter(b));
const reqKeys=['strength','dexterity','intelligence'];
export function equipmentRequirements(item){
 const base=itemBase(item),req=base?.requirements??{level:1,strength:0,dexterity:0,intelligence:0};
 // First-chapter custom affixes may have their own minimum item level.
 return {...req,level:Math.max(req.level,item?.affixes?.some(a=>a.tier===2)?6:1)};
}
export const missingRequirements=(item,stats,level)=>{
 const req=equipmentRequirements(item);
 return [req.level>level?'等級 '+req.level:'',...reqKeys.map((k,i)=>!stats.ignoreAttributeRequirements&&req[k]>(stats[k]??0)?['力量','敏捷','智慧'][i]+' '+req[k]:'')].filter(Boolean);
};
function rollRange(def,prefix,random){
 const l=def[prefix+'Min'],h=def[prefix+'Max'];
 return Number.isFinite(l)?l+Math.floor(random()*((h??l)-l+1)):0;
}
export function baseDefenceFor(base,random=defaultRandom){
 const def=base.defence??{};
 return Object.fromEntries([['armour','ArmourBase'],['evasion','EvasionBase'],['energyShield','EnergyShieldBase']]
  .map(([key,prefix])=>[key,rollRange(def,prefix,random)]).filter(([,value])=>value>0));
}
const pair=(key,value)=>({key,value});
export function baseImplicits(item){
 const b=itemBase(item);
 if(!b)return [];
 const n=b.id, text=b.sourceImplicit??'', num=Number(text.match(/\d+/)?.[0]??0),range=text.match(/\((\d+)-(\d+)\)/),
  v=range?Math.round((Number(range[1])+Number(range[2]))/2):num;
 const entry=k=>[pair(k,v)];
 if(n==='Ring1'||n==='QuiverNew1')return [pair('physicalAttackMin',1),pair('physicalAttackMax',4)];
 if(n==='QuiverNew2')return [pair('fireAttackMin',3),pair('fireAttackMax',5)];
 if(n==='Wand2')return [pair('fireAnyMin',1),pair('fireAnyMax',4)];
 if(/Mana Regeneration/.test(text))return entry('manaRegen');
 if(/Life per second/.test(text))return entry('lifeRegen');
 if(/maximum Life/.test(text))return entry('life');
 if(/maximum Mana/.test(text))return entry('mana');
 if(/maximum Energy Shield/.test(text))return entry('energyShield');
 if(/Strength/.test(text))return entry('strength');
 if(/Dexterity/.test(text))return entry('dexterity');
 if(/Intelligence/.test(text))return entry('intelligence');
 if(/Lightning Resistance/.test(text))return entry('lightning');
 if(/Cold Resistance/.test(text))return entry('cold');
 if(/all Elemental Resistances/.test(text))return ['fire','cold','lightning'].flatMap(entry);
 if(/Movement Speed/.test(text))return entry('move');
 if(/Spell Damage/.test(text)&&!/Block|Suppress/.test(text))return entry('spellDamage');
 if(/Suppress Spell Damage/.test(text))return entry('suppress');
 if(/Block Spell Damage/.test(text))return entry('spellBlock');
 if(/Block Attack Damage/.test(text))return entry('attackBlock');
 if(/Global Physical Damage/.test(text))return entry('physicalDamage');
 if(/Item Rarity/.test(text))return entry('rarity');
 if(/Elemental Damage/.test(text))return entry('elementalDamage');
 if(/increased Global Accuracy/.test(text))return entry('accuracyPercent');
 if(/Accuracy Rating/.test(text))return entry('accuracy');
 if(/Critical Strike Multiplier/.test(text))return entry('criticalMultiplier');
 if(/Critical Strike Chance/.test(text))return entry('criticalChance');
 if(/Life per Enemy Hit/.test(text))return entry('lifeHit');
 return [];
}
export const knownImplicitPending=item=>/Stun|Block Recovery/.test(itemBase(item)?.sourceImplicit??'');
export function offhandMatches(main,offhand){
 const sword=itemBase(main),off=itemBase(offhand);
 if(!off)return true;
 return off.family==='Quiver'?sword?.family==='Bow'||main?.id==='starter-weapon':
  off.family==='Shield'?!sword?.twoHanded&&main?.id!=='starter-weapon':true;
}
export function activeEquipment(town,stats,level,resolve=values=>values){
 const pending=Object.entries(town.equipped).map(([slot,id])=>[slot,town.gear.find(g=>g.id===id)]).filter(([,g])=>g);
 const main=pending.find(([slot])=>slot==='weapon')?.[1];
 const active={},values={...stats};
 let current=resolve(values);
 let changed=true;
 while(changed){
  changed=false;
  for(const [slot,g] of pending){
   if(active[slot]||(slot==='offhand'&&!offhandMatches(active.weapon?main:null,g))||missingRequirements(g,current,level).length)continue;
   active[slot]=g.id;changed=true;
   for(const {key,value} of [...baseImplicits(g),...(g.affixes??[])])if(reqKeys.includes(key))values[key]=(values[key]??0)+value;
   current=resolve(values);
  }
 }
 return {...town,equipped:active};
}
