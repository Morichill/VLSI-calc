// Snapshot the call boundary for differential testing with verify.py.
const fs=require('node:fs');
const simulate=require('../src/engine');
const [folder,example]=process.argv.slice(2);
// Instrument only the isolated test copy. The packaged kernel stays unchanged.
const stepTrace=process.argv[4]==='--epidgl';
function traceKernel(){
  const source=fs.readFileSync(require.resolve('../src/kernel'),'utf8');
  const needle='esp-=4; EPIDGL();';
  if(source.split(needle).length!==2)throw Error('EPIDGL call site changed');
  const file=folder+'/traced.cjs';
  fs.writeFileSync(file,source.replace(needle,needle+' if(io.afterEpi)io.afterEpi(B);'));
  return require(file);
}
const kernel=stepTrace?traceKernel():require('../src/kernel');
const files=Object.fromEntries(fs.readdirSync('Icecrem').filter(f=>f.startsWith('ex')).map(f=>[f,fs.readFileSync('Icecrem/'+f,'utf8')]));
files['fit.ref']='a\nb\nc\n0\nB\n0.1 1e16\n1 1e16\n1e30 1e30';
files['sub.mac']='GRID DXSI=0.01 XMAX=.3\nSUBSTR ELEM=B CONC=1e15';
let seq=0;
const expectModel=example.startsWith('FAIL:');

const recipe=files['ex'+example+'.ice']||example.replace(/^FAIL:/,'').replaceAll(';','\n');
simulate(recipe,files,()=>{},()=>{
  const k=kernel();k.io.cover=Object.create(null);
  return {...k,invoke(name,args){
    k.io.cover=Object.create(null);
    const file=folder+'/'+seq++;
    fs.writeFileSync(file+'.in',Buffer.from(k.I.buffer,0x67000,0x31000));
    let value;
    const times=[];
    if(stepTrace && name==='EPI'){
      k.io.afterEpi=B=>fs.appendFileSync(file+'.epi',Buffer.concat([
        B.subarray(0x6f820,0x74320),B.subarray(0x7d79c,0x7d7c4)
      ]));
    }else k.io.afterEpi=null;
    k.io.timeStep=name==='OXIDI'?(t,dt,ox)=>times.push([t,dt,ox]):null;
    k.io.trace=["PRIOUT","PLOTER"].includes(name)?[]:undefined;
    try{value=k.invoke(name,args)}catch(e){
      if(!expectModel||name!=='OXIDI'||e.message!=='MODEL')throw e;
      console.log(JSON.stringify({name,args,cover:k.io.cover,failure:true}));process.exit(0);
    }
    fs.writeFileSync(file+'.out',Buffer.from(k.I.buffer,0x67000,0x31000));
    console.log(JSON.stringify({name,args,value,trace:k.io.trace,times,cover:k.io.cover}));
    return value;
  }};
});

if(expectModel)throw Error('expected a convergence failure');
