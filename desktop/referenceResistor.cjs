'use strict';
const fs=require('node:fs');
const {readExternalJob}=require('./externalContract.cjs');
const solver={id:'vlsi-resistor',version:'1.0.0'};
try{
 if(process.argv[2]==='--version'){
  console.log(JSON.stringify({format:'VLSI.external-solver/1',...solver}));
 }else if(process.argv[2]==='--run'){
  const job=readExternalJob(fs.readFileSync(0,'utf8'));
  const byName=new Map(job.inputs.map(item=>[item.name,item]));
  const voltage=byName.get('voltage'),resistance=byName.get('resistance');
  if(job.inputs.length!==2||voltage?.unit!=='V'||Math.abs(voltage.value)>1000||
    resistance?.unit!=='Ohm'||resistance.value<1e-3||resistance.value>1e12)throw new Error('range');
  const current=voltage.value/resistance.value,power=voltage.value*current;
  console.log(JSON.stringify({format:'VLSI.external-output/1',solver,
   values:[{name:'current',unit:'A',value:current},{name:'power',unit:'W',value:power}]}));
 }else throw new Error('command');
}catch(e){
 process.stderr.write(e.message+'\n');
 process.exitCode=2;
}
