'use strict';
// Run with a fresh directory. Only the OS file chooser is substituted.
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const {setTimeout:delay}=require('node:timers/promises');
const {createHash}=require('node:crypto');
const {cpuSnapshot,cpuWindow}=require('./cpu_window.cjs');
const playwright=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');

function validateProject(bytes,index){
 const saved=JSON.parse(bytes.toString('utf8'));
 assert.equal(saved.format,'VLSI-Studio');
 assert.equal(saved.version,1);
 assert.equal(saved.active,index);
 assert.equal(saved.routes.length,1000);
 const suffix=' 硅 '+'a'.repeat(1024);
 for(const [i,route] of saved.routes.entries()){
  assert.equal(route.name,'lab/'+i+'/процесс.ice');
  assert.equal(route.files['sample.dat'],'№'+i+suffix);
 }
}

async function main(){
 const [exe,directory,duration='1200',graphics='default']=process.argv.slice(2);
 assert(['default','software','saved-software'].includes(graphics));
 const seconds=Number(duration);
 assert(Number.isInteger(seconds)&&seconds>=30&&seconds<=21600);
 const nativeLaunch=process.env.VLSI_SOAK_NATIVE_LAUNCH==='1';
 const transitionEvery=Number(process.env.VLSI_PROJECT_LOCK_EVERY||0);
 assert(Number.isInteger(transitionEvery)&&transitionEvery>=0);
 assert(!transitionEvery||nativeLaunch,'Lock trials require normal Chromium background scheduling');
 assert(!nativeLaunch||graphics!=='software','Use saved-software for native launches');
 const dir=path.resolve(directory);
 await fs.mkdir(path.dirname(dir),{recursive:true});
 await fs.mkdir(dir);
 const log=path.join(dir,'cycles.jsonl'),output=path.join(dir,'project.vlsi');
 await fs.writeFile(log,'',{flag:'wx'});
 const record=row=>fs.appendFile(log,JSON.stringify(row)+'\n');
 const profile=path.join(dir,'profile');
 const args=['--user-data-dir='+profile];
 if(graphics==='saved-software'){
  await fs.mkdir(profile);
  const saved={version:1,mode:'compact',graphics:'software'};
  await fs.writeFile(path.join(profile,'vlsi-runtime.json'),JSON.stringify(saved),{flag:'wx'});
 }else args.push('--vlsi-compact');
 if(graphics==='software')args.push('--disable-gpu');
 const app=nativeLaunch?
  await require('./native_desktop.cjs').launchNative(path.resolve(exe),profile,playwright,
   graphics==='saved-software'?[]:['--vlsi-compact']):
  await playwright._electron.launch({executablePath:path.resolve(exe),args,timeout:90000});
 try{
  await app.evaluate(({app,dialog,powerMonitor,powerSaveBlocker},{file,transitionEvery})=>{
   // Keep the machine awake for the timed run without keeping the display on.
   if(transitionEvery)powerSaveBlocker.start('prevent-app-suspension');
   dialog.showSaveDialog=async()=>({canceled:false,filePath:file});
   const log=globalThis.soakEvents=[];
   globalThis.soakSessionLocked=powerMonitor.getSystemIdleState(1)==='locked';
   const add=(event,detail)=>log.push({event,when:Date.now(),injected:!!globalThis.soakInjectingPower,...detail});
   for(const event of ['lock-screen','unlock-screen','suspend','resume','on-ac','on-battery']){
    powerMonitor.on(event,()=>{
     if(!globalThis.soakInjectingPower&&['lock-screen','unlock-screen'].includes(event))
      globalThis.soakSessionLocked=event==='lock-screen';
     add(event);
    });
   }
   app.on('gpu-info-update',()=>add('gpu-info-update'));
   app.on('child-process-gone',(_,details)=>add('child-process-gone',{
    type:details.type,reason:details.reason,exitCode:details.exitCode
   }));
  },{file:output,transitionEvery});
  const page=await app.firstWindow();
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  // requestAnimationFrame pauses when a Windows session is locked.
  const ready=async()=>{
   await page.waitForFunction(()=>typeof current!=='undefined'&&!worker&&(!!current||!!lastError),null,{polling:150});
   const error=await page.evaluate(()=>lastError);
   assert(!error,String(error));
  };
  await ready();
  await record({event:'loaded',time:new Date().toISOString()});
  const cdp=await page.context().newCDPSession(page);
  const identity=await page.evaluate(async()=>{
   const host=await studioDesktop.captureDiagnostics();
   automatic=false;
   const source='GRID DXSI=.01 XMAX=1\nSUBSTR ELEM=Boron CONC=1e15\nPLOT';
   const routes=Array.from({length:1000},(_,i)=>({name:'lab/'+i+'/процесс.ice',source,
    files:{'sample.dat':'№'+i+' 硅 '+'a'.repeat(1024)}}));
   hydrate(JSON.stringify({format:'VLSI-Studio',version:1,name:'Лаборатория',routes,active:0}));
   return {version:host.version,architecture:host.architecture,compact:host.compact};
  });
  assert(identity.compact);
  if(graphics==='saved-software'){
   const {active,invalid}=await page.evaluate(()=>studioDesktop.runtimeSettings());
   assert.deepEqual(active,{compact:true,software:true,forcedMode:null,forcedSoftware:false});
   assert.equal(invalid,false);
  }
  await ready();
  const begin=performance.now();
  let cycles=0;
  const features=await app.evaluate(({app})=>{
   const {gpu_compositing,rasterization,webgl}=app.getGPUFeatureStatus();
   return {gpu_compositing,rasterization,webgl};
  });
  await record({event:'start',...identity,seconds,routes:1000,graphics,features,nativeLaunch,transitionEvery,time:new Date().toISOString()});
  const locked=()=>app.evaluate(({powerMonitor})=>
   globalThis.soakSessionLocked||powerMonitor.getSystemIdleState(1)==='locked');
  const emit=event=>app.evaluate(({powerMonitor},event)=>{
   if(globalThis.soakSessionLocked||powerMonitor.getSystemIdleState(1)==='locked')return false;
   globalThis.soakInjectingPower=true;
   try{powerMonitor.emit(event);return true}
   finally{globalThis.soakInjectingPower=false}
  },event);
  const idleTarget=seconds<120?1800:12000;
  let reference;
  do{
   const waitStart=Date.now();
   while(await locked()){
    assert(Date.now()-waitStart<90000,'Session remained locked during the project workload');
    await delay(1000);
   }
   const index=(cycles*173+91)%1000;
   const started=performance.now();
   await page.evaluate(i=>{
    $('routePicker').click();
    $('routeQuery').value='#'+(i+1);
    $('routeQuery').dispatchEvent(new Event('input'));
    $('routeMatches').firstElementChild.click();
   },index);
   await ready();
   const values=await page.evaluate(()=>[active,current.x.length,current.curves[0].y[0],$('tabs').childElementCount]);
   assert.equal(values[0],index);
   if(!reference)reference=values.slice(1);
   assert.deepEqual(values.slice(1),reference);
   assert(values[3]<=31);
   const switchMs=performance.now()-started;
   await page.evaluate(()=>{
    changed=true;scheduleDraft();
    projectDialog();$('writeProject').click();
   });
   await page.waitForFunction(()=>!savingProject,null,{polling:100});
   assert(await page.evaluate(()=>!changed&&!$('dialog').open));
   const saveMs=performance.now()-started-switchMs;
   const bytes=await fs.readFile(output);
   validateProject(bytes,index);
   assert(!(await fs.readdir(dir)).some(name=>name.startsWith('.vlsi-export-')));
   assert.deepEqual(errors,[]);
   await delay(12000);
   const visible=await page.evaluate(()=>({
    hidden:document.hidden,focused:document.hasFocus(),animations:document.getAnimations().length
   }));
   const before=await cpuSnapshot(app);
   if(transitionEvery&&(cycles+1)%transitionEvery===0&&idleTarget===12000){
    await delay(1000);
    if(await emit('lock-screen')){
     await delay(4000);
     await emit('unlock-screen');
    }
   }
   await delay(Math.max(0,idleTarget-(Date.now()-before.wall)));
   const after=await cpuSnapshot(app);
   const idle=cpuWindow(before,after);
   const events=await app.evaluate(()=>globalThis.soakEvents.splice(0));
   assert(Math.abs(idle.elapsedMs-idleTarget)<=1500&&Math.abs(after.wall-before.wall-idleTarget)<=1500,
    'Sleep or clock change interrupted the idle measurement');
   await cdp.send('HeapProfiler.collectGarbage');
   const heap=(await cdp.send('Runtime.getHeapUsage')).usedSize/2**20;
   const {nodes,documents,jsEventListeners}=await cdp.send('Memory.getDOMCounters');
   const privateMiB=after.processes.reduce((sum,p)=>sum+p.privateKiB,0)/1024;
   const rss=after.processes.reduce((sum,p)=>sum+p.rss,0)/1024;
   const point={event:'cycle',cycle:++cycles,index,elapsedMs:performance.now()-begin,
    switchMs,saveMs,bytes:bytes.length,digest:createHash('sha256').update(bytes).digest('hex'),
    heap,privateMiB,rss,nodes,documents,jsEventListeners,workers:page.workers().length,
    idleMs:idle.elapsedMs,cpuPercentOfCore:idle.percent,exited:idle.exited.length,
    idleFrom:before.wall,idleTo:after.wall,events,
    newProcesses:idle.processes.filter(p=>p.new).map(p=>p.type),
    idleStartTypes:before.processes.map(p=>p.type),
    visible,cpuByProcess:idle.processes.map(p=>[p.type,p.percent]),
    privateByProcess:idle.processes.map(p=>[p.type,p.privateMiB])};
   await record(point);
   assert.equal(point.workers,0);
   assert(Number.isFinite(point.cpuPercentOfCore));
   assert.deepEqual(errors,[]);
   if(cycles%5===0)console.log('cycles',cycles,'elapsed',Math.round(point.elapsedMs/1000),'seconds');
  }while(performance.now()-begin<seconds*1000);
  await record({event:'end',elapsedMs:performance.now()-begin,cycles});
  console.log('Verified all project saves:',cycles);
 }catch(error){
  await record({event:'failed',error:String(error),stack:error.stack});
  throw error;
 }finally{
  const child=app.process();
  const closed=await Promise.race([app.close().then(()=>true),delay(12000,false,{ref:false})]);
  if(!closed&&child.exitCode===null&&child.signalCode===null)child.kill();
 }
}
main().catch(error=>{console.error(error);process.exitCode=1});
