const table={
 'maximum Life':'life','maximum Mana':'mana','maximum Energy Shield':'es','Evasion Rating':'evasion','Accuracy Rating':'accuracy','Armour':'armour',
 'Movement Speed':'move','Mana Regeneration Rate':'manaRegen','Attack Speed':'attackSpeed','Cast Speed':'castSpeed','Projectile Speed':'projectileSpeed',
 'Critical Strike Chance':'criticalChance','Damage':'damage','Physical Damage':'physicalDamage','Fire Damage':'fireDamage','Cold Damage':'coldDamage',
 'Lightning Damage':'lightningDamage','Chaos Damage':'chaosDamage','Elemental Damage':'elementalDamage','Attack Damage':'damage:attack',
 'Spell Damage':'damage:spell','Projectile Damage':'damage:projectile','Totem Damage':'damage:totem','Trap Damage':'damage:trap','Mine Damage':'damage:mine',
};
const weapon={'Bows':'bow','Wands':'wand','Claws':'claw','One Handed Swords':'one-hand-sword','One Handed Axes':'one-hand-axe'};
const types={Fire:'fire',Cold:'cold',Lightning:'lightning',Chaos:'chaos'};
const numeric=(stat,value,kind='flat')=>({stat,value,kind});
const translate={
 'maximum Life':'最大生命','maximum Mana':'最大魔力','maximum Energy Shield':'最大能量護盾','Evasion Rating':'閃避值',
 'Accuracy Rating':'命中值','Armour':'護甲','Movement Speed':'移動速度','Mana Regeneration Rate':'魔力回復率',
 'Attack Speed':'攻擊速度','Cast Speed':'施放速度','Attack and Cast Speed':'攻擊與施放速度','Projectile Speed':'投射物速度',
 'Critical Strike Chance':'暴擊率','Damage':'傷害','Physical Damage':'物理傷害','Fire Damage':'火焰傷害','Cold Damage':'冰冷傷害',
 'Lightning Damage':'閃電傷害','Chaos Damage':'混沌傷害','Elemental Damage':'元素傷害','Attack Damage':'攻擊傷害',
 'Spell Damage':'法術傷害','Projectile Damage':'投射物傷害','Totem Damage':'圖騰傷害','Trap Damage':'陷阱傷害','Mine Damage':'地雷傷害',
 Strength:'力量',Dexterity:'敏捷',Intelligence:'智慧','all Attributes':'全能力',Bows:'弓',Wands:'法杖',Claws:'爪',
 'One Handed Swords':'單手劍','One Handed Axes':'單手斧',Fire:'火焰',Cold:'冰冷',Lightning:'閃電',Chaos:'混沌'
};
export const keystones=Object.freeze({
 '31961':['resolute','堅毅之心',['擊中無法被閃避','永遠不會造成暴擊']],
 '57279':['bloodMagic','血魔法',['移除全部魔力','10% 更多最大生命','技能改為消耗與保留生命']],
 '44941':['avatarFire','火之化身',['50% 物理、冰冷、閃電傷害轉為火焰','不造成非火焰傷害']],
 '34098':['mindOverMatter','心靈昇華',['承受傷害時，40% 先由魔力承擔']],
 '50288':['ironWill','鋼鐵意志',['力量的傷害加成也套用至法術傷害']],
 '12926':['ironGrip','鋼鐵之握',['力量的傷害加成也套用至投射物攻擊']],
 '10661':['ironReflexes','霸體',['閃避全數轉換為護甲','敏捷不再提供閃避加成']],
 '56116':['magebane','法師剋星',['敏捷不再提供閃避加成','每 15 點敏捷提供 1% 法術壓抑']],
 '31703':['painAttunement','苦痛靈曲',['低血時，30% 更多法術傷害']],
 '63620':['precise','精準技巧',['命中值高於最大生命時，40% 更多攻擊傷害','永遠不會造成暴擊']],
 '11455':['chaosInoculation','異靈之體',['最大生命變為 1','免疫混沌傷害']],
 '42178':['pointBlank','零點射擊',['投射物攻擊擊中在近距離至多 30% 更多傷害，距離越遠傷害越少']],
 '41970':['ancestralBond','先祖魂約',['你無法親自用技能造成傷害','召喚圖騰上限 +1']],
 '39713':['glancing','側身之擊',['攻擊及法術格擋率加倍','格擋時仍承受 65% 擊中傷害']],
 '56075':['eldritchBattery','異能魔力',['技能魔力消耗優先花費能量護盾','能量護盾改為保護魔力','50% 更少能量護盾充能率']],
 '23950':['wickedWard','惡毒牢房',['近期開始充能時，不會因承受傷害而中斷','40% 更少能量護盾充能率']],
 '63425':['zealotsOath','狂熱誓言',['生命再生套用到能量護盾']],
 '54307':['acrobatics','移形換影',['法術壓抑機率改為一半數值的法術擊中躲避率','最多 75% 法術躲避機率']],
 '22088':['elementalOverload','元素超載',['各技能在造成暴擊後 8 秒內，元素擊中與異常狀態造成 40% 更多傷害','暴擊不再造成額外傷害，異常狀態不視作暴擊施加']],
 '39085':['elementalEquilibrium','元素之相',['元素擊中移除對應元素曝曬，對其他元素施加 −25% 抗性的曝曬']],
 '54922':['arrowDancing','箭舞',['對投射物攻擊時，閃避值加倍','對近戰攻擊時，25% 更少閃避值']],
 '11239':['windDancer','風魔舞者',['近期未被攻擊擊中時，承受 20% 更少攻擊傷害','近期被攻擊擊中時，10% 更多攻擊閃避機率，並承受 20% 更多攻擊傷害']],
 '23407':['perfectAgony','絕對受難',['異常狀態的持續傷害加成等同暴擊加成','暴擊不造成額外擊中傷害','非暴擊不能造成異常狀態']],
 '17818':['crimsonDance','緋紅舞蹈',['同一敵人最多同時承受 8 層你的流血傷害','你的流血不會因敵人移動而提高傷害，也無法被加劇','50% 更少流血傷害']],
 '21650':['eternalYouth','青春永駐',['50% 更少生命再生率','生命偷取的每秒最大總回復量減半','能量護盾充能改為回復生命']],
 '24720':['imbalancedGuard','不平衡守衛',['計算擊中減傷時，以兩倍護甲防禦','傷害減免上限為 50%，不限制抗性、格擋或法術壓抑']],
 '58556':['divineShield','聖盾',['能量護盾無法回復至高於你的護甲','每秒回復近期擊中所防止的物理傷害的 3% 作為能量護盾']],
 '35255':['ghostDance','鬼舞',['每 2 秒獲得 1 層鬼影，最多 3 層','被擊中時失去 1 層鬼影，回復等同於閃避值 3% 的能量護盾','能量護盾無法回復至高於你的閃避值']],
 '10808':['vaalPact','瓦爾冥約',['近戰傷害的生命偷取立即生效','無法透過偷取以外的方式回復生命']],
 '24426':['ghostReaver','靈能護體',['生命偷取改為能量護盾偷取','能量護盾偷取的每秒總回復上限加倍','能量護盾無法充能']],
 '19732':['theAgnostic','不可知論',['移除全部能量護盾','非滿血時每秒犧牲至多 20% 最大魔力以恢復等量生命']]
});
export function parsePassiveLine(line){
 let m;
 if(line==='Shocks you inflict spread to other Enemies within 1 metre')return [[numeric('shockProliferationRadius',1)],'感電擴散至一公尺內的敵人'];
 const charge=name=>name.toLowerCase(),ball={Frenzy:'狂怒球',Endurance:'耐力球',Power:'暴擊球'};
 if((m=line.match(/^Enemies you Curse are Hindered, with (\d+)% reduced Movement Speed$/)))return [[numeric('hinderOnCurse',+m[1]/100)],'你詛咒的敵人受到阻礙，移動速度降低 '+m[1]+'%'];
 if((m=line.match(/^\+(\d+) to (Maximum|Minimum) (Frenzy|Power|Endurance) Charges$/)))return [[numeric(charge(m[3])+m[2],+m[1])],ball[m[3]]+(m[2]==='Maximum'?'數量上限':'最低數量')+'增加 '+m[1]];
 if((m=line.match(/^(\d+)% increased (?:(Frenzy|Power|Endurance) )?Charge Duration$/)))return [[numeric((m[2]?charge(m[2]):'charge')+'Duration',+m[1]/100,'increased')],(ball[m[2]]??'能量球')+'持續時間延長 '+m[1]+'%'];
 if((m=line.match(/^(\d+)% chance to gain (?:a|an) (Frenzy|Power|Endurance) Charge on Kill$/)))return [[{...numeric('chargeKill',+m[1]/100),charge:charge(m[2])}],'擊殺時有 '+m[1]+'% 機率獲得一顆'+ball[m[2]]];
 if((m=line.match(/^(\d+)% increased (Damage|Attack Speed|Movement Speed|Critical Strike Chance) per (Frenzy|Power|Endurance) Charge$/))){
  const bonusStat={'Damage':'damage','Attack Speed':'attackSpeed','Movement Speed':'movementSpeed','Critical Strike Chance':'criticalChance'}[m[2]];
  return [[{...numeric(charge(m[3])+'PerCharge',+m[1]/100),bonusStat}],'每顆'+ball[m[3]]+'使'+({'Damage':'傷害','Attack Speed':'攻擊速度','Movement Speed':'移動速度','Critical Strike Chance':'暴擊率'}[m[2]])+'增加 '+m[1]+'%'];
 }
 const names={phasing:'迷蹤',onslaught:'猛攻',arcaneSurge:'秘能波動',blind:'致盲',intimidate:'威嚇',maim:'癱瘓',exposure:'冰冷曝曬',rage:'盛怒',fortification:'護體'};
 const trigger=(event,status,chance,target='self',extra={})=>{
  const condition=extra.conditions?.rareOrUnique?'近戰擊殺稀有或傳奇敵人':event.startsWith('Kill')?'擊殺':extra.elementHit?'以冰冷傷害擊中':event.includes('melee')?'近戰擊中':event.includes('attack')?'攻擊擊中':'擊中';
  const amount=extra.stacks?extra.stacks+' 層':'';
  return [[{stat:'status'+event,kind:'flat',value:chance,status,target,...extra}],condition+'時，'+Math.round(chance*100)+'% 機率'+(target==='enemy'?'對敵人施加':'獲得')+amount+names[status]];
 };
 if((m=line.match(/^(\d+)% chance to gain (\[Onslaught\]|Phasing) for 4 seconds on Kill$/)))return trigger('Kill',m[2]==='Phasing'?'phasing':'onslaught',+m[1]/100);
 if((m=line.match(/^(\d+)% chance to gain Arcane Surge when you Kill an Enemy$/)))return trigger('Kill','arcaneSurge',+m[1]/100);
 if((m=line.match(/^(\d+)% chance to \[Blind\] Enemies on Hit with Attacks$/)))return trigger('Hit:attack','blind',+m[1]/100,'enemy');
 if((m=line.match(/^(\d+)% chance to Intimidate Enemies for 4 seconds on Hit with Attacks$/)))return trigger('Hit:attack','intimidate',+m[1]/100,'enemy');
 if((m=line.match(/^(\d+)% chance to Maim Enemies with Main Hand Hits$/)))return trigger('Hit:attack','maim',+m[1]/100,'enemy');
 if((m=line.match(/^(\d+)% Chance to Inflict Cold Exposure on Hit with Cold Damage$/i)))return trigger('Hit','exposure',+m[1]/100,'enemy',{element:'cold',elementHit:'cold',exposure:.1});
 if((m=line.match(/^Gain (\d+) Rage on Melee Hit$/)))return trigger('Hit:melee','rage',1,'self',{stacks:+m[1]});
 if((m=line.match(/^Gain (\d+) Fortification on Melee Kill against a Rare or Unique Enemy$/)))return trigger('Kill:melee','fortification',1,'self',{stacks:+m[1],duration:6,conditions:{rareOrUnique:true}});
 if((m=line.match(/^(\d+)% increased Movement Speed while Phasing$/)))return [[numeric('movementWhilePhasing',+m[1]/100)],'迷蹤時移動速度提高 '+m[1]+'%'];
 if((m=line.match(/^(\d+)% increased (?:Effect of \[(Onslaught|Blind)\](?: on you)?|\[(Blind)\] Effect)$/)))return [[numeric((m[2]??m[3]).toLowerCase()+'Effect',+m[1]/100,'increased')],names[(m[2]??m[3]).toLowerCase()]+'效果提高 '+m[1]+'%'];
 if((m=line.match(/^(\d+)% increased (?:(Mana|Life) )?Reservation Efficiency of Skills$/))){
  const stat=m[2]?m[2].toLowerCase()+'ReservationEfficiency':'reservationEfficiency';
  return [[numeric(stat,+m[1]/100)],(m[2]==='Mana'?'魔力':m[2]==='Life'?'生命':'技能')+'保留效能提高 '+m[1]+'%'];
 }
 if((m=line.match(/^Projectiles deal (\d+)% increased Damage with Hits to targets at the start\s+of their movement, reducing to 0% as they travel farther$/)))
  return [[numeric('adjacentAnimosity:projectile',+m[1]/100)],'投射物近距離擊中傷害提高 '+m[1]+'%，隨飛行距離增加降至 0%'];
 if((m=line.match(/^Projectiles gain Damage as they travel farther, dealing up\s+to (\d+)% increased Damage with Hits to targets$/)))
  return [[numeric('longshot:projectile',+m[1]/100)],'投射物飛行越遠，擊中傷害最多提高 '+m[1]+'%'];
 if((m=line.match(/^(\d+)% increased Totem Placement speed$/i)))
  return [[numeric('totemPlacementSpeed',+m[1]/100,'increased')],'圖騰放置速度提高 '+m[1]+'%'];
 if((m=line.match(/^Attack Skills have \+(\d+) to maximum number of Summoned Ballista Totems$/)))
  return [[numeric('ballistaLimit:attack',+m[1])],'攻擊技能可同時召喚的砲塔圖騰上限 +'+m[1]];
 if((m=line.match(/^(\d+)% increased Movement Speed per Summoned Totem$/)))
  return [[numeric('movePerTotem',+m[1]/100)],'每個已召喚的圖騰使移動速度提高 '+m[1]+'%'];
 if((m=line.match(/^\+(\d+)% to (?:(Physical|Cold|Chaos) )?Damage over Time Multiplier$/))){
  const type=m[2]?.toLowerCase(),stat=type?type+'DotMultiplier':'dotMultiplier';
  return [[numeric(stat,+m[1]/100)],({physical:'物理',cold:'冰冷',chaos:'混沌'}[type]??'')+'持續傷害加成 +'+m[1]+'%'];
 }
 if((m=line.match(/^(\d+)% increased Damage over Time$/)))
  return [[numeric('damageOverTime',+m[1]/100,'increased')],'持續傷害提高 '+m[1]+'%'];
 if((m=line.match(/^(Attacks have )?(\d+)% chance to Ignite$/)))
  return [[numeric('igniteChance'+(m[1]?':attack':''),+m[2]/100)],(m[1]?'攻擊':'')+'有 '+m[2]+'% 機率造成點燃'];
 if((m=line.match(/^\+(\d+)% to Fire Damage over Time Multiplier( with Attack Skills)?$/)))
  return [[numeric('fireDotMultiplier'+(m[2]?':attack':''),+m[1]/100)],(m[2]?'攻擊技能的':'')+'火焰持續傷害加成 +'+m[1]+'%'];
 if((m=line.match(/^(\d+)% increased Ignite Duration on Enemies$/)))
  return [[numeric('igniteDuration',+m[1]/100,'increased')],'敵人身上的點燃持續時間延長 '+m[1]+'%'];
 if((m=line.match(/^Ignites you inflict deal Damage (\d+)% \[DamageFaster\|Faster\]$/)))
  return [[numeric('igniteFaster',+m[1]/100)],'你造成的點燃傷害加快 '+m[1]+'%'];
 if((m=line.match(/^(\d+)% increased Damage Over Time with Bow Skills$/)))return [[numeric('damageOverTime:bow',+m[1]/100,'increased')],'弓技能的持續傷害提高 '+m[1]+'%'];
 if((m=line.match(/^(\d+)% increased Damage with Poison$/)))return [[numeric('poisonDamage',+m[1]/100,'increased')],'中毒傷害提高 '+m[1]+'%'];
 if((m=line.match(/^Attacks have (\d+)% chance to cause Bleeding$/)))
  return [[numeric('bleedChance:attack',+m[1]/100)],'攻擊有 '+m[1]+'% 機率造成流血'];
 if((m=line.match(/^(\d+)% increased Critical Strike Chance for Attacks$/)))
  return [[numeric('criticalChance:attack',+m[1]/100,'increased')],'攻擊的暴擊率提高 '+m[1]+'%'];
 if((m=line.match(/^(\d+)% increased Damage with Bleeding$/)))
  return [[numeric('bleedDamage',+m[1]/100,'increased')],'流血傷害提高 '+m[1]+'%'];
 if((m=line.match(/^\+(\d+)% to Damage over Time Multiplier for Bleeding$/)))
  return [[numeric('bleedDotMultiplier',+m[1]/100)],'流血持續傷害加成 +'+m[1]+'%'];
 if((m=line.match(/^(\d+)% increased Bleeding Duration$/)))
  return [[numeric('bleedDuration',+m[1]/100,'increased')],'流血持續時間延長 '+m[1]+'%'];
 if((m=line.match(/^Bleeding you inflict deals Damage (\d+)% \[DamageFaster\|Faster\]$/)))
  return [[numeric('bleedFaster',+m[1]/100)],'你造成的流血傷害加快 '+m[1]+'%'];
 if((m=line.match(/^\+(\d+) to (Strength|Dexterity|Intelligence|all Attributes)$/))){
  const keys=m[2]==='all Attributes'?['strength','dexterity','intelligence']:[m[2].toLowerCase()];
  return [keys.map(key=>numeric(key,+m[1])),translate[m[2]]+' +'+m[1]];
 }
 if((m=line.match(/^(\d+)% increased Accuracy Rating with Bows$/)))
  return [[numeric('attackAccuracy:bow',+m[1]/100,'increased')],'弓攻擊的命中值提高 '+m[1]+'%'];
 if((m=line.match(/^\+(\d+) to (maximum Life|maximum Mana|maximum Energy Shield|Evasion Rating|Accuracy Rating|Armour)$/)))
  return [[numeric(table[m[2]],+m[1])],translate[m[2]]+' +'+m[1]];
 if((m=line.match(/^(\d+(?:\.\d+)?)% (increased|reduced) (.+)$/))){
  let [,value,mode,desc]=m,t=desc,tag;
  if(desc==='Elemental Damage with Attack Skills'){t='Elemental Damage';tag='attack';}
  else if(desc==='Damage with Hits'){t='Damage';tag='hit';}
  else if(desc.includes(' with ')){const [k,w]=desc.split(' with ');if(weapon[w]){t=k;tag=weapon[w];}else return null;}
  const stats=t==='Attack and Cast Speed'?['attackSpeed','castSpeed']:[table[t]];
  if(stats.every(Boolean)&&(!tag||stats.every(s=>!['life','mana','es','armour','evasion','move','manaRegen','accuracy'].includes(s))))
   return [stats.map(stat=>numeric(stat+(tag?':'+tag:''),(mode==='increased'?1:-1)*value/100,'increased')),
    (translate[t]??t)+(tag?'（'+(translate[desc.split(' with ')[1]]??(tag==='hit'?'擊中':'攻擊'))+'）':'')+(mode==='increased'?'提高 ':'降低 ')+value+'%'];
 }
 if((m=line.match(/^\+(\d+)% to (all Elemental|Fire|Cold|Lightning|Chaos) Resistances?$/))){
  const keys=m[2]==='all Elemental'?['fire','cold','lightning']:[types[m[2]]];
  return [keys.map(key=>numeric('res:'+key,+m[1]/100)),(translate[m[2]]??'全部元素')+'抗性 +'+m[1]+'%'];
 }
 if((m=line.match(/^\+(\d+)% to maximum (all Elemental|Fire|Cold|Lightning|Chaos) Resistances?$/))){
  const keys=m[2]==='all Elemental'?['fire','cold','lightning']:[types[m[2]]];
  return [keys.map(key=>numeric('maxres:'+key,+m[1]/100)),(translate[m[2]]??'全部元素')+'最大抗性 +'+m[1]+'%'];
 }
 if((m=line.match(/^(\d+(?:\.\d+)?)% of (Physical Attack|Attack|Spell) Damage Leeched as (Life|Mana|Energy Shield)$/))){
  const source=m[2]==='Spell'?'spell':'attack',physical=m[2]==='Physical Attack';
  const names={Life:'生命',Mana:'魔力','Energy Shield':'能量護盾'};
  const key=physical?'leechPhysical'+m[3].replace(' ',''):'leech'+m[3].replace(' ','');
  return [[numeric(key+':'+source,+m[1]/100)],m[1]+'% '+(physical?'物理攻擊':source==='spell'?'法術':'攻擊')+'傷害偷取為'+names[m[3]]];
 }
 if((m=line.match(/^(\d+(?:\.\d+)?)% of Physical Attack Damage dealt by your Totems is Leeched to you as Life$/)))
  return [[numeric('leechTotemPhysicalLife',+m[1]/100)],m[1]+'% 你圖騰造成的物理攻擊傷害偷取為你的生命'];
 if((m=line.match(/^(\d+)% increased (Maximum total (Life|Mana|Energy Shield|Life, Mana and Energy Shield) Recovery per second from Leech|total Recovery per second from (Life|Mana|Energy Shield|Life, Mana, or Energy Shield) Leech)$/))){
  const cap=!!m[3],kind=cap?'Cap':'Rate',label=(m[3]??m[4]);
  const parts=label.startsWith('Life,')?['Life','Mana','Energy Shield']:[label];
  const names={Life:'生命',Mana:'魔力','Energy Shield':'能量護盾'};
  return [parts.map(type=>numeric('leech'+type.replace(' ','')+kind,+m[1]/100)),parts.map(type=>names[type]).join('／')+'偷取每秒總回復'+(cap?'上限':'速度')+'提高 '+m[1]+'%'];
 }
 if((m=line.match(/^Gain (\d+) (Life|Mana|Energy Shield) per Enemy (Killed|Hit with Attacks)$/))){
  const names={Life:['Life','生命'],Mana:['Mana','魔力'],'Energy Shield':['EnergyShield','能量護盾']};
  const [key,label]=names[m[2]],hit=m[3]!=='Killed';
  return [[numeric('recover'+key+(hit?'AttackHit':'KillFlat'),+m[1])],(hit?'每以攻擊擊中一名敵人':'每擊殺一名敵人')+'，回復 '+m[1]+' '+label];
 }
 if((m=line.match(/^Recover (\d+)% of (Life|Mana|Energy Shield) on Kill$/))){
  const names={Life:['Life','生命'],Mana:['Mana','魔力'],'Energy Shield':['EnergyShield','能量護盾']};
  const [key,label]=names[m[2]];
  return [[numeric('recover'+key+'KillFraction',+m[1]/100)],'擊殺時回復 '+m[1]+'% 最大'+label];
 }
 if((m=line.match(/^(\d+)% of Damage taken Recouped as (Life|Mana|Energy Shield)$/))){
  const names={Life:['Life','生命'],Mana:['Mana','魔力'],'Energy Shield':['EnergyShield','能量護盾']};
  const [key,label]=names[m[2]];
  return [[numeric('recoup'+key,+m[1]/100)],'承受的擊中傷害有 '+m[1]+'% 分段回復為'+label];
 }
 if(line==='Life Recoup Effects instead occur over 3 seconds')
  return [[numeric('recoupLifeDuration',3)],'生命傷害回復改為在 3 秒內完成'];
 if((m=line.match(/^(\d+)% of Leech is Instant$/)))
  return [[numeric('leechInstant',+m[1]/100)],m[1]+'% 偷取立即回復'];
 if((m=line.match(/^Regenerate (\d+(?:\.\d+)?)% of Energy Shield per second$/)))
  return [[numeric('esRegenPct',+m[1]/100)],'每秒回復 '+m[1]+'% 能量護盾'];
 if((m=line.match(/^Regenerate (\d+(?:\.\d+)?)(?:(%)(?: of)?)? Life per second$/)))
  return [[numeric(m[2]?'lifeRegenPct':'lifeRegen',+m[1]/(m[2]?100:1))],'每秒回復 '+m[1]+(m[2]??'')+' 生命'];
 if((m=line.match(/^\+(\d+)% to Critical Strike Multiplier with Bows$/)))
  return [[numeric('criticalMultiplier:bow:attack',+m[1]/100)],'弓攻擊的暴擊加成 +'+m[1]+'%'];
 if((m=line.match(/^\+(\d+)% to (Global )?Critical Strike Multiplier$/)))
  return [[numeric('criticalMultiplier',+m[1]/100)],'暴擊加成 +'+m[1]+'%'];
 if((m=line.match(/^\+(\d+)% chance to Suppress Spell Damage$/i)))
  return [[numeric('suppress',+m[1]/100)],'法術壓抑機率 +'+m[1]+'%'];
 if((m=line.match(/^\+?(\d+)% Chance to Block (Attack|Spell) Damage$/i)))
  return [[numeric(m[2].toLowerCase()+'Block',+m[1]/100)],(m[2].toLowerCase()==='attack'?'攻擊':'法術')+'格擋機率 +'+m[1]+'%'];
 if(line==='1% increased Mana Regeneration Rate per 1% Chance to Block Spell Damage')
  return [[numeric('manaRegenPerSpellBlock',1)],'每 1% 法術格擋機率使魔力回復率提高 1%'];
 if((m=line.match(/^Projectiles Pierce (\d+) additional Targets?$/i)))
  return [[numeric('pierce',+m[1])],'投射物額外穿透 '+m[1]+' 個目標'];
 if((m=line.match(/^Skills fire (\d+) additional Projectiles?$/i)))
  return [[numeric('projectileCount',+m[1],'flat')],'技能發射 '+m[1]+' 個額外投射物'];
 if((m=line.match(/^(Attack )?Projectiles Return to you$/i)))
  return [[numeric(m[1]?'return:attack':'return',1)],m[1]?'攻擊投射物返回':'投射物返回'];
 if((m=line.match(/^(\d+)% increased Attack Speed when on Full Life$/)))
  return [[{...numeric('attackSpeed',+m[1]/100,'increased'),conditions:{fullLife:true}}],'滿血時攻擊速度提高 '+m[1]+'%'];
 if((m=line.match(/^(\d+)% increased (Spell|Melee) Critical Strike Chance$/)))
  return [[numeric('criticalChance:'+m[2].toLowerCase(),+m[1]/100,'increased')],m[2]==='Spell'?'法術暴擊率提高 '+m[1]+'%':'近戰暴擊率提高 '+m[1]+'%'];
 if((m=line.match(/^\+(\d+)% to (Melee Critical Strike Multiplier|Critical Strike Multiplier for Spell Damage)$/)))
  return [[numeric('criticalMultiplier:'+(m[2].startsWith('Melee')?'melee':'spell'),+m[1]/100)],(m[2].startsWith('Melee')?'近戰':'法術')+'暴擊加成 +'+m[1]+'%'];
 if((m=line.match(/^(\d+)% increased Melee Damage$/)))return [[numeric('damage:melee',+m[1]/100,'increased')],'近戰傷害提高 '+m[1]+'%'];
 if(line==='Skills supported by Unleash have +1 to maximum number of Seals')return [[numeric('unleashSeals',1)],'被釋放輔助的技能封印上限 +1'];
 if(line==="6% increased Cast Speed for each different Non-Instant Spell you've Cast Recently")return [[numeric('castPerRecentSpell',.06)],'近期每施放一種不同的非瞬發法術，施放速度提高 6%'];
 if(line==='Projectiles Pierce an additional Target')return [[numeric('pierce',1)],'投射物額外穿透 1 個目標'];
 if(line==='Attacks fire an additional Projectile')return [[numeric('projectileCount:attack',1)],'攻擊發射 1 個額外投射物'];
 if(line==='Bow Attacks fire an additional Arrow')return [[numeric('projectileCount:attack:bow',1)],'弓攻擊發射 1 支額外箭矢'];
 if((m=line.match(/^Projectile Attack Skills have (\+?)(\d+)% (increased Critical Strike Chance|to Critical Strike Multiplier)$/))){
  const crit=m[3].endsWith('Chance');return [[numeric((crit?'criticalChance':'criticalMultiplier')+':projectile:attack',+m[2]/100,crit?'increased':'flat')],
   '投射物攻擊'+(crit?'暴擊率提高 ':'暴擊加成 +')+m[2]+'%'];
 }
 if((m=line.match(/^(\d+)% increased (Evasion Rating and Armour|Armour and Evasion Rating)$/)))return [[numeric('evasion',+m[1]/100,'increased'),numeric('armour',+m[1]/100,'increased')],'閃避值與護甲提高 '+m[1]+'%'];
 if((m=line.match(/^(\d+)% chance to Poison on Hit(?: with (Attacks|Spell Damage))?$/))){
  const source=m[2]==='Attacks'?'attack':m[2]==='Spell Damage'?'spell':'';
  return [[numeric('poisonChance'+(source?':'+source:''),+m[1]/100)],(source==='attack'?'攻擊':source==='spell'?'法術':'')+'擊中時有 '+m[1]+'% 機率使敵人中毒'];
 }
 if((m=line.match(/^Poisons you inflict on non-Poisoned Enemies deal (\d+)% increased Damage$/)))
  return [[{...numeric('poisonDamage',+m[1]/100,'increased'),conditions:{nonPoisoned:true}}],'對未中毒敵人施加的中毒傷害提高 '+m[1]+'%'];
 if((m=line.match(/^\[Poison\|Poisons\] you inflict deal Damage (\d+)% \[DamageFaster\|Faster\]$/)))
  return [[numeric('poisonFaster',+m[1]/100)],'你造成的中毒傷害加快 '+m[1]+'%'];
 if((m=line.match(/^\+(\d+)% to Damage over Time Multiplier for Poison you inflict on Bleeding Enemies$/)))
  return [[{...numeric('poisonDotMultiplier',+m[1]/100),conditions:{bleedingTarget:true}}],'對流血敵人施加的中毒持續傷害加成 +'+m[1]+'%'];
 if((m=line.match(/^\+(\d+)% to Damage over Time Multiplier for Poison$/)))return [[numeric('poisonDotMultiplier',+m[1]/100)],'中毒持續傷害加成 +'+m[1]+'%'];
 if((m=line.match(/^(\d+)% increased Poison Duration$/)))return [[numeric('poisonDuration',+m[1]/100,'increased')],'中毒持續時間提高 '+m[1]+'%'];
 if((m=line.match(/^(\d+)% faster start of Energy Shield Recharge$/)))return [[numeric('esFasterStart',+m[1]/100,'increased')],'能量護盾充能開始速度加快 '+m[1]+'%'];
 if(line==='Life Flasks gain a Charge when you hit an Enemy, no more than once each second')
  return [[numeric('flaskLifeOnHit',1)],'你的擊中使生命藥劑獲得 1 次充能，每秒最多一次'];
 if((m=line.match(/^Recover (\d+)% of Life when you use a Flask$/)))
  return [[numeric('flaskLifeOnUse',+m[1]/100)],'使用藥劑時，回復 '+m[1]+'% 生命'];
 if((m=line.match(/^(\d+)% increased Flask Effect Duration$/)))
  return [[numeric('flaskDuration',+m[1]/100,'increased')],'藥劑效果持續時間提高 '+m[1]+'%'];
 if((m=line.match(/^Flasks applied to you have (\d+)% increased Effect$/)))
  return [[numeric('flaskEffect',+m[1]/100,'increased')],'你受到的藥劑效果提高 '+m[1]+'%'];
 if((m=line.match(/^(\d+)% increased Flask Charges gained$/)))return [[numeric('flaskChargeGain',+m[1]/100,'increased')],'獲得的藥劑充能提高 '+m[1]+'%'];
 if((m=line.match(/^(\d+)% increased (Life|Mana) Recovery from Flasks$/)))
  return [[numeric('flaskRecovery'+m[2],+m[1]/100,'increased')],(m[2]==='Life'?'生命':'魔力')+'藥劑回復量提高 '+m[1]+'%'];
 if((m=line.match(/^(Life|Mana) Flasks gain (\d+) Charges? every 3 seconds$/)))
  return [[numeric('flaskPeriodic'+m[1],+m[2])],(m[1]==='Life'?'生命':'魔力')+'藥劑每 3 秒獲得 '+m[2]+' 次充能'];
 if((m=line.match(/^(\d+)% increased Energy Shield Recharge Rate$/)))return [[numeric('esRecharge',+m[1]/100,'increased')],'能量護盾充能率提高 '+m[1]+'%'];
 if(line==='Projectiles deal 20% increased Damage with Hits and Ailments for each Enemy Pierced')return [[numeric('perPierce',.2)],'每穿透 1 個敵人，此投射物的擊中與異常狀態傷害提高 20%'];
 if(line==='Projectiles deal 20% increased Damage with Hits and Ailments for each time they have Chained')return [[numeric('perChain',.2)],'每連鎖 1 次，此投射物的擊中與異常狀態傷害提高 20%'];
 if(line==='Skills fire an additional Projectile')return [[numeric('projectileCount',1)],'技能發射 1 個額外投射物'];
 if(line==='Projectile Speed Modifiers also apply to Projectile Damage')return [[numeric('speedToDamage',1)],'投射物速度詞綴也套用至投射物傷害'];
 if((m=line.match(/^Regenerate (\d+(?:\.\d+)?) Mana per second$/)))
  return [[numeric('manaRegenFlat',+m[1])],'每秒回復 '+m[1]+' 魔力'];
 if((m=line.match(/^(\d+)% (more|less) Projectile Speed$/)))
  return [[numeric('projectileSpeed',+m[1]/100*(m[2]==='more'?1:-1),'more')],'投射物速度 '+m[1]+'% '+(m[2]==='more'?'更多':'更少')];
 if((m=line.match(/^(\d+)% increased (Mana )?Cost Efficiency(?: of (Attacks|Spells))?$/))){
  const stat=m[2]?'manaEfficiency':'costEfficiency', tag=m[3]==='Attacks'?'attack':m[3]==='Spells'?'spell':'';
  return [[numeric(stat+(tag?':'+tag:''),+m[1]/100)],(tag==='attack'?'攻擊':tag==='spell'?'法術':'')+(m[2]?'魔力':'技能')+'消耗效率提高 '+m[1]+'%'];
 }
 if((m=line.match(/^(\d+)% increased Projectile Damage per (\d+) Dexterity$/)))
  return [[numeric('damagePerDex',+m[1]/100/+m[2])],'每 '+m[2]+' 點敏捷使投射物傷害提高 '+m[1]+'%'];
 if(line==='You count as on Low Life while at 55% of maximum Life or below')return [[numeric('lowLifeThreshold',.55)],'生命不超過 55% 時視為低血'];
 if(line==='You count as on Full Life while at 90% of maximum Life or above')return [[numeric('fullLifeThreshold',.9)],'生命至少 90% 時視為滿血'];
 if(line==='Skills Cost Life instead of 15% of Mana Cost')return [[numeric('lifeCostRatio',.15)],'技能 15% 的魔力消耗改為生命消耗'];
 if((m=line.match(/^Attack Skills Cost Life instead of (\d+)% of Mana Cost$/)))return [[numeric('lifeCostRatio:attack',+m[1]/100)],'攻擊技能 '+m[1]+'% 的魔力消耗改為生命消耗'];
 if(line==='Monsters cannot Block your Attacks')return [[numeric('noBlock:attack',1)],'怪物無法格擋你的攻擊'];
 if(line==='Prevent +3% of Suppressed Spell Damage')return [[numeric('suppressPrevented',.03)],'額外防止 3% 被壓抑的法術傷害'];
 if(line==='Chance to Suppress Spell Damage is Lucky')return [[numeric('suppressLucky',1)],'法術壓抑機率為幸運'];
 if(line==='10% more Maximum Life if you have at least 6 Life Masteries allocated')return [[numeric('sixLifeMasteries',1)],'配置至少 6 個生命專精時，10% 更多最大生命'];
 if(line==='Increases and Reductions to Projectile Speed also apply to Damage with Bows')return [[numeric('bowSpeedToDamage',1)],'投射物速度的提高與降低也套用至弓傷害'];
 if(line==='100% increased Mirage Archer Duration')return [[numeric('mirageDuration',1)],'幻影射手持續時間提高 100%'];
 if(line==='+25% to Critical Strike Multiplier against Unique Enemies')return [[numeric('criticalUnique',.25)],'對傳奇敵人的暴擊加成 +25%'];
 if(line==='150% increased Critical Strike Chance against Enemies that are on Full Life')return [[numeric('criticalFull',1.5)],'對滿血敵人的暴擊率提高 150%'];
 if(line==='You take 30% reduced Extra Damage from Critical Strikes')return [[numeric('reducedCritExtra',.3)],'承受的額外暴擊傷害降低 30%'];
 if(line==='10% chance to Recover 10% of Mana when you use a Skill')return [[numeric('skillManaRecover',1)],'使用技能時有 10% 機率回復 10% 魔力'];
 if(line==='15% increased maximum Life if there are no Life Modifiers on Equipped Body Armour')
  return [[numeric('lifeWithoutBodyLife',.15)],'若身上胸甲沒有生命詞綴，最大生命提高 15%'];
 return null;
}
export function compilePassives(lines){
 const parts=lines.flatMap(raw=>{
  // Some individual exported stats are hard-wrapped by GGG; parse the whole stat before splitting a multi-stat entry.
  const result=parsePassiveLine(raw);
  return result?[{raw,result}]:raw.split('\n').filter(Boolean).map(raw=>({raw,result:parsePassiveLine(raw)}));
 });
 return {available:parts.length>0&&parts.every(p=>p.result),mods:parts.flatMap(p=>p.result?.[0]??[]),
  effects:parts.map(p=>p.result?.[1]??p.raw),missing:parts.filter(p=>!p.result).map(p=>p.raw)};
}
