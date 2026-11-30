import assert from 'node:assert/strict';
import test from 'node:test';
import {actOne} from './act-one.mjs';
import {beginExploration,openingBeach} from './campaign.mjs';
import {characterExperienceRate,regionalEnemy} from './monster-level.mjs';
import {campaignMap} from './world-map.mjs';
import {touchWaypoint,waypointRouteIndex,furthestRouteIndex} from './waypoints.mjs';
import {encodeCheckpoint,decodeCheckpoint} from './checkpoint.mjs';
import {newTownServices,equippedSocketLayout} from './town-services.mjs';
import {GemInventory} from './gem-inventory.mjs';
const town={zone:'town',player:{x:0,y:0,maximumLife:70,life:70},routeIndex:2,furthestRoute:2,waypoints:[]};
test('act-one levels reflect PoE data without adding extra required grinding maps',()=>{
 assert.deepEqual(actOne.map(x=>x.areaLevel),[2,4,5,6,7,8,9,10,11,12,13]);
 assert.ok(openingBeach().every(x=>x.monsterLevel===1));
 const early=beginExploration(town,actOne[0]),late=beginExploration(town,actOne.at(-1));
 assert.ok(early.encounter.packs.every(p=>p.enemies.every(m=>m.monsterLevel===2)));
 assert.ok(late.encounter.packs.every(p=>p.enemies.every(m=>m.monsterLevel===13)));
 const base=early.encounter.packs[0].enemies[0],stronger=regionalEnemy({...base},13);
 assert.ok(stronger.life>base.life&&stronger.attack.baseDamage.physical>base.attack.baseDamage.physical&&stronger.experienceReward>base.experienceReward);
});
test('PoE-style experience falls for monsters far above and far below, not within the safe range',()=>{
 assert.equal(characterExperienceRate(8,5),1);
 assert.equal(characterExperienceRate(8,11),1);
 assert.ok(characterExperienceRate(8,4)<1);
 assert.equal(characterExperienceRate(8,4),characterExperienceRate(8,12));
 assert.ok(characterExperienceRate(8,1)<characterExperienceRate(8,4));
 assert.equal(characterExperienceRate(16,12),1);
});
test('world map shows current area and optional routes without enabling teleport to them',()=>{
 const m=campaignMap(town);
 assert.equal(m.nodes.find(x=>x.current).id,'town');
 assert.deepEqual(m.links.filter(x=>x.side).map(x=>[x.from,x.to]),[['coast','tidal'],['mud-flats','fetid'],['passage','depths'],['ship-graveyard','graveyard-cave']]);
 assert.equal(m.nodes.filter(x=>x.destination).length,0);
 assert.equal(campaignMap({...town,waypoints:['coast','mud-flats']}).nodes.filter(x=>x.destination).map(x=>x.id).join(','),'coast');
});
test('waypoint activation needs a physical waypoint and map cannot be used as a free portal away from it',()=>{
 const stage=beginExploration({...town,waypoints:['passage']},actOne[0]);
 assert.equal(touchWaypoint(stage),stage);
 const here={...stage,player:{...stage.player,...stage.encounter.waypoint}};
 assert.equal(campaignMap(here).travel,false);
 const active=touchWaypoint(here);
 assert.deepEqual(active.waypoints,['coast','passage']);
 assert.equal(campaignMap(active).travel,true);
 assert.deepEqual(campaignMap(active).nodes.filter(z=>z.destination).map(z=>z.id),['town','passage']);
 assert.equal(waypointRouteIndex(active,'passage'),2);
 assert.equal(waypointRouteIndex({...active,player:stage.player},'passage'),null);
 const noWP=beginExploration(town,actOne[1]);assert.equal(noWP.encounter.waypoint,null);
});
test('town checkpoint remembers discoveries and furthest route even after revisiting an older map',()=>{
 const t=newTownServices({starter:true});
 const inventory=new GemInventory();inventory.setLayout(equippedSocketLayout(t));
 const s={zone:'town',routeIndex:0,furthestRoute:6,waypoints:['passage','coast','mud-flats'],gold:0,progression:{level:1}};
 const out=decodeCheckpoint(encodeCheckpoint({state:s,town:t,inventory},'0.5.34'),'0.5.34');
 assert.equal(furthestRouteIndex(s),6);
 assert.equal(out.status,'ready');assert.equal(out.routeIndex,6);
 assert.deepEqual(out.waypoints,['coast','passage']);
});
