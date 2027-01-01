'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {_electron}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');

async function main(){
 const [exe,folder,...flags]=process.argv.slice(2);
 const dir=path.resolve(folder),profile=path.join(dir,'profile');
 const file=path.join(profile,'vlsi-runtime.json');
 await fs.mkdir(path.dirname(dir),{recursive:true});
 await fs.mkdir(dir);
 let reference;
 async function session(args,check){
  const app=await _electron.launch({executablePath:path.resolve(exe),args:[...args,'--user-data-dir='+profile],timeout:90000});
  try{
   const page=await app.firstWindow(),errors=[];
   page.setDefaultTimeout(45000);
   page.on('pageerror',error=>errors.push(String(error)));
   assert.equal(path.resolve(await app.evaluate(({app})=>app.getPath('userData'))),profile);
   await page.waitForFunction(()=>typeof current!=='undefined'&&!worker&&!!current,null,{polling:100});
   const result=await page.evaluate(()=>[current.ox,Array.from(current.x),Array.from(current.curves[0].y)]);
   if(!reference)reference=result;
   assert.deepEqual(result,reference);
   await check(page,app);
   assert.deepEqual(errors,[]);
  }finally{await app.close()}
 }
 async function open(page){
  await page.click('#fileToggle');
  await page.click('#runtimeMenu');
  await page.waitForSelector('#runtimeMode');
 }
 const state=page=>page.evaluate(()=>studioDesktop.runtimeSettings());
 const saved=page=>page.waitForFunction(()=>$('saveRuntime').disabled&&!$('runtimeMode').disabled,null,{polling:100});
 const screenshot=(page,name)=>flags.includes('--shots')?
  page.locator('#dialog').screenshot({path:path.join(dir,name+'.png')}):null;
 await session([],async(page,app)=>{
  const initial=await state(page);
  assert.deepEqual(initial.saved,{mode:'auto',graphics:'auto'});
  const win=await app.browserWindow(page);
  for(const [lang,label,width] of [['ru','Производительность',1160],['en','Performance',870],['zh','性能',860]]){
   await win.evaluate((w,width)=>{w.unmaximize();w.setSize(width,690)},width);
   await page.selectOption('#lang',lang);
   await open(page);
   assert.equal(await page.innerText('#dialogTitle'),label);
   assert(await page.evaluate(()=>$('dialog').scrollWidth<=$('dialog').clientWidth+1&&
    $('runtimePanel').offsetHeight<520));
   assert(await page.isDisabled('#saveRuntime'));
   await page.selectOption('#runtimeGraphics','software');
   assert(await page.isEnabled('#saveRuntime'));
   await screenshot(page,lang);
   await page.keyboard.press('Escape');
   await page.waitForFunction(()=>document.activeElement?.id==='fileToggle');
   assert.deepEqual((await state(page)).saved,initial.saved);
  }
  await page.selectOption('#lang','ru');
  await open(page);
  await page.click('#sampleRuntime');
  assert(await page.isDisabled('#sampleRuntime'));
  await page.waitForFunction(()=>!$('sampleRuntime').disabled,null,{polling:100});
  assert.match(await page.innerText('#runningCpu'),/%/);
  assert.match(await page.innerText('#runningGpu'),/%/);
  await screenshot(page,'usage');
  await page.selectOption('#runtimeMode','compact');
  await page.selectOption('#runtimeGraphics','software');
  await fs.mkdir(file);
  await page.click('#saveRuntime');
  await page.waitForFunction(()=>$('runtimeNote').textContent.includes('Ошибка'));
  assert.equal(await page.inputValue('#runtimeGraphics'),'software');
  assert(await page.isEnabled('#saveRuntime'));
  await fs.rmdir(file);
  await page.click('#saveRuntime');
  await saved(page);
  assert.deepEqual((await state(page)).active,initial.active);
  assert.deepEqual(JSON.parse(await fs.readFile(file,'utf8')),{version:1,mode:'compact',graphics:'software'});
  await screenshot(page,'saved');
 });
 await session([],async page=>{
  const live=await state(page);
  assert(live.active.compact&&live.active.software);
  assert(!live.accelerated);
  assert(await page.evaluate(()=>studioDesktop.compact));
  await open(page);
  await page.click('#resetRuntime');
  await page.click('#saveRuntime');
  await saved(page);
  assert.equal((await state(page)).saved.graphics,'auto');
 });
 await fs.writeFile(file,'broken');
 await session(['--vlsi-full'],async page=>{
  const live=await state(page);
  assert(live.invalid&&!live.active.compact&&!live.active.software);
  await open(page);
  assert(await page.isEnabled('#saveRuntime'));
  await page.click('#saveRuntime');
  await saved(page);
  assert(!(await state(page)).invalid);
 });
 console.log('Isolated runtime settings, restart, RU/EN/ZH, failed save, corrupt file, CPU sample and identical curves passed');
}
main().catch(e=>{console.error(e);process.exitCode=1});
