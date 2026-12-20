'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const kernel=require(process.argv[2]==='bench'?process.argv[3]:'../src/kernel');
const simulate=require('../src/engine');
const cases=[
  ['inert',''],['dry','TIME=0.00001'],['hot','TEMP=1400 PRES=99'],
  ['wet','TIME=20 PRES=2'],['chlorine','HCL=3'],['sources','ELEM1=B CONC1=1e15 ELEM2=P CONC2=1e17'],
  ['limit','',false,'P CONC=1e17'],['above','',false,'P CONC=1.01e17'],
  ['linear','',true],['plane111','PRES=0.5',true],['thickness','OXTHI=0.5',true],
  ['cap','OXTHI=2.9',true],['low','TEMP=500',true],['powerTarget','OXTHI=0.1'],
  ['inverse','',true],['inversePower',''],['inverseCold','TEMP=800'],
  ['inverseHCl','HCL=2'],['invalid','',true],['invalidPower',''],['sensitivity','',true],
  ['disabledLow','',true],['disabledHigh','',true],['implant',''],['general','']
];
function setup([name,params,deal,substr='B CONC=1e15']){
  const mode=name==='inert'?'Inert ambient':name==='wet'?'Wet oxidation':'Dry oxidation';
  const recipe=['GRID DXSI=.01 XMAX=3','SUBSTR ORNT='+(name==='plane111'?111:100)+' ELEM='+substr,
    deal?'XMODEL MODE="Dry oxidation" MODEL="Deal-Grove oxidation model"':'',
    'OXIDIZE MODE="'+mode+'" '+(params.includes('TEMP')?'':'TEMP=1000 ')+
      (/TIME|OXTHI/.test(params)?'':'TIME=10 ')+params].join('\n');
  const k=kernel(),{I,F}=k,stop={};
  k.io.now=new Date(1996,4,22,14,2,1);
  try{
    simulate(recipe,{},()=>{},()=>({...k,invoke(proc,args){
      if(proc==='OXIDI')throw stop;
      return k.invoke(proc,args);
    }}));
    assert.fail(name);
  }catch(e){if(e!==stop)throw e}
  if(/^(inverse|invalid|sensitivity)/.test(name)){
    I[0x69838/4]=3; F[0x69a7c/4]=name.startsWith('invalid')?.005:.05;
    F[0x74978/4]=.01;
    if(name==='sensitivity')I[0x75410/4]=1;
  }
  if(name==='implant')I[0x698f4/4]=4;
  if(name==='general')I[0x698f4/4]=3;
  if(name.startsWith('disabled'))F[0x6db54/4+44+(name==='disabledLow'?0:4)]=0;
  return {b:Buffer.from(I.buffer,0x67000,0x31000),run:()=>k.invoke('OXID1',[0x90000])};
}
if(process.argv[2]==='bench'){
  const {b,run}=setup(cases[8]),initial=Buffer.from(b);
  const repeat=n=>{for(let j=0;j<n;j++){initial.copy(b);run()}};
  repeat(500);global.gc();const t=performance.now();repeat(10000);
  console.log({ms:performance.now()-t,buffer:b.buffer.byteLength,rssKiB:process.resourceUsage().maxRSS});
}else{
  const capture=process.argv[2]==='capture',expected=capture?null:require('./oxid1.json');
  for(const c of cases){
    const {b,run}=setup(c),before=Buffer.from(b);
    run();
    if(capture)process.stdout.write(Buffer.concat([Buffer.from(c[0].padEnd(24)),before,b]));
    else{
      const row=expected[c[0]];
      for(const [addr,bits] of Object.entries(row.outputs))
        assert.equal(b.readUInt32LE(Number(addr)-0x67000),bits,c[0]+' '+addr);
      assert.equal(crypto.createHash('sha256').update(b).digest('hex'),row.sha256,c[0]);
    }
  }
  if(!capture){assert.equal(Object.keys(expected).length,cases.length);console.log(cases.length,'OXID1 cases passed')}
}
