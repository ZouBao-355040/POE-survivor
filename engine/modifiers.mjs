import {damageTypes,scale} from './core.mjs';

const kinds=new Set(['flat','increased','reduced','more','less','override','cap','floor','prohibit','conversion','gainAsExtra']);
const freezeList=items=>Object.freeze([...(items??[])]);
export function modifierSource(source,modifiers){
 if(!source||!Array.isArray(modifiers))throw new TypeError('Invalid modifier source');
 return Object.freeze(modifiers.map((m,index)=>{
  if(!m.stat||!kinds.has(m.kind)||!Number.isFinite(m.value))throw new TypeError('Invalid modifier '+source+' #'+index);
  if((m.kind==='more'&&m.value< -1)||(m.kind==='less'&&(m.value<0||m.value>1)))throw new RangeError('Invalid multiplier');
  if(m.per!==undefined&&(!m.fromStat||!Number.isFinite(m.per)||m.per<=0))throw new RangeError('Invalid stat interval');
  if(m.stat==='damageTakenAs'){
   if(m.kind!=='conversion'||!damageTypes.includes(m.from)||!damageTypes.includes(m.to)||m.from===m.to||m.value<0)throw new RangeError('Invalid incoming damage shift');
  }else if(m.kind==='conversion'||m.kind==='gainAsExtra'){
   if(m.stat!=='damageConversion'||m.value<0||!damageTypes.includes(m.from)||!damageTypes.includes(m.to)||
    damageTypes.indexOf(m.from)>=damageTypes.indexOf(m.to))throw new RangeError('Invalid damage conversion');
  }
  if(m.priority!==undefined&&!Number.isFinite(m.priority))throw new RangeError('Invalid modifier priority');
  return Object.freeze({...m,id:m.id??source+'#'+index,source,tags:freezeList(m.tags),anyTags:freezeList(m.anyTags),
   excludeTags:freezeList(m.excludeTags),conditions:Object.freeze({...m.conditions})});
 }));
}

// Percentages are fractions. Local sources belong to a single skill or snapshot.
export class ModifierStore {
 #sources=new Map();
 #values={};
 replace(source,modifiers){this.#sources.set(source,modifierSource(source,modifiers));}
 remove(source){this.#sources.delete(source);}
 bindValues(values){this.#values={...values};}
 matching(stats,context={}){
  const keys=new Set(Array.isArray(stats)?stats:[stats]),tags=new Set(context.tags??[]);
  const records=[...this.#sources.values(),...(context.localSources??[])].flat();
  return records.filter(m=>keys.has(m.stat)&&!context.excludedSources?.has(m.source)&&(!context.sourceId||context.sourceId===m.source)&&(!m.scope||m.scope===context.scope)&&
   m.tags.every(t=>tags.has(t))&&(!m.anyTags.length||m.anyTags.some(t=>tags.has(t)))&&
   !m.excludeTags.some(t=>tags.has(t))&&Object.entries(m.conditions).every(([k,v])=>context.conditions?.[k]===v));
 }
 breakdown(stats,context={}){
  const mods=this.matching(stats,context).map(m=>{
   if(!m.fromStat)return m;
   const upstream=context.resolveStat?context.resolveStat(m.fromStat):this.#values[m.fromStat];
   if(!Number.isFinite(upstream))throw new Error('Unresolved stat '+m.fromStat+' in '+m.id);
   return {...m,value:m.value*(m.per?Math.floor(upstream/m.per):upstream)};
  });
  const sum=kind=>mods.filter(m=>m.kind===kind).reduce((n,m)=>n+m.value,0);
  const overrides=mods.filter(m=>m.kind==='override');
  const priority=Math.max(-Infinity,...overrides.map(m=>m.priority??0));
  const top=overrides.filter(m=>(m.priority??0)===priority);
  if(new Set(top.map(m=>m.value)).size>1)throw new Error('Conflicting overrides require explicit priority');
  const floor=Math.max(0,...mods.filter(m=>m.kind==='floor').map(m=>m.value));
  const cap=Math.min(Infinity,...mods.filter(m=>m.kind==='cap').map(m=>m.value));
  if(floor>cap)throw new Error('Conflicting stat bounds');
  return {flat:sum('flat'),increased:sum('increased')-sum('reduced'),
   multipliers:mods.filter(m=>m.kind==='more'||m.kind==='less').map(m=>m.kind==='more'?1+m.value:1-m.value),
   override:top[0]?.value,prohibited:mods.some(m=>m.kind==='prohibit'&&m.value!==0),floor,cap,mods};
 }
 calculate(base,stats,context={}){
  const b=this.breakdown(stats,context);
  return b.prohibited?0:Math.min(b.cap,Math.max(b.floor,b.override??scale(base,b.flat,b.increased,b.multipliers)));
 }
 // Added base damage already entered packets through prepareBaseDamage.
 scaleDamageRate(stats,context={}){
  const b=this.breakdown(stats,context);
  if(b.override!==undefined)throw new Error('Damage override requires explicit calculation rule');
  return b.prohibited?0:Math.min(b.cap,Math.max(b.floor,scale(1,0,b.increased,b.multipliers)));
 }
 resolveStats(bases,context={},round=Math.round){
  const values={},visiting=new Set();
  const resolveStat=stat=>{
   if(Object.hasOwn(values,stat))return values[stat];
   if(!Object.hasOwn(bases,stat))throw new Error('Unresolved stat '+stat);
   if(visiting.has(stat))throw new Error('Cyclic stat dependency: '+[...visiting,stat].join(' -> '));
   visiting.add(stat);
   values[stat]=round(this.calculate(bases[stat],stat,{...context,resolveStat}),stat);
   visiting.delete(stat);return values[stat];
  };
  for(const stat of Object.keys(bases))resolveStat(stat);
  return values;
 }
 damageTakenAs(context={}){
  return this.matching('damageTakenAs',context).map(m=>({from:m.from,to:m.to,fraction:m.value}));
 }
 damageConversions(context={}){
  return this.matching('damageConversion',context).map(m=>({from:m.from,to:m.to,fraction:m.value,
   kind:m.kind==='gainAsExtra'?'extra':'convert',priority:m.skillConversion?'skill':'other'}));
 }
}
