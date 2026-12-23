'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const {setTimeout: delay}=require('node:timers/promises');
const playwright=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const path=require('node:path');
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const {cpuSnapshot,cpuWindow}=require('./cpu_window.cjs');
const exec=promisify(execFile);

async function run(){
 const [exe,profile,report,hours='6',transitionEvery='0']=process.argv.slice(2);
 const duration=Number(hours)*3600000;
 const transitionInterval=Number(transitionEvery);
 const osCpu=process.platform==='win32'&&process.env.VLSI_SOAK_OS_CPU==='1';
 const nativeLaunch=process.env.VLSI_SOAK_NATIVE_LAUNCH==='1';
 assert(Number.isFinite(duration)&&duration>=60000);
 assert(Number.isInteger(transitionInterval)&&transitionInterval>=0);
 const app=nativeLaunch?await require('./native_desktop.cjs').launchNative(exe,profile,playwright):
  await playwright._electron.launch({executablePath:exe,args:['--vlsi-compact','--user-data-dir='+profile]});
 const record=row=>fs.appendFileSync(report,JSON.stringify({time:new Date().toISOString(),...row})+'\n');
 try{
  await app.evaluate(({powerMonitor,powerSaveBlocker})=>{
   powerSaveBlocker.start('prevent-app-suspension');
   const log=globalThis.soakPowerEvents=[];
   globalThis.soakNativeLocked=powerMonitor.getSystemIdleState(1)==='locked';
   for(const event of ['suspend','resume','on-ac','on-battery','lock-screen','unlock-screen','speed-limit-change']){
    powerMonitor.on(event,()=>{
     if(!globalThis.soakInjectingPower&&['lock-screen','unlock-screen'].includes(event))
      globalThis.soakNativeLocked=event==='lock-screen';
     log.push({event,when:Date.now(),injected:!!globalThis.soakInjectingPower});
     if(log.length>256)log.shift();
    });
   }
  });
  const page=await app.firstWindow(),errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  await page.waitForFunction(()=>typeof current!=='undefined'&&!!current&&!worker&&!!document.querySelector('#canvas svg'),
   null,{polling:100});
  const isLocked=()=>app.evaluate(({powerMonitor})=>
   globalThis.soakNativeLocked||powerMonitor.getSystemIdleState(1)==='locked');
  const cdp=await page.context().newCDPSession(page);
  if(nativeLaunch)assert(await app.evaluate(({app})=>[
   'disable-background-timer-throttling','disable-backgrounding-occluded-windows',
   'disable-renderer-backgrounding'
  ].every(flag=>!app.commandLine.hasSwitch(flag))));
  const started=performance.now();
  const metrics=async()=>{
   const snapshot=await cpuSnapshot(app);
   if(!osCpu)return snapshot;
   const {stdout}=await exec(process.env.VLSI_SOAK_PYTHON||'python',
    [path.join(__dirname,'windows_cpu.py'),...snapshot.processes.map(p=>String(p.pid))],
    {timeout:10000,windowsHide:true});
   const native=JSON.parse(stdout);
   const byPid=new Map(snapshot.processes.map(p=>[p.pid,p]));
   return {...snapshot,...native,processes:native.processes.map(p=>({...byPid.get(p.pid),...p}))};
  };
  const mib=2**20;
  let reference,outputs,cycle=0,previousMetrics,worst=0;
  record({event:'start',hours:Number(hours),runtime:await app.evaluate(()=>process.versions.electron),
   revision:process.env.VLSI_SOAK_REVISION,transitionInterval,cpuSource:osCpu?'windows':'electron',nativeLaunch});
  while(performance.now()-started<duration){
   const work=[];
   const exported=async(name,selector)=>{
    const t=performance.now();
    const file=path.resolve(profile,'export-'+name);
    await app.evaluate(({session},target)=>{
     // Set the save path in the desktop process to exercise its real export
     // without waiting for the operating system's Save As dialog.
     globalThis.soakExport=new Promise(resolve=>{
      session.defaultSession.once('will-download',(_,item)=>{
       item.setSavePath(target);
       item.once('done',(__,state)=>resolve(state));
      });
     });
    },file);
    await page.evaluate(selector=>document.querySelector(selector).click(),selector);
    const state=await app.evaluate(async()=>{
     let timer;
     try{return await Promise.race([globalThis.soakExport,new Promise(resolve=>{
      timer=setTimeout(()=>resolve('timeout'),30000);
     })])}finally{clearTimeout(timer);delete globalThis.soakExport}
    });
    assert.equal(state,'completed');
    const value=require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    fs.unlinkSync(file);
    work.push({name,ms:performance.now()-t,value});
   };
   let workload='locked';
   const lockedAtStart=await isLocked();
   // Validate the workload once even if the unattended machine starts
   // locked. All following locked cycles sample ordinary idle behaviour.
   const hiddenCheck=lockedAtStart&&cycle===0;
   if(!lockedAtStart||hiddenCheck){
    const workStart=Date.now();
    const click=selector=>hiddenCheck?page.evaluate(q=>document.querySelector(q).click(),selector):
     page.click(selector,{timeout:4000});
    try{
     await page.evaluate(()=>{
      if($('dialog').open)$('dialog').close();
      $('profiles').click();
     });
     await click('#mesh3');
     if(hiddenCheck)await page.evaluate(()=>{
      for(const key of ['nx','ny','nz'])$('block_'+key).value=key==='nz'?19:20;
      $('block_nz').dispatchEvent(new Event('change',{bubbles:true}));
     });
     else for(const [key,value] of Object.entries({nx:'20',ny:'20',nz:'19'})){
       const field=page.locator('#block_'+key);
       await field.fill(value,{timeout:4000});
       await field.press('Tab',{timeout:4000});
      }
     await page.locator('#writeMSH:enabled').waitFor({state:'attached',timeout:10000});
     await exported('mesh','#writeMSH');
     await click('#close');
     await click('#research');
     await click('#tradeoffLab');
     if(hiddenCheck)await page.evaluate(()=>{$('tradeoff_size').value=120;$('tradeoff_gen').value=40});
     else{
      await page.fill('#tradeoff_size','120',{timeout:4000});
      await page.fill('#tradeoff_gen','40',{timeout:4000});
     }
     await click('#sheetRun');
     await page.locator('#sheetJSON:enabled').waitFor({state:'attached',timeout:10000});
     await exported('search','#sheetJSON');
     await click('#close');
     if(!outputs)outputs=work.map(w=>w.value);
     else assert.deepEqual(work.map(w=>w.value),outputs);
     workload=hiddenCheck?'completed-hidden':'completed';
    }catch(error){
     const interrupted=await app.evaluate((_,since)=>globalThis.soakPowerEvents.some(row=>
      !row.injected&&row.event==='lock-screen'&&row.when>=since),workStart);
     if(error.name!=='TimeoutError'||!interrupted)throw error;
     await page.evaluate(()=>{if($('dialog').open)$('dialog').close()});
     workload='interrupted-by-lock';
    }
   }
   assert.deepEqual(errors,[]);

   await delay(5000);
   const before=await metrics();
   const idleDuration=duration<300000?6000:25000;
   if(transitionInterval&&(cycle+1)%transitionInterval===0){
    const emit=event=>app.evaluate(({powerMonitor},event)=>{
     // Never let a test notification replace actual Windows lock state.
     if(['lock-screen','unlock-screen'].includes(event)&&
        (globalThis.soakNativeLocked||powerMonitor.getSystemIdleState(1)==='locked'))return;
     globalThis.soakInjectingPower=true;
     try{powerMonitor.emit(event)}finally{globalThis.soakInjectingPower=false}
    },event);
    await delay(2000);
    if((cycle+1)/transitionInterval%2){
     await emit('lock-screen');
     await delay(2000);
     await emit('unlock-screen');
    }else{
     await emit('on-battery');
     await delay(2000);
     await emit('on-ac');
    }
    await delay(idleDuration-4000);
   }else await delay(idleDuration);
   const after=await metrics();
   const idle=cpuWindow(before,after);
   const rss=after.processes.reduce((sum,p)=>sum+p.rss,0)/1024;
   const privateMiB=after.processes.reduce((sum,p)=>sum+p.privateKiB,0)/1024;
   await cdp.send('HeapProfiler.collectGarbage');
   const heap=(await cdp.send('Runtime.getHeapUsage')).usedSize/mib;
   const {nodes,documents,jsEventListeners}=await cdp.send('Memory.getDOMCounters');
   const point={heap,rss,privateMiB,nodes,documents,jsEventListeners,workers:page.workers().length};
   record({event:'cycle',cycle:++cycle,elapsedMs:performance.now()-started,cpuPercentOfCore:idle.percent,
    ...point,idleMs:idle.elapsedMs,cpuByProcess:idle.processes,exitedDuringIdle:idle.exited,
    powerEvents:idle.powerEvents,workload,
    work:work.map(({name,ms})=>({name,ms}))});
   assert(Number.isFinite(idle.percent)&&idle.percent>=0&&rss>0&&rss<850&&privateMiB>0&&point.workers===0);
   worst=Math.max(worst,idle.percent);
   if(cycle===3)reference=point;
   if(reference){
    assert(heap-reference.heap<8&&nodes-reference.nodes<500&&jsEventListeners-reference.jsEventListeners<100);
    assert(documents<=reference.documents);
    assert(rss-reference.rss<160);
   }
   previousMetrics=point;
  }
  assert(cycle>=3);
  assert(outputs,'no completed workload cycle while unlocked');
  assert(worst<5,'idle CPU exceeded 5% of one core');
  record({event:'pass',cycle,elapsedMs:performance.now()-started,worstIdleCpuPercentOfCore:worst,
    final:previousMetrics});
 }catch(error){
  record({event:'fail',message:String(error)});
  throw error;
 }finally{
  const child=app.process();
  const closed=await Promise.race([app.close().then(()=>true),delay(10000,false,{ref:false})]);
  if(!closed&&child.exitCode===null&&child.signalCode===null)child.kill();
 }
}
run().catch(error=>{console.error(error);process.exitCode=1});
