export const gearFootprint=Object.freeze({weapon:[2,3],body:[2,3],helmet:[2,2],gloves:[2,2],boots:[2,2],belt:[2,1],offhand:[2,3],flask:[1,2]});
export function packCells(items,columns=12,minRows=5){
 if(!Number.isSafeInteger(columns)||columns<2)throw new RangeError('Invalid column count');
 const occupied=new Set(),positions=[];
 let rows=minRows;
 for(const item of items){
  const [w,h]=item.kind==='gear'?(gearFootprint[item.slot]??[1,1]):[1,1];
  let x=0,y=0;
  find:for(;;y++)next:for(x=0;x+w<=columns;x++){
   for(let row=y;row<y+h;row++)for(let col=x;col<x+w;col++)
    if(occupied.has(row*columns+col))continue next;
   break find;
  }
  for(let row=y;row<y+h;row++)for(let col=x;col<x+w;col++)occupied.add(row*columns+col);
  positions.push({item,x,y,w,h});rows=Math.max(rows,y+h);
 }
 return {positions,rows,columns};
}
