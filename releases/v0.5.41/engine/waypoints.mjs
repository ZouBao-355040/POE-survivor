import {actOne} from './act-one.mjs';
export function unlockedWaypointIds(ids){
 return actOne.filter(zone=>zone.waypoint&&ids?.includes(zone.id)).map(zone=>zone.id);
}
export function atWaypoint(state){
 const p=state.player,w=state.encounter?.waypoint;
 return !!(state.zone==='trial'&&!state.dead&&state.encounter?.phase!=='cleared'&&w&&p&&Math.hypot(p.x-w.x,p.y-w.y)<=1.7);
}
export function touchWaypoint(state){
 if(!atWaypoint(state))return state;
 const ids=unlockedWaypointIds([...(state.waypoints??[]),state.encounter.stageId]);
 return {...state,waypoints:ids};
}
export function waypointRouteIndex(state,id){
 if(state.zone!=='town'&&!atWaypoint(state))return null;
 if(!unlockedWaypointIds(state.waypoints).includes(id))return null;
 const n=actOne.findIndex(zone=>zone.id===id);
 return n>=0?n:null;
}
export const furthestRouteIndex=state=>Math.max(state.routeIndex??0,state.furthestRoute??0);
