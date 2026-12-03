import {hasRoomForLooseGem} from './field-loot.mjs';
// A backpack session starts in inspect mode. Socket changes are opt-in.
export function gemEditSession(){
 let enabled=false,held=null;
 return {
  get enabled(){return enabled;},
  get held(){return held;},
  setEnabled(next){enabled=next===true;held=null;},
  pick(id){if(!enabled)return false;held=held===id?null:id;return true;},
  clear(){held=null;},
  place(inventory,slot,index){
   if(!enabled||held===null)return null;
   const id=held;inventory.equip(id,slot,index);held=null;return id;
  },
  remove(inventory,id,town){
   if(!enabled||town&&!hasRoomForLooseGem(town,inventory,inventory.owned.get(id)))return false;
   for(const [slot,gems] of Object.entries(inventory.board.groups)){
    const index=gems.findIndex(g=>g?.id===id);
    if(index>=0){inventory.unequip(slot,index);if(held===id)held=null;return true;}
   }
   return false;
  },
 };
}
