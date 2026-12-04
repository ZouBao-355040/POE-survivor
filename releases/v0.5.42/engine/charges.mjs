export const chargeTypes=['frenzy','endurance','power'];
export class Charges {
 constructor(onChange){this.onChange=onChange;this.state=Object.fromEntries(chargeTypes.map(t=>[t,{count:0,expires:0}]));}
 update(type,time,{maximum=3,minimum=0}={}){
 if(!chargeTypes.includes(type)||!Number.isFinite(time)||!Number.isInteger(maximum)||!Number.isInteger(minimum)||minimum<0||maximum<minimum)throw new RangeError('Invalid charge state');
 const s=this.state[type],count=Math.min(maximum,Math.max(minimum,time>=s.expires?minimum:s.count));
 return this.setCount(type,count,time);
 }
 setCount(type,count,time){
  const previous=this.state[type].count;
  this.state[type].count=count;
  if(count!==previous)this.onChange?.({type,count,previous,time},Object.fromEntries(chargeTypes.map(t=>[t,this.state[t].count])));
  return count;
 }
 gain(type,time,amount=1,{maximum=3,minimum=0,duration=10}={}){
 if(!Number.isInteger(amount)||amount<0||!Number.isFinite(duration)||duration<0)throw new RangeError('Invalid gain');
 const count=this.update(type,time,{maximum,minimum});const s=this.state[type];if(amount>0)s.expires=time+duration;return this.setCount(type,Math.min(maximum,count+amount),time);
 }
 consume(type,time,amount=1,limits={}){
 if(!Number.isInteger(amount)||amount<0)throw new RangeError('Invalid consumption');
 const count=this.update(type,time,limits);if(count-(limits.minimum??0)<amount)return false;this.setCount(type,count-amount,time);return true;
 }
 snapshot(time,limits={}){return Object.fromEntries(chargeTypes.map(t=>[t,this.update(t,time,limits[t])]));}
}
export function chargeEffects({frenzy=0,endurance=0,power=0}={}){
 return {increasedAttackSpeed:.04*frenzy,increasedCastSpeed:.04*frenzy,moreDamage:1+.04*frenzy,additionalPhysicalReduction:.04*endurance,additionalElementalReduction:.04*endurance,increasedCriticalChance:.5*power};
}
