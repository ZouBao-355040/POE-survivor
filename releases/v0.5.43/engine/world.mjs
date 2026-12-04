export function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
export function moveToward(a,b,speed,dt,stop=0){const d=distance(a,b);if(d<=stop)return {...a};const step=Math.min(d-stop,Math.max(0,speed*dt));return {...a,x:a.x+(b.x-a.x)*step/d,y:a.y+(b.y-a.y)*step/d};}
// Stop at the first circular body on this movement segment. A player already
// overlapping a body may move out of it; phasing bypasses bodies but never terrain.
export function clipEnemyBodies(from,to,enemies,radius,time){
 const dx=to.x-from.x,dy=to.y-from.y,len=dx*dx+dy*dy;
 if(!len)return to;
 let limit=1;
 for(const e of enemies){
  // Walking enemies can give way. Stationary enemies, frozen bodies and
  // archers braced to shoot occupy their ground until they can move again.
  if(e.life<=0||!(e.radius>0)||(e.speed>0&&!(e.frozenUntil>time)&&!(e.arrowWindingUntil>time)))continue;
  const x=from.x-e.x,y=from.y-e.y,r=radius+e.radius;
  const dot=x*dx+y*dy,c=x*x+y*y-r*r;
  if(dot>=0)continue;
  const discriminant=dot*dot-len*c;
  if(discriminant<=0)continue;
  limit=Math.min(limit,Math.max(0,(-dot-Math.sqrt(discriminant))/len));
 }
 return {x:from.x+dx*limit,y:from.y+dy*limit};
}
export function nearestEnemy(player,enemies,range=Infinity){let best=null,d=range;for(const e of enemies){if(e.life<=0)continue;const n=distance(player,e);if(n<=d){best=e;d=n;}}return best;}
export function spawnEnemy(id,player,angle,radius,stats){return {...stats,id,x:player.x+Math.cos(angle)*radius,y:player.y+Math.sin(angle)*radius};}
