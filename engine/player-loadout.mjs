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
export function applyLoadout(player,town,progression,modifiers,{refill=false}={}){
 const {keys,mods,lifeMasteries}=selectedPassives(progression);
 const sum=(stat,kind='flat')=>mods.reduce((a,m)=>a+(m.stat===stat&&m.kind===kind?m.value:0),0);
 const up=s=>sum(s,'increased');
 const core=equipmentCore(progression),level=progression?.level??1;
 const activeTown=activeEquipment(town,core,level),gear=equippedStats(activeTown);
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
 modifiers.replace('town-gear',[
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
 const resistances={},maximumResistances={};
 for(const type of ['fire','cold','lightning','chaos']){
  resistances[type]=(gear.resistances[type]??0)+sum('res:'+type);
  maximumResistances[type]=Math.min(.9,.75+sum('maxres:'+type));
 }
 const regen=()=>gear.lifeRegen+sum('lifeRegen')+maximumLife*sum('lifeRegenPct');
 const suppression=gear.suppress+sum('suppress')+(keys.has('magebane')?Math.floor(dexterity/15)*.01:0);
 const block=blockStats({attack:gear.attackBlock+sum('attackBlock'),spell:gear.spellBlock+sum('spellBlock'),glancing:keys.has('glancing')});
 const rules={...resource.rules,damageTakenFromManaBeforeLife:keys.has('mindOverMatter')?.4:0,
  resolute:keys.has('resolute'),precise:keys.has('precise'),avatarFire:keys.has('avatarFire'),
  ghostReaver:keys.has('ghostReaver'),eldritchBattery:keys.has('eldritchBattery'),wickedWard:keys.has('wickedWard'),acrobatics:keys.has('acrobatics'),
  eternalYouth:keys.has('eternalYouth'),elementalOverload:keys.has('elementalOverload'),elementalEquilibrium:keys.has('elementalEquilibrium'),
  crimsonDance:keys.has('crimsonDance'),arrowDancing:keys.has('arrowDancing'),windDancer:keys.has('windDancer'),perfectAgony:keys.has('perfectAgony'),pointBlank:keys.has('pointBlank'),ancestralBond:keys.has('ancestralBond'),painAttunement:keys.has('painAttunement'),
  lowLifeThreshold:sum('lowLifeThreshold')||.5,fullLifeThreshold:sum('fullLifeThreshold')||1,
  criticalUnique:sum('criticalUnique'),criticalFull:sum('criticalFull'),skillManaRecover:!!sum('skillManaRecover')};
 const leechConfig={instant:sum('leechInstant')};
 for(const [resource,name] of [['life','Life'],['mana','Mana'],['energyShield','EnergyShield']])
  leechConfig[resource]={rate:1+sum('leech'+name+'Rate'),cap:(1+sum('leech'+name+'Cap'))*(resource==='life'&&rules.eternalYouth?.5:1)};
 const combatRecovery={};
 for(const [name,key] of Object.entries(combatRecoveryResources)){
  const tag=name.replace(' ',''),attackHit=sum('recover'+tag+'AttackHit'),killFlat=sum('recover'+tag+'KillFlat');
  const killFraction=sum('recover'+tag+'KillFraction'),recoup=sum('recoup'+tag);
  if(attackHit||killFlat||killFraction||recoup||key==='life'&&gear.lifeHit)
   combatRecovery[key]={attackHit:attackHit+(key==='life'?gear.lifeHit:0),killFlat,killFraction,recoup,recoupDuration:sum('recoup'+tag+'Duration')||4};
 }
 return {...player,...(town.flaskBelt?{flaskLoadout:flaskLoadoutFrom(activeTown)}:{}),activeEquipment:activeTown.equipped,gearActive:!!player.gearActive,weaponBase:gear.mainBase?.weapon??null,
  weaponFamily:gear.mainBase?.family??(gear.item?'Bow':'Unarmed'),shieldEquipped:gear.offBase?.family==='Shield',
  addedAttack:gear.addedAttack,addedSpell:gear.addedSpell,itemRarity:gear.rarity,strength,dexterity,intelligence,maximumLife,life:refill?maximumLife:Math.min(player.life,maximumLife),
  maximumMana,mana:refill?maximumMana:Math.min(player.mana,maximumMana),
  maximumEnergyShield,energyShield:refill?maximumEnergyShield:Math.min(player.energyShield??0,maximumEnergyShield),
  esRechargeDelay:2/(1+up('esFasterStart')),
  esRechargeRate:Math.max(0,(1+up('esRecharge'))/3)*(keys.has('eldritchBattery')?.5:1)*(keys.has('wickedWard')?.6:1),baseAccuracy,increasedAccuracy,accuracy,evasion:keys.has('ironReflexes')?0:evasion,speed:4*gear.speed*Math.max(0,1+up('move')),moveBase:4*gear.speed,movePerTotem:sum('movePerTotem'),
  lifeRegen:keys.has('zealotsOath')?0:regen()*(rules.eternalYouth?.5:1),esRegen:maximumEnergyShield*sum('esRegenPct')+(keys.has('zealotsOath')?gear.lifeRegen+sum('lifeRegen')+maximumEnergyShield*sum('lifeRegenPct'):0),manaRegenMultiplier:Math.max(0,1+gear.manaRegen+up('manaRegen')+sum('manaRegenPerSpellBlock')*block.spellBlock),manaRegenFlat:sum('manaRegenFlat'),
  flaskConfig:{gain:1+up('flaskChargeGain'),duration:1+up('flaskDuration'),effect:1+up('flaskEffect'),recovery:{life:1+up('flaskRecoveryLife'),mana:1+up('flaskRecoveryMana')},
   periodic:{life:sum('flaskPeriodicLife'),mana:sum('flaskPeriodicMana')},lifeOnHit:sum('flaskLifeOnHit'),lifeOnUse:sum('flaskLifeOnUse')},
  rules,leechConfig,combatRecovery,defence:{...player.defence,armour,hitArmourMultiplier:keys.has('imbalancedGuard')?2:1,maximumDamageReduction:keys.has('imbalancedGuard')?.5:.9,resistances,maximumResistances,reducedCritExtra:sum('reducedCritExtra'),
   ...block,suppressionPrevented:.5+sum('suppressPrevented'),
   suppressionChance:keys.has('acrobatics')?0:suppression,spellDodge:keys.has('acrobatics')?Math.min(.75,suppression*.5):0,suppressionLucky:!!sum('suppressLucky')}};
}
