import test from 'node:test';
import assert from 'node:assert/strict';
import {ModifierStore} from './modifiers.mjs';
import {rangerHooks} from './ranger.mjs';
import {stepWorld} from './game-loop.mjs';
import {gemById} from './projectile-catalog.mjs';
import {weaponStats} from './weapon.mjs';

const flat=(stat,value)=>({stat,kind:'flat',value});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b);
const player={id:'player',x:0,y:0,attackRange:6,life:50,maximumLife:100,mana:100,maximumMana:100,accuracy:1000,
 combatRecovery:{life:{killFlat:3}}};
const foe=(id,x,y,life)=>({id,x,y,life,maximumLife:life,speed:0,evasion:0,radius:.15,attackRange:0});
test('D: a converted critical arrow proliferates its ignite, the neighbouring death grants a charge and 3 life once',()=>{
 const modifiers=new ModifierStore();
 modifiers.replace('build',[{stat:'damageConversion',kind:'conversion',from:'physical',to:'fire',value:1},
  {...flat('chargeKill',1),charge:'power'}]);
 const active={id:'single-arrow',name:'箭',tags:['attack','projectile','bow'],weaponTypes:['Bow'],sourceKey:'arrow',cost:0};
 const weapon=weaponStats({damage:{physical:[100,100]},attacksPerSecond:1,criticalChance:1});
 const hooks=rangerHooks({modifiers,active,supports:[gemById.get('field-proliferation')],weapon,random:()=>.2});
 let w={player,enemies:[foe('carrier',1,0,500),foe('neighbour',1,1,3),foe('outside',1,3,500)],projectiles:[]};
 const events=[];
 for(let n=0;n<25;n++){w=stepWorld(w,.02,hooks);events.push(...w.events.filter(e=>e.id));}
 const hit=events.find(e=>e.type==='onHit');
 near(hit.damage,150);assert.equal(events.filter(e=>e.type==='onHit').length,1);
 const ignite=events.find(e=>e.ailment==='ignite');near(ignite.effect,135);
 const kill=events.filter(e=>e.type==='onKill');assert.equal(kill.length,1);assert.equal(kill[0].target,'neighbour');
 assert.equal(kill[0].kind,'dot');assert.equal(kill[0].rootId,hit.rootId);
 const charge=events.find(e=>e.type==='onChargeGain');assert.equal(charge.parentId,kill[0].id);
 assert.equal(hooks.charges.snapshot(w.time).power,1);near(w.player.life,53);near(w.enemies.find(e=>e.id==='outside').life,500);
});
test('death spread creates one independent ignite on a living neighbour with the original expiry; immunity excludes another',()=>{
 const modifiers=new ModifierStore();modifiers.replace('source',[flat('igniteSpreadOnKill',2)]);
 const dead={...foe('dead',0,0,0),ignites:[{rate:50,start:0,end:2,origin:{rootId:21,skill:'arrow'}}]};
 let w=stepWorld({time:1,player,enemies:[dead,foe('live',1,0,100),{...foe('immune',1,1,100),ailmentImmunity:['ignite']}],projectiles:[]},.02,{modifiers});
 const live=w.enemies.find(e=>e.id==='live');assert.equal(live.ignites.length,1);assert.equal(live.ignites[0].end,2);
 assert.equal(w.enemies.find(e=>e.id==='immune').ignites.length,0);
 live.x=10;w=stepWorld(w,.02,{modifiers});near(w.enemies.find(e=>e.id==='live').life,99);
});
test('cold hit can ignite only with an eligible damage source; cold resistance mitigates the hit and fire resistance mitigates the burn',()=>{
 const modifiers=new ModifierStore(),h=rangerHooks({modifiers,supports:[],random:()=>.2});
 const target={...foe('frozen',0,1,500),defence:{resistances:{cold:.5,fire:.75}}};
 const p={skill:{id:'cold',source:'spell',active:{},baseDamage:{cold:100},context:{tags:['spell','cold']},criticalChance:1},
  rolls:{critical:0,confirmation:0,ignite:0,block:1}};
 assert.equal(h.onImpact(target,p,0,player).ignites.length,0);
 modifiers.replace('skill:exception',[{...flat('igniteEligibleDamageType',1),damageType:'cold'}]);
 const next=h.onImpact(target,p,0,player);near(next.life,425);near(next.ignites[0].rate,135);
 const w=stepWorld({player,enemies:[next],projectiles:[]},.02);
 near(next.life-w.enemies[0].life,135*.25*.02);
});

test('proliferating freeze prevents a neighbouring claw and expires without creating another carrier',()=>{
 const aff={...foe('carrier',1,0,100),elementalAilments:[{type:'freeze',effect:1,end:1,radius:1}]};
 const claw={...foe('claw',.1,0,100),accuracy:1000,attackRange:.5,attack:{source:'attack',attacksPerSecond:1,baseDamage:{physical:10}}};
 const tick=(time,immune=false)=>stepWorld({time,player,enemies:[aff,{...claw,ailmentImmunity:immune?['freeze']:[]}],projectiles:[]},.02,{modifiers:new ModifierStore(),enemyModifiers:new ModifierStore(),random:()=>.9});
 near(tick(.2).player.life,50);near(tick(1).player.life,40);near(tick(.2,true).player.life,40);
 assert.ok(!tick(.2).enemies.find(e=>e.id==='claw').elementalAilments?.length);
});
