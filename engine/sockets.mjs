export const bowLayout={weapon:6,body:6,helmet:4,gloves:4,boots:4};
export const supportedSocketSlots={...bowLayout,offhand:3,ring:1,ringRight:1};
export class SocketBoard{
 constructor(layout=bowLayout){this.groups={};this.socketSpecs={};this.setLayout(layout);}
 setLayout(layout){
  const next={},specs={};
  for(const [slot,entry] of Object.entries(layout)){
   const groups=Number.isInteger(entry)?(entry?[entry]:[]):[...entry.groups];
   const itemId=Number.isInteger(entry)?null:entry.itemId;
   if(groups.some(n=>!Number.isSafeInteger(n)||n<1))throw new RangeError('Invalid socket groups');
   const ids=groups.flatMap((n,i)=>Array(n).fill(i));
   const reuse=this.socketSpecs[slot]?.itemId===itemId;
   next[slot]=Array.from({length:ids.length},(_,i)=>reuse?this.groups[slot]?.[i]??null:null);
   specs[slot]={itemId,ids};
  }
  this.groups=next;this.socketSpecs=specs;
 }
 check(group,index){if(!this.groups[group]||!Number.isInteger(index)||index<0||index>=this.groups[group].length)throw new RangeError('Invalid socket');}
 insert(group,index,gem){this.check(group,index);if(!gem?.instanceId||!['active','support'].includes(gem.kind))throw new Error('Invalid gem');for(const slots of Object.values(this.groups))if(slots.some(g=>g?.instanceId===gem.instanceId))throw new Error('Gem already socketed');const old=this.groups[group][index];this.groups[group][index]=gem;return old;}
 remove(group,index){this.check(group,index);const old=this.groups[group][index];this.groups[group][index]=null;return old;}
 move(from,i,to,j){this.check(from,i);this.check(to,j);const a=this.groups[from][i];this.groups[from][i]=this.groups[to][j];this.groups[to][j]=a;}
 connected(slot,first,second){
  const ids=this.socketSpecs[slot]?.ids;
  return ids?.[first]!==undefined&&ids[first]===ids[second];
 }
 linked(instanceId){
  for(const [slot,slots] of Object.entries(this.groups)){
   const i=slots.findIndex(g=>g?.instanceId===instanceId&&g.kind==='active');
   if(i>=0)return {active:slots[i],supports:slots.filter((g,j)=>g?.kind==='support'&&this.connected(slot,i,j))};
  }
  throw new Error('Active gem not socketed');
 }
}
