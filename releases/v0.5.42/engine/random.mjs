// Mulberry32 matches the sequence already used by saved vendor inventories.
const algorithm='mulberry32-v1';
const step=0x6d2b79f5;
const uint32=value=>Number.isInteger(value)&&value>=0&&value<=0xffffffff;

function sample(state){
 let value=Math.imul(state^(state>>>15),1|state);
 value^=value+Math.imul(value^(value>>>7),61|value);
 return ((value^(value>>>14))>>>0)/2**32;
}
export function seededRandom(seed){
 let state=seed>>>0;
 return ()=>{state=(state+step)>>>0;return sample(state);};
}

const streams=Object.freeze({combat:0x9e3779b9,area:0x85ebca6b,loot:0xc2b2ae35,craft:0x27d4eb2f,vendor:0x165667b1});
export function gameRandom(seed,saved){
 if(!uint32(seed))throw new RangeError('Invalid run seed');
 const states={};
 if(saved && (saved.algorithm!==algorithm||saved.seed!==seed||!saved.states||
    Object.keys(saved.states).length!==Object.keys(streams).length))throw new RangeError('Invalid random state');
 const run={};
 for(const [name,salt] of Object.entries(streams)){
  const state=saved?saved.states[name]:(seed^salt)>>>0;
  if(!uint32(state))throw new RangeError('Invalid '+name+' random state');
  states[name]=state;
  run[name]=()=>{states[name]=(states[name]+step)>>>0;return sample(states[name]);};
 }
 return Object.freeze({...run,snapshot:()=>({algorithm,seed,states:{...states}})});
}

// Standalone engine clients can omit a roller. Playable runs always own their streams.
export const defaultRandom=seededRandom(0);
