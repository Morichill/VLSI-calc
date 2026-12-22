'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const {setTimeout: delay}=require('node:timers/promises');
const {_electron}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const {exercise}=require('./compute_cases.cjs');

async function run(){
 const [exe,profile,report,hours='6']=process.argv.slice(2);
 const duration=Number(hours)*3600000;
 assert(Number.isFinite(duration)&&duration>=60000);
 const app=await _electron.launch({executablePath:exe,args:['--vlsi-compact','--user-data-dir='+profile]});
 const record=row=>fs.appendFileSync(report,JSON.stringify({time:new Date().toISOString(),...row})+'\n');
 try{
  const page=await app.firstWindow(),errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  await page.waitForFunction(()=>typeof current!=='undefined'&&!!current&&!worker&&!!document.querySelector('#canvas svg'));
  const cdp=await page.context().newCDPSession(page);
  const started=performance.now();
  const metrics=()=>app.evaluate(({app})=>app.getAppMetrics().map(p=>({
   id:p.pid+':'+p.creationTime,cpu:p.cpu.cumulativeCPUUsage,rss:p.memory.workingSetSize
  })));
  const mib=2**20;
  let reference,outputs,cycle=0,previousMetrics,worst=0;
  record({event:'start',hours:Number(hours),runtime:await app.evaluate(()=>process.versions.electron)});
  while(performance.now()-started<duration){
   const work=[];
   for(const name of ['mesh','search']){
    const t=performance.now();
    const result=await exercise(page,name,profile);
    work.push({name,ms:performance.now()-t,value:result.value});
   }
   await page.click('#profiles');
   await page.click('#mesh3');
   for(const [key,value] of Object.entries({nx:'20',ny:'20',nz:'19'})){
    const field=page.locator('#block_'+key);
    await field.fill(value);
    await field.press('Tab');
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
   assert.deepEqual(errors,[]);
   if(!outputs)outputs=work.map(w=>w.value);
   else assert.deepEqual(work.map(w=>w.value),outputs);

   await delay(5000);
   const idleStart=performance.now(),before=await metrics();
   await delay(duration<300000?6000:25000);
   const after=await metrics(),idleMs=performance.now()-idleStart;
   const cpu=after.reduce((sum,p)=>sum+p.cpu-(before.find(q=>q.id===p.id)?.cpu||0),0)*100000/idleMs;
   const rss=after.reduce((sum,p)=>sum+p.rss,0)/1024;
   await cdp.send('HeapProfiler.collectGarbage');
   const heap=(await cdp.send('Runtime.getHeapUsage')).usedSize/mib;
   const {nodes,documents,jsEventListeners}=await cdp.send('Memory.getDOMCounters');
   const point={heap,rss,nodes,documents,jsEventListeners};
   record({event:'cycle',cycle:++cycle,elapsedMs:performance.now()-started,cpuPercentOfCore:cpu,
    ...point,work:work.map(({name,ms})=>({name,ms}))});
   assert(Number.isFinite(cpu)&&cpu>=0&&rss>0&&rss<850);
   worst=Math.max(worst,cpu);
   if(cycle===3)reference=point;
   if(reference){
    assert(heap-reference.heap<8&&nodes-reference.nodes<500&&jsEventListeners-reference.jsEventListeners<100);
    assert(documents<=reference.documents);
    assert(rss-reference.rss<160);
   }
   previousMetrics=point;
  }
  assert(cycle>=3);
  assert(worst<5,'idle CPU exceeded 5% of one core');
  record({event:'pass',cycle,elapsedMs:performance.now()-started,worstIdleCpuPercentOfCore:worst,
    final:previousMetrics});
 }catch(error){
  record({event:'fail',message:String(error)});
  throw error;
 }finally{await app.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1});
