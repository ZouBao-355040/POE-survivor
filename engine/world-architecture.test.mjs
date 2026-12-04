import test from 'node:test';
import assert from 'node:assert/strict';
import {actOne,sideAreas} from './act-one.mjs';
import {prisonTrial} from './ascendancy-trial.mjs';
import {beginExploration,stepTrial,stepBeach} from './campaign.mjs';
import {coastGrid,coastPoint,coastTile,inCoastArena,recordFieldExploration} from './coast-layout.mjs';
import {canStandInField,constrainField,fieldBounds,fieldCamera,fieldFloor,followFieldCamera} from './field-space.mjs';
import {openExplorationChest,pickFieldEntry} from './field-loot.mjs';
import {GemInventory} from './gem-inventory.mjs';
import {newTownServices} from './town-services.mjs';
import {atWaypoint,touchWaypoint,waypointRouteIndex} from './waypoints.mjs';
import {strandRoute} from './twilight-strand.mjs';
import {aspectFit,worldPoint} from '../greybox-view.mjs';

const town={zone:'town',time:0,player:{x:0,y:0,speed:4,life:100,maximumLife:100,mana:58,maximumMana:58},
 progression:{level:1,experience:0},gold:0,enemies:[],projectiles:[]};
const beach={...town,zone:'beach'};
const armed=state=>({...state,encounter:{...state.encounter,packs:[]}});
const start=rules=>beginExploration(town,rules,{random:()=>.45});
const campaign=[...actOne,...sideAreas,prisonTrial];
const fields=[beach,{...town,zone:'practice',practice:true},...campaign.map(start)];
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} ≠ ${expected}`);
const key=([x,y])=>x+','+y;
function distances(state,{diagonal=false,dest}={}){
 const a=coastTile(state.player),seen=new Map(),pending=[[0,...a]];
 while(pending.length){
  if(diagonal)pending.sort((l,r)=>r[0]-l[0]);
  const [distance,x,y]=diagonal?pending.pop():pending.shift(),id=key([x,y]);
  if(seen.has(id))continue;
  seen.set(id,distance);
  if(dest?.(x,y))return distance;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
   if(!i&&!j||!diagonal&&i&&j||seen.has(key([x+i,y+j]))||!fieldFloor(state,x+i,y+j))continue;
   pending.push([distance+Math.hypot(i,j),x+i,y+j]);
  }
 }
 return seen;
}

test('all 18 combat spaces use the same circle, tile scale and fixed camera envelope',()=>{
 assert.deepEqual([coastGrid.pixelsPerMetre,coastGrid.tile*coastGrid.pixelsPerMetre,coastGrid.playerRadius*2*coastGrid.pixelsPerMetre],[40,48,16]);
 assert.equal(fields.length,18);
 for(const state of fields){
  const bounds=fieldBounds(state),min=fieldCamera(state,{x:-1e6,y:-1e6}),max=fieldCamera(state,{x:1e6,y:1e6});
  for(const [axis,lo,hi,span] of [['x',bounds.left,bounds.right,24],['y',bounds.top,bounds.bottom,13.5]]){
   if(hi-lo>=span){near(min[axis],lo);near(max[axis],hi-span);}
   else {near(min[axis],(lo+hi-span)/2);near(max[axis],min[axis]);}
  }
  const initial=fieldCamera(state);
  const p={x:1e6,y:0};
  let a=initial,b=initial;
  for(let i=0;i<20;i++)a=followFieldCamera(state,p,a,.05);
  for(let i=0;i<50;i++)b=followFieldCamera(state,p,b,.02);
  near(a.x,b.x);near(a.y,b.y);
  const tx=coastTile(state.player);
  assert.ok(fieldFloor(state,...tx));
  const graph=distances(state);
  const [x,y]=[...graph.keys()].map(p=>p.split(',').map(Number)).find(([x,y])=>!fieldFloor(state,x,y+1));
  const point=coastPoint([x,y]);
  assert.equal(canStandInField(state,{...point,y:point.y+.44}),false);
  assert.equal(canStandInField(state,{...point,y:point.y+.34}),true);
  const blocked=constrainField(state,point,{x:point.x,y:point.y+.44});
  assert.deepEqual(blocked,point);
 }
});

test('non-Coast exploration stores only reachable floor and does not reveal across a false walkable island',()=>{
 for(const state of fields.filter(s=>s.encounter?.layout!=='coast')){
  const graph=distances(state);
  const [x,y]=[...graph.keys()].map(p=>p.split(',').map(Number)).find(([x,y])=>!fieldFloor(state,x,y-1));
  const edge=coastPoint([x,y]),record=recordFieldExploration(null,edge,(a,b)=>fieldFloor(state,a,b));
  assert.ok(record.cells.includes(key([x,y])));
  assert.ok(!record.cells.includes(key([x,y-1])));
  assert.ok(record.cells.every(p=>fieldFloor(state,...p.split(',').map(Number))));
 }
 const floor=(x,y)=>y===53&&(x===7||x===9);
 assert.deepEqual(recordFieldExploration(null,{x:0,y:0},floor).cells,['7,53']);
});

test('every authored chapter landmark, branch destination and programmed monster start is reachable',()=>{
 const strand=distances(beach);
 for(const k of ['weapon','exile','supportChest','hillock','gate'])assert.ok(strand.has(key(coastTile(strandRoute[k]))),k);
 for(const rules of campaign){
  const s=start(rules),e=s.encounter,graph=distances(s);
  for(const loc of [e.exit,e.waypoint,e.branch,e.bossPosition,e.questItem,e.ascendancy?.plaque,e.fairgravesPosition,...e.glyphs,...s.lootChests,...e.packs.flatMap(p=>p.enemies)].filter(Boolean)){
   assert.ok(graph.has(key(coastTile(loc))),`${rules.id}: ${JSON.stringify(loc)}`);
   assert.ok(canStandInField(s,loc,coastGrid.playerRadius),`${rules.id}: ${loc.x},${loc.y}`);
  }
  if(e.waypoint){
   const at={...s,player:{...s.player,...e.waypoint}};
   assert.equal(atWaypoint(s),false);
   assert.equal(atWaypoint(at),true);
   const unlocked=touchWaypoint(at);
   assert.equal(waypointRouteIndex(unlocked,e.stageId),actOne.indexOf(rules));
  }
  if(e.branch)assert.ok(campaign.some(area=>area.id===e.branch.id&&area.parent===rules.id));
 }
});

test('three preplaced Coast dead ends are reached by level-one walking and yield exactly one currency pickup each',t=>{
 const goals=[[25,60],[29,31],[43,14]],anchors=[[25,53],[29,39],[43,22]];
 const routes=[[],[[40,53],[40,39]],[[40,53],[40,39],[12,39],[12,22]]];
 const inventory=new GemInventory();
 let items=newTownServices();
 let s=armed(start(actOne[0]));
 assert.equal(s.lootChests.length,3);
 const walk=(state,tiles)=>{
  for(const tile of tiles){
   const to=coastPoint(tile);
   for(let n=0;Math.hypot(to.x-state.player.x,to.y-state.player.y)>.1&&n<1600;n++){
    state=stepTrial(state,.02,{direction:{x:to.x-state.player.x,y:to.y-state.player.y}});
   }
   assert.ok(Math.hypot(to.x-state.player.x,to.y-state.player.y)<=.1,`could not walk to ${tile}`);
  }
  return state;
 };
 for(let i=0;i<goals.length;i++){
  s=walk(s,[[7,53],...routes[i],anchors[i],goals[i]]);
  const chest=s.lootChests.find(c=>key(coastTile(c))===key(goals[i]));
  assert.ok(chest&&['點金石','富豪石'].includes(chest.orb));
  const opened=openExplorationChest(s);
  assert.equal(opened.lootChests.length,s.lootChests.length-1);
  assert.equal(openExplorationChest(opened),opened);
  const picked=pickFieldEntry(opened,items,inventory,opened.fieldDrops[0].floorId);
  assert.ok(picked);
  assert.equal(picked.state.fieldDrops.length,0);
  items=picked.town;
  s=walk(picked.state,[anchors[i],...routes[i].reverse(),[7,53]]);
 }
 assert.deepEqual(items.carriedOrbs,{'點金石':2,'富豪石':1});
 const shortest=distances(s,{diagonal:true,dest:(x,y)=>inCoastArena(coastPoint([x,y]))})*coastGrid.tile/town.player.speed;
 assert.ok(shortest>25,`shortest lower bound: ${shortest} seconds`);
 t.diagnostic(`Coast: shortest lower bound ${shortest.toFixed(3)} seconds at 4 m/s; rewards: 2 Orb of Alchemy, 1 Regal Orb`);
 s=walk(s,[[40,53],[40,39],[12,39],[12,22],[56,22],[56,10],[73,10]]);
 assert.equal(s.encounter.phase,'boss');
 assert.equal(s.enemies.filter(e=>e.id==='coast-boss').length,1);
 assert.equal(s.lootChests.length,0);
});

test('orthographic input, movement, terrain collision and projectile impact agree at 30/60/120 FPS and different aspects',t=>{
 const run=(w,h,fps,visualHeight)=>{
  const p={...town.player,visualHeight},target={id:'dummy',life:20,maximumLife:20,x:8,y:0,radius:.25,speed:0,visualHeight};
  let s={...beach,player:p,enemies:[target],projectiles:[{x:1,y:0,dx:1,dy:0,speed:20,remainingRange:9}]},ticks=0,hit;
  const mapped=(dx,dy,camera)=>{
   const fit=aspectFit(w,h);
   const position=worldPoint(fit.left+fit.scale*(s.player.x+dx-camera.x)*40,
    fit.top+fit.scale*(s.player.y+dy-camera.y)*40,fit,camera);
   return {x:Math.round(position.x-s.player.x),y:Math.round(position.y-s.player.y)};
  };
  for(let i=1;i<=fps*4;i++){
   // Browser simulation uses a fixed 20 ms step; only the number of steps per drawn frame varies.
   while(ticks<Math.floor(i*50/fps)){
    const direction=ticks<50?mapped(1,0,fieldCamera(s)):mapped(0,-1,fieldCamera(s));
    s=stepBeach(s,.02,{direction,onImpact:e=>({...e,life:e.life-7})});
    hit??=s.events.find(e=>e.type==='impact');
    ticks++;
    if(ticks===50)near(s.player.x,4);
   }
  }
  assert.equal(s.enemies[0].life,13);
  assert.equal(hit?.target,'dummy');
  near(hit.x,8);
  assert.ok(canStandInField(s,s.player));
  assert.ok(!canStandInField(s,{...s.player,y:s.player.y-.08}));
  return {x:s.player.x,y:s.player.y,ticks,hit:hit.target,damage:hit.damage,life:s.enemies[0].life};
 };
 const result=run(1280,800,30,0);
 assert.deepEqual(run(850,390,60,80),result);
 assert.deepEqual(run(390,850,120,300),result);
 t.diagnostic(JSON.stringify(result));
});

test('rare haste covers its own nearby minions; a sleeping ranged windup resumes with its original remaining time',async()=>{
 const {stepWorld}=await import('./game-loop.mjs');
 const {ModifierStore}=await import('./modifiers.mjs');
 const field=start(actOne[1]),update=(s,dt=.05)=>stepWorld(s,dt,{enemyModifiers:new ModifierStore()});
 const minion={id:'minion',x:5,y:0,life:15,maximumLife:15,speed:2,packId:1};
 const aura={...minion,id:'rare',hasteAura:true,x:6};
 near(5-update({...field,enemies:[minion,aura]}).enemies[0].x,.115);
 near(5-update({...field,enemies:[minion,{...aura,packId:2}]}).enemies[0].x,.1);
 const caster={...minion,x:42,speed:0,id:'caster'};
 const cast={source:caster.id,x:42,y:0,impactAt:1,radius:1,damage:3};
 let s=update({...field,enemies:[caster],enemyCasts:[cast]});
 for(let i=0;i<39;i++)s=update(s);
 assert.equal(s.fieldSleeping.length,1);assert.equal(s.enemyCasts.length,1);
 s=update({...s,player:{...s.player,x:42}});
 near(s.enemyCasts[0].impactAt,3);assert.equal(s.fieldSleeping.length,0);
});
