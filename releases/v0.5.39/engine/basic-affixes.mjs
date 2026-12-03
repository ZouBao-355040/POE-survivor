import {equipmentBases} from './equipment-bases.mjs';
// First-chapter balance. IDs and old low-level tiers stay stable for saved items.
const weapons=['weapon'], armour=['body','helmet','gloves','boots'], jewellery=['ring','amulet','belt'];
const all=[...weapons,...armour,...jewellery,'offhand'];
const make=(key,side,slots,label,suffix,min,max,level=1)=>({
 key,side,slots,label,suffix,tiers:[
  {tier:3,level,min,max},
  {tier:2,level:Math.max(8,level),min:Math.ceil(min*1.55),max:Math.ceil(max*1.55)}
 ]
});
export const affixTierLevel=8;
export const basicAffixes=Object.freeze([
 make('life','prefix',all,'最大生命 +','',3,8),
 make('mana','prefix',all,'最大魔力 +','',2,6),
 make('attack','prefix',[...weapons,'gloves','ring','amulet','offhand'],'攻擊傷害提高 ','%',3,8),
 make('move','prefix',['boots'],'移動速度提高 ','%',2,4),
 make('accuracy','suffix',all.filter(x=>x!=='belt'),'命中值 +','',8,18),
 make('evasion','prefix',['body','helmet'],'閃避值 +','',5,11),
 make('evasion','suffix',[...weapons,'gloves','boots','ring','amulet'],'閃避值 +','',5,11),
 make('fire','suffix',all,'火焰抗性 +','%',5,10),
 make('cold','suffix',all,'冰冷抗性 +','%',5,10),
 make('lightning','suffix',all,'閃電抗性 +','%',5,10),
 make('armour','prefix',[...armour,'offhand'],'護甲 +','',6,14),
 make('energyShield','prefix',[...armour,'offhand'],'最大能量護盾 +','',3,8),
 make('attackSpeed','suffix',[...weapons,'gloves','offhand'],'攻擊速度提高 ','%',3,7,4),
 make('chaos','suffix',jewellery,'混沌抗性 +','%',4,8,7),
 make('lifeRegen','suffix',armour.concat(jewellery),'每秒回復生命 +','',1,2,4),
 make('strength','suffix',jewellery,'力量 +','',4,8),
 make('dexterity','suffix',jewellery,'敏捷 +','',4,8),
 make('intelligence','suffix',jewellery,'智慧 +','',4,8),
 make('spellDamage','prefix',[...weapons,'offhand'],'法術傷害提高 ','%',8,15,3),
 make('physicalDamage','prefix',[...weapons,'offhand'],'物理傷害提高 ','%',10,18,3),
 make('allRes','suffix',[...armour,...jewellery,'offhand'],'全元素抗性 +','%',3,6,5),
 make('manaRegen','suffix',[...jewellery,'offhand'],'魔力回復速度提高 ','%',8,15,4)
]);
const definition=key=>basicAffixes.find(a=>a.key===key);
export const affixText=({key,value})=>{
 const a=definition(key);
 return a?a.label+value+a.suffix:key+' '+value;
};
export function tierRange(key,tier){
 const t=definition(key).tiers.find(x=>x.tier===tier);
 return [t.min,t.max];
}
export function affixCatalog(slot,itemLevel=1,baseId){
 const b=equipmentBases.get(baseId);
 const valid=a=>{
  if(!b)return !['spellDamage','physicalDamage','allRes','manaRegen'].includes(a.key);
  const shield=b.family==='Shield',quiver=b.family==='Quiver';
  if(a.key==='spellDamage')return ['Wand','Sceptre','Staff','Rune Dagger'].includes(b.family)||shield&&!!b.defence?.EnergyShieldBaseMin;
  if(a.key==='physicalDamage')return !!b.weapon||quiver;
  if(a.key==='attackSpeed'&&slot==='offhand')return quiver;
  if(a.key==='attack'&&shield)return false;
  if(['armour','evasion','energyShield'].includes(a.key)&&b.defence)
   return !!b.defence[({armour:'ArmourBaseMin',evasion:'EvasionBaseMin',energyShield:'EnergyShieldBaseMin'})[a.key]];
  if(['armour','energyShield'].includes(a.key)&&quiver)return false;
  if((a.key==='life'||a.key==='mana')&&b.weapon)return false;
  return true;
 };
 return ['prefix','suffix'].flatMap(side=>basicAffixes.filter(a=>a.side===side&&a.slots.includes(slot)&&valid(a)).flatMap(a=>{
  const tiers=a.tiers.filter(t=>itemLevel>=t.level).sort((a,b)=>a.tier-b.tier);
  return tiers.length?[{key:a.key,side,text:affixText({key:a.key,value:tiers.at(-1).min+'～'+tiers.at(-1).max}),
   tiers:tiers.map(({tier,min,max})=>({tier,text:affixText({key:a.key,value:min+'～'+max})}))}]:[];
 }));
}
