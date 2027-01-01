'use strict';
const assert=require('node:assert/strict'),print=require('../src/winPrint');
const out=require('../src/outputCases')('PRIOUT',require('../src/kernel'),require('../src/engine')).setup(2).run();
assert.equal(out.text.split('\r\n')[5],print.sample().split('\r\n')[1]);
for(const test of require('./print_matrix.json')){
  const {dpi,rows,stepDots,wrap,pages}=test;
  const layout=print.layout({size:'Tractor',margin:12.7,font:10,dir:'portrait'},rows,dpi);
  assert.equal(layout.stepDots,stepDots);
  assert.equal(layout.inset,5*(25.4/dpi));
  const job=print(print.sample(),rows*stepDots,stepDots,0,wrap);
  assert.deepEqual(job.pages,pages);
  assert.equal(print.buffer(job).at(-70),181);
}
assert.equal(print.buffer(print('μ',60,10))[0],181);
assert.deepEqual([...print.buffer(print('A  \0hidden',60,10)).subarray(0,5)],[65,32,32,0,0]);
assert.equal(print(' '.repeat(79)+'\0x',60,10).pages[0][1][2].length,79);
assert.equal(print('B'+' '.repeat(79)+'\0x',60,10).pages[0][1][2],'B');
assert.deepEqual(print('a'.repeat(79)+'😀b',30,10,0,true).pages.map(p=>p[1][2]),['a'.repeat(79)+'😀','b']);
console.log('Win386 matrix jobs and PRIOUT decimal columns passed');

for(const {dpi,rows,n,stepDots,pages} of require('./print_queue.json')){
  const layout=print.layout({size:'A4',margin:12,font:10,dir:'portrait'},rows,dpi);
  assert.equal(layout.stepDots,stepDots);
  const job=print(print.queueSample(n),rows*stepDots,stepDots);
  assert.deepEqual(job.pages,pages);
  assert.deepEqual(print.queue(job,1,pages.length,1,false).map(q=>q.page),pages);
  assert.throws(()=>print.queue(job,2,1,1,false),RangeError);
  assert.throws(()=>print.queue(job,1,1,1.5,false),RangeError);
  const tail=print.queue(job,pages.length,pages.length,2,true);
  assert.equal(tail[1].rows,(n-1)%8+1);
  assert(tail[1].page[0][2].startsWith('[2/2]'));
  assert.deepEqual(job.pages,pages);
}
console.log('18 native page boundaries and collated ranges passed');

const jobs=require('./print_jobs.json');
for(const {lines,rows,status,trace} of jobs){
 const job=print(lines.map(line=>line+'\r\n').join(''),rows*12,10,2);
 assert.deepEqual(print.trace(job.pages,status),trace,status+' '+rows+' '+lines.length);
}
console.log(jobs.length,'complete Win386 print job traces passed');

const devices=require('./print_device.json');
for(const {profile,encoding,createDC,result} of devices){
 assert.deepEqual(print.device(profile,encoding,createDC),result,JSON.stringify(profile));
}
assert.deepEqual([...print.buffer(print('A · Б — Ё €',60,10)).subarray(0,12)],
 [65,32,183,32,193,32,151,32,168,32,136,0]);
console.log(devices.length,'native GetPrintDC_ traces and extended print characters passed');
