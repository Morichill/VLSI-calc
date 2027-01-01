'use strict';
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const kernel=require('../src/kernel');
const run=require('../src/engine');

const capture=process.argv[2]==='--capture';
const reference=capture?null:require('./oxidation_constraints.json');
const digest=words=>crypto.createHash('sha256').update(JSON.stringify(words)).digest('hex');
let count=0;

function route(id,args,{gas='Dry oxidation',model='Power-law oxidation',film=false}={}){
  const commands=[].concat(args).map(fields=>'OXIDIZE MODE="'+gas+'" '+fields);
  const source=[
    'GRID DXSI=.035um XMAX=1um',
    'SUBSTR ELEM=Boron CONC=1e15',
    'XMODEL MODE="'+gas+'" MODEL="'+model+'"',
    ...(film?['DEPOSIT OXTHI=.01um']:[]),
    ...commands
  ];
  const k=kernel(),u=new Uint32Array(k.I.buffer);
  const word=addr=>u[addr/4];
  const steps=[],output=[];
  let initial,frame,oxide,status='ok',inverse=false;
  function progress(i,n,cmd){
    if(capture&&cmd==='OXIDIZE'&&!initial)initial=Buffer.from(k.I.buffer,0x67000,0x16e00).toString('base64');
  }
  function invoke(name,values){
    if(name!=='OXIDI')return k.invoke(name,values);
    inverse=!!(k.I[0x69834/4]&&k.I[0x69838/4]);
    for(let i=0;i<k.F[0x69a70/4];i++){
      output.push(word(0x698dc+4*i),word(0x69a8c+4*i),word(0x69aa8+4*i));
    }
    const accept=k.io.timeStep;
    k.io.timeStep=(...triple)=>{
      steps.push(word(0x69a78),word(0x7d79c),word(0x74978));
      accept(...triple);
    };
    const value=k.invoke(name,values);
    output.push(word(0x69a78),word(0x7d69c));
    if(inverse)output.push(word(0x69a88));
    output.push(...[0x74978,0x74994,0x749a0,0x749a4,0x749a8].map(word));
    for(let i=0;i<word(0x749a8);i++){
      output.push(word(0x749ac+4*i),word(0x6d5c0+4*i));
      for(const start of [0x6f820/4+i*400,0x71da0/4+i*400]){
        output.push(...u.subarray(start,start+word(0x749a4)));
      }
    }
    return value;
  }
  try{
    const result=run(source.join('\n'),{},progress,()=>({...k,invoke}));
    frame=result.frames.at(-1);
    oxide=result.plots.at(-1).ox;
    assert.equal(frame.oxide,oxide);
    assert.equal(frame.kind,'end');
    assert.equal(frame.pressureBar,inverse?k.F[0x69a88/4]:undefined);
    assert.equal(frame.durationMin,inverse?frame.time:undefined);
  }catch(error){
    if(!error.message.startsWith(source.length+'|'))throw error;
    status=error.message.slice(error.message.indexOf('|')+1);
  }
  const actual={status,steps:steps.length/3,output:output.length,digest:digest(steps.concat(output))};
  if(capture)console.log(JSON.stringify({id,commands,initial,actual}));
  else assert.deepEqual(actual,reference[id],id);
  count++;
  return {oxide,...frame};
}

for(const [kind,model] of [['power','Power-law oxidation'],['deal','Deal-Grove oxidation model']]){
  for(const [label,gas,film] of [
    ['dry','Dry oxidation',false],['film','Dry oxidation',true],
    ['wet','Wet oxidation',false],['general','General oxidation model',false]
  ]){
    const settings={model,gas,film},name=kind+'-'+label;
    const inverse=route(name,'TEMP=1000oC TIME=8min OXTHI=.03um',settings);
    assert.equal(inverse.durationMin,8,name);
    assert.ok(inverse.pressureBar>0,name);
    const direct=route(name+'-forward','TEMP=1000oC TIME=8min PRES='+inverse.pressureBar+'bar',settings);
    // In the original Deal-Grove solver the pressure inversion turns off
    // the initial growth correction. The forward run retains that correction.
    assert.ok(Math.abs(inverse.oxide-.03)<1e-8,name);
    assert.ok(Math.abs(direct.oxide-.03)<1e-5,name);
  }
  route(kind+'-ramp','TEMP=1000 TIME=8 OXTHI=.03 TRTE=2',{model});
  route(kind+'-time','TEMP=1000 OXTHI=.03 PRES=3bar',{model});
  route(kind+'-triple','TEMP=1000 TIME=8 OXTHI=.03 PRES=3bar',{model});
  route(kind+'-heating','TEMP=1399 OXTHI=.2 TRTE=100',{model});
  route(kind+'-consumed','TEMP=1400 TIME=1 PRES=100000bar',{model});
}
route('chlorine','TEMP=1000 TIME=8 OXTHI=.03 HCL=2%',{gas:'General oxidation model'});
route('wet-chlorine','TEMP=1000 TIME=8 OXTHI=.03 HCL=2%',{gas:'Wet oxidation'});
route('no-growth','TEMP=1000 OXTHI=.05 PRES=0bar');
route('zero-time','TEMP=1000 TIME=0 OXTHI=.03');
route('negative-pressure','TEMP=1000 TIME=.01 PRES=-1bar');
route('pressure-101','TEMP=1000 TIME=8 PRES=101bar');
route('pressure-max','TEMP=1000 TIME=.01 PRES=100000bar');
route('pressure-round','TEMP=1000 TIME=.01 PRES=100000.001bar');
route('pressure-large','TEMP=1000 TIME=.01 PRES=100000.01bar');
route('thick','TEMP=1000 TIME=8 OXTHI=2.045um');
route('too-thick','TEMP=1000 TIME=8 OXTHI=2.046um');
route('shrinking','TEMP=1000 TIME=8 OXTHI=.009um',{film:true});
route('pressure-unit','TEMP=1000 TIME=8 PRES=3atm');
route('source-default','TEMP=1000 TIME=.1 ELEM1=Boron');
route('source-energy','TEMP=1000 TIME=.1 ELEM1=Boron EA1=.23');
route('source-explicit','TEMP=1000 TIME=.1 NOELEM=1 ELEM1=Boron CONC1=1e15 EA1=.3');
route('source-gap','TEMP=1000 TIME=.1 ELEM2=Phosphorus CONC2=9e14 EA2=.05');
route('source-two','TEMP=1000 TIME=.1 ELEM1=Boron ELEM3=Antimony');
route('source-recount','TEMP=1000 TIME=.1 ELEM1=Phosphorus NOELEM=5');
route('source-energy-only','TEMP=1000 TIME=.1 EA1=.3');
route('source-zero','TEMP=1000 TIME=.1 ELEM1=Boron CONC1=0');
route('source-missing','TEMP=1000 TIME=.1 CONC1=2e14');
route('source-duplicate','TEMP=1000 TIME=.1 ELEM1=Boron ELEM2=Boron');
assert.equal(route('temperature-default','TIME=8 OXTHI=.03').temperature,900);
assert.equal(route('temperature-ramp',['TEMP=950 TIME=.5 TRTE=100','TIME=.1']).temperature,1000);
assert.equal(route('temperature-hold',['TEMP=1050 TIME=.5','TIME=.1']).temperature,1050);
route('sub-millisecond','TEMP=1000 TIME=.000009');
route('ni-low','TEMP=1000 TIME=.1 NI=.1');
route('ni-zero','TEMP=1000 TIME=.1 NI=0');
route('ni-upper','TEMP=1000 TIME=.1 NI=5e22');
if(!capture){
  assert.equal(count,Object.keys(reference).length);
  console.log(count,'Win386 oxidation constraints and inverse-pressure checks passed');
}
