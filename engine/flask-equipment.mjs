export const flaskSlotIds=Object.freeze(['flask1','flask2','flask3','flask4','flask5']);
const rows=[
 ['FlaskLife1','小型生命藥劑','life',1,1,21,7,3,70],['FlaskLife2','中型生命藥劑','life',3,3,28,8,3.5,150],
 ['FlaskLife3','大型生命藥劑','life',6,6,30,9,3.5,250],['FlaskLife4','巨型生命藥劑','life',12,12,32,10,3.5,360],
 ['FlaskMana1','小型魔力藥劑','mana',1,1,24,6,3,50],['FlaskMana2','中型魔力藥劑','mana',3,3,30,7,3.5,70],
 ['FlaskMana3','大型魔力藥劑','mana',6,6,35,8,4,90],['FlaskMana4','巨型魔力藥劑','mana',12,12,36,9,4,120],
 ['FlaskHybrid1','小型複合藥劑','hybrid',1,10,40,20,5,100,70],
 ['FlaskUtility6','水銀藥劑','utility',4,4,60,30,6,0]
];
export const flaskEquipment=Object.freeze(rows.map(([id,name,resource,level,dropLevel,capacity,cost,duration,amount,second])=>({
 id,name,slot:'flask',family:'Flask',requirements:{level,strength:0,dexterity:0,intelligence:0},dropLevel,
 capacity,cost,duration,resource,
 recovery:resource==='hybrid'?{life:amount,mana:second}:resource==='utility'?{}:{[resource]:amount},
 move:resource==='utility'?.4:0
})));
export const flaskById=new Map(flaskEquipment.map(x=>[x.id,x]));
export const flaskBlueprint=id=>{
 const base=flaskById.get(id);
 return base?{baseId:id,slot:'flask',name:base.name,value:0,rarity:'普通',itemLevel:base.dropLevel,socketGroups:[]}:null;
};
export const flaskLoadoutFrom=town=>Object.fromEntries(flaskSlotIds.flatMap(key=>{
 const id=town.gear.find(g=>g.id===town.equipped[key])?.baseId;
 return flaskById.has(id)?[[key,id]]:[];
}));
