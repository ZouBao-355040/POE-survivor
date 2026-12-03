// Simulation coordinates are metres. Tile coordinates start at the northwest corner.
export const coastGrid=Object.freeze({columns:85,rows:65,tile:1.2,pixelsPerMetre:40,playerRadius:.2});
const start=[7,53];
export const coastPoint=([col,row])=>({x:(col-start[0])*coastGrid.tile,y:(row-start[1])*coastGrid.tile});
export const coastTile=({x,y})=>[Math.floor(x/coastGrid.tile+start[0]+.5),Math.floor(y/coastGrid.tile+start[1]+.5)];
const floor=new Uint8Array(85*65);
function rectangle(x1,y1,x2,y2){
 for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++)floor[y*85+x]=1;
}
function corridor(points){
 for(let i=1;i<points.length;i++){
  const [a,b]=points[i-1],[x,y]=points[i];
  rectangle(Math.min(a,x)-2,Math.min(b,y)-2,Math.max(a,x)+2,Math.max(b,y)+2);
 }
}
const main=[start,[40,53],[40,39],[12,39],[12,22],[56,22],[56,10],[72,10]];
corridor(main);
corridor([[25,53],[25,60]]);
corridor([[29,39],[29,31]]);
corridor([[43,22],[43,14]]);
rectangle(1,47,13,59);
rectangle(70,4,82,16);
export const coastLandmarks={
 boss:coastPoint([77,10]),exit:coastPoint([81,10]),branch:coastPoint([29,31]),waypoint:coastPoint([10,54])
};
export const coastPacks=[[17,53],[32,53],[40,45],[33,39],[20,39],[12,29],[22,22],[37,22],[53,22],[62,10]].map(coastPoint);
export function coastFloor(col,row){return col>=0&&col<85&&row>=0&&row<65&&floor[row*85+col]===1;}
export function inCoastArena(point){const [x,y]=coastTile(point);return x>=70&&x<=82&&y>=4&&y<=16;}
export function canStandOnCoast(point,radius=coastGrid.playerRadius){
 const [col,row]=coastTile(point);
 if(!coastFloor(col,row))return false;
 for(let y=row-1;y<=row+1;y++)for(let x=col-1;x<=col+1;x++){
  if(coastFloor(x,y))continue;
  const center=coastPoint([x,y]);
  const dx=Math.max(0,Math.abs(point.x-center.x)-.6),dy=Math.max(0,Math.abs(point.y-center.y)-.6);
  if(dx*dx+dy*dy<radius*radius)return false;
 }
 return true;
}
export function slideOnCoast(from,to,radius){
 const x=canStandOnCoast({x:to.x,y:from.y},radius)?to.x:from.x;
 const y=canStandOnCoast({x,y:to.y},radius)?to.y:from.y;
 return {x,y};
}

export function coastCameraTarget(player){
 const origin=coastPoint([0,0]);
 const left=origin.x-.6,top=origin.y-.6;
 return {x:Math.max(left,Math.min(left+78,player.x-12)),y:Math.max(top,Math.min(top+64.5,player.y-6.75))};
}
export function recordCoastExploration(record,player){
 const [cx,cy]=coastTile(player);
 if(record?.col===cx&&record?.row===cy)return record;
 const cells=new Set(record?.cells);
 for(let y=cy-3;y<=cy+3;y++)for(let x=cx-3;x<=cx+3;x++)
  if(Math.hypot(cx-x,cy-y)<=3&&coastFloor(x,y))cells.add(y*85+x);
 return {col:cx,row:cy,cells:[...cells]};
}
export function coastTier(enemy,player,camera){
 const x=enemy.x-camera.x,y=enemy.y-camera.y;
 const halfWidth=.4,visualHeight=(enemy.boss?42:23)/40+.45;
 if(x+halfWidth>=-2.5&&x-halfWidth<=26.5&&y>=-2.5&&y-visualHeight<=16)return 'render';
 if(Math.abs(enemy.x-player.x)<=30&&Math.abs(enemy.y-player.y)<=16.875)return 'active';
 return 'sleep';
}
export function resumeEnemy(enemy,time){
 if(enemy.sleepSince===undefined)return enemy;
 const delta=time-enemy.sleepSince,next={...enemy};
 delete next.sleepSince;
 for(const key of Object.keys(next))if(key.endsWith('Until')&&Number.isFinite(next[key]))next[key]+=delta;
 for(const key of ['dots','ignites'])if(next[key])next[key]=next[key].map(effect=>({...effect,start:effect.start+delta,end:effect.end+delta}));
 if(next.elementalAilments)next.elementalAilments=next.elementalAilments.map(a=>({...a,end:a.end+delta}));
 return next;
}

export function recordFieldExploration(previous,player){
 const x=Math.floor(player.x/1.2),y=Math.floor(player.y/1.2);
 if(previous?.x===x&&previous?.y===y)return previous;
 const cells=new Set(previous?.cells);
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(dx*dx+dy*dy<=4)cells.add((x+dx)+','+(y+dy));
 return {x,y,cells:[...cells]};
}
