import {BuffPool} from './buffs.mjs';
import {resolveReservationSources} from './reservation.mjs';
import {paySkillCost} from './resources.mjs';
import {skillCosts} from './skill-cost.mjs';
import {distance} from './world.mjs';

export function warcryPower(player,enemies,radius=6){
 return enemies.filter(e=>e.life>0&&distance(player,e)<=radius).reduce((sum,e)=>
  sum+(e.boss||e.rarity==='unique'?20:e.rarity==='rare'?10:e.rarity==='magic'?2:1),0);
}
export function toggleAura(player,skill,modifiers){
 const existing=player.activeAuras??[],others=existing.filter(a=>a.id!==skill.id);
 const activeAuras=others.length<existing.length?others:[...existing,{id:skill.id,...skill.aura}];
 const result=resolveReservationSources(player,modifiers,activeAuras);
 return result.accepted?{...result.state,activeAuras}:null;
}
export function syncInfluences(player,enemy,time,modifiers){
 if(!player.activeAuras?.length&&!enemy.statusEffects?.some(e=>e.source.startsWith('aura:')||e.id.startsWith('mark:')))return enemy;
 const pool=new BuffPool(enemy.statusEffects);
 for(const e of pool.snapshot(time)){
  if(e.source.startsWith('aura:')||(e.id.startsWith('mark:')&&e.source==='caster:'+(player.id??'player')&&enemy.id!==player.markTarget))pool.remove(e.id,e.source);
 }
 for(const aura of player.activeAuras??[]){
  if(distance(player,enemy)>modifiers.calculate(aura.radius,'auraRadius'))continue;
  const value=modifiers.calculate(aura.value,'auraEffect');
  pool.apply({source:'aura:'+aura.id,id:aura.id,modifiers:[{stat:aura.stat,kind:'increased',value}]},time);
 }
 return {...enemy,statusEffects:pool.snapshot(time)};
}
function curseTarget(foe,skill,owner,time,modifiers){
 const spec=skill.curse,pool=new BuffPool(foe.statusEffects);
 const cap=Math.floor(modifiers.calculate(1,'curseLimit'));
 if(!cap)return null;
 const id=spec.type+':'+skill.id;
 pool.removeGroup(id);
 const curses=pool.snapshot(time).filter(e=>e.id.startsWith('hex:')||e.id.startsWith('mark:'));
 for(const old of curses.slice(0,Math.max(0,1+curses.length-cap)))pool.remove(old.id,old.source);
 const value=modifiers.calculate(spec.value,['curseEffect',spec.type+'Effect']);
 const effects=[{stat:spec.stat,kind:spec.kind,value}];
 const hinder=modifiers.calculate(0,'hinderOnCurse');
 if(hinder)effects.push({stat:'curseHinder',kind:'flat',value:hinder});
 pool.apply({id,source:'caster:'+owner,duration:spec.duration,modifiers:effects},time);
 return {...foe,statusEffects:pool.snapshot(time)};
}
export function useUtility(player,target,enemies,skill,time,modifiers){
 if(skill.aura)return toggleAura(player,skill,modifiers);
 const payment=paySkillCost(player,skillCosts(skill,1,modifiers,{tags:skill.tags}));
 if(!payment.paid)return null;
 if(skill.warcry==='exert')return {...payment.state,exertions:Math.min(3,Math.floor(warcryPower(player,enemies)/5))};
 const index=enemies.findIndex(e=>e.id===target.id&&e.life>0);
 if(index<0)return null;
 const victim=curseTarget(enemies[index],skill,player.id??'player',time,modifiers);
 if(!victim)return null;
 enemies[index]=victim;
 if(skill.curse.type!=='mark')return payment.state;
 const next={...payment.state,markTarget:target.id};
 for(let i=0;i<enemies.length;i++)if(i!==index)enemies[i]=syncInfluences(next,enemies[i],time,modifiers);
 return next;
}
