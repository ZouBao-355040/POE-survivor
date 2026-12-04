import {fieldFloor} from './engine/field-space.mjs';
import {coastGrid,coastPoint,coastTile} from './engine/coast-layout.mjs';
import {spikePhase} from './engine/ascendancy-trial.mjs';
import {strandRoute} from './engine/twilight-strand.mjs';

export function aspectFit(width,height){
 const scale=Math.min(width/960,height/540);
 return {scale,left:(width-960*scale)/2,top:(height-540*scale)/2};
}
export function worldPoint(x,y,fit,camera){
 return {x:(x-fit.left)/fit.scale/40+camera.x,y:(y-fit.top)/fit.scale/40+camera.y};
}
export function collectMarkers(state){
 const e=state.encounter??{},markers=[];
 const add=(point,label,color,kind)=>{if(point)markers.push({...point,label,color,kind});};
 if(state.zone==='beach'){
  add(strandRoute.gate,'城門','#c6bdab');
  if(state.strand)for(const [key,point,label] of [['weapon',strandRoute.weapon,'粗製弓'],['exile',strandRoute.exile,'受傷的流亡者'],['support',strandRoute.supportChest,'大箱子']])
   if(!state.strand[key])add(point,label,'#ffda57');
 }
 if(state.zone==='trial'){
  add(e.exit,'出口','#9ac799');add(e.waypoint,'傳送之陣','#89d8f0');add(e.branch,e.branch?.name,'#dbcb91');
  if(!e.questItem?.taken)add(e.questItem,e.questItem?.label,'#e4cc6b');
  for(const g of e.glyphs??[])if(!g.taken)add(g,'雕紋','#ffdc61');
  add(e.ascendancy?.plaque,'試煉石碑','#cca670');
  add(e.fairgravesPosition,'費爾船長','#cca670');
 }
 for(const chest of state.lootChests??[])add(chest,'寶箱','#ffdc39');
 for(const drop of state.fieldDrops??[])add(drop,drop.data?.name??'掉落物','#d8d2ac','drop');
 return markers;
}
const VIEW={left:-100,right:1060,top:-100,bottom:640};
const wallHeight=68,tilePixels=48;
const edges=[[-1,0,0,0,0,1],[1,0,1,0,1,1],[0,-1,0,0,1,0],[0,1,0,1,1,1]];
const overlaps=(left,top,right,bottom)=>right>=VIEW.left&&left<=VIEW.right&&bottom>=VIEW.top&&top<=VIEW.bottom;

export function drawGreybox(ctx,state,camera,metrics){
 if(metrics)Object.assign(metrics,{terrain:{considered:0,drawn:0},actors:{considered:0,drawn:0},hazards:{considered:0,drawn:0},enemyActors:0,drawCalls:0});
 function counted(kind,drawn,calls=0){
  if(!metrics)return;
  metrics[kind].considered++;
  if(drawn){metrics[kind].drawn++;metrics.drawCalls+=calls;}
 }
 const point=o=>[(o.x-camera.x)*40,(o.y-camera.y)*40];
 const e=state.encounter,coast=e?.layout==='coast',actors=[];
 ctx.fillStyle='#1c2227';ctx.fillRect(0,0,960,540);
 // The tile candidate range covers floor strokes and walls with feet below the window.
 const [minX,minY]=coastTile({x:camera.x+(VIEW.left-1)/40,y:camera.y+(VIEW.top-1)/40});
 const [maxX,maxY]=coastTile({x:camera.x+(VIEW.right+1)/40,y:camera.y+(VIEW.bottom+wallHeight+1)/40});
 for(let row=minY;row<=maxY;row++)for(let col=minX;col<=maxX;col++){
  const cell=coastPoint([col,row]),[x,y]=point(cell);
  if(fieldFloor(state,col,row)){
   const visible=overlaps(x-24.5,y-24.5,x+24.5,y+24.5);counted('terrain',visible,2);
   if(!visible)continue;
   ctx.fillStyle=coast&&Math.hypot(cell.x,cell.y)<=7.2?'#354a3d':'#444a4a';
   ctx.fillRect(x-24,y-24,tilePixels,tilePixels);ctx.strokeStyle='#51595a';ctx.strokeRect(x-24,y-24,tilePixels,tilePixels);
  }else if(edges.some(([dx,dy])=>fieldFloor(state,col+dx,row+dy))){
   actors.push({x:cell.x,y:cell.y+.6,wall:true});
  }
 }
 for(const obj of collectMarkers(state))actors.push(obj);
 for(const enemy of state.enemies)actors.push({...enemy,label:enemy.name??'敵人',enemy:true});
 actors.push({...state.player,label:'遊俠',player:true});
 ctx.textAlign='center';ctx.font='11px sans-serif';
 const visibleActors=[];
 for(const a of actors){
  const [x,y]=point(a),height=a.wall?wallHeight:a.boss?42:a.rarity==='rare'?24:23;
  const status=a.frozenUntil>state.time?'凍結':a.ignites?.length?'點燃':a.dots?.length?'持續傷害':a.chilledUntil>state.time?'冰緩':'';
  const text=a.wall?'':[a.label,a.hasteAura?'加速光環':'',status].filter(Boolean).join(' · ');
  const measured=text?ctx.measureText?.(text):null;
  const half=Math.max(a.wall?24.5:11,(measured?.width??text.length*11)/2,
   measured?.actualBoundingBoxLeft??0,measured?.actualBoundingBoxRight??0);
  const top=y-height-(a.wall?.5:5+(measured?.actualBoundingBoxAscent??11));
  const bottom=y+(a.enemy?4:a.wall?.5:0);
  const visible=overlaps(x-half,top,x+half,bottom);counted('actors',visible,a.wall?2:a.enemy?4:2);
  if(visible){visibleActors.push({a,x,y,height,text});if(metrics&&a.enemy)metrics.enemyActors++;}
 }
 for(const {a,x,y,height,text} of visibleActors.sort((a,b)=>a.a.y-b.a.y)){
  if(a.wall){ctx.fillStyle='#30393d';ctx.fillRect(x-24,y-height,48,height);ctx.strokeStyle='#657478';ctx.strokeRect(x-24,y-height,48,height);continue;}
  ctx.fillStyle=a.player?'#67d980':a.color??(a.boss?'#ff875b':a.rarity==='rare'?'#f3c950':a.rarity==='magic'?'#699bff':'#e26767');
  if(a.player){ctx.beginPath();ctx.arc(x,y-8,8,0,2*Math.PI);ctx.fill();}
  else if(a.rarity==='rare'){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-11,y-12);ctx.lineTo(x,y-24);ctx.lineTo(x+11,y-12);ctx.closePath();ctx.fill();}
  else ctx.fillRect(x-8,y-height,16,height);
  ctx.fillStyle='#f2f1e7';ctx.fillText(text,x,y-height-5);
  if(a.enemy){ctx.fillStyle='#292329';ctx.fillRect(x-10,y+1,20,3);ctx.fillStyle='#e69a92';ctx.fillRect(x-10,y+1,20*Math.max(0,a.life/a.maximumLife),3);}
 }
 for(const spike of e?.ascendancy?.spikes??[]){
  const [x,y]=point(spike),w=spike.width*40,h=spike.height*40;
  const visible=overlaps(x-w/2,y-h/2,x+w/2,y+h/2);counted('hazards',visible,1);
  if(!visible)continue;
  ctx.fillStyle={active:'#a94542',warning:'#a47b40',safe:'#475050'}[spikePhase(spike,state.time).kind];
  ctx.fillRect(x-w/2,y-h/2,w,h);
 }
 for(const group of [state.fields,state.enemyCasts,state.enemyArrows,state.projectiles])for(const hazard of group??[]){
  if(hazard.ailmentRemains)continue;
  const [x,y]=point(hazard),r=Math.max(2,(hazard.radius??.12)*40),bounds=r+.5;
  const visible=overlaps(x-bounds,y-bounds,x+bounds,y+bounds);counted('hazards',visible,1);
  if(!visible)continue;
  ctx.strokeStyle='#e3aa83';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();
 }
 ctx.textAlign='start';
}
const minimap={left:771.5,right:960,top:21,bottom:189,x:866,y:105,scale:2.1};
const overlay={left:60,right:900,top:18,bottom:522,x:480,y:270};
const playerColor='#7df697',bossColor='#eb7958';
export function miniMapBounds(state){
 return state.encounter?.layout==='coast'
  ?{left:948-coastGrid.columns*1.65,top:54,width:coastGrid.columns*1.65,height:coastGrid.rows*1.65}
  :{left:minimap.left,top:minimap.top,width:minimap.right-minimap.left,height:minimap.bottom-minimap.top};
}
function markerPosition(position){
 const [col,row]=coastTile(position),center=coastPoint([col,row]);
 return [col+.5+(position.x-center.x)/coastGrid.tile,row+.5+(position.y-center.y)/coastGrid.tile];
}
function bossMarker(state){
 const e=state.encounter;
 if(state.zone==='beach'&&state.gateOpen||e?.bossDefeated)return null;
 const boss=state.enemies?.find(a=>a.boss&&a.life>0)??state.fieldSleeping?.find(a=>a.boss&&a.life>0)
  ??e?.sleeping?.find(a=>a.boss&&a.life>0);
 return boss??(state.zone==='beach'?strandRoute.hillock:e?.boss?e.bossPosition:null);
}
function plotBoss(ctx,boss,baseX,baseY,frame){
 if(!boss)return;
 const [x,y]=markerPosition(boss),dx=x-baseX,dy=y-baseY;
 ctx.fillStyle=bossColor;
 if(dx>=frame.left+1&&dx<=frame.right-1&&dy>=frame.top+1&&dy<=frame.bottom-1){
  ctx.fillRect(dx-1,dy-1,2,2);return;
 }
 // Intersect the center-to-boss ray with the marker-safe inset, then draw an arrowhead.
 const ax=(frame.left+frame.right)/2,ay=(frame.top+frame.bottom)/2;
 const vx=dx-ax,vy=dy-ay,dist=Math.hypot(vx,vy),ux=vx/dist,uy=vy/dist;
 const limit=Math.min(((frame.right-frame.left)/2-3)/Math.abs(vx),((frame.bottom-frame.top)/2-3)/Math.abs(vy));
 const tx=ax+vx*limit,ty=ay+vy*limit,backX=tx-ux*3.2,backY=ty-uy*3.2;
 ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(backX-uy*1.5,backY+ux*1.5);
 ctx.lineTo(backX+uy*1.5,backY-ux*1.5);ctx.closePath();ctx.fill();
}
export function drawCoastMap(ctx,state,settings,central){
 const e=state.encounter,coast=e?.layout==='coast';
 const record=coast?e.exploration:state.fieldExploration;
 if(!record)return;
 const size=coast?(central?4*settings.zoom/100:1.65):(central?6*settings.zoom/100:minimap.scale);
 const width=coastGrid.columns*size,height=coastGrid.rows*size;
 const pane=central?overlay:minimap;
 const x0=coast?(central?(960-width)/2:948-width):pane.x,y0=coast?(central?(540-height)/2:54):pane.y;
 const baseX=coast?0:record.x+.5,baseY=coast?0:record.y+.5;
 const frame=coast?{left:0,right:width/size,top:0,bottom:height/size}:
  {left:(pane.left-x0)/size,right:(pane.right-x0)/size,top:(pane.top-y0)/size,bottom:(pane.bottom-y0)/size};
 ctx.save();ctx.translate(x0,y0);ctx.scale(size,size);ctx.beginPath();
 ctx.rect(frame.left,frame.top,frame.right-frame.left,frame.bottom-frame.top);ctx.clip();
 ctx.fillStyle='rgba(0,0,0,'+settings.terrain/100+')';
 ctx.strokeStyle='rgba(87,217,232,'+settings.wall/100+')';ctx.lineWidth=coast?.8:.5;
 for(const cell of record.cells){
  const [x,y]=coast?[cell%coastGrid.columns,Math.floor(cell/coastGrid.columns)]:cell.split(',').map(Number);
  const dx=x-baseX,dy=y-baseY;
  if(!fieldFloor(state,x,y)||dx+1<frame.left||dx>frame.right||dy+1<frame.top||dy>frame.bottom)continue;
  ctx.fillRect(dx,dy,1,1);
  for(const [ox,oy,ax,ay,bx,by] of edges)
   if(!fieldFloor(state,x+ox,y+oy)){ctx.beginPath();ctx.moveTo(dx+ax,dy+ay);ctx.lineTo(dx+bx,dy+by);ctx.stroke();}
 }
 ctx.globalAlpha=settings.marker/100;
 const markers=collectMarkers(state).filter(m=>m.kind!=='drop');
 for(const marker of [...markers,{...state.player,color:playerColor}]){
  const [x,y]=markerPosition(marker),dx=x-baseX,dy=y-baseY;
  if(dx+1<frame.left||dx-1>frame.right||dy+1<frame.top||dy-1>frame.bottom)continue;
  ctx.fillStyle=marker.color;ctx.fillRect(dx-1,dy-1,2,2);
 }
 plotBoss(ctx,bossMarker(state),baseX,baseY,frame);
 ctx.restore();
}
