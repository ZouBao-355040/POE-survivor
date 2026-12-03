import test from 'node:test';
import assert from 'node:assert/strict';
import {ModifierStore} from './modifiers.mjs';
test('additive increased and multiplicative more',()=>{
 const s=new ModifierStore();
 s.replace('tree',[{stat:'attackSpeed',kind:'increased',value:.2}]);
 s.replace('gloves',[{stat:'attackSpeed',kind:'increased',value:.15}]);
 s.replace('support',[{stat:'attackSpeed',kind:'more',value:.25}]);
 assert.ok(Math.abs(s.calculate(1.5,'attackSpeed')-2.53125)<1e-10);
 s.remove('support');assert.ok(Math.abs(s.calculate(1.5,'attackSpeed')-2.025)<1e-10);
});
test('scope and conditions',()=>{
 const s=new ModifierStore();
 s.replace('tree',[{stat:'damage',kind:'increased',value:.5,tags:['attack'],conditions:{moving:true}}]);
 assert.equal(s.calculate(100,'damage'),100);
 assert.equal(s.calculate(100,'damage',{tags:['attack'],conditions:{moving:true}}),150);
 assert.equal(s.calculate(100,'damage',{tags:['spell'],conditions:{moving:true}}),100);
});
test('generic and specific increases combine',()=>{
 const s=new ModifierStore();
 s.replace('tree',[{stat:'damage',kind:'increased',value:.2},{stat:'projectileDamage',kind:'increased',value:.3}]);
 assert.equal(s.calculate(100,['damage','projectileDamage']),150);
});

test('derived combat stats use actual upstream values, floor periods, caps, priorities and cycle checks',()=>{
 const m=new ModifierStore();
 m.replace('equipment',[
  {stat:'attackSpeed',kind:'increased',fromStat:'accuracy',per:100,value:.1},
  {stat:'criticalChance',kind:'flat',fromStat:'evasion',per:10,value:.01},
  {stat:'evasion',kind:'cap',value:35}
 ]);
 const base={accuracy:249,evasion:90,criticalChance:.05,attackSpeed:2};
 const values=m.resolveStats(base,{},v=>v);
 assert.equal(values.attackSpeed,2.4);assert.equal(values.criticalChance,.08);
 m.replace('cycle',[{stat:'accuracy',kind:'flat',fromStat:'attackSpeed',value:1}]);
 assert.throws(()=>m.resolveStats(base),/Cyclic stat dependency/);
 m.remove('cycle');
 m.replace('rules',[{stat:'evasion',kind:'override',value:100},{stat:'evasion',kind:'override',priority:2,value:20}]);
 assert.equal(m.resolveStats(base).evasion,20);
 m.replace('disabled',[{stat:'evasion',kind:'prohibit',value:1}]);
 assert.equal(m.resolveStats(base).evasion,0);
});
test('tag unions and exclusions apply once, reduced and less have distinct units',()=>{
 const m=new ModifierStore();
 m.replace('map',[{stat:'damage',kind:'reduced',value:.25,anyTags:['spell','cold'],excludeTags:['minion']},
  {stat:'damage',kind:'less',value:.2,tags:['cold']}]);
 assert.equal(m.calculate(100,'damage',{tags:['spell','cold']}),60);
 assert.equal(m.calculate(100,'damage',{tags:['spell','cold','minion']}),80);
 assert.throws(()=>m.replace('bad',[{stat:'damage',kind:'unsupported',value:0}]),/Invalid modifier/);
});
