'use strict';
// Capture Chromium tasks alongside per-process CPU windows in an isolated profile.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {setTimeout: delay} = require('node:timers/promises');
const {once} = require('node:events');
const {launchNative} = require('./native_desktop.cjs');
const playwright = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');

async function main() {
 const [exe, output, mode='lock', graphics='auto'] = process.argv.slice(2);
 assert(['lock','control','prefill','pointer','resize'].includes(mode));
 assert(['auto','software'].includes(graphics));
 const folder = path.resolve(output);
 await fs.mkdir(folder);
 const flags = ['--vlsi-compact'];
 if (graphics === 'software') flags.push('--vlsi-software');
 const app = await launchNative(path.resolve(exe),path.join(folder,'profile'),playwright,flags);
 const trace = path.join(folder,'chromium.json');
 let cdp, tracing = false;
 try {
  const page = await app.firstWindow();
  await page.waitForFunction(()=>typeof current!=='undefined'&&!worker&&!!current,null,{polling:100});
  const version = await page.evaluate(async ()=>(await studioDesktop.captureDiagnostics()).version);
  if(mode==='prefill'){
   const tables=await page.evaluate(()=>{
    for(const id of ['epiRef','oxidationRef','thermalRef','amorphDoses','impGrid','umodSamples'])legacyReference(id);
    return legacyReferenceCache.size;
   });
   assert.equal(tables,6);
  }
  const bounds = await page.locator('#canvas').boundingBox();
  assert(bounds?.width>200 && bounds?.height>150);
  cdp=await page.context().newCDPSession(page);
  await cdp.send('Tracing.start',{
   categories:'toplevel,devtools.timeline,blink.user_timing,v8,disabled-by-default-devtools.timeline',
   transferMode:'ReturnAsStream',streamFormat:'json'
  });
  tracing = true;
  const rows = [];
  for (let second=0; second<=75; second++) {
   const snapshot = await app.evaluate(({app,BrowserWindow,powerMonitor})=>{
    const [window] = BrowserWindow.getAllWindows();
    return {mono:performance.now(),utc:Date.now(),renderer:window.webContents.getOSProcessId(),
     locked:powerMonitor.getSystemIdleState(1)==='locked',
     processes:app.getAppMetrics().map(p=>({pid:p.pid,role:p.type,seconds:p.cpu.cumulativeCPUUsage}))};
   });
   assert(!snapshot.locked,'Windows locked during trace');
   const mark = await page.evaluate(second=>{
    const utc=Date.now();
    performance.mark('vlsi-sample-'+second);
    return utc;
   },second);
   rows.push({...snapshot,second,mark});
   if (mode==='lock' && second%9===2) await app.evaluate(({powerMonitor})=>powerMonitor.emit('lock-screen'));
   if (mode==='lock' && second%9===5) await app.evaluate(({powerMonitor})=>powerMonitor.emit('unlock-screen'));
   if (mode==='pointer' && second>=8 && second<18) {
    for (let i=0;i<80;i++) {
     const x=bounds.x+bounds.width*(.2+.65*((i%40)/40));
     await page.mouse.move(x,bounds.y+bounds.height*.45);
    }
   }
   if (mode==='resize' && second>=8 && second<18)
    await page.evaluate(second=>document.body.style.zoom=second%2?'1.01':'1',second);
   if (second<75) await delay(Math.max(0,snapshot.utc+1000-Date.now()));
  }
  await fs.writeFile(path.join(folder,'samples.json'),JSON.stringify({version,mode,graphics,rows}),{flag:'wx'});
 } finally {
  try {
   if(tracing){
    const done=once(cdp,'Tracing.tracingComplete');
    await cdp.send('Tracing.end');
    const [{stream,dataLossOccurred}]=await done;
    assert(stream&&!dataLossOccurred,'Trace was incomplete');
    const partial=trace+'.partial';
    const file=await fs.open(partial,'wx');
    let bytes=0;
    try {
     let eof;
     do{
      const part=await cdp.send('IO.read',{handle:stream,size:65536});
      const buffer=Buffer.from(part.data,part.base64Encoded?'base64':'utf8');
      bytes+=buffer.length;
      assert(bytes<=64*1024*1024,'Trace exceeds the test limit');
      await file.write(buffer);
      eof=part.eof;
     }while(!eof);
    } finally {await file.close();await cdp.send('IO.close',{handle:stream});}
    await fs.rename(partial,trace);
   }
  }
  finally {await app.close();}
 }
}

main().catch(error=>{console.error(error);process.exitCode=1});
