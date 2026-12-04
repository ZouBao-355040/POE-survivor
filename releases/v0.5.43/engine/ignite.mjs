import {eligibleDamageTypes} from './ailment-trigger.mjs';
export function igniteContext(context={},source){
 const tags=(context.tags??[]).filter(t=>!['hit','projectile','attack','spell'].includes(t));
 if(source==='attack'||source==='spell')tags.push(source);
 return {...context,tags};
}
export function igniteFromPackets(packets,modifiers,context={},critical=false,multiplierOverride){
 const isMinion=context.tags?.includes('minion');
 let rate=0;
 const types=eligibleDamageTypes('ignite',modifiers,context);
 for(const p of packets.filter(p=>types.includes(p.type))){
 const keys=[...new Set(['damage','damageOverTime','elementalDamage','burningDamage','igniteDamage',...p.history.map(t=>t+'Damage')])];
 const b=modifiers.breakdown(keys,context);
 const d=modifiers.breakdown(isMinion?['dotMultiplier']:['dotMultiplier','fireDotMultiplier'],context);
 rate+=p.amount*.9*Math.max(0,1+b.increased)*b.multipliers.reduce((x,y)=>x*y,1)*Math.max(0,multiplierOverride??(1+d.flat+(critical?.5:0)));
 }
 const duration=isMinion?1:Math.max(0,modifiers.calculate(1,'igniteDuration',context));
 const faster=isMinion?1:Math.max(.01,1+modifiers.calculate(0,'igniteFaster',context));
 return {rate:rate*faster,duration:4*duration/faster};
}
export function igniteIntervals(instances,start,end){
 const cuts=[start,end,...instances.flatMap(i=>[i.start,i.end]).filter(t=>t>start&&t<end)].sort((a,b)=>a-b);
 return cuts.slice(1).map((to,i)=>{
  const from=cuts[i];
  const strongest=instances.filter(x=>x.start<=from&&x.end>from).reduce((best,x)=>!best||x.rate>best.rate?x:best,null);
  return {start:from,end:to,rate:strongest?.rate??0,...(strongest?.origin?{origin:strongest.origin}:{})};
 });
}
