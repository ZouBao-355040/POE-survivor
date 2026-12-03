import test from 'node:test';
import assert from 'node:assert/strict';
import {beginExploration,stepTrial} from './campaign.mjs';
import {coastPoint,coastTile,coastFloor,coastPacks,coastTier,coastCameraTarget,inCoastArena,recordCoastExploration,slideOnCoast} from './coast-layout.mjs';
import {aspectFit,worldPoint} from '../greybox-view.mjs';
import {normalizeMapSettings,loadMapSettings,saveMapSettings} from '../map-settings.mjs';

const base={zone:'town',player:{x:0,y:0,speed:4,life:70,maximumLife:70},progression:{level:1},gold:0};
function coast(random=()=>.4){return beginExploration(base,undefined,{random});}
test('even the shortest eight-direction tile route to the arena takes over 25 seconds',()=>{
 const best=new Map(),queue=[[0,7,53]];
 while(queue.length){
  queue.sort((a,b)=>b[0]-a[0]);
  const [distance,x,y]=queue.pop(),key=y*85+x;
  if(best.has(key))continue;
  best.set(key,distance);
  if(inCoastArena(coastPoint([x,y]))){assert.ok(distance*1.2/base.player.speed>25);return;}
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if((dx||dy)&&coastFloor(x+dx,y+dy)&&!best.has((y+dy)*85+x+dx))
   queue.push([distance+Math.hypot(dx,dy),x+dx,y+dy]);
 }
 assert.fail('arena unreachable');
});
test('all rarity templates spawn within floor and outside the safe circle',()=>{
 for(const [rolls,kind,count] of [[[.9,.9],'normal',6],[[.1,.1,.1],'magic',3],[[.1,.9],'rare',5]]){
  let i=0;const s=coast(()=>rolls[i++%rolls.length]);
  assert.equal(s.encounter.packs.length,10);
  for(const [n,p] of s.encounter.packs.entries()){
   assert.deepEqual({x:p.x,y:p.y},coastPacks[n]);assert.equal(p.rarity,kind);assert.equal(p.enemies.length,count);
   assert.equal(p.enemies.filter(e=>e.hasteAura).length,kind==='rare'?1:0);
   assert.ok(p.enemies.every(e=>Math.hypot(e.x,e.y)>7.2&&coastFloor(...coastTile(e))));
  }
 }
});
test('camera clamps, fitted input maps back to the same world point and circle slides along walls',()=>{
 const lo=coastCameraTarget({x:-999,y:-999}),hi=coastCameraTarget({x:999,y:999});
 assert.equal((hi.x-lo.x)*40,3120);assert.equal((hi.y-lo.y)*40,2580);
 for(const [w,h] of [[960,540],[850,390],[1280,800]]){
  const fit=aspectFit(w,h),pos=worldPoint(fit.left+40*fit.scale,fit.top+80*fit.scale,fit,lo);
  assert.equal(pos.x,lo.x+1);assert.equal(pos.y,lo.y+2);
 }
 const edge=coastPoint([41,55]),next=slideOnCoast(edge,{x:edge.x+.1,y:edge.y+.5});
 assert.equal(next.x,edge.x+.1);assert.equal(next.y,edge.y);
});
test('exploration is monotonic and stationary frames reuse the record',()=>{
 const a=recordCoastExploration(null,{x:0,y:0}),b=recordCoastExploration(a,coastPacks[0]);
 assert.equal(recordCoastExploration(a,{x:.1,y:0}),a);assert.ok(b.cells.length>a.cells.length);assert.ok(a.cells.every(c=>b.cells.includes(c)));
});
test('offscreen impacts chain, split and settle kills inside active region',()=>{
 for(const mode of ['chain','split']){
  let s=coast();s.encounter={...s.encounter,packs:[]};
  s.enemies=[20,21,22].map((x,i)=>({id:'target-'+i,x,y:0,life:5,maximumLife:5,radius:.2}));
  assert.equal(coastTier(s.enemies[0],s.player,s.encounter.camera),'active');
  s.projectiles=[{x:19,y:0,dx:1,dy:0,speed:100,remainingRange:10,[mode]:2}];
  const next=stepTrial(s,.05,{onImpact:e=>({...e,life:0})});
  assert.ok(next.events.filter(e=>e.type==='kill').length>=2);
  assert.equal(new Set(next.events.filter(e=>e.type==='kill').map(e=>e.target)).size,next.events.filter(e=>e.type==='kill').length);
 }
});
test('sleep preserves damage and resumes the remaining DoT after time away',()=>{
 let s=coast();s.encounter={...s.encounter,packs:[]};
 const target={id:'sleeper',x:54,y:0,life:30,maximumLife:30,dots:[{type:'chaos',rate:2,start:0,end:4}],engaged:true};
 s.enemies=[target];s=stepTrial(s,.05);
 assert.equal(s.enemies.length,0);assert.equal(s.encounter.sleeping[0].life,30);
 s={...s,time:20,player:{...s.player,x:35}};
 s=stepTrial(s,.05);assert.equal(s.enemies[0].dots[0].end,24);assert.ok(s.enemies[0].life<30);assert.equal(s.enemies[0].engaged,true);
});
test('map controls validate individually and tolerate denied storage',()=>{
 assert.deepEqual(normalizeMapSettings(),{terrain:10,wall:55,marker:90,zoom:100});
 assert.deepEqual(normalizeMapSettings({terrain:0,wall:100,marker:20,zoom:150}),{terrain:0,wall:100,marker:20,zoom:150});
 assert.deepEqual(normalizeMapSettings({terrain:81,wall:20,marker:null,zoom:'100'}),{terrain:10,wall:20,marker:90,zoom:100});
 assert.doesNotThrow(()=>saveMapSettings({}));assert.deepEqual(loadMapSettings(),normalizeMapSettings());
});
test('physical displacement has equal magnitude on axes and diagonals',()=>{
 for(const dir of [{x:1,y:0},{x:0,y:1},{x:1,y:1}]){
  const s=stepTrial(coast(),.05,{direction:dir});
  assert.ok(Math.abs(Math.hypot(s.player.x,s.player.y)-.2)<1e-9);
 }
});
test('camera follows the same stationary target at 20 and 50 simulation steps per second',()=>{
 const track=dt=>{
  let s=coast();s.player={...s.player,...coastPacks[1]};
  for(let i=0;i<Math.round(1/dt);i++)s=stepTrial(s,dt);
  return s.encounter.camera;
 };
 const a=track(.05),b=track(.02);
 assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<1e-9);
});
test('an active offscreen monster waits until hit and drops gold and XP once',()=>{
 let s=coast();s.encounter={...s.encounter,packs:[]};
 s.enemies=[{id:'waiting',name:'測試怪',x:20,y:0,speed:2,life:5,maximumLife:5,radius:.2,experienceReward:10}];
 s=stepTrial(s,.05);assert.equal(s.enemies[0].x,20);assert.equal(s.enemies[0].engaged,false);
 const shoot=damage=>{
  s.projectiles=[{x:19,y:0,dx:1,dy:0,speed:100,remainingRange:4}];
  s=stepTrial(s,.05,{onImpact:e=>({...e,life:e.life-damage}),experienceRequired:()=>100});
 };
 shoot(1);assert.equal(s.enemies[0].engaged,true);
 s=stepTrial(s,.05);assert.ok(s.enemies[0].x<20);
 shoot(4);assert.equal(s.enemies.length,0);assert.equal(s.goldDrops.length,1);assert.equal(s.progression.experience,10);
 s=stepTrial(s,.05);assert.equal(s.goldDrops.length,1);assert.equal(s.events.filter(e=>e.type==='kill').length,0);
});
test('drawing order follows feet, retains same-Y order and tests visual height at the lower edge',async()=>{
 const {drawGreybox}=await import('../greybox-view.mjs');
 const labels=[];
 const ctx=new Proxy({fillText:text=>labels.push(text)},{get:(obj,key)=>obj[key]??(()=>{})});
 drawGreybox(ctx,{zone:'practice',player:{x:0,y:2},enemies:[
  {x:0,y:3,name:'前方'},{x:0,y:1,name:'同高甲'},{x:0,y:1,name:'同高乙'},
  {x:0,y:16.5,name:'上半身可見'},{x:0,y:19,name:'剔除'}
 ]},{x:0,y:0});
 assert.deepEqual(labels,['同高甲','同高乙','遊俠','前方','上半身可見']);
});
