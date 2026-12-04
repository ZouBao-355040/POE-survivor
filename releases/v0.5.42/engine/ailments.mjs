import {clamp} from './core.mjs';
// Threshold-scaled ordinary ailments. All magnitudes are fractions.
export function elementalEffect(type,damage,threshold,multiplier=1){
 if(!['chill','shock'].includes(type)||threshold<=0)throw new Error('Invalid effect');
 const effect=.5*Math.pow(Math.max(0,damage)/threshold,.4)*multiplier;
 return effect<.05?0:clamp(effect,0,type==='chill'?.3:.5);
}
// Baseline alternate ailment coefficients; verify against target PoE patch.
export function alternateEffect(type,damage,threshold,multiplier=1){
 const rules={scorch:[.5,.3,.02],brittle:[.10,.06,.01],sap:[1/3,.2,.02]};
 if(!rules[type]||threshold<=0)throw new Error('Invalid alternate ailment');
 const [coefficient,cap,min]=rules[type];
 const effect=coefficient*Math.pow(Math.max(0,damage)/threshold,.4)*multiplier;
 return effect<min?0:clamp(effect,0,cap);
}
export function freezeDuration(coldDamage,threshold,multiplier=1){
 if(threshold<=0)throw new Error('Invalid threshold');
 const duration=6*Math.min(.5,Math.max(0,coldDamage)/threshold)*multiplier;
 return duration<.3?0:duration;
}
