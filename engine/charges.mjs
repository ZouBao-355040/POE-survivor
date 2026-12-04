export const chargeTypes=['frenzy','endurance','power'];
const defaults={maximum:3,minimum:0,duration:10};
export class Charges {
 constructor(onChange,limits=()=>defaults){
  this.onChange=onChange;this.limits=limits;
  this.state=Object.fromEntries(chargeTypes.map(type=>[type,{count:0,expires:0}]));
 }
 rule(type,overrides){
  if(!chargeTypes.includes(type))throw new RangeError('Unknown charge');
  return {...defaults,...this.limits(type),...overrides};
 }
 update(type,time,limits){
  const {maximum,minimum,retain}=this.rule(type,limits);
  if(!Number.isFinite(time)||!Number.isInteger(maximum)||!Number.isInteger(minimum)||minimum<0||maximum<minimum)throw new RangeError('Invalid charge state');
  const s=this.state[type],expired=!retain&&time>=s.expires;
  return this.setCount(type,Math.min(maximum,Math.max(minimum,expired?minimum:s.count)),time,expired?'expiry':'limit');
 }
 setCount(type,count,time,reason,context){
  const previous=this.state[type].count;this.state[type].count=count;
  if(count!==previous)this.onChange?.({type,count,previous,time,reason,context},Object.fromEntries(chargeTypes.map(t=>[t,this.state[t].count])));
  return count;
 }
 gain(type,time,amount=1,overrides){
  const limits=this.rule(type,overrides),{maximum,duration}=limits;
  if(!Number.isInteger(amount)||amount<0||!Number.isFinite(duration)||duration<0)throw new RangeError('Invalid gain');
  const count=this.update(type,time,limits);
  if(amount>0)this.state[type].expires=time+duration;
  return this.setCount(type,Math.min(maximum,count+amount),time,'gain');
 }
 consume(type,time,amount=1,overrides,context){
  const limits=this.rule(type,overrides);
  if(!Number.isInteger(amount)||amount<0)throw new RangeError('Invalid consumption');
  const count=this.update(type,time,limits);
  if(count-limits.minimum<amount)return false;
  this.setCount(type,count-amount,time,'consume',context);return true;
 }
 snapshot(time,limits={}){return Object.fromEntries(chargeTypes.map(t=>[t,this.update(t,time,limits[t])]));}
}
export function chargeEffects({frenzy=0,endurance=0,power=0}={}){
 return {increasedAttackSpeed:.04*frenzy,increasedCastSpeed:.04*frenzy,moreDamage:1+.04*frenzy,additionalPhysicalReduction:.04*endurance,additionalElementalReduction:.04*endurance,increasedCriticalChance:.5*power};
}
