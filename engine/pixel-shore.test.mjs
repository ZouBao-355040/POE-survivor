import test from 'node:test';
import assert from 'node:assert/strict';
import {pixelGround,registerCoastArt} from '../pixel-art.mjs';
test('beach camera covers portrait edges with two-dimensional texture at the natural pixel scale',()=>{
 const img={width:832,height:416};
 registerCoastArt('coast',img);
 for(const [width,height,zone,theme,y] of [
  [385,720,'beach',null,-5],[385,720,'beach',null,5],[850,390,'trial','coast',-9],[850,390,'trial','coast',9]
 ]){
  const draws=[],nop=()=>{},ctx={save:nop,restore:nop,translate:nop,scale:nop,fillRect:nop,drawImage:(...args)=>draws.push(args)};
  pixelGround(ctx,{width,height,player:{x:0,y},scale:Math.min(width,height)/23,zone,theme,time:0});
  const edge=draws.filter(a=>a.length===9);
  assert.ok(edge.length>0);
  assert.ok(draws.some(a=>a.length===5));
  for(const [source,sx,sy,sw,sh,dx,dy,dw,dh] of edge){
   assert.equal(source,img);
   assert.ok(sy>=0&&sy+sh<=img.height&&sh>1);
   assert.ok(Math.abs((dh/sh)/(dw/sw)-1)<.08,'edge extends art without stretching it vertically');
  }
 }
});
