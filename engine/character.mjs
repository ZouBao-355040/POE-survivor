import {ModifierStore,modifierSource} from './modifiers.mjs';
export const classAttributes=Object.freeze({Ranger:[14,32,14],Marauder:[32,14,14],Witch:[14,14,32],Duelist:[23,23,14],Templar:[23,14,23],Shadow:[14,23,23],Scion:[20,20,20]});
// A playable profile owns both starter equipment and the starting point of the passive tree.
export const campaignCharacter=Object.freeze({
 className:'Ranger',name:'遊俠',starterGems:Object.freeze(['burning-arrow','momentum'])
});
export function newCampaignProgression(){
 return {level:1,characterClass:campaignCharacter.className};
}
export function resolveCharacterClass(progression){
 const requested=progression?.characterClass??progression?.passiveClass;
 return Object.hasOwn(classAttributes,requested)?requested:campaignCharacter.className;
}
// Baseline PoE 1 assumptions; patch-specific rounding still requires verification.
export function levelBaseStats(level){
 if(!Number.isInteger(level)||level<1||level>100)throw new RangeError('Invalid level');
 return {life:38+12*level,mana:34+6*level,accuracy:2*level};
}
const dependencies=modifierSource('attributes',[
 {stat:'maximumLife',kind:'flat',fromStat:'strength',per:2,value:1},
 {stat:'maximumMana',kind:'flat',fromStat:'intelligence',per:2,value:1},
 {stat:'accuracy',kind:'flat',fromStat:'dexterity',value:2},
 {stat:'meleePhysicalIncrease',kind:'flat',fromStat:'strength',per:5,value:.01},
 {stat:'evasion',kind:'increased',fromStat:'dexterity',per:5,value:.01,conditions:{dexterityEvasion:true}},
 {stat:'energyShield',kind:'increased',fromStat:'intelligence',per:10,value:.02}
]);
export class Character {
 constructor(className='Ranger',level=1,modifiers=new ModifierStore()){if(!classAttributes[className])throw new RangeError('Unknown class');this.className=className;this.level=level;this.modifiers=modifiers;}
 snapshot(context={}){
 if(!Number.isInteger(this.level)||this.level<1||this.level>100)throw new RangeError('Invalid level');
 const attributes=['strength','dexterity','intelligence'];
 const classMods=modifierSource('class:'+this.className,attributes.map((stat,i)=>({stat,kind:'flat',value:classAttributes[this.className][i]})));
 const base=levelBaseStats(this.level);
 const ctx={...context,conditions:{...context.conditions,dexterityEvasion:!context.disableDexterityEvasion},
  localSources:[...(context.localSources??[]),classMods,dependencies.filter(m=>!this.modifiers.calculate(0,m.fromStat+'NoInherentBonus',context))]};
 const stats=this.modifiers.resolveStats({strength:0,dexterity:0,intelligence:0,maximumLife:base.life,maximumMana:base.mana,
  accuracy:base.accuracy,meleePhysicalIncrease:0,evasion:15,energyShield:0,armour:0},ctx,
  (value,stat)=>attributes.includes(stat)?Math.floor(value):stat==='meleePhysicalIncrease'?value:Math.round(value));
 const flat=this.modifiers.breakdown('accuracy',{...ctx,resolveStat:key=>stats[key]}).flat;
 return {...stats,baseAccuracy:base.accuracy+flat};
 }
}
