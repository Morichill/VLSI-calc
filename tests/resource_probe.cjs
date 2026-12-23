'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const {setTimeout: delay}=require('node:timers/promises');
const {_electron}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const {exercise}=require('./compute_cases.cjs');
const {cpuSnapshot,cpuWindow}=require('./cpu_window.cjs');

async function run(){
 const [exe,profile,report,mode,limit='150',settle='800']=process.argv.slice(2);
 assert(['idle','mesh','search','legacy','visibility'].includes(mode));
 const count=Number(limit),wait=Number(settle);
 assert(Number.isInteger(count)&&count>1&&Number.isFinite(wait)&&wait>=0);
 const app=await _electron.launch({executablePath:exe,args:['--vlsi-compact','--user-data-dir='+profile]});
 const record=row=>fs.appendFileSync(report,JSON.stringify({time:new Date().toISOString(),mode,...row})+'\n');
 try{
  const page=await app.firstWindow();
  await page.waitForFunction(()=>typeof current!=='undefined'&&!!current&&!worker&&!!document.querySelector('#canvas svg'));
  const cdp=await page.context().newCDPSession(page);
  const win=await app.browserWindow(page);
  const get=()=>cpuSnapshot(app);
  const idle=mode==='idle'||mode==='visibility';
  for(let i=1;i<=count;i++){
   const before=await get();
   if(mode==='legacy'||mode==='mesh')await exercise(page,'mesh',profile);
   if(mode==='legacy'||mode==='search')await exercise(page,'search',profile);
   if(mode==='legacy'){
    await page.click('#profiles');
    await page.click('#mesh3');
    for(const [key,value] of Object.entries({nx:'20',ny:'20',nz:'19'})){
     await page.fill('#block_'+key,value);
     await page.press('#block_'+key,'Tab');
    }
    await page.locator('#writeMSH:enabled').waitFor();
    await page.click('#close');
    await page.click('#research');
    await page.click('#tradeoffLab');
    await page.fill('#tradeoff_size','120');
    await page.fill('#tradeoff_gen','40');
    await page.click('#sheetRun');
    await page.locator('#sheetJSON:enabled').waitFor();
    await page.click('#close');
   }
   if(mode==='visibility'){
    await win.evaluate(w=>w.minimize());
    await delay(800);
    await win.evaluate(w=>w.restore());
   }
   const activeEnd=await get();
   if(wait>=5000)await delay(5000);
   const idleStart=await get();
   await delay(wait);
   const after=await get();
   const idleCpu=cpuWindow(idleStart,after),activeCpu=cpuWindow(before,activeEnd);
   if(!idle)await cdp.send('HeapProfiler.collectGarbage');
   const {usedSize,embedderHeapUsedSize,backingStorageSize}=await cdp.send('Runtime.getHeapUsage');
   record({cycle:i,idleCpu,activeCpu,after:after.processes,
    usedSize,embedderHeapUsedSize,backingStorageSize,workers:page.workers().length});
  }
 }finally{await app.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1});
