'use strict';
// Run with a fresh directory. Only the OS file chooser is substituted.
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const {setTimeout:delay}=require('node:timers/promises');
const {createHash}=require('node:crypto');
const {cpuSnapshot,cpuWindow}=require('./cpu_window.cjs');
const {_electron}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');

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
 const [exe,directory,duration='1200']=process.argv.slice(2);
 const seconds=Number(duration);
 assert(Number.isInteger(seconds)&&seconds>=30&&seconds<=21600);
 const dir=path.resolve(directory);
 await fs.mkdir(path.dirname(dir),{recursive:true});
 await fs.mkdir(dir);
 const log=path.join(dir,'cycles.jsonl'),output=path.join(dir,'project.vlsi');
 await fs.writeFile(log,'',{flag:'wx'});
 const record=row=>fs.appendFile(log,JSON.stringify(row)+'\n');
 const app=await _electron.launch({executablePath:path.resolve(exe),
  args:['--vlsi-compact','--user-data-dir='+path.join(dir,'profile')],timeout:90000});
 try{
  await app.evaluate(({dialog},file)=>{
   dialog.showSaveDialog=async()=>({canceled:false,filePath:file});
  },output);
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
  await ready();
  const begin=performance.now();
  let cycles=0;
  await record({event:'start',...identity,seconds,routes:1000,time:new Date().toISOString()});
  let reference;
  do{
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
   await delay(seconds<120?1800:12000);
   const after=await cpuSnapshot(app);
   const idle=cpuWindow(before,after);
   await cdp.send('HeapProfiler.collectGarbage');
   const heap=(await cdp.send('Runtime.getHeapUsage')).usedSize/2**20;
   const {nodes,documents,jsEventListeners}=await cdp.send('Memory.getDOMCounters');
   const privateMiB=after.processes.reduce((sum,p)=>sum+p.privateKiB,0)/1024;
   const rss=after.processes.reduce((sum,p)=>sum+p.rss,0)/1024;
   const point={event:'cycle',cycle:++cycles,index,elapsedMs:performance.now()-begin,
    switchMs,saveMs,bytes:bytes.length,digest:createHash('sha256').update(bytes).digest('hex'),
    heap,privateMiB,rss,nodes,documents,jsEventListeners,workers:page.workers().length,
    idleMs:idle.elapsedMs,cpuPercentOfCore:idle.percent,exited:idle.exited.length,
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
