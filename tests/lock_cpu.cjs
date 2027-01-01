'use strict';
// Compare the lock handlers with direct window transitions and an idle control.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {setTimeout: delay} = require('node:timers/promises');
const {launchNative} = require('./native_desktop.cjs');
const playwright = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');

async function trial({app, BrowserWindow, powerMonitor}, mode) {
 const [window] = BrowserWindow.getAllWindows();
 const snapshot = () => ({
  mono: performance.now(), utc: Date.now(),
  processes: app.getAppMetrics().map(({pid, creationTime, type, cpu, memory}) =>
   ({pid, creationTime, type, seconds:cpu.cumulativeCPUUsage, privateKiB:memory.privateBytes}))
 });
 if (powerMonitor.getSystemIdleState(1) === 'locked' || !window.isVisible())
  throw Error('A visible window in an unlocked session is required');
 const observed = [];
 const events = ['lock-screen', 'unlock-screen', 'suspend', 'resume', 'on-ac', 'on-battery'];
 const listeners = events.map(name => {
  const record = () => observed.push({name,utc:Date.now(),injected:injecting});
  powerMonitor.on(name, record);
  return record;
 });
 let injecting = false;
 function emit(name) {
  injecting = true;
  try {powerMonitor.emit(name)}
  finally {injecting = false}
 }
 const transitions = [];
 function change(locked) {
  const begin = performance.now();
  if (mode === 'lock') emit(locked ? 'lock-screen' : 'unlock-screen');
  if (mode === 'window') {
   if (locked) window.hide();
   else window.showInactive();
  }
  transitions.push({locked, utc:Date.now(), handlerMs:performance.now()-begin, visible:window.isVisible()});
 }
 const timeline = [snapshot()];
 const start = timeline[0].mono;
 try {
  for (let second=1; second<=9; second++) {
   await new Promise(resolve => setTimeout(resolve, Math.max(0, start+1000*second-performance.now())));
   timeline.push(snapshot());
   if (observed.some(event => !event.injected) || powerMonitor.getSystemIdleState(1) === 'locked')
    return {observed, interrupted:true};
   if (second === 2 || second === 5) change(second === 2);
  }
  return {timeline, transitions, observed};
 } finally {
  events.forEach((name, i) => powerMonitor.removeListener(name, listeners[i]));
 }
}

function intervals(timeline) {
 return timeline.slice(1).map((current, i) => {
  const prior = timeline[i];
  const ms = current.mono-prior.mono;
  assert(Math.abs(ms-1000)<=250 && Math.abs(current.utc-prior.utc-1000)<=250,
   'Missed one-second CPU sampling interval');
  const byType = {};
  const privateMiB = {};
  const same = p => prior.processes.find(q=>q.pid===p.pid&&q.creationTime===p.creationTime);
  if(current.processes.length!==prior.processes.length||!current.processes.every(same)){
   return {second:i+1, ms, invalid:'process-change',
    before:prior.processes.map(p=>p.type),after:current.processes.map(p=>p.type)};
  }
  for (const p of current.processes) {
   const before = same(p);
   if (!Number.isFinite(p.seconds-before.seconds) || p.seconds<before.seconds)
    return {second:i+1, ms, invalid:'cpu-counter', role:p.type};
   byType[p.type]=(byType[p.type]??0)+(p.seconds-before.seconds)*100000/ms;
   privateMiB[p.type]=(privateMiB[p.type]??0)+p.privateKiB/1024;
  }
  return {second:i+1, ms, cpu:Object.values(byType).reduce((a,b)=>a+b,0), byType, privateMiB};
 });
}

async function main() {
 const [exe, output, repeats='9', behavior='hide', graphics='auto'] = process.argv.slice(2);
 assert(['hide','keep'].includes(behavior));
 assert(['auto','software'].includes(graphics));
 const count = Number(repeats);
 assert(Number.isInteger(count) && count>=3 && count<=180 && count%3===0);
 const folder = path.resolve(output);
 await fs.mkdir(folder);
 const log = path.join(folder, 'transitions.jsonl');
 const write = row => fs.appendFile(log, JSON.stringify(row)+'\n');
 const flags = ['--vlsi-compact'];
 if (graphics === 'software') flags.push('--vlsi-software');
 const app = await launchNative(path.resolve(exe), path.join(folder, 'profile'), playwright, flags);
 try {
  const page = await app.firstWindow();
  await page.waitForFunction(()=>typeof current!=='undefined'&&!worker&&!!current,null,{polling:100});
  const version = await page.evaluate(async ()=>(await studioDesktop.captureDiagnostics()).version);
  const features = await app.evaluate(({app})=>{
   const {gpu_compositing, rasterization, webgl} = app.getGPUFeatureStatus();
   return {gpu_compositing, rasterization, webgl};
  });
  await write({event:'start', version, count, behavior, graphics, features, utc:new Date().toISOString()});
  await delay(5000);
  const modes = ['control','window','lock'];
  for (let i=0; i<count; i++) {
   const mode = modes[(i+Math.floor(i/3))%3];
   const {timeline,transitions,observed,interrupted} = await app.evaluate(trial, mode);
   if (interrupted) {
    await write({event:'interruption', mode, observed});
    throw Error('A real session transition interrupted the controlled trial');
   }
   const hides = mode==='window'||(mode==='lock'&&behavior==='hide');
   assert.deepEqual(transitions.map(x=>x.visible), hides?[false,true]:[true,true]);
   await write({event:'trial', mode, index:i+1, transitions, observed, intervals:intervals(timeline)});
  }
  await write({event:'end', count});
 } finally {
  await app.close();
 }
}

main().catch(error=>{console.error(error);process.exitCode=1});
