import {defaultRandom} from './random.mjs';
// PoE 1 ordinary equipment thresholds; link rolls are this game's own odds.
const thresholds=[1,1,2,25,35,50];
const weightsLong=[50,120,100,30,5,1],weightsFour=[100,90,80,30];
export function socketCapacity(base,itemLevel=1){
 if(!base)return 0;
 if(base.id==='Ring15')return 1;
 const max=thresholds.reduce((n,t)=>n+Number(t<=itemLevel),0);
 return Math.min(base.socketCap??0,max);
}
function sample(random){
 const x=random();
 if(!Number.isFinite(x)||x<0||x>=1)throw new RangeError('無效擲骰');
 return x;
}
export function rollSocketGroups(base,itemLevel,random=defaultRandom){
 const cap=socketCapacity(base,itemLevel);
 if(cap<=1)return cap?[1]:[];
 const weights=(base.socketCap===4?weightsFour:weightsLong).slice(0,cap);
 let roll=sample(random)*weights.reduce((a,b)=>a+b,0),n=1;
 for(const weight of weights){roll-=weight;if(roll<0)break;n++;}
 const groups=[1];
 for(let i=1;i<n;i++)if(sample(random)<.56)groups[groups.length-1]++;else groups.push(1);
 return groups;
}
export function validBaseSocketGroups(base,itemLevel,groups){
 const cap=socketCapacity(base,itemLevel);
 return Array.isArray(groups)&&groups.every(n=>Number.isSafeInteger(n)&&n>=1)&&groups.reduce((a,b)=>a+b,0)<=cap&&
  (base?.id==='Ring15'?groups.length===1&&groups[0]===1:cap>0?groups.length>0:groups.length===0);
}
export const socketSummary=groups=>groups?.length?
 groups.reduce((n,x)=>n+x,0)+' 孔 · '+groups.map(n=>n===1?'單孔':n+' 連').join('＋'):'無插槽';
