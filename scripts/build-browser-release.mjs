// Stage a versioned runtime so a new release cannot import old CDN cache entries.
import {cpSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {buildVersion} from '../engine/version-check.mjs';
const file=path=>new URL('../'+path,import.meta.url);
const dest=path=>file('releases/v'+buildVersion+'/'+path);
mkdirSync(dest('engine'),{recursive:true});
for(const entry of readdirSync(file('engine')).filter(s=>s.endsWith('.mjs')&&!s.endsWith('.test.mjs')))
 cpSync(file('engine/'+entry),dest('engine/'+entry));
for(const entry of ['combat-visuals.mjs','greybox-view.mjs','map-settings.mjs','pixel-art.mjs','talent-ui.mjs','item-art.mjs'])cpSync(file(entry),dest(entry));
const play=readFileSync(file('play.mjs'),'utf8').replace("new URL('./version.json',import.meta.url)","new URL('../../version.json',import.meta.url)")
 .replace(/gear-icons\.svg\?v=[^#']+/, 'gear-icons.svg?v='+buildVersion);
writeFileSync(dest('play.mjs'),play);
cpSync(file('assets'),dest('assets'),{recursive:true});
