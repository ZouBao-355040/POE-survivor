import {coastCameraTarget,coastFloor,coastGrid,coastPoint,coastTier,resumeEnemy,slideOnCoast,slideOnTiles,canStandOnTiles} from './coast-layout.mjs';
import {strandRoute,strandEdges} from './twilight-strand.mjs';

const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const {tile,pixelsPerMetre}=coastGrid;
const cameraWidth=960/pixelsPerMetre,cameraHeight=540/pixelsPerMetre;
function authoredBounds(state){
 if(state.zone==='beach')return {left:strandRoute.minX,right:strandRoute.maxX,top:-8,bottom:7.5};
 if(state.zone==='trial'&&Number.isFinite(state.encounter?.endX)){
  const e=state.encounter;return {left:-3,right:e.endX+4,top:-e.margin,bottom:e.margin};
 }
 if(state.zone==='practice')return {left:-24,right:24,top:-12,bottom:12};
 return null;
}
// The rendered tiles and the collidable footprint use the same grid edges.
export function fieldBounds(state){
 if(state.encounter?.layout==='coast'){
  const origin=coastPoint([0,0]);
  return {left:origin.x-tile/2,right:origin.x+(coastGrid.columns-.5)*tile,
   top:origin.y-tile/2,bottom:origin.y+(coastGrid.rows-.5)*tile};
 }
 const b=authoredBounds(state);
 if(!b)return null;
 const first=v=>Math.ceil(v/tile-1e-9)*tile-tile/2;
 const last=v=>Math.floor(v/tile+1e-9)*tile+tile/2;
 return {left:first(b.left),right:last(b.right),top:first(b.top),bottom:last(b.bottom)};
}
export function fieldFloor(state,col,row){
 if(state.encounter?.layout==='coast')return coastFloor(col,row);
 const {x,y}=coastPoint([col,row]),b=authoredBounds(state);
 if(!b)return true;
 const edges=state.zone==='beach'?strandEdges(x):{north:b.top,south:b.bottom};
 return x>=b.left-1e-9&&x<=b.right+1e-9&&y>=edges.north-1e-9&&y<=edges.south+1e-9;
}
export function fieldCamera(state,player=state.player){
 if(state.encounter?.layout==='coast')return coastCameraTarget(player);
 const b=fieldBounds(state);
 // If an axis is narrower than the fixed viewport, center the actual map;
 // the renderer's empty background fills the space on either side.
 const axis=(v,min,max,span)=>max-min<span?(min+max-span)/2:clamp(v-span/2,min,max-span);
 return b?{x:axis(player.x,b.left,b.right,cameraWidth),y:axis(player.y,b.top,b.bottom,cameraHeight)}:
  {x:player.x-cameraWidth/2,y:player.y-cameraHeight/2};
}
export function followFieldCamera(state,player,prior,dt){
 const target=fieldCamera(state,player),alpha=-Math.expm1(-9*dt);
 return prior?{x:prior.x+(target.x-prior.x)*alpha,y:prior.y+(target.y-prior.y)*alpha}:target;
}
export function canStandInField(state,point,radius=coastGrid.playerRadius){
 return canStandOnTiles(point,radius,(col,row)=>fieldFloor(state,col,row));
}
export function constrainField(state,from,to,radius=coastGrid.playerRadius,{tutorialBlocked=false}={}){
 if(state.encounter?.layout==='coast')return slideOnCoast(from,to,radius);
 if(!authoredBounds(state))return {x:to.x,y:to.y};
 const destination=tutorialBlocked&&state.zone==='beach'?{...to,x:Math.min(to.x,strandRoute.tutorialEdge)}:to;
 return slideOnTiles(from,destination,radius,(col,row)=>fieldFloor(state,col,row));
}
export function partitionEnemies(enemies,player,camera,time){
 const active=[],sleeping=[];
 for(const enemy of enemies){
  if(enemy.life<=0){active.push(enemy);continue;}
  const tier=coastTier(enemy,player,camera);
  if(tier==='sleep')sleeping.push(enemy.sleepSince===undefined?{...enemy,sleepSince:time}:enemy);
  else active.push({...resumeEnemy(enemy,time),engaged:!!enemy.engaged||tier==='render'});
 }
 return {active,sleeping};
}
