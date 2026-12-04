import test from 'node:test';
import assert from 'node:assert/strict';
import {drawGreybox,drawCoastMap,miniMapBounds} from '../greybox-view.mjs';
import {coastPoint,coastTile,recordCoastExploration} from './coast-layout.mjs';
import {fieldFloor} from './field-space.mjs';
import {normalizeMapSettings} from '../map-settings.mjs';

function recordingCanvas(){
 const log=[],styles=[],matrix=[],ctx={globalAlpha:1,lineWidth:1,
  save(){styles.push({...this});},restore(){Object.assign(this,styles.pop());},
  translate(...args){matrix.push(['translate',...args]);},scale(...args){matrix.push(['scale',...args]);},
  beginPath(){this.path=[];},rect(...args){this.path.push(args);},moveTo(...args){this.path.push(args);},
  lineTo(...args){this.path.push(args);},closePath(){},clip(){},arc(...args){this.path.push(args);},
  fill(){log.push(['fill',this.fillStyle,this.globalAlpha,this.path]);},
  stroke(){log.push(['stroke',this.strokeStyle,this.globalAlpha,this.path]);},
  fillRect(...args){log.push(['fillRect',this.fillStyle,this.globalAlpha,args]);},
  strokeRect(...args){log.push(['strokeRect',this.strokeStyle,this.globalAlpha,args]);},
  fillText(...args){log.push(['fillText',this.fillStyle,this.globalAlpha,args]);},
  measureText(s){return {width:s.length*11,actualBoundingBoxAscent:11};},
 };
 return {ctx,log,matrix};
}
const pos=(col,row)=>coastPoint([col,row]);
const trial={zone:'trial',player:pos(8,50),enemies:[],time:0,
 encounter:{endX:60,margin:4,boss:{name:'王'},bossPosition:pos(60,50),waypoint:pos(10,50)},
 lootChests:[pos(9,50)],fieldExploration:{x:8,y:50,cells:['8,49','8,50','8,51']}};
const parts=(log)=>({
 terrain:log.filter(([name,style])=>name==='fillRect'&&style.startsWith('rgba(0,0,0,')),
 wall:log.filter(([name,style])=>name==='stroke'&&style.startsWith('rgba(87,217,232,')),
 marker:log.filter(([,style])=>style?.startsWith('#')),
});
function sample(s,settings,central){
 const {ctx,log,matrix}=recordingCanvas();drawCoastMap(ctx,s,normalizeMapSettings(settings),central);return {...parts(log),matrix};
}
test('non-coast minimap shows playable floor, real wall edges not unexplored edges, and correct landmark coordinates',()=>{
 const {terrain,wall,marker}=sample(trial,{},false);
 assert.equal(fieldFloor(trial,8,49),false);
 assert.equal(terrain.length,2,'invalid old exploration cell is ignored');
 // Row 51 is not a physical southern edge just because row 52 was not recorded.
 assert.equal(fieldFloor(trial,8,52),true);
 const edge=wall.flatMap(a=>[a[3]]);
 assert.ok(edge.some(e=>JSON.stringify(e)===JSON.stringify([[-.5,-.5],[.5,-.5]])),'north wall retained');
 assert.ok(!edge.some(e=>JSON.stringify(e)===JSON.stringify([[-.5,1.5],[.5,1.5]])),'exploration edge is not a wall');
 assert.ok(marker.some(([op,color,alpha,args])=>op==='fillRect'&&color==='#ffdc39'&&alpha===.9&&args[0]===0));
 assert.ok(marker.some(([op,color,alpha,args])=>op==='fillRect'&&color==='#89d8f0'&&alpha===.9&&args[0]===1));
 assert.ok(marker.some(([op,color,alpha,args])=>op==='fillRect'&&color==='#7df697'&&alpha===.9&&args[0]===-1));
 assert.ok(marker.some(([op,color,,path])=>op==='fill'&&color==='#eb7958'&&path[0][0]>path[1][0]),'Boss outside mini map draws an outward arrow');
 const moved={...trial,enemies:[{...pos(12,50),boss:true,life:10}],lootChests:[]};
 const live=sample(moved,{},false).marker;
 assert.ok(live.some(([op,color,,args])=>op==='fillRect'&&color==='#eb7958'&&args[0]===3),'boss marker follows live position');
 assert.ok(!live.some(([,color])=>color==='#ffdc39'),'opened treasure marker omitted');
 assert.ok(!sample({...moved,encounter:{...moved.encounter,bossDefeated:true}}, {},false).marker.some(([,color])=>color==='#eb7958'));
 const mini=miniMapBounds(trial);
 assert.equal(mini.left+mini.width,960);
});
test('independent map settings alter only the designated paint data; zoom is central only',()=>{
 const player=pos(7,53),e={layout:'coast',exploration:recordCoastExploration(null,player),waypoint:pos(10,54),boss:{name:'王'},bossPosition:pos(77,10)};
 const coast={zone:'trial',player,encounter:e,enemies:[]};
 const nearTrial={...trial,encounter:{...trial.encounter,bossPosition:pos(17,50)}};
 for(const state of [nearTrial,coast])for(const central of [false,true]){
  const baseline=sample(state,{},central);
  for(const [stat,value,target] of [['terrain',80,'terrain'],['wall',100,'wall'],['marker',20,'marker'],['zoom',150,'matrix']]){
   const result=sample(state,{[stat]:value},central);
   for(const part of Object.keys(baseline)){
    if(part===target&&(part!=='matrix'||central)&&(part!=='wall'||baseline.wall.length))
     assert.notDeepEqual(result[part],baseline[part],stat+' must affect its own layer');
    else assert.deepEqual(result[part],baseline[part],stat+' must not affect '+part);
   }
  }
 }
});
test('world canvas culls fields, casts, arrows, projectiles, wall tiles, actors and labels at actual bounds',()=>{
 const {ctx,log}=recordingCanvas(),camera={x:0,y:0},metrics={};
 const a=(x,y,name)=>({x,y,name,life:1,maximumLife:1});
 const state={zone:'practice',player:{x:1,y:1},enemies:[a(0,16.7,'靠邊可見'),a(0,18,'太低'),a(26.9,3,'靠右可見'),a(40,3,'太遠')],
  fields:[{x:27,y:0,radius:1},{x:40,y:0,radius:1}],enemyCasts:[{x:40,y:1,radius:1}],enemyArrows:[{x:40,y:1}],projectiles:[{x:40,y:1}]};
 drawGreybox(ctx,state,camera,metrics);
 const labels=log.filter(([op])=>op==='fillText').map(a=>a[3][0]);
 assert.ok(labels.includes('靠邊可見')&&labels.includes('靠右可見'));
 assert.ok(!labels.includes('太低')&&!labels.includes('太遠'));
 assert.equal(metrics.enemyActors,2);
 assert.deepEqual(metrics.hazards,{considered:5,drawn:1});
 assert.equal(metrics.drawCalls,log.length-1);
 for(const [,color,,r] of log.filter(([op])=>op==='fillRect'||op==='strokeRect')){
  if(!['#444a4a','#30393d','#51595a','#657478'].includes(color))continue;
  const [x,y,w,h]=r;assert.ok(x+w+.5>=-100&&x-.5<=1060&&y+h+.5>=-100&&y-.5<=640);
 }
});

test('map preferences recover from malformed JSON and a storage permission exception',async()=>{
 const {loadMapSettings,saveMapSettings}=await import('../map-settings.mjs');
 const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 try{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>'{broken'}});
  assert.deepEqual(loadMapSettings(),normalizeMapSettings());
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw new Error('denied');}});
  assert.deepEqual(loadMapSettings(),normalizeMapSettings());
  assert.doesNotThrow(()=>saveMapSettings(normalizeMapSettings()));
 }finally{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage;}
});
