// --source runs the unchanged HTML and controls against this checkout's modules.
export async function openGame(page){
 const url=new URL(process.env.GAME_URL??'http://127.0.0.1:8123/');
 if(!url.searchParams.has('seed'))url.searchParams.set('seed','1437');
 if(process.argv.includes('--source')){
  if(!['127.0.0.1','localhost','[::1]'].includes(url.hostname))throw new Error('Source entry requires a local server');
  await page.route(url.href,async route=>{
   const response=await route.fetch();
   const html=await response.text();
   const source=html.replace(/src="\.\/releases\/v[^/"]+\/play\.mjs"/,'src="./play.mjs"');
   if(source===html)throw new Error('Missing versioned entry script');
   await route.fulfill({response,body:source});
  });
 }
 if(url.protocol==='https:'){page.setDefaultNavigationTimeout(240000);page.setDefaultTimeout(90000);}
 await page.goto(url.href);
}
