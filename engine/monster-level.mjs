// Act-one level references: https://poedb.tw/tw/Act_1
export const openingLevel=1;
export function characterExperienceRate(playerLevel,monsterLevel){
 if(!Number.isSafeInteger(playerLevel)||playerLevel<1||!Number.isSafeInteger(monsterLevel)||monsterLevel<1)return 1;
 const safe=3+Math.floor(playerLevel/16);
 const difference=Math.max(0,Math.abs(playerLevel-monsterLevel)-safe);
 return Math.max(.01,((playerLevel+5)/(playerLevel+5+difference**2.5))**1.5);
}
export function characterExperience(base,playerLevel,monsterLevel){
 return Math.max(0,Math.floor(base*characterExperienceRate(playerLevel,monsterLevel)));
}
export function regionalEnemy(monster,areaLevel,{boss=false,tutorial=false}={}){
 if(!Number.isSafeInteger(areaLevel)||areaLevel<1)return monster;
 const monsterLevel=areaLevel+(boss&&!tutorial?2:0);
 if(tutorial)return {...monster,monsterLevel};
 const ranks=Math.max(0,areaLevel-2);
 const baseXP=boss?monster.experienceReward+Math.floor(ranks*1.2):monster.experienceReward+Math.floor(ranks*.60);
 // Keep the hand-set boss encounter numbers; they already scale by area.
 if(boss)return {...monster,monsterLevel,experienceReward:baseXP};
 const life=Math.round(monster.life*(1+ranks*.065));
 const hitScale=1+ranks*.045;
 return {...monster,life,maximumLife:life,monsterLevel,experienceReward:baseXP,
  attack:{...monster.attack,baseDamage:Object.fromEntries(Object.entries(monster.attack.baseDamage).map(([type,value])=>[type,value*hitScale]))},
  ...(monster.fireCast?{fireCast:{...monster.fireCast,damage:monster.fireCast.damage*hitScale}}:{})};
}
