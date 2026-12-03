const quests=Object.freeze([
 {id:'enemy-at-gate',name:'大門口的敵人',npc:'塔格拉',flag:'hillock',text:'擊敗絕望岩灘的西拉克。',gem:'split-arrow'},
 {id:'mercy-mission',name:'醫者之心',npc:'奈莎',flag:'medicine',text:'到海潮孤島擊敗酷寒之使，取回醫藥箱。',flask:true},
 {id:'breaking-eggs',name:'打破鳥蛋',npc:'塔格拉',flag:'glyphs',text:'在炙熱鹽沼找到三枚雕紋並開啟海潮地穴。',gem:'shrapnel-ballista'},
 {id:'dirty-job',name:'腐水之息',npc:'塔格拉',flag:'fetid-cleared',text:'清除惡水池所有怪物。',refund:2},
 {id:'dweller',name:'黑淵危機',npc:'塔格拉',flag:'dweller',text:'擊敗水聲之淵的深淵巨蟹。',passive:1},
 {id:'caged-brute',name:'衝出監牢',npc:'塔格拉',flag:'brutus',text:'擊敗布魯特斯並開啟監獄大門。',gem:'pierce'},
 {id:'marooned',name:'被放逐的水手',npc:'畢斯特',flag:'fairgraves',text:'取回不滅之火，回魅影船墓對付費爾船長。',passive:1},
 {id:'siren',name:'海妖之歌',npc:'奈莎',flag:'merveil',text:'擊敗怨忿之窟深處的莫薇兒。',gem:'ice-shot'},
 {id:'way-forward',name:'開路先鋒',npc:'塔格拉',flag:'western-road',text:'第二章在西部密林打通帝王之路後才能回報。',passive:1,deferred:true},
]);
export const actOneQuests=quests;
const sourceFlags=[...quests.filter(q=>!q.deferred).map(q=>q.flag),'allflame'];
const getFlags=q=>Array.isArray(q?.flags)?q.flags:[];
const getClaims=q=>Array.isArray(q?.claimed)?q.claimed:[];
export function normalizeQuests(q){
 const flags=sourceFlags.filter(flag=>getFlags(q).includes(flag));
 const claimed=quests.filter(v=>!v.deferred&&flags.includes(v.flag)&&getClaims(q).includes(v.id)).map(v=>v.id);
 return {flags,claimed};
}
export const questPassivePoints=q=>quests.reduce((n,x)=>n+(getClaims(q).includes(x.id)?(x.passive??0):0),0);
export const questRefundPoints=q=>quests.reduce((n,x)=>n+(getClaims(q).includes(x.id)?(x.refund??0):0),0);
export function questState(q,id){
 const quest=quests.find(x=>x.id===id);
 if(!quest||quest.deferred)return 'locked';
 return getClaims(q).includes(id)?'claimed':getFlags(q).includes(quest.flag)?'ready':'open';
}
export function trackQuestEvents(current,stage,events){
 const prev=normalizeQuests(current),flags=new Set(prev.flags);
 for(const ev of events){
  if(ev.type==='quest-item'&&ev.id==='allflame'&&stage==='graveyard-cave')flags.add('allflame');
  if(ev.type==='kill'&&ev.target==='hillock'&&stage==='beach')flags.add('hillock');
  if(ev.type==='kill'&&ev.target==='fairgraves'&&stage==='ship-graveyard'&&flags.has('allflame'))flags.add('fairgraves');
  if(ev.type==='kill'&&ev.boss&&ev.target==='coast-boss'){
   const flag={tidal:'medicine',depths:'dweller','upper-prison':'brutus','cavern-anger':'merveil'}[stage];if(flag)flags.add(flag);
  }
  if(ev.type==='trial-cleared'&&stage==='mud-flats')flags.add('glyphs');
  if(ev.type==='trial-cleared'&&stage==='fetid')flags.add('fetid-cleared');
 }
 return flags.size===prev.flags.length?prev:{...prev,flags:[...flags]};
}
export function turnInQuest(state,id,npc){
 const x=quests.find(y=>y.id===id);
 if(!x||npc!==x.npc||state.zone!=='town'||questState(state.quests,id)!=='ready')return null;
 const before=normalizeQuests(state.quests);
 return {quest:x,state:{...state,quests:{...before,claimed:[...before.claimed,id]},
  progression:{...state.progression,passivePoints:(state.progression?.passivePoints??0)+(x.passive??0),
   refundPoints:(state.progression?.refundPoints??0)+(x.refund??0)}}};
}
