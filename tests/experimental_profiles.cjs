'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const run=require('../src/engine');
const kernel=require('../src/kernel');

const grid='GRID DXSI=.05um XMAX=2um\n';
const routes={
  reference:grid+'SUBSTR ELEM=B CONC=1e15\nPARAMS REFFIL=input.ref',
  load:grid+'TITLE TITLE="Profile"\nDATA FILE=input.ref MODE="Load: Experimental profiles"',
  htii:grid+'SUBSTR ELEM=B CONC=1e15\nDATA FILE=input.ref MODE="Load: Profiles for high-temperature II"',
  film:grid+'SUBSTR ELEM=P CONC=1e15\nDEPOSIT OXTHI=.1um\nDATA FILE=input.ref MODE="Load: Profiles for high-temperature II"'
};
const rows=(data,oxide='0')=>'Experiment\nTime\n\n'+oxide+'\n'+data;
const end='\n1e30 1e30';
const curve=(label,data)=>label+'\n'+data+end;
const pair='0 1e15\n2 1e15';
const high='0 1e17\n0.1 3e16\n1 2e15\n4 1e14';
const joined=(...curves)=>rows(curves.join('\n'));
const samples=[
  ['constant','load',rows(curve('B',pair))],
  ['active first','load',rows(curve('ACTIVE P',pair))],
  ['prefix','load',rows(curve('PHOS',pair))],
  ['mixed case','load',rows(curve('bOr Active',pair))],
  ['oxide','load',rows(curve('Boron',high),'.2')],
  ['no terminator','load',rows('ALUMINIUM\n'+pair)],
  ['active clamp','load',joined(curve('As',pair),curve('As active',high))],
  ['active order','load',joined(curve('P active',high),curve('B',pair),curve('P',pair))],
  ['repeated total','load',joined(curve('Sb',pair),curve('Sb',high))],
  ['repeated active','load',joined(curve('Ga',high),curve('Ga active',pair),curve('Ga active',high))],
  ['single','load',rows(curve('B','0 2e15'))],
  ['short exponent','load',rows(curve('P','0. 1.25+15\n1.-1,3.0D+14'), '2.5-2')],
  ['repeat field','load',rows(curve('B','2*0.1\n2*1.'))],
  ['termination by x','load',rows('As\n'+pair+'\n1e30 0')],
  ['termination by y','load',rows('P\n'+pair+'\n0 1e30')],
  ['tail','load',rows(curve('B','0 1e18\n0.2 1e16\n0.4 1e15'))],
  ['last position repeated','load',rows(curve('B','0 1e18\n0.2 1e16\n0.2 1e15'))],
  ['constant HTII','htii',rows(curve('B',pair))],
  ['decreasing HTII','htii',rows(curve('P',high))],
  ['first HTII','htii',joined(curve('P',high),curve('As',pair))],
  ['film HTII','film',rows(curve('As',high),'.1')],
  ['active HTII','film',rows(curve('Active Boron',high),'.2')],
  ['reference repeated','reference',joined(curve('P',pair),curve('P',high),curve('P Active',pair))],
  ['archived output','load',fs.readFileSync('Icecrem/ex6.out','latin1')],
  ['archived Al','load',fs.readFileSync('Icecrem/ex6.ref','latin1')],
  ['archived Al pair','reference',fs.readFileSync('Icecrem/ex7.ref','latin1')],
  ['archived P','load',fs.readFileSync('Icecrem/ex8.rf1','latin1')],
  ['archived curves','reference',fs.readFileSync('Icecrem/ex8.rf2','latin1')],
  ['unknown','load',rows(curve('Zn',pair))],
  ['ambiguous','load',rows(curve('A',pair))],
  ['empty','load',rows('B'+end)],
  ['decreasing depth','load',rows(curve('As','0 1e17\n1 1e16\n0.2 1e14'))],
  ['no data','load',rows('')],
];

function initialImage(source){
  const k=kernel();
  let bytes;
  const capture=(_,__,cmd)=>{
    if(cmd==='DATA'||cmd==='PARAMS')bytes=Buffer.from(k.I.buffer,0x67000,0x16e00).toString('base64');
  };
  run(source,{'input.ref':rows(curve('B',pair))},capture,()=>k);
  assert.ok(bytes);
  return bytes;
}

function words(k,mode,plot){
  const u=new Uint32Array(k.I.buffer);
  const word=address=>u[address/4];
  if(mode==='reference'){
    const raw=values=>Array.from(new Uint32Array(Float32Array.from(values).buffer));
    return plot.refs.flatMap(c=>[c.active?-c.id:c.id,c.x.length,...raw(c.x),...raw(c.y)]);
  }
  if(mode!=='load'){
    return [0x6e520,0x6e524,0x6e528,0x6e530,0x6e534,0x6e538,0x6e540].map(word)
      .concat(Array.from(u.subarray(0x6dee0/4,0x6dee0/4+word(0x6e538))));
  }
  const header=[0x74978,0x74994,0x749a0,0x749a4,0x749a8].map(word);
  const result=header.slice();
  for(let i=0;i<header[4];i++){
    result.push(word(0x749ac+4*i),word(0x6d5c0+4*i));
    for(const start of [0x6f820/4+i*400,0x71da0/4+i*400]){
      result.push(...u.subarray(start,start+header[3]));
    }
  }
  return result;
}

function calculate([name,mode,text]){
  const k=kernel();
  try{
    const result=run(routes[mode],{'input.ref':text},undefined,()=>k);
    return {name,words:words(k,mode,result.plots[0])};
  }catch(e){
    if(!/\|(PROFILE|ELEMENT)\|/.test(e.message))throw e;
    return {name,error:e.message};
  }
}
if(process.argv[2]==='--inputs'){
  const images=Object.fromEntries(Object.entries(routes).map(([key,source])=>[key,initialImage(source)]));
  console.log(JSON.stringify({images,samples}));
}else if(process.argv[2]==='--read'){
  console.log(JSON.stringify(samples.map(calculate)));
}else{
  const expected=require('./experimental_profiles.json');
  assert.equal(samples.length,expected.length);
  for(const [i,sample] of samples.entries()){
    const actual=calculate(sample),ref=expected[i];
    assert.equal(actual.name,ref.name);
    if(ref.error){
      const line=ref.error.match(/line (\d+)/)[1];
      assert.ok(actual.error?.endsWith('input.ref #'+line),ref.name+' '+actual.error);
      continue;
    }
    assert.equal(actual.error,undefined,ref.name);
    const digest=crypto.createHash('sha256').update(JSON.stringify(actual.words)).digest('hex');
    assert.equal(digest,ref.digest,ref.name);
  }
  console.log(samples.length,'Win386 DLMESS profile checks passed');
}
