'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const run=require('../src/engine');
const make=require('../src/kernel');

const routes=[
 'GRID DXSI=.05 XMAX=2\nSUBSTR ELEM=Boron CONC=1e15',
 'GRID DXSI=.01 XMAX=2\nSUBSTR ELEM=Boron CONC=3.5123456e15\nDEPOSIT OXTHI=.035\nIMPLANT ELEM=Phosphorus ENERGY=80 DOSE=1e14',
 'GRID DXSI=.005 XMAX=2\nSUBSTR ORNT=111 ELEM=Boron CONC=1e15\nIMPLANT ELEM=Arsenic ENERGY=100 DOSE=1e14\nIMPLANT ELEM=Phosphorus ENERGY=80 DOSE=3e13\nOXIDIZE MODE="Dry oxidation" TEMP=1000 TIME=5',
];
const filename='checkpoint.sta';
const words=kernel=>{
 const u=new Uint32Array(kernel.I.buffer),count=u[0x749a4/4],elements=u[0x749a8/4];
 const fields=[0x74978,0x74994,0x749a0,0x749a4,0x749a8];
 return {header:fields.map(address=>u[address/4]),slots:Array.from(u.subarray(0x749ac/4,0x749ac/4+elements)),
  profiles:[0x6f820,0x71da0].flatMap(address=>Array.from({length:elements},(_,slot)=>
   Array.from(u.subarray(address/4+400*slot,address/4+400*slot+count))))};
};
function save(route){
 const kernel=make();
 kernel.io.now=new Date(1998,0,21,9,46,59);
 let image,expected;
 const result=run(route+'\nSTAT-W FILE='+filename,{},undefined,()=>({...kernel,invoke(name,args){
  if(name==='DSSTAT'){
   image=Buffer.from(new Uint8Array(kernel.I.buffer,0x67000,0x16000)).toString('base64');
   expected=words(kernel);
  }
  return kernel.invoke(name,args);
 }}));
 return {image,expected,text:result.saved[0].text};
}
function load(text){
 const kernel=make();
 run('STAT-R FILE='+filename+'\nPLOT',{[filename]:text},undefined,()=>kernel);
 return words(kernel);
}
if(process.argv[2]==='--capture'){
 console.log(JSON.stringify(routes.map(save)));
}else if(process.argv[2]==='--read'){
 const records=JSON.parse(fs.readFileSync(0,'utf8'));
 console.log(JSON.stringify(records.map(load)));
}else{
 for(const route of routes){
  const {text,expected}=save(route);
  const records=text.trimEnd().split('\r\n');
  assert(records.length>10&&records.every(record=>record.length<=80),
   'Win386 formatted records are limited to 80 columns in the test unit');
  assert.deepEqual(load(text),expected);
 }
 console.log(routes.length,'bounded STA exports with exact Studio read-back passed');
}
