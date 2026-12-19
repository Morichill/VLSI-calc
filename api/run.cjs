'use strict';
const fs=require('node:fs'),crypto=require('node:crypto');
const simulate=require('../src/engine'),kernel=require('../src/kernel'),{iceKey}=require('../src/paths');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function check(ok){if(!ok)throw Error('PROJECT_V1')}
function run(text){
 const p=JSON.parse(text.replace(/^\uFEFF/,''));
 check(p?.format==='VLSI-Studio'&&p.version===1&&typeof p.name==='string'&&Array.isArray(p.routes)&&Number.isInteger(p.active)&&p.routes[p.active]);
 for(const r of p.routes){
  check(r&&typeof r.name==='string'&&r.name&&typeof r.source==='string'&&r.files&&typeof r.files==='object'&&!Array.isArray(r.files));
  const keys=new Set();
  for(const [path,data] of Object.entries(r.files)){
   const k=iceKey(path);check(k&&!keys.has(k)&&typeof data==='string');keys.add(k);
  }
 }
 const {source,files}=p.routes[p.active];
 const engine=Object.fromEntries(['kernel','engine','paths','macros'].map(k=>[k,sha(fs.readFileSync(require.resolve('../src/'+k)))]));
 return {format:'VLSI.result/1',environment:{arch:process.arch,platform:process.platform,node:process.version,engine,project:sha(text)},
  result:simulate(source,files,()=>{},kernel)};
}
if(require.main===module){
 try{
  const arg=process.argv[2]||'-',text=fs.readFileSync(arg==='-'?0:arg,'utf8');
  process.stdout.write(JSON.stringify(run(text))+'\n');
 }catch(e){
  const [line,key]=e.message.split('|'),code=key||e.code||(e instanceof SyntaxError?'JSON':'PROJECT_V1');
  process.exitCode=key?3:2;
  process.stderr.write(JSON.stringify({code,line:key?Number(line):null,detail:e.message})+'\n');
 }
}
module.exports=run;
