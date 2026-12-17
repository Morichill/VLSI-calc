// Snapshot the call boundary for differential testing with verify.py.
const fs=require('node:fs');
const kernel=require('../src/kernel'),simulate=require('../src/engine');
const [folder,example]=process.argv.slice(2);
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
