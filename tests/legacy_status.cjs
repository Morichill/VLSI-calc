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
function load(text,seed){
 const kernel=make();
 run('STAT-R FILE='+filename+'\nPLOT',{[filename]:text},undefined,()=>({...kernel,invoke(name,args){
  if(name==='DLSTAT'&&seed)new Float32Array(kernel.I.buffer,0x6f820,400).fill(seed);
  return kernel.invoke(name,args);
 }}));
 return words(kernel);
}
function listCases(){
 const {text}=save(routes[0]);
 const rows=text.split('\r\n');
 const start=rows.indexOf(' F')+1;
 assert(start>1);
 // DLSTAT reads two independent 400-word profiles, each in its own READ.
 let end=start,remaining=800;
 while(remaining>0)remaining-=rows[end++].trim().split(/\s+/).length;
 assert.equal(remaining,0);
 const makeFile=(total,active=' 10*0 40*999999986991104 350*0')=>[
  ...rows.slice(0,7),' 10,50,2*1,5*0',' 6*2.2727272510528564,1.-3,6*0,2',' 1*.FALSE.',
  total,active,...rows.slice(end)
 ].join('\r\n');
 return {
  valid:[
   makeFile(' 10*2.272727310270464D15,40*999999986991104,350*0'),
   makeFile(' 2*.25+3,2*1.25-1,2*1D+02,2*1+0001\r\n 392*2.5'),
   makeFile(' 1,,2*,3/ ignored',' 400*0'),
   makeFile(' 1000000000*1.25',' 400*0')
  ],
  invalid:[
   ...['0*1','-4*1','0x10','1Q+3'].map(value=>makeFile(' '+value+' 399*0')),
   makeFile(' 400*1').replace(' 10,50',' 10.,50'),
   makeFile(' 400*1').replace(' 10,50',' 10E0,50'),
   makeFile(' 400*1').replace('1*.FALSE.','maybe')
  ]
 };
}
if(process.argv[2]==='--capture'){
 console.log(JSON.stringify(routes.map(save)));
}else if(process.argv[2]==='--lists'){
 console.log(JSON.stringify(listCases()));
}else if(process.argv[2]==='--read'){
 const records=JSON.parse(fs.readFileSync(0,'utf8'));
 console.log(JSON.stringify(records.map(text=>load(text))));
}else{
 for(const route of routes){
  const {text,expected}=save(route);
  const records=text.trimEnd().split('\r\n');
  assert(records.length>10&&records.every(record=>record.length<=80),
   'Win386 formatted records are limited to 80 columns in the test unit');
  assert.deepEqual(load(text),expected);
 }
 console.log(routes.length,'bounded STA exports with exact Studio read-back passed');
 const {valid,invalid}=listCases();
 assert.deepEqual(load(valid[0]),save(routes[0]).expected);
 const total=(text,seed)=>Array.from(new Float32Array(Uint32Array.from(load(text,seed).profiles[0]).buffer));
 assert.deepEqual(total(valid[1]).slice(0,9),[250,250,.125,.125,100,100,10,10,2.5]);
 assert.deepEqual(total(valid[2]).slice(0,6),[1,0,0,0,3,0]);
 assert.deepEqual(total(valid[2],9),[1,9,9,9,3,...Array(45).fill(9)]);
 assert.deepEqual(total(valid[3]),Array(50).fill(1.25));
 for(const text of invalid)assert.throws(()=>load(text),/PROFILE/);
 console.log(valid.length,'list-directed STA inputs and',invalid.length,'malformed inputs passed');
}
