import {actOne,sideAreas} from './act-one.mjs';
import {atWaypoint,unlockedWaypointIds,waypointRouteIndex} from './waypoints.mjs';
const coordinates={
 beach:[8,36],town:[22,36],coast:[36,36],'mud-flats':[50,36],passage:[64,36],ledge:[78,36],climb:[92,36],
 tidal:[36,12],fetid:[50,61],depths:[64,12],'lower-prison':[92,61],'upper-prison':[78,61],'prisoners-gate':[78,86],
 'ship-graveyard':[64,86],'graveyard-cave':[64,61],'cavern-wrath':[50,86],'cavern-anger':[36,86],
};
const main=[
 {id:'beach',name:'絕望岩灘',areaLevel:1},
 {id:'town',name:'獅眼守望',waypoint:true},
 ...actOne,
];
const sides=sideAreas;
export function campaignMap(state){
 const here=state.zone==='trial'?(state.encounter?.ascendancy?state.encounter.parent:state.encounter?.stageId):state.zone==='practice'?null:state.zone;
 const active=unlockedWaypointIds(state.waypoints),sourceReady=atWaypoint(state)&&active.includes(here),inTown=state.zone==='town';
 const travel=inTown||sourceReady;
 const nodes=[...main,...sides].map((zone,i)=>{
  const side=i>=main.length,unlocked=zone.id==='town'||active.includes(zone.id);
  const current=zone.id===here,destination=travel&&!current&&(zone.id==='town'||waypointRouteIndex(state,zone.id)!==null);
  return {...zone,side,unlocked,current,destination,position:coordinates[zone.id]};
 });
 const links=[
  ...main.slice(1).map((zone,i)=>({from:main[i].id,to:zone.id,side:false})),
  ...sides.map(zone=>({from:zone.parent,to:zone.id,side:true})),
 ];
 return {nodes,links,travel,here};
}
