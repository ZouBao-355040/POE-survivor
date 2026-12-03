import {coastFloor,coastPoint,coastTile} from './engine/coast-layout.mjs';
import {spikePhase} from './engine/ascendancy-trial.mjs';
import {strandRoute,strandEdges} from './engine/twilight-strand.mjs';

export function aspectFit(width,height){
 const scale=Math.min(width/960,height/540);
 return {scale,left:(width-960*scale)/2,top:(height-540*scale)/2};
}
export function worldPoint(x,y,fit,camera){
 return {x:(x-fit.left)/fit.scale/40+camera.x,y:(y-fit.top)/fit.scale/40+camera.y};
}
export function collectMarkers(state){
 const e=state.encounter??{},markers=[];
 const add=(point,label,color)=>{if(point)markers.push({...point,label,color});};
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
 for(const drop of state.fieldDrops??[])add(drop,drop.data?.name??'掉落物','#d8d2ac');
 return markers;
}
export function drawGreybox(ctx,state,camera){
 const point=o=>[(o.x-camera.x)*40,(o.y-camera.y)*40];
 const e=state.encounter,coast=e?.layout==='coast',actors=[];
 ctx.fillStyle='#1c2227';ctx.fillRect(0,0,960,540);
 const [cx,cy]=coastTile(camera);
 for(let row=cy-4;row<=cy+15;row++)for(let col=cx-3;col<=cx+23;col++){
  if(coast&&(col<0||col>=85||row<0||row>=65))continue;
  const cell=coastPoint([col,row]),[x,y]=point(cell);
  const shore=state.zone==='beach'?strandEdges(cell.x):null;
  const floor=coast?coastFloor(col,row):shore?cell.x>=strandRoute.minX&&cell.x<=strandRoute.maxX&&cell.y>=shore.north&&cell.y<=shore.south:
   !e?.exit||(cell.x>=-3&&cell.x<=e.endX+4&&Math.abs(cell.y)<=e.margin);
  if(floor){
   ctx.fillStyle=coast&&Math.hypot(cell.x,cell.y)<=7.2?'#354a3d':'#444a4a';
   ctx.fillRect(x-24,y-24,48,48);ctx.strokeStyle='#51595a';ctx.strokeRect(x-24,y-24,48,48);
  }else if(coast&&(coastFloor(col,row+1)||coastFloor(col,row-1)||coastFloor(col-1,row)||coastFloor(col+1,row))){
   actors.push({x:cell.x,y:cell.y+.6,wall:true});
  }
 }
 for(const obj of collectMarkers(state))actors.push(obj);
 for(const enemy of state.enemies)actors.push({...enemy,label:enemy.name??'敵人',enemy:true});
 actors.push({...state.player,label:'遊俠',player:true});
 ctx.textAlign='center';ctx.font='11px sans-serif';
 for(const a of actors.sort((a,b)=>a.y-b.y)){
  const [x,y]=point(a),height=a.wall?68:a.boss?42:23;
  if(x+32< -100||x-32>1060||y< -100||y-height-17>640)continue;
  if(a.wall){ctx.fillStyle='#30393d';ctx.fillRect(x-24,y-height,48,height);ctx.strokeStyle='#657478';ctx.strokeRect(x-24,y-height,48,height);continue;}
  ctx.fillStyle=a.player?'#67d980':a.color??(a.boss?'#ff875b':a.rarity==='rare'?'#f3c950':a.rarity==='magic'?'#699bff':'#e26767');
  if(a.player){ctx.beginPath();ctx.arc(x,y-8,8,0,2*Math.PI);ctx.fill();}
  else if(a.rarity==='rare'){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-11,y-12);ctx.lineTo(x,y-24);ctx.lineTo(x+11,y-12);ctx.closePath();ctx.fill();}
  else ctx.fillRect(x-8,y-height,16,height);
  ctx.fillStyle='#f2f1e7';const status=a.frozenUntil>state.time?'凍結':a.ignites?.length?'點燃':a.dots?.length?'持續傷害':a.chilledUntil>state.time?'冰緩':'';
  ctx.fillText([a.label,a.hasteAura?'加速光環':'',status].filter(Boolean).join(' · '),x,y-height-5);
  if(a.enemy){ctx.fillStyle='#292329';ctx.fillRect(x-10,y+1,20,3);ctx.fillStyle='#e69a92';ctx.fillRect(x-10,y+1,20*Math.max(0,a.life/a.maximumLife),3);}
 }
 for(const spike of e?.ascendancy?.spikes??[]){
  const [x,y]=point(spike),w=spike.width*40,h=spike.height*40;
  if(x+w/2< -100||x-w/2>1060||y+h/2< -100||y-h/2>640)continue;
  ctx.fillStyle={active:'#a94542',warning:'#a47b40',safe:'#475050'}[spikePhase(spike,state.time).kind];
  ctx.fillRect(x-w/2,y-h/2,w,h);
 }
 for(const hazard of [...(state.fields??[]),...(state.enemyCasts??[]),...(state.enemyArrows??[]),...(state.projectiles??[])]){
  const [x,y]=point(hazard),r=(hazard.radius??.12)*40;
  if(x+r< -100||x-r>1060||y+r< -100||y-r>640)continue;
  ctx.strokeStyle='#e3aa83';ctx.beginPath();ctx.arc(x,y,Math.max(2,r),0,Math.PI*2);ctx.stroke();
 }
 ctx.textAlign='start';
}
export function drawCoastMap(ctx,state,settings,central){
 const e=state.encounter;
 if(e?.layout!=='coast'){
  const record=state.fieldExploration;
  if(!record)return;
  const size=central?6*settings.zoom/100:2.1,left=central?480:866,top=central?270:105;
  ctx.save();ctx.translate(left,top);ctx.scale(size,size);ctx.beginPath();ctx.rect(-70,-40,140,80);ctx.clip();
  const visited=new Set(record.cells);
  for(const cell of visited){
   const [x,y]=cell.split(',').map(Number),dx=x-record.x,dy=y-record.y;
   ctx.fillStyle='rgba(0,0,0,'+settings.terrain/100+')';ctx.fillRect(dx,dy,1,1);
   ctx.strokeStyle='rgba(87,217,232,'+settings.wall/100+')';ctx.lineWidth=.5;
   for(const [ox,oy,ax,ay,bx,by] of [[-1,0,0,0,0,1],[1,0,1,0,1,1],[0,-1,0,0,1,0],[0,1,0,1,1,1]])
    if(!visited.has((x+ox)+','+(y+oy))){ctx.beginPath();ctx.moveTo(dx+ax,dy+ay);ctx.lineTo(dx+bx,dy+by);ctx.stroke();}
  }
  ctx.globalAlpha=settings.marker/100;
  for(const marker of [...collectMarkers(state),...(e?.bossPosition?[{...e.bossPosition,color:'#eb7958'}]:[]),{...state.player,color:'#7df697'}]){
   ctx.fillStyle=marker.color;ctx.fillRect(marker.x/1.2-record.x-1,marker.y/1.2-record.y-1,2,2);
  }
  ctx.restore();return;
 }
 const size=central?4*settings.zoom/100:1.65;
 const width=85*size,height=65*size,left=central?(960-width)/2:948-width,top=central?(540-height)/2:54;
 ctx.save();ctx.translate(left,top);ctx.scale(size,size);
 ctx.fillStyle='rgba(0,0,0,'+settings.terrain/100+')';
 ctx.strokeStyle='rgba(87,217,232,'+settings.wall/100+')';ctx.lineWidth=.8;
 for(const cell of e.exploration.cells){
  const x=cell%85,y=Math.floor(cell/85);ctx.fillRect(x,y,1,1);
  for(const [dx,dy,ax,ay,bx,by] of [[-1,0,0,0,0,1],[1,0,1,0,1,1],[0,-1,0,0,1,0],[0,1,0,1,1,1]])
   if(!coastFloor(x+dx,y+dy)){ctx.beginPath();ctx.moveTo(x+ax,y+ay);ctx.lineTo(x+bx,y+by);ctx.stroke();}
 }
 ctx.globalAlpha=settings.marker/100;
 for(const [p,color] of [[e.bossPosition,'#f28765'],[e.waypoint,'#78ceef'],...(state.lootChests??[]).map(c=>[c,'#ffdc39']),[state.player,'#7df697']]){
  if(!p)continue;
  const [x,y]=coastTile(p);ctx.fillStyle=color;ctx.fillRect(x-1,y-1,2.5,2.5);
 }
 ctx.restore();
}
