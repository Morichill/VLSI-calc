'use strict';
// Verify that an actual large draft is written once across repeated logical lock events.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const playwright = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const {launchNative} = require('./native_desktop.cjs');

async function main() {
 const [exe, output] = process.argv.slice(2);
 const dir = path.resolve(output);
 await fs.mkdir(dir);
 const app = await launchNative(path.resolve(exe),path.join(dir,'profile'),playwright);
 try {
  const page = await app.firstWindow();
  await page.waitForFunction(()=>typeof current!=='undefined'&&!worker&&!!current,null,{polling:100});
  await page.evaluate(()=>{
   const source='GRID DXSI=.01 XMAX=1\nSUBSTR ELEM=Boron CONC=1e15\nPLOT';
   const routes=Array.from({length:1000},(_,i)=>({name:'lab/'+i+'/процесс.ice',source,
    files:{'sample.dat':'№'+i+' 硅 '+'a'.repeat(1024)}}));
   hydrate(JSON.stringify({format:'VLSI-Studio',version:1,name:'Draft benchmark',routes,active:0}));
   automatic=true;
   saveDraft();
   globalThis.draftEvents=[];
   const storageWrite=Storage.prototype.setItem;
   Storage.prototype.setItem=function(key,value){
    if(key===draftHeadKey)globalThis.draftEvents.push(performance.now());
    return storageWrite.call(this,key,value);
   };
  });
  const emit = event=>app.evaluate(({powerMonitor},event)=>{
   if(powerMonitor.getSystemIdleState(1)==='locked')throw Error('Real session is locked');
   powerMonitor.emit(event);
  },event);
  const measurements=[];
  for(let n=0;n<12;n++){
   await page.evaluate(n=>{
    projectName='Draft '+n;
    scheduleDraft();
    globalThis.draftMark=performance.now();
   },n);
   await emit('lock-screen');
   await emit('lock-screen');
   // Receives the lock IPC before completion. A slower machine can instead
   // complete the ordinary 300 ms timer before the injected message.
   const receipt=await page.waitForFunction(n=>{
    const stored=draftCopies(localStorage).copies[0]?.record.project;
    if(stored?.name!=='Draft '+n||draftPending)return null;
    return {count:draftEvents.length, delayMs:draftEvents.at(-1)-draftMark,
     routes:stored.routes.length, sample:stored.routes.at(-1).files['sample.dat'].slice(0,7),
     bytes:new TextEncoder().encode(JSON.stringify(stored)).length};
   },n,{polling:100,timeout:12000});
   const result=await receipt.jsonValue();
   await receipt.dispose();
   assert.equal(result.count,n+1);
   assert.equal(result.routes,1000);
   assert.equal(result.sample,'№999 硅 ');
   measurements.push(result);
   await emit('unlock-screen');
   await emit('lock-screen');
   await emit('unlock-screen');
   assert.equal(await page.evaluate(()=>draftEvents.length),n+1);
  }
  await fs.writeFile(path.join(dir,'draft-lock.json'),JSON.stringify(measurements,null,2)+'\n',{flag:'wx'});
  console.log('12 dirty drafts saved once, 12 clean lock cycles wrote nothing');
 }finally{
  await app.close();
 }
}

main().catch(error=>{console.error(error);process.exitCode=1});
