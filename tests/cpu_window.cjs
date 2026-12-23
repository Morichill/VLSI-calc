'use strict';
const assert=require('node:assert/strict');

async function cpuSnapshot(app){
 return app.evaluate(({app})=>({
  time:performance.now(),
  wall:Date.now(),
  powerEvents:globalThis.soakPowerEvents?.slice()||[],
  processes:app.getAppMetrics().map(p=>({
   pid:p.pid,birth:p.creationTime,type:p.type,cpu:p.cpu.cumulativeCPUUsage,
   rss:p.memory.workingSetSize,privateKiB:p.memory.privateBytes
  }))
 }));
}

function cpuWindow(before,after){
 const elapsed=after.time-before.time;
 assert(elapsed>0);
 const processes=after.processes.map(p=>{
  const previous=before.processes.find(q=>q.pid===p.pid&&q.birth===p.birth);
  // A process already alive before the first sample may be missing from it.
  // In that case its lifetime counter cannot measure this interval.
  const startedDuringWindow=p.birth>before.wall&&p.birth<=after.wall;
  assert(previous||startedDuringWindow,`CPU counter had no baseline for ${p.type} PID ${p.pid}`);
  const seconds=p.cpu-(previous?.cpu??0);
  assert(Number.isFinite(seconds)&&seconds>=0,`Invalid CPU delta for PID ${p.pid}`);
  return {type:p.type,pid:p.pid,birth:p.birth,percent:seconds*100000/elapsed,
   new:!previous,privateMiB:p.privateKiB/1024};
 });
 const exited=before.processes.filter(p=>!after.processes.some(q=>q.pid===p.pid&&q.birth===p.birth));
 const powerEvents=(after.powerEvents||[]).filter(event=>event.when>=before.wall-5000);
 return {processes,powerEvents,exited:exited.map(({pid,type})=>({pid,type})),
  percent:processes.reduce((sum,p)=>sum+p.percent,0),elapsedMs:elapsed};
}

module.exports={cpuSnapshot,cpuWindow};
