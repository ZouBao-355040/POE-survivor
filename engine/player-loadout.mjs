import {modifierSource} from './modifiers.mjs';
import {applyReservationSources} from './reservation.mjs';
import {flaskLoadoutFrom} from './flask-equipment.mjs';
import {activeEquipment} from './equipment-bases.mjs';
import {blockStats} from './defence.mjs?v=0.5.21';
import {equippedStats} from './town-services.mjs?v=0.5.35';
import {selectedPassives} from './passive-tree.mjs?v=0.5.35';
import {classAttributes,resolveCharacterClass,Character} from './character.mjs?v=0.5.10';
import {combatRecoveryResources} from './combat-recovery.mjs?v=0.5.18';
import {resourceKeystones} from './keystones.mjs?v=0.5.18';

const baseline=['life','mana','es','evasion','accuracy','armour','move','manaRegen','lifeRegen','lifeRegenPct','esRegenPct','manaRegenFlat',
 'esRecharge','esFasterStart','manaRegenPerSpellBlock','suppress','suppressLucky','suppressPrevented','attackBlock','spellBlock','strength','dexterity','intelligence','lifeWithoutBodyLife',
 'damagePerDex','speedToDamage','bowSpeedToDamage','criticalUnique','criticalFull','reducedCritExtra','skillManaRecover','lowLifeThreshold',
 'fullLifeThreshold','movePerTotem','sixLifeMasteries','flaskChargeGain','flaskRecoveryLife','flaskRecoveryMana','flaskPeriodicLife','flaskPeriodicMana','flaskLifeOnHit','flaskLifeOnUse','flaskDuration','flaskEffect'];
export function equipmentCore(progression){
 const {mods}=selectedPassives(progression),attrs=classAttributes[resolveCharacterClass(progression)];
 return Object.fromEntries(['strength','dexterity','intelligence'].map((key,i)=>[key,attrs[i]+mods.filter(m=>m.stat===key&&m.kind==='flat').reduce((a,m)=>a+m.value,0)]));
}
// Re-evaluate attributes after each eligible item. Never use an item's own bonuses to enable it.
export function eligibleEquipment(town,progression,modifiers){
 const level=progression?.level??1,core=equipmentCore(progression);
 if(!modifiers)return activeEquipment(town,core,level);
 const attributes=Object.keys(core);
 const {mods}=selectedPassives(progression);
 const localSources=[modifierSource('requirements:passives',mods.filter(m=>attributes.includes(m.stat)&&m.kind!=='flat'))];
 const context={localSources,excludedSources:new Set(['character:equipment','character:talents','talents'])};
 const ignoreAttributeRequirements=modifiers.calculate(0,'ignoreAttributeRequirements',context)>0||mods.some(m=>m.stat==='ignoreAttributeRequirements'&&m.value>0);
 return activeEquipment(town,core,level,raw=>({...modifiers.resolveStats(raw,context,Math.floor),ignoreAttributeRequirements}));
}
export function applyLoadout(player,town,progression,modifiers,{refill=false}={}){
 const {keys,mods,lifeMasteries}=selectedPassives(progression);
 const sum=(stat,kind='flat')=>mods.reduce((a,m)=>a+(m.stat===stat&&m.kind===kind?m.value:0),0);
 const up=s=>sum(s,'increased');
 const level=progression?.level??1;
 const ignoreAttributeRequirements=modifiers.calculate(0,'ignoreAttributeRequirements',{excludedSources:new Set(['talents'])})>0||mods.some(m=>m.stat==='ignoreAttributeRequirements'&&m.value>0);
 const activeTown=eligibleEquipment(town,progression,modifiers),gear=equippedStats(activeTown);
 const lifeAffix=activeTown.gear.find(i=>i.id===activeTown.equipped.body)?.affixes?.some(a=>a.key==='life');
 // Older checkpoints accept campaign levels above the natural-growth ceiling.
 const character=new Character(resolveCharacterClass(progression),Math.min(100,level),modifiers);
 const gearStats=[],passiveStats=[];
 const add=(list,stat,kind,value)=>{if(value)list.push({stat,kind,value});};
 for(const [stat,passive,item] of [
  ['strength','strength','strength'],['dexterity','dexterity','dexterity'],['intelligence','intelligence','intelligence'],
  ['maximumLife','life','life'],['maximumMana','mana','mana'],['energyShield','es','energyShield'],
  ['accuracy','accuracy','accuracy'],['armour','armour','armour'],['evasion','evasion','evasion']
 ]){
  add(gearStats,stat,'flat',gear[item]);
  add(passiveStats,stat,'flat',sum(passive));
  add(passiveStats,stat,'increased',up(passive));
 }
 add(passiveStats,'maximumLife','increased',lifeAffix?0:sum('lifeWithoutBodyLife'));
 if(sum('sixLifeMasteries')&&lifeMasteries>=6)add(passiveStats,'maximumLife','more',.1);
 add(gearStats,'accuracy','increased',gear.accuracyPercent);
 modifiers.replace('character:equipment',gearStats);
 modifiers.replace('character:talents',passiveStats);
 const stats=character.snapshot({disableDexterityEvasion:keys.has('ironReflexes')||keys.has('magebane')});
 const {strength,dexterity,intelligence,accuracy,baseAccuracy,evasion}=stats;
 const passiveMods=mods.filter(m=>!baseline.includes(m.stat)&&!/^res:|^maxres:|^recover|^recoup/.test(m.stat)).map(m=>{
  const [stat,...tags]=m.stat.split(':');return {...m,stat,tags};
 });
 const resourceStat=stat=>baseline.includes(stat)||/^(?:res:|maxres:|recover|recoup)/.test(stat);
 const coreNames=new Set(['strength','dexterity','intelligence','life','mana','es','accuracy','armour','evasion']);
 for(const m of mods)if(resourceStat(m.stat)&&!coreNames.has(m.stat))passiveMods.push(m);
 const plus=(stat,value,tags,kind='increased')=>{if(value)passiveMods.push({stat,kind,value,tags});};
 // Totem Damage is a source modifier, including the deployed skill's native damage over time.
 for(const m of passiveMods.filter(x=>x.stat==='damage'&&x.tags.join(':')==='totem'))
  passiveMods.push({...m,stat:'nativeTotemDamage'});
 const strengthDamage=stats.meleePhysicalIncrease;
 plus('physicalDamage',strengthDamage,['attack','melee']);
 if(keys.has('ironGrip'))plus('physicalDamage',strengthDamage,['attack','projectile']);
 if(keys.has('ironWill'))plus('damage',strengthDamage,['spell']);
 if(sum('damagePerDex'))passiveMods.push({stat:'damage',kind:'increased',tags:['projectile'],
  fromStat:'dexterity',per:16,value:16*sum('damagePerDex')});
 for(const m of passiveMods.filter(m=>m.stat==='projectileSpeed')){
  if(sum('speedToDamage'))plus('damage',m.value,['projectile',...m.tags],m.kind);
  if(sum('bowSpeedToDamage')&&m.kind==='increased')plus('damage',m.value,['bow',...m.tags]);
 }
 const gearRecovery=[
  ['recoverLifeAttackHit','flat',gear.lifeHit],['lifeRegen','flat',gear.lifeRegen],['manaRegen','increased',gear.manaRegen],
  ['suppress','flat',gear.suppress],['attackBlock','flat',gear.attackBlock],['spellBlock','flat',gear.spellBlock],
  ...Object.entries(gear.resistances).map(([type,value])=>['res:'+type,'flat',value])
 ].filter(([, ,value])=>value).map(([stat,kind,value])=>({stat,kind,value}));
 modifiers.replace('town-gear',[
  ...gearRecovery,
  {stat:'damage',kind:'increased',value:gear.attack,tags:['attack']},
  {stat:'attackSpeed',kind:'increased',value:gear.attackSpeed,tags:['attack']},
  {stat:'physicalDamage',kind:'increased',value:gear.physicalDamage,tags:[]},
  {stat:'damage',kind:'increased',value:gear.spellDamage,tags:['spell']},
  {stat:'elementalDamage',kind:'increased',value:gear.elementalDamage,tags:[]},
  {stat:'criticalChance',kind:'increased',value:gear.criticalChance,tags:[]},
  {stat:'criticalMultiplier',kind:'flat',value:gear.criticalMultiplier,tags:[]}
 ].filter(m=>m.value));
 modifiers.replace('talents',passiveMods);
 const resource=resourceKeystones({maximumLife:stats.maximumLife,maximumMana:stats.maximumMana,maximumEnergyShield:stats.energyShield},keys);
 const {maximumLife,maximumMana,maximumEnergyShield}=resource.stats;
 modifiers.bindValues({...stats,...resource.stats,evasion:keys.has('ironReflexes')?0:stats.evasion});
 const increasedAccuracy=up('accuracy')+gear.accuracyPercent;
 const armour=stats.armour+(keys.has('ironReflexes')?evasion:0);
 const flat=stat=>modifiers.calculate(0,stat);
 const increase=stat=>modifiers.calculate(1,stat)-1;
 const resistances={},maximumResistances={};
 for(const type of ['fire','cold','lightning','chaos']){
  resistances[type]=modifiers.breakdown('res:'+type).flat;
  maximumResistances[type]=Math.min(.9,.75+flat('maxres:'+type));
 }
 const regen=()=>flat('lifeRegen')+maximumLife*flat('lifeRegenPct');
 const suppression=flat('suppress')+(keys.has('magebane')?Math.floor(dexterity/15)*.01:0);
 const block=blockStats({attack:flat('attackBlock'),spell:flat('spellBlock'),glancing:keys.has('glancing')});
 const rules={...resource.rules,damageTakenFromManaBeforeLife:keys.has('mindOverMatter')?.4:0,
  resolute:keys.has('resolute'),precise:keys.has('precise'),avatarFire:keys.has('avatarFire'),
  ghostReaver:keys.has('ghostReaver'),eldritchBattery:keys.has('eldritchBattery'),wickedWard:keys.has('wickedWard'),acrobatics:keys.has('acrobatics'),
  eternalYouth:keys.has('eternalYouth'),elementalOverload:keys.has('elementalOverload'),elementalEquilibrium:keys.has('elementalEquilibrium'),
  crimsonDance:keys.has('crimsonDance'),arrowDancing:keys.has('arrowDancing'),windDancer:keys.has('windDancer'),perfectAgony:keys.has('perfectAgony'),pointBlank:keys.has('pointBlank'),ancestralBond:keys.has('ancestralBond'),painAttunement:keys.has('painAttunement'),
  lowLifeThreshold:flat('lowLifeThreshold')||.5,fullLifeThreshold:flat('fullLifeThreshold')||1,
  criticalUnique:flat('criticalUnique'),criticalFull:flat('criticalFull'),skillManaRecover:!!flat('skillManaRecover')};
 const leechConfig={instant:flat('leechInstant')};
 for(const [resource,name] of [['life','Life'],['mana','Mana'],['energyShield','EnergyShield']])
  leechConfig[resource]={rate:1+flat('leech'+name+'Rate'),retainAtFull:flat('retain'+name+'Leech')>0,instanceCap:modifiers.calculate(.1,'leech'+name+'InstanceCap'),cap:(1+flat('leech'+name+'Cap'))*(resource==='life'&&rules.eternalYouth?.5:1)};
 const combatRecovery={};
 for(const [name,key] of Object.entries(combatRecoveryResources)){
  const tag=name.replace(' ',''),attackHit=flat('recover'+tag+'AttackHit'),killFlat=flat('recover'+tag+'KillFlat');
  const killFraction=flat('recover'+tag+'KillFraction'),recoup=flat('recoup'+tag);
  if(attackHit||killFlat||killFraction||recoup)
   combatRecovery[key]={attackHit,killFlat,killFraction,recoup,recoupDuration:flat('recoup'+tag+'Duration')||4};
 }
 const equipped={...player,ignoreAttributeRequirements,...(town.flaskBelt?{flaskLoadout:flaskLoadoutFrom(activeTown)}:{}),activeEquipment:activeTown.equipped,gearActive:!!player.gearActive,weaponBase:gear.mainBase?.weapon??null,
  weaponFamily:gear.mainBase?.family??(gear.item?'Bow':'Unarmed'),shieldEquipped:gear.offBase?.family==='Shield',
  addedAttack:gear.addedAttack,addedSpell:gear.addedSpell,itemRarity:gear.rarity,strength,dexterity,intelligence,maximumLife,life:refill?maximumLife:Math.min(player.life,maximumLife),
  maximumMana,mana:refill?maximumMana:Math.min(player.mana,maximumMana),
  maximumEnergyShield,energyShield:refill?maximumEnergyShield:Math.min(player.energyShield??0,maximumEnergyShield),
  esRechargeDelay:2/(1+increase('esFasterStart')),
  esRechargeRate:Math.max(0,(1+increase('esRecharge'))/3)*(keys.has('eldritchBattery')?.5:1)*(keys.has('wickedWard')?.6:1),baseAccuracy,increasedAccuracy,accuracy,evasion:keys.has('ironReflexes')?0:evasion,speed:4*gear.speed*Math.max(0,1+increase('move')),moveBase:4*gear.speed,movePerTotem:flat('movePerTotem'),
  lifeRegen:keys.has('zealotsOath')?0:regen()*(rules.eternalYouth?.5:1),esRegen:maximumEnergyShield*flat('esRegenPct')+(keys.has('zealotsOath')?flat('lifeRegen')+maximumEnergyShield*flat('lifeRegenPct'):0),manaRegenMultiplier:Math.max(0,1+increase('manaRegen')+flat('manaRegenPerSpellBlock')*block.spellBlock),manaRegenFlat:flat('manaRegenFlat'),
  flaskConfig:{gain:1+increase('flaskChargeGain'),duration:1+increase('flaskDuration'),effect:1+increase('flaskEffect'),recovery:{life:1+increase('flaskRecoveryLife'),mana:1+increase('flaskRecoveryMana')},
   periodic:{life:flat('flaskPeriodicLife'),mana:flat('flaskPeriodicMana')},lifeOnHit:flat('flaskLifeOnHit'),lifeOnUse:flat('flaskLifeOnUse')},
  rules,leechConfig,combatRecovery,defence:{...player.defence,armour,hitArmourMultiplier:keys.has('imbalancedGuard')?2:1,maximumDamageReduction:keys.has('imbalancedGuard')?.5:.9,resistances,maximumResistances,reducedCritExtra:flat('reducedCritExtra'),
   ...block,suppressionPrevented:.5+flat('suppressPrevented'),
   suppressionChance:keys.has('acrobatics')?0:suppression,spellDodge:keys.has('acrobatics')?Math.min(.75,suppression*.5):0,suppressionLucky:!!flat('suppressLucky')}};
 return applyReservationSources(equipped,modifiers);
}
