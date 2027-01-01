'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {_electron}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');

async function run(){
 const [exe,profile]=process.argv.slice(2);
 const app=await _electron.launch({executablePath:exe,args:['--vlsi-compact','--user-data-dir='+path.resolve(profile)]});
 try{
  const page=await app.firstWindow();
  const fail=[];
  page.on('pageerror',error=>fail.push(String(error)));
  await page.waitForFunction(()=>typeof current!=='undefined'&&!!current&&!worker&&!!document.querySelector('#canvas svg'));
  const emit=event=>app.evaluate(({powerMonitor},event)=>powerMonitor.emit(event),event);
  const win=await app.browserWindow(page);
  await page.evaluate(()=>{
   const save=Storage.prototype.setItem;
   window.draftWrites=0;
   Storage.prototype.setItem=function(key,value){
    if(key===draftHeadKey)window.draftWrites++;
    return save.call(this,key,value);
   };
   scheduleDraft();
  });
  await page.waitForFunction(()=>window.draftWrites===1);
  await emit('lock-screen');
  assert.equal(await win.evaluate(w=>w.isVisible()),true);
  await emit('lock-screen');
  assert.equal(await page.evaluate(()=>window.draftWrites),1);
  const project=path.resolve(profile,'pending.vlsi');
  await fs.writeFile(project,JSON.stringify({
   format:'VLSI-Studio',version:1,name:'Deferred by session lock',active:0,
   routes:[{name:'lock.ice',source:'GRID DXSI=.01 XMAX=1\nSUBSTR ELEM=Boron CONC=1e15\nPLOT',files:{}}]
  }));
  await app.evaluate(({app},file)=>app.emit('second-instance',{},['studio',file],process.cwd()),project);
  assert.notEqual(await page.evaluate(()=>projectName),'Deferred by session lock');
  await emit('unlock-screen');
  assert.equal(await win.evaluate(w=>w.isVisible()),true);
  await page.waitForFunction(()=>projectName==='Deferred by session lock'&&!worker,null,{polling:100});
  const beforeEdit=await page.evaluate(()=>{saveDraft();return window.draftWrites});
  await page.evaluate(()=>{projectName='Edited before lock';scheduleDraft()});
  await emit('lock-screen');
  await page.waitForFunction(n=>window.draftWrites===n+1,beforeEdit,{polling:100});
  assert.equal(await page.evaluate(()=>draftCopies(localStorage).copies[0].record.project.name),'Edited before lock');
  await emit('unlock-screen');
  assert.equal(await win.evaluate(w=>w.isVisible()),true);
  await page.click('#research');
  await page.click('#spaceLab');
  await page.click('#spacePlay');
  assert.equal(await page.locator('#spacePlay').textContent(),'Ⅱ');
  await emit('on-battery');
  await page.waitForFunction(()=>$('spacePlay').textContent==='▶');
  const at=await page.locator('#spaceTime').inputValue();
  await emit('on-ac');
  assert.equal(await page.locator('#spaceTime').inputValue(),at);
  await page.click('#spacePlay');
  assert.equal(await page.locator('#spacePlay').textContent(),'Ⅱ');
  await emit('lock-screen');
  await page.waitForFunction(()=>$('spacePlay').textContent==='▶');
  await emit('unlock-screen');
  assert.equal(await page.locator('#spacePlay').textContent(),'▶');
  await page.click('#close');
  await win.evaluate(w=>w.minimize());
  await emit('lock-screen');
  await emit('unlock-screen');
  assert.equal(await win.evaluate(w=>w.isMinimized()),true);
  assert.deepEqual(fail,[]);
  console.log('Lock preserves window state, saves pending drafts and stops playback');
 }finally{await app.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1});
