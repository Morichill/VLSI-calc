'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {setTimeout: delay}=require('node:timers/promises');
const {_electron}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const {cpuSnapshot}=require('./cpu_window.cjs');
const {analyzeVisualSoak}=require('../src/visualSoak');

const openWindow={
 async mesh(page){
  await page.click('#profiles');await page.click('#mesh3');
  await page.evaluate(()=>{
   for(const [key,value] of Object.entries({nx:20,ny:20,nz:19}))$('block_'+key).value=value;
   $('block_nz').dispatchEvent(new Event('change',{bubbles:true}));
  });
  await page.locator('#writeMSH:enabled').waitFor({state:'attached'});
 },
 async pareto(page){
  await page.click('#research');await page.click('#tradeoffLab');
  await Promise.all([page.waitForEvent('worker'),page.evaluate(()=>{
    $('tradeoff_size').value=120;$('tradeoff_gen').value=80;$('sheetRun').click();
  })]);
 },
 async section(page){
  await page.click('#visual');await page.click('#layerLab');
  await page.locator('#crossView svg').waitFor();
 }
};

async function run(){
 const [exe,profile,settings,output,count='3',revision='local',warmup='0']=process.argv.slice(2);
 const p=analyzeVisualSoak(fs.readFileSync(settings,'utf8')).conditions,cycles=Number(count);
 p.warmupCycles=Number(warmup);
 assert(Number.isInteger(p.warmupCycles)&&p.warmupCycles>=0&&p.warmupCycles<=30,'warmup');
 assert(Number.isInteger(cycles)&&cycles>=3+p.warmupCycles&&cycles<=900,'cycles');
 p.source={kind:'desktop',revision};p.samples=[];
 const app=await _electron.launch({executablePath:path.resolve(exe),
  args:['--vlsi-compact','--user-data-dir='+path.resolve(profile)],timeout:60000});
 try{
  const page=await app.firstWindow();
  page.setDefaultTimeout(25000);
  const errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  await page.waitForFunction(()=>typeof current!=='undefined'&&!!current&&!worker&&!!document.querySelector('#canvas svg'));
  const cdp=await page.context().newCDPSession(page);
  const start=performance.now(),seen=new Set(),retainedWorkers=[];
  page.on('worker',worker=>seen.add(worker));
  const sample=async(cycle,window,phase)=>{
   const [metrics,dom]=await Promise.all([cpuSnapshot(app),cdp.send('Memory.getDOMCounters')]);
   assert(metrics.processes.every(row=>Number.isFinite(row.privateKiB)), 'private memory unavailable');
   return {cycle,window,phase,elapsedMs:performance.now()-start,
    privateMiB:metrics.processes.reduce((sum,row)=>sum+row.privateKiB,0)/1024,
    domNodes:dom.nodes,workers:page.workers().length};
  };
  for(let cycle=1;cycle<=cycles;cycle++){
   const planned=start+(cycle-1)*p.cyclePeriodMs;
   if(performance.now()<planned)await delay(planned-performance.now());
   for(const name of p.windows){
    const baseline=new Set(page.workers());
    seen.clear();
    p.samples.push(await sample(cycle,name,'before'));
    await openWindow[name](page);
    if(name!=='section')assert(seen.size>0,name+' did not start a worker');
    p.samples.push(await sample(cycle,name,'open'));
    await page.click('#close');
    // Chromium dispatches the close event asynchronously. Wait for the
    // application's teardown before collecting and measuring DOM objects.
    await page.waitForFunction(()=>!$('dialog').open&&!$('content').firstElementChild,
     null,{polling:20,timeout:4000});
    const deadline=performance.now()+4000;
    const retained=()=>page.workers().filter(worker=>!baseline.has(worker));
    while(retained().length&&performance.now()<deadline)await delay(30);
    await cdp.send('HeapProfiler.collectGarbage');
    p.samples.push(await sample(cycle,name,'closed'));
    if(retained().length)retainedWorkers.push({cycle,window:name,count:retained().length});
   }
   assert.deepEqual(errors,[]);
   if(cycle>=3+p.warmupCycles){
    const result=analyzeVisualSoak(JSON.stringify(p));
    const temporary=output+'.tmp';
    fs.writeFileSync(temporary,JSON.stringify(result,null,2));
    fs.renameSync(temporary,output);
    if(cycle===cycles){
     assert.deepEqual(retainedWorkers,[]);
     assert(result.summary.every(row=>row.passed),JSON.stringify(result.summary));
    }
   }
   console.log('Visualization cycle',cycle,'of',cycles);
  }
 }finally{await app.close()}
}

run().catch(error=>{console.error(error);process.exitCode=1});
