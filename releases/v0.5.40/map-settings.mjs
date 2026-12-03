export const mapControls={terrain:[0,80,10],wall:[10,100,55],marker:[20,100,90],zoom:[50,150,100]};
const key='poe-survivor.map-settings.v1';
export function normalizeMapSettings(value){
 return Object.fromEntries(Object.entries(mapControls).map(([name,[min,max,fallback]])=>{
  const n=value?.[name];
  return [name,Number.isFinite(n)&&n>=min&&n<=max?n:fallback];
 }));
}
export function loadMapSettings(){
 try{return normalizeMapSettings(JSON.parse(globalThis.localStorage.getItem(key)));}catch{return normalizeMapSettings();}
}
export function saveMapSettings(value){try{globalThis.localStorage.setItem(key,JSON.stringify(value));}catch{}}
