import {strandEdges} from './engine/twilight-strand.mjs';
// The art layer only: anchors, hitboxes, movement, and damage stay in the combat engine.
const ranger=[
 '.....KKKK.......','....KLLLLK......','...KLHHHHLK.....','...KLHSSSHK..K..',
 '...KKHSISK..KB..','....KSSSSK..KBA.','...KKLDDKK..KBA.','..KLHLLDDKKK.BA.',
 '..KLLLLDDDSS.BA.','..KDDLLDDKK..BA.','..KD.KCCCK..KBA.','..K..KDDDK..KBA.',
 '.....KDKDK...K..','....KDK.KDK.....','....KKK.KKK.....','................'];
const drowned=[
 '.....KKKK.......','....KHHHHK......','...KHSSSHK......','...KSIISSHK.....',
 '....KSSSKK......','...KKHHKKK......','..KHDDDDSSK.....','..KSDDDDKSK.....',
 '..KS.KDDDK......','.....KCCCK......','.....KDKDK......','....KDK.KDK.....',
 '....KKK.KKK.....','................','................','................'];
const crab=[
 '................','................','................','................',
 '................','..K..........K..','..KHK......KHK..','.KHSK.KKKK.KSHK.',
 '.KHHKKHLLHKKHHK.','..KHKHIHHIHKHK..','...KDDSSSSDDK...','..KKHKKKKKKHK..',
 '.KK.KK....KK.KK.','................','................','................'];
const hillock=[
 '......KKKK......','.....KHHHHK.....','....KHSSSSHK....','....KSISSISK....',
 '.....KSSSSK.....','..KKKKLHHKKKKK..','.KHHSLLLDDDSSHK.','.KSSSLLDDDSSSKK.',
 '.KSKKDDDDDKKKCK.','.KSK.KCCCK..KCK.','..K..KHLHK..KCK.','.....KHKHK..KCK.',
 '....KHK.KHK..KC.','....KKK.KKK..KC.','.............K..','................'];
const mold=[
 '......KKK.......','....KKLLLKK.....','...KLHHHHHLK....','..KLHISISHHLK...',
 '..KHHHHHHHHHK...','...KKKSSKKKK....','.....KHSHK......','....KHHSHHK.....',
 '....KDHSHDK.....','...KDDHSHDDK....','...KKKHHKKKK....','.....KDKDK......',
 '....KDK.KDK.....','....KKK.KKK.....','................','................'];
const ink='#17191b';
const palettes={
 ranger:{L:'#a8c994',H:'#618255',S:'#edba92',I:'#262a32',D:'#385249',C:'#a87752',B:'#d2a464',A:'#efe0ae'},
 drowned:{H:'#666968',S:'#b9b28e',I:'#f0aaa5',D:'#764e51',C:'#a36a5c'},
 archer:{H:'#917da3',S:'#d4c4c4',I:'#513d66',D:'#4f4565',C:'#957caf'},
 fire:{H:'#b1784e',S:'#d79d5c',I:'#ffe197',D:'#81403d',C:'#b56045'},
 crab:{H:'#a27569',S:'#d4a584',L:'#c58d73',I:'#fff0b4',D:'#624e57'},
 boss:{H:'#9b674e',S:'#e3ad7b',I:'#ffe0a3',L:'#bc835b',D:'#704940',C:'#9db2af'},
 frozen:{H:'#6c97aa',S:'#b5d8de',I:'#fff3d3',L:'#9bcad1',D:'#3f677e',C:'#7ea9bd'},
 toxin:{H:'#799065',S:'#bac48a',I:'#f2edbe',L:'#a2b37a',D:'#495c46',C:'#949665'},
 dead:{H:'#6b666e',S:'#918388',I:'#38323a',L:'#777178',D:'#4c444b',C:'#655b63',B:'#817876',A:'#aea2a0'},
};
export function actorPixelSize(scale,actor){return Math.max(1,Math.round(scale*(actor.boss?2.45:actor.isPlayer?1.84:1.25)/16));}
export const coastArtFiles=Object.freeze({
 coast:'daylight-shore.webp',ranger:'ranger.png',drowned:'drowned.png',crab:'crab.png',gatekeeper:'gatekeeper.png',
});
const art={};
export function registerCoastArt(key,image){
 if(Object.hasOwn(coastArtFiles,key)&&image?.width>0&&image?.height>0)art[key]=image;
}
const actorArtKey=a=>a.isPlayer?'ranger':a.boss?'gatekeeper':a.family==='crab'?'crab':(!a.family||a.family==='chaser'||a.family==='cannibal')?'drowned':String(a.family);
const requested=new Set();
function actorImage(actor){
 const key=actorArtKey(actor);
 if(!art[key]&&!requested.has(key)&&typeof Image!=='undefined'&&/^[a-z0-9-]+$/i.test(key)){
  requested.add(key);
  const image=new Image();
  image.onload=()=>{if(image.naturalWidth>0)art[key]=image;};
  image.src=new URL('./assets/coast-art/'+key+'.png',import.meta.url).href;
 }
 return art[key];
}
export function pixelActorBounds(x,y,scale,actor){
 const kind=actorArtKey(actor),image=actorImage(actor);
 if(!image){
  const pixel=actorPixelSize(scale,actor);
  return {x:Math.round(x-8*pixel),y:Math.round(y-(actor.isPlayer?12:11)*pixel),w:pixel*16,h:pixel*15};
 }
 const h=Math.max(16,Math.round(scale*({ranger:2.05,drowned:1.65,crab:1.10,gatekeeper:2.93}[kind]??1.65))));
 const w=Math.round(h*image.width/image.height),foot=Math.round(y+scale*.33);
 return {x:Math.round(x-w/2),y:foot-h,w,h};
}
export function pixelActor(ctx,x,y,scale,actor,time,moving){
 const image=actorImage(actor);
 if(image){
  const b=pixelActorBounds(x,y,scale,actor),bob=moving?Math.floor(time*8)%2:0;
  const shadow=Math.round(b.w*.30),foot=b.y+b.h;
  ctx.save();ctx.imageSmoothingEnabled=false;
  ctx.fillStyle='#16232450';ctx.fillRect(Math.round(x-shadow),foot-2,shadow*2,3);
  if(actor.life<=0)ctx.globalAlpha=.55;
  const flipped=actor.facingX<-.01;
  if(flipped){ctx.translate(Math.round(x)*2,0);ctx.scale(-1,1);}
  ctx.drawImage(image,b.x,b.y-bob,b.w,b.h);
  ctx.restore();
  const ailment=actor.frozenUntil>time?'#c8ebf4':actor.ignites?.length?'#f8a853':actor.dots?.length?'#bcce69':null;
  if(ailment){ctx.fillStyle=ailment;ctx.fillRect(b.x+b.w+1,b.y+Math.round(b.h*.27),3,3);}
  return;
 }
 const isPlayer=actor.isPlayer, boss=actor.boss, family=actor.family;
 const shape=isPlayer?ranger:boss?hillock:family==='crab'?crab:family==='fire-eater'?mold:drowned;
 const base=isPlayer?(actor.life>0?'ranger':'dead'):boss?'boss':family==='crab'?'crab':family==='ancient-archer'?'archer':family==='fire-eater'?'fire':'drowned';
 const palette=palettes[!isPlayer&&actor.frozenUntil>time?'frozen':!isPlayer&&actor.ignites?.length?'fire':!isPlayer&&actor.dots?.length?'toxin':base];
 const pixel=actorPixelSize(scale,actor);
 const step=moving?Math.floor(time*9)%2:0, flipped=isPlayer&&actor.facingX<-.01;
 const recoil=actor.strike?Math.max(0,1-(time-actor.strike.at)/.21):0;
 const ox=Math.round(x-pixel*8-(actor.strike?.dx??0)*pixel*2*recoil),oy=Math.round(y-pixel*(isPlayer?12:11))-step;
 const stride=moving?(Math.floor(time*8)%2===0?1:-1):0;
 ctx.fillStyle='#0d111530';ctx.fillRect(ox+3*pixel,Math.round(y)+pixel*2,pixel*10,pixel*2);
 for(let row=0;row<shape.length;row++){
  const line=shape[row];let from=0;
  while(from<line.length){
   const code=line[from];let to=from+1;while(line[to]===code)to++;
   if(code!=='.'){
    ctx.fillStyle=code==='K'?ink:palette[code]??palettes[base][code]??'#a9aa87';
    const footOffset=row>=10&&code!=='B'&&code!=='A'?stride*(from<8?pixel:-pixel):0;
    const lean=row<9?Math.round((actor.strike?.dx??0)*recoil*pixel):0;
    ctx.fillRect(ox+(flipped?16-to:from)*pixel+lean,oy+row*pixel+footOffset,(to-from)*pixel,pixel);
   }
   from=to;
  }
 }
}
const terrains={
 coast:['#75634e','#918168','#675645','#ab987b'],beach:['#806950','#a48a68','#715a45','#b19a77'],
 water:['#355e6d','#548697','#416f7f','#8ab0b6'],
 town:['#665749','#8a7560','#574b41','#a28c73'],mud:['#586448','#788367','#4a573f','#9aa283'],
 cave:['#445264','#677891','#394858','#8798ad'],ridge:['#685d5d','#877777','#574c50','#a49391'],
 prison:['#56505d','#746b7b','#48434e','#8e8296'],default:['#555f58','#76817a','#474f49','#909a90'],
};
function grain(i,j){return (Math.imul(i,2654435761)^Math.imul(j,1597334677))>>>0;}
function shoreEdge(ctx,image,x,dx,y,dy,h,above){
 // Continue the terrain at native pixel scale. Mirroring the first strip
 // against the original edge avoids the seam without stretching a scanline.
 const strip=Math.max(2,Math.round(image.height*(above?.22:.085)));
 const size=Math.max(1,Math.round(dy*strip/image.height)),sy=above?0:image.height-strip;
 const edge=above?y:y+dy;
 const count=Math.max(0,Math.ceil((above?edge:h-edge)/size));
 for(let i=0;i<count;i++){
  const at=above?edge-(i+1)*size:edge+i*size;
  if(at>=h||at+size<=0)continue;
  if(i%2===0){ctx.save();ctx.translate(0,2*at+size);ctx.scale(1,-1);}
  ctx.drawImage(image,0,sy,image.width,strip,x,at,dx,size);
  if(i%2===0)ctx.restore();
 }
}
function illustratedShore(ctx,w,h,p,scale,theme){
 const image=art.coast,x0=w/2+(-8-p.x)*scale;
 const heightWorld=23.5,widthWorld=47,topWorld=(theme==='coast'?9:5.1)-heightWorld*.82;
 const tile=widthWorld*scale,y=Math.round(h/2+(topWorld-p.y)*scale),dy=Math.ceil(heightWorld*scale);
 ctx.save();ctx.imageSmoothingEnabled=false;
 for(let i=Math.floor(-x0/tile);i<=Math.floor((w-x0)/tile);i++){
  const x=Math.round(x0+i*tile),dx=Math.round(x0+(i+1)*tile)-x;
  if(dx<=0)continue;
  ctx.save();
  if(i%2!==0){ctx.translate(x*2+dx,0);ctx.scale(-1,1);}
  if(y>0)shoreEdge(ctx,image,x,dx,y,dy,h,true);
  ctx.drawImage(image,x,y,dx,dy);
  if(y+dy<h)shoreEdge(ctx,image,x,dx,y,dy,h,false);
  ctx.restore();
 }
 ctx.restore();
}
export function pixelGround(ctx,{width:w,height:h,player:p,scale,zone,theme,time,useIllustration=true}){
 if(useIllustration&&art.coast&&(zone==='beach'||theme==='coast')){illustratedShore(ctx,w,h,p,scale,theme);ctx.fillStyle='#30252928';ctx.fillRect(0,0,w,h);return;}
 if(zone==='beach'){
  // Chunky beach terrain, clipped by the same world boundary as the player.
  const step=Math.max(6,Math.round(scale*.72)),camx=w/2-p.x*scale,camy=h/2-p.y*scale;
  const ix=Math.floor(-camx/step),jx=Math.ceil((w-camx)/step),iy=Math.floor(-camy/step),jy=Math.ceil((h-camy)/step);
  const sand=['#a47f52','#a98455','#ac895b','#a58156'],stone=['#484745','#51514c','#57564c','#4b5444'],sea=['#27575d','#2d6467','#306a6e','#285d62'];
  for(let i=ix;i<=jx;i++){
   const edge=strandEdges((i+.5)*step/scale);
   const land=camy+edge.north*scale,water=camy+edge.south*scale;
   for(let j=iy;j<=jy;j++){
    const x=Math.floor(camx+i*step),y=Math.floor(camy+j*step),r=grain(i,j),cy=y+step/2;
    const color=cy<land?stone:cy>water?sea:sand;
    ctx.fillStyle=color[(r>>>8)&3];ctx.fillRect(x,y,step,step);
    const px=Math.max(1,Math.floor(step/4));
    if(cy>=water&&cy<water+step*1.65){ctx.fillStyle=r%3?'#78a4a3':'#a8c7b8';ctx.fillRect(x,y+px,step,px);}
    else if(r%7===0){ctx.fillStyle=cy<land?'#66635b':cy>water?'#3d7775':'#b39366';ctx.fillRect(x+px,y+px,px*(2+r%2),px);}
   }
  }
  return;
 }
 const colors=terrains[zone==='beach'||zone==='town'?zone:theme]??terrains.default;
 const shoreline=zone==='beach'?5.1:theme==='coast'?9:Infinity;
 const shore=Math.round(h/2+(shoreline-p.y)*scale);
 ctx.fillStyle=colors[0];ctx.fillRect(0,0,w,h);
 if(shore<h){ctx.fillStyle=terrains.water[0];ctx.fillRect(0,Math.max(0,shore),w,h);}
 const tile=scale*1.5,camx=w/2-p.x*scale,camy=h/2-p.y*scale,px=Math.max(1,Math.round(scale/13));
 const masonry=zone==='town'||theme==='prison';
 for(let i=Math.floor(-camx/tile)-1;i<=Math.ceil((w-camx)/tile);i++)
  for(let j=Math.floor(-camy/tile)-1;j<=Math.ceil((h-camy)/tile);j++){
   const q=grain(i,j),tileX=Math.round(camx+i*tile),tileY=Math.round(camy+j*tile);
   const x=tileX+((q>>>4)%12)*px,y=tileY+((q>>>11)%12)*px;
   const wet=y>=shore+2*px,c=wet?terrains.water:colors;
   if(masonry&&!wet){
    const tx=tileX+(j&1)*Math.round(tile/2),tw=Math.ceil(tile);
    ctx.fillStyle=c[2];ctx.fillRect(tx,tileY,tw,px);ctx.fillRect(tx,tileY,px,tw);
    ctx.globalAlpha=.34;ctx.fillStyle=c[1];ctx.fillRect(tx+px,tileY+px,tw-2*px,px);ctx.globalAlpha=1;
   }
   ctx.fillStyle=c[2];ctx.fillRect(x-px,y+px,px*(3+q%3),px);
   ctx.fillStyle=c[1];ctx.fillRect(x,y,px*(wet?4+q%5:2+q%3),px);
   if(q%5===0){ctx.fillStyle=c[3];ctx.fillRect(x+px,y-px,px,px);}
   if(!wet&&q%17===0){
    // Small stepped rocks and tufts give the terrain a readable texture without filling the field.
    const rock=(q>>>9)%2===0||masonry;
    ctx.fillStyle='#30362956';ctx.fillRect(x-3*px,y+2*px,10*px,2*px);
    ctx.fillStyle=rock?c[2]:'#526449';ctx.fillRect(x-2*px,y-2*px,7*px,4*px);
    ctx.fillStyle=rock?c[1]:'#879272';ctx.fillRect(x-px,y-3*px,5*px,3*px);
    ctx.fillStyle=rock?c[3]:'#a7aa80';ctx.fillRect(x,y-3*px,2*px,px);
   }
  }
 if(shore>-4*px&&shore<h)for(let k=Math.floor(-camx/(8*px));k<Math.ceil((w-camx)/(8*px));k++){
  const x=Math.round(camx+k*px*8),q=grain(k,5),y=shore+q%3*px;
  ctx.fillStyle='#4e7c8b';ctx.fillRect(x,y,8*px,2*px);
  ctx.fillStyle='#aed0c9';ctx.fillRect(x+(q%3)*px,y,3*px,px);
 }
}
