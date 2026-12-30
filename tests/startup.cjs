// Launch with tests/startup.py so the whole Electron tree inherits the job.
'use strict';
const {_electron}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [exe,dir,mode,scenario]=process.argv.slice(2);
const auditIdle=process.argv.includes('--audit-idle');
async function trial(){
  const io=require('./io_cases.cjs');
  const compute=require('./compute_cases.cjs');
  const views=compute.names.includes(scenario)?compute:io.names.includes(scenario)?io:require('./view_cases.cjs');
  const interactive=views.names.includes(scenario);
  const heavy=scenario!=='start';
  const repeat=interactive||scenario==='oxidation'||scenario==='active';
  const file=path.join(dir,'bench.vlsi');
  const source='GRID DXSI=.01 XMAX=2\nSUBSTR ELEM=B CONC=1e15 ORNT=111\nOXIDIZE MODE="Dry oxidation" TEMP=1050 TIME=10\nPLOT';
  if(heavy){
    const routes=Array.from({length:repeat?1:7},(_,i)=>({name:'route'+i+'.ice',
      source:scenario==='language'?source.replace('PLOT','OXIDIZE MODE="Dry oxidation" TEMP=1050 TIME=1\n'.repeat(80)+'PLOT'):scenario==='profiles'?source+'\nOXIDIZE MODE="Dry oxidation" TEMP=1050 TIME=1\nPLOT NEW=FALSE'.repeat(19):scenario==='oxidation'?source.replace('PLOT','OXIDIZE MODE="Dry oxidation" TEMP=1050 TIME=5\n'.repeat(160)+'PLOT'):source,
      files:i||scenario==='active'?{'profile.dat':('0.01 1.000E+15 \n').repeat(i?65536:262144)}:{}}));
    fs.writeFileSync(file,JSON.stringify({format:'VLSI-Studio',version:1,name:'bench',active:0,routes}));
  }
  const start=performance.now();
  const app=await _electron.launch({executablePath:exe,args:['--vlsi-'+mode,'--user-data-dir='+path.join(dir,'profile'),...(heavy?[file]:[])]});
  try{
    const p=await app.firstWindow();
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const ready=()=>p.waitForFunction(h=>typeof current!=='undefined'&&!!current&&!worker&&document.querySelector('#canvas svg')&&(!h||projectName==='bench'),heavy,{timeout:30000});
    await ready();
    const launchMs=Math.round(performance.now()-start);
    const readHTML=await p.evaluate(()=>{
      const n=performance.getEntriesByType('navigation')[0];
      return n.responseEnd-n.responseStart;
    });
    const cdp=await p.context().newCDPSession(p);
    const samples=[],checks=[];
    const trackLag=()=>{
      let tick=performance.now();
      window.maxLag=0;
      window.benchLagTimer=setInterval(()=>{
        const now=performance.now();
        window.maxLag=Math.max(window.maxLag,now-tick-50);
        tick=now;
      },50);
    };
    if(auditIdle)await p.addInitScript(trackLag);
    await p.evaluate(trackLag);
    for(let i=0;i<5;i++){
      const begin=performance.now();
      let operation;
      if(interactive){
        operation=await views.exercise(p,scenario,dir);
        checks.push(operation.value);
      }else if(i||repeat){
        if(repeat)await p.click('#run');
        else if(heavy){
          await p.click('#project');
          await p.setInputFiles('#projectInput',file);
          await p.waitForFunction(()=>!document.querySelector('#dialog').open);
        }else await p.reload();
        await ready();
      }
      const readyMs=i||repeat?Math.round(performance.now()-begin):launchMs;
      await p.waitForTimeout(400);
      await cdp.send('HeapProfiler.collectGarbage');
      const heap=await cdp.send('Runtime.getHeapUsage');
      const dom=await cdp.send('Memory.getDOMCounters');
      const t=performance.now();
      await p.click('#project');
      await p.waitForSelector('#projectInput',{state:'attached'});
      await p.click('#close');
      samples.push({fileRoundTripMs:operation?.fileMs,inputMs:operation?.inputMs,cancelMs:operation?.cancelMs,readyMs,lagMs:await p.evaluate(()=>Math.round(window.maxLag||0)),fileReadMs:operation?.readMs??await p.evaluate(()=>typeof projectReadMs==='number'?projectReadMs:null),heap:heap.usedSize,nodes:dom.nodes,listeners:dom.jsEventListeners,
        documents:dom.documents,clickMs:Math.round(performance.now()-t)});
    }
    const result=await p.evaluate(async()=>{

      const data=result.plots.map(r=>[r.x,r.ox,r.curves.map(c=>[c.y,c.active]),r.electric]);
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data)));
      return {numeric:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''),
        compact:compactMode,plots:data.length,
        cache:typeof solverCache==='undefined'?null:solverCache.size,recentChars:recent.reduce((s,x)=>s+x.raw.length,0)};
    });
    if(scenario==='oxidation')assert(await p.evaluate(()=>result.frames.length>=1600));
    if(scenario==='active')assert(await p.evaluate(()=>files['profile.dat'].length>4e6));
    if(interactive){
      for(const item of checks)assert.deepEqual(item,checks[0]);
      result.view=require('node:crypto').createHash('sha256').update(JSON.stringify(checks[0])).digest('hex');
    }
    assert.equal(result.compact,mode==='compact');
    assert.deepEqual(errors,[]);
    let idle;
    if(auditIdle){
      const {setTimeout: delay}=require('node:timers/promises');
      const {cpuSnapshot,cpuWindow}=require('./cpu_window.cjs');
      await p.evaluate(()=>clearInterval(window.benchLagTimer));
      await delay(1200);
      const before=await cpuSnapshot(app);
      await delay(5000);
      const after=await cpuSnapshot(app);
      idle=cpuWindow(before,after);
    }
    // Chromium can retain a renderer-owned XMLDocument even on about:blank.
    // Count attached frames independently and compare with this renderer's
    // blank page, without accepting document growth during the trial.
    const snapshot=await cdp.send('DOMSnapshot.captureSnapshot',{computedStyles:[]});
    assert.equal(snapshot.documents.length,1);
    assert.equal(snapshot.strings[snapshot.documents[0].documentURL],p.url());
    await p.goto('about:blank');
    await cdp.send('HeapProfiler.collectGarbage');
    const blank=await cdp.send('Memory.getDOMCounters');
    assert([1,2].includes(blank.documents));
    assert(samples.every(s=>s.documents===samples[0].documents));
    assert(samples[0].documents<=blank.documents);
    fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify({launchMs,readHTML,samples,
      frameDocuments:snapshot.documents.length,blankDocuments:blank.documents,idle,...result}));
  }finally{await app.close()}
}
process.stdin.once('data',()=>trial().catch(e=>{console.error(e);process.exitCode=1}));
