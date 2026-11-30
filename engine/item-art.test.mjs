import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {itemSlotVisual,itemVisual} from '../item-art.mjs';
import {equipmentBases} from './equipment-bases.mjs';
const atlas=readFileSync(new URL('../assets/item-atlas.svg',import.meta.url),'utf8');
const ids=[...atlas.matchAll(/<symbol id="([^"]+)"/g)].map(match=>match[1]);

test('all act one equipment and empty slots have an icon in the atlas',()=>{
 assert.equal(new Set(ids).size,ids.length);
 for(const base of equipmentBases.values()){
  const item=itemVisual({baseId:base.id});
  assert.ok(ids.includes(item.id),base.id);
  assert.notEqual(item.id,'unknown',base.id);
  assert.match(item.label,/[\u4e00-\u9fff]/);
 }
 for(const slot of ['weapon','offhand','body','helmet','gloves','boots','amulet','ring','ringRight','belt','flask1','flask5','gem','currency']){
  const item=itemSlotVisual(slot);
  assert.ok(ids.includes(item.id),slot);
  assert.notEqual(item.id,'unknown',slot);
 }
 assert.equal(itemVisual(null).id,'unknown');
 assert.equal(itemVisual({slot:'weapon'}).id,'bow');
});

test('different weapon families, materials, offhands and flasks have distinct art',()=>{
 const get=id=>itemVisual({baseId:id}).id;
 const canonicalWeapons=new Map();
 for(const base of equipmentBases.values()){
  if(base.slot==='weapon')canonicalWeapons.set(base.family,get(base.id));
 }
 assert.equal(new Set(canonicalWeapons.values()).size,canonicalWeapons.size);
 for(const type of ['Body','Helmet','Gloves','Boots','Shield']){
  const ids=['Str','Dex','Int','StrDex','StrInt','DexInt'].filter(a=>equipmentBases.has(type+a+'1')).map(a=>get(type+a+'1'));
  assert.equal(new Set(ids).size,ids.length,type);
 }
 assert.notEqual(get('QuiverNew1'),get('ShieldStr1'));
 assert.equal(new Set(['Life1','Mana1','Hybrid1','Utility6'].map(id=>get('Flask'+id))).size,4);
});
