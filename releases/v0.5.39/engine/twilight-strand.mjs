// Layout progression follows PoE 1. Distances are adapted to this game's scale.
export const strandRoute=Object.freeze({
 start:{x:0,y:0},weapon:{x:1.4,y:.2},exile:{x:6,y:.5},
 supportChest:{x:35.5,y:1.9},tutorialEdge:13,
 hillock:{x:63.5,y:1.2},gate:{x:70,y:1.0},minX:-3,maxX:72.4
});
const outline=[
 [-3,-6,6],[8,-6,6.9],[17,-4.7,7.4],[26,-8,6.2],[31,-7,5],
 [36,-.8,5.1],[40,-3.8,7.2],[51,-7.2,7.5],[60,-6.8,6.8],[72.4,-5,6.5]
];
export function strandEdges(x){
 let i=1;
 while(i<outline.length-1&&x>outline[i][0])i++;
 const [a,n,s]=outline[i-1],[b,m,t]=outline[i],r=Math.max(0,Math.min(1,(x-a)/(b-a)));
 return {north:n+(m-n)*r,south:s+(t-s)*r};
}
export function positionOnStrand(p,{tutorialBlocked=false}={}){
 const x=Math.max(strandRoute.minX,Math.min(tutorialBlocked?strandRoute.tutorialEdge:strandRoute.maxX,p.x));
 const {north,south}=strandEdges(x);
 return {x,y:Math.max(north+.25,Math.min(south-.25,p.y))};
}
export const strandClose=(p,key,radius=2.6)=>Math.hypot(p.x-strandRoute[key].x,p.y-strandRoute[key].y)<=radius;
export const strandNextObjective=t=>!t?.weapon?'走到岸上的短弓旁拾取武器':!t?.exile?'找前方受傷的流亡者':!t?.firstGem?'打倒飢餓的屍體，撿起主動寶石':!t?.support?'沿岸前進，在窄口搜尋大箱子':'沿岸前進，擊敗城門前的西拉克';
