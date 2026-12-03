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
 meleePhysicalIncrease:Math.floor(strength/5)*.01,evasionIncrease:Math.floor(dexterity/5)*.01,energyShieldIncrease:Math.floor(intelligence/10)*.01};
}
export class Character {
 constructor(className='Ranger',level=1){if(!classAttributes[className])throw new RangeError('Unknown class');this.className=className;this.level=level;this.modifiers=new ModifierStore();}
 snapshot(context={}){
 if(!Number.isInteger(this.level)||this.level<1||this.level>100)throw new RangeError('Invalid level');
 const m=this.modifiers,c=(base,stat)=>m.calculate(base,stat,context);
 const [s,d,i]=classAttributes[this.className];
 const strength=Math.floor(c(s,'strength')),dexterity=Math.floor(c(d,'dexterity')),intelligence=Math.floor(c(i,'intelligence'));
 const base=levelBaseStats(this.level),a=attributeBonuses({strength,dexterity,intelligence});
 const derived=new ModifierStore();
 derived.replace('attributes',[
 {stat:'evasion',kind:'increased',value:a.evasionIncrease},
 {stat:'energyShield',kind:'increased',value:a.energyShieldIncrease}
 ]);
 const defence=(base,stat)=>{const b=m.breakdown(stat,context),a=derived.breakdown(stat);return b.override??Math.floor(Math.max(0,(base+b.flat)*(1+b.increased+a.increased)*b.multipliers.reduce((x,y)=>x*y,1)));};
 return {strength,dexterity,intelligence,maximumLife:Math.floor(c(base.life+a.life,'maximumLife')),maximumMana:Math.floor(c(base.mana+a.mana,'maximumMana')),accuracy:Math.floor(c(base.accuracy+a.accuracy,'accuracy')),meleePhysicalIncrease:a.meleePhysicalIncrease,evasion:defence(15,'evasion'),energyShield:defence(0,'energyShield'),armour:Math.floor(c(0,'armour'))};
 }
}
