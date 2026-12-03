// Presentation only: never changes damage, cooldown, movement, or hit boxes.
const palette={physical:'#ffe5a6',fire:'#ffd072',cold:'#96e5ff',lightning:'#cbceff',chaos:'#e0a5fa',warcry:'#f9d485'};
export function combatVisuals(previous={},events=[],time){
 let strike=previous.strike;
 if(strike&&(strike.at>time||time-strike.at>.21))strike=null;
 const hits=(previous.hits??[]).filter(h=>h.at<=time&&time-h.at<.33).map(h=>({...h}));
 for(const e of events){
  if(e.type==='fire'&&e.visual&&e.manual)strike={...e.visual,at:time};
  if(e.type==='impact'&&e.damage>=.5&&Number.isFinite(e.x)&&Number.isFinite(e.y)){
   const same=hits.find(h=>h.target===e.target&&h.at===time);
   if(same)same.damage+=e.damage;
   else hits.push({x:e.x,y:e.y,target:e.target,damage:e.damage,element:e.element,at:time});
  }
 }
 return {strike,hits:hits.slice(-20)};
}
export function drawStrike(ctx,x,y,scale,strike,time){
 if(!strike)return;
 const lived=(time-strike.at)/.21;
 if(lived<0||lived>=1)return;
 const angle=Math.atan2(strike.dy,strike.dx),r=Math.max(8,scale*.62),
  stroke=palette[strike.element]??'#ffe7b0';
 ctx.save();ctx.globalAlpha=1-lived;ctx.strokeStyle=stroke;ctx.lineWidth=Math.max(2,scale*.10);ctx.lineCap='square';
 if(strike.kind==='warcry'){
  ctx.beginPath();ctx.arc(x,y,r*(.7+2*lived),0,2*Math.PI);ctx.stroke();
 }else if(strike.kind==='melee'){
  ctx.beginPath();ctx.arc(x,y,r*(1.1+lived),angle-1.05,angle+1.05);ctx.stroke();
 }else{
  const cx=x+strike.dx*r,cy=y+strike.dy*r;
  ctx.beginPath();ctx.moveTo(cx-strike.dy*r*.42,cy+strike.dx*r*.42);
  ctx.lineTo(cx+strike.dx*r*.55,cy+strike.dy*r*.55);
  ctx.lineTo(cx+strike.dy*r*.42,cy-strike.dx*r*.42);ctx.stroke();
 }
 ctx.restore();
}
export function drawReadableProjectile(ctx,x,y,scale,p,trail,secondary){
 const reach=Math.max(5,scale*trail),f=Math.max(3,scale*.22),tip=Math.max(2,scale*.10);
 const [dx,dy]=[p.dx,p.dy],x2=x-dx*reach,y2=y-dy*reach;
 ctx.save();ctx.lineCap='square';
 ctx.strokeStyle='#16181d9c';ctx.lineWidth=Math.max(3,scale*.18);
 ctx.beginPath();ctx.moveTo(x2,y2);ctx.lineTo(x,y);ctx.stroke();
 ctx.strokeStyle=secondary?'#afe4dc':p.color??'#ffe6a3';ctx.lineWidth=tip;
 ctx.beginPath();ctx.moveTo(x2,y2);ctx.lineTo(x,y);ctx.stroke();
 ctx.strokeStyle='#fff8df';ctx.beginPath();ctx.moveTo(x-dx*f+dy*f*.65,y-dy*f-dx*f*.65);
 ctx.lineTo(x,y);ctx.lineTo(x-dx*f-dy*f*.65,y-dy*f+dx*f*.65);ctx.stroke();ctx.restore();
}
export function drawHitCue(ctx,x,y,scale,hit,time){
 const t=(time-hit.at)/.33;
 if(t<0||t>=1)return;
 const d=Math.max(2,Math.round(scale*.12)),r=Math.round(scale*(.15+.35*t));
 ctx.save();ctx.globalAlpha=Math.min(1,(1-t)*1.6);ctx.fillStyle=palette[hit.element]??'#ffe5a6';
 if(t<.52){
  ctx.fillRect(x-r,y,d,d);ctx.fillRect(x+r,y,d,d);ctx.fillRect(x,y-r,d,d);
 }
 const value=String(Math.max(1,Math.round(hit.damage)));
 ctx.font='bold '+Math.max(11,Math.min(17,Math.round(scale*.76)))+'px monospace';
 ctx.textAlign='center';ctx.strokeStyle='#242026';ctx.lineWidth=3;
 const lift=y-scale*(1.05+.42*t);
 ctx.strokeText(value,x,lift);ctx.fillText(value,x,lift);ctx.restore();
}
