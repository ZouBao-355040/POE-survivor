import {itemBase} from './engine/equipment-bases.mjs';

const families={
 Bow:['bow','弓'], Wand:['wand','法杖'], Claw:['claw','爪'],
 'One Hand Sword':['sword','單手劍'], 'Thrusting One Hand Sword':['rapier','刺劍'],
 'Two Hand Sword':['greatsword','雙手劍'], 'One Hand Axe':['axe','單手斧'],
 'Two Hand Axe':['greataxe','雙手斧'], Dagger:['dagger','匕首'],
 'One Hand Mace':['mace','單手錘'], 'Two Hand Mace':['maul','雙手錘'],
 Sceptre:['sceptre','權杖'], Staff:['staff','長杖'], Quiver:['quiver','箭袋'],
};
const armour={
 body:['胸甲','皮甲','法袍'], helmet:['頭盔','皮帽','頭環'],
 gloves:['護手','皮手套','布手套'], boots:['戰靴','皮靴','布鞋'], shield:['盾牌','輕盾','法盾'],
};
const other={weapon:['bow','武器'],offhand:['shield-steel','副手'],amulet:['amulet','項鍊'],
 ring:['ring','戒指'],belt:['belt','腰帶'],flask:['flask-life','藥劑'],gem:['gem','技能寶石'],
 currency:['currency','通貨'],unknown:['unknown','物品']};
const flask={life:['flask-life','生命藥劑'],mana:['flask-mana','魔力藥劑'],
 hybrid:['flask-hybrid','複合藥劑'],utility:['flask-utility','功能藥劑']};
const visual=([id,label])=>({id,label});
const normalize=slot=>String(slot??'').replace(/^(ring|flask).*/,'$1');

export function itemSlotVisual(slot){
 const key=normalize(slot);
 return visual(other[key]??(armour[key]?[key+'-steel',armour[key][0]]:other.unknown));
}

export function itemVisual(item){
 if(typeof item==='string')return itemSlotVisual(item);
 const base=itemBase(item), key=normalize(base?.slot??item?.slot??item?.kind);
 const family=base?.family??item?.family;
 if(families[family])return visual(families[family]);
 if(key==='flask')return visual(flask[base?.resource??item?.resource]??other.flask);
 const shape=key==='offhand'?'shield':key;
 if(armour[shape]){
  const d=base?.defence??item?.defenceStats??{};
  const str=Boolean(d.ArmourBaseMin??d.armour), dex=Boolean(d.EvasionBaseMin??d.evasion), int=Boolean(d.EnergyShieldBaseMin??d.energyShield);
  const material=str?(dex?'scale':int?'chain':'steel'):dex?(int?'padded':'leather'):int?'cloth':'steel';
  return visual([shape+'-'+material,armour[shape][material==='cloth'?2:material==='leather'?1:0]]);
 }
 return itemSlotVisual(key);
}

// PNG paths are relative to the versioned runtime, not the page URL.
export function itemPngUrl(item){
 const {id}=itemVisual(item);
 return new URL('./assets/items/'+id+'.png',import.meta.url).href;
}
