'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const simulate=require('../src/engine'),kernel=require('../src/kernel');
const files=Object.fromEntries(fs.readdirSync('Icecrem').filter(f=>f.startsWith('ex')).map(f=>[f,fs.readFileSync('Icecrem/'+f,'utf8')]));
const run=code=>simulate(code,files,()=>{},kernel).plots;
const close=(actual,expected,rel=1e-4)=>assert.ok(Math.abs(actual-expected)<=rel*expected,actual+' ≠ '+expected);
const peak=(r,j=0)=>Math.max(...r.curves[j].y.slice(r.no));
for(const n of [7,8,9]){
  const plots=run(files['ex'+n+'.ice']);
  const first=plots[0],last=plots.at(-1);
  assert.equal(plots.length,({7:2,8:4,9:1})[n]);
  for(const r of plots){
    assert.ok(r.x.length<=400&&r.x.every((x,i)=>!i||x>r.x[i-1]));
    for(const c of r.curves)assert.ok([...c.y,...c.active,c.boundary].every(Number.isFinite));
  }
  if(n===7){
    assert.equal(last.refs.length,2);
    close(peak(first,1),9.708e18);
    close(peak(last,1),6.55822e17);
    assert.ok(last.curves[1].y.indexOf(peak(last,1))>last.no+25);
  }
  if(n===8){
    assert.equal(first.refs.length,3);
    assert.ok(plots.every(r=>r.x.length===309));
    assert.ok(plots.every((r,i)=>!i||peak(r)<peak(plots[i-1])));
    close(peak(last),1.37e20,.02);
    assert.ok(first.curves[0].y.at(-1)<1e9);
  }
  if(n===9){
    assert.deepEqual(first.curves.map(c=>c.symbol),['B','P']);
    close(peak(first,1),2.04e19);
    const k=first.curves[0].y.findIndex((v,i)=>v>first.curves[1].y[i]);
    assert.ok(first.x[k]>3.5&&first.x[k]<5);
  }
}
const grid='GRID DXSI=0.01um XMAX=3um\nSUBSTR ORNT=100 ELEM=Boron CONC=1e15cm^-3\n';
const [a,b,c,d]=run(grid+'IMPLANT ELEM=P DOSE=1e15 ENERGY=150keV\nPLOT\nOXIDIZE MODE="Wet oxidation" TEMP=1000oC TIME=20min\nPLOT\nDEPOSIT OXTHI=0.5um\nPLOT\nETCH OXTHI=0.05um');
assert.ok(peak(a,1)>5e19&&b.ox>.1);
close(c.ox,.5);close(d.ox,.05);
const [e]=run(grid+'XMODEL MODE="Dry oxidation" MODEL="Deal-Grove oxidation model"\nOXIDIZE MODE="Dry oxidation" TEMP=1050 TIME=25');
assert.ok(e.ox>.01);
const [f]=run(grid+'OXIDIZE TEMP=1000 TIME=20 ELEM1=P CONC1=1e20');
assert.ok(peak(f,1)>1e18);
for(const [line,error] of [['GRID DXSI=1nm XMAX=0','VALUE'],['GRID DXSI=1mm XMAX=3','UNIT'],['UNKNOWN','COMMAND'],['SUBSTR ELEM=P','VALUE'],['IMPLANT ELEM=X DOSE=1e15 ENERGY=150','ELEMENT'],['OXIDIZE TIME=20 TEMP=1400 TRTE=1','VALUE'],['OXIDIZE TIME=10 TEMP=900 TEMP=500','DUP'],['DATA MODE="Load: Experimental profiles" FILE=absent','FILE'],['OXIDIZE TEMP=1000 TIME=2 NOPE=1','KEY']]){
  assert.throws(()=>run(grid+line),new RegExp(error));
}
console.log('Engine tests passed');
