export function grantExperience(state,amount,required){
 if(!Number.isFinite(amount)||amount<0)throw new RangeError('Invalid experience');
 let {level=1,experience=0,passivePoints=0}=state;
 experience+=amount;
 while(true){const cost=required(level);if(!Number.isFinite(cost)||cost<=0)throw new RangeError('Invalid level threshold');if(experience<cost)break;experience-=cost;level++;passivePoints++;}
 return {...state,level,experience,passivePoints};
}
