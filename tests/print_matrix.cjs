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
assert.deepEqual(print('a'.repeat(79)+'😀b',30,10,0,true).pages.map(p=>p[1][2]),['a'.repeat(79)+'😀','b']);
console.log('Win386 matrix jobs and PRIOUT decimal columns passed');
