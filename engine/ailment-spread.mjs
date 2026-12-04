import {distance} from './world.mjs';

// A proliferating debuff is an area on its original carrier. Affected neighbours
// never become emitters; a surviving corpse keeps its original deadline.
export function spreadSources(enemies,fields,time){
 const sources=[];
 for(const e of [...enemies,...(fields??[]).filter(f=>f.ailmentRemains&&f.until>time)]){
  for(const [key,defaultType] of [['ignites','ignite'],['elementalAilments',null]]){
   for(const effect of e[key]??[])if(effect.radius>0&&effect.end>time)
    sources.push({carrier:e.id,x:e.x,y:e.y,type:defaultType??effect.type,effect});
  }
 }
 return sources;
}
export function nearbyAilments(target,sources,time){
 let frozenUntil=target.frozenUntil;
 let ignites=target.ignites??[],elementalAilments=target.elementalAilments??[];
 for(const source of sources){
  const {type,effect}=source;
  if(effect.end<=time||source.carrier===target.id||target.ailmentImmunity?.includes(type)||distance(source,target)>effect.radius)continue;
  if(type==='freeze')frozenUntil=Math.max(frozenUntil??0,effect.end);
  if(type==='ignite')ignites=[...ignites,effect];
  else elementalAilments=[...elementalAilments,effect];
 }
 return {...target,ignites,elementalAilments,frozenUntil};
}
export function ailmentRemains(foe,time){
 const remaining=key=>(foe[key]??[]).filter(e=>e.radius>0&&e.end>time);
 const ignites=remaining('ignites'),elementalAilments=remaining('elementalAilments');
 if(!ignites.length&&!elementalAilments.length)return null;
 return {id:foe.id,x:foe.x,y:foe.y,ailmentRemains:true,ignites,elementalAilments,
  until:Math.max(...[...ignites,...elementalAilments].map(e=>e.end))};
}
export function spreadOnKill(foe,enemies,time,modifiers,random){
 const radius=modifiers.calculate(0,'igniteSpreadOnKill');
 if(!radius)return;
 const strongest=(foe.ignites??[]).filter(e=>e.end>time).sort((a,b)=>b.rate-a.rate)[0];
 if(!strongest)return;
 for(let i=0;i<enemies.length;i++){
  const e=enemies[i],avoid=e.ailmentAvoidance?.ignite??0;
  if(e.life<=0||distance(foe,e)>radius||e.ailmentImmunity?.includes('ignite')||avoid>=1||(avoid>0&&random()<avoid))continue;
  const ignites=(e.ignites??[]).filter(a=>a.end>time);
  enemies[i]={...e,ignites:[...ignites,{...strongest,start:time,radius:0}]};
 }
}
