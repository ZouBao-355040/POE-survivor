// A return point is the last town visited, not the last activated waypoint.
export const firstTown='lioneyes-watch';
export const townNames=Object.freeze({[firstTown]:'獅眼守望'});
export const normalizeLastTown=id=>Object.hasOwn(townNames,id)?id:firstTown;
export const lastTownName=state=>townNames[normalizeLastTown(state.lastTown)];
export const rememberTown=(state,townId)=>({...state,lastTown:normalizeLastTown(townId)});
