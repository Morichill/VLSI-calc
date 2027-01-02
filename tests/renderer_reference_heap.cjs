'use strict';
// Measure retained heap in one renderer before and after the same table reads.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const playwright=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const {launchNative}=require('./native_desktop.cjs');
const ids=['epiRef','oxidationRef','thermalRef','amorphDoses','impGrid','umodSamples'];

async function measure(exe,profile){
 const app=await launchNative(exe,profile,playwright);
 try{
  const page=await app.firstWindow();
  await page.waitForFunction(()=>typeof current!=='undefined'&&!worker&&!!current&&!!document.querySelector('#canvas svg'),
   null,{polling:100});
  assert.equal(await page.evaluate(()=>legacyReferenceCache.size),0);
  const cdp=await page.context().newCDPSession(page);
  async function retained(){
   await cdp.send('HeapProfiler.collectGarbage');
   const {usedSize}=await cdp.send('Runtime.getHeapUsage');
   assert(Number.isFinite(usedSize)&&usedSize>0);
   return usedSize;
  }
  const before=await retained();
  const version=await page.evaluate(async ()=>(await studioDesktop.captureDiagnostics()).version);
  const loaded=await page.evaluate(keys=>{
   const begin=performance.now();
   for(const key of keys)legacyReference(key);
   return {count:legacyReferenceCache.size,elapsedMs:performance.now()-begin};
  },ids);
  assert.equal(loaded.count,ids.length);
  const after=await retained();
  return {version,before,after,extraBytes:after-before,firstReadMs:loaded.elapsedMs};
 } finally {await app.close();}
}

(async()=>{
 const [exe,output]=process.argv.slice(2);
 const folder=path.resolve(output);
 await fs.mkdir(folder);
 const samples=[];
 for(let i=0;i<5;i++){
  const result=await measure(path.resolve(exe),path.join(folder,'profile-'+i));
  samples.push(result);
  console.log(result);
 }
 await fs.writeFile(path.join(folder,'heap.json'),JSON.stringify(samples,null,2)+'\n',{flag:'wx'});
})().catch(error=>{console.error(error);process.exitCode=1});
