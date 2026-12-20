// Run after npm run build on a machine that permits Chromium.
// Serves built files through Playwright request interception; no HTTP listener.
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
let chromium;
try { ({chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright')); }
catch { try {({chromium}=require('/usr/local/lib/node_modules/playwright-core'));} catch {throw new Error('Install Playwright in your local tooling, or set PLAYWRIGHT_MODULE to its absolute module path.');} }
mkdirSync('artifacts',{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
 page.setDefaultTimeout(90000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 const files=new Set();
 const live=process.env.GAME_URL;
 page.on('response',r=>{if(r.ok())files.add(new URL(r.url()).pathname);});
 const serve=async target=>{if(!live)await target.route('https://metro.local/**',async route=>{
  const pathname=new URL(route.request().url()).pathname;
  const file=resolve('dist',pathname==='/'?'index.html':`.${pathname}`);
  assert.ok(file.startsWith(`${resolve('dist')}/`));
  try {await route.fulfill({body:readFileSync(file),contentType:({'.js':'text/javascript','.css':'text/css','.wav':'audio/wav','.html':'text/html','.woff2':'font/woff2','.webp':'image/webp'})[extname(file)]||'application/octet-stream'});}catch{await route.fulfill({status:404,body:'Not found'});}
 });};
 await serve(page);
 const click=name=>page.getByRole('button',{name}).first().click();
 await page.goto(live || 'https://metro.local/');
 await page.locator('.title').waitFor();
 await page.evaluate(()=>document.fonts.ready);
 assert.equal(await page.locator('canvas').count(),0);
 await page.screenshot({path:'artifacts/01-welcome.png'});
 await click('Daily');
 assert.equal(await page.locator('.stations li').count(),3);
 assert.equal(await page.locator('.daily').getAttribute('aria-pressed'),'true');
 await page.keyboard.press('Escape');
 await click('Controls');
 await click('Got it');
 await click('Route map');
 assert.equal(await page.locator('.stations li').count(),37);
 await page.getByRole('button',{name:/Daily express/}).click();
 assert.equal(await page.locator('.stations li').count(),3);
 await page.getByRole('button',{name:/Purple Line/}).click();
 await click('Select route');
 await click('Start driving');
 await page.locator('.console').waitFor();
 await page.waitForTimeout(2000);
 console.log('Drawing buffer:',await page.locator('canvas').evaluate(c=>[c.width,c.height]));
 const fps=await page.evaluate(()=>new Promise(resolve=>{
  const start=performance.now();let n=0;
  function frame(now){n++;if(now-start>=3000)resolve(n*1000/(now-start));else requestAnimationFrame(frame);}
  requestAnimationFrame(frame);
 }));
 console.log(`1280x720 Chromium SwiftShader cab: ${fps.toFixed(2)} fps`);
 await page.locator('.doors:enabled').waitFor();
 assert.match(await page.locator('.stats').innerText(),/100 pts/);
 await page.screenshot({path:'artifacts/02-cab-whitefield.png'});
 await page.keyboard.press('KeyR');
 await page.locator('.radio[aria-pressed=true]').waitFor();
 await page.keyboard.press('KeyD');
 await page.locator('.doors:has-text("Closing")').waitFor();
 await page.locator('.power:enabled').waitFor();
 assert.match(await page.locator('.destination h1').innerText(),/Hopefarm Channasandra/);
 await click('Power');
 await page.keyboard.press('KeyC');
 // First exterior frame may include a full software shader compile.
 await page.waitForFunction(()=>Number(document.querySelector('.speedometer strong')?.textContent)>0);
 assert.ok(Number((await page.locator('.speedometer strong').innerText()).replace(/\D/g,''))>0);
 assert.equal(await page.locator('.doors').isDisabled(),true);
 await page.keyboard.press('KeyD');
 assert.equal(await page.locator('.power').getAttribute('aria-pressed'),'true');
 await page.screenshot({path:'artifacts/03-elevated-driving.png'});
 await page.keyboard.press('Digit4');
 await page.locator('[title*="Trackside"]').waitFor();
 await page.screenshot({path:'artifacts/03-trackside.png'});
 await page.keyboard.press('Digit2');
 await page.keyboard.press('KeyX');
 await page.locator('.coast[aria-pressed=true]').waitFor();
 // Space must brake even after clicking a dashboard button (keyboard focus).
 await page.keyboard.down('Space');
 await page.locator('.emergency[aria-pressed=true]').waitFor();
 await page.keyboard.up('Space');
 await page.keyboard.press('KeyM');await page.getByRole('button',{name:'Unmute sound'}).waitFor();
 await page.keyboard.press('KeyR');
 await page.locator('.radio[aria-pressed=false]').waitFor();
 await page.keyboard.press('Escape');await page.getByRole('button',{name:'Resume drive'}).waitFor();
 await page.screenshot({path:'artifacts/04-paused.png'});
 await click('Next conditions');
 await click('Resume drive');
 await page.keyboard.press('KeyC');
 await page.locator('[title*="Front view"]').waitFor();
 for (const [width,height] of [[1440,1000],[1366,768],[1024,600],[844,390],[390,844],[320,568]]) {
  await page.setViewportSize({width,height});
  const layout=await page.evaluate(()=>{
   const desk=document.querySelector('.console'), rect=desk.getBoundingClientRect();
   const controls=[...document.querySelectorAll('button')].map(el=>{
    const r=el.getBoundingClientRect();
    return r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth && el.scrollWidth<=el.clientWidth+1;
   });
   return {height:rect.height,controls,
    pageScroll:document.documentElement.scrollHeight>innerHeight || document.documentElement.scrollWidth>innerWidth};
  });
  assert.ok(layout.height<=Math.max(145,height*.2),`${width}x${height}: HUD ${layout.height}px`);
  assert.equal(layout.pageScroll,false);
  assert.ok(layout.controls.every(Boolean),`${width}x${height}: clipped controls`);
 }
 await page.screenshot({path:'artifacts/05-mobile.png'});
 await page.reload();
 await click('Continue');
 await page.locator('.doors:enabled').waitFor();
 assert.match(await page.locator('.stats').innerText(),/100 pts/);
 await click('Pause');
 await click('Main menu');
 await click('Route map');
 await click('City Underground');
 assert.equal(await page.locator('.stations li').count(),6);
 await click('Select route');
 await click('Previous conditions');
 await click('Start driving');
 await page.locator('.console').waitFor();
 assert.match(await page.locator('.destination h1').innerText(),/Mahatma Gandhi Road/);
 await page.setViewportSize({width:1024,height:600});
 await page.waitForTimeout(1800);
 await page.screenshot({path:'artifacts/06-underground.png'});
 assert.equal([...files].filter(name=>name.endsWith('.wav')).length,9);
 for(const sky of ['Sunset','Night','Monsoon'])assert.ok(files.has(`/${sky}.webp`));
 for(const map of ['rain-tree','facades','windows'])assert.ok(files.has('/textures/'+map+'.webp'),map);
 await page.close();

 // A small desktop viewport alone does not exercise touch controls or coarse pointers.
 const phone=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 phone.setDefaultTimeout(90000);
 phone.on('pageerror',error=>errors.push(error.message));
 phone.on('console',event=>{if(event.type()==='error')errors.push(event.text());});
 await serve(phone);
 await phone.goto(live || 'https://metro.local/');
 assert.equal(await phone.evaluate(()=>matchMedia('(pointer: coarse)').matches),true);
 await phone.getByRole('button',{name:'Start driving'}).tap();
 await phone.locator('.doors:enabled').tap();
 await phone.locator('.power:enabled').tap();
 await phone.waitForFunction(()=>Number(document.querySelector('.speedometer strong')?.textContent)>5);
 await phone.locator('button[title^="Camera"]').tap();
 await phone.locator('[title*="Chase"]').waitFor();
 await phone.locator('.coast').tap();
 await phone.locator('.coast[aria-pressed=true]').waitFor();
 await phone.screenshot({path:'artifacts/07-phone.png'});
 await phone.setViewportSize({width:844,height:390});
 await phone.locator('.brake').tap();
 await phone.waitForFunction(()=>Number(document.querySelector('.speedometer strong')?.textContent)===0);
 assert.equal(await phone.locator('.doors').isDisabled(),true);
 await phone.screenshot({path:'artifacts/08-phone-landscape.png'});
 await phone.close();
 assert.deepEqual(errors,[]);
 console.log('PASS: title, route, departure, door interlock, emergency, mute, pause, 4 cameras, daily map, weather, 6 sizes, checkpoint, Underground, 9 WAVs, textures and mobile touch drive.');
} finally {await browser.close();}
