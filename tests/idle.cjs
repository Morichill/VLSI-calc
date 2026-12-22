'use strict';

const assert = require('node:assert/strict');
const {setTimeout: delay} = require('node:timers/promises');

// Sample from the main process so a busy renderer cannot delay the clock.
// workingSetSize (KiB) is available on Windows; shared pages can be counted twice.
async function measureIdle(app, phase) {
  await delay(2000);
  const read = () => app.evaluate(({app}) => ({
    time: performance.now(),
    processes: app.getAppMetrics().map(p => ({
      pid: p.pid, created: p.creationTime, seconds: p.cpu.cumulativeCPUUsage,
      kib: p.memory.workingSetSize
    }))
  }));
  let prev = await read();
  const start = prev.time;
  const samples = [];
  let seconds = 0;
  for (let i = 0; i < 6; i++) {
    await delay(2000);
    const current = await read();
    for (const p of current.processes) {
      const old = prev.processes.find(q => q.pid === p.pid && q.created === p.created);
      assert(Number.isFinite(p.seconds) && p.seconds >= (old?.seconds || 0));
      seconds += p.seconds - (old?.seconds || 0);
    }
    samples.push(current.processes.reduce((sum, p) => sum + p.kib, 0) / 1024);
    prev = current;
  }
  const elapsedMs = prev.time - start;
  const cpuPercentOfCore = seconds * 100000 / elapsedMs;
  const result = {phase, elapsedMs, cpuPercentOfCore, workingSetMiB: samples};
  console.log('Idle', JSON.stringify(result));
  assert(samples.every(n => Number.isFinite(n) && n > 0 && n < 850), 'idle working set');
  assert(samples.at(-1) - samples[0] < 32, 'idle working set grew by 32 MiB');
  assert(cpuPercentOfCore < 5, 'idle CPU exceeded 5% of one core');
}

module.exports = {measureIdle};
