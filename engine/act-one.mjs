import {prisonTrial} from './ascendancy-trial.mjs';
// Main-route zone names from PoE 1; enemy numbers and waves are Survivor balance.
const fire=(damage,radius,windup=.9)=>({damage,radius,windup});
export const actOne=Object.freeze([
 {id:'coast',requireBoss:false,areaLevel:2,waypoint:true,name:'暮光海灘',duration:120,packs:10,packSize:6,maxActive:12,refillAt:6,theme:'coast',
  boss:{name:'怒炎之使',health:700,range:6.8,rate:.48,fireCast:fire(16,2.1)}},
 {id:'mud-flats',requireBoss:false,areaLevel:4,waypoint:false,name:'炙熱鹽沼',duration:105,packs:11,packSize:6,maxActive:15,refillAt:7,theme:'mud',glyphs:true,
  boss:{name:'腐生恐喙',health:950,speed:2.3,physical:17,rate:.64}},
 {id:'passage',requireBoss:false,areaLevel:5,waypoint:true,name:'海潮地穴',duration:100,packs:11,packSize:6,maxActive:16,refillAt:7,theme:'cave',
  boss:{name:'海蟲之母',health:1450,range:5.8,rate:.44,fireCast:fire(15,1.8)}},
 {id:'ledge',requireBoss:false,areaLevel:6,waypoint:true,name:'沉寂海崖',duration:90,packs:10,packSize:7,maxActive:17,refillAt:8,theme:'ridge',
  boss:{name:'偽神庫度古',health:1900,range:7.2,rate:.44,fireCast:fire(18,2.2)}},
 {id:'climb',requireBoss:false,areaLevel:7,waypoint:true,name:'碎岩山坡',duration:90,packs:11,packSize:7,maxActive:18,refillAt:8,theme:'ridge',
  boss:{name:'遺世鐵鋒',health:2400,speed:2.4,physical:20,rate:.7}},
 {id:'lower-prison',areaLevel:8,waypoint:true,name:'禁靈之獄下層',duration:85,packs:11,packSize:7,maxActive:18,refillAt:8,theme:'prison'},
 {id:'upper-prison',areaLevel:9,waypoint:false,name:'禁靈之獄上層',duration:105,packs:12,packSize:7,maxActive:18,refillAt:8,theme:'prison',
  boss:{name:'典獄長布魯特斯',health:3200,speed:2.15,physical:23,rate:.64}},
 {id:'prisoners-gate',requireBoss:false,areaLevel:10,waypoint:true,name:'監獄大門',duration:95,packs:12,packSize:7,maxActive:19,refillAt:9,theme:'ridge',
  boss:{name:'暴炎獸',health:4100,range:6.5,rate:.52,fireCast:fire(21,2.2)}},
 {id:'ship-graveyard',areaLevel:11,waypoint:true,name:'魅影船墓',duration:90,packs:12,packSize:7,maxActive:20,refillAt:9,theme:'cave'},
 {id:'cavern-wrath',areaLevel:12,waypoint:true,name:'怨忿之窟',duration:90,packs:11,packSize:8,maxActive:20,refillAt:9,theme:'cave'},
 {id:'cavern-anger',areaLevel:13,waypoint:false,name:'怨忿之窟深處',duration:120,packs:12,packSize:8,maxActive:22,refillAt:10,theme:'cave',
  boss:{name:'莫薇兒',health:6500,phaseTwo:true,range:6.9,rate:.49,fireCast:{...fire(25,2.4,.98),element:'cold'}}},
]);
export const trialStage=n=>actOne[n]??null;
export function advanceRoute(state){
 if(state.zone!=='trial'||state.dead||state.encounter?.phase!=='cleared'||state.encounter?.parent)return state;
 const current=state.routeIndex??0;
 return {...state,routeIndex:current+1,chapterComplete:current+1>=actOne.length};
}

// Connect only original neighbours; optional areas never advance the main quest index.
export const sideAreas=Object.freeze([
 {id:'tidal',parent:'coast',name:'海潮孤島',areaLevel:3,theme:'coast',packs:7,packSize:5,duration:90,
  boss:{name:'酷寒之使',health:720,speed:1.8,range:5.2,rate:.54,fireCast:{damage:13,radius:1.65,windup:.85,element:'cold'}}},
 {id:'fetid',parent:'mud-flats',name:'惡水池',areaLevel:5,theme:'mud',packs:7,packSize:6,duration:90,width:10,fullClear:true,
  boss:{name:'汙染者．凱達弗斯',health:1250,speed:1.7,physical:14,rate:.62}},
 {id:'depths',parent:'passage',name:'水聲之淵',areaLevel:6,theme:'cave',packs:8,packSize:6,duration:90,
  boss:{name:'深淵巨蟹',health:1650,speed:1.9,physical:17,rate:.63}},
 {id:'graveyard-cave',requireBoss:false,parent:'ship-graveyard',name:'魅影船墓洞穴',areaLevel:12,theme:'cave',packs:8,packSize:7,duration:90,
  questItem:{id:'allflame',label:'不滅之火'},boss:{name:'噬魂之音',health:3900,speed:1.7,range:6.2,rate:.55,fireCast:fire(21,1.8)}},
]);
export const areaById=id=>actOne.find(x=>x.id===id)??sideAreas.find(x=>x.id===id)??(id===prisonTrial.id?prisonTrial:null);
export const sideAt=id=>sideAreas.find(x=>x.parent===id)??(id===prisonTrial.parent?prisonTrial:null);
