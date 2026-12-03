import test from 'node:test';
import assert from 'node:assert/strict';
import {createCampaign,settleTown,interactOnStrand} from './campaign-commands.mjs';
import {ModifierStore} from './modifiers.mjs';
import {gameRandom} from './random.mjs';
import {strandRoute} from './twilight-strand.mjs';
import {drawGreybox} from '../greybox-view.mjs';

test('opening banked XP grants natural life immediately on town arrival; preset support chest only opens once',()=>{
 const mods=new ModifierStore(),rng=gameRandom(12);
 const {state,townItems,inventory}=createCampaign([],mods);
 const atChest={...state,player:{...state.player,...strandRoute.supportChest}};
 const opened=interactOnStrand(atChest,townItems,'support');
 assert.equal(opened.state.fieldDrops.length,1);
 assert.equal(interactOnStrand(opened.state,townItems,'support'),null);
 const cleared={...opened.state,beachXP:100,gateOpen:true,player:{...state.player,...strandRoute.gate}};
 const town=settleTown(cleared,townItems,inventory,mods,rng);
 assert.equal(town.state.progression.level,3);
 assert.equal(town.state.progression.passivePoints,2);
 assert.equal(town.state.player.maximumLife,state.player.maximumLife+24);
 assert.equal(town.state.player.life,town.state.player.maximumLife);
 assert.equal(cleared.progression.level,1);
});

test('drawing frozen engine state at two camera positions preserves all gameplay values',()=>{
 const {state}=createCampaign([],new ModifierStore());
 const freeze=value=>{
  if(value&&typeof value==='object'&&!Object.isFrozen(value)){
   Object.freeze(value);Object.values(value).forEach(freeze);
  }
 };
 const before=JSON.stringify(state);freeze(state);
 const ctx=new Proxy({},{get:(obj,key)=>obj[key]??(()=>{})});
 drawGreybox(ctx,state,{x:0,y:0});drawGreybox(ctx,state,{x:10,y:10});
 assert.equal(JSON.stringify(state),before);
});
