import {scale} from './core.mjs';
import {ModifierStore} from './modifiers.mjs';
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
export function attributeBonuses({strength,dexterity,intelligence}){
 return {life:Math.floor(strength/2),mana:Math.floor(intelligence/2),accuracy:2*dexterity,
 meleePhysicalIncrease:Math.floor(strength/5)*.01,evasionIncrease:Math.floor(dexterity/5)*.01,energyShieldIncrease:Math.floor(intelligence/10)*.02};
}
export class Character {
 constructor(className='Ranger',level=1,modifiers=new ModifierStore()){if(!classAttributes[className])throw new RangeError('Unknown class');this.className=className;this.level=level;this.modifiers=modifiers;}
 snapshot(context={}){
 if(!Number.isInteger(this.level)||this.level<1||this.level>100)throw new RangeError('Invalid level');
 const m=this.modifiers,c=(base,stat)=>m.calculate(base,stat,context);
 const [s,d,i]=classAttributes[this.className];
 const strength=Math.floor(c(s,'strength')),dexterity=Math.floor(c(d,'dexterity')),intelligence=Math.floor(c(i,'intelligence'));
 const base=levelBaseStats(this.level),a=attributeBonuses({strength,dexterity,intelligence});
 const stat=(base,name,attributeIncrease=0)=>{
  const b=m.breakdown(name,context);
  return b.override??Math.round(scale(base,b.flat,b.increased+attributeIncrease,b.multipliers));
 };
 const baseAccuracy=base.accuracy+a.accuracy+m.breakdown('accuracy',context).flat;
 return {strength,dexterity,intelligence,maximumLife:stat(base.life+a.life,'maximumLife'),
  maximumMana:stat(base.mana+a.mana,'maximumMana'),baseAccuracy,accuracy:stat(base.accuracy+a.accuracy,'accuracy'),
  meleePhysicalIncrease:a.meleePhysicalIncrease,evasion:stat(15,'evasion',context.disableDexterityEvasion?0:a.evasionIncrease),
  energyShield:stat(0,'energyShield',a.energyShieldIncrease),armour:stat(0,'armour')};
 }
}
