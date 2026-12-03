// Synchronous simulation order. A rule receives the immutable event and a transient
// combat context. Only events, never object references to mutable actors, enter the log.
export class CombatEvents {
 #time=0; #paused=false; #sequence=0; #last=new Map(); #listeners=new Map();
 #stack=[]; #active=new Set(); #frame=[];
 get time(){return this.#time;}
 get frame(){return [...this.#frame];}
 pause(value=true){this.#paused=Boolean(value);}
 advance(seconds){
  if(!Number.isFinite(seconds)||seconds<0)throw new RangeError('Invalid time');
  this.#frame=[];
  if(!this.#paused)this.#time+=seconds;
 }
 emit(type,actor,payload={},context){
  if(this.#paused)throw new Error('Simulation paused');
  if(this.#stack.length>=32)throw new RangeError('Combat event depth exceeded');
  const parent=this.#stack.at(-1),id=++this.#sequence;
  const event=Object.freeze({source:actor,target:null,owner:actor,skill:null,damage:0,...payload,
   tags:Object.freeze([...(payload.tags??[])]),type,actor,id,time:this.#time,
   parentId:payload.parentId??parent?.id??null,rootId:payload.rootId??parent?.rootId??id});
  if(!this.#last.has(actor))this.#last.set(actor,new Map());
  this.#last.get(actor).set(type,this.#time);
  this.#frame.push(event);this.#stack.push(event);
  try{
   const listeners=this.#listeners.get(type);
   for(const rule of [...(listeners??[])]){
    if(!listeners.has(rule)||this.#active.has(rule)||this.#time<rule.readyAt)continue;
    this.#active.add(rule);rule.readyAt=this.#time+rule.cooldown;
    try{rule.fn(event,context);}finally{this.#active.delete(rule);}
   }
  }finally{this.#stack.pop();}
  return event;
 }
 on(type,fn,{source=null,cooldown=0}={}){
  if(typeof fn!=='function'||!Number.isFinite(cooldown)||cooldown<0)throw new TypeError('Invalid combat rule');
  if(!this.#listeners.has(type))this.#listeners.set(type,new Set());
  const set=this.#listeners.get(type),rule={fn,source,cooldown,readyAt:-Infinity};
  set.add(rule);return ()=>set.delete(rule);
 }
 removeSource(source){
  for(const rules of this.#listeners.values())for(const rule of rules)if(rule.source===source)rules.delete(rule);
 }
 recently(actor,type,seconds=4){const t=this.#last.get(actor)?.get(type);return t!==undefined&&this.#time-t<seconds;}
 conditions(actor,state){
 const ratio=state.maximumLife>0?state.life/state.maximumLife:0;
 return {fullLife:ratio>=(state.rules?.fullLifeThreshold??1),lowLife:ratio<=(state.rules?.lowLifeThreshold??.5),moving:!!state.moving,stationary:!state.moving,hitRecently:(this.recently(actor,'hit')||this.recently(actor,'onHit')),killedRecently:(this.recently(actor,'kill')||this.recently(actor,'onKill')),critRecently:(this.recently(actor,'criticalHit')||this.recently(actor,'onCrit')),beenHitRecently:(this.recently(actor,'receivedHit')||this.recently(actor,'onDamageTaken'))};
 }
}
