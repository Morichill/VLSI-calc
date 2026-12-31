'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const context={strings:{},colors:['red','green','blue'],esc:s=>s.replaceAll('<','&lt;')};
vm.runInNewContext(fs.readFileSync('src/plates.js','utf8'),context);
const {penPreview}=context;
const sample=fs.readFileSync('Icecrem/hpgl.dat','ascii');
const svg=penPreview(sample,.35);
const paths=[...svg.matchAll(/<path data-pen="(\d+)"[^>]* d="([^"]+)"/g)];
const labels=[...svg.matchAll(/<text [^>]*>([^<]*)<\/text>/g)];
assert.deepEqual([1,2,3].map(p=>paths.filter(m=>Number(m[1])===p).length),[286,47,60]);
assert.equal(labels.length,30);
assert.match(svg,/data-ro="90"/);
assert.match(svg,/rotate\(-90 [^)]*\)"[^>]*>CONC\. IN CM\*\*\(-3\)<\/text>/);
assert.doesNotMatch(labels.find(m=>m[1]==='10:34:08')[0],/rotate/);
assert.ok(labels.some(m=>m[1]==='  0.00'));
// Independently account for every archived PU / PD endpoint in both views.
const paper=penPreview(sample,.35,true);
const turned=[...paper.matchAll(/<path data-pen="(\d+)"[^>]* d="([^"]+)"/g)];
let at=0,pen=1,x=0,y=0;
for(const line of sample.split(/\r?\n/)){
  if(line.startsWith(' SP'))pen=Number(line[3]);
  const m=line.match(/^ P([UD])\s+(\d+),\s+(\d+);/);
  if(!m)continue;
  const u=Number(m[2]),v=Number(m[3]);
  if(m[1]==='D'){
    assert.equal(Number(paths[at][1]),pen);
    assert.equal(paths[at][2],'M'+x+' '+(-y)+'L'+u+' '+(-v));
    assert.equal(turned[at][2],'M'+(-y)+' '+(-x)+'L'+(-v)+' '+(-u));
    at++;
  }
  x=u;y=v;
}
assert.equal(at,393);
assert.match(paper,/rotate\(-180 [^)]*\)"[^>]*>CONC\. IN CM/);
assert.match(paper,/rotate\(-90 [^)]*\)"[^>]*>10:34:08/);
// Both Studio exporters must also round-trip through the same viewer.
const simulate=require('../src/engine'),kernel=require('../src/kernel');
const deck='GRID DXSI=.01 XMAX=3\nSUBSTR ELEM=B CONC=1e15\nPLOT PAPER=TRUE';
const native=simulate(deck,{},()=>{},kernel).plots[0].hpgl;
assert.match(penPreview(native,.35),/>BORON<\/text>/);
const {winPlotter}=require('../src/vectorPrint');
const vector=winPlotter([['M',0,0],['L',1,1],['T',2,3,'Vertical',1],['T',4,5,'Horizontal',0]]);
const view=penPreview(vector.text,.35);
assert.match(view,/rotate\(-90 [^)]*\)"[^>]*>Vertical/);
assert.match(view,/<text (?![^>]*rotate)[^>]+>Horizontal/);
const mixed=penPreview('in;sp3;pu1,2;pr;pd3,4,5,6;pa7,8;di0,1;lb<PD0,0;>\x03di1,0;sp0;pd5,5;',.5);
assert.equal((mixed.match(/<path/g)||[]).length,3);
assert.match(mixed,/M4 -6L9 -12/);
assert.match(mixed,/M9 -12L7 -8/);
assert.match(mixed,/&lt;PD0,0;>/);
assert.doesNotMatch(mixed,/<PD/);
for(const bad of ['', 'LBunfinished', 'PD2;', 'PD0,NaN;', 'PD1,2;ZZ9;', 'RO45;PD1,2;', 'DI0,0;PD1,2;'])
  assert.throws(()=>penPreview(bad,.35));
assert.throws(()=>penPreview('PD1,2;'.repeat(20000),.35));
console.log('Archived HPGL: 393 strokes, 30 labels, three pens, logical and rotated sheet verified');
