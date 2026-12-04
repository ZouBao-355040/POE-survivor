// Preliminary reservation accounting; exact per-skill rounding requires parity checks.
export function reservationCost(maximum,{fraction=0,flat=0,efficiency=0,multiplier=1}={}){
 if(![maximum,fraction,flat,efficiency,multiplier].every(Number.isFinite)||maximum<0||fraction<0||flat<0||efficiency<=-1||multiplier<0)throw new RangeError('Invalid reservation');
 return Math.ceil((maximum*fraction+flat)*multiplier/(1+efficiency));
}
export function reserve(state,entries){
 const reserved={life:0,mana:0};
 for(const e of entries){if(!['life','mana'].includes(e.resource))throw new Error('Invalid resource');const resource=e.resource==='mana'&&state.rules?.bloodMagic?'life':e.resource;const max=state[resource==='life'?'maximumLife':'maximumMana'];reserved[resource]+=reservationCost(max,e);}
 if(reserved.life>=state.maximumLife||reserved.mana>state.maximumMana)return {accepted:false,state};
 return {accepted:true,state:{...state,reservedLife:reserved.life,reservedMana:reserved.mana,life:Math.min(state.life,state.maximumLife-reserved.life),mana:Math.min(state.mana,state.maximumMana-reserved.mana)}};
}
export function resolveReservationSources(state,modifiers,auras=state.activeAuras??[]){
 const entries=[];
 for(const resource of ['mana','life']){
  const target=resource==='mana'&&state.rules?.bloodMagic?'life':resource;
  const efficiency=modifiers.calculate(0,['reservationEfficiency',target+'ReservationEfficiency']);
  const fractionKey=resource+'ReservationFraction',flatKey=resource+'ReservationFlat';
  const sources=new Set(modifiers.matching([fractionKey,flatKey]).map(m=>m.source));
  for(const sourceId of sources){
   const fraction=modifiers.calculate(0,fractionKey,{sourceId}),flat=modifiers.calculate(0,flatKey,{sourceId});
   if(fraction||flat)entries.push({resource,efficiency,fraction,flat});
  }
 }
 for(const aura of auras){
  const target=state.rules?.bloodMagic?'life':'mana';
  entries.push({resource:'mana',fraction:aura.reservation,efficiency:modifiers.calculate(0,['reservationEfficiency',target+'ReservationEfficiency'])});
 }
 if(!entries.length&&!state.sourcedReservation)return {accepted:true,state};
 const result=reserve(state,entries);
 if(!result.accepted)return result;
 return {accepted:true,state:{...result.state,sourcedReservation:entries.length>0}};
}
export function applyReservationSources(state,modifiers){
 const result=resolveReservationSources(state,modifiers);
 if(result.accepted)return result.state;
 const reservedLife=Math.min(state.reservedLife??0,Math.max(0,state.maximumLife-1));
 const reservedMana=Math.min(state.reservedMana??0,state.maximumMana);
 return {...state,reservedLife,reservedMana,life:Math.min(state.life,state.maximumLife-reservedLife),mana:Math.min(state.mana,state.maximumMana-reservedMana)};
}
