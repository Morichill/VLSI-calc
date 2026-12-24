'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createBatch,readBatch,readBatchCheckpoint,batchJSONL,batchCheckpointFormat}=require('../src/batchQueue');
const raw=fs.readFileSync('examples/batch/oxidation.json','utf8');
const fake={stages:1,nodes:100,oxideUm:.025};
const make=()=>JSON.parse(raw);
const bad=make();delete bad.jobs[0].priority;
assert.throws(()=>readBatch(JSON.stringify(bad)),{message:'jobs.0.priority'});
bad.jobs[0].priority=0;bad.jobs[0].after=['hot'];
assert.throws(()=>readBatch(JSON.stringify(bad)),{message:'jobs.after.cycle'});
let latest;
const starts=[],complete={},stops=[];
const spec=readBatch(raw),queue=createBatch(spec,{
 limit:2,update(){},save(s){latest=s},
 launch(job,finish){starts.push(job.id);complete[job.id]=finish;return ()=>stops.push(job.id)}
});
queue.run();
assert.deepEqual(starts,['hot','missing']);
complete.hot({state:'done',result:fake});
assert.deepEqual(starts,['hot','missing','cool']);
complete.missing({state:'failed',error:'MACRO'});
assert.equal(queue.stateFor('blocked').state,'blocked');
queue.pause();
assert.deepEqual(stops,['cool']);
complete.cool({state:'done',result:fake});
assert.equal(queue.stateFor('cool').state,'queued');
const checkpoint=JSON.stringify({format:batchCheckpointFormat,engine:'same',spec,states:latest});
assert.deepEqual(readBatchCheckpoint(checkpoint,'same').states.hot,{state:'done',result:fake});
assert.throws(()=>readBatchCheckpoint(checkpoint,'other'),{message:'checkpoint.engine'});
queue.cancel('cool');
assert.equal(queue.stateFor('cool').state,'cancelled');
queue.retry('cool');
assert.equal(starts.at(-1),'cool');
complete.cool({state:'done',result:fake});
const lines=batchJSONL(spec,queue,'same').trim().split('\n').map(JSON.parse);
assert.deepEqual(lines.map(r=>r.state),['done','failed','blocked','done']);
assert.equal(lines[0].units.oxideUm,'um');
console.log('Batch validation, priorities, parallel limit, pause, failure isolation and checkpoints passed');
