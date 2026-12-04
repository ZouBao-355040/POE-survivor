export const shortcutLabels=Object.freeze({main:'左鍵',q:'Q',w:'W',e:'E',r:'R',t:'T',skill1:'中鍵',skill2:'右鍵'});
export const attackSlots=Object.freeze(Object.keys(shortcutLabels));
export const keyboardAttackSlot=code=>({KeyQ:'q',KeyW:'w',KeyE:'e',KeyR:'r',KeyT:'t',Space:'main'}[code]??null);
export const mouseAttackSlot=button=>['main','skill1','skill2'][button]??null;
export function controlPlacement(slot){
 if(slot==='main')return {x:134,y:115,size:72};
 if(slot==='skill1'||slot==='skill2')return {x:slot==='skill1'?84:134,y:206,size:44};
 const i=['q','w','e','r','t'].indexOf(slot);
 if(i<0)return null;
 const angle=i*Math.PI/6;
 return {x:134-92*Math.sin(angle),y:115-92*Math.cos(angle),size:44};
}
const key='poe-pixel-shortcuts-v1';
export function shortcutStore(storage){
 let ids={};
 try{
  const saved=JSON.parse(storage.getItem(key)??'{}');
  ids=Object.fromEntries(attackSlots.slice(1).filter(slot=>typeof saved?.[slot]==='string').map(slot=>[slot,saved[slot]]));
 }catch{}
 return {
  get(slot){return ids[slot]??null;},
  set(slot,id){
   if(!attackSlots.slice(1).includes(slot))return;
   if(typeof id==='string'&&id)ids[slot]=id;else delete ids[slot];
   try{storage.setItem(key,JSON.stringify(ids));}catch{}
  },
 };
}
export function linkedShortcut(inventory,slot,shortcuts){
 if(slot==='main')return inventory.current();
 const id=shortcuts.get(slot);
 const slotted=id&&Object.values(inventory.board.groups).some(group=>group.some(g=>g?.id===id&&g.kind==='active'));
 return slotted?inventory.linked(id):null;
}
